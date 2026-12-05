/**
 * Robosa 2D Arduino Sandbox — Verified Component Registry
 *
 * Defines palette categories, hardware metadata, exposed logical pin IDs,
 * electrical signal roles, value constraints, and default props for
 * `wokwi-arduino-uno` and Sandbox peripheral parts.
 */

import { UNO_PIN_IDS, UNO_PIN_MAP, type UnoPinId, type UnoPinMetadata } from './unoPinMap';

// ─── Palette Categories (9 Expansion Categories) ──────────────────────────────

export const PALETTE_CATEGORY_IDS = [
  'general',
  'breadboards',
  'inputs',
  'outputs',
  'power',
  'instruments',
  'power-control',
  'connectors',
  'logic',
] as const;

export type PaletteCategoryId = (typeof PALETTE_CATEGORY_IDS)[number];

export interface PaletteCategoryMetadata {
  id: PaletteCategoryId;
  label: string;
  description: string;
}

export const PALETTE_CATEGORIES: readonly PaletteCategoryMetadata[] = [
  {
    id: 'general',
    label: 'General Purpose',
    description: 'Resistors, capacitors, diodes, coils, and switches for everyday circuits.',
  },
  {
    id: 'breadboards',
    label: 'Breadboards',
    description: 'Plug-in prototyping boards in full, half, and mini sizes.',
  },
  {
    id: 'inputs',
    label: 'Input Sensors',
    description: 'Buttons, dials, light, distance, heat, moisture, gas, and keypad inputs.',
  },
  {
    id: 'outputs',
    label: 'Outputs & Displays',
    description: 'LEDs, bulbs, motors, servos, buzzers, remotes, and digital screens.',
  },
  {
    id: 'power',
    label: 'Power & Batteries',
    description: '9V, AA, coin cell, solar, potato, and lemon batteries.',
  },
  {
    id: 'instruments',
    label: 'Instruments',
    description: 'Multimeter, bench power supply, and live waveform oscilloscope.',
  },
  {
    id: 'power-control',
    label: 'Power Control',
    description: 'Transistors, MOSFETs, relays, voltage regulators, and motor drivers.',
  },
  {
    id: 'connectors',
    label: 'Connectors',
    description: 'Pin headers and USB power breakout connectors.',
  },
  {
    id: 'logic',
    label: 'Logic Chips',
    description: 'Logic gates, latches, counters, adders, shift registers, and flip-flops.',
  },
];

// ─── Component Type Identifiers & Wokwi Element Tags ──────────────────────────

