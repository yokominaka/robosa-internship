/**
 * Robosa 2D Arduino Sandbox — Tier 1 Nodal DC/RC Electrical Solver
 *
 * Pure TypeScript Modified Nodal Analysis (MNA) engine supporting batteries
 * (with realistic internal resistance), resistors, RC capacitors (backward-Euler),
 * inductors, rectifier & Zener diodes, LEDs, switches, DIP banks, and safety fuses.
 */

import {
  getBreadboardHoleGroup,
  getBreadboardWorldHoles,
  isBreadboardType,
} from '../breadboardLayout';
import type { LedColor } from '../componentRegistry';
import { getComponentPinHotspots } from '../pinCoords';
import type { CircuitState, SandboxComponent, UnoPinId, WireEndpoint } from '../types';
import { endpointToKey, wireTouchesUno } from '../wireUtils';
import {
  evaluateLogicIc,
  isLogicIcType,
  type LogicIcRuntimeState,
} from './logicIcEngine';

export interface ElectricalComponentReading {
  voltageDropV: number;
  currentMa: number;
  ledLit?: boolean;
  ledBrightness?: number;
  overCurrent?: boolean;
  fuseBlown?: boolean;
  reversePolarity?: boolean;
  buzzerActive?: boolean;
  /** Formatted primary LCD string for Digital Multimeter */
  meterDisplay?: string;
  /** True when multimeter is in continuity mode and resistance < 50 ohms */
  continuityBeep?: boolean;
  /** Measured resistance in ohms (null = Open Loop) */
  measuredOhms?: number | null;
  /** Bench Power Supply live output voltage, current, and CV/CC/OFF state */
  psuVoltageV?: number;
  psuCurrentA?: number;
  psuMode?: 'CV' | 'CC' | 'OFF';
  /** True when SPDT relay coil is energized (COM bridged to NO) */
  relayEnergized?: boolean;
  /** Gas sensor module indicator LEDs */
  gasPowerLed?: boolean;
  gasDigitalLed?: boolean;
  /** RGB LED live channel brightnesses (0..1) */
  rgbRed?: number;
  rgbGreen?: number;
  rgbBlue?: number;
  /** Incandescent light bulb filament brightness (0..1) */
  bulbBrightness?: number;
  /** Coin vibration motor active state */
  motorVibrating?: boolean;
  /** Hobby DC motor live speed in RPM (positive = CW, negative = CCW) */
  motorRpm?: number;
  /** 1-digit 7-segment display segment values [A, B, C, D, E, F, G, DP] */
  sevenSegValues?: number[];
}

export interface ElectricalSolveResult {
  nodeVoltages: Record<string, number>;
  components: Record<string, ElectricalComponentReading>;
  newlyBlownFuseIds: string[];
  converged: boolean;
}

export interface ElectricalSolverMemory {
  /** Capacitor voltage V(1) - V(2) or V(+) - V(-) from previous timestep */
  capacitorVoltages: Record<string, number>;
  /** Inductor current I(1 -> 2) in Amps from previous timestep */
  inductorCurrents: Record<string, number>;
  /** Fuses blown during the active simulation session */
  blownFuses: Set<string>;
  /** Persistent sequential state for latches, counters, shift registers, and flip-flops */
  logicIcStates: Record<string, LogicIcRuntimeState>;
}

export function createElectricalSolverMemory(): ElectricalSolverMemory {
  return {
    capacitorVoltages: {},
    inductorCurrents: {},
    blownFuses: new Set(),
    logicIcStates: {},
  };
}

export interface SolveCircuitOptions {
  /** Timestep in seconds (`0` = DC steady state; e.g. `0.033` for 30 Hz RC transient) */
  dtSec?: number;
  /** Persistent capacitor/inductor/fuse state across animation frames */
  memory?: ElectricalSolverMemory;
  /** IDs of pushbuttons currently held down by the user */
  pressedButtonIds?: ReadonlySet<string>;
  /** Active pressed keys per 4x4 keypad (`componentId -> Set<"row:col">`, 0-indexed) */
  pressedKeypadKeys?: ReadonlyMap<string, ReadonlySet<string>>;
  /** Optional live Arduino Uno pin voltages (0..5V) sampled from avr8js NetlistRunner */
  unoPinVoltages?: Readonly<Partial<Record<UnoPinId, number>>>;
}

const LED_VF_BY_COLOR: Record<LedColor, number> = {
  red: 1.9,
  yellow: 2.0,
  green: 2.2,
  blue: 3.0,
};

const LED_RON_OHMS = 25;
const DIODE_RON_OHMS = 2;
const ZENER_RZ_OHMS = 5;
const G_LEAK = 1e-9;

function getPowerSourceThevenin(
  comp: SandboxComponent
): { voc: number; rint: number; posPin: string; negPin: string } | null {
  switch (comp.type) {
    case 'battery-9v':
      return { voc: 9.0, rint: 2.0, posPin: '+', negPin: '-' };
    case 'battery-aa':
      return {
        voc: 1.5 * comp.props.cellCount,
        rint: 0.25 * comp.props.cellCount,
        posPin: '+',
        negPin: '-',
      };
    case 'battery-coin-3v':
      return { voc: 3.0, rint: 15.0, posPin: '+', negPin: '-' };
    case 'solar-cell': {
      const pct = Math.min(1, Math.max(0, comp.props.sunlightPct / 100));
      const voc = pct <= 0.005 ? 0 : 5.5 * Math.pow(pct, 0.45);
      const rint = 20 + (1 - pct) * 800;
      return { voc, rint, posPin: '+', negPin: '-' };
    }
    case 'battery-potato':
      return { voc: 0.85, rint: 600, posPin: '+', negPin: '-' };
    case 'battery-lemon':
      return { voc: 0.95, rint: 400, posPin: '+', negPin: '-' };
    case 'usb-standard-a':
      return { voc: 5.0, rint: 0.5, posPin: 'VBUS', negPin: 'GND' };
    case 'bench-power-supply':
      return comp.props.outputEnabled
        ? { voc: comp.props.voltageV, rint: 0.05, posPin: '+', negPin: '-' }
        : null;
    default:
      return null;
  }
}

function formatMeterVoltage(volts: number): string {
  const abs = Math.abs(volts);
  if (abs < 0.0005) return '0.00 V';
  if (abs < 1) return `${(volts * 1000).toFixed(0)} mV`;
  return `${volts.toFixed(2)} V`;
}

