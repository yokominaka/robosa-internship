/**
 * Robosa 2D Arduino Sandbox — Exact Pin Coordinate & Smart Pin Compatibility Resolver
 *
 * Computes canvas `(x, y)` coordinates, tangent directions, student-friendly tooltips,
 * and recommended target-pin matching for `<wokwi-arduino-uno>` and all 7 Sandbox parts.
 */

import {
  BREADBOARD_PITCH,
  getBreadboardWorldHoles,
  isBreadboardType,
} from './breadboardLayout';
import { COMPONENT_DIMENSIONS, UNO_BOARD_ORIGIN } from './canvasLayout';
import {
  COMPONENT_REGISTRY,
  type ComponentPinDefinition,
  type PinSignalRole,
} from './componentRegistry';
import {
  rotatePointAroundCenter,
  rotateTangentDir,
  type PinTangentDir,
} from './geometry';
import { STUDENT_PART_PROFILES } from './studentCopy';
import type {
  AnyComponentPinId,
  ComponentRotation,
  ComponentType,
  SandboxComponent,
  UnoPinId,
  WireEndpoint,
} from './types';
import { UNO_PIN_MAP } from './unoPinMap';

export type { PinTangentDir };

export interface UnoSocketHotspot {
  /** Unique physical socket key (`'D13'`, `'A0'`, `'5V'`, `'GND.1'`, `'GND.2'`, `'GND.3'`) */
  socketKey: string;
  /** Logical `UnoPinId` stored in `CircuitState.wires` (`'GND'` for all 3 GND sockets) */
  unoPin: UnoPinId;
  /** Plain-English tooltip for students */
  tooltip: string;
  x: number;
  y: number;
  dir: PinTangentDir;
}

export interface ComponentPinHotspot {
  componentId: string;
  componentType: ComponentType;
  pinId: AnyComponentPinId;
  role: PinSignalRole;
  tooltip: string;
  x: number;
  y: number;
  dir: PinTangentDir;
}

interface LocalPinOffset {
  x: number;
  y: number;
  dir: PinTangentDir;
}

// ─── Arduino Uno R3 Header Offsets (Verified from @wokwi/elements ArduinoUnoElement.pinInfo) ───

interface RawUnoSocket {
  socketKey: string;
  unoPin: UnoPinId;
  offsetX: number;
  offsetY: number;
  dir: PinTangentDir;
}

const RAW_UNO_SOCKETS: readonly RawUnoSocket[] = [
  // Top digital header row (y = 9)
  { socketKey: 'GND.1', unoPin: 'GND', offsetX: 115.5, offsetY: 9, dir: 'up' },
  { socketKey: 'D13', unoPin: 'D13', offsetX: 125, offsetY: 9, dir: 'up' },
  { socketKey: 'D12', unoPin: 'D12', offsetX: 134.5, offsetY: 9, dir: 'up' },
  { socketKey: 'D11', unoPin: 'D11', offsetX: 144, offsetY: 9, dir: 'up' },
  { socketKey: 'D10', unoPin: 'D10', offsetX: 153.5, offsetY: 9, dir: 'up' },
  { socketKey: 'D9', unoPin: 'D9', offsetX: 163, offsetY: 9, dir: 'up' },
  { socketKey: 'D8', unoPin: 'D8', offsetX: 173, offsetY: 9, dir: 'up' },
  { socketKey: 'D7', unoPin: 'D7', offsetX: 189, offsetY: 9, dir: 'up' },
  { socketKey: 'D6', unoPin: 'D6', offsetX: 198.5, offsetY: 9, dir: 'up' },
  { socketKey: 'D5', unoPin: 'D5', offsetX: 208, offsetY: 9, dir: 'up' },
  { socketKey: 'D4', unoPin: 'D4', offsetX: 217.5, offsetY: 9, dir: 'up' },
  { socketKey: 'D3', unoPin: 'D3', offsetX: 227, offsetY: 9, dir: 'up' },
  { socketKey: 'D2', unoPin: 'D2', offsetX: 236.5, offsetY: 9, dir: 'up' },
  { socketKey: 'D1', unoPin: 'D1', offsetX: 246, offsetY: 9, dir: 'up' },
  { socketKey: 'D0', unoPin: 'D0', offsetX: 255.5, offsetY: 9, dir: 'up' },

  // Bottom power & analog header row (y = 191.5)
  { socketKey: '3.3V', unoPin: '3.3V', offsetX: 150, offsetY: 191.5, dir: 'down' },
  { socketKey: '5V', unoPin: '5V', offsetX: 160, offsetY: 191.5, dir: 'down' },
  { socketKey: 'GND.2', unoPin: 'GND', offsetX: 169.5, offsetY: 191.5, dir: 'down' },
  { socketKey: 'GND.3', unoPin: 'GND', offsetX: 179, offsetY: 191.5, dir: 'down' },
  { socketKey: 'A0', unoPin: 'A0', offsetX: 208, offsetY: 191.5, dir: 'down' },
  { socketKey: 'A1', unoPin: 'A1', offsetX: 217.5, offsetY: 191.5, dir: 'down' },
  { socketKey: 'A2', unoPin: 'A2', offsetX: 227, offsetY: 191.5, dir: 'down' },
  { socketKey: 'A3', unoPin: 'A3', offsetX: 236.5, offsetY: 191.5, dir: 'down' },
  { socketKey: 'A4', unoPin: 'A4', offsetX: 246, offsetY: 191.5, dir: 'down' },
  { socketKey: 'A5', unoPin: 'A5', offsetX: 255.5, offsetY: 191.5, dir: 'down' },
];