export const COMPONENT_TYPES = [
  'resistor',
  'capacitor',
  'polarized-capacitor',
  'diode',
  'zener-diode',
  'inductor',
  'slide-switch',
  'dip-switch-8',
  'fuse',
  'led',
  'pushbutton',
  'potentiometer',
  'ldr',
  'tmp36',
  'hcsr04',
  'buzzer',
  'breadboard-full',
  'breadboard-half',
  'breadboard-mini',
  'header-8pin',
  'usb-standard-a',
  'battery-9v',
  'battery-aa',
  'battery-coin-3v',
  'solar-cell',
  'battery-potato',
  'battery-lemon',
  'multimeter',
  'bench-power-supply',
  'oscilloscope',
  'npn-transistor',
  'pnp-transistor',
  'nmos-transistor',
  'relay-spdt',
  'regulator-5v',
  'regulator-3v3',
  'l293d',
  'ldr-bare',
  'photodiode',
  'ambient-light-sensor',
  'flex-sensor',
  'force-sensor',
  'ir-sensor',
  'pir-sensor',
  'soil-moisture',
  'gas-sensor',
  'tilt-sensor',
  'keypad-4x4',
  'rgb-led',
  'light-bulb',
  'vibration-motor',
  'dc-motor',
  'micro-servo',
  'ir-remote',
  'seven-segment',
  'seven-segment-clock',
  'lcd-16x2',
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

export type ComponentType = (typeof COMPONENT_TYPES)[number];

export type WokwiBoardTag = 'wokwi-arduino-uno';

export type WokwiComponentTag =
  | 'wokwi-resistor'
  | 'wokwi-slide-switch'
  | 'wokwi-dip-switch-8'
  | 'wokwi-led'
  | 'wokwi-pushbutton'
  | 'wokwi-potentiometer'
  | 'wokwi-photoresistor-sensor'
  | 'wokwi-ntc-temperature-sensor'
  | 'wokwi-hc-sr04'
  | 'wokwi-buzzer'
  | 'wokwi-ir-receiver'
  | 'wokwi-pir-motion-sensor'
  | 'wokwi-gas-sensor'
  | 'wokwi-tilt-switch'
  | 'wokwi-membrane-keypad'
  | 'wokwi-rgb-led'
  | 'wokwi-servo'
  | 'wokwi-ir-remote'
  | 'wokwi-7segment'
  | 'wokwi-lcd1602'
  | 'robosa-breadboard'
  | 'robosa-pin-header'
  | 'robosa-usb-a'
  | 'robosa-passive-svg'
  | 'robosa-power-svg'
  | 'robosa-instrument-svg'
  | 'robosa-power-control-svg'
  | 'robosa-sensor-svg'
  | 'robosa-output-svg'
  | 'robosa-logic-ic-svg';

export type WokwiElementTag = WokwiBoardTag | WokwiComponentTag;

// ─── Electrical Signal Roles ──────────────────────────────────────────────────

export type PinSignalRole =
  | 'passive'
  | 'vcc'
  | 'gnd'
  | 'digital_drive'
  | 'digital_sense'
  | 'analog_sense';

export interface ComponentPinDefinition<TPinId extends string = string> {
  id: TPinId;
  label: string;
  role: PinSignalRole;
  required: boolean;
  description: string;
}

// ─── Per-Component Props & Pin ID Maps ────────────────────────────────────────

export type LedColor = 'red' | 'yellow' | 'green' | 'blue';

export interface ResistorProps {
  /** Resistance in Ohms (`1` – `10_000_000`) */
  ohms: number;
}

export interface CapacitorProps {
  /** Capacitance in microfarads (`0.001` – `1000`) */
  capacitanceUf: number;
}

export interface PolarizedCapacitorProps {
  /** Capacitance in microfarads (`1` – `10000`) */
  capacitanceUf: number;
  /** Maximum rated DC voltage */
  voltageRatingV: number;
}

export interface DiodeProps {
  /** Forward voltage drop in volts (`0.2` – `1.2`) */
  forwardVoltageV: number;
}

export interface ZenerDiodeProps {
  /** Reverse breakdown clamping voltage (`2.4` – `24`) */
  zenerVoltageV: number;
}

export interface InductorProps {
  /** Inductance in millihenries (`0.01` – `1000`) */
  inductanceMh: number;
}

export interface DipSwitch8Props {
  /** Eight independent SPST switch states (`true` = closed / ON) */
  states: [boolean, boolean, boolean, boolean, boolean, boolean, boolean, boolean];
}

export interface FuseProps {
  /** Blow current rating in milliamps (`50` – `5000`) */
  ratingMa: number;
  /** True once current exceeded the rating and melted the filament */
  blown: boolean;
}

export interface BatteryAaProps {
  /** Number of 1.5V AA cells wired in series (`1` – `4`) */
  cellCount: 1 | 2 | 3 | 4;
}

export interface SolarCellProps {
  /** Sunlight intensity percentage (`0` – `100`) */
  sunlightPct: number;
}

export type MultimeterMode = 'voltage' | 'current' | 'resistance' | 'continuity';

export interface MultimeterProps {
  mode: MultimeterMode;
}

export interface BenchPowerSupplyProps {
  /** Target output voltage (`0` – `30` V) */
  voltageV: number;
  /** Maximum current limit (`0.05` – `5.0` A) */
  currentLimitA: number;
  /** Master output toggle */
  outputEnabled: boolean;
}

export interface OscilloscopeProps {
  timebaseMsPerDiv: 1 | 5 | 20 | 100;
  voltsPerDiv: 1 | 2 | 5;
}

export interface BjtTransistorProps {
  /** DC current gain hFE (`50` – `500`) */
  beta: number;
}

export interface NmosTransistorProps {
  /** Gate-Source threshold voltage (`1.0` – `5.0` V) */
  thresholdV: number;
}

export interface RelaySpdtProps {
  /** Nominal coil activation voltage (`5` or `12` V) */
  coilVoltageV: 5 | 12;
}

export interface LightPctSensorProps {
  /** Illumination percentage (`0` – `100`) */
  lightPct: number;
}

export interface FlexSensorProps {
  /** Bend angle in degrees (`0` – `90`) */
  bendDeg: number;
}

export interface ForceSensorProps {
  /** Applied finger force in Newtons (`0` – `10`) */
  forceN: number;
}

export interface IrSensorProps {
  /** Simulated IR signal pulse active */
  signalActive: boolean;
  /** Last NEC command code received (0-255) */
  lastCode: number;
}

export interface PirSensorProps {
  /** True while motion is detected in front of the dome */
  motionDetected: boolean;
}

export interface SoilMoistureProps {
  /** Soil moisture percentage (`0` – `100`) */
  moisturePct: number;
}

export interface GasSensorProps {
  /** Simulated combustible gas / smoke concentration (`0` – `1000` ppm) */
  gasPpm: number;
}

export interface TiltSensorProps {
  /** True when module is tilted */
  tilted: boolean;
}

export interface RgbLedProps {
  common: 'cathode' | 'anode';
}

export interface MicroServoProps {
  /** Preview / idle angle (`0` – `180` degrees) */
  angle: number;
}

export interface SevenSegmentProps {
  color: LedColor;
  common: 'cathode' | 'anode';
}

export interface SevenSegmentClockProps {
  color: LedColor;
  pinMode: 'tm1637' | 'parallel';
}

export interface Lcd16x2Props {
  pinMode: 'i2c' | 'full';
  background: 'green' | 'blue';
  i2cAddress: number;
}

export type LogicGateOp = 'AND' | 'NAND' | 'OR' | 'NOR';

export interface ConfigurableGateProps {
  /** Selected Boolean gate operation for all gates inside the package */
  gateOp: LogicGateOp;
}

export interface SlideSwitchProps {
  /** SPDT slider position: `'left'` bridges `1-2`, `'right'` bridges `2-3` */
  position: 'left' | 'right';
}

export interface LedProps {
  color: LedColor;
}

export interface PushbuttonProps {
  color: string;
  bounceMs: number;
}

export interface PotentiometerProps {
  /** Raw 10-bit wiper position (`0`–`1023`) */
  value: number;
}

export interface LdrProps {
  /** Simulated 10-bit ADC reading (`0`–`1023`) */
  rawAdc: number;
}

export interface Tmp36Props {
  /** Ambient temperature in °C (`-40` to `125`) */
  celsius: number;
}

export interface HcSr04Props {
  /** Target obstacle distance in cm (`2`–`400`) */
  distanceCm: number;
}

export interface BuzzerProps {
  /** Default / resonant piezo tone frequency in Hz */
  frequencyHz: number;
}

/** Breadboards, headers, and connectors have no adjustable settings yet. */
export type EmptyProps = Record<string, never>;

export interface UnoBoardProps {
  ledPower: boolean;
  led13: boolean;
  ledTX: boolean;
  ledRX: boolean;
}

export interface ComponentPropsMap {
  resistor: ResistorProps;
  capacitor: CapacitorProps;
  'polarized-capacitor': PolarizedCapacitorProps;
  diode: DiodeProps;
  'zener-diode': ZenerDiodeProps;
  inductor: InductorProps;
  'slide-switch': SlideSwitchProps;
  'dip-switch-8': DipSwitch8Props;
  fuse: FuseProps;
  led: LedProps;
  pushbutton: PushbuttonProps;
  potentiometer: PotentiometerProps;
  ldr: LdrProps;
  tmp36: Tmp36Props;
  hcsr04: HcSr04Props;
  buzzer: BuzzerProps;
  'breadboard-full': EmptyProps;
  'breadboard-half': EmptyProps;
  'breadboard-mini': EmptyProps;
  'header-8pin': EmptyProps;
  'usb-standard-a': EmptyProps;
  'battery-9v': EmptyProps;
  'battery-aa': BatteryAaProps;
  'battery-coin-3v': EmptyProps;
  'solar-cell': SolarCellProps;
  'battery-potato': EmptyProps;
  'battery-lemon': EmptyProps;
  multimeter: MultimeterProps;
  'bench-power-supply': BenchPowerSupplyProps;
  oscilloscope: OscilloscopeProps;
  'npn-transistor': BjtTransistorProps;
  'pnp-transistor': BjtTransistorProps;
  'nmos-transistor': NmosTransistorProps;
  'relay-spdt': RelaySpdtProps;
  'regulator-5v': EmptyProps;
  'regulator-3v3': EmptyProps;
  l293d: EmptyProps;
  'ldr-bare': LightPctSensorProps;
  photodiode: LightPctSensorProps;
  'ambient-light-sensor': LightPctSensorProps;
  'flex-sensor': FlexSensorProps;
  'force-sensor': ForceSensorProps;
  'ir-sensor': IrSensorProps;
  'pir-sensor': PirSensorProps;
  'soil-moisture': SoilMoistureProps;
  'gas-sensor': GasSensorProps;
  'tilt-sensor': TiltSensorProps;
  'keypad-4x4': EmptyProps;
  'rgb-led': RgbLedProps;
  'light-bulb': EmptyProps;
  'vibration-motor': EmptyProps;
  'dc-motor': EmptyProps;
  'micro-servo': MicroServoProps;
  'ir-remote': EmptyProps;
  'seven-segment': SevenSegmentProps;
  'seven-segment-clock': SevenSegmentClockProps;
  'lcd-16x2': Lcd16x2Props;
  'ic-74hc00': EmptyProps;
  'ic-74hc08': EmptyProps;
  'ic-74hc32': EmptyProps;
  'ic-74hc02': EmptyProps;
  'ic-74hc86': EmptyProps;
  'ic-74hc04': EmptyProps;
  'ic-triple-3in': ConfigurableGateProps;
  'ic-dual-4in': ConfigurableGateProps;
  'ic-4bit-latch': EmptyProps;
  'ic-binary-counter': EmptyProps;
  'ic-4bit-adder': EmptyProps;
  'ic-shift-register': EmptyProps;
  'ic-7seg-decoder': EmptyProps;
  'ic-dual-jk-ff': EmptyProps;
  'ic-dual-d-ff': EmptyProps;
}

export interface ComponentPinIdMap {
  resistor: '1' | '2';
  capacitor: '1' | '2';
  'polarized-capacitor': '+' | '-';
  diode: 'A' | 'K';
  'zener-diode': 'A' | 'K';
  inductor: '1' | '2';
  'slide-switch': '1' | '2' | '3';
  'dip-switch-8':
    | '1a' | '2a' | '3a' | '4a' | '5a' | '6a' | '7a' | '8a'
    | '1b' | '2b' | '3b' | '4b' | '5b' | '6b' | '7b' | '8b';
  fuse: '1' | '2';
  led: 'A' | 'C';
  pushbutton: 'SIG' | 'GND';
  potentiometer: 'VCC' | 'SIG' | 'GND';
  ldr: 'VCC' | 'AO' | 'DO' | 'GND';
  tmp36: 'VCC' | 'OUT' | 'GND';
  hcsr04: 'VCC' | 'TRIG' | 'ECHO' | 'GND';
  buzzer: '1' | '2';
  'breadboard-full': never;
  'breadboard-half': never;
  'breadboard-mini': never;
  'header-8pin': '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8';
  'usb-standard-a': 'VBUS' | 'D-' | 'D+' | 'GND';
  'battery-9v': '+' | '-';
  'battery-aa': '+' | '-';
  'battery-coin-3v': '+' | '-';
  'solar-cell': '+' | '-';
  'battery-potato': '+' | '-';
  'battery-lemon': '+' | '-';
  multimeter: '+' | '-';
  'bench-power-supply': '+' | '-';
  oscilloscope: 'CH1' | 'GND';
  'npn-transistor': 'C' | 'B' | 'E';
  'pnp-transistor': 'E' | 'B' | 'C';
  'nmos-transistor': 'G' | 'D' | 'S';
  'relay-spdt': 'COIL1' | 'COIL2' | 'COM' | 'NC' | 'NO';
  'regulator-5v': 'IN' | 'GND' | 'OUT';
  'regulator-3v3': 'GND' | 'OUT' | 'IN';
  l293d:
    | 'EN12' | 'IN1' | 'OUT1' | 'GND1' | 'GND2' | 'OUT2' | 'IN2' | 'VCC2'
    | 'VCC1' | 'IN4' | 'OUT4' | 'GND4' | 'GND3' | 'OUT3' | 'IN3' | 'EN34';
  'ldr-bare': '1' | '2';
  photodiode: 'A' | 'K';
  'ambient-light-sensor': 'VCC' | 'SIG' | 'GND';
  'flex-sensor': '1' | '2';
  'force-sensor': '1' | '2';
  'ir-sensor': 'GND' | 'VCC' | 'DAT';
  'pir-sensor': 'VCC' | 'OUT' | 'GND';
  'soil-moisture': 'VCC' | 'AO' | 'DO' | 'GND';
  'gas-sensor': 'AOUT' | 'DOUT' | 'GND' | 'VCC';
  'tilt-sensor': 'GND' | 'VCC' | 'OUT';
  'keypad-4x4': 'R1' | 'R2' | 'R3' | 'R4' | 'C1' | 'C2' | 'C3' | 'C4';
  'rgb-led': 'R' | 'COM' | 'G' | 'B';
  'light-bulb': '1' | '2';
  'vibration-motor': '+' | '-';
  'dc-motor': '+' | '-';
  'micro-servo': 'GND' | 'V+' | 'PWM';
  'ir-remote': never;
  'seven-segment': 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G' | 'DP' | 'COM';
  'seven-segment-clock':
    | 'CLK' | 'DIO' | 'VCC' | 'GND'
    | 'DIG1' | 'DIG2' | 'DIG3' | 'DIG4'
    | 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G' | 'DP';
  'lcd-16x2':
    | 'GND' | 'VCC' | 'SDA' | 'SCL'
    | 'VSS' | 'VDD' | 'V0' | 'RS' | 'RW' | 'E'
    | 'D0' | 'D1' | 'D2' | 'D3' | 'D4' | 'D5' | 'D6' | 'D7' | 'A' | 'K';
  'ic-74hc00':
    | '1A' | '1B' | '1Y' | '2A' | '2B' | '2Y' | 'GND'
    | '3Y' | '3A' | '3B' | '4Y' | '4A' | '4B' | 'VCC';
  'ic-74hc08':
    | '1A' | '1B' | '1Y' | '2A' | '2B' | '2Y' | 'GND'
    | '3Y' | '3A' | '3B' | '4Y' | '4A' | '4B' | 'VCC';
  'ic-74hc32':
    | '1A' | '1B' | '1Y' | '2A' | '2B' | '2Y' | 'GND'
    | '3Y' | '3A' | '3B' | '4Y' | '4A' | '4B' | 'VCC';
  'ic-74hc02':
    | '1Y' | '1A' | '1B' | '2Y' | '2A' | '2B' | 'GND'
    | '3A' | '3B' | '3Y' | '4A' | '4B' | '4Y' | 'VCC';
  'ic-74hc86':
    | '1A' | '1B' | '1Y' | '2A' | '2B' | '2Y' | 'GND'
    | '3Y' | '3A' | '3B' | '4Y' | '4A' | '4B' | 'VCC';
  'ic-74hc04':
    | '1A' | '1Y' | '2A' | '2Y' | '3A' | '3Y' | 'GND'
    | '4Y' | '4A' | '5Y' | '5A' | '6Y' | '6A' | 'VCC';
  'ic-triple-3in':
    | '1A' | '1B' | '2A' | '2B' | '2C' | '2Y' | 'GND'
    | '3Y' | '3A' | '3B' | '3C' | '1Y' | '1C' | 'VCC';
  'ic-dual-4in':
    | '1A' | '1B' | 'NC1' | '1C' | '1D' | '1Y' | 'GND'
    | '2Y' | '2A' | '2B' | 'NC2' | '2C' | '2D' | 'VCC';
  'ic-4bit-latch':
    | 'Q1N' | 'D1' | 'D2' | 'LE34' | 'VCC' | 'D3' | 'D4' | 'Q3N'
    | 'Q3' | 'Q4' | 'Q4N' | 'GND' | 'LE12' | 'Q2N' | 'Q2' | 'Q1';
  'ic-binary-counter':
    | 'CP1' | 'MR1' | 'MR2' | 'NC1' | 'VCC' | 'NC2' | 'NC3'
    | 'Q2' | 'Q1' | 'GND' | 'Q3' | 'Q0' | 'NC4' | 'CP0';
  'ic-4bit-adder':
    | 'S1' | 'B1' | 'A1' | 'S0' | 'A0' | 'B0' | 'C0' | 'GND'
    | 'C4' | 'S3' | 'B3' | 'A3' | 'S2' | 'A2' | 'B2' | 'VCC';
  'ic-shift-register':
    | 'Q1' | 'Q2' | 'Q3' | 'Q4' | 'Q5' | 'Q6' | 'Q7' | 'GND'
    | 'Q7S' | 'MR' | 'SHCP' | 'STCP' | 'OE' | 'DS' | 'Q0' | 'VCC';
  'ic-7seg-decoder':
    | 'B' | 'C' | 'LT' | 'BI' | 'LE' | 'D' | 'A' | 'GND'
    | 'e' | 'd' | 'c' | 'b' | 'a' | 'g' | 'f' | 'VCC';
  'ic-dual-jk-ff':
    | '1CLK' | '1CLR' | '1K' | 'VCC' | '2CLK' | '2CLR' | '2J'
    | '2QN' | '2Q' | '2K' | 'GND' | '1Q' | '1QN' | '1J';
  'ic-dual-d-ff':
    | '1CLR' | '1D' | '1CLK' | '1SET' | '1Q' | '1QN' | 'GND'
    | '2QN' | '2Q' | '2SET' | '2CLK' | '2D' | '2CLR' | 'VCC';
}

export type AnyComponentPinId = ComponentPinIdMap[ComponentType];

// ─── Registry Entry Contracts ─────────────────────────────────────────────────

export interface NumericPropRange {
  min: number;
  max: number;
  unit?: string;
}

export interface ComponentRegistryEntry<T extends ComponentType = ComponentType> {
  type: T;
  wokwiTag: WokwiComponentTag;
  label: string;
  category: 'passive' | 'actuator' | 'input' | 'sensor';
  paletteCategory: PaletteCategoryId;
  searchKeywords: readonly string[];
  /** True for active powered sensors (`potentiometer`, `ldr`, `tmp36`, `hcsr04`) */
  isActiveSensor: boolean;
  pins: readonly ComponentPinDefinition<ComponentPinIdMap[T]>[];
  defaultProps: Readonly<ComponentPropsMap[T]>;
  numericBounds?: Partial<Record<keyof ComponentPropsMap[T], NumericPropRange>>;
}

export type ComponentRegistryMap = {
  readonly [K in ComponentType]: ComponentRegistryEntry<K>;
};

export interface UnoBoardRegistryEntry {
  board: 'uno';
  wokwiTag: WokwiBoardTag;
  label: string;
  mcu: 'ATmega328P';
  clockHz: 16_000_000;
  pinIds: readonly UnoPinId[];
  pinMap: Readonly<Record<UnoPinId, UnoPinMetadata>>;
  defaultProps: Readonly<UnoBoardProps>;
}

export const UNO_BOARD_DEFINITION: UnoBoardRegistryEntry = {
  board: 'uno',
  wokwiTag: 'wokwi-arduino-uno',
  label: 'Arduino Uno R3',
  mcu: 'ATmega328P',
  clockHz: 16_000_000,
  pinIds: UNO_PIN_IDS,
  pinMap: UNO_PIN_MAP,
  defaultProps: {
    ledPower: true,
    led13: false,
    ledTX: false,
    ledRX: false,
  },
};

export const COMPONENT_REGISTRY: ComponentRegistryMap = {
  resistor: {
    type: 'resistor',
    wokwiTag: 'wokwi-resistor',
    label: 'Resistor',
    category: 'passive',
    paletteCategory: 'general',
    searchKeywords: ['resistor', 'ohm', '220', '1k', '10k', 'current limit', 'color band'],
    isActiveSensor: false,
    pins: [
      {
        id: '1',
        label: 'Lead 1',
        role: 'passive',
        required: false,
        description: 'Non-polarized resistor terminal 1',
      },
      {
        id: '2',
        label: 'Lead 2',
        role: 'passive',
        required: false,
        description: 'Non-polarized resistor terminal 2',
      },
    ],
    defaultProps: {
      ohms: 220,
    },
    numericBounds: {
      ohms: { min: 1, max: 10_000_000, unit: 'Ω' },
    },
  },

  capacitor: {
    type: 'capacitor',
    wokwiTag: 'robosa-passive-svg',
    label: 'Ceramic Capacitor',
    category: 'passive',
    paletteCategory: 'general',
    searchKeywords: ['capacitor', 'ceramic', 'cap', 'nf', 'uf', 'filter', 'rc'],
    isActiveSensor: false,
    pins: [
      { id: '1', label: 'Lead 1', role: 'passive', required: false, description: 'Non-polarized capacitor lead 1' },
      { id: '2', label: 'Lead 2', role: 'passive', required: false, description: 'Non-polarized capacitor lead 2' },
    ],
    defaultProps: {
      capacitanceUf: 0.1,
    },
    numericBounds: {
      capacitanceUf: { min: 0.001, max: 1000, unit: 'µF' },
    },
  },

  'polarized-capacitor': {
    type: 'polarized-capacitor',
    wokwiTag: 'robosa-passive-svg',
    label: 'Polarized Capacitor',
    category: 'passive',
    paletteCategory: 'general',
    searchKeywords: ['polarized', 'electrolytic', 'capacitor', 'cap', 'uf', 'charge', 'rc'],
    isActiveSensor: false,
    pins: [
      { id: '+', label: 'Positive (+)', role: 'passive', required: false, description: 'Positive electrolytic anode lead' },
      { id: '-', label: 'Negative (-)', role: 'passive', required: false, description: 'Negative electrolytic cathode stripe lead' },
    ],
    defaultProps: {
      capacitanceUf: 100,
      voltageRatingV: 25,
    },
    numericBounds: {
      capacitanceUf: { min: 1, max: 10_000, unit: 'µF' },
      voltageRatingV: { min: 6, max: 100, unit: 'V' },
    },
  },

  diode: {
    type: 'diode',
    wokwiTag: 'robosa-passive-svg',
    label: 'Rectifier Diode (1N4007)',
    category: 'passive',
    paletteCategory: 'general',
    searchKeywords: ['diode', 'rectifier', '1n4007', 'one way', 'valve'],
    isActiveSensor: false,
    pins: [
      { id: 'A', label: 'Anode (+)', role: 'passive', required: false, description: 'Current enters the anode side' },
      { id: 'K', label: 'Cathode (Stripe)', role: 'passive', required: false, description: 'Silver band marks the cathode exit side' },
    ],
    defaultProps: {
      forwardVoltageV: 0.7,
    },
    numericBounds: {
      forwardVoltageV: { min: 0.2, max: 1.2, unit: 'V' },
    },
  },

  'zener-diode': {
    type: 'zener-diode',
    wokwiTag: 'robosa-passive-svg',
    label: 'Zener Diode',
    category: 'passive',
    paletteCategory: 'general',
    searchKeywords: ['zener', 'diode', 'voltage', 'clamp', 'regulator', 'breakdown'],
    isActiveSensor: false,
    pins: [
      { id: 'A', label: 'Anode', role: 'passive', required: false, description: 'Zener anode lead' },
      { id: 'K', label: 'Cathode (Band)', role: 'passive', required: false, description: 'Zener cathode band lead (clamps at Vz when reverse biased)' },
    ],
    defaultProps: {
      zenerVoltageV: 5.1,
    },
    numericBounds: {
      zenerVoltageV: { min: 2.4, max: 24, unit: 'V' },
    },
  },

  inductor: {
    type: 'inductor',
    wokwiTag: 'robosa-passive-svg',
    label: 'Inductor Coil',
    category: 'passive',
    paletteCategory: 'general',
    searchKeywords: ['inductor', 'coil', 'choke', 'magnetic', 'mh', 'henry'],
    isActiveSensor: false,
    pins: [
      { id: '1', label: 'Lead 1', role: 'passive', required: false, description: 'Inductor coil terminal 1' },
      { id: '2', label: 'Lead 2', role: 'passive', required: false, description: 'Inductor coil terminal 2' },
    ],
    defaultProps: {
      inductanceMh: 10,
    },
    numericBounds: {
      inductanceMh: { min: 0.01, max: 1000, unit: 'mH' },
    },
  },

  'slide-switch': {
    type: 'slide-switch',
    wokwiTag: 'wokwi-slide-switch',
    label: 'Slide Switch',
    category: 'input',
    paletteCategory: 'general',
    searchKeywords: ['slide', 'switch', 'toggle', 'spdt', 'on off'],
    isActiveSensor: false,
    pins: [
      {
        id: '1',
        label: 'Left Throw (1)',
        role: 'passive',
        required: false,
        description: 'Connected to middle pin 2 when slider is on the left',
      },
      {
        id: '2',
        label: 'Common (2)',
        role: 'passive',
        required: false,
        description: 'Middle common pole terminal',
      },
      {
        id: '3',
        label: 'Right Throw (3)',
        role: 'passive',
        required: false,
        description: 'Connected to middle pin 2 when slider is on the right',
      },
    ],
    defaultProps: {
      position: 'left',
    },
  },

  'dip-switch-8': {
    type: 'dip-switch-8',
    wokwiTag: 'wokwi-dip-switch-8',
    label: '8-Switch DIP Bank',
    category: 'input',
    paletteCategory: 'general',
    searchKeywords: ['dip', 'switch', '8', 'bank', 'binary', 'toggle', 'switches'],
    isActiveSensor: false,
    pins: [
      { id: '1a', label: 'Switch 1 Bottom', role: 'passive', required: false, description: 'Switch 1 lower contact' },
      { id: '2a', label: 'Switch 2 Bottom', role: 'passive', required: false, description: 'Switch 2 lower contact' },
      { id: '3a', label: 'Switch 3 Bottom', role: 'passive', required: false, description: 'Switch 3 lower contact' },
      { id: '4a', label: 'Switch 4 Bottom', role: 'passive', required: false, description: 'Switch 4 lower contact' },
      { id: '5a', label: 'Switch 5 Bottom', role: 'passive', required: false, description: 'Switch 5 lower contact' },
      { id: '6a', label: 'Switch 6 Bottom', role: 'passive', required: false, description: 'Switch 6 lower contact' },
      { id: '7a', label: 'Switch 7 Bottom', role: 'passive', required: false, description: 'Switch 7 lower contact' },
      { id: '8a', label: 'Switch 8 Bottom', role: 'passive', required: false, description: 'Switch 8 lower contact' },
      { id: '1b', label: 'Switch 1 Top', role: 'passive', required: false, description: 'Switch 1 upper contact' },
      { id: '2b', label: 'Switch 2 Top', role: 'passive', required: false, description: 'Switch 2 upper contact' },
      { id: '3b', label: 'Switch 3 Top', role: 'passive', required: false, description: 'Switch 3 upper contact' },
      { id: '4b', label: 'Switch 4 Top', role: 'passive', required: false, description: 'Switch 4 upper contact' },
      { id: '5b', label: 'Switch 5 Top', role: 'passive', required: false, description: 'Switch 5 upper contact' },
      { id: '6b', label: 'Switch 6 Top', role: 'passive', required: false, description: 'Switch 6 upper contact' },
      { id: '7b', label: 'Switch 7 Top', role: 'passive', required: false, description: 'Switch 7 upper contact' },
      { id: '8b', label: 'Switch 8 Top', role: 'passive', required: false, description: 'Switch 8 upper contact' },
    ],
    defaultProps: {
      states: [false, false, false, false, false, false, false, false],
    },
  },

  fuse: {
    type: 'fuse',
    wokwiTag: 'robosa-passive-svg',
    label: 'Safety Glass Fuse',
    category: 'passive',
    paletteCategory: 'general',
    searchKeywords: ['fuse', 'safety', 'overcurrent', 'short', 'protection', 'melt'],
    isActiveSensor: false,
    pins: [
      { id: '1', label: 'Cap 1', role: 'passive', required: false, description: 'Fuse end cap 1' },
      { id: '2', label: 'Cap 2', role: 'passive', required: false, description: 'Fuse end cap 2' },
    ],
    defaultProps: {
      ratingMa: 500,
      blown: false,
    },
    numericBounds: {
      ratingMa: { min: 50, max: 5000, unit: 'mA' },
    },
  },

  led: {
    type: 'led',
    wokwiTag: 'wokwi-led',
    label: 'LED (5mm)',
    category: 'actuator',
    paletteCategory: 'outputs',
    searchKeywords: ['led', 'light', 'diode', 'lamp', 'glowing'],
    isActiveSensor: false,
    pins: [
      {
        id: 'A',
        label: 'Anode (+)',
        role: 'digital_drive',
        required: true,
        description: 'Positive anode driven by an Uno digital or PWM pin',
      },
      {
        id: 'C',
        label: 'Cathode (-)',
        role: 'gnd',
        required: true,
        description: 'Negative cathode return wired to GND',
      },
    ],
    defaultProps: {
      color: 'red',
    },
  },

  pushbutton: {
    type: 'pushbutton',
    wokwiTag: 'wokwi-pushbutton',
    label: 'Tactile Pushbutton',
    category: 'input',
    paletteCategory: 'inputs',
    searchKeywords: ['button', 'switch', 'pushbutton', 'tactile', 'press'],
    isActiveSensor: false,
    pins: [
      {
        id: 'SIG',
        label: 'Signal',
        role: 'digital_sense',
        required: true,
        description: 'Switched signal leg wired to a digital pin',
      },
      {
        id: 'GND',
        label: 'Ground',
        role: 'gnd',
        required: true,
        description: 'Ground return leg wired to GND',
      },
    ],
    defaultProps: {
      color: '#06B6D4',
      bounceMs: 5,
    },
    numericBounds: {
      bounceMs: { min: 0, max: 100, unit: 'ms' },
    },
  },

  potentiometer: {
    type: 'potentiometer',
    wokwiTag: 'wokwi-potentiometer',
    label: 'Rotary Potentiometer',
    category: 'sensor',
    paletteCategory: 'inputs',
    searchKeywords: ['potentiometer', 'dial', 'knob', 'variable resistor', 'dimmer', 'analog'],
    isActiveSensor: true,
    pins: [
      {
        id: 'VCC',
        label: 'VCC',
        role: 'vcc',
        required: true,
        description: 'Reference supply rail (5V or 3.3V)',
      },
      {
        id: 'SIG',
        label: 'Wiper (SIG)',
        role: 'analog_sense',
        required: true,
        description: 'Variable analog voltage output wired to A0–A5',
      },
      {
        id: 'GND',
        label: 'GND',
        role: 'gnd',
        required: true,
        description: 'Ground reference wired to GND',
      },
    ],
    defaultProps: {
      value: 512,
    },
    numericBounds: {
      value: { min: 0, max: 1023 },
    },
  },

  ldr: {
    type: 'ldr',
    wokwiTag: 'wokwi-photoresistor-sensor',
    label: 'Photoresistor (LDR) Sensor',
    category: 'sensor',
    paletteCategory: 'inputs',
    searchKeywords: ['ldr', 'photoresistor', 'light', 'sunlight', 'brightness', 'optical'],
    isActiveSensor: true,
    pins: [
      {
        id: 'VCC',
        label: 'VCC',
        role: 'vcc',
        required: true,
        description: 'Sensor module supply (5V or 3.3V)',
      },
      {
        id: 'AO',
        label: 'Analog Out (AO)',
        role: 'analog_sense',
        required: false,
        description: 'Continuous analog brightness output wired to A0–A5',
      },
      {
        id: 'DO',
        label: 'Digital Out (DO)',
        role: 'digital_sense',
        required: false,
        description: 'Comparator threshold digital output wired to D0–D13',
      },
      {
        id: 'GND',
        label: 'GND',
        role: 'gnd',
        required: true,
        description: 'Ground reference wired to GND',
      },
    ],
    defaultProps: {
      rawAdc: 512,
    },
    numericBounds: {
      rawAdc: { min: 0, max: 1023 },
    },
  },

  tmp36: {
    type: 'tmp36',
    wokwiTag: 'wokwi-ntc-temperature-sensor',
    label: 'TMP36 Temperature Sensor',
    category: 'sensor',
    paletteCategory: 'inputs',
    searchKeywords: ['tmp36', 'temperature', 'heat', 'thermometer', 'celsius', 'thermal'],
    isActiveSensor: true,
    pins: [
      {
        id: 'VCC',
        label: 'VCC (+Vs)',
        role: 'vcc',
        required: true,
        description: 'Sensor supply rail (5V or 3.3V)',
      },
      {
        id: 'OUT',
        label: 'Vout (OUT)',
        role: 'analog_sense',
        required: true,
        description: 'Linear analog temperature voltage wired to A0–A5',
      },
      {
        id: 'GND',
        label: 'GND',
        role: 'gnd',
        required: true,
        description: 'Ground reference wired to GND',
      },
    ],
    defaultProps: {
      celsius: 25,
    },
    numericBounds: {
      celsius: { min: -40, max: 125, unit: '°C' },
    },
  },

  hcsr04: {
    type: 'hcsr04',
    wokwiTag: 'wokwi-hc-sr04',
    label: 'HC-SR04 Ultrasonic Sensor',
    category: 'sensor',
    paletteCategory: 'inputs',
    searchKeywords: ['ultrasonic', 'hcsr04', 'hc-sr04', 'distance', 'sonar', 'echo', 'range'],
    isActiveSensor: true,
    pins: [
      {
        id: 'VCC',
        label: 'VCC',
        role: 'vcc',
        required: true,
        description: '5V ultrasonic transceiver supply rail',
      },
      {
        id: 'TRIG',
        label: 'Trigger (TRIG)',
        role: 'digital_drive',
        required: true,
        description: '10 µs trigger input driven by a digital output pin',
      },
      {
        id: 'ECHO',
        label: 'Echo (ECHO)',
        role: 'digital_sense',
        required: true,
        description: 'Echo pulse-width output read by a digital input pin',
      },
      {
        id: 'GND',
        label: 'GND',
        role: 'gnd',
        required: true,
        description: 'Ground reference wired to GND',
      },
    ],
    defaultProps: {
      distanceCm: 75,
    },
    numericBounds: {
      distanceCm: { min: 2, max: 400, unit: 'cm' },
    },
  },

  buzzer: {
    type: 'buzzer',
    wokwiTag: 'wokwi-buzzer',
    label: 'Piezo Buzzer',
    category: 'actuator',
    paletteCategory: 'outputs',
    searchKeywords: ['buzzer', 'piezo', 'speaker', 'sound', 'alarm', 'tone', 'music'],
    isActiveSensor: false,
    pins: [
      {
        id: '1',
        label: 'Pin 1 (Signal/+)',
        role: 'digital_drive',
        required: true,
        description: 'Signal / positive terminal driven by a digital or tone() pin',
      },
      {
        id: '2',
        label: 'Pin 2 (GND/-)',
        role: 'gnd',
        required: true,
        description: 'Negative return terminal wired to GND',
      },
    ],
    defaultProps: {
      frequencyHz: 2400,
    },
    numericBounds: {
      frequencyHz: { min: 31, max: 20_000, unit: 'Hz' },
    },
  },

  'breadboard-full': {
    type: 'breadboard-full',
    wokwiTag: 'robosa-breadboard',
    label: 'Full Breadboard (830 holes)',
    category: 'passive',
    paletteCategory: 'breadboards',
    searchKeywords: ['breadboard', 'full', '830', 'prototype', 'protoboard', 'rail'],
    isActiveSensor: false,
    pins: [],
    defaultProps: {},
  },

  'breadboard-half': {
    type: 'breadboard-half',
    wokwiTag: 'robosa-breadboard',
    label: 'Small Breadboard (400 holes)',
    category: 'passive',
    paletteCategory: 'breadboards',
    searchKeywords: ['breadboard', 'small', 'half', '400', 'prototype', 'rail'],
    isActiveSensor: false,
    pins: [],
    defaultProps: {},
  },

  'breadboard-mini': {
    type: 'breadboard-mini',
    wokwiTag: 'robosa-breadboard',
    label: 'Mini Breadboard (170 holes)',
    category: 'passive',
    paletteCategory: 'breadboards',
    searchKeywords: ['breadboard', 'mini', '170', 'tiny', 'prototype'],
    isActiveSensor: false,
    pins: [],
    defaultProps: {},
  },

  'header-8pin': {
    type: 'header-8pin',
    wokwiTag: 'robosa-pin-header',
    label: '8-Pin Header',
    category: 'passive',
    paletteCategory: 'connectors',
    searchKeywords: ['header', 'pin header', '8 pin', 'connector', 'male', 'strip'],
    isActiveSensor: false,
    pins: (['1', '2', '3', '4', '5', '6', '7', '8'] as const).map((id) => ({
      id,
      label: `Pin ${id}`,
      role: 'passive' as const,
      required: false,
      description: `Header pin ${id}`,
    })),
    defaultProps: {},
  },

  'usb-standard-a': {
    type: 'usb-standard-a',
    wokwiTag: 'robosa-usb-a',
    label: 'USB Standard A Breakout',
    category: 'passive',
    paletteCategory: 'connectors',
    searchKeywords: ['usb', 'usb a', 'connector', '5v', 'power', 'vbus', 'breakout'],
    isActiveSensor: false,
    pins: [
      {
        id: 'VBUS',
        label: 'VBUS (+5V)',
        role: 'passive',
        required: false,
        description: 'USB 5V supply line',
      },
      {
        id: 'D-',
        label: 'Data Minus (D-)',
        role: 'passive',
        required: false,
        description: 'USB differential data minus',
      },
      {
        id: 'D+',
        label: 'Data Plus (D+)',
        role: 'passive',
        required: false,
        description: 'USB differential data plus',
      },
      {
        id: 'GND',
        label: 'Ground',
        role: 'passive',
        required: false,
        description: 'USB ground return',
      },
    ],
    defaultProps: {},
  },

  'battery-9v': {
    type: 'battery-9v',
    wokwiTag: 'robosa-power-svg',
    label: '9V Battery',
    category: 'passive',
    paletteCategory: 'power',
    searchKeywords: ['9v', 'battery', 'power', 'dc', 'volt', 'source'],
    isActiveSensor: false,
    pins: [
      { id: '+', label: 'Positive (+9V)', role: 'vcc', required: false, description: 'Positive 9V battery terminal' },
      { id: '-', label: 'Negative (-)', role: 'gnd', required: false, description: 'Negative battery reference terminal' },
    ],
    defaultProps: {},
  },

  'battery-aa': {
    type: 'battery-aa',
    wokwiTag: 'robosa-power-svg',
    label: '1.5V AA Battery',
    category: 'passive',
    paletteCategory: 'power',
    searchKeywords: ['aa', '1.5v', 'battery', 'cell', 'pack', 'power'],
    isActiveSensor: false,
    pins: [
      { id: '+', label: 'Positive (+)', role: 'vcc', required: false, description: 'Positive AA battery terminal' },
      { id: '-', label: 'Negative (-)', role: 'gnd', required: false, description: 'Negative AA battery terminal' },
    ],
    defaultProps: {
      cellCount: 1,
    },
  },

  'battery-coin-3v': {
    type: 'battery-coin-3v',
    wokwiTag: 'robosa-power-svg',
    label: '3V Coin Cell (CR2032)',
    category: 'passive',
    paletteCategory: 'power',
    searchKeywords: ['coin', 'cr2032', '3v', 'button cell', 'battery', 'watch'],
    isActiveSensor: false,
    pins: [
      { id: '+', label: 'Positive (+3V)', role: 'vcc', required: false, description: 'Positive 3V coin cell contact' },
      { id: '-', label: 'Negative (-)', role: 'gnd', required: false, description: 'Negative coin cell contact' },
    ],
    defaultProps: {},
  },

  'solar-cell': {
    type: 'solar-cell',
    wokwiTag: 'robosa-power-svg',
    label: 'Solar Cell Panel',
    category: 'sensor',
    paletteCategory: 'power',
    searchKeywords: ['solar', 'panel', 'sun', 'photovoltaic', 'renewable', 'power'],
    isActiveSensor: false,
    pins: [
      { id: '+', label: 'Positive (+)', role: 'vcc', required: false, description: 'Positive solar output lead' },
      { id: '-', label: 'Negative (-)', role: 'gnd', required: false, description: 'Negative solar output lead' },
    ],
    defaultProps: {
      sunlightPct: 80,
    },
    numericBounds: {
      sunlightPct: { min: 0, max: 100, unit: '%' },
    },
  },

  'battery-potato': {
    type: 'battery-potato',
    wokwiTag: 'robosa-power-svg',
    label: 'Potato Battery',
    category: 'passive',
    paletteCategory: 'power',
    searchKeywords: ['potato', 'battery', 'science', 'fruit', 'bio', 'galvanic', '0.85v'],
    isActiveSensor: false,
    pins: [
      { id: '+', label: 'Copper (+0.85V)', role: 'vcc', required: false, description: 'Copper penny positive electrode' },
      { id: '-', label: 'Zinc (-)', role: 'gnd', required: false, description: 'Galvanized zinc nail negative electrode' },
    ],
    defaultProps: {},
  },

  'battery-lemon': {
    type: 'battery-lemon',
    wokwiTag: 'robosa-power-svg',
    label: 'Lemon Battery',
    category: 'passive',
    paletteCategory: 'power',
    searchKeywords: ['lemon', 'battery', 'citrus', 'science', 'fruit', 'galvanic', '0.95v'],
    isActiveSensor: false,
    pins: [
      { id: '+', label: 'Copper (+0.95V)', role: 'vcc', required: false, description: 'Copper strip positive electrode' },
      { id: '-', label: 'Zinc (-)', role: 'gnd', required: false, description: 'Zinc nail negative electrode' },
    ],
    defaultProps: {},
  },

  multimeter: {
    type: 'multimeter',
    wokwiTag: 'robosa-instrument-svg',
    label: 'Digital Multimeter',
    category: 'sensor',
    paletteCategory: 'instruments',
    searchKeywords: ['multimeter', 'dmm', 'voltmeter', 'ammeter', 'ohmmeter', 'continuity', 'measure'],
    isActiveSensor: false,
    pins: [
      { id: '+', label: 'Red Probe (+)', role: 'passive', required: false, description: 'Positive V / mA / Ohm probe lead' },
      { id: '-', label: 'Black COM (-)', role: 'passive', required: false, description: 'Common reference probe lead' },
    ],
    defaultProps: {
      mode: 'voltage',
    },
  },

  'bench-power-supply': {
    type: 'bench-power-supply',
    wokwiTag: 'robosa-instrument-svg',
    label: 'Bench Power Supply',
    category: 'passive',
    paletteCategory: 'instruments',
    searchKeywords: ['power supply', 'bench', 'psu', 'dc', '30v', 'cv', 'cc', 'variable', 'lab'],
    isActiveSensor: false,
    pins: [
      { id: '+', label: 'Output (+)', role: 'vcc', required: false, description: 'Variable positive DC output terminal' },
      { id: '-', label: 'Output (-)', role: 'gnd', required: false, description: 'Negative reference output terminal' },
    ],
    defaultProps: {
      voltageV: 5.0,
      currentLimitA: 1.0,
      outputEnabled: true,
    },
    numericBounds: {
      voltageV: { min: 0, max: 30, unit: 'V' },
      currentLimitA: { min: 0.05, max: 5, unit: 'A' },
    },
  },

  oscilloscope: {
    type: 'oscilloscope',
    wokwiTag: 'robosa-instrument-svg',
    label: 'Mini Oscilloscope',
    category: 'sensor',
    paletteCategory: 'instruments',
    searchKeywords: ['oscilloscope', 'scope', 'waveform', 'graph', 'trace', 'signal', 'pwm'],
    isActiveSensor: false,
    pins: [
      { id: 'CH1', label: 'Probe (CH1)', role: 'passive', required: false, description: 'Channel 1 voltage waveform probe' },
      { id: 'GND', label: 'Ground Clip', role: 'gnd', required: false, description: 'Oscilloscope ground reference clip' },
    ],
    defaultProps: {
      timebaseMsPerDiv: 20,
      voltsPerDiv: 2,
    },
  },

  'npn-transistor': {
    type: 'npn-transistor',
    wokwiTag: 'robosa-power-control-svg',
    label: 'NPN Transistor (2N2222)',
    category: 'passive',
    paletteCategory: 'power-control',
    searchKeywords: ['npn', 'transistor', 'bjt', '2n2222', 'bc547', 'switch', 'amplifier'],
    isActiveSensor: false,
    pins: [
      { id: 'C', label: 'Collector (C)', role: 'passive', required: false, description: 'Collector terminal connected toward load' },
      { id: 'B', label: 'Base (B)', role: 'passive', required: false, description: 'Base control terminal (add a 1k resistor)' },
      { id: 'E', label: 'Emitter (E)', role: 'passive', required: false, description: 'Emitter terminal wired to ground' },
    ],
    defaultProps: {
      beta: 150,
    },
    numericBounds: {
      beta: { min: 50, max: 500 },
    },
  },

  'pnp-transistor': {
    type: 'pnp-transistor',
    wokwiTag: 'robosa-power-control-svg',
    label: 'PNP Transistor (2N2907)',
    category: 'passive',
    paletteCategory: 'power-control',
    searchKeywords: ['pnp', 'transistor', 'bjt', '2n2907', 'bc557', 'high side', 'switch'],
    isActiveSensor: false,
    pins: [
      { id: 'E', label: 'Emitter (E)', role: 'passive', required: false, description: 'Emitter terminal connected to positive power' },
      { id: 'B', label: 'Base (B)', role: 'passive', required: false, description: 'Pull base LOW to turn PNP transistor ON' },
      { id: 'C', label: 'Collector (C)', role: 'passive', required: false, description: 'Collector output to your load' },
    ],
    defaultProps: {
      beta: 150,
    },
    numericBounds: {
      beta: { min: 50, max: 500 },
    },
  },

  'nmos-transistor': {
    type: 'nmos-transistor',
    wokwiTag: 'robosa-power-control-svg',
    label: 'N-Channel MOSFET',
    category: 'passive',
    paletteCategory: 'power-control',
    searchKeywords: ['mosfet', 'nmos', 'fet', 'irlz44n', 'transistor', 'power', 'switch'],
    isActiveSensor: false,
    pins: [
      { id: 'G', label: 'Gate (G)', role: 'passive', required: false, description: 'Voltage-controlled Gate input' },
      { id: 'D', label: 'Drain (D)', role: 'passive', required: false, description: 'Drain terminal connected to load' },
      { id: 'S', label: 'Source (S)', role: 'passive', required: false, description: 'Source terminal connected to ground' },
    ],
    defaultProps: {
      thresholdV: 2.0,
    },
    numericBounds: {
      thresholdV: { min: 1.0, max: 5.0, unit: 'V' },
    },
  },

  'relay-spdt': {
    type: 'relay-spdt',
    wokwiTag: 'robosa-power-control-svg',
    label: 'SPDT Power Relay',
    category: 'actuator',
    paletteCategory: 'power-control',
    searchKeywords: ['relay', 'spdt', 'coil', 'switch', 'magnetic', '5v', '12v'],
    isActiveSensor: false,
    pins: [
      { id: 'COIL1', label: 'Coil +', role: 'passive', required: false, description: 'Electromagnet coil terminal 1' },
      { id: 'COIL2', label: 'Coil -', role: 'passive', required: false, description: 'Electromagnet coil terminal 2' },
      { id: 'COM', label: 'Common (COM)', role: 'passive', required: false, description: 'Moving switch contact' },
      { id: 'NC', label: 'Normally Closed (NC)', role: 'passive', required: false, description: 'Connected to COM when coil is OFF' },
      { id: 'NO', label: 'Normally Open (NO)', role: 'passive', required: false, description: 'Connected to COM when coil is ON' },
    ],
    defaultProps: {
      coilVoltageV: 5,
    },
  },

  'regulator-5v': {
    type: 'regulator-5v',
    wokwiTag: 'robosa-power-control-svg',
    label: '5V Regulator (LM7805)',
    category: 'passive',
    paletteCategory: 'power-control',
    searchKeywords: ['regulator', '7805', 'lm7805', '5v', 'voltage', 'power', 'ldo'],
    isActiveSensor: false,
    pins: [
      { id: 'IN', label: 'Input (7-30V)', role: 'passive', required: false, description: 'Unregulated input voltage (7V or higher)' },
      { id: 'GND', label: 'Ground (GND)', role: 'gnd', required: false, description: 'Common ground reference' },
      { id: 'OUT', label: 'Output (5V)', role: 'passive', required: false, description: 'Steady regulated 5.0V output' },
    ],
    defaultProps: {},
  },

  'regulator-3v3': {
    type: 'regulator-3v3',
    wokwiTag: 'robosa-power-control-svg',
    label: '3.3V Regulator (LD1117)',
    category: 'passive',
    paletteCategory: 'power-control',
    searchKeywords: ['regulator', '3.3v', 'ld1117', 'ams1117', 'voltage', 'ldo'],
    isActiveSensor: false,
    pins: [
      { id: 'GND', label: 'Ground (GND)', role: 'gnd', required: false, description: 'Common ground reference' },
      { id: 'OUT', label: 'Output (3.3V)', role: 'passive', required: false, description: 'Steady regulated 3.3V output' },
      { id: 'IN', label: 'Input (4.5-15V)', role: 'passive', required: false, description: 'Input voltage (4.5V or higher)' },
    ],
    defaultProps: {},
  },

  l293d: {
    type: 'l293d',
    wokwiTag: 'robosa-power-control-svg',
    label: 'L293D H-Bridge Driver',
    category: 'actuator',
    paletteCategory: 'power-control',
    searchKeywords: ['l293d', 'h-bridge', 'motor driver', 'driver', 'ic', 'dip', 'reverse'],
    isActiveSensor: false,
    pins: [
      { id: 'EN12', label: 'Enable 1-2 (Pin 1)', role: 'passive', required: false, description: 'Enable Channel A (HIGH or PWM)' },
      { id: 'IN1', label: 'Input 1 (Pin 2)', role: 'passive', required: false, description: 'Channel A direction input 1' },
      { id: 'OUT1', label: 'Output 1 (Pin 3)', role: 'passive', required: false, description: 'Motor A terminal 1' },
      { id: 'GND1', label: 'GND (Pin 4)', role: 'gnd', required: false, description: 'Ground pin 4' },
      { id: 'GND2', label: 'GND (Pin 5)', role: 'gnd', required: false, description: 'Ground pin 5' },
      { id: 'OUT2', label: 'Output 2 (Pin 6)', role: 'passive', required: false, description: 'Motor A terminal 2' },
      { id: 'IN2', label: 'Input 2 (Pin 7)', role: 'passive', required: false, description: 'Channel A direction input 2' },
      { id: 'VCC2', label: 'Motor Power VCC2 (Pin 8)', role: 'vcc', required: false, description: 'Motor supply power (5V-30V)' },
      { id: 'VCC1', label: 'Logic Power VCC1 (Pin 16)', role: 'vcc', required: false, description: 'Logic supply power (5V)' },
      { id: 'IN4', label: 'Input 4 (Pin 15)', role: 'passive', required: false, description: 'Channel B direction input 4' },
      { id: 'OUT4', label: 'Output 4 (Pin 14)', role: 'passive', required: false, description: 'Motor B terminal 4' },
      { id: 'GND4', label: 'GND (Pin 13)', role: 'gnd', required: false, description: 'Ground pin 13' },
      { id: 'GND3', label: 'GND (Pin 12)', role: 'gnd', required: false, description: 'Ground pin 12' },
      { id: 'OUT3', label: 'Output 3 (Pin 11)', role: 'passive', required: false, description: 'Motor B terminal 3' },
      { id: 'IN3', label: 'Input 3 (Pin 10)', role: 'passive', required: false, description: 'Channel B direction input 3' },
      { id: 'EN34', label: 'Enable 3-4 (Pin 9)', role: 'passive', required: false, description: 'Enable Channel B (HIGH or PWM)' },
    ],
    defaultProps: {},
  },

  'ldr-bare': {
    type: 'ldr-bare',
    wokwiTag: 'robosa-sensor-svg',
    label: 'Photoresistor (2-Leg LDR)',
    category: 'sensor',
    paletteCategory: 'inputs',
    searchKeywords: ['photoresistor', 'ldr', 'light', 'resistor', '2 leg', 'cds'],
    isActiveSensor: false,
    pins: [
      { id: '1', label: 'Lead 1', role: 'passive', required: false, description: 'LDR terminal 1' },
      { id: '2', label: 'Lead 2', role: 'passive', required: false, description: 'LDR terminal 2' },
    ],
    defaultProps: { lightPct: 50 },
    numericBounds: { lightPct: { min: 0, max: 100, unit: '%' } },
  },

  photodiode: {
    type: 'photodiode',
    wokwiTag: 'robosa-sensor-svg',
    label: 'Photodiode',
    category: 'sensor',
    paletteCategory: 'inputs',
    searchKeywords: ['photodiode', 'light', 'optical', 'diode', 'sensor', 'ir'],
    isActiveSensor: false,
    pins: [
      { id: 'A', label: 'Anode (+)', role: 'passive', required: false, description: 'Photodiode anode leg' },
      { id: 'K', label: 'Cathode (-)', role: 'passive', required: false, description: 'Photodiode cathode leg' },
    ],
    defaultProps: { lightPct: 50 },
    numericBounds: { lightPct: { min: 0, max: 100, unit: '%' } },
  },

  'ambient-light-sensor': {
    type: 'ambient-light-sensor',
    wokwiTag: 'robosa-sensor-svg',
    label: 'Ambient Light Sensor',
    category: 'sensor',
    paletteCategory: 'inputs',
    searchKeywords: ['ambient', 'light', 'temt6000', 'lux', 'brightness', 'analog'],
    isActiveSensor: true,
    pins: [
      { id: 'VCC', label: 'VCC', role: 'vcc', required: true, description: '5V or 3.3V sensor power' },
      { id: 'SIG', label: 'Signal (SIG)', role: 'analog_sense', required: true, description: 'Linear analog light voltage (0-5V)' },
      { id: 'GND', label: 'GND', role: 'gnd', required: true, description: 'Ground return' },
    ],
    defaultProps: { lightPct: 50 },
    numericBounds: { lightPct: { min: 0, max: 100, unit: '%' } },
  },

  'flex-sensor': {
    type: 'flex-sensor',
    wokwiTag: 'robosa-sensor-svg',
    label: 'Flex Bend Sensor',
    category: 'sensor',
    paletteCategory: 'inputs',
    searchKeywords: ['flex', 'bend', 'glove', 'resistance', 'strain', 'sensor'],
    isActiveSensor: false,
    pins: [
      { id: '1', label: 'Lead 1', role: 'passive', required: false, description: 'Flex strip terminal 1' },
      { id: '2', label: 'Lead 2', role: 'passive', required: false, description: 'Flex strip terminal 2' },
    ],
    defaultProps: { bendDeg: 0 },
    numericBounds: { bendDeg: { min: 0, max: 90, unit: '°' } },
  },

  'force-sensor': {
    type: 'force-sensor',
    wokwiTag: 'robosa-sensor-svg',
    label: 'Force Pressure Sensor (FSR)',
    category: 'sensor',
    paletteCategory: 'inputs',
    searchKeywords: ['force', 'fsr', 'pressure', 'touch', 'weight', 'squeeze'],
    isActiveSensor: false,
    pins: [
      { id: '1', label: 'Lead 1', role: 'passive', required: false, description: 'FSR terminal 1' },
      { id: '2', label: 'Lead 2', role: 'passive', required: false, description: 'FSR terminal 2' },
    ],
    defaultProps: { forceN: 0 },
    numericBounds: { forceN: { min: 0, max: 10, unit: 'N' } },
  },

  'ir-sensor': {
    type: 'ir-sensor',
    wokwiTag: 'wokwi-ir-receiver',
    label: 'IR Receiver (38 kHz)',
    category: 'sensor',
    paletteCategory: 'inputs',
    searchKeywords: ['ir', 'infrared', 'receiver', 'remote', '38khz', 'nec'],
    isActiveSensor: true,
    pins: [
      { id: 'GND', label: 'GND', role: 'gnd', required: true, description: 'Ground pin' },
      { id: 'VCC', label: 'VCC', role: 'vcc', required: true, description: '5V power supply' },
      { id: 'DAT', label: 'Data (DAT)', role: 'digital_sense', required: true, description: 'Demodulated IR signal pin' },
    ],
    defaultProps: { signalActive: false, lastCode: 0 },
  },

  'pir-sensor': {
    type: 'pir-sensor',
    wokwiTag: 'wokwi-pir-motion-sensor',
    label: 'PIR Motion Sensor',
    category: 'sensor',
    paletteCategory: 'inputs',
    searchKeywords: ['pir', 'motion', 'movement', 'infrared', 'security', 'alarm'],
    isActiveSensor: true,
    pins: [
      { id: 'VCC', label: 'VCC', role: 'vcc', required: true, description: '5V sensor power' },
      { id: 'OUT', label: 'Output (OUT)', role: 'digital_sense', required: true, description: 'Goes HIGH when motion is detected' },
      { id: 'GND', label: 'GND', role: 'gnd', required: true, description: 'Ground return' },
    ],
    defaultProps: { motionDetected: false },
  },

  'soil-moisture': {
    type: 'soil-moisture',
    wokwiTag: 'robosa-sensor-svg',
    label: 'Soil Moisture Sensor',
    category: 'sensor',
    paletteCategory: 'inputs',
    searchKeywords: ['soil', 'moisture', 'water', 'plant', 'garden', 'humidity'],
    isActiveSensor: true,
    pins: [
      { id: 'VCC', label: 'VCC', role: 'vcc', required: true, description: '5V sensor power' },
      { id: 'AO', label: 'Analog Out (AO)', role: 'analog_sense', required: false, description: 'Continuous soil moisture voltage' },
      { id: 'DO', label: 'Digital Out (DO)', role: 'digital_sense', required: false, description: 'Goes HIGH above 50% moisture' },
      { id: 'GND', label: 'GND', role: 'gnd', required: true, description: 'Ground return' },
    ],
    defaultProps: { moisturePct: 45 },
    numericBounds: { moisturePct: { min: 0, max: 100, unit: '%' } },
  },

  'gas-sensor': {
    type: 'gas-sensor',
    wokwiTag: 'wokwi-gas-sensor',
    label: 'Gas & Smoke Sensor (MQ-2)',
    category: 'sensor',
    paletteCategory: 'inputs',
    searchKeywords: ['gas', 'mq2', 'mq-2', 'smoke', 'air', 'methane', 'alarm'],
    isActiveSensor: true,
    pins: [
      { id: 'AOUT', label: 'Analog Out (AOUT)', role: 'analog_sense', required: false, description: 'Gas concentration analog voltage' },
      { id: 'DOUT', label: 'Digital Out (DOUT)', role: 'digital_sense', required: false, description: 'Digital gas threshold output' },
      { id: 'GND', label: 'GND', role: 'gnd', required: true, description: 'Ground return' },
      { id: 'VCC', label: 'VCC', role: 'vcc', required: true, description: '5V heater and sensor power' },
    ],
    defaultProps: { gasPpm: 120 },
    numericBounds: { gasPpm: { min: 0, max: 1000, unit: 'ppm' } },
  },

  'tilt-sensor': {
    type: 'tilt-sensor',
    wokwiTag: 'wokwi-tilt-switch',
    label: 'Tilt Sensor Module',
    category: 'sensor',
    paletteCategory: 'inputs',
    searchKeywords: ['tilt', 'ball', 'angle', 'orientation', 'switch', 'shake'],
    isActiveSensor: true,
    pins: [
      { id: 'GND', label: 'GND', role: 'gnd', required: true, description: 'Ground return' },
      { id: 'VCC', label: 'VCC', role: 'vcc', required: true, description: '5V module power' },
      { id: 'OUT', label: 'Output (OUT)', role: 'digital_sense', required: true, description: 'Goes HIGH when sensor is tilted' },
    ],
    defaultProps: { tilted: false },
  },

  'keypad-4x4': {
    type: 'keypad-4x4',
    wokwiTag: 'wokwi-membrane-keypad',
    label: 'Keypad 4x4',
    category: 'input',
    paletteCategory: 'inputs',
    searchKeywords: ['keypad', '4x4', 'matrix', 'buttons', 'pinpad', 'code', 'lock'],
    isActiveSensor: false,
    pins: [
      { id: 'R1', label: 'Row 1 (1 2 3 A)', role: 'digital_sense', required: false, description: 'Matrix row 1' },
      { id: 'R2', label: 'Row 2 (4 5 6 B)', role: 'digital_sense', required: false, description: 'Matrix row 2' },
      { id: 'R3', label: 'Row 3 (7 8 9 C)', role: 'digital_sense', required: false, description: 'Matrix row 3' },
      { id: 'R4', label: 'Row 4 (* 0 # D)', role: 'digital_sense', required: false, description: 'Matrix row 4' },
      { id: 'C1', label: 'Column 1 (1 4 7 *)', role: 'digital_sense', required: false, description: 'Matrix column 1' },
      { id: 'C2', label: 'Column 2 (2 5 8 0)', role: 'digital_sense', required: false, description: 'Matrix column 2' },
      { id: 'C3', label: 'Column 3 (3 6 9 #)', role: 'digital_sense', required: false, description: 'Matrix column 3' },
      { id: 'C4', label: 'Column 4 (A B C D)', role: 'digital_sense', required: false, description: 'Matrix column 4' },
    ],
    defaultProps: {},
  },

  'rgb-led': {
    type: 'rgb-led',
    wokwiTag: 'wokwi-rgb-led',
    label: 'RGB LED (Full Color)',
    category: 'actuator',
    paletteCategory: 'outputs',
    searchKeywords: ['rgb', 'led', 'color', 'red green blue', 'rainbow', 'pwm'],
    isActiveSensor: false,
    pins: [
      { id: 'R', label: 'Red (R)', role: 'digital_drive', required: false, description: 'Red channel lead' },
      { id: 'COM', label: 'Common (COM)', role: 'gnd', required: true, description: 'Common cathode (GND) or anode (5V)' },
      { id: 'G', label: 'Green (G)', role: 'digital_drive', required: false, description: 'Green channel lead' },
      { id: 'B', label: 'Blue (B)', role: 'digital_drive', required: false, description: 'Blue channel lead' },
    ],
    defaultProps: { common: 'cathode' },
  },

  'light-bulb': {
    type: 'light-bulb',
    wokwiTag: 'robosa-output-svg',
    label: 'Incandescent Light Bulb',
    category: 'actuator',
    paletteCategory: 'outputs',
    searchKeywords: ['bulb', 'light', 'lamp', 'incandescent', 'filament', 'glow'],
    isActiveSensor: false,
    pins: [
      { id: '1', label: 'Lead 1', role: 'passive', required: false, description: 'Bulb filament terminal 1' },
      { id: '2', label: 'Lead 2', role: 'passive', required: false, description: 'Bulb filament terminal 2' },
    ],
    defaultProps: {},
  },

  'vibration-motor': {
    type: 'vibration-motor',
    wokwiTag: 'robosa-output-svg',
    label: 'Vibration Motor',
    category: 'actuator',
    paletteCategory: 'outputs',
    searchKeywords: ['vibration', 'haptic', 'buzz', 'motor', 'coin', 'shake'],
    isActiveSensor: false,
    pins: [
      { id: '+', label: 'Positive (+)', role: 'passive', required: false, description: 'Positive motor lead' },
      { id: '-', label: 'Negative (-)', role: 'passive', required: false, description: 'Negative motor lead' },
    ],
    defaultProps: {},
  },

  'dc-motor': {
    type: 'dc-motor',
    wokwiTag: 'robosa-output-svg',
    label: 'Hobby DC Motor',
    category: 'actuator',
    paletteCategory: 'outputs',
    searchKeywords: ['dc', 'motor', 'spin', 'wheel', 'robot', 'rpm', 'fan'],
    isActiveSensor: false,
    pins: [
      { id: '+', label: 'Terminal (+)', role: 'passive', required: false, description: 'Positive spins clockwise; swap polarity to reverse' },
      { id: '-', label: 'Terminal (-)', role: 'passive', required: false, description: 'Negative return terminal' },
    ],
    defaultProps: {},
  },

  'micro-servo': {
    type: 'micro-servo',
    wokwiTag: 'wokwi-servo',
    label: 'Micro Servo (SG90)',
    category: 'actuator',
    paletteCategory: 'outputs',
    searchKeywords: ['servo', 'sg90', 'micro', 'angle', 'arm', 'robot', 'pwm'],
    isActiveSensor: false,
    pins: [
      { id: 'GND', label: 'GND (Brown)', role: 'gnd', required: true, description: 'Servo ground wire' },
      { id: 'V+', label: 'V+ (Red 5V)', role: 'vcc', required: true, description: 'Servo 5V power wire' },
      { id: 'PWM', label: 'Signal (Orange)', role: 'digital_drive', required: true, description: 'Servo PWM signal pin (e.g. D9)' },
    ],
    defaultProps: { angle: 90 },
    numericBounds: { angle: { min: 0, max: 180, unit: '°' } },
  },

  'ir-remote': {
    type: 'ir-remote',
    wokwiTag: 'wokwi-ir-remote',
    label: 'IR Remote Control',
    category: 'input',
    paletteCategory: 'outputs',
    searchKeywords: ['ir', 'remote', 'infrared', 'controller', 'wireless', 'nec'],
    isActiveSensor: false,
    pins: [],
    defaultProps: {},
  },

  'seven-segment': {
    type: 'seven-segment',
    wokwiTag: 'wokwi-7segment',
    label: '7-Segment Display',
    category: 'actuator',
    paletteCategory: 'outputs',
    searchKeywords: ['7 segment', 'seven segment', 'digit', 'display', 'number', 'led'],
    isActiveSensor: false,
    pins: [
      { id: 'A', label: 'Segment A', role: 'digital_drive', required: false, description: 'Top horizontal segment' },
      { id: 'B', label: 'Segment B', role: 'digital_drive', required: false, description: 'Upper right segment' },
      { id: 'C', label: 'Segment C', role: 'digital_drive', required: false, description: 'Lower right segment' },
      { id: 'D', label: 'Segment D', role: 'digital_drive', required: false, description: 'Bottom horizontal segment' },
      { id: 'E', label: 'Segment E', role: 'digital_drive', required: false, description: 'Lower left segment' },
      { id: 'F', label: 'Segment F', role: 'digital_drive', required: false, description: 'Upper left segment' },
      { id: 'G', label: 'Segment G', role: 'digital_drive', required: false, description: 'Middle horizontal segment' },
      { id: 'DP', label: 'Decimal (DP)', role: 'digital_drive', required: false, description: 'Decimal point LED' },
      { id: 'COM', label: 'Common (COM)', role: 'gnd', required: true, description: 'Common cathode (GND) or anode (5V)' },
    ],
    defaultProps: { color: 'red', common: 'cathode' },
  },

  'seven-segment-clock': {
    type: 'seven-segment-clock',
    wokwiTag: 'wokwi-7segment',
    label: '4-Digit Clock Display',
    category: 'actuator',
    paletteCategory: 'outputs',
    searchKeywords: ['clock', '4 digit', 'tm1637', '7 segment', 'timer', 'display'],
    isActiveSensor: false,
    pins: [
      { id: 'CLK', label: 'Clock (CLK)', role: 'digital_drive', required: false, description: 'TM1637 clock pin' },
      { id: 'DIO', label: 'Data (DIO)', role: 'digital_drive', required: false, description: 'TM1637 data pin' },
      { id: 'VCC', label: 'VCC (5V)', role: 'vcc', required: false, description: '5V power supply' },
      { id: 'GND', label: 'GND', role: 'gnd', required: false, description: 'Ground return' },
      { id: 'DIG1', label: 'Digit 1', role: 'digital_drive', required: false, description: 'Parallel digit 1 select' },
      { id: 'DIG2', label: 'Digit 2', role: 'digital_drive', required: false, description: 'Parallel digit 2 select' },
      { id: 'DIG3', label: 'Digit 3', role: 'digital_drive', required: false, description: 'Parallel digit 3 select' },
      { id: 'DIG4', label: 'Digit 4', role: 'digital_drive', required: false, description: 'Parallel digit 4 select' },
      { id: 'A', label: 'Segment A', role: 'digital_drive', required: false, description: 'Segment A' },
      { id: 'B', label: 'Segment B', role: 'digital_drive', required: false, description: 'Segment B' },
      { id: 'C', label: 'Segment C', role: 'digital_drive', required: false, description: 'Segment C' },
      { id: 'D', label: 'Segment D', role: 'digital_drive', required: false, description: 'Segment D' },
      { id: 'E', label: 'Segment E', role: 'digital_drive', required: false, description: 'Segment E' },
      { id: 'F', label: 'Segment F', role: 'digital_drive', required: false, description: 'Segment F' },
      { id: 'G', label: 'Segment G', role: 'digital_drive', required: false, description: 'Segment G' },
      { id: 'DP', label: 'Decimal (DP)', role: 'digital_drive', required: false, description: 'Decimal point' },
    ],
    defaultProps: { color: 'red', pinMode: 'tm1637' },
  },

  'lcd-16x2': {
    type: 'lcd-16x2',
    wokwiTag: 'wokwi-lcd1602',
    label: 'LCD 16x2 Display',
    category: 'actuator',
    paletteCategory: 'outputs',
    searchKeywords: ['lcd', '16x2', '1602', 'i2c', 'screen', 'text', 'display', 'liquidcrystal'],
    isActiveSensor: false,
    pins: [
      { id: 'GND', label: 'GND (I2C)', role: 'gnd', required: false, description: 'I2C backpack ground' },
      { id: 'VCC', label: 'VCC (5V)', role: 'vcc', required: false, description: 'I2C backpack 5V power' },
      { id: 'SDA', label: 'SDA (A4)', role: 'digital_drive', required: false, description: 'I2C data line (connect to Uno A4)' },
      { id: 'SCL', label: 'SCL (A5)', role: 'digital_drive', required: false, description: 'I2C clock line (connect to Uno A5)' },
      { id: 'VSS', label: 'VSS (GND)', role: 'gnd', required: false, description: 'Parallel ground' },
      { id: 'VDD', label: 'VDD (5V)', role: 'vcc', required: false, description: 'Parallel 5V power' },
      { id: 'V0', label: 'Contrast (V0)', role: 'passive', required: false, description: 'Contrast voltage' },
      { id: 'RS', label: 'Register Select (RS)', role: 'digital_drive', required: false, description: 'Parallel RS pin' },
      { id: 'RW', label: 'Read/Write (RW)', role: 'gnd', required: false, description: 'Connect to GND for write mode' },
      { id: 'E', label: 'Enable (E)', role: 'digital_drive', required: false, description: 'Parallel Enable strobe pin' },
      { id: 'D0', label: 'Data D0', role: 'digital_drive', required: false, description: 'Data bit 0' },
      { id: 'D1', label: 'Data D1', role: 'digital_drive', required: false, description: 'Data bit 1' },
      { id: 'D2', label: 'Data D2', role: 'digital_drive', required: false, description: 'Data bit 2' },
      { id: 'D3', label: 'Data D3', role: 'digital_drive', required: false, description: 'Data bit 3' },
      { id: 'D4', label: 'Data D4', role: 'digital_drive', required: false, description: '4-bit/8-bit Data bit 4' },
      { id: 'D5', label: 'Data D5', role: 'digital_drive', required: false, description: '4-bit/8-bit Data bit 5' },
      { id: 'D6', label: 'Data D6', role: 'digital_drive', required: false, description: '4-bit/8-bit Data bit 6' },
      { id: 'D7', label: 'Data D7', role: 'digital_drive', required: false, description: '4-bit/8-bit Data bit 7' },
      { id: 'A', label: 'Backlight (+)', role: 'vcc', required: false, description: 'LED backlight anode' },
      { id: 'K', label: 'Backlight (-)', role: 'gnd', required: false, description: 'LED backlight cathode' },
    ],
    defaultProps: { pinMode: 'i2c', background: 'green', i2cAddress: 0x27 },
  },

  'ic-74hc00': {
    type: 'ic-74hc00',
    wokwiTag: 'robosa-logic-ic-svg',
    label: '74HC00 Quad NAND',
    category: 'passive',
    paletteCategory: 'logic',
    searchKeywords: ['74hc00', '7400', 'nand', 'quad', 'gate', 'logic', 'ic', 'chip', 'dip14'],
    isActiveSensor: false,
    pins: [
      { id: '1A', label: 'Gate 1 Input A (Pin 1)', role: 'digital_sense', required: false, description: 'First input for NAND gate 1' },
      { id: '1B', label: 'Gate 1 Input B (Pin 2)', role: 'digital_sense', required: false, description: 'Second input for NAND gate 1' },
      { id: '1Y', label: 'Gate 1 Output Y (Pin 3)', role: 'digital_drive', required: false, description: 'Output of NAND gate 1' },
      { id: '2A', label: 'Gate 2 Input A (Pin 4)', role: 'digital_sense', required: false, description: 'First input for NAND gate 2' },
      { id: '2B', label: 'Gate 2 Input B (Pin 5)', role: 'digital_sense', required: false, description: 'Second input for NAND gate 2' },
      { id: '2Y', label: 'Gate 2 Output Y (Pin 6)', role: 'digital_drive', required: false, description: 'Output of NAND gate 2' },
      { id: 'GND', label: 'Ground (Pin 7)', role: 'gnd', required: false, description: 'Chip negative power ground' },
      { id: '3Y', label: 'Gate 3 Output Y (Pin 8)', role: 'digital_drive', required: false, description: 'Output of NAND gate 3' },
      { id: '3A', label: 'Gate 3 Input A (Pin 9)', role: 'digital_sense', required: false, description: 'First input for NAND gate 3' },
      { id: '3B', label: 'Gate 3 Input B (Pin 10)', role: 'digital_sense', required: false, description: 'Second input for NAND gate 3' },
      { id: '4Y', label: 'Gate 4 Output Y (Pin 11)', role: 'digital_drive', required: false, description: 'Output of NAND gate 4' },
      { id: '4A', label: 'Gate 4 Input A (Pin 12)', role: 'digital_sense', required: false, description: 'First input for NAND gate 4' },
      { id: '4B', label: 'Gate 4 Input B (Pin 13)', role: 'digital_sense', required: false, description: 'Second input for NAND gate 4' },
      { id: 'VCC', label: 'Power VCC (Pin 14)', role: 'vcc', required: false, description: 'Positive supply power (3V to 5V)' },
    ],
    defaultProps: {},
  },

  'ic-74hc08': {
    type: 'ic-74hc08',
    wokwiTag: 'robosa-logic-ic-svg',
    label: '74HC08 Quad AND',
    category: 'passive',
    paletteCategory: 'logic',
    searchKeywords: ['74hc08', '7408', 'and', 'quad', 'gate', 'logic', 'ic', 'chip', 'dip14'],
    isActiveSensor: false,
    pins: [
      { id: '1A', label: 'Gate 1 Input A (Pin 1)', role: 'digital_sense', required: false, description: 'First input for AND gate 1' },
      { id: '1B', label: 'Gate 1 Input B (Pin 2)', role: 'digital_sense', required: false, description: 'Second input for AND gate 1' },
      { id: '1Y', label: 'Gate 1 Output Y (Pin 3)', role: 'digital_drive', required: false, description: 'Output of AND gate 1' },
      { id: '2A', label: 'Gate 2 Input A (Pin 4)', role: 'digital_sense', required: false, description: 'First input for AND gate 2' },
      { id: '2B', label: 'Gate 2 Input B (Pin 5)', role: 'digital_sense', required: false, description: 'Second input for AND gate 2' },
      { id: '2Y', label: 'Gate 2 Output Y (Pin 6)', role: 'digital_drive', required: false, description: 'Output of AND gate 2' },
      { id: 'GND', label: 'Ground (Pin 7)', role: 'gnd', required: false, description: 'Chip negative power ground' },
      { id: '3Y', label: 'Gate 3 Output Y (Pin 8)', role: 'digital_drive', required: false, description: 'Output of AND gate 3' },
      { id: '3A', label: 'Gate 3 Input A (Pin 9)', role: 'digital_sense', required: false, description: 'First input for AND gate 3' },
      { id: '3B', label: 'Gate 3 Input B (Pin 10)', role: 'digital_sense', required: false, description: 'Second input for AND gate 3' },
      { id: '4Y', label: 'Gate 4 Output Y (Pin 11)', role: 'digital_drive', required: false, description: 'Output of AND gate 4' },
      { id: '4A', label: 'Gate 4 Input A (Pin 12)', role: 'digital_sense', required: false, description: 'First input for AND gate 4' },
      { id: '4B', label: 'Gate 4 Input B (Pin 13)', role: 'digital_sense', required: false, description: 'Second input for AND gate 4' },
      { id: 'VCC', label: 'Power VCC (Pin 14)', role: 'vcc', required: false, description: 'Positive supply power (3V to 5V)' },
    ],
    defaultProps: {},
  },

  'ic-74hc32': {
    type: 'ic-74hc32',
    wokwiTag: 'robosa-logic-ic-svg',
    label: '74HC32 Quad OR',
    category: 'passive',
    paletteCategory: 'logic',
    searchKeywords: ['74hc32', '7432', 'or', 'quad', 'gate', 'logic', 'ic', 'chip', 'dip14'],
    isActiveSensor: false,
    pins: [
      { id: '1A', label: 'Gate 1 Input A (Pin 1)', role: 'digital_sense', required: false, description: 'First input for OR gate 1' },
      { id: '1B', label: 'Gate 1 Input B (Pin 2)', role: 'digital_sense', required: false, description: 'Second input for OR gate 1' },
      { id: '1Y', label: 'Gate 1 Output Y (Pin 3)', role: 'digital_drive', required: false, description: 'Output of OR gate 1' },
      { id: '2A', label: 'Gate 2 Input A (Pin 4)', role: 'digital_sense', required: false, description: 'First input for OR gate 2' },
      { id: '2B', label: 'Gate 2 Input B (Pin 5)', role: 'digital_sense', required: false, description: 'Second input for OR gate 2' },
      { id: '2Y', label: 'Gate 2 Output Y (Pin 6)', role: 'digital_drive', required: false, description: 'Output of OR gate 2' },
      { id: 'GND', label: 'Ground (Pin 7)', role: 'gnd', required: false, description: 'Chip negative power ground' },
      { id: '3Y', label: 'Gate 3 Output Y (Pin 8)', role: 'digital_drive', required: false, description: 'Output of OR gate 3' },
      { id: '3A', label: 'Gate 3 Input A (Pin 9)', role: 'digital_sense', required: false, description: 'First input for OR gate 3' },
      { id: '3B', label: 'Gate 3 Input B (Pin 10)', role: 'digital_sense', required: false, description: 'Second input for OR gate 3' },
      { id: '4Y', label: 'Gate 4 Output Y (Pin 11)', role: 'digital_drive', required: false, description: 'Output of OR gate 4' },
      { id: '4A', label: 'Gate 4 Input A (Pin 12)', role: 'digital_sense', required: false, description: 'First input for OR gate 4' },
      { id: '4B', label: 'Gate 4 Input B (Pin 13)', role: 'digital_sense', required: false, description: 'Second input for OR gate 4' },
      { id: 'VCC', label: 'Power VCC (Pin 14)', role: 'vcc', required: false, description: 'Positive supply power (3V to 5V)' },
    ],
    defaultProps: {},
  },

  'ic-74hc02': {
    type: 'ic-74hc02',
    wokwiTag: 'robosa-logic-ic-svg',
    label: '74HC02 Quad NOR',
    category: 'passive',
    paletteCategory: 'logic',
    searchKeywords: ['74hc02', '7402', 'nor', 'quad', 'gate', 'logic', 'ic', 'chip', 'dip14'],
    isActiveSensor: false,
    pins: [
      { id: '1Y', label: 'Gate 1 Output Y (Pin 1)', role: 'digital_drive', required: false, description: 'Output of NOR gate 1' },
      { id: '1A', label: 'Gate 1 Input A (Pin 2)', role: 'digital_sense', required: false, description: 'First input for NOR gate 1' },
      { id: '1B', label: 'Gate 1 Input B (Pin 3)', role: 'digital_sense', required: false, description: 'Second input for NOR gate 1' },
      { id: '2Y', label: 'Gate 2 Output Y (Pin 4)', role: 'digital_drive', required: false, description: 'Output of NOR gate 2' },
      { id: '2A', label: 'Gate 2 Input A (Pin 5)', role: 'digital_sense', required: false, description: 'First input for NOR gate 2' },
      { id: '2B', label: 'Gate 2 Input B (Pin 6)', role: 'digital_sense', required: false, description: 'Second input for NOR gate 2' },
      { id: 'GND', label: 'Ground (Pin 7)', role: 'gnd', required: false, description: 'Chip negative power ground' },
      { id: '3A', label: 'Gate 3 Input A (Pin 8)', role: 'digital_sense', required: false, description: 'First input for NOR gate 3' },
      { id: '3B', label: 'Gate 3 Input B (Pin 9)', role: 'digital_sense', required: false, description: 'Second input for NOR gate 3' },
      { id: '3Y', label: 'Gate 3 Output Y (Pin 10)', role: 'digital_drive', required: false, description: 'Output of NOR gate 3' },
      { id: '4A', label: 'Gate 4 Input A (Pin 11)', role: 'digital_sense', required: false, description: 'First input for NOR gate 4' },
      { id: '4B', label: 'Gate 4 Input B (Pin 12)', role: 'digital_sense', required: false, description: 'Second input for NOR gate 4' },
      { id: '4Y', label: 'Gate 4 Output Y (Pin 13)', role: 'digital_drive', required: false, description: 'Output of NOR gate 4' },
      { id: 'VCC', label: 'Power VCC (Pin 14)', role: 'vcc', required: false, description: 'Positive supply power (3V to 5V)' },
    ],
    defaultProps: {},
  },

  'ic-74hc86': {
    type: 'ic-74hc86',
    wokwiTag: 'robosa-logic-ic-svg',
    label: '74HC86 Quad XOR',
    category: 'passive',
    paletteCategory: 'logic',
    searchKeywords: ['74hc86', '7486', 'xor', 'exclusive or', 'quad', 'gate', 'logic', 'ic', 'chip'],
    isActiveSensor: false,
    pins: [
      { id: '1A', label: 'Gate 1 Input A (Pin 1)', role: 'digital_sense', required: false, description: 'First input for XOR gate 1' },
      { id: '1B', label: 'Gate 1 Input B (Pin 2)', role: 'digital_sense', required: false, description: 'Second input for XOR gate 1' },
      { id: '1Y', label: 'Gate 1 Output Y (Pin 3)', role: 'digital_drive', required: false, description: 'Output of XOR gate 1' },
      { id: '2A', label: 'Gate 2 Input A (Pin 4)', role: 'digital_sense', required: false, description: 'First input for XOR gate 2' },
      { id: '2B', label: 'Gate 2 Input B (Pin 5)', role: 'digital_sense', required: false, description: 'Second input for XOR gate 2' },
      { id: '2Y', label: 'Gate 2 Output Y (Pin 6)', role: 'digital_drive', required: false, description: 'Output of XOR gate 2' },
      { id: 'GND', label: 'Ground (Pin 7)', role: 'gnd', required: false, description: 'Chip negative power ground' },
      { id: '3Y', label: 'Gate 3 Output Y (Pin 8)', role: 'digital_drive', required: false, description: 'Output of XOR gate 3' },
      { id: '3A', label: 'Gate 3 Input A (Pin 9)', role: 'digital_sense', required: false, description: 'First input for XOR gate 3' },
      { id: '3B', label: 'Gate 3 Input B (Pin 10)', role: 'digital_sense', required: false, description: 'Second input for XOR gate 3' },
      { id: '4Y', label: 'Gate 4 Output Y (Pin 11)', role: 'digital_drive', required: false, description: 'Output of XOR gate 4' },
      { id: '4A', label: 'Gate 4 Input A (Pin 12)', role: 'digital_sense', required: false, description: 'First input for XOR gate 4' },
      { id: '4B', label: 'Gate 4 Input B (Pin 13)', role: 'digital_sense', required: false, description: 'Second input for XOR gate 4' },
      { id: 'VCC', label: 'Power VCC (Pin 14)', role: 'vcc', required: false, description: 'Positive supply power (3V to 5V)' },
    ],
    defaultProps: {},
  },

  'ic-74hc04': {
    type: 'ic-74hc04',
    wokwiTag: 'robosa-logic-ic-svg',
    label: '74HC04 Hex NOT Inverter',
    category: 'passive',
    paletteCategory: 'logic',
    searchKeywords: ['74hc04', '7404', 'not', 'inverter', 'hex', 'gate', 'logic', 'ic', 'chip'],
    isActiveSensor: false,
    pins: [
      { id: '1A', label: 'Inverter 1 Input (Pin 1)', role: 'digital_sense', required: false, description: 'Input to NOT gate 1' },
      { id: '1Y', label: 'Inverter 1 Output (Pin 2)', role: 'digital_drive', required: false, description: 'Inverted output of gate 1' },
      { id: '2A', label: 'Inverter 2 Input (Pin 3)', role: 'digital_sense', required: false, description: 'Input to NOT gate 2' },
      { id: '2Y', label: 'Inverter 2 Output (Pin 4)', role: 'digital_drive', required: false, description: 'Inverted output of gate 2' },
      { id: '3A', label: 'Inverter 3 Input (Pin 5)', role: 'digital_sense', required: false, description: 'Input to NOT gate 3' },
      { id: '3Y', label: 'Inverter 3 Output (Pin 6)', role: 'digital_drive', required: false, description: 'Inverted output of gate 3' },
      { id: 'GND', label: 'Ground (Pin 7)', role: 'gnd', required: false, description: 'Chip negative power ground' },
      { id: '4Y', label: 'Inverter 4 Output (Pin 8)', role: 'digital_drive', required: false, description: 'Inverted output of gate 4' },
      { id: '4A', label: 'Inverter 4 Input (Pin 9)', role: 'digital_sense', required: false, description: 'Input to NOT gate 4' },
      { id: '5Y', label: 'Inverter 5 Output (Pin 10)', role: 'digital_drive', required: false, description: 'Inverted output of gate 5' },
      { id: '5A', label: 'Inverter 5 Input (Pin 11)', role: 'digital_sense', required: false, description: 'Input to NOT gate 5' },
      { id: '6Y', label: 'Inverter 6 Output (Pin 12)', role: 'digital_drive', required: false, description: 'Inverted output of gate 6' },
      { id: '6A', label: 'Inverter 6 Input (Pin 13)', role: 'digital_sense', required: false, description: 'Input to NOT gate 6' },
      { id: 'VCC', label: 'Power VCC (Pin 14)', role: 'vcc', required: false, description: 'Positive supply power (3V to 5V)' },
    ],
    defaultProps: {},
  },

  'ic-triple-3in': {
    type: 'ic-triple-3in',
    wokwiTag: 'robosa-logic-ic-svg',
    label: 'Triple 3-Input Gate',
    category: 'passive',
    paletteCategory: 'logic',
    searchKeywords: ['triple', '3-input', '74hc10', '74hc11', '74hc27', 'nand', 'and', 'or', 'nor', 'gate', 'logic'],
    isActiveSensor: false,
    pins: [
      { id: '1A', label: 'Gate 1 Input A (Pin 1)', role: 'digital_sense', required: false, description: 'Input A for 3-input gate 1' },
      { id: '1B', label: 'Gate 1 Input B (Pin 2)', role: 'digital_sense', required: false, description: 'Input B for 3-input gate 1' },
      { id: '2A', label: 'Gate 2 Input A (Pin 3)', role: 'digital_sense', required: false, description: 'Input A for 3-input gate 2' },
      { id: '2B', label: 'Gate 2 Input B (Pin 4)', role: 'digital_sense', required: false, description: 'Input B for 3-input gate 2' },
      { id: '2C', label: 'Gate 2 Input C (Pin 5)', role: 'digital_sense', required: false, description: 'Input C for 3-input gate 2' },
      { id: '2Y', label: 'Gate 2 Output Y (Pin 6)', role: 'digital_drive', required: false, description: 'Output of 3-input gate 2' },
      { id: 'GND', label: 'Ground (Pin 7)', role: 'gnd', required: false, description: 'Chip negative power ground' },
      { id: '3Y', label: 'Gate 3 Output Y (Pin 8)', role: 'digital_drive', required: false, description: 'Output of 3-input gate 3' },
      { id: '3A', label: 'Gate 3 Input A (Pin 9)', role: 'digital_sense', required: false, description: 'Input A for 3-input gate 3' },
      { id: '3B', label: 'Gate 3 Input B (Pin 10)', role: 'digital_sense', required: false, description: 'Input B for 3-input gate 3' },
      { id: '3C', label: 'Gate 3 Input C (Pin 11)', role: 'digital_sense', required: false, description: 'Input C for 3-input gate 3' },
      { id: '1Y', label: 'Gate 1 Output Y (Pin 12)', role: 'digital_drive', required: false, description: 'Output of 3-input gate 1' },
      { id: '1C', label: 'Gate 1 Input C (Pin 13)', role: 'digital_sense', required: false, description: 'Input C for 3-input gate 1' },
      { id: 'VCC', label: 'Power VCC (Pin 14)', role: 'vcc', required: false, description: 'Positive supply power (3V to 5V)' },
    ],
    defaultProps: { gateOp: 'NAND' },
  },

  'ic-dual-4in': {
    type: 'ic-dual-4in',
    wokwiTag: 'robosa-logic-ic-svg',
    label: 'Dual 4-Input Gate',
    category: 'passive',
    paletteCategory: 'logic',
    searchKeywords: ['dual', '4-input', '74hc20', '74hc21', '74hc4002', 'nand', 'and', 'or', 'nor', 'gate', 'logic'],
    isActiveSensor: false,
    pins: [
      { id: '1A', label: 'Gate 1 Input A (Pin 1)', role: 'digital_sense', required: false, description: 'Input A for 4-input gate 1' },
      { id: '1B', label: 'Gate 1 Input B (Pin 2)', role: 'digital_sense', required: false, description: 'Input B for 4-input gate 1' },
      { id: 'NC1', label: 'No Connect (Pin 3)', role: 'passive', required: false, description: 'Unused package pin' },
      { id: '1C', label: 'Gate 1 Input C (Pin 4)', role: 'digital_sense', required: false, description: 'Input C for 4-input gate 1' },
      { id: '1D', label: 'Gate 1 Input D (Pin 5)', role: 'digital_sense', required: false, description: 'Input D for 4-input gate 1' },
      { id: '1Y', label: 'Gate 1 Output Y (Pin 6)', role: 'digital_drive', required: false, description: 'Output of 4-input gate 1' },
      { id: 'GND', label: 'Ground (Pin 7)', role: 'gnd', required: false, description: 'Chip negative power ground' },
      { id: '2Y', label: 'Gate 2 Output Y (Pin 8)', role: 'digital_drive', required: false, description: 'Output of 4-input gate 2' },
      { id: '2A', label: 'Gate 2 Input A (Pin 9)', role: 'digital_sense', required: false, description: 'Input A for 4-input gate 2' },
      { id: '2B', label: 'Gate 2 Input B (Pin 10)', role: 'digital_sense', required: false, description: 'Input B for 4-input gate 2' },
      { id: 'NC2', label: 'No Connect (Pin 11)', role: 'passive', required: false, description: 'Unused package pin' },
      { id: '2C', label: 'Gate 2 Input C (Pin 12)', role: 'digital_sense', required: false, description: 'Input C for 4-input gate 2' },
      { id: '2D', label: 'Gate 2 Input D (Pin 13)', role: 'digital_sense', required: false, description: 'Input D for 4-input gate 2' },
      { id: 'VCC', label: 'Power VCC (Pin 14)', role: 'vcc', required: false, description: 'Positive supply power (3V to 5V)' },
    ],
    defaultProps: { gateOp: 'NAND' },
  },

  'ic-4bit-latch': {
    type: 'ic-4bit-latch',
    wokwiTag: 'robosa-logic-ic-svg',
    label: '74HC75 4-Bit Latch',
    category: 'passive',
    paletteCategory: 'logic',
    searchKeywords: ['74hc75', '7475', 'latch', '4-bit', 'memory', 'd-latch', 'logic', 'ic'],
    isActiveSensor: false,
    pins: [
      { id: 'Q1N', label: 'Inverted Q1 (Pin 1)', role: 'digital_drive', required: false, description: 'Complement output of latch 1' },
      { id: 'D1', label: 'Data D1 (Pin 2)', role: 'digital_sense', required: false, description: 'Data input for latch 1' },
      { id: 'D2', label: 'Data D2 (Pin 3)', role: 'digital_sense', required: false, description: 'Data input for latch 2' },
      { id: 'LE34', label: 'Enable 3-4 (Pin 4)', role: 'digital_sense', required: false, description: 'HIGH lets latches 3 and 4 follow inputs' },
      { id: 'VCC', label: 'Power VCC (Pin 5)', role: 'vcc', required: false, description: 'Positive supply power (3V to 5V)' },
      { id: 'D3', label: 'Data D3 (Pin 6)', role: 'digital_sense', required: false, description: 'Data input for latch 3' },
      { id: 'D4', label: 'Data D4 (Pin 7)', role: 'digital_sense', required: false, description: 'Data input for latch 4' },
      { id: 'Q3N', label: 'Inverted Q3 (Pin 8)', role: 'digital_drive', required: false, description: 'Complement output of latch 3' },
      { id: 'Q3', label: 'Output Q3 (Pin 9)', role: 'digital_drive', required: false, description: 'Stored output of latch 3' },
      { id: 'Q4', label: 'Output Q4 (Pin 10)', role: 'digital_drive', required: false, description: 'Stored output of latch 4' },
      { id: 'Q4N', label: 'Inverted Q4 (Pin 11)', role: 'digital_drive', required: false, description: 'Complement output of latch 4' },
      { id: 'GND', label: 'Ground (Pin 12)', role: 'gnd', required: false, description: 'Chip negative power ground' },
      { id: 'LE12', label: 'Enable 1-2 (Pin 13)', role: 'digital_sense', required: false, description: 'HIGH lets latches 1 and 2 follow inputs' },
      { id: 'Q2N', label: 'Inverted Q2 (Pin 14)', role: 'digital_drive', required: false, description: 'Complement output of latch 2' },
      { id: 'Q2', label: 'Output Q2 (Pin 15)', role: 'digital_drive', required: false, description: 'Stored output of latch 2' },
      { id: 'Q1', label: 'Output Q1 (Pin 16)', role: 'digital_drive', required: false, description: 'Stored output of latch 1' },
    ],
    defaultProps: {},
  },

  'ic-binary-counter': {
    type: 'ic-binary-counter',
    wokwiTag: 'robosa-logic-ic-svg',
    label: '74HC93 Binary Counter',
    category: 'passive',
    paletteCategory: 'logic',
    searchKeywords: ['74hc93', '7493', 'counter', 'binary', '4-bit', 'ripple', 'clock', 'logic', 'ic'],
    isActiveSensor: false,
    pins: [
      { id: 'CP1', label: 'Clock Input CP1 (Pin 1)', role: 'digital_sense', required: false, description: 'Falling-edge clock for bits Q1 to Q3 (wire to Q0 for 4-bit counting)' },
      { id: 'MR1', label: 'Master Reset 1 (Pin 2)', role: 'digital_sense', required: false, description: 'Set MR1 and MR2 both HIGH to reset count to zero' },
      { id: 'MR2', label: 'Master Reset 2 (Pin 3)', role: 'digital_sense', required: false, description: 'Set MR1 and MR2 both HIGH to reset count to zero' },
      { id: 'NC1', label: 'No Connect (Pin 4)', role: 'passive', required: false, description: 'Unused package pin' },
      { id: 'VCC', label: 'Power VCC (Pin 5)', role: 'vcc', required: false, description: 'Positive supply power (3V to 5V)' },
      { id: 'NC2', label: 'No Connect (Pin 6)', role: 'passive', required: false, description: 'Unused package pin' },
      { id: 'NC3', label: 'No Connect (Pin 7)', role: 'passive', required: false, description: 'Unused package pin' },
      { id: 'Q2', label: 'Output Q2 (Pin 8)', role: 'digital_drive', required: false, description: 'Binary bit 2 output (value 4)' },
      { id: 'Q1', label: 'Output Q1 (Pin 9)', role: 'digital_drive', required: false, description: 'Binary bit 1 output (value 2)' },
      { id: 'GND', label: 'Ground (Pin 10)', role: 'gnd', required: false, description: 'Chip negative power ground' },
      { id: 'Q3', label: 'Output Q3 (Pin 11)', role: 'digital_drive', required: false, description: 'Binary bit 3 output (value 8)' },
      { id: 'Q0', label: 'Output Q0 (Pin 12)', role: 'digital_drive', required: false, description: 'Binary bit 0 output (value 1)' },
      { id: 'NC4', label: 'No Connect (Pin 13)', role: 'passive', required: false, description: 'Unused package pin' },
      { id: 'CP0', label: 'Clock Input CP0 (Pin 14)', role: 'digital_sense', required: false, description: 'Falling-edge main clock input for bit Q0' },
    ],
    defaultProps: {},
  },

  'ic-4bit-adder': {
    type: 'ic-4bit-adder',
    wokwiTag: 'robosa-logic-ic-svg',
    label: '74HC283 4-Bit Adder',
    category: 'passive',
    paletteCategory: 'logic',
    searchKeywords: ['74hc283', '74283', 'adder', '4-bit', 'alu', 'math', 'binary', 'sum', 'carry'],
    isActiveSensor: false,
    pins: [
      { id: 'S1', label: 'Sum S1 (Pin 1)', role: 'digital_drive', required: false, description: 'Sum output bit 1 (value 2)' },
      { id: 'B1', label: 'Input B1 (Pin 2)', role: 'digital_sense', required: false, description: 'Number B bit 1 (value 2)' },
      { id: 'A1', label: 'Input A1 (Pin 3)', role: 'digital_sense', required: false, description: 'Number A bit 1 (value 2)' },
      { id: 'S0', label: 'Sum S0 (Pin 4)', role: 'digital_drive', required: false, description: 'Sum output bit 0 (value 1)' },
      { id: 'A0', label: 'Input A0 (Pin 5)', role: 'digital_sense', required: false, description: 'Number A bit 0 (value 1)' },
      { id: 'B0', label: 'Input B0 (Pin 6)', role: 'digital_sense', required: false, description: 'Number B bit 0 (value 1)' },
      { id: 'C0', label: 'Carry In C0 (Pin 7)', role: 'digital_sense', required: false, description: 'Carry-in bit added to total' },
      { id: 'GND', label: 'Ground (Pin 8)', role: 'gnd', required: false, description: 'Chip negative power ground' },
      { id: 'C4', label: 'Carry Out C4 (Pin 9)', role: 'digital_drive', required: false, description: 'Carry-out overflow bit (value 16)' },
      { id: 'S3', label: 'Sum S3 (Pin 10)', role: 'digital_drive', required: false, description: 'Sum output bit 3 (value 8)' },
      { id: 'B3', label: 'Input B3 (Pin 11)', role: 'digital_sense', required: false, description: 'Number B bit 3 (value 8)' },
      { id: 'A3', label: 'Input A3 (Pin 12)', role: 'digital_sense', required: false, description: 'Number A bit 3 (value 8)' },
      { id: 'S2', label: 'Sum S2 (Pin 13)', role: 'digital_drive', required: false, description: 'Sum output bit 2 (value 4)' },
      { id: 'A2', label: 'Input A2 (Pin 14)', role: 'digital_sense', required: false, description: 'Number A bit 2 (value 4)' },
      { id: 'B2', label: 'Input B2 (Pin 15)', role: 'digital_sense', required: false, description: 'Number B bit 2 (value 4)' },
      { id: 'VCC', label: 'Power VCC (Pin 16)', role: 'vcc', required: false, description: 'Positive supply power (3V to 5V)' },
    ],
    defaultProps: {},
  },

  'ic-shift-register': {
    type: 'ic-shift-register',
    wokwiTag: 'robosa-logic-ic-svg',
    label: '74HC595 Shift Register',
    category: 'passive',
    paletteCategory: 'logic',
    searchKeywords: ['74hc595', '595', 'shift', 'register', '8-bit', 'serial', 'parallel', 'shiftout', 'logic'],
    isActiveSensor: false,
    pins: [
      { id: 'Q1', label: 'Output Q1 (Pin 1)', role: 'digital_drive', required: false, description: 'Parallel output bit 1' },
      { id: 'Q2', label: 'Output Q2 (Pin 2)', role: 'digital_drive', required: false, description: 'Parallel output bit 2' },
      { id: 'Q3', label: 'Output Q3 (Pin 3)', role: 'digital_drive', required: false, description: 'Parallel output bit 3' },
      { id: 'Q4', label: 'Output Q4 (Pin 4)', role: 'digital_drive', required: false, description: 'Parallel output bit 4' },
      { id: 'Q5', label: 'Output Q5 (Pin 5)', role: 'digital_drive', required: false, description: 'Parallel output bit 5' },
      { id: 'Q6', label: 'Output Q6 (Pin 6)', role: 'digital_drive', required: false, description: 'Parallel output bit 6' },
      { id: 'Q7', label: 'Output Q7 (Pin 7)', role: 'digital_drive', required: false, description: 'Parallel output bit 7' },
      { id: 'GND', label: 'Ground (Pin 8)', role: 'gnd', required: false, description: 'Chip negative power ground' },
      { id: 'Q7S', label: 'Serial Out Q7S (Pin 9)', role: 'digital_drive', required: false, description: 'Daisy-chain overflow bit for next 74HC595' },
      { id: 'MR', label: 'Master Reset MR (Pin 10)', role: 'digital_sense', required: false, description: 'Active-low reset (tie HIGH or leave open)' },
      { id: 'SHCP', label: 'Shift Clock SHCP (Pin 11)', role: 'digital_sense', required: false, description: 'Rising edge shifts DS bit into register' },
      { id: 'STCP', label: 'Latch Clock STCP (Pin 12)', role: 'digital_sense', required: false, description: 'Rising edge copies shifted bits to Q0..Q7' },
      { id: 'OE', label: 'Output Enable OE (Pin 13)', role: 'digital_sense', required: false, description: 'Active-low enable (tie LOW or leave open)' },
      { id: 'DS', label: 'Serial Data DS (Pin 14)', role: 'digital_sense', required: false, description: 'Serial input data bit' },
      { id: 'Q0', label: 'Output Q0 (Pin 15)', role: 'digital_drive', required: false, description: 'Parallel output bit 0' },
      { id: 'VCC', label: 'Power VCC (Pin 16)', role: 'vcc', required: false, description: 'Positive supply power (3V to 5V)' },
    ],
    defaultProps: {},
  },

  'ic-7seg-decoder': {
    type: 'ic-7seg-decoder',
    wokwiTag: 'robosa-logic-ic-svg',
    label: 'CD4511 7-Seg Decoder',
    category: 'passive',
    paletteCategory: 'logic',
    searchKeywords: ['cd4511', '4511', '7447', 'bcd', 'decoder', '7-segment', 'display', 'driver', 'logic'],
    isActiveSensor: false,
    pins: [
      { id: 'B', label: 'BCD Bit B (Pin 1)', role: 'digital_sense', required: false, description: 'Binary input bit 1 (value 2)' },
      { id: 'C', label: 'BCD Bit C (Pin 2)', role: 'digital_sense', required: false, description: 'Binary input bit 2 (value 4)' },
      { id: 'LT', label: 'Lamp Test LT (Pin 3)', role: 'digital_sense', required: false, description: 'Active-low test lights all 7 segments' },
      { id: 'BI', label: 'Blanking BI (Pin 4)', role: 'digital_sense', required: false, description: 'Active-low blanking turns all segments off' },
      { id: 'LE', label: 'Latch Enable LE (Pin 5)', role: 'digital_sense', required: false, description: 'LOW decodes live, HIGH freezes displayed digit' },
      { id: 'D', label: 'BCD Bit D (Pin 6)', role: 'digital_sense', required: false, description: 'Binary input bit 3 (value 8)' },
      { id: 'A', label: 'BCD Bit A (Pin 7)', role: 'digital_sense', required: false, description: 'Binary input bit 0 (value 1)' },
      { id: 'GND', label: 'Ground (Pin 8)', role: 'gnd', required: false, description: 'Chip negative power ground' },
      { id: 'e', label: 'Segment e (Pin 9)', role: 'digital_drive', required: false, description: 'Output for 7-segment bar E' },
      { id: 'd', label: 'Segment d (Pin 10)', role: 'digital_drive', required: false, description: 'Output for 7-segment bar D' },
      { id: 'c', label: 'Segment c (Pin 11)', role: 'digital_drive', required: false, description: 'Output for 7-segment bar C' },
      { id: 'b', label: 'Segment b (Pin 12)', role: 'digital_drive', required: false, description: 'Output for 7-segment bar B' },
      { id: 'a', label: 'Segment a (Pin 13)', role: 'digital_drive', required: false, description: 'Output for 7-segment bar A' },
      { id: 'g', label: 'Segment g (Pin 14)', role: 'digital_drive', required: false, description: 'Output for 7-segment bar G' },
      { id: 'f', label: 'Segment f (Pin 15)', role: 'digital_drive', required: false, description: 'Output for 7-segment bar F' },
      { id: 'VCC', label: 'Power VCC (Pin 16)', role: 'vcc', required: false, description: 'Positive supply power (3V to 5V)' },
    ],
    defaultProps: {},
  },

  'ic-dual-jk-ff': {
    type: 'ic-dual-jk-ff',
    wokwiTag: 'robosa-logic-ic-svg',
    label: '74HC73 Dual J-K Flip-Flop',
    category: 'passive',
    paletteCategory: 'logic',
    searchKeywords: ['74hc73', '7473', 'jk', 'j-k', 'flip-flop', 'flipflop', 'toggle', 'logic', 'ic'],
    isActiveSensor: false,
    pins: [
      { id: '1CLK', label: 'FF1 Clock (Pin 1)', role: 'digital_sense', required: false, description: 'Falling-edge clock input for J-K flip-flop 1' },
      { id: '1CLR', label: 'FF1 Clear (Pin 2)', role: 'digital_sense', required: false, description: 'Active-low reset forces 1Q LOW' },
      { id: '1K', label: 'FF1 Input K (Pin 3)', role: 'digital_sense', required: false, description: 'K control input for flip-flop 1' },
      { id: 'VCC', label: 'Power VCC (Pin 4)', role: 'vcc', required: false, description: 'Positive supply power (3V to 5V)' },
      { id: '2CLK', label: 'FF2 Clock (Pin 5)', role: 'digital_sense', required: false, description: 'Falling-edge clock input for J-K flip-flop 2' },
      { id: '2CLR', label: 'FF2 Clear (Pin 6)', role: 'digital_sense', required: false, description: 'Active-low reset forces 2Q LOW' },
      { id: '2J', label: 'FF2 Input J (Pin 7)', role: 'digital_sense', required: false, description: 'J control input for flip-flop 2' },
      { id: '2QN', label: 'FF2 Inverted Q (Pin 8)', role: 'digital_drive', required: false, description: 'Inverted output of flip-flop 2' },
      { id: '2Q', label: 'FF2 Output Q (Pin 9)', role: 'digital_drive', required: false, description: 'Main output of flip-flop 2' },
      { id: '2K', label: 'FF2 Input K (Pin 10)', role: 'digital_sense', required: false, description: 'K control input for flip-flop 2' },
      { id: 'GND', label: 'Ground (Pin 11)', role: 'gnd', required: false, description: 'Chip negative power ground' },
      { id: '1Q', label: 'FF1 Output Q (Pin 12)', role: 'digital_drive', required: false, description: 'Main output of flip-flop 1' },
      { id: '1QN', label: 'FF1 Inverted Q (Pin 13)', role: 'digital_drive', required: false, description: 'Inverted output of flip-flop 1' },
      { id: '1J', label: 'FF1 Input J (Pin 14)', role: 'digital_sense', required: false, description: 'J control input for flip-flop 1' },
    ],
    defaultProps: {},
  },

  'ic-dual-d-ff': {
    type: 'ic-dual-d-ff',
    wokwiTag: 'robosa-logic-ic-svg',
    label: '74HC74 Dual D Flip-Flop',
    category: 'passive',
    paletteCategory: 'logic',
    searchKeywords: ['74hc74', '7474', 'd-ff', 'd flip-flop', 'flipflop', 'memory', 'clock', 'logic', 'ic'],
    isActiveSensor: false,
    pins: [
      { id: '1CLR', label: 'FF1 Clear (Pin 1)', role: 'digital_sense', required: false, description: 'Active-low clear resets 1Q LOW' },
      { id: '1D', label: 'FF1 Data D (Pin 2)', role: 'digital_sense', required: false, description: 'Data bit captured on rising 1CLK' },
      { id: '1CLK', label: 'FF1 Clock (Pin 3)', role: 'digital_sense', required: false, description: 'Rising-edge clock input for flip-flop 1' },
      { id: '1SET', label: 'FF1 Preset SET (Pin 4)', role: 'digital_sense', required: false, description: 'Active-low preset forces 1Q HIGH' },
      { id: '1Q', label: 'FF1 Output Q (Pin 5)', role: 'digital_drive', required: false, description: 'Stored output of flip-flop 1' },
      { id: '1QN', label: 'FF1 Inverted Q (Pin 6)', role: 'digital_drive', required: false, description: 'Inverted output of flip-flop 1' },
      { id: 'GND', label: 'Ground (Pin 7)', role: 'gnd', required: false, description: 'Chip negative power ground' },
      { id: '2QN', label: 'FF2 Inverted Q (Pin 8)', role: 'digital_drive', required: false, description: 'Inverted output of flip-flop 2' },
      { id: '2Q', label: 'FF2 Output Q (Pin 9)', role: 'digital_drive', required: false, description: 'Stored output of flip-flop 2' },
      { id: '2SET', label: 'FF2 Preset SET (Pin 10)', role: 'digital_sense', required: false, description: 'Active-low preset forces 2Q HIGH' },
      { id: '2CLK', label: 'FF2 Clock (Pin 11)', role: 'digital_sense', required: false, description: 'Rising-edge clock input for flip-flop 2' },
      { id: '2D', label: 'FF2 Data D (Pin 12)', role: 'digital_sense', required: false, description: 'Data bit captured on rising 2CLK' },
      { id: '2CLR', label: 'FF2 Clear (Pin 13)', role: 'digital_sense', required: false, description: 'Active-low clear resets 2Q LOW' },
      { id: 'VCC', label: 'Power VCC (Pin 14)', role: 'vcc', required: false, description: 'Positive supply power (3V to 5V)' },
    ],
    defaultProps: {},
  },
};

const COMPONENT_TYPE_SET: ReadonlySet<string> = new Set(COMPONENT_TYPES);

export function isComponentType(value: unknown): value is ComponentType {
  return typeof value === 'string' && COMPONENT_TYPE_SET.has(value);
}

export function getComponentDefinition<T extends ComponentType>(
  type: T
): ComponentRegistryEntry<T> {
  return COMPONENT_REGISTRY[type] as ComponentRegistryEntry<T>;
}

export function isValidComponentPin<T extends ComponentType>(
  type: T,
  pinId: unknown
): pinId is ComponentPinIdMap[T] {
  if (typeof pinId !== 'string') return false;
  return getComponentDefinition(type).pins.some((pin) => pin.id === pinId);
}

export function createDefaultComponentProps<T extends ComponentType>(
  type: T
): ComponentPropsMap[T] {
  return { ...getComponentDefinition(type).defaultProps } as ComponentPropsMap[T];
}
