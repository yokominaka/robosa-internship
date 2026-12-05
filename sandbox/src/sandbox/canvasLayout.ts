/**
 * Robosa 2D Arduino Sandbox — Canvas Layout & Element Geometry Constants
 */

import { BREADBOARD_SPECS } from './breadboardLayout';
import type { ComponentType } from './types';

export const UNO_BOARD_ORIGIN = { x: 180, y: 195 } as const;

export const UNO_BOARD_DIMENSIONS = {
  width: 274.32,
  height: 201.6,
} as const;

export const WORKBENCH_MIN_BOUNDS = {
  minX: 16,
  minY: 16,
  maxX: 1800,
  maxY: 1100,
} as const;

export const COMPONENT_DIMENSIONS: Readonly<
  Record<ComponentType, { width: number; height: number }>
> = {
  resistor: { width: 59, height: 12 },
  capacitor: { width: 32, height: 42 },
  'polarized-capacitor': { width: 36, height: 48 },
  diode: { width: 64, height: 18 },
  'zener-diode': { width: 64, height: 18 },
  inductor: { width: 64, height: 22 },
  'slide-switch': { width: 32, height: 35 },
  'dip-switch-8': { width: 83, height: 55 },
  fuse: { width: 64, height: 18 },
  led: { width: 40, height: 50 },
  pushbutton: { width: 68, height: 46 },
  potentiometer: { width: 76, height: 76 },
  ldr: { width: 174, height: 62 },
  tmp36: { width: 136, height: 72 },
  hcsr04: { width: 170, height: 95 },
  buzzer: { width: 75, height: 84 },
  'breadboard-full': {
    width: BREADBOARD_SPECS['breadboard-full'].width,
    height: BREADBOARD_SPECS['breadboard-full'].height,
  },
  'breadboard-half': {
    width: BREADBOARD_SPECS['breadboard-half'].width,
    height: BREADBOARD_SPECS['breadboard-half'].height,
  },
  'breadboard-mini': {
    width: BREADBOARD_SPECS['breadboard-mini'].width,
    height: BREADBOARD_SPECS['breadboard-mini'].height,
  },
  'header-8pin': { width: 76.8, height: 22 },
  'usb-standard-a': { width: 58, height: 40 },
  'battery-9v': { width: 58, height: 84 },
  'battery-aa': { width: 88, height: 44 },
  'battery-coin-3v': { width: 56, height: 58 },
  'solar-cell': { width: 96, height: 64 },
  'battery-potato': { width: 86, height: 56 },
  'battery-lemon': { width: 86, height: 56 },
  multimeter: { width: 116, height: 136 },
  'bench-power-supply': { width: 148, height: 98 },
  oscilloscope: { width: 168, height: 116 },
  'npn-transistor': { width: 38, height: 48 },
  'pnp-transistor': { width: 38, height: 48 },
  'nmos-transistor': { width: 42, height: 58 },
  'relay-spdt': { width: 88, height: 64 },
  'regulator-5v': { width: 42, height: 58 },
  'regulator-3v3': { width: 42, height: 58 },
  l293d: { width: 86, height: 46 },
  'ldr-bare': { width: 34, height: 46 },
  photodiode: { width: 34, height: 46 },
  'ambient-light-sensor': { width: 64, height: 46 },
  'flex-sensor': { width: 112, height: 22 },
  'force-sensor': { width: 92, height: 34 },
  'ir-sensor': { width: 61, height: 89 },
  'pir-sensor': { width: 91, height: 92 },
  'soil-moisture': { width: 72, height: 88 },
  'gas-sensor': { width: 137, height: 60 },
  'tilt-sensor': { width: 88, height: 56 },
  'keypad-4x4': { width: 266, height: 344 },
  'rgb-led': { width: 42, height: 73 },
  'light-bulb': { width: 52, height: 74 },
  'vibration-motor': { width: 64, height: 54 },
  'dc-motor': { width: 92, height: 64 },
  'micro-servo': { width: 170, height: 120 },
  'ir-remote': { width: 112, height: 224 },
  'seven-segment': { width: 48, height: 83 },
  'seven-segment-clock': { width: 212, height: 83 },
  'lcd-16x2': { width: 302, height: 136 },
  'ic-74hc00': { width: 76.4, height: 46 },
  'ic-74hc08': { width: 76.4, height: 46 },
  'ic-74hc32': { width: 76.4, height: 46 },
  'ic-74hc02': { width: 76.4, height: 46 },
  'ic-74hc86': { width: 76.4, height: 46 },
  'ic-74hc04': { width: 76.4, height: 46 },
  'ic-triple-3in': { width: 76.4, height: 46 },
  'ic-dual-4in': { width: 76.4, height: 46 },
  'ic-4bit-latch': { width: 86, height: 46 },
  'ic-binary-counter': { width: 76.4, height: 46 },
  'ic-4bit-adder': { width: 86, height: 46 },
  'ic-shift-register': { width: 86, height: 46 },
  'ic-7seg-decoder': { width: 86, height: 46 },
  'ic-dual-jk-ff': { width: 76.4, height: 46 },
  'ic-dual-d-ff': { width: 76.4, height: 46 },
};