function formatStudentUnoTooltip(unoPin: UnoPinId): string {
  if (unoPin === 'GND') {
    return 'Arduino GND: Connect Minus or GND legs here to complete your circuit loop.';
  }
  if (unoPin === '5V') {
    return 'Arduino 5V Power: Connect sensor VCC legs here to supply 5 volts of power.';
  }
  if (unoPin === '3.3V') {
    return 'Arduino 3.3V Power: Supplies a gentle 3.3 volts for compatible sensors.';
  }
  const meta = UNO_PIN_MAP[unoPin];
  if (meta.adcChannel !== undefined) {
    return `Arduino Pin ${unoPin}: Analog input pin for reading dials, light, and temperature.`;
  }
  if (meta.uartReserved) {
    return `Arduino Pin ${unoPin}: Digital pin shared with Serial Monitor messages.`;
  }
  if (unoPin === 'D13') {
    return 'Arduino Pin D13: Digital pin linked to the built-in L light on the board.';
  }
  if (meta.pwm) {
    return `Arduino Pin ${unoPin} (PWM): Digital pin that also supports smooth dimming and tones.`;
  }
  return `Arduino Pin ${unoPin}: Digital pin for buttons, LEDs, buzzers, and sonar.`;
}

function formatStudentPartPinTooltip(
  type: ComponentType,
  pinId: string,
  role: PinSignalRole
): string {
  const partName = STUDENT_PART_PROFILES[type].friendlyName;
  switch (role) {
    case 'passive':
      return `${partName} (Pin ${pinId}): Connect this leg inline between another part and your Arduino or power path.`;
    case 'gnd':
      return `${partName} (${pinId}): Connect this ground leg to any GND socket on the Arduino board.`;
    case 'vcc':
      return `${partName} (${pinId}): Connect this power leg to the 5V socket on the Arduino board.`;
    case 'analog_sense':
      return `${partName} (${pinId}): Connect this analog leg to one of the A0 through A5 pins.`;
    case 'digital_drive':
      return `${partName} (${pinId}): Connect this leg to a numbered digital pin like D9, D10, or D13.`;
    case 'digital_sense':
      return `${partName} (${pinId}): Connect this signal leg to a numbered digital pin like D2 or D6.`;
  }
}

/**
 * Returns true when an Arduino Uno pin is an ideal electrical match for a component pin's role,
 * allowing the canvas to glow recommended sockets in Volt Lime while wiring.
 */
export function isRecommendedPinMatch(role: PinSignalRole, unoPin: UnoPinId): boolean {
  const meta = UNO_PIN_MAP[unoPin];
  switch (role) {
    case 'passive':
      return !meta.uartReserved;
    case 'gnd':
      return unoPin === 'GND';
    case 'vcc':
      return unoPin === '5V' || unoPin === '3.3V';
    case 'analog_sense':
      return meta.category === 'analog';
    case 'digital_drive':
    case 'digital_sense':
      return meta.category === 'digital' && !meta.uartReserved;
  }
}

/**
 * Returns true when two component pins are natural partners for a direct jumper wire
 * (for example, wiring an LED leg or button leg into a resistor or slide switch).
 */
export function isRecommendedComponentToComponentMatch(
  sourceRole: PinSignalRole,
  targetRole: PinSignalRole
): boolean {
  if (sourceRole === 'passive' || targetRole === 'passive') {
    return true;
  }
  if (sourceRole === 'gnd' && targetRole === 'gnd') {
    return true;
  }
  if (sourceRole === 'vcc' && targetRole === 'vcc') {
    return true;
  }
  return false;
}

export function getAllUnoSocketHotspots(
  boardOrigin: { x: number; y: number } = UNO_BOARD_ORIGIN
): UnoSocketHotspot[] {
  return RAW_UNO_SOCKETS.map((s) => ({
    socketKey: s.socketKey,
    unoPin: s.unoPin,
    tooltip: formatStudentUnoTooltip(s.unoPin),
    x: boardOrigin.x + s.offsetX,
    y: boardOrigin.y + s.offsetY,
    dir: s.dir,
  }));
}

export function resolveUnoPinAnchor(
  unoPin: UnoPinId,
  fromPoint?: { x: number; y: number },
  boardOrigin: { x: number; y: number } = UNO_BOARD_ORIGIN
): UnoSocketHotspot {
  const hotspots = getAllUnoSocketHotspots(boardOrigin);
  if (unoPin !== 'GND') {
    const match = hotspots.find((h) => h.unoPin === unoPin);
    if (match) return match;
  }

  const gndSockets = hotspots.filter((h) => h.unoPin === 'GND');
  if (!fromPoint) {
    return gndSockets[1] ?? gndSockets[0];
  }

  let best = gndSockets[0];
  let bestDist = Math.hypot(best.x - fromPoint.x, best.y - fromPoint.y);
  for (let i = 1; i < gndSockets.length; i++) {
    const candidate = gndSockets[i];
    const d = Math.hypot(candidate.x - fromPoint.x, candidate.y - fromPoint.y);
    if (d < bestDist) {
      best = candidate;
      bestDist = d;
    }
  }
  return best;
}

