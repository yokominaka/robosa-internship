/**
 * Robosa 2D Arduino Sandbox — JSON Import/Export & Autosave Serialization (v1 + v2)
 *
 * Exports canonical `CircuitState` (`version: 2`, `board: 'uno' | 'none'`) and
 * accepts both `version: 1` (auto-upgraded seamlessly) and `version: 2` files.
 */

import { isBreadboardType, isValidBreadboardHole } from './breadboardLayout';
import {
  COMPONENT_REGISTRY,
  isComponentType,
  isValidComponentPin,
  type ComponentPropsMap,
  type ComponentType,
  type LedColor,
} from './componentRegistry';
import { createBlankCircuitState } from './sandboxReducer';
import {
  CIRCUIT_SCHEMA_VERSION,
  LEGACY_CIRCUIT_SCHEMA_VERSION,
  type AnyComponentPinId,
  type CircuitState,
  type ComponentRotation,
  type SandboxComponent,
  type SupportedBoardId,
  type WireConnection,
  type WireEndpoint,
} from './types';
import { isUnoPinId } from './unoPinMap';
import { areSameEndpoint } from './wireUtils';

export const SANDBOX_AUTOSAVE_STORAGE_KEY = 'robosa_sandbox_autosave_v1' as const;

export type ParseCircuitResult =
  | { ok: true; state: CircuitState }
  | { ok: false; error: string };

const VALID_ROTATIONS: ReadonlySet<number> = new Set([0, 90, 180, 270]);
const VALID_LED_COLORS: ReadonlySet<string> = new Set<LedColor>([
  'red',
  'yellow',
  'green',
  'blue',
]);

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function slugifyFilename(name: string | undefined): string {
  const base = (name ?? 'arduino-sandbox-circuit')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return `${base || 'arduino-sandbox-circuit'}.robosa.json`;
}

// ─── Per-Component Props Validation ───────────────────────────────────────────