function formatMeterCurrent(mA: number): string {
  const abs = Math.abs(mA);
  if (abs < 0.05) return '0.0 mA';
  if (abs >= 1000) return `${(mA / 1000).toFixed(2)} A`;
  return `${mA.toFixed(1)} mA`;
}

function formatMeterOhms(ohms: number | null): string {
  if (ohms === null || !Number.isFinite(ohms)) return 'OL';
  if (ohms >= 1_000_000) return `${(ohms / 1_000_000).toFixed(2)} MΩ`;
  if (ohms >= 1_000) return `${(ohms / 1_000).toFixed(2)} kΩ`;
  if (ohms < 10) return `${ohms.toFixed(1)} Ω`;
  return `${Math.round(ohms)} Ω`;
}

/**
 * Dense Gaussian elimination with partial pivoting for small/medium MNA systems (`Ax = b`).
 */
function solveLinearSystem(A: Float64Array, b: Float64Array, n: number) {
  const x = new Float64Array(n);
  if (n === 0) return x;

  for (let col = 0; col < n; col++) {
    let pivotRow = col;
    let maxAbs = Math.abs(A[col * n + col]);
    for (let row = col + 1; row < n; row++) {
      const v = Math.abs(A[row * n + col]);
      if (v > maxAbs) {
        maxAbs = v;
        pivotRow = row;
      }
    }

    if (maxAbs < 1e-15) {
      continue;
    }

    if (pivotRow !== col) {
      for (let k = col; k < n; k++) {
        const tmp = A[col * n + k];
        A[col * n + k] = A[pivotRow * n + k];
        A[pivotRow * n + k] = tmp;
      }
      const tmpB = b[col];
      b[col] = b[pivotRow];
      b[pivotRow] = tmpB;
    }

    const pivot = A[col * n + col];
    for (let row = col + 1; row < n; row++) {
      const factor = A[row * n + col] / pivot;
      if (factor === 0) continue;
      A[row * n + col] = 0;
      for (let k = col + 1; k < n; k++) {
        A[row * n + k] -= factor * A[col * n + k];
      }
      b[row] -= factor * b[col];
    }
  }

  for (let row = n - 1; row >= 0; row--) {
    const diag = A[row * n + row];
    if (Math.abs(diag) < 1e-15) {
      x[row] = 0;
      continue;
    }
    let sum = b[row];
    for (let k = row + 1; k < n; k++) {
      sum -= A[row * n + k] * x[k];
    }
    x[row] = sum / diag;
  }

  return x;
}