// ─── Component Pin Offsets (Verified from @wokwi/elements `pinInfo`) ───────────

function makeDipPinOffsets(
  bottomPins: readonly string[],
  topPinsLeftToRight: readonly string[]
): Readonly<Record<string, LocalPinOffset>> {
  const out: Record<string, LocalPinOffset> = {};
  bottomPins.forEach((pinId, i) => {
    out[pinId] = { x: 9.4 + i * BREADBOARD_PITCH, y: 37.4, dir: 'down' };
  });
  topPinsLeftToRight.forEach((pinId, i) => {
    out[pinId] = { x: 9.4 + i * BREADBOARD_PITCH, y: 8.6, dir: 'up' };
  });
  return out;
}

const COMPONENT_PIN_OFFSETS: {
  readonly [K in ComponentType]: Readonly<Record<string, LocalPinOffset>>;
} = {
  resistor: {
    '1': { x: 0, y: 5.65, dir: 'left' },
    '2': { x: 58.8, y: 5.65, dir: 'right' },
  },
  capacitor: {
    '1': { x: 11.2, y: 40, dir: 'down' },
    '2': { x: 20.8, y: 40, dir: 'down' },
  },
  'polarized-capacitor': {
    '+': { x: 13.2, y: 46, dir: 'down' },
    '-': { x: 22.8, y: 46, dir: 'down' },
  },
  diode: {
    A: { x: 2, y: 9, dir: 'left' },
    K: { x: 62, y: 9, dir: 'right' },
  },
  'zener-diode': {
    A: { x: 2, y: 9, dir: 'left' },
    K: { x: 62, y: 9, dir: 'right' },
  },
  inductor: {
    '1': { x: 2, y: 11, dir: 'left' },
    '2': { x: 62, y: 11, dir: 'right' },
  },
  'slide-switch': {
    '1': { x: 6.5, y: 34, dir: 'down' },
    '2': { x: 16, y: 34, dir: 'down' },
    '3': { x: 25.5, y: 34, dir: 'down' },
  },
  'dip-switch-8': {
    '1a': { x: 8.1, y: 51.3, dir: 'down' },
    '2a': { x: 17.7, y: 51.3, dir: 'down' },
    '3a': { x: 27.3, y: 51.3, dir: 'down' },
    '4a': { x: 36.9, y: 51.3, dir: 'down' },
    '5a': { x: 46.5, y: 51.3, dir: 'down' },
    '6a': { x: 56.1, y: 51.3, dir: 'down' },
    '7a': { x: 65.7, y: 51.3, dir: 'down' },
    '8a': { x: 75.3, y: 51.3, dir: 'down' },
    '1b': { x: 8.1, y: 3, dir: 'up' },
    '2b': { x: 17.7, y: 3, dir: 'up' },
    '3b': { x: 27.3, y: 3, dir: 'up' },
    '4b': { x: 36.9, y: 3, dir: 'up' },
    '5b': { x: 46.5, y: 3, dir: 'up' },
    '6b': { x: 56.1, y: 3, dir: 'up' },
    '7b': { x: 65.7, y: 3, dir: 'up' },
    '8b': { x: 75.3, y: 3, dir: 'up' },
  },
  fuse: {
    '1': { x: 2, y: 9, dir: 'left' },
    '2': { x: 62, y: 9, dir: 'right' },
  },
  led: {
    C: { x: 15, y: 42, dir: 'down' },
    A: { x: 25, y: 42, dir: 'down' },
  },
  pushbutton: {
    SIG: { x: 0, y: 13, dir: 'left' },
    GND: { x: 0, y: 32, dir: 'left' },
  },
  potentiometer: {
    GND: { x: 29, y: 68.5, dir: 'down' },
    SIG: { x: 39, y: 68.5, dir: 'down' },
    VCC: { x: 49, y: 68.5, dir: 'down' },
  },
  ldr: {
    VCC: { x: 172, y: 16, dir: 'right' },
    GND: { x: 172, y: 26, dir: 'right' },
    DO: { x: 172, y: 35.8, dir: 'right' },
    AO: { x: 172, y: 45.5, dir: 'right' },
  },
  tmp36: {
    GND: { x: 135, y: 26.2, dir: 'right' },
    VCC: { x: 135, y: 35.8, dir: 'right' },
    OUT: { x: 135, y: 45.5, dir: 'right' },
  },
  hcsr04: {
    VCC: { x: 71.3, y: 94.5, dir: 'down' },
    TRIG: { x: 81.3, y: 94.5, dir: 'down' },
    ECHO: { x: 91.3, y: 94.5, dir: 'down' },
    GND: { x: 101.3, y: 94.5, dir: 'down' },
  },
  buzzer: {
    '1': { x: 27, y: 84, dir: 'down' },
    '2': { x: 37, y: 84, dir: 'down' },
  },
  'breadboard-full': {},
  'breadboard-half': {},
  'breadboard-mini': {},
  'header-8pin': {
    '1': { x: 4.8 + 0 * BREADBOARD_PITCH, y: 20, dir: 'down' },
    '2': { x: 4.8 + 1 * BREADBOARD_PITCH, y: 20, dir: 'down' },
    '3': { x: 4.8 + 2 * BREADBOARD_PITCH, y: 20, dir: 'down' },
    '4': { x: 4.8 + 3 * BREADBOARD_PITCH, y: 20, dir: 'down' },
    '5': { x: 4.8 + 4 * BREADBOARD_PITCH, y: 20, dir: 'down' },
    '6': { x: 4.8 + 5 * BREADBOARD_PITCH, y: 20, dir: 'down' },
    '7': { x: 4.8 + 6 * BREADBOARD_PITCH, y: 20, dir: 'down' },
    '8': { x: 4.8 + 7 * BREADBOARD_PITCH, y: 20, dir: 'down' },
  },
  'usb-standard-a': {
    VBUS: { x: 56, y: 5.6 + 0 * BREADBOARD_PITCH, dir: 'right' },
    'D-': { x: 56, y: 5.6 + 1 * BREADBOARD_PITCH, dir: 'right' },
    'D+': { x: 56, y: 5.6 + 2 * BREADBOARD_PITCH, dir: 'right' },
    GND: { x: 56, y: 5.6 + 3 * BREADBOARD_PITCH, dir: 'right' },
  },
  'battery-9v': {
    '+': { x: 19, y: 4, dir: 'up' },
    '-': { x: 39, y: 4, dir: 'up' },
  },
  'battery-aa': {
    '+': { x: 86, y: 22, dir: 'right' },
    '-': { x: 2, y: 22, dir: 'left' },
  },
  'battery-coin-3v': {
    '+': { x: 20, y: 56, dir: 'down' },
    '-': { x: 36, y: 56, dir: 'down' },
  },
  'solar-cell': {
    '+': { x: 32, y: 62, dir: 'down' },
    '-': { x: 64, y: 62, dir: 'down' },
  },
  'battery-potato': {
    '+': { x: 24, y: 8, dir: 'up' },
    '-': { x: 62, y: 8, dir: 'up' },
  },
  'battery-lemon': {
    '+': { x: 24, y: 8, dir: 'up' },
    '-': { x: 62, y: 8, dir: 'up' },
  },
  multimeter: {
    '+': { x: 36, y: 132, dir: 'down' },
    '-': { x: 80, y: 132, dir: 'down' },
  },
  'bench-power-supply': {
    '+': { x: 42, y: 94, dir: 'down' },
    '-': { x: 106, y: 94, dir: 'down' },
  },
  oscilloscope: {
    CH1: { x: 46, y: 112, dir: 'down' },
    GND: { x: 122, y: 112, dir: 'down' },
  },
  'npn-transistor': {
    C: { x: 9.4, y: 46, dir: 'down' },
    B: { x: 19.0, y: 46, dir: 'down' },
    E: { x: 28.6, y: 46, dir: 'down' },
  },
  'pnp-transistor': {
    E: { x: 9.4, y: 46, dir: 'down' },
    B: { x: 19.0, y: 46, dir: 'down' },
    C: { x: 28.6, y: 46, dir: 'down' },
  },
  'nmos-transistor': {
    G: { x: 11.4, y: 56, dir: 'down' },
    D: { x: 21.0, y: 56, dir: 'down' },
    S: { x: 30.6, y: 56, dir: 'down' },
  },
  'relay-spdt': {
    COIL1: { x: 18, y: 60, dir: 'down' },
    COIL2: { x: 32, y: 60, dir: 'down' },
    NC: { x: 54, y: 60, dir: 'down' },
    COM: { x: 66, y: 60, dir: 'down' },
    NO: { x: 78, y: 60, dir: 'down' },
  },
  'regulator-5v': {
    IN: { x: 11.4, y: 56, dir: 'down' },
    GND: { x: 21.0, y: 56, dir: 'down' },
    OUT: { x: 30.6, y: 56, dir: 'down' },
  },
  'regulator-3v3': {
    GND: { x: 11.4, y: 56, dir: 'down' },
    OUT: { x: 21.0, y: 56, dir: 'down' },
    IN: { x: 30.6, y: 56, dir: 'down' },
  },
  l293d: {
    // Bottom row (pins 1-8, left to right)
    EN12: { x: 9.4 + 0 * BREADBOARD_PITCH, y: 37.4, dir: 'down' },
    IN1: { x: 9.4 + 1 * BREADBOARD_PITCH, y: 37.4, dir: 'down' },
    OUT1: { x: 9.4 + 2 * BREADBOARD_PITCH, y: 37.4, dir: 'down' },
    GND1: { x: 9.4 + 3 * BREADBOARD_PITCH, y: 37.4, dir: 'down' },
    GND2: { x: 9.4 + 4 * BREADBOARD_PITCH, y: 37.4, dir: 'down' },
    OUT2: { x: 9.4 + 5 * BREADBOARD_PITCH, y: 37.4, dir: 'down' },
    IN2: { x: 9.4 + 6 * BREADBOARD_PITCH, y: 37.4, dir: 'down' },
    VCC2: { x: 9.4 + 7 * BREADBOARD_PITCH, y: 37.4, dir: 'down' },
    // Top row (pins 16-9, left to right)
    VCC1: { x: 9.4 + 0 * BREADBOARD_PITCH, y: 8.6, dir: 'up' },
    IN4: { x: 9.4 + 1 * BREADBOARD_PITCH, y: 8.6, dir: 'up' },
    OUT4: { x: 9.4 + 2 * BREADBOARD_PITCH, y: 8.6, dir: 'up' },
    GND4: { x: 9.4 + 3 * BREADBOARD_PITCH, y: 8.6, dir: 'up' },
    GND3: { x: 9.4 + 4 * BREADBOARD_PITCH, y: 8.6, dir: 'up' },
    OUT3: { x: 9.4 + 5 * BREADBOARD_PITCH, y: 8.6, dir: 'up' },
    IN3: { x: 9.4 + 6 * BREADBOARD_PITCH, y: 8.6, dir: 'up' },
    EN34: { x: 9.4 + 7 * BREADBOARD_PITCH, y: 8.6, dir: 'up' },
  },
  'ldr-bare': {
    '1': { x: 12.2, y: 44, dir: 'down' },
    '2': { x: 21.8, y: 44, dir: 'down' },
  },
  photodiode: {
    A: { x: 12.2, y: 44, dir: 'down' },
    K: { x: 21.8, y: 44, dir: 'down' },
  },
  'ambient-light-sensor': {
    VCC: { x: 22.4, y: 44, dir: 'down' },
    SIG: { x: 32.0, y: 44, dir: 'down' },
    GND: { x: 41.6, y: 44, dir: 'down' },
  },
  'flex-sensor': {
    '1': { x: 2, y: 6.2, dir: 'left' },
    '2': { x: 2, y: 15.8, dir: 'left' },
  },
  'force-sensor': {
    '1': { x: 90, y: 12.2, dir: 'right' },
    '2': { x: 90, y: 21.8, dir: 'right' },
  },
  'ir-sensor': {
    GND: { x: 21, y: 87.75, dir: 'down' },
    VCC: { x: 30.6, y: 87.75, dir: 'down' },
    DAT: { x: 40.2, y: 87.75, dir: 'down' },
  },
  'pir-sensor': {
    VCC: { x: 36.2, y: 92, dir: 'down' },
    OUT: { x: 45.9, y: 92, dir: 'down' },
    GND: { x: 55.6, y: 92, dir: 'down' },
  },
  'soil-moisture': {
    VCC: { x: 21.6, y: 2, dir: 'up' },
    AO: { x: 21.6 + BREADBOARD_PITCH, y: 2, dir: 'up' },
    DO: { x: 21.6 + 2 * BREADBOARD_PITCH, y: 2, dir: 'up' },
    GND: { x: 21.6 + 3 * BREADBOARD_PITCH, y: 2, dir: 'up' },
  },
  'gas-sensor': {
    AOUT: { x: 137, y: 16.5, dir: 'right' },
    DOUT: { x: 137, y: 26.4, dir: 'right' },
    GND: { x: 137, y: 36.5, dir: 'right' },
    VCC: { x: 137, y: 46.2, dir: 'right' },
  },
  'tilt-sensor': {
    GND: { x: 88, y: 18, dir: 'right' },
    VCC: { x: 88, y: 27.8, dir: 'right' },
    OUT: { x: 88, y: 37.5, dir: 'right' },
  },
  'keypad-4x4': {
    R1: { x: 100, y: 338, dir: 'down' },
    R2: { x: 110, y: 338, dir: 'down' },
    R3: { x: 119.5, y: 338, dir: 'down' },
    R4: { x: 129, y: 338, dir: 'down' },
    C1: { x: 138.5, y: 338, dir: 'down' },
    C2: { x: 148, y: 338, dir: 'down' },
    C3: { x: 157.75, y: 338, dir: 'down' },
    C4: { x: 167.5, y: 338, dir: 'down' },
  },
  'rgb-led': {
    R: { x: 8.5, y: 44, dir: 'down' },
    COM: { x: 18, y: 54, dir: 'down' },
    G: { x: 26.4, y: 44, dir: 'down' },
    B: { x: 35.7, y: 44, dir: 'down' },
  },
  'light-bulb': {
    '1': { x: 18, y: 72, dir: 'down' },
    '2': { x: 34, y: 72, dir: 'down' },
  },
  'vibration-motor': {
    '+': { x: 22, y: 52, dir: 'down' },
    '-': { x: 42, y: 52, dir: 'down' },
  },
  'dc-motor': {
    '+': { x: 22, y: 62, dir: 'down' },
    '-': { x: 50, y: 62, dir: 'down' },
  },
  'micro-servo': {
    GND: { x: 0, y: 50, dir: 'left' },
    'V+': { x: 0, y: 59.5, dir: 'left' },
    PWM: { x: 0, y: 69, dir: 'left' },
  },
  'ir-remote': {},
  'seven-segment': {
    E: { x: 4.5, y: 71.8, dir: 'down' },
    D: { x: 14.1, y: 71.8, dir: 'down' },
    COM: { x: 23.7, y: 71.8, dir: 'down' },
    C: { x: 33.3, y: 71.8, dir: 'down' },
    DP: { x: 42.9, y: 71.8, dir: 'down' },
    G: { x: 4.5, y: 3.8, dir: 'up' },
    F: { x: 14.1, y: 3.8, dir: 'up' },
    A: { x: 33.3, y: 3.8, dir: 'up' },
    B: { x: 42.9, y: 3.8, dir: 'up' },
  },
  'seven-segment-clock': {
    // 4-pin TM1637 left-edge header
    CLK: { x: 3, y: 24, dir: 'left' },
    DIO: { x: 3, y: 34, dir: 'left' },
    VCC: { x: 3, y: 44, dir: 'left' },
    GND: { x: 3, y: 54, dir: 'left' },
    // 12-pin parallel mode (shifted right by 22px backpack margin)
    E: { x: 22 + 66.5, y: 71.8, dir: 'down' },
    D: { x: 22 + 76.1, y: 71.8, dir: 'down' },
    DP: { x: 22 + 85.7, y: 71.8, dir: 'down' },
    C: { x: 22 + 95.3, y: 71.8, dir: 'down' },
    G: { x: 22 + 104.9, y: 71.8, dir: 'down' },
    DIG4: { x: 22 + 114.5, y: 71.8, dir: 'down' },
    DIG1: { x: 22 + 66.5, y: 3.8, dir: 'up' },
    A: { x: 22 + 76.1, y: 3.8, dir: 'up' },
    F: { x: 22 + 85.7, y: 3.8, dir: 'up' },
    DIG2: { x: 22 + 95.3, y: 3.8, dir: 'up' },
    DIG3: { x: 22 + 104.9, y: 3.8, dir: 'up' },
    B: { x: 22 + 114.5, y: 3.8, dir: 'up' },
  },
  'lcd-16x2': {
    // 4-pin I2C left-edge header
    GND: { x: 4, y: 32, dir: 'left' },
    VCC: { x: 4, y: 41.5, dir: 'left' },
    SDA: { x: 4, y: 51, dir: 'left' },
    SCL: { x: 4, y: 60.5, dir: 'left' },
    // 16-pin full parallel bottom header
    VSS: { x: 32, y: 131, dir: 'down' },
    VDD: { x: 41.5, y: 131, dir: 'down' },
    V0: { x: 51.5, y: 131, dir: 'down' },
    RS: { x: 60.5, y: 131, dir: 'down' },
    RW: { x: 70.5, y: 131, dir: 'down' },
    E: { x: 80, y: 131, dir: 'down' },
    D0: { x: 89.5, y: 131, dir: 'down' },
    D1: { x: 99.5, y: 131, dir: 'down' },
    D2: { x: 109, y: 131, dir: 'down' },
    D3: { x: 118.5, y: 131, dir: 'down' },
    D4: { x: 128, y: 131, dir: 'down' },
    D5: { x: 137.5, y: 131, dir: 'down' },
    D6: { x: 147, y: 131, dir: 'down' },
    D7: { x: 156.5, y: 131, dir: 'down' },
    A: { x: 166.5, y: 131, dir: 'down' },
    K: { x: 176, y: 131, dir: 'down' },
  },
  'ic-74hc00': makeDipPinOffsets(
    ['1A', '1B', '1Y', '2A', '2B', '2Y', 'GND'],
    ['VCC', '4B', '4A', '4Y', '3B', '3A', '3Y']
  ),
  'ic-74hc08': makeDipPinOffsets(
    ['1A', '1B', '1Y', '2A', '2B', '2Y', 'GND'],
    ['VCC', '4B', '4A', '4Y', '3B', '3A', '3Y']
  ),
  'ic-74hc32': makeDipPinOffsets(
    ['1A', '1B', '1Y', '2A', '2B', '2Y', 'GND'],
    ['VCC', '4B', '4A', '4Y', '3B', '3A', '3Y']
  ),
  'ic-74hc02': makeDipPinOffsets(
    ['1Y', '1A', '1B', '2Y', '2A', '2B', 'GND'],
    ['VCC', '4Y', '4B', '4A', '3Y', '3B', '3A']
  ),
  'ic-74hc86': makeDipPinOffsets(
    ['1A', '1B', '1Y', '2A', '2B', '2Y', 'GND'],
    ['VCC', '4B', '4A', '4Y', '3B', '3A', '3Y']
  ),
  'ic-74hc04': makeDipPinOffsets(
    ['1A', '1Y', '2A', '2Y', '3A', '3Y', 'GND'],
    ['VCC', '6A', '6Y', '5A', '5Y', '4A', '4Y']
  ),
  'ic-triple-3in': makeDipPinOffsets(
    ['1A', '1B', '2A', '2B', '2C', '2Y', 'GND'],
    ['VCC', '1C', '1Y', '3C', '3B', '3A', '3Y']
  ),
  'ic-dual-4in': makeDipPinOffsets(
    ['1A', '1B', 'NC1', '1C', '1D', '1Y', 'GND'],
    ['VCC', '2D', '2C', 'NC2', '2B', '2A', '2Y']
  ),
  'ic-4bit-latch': makeDipPinOffsets(
    ['Q1N', 'D1', 'D2', 'LE34', 'VCC', 'D3', 'D4', 'Q3N'],
    ['Q1', 'Q2', 'Q2N', 'LE12', 'GND', 'Q4N', 'Q4', 'Q3']
  ),
  'ic-binary-counter': makeDipPinOffsets(
    ['CP1', 'MR1', 'MR2', 'NC1', 'VCC', 'NC2', 'NC3'],
    ['CP0', 'NC4', 'Q0', 'Q3', 'GND', 'Q1', 'Q2']
  ),
  'ic-4bit-adder': makeDipPinOffsets(
    ['S1', 'B1', 'A1', 'S0', 'A0', 'B0', 'C0', 'GND'],
    ['VCC', 'B2', 'A2', 'S2', 'A3', 'B3', 'S3', 'C4']
  ),
  'ic-shift-register': makeDipPinOffsets(
    ['Q1', 'Q2', 'Q3', 'Q4', 'Q5', 'Q6', 'Q7', 'GND'],
    ['VCC', 'Q0', 'DS', 'OE', 'STCP', 'SHCP', 'MR', 'Q7S']
  ),
  'ic-7seg-decoder': makeDipPinOffsets(
    ['B', 'C', 'LT', 'BI', 'LE', 'D', 'A', 'GND'],
    ['VCC', 'f', 'g', 'a', 'b', 'c', 'd', 'e']
  ),
  'ic-dual-jk-ff': makeDipPinOffsets(
    ['1CLK', '1CLR', '1K', 'VCC', '2CLK', '2CLR', '2J'],
    ['1J', '1QN', '1Q', 'GND', '2K', '2Q', '2QN']
  ),
  'ic-dual-d-ff': makeDipPinOffsets(
    ['1CLR', '1D', '1CLK', '1SET', '1Q', '1QN', 'GND'],
    ['VCC', '2CLR', '2D', '2CLK', '2SET', '2Q', '2QN']
  ),
};