function parseComponentProps<T extends ComponentType>(
  type: T,
  rawProps: unknown,
  componentId: string
): { ok: true; props: ComponentPropsMap[T] } | { ok: false; error: string } {
  const defaults = COMPONENT_REGISTRY[type].defaultProps;
  if (rawProps === undefined) {
    return { ok: true, props: { ...defaults } as ComponentPropsMap[T] };
  }
  if (!isPlainObject(rawProps)) {
    return {
      ok: false,
      error: `Component "${componentId}" (${type}) has invalid props (expected an object).`,
    };
  }

  switch (type) {
    case 'resistor': {
      const dp = COMPONENT_REGISTRY.resistor.defaultProps;
      const ohms = rawProps.ohms ?? dp.ohms;
      if (!isFiniteNumber(ohms) || ohms < 1 || ohms > 10_000_000) {
        return {
          ok: false,
          error: `Resistor "${componentId}" has invalid ohms "${String(ohms)}" (expected 1–10000000).`,
        };
      }
      return {
        ok: true,
        props: { ohms } as ComponentPropsMap[T],
      };
    }

    case 'capacitor': {
      const dp = COMPONENT_REGISTRY.capacitor.defaultProps;
      const capacitanceUf = rawProps.capacitanceUf ?? dp.capacitanceUf;
      if (!isFiniteNumber(capacitanceUf) || capacitanceUf < 0.001 || capacitanceUf > 1000) {
        return {
          ok: false,
          error: `Capacitor "${componentId}" has invalid capacitanceUf "${String(capacitanceUf)}".`,
        };
      }
      return {
        ok: true,
        props: { capacitanceUf } as ComponentPropsMap[T],
      };
    }

    case 'polarized-capacitor': {
      const dp = COMPONENT_REGISTRY['polarized-capacitor'].defaultProps;
      const capacitanceUf = rawProps.capacitanceUf ?? dp.capacitanceUf;
      const voltageRatingV = rawProps.voltageRatingV ?? dp.voltageRatingV;
      if (!isFiniteNumber(capacitanceUf) || capacitanceUf < 1 || capacitanceUf > 10_000) {
        return {
          ok: false,
          error: `Polarized capacitor "${componentId}" has invalid capacitanceUf "${String(capacitanceUf)}".`,
        };
      }
      if (!isFiniteNumber(voltageRatingV) || voltageRatingV < 6 || voltageRatingV > 100) {
        return {
          ok: false,
          error: `Polarized capacitor "${componentId}" has invalid voltageRatingV "${String(voltageRatingV)}".`,
        };
      }
      return {
        ok: true,
        props: { capacitanceUf, voltageRatingV } as ComponentPropsMap[T],
      };
    }

    case 'diode': {
      const dp = COMPONENT_REGISTRY.diode.defaultProps;
      const forwardVoltageV = rawProps.forwardVoltageV ?? dp.forwardVoltageV;
      if (!isFiniteNumber(forwardVoltageV) || forwardVoltageV < 0.2 || forwardVoltageV > 1.2) {
        return {
          ok: false,
          error: `Diode "${componentId}" has invalid forwardVoltageV "${String(forwardVoltageV)}".`,
        };
      }
      return {
        ok: true,
        props: { forwardVoltageV } as ComponentPropsMap[T],
      };
    }

    case 'zener-diode': {
      const dp = COMPONENT_REGISTRY['zener-diode'].defaultProps;
      const zenerVoltageV = rawProps.zenerVoltageV ?? dp.zenerVoltageV;
      if (!isFiniteNumber(zenerVoltageV) || zenerVoltageV < 2.4 || zenerVoltageV > 24) {
        return {
          ok: false,
          error: `Zener diode "${componentId}" has invalid zenerVoltageV "${String(zenerVoltageV)}".`,
        };
      }
      return {
        ok: true,
        props: { zenerVoltageV } as ComponentPropsMap[T],
      };
    }

    case 'inductor': {
      const dp = COMPONENT_REGISTRY.inductor.defaultProps;
      const inductanceMh = rawProps.inductanceMh ?? dp.inductanceMh;
      if (!isFiniteNumber(inductanceMh) || inductanceMh < 0.01 || inductanceMh > 1000) {
        return {
          ok: false,
          error: `Inductor "${componentId}" has invalid inductanceMh "${String(inductanceMh)}".`,
        };
      }
      return {
        ok: true,
        props: { inductanceMh } as ComponentPropsMap[T],
      };
    }

    case 'dip-switch-8': {
      const dp = COMPONENT_REGISTRY['dip-switch-8'].defaultProps;
      const states = rawProps.states ?? dp.states;
      if (
        !Array.isArray(states) ||
        states.length !== 8 ||
        !states.every((s) => typeof s === 'boolean')
      ) {
        return {
          ok: false,
          error: `DIP switch "${componentId}" requires an array of 8 boolean states.`,
        };
      }
      return {
        ok: true,
        props: {
          states: [...states] as [boolean, boolean, boolean, boolean, boolean, boolean, boolean, boolean],
        } as ComponentPropsMap[T],
      };
    }

    case 'fuse': {
      const dp = COMPONENT_REGISTRY.fuse.defaultProps;
      const ratingMa = rawProps.ratingMa ?? dp.ratingMa;
      const blown = rawProps.blown ?? dp.blown;
      if (!isFiniteNumber(ratingMa) || ratingMa < 50 || ratingMa > 5000) {
        return {
          ok: false,
          error: `Fuse "${componentId}" has invalid ratingMa "${String(ratingMa)}".`,
        };
      }
      if (typeof blown !== 'boolean') {
        return {
          ok: false,
          error: `Fuse "${componentId}" requires boolean "blown".`,
        };
      }
      return {
        ok: true,
        props: { ratingMa, blown } as ComponentPropsMap[T],
      };
    }

    case 'battery-aa': {
      const dp = COMPONENT_REGISTRY['battery-aa'].defaultProps;
      const cellCount = rawProps.cellCount ?? dp.cellCount;
      if (cellCount !== 1 && cellCount !== 2 && cellCount !== 3 && cellCount !== 4) {
        return {
          ok: false,
          error: `AA battery "${componentId}" has invalid cellCount "${String(cellCount)}" (expected 1, 2, 3, or 4).`,
        };
      }
      return {
        ok: true,
        props: { cellCount } as ComponentPropsMap[T],
      };
    }

    case 'solar-cell': {
      const dp = COMPONENT_REGISTRY['solar-cell'].defaultProps;
      const sunlightPct = rawProps.sunlightPct ?? dp.sunlightPct;
      if (!isFiniteNumber(sunlightPct) || sunlightPct < 0 || sunlightPct > 100) {
        return {
          ok: false,
          error: `Solar cell "${componentId}" has invalid sunlightPct "${String(sunlightPct)}" (expected 0–100).`,
        };
      }
      return {
        ok: true,
        props: { sunlightPct } as ComponentPropsMap[T],
      };
    }

    case 'multimeter': {
      const dp = COMPONENT_REGISTRY.multimeter.defaultProps;
      const mode = rawProps.mode ?? dp.mode;
      if (
        mode !== 'voltage' &&
        mode !== 'current' &&
        mode !== 'resistance' &&
        mode !== 'continuity'
      ) {
        return {
          ok: false,
          error: `Multimeter "${componentId}" has invalid mode "${String(mode)}".`,
        };
      }
      return {
        ok: true,
        props: { mode } as ComponentPropsMap[T],
      };
    }

    case 'bench-power-supply': {
      const dp = COMPONENT_REGISTRY['bench-power-supply'].defaultProps;
      const voltageV = rawProps.voltageV ?? dp.voltageV;
      const currentLimitA = rawProps.currentLimitA ?? dp.currentLimitA;
      const outputEnabled = rawProps.outputEnabled ?? dp.outputEnabled;
      if (!isFiniteNumber(voltageV) || voltageV < 0 || voltageV > 30) {
        return {
          ok: false,
          error: `Bench power supply "${componentId}" has invalid voltageV "${String(voltageV)}" (expected 0–30).`,
        };
      }
      if (!isFiniteNumber(currentLimitA) || currentLimitA < 0.05 || currentLimitA > 5) {
        return {
          ok: false,
          error: `Bench power supply "${componentId}" has invalid currentLimitA "${String(currentLimitA)}" (expected 0.05–5).`,
        };
      }
      if (typeof outputEnabled !== 'boolean') {
        return {
          ok: false,
          error: `Bench power supply "${componentId}" requires boolean "outputEnabled".`,
        };
      }
      return {
        ok: true,
        props: { voltageV, currentLimitA, outputEnabled } as ComponentPropsMap[T],
      };
    }

    case 'oscilloscope': {
      const dp = COMPONENT_REGISTRY.oscilloscope.defaultProps;
      const timebaseMsPerDiv = rawProps.timebaseMsPerDiv ?? dp.timebaseMsPerDiv;
      const voltsPerDiv = rawProps.voltsPerDiv ?? dp.voltsPerDiv;
      if (
        timebaseMsPerDiv !== 1 &&
        timebaseMsPerDiv !== 5 &&
        timebaseMsPerDiv !== 20 &&
        timebaseMsPerDiv !== 100
      ) {
        return {
          ok: false,
          error: `Oscilloscope "${componentId}" has invalid timebaseMsPerDiv "${String(timebaseMsPerDiv)}".`,
        };
      }
      if (voltsPerDiv !== 1 && voltsPerDiv !== 2 && voltsPerDiv !== 5) {
        return {
          ok: false,
          error: `Oscilloscope "${componentId}" has invalid voltsPerDiv "${String(voltsPerDiv)}".`,
        };
      }
      return {
        ok: true,
        props: { timebaseMsPerDiv, voltsPerDiv } as ComponentPropsMap[T],
      };
    }

    case 'npn-transistor':
    case 'pnp-transistor': {
      const dp = COMPONENT_REGISTRY['npn-transistor'].defaultProps;
      const beta = rawProps.beta ?? dp.beta;
      if (!isFiniteNumber(beta) || beta < 50 || beta > 500) {
        return {
          ok: false,
          error: `Transistor "${componentId}" has invalid beta "${String(beta)}" (expected 50–500).`,
        };
      }
      return {
        ok: true,
        props: { beta } as ComponentPropsMap[T],
      };
    }

    case 'nmos-transistor': {
      const dp = COMPONENT_REGISTRY['nmos-transistor'].defaultProps;
      const thresholdV = rawProps.thresholdV ?? dp.thresholdV;
      if (!isFiniteNumber(thresholdV) || thresholdV < 1.0 || thresholdV > 5.0) {
        return {
          ok: false,
          error: `MOSFET "${componentId}" has invalid thresholdV "${String(thresholdV)}" (expected 1–5V).`,
        };
      }
      return {
        ok: true,
        props: { thresholdV } as ComponentPropsMap[T],
      };
    }

    case 'relay-spdt': {
      const dp = COMPONENT_REGISTRY['relay-spdt'].defaultProps;
      const coilVoltageV = rawProps.coilVoltageV ?? dp.coilVoltageV;
      if (coilVoltageV !== 5 && coilVoltageV !== 12) {
        return {
          ok: false,
          error: `Relay "${componentId}" has invalid coilVoltageV "${String(coilVoltageV)}" (expected 5 or 12).`,
        };
      }
      return {
        ok: true,
        props: { coilVoltageV } as ComponentPropsMap[T],
      };
    }

    case 'ldr-bare':
    case 'photodiode':
    case 'ambient-light-sensor': {
      const lightPct = rawProps.lightPct ?? 50;
      if (!isFiniteNumber(lightPct) || lightPct < 0 || lightPct > 100) {
        return { ok: false, error: `Sensor "${componentId}" has invalid lightPct "${String(lightPct)}".` };
      }
      return { ok: true, props: { lightPct } as ComponentPropsMap[T] };
    }

    case 'flex-sensor': {
      const bendDeg = rawProps.bendDeg ?? 0;
      if (!isFiniteNumber(bendDeg) || bendDeg < 0 || bendDeg > 90) {
        return { ok: false, error: `Flex sensor "${componentId}" has invalid bendDeg "${String(bendDeg)}".` };
      }
      return { ok: true, props: { bendDeg } as ComponentPropsMap[T] };
    }

    case 'force-sensor': {
      const forceN = rawProps.forceN ?? 0;
      if (!isFiniteNumber(forceN) || forceN < 0 || forceN > 10) {
        return { ok: false, error: `Force sensor "${componentId}" has invalid forceN "${String(forceN)}".` };
      }
      return { ok: true, props: { forceN } as ComponentPropsMap[T] };
    }

    case 'ir-sensor': {
      const signalActive = rawProps.signalActive ?? false;
      const lastCode = rawProps.lastCode ?? 0;
      if (typeof signalActive !== 'boolean' || !isFiniteNumber(lastCode)) {
        return { ok: false, error: `IR sensor "${componentId}" has invalid props.` };
      }
      return { ok: true, props: { signalActive, lastCode } as ComponentPropsMap[T] };
    }

    case 'pir-sensor': {
      const motionDetected = rawProps.motionDetected ?? false;
      if (typeof motionDetected !== 'boolean') {
        return { ok: false, error: `PIR sensor "${componentId}" requires boolean "motionDetected".` };
      }
      return { ok: true, props: { motionDetected } as ComponentPropsMap[T] };
    }

    case 'soil-moisture': {
      const moisturePct = rawProps.moisturePct ?? 45;
      if (!isFiniteNumber(moisturePct) || moisturePct < 0 || moisturePct > 100) {
        return { ok: false, error: `Soil sensor "${componentId}" has invalid moisturePct "${String(moisturePct)}".` };
      }
      return { ok: true, props: { moisturePct } as ComponentPropsMap[T] };
    }

    case 'gas-sensor': {
      const gasPpm = rawProps.gasPpm ?? 120;
      if (!isFiniteNumber(gasPpm) || gasPpm < 0 || gasPpm > 1000) {
        return { ok: false, error: `Gas sensor "${componentId}" has invalid gasPpm "${String(gasPpm)}".` };
      }
      return { ok: true, props: { gasPpm } as ComponentPropsMap[T] };
    }

    case 'tilt-sensor': {
      const tilted = rawProps.tilted ?? false;
      if (typeof tilted !== 'boolean') {
        return { ok: false, error: `Tilt sensor "${componentId}" requires boolean "tilted".` };
      }
      return { ok: true, props: { tilted } as ComponentPropsMap[T] };
    }

    case 'rgb-led': {
      const common = rawProps.common ?? 'cathode';
      if (common !== 'cathode' && common !== 'anode') {
        return { ok: false, error: `RGB LED "${componentId}" has invalid common "${String(common)}".` };
      }
      return { ok: true, props: { common } as ComponentPropsMap[T] };
    }

    case 'micro-servo': {
      const angle = rawProps.angle ?? 90;
      if (!isFiniteNumber(angle) || angle < 0 || angle > 180) {
        return { ok: false, error: `Servo "${componentId}" has invalid angle "${String(angle)}".` };
      }
      return { ok: true, props: { angle } as ComponentPropsMap[T] };
    }

    case 'seven-segment': {
      const color = rawProps.color ?? 'red';
      const common = rawProps.common ?? 'cathode';
      if (typeof color !== 'string' || !VALID_LED_COLORS.has(color)) {
        return { ok: false, error: `7-Segment "${componentId}" has invalid color.` };
      }
      if (common !== 'cathode' && common !== 'anode') {
        return { ok: false, error: `7-Segment "${componentId}" has invalid common.` };
      }
      return { ok: true, props: { color: color as LedColor, common } as ComponentPropsMap[T] };
    }

    case 'seven-segment-clock': {
      const color = rawProps.color ?? 'red';
      const pinMode = rawProps.pinMode ?? 'tm1637';
      if (typeof color !== 'string' || !VALID_LED_COLORS.has(color)) {
        return { ok: false, error: `Clock display "${componentId}" has invalid color.` };
      }
      if (pinMode !== 'tm1637' && pinMode !== 'parallel') {
        return { ok: false, error: `Clock display "${componentId}" has invalid pinMode.` };
      }
      return { ok: true, props: { color: color as LedColor, pinMode } as ComponentPropsMap[T] };
    }

    case 'lcd-16x2': {
      const pinMode = rawProps.pinMode ?? 'i2c';
      const background = rawProps.background ?? 'green';
      const i2cAddress = rawProps.i2cAddress ?? 0x27;
      if (pinMode !== 'i2c' && pinMode !== 'full') {
        return { ok: false, error: `LCD "${componentId}" has invalid pinMode.` };
      }
      if (background !== 'green' && background !== 'blue') {
        return { ok: false, error: `LCD "${componentId}" has invalid background.` };
      }
      if (!isFiniteNumber(i2cAddress) || i2cAddress < 0 || i2cAddress > 127) {
        return { ok: false, error: `LCD "${componentId}" has invalid i2cAddress.` };
      }
      return { ok: true, props: { pinMode, background, i2cAddress } as ComponentPropsMap[T] };
    }

    case 'slide-switch': {
      const dp = COMPONENT_REGISTRY['slide-switch'].defaultProps;
      const position = rawProps.position ?? dp.position;
      if (position !== 'left' && position !== 'right') {
        return {
          ok: false,
          error: `Slide switch "${componentId}" has invalid position "${String(position)}" (expected "left" or "right").`,
        };
      }
      return {
        ok: true,
        props: { position } as ComponentPropsMap[T],
      };
    }

    case 'led': {
      const dp = COMPONENT_REGISTRY.led.defaultProps;
      const color = rawProps.color ?? dp.color;
      if (typeof color !== 'string' || !VALID_LED_COLORS.has(color)) {
        return {
          ok: false,
          error: `LED "${componentId}" has invalid color "${String(color)}" (expected red, yellow, green, or blue).`,
        };
      }
      return {
        ok: true,
        props: { color: color as LedColor } as ComponentPropsMap[T],
      };
    }

    case 'pushbutton': {
      const dp = COMPONENT_REGISTRY.pushbutton.defaultProps;
      const color = rawProps.color ?? dp.color;
      const bounceMs = rawProps.bounceMs ?? dp.bounceMs;
      if (typeof color !== 'string' || color.trim().length === 0) {
        return {
          ok: false,
          error: `Pushbutton "${componentId}" requires a non-empty string color.`,
        };
      }
      if (!isFiniteNumber(bounceMs) || bounceMs < 0 || bounceMs > 1000) {
        return {
          ok: false,
          error: `Pushbutton "${componentId}" has invalid bounceMs "${String(bounceMs)}" (expected 0–1000).`,
        };
      }
      return {
        ok: true,
        props: { color, bounceMs } as ComponentPropsMap[T],
      };
    }

    case 'potentiometer': {
      const dp = COMPONENT_REGISTRY.potentiometer.defaultProps;
      const value = rawProps.value ?? dp.value;
      if (!isFiniteNumber(value) || value < 0 || value > 1023) {
        return {
          ok: false,
          error: `Potentiometer "${componentId}" has out-of-range value "${String(value)}" (expected 0–1023).`,
        };
      }
      return {
        ok: true,
        props: { value } as ComponentPropsMap[T],
      };
    }

    case 'ldr': {
      const dp = COMPONENT_REGISTRY.ldr.defaultProps;
      const rawAdc = rawProps.rawAdc ?? dp.rawAdc;
      if (!isFiniteNumber(rawAdc) || rawAdc < 0 || rawAdc > 1023) {
        return {
          ok: false,
          error: `LDR "${componentId}" has out-of-range rawAdc "${String(rawAdc)}" (expected 0–1023).`,
        };
      }
      return {
        ok: true,
        props: { rawAdc } as ComponentPropsMap[T],
      };
    }

    case 'tmp36': {
      const dp = COMPONENT_REGISTRY.tmp36.defaultProps;
      const celsius = rawProps.celsius ?? dp.celsius;
      if (!isFiniteNumber(celsius) || celsius < -40 || celsius > 125) {
        return {
          ok: false,
          error: `TMP36 "${componentId}" has out-of-range celsius "${String(celsius)}" (expected -40 to 125).`,
        };
      }
      return {
        ok: true,
        props: { celsius } as ComponentPropsMap[T],
      };
    }

    case 'hcsr04': {
      const dp = COMPONENT_REGISTRY.hcsr04.defaultProps;
      const distanceCm = rawProps.distanceCm ?? dp.distanceCm;
      if (!isFiniteNumber(distanceCm) || distanceCm < 2 || distanceCm > 400) {
        return {
          ok: false,
          error: `HC-SR04 "${componentId}" has out-of-range distanceCm "${String(distanceCm)}" (expected 2–400).`,
        };
      }
      return {
        ok: true,
        props: { distanceCm } as ComponentPropsMap[T],
      };
    }

    case 'buzzer': {
      const dp = COMPONENT_REGISTRY.buzzer.defaultProps;
      const frequencyHz = rawProps.frequencyHz ?? dp.frequencyHz;
      if (!isFiniteNumber(frequencyHz) || frequencyHz <= 0 || frequencyHz > 20_000) {
        return {
          ok: false,
          error: `Buzzer "${componentId}" has invalid frequencyHz "${String(frequencyHz)}" (expected 1–20000 Hz).`,
        };
      }
      return {
        ok: true,
        props: { frequencyHz } as ComponentPropsMap[T],
      };
    }

    case 'ic-triple-3in':
    case 'ic-dual-4in': {
      const gateOp = rawProps.gateOp ?? 'NAND';
      if (gateOp !== 'AND' && gateOp !== 'NAND' && gateOp !== 'OR' && gateOp !== 'NOR') {
        return { ok: false, error: `Logic gate "${componentId}" has invalid gateOp "${String(gateOp)}".` };
      }
      return { ok: true, props: { gateOp } as ComponentPropsMap[T] };
    }

    case 'breadboard-full':
    case 'breadboard-half':
    case 'breadboard-mini':
    case 'header-8pin':
    case 'usb-standard-a':
    case 'battery-9v':
    case 'battery-coin-3v':
    case 'battery-potato':
    case 'battery-lemon':
    case 'regulator-5v':
    case 'regulator-3v3':
    case 'l293d':
    case 'keypad-4x4':
    case 'light-bulb':
    case 'vibration-motor':
    case 'dc-motor':
    case 'ir-remote':
    case 'ic-74hc00':
    case 'ic-74hc08':
    case 'ic-74hc32':
    case 'ic-74hc02':
    case 'ic-74hc86':
    case 'ic-74hc04':
    case 'ic-4bit-latch':
    case 'ic-binary-counter':
    case 'ic-4bit-adder':
    case 'ic-shift-register':
    case 'ic-7seg-decoder':
    case 'ic-dual-jk-ff':
    case 'ic-dual-d-ff': {
      return {
        ok: true,
        props: {} as ComponentPropsMap[T],
      };
    }
  }
}

