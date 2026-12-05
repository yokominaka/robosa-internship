/**
 * Robosa 2D Arduino Sandbox — Arduino Uno R3 (ATmega328P) Pin Map
 *
 * Maps all 23 logical Arduino Uno header pins (D0–D13, A0–A5, 5V, 3.3V, GND)
 * to their AVR port/bit, hardware PWM capability, ADC channel, UART reservation,
 * and power-rail metadata.
 */

export type AvrPortName = 'PORTB' | 'PORTC' | 'PORTD';

export type AvrBitIndex = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7;

export type AdcChannelIndex = 0 | 1 | 2 | 3 | 4 | 5;

export const UNO_DIGITAL_PIN_IDS = [
  'D0',
  'D1',
  'D2',
  'D3',
  'D4',
  'D5',
  'D6',
  'D7',
  'D8',
  'D9',
  'D10',
  'D11',
  'D12',
  'D13',
] as const;

export const UNO_ANALOG_PIN_IDS = ['A0', 'A1', 'A2', 'A3', 'A4', 'A5'] as const;

export const UNO_POWER_PIN_IDS = ['5V', '3.3V', 'GND'] as const;

export const UNO_PIN_IDS = [
  ...UNO_DIGITAL_PIN_IDS,
  ...UNO_ANALOG_PIN_IDS,
  ...UNO_POWER_PIN_IDS,
] as const;

export type UnoDigitalPinId = (typeof UNO_DIGITAL_PIN_IDS)[number];
export type UnoAnalogPinId = (typeof UNO_ANALOG_PIN_IDS)[number];
export type UnoPowerPinId = (typeof UNO_POWER_PIN_IDS)[number];
export type UnoSignalPinId = UnoDigitalPinId | UnoAnalogPinId;
export type UnoPinId = (typeof UNO_PIN_IDS)[number];

export interface UnoPinMetadata {
  id: UnoPinId;
  label: string;
  category: 'digital' | 'analog' | 'power';
  avrPort?: AvrPortName;
  bit?: AvrBitIndex;
  pwm?: boolean;
  adcChannel?: AdcChannelIndex;
  uartReserved?: boolean;
  isPowerRail?: boolean;
  supplyVoltageV?: 5 | 3.3 | 0;
}

export const UNO_PIN_MAP: Readonly<Record<UnoPinId, UnoPinMetadata>> = {
  // ─── Digital Header: D0–D7 -> PORTD bits 0–7 ────────────────────────────────
  D0: {
    id: 'D0',
    label: 'D0 (RX)',
    category: 'digital',
    avrPort: 'PORTD',
    bit: 0,
    uartReserved: true,
  },
  D1: {
    id: 'D1',
    label: 'D1 (TX)',
    category: 'digital',
    avrPort: 'PORTD',
    bit: 1,
    uartReserved: true,
  },
  D2: {
    id: 'D2',
    label: 'D2',
    category: 'digital',
    avrPort: 'PORTD',
    bit: 2,
  },
  D3: {
    id: 'D3',
    label: '~D3',
    category: 'digital',
    avrPort: 'PORTD',
    bit: 3,
    pwm: true,
  },
  D4: {
    id: 'D4',
    label: 'D4',
    category: 'digital',
    avrPort: 'PORTD',
    bit: 4,
  },
  D5: {
    id: 'D5',
    label: '~D5',
    category: 'digital',
    avrPort: 'PORTD',
    bit: 5,
    pwm: true,
  },
  D6: {
    id: 'D6',
    label: '~D6',
    category: 'digital',
    avrPort: 'PORTD',
    bit: 6,
    pwm: true,
  },
  D7: {
    id: 'D7',
    label: 'D7',
    category: 'digital',
    avrPort: 'PORTD',
    bit: 7,
  },

  // ─── Digital Header: D8–D13 -> PORTB bits 0–5 ───────────────────────────────
  D8: {
    id: 'D8',
    label: 'D8',
    category: 'digital',
    avrPort: 'PORTB',
    bit: 0,
  },
  D9: {
    id: 'D9',
    label: '~D9',
    category: 'digital',
    avrPort: 'PORTB',
    bit: 1,
    pwm: true,
  },
  D10: {
    id: 'D10',
    label: '~D10',
    category: 'digital',
    avrPort: 'PORTB',
    bit: 2,
    pwm: true,
  },
  D11: {
    id: 'D11',
    label: '~D11',
    category: 'digital',
    avrPort: 'PORTB',
    bit: 3,
    pwm: true,
  },
  D12: {
    id: 'D12',
    label: 'D12',
    category: 'digital',
    avrPort: 'PORTB',
    bit: 4,
  },
  D13: {
    id: 'D13',
    label: 'D13 (LED_BUILTIN)',
    category: 'digital',
    avrPort: 'PORTB',
    bit: 5,
  },

  // ─── Analog Header: A0–A5 -> PORTC bits 0–5, ADC channels 0–5 ───────────────
  A0: {
    id: 'A0',
    label: 'A0',
    category: 'analog',
    avrPort: 'PORTC',
    bit: 0,
    adcChannel: 0,
  },
  A1: {
    id: 'A1',
    label: 'A1',
    category: 'analog',
    avrPort: 'PORTC',
    bit: 1,
    adcChannel: 1,
  },
  A2: {
    id: 'A2',
    label: 'A2',
    category: 'analog',
    avrPort: 'PORTC',
    bit: 2,
    adcChannel: 2,
  },
  A3: {
    id: 'A3',
    label: 'A3',
    category: 'analog',
    avrPort: 'PORTC',
    bit: 3,
    adcChannel: 3,
  },
  A4: {
    id: 'A4',
    label: 'A4 (SDA)',
    category: 'analog',
    avrPort: 'PORTC',
    bit: 4,
    adcChannel: 4,
  },
  A5: {
    id: 'A5',
    label: 'A5 (SCL)',
    category: 'analog',
    avrPort: 'PORTC',
    bit: 5,
    adcChannel: 5,
  },

  // ─── Power Rails: 5V, 3.3V, logical GND ─────────────────────────────────────
  '5V': {
    id: '5V',
    label: '5V',
    category: 'power',
    isPowerRail: true,
    supplyVoltageV: 5,
  },
  '3.3V': {
    id: '3.3V',
    label: '3.3V',
    category: 'power',
    isPowerRail: true,
    supplyVoltageV: 3.3,
  },
  GND: {
    id: 'GND',
    label: 'GND',
    category: 'power',
    isPowerRail: true,
    supplyVoltageV: 0,
  },
};

const UNO_PIN_ID_SET: ReadonlySet<string> = new Set(UNO_PIN_IDS);

export function isUnoPinId(value: unknown): value is UnoPinId {
  return typeof value === 'string' && UNO_PIN_ID_SET.has(value);
}

export function isUnoPowerRailPin(pinId: UnoPinId): pinId is UnoPowerPinId {
  return Boolean(UNO_PIN_MAP[pinId].isPowerRail);
}

export function isUnoPositiveSupplyPin(pinId: UnoPinId): pinId is '5V' | '3.3V' {
  return pinId === '5V' || pinId === '3.3V';
}