export function getComponentPinHotspots(component: SandboxComponent): ComponentPinHotspot[] {
  const reg = COMPONENT_REGISTRY[component.type];
  const dims = COMPONENT_DIMENSIONS[component.type];
  const offsets = COMPONENT_PIN_OFFSETS[component.type];
  const rotation: ComponentRotation = component.rotation ?? 0;

  let activePins: readonly ComponentPinDefinition[] = reg.pins;
  if (component.type === 'lcd-16x2') {
    const i2cSet = new Set(['GND', 'VCC', 'SDA', 'SCL']);
    activePins = reg.pins.filter((p) =>
      component.props.pinMode === 'i2c' ? i2cSet.has(p.id) : !i2cSet.has(p.id)
    );
  } else if (component.type === 'seven-segment-clock') {
    const tmSet = new Set(['CLK', 'DIO', 'VCC', 'GND']);
    activePins = reg.pins.filter((p) =>
      component.props.pinMode === 'tm1637' ? tmSet.has(p.id) : !tmSet.has(p.id)
    );
  }

  return activePins.map((pinDef) => {
    const raw = offsets[pinDef.id] ?? { x: dims.width / 2, y: dims.height, dir: 'down' };
    const rotated = rotatePointAroundCenter(raw.x, raw.y, dims.width, dims.height, rotation);
    return {
      componentId: component.id,
      componentType: component.type,
      pinId: pinDef.id as AnyComponentPinId,
      role: pinDef.role,
      tooltip: formatStudentPartPinTooltip(component.type, pinDef.id, pinDef.role),
      x: component.x + rotated.x,
      y: component.y + rotated.y,
      dir: rotateTangentDir(raw.dir, rotation),
    };
  });
}