function parseWireEndpoint(
  rawEp: unknown,
  wireId: string,
  side: 'from' | 'to',
  board: SupportedBoardId,
  componentById: ReadonlyMap<string, SandboxComponent>
): { ok: true; endpoint: WireEndpoint } | { ok: false; error: string } {
  if (!isPlainObject(rawEp) || typeof rawEp.kind !== 'string') {
    return {
      ok: false,
      error: `Wire "${wireId}" "${side}" endpoint must be an object with a valid "kind".`,
    };
  }

  switch (rawEp.kind) {
    case 'uno': {
      if (board === 'none') {
        return {
          ok: false,
          error: `Wire "${wireId}" connects to an Arduino Uno pin while board is "none".`,
        };
      }
      if (!isUnoPinId(rawEp.unoPin)) {
        return {
          ok: false,
          error: `Wire "${wireId}" has invalid unoPin "${String(rawEp.unoPin)}".`,
        };
      }
      return {
        ok: true,
        endpoint: {
          kind: 'uno',
          unoPin: rawEp.unoPin,
          ...(typeof rawEp.socketKey === 'string' ? { socketKey: rawEp.socketKey } : {}),
        },
      };
    }

    case 'component': {
      if (typeof rawEp.componentId !== 'string') {
        return {
          ok: false,
          error: `Wire "${wireId}" "${side}" component endpoint requires string "componentId".`,
        };
      }
      const targetComp = componentById.get(rawEp.componentId);
      if (!targetComp) {
        return {
          ok: false,
          error: `Wire "${wireId}" references unknown componentId "${rawEp.componentId}".`,
        };
      }
      if (!isValidComponentPin(targetComp.type, rawEp.pinId)) {
        return {
          ok: false,
          error: `Wire "${wireId}" has invalid pinId "${String(rawEp.pinId)}" for "${targetComp.id}" (${targetComp.type}).`,
        };
      }
      return {
        ok: true,
        endpoint: {
          kind: 'component',
          componentId: rawEp.componentId,
          pinId: rawEp.pinId as AnyComponentPinId,
        },
      };
    }

    case 'breadboard': {
      if (
        typeof rawEp.componentId !== 'string' ||
        typeof rawEp.holeId !== 'string' ||
        rawEp.holeId.trim().length === 0
      ) {
        return {
          ok: false,
          error: `Wire "${wireId}" "${side}" breadboard endpoint requires valid "componentId" and "holeId".`,
        };
      }
      const targetBb = componentById.get(rawEp.componentId);
      if (!targetBb || !isBreadboardType(targetBb.type)) {
        return {
          ok: false,
          error: `Wire "${wireId}" references unknown breadboard "${rawEp.componentId}".`,
        };
      }
      if (!isValidBreadboardHole(targetBb.type, rawEp.holeId)) {
        return {
          ok: false,
          error: `Wire "${wireId}" references invalid hole "${rawEp.holeId}" on breadboard "${rawEp.componentId}".`,
        };
      }
      return {
        ok: true,
        endpoint: {
          kind: 'breadboard',
          componentId: rawEp.componentId,
          holeId: rawEp.holeId,
        },
      };
    }

    default:
      return {
        ok: false,
        error: `Wire "${wireId}" has unsupported endpoint kind "${String(rawEp.kind)}".`,
      };
  }
}