export function solveCircuitElectrical(
  circuit: CircuitState,
  options: SolveCircuitOptions = {}
): ElectricalSolveResult {
  const dtSec = options.dtSec ?? 0;
  const memory = options.memory;
  const pressedButtons = options.pressedButtonIds;
  const pressedKeypadKeys = options.pressedKeypadKeys;
  const unoPinVoltages = options.unoPinVoltages;

  // ─── 1. Union-Find Over Zero-Ohm Ideal Conductors Only ──────────────────────
  const parent = new Map<string, string>();
  const find = (k: string): string => {
    let cur = parent.get(k);
    if (cur === undefined) {
      parent.set(k, k);
      return k;
    }
    if (cur !== k) {
      cur = find(cur);
      parent.set(k, cur);
    }
    return cur;
  };
  const union = (a: string, b: string) => {
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) parent.set(ra, rb);
  };

  // Register all component pins
  const breadboardById = new Map<string, SandboxComponent>();
  const breadboardHoles = new Map<string, ReturnType<typeof getBreadboardWorldHoles>>();
  for (const comp of circuit.components) {
    if (isBreadboardType(comp.type)) {
      breadboardById.set(comp.id, comp);
      breadboardHoles.set(comp.id, getBreadboardWorldHoles(comp));
      continue;
    }
    const pins = getComponentPinHotspots(comp);
    for (const p of pins) {
      find(`comp:${comp.id}:${p.pinId}`);
    }
  }

  // Register Uno power rails & any active GPIO pins if Uno is on workbench
  if (circuit.board === 'uno') {
    find('uno:GND');
    find('uno:5V');
    find('uno:3.3V');
    if (unoPinVoltages) {
      for (const pin of Object.keys(unoPinVoltages)) {
        find(`uno:${pin}`);
      }
    }
  }

  const unionBbEndpoint = (ep: WireEndpoint) => {
    if (ep.kind !== 'breadboard') return;
    const bb = breadboardById.get(ep.componentId);
    if (!bb || !isBreadboardType(bb.type)) return;
    const grp = getBreadboardHoleGroup(bb.type, ep.holeId);
    if (grp) {
      union(endpointToKey(ep), `bbgrp:${bb.id}:${grp}`);
    }
  };

  for (const wire of circuit.wires) {
    if (circuit.board === 'none' && wireTouchesUno(wire)) continue;
    union(endpointToKey(wire.from), endpointToKey(wire.to));
    unionBbEndpoint(wire.from);
    unionBbEndpoint(wire.to);
  }

  // Seat component pins resting inside breadboard holes (<= 3.5 px)
  if (breadboardById.size > 0) {
    for (const comp of circuit.components) {
      if (isBreadboardType(comp.type)) continue;
      for (const pin of getComponentPinHotspots(comp)) {
        for (const [bbId, holes] of breadboardHoles) {
          for (const hole of holes) {
            if (Math.hypot(hole.x - pin.x, hole.y - pin.y) <= 3.5) {
              union(`comp:${comp.id}:${pin.pinId}`, `bbgrp:${bbId}:${hole.group}`);
              break;
            }
          }
        }
      }
    }
  }

  // Closed mechanical switches act as ideal short circuits
  for (const comp of circuit.components) {
    if (comp.type === 'slide-switch') {
      if (comp.props.position === 'left') {
        union(`comp:${comp.id}:2`, `comp:${comp.id}:1`);
      } else {
        union(`comp:${comp.id}:2`, `comp:${comp.id}:3`);
      }
    } else if (comp.type === 'dip-switch-8') {
      for (let i = 0; i < 8; i++) {
        if (comp.props.states[i]) {
          union(`comp:${comp.id}:${i + 1}a`, `comp:${comp.id}:${i + 1}b`);
        }
      }
    } else if (comp.type === 'pushbutton') {
      if (pressedButtons?.has(comp.id)) {
        union(`comp:${comp.id}:SIG`, `comp:${comp.id}:GND`);
      }
    } else if (comp.type === 'l293d') {
      // Internally bridge the four heat-sink ground pins (pins 4, 5, 12, 13)
      union(`comp:${comp.id}:GND1`, `comp:${comp.id}:GND2`);
      union(`comp:${comp.id}:GND1`, `comp:${comp.id}:GND3`);
      union(`comp:${comp.id}:GND1`, `comp:${comp.id}:GND4`);
    } else if (comp.type === 'keypad-4x4') {
      const held = pressedKeypadKeys?.get(comp.id);
      if (held) {
        for (const coord of held) {
          const [rStr, cStr] = coord.split(':');
          const r = Number(rStr);
          const c = Number(cStr);
          if (r >= 0 && r < 4 && c >= 0 && c < 4) {
            union(`comp:${comp.id}:R${r + 1}`, `comp:${comp.id}:C${c + 1}`);
          }
        }
      }
    }
  }

  // ─── 2. Assign Ground Reference & Matrix Node Indices ───────────────────────
  let groundRoot: string | null = null;
  if (circuit.board === 'uno' && parent.has('uno:GND')) {
    groundRoot = find('uno:GND');
  } else {
    for (const comp of circuit.components) {
      const src = getPowerSourceThevenin(comp);
      if (src) {
        const negKey = `comp:${comp.id}:${src.negPin}`;
        if (parent.has(negKey)) {
          groundRoot = find(negKey);
          break;
        }
      }
    }
    if (!groundRoot) {
      for (const comp of circuit.components) {
        if (comp.type === 'multimeter') {
          const negKey = `comp:${comp.id}:-`;
          if (parent.has(negKey)) {
            groundRoot = find(negKey);
            break;
          }
        } else if (comp.type === 'oscilloscope') {
          const negKey = `comp:${comp.id}:GND`;
          if (parent.has(negKey)) {
            groundRoot = find(negKey);
            break;
          }
        }
      }
    }
  }

  const rootToIndex = new Map<string, number>();
  let nodeCount = 0;
  for (const key of parent.keys()) {
    const r = find(key);
    if (r === groundRoot) continue;
    if (!rootToIndex.has(r)) {
      rootToIndex.set(r, nodeCount++);
    }
  }

  const getNode = (key: string): number => {
    if (!parent.has(key)) return -2;
    const r = find(key);
    if (r === groundRoot) return -1;
    return rootToIndex.get(r) ?? -2;
  };

  // ─── 3. Iterative Piecewise-Linear MNA Solve ────────────────────────────────
  const vPrev = new Float64Array(nodeCount);
  let vCurr = new Float64Array(nodeCount);
  let converged = true;
  const psuEffectiveVoc = new Map<string, number>();
  const psuInCcMode = new Map<string, boolean>();

  const MAX_ITERS = 14;
  for (let iter = 0; iter < MAX_ITERS; iter++) {
    const G = new Float64Array(nodeCount * nodeCount);
    const I = new Float64Array(nodeCount);

    // Tiny ground leakage on every node guarantees invertibility
    for (let i = 0; i < nodeCount; i++) {
      G[i * nodeCount + i] += G_LEAK;
    }

    const stampConductance = (nA: number, nB: number, g: number) => {
      if (nA === -2 || nB === -2 || nA === nB || !Number.isFinite(g) || g <= 0) return;
      if (nA >= 0) G[nA * nodeCount + nA] += g;
      if (nB >= 0) G[nB * nodeCount + nB] += g;
      if (nA >= 0 && nB >= 0) {
        G[nA * nodeCount + nB] -= g;
        G[nB * nodeCount + nA] -= g;
      }
    };

    const stampCurrent = (nTo: number, nFrom: number, amps: number) => {
      if (nTo === -2 || nFrom === -2 || !Number.isFinite(amps)) return;
      if (nTo >= 0) I[nTo] += amps;
      if (nFrom >= 0) I[nFrom] -= amps;
    };

    const stampThevenin = (nPos: number, nNeg: number, voc: number, rint: number) => {
      const g = 1 / Math.max(0.05, rint);
      stampConductance(nPos, nNeg, g);
      stampCurrent(nPos, nNeg, voc * g);
    };

    // Stamp Arduino Uno supply rails & live GPIO pin voltages if present
    if (circuit.board === 'uno') {
      const nGnd = getNode('uno:GND');
      stampThevenin(getNode('uno:5V'), nGnd, 5.0, 0.2);
      stampThevenin(getNode('uno:3.3V'), nGnd, 3.3, 0.5);
      if (unoPinVoltages) {
        for (const [pinId, volts] of Object.entries(unoPinVoltages)) {
          if (typeof volts === 'number' && Number.isFinite(volts)) {
            stampThevenin(getNode(`uno:${pinId}`), nGnd, volts, 25);
          }
        }
      }
    }

    const readV = (n: number): number => (n >= 0 ? vPrev[n] : 0);

    // Stamp all circuit components
    for (const comp of circuit.components) {
      if (comp.type === 'bench-power-supply') {
        if (!comp.props.outputEnabled) {
          stampConductance(getNode(`comp:${comp.id}:+`), getNode(`comp:${comp.id}:-`), G_LEAK);
          psuInCcMode.set(comp.id, false);
        } else {
          const rint = 0.05;
          const nPos = getNode(`comp:${comp.id}:+`);
          const nNeg = getNode(`comp:${comp.id}:-`);
          let voc = psuEffectiveVoc.get(comp.id) ?? comp.props.voltageV;
          if (iter > 0) {
            const vTerm = readV(nPos) - readV(nNeg);
            const iOut = (voc - vTerm) / rint;
            if (iOut > comp.props.currentLimitA + 1e-4) {
              const rLoad = Math.max(0.01, vTerm / Math.max(1e-6, iOut));
              voc = Math.min(comp.props.voltageV, comp.props.currentLimitA * (rLoad + rint));
              psuInCcMode.set(comp.id, true);
            } else if (voc < comp.props.voltageV && iOut < comp.props.currentLimitA - 1e-3) {
              const rLoad = Math.max(0.01, vTerm / Math.max(1e-6, iOut));
              const nextVoc = Math.min(comp.props.voltageV, comp.props.currentLimitA * (rLoad + rint));
              voc = nextVoc;
              psuInCcMode.set(comp.id, nextVoc < comp.props.voltageV - 1e-3);
            }
          }
          psuEffectiveVoc.set(comp.id, voc);
          stampThevenin(nPos, nNeg, voc, rint);
        }
        continue;
      }

      const pwr = getPowerSourceThevenin(comp);
      if (pwr) {
        stampThevenin(
          getNode(`comp:${comp.id}:${pwr.posPin}`),
          getNode(`comp:${comp.id}:${pwr.negPin}`),
          pwr.voc,
          pwr.rint
        );
        continue;
      }

      switch (comp.type) {
        case 'resistor': {
          stampConductance(
            getNode(`comp:${comp.id}:1`),
            getNode(`comp:${comp.id}:2`),
            1 / Math.max(1, comp.props.ohms)
          );
          break;
        }

        case 'fuse': {
          const isBlown = comp.props.blown || Boolean(memory?.blownFuses.has(comp.id));
          stampConductance(
            getNode(`comp:${comp.id}:1`),
            getNode(`comp:${comp.id}:2`),
            isBlown ? G_LEAK : 1 / 0.1
          );
          break;
        }

        case 'inductor': {
          const n1 = getNode(`comp:${comp.id}:1`);
          const n2 = getNode(`comp:${comp.id}:2`);
          if (dtSec > 0 && memory) {
            const L = Math.max(1e-6, comp.props.inductanceMh * 1e-3);
            const rEq = 1 + L / dtSec;
            const gEq = 1 / rEq;
            const iPrev = memory.inductorCurrents[comp.id] ?? 0;
            stampConductance(n1, n2, gEq);
            // Companion current source keeps inductor current flowing from 1 -> 2
            stampCurrent(n2, n1, iPrev * ((L / dtSec) / rEq));
          } else {
            stampConductance(n1, n2, 1.0); // 1 ohm DC coil resistance
          }
          break;
        }

        case 'capacitor':
        case 'polarized-capacitor': {
          const pinA = comp.type === 'capacitor' ? '1' : '+';
          const pinB = comp.type === 'capacitor' ? '2' : '-';
          const nA = getNode(`comp:${comp.id}:${pinA}`);
          const nB = getNode(`comp:${comp.id}:${pinB}`);
          if (dtSec > 0 && memory) {
            const C = Math.max(1e-9, comp.props.capacitanceUf * 1e-6);
            const gEq = Math.min(10, C / dtSec);
            const vcPrev = memory.capacitorVoltages[comp.id] ?? 0;
            stampConductance(nA, nB, gEq);
            stampCurrent(nA, nB, gEq * vcPrev);
          } else {
            stampConductance(nA, nB, G_LEAK);
          }
          break;
        }

        case 'potentiometer': {
          const ratio = Math.min(1, Math.max(0, comp.props.value / 1023));
          const rBot = Math.max(10, ratio * 10_000);
          const rTop = Math.max(10, 10_000 - rBot);
          const nVcc = getNode(`comp:${comp.id}:VCC`);
          const nSig = getNode(`comp:${comp.id}:SIG`);
          const nGnd = getNode(`comp:${comp.id}:GND`);
          stampConductance(nVcc, nSig, 1 / rTop);
          stampConductance(nSig, nGnd, 1 / rBot);
          break;
        }

        case 'led': {
          const nA = getNode(`comp:${comp.id}:A`);
          const nC = getNode(`comp:${comp.id}:C`);
          const vf = LED_VF_BY_COLOR[comp.props.color] ?? 2.0;
          const vd = readV(nA) - readV(nC);
          if (vd > vf || iter === 0) {
            const g = 1 / LED_RON_OHMS;
            stampConductance(nA, nC, g);
            // Model forward drop vf opposing current from A -> C
            stampCurrent(nC, nA, -vf * g);
          } else {
            stampConductance(nA, nC, 1e-8);
          }
          break;
        }

        case 'diode': {
          const nA = getNode(`comp:${comp.id}:A`);
          const nK = getNode(`comp:${comp.id}:K`);
          const vf = comp.props.forwardVoltageV;
          const vd = readV(nA) - readV(nK);
          if (vd > vf) {
            const g = 1 / DIODE_RON_OHMS;
            stampConductance(nA, nK, g);
            stampCurrent(nK, nA, -vf * g);
          } else {
            stampConductance(nA, nK, 1e-8);
          }
          break;
        }

        case 'zener-diode': {
          const nA = getNode(`comp:${comp.id}:A`);
          const nK = getNode(`comp:${comp.id}:K`);
          const vz = comp.props.zenerVoltageV;
          const vd = readV(nA) - readV(nK);
          if (vd > 0.7) {
            const g = 1 / DIODE_RON_OHMS;
            stampConductance(nA, nK, g);
            stampCurrent(nK, nA, -0.7 * g);
          } else if (vd < -vz) {
            const g = 1 / ZENER_RZ_OHMS;
            stampConductance(nK, nA, g);
            stampCurrent(nA, nK, -vz * g);
          } else {
            stampConductance(nA, nK, 1e-8);
          }
          break;
        }

        case 'buzzer': {
          stampConductance(getNode(`comp:${comp.id}:1`), getNode(`comp:${comp.id}:2`), 1 / 1000);
          break;
        }

        case 'multimeter': {
          const nPos = getNode(`comp:${comp.id}:+`);
          const nNeg = getNode(`comp:${comp.id}:-`);
          if (comp.props.mode === 'voltage') {
            stampConductance(nPos, nNeg, 1e-7); // 10 MOhm voltmeter
          } else if (comp.props.mode === 'current') {
            stampConductance(nPos, nNeg, 10); // 0.1 Ohm ammeter shunt
          } else {
            // Resistance / Continuity mode: gentle 1.0V test source via 1000 Ohm reference
            stampThevenin(nPos, nNeg, 1.0, 1000);
          }
          break;
        }

        case 'oscilloscope': {
          stampConductance(getNode(`comp:${comp.id}:CH1`), getNode(`comp:${comp.id}:GND`), 1e-6); // 1 MOhm probe
          break;
        }

        case 'npn-transistor': {
          const nC = getNode(`comp:${comp.id}:C`);
          const nB = getNode(`comp:${comp.id}:B`);
          const nE = getNode(`comp:${comp.id}:E`);
          const vbe = readV(nB) - readV(nE);
          if (vbe > 0.62) {
            const gBe = 1 / 120;
            stampConductance(nB, nE, gBe);
            stampCurrent(nE, nB, -0.62 * gBe);
            // Collector-Emitter switches ON (saturated ~2 ohm, Vce_sat ~0.15V)
            const gCe = 1 / 2.0;
            stampConductance(nC, nE, gCe);
            stampCurrent(nE, nC, -0.15 * gCe);
          } else {
            stampConductance(nB, nE, 1e-8);
            stampConductance(nC, nE, 1e-8);
          }
          break;
        }

        case 'pnp-transistor': {
          const nE = getNode(`comp:${comp.id}:E`);
          const nB = getNode(`comp:${comp.id}:B`);
          const nC = getNode(`comp:${comp.id}:C`);
          const veb = readV(nE) - readV(nB);
          if (veb > 0.62) {
            const gEb = 1 / 120;
            stampConductance(nE, nB, gEb);
            stampCurrent(nB, nE, -0.62 * gEb);
            const gEc = 1 / 2.0;
            stampConductance(nE, nC, gEc);
            stampCurrent(nC, nE, -0.15 * gEc);
          } else {
            stampConductance(nE, nB, 1e-8);
            stampConductance(nE, nC, 1e-8);
          }
          break;
        }

        case 'nmos-transistor': {
          const nG = getNode(`comp:${comp.id}:G`);
          const nD = getNode(`comp:${comp.id}:D`);
          const nS = getNode(`comp:${comp.id}:S`);
          stampConductance(nG, nS, 1e-7); // 10 MOhm insulated gate
          const vgs = readV(nG) - readV(nS);
          if (vgs >= comp.props.thresholdV) {
            stampConductance(nD, nS, 1 / 0.15); // 0.15 ohm Rds(on)
          } else {
            stampConductance(nD, nS, 1e-8);
          }
          break;
        }

        case 'relay-spdt': {
          const nC1 = getNode(`comp:${comp.id}:COIL1`);
          const nC2 = getNode(`comp:${comp.id}:COIL2`);
          const nCom = getNode(`comp:${comp.id}:COM`);
          const nNc = getNode(`comp:${comp.id}:NC`);
          const nNo = getNode(`comp:${comp.id}:NO`);
          // 70 ohm electromagnetic coil
          stampConductance(nC1, nC2, 1 / 70);
          const vCoil = Math.abs(readV(nC1) - readV(nC2));
          const energized = vCoil >= comp.props.coilVoltageV * 0.65;
          if (energized) {
            stampConductance(nCom, nNo, 1 / 0.2);
            stampConductance(nCom, nNc, 1e-8);
          } else {
            stampConductance(nCom, nNc, 1 / 0.2);
            stampConductance(nCom, nNo, 1e-8);
          }
          break;
        }

        case 'regulator-5v':
        case 'regulator-3v3': {
          const nIn = getNode(`comp:${comp.id}:IN`);
          const nGnd = getNode(`comp:${comp.id}:GND`);
          const nOut = getNode(`comp:${comp.id}:OUT`);
          const vTarget = comp.type === 'regulator-5v' ? 5.0 : 3.3;
          const vDropout = comp.type === 'regulator-5v' ? 1.5 : 1.0;
          stampConductance(nIn, nGnd, 1 / 1000); // ~5 mA quiescent bias
          const vIn = readV(nIn) - readV(nGnd);
          const vOut = vIn > vDropout ? Math.min(vTarget, vIn - vDropout) : 0;
          if (vOut > 0.05) {
            stampThevenin(nOut, nGnd, vOut, 0.1);
          } else {
            stampConductance(nOut, nGnd, 1e-6);
          }
          break;
        }

        case 'l293d': {
          const nGnd = getNode(`comp:${comp.id}:GND1`);
          const nVcc1 = getNode(`comp:${comp.id}:VCC1`);
          const nVcc2 = getNode(`comp:${comp.id}:VCC2`);
          const vGnd = readV(nGnd);
          const vLogic = readV(nVcc1) - vGnd;
          const vMotor = Math.max(0, readV(nVcc2) - vGnd);
          stampConductance(nVcc1, nGnd, 1 / 500);

          const driveHalfBridge = (enPin: string, inPin: string, outPin: string) => {
            const nEn = getNode(`comp:${comp.id}:${enPin}`);
            const nIn = getNode(`comp:${comp.id}:${inPin}`);
            const nOut = getNode(`comp:${comp.id}:${outPin}`);
            if (vLogic < 3.5 || readV(nEn) - vGnd < 2.0) {
              stampConductance(nOut, nGnd, 1e-7); // High-Z coast
              return;
            }
            const isHigh = readV(nIn) - vGnd >= 2.0;
            const vDrive = isHigh ? Math.max(0, vMotor - 1.2) : 0;
            stampThevenin(nOut, nGnd, vDrive, 1.5);
          };

          driveHalfBridge('EN12', 'IN1', 'OUT1');
          driveHalfBridge('EN12', 'IN2', 'OUT2');
          driveHalfBridge('EN34', 'IN3', 'OUT3');
          driveHalfBridge('EN34', 'IN4', 'OUT4');
          break;
        }

        case 'ldr-bare': {
          const r = 100_000 * Math.pow(0.005, Math.min(1, Math.max(0, comp.props.lightPct / 100)));
          stampConductance(getNode(`comp:${comp.id}:1`), getNode(`comp:${comp.id}:2`), 1 / r);
          break;
        }

        case 'photodiode': {
          const nA = getNode(`comp:${comp.id}:A`);
          const nK = getNode(`comp:${comp.id}:K`);
          const rPhoto =
            500_000 * Math.pow(0.001, Math.min(1, Math.max(0, comp.props.lightPct / 100)));
          stampConductance(nA, nK, 1 / rPhoto);
          const vd = readV(nA) - readV(nK);
          if (vd > 0.7) {
            const g = 1 / DIODE_RON_OHMS;
            stampConductance(nA, nK, g);
            stampCurrent(nK, nA, -0.7 * g);
          }
          break;
        }

        case 'flex-sensor': {
          const r = 10_000 + (Math.min(90, Math.max(0, comp.props.bendDeg)) / 90) * 35_000;
          stampConductance(getNode(`comp:${comp.id}:1`), getNode(`comp:${comp.id}:2`), 1 / r);
          break;
        }

        case 'force-sensor': {
          const r = 100_000 * Math.pow(0.005, Math.min(1, Math.max(0, comp.props.forceN / 10)));
          stampConductance(getNode(`comp:${comp.id}:1`), getNode(`comp:${comp.id}:2`), 1 / r);
          break;
        }

        case 'ambient-light-sensor': {
          const nVcc = getNode(`comp:${comp.id}:VCC`);
          const nGnd = getNode(`comp:${comp.id}:GND`);
          const nSig = getNode(`comp:${comp.id}:SIG`);
          const vSup = Math.max(0, readV(nVcc) - readV(nGnd));
          stampConductance(nVcc, nGnd, 1 / 5000);
          if (vSup >= 2.0) {
            stampThevenin(nSig, nGnd, vSup * (comp.props.lightPct / 100), 100);
          }
          break;
        }

        case 'soil-moisture': {
          const nVcc = getNode(`comp:${comp.id}:VCC`);
          const nGnd = getNode(`comp:${comp.id}:GND`);
          const vSup = Math.max(0, readV(nVcc) - readV(nGnd));
          stampConductance(nVcc, nGnd, 1 / 2000);
          if (vSup >= 2.0) {
            stampThevenin(getNode(`comp:${comp.id}:AO`), nGnd, vSup * (comp.props.moisturePct / 100), 100);
            stampThevenin(
              getNode(`comp:${comp.id}:DO`),
              nGnd,
              comp.props.moisturePct >= 50 ? vSup : 0,
              50
            );
          }
          break;
        }

        case 'gas-sensor': {
          const nVcc = getNode(`comp:${comp.id}:VCC`);
          const nGnd = getNode(`comp:${comp.id}:GND`);
          const vSup = Math.max(0, readV(nVcc) - readV(nGnd));
          stampConductance(nVcc, nGnd, 1 / 500);
          if (vSup >= 2.5) {
            stampThevenin(
              getNode(`comp:${comp.id}:AOUT`),
              nGnd,
              vSup * Math.min(1, comp.props.gasPpm / 1000),
              100
            );
            stampThevenin(
              getNode(`comp:${comp.id}:DOUT`),
              nGnd,
              comp.props.gasPpm >= 350 ? vSup : 0,
              50
            );
          }
          break;
        }

        case 'pir-sensor': {
          const nVcc = getNode(`comp:${comp.id}:VCC`);
          const nGnd = getNode(`comp:${comp.id}:GND`);
          const vSup = Math.max(0, readV(nVcc) - readV(nGnd));
          stampConductance(nVcc, nGnd, 1 / 5000);
          if (vSup >= 2.5) {
            stampThevenin(
              getNode(`comp:${comp.id}:OUT`),
              nGnd,
              comp.props.motionDetected ? Math.min(3.3, vSup) : 0,
              50
            );
          }
          break;
        }

        case 'tilt-sensor': {
          const nVcc = getNode(`comp:${comp.id}:VCC`);
          const nGnd = getNode(`comp:${comp.id}:GND`);
          const vSup = Math.max(0, readV(nVcc) - readV(nGnd));
          stampConductance(nVcc, nGnd, 1 / 5000);
          if (vSup >= 2.0) {
            stampThevenin(getNode(`comp:${comp.id}:OUT`), nGnd, comp.props.tilted ? vSup : 0, 50);
          }
          break;
        }

        case 'ir-sensor': {
          const nVcc = getNode(`comp:${comp.id}:VCC`);
          const nGnd = getNode(`comp:${comp.id}:GND`);
          const vSup = Math.max(0, readV(nVcc) - readV(nGnd));
          stampConductance(nVcc, nGnd, 1 / 3000);
          if (vSup >= 2.5) {
            // Standard active-low IR receiver (idle HIGH, pulls LOW on IR burst)
            stampThevenin(getNode(`comp:${comp.id}:DAT`), nGnd, comp.props.signalActive ? 0 : vSup, 50);
          }
          break;
        }

        case 'light-bulb': {
          stampConductance(getNode(`comp:${comp.id}:1`), getNode(`comp:${comp.id}:2`), 1 / 30);
          break;
        }

        case 'vibration-motor': {
          stampConductance(getNode(`comp:${comp.id}:+`), getNode(`comp:${comp.id}:-`), 1 / 40);
          break;
        }

        case 'dc-motor': {
          stampConductance(getNode(`comp:${comp.id}:+`), getNode(`comp:${comp.id}:-`), 1 / 12);
          break;
        }

        case 'rgb-led': {
          const nCom = getNode(`comp:${comp.id}:COM`);
          const isAnode = comp.props.common === 'anode';
          const channels: Array<{ pin: 'R' | 'G' | 'B'; vf: number }> = [
            { pin: 'R', vf: 1.9 },
            { pin: 'G', vf: 2.2 },
            { pin: 'B', vf: 3.0 },
          ];
          for (const ch of channels) {
            const nPin = getNode(`comp:${comp.id}:${ch.pin}`);
            const nA = isAnode ? nCom : nPin;
            const nC = isAnode ? nPin : nCom;
            const vd = readV(nA) - readV(nC);
            if (vd > ch.vf) {
              const g = 1 / LED_RON_OHMS;
              stampConductance(nA, nC, g);
              stampCurrent(nC, nA, -ch.vf * g);
            } else {
              stampConductance(nA, nC, 1e-8);
            }
          }
          break;
        }

        case 'seven-segment': {
          const nCom = getNode(`comp:${comp.id}:COM`);
          const isAnode = comp.props.common === 'anode';
          const vf = LED_VF_BY_COLOR[comp.props.color] ?? 2.0;
          for (const seg of ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'DP'] as const) {
            const nPin = getNode(`comp:${comp.id}:${seg}`);
            const nA = isAnode ? nCom : nPin;
            const nC = isAnode ? nPin : nCom;
            const vd = readV(nA) - readV(nC);
            if (vd > vf) {
              const g = 1 / LED_RON_OHMS;
              stampConductance(nA, nC, g);
              stampCurrent(nC, nA, -vf * g);
            } else {
              stampConductance(nA, nC, 1e-8);
            }
          }
          break;
        }

        default: {
          if (isLogicIcType(comp.type)) {
            const evalRes = evaluateLogicIc(
              comp,
              (pinId) => readV(getNode(`comp:${comp.id}:${pinId}`)),
              memory?.logicIcStates[comp.id]
            );
            const nVcc = getNode(`comp:${comp.id}:${evalRes.vccPin}`);
            const nGnd = getNode(`comp:${comp.id}:${evalRes.gndPin}`);
            stampConductance(nVcc, nGnd, 1 / 5000);

            if (evalRes.powered) {
              for (const puPin of evalRes.weakPullUps) {
                stampConductance(nVcc, getNode(`comp:${comp.id}:${puPin}`), 1 / 100_000);
              }
              for (const pdPin of evalRes.weakPullDowns) {
                stampConductance(getNode(`comp:${comp.id}:${pdPin}`), nGnd, 1 / 100_000);
              }
              for (const out of evalRes.outputs) {
                const nOut = getNode(`comp:${comp.id}:${out.pin}`);
                if (out.level === null) {
                  stampConductance(nOut, nGnd, 1e-7);
                } else {
                  stampThevenin(nOut, nGnd, out.level ? evalRes.vSupply : 0, 40);
                }
              }
            }
          }
          break;
        }
      }
    }

    vCurr = solveLinearSystem(G, I, nodeCount);

    let maxDiff = 0;
    for (let i = 0; i < nodeCount; i++) {
      const diff = Math.abs(vCurr[i] - vPrev[i]);
      if (diff > maxDiff) maxDiff = diff;
      // Mild damping prevents oscillation on diode threshold flips
      vPrev[i] = iter < 3 ? vCurr[i] : 0.65 * vCurr[i] + 0.35 * vPrev[i];
    }

    if (iter > 0 && maxDiff < 1e-4) {
      converged = true;
      break;
    }
    if (iter === MAX_ITERS - 1) {
      converged = maxDiff < 1e-2;
    }
  }

  // ─── 4. Collect Node Voltages, Component Currents, & Live Effects ───────────
  const finalV = (key: string): number => {
    const idx = getNode(key);
    return idx >= 0 ? vCurr[idx] : 0;
  };

  // Commit sequential Logic IC transitions once per solved frame
  if (memory) {
    for (const comp of circuit.components) {
      if (!isLogicIcType(comp.type)) continue;
      const committed = evaluateLogicIc(
        comp,
        (pinId) => finalV(`comp:${comp.id}:${pinId}`),
        memory.logicIcStates[comp.id]
      );
      if (committed.nextState) {
        memory.logicIcStates[comp.id] = committed.nextState;
      }
    }
  }

  const nodeVoltages: Record<string, number> = {};
  for (const key of parent.keys()) {
    nodeVoltages[key] = Math.round(finalV(key) * 1000) / 1000;
  }

  const components: Record<string, ElectricalComponentReading> = {};
  const newlyBlownFuseIds: string[] = [];

  for (const comp of circuit.components) {
    if (comp.type === 'resistor') {
      const vDrop = finalV(`comp:${comp.id}:1`) - finalV(`comp:${comp.id}:2`);
      const currentMa = (vDrop / Math.max(1, comp.props.ohms)) * 1000;
      components[comp.id] = { voltageDropV: vDrop, currentMa };
    } else if (comp.type === 'led') {
      const vDrop = finalV(`comp:${comp.id}:A`) - finalV(`comp:${comp.id}:C`);
      const vf = LED_VF_BY_COLOR[comp.props.color] ?? 2.0;
      const currentMa = vDrop > vf ? ((vDrop - vf) / LED_RON_OHMS) * 1000 : 0;
      const ledLit = currentMa >= 0.25;
      const ledBrightness = ledLit
        ? Math.min(1, Math.max(0.18, Math.log10(1 + currentMa) / Math.log10(1 + 18)))
        : 0;
      components[comp.id] = {
        voltageDropV: vDrop,
        currentMa,
        ledLit,
        ledBrightness,
        overCurrent: currentMa > 40,
      };
    } else if (comp.type === 'fuse') {
      const isBlown = comp.props.blown || Boolean(memory?.blownFuses.has(comp.id));
      const vDrop = finalV(`comp:${comp.id}:1`) - finalV(`comp:${comp.id}:2`);
      const currentMa = isBlown ? 0 : (vDrop / 0.1) * 1000;
      const trippedNow = !isBlown && Math.abs(currentMa) > comp.props.ratingMa;
      if (trippedNow) {
        memory?.blownFuses.add(comp.id);
        newlyBlownFuseIds.push(comp.id);
      }
      components[comp.id] = {
        voltageDropV: vDrop,
        currentMa: trippedNow ? 0 : currentMa,
        fuseBlown: isBlown || trippedNow,
      };
    } else if (comp.type === 'capacitor' || comp.type === 'polarized-capacitor') {
      const pinA = comp.type === 'capacitor' ? '1' : '+';
      const pinB = comp.type === 'capacitor' ? '2' : '-';
      const vDrop = finalV(`comp:${comp.id}:${pinA}`) - finalV(`comp:${comp.id}:${pinB}`);
      let currentMa = 0;
      if (dtSec > 0 && memory) {
        const prevVc = memory.capacitorVoltages[comp.id] ?? 0;
        const C = comp.props.capacitanceUf * 1e-6;
        currentMa = (C * (vDrop - prevVc) / dtSec) * 1000;
        memory.capacitorVoltages[comp.id] = vDrop;
      }
      components[comp.id] = {
        voltageDropV: vDrop,
        currentMa,
        reversePolarity: comp.type === 'polarized-capacitor' && vDrop < -0.5,
      };
    } else if (comp.type === 'inductor') {
      const vDrop = finalV(`comp:${comp.id}:1`) - finalV(`comp:${comp.id}:2`);
      let currentA = vDrop;
      if (dtSec > 0 && memory) {
        const L = Math.max(1e-6, comp.props.inductanceMh * 1e-3);
        const iPrev = memory.inductorCurrents[comp.id] ?? 0;
        currentA = (vDrop + (L / dtSec) * iPrev) / (1 + L / dtSec);
        memory.inductorCurrents[comp.id] = currentA;
      }
      components[comp.id] = { voltageDropV: vDrop, currentMa: currentA * 1000 };
    } else if (comp.type === 'diode' || comp.type === 'zener-diode') {
      const vDrop = finalV(`comp:${comp.id}:A`) - finalV(`comp:${comp.id}:K`);
      let currentMa = 0;
      if (comp.type === 'diode') {
        if (vDrop > comp.props.forwardVoltageV) {
          currentMa = ((vDrop - comp.props.forwardVoltageV) / DIODE_RON_OHMS) * 1000;
        }
      } else {
        if (vDrop > 0.7) {
          currentMa = ((vDrop - 0.7) / DIODE_RON_OHMS) * 1000;
        } else if (vDrop < -comp.props.zenerVoltageV) {
          currentMa = ((vDrop + comp.props.zenerVoltageV) / ZENER_RZ_OHMS) * 1000;
        }
      }
      components[comp.id] = { voltageDropV: vDrop, currentMa };
    } else if (comp.type === 'buzzer') {
      const vDrop = finalV(`comp:${comp.id}:1`) - finalV(`comp:${comp.id}:2`);
      components[comp.id] = {
        voltageDropV: vDrop,
        currentMa: vDrop,
        buzzerActive: Math.abs(vDrop) >= 1.5,
      };
    } else if (comp.type === 'multimeter') {
      const vDrop = finalV(`comp:${comp.id}:+`) - finalV(`comp:${comp.id}:-`);
      if (comp.props.mode === 'voltage') {
        components[comp.id] = {
          voltageDropV: vDrop,
          currentMa: 0,
          meterDisplay: formatMeterVoltage(vDrop),
        };
      } else if (comp.props.mode === 'current') {
        const currentMa = (vDrop / 0.1) * 1000;
        components[comp.id] = {
          voltageDropV: vDrop,
          currentMa,
          meterDisplay: formatMeterCurrent(currentMa),
        };
      } else {
        // Resistance / Continuity: R_ext = 1000 * V / (1 - V)
        let measuredOhms: number | null = null;
        if (vDrop >= -0.05 && vDrop < 0.9985) {
          measuredOhms = Math.max(0, 1000 * (Math.max(0, vDrop) / (1.0 - Math.max(0, vDrop))));
        }
        const continuityBeep = measuredOhms !== null && measuredOhms < 50;
        components[comp.id] = {
          voltageDropV: vDrop,
          currentMa: (1.0 - vDrop),
          measuredOhms,
          continuityBeep,
          meterDisplay:
            comp.props.mode === 'continuity'
              ? continuityBeep
                ? 'BEEP'
                : 'OPEN'
              : formatMeterOhms(measuredOhms),
        };
      }
    } else if (comp.type === 'bench-power-supply') {
      if (!comp.props.outputEnabled) {
        components[comp.id] = {
          voltageDropV: 0,
          currentMa: 0,
          psuVoltageV: 0,
          psuCurrentA: 0,
          psuMode: 'OFF',
        };
      } else {
        const vTerm = Math.max(0, finalV(`comp:${comp.id}:+`) - finalV(`comp:${comp.id}:-`));
        const voc = psuEffectiveVoc.get(comp.id) ?? comp.props.voltageV;
        const iOut = Math.max(0, (voc - vTerm) / 0.05);
        const isCc = Boolean(psuInCcMode.get(comp.id));
        components[comp.id] = {
          voltageDropV: vTerm,
          currentMa: iOut * 1000,
          psuVoltageV: vTerm,
          psuCurrentA: iOut,
          psuMode: isCc ? 'CC' : 'CV',
        };
      }
    } else if (comp.type === 'oscilloscope') {
      const vCh1 = finalV(`comp:${comp.id}:CH1`) - finalV(`comp:${comp.id}:GND`);
      components[comp.id] = {
        voltageDropV: vCh1,
        currentMa: 0,
      };
    } else if (comp.type === 'relay-spdt') {
      const vCoil = Math.abs(finalV(`comp:${comp.id}:COIL1`) - finalV(`comp:${comp.id}:COIL2`));
      components[comp.id] = {
        voltageDropV: vCoil,
        currentMa: (vCoil / 70) * 1000,
        relayEnergized: vCoil >= comp.props.coilVoltageV * 0.65,
      };
    } else if (comp.type === 'regulator-5v' || comp.type === 'regulator-3v3') {
      const vOut = finalV(`comp:${comp.id}:OUT`) - finalV(`comp:${comp.id}:GND`);
      components[comp.id] = {
        voltageDropV: vOut,
        currentMa: 0,
      };
    } else if (comp.type === 'l293d') {
      const vOutA = finalV(`comp:${comp.id}:OUT1`) - finalV(`comp:${comp.id}:OUT2`);
      components[comp.id] = {
        voltageDropV: vOutA,
        currentMa: 0,
      };
    } else if (comp.type === 'gas-sensor') {
      const vSup = finalV(`comp:${comp.id}:VCC`) - finalV(`comp:${comp.id}:GND`);
      const powered = vSup >= 2.5;
      components[comp.id] = {
        voltageDropV: finalV(`comp:${comp.id}:AOUT`) - finalV(`comp:${comp.id}:GND`),
        currentMa: 0,
        gasPowerLed: powered,
        gasDigitalLed: powered && comp.props.gasPpm >= 350,
      };
    } else if (comp.type === 'light-bulb') {
      const vDrop = finalV(`comp:${comp.id}:1`) - finalV(`comp:${comp.id}:2`);
      const powerW = (vDrop * vDrop) / 30;
      const bulbBrightness = Math.abs(vDrop) < 1.0 ? 0 : Math.min(1, Math.pow(powerW / 2.2, 0.55));
      components[comp.id] = {
        voltageDropV: vDrop,
        currentMa: (vDrop / 30) * 1000,
        bulbBrightness,
      };
    } else if (comp.type === 'vibration-motor') {
      const vDrop = finalV(`comp:${comp.id}:+`) - finalV(`comp:${comp.id}:-`);
      components[comp.id] = {
        voltageDropV: vDrop,
        currentMa: (vDrop / 40) * 1000,
        motorVibrating: Math.abs(vDrop) >= 1.5,
      };
    } else if (comp.type === 'dc-motor') {
      const vDrop = finalV(`comp:${comp.id}:+`) - finalV(`comp:${comp.id}:-`);
      const motorRpm = Math.abs(vDrop) < 0.7 ? 0 : Math.round(vDrop * 240);
      components[comp.id] = {
        voltageDropV: vDrop,
        currentMa: (vDrop / 12) * 1000,
        motorRpm,
      };
    } else if (comp.type === 'rgb-led') {
      const vCom = finalV(`comp:${comp.id}:COM`);
      const isAnode = comp.props.common === 'anode';
      const calcChannel = (pin: 'R' | 'G' | 'B', vf: number) => {
        const vp = finalV(`comp:${comp.id}:${pin}`);
        const vd = isAnode ? vCom - vp : vp - vCom;
        if (vd <= vf) return 0;
        const ma = ((vd - vf) / LED_RON_OHMS) * 1000;
        return ma >= 0.25 ? Math.min(1, Math.max(0.2, Math.log10(1 + ma) / Math.log10(1 + 18))) : 0;
      };
      components[comp.id] = {
        voltageDropV: 0,
        currentMa: 0,
        rgbRed: calcChannel('R', 1.9),
        rgbGreen: calcChannel('G', 2.2),
        rgbBlue: calcChannel('B', 3.0),
      };
    } else if (comp.type === 'seven-segment') {
      const vCom = finalV(`comp:${comp.id}:COM`);
      const isAnode = comp.props.common === 'anode';
      const vf = LED_VF_BY_COLOR[comp.props.color] ?? 2.0;
      const sevenSegValues = (['A', 'B', 'C', 'D', 'E', 'F', 'G', 'DP'] as const).map((seg) => {
        const vp = finalV(`comp:${comp.id}:${seg}`);
        const vd = isAnode ? vCom - vp : vp - vCom;
        return vd > vf + 0.05 ? 1 : 0;
      });
      components[comp.id] = {
        voltageDropV: 0,
        currentMa: 0,
        sevenSegValues,
      };
    }
  }

  return {
    nodeVoltages,
    components,
    newlyBlownFuseIds,
    converged,
  };
}