export function resolveComponentPinAnchor(
  component: SandboxComponent,
  pinId: AnyComponentPinId
): ComponentPinHotspot | null {
  const all = getComponentPinHotspots(component);
  return all.find((p) => p.pinId === pinId) ?? null;
}

export interface ResolvedEndpointAnchor {
  x: number;
  y: number;
  dir: PinTangentDir;
}

export function resolveWireEndpointAnchor(
  endpoint: WireEndpoint,
  componentMap: ReadonlyMap<string, SandboxComponent>,
  boardOrigin: { x: number; y: number } = UNO_BOARD_ORIGIN,
  counterpartPoint?: { x: number; y: number }
): ResolvedEndpointAnchor | null {
  switch (endpoint.kind) {
    case 'uno': {
      if (endpoint.socketKey) {
        const match = getAllUnoSocketHotspots(boardOrigin).find(
          (h) => h.socketKey === endpoint.socketKey
        );
        if (match) return { x: match.x, y: match.y, dir: match.dir };
      }
      const u = resolveUnoPinAnchor(endpoint.unoPin, counterpartPoint, boardOrigin);
      return { x: u.x, y: u.y, dir: u.dir };
    }
    case 'component': {
      const comp = componentMap.get(endpoint.componentId);
      if (!comp) return null;
      const anchor = resolveComponentPinAnchor(comp, endpoint.pinId);
      return anchor ? { x: anchor.x, y: anchor.y, dir: anchor.dir } : null;
    }
    case 'breadboard': {
      const bb = componentMap.get(endpoint.componentId);
      if (!bb || !isBreadboardType(bb.type)) return null;
      const hole = getBreadboardWorldHoles(bb).find((h) => h.holeId === endpoint.holeId);
      return hole ? { x: hole.x, y: hole.y, dir: hole.dir } : null;
    }
  }
}

