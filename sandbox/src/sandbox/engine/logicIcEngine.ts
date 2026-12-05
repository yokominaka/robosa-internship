/**
 * Robosa 2D Arduino Sandbox — Digital Logic IC Simulation Engine
 *
 * Implements CMOS truth tables, BCD decoding, 4-bit binary addition, and
 * edge-triggered sequential state machines for all 15 Milestone 8 DIP ICs.
 *
 * Design highlights:
 * - Powered check: VCC - GND >= 2.5V (standard 74HC / CD4000 supply range).
 * - Logic threshold: V_IH = 0.5 * V_supply.
 * - Multi-iteration MNA safety: `evaluateLogicIc` is pure with respect to
 *   committed sequential state (`state` is NOT mutated mid-iteration); it
 *   returns a `nextState` snapshot that `electricalSolver.ts` commits once
 *   after MNA convergence for the timestep so flip-flops/counters never
 *   double-clock within a single frame.
 */

import type { LogicGateOp } from '../componentRegistry';
import type { SandboxComponent } from '../types';

export const LOGIC_IC_TYPES = [
  'ic-74hc00',
  'ic-74hc08',
  'ic-74hc32',
  'ic-74hc02',
  'ic-74hc86',
  'ic-74hc04',
  'ic-triple-3in',
  'ic-dual-4in',
  'ic-4bit-latch',
  'ic-binary-counter',
  'ic-4bit-adder',
  'ic-shift-register',
  'ic-7seg-decoder',
  'ic-dual-jk-ff',
  'ic-dual-d-ff',
] as const;

export type LogicIcType = (typeof LOGIC_IC_TYPES)[number];

const LOGIC_IC_SET = new Set<string>(LOGIC_IC_TYPES);

export function isLogicIcType(type: string): type is LogicIcType {
  return LOGIC_IC_SET.has(type);
}

/** Persistent per-component sequential state stored inside ElectricalSolverMemory. */
export interface LogicIcRuntimeState {
  /** 74HC75 4-bit latch outputs */
  latchQ?: [boolean, boolean, boolean, boolean];
  /** 74HC93 4-bit binary counter state (q0 = bit 0, q123 = bits 1..3) */
  counterQ0?: boolean;
  counterQ123?: number;
  prevCp0?: boolean;
  prevCp1?: boolean;
  /** 74HC595 8-bit shift & storage registers */
  shiftReg?: number;
  storageReg?: number;
  prevShcp?: boolean;
  prevStcp?: boolean;
  /** CD4511 latched 4-bit BCD nibble (0..15) */
  bcdLatch?: number;
  /** 74HC73 / 74HC74 Dual Flip-Flop Q outputs and previous clocks */
  ffQ1?: boolean;
  ffQ2?: boolean;
  prevClk1?: boolean;
  prevClk2?: boolean;
}

export interface LogicIcOutputDrive {
  pin: string;
  /** Driven logic level (`true` = VCC, `false` = GND, `null` = High-Z tri-state) */
  level: boolean | null;
}

export interface LogicIcEvaluation {
  powered: boolean;
  vccPin: string;
  gndPin: string;
  vSupply: number;
  /** Optional gentle internal pull-up/pull-down bias pins (100kOhm) so unwired control pins default safely */
  weakPullUps: string[];
  weakPullDowns: string[];
  outputs: LogicIcOutputDrive[];
  nextState?: LogicIcRuntimeState;
}

/** Standard CD4511 active-high 7-segment BCD lookup: [a, b, c, d, e, f, g] */
const CD4511_SEGMENTS: readonly (readonly number[])[] = [
  [1, 1, 1, 1, 1, 1, 0], // 0
  [0, 1, 1, 0, 0, 0, 0], // 1
  [1, 1, 0, 1, 1, 0, 1], // 2
  [1, 1, 1, 1, 0, 0, 1], // 3
  [0, 1, 1, 0, 0, 1, 1], // 4
  [1, 0, 1, 1, 0, 1, 1], // 5
  [0, 0, 1, 1, 1, 1, 1], // 6 (CD4511 standard: no top bar on 6)
  [1, 1, 1, 0, 0, 0, 0], // 7
  [1, 1, 1, 1, 1, 1, 1], // 8
  [1, 1, 1, 0, 0, 1, 1], // 9 (CD4511 standard: no bottom tail on 9)
];

function evalMultiInputGate(op: LogicGateOp, inputs: boolean[]): boolean {
  switch (op) {
    case 'AND':
      return inputs.every(Boolean);
    case 'NAND':
      return !inputs.every(Boolean);
    case 'OR':
      return inputs.some(Boolean);
    case 'NOR':
      return !inputs.some(Boolean);
  }
}