// ─── JSON Serialization & File Download ───────────────────────────────────────

export function serializeCircuitJson(state: CircuitState): string {
  const payload: CircuitState = {
    version: CIRCUIT_SCHEMA_VERSION,
    board: state.board,
    ...(state.name !== undefined ? { name: state.name } : {}),
    ...(state.boardPosition !== undefined ? { boardPosition: state.boardPosition } : {}),
    components: state.components,
    wires: state.wires,
    sketch: state.sketch,
  };
  return JSON.stringify(payload, null, 2);
}

export function exportCircuitJson(state: CircuitState, filename?: string): string {
  const json = serializeCircuitJson(state);
  const resolvedName = filename
    ? filename.endsWith('.robosa.json')
      ? filename
      : `${filename.replace(/\.json$/i, '')}.robosa.json`
    : slugifyFilename(state.name);

  if (typeof document !== 'undefined' && typeof URL !== 'undefined') {
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = resolvedName;
    anchor.style.display = 'none';
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(url);
  }

  return json;
}

// ─── Strict Schema & Hardware Netlist Deserializer (v1 + v2) ──────────────────

export function parseCircuitJson(raw: string): ParseCircuitResult {
  if (typeof raw !== 'string' || raw.trim().length === 0) {
    return { ok: false, error: 'Circuit JSON input is empty.' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch (err: unknown) {
    const detail = err instanceof Error ? err.message : String(err);
    return { ok: false, error: `Invalid JSON syntax: ${detail}` };
  }

  if (!isPlainObject(parsed)) {
    return { ok: false, error: 'Circuit root must be a JSON object.' };
  }

  const isV1 = parsed.version === LEGACY_CIRCUIT_SCHEMA_VERSION;
  const isV2 = parsed.version === CIRCUIT_SCHEMA_VERSION;
  if (!isV1 && !isV2) {
    return {
      ok: false,
      error: `Unsupported circuit schema version "${String(parsed.version)}" (expected version 1 or 2).`,
    };
  }

  const validBoard =
    parsed.board === 'uno' || (isV2 && parsed.board === 'none');
  if (!validBoard) {
    return {
      ok: false,
      error: `Unsupported board "${String(parsed.board)}" (expected "uno"${isV2 ? ' or "none"' : ''}).`,
    };
  }
  const board = parsed.board as SupportedBoardId;

  if (parsed.name !== undefined && typeof parsed.name !== 'string') {
    return { ok: false, error: 'Optional circuit "name" must be a string.' };
  }

  let boardPosition: { x: number; y: number } | undefined;
  if (parsed.boardPosition !== undefined) {
    if (
      !isPlainObject(parsed.boardPosition) ||
      !isFiniteNumber(parsed.boardPosition.x) ||
      !isFiniteNumber(parsed.boardPosition.y)
    ) {
      return {
        ok: false,
        error: 'Optional "boardPosition" must have finite numeric "x" and "y" coordinates.',
      };
    }
    boardPosition = { x: parsed.boardPosition.x, y: parsed.boardPosition.y };
  }

  if (typeof parsed.sketch !== 'string') {
    return { ok: false, error: 'Circuit "sketch" must be a string.' };
  }

  if (!Array.isArray(parsed.components)) {
    return { ok: false, error: 'Circuit "components" must be an array.' };
  }

  if (!Array.isArray(parsed.wires)) {
    return { ok: false, error: 'Circuit "wires" must be an array.' };
  }

  // Validate components
  const components: SandboxComponent[] = [];
  const componentById = new Map<string, SandboxComponent>();

  for (let i = 0; i < parsed.components.length; i++) {
    const item = parsed.components[i];
    if (!isPlainObject(item)) {
      return { ok: false, error: `Component at index ${i} must be an object.` };
    }

    if (typeof item.id !== 'string' || item.id.trim().length === 0) {
      return { ok: false, error: `Component at index ${i} is missing a valid string "id".` };
    }

    if (componentById.has(item.id)) {
      return { ok: false, error: `Duplicate component id "${item.id}".` };
    }

    if (!isComponentType(item.type)) {
      return {
        ok: false,
        error: `Component "${item.id}" has unsupported type "${String(item.type)}".`,
      };
    }

    if (!isFiniteNumber(item.x) || !isFiniteNumber(item.y)) {
      return {
        ok: false,
        error: `Component "${item.id}" requires finite numeric "x" and "y" coordinates.`,
      };
    }

    let rotation: ComponentRotation | undefined;
    if (item.rotation !== undefined) {
      if (!isFiniteNumber(item.rotation) || !VALID_ROTATIONS.has(item.rotation)) {
        return {
          ok: false,
          error: `Component "${item.id}" has invalid rotation "${String(item.rotation)}" (expected 0, 90, 180, or 270).`,
        };
      }
      rotation = item.rotation as ComponentRotation;
    }

    if (item.label !== undefined && typeof item.label !== 'string') {
      return {
        ok: false,
        error: `Component "${item.id}" optional "label" must be a string.`,
      };
    }

    const propsResult = parseComponentProps(item.type, item.props, item.id);
    if (!propsResult.ok) {
      return propsResult;
    }

    const validatedComponent = {
      id: item.id,
      type: item.type,
      x: item.x,
      y: item.y,
      ...(rotation !== undefined ? { rotation } : {}),
      ...(item.label !== undefined ? { label: item.label } : {}),
      props: propsResult.props,
    } as SandboxComponent;

    components.push(validatedComponent);
    componentById.set(validatedComponent.id, validatedComponent);
  }

  // Validate wires (supporting both v1 legacy format and v2 generalized endpoint format)
  const wires: WireConnection[] = [];
  const wireIdSet = new Set<string>();

  for (let i = 0; i < parsed.wires.length; i++) {
    const item = parsed.wires[i];
    if (!isPlainObject(item)) {
      return { ok: false, error: `Wire at index ${i} must be an object.` };
    }

    if (typeof item.id !== 'string' || item.id.trim().length === 0) {
      return { ok: false, error: `Wire at index ${i} is missing a valid string "id".` };
    }

    if (wireIdSet.has(item.id)) {
      return { ok: false, error: `Duplicate wire id "${item.id}".` };
    }

    if (item.color !== undefined && typeof item.color !== 'string') {
      return {
        ok: false,
        error: `Wire "${item.id}" optional "color" must be a string.`,
      };
    }

    let fromEp: WireEndpoint;
    let toEp: WireEndpoint;

    if ('from' in item && 'to' in item) {
      const parsedFrom = parseWireEndpoint(item.from, item.id, 'from', board, componentById);
      if (!parsedFrom.ok) return parsedFrom;
      const parsedTo = parseWireEndpoint(item.to, item.id, 'to', board, componentById);
      if (!parsedTo.ok) return parsedTo;
      if (areSameEndpoint(parsedFrom.endpoint, parsedTo.endpoint)) {
        return {
          ok: false,
          error: `Wire "${item.id}" cannot connect an endpoint directly to itself.`,
        };
      }
      fromEp = parsedFrom.endpoint;
      toEp = parsedTo.endpoint;
    } else {
      // Legacy Schema v1 wire ({ componentId, componentPin, unoPin }) -> upgrade to v2!
      if (typeof item.componentId !== 'string') {
        return { ok: false, error: `Wire "${item.id}" is missing string "componentId".` };
      }
      const targetComponent = componentById.get(item.componentId);
      if (!targetComponent) {
        return {
          ok: false,
          error: `Wire "${item.id}" references unknown componentId "${item.componentId}".`,
        };
      }
      if (!isValidComponentPin(targetComponent.type, item.componentPin)) {
        return {
          ok: false,
          error: `Wire "${item.id}" has invalid componentPin "${String(item.componentPin)}" for component "${targetComponent.id}" (${targetComponent.type}).`,
        };
      }
      if (!isUnoPinId(item.unoPin)) {
        return {
          ok: false,
          error: `Wire "${item.id}" has invalid unoPin "${String(item.unoPin)}".`,
        };
      }
      fromEp = {
        kind: 'component',
        componentId: item.componentId,
        pinId: item.componentPin as AnyComponentPinId,
      };
      toEp = {
        kind: 'uno',
        unoPin: item.unoPin,
      };
    }

    const validatedWire: WireConnection = {
      id: item.id,
      from: fromEp,
      to: toEp,
      ...(item.color !== undefined ? { color: item.color } : {}),
    };

    wires.push(validatedWire);
    wireIdSet.add(validatedWire.id);
  }

  const state: CircuitState = {
    version: CIRCUIT_SCHEMA_VERSION,
    board,
    ...(parsed.name !== undefined ? { name: parsed.name } : {}),
    ...(boardPosition !== undefined ? { boardPosition } : {}),
    components,
    wires,
    sketch: parsed.sketch,
  };

  return { ok: true, state };
}

// ─── LocalStorage Autosave Helpers ────────────────────────────────────────────

export function saveAutosaveCircuit(state: CircuitState): boolean {
  if (typeof window === 'undefined' || !window.localStorage) {
    return false;
  }
  try {
    window.localStorage.setItem(SANDBOX_AUTOSAVE_STORAGE_KEY, serializeCircuitJson(state));
    return true;
  } catch {
    return false;
  }
}

export function loadAutosaveCircuit(): ParseCircuitResult | null {
  if (typeof window === 'undefined' || !window.localStorage) {
    return null;
  }
  try {
    const raw = window.localStorage.getItem(SANDBOX_AUTOSAVE_STORAGE_KEY);
    if (raw === null) return null;
    return parseCircuitJson(raw);
  } catch (err: unknown) {
    const detail = err instanceof Error ? err.message : String(err);
    return { ok: false, error: `Failed to read autosave from localStorage: ${detail}` };
  }
}

export function clearAutosaveCircuit(): void {
  if (typeof window === 'undefined' || !window.localStorage) {
    return;
  }
  try {
    window.localStorage.removeItem(SANDBOX_AUTOSAVE_STORAGE_KEY);
  } catch {
    // Ignore storage access errors in restricted environments
  }
}

export function resetAutosaveCircuit(
  fallbackState: CircuitState = createBlankCircuitState()
): CircuitState {
  clearAutosaveCircuit();
  return fallbackState;
}