export interface BreadboardSnapResult {
  snapped: boolean;
  x: number;
  y: number;
  matchedHoles: Array<{ breadboardId: string; holeId: string; x: number; y: number }>;
}

/**
 * Snaps a dragged component so its pins seat cleanly into breadboard holes
 * whenever any pin comes within `thresholdPx` (default `10 px`) of a hole.
 */
export function computeBreadboardPinSnap(
  component: SandboxComponent,
  candidateX: number,
  candidateY: number,
  allComponents: readonly SandboxComponent[],
  thresholdPx: number = 10
): BreadboardSnapResult {
  if (isBreadboardType(component.type)) {
    return { snapped: false, x: candidateX, y: candidateY, matchedHoles: [] };
  }

  const breadboards = allComponents.filter((c) => isBreadboardType(c.type));
  if (breadboards.length === 0) {
    return { snapped: false, x: candidateX, y: candidateY, matchedHoles: [] };
  }

  const trialComp = { ...component, x: candidateX, y: candidateY } as SandboxComponent;
  const pins = getComponentPinHotspots(trialComp);
  if (pins.length === 0) {
    return { snapped: false, x: candidateX, y: candidateY, matchedHoles: [] };
  }

  let bestDist = thresholdPx + 0.001;
  let bestDx = 0;
  let bestDy = 0;
  let found = false;

  const allHoles = breadboards.flatMap((bb) => getBreadboardWorldHoles(bb));

  for (const pin of pins) {
    for (const hole of allHoles) {
      const dx = hole.x - pin.x;
      const dy = hole.y - pin.y;
      if (Math.abs(dx) > thresholdPx || Math.abs(dy) > thresholdPx) continue;
      const dist = Math.hypot(dx, dy);
      if (dist < bestDist) {
        bestDist = dist;
        bestDx = dx;
        bestDy = dy;
        found = true;
      }
    }
  }

  if (!found) {
    return { snapped: false, x: candidateX, y: candidateY, matchedHoles: [] };
  }

  const snappedX = Math.round((candidateX + bestDx) * 10) / 10;
  const snappedY = Math.round((candidateY + bestDy) * 10) / 10;
  const snappedPins = getComponentPinHotspots({
    ...component,
    x: snappedX,
    y: snappedY,
  } as SandboxComponent);

  const matchedHoles: Array<{ breadboardId: string; holeId: string; x: number; y: number }> = [];
  for (const pin of snappedPins) {
    for (const hole of allHoles) {
      if (Math.hypot(hole.x - pin.x, hole.y - pin.y) <= 3.5) {
        matchedHoles.push({
          breadboardId: hole.componentId,
          holeId: hole.holeId,
          x: hole.x,
          y: hole.y,
        });
        break;
      }
    }
  }

  return {
    snapped: true,
    x: snappedX,
    y: snappedY,
    matchedHoles,
  };
}