/**
 * Evaluates a placed digital Logic IC against current MNA node voltages.
 *
 * @param comp Placed Sandbox component (must satisfy `isLogicIcType(comp.type)`)
 * @param readPinV Helper returning voltage (V) of a named pin on `comp`
 * @param prevState Previously committed sequential state (read-only during iteration)
 */
export function evaluateLogicIc(
  comp: SandboxComponent,
  readPinV: (pinId: string) => number,
  prevState?: LogicIcRuntimeState
): LogicIcEvaluation {
  const vccPin = 'VCC';
  const gndPin = 'GND';
  const vGnd = readPinV(gndPin);
  const vSupply = readPinV(vccPin) - vGnd;
  const powered = vSupply >= 2.5;
  const thresh = vSupply * 0.5;

  const isHigh = (pinId: string): boolean => readPinV(pinId) - vGnd >= thresh;

  // Weak internal bias pins for active-low control inputs so beginners aren't tripped up
  let weakPullUps: string[] = [];
  let weakPullDowns: string[] = [];

  if (comp.type === 'ic-shift-register') {
    weakPullUps = ['MR'];
    weakPullDowns = ['OE'];
  } else if (comp.type === 'ic-7seg-decoder') {
    weakPullUps = ['LT', 'BI'];
    weakPullDowns = ['LE'];
  } else if (comp.type === 'ic-dual-jk-ff') {
    weakPullUps = ['1CLR', '2CLR'];
  } else if (comp.type === 'ic-dual-d-ff') {
    weakPullUps = ['1CLR', '1SET', '2CLR', '2SET'];
  } else if (comp.type === 'ic-binary-counter') {
    weakPullDowns = ['MR1', 'MR2'];
  }

  if (!powered) {
    return {
      powered: false,
      vccPin,
      gndPin,
      vSupply: Math.max(0, vSupply),
      weakPullUps,
      weakPullDowns,
      outputs: [],
      nextState: prevState,
    };
  }

  const outputs: LogicIcOutputDrive[] = [];
  let nextState: LogicIcRuntimeState | undefined = prevState;

  switch (comp.type) {
    case 'ic-74hc00': {
      for (const n of ['1', '2', '3', '4'] as const) {
        outputs.push({ pin: `${n}Y`, level: !(isHigh(`${n}A`) && isHigh(`${n}B`)) });
      }
      break;
    }

    case 'ic-74hc08': {
      for (const n of ['1', '2', '3', '4'] as const) {
        outputs.push({ pin: `${n}Y`, level: isHigh(`${n}A`) && isHigh(`${n}B`) });
      }
      break;
    }

    case 'ic-74hc32': {
      for (const n of ['1', '2', '3', '4'] as const) {
        outputs.push({ pin: `${n}Y`, level: isHigh(`${n}A`) || isHigh(`${n}B`) });
      }
      break;
    }

    case 'ic-74hc02': {
      for (const n of ['1', '2', '3', '4'] as const) {
        outputs.push({ pin: `${n}Y`, level: !(isHigh(`${n}A`) || isHigh(`${n}B`)) });
      }
      break;
    }

    case 'ic-74hc86': {
      for (const n of ['1', '2', '3', '4'] as const) {
        outputs.push({ pin: `${n}Y`, level: isHigh(`${n}A`) !== isHigh(`${n}B`) });
      }
      break;
    }

    case 'ic-74hc04': {
      for (const n of ['1', '2', '3', '4', '5', '6'] as const) {
        outputs.push({ pin: `${n}Y`, level: !isHigh(`${n}A`) });
      }
      break;
    }

    case 'ic-triple-3in': {
      const op = comp.props.gateOp;
      for (const n of ['1', '2', '3'] as const) {
        outputs.push({
          pin: `${n}Y`,
          level: evalMultiInputGate(op, [isHigh(`${n}A`), isHigh(`${n}B`), isHigh(`${n}C`)]),
        });
      }
      break;
    }

    case 'ic-dual-4in': {
      const op = comp.props.gateOp;
      for (const n of ['1', '2'] as const) {
        outputs.push({
          pin: `${n}Y`,
          level: evalMultiInputGate(op, [
            isHigh(`${n}A`),
            isHigh(`${n}B`),
            isHigh(`${n}C`),
            isHigh(`${n}D`),
          ]),
        });
      }
      break;
    }

    case 'ic-4bit-latch': {
      const prevQ: [boolean, boolean, boolean, boolean] = prevState?.latchQ
        ? [...prevState.latchQ]
        : [false, false, false, false];
      const le12 = isHigh('LE12');
      const le34 = isHigh('LE34');
      const q: [boolean, boolean, boolean, boolean] = [
        le12 ? isHigh('D1') : prevQ[0],
        le12 ? isHigh('D2') : prevQ[1],
        le34 ? isHigh('D3') : prevQ[2],
        le34 ? isHigh('D4') : prevQ[3],
      ];
      outputs.push(
        { pin: 'Q1', level: q[0] },
        { pin: 'Q1N', level: !q[0] },
        { pin: 'Q2', level: q[1] },
        { pin: 'Q2N', level: !q[1] },
        { pin: 'Q3', level: q[2] },
        { pin: 'Q3N', level: !q[2] },
        { pin: 'Q4', level: q[3] },
        { pin: 'Q4N', level: !q[3] }
      );
      nextState = { ...prevState, latchQ: q };
      break;
    }

    case 'ic-binary-counter': {
      const mr1 = isHigh('MR1');
      const mr2 = isHigh('MR2');
      const cp0 = isHigh('CP0');
      const cp1 = isHigh('CP1');

      let q0 = prevState?.counterQ0 ?? false;
      let q123 = prevState?.counterQ123 ?? 0;
      const prevCp0 = prevState?.prevCp0 ?? false;
      const prevCp1 = prevState?.prevCp1 ?? false;

      if (mr1 && mr2) {
        q0 = false;
        q123 = 0;
      } else {
        // 74HC93 clocks on falling edges (HIGH -> LOW)
        const cp0Fell = prevCp0 && !cp0;
        const cp1Fell = prevCp1 && !cp1;
        if (cp0Fell) {
          q0 = !q0;
        }
        if (cp1Fell) {
          q123 = (q123 + 1) & 0x07;
        }
      }

      outputs.push(
        { pin: 'Q0', level: q0 },
        { pin: 'Q1', level: (q123 & 0x01) !== 0 },
        { pin: 'Q2', level: (q123 & 0x02) !== 0 },
        { pin: 'Q3', level: (q123 & 0x04) !== 0 }
      );
      nextState = {
        ...prevState,
        counterQ0: q0,
        counterQ123: q123,
        prevCp0: cp0,
        prevCp1: cp1,
      };
      break;
    }

    case 'ic-4bit-adder': {
      const a =
        (isHigh('A0') ? 1 : 0) |
        (isHigh('A1') ? 2 : 0) |
        (isHigh('A2') ? 4 : 0) |
        (isHigh('A3') ? 8 : 0);
      const b =
        (isHigh('B0') ? 1 : 0) |
        (isHigh('B1') ? 2 : 0) |
        (isHigh('B2') ? 4 : 0) |
        (isHigh('B3') ? 8 : 0);
      const c0 = isHigh('C0') ? 1 : 0;
      const sum = a + b + c0;
      outputs.push(
        { pin: 'S0', level: (sum & 1) !== 0 },
        { pin: 'S1', level: (sum & 2) !== 0 },
        { pin: 'S2', level: (sum & 4) !== 0 },
        { pin: 'S3', level: (sum & 8) !== 0 },
        { pin: 'C4', level: (sum & 16) !== 0 }
      );
      break;
    }

    case 'ic-shift-register': {
      const ds = isHigh('DS');
      const shcp = isHigh('SHCP');
      const stcp = isHigh('STCP');
      const mrHigh = isHigh('MR'); // active-low master reset
      const oeHigh = isHigh('OE'); // active-low output enable

      let shiftReg = prevState?.shiftReg ?? 0;
      let storageReg = prevState?.storageReg ?? 0;
      const prevShcp = prevState?.prevShcp ?? false;
      const prevStcp = prevState?.prevStcp ?? false;

      if (!mrHigh) {
        shiftReg = 0;
      } else if (!prevShcp && shcp) {
        // Rising edge on SHCP shifts DS into bit 0 (Q0), shifting Q0->Q1..Q7
        shiftReg = ((shiftReg << 1) | (ds ? 1 : 0)) & 0xff;
      }

      if (!prevStcp && stcp) {
        // Rising edge on STCP latches shift register to output storage register
        storageReg = shiftReg;
      }

      for (let bit = 0; bit < 8; bit++) {
        outputs.push({
          pin: `Q${bit}`,
          level: oeHigh ? null : ((storageReg >> bit) & 1) !== 0,
        });
      }
      // Serial cascade output Q7S reflects bit 7 of the shift register regardless of OE
      outputs.push({ pin: 'Q7S', level: ((shiftReg >> 7) & 1) !== 0 });

      nextState = {
        ...prevState,
        shiftReg,
        storageReg,
        prevShcp: shcp,
        prevStcp: stcp,
      };
      break;
    }

    case 'ic-7seg-decoder': {
      const ltHigh = isHigh('LT'); // active-low Lamp Test
      const biHigh = isHigh('BI'); // active-low Blanking Input
      const leHigh = isHigh('LE'); // LOW = transparent, HIGH = latched

      const liveBcd =
        (isHigh('A') ? 1 : 0) |
        (isHigh('B') ? 2 : 0) |
        (isHigh('C') ? 4 : 0) |
        (isHigh('D') ? 8 : 0);

      const bcd = leHigh ? (prevState?.bcdLatch ?? liveBcd) : liveBcd;

      let pattern: readonly number[];
      if (!ltHigh) {
        pattern = [1, 1, 1, 1, 1, 1, 1];
      } else if (!biHigh) {
        pattern = [0, 0, 0, 0, 0, 0, 0];
      } else {
        pattern = bcd <= 9 ? CD4511_SEGMENTS[bcd] : [0, 0, 0, 0, 0, 0, 0];
      }

      const segPins = ['a', 'b', 'c', 'd', 'e', 'f', 'g'] as const;
      for (let i = 0; i < segPins.length; i++) {
        outputs.push({ pin: segPins[i], level: pattern[i] === 1 });
      }

      nextState = { ...prevState, bcdLatch: bcd };
      break;
    }

    case 'ic-dual-jk-ff': {
      const evalJk = (
        j: boolean,
        k: boolean,
        clk: boolean,
        clrHigh: boolean,
        prevQ: boolean,
        prevClk: boolean
      ): boolean => {
        if (!clrHigh) return false;
        if (prevClk && !clk) {
          // Falling edge triggered
          if (j && k) return !prevQ;
          if (j && !k) return true;
          if (!j && k) return false;
        }
        return prevQ;
      };

      const clk1 = isHigh('1CLK');
      const clk2 = isHigh('2CLK');
      const q1 = evalJk(
        isHigh('1J'),
        isHigh('1K'),
        clk1,
        isHigh('1CLR'),
        prevState?.ffQ1 ?? false,
        prevState?.prevClk1 ?? false
      );
      const q2 = evalJk(
        isHigh('2J'),
        isHigh('2K'),
        clk2,
        isHigh('2CLR'),
        prevState?.ffQ2 ?? false,
        prevState?.prevClk2 ?? false
      );

      outputs.push(
        { pin: '1Q', level: q1 },
        { pin: '1QN', level: !q1 },
        { pin: '2Q', level: q2 },
        { pin: '2QN', level: !q2 }
      );
      nextState = {
        ...prevState,
        ffQ1: q1,
        ffQ2: q2,
        prevClk1: clk1,
        prevClk2: clk2,
      };
      break;
    }

    case 'ic-dual-d-ff': {
      const evalD = (
        d: boolean,
        clk: boolean,
        setHigh: boolean,
        clrHigh: boolean,
        prevQ: boolean,
        prevClk: boolean
      ): { q: boolean; qn: boolean; nextQ: boolean } => {
        if (!setHigh && !clrHigh) {
          return { q: true, qn: true, nextQ: true };
        }
        if (!setHigh) {
          return { q: true, qn: false, nextQ: true };
        }
        if (!clrHigh) {
          return { q: false, qn: true, nextQ: false };
        }
        const nextQ = !prevClk && clk ? d : prevQ;
        return { q: nextQ, qn: !nextQ, nextQ };
      };

      const clk1 = isHigh('1CLK');
      const clk2 = isHigh('2CLK');
      const r1 = evalD(
        isHigh('1D'),
        clk1,
        isHigh('1SET'),
        isHigh('1CLR'),
        prevState?.ffQ1 ?? false,
        prevState?.prevClk1 ?? false
      );
      const r2 = evalD(
        isHigh('2D'),
        clk2,
        isHigh('2SET'),
        isHigh('2CLR'),
        prevState?.ffQ2 ?? false,
        prevState?.prevClk2 ?? false
      );

      outputs.push(
        { pin: '1Q', level: r1.q },
        { pin: '1QN', level: r1.qn },
        { pin: '2Q', level: r2.q },
        { pin: '2QN', level: r2.qn }
      );
      nextState = {
        ...prevState,
        ffQ1: r1.nextQ,
        ffQ2: r2.nextQ,
        prevClk1: clk1,
        prevClk2: clk2,
      };
      break;
    }

    default:
      break;
  }

  return {
    powered: true,
    vccPin,
    gndPin,
    vSupply,
    weakPullUps,
    weakPullDowns,
    outputs,
    nextState,
  };
}
