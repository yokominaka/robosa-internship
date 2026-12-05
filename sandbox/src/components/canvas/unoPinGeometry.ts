/**
 * unoPinGeometry.ts
 *
 * Exact native 96-DPI pixel coordinates for every physical header socket on
 * `<wokwi-arduino-uno>` (native size 274.32 × 201.60 px, viewBox "-4 0 72.58 53.34"),
 * paired with ATmega328P register and alternate-function metadata for live tooltips.
 */

export interface UnoHeaderPinGeometry {
  id: string;
  label: string;
  x: number;
  y: number;
  side: 'top' | 'bottom';
  avrRegister: string;
  altFunction?: string;
}

export const UNO_NATIVE_WIDTH = 274.32;
export const UNO_NATIVE_HEIGHT = 201.6;

export const UNO_PIN_GEOMETRY: Record<string, UnoHeaderPinGeometry> = {
  // Top header row (y = 9 in Uno native coordinates)
  AREF: { id: 'AREF', label: 'AREF', x: 106, y: 9, side: 'top', avrRegister: 'AREF', altFunction: 'Analog Ref' },
  'GND.1': { id: 'GND.1', label: 'GND', x: 115.5, y: 9, side: 'top', avrRegister: 'GND Rail' },
  D13: { id: 'D13', label: 'D13', x: 125, y: 9, side: 'top', avrRegister: 'PORTB5', altFunction: 'SCK / LED_BUILTIN' },
  D12: { id: 'D12', label: 'D12', x: 134.5, y: 9, side: 'top', avrRegister: 'PORTB4', altFunction: 'MISO' },
  D11: { id: 'D11', label: 'D11', x: 144, y: 9, side: 'top', avrRegister: 'PORTB3', altFunction: 'OC2A / MOSI' },
  D10: { id: 'D10', label: 'D10', x: 153.5, y: 9, side: 'top', avrRegister: 'PORTB2', altFunction: 'OC1B / SS' },
  D9: { id: 'D9', label: 'D9', x: 163, y: 9, side: 'top', avrRegister: 'PORTB1', altFunction: 'OC1A (PWM)' },
  D8: { id: 'D8', label: 'D8', x: 173, y: 9, side: 'top', avrRegister: 'PORTB0', altFunction: 'ICP1' },
  D7: { id: 'D7', label: 'D7', x: 189, y: 9, side: 'top', avrRegister: 'PORTD7', altFunction: 'AIN1' },
  D6: { id: 'D6', label: 'D6', x: 198.5, y: 9, side: 'top', avrRegister: 'PORTD6', altFunction: 'OC0A' },
  D5: { id: 'D5', label: 'D5', x: 208, y: 9, side: 'top', avrRegister: 'PORTD5', altFunction: 'OC0B' },
  D4: { id: 'D4', label: 'D4', x: 217.5, y: 9, side: 'top', avrRegister: 'PORTD4', altFunction: 'T0' },
  D3: { id: 'D3', label: 'D3', x: 227, y: 9, side: 'top', avrRegister: 'PORTD3', altFunction: 'INT1 / OC2B' },
  D2: { id: 'D2', label: 'D2', x: 236.5, y: 9, side: 'top', avrRegister: 'PORTD2', altFunction: 'INT0' },
  D1: { id: 'D1', label: 'D1', x: 246, y: 9, side: 'top', avrRegister: 'PORTD1', altFunction: 'UART TX' },
  D0: { id: 'D0', label: 'D0', x: 255.5, y: 9, side: 'top', avrRegister: 'PORTD0', altFunction: 'UART RX' },

  // Bottom header row (y = 191.5 in Uno native coordinates)
  RESET: { id: 'RESET', label: 'RESET', x: 140.5, y: 191.5, side: 'bottom', avrRegister: 'PC6 / RESET' },
  '3.3V': { id: '3.3V', label: '3.3V', x: 150, y: 191.5, side: 'bottom', avrRegister: '3.3V Rail' },
  '5V': { id: '5V', label: '5V', x: 160, y: 191.5, side: 'bottom', avrRegister: 'AVCC / 5V Rail' },
  'GND.2': { id: 'GND.2', label: 'GND', x: 169.5, y: 191.5, side: 'bottom', avrRegister: 'GND Rail' },
  'GND.3': { id: 'GND.3', label: 'GND', x: 179, y: 191.5, side: 'bottom', avrRegister: 'GND Rail' },
  VIN: { id: 'VIN', label: 'VIN', x: 188.5, y: 191.5, side: 'bottom', avrRegister: 'VIN Supply' },
  A0: { id: 'A0', label: 'A0', x: 208, y: 191.5, side: 'bottom', avrRegister: 'PORTC0', altFunction: 'ADC0' },
  A1: { id: 'A1', label: 'A1', x: 217.5, y: 191.5, side: 'bottom', avrRegister: 'PORTC1', altFunction: 'ADC1' },
  A2: { id: 'A2', label: 'A2', x: 227, y: 191.5, side: 'bottom', avrRegister: 'PORTC2', altFunction: 'ADC2' },
  A3: { id: 'A3', label: 'A3', x: 236.5, y: 191.5, side: 'bottom', avrRegister: 'PORTC3', altFunction: 'ADC3' },
  A4: { id: 'A4', label: 'A4', x: 246, y: 191.5, side: 'bottom', avrRegister: 'PORTC4', altFunction: 'ADC4 / SDA' },
  A5: { id: 'A5', label: 'A5', x: 255.5, y: 191.5, side: 'bottom', avrRegister: 'PORTC5', altFunction: 'ADC5 / SCL' },
};

export function getUnoPinWorldPos(
  pinId: string,
  boardOrigin: { x: number; y: number }
): { x: number; y: number; side: 'top' | 'bottom' } | null {
  const key = pinId === 'GND' ? 'GND.1' : pinId;
  const pin = UNO_PIN_GEOMETRY[key];
  if (!pin) return null;
  return {
    x: boardOrigin.x + pin.x,
    y: boardOrigin.y + pin.y,
    side: pin.side,
  };
}