// ─── Smooth Cubic Bezier Jumper Path Builder ──────────────────────────────────

export function buildJumperWirePath(
  from: { x: number; y: number; dir: PinTangentDir },
  to: { x: number; y: number; dir: PinTangentDir }
): string {
  const dist = Math.hypot(to.x - from.x, to.y - from.y);
  const spread = Math.min(95, Math.max(28, dist * 0.36));

  const stepByDir = (pt: { x: number; y: number; dir: PinTangentDir }) => {
    switch (pt.dir) {
      case 'up':
        return { x: pt.x, y: pt.y - spread };
      case 'down':
        return { x: pt.x, y: pt.y + spread };
      case 'left':
        return { x: pt.x - spread, y: pt.y };
      case 'right':
        return { x: pt.x + spread, y: pt.y };
    }
  };

  const c1 = stepByDir(from);
  const c2 = stepByDir(to);

  return `M ${from.x.toFixed(1)} ${from.y.toFixed(1)} C ${c1.x.toFixed(1)} ${c1.y.toFixed(1)}, ${c2.x.toFixed(1)} ${c2.y.toFixed(1)}, ${to.x.toFixed(1)} ${to.y.toFixed(1)}`;
}

// ─── Wire Color Conventions ───────────────────────────────────────────────────

export const JUMPER_WIRE_SWATCHES = [
  { name: 'Mint Green', hex: '#1AD1A5' },
  { name: 'Volt Lime', hex: '#BEFF0A' },
  { name: 'Sun Yellow', hex: '#EAB308' },
  { name: 'Warm Orange', hex: '#F97316' },
  { name: 'Sky Blue', hex: '#38BDF8' },
  { name: 'Violet', hex: '#A855F7' },
  { name: 'Power Red', hex: '#FF5252' },
  { name: 'Ground Charcoal', hex: '#111827' },
] as const;

export function resolveDefaultWireColor(
  unoPin: UnoPinId | undefined,
  preferredSignalColor: string,
  fallbackRole?: PinSignalRole
): string {
  if (unoPin === '5V' || unoPin === '3.3V' || fallbackRole === 'vcc') {
    return '#FF5252';
  }
  if (unoPin === 'GND' || fallbackRole === 'gnd') {
    return '#111827';
  }
  return preferredSignalColor;
}
