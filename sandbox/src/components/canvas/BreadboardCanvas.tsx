import React, { useEffect, useRef, useState } from 'react';
import type { CircuitNetlist } from '../../simulator/core/types';
import {
  WokwiArduinoUno,
  WokwiLed,
  WokwiPushbutton,
  WokwiBuzzer,
  WokwiResistor,
  WokwiPhotoresistor,
  WokwiTmp36,
  WokwiHcSr04,
} from '../wokwi';
import { UNO_PIN_GEOMETRY, getUnoPinWorldPos } from './unoPinGeometry';

export type LabSimulationId = 'sim1' | 'sim2' | 'sim3';

export interface LiveHardwareSnapshot {
  isRunning: boolean;
  txActive: boolean;
  // Digital pins (HIGH = true, LOW = false)
  digitalPins: Record<string, boolean>;
  // Analog voltages (A0..A5)
  analogVoltages: Record<string, number>;
  // Sim 1
  buttonPressed: boolean;
  // Sim 2
  ldrLux: number;
  ldrOhms: number;
  tmp36TempC: number;
  d9PwmDuty: number; // 0..1
  // Sim 3
  distanceCm: number;
  lastEchoUs: number;
  outOfRange: boolean;
}

export interface BreadboardCanvasProps {
  simulationId: LabSimulationId;
  netlist: CircuitNetlist;
  snapshot: LiveHardwareSnapshot;
  buzzerMuted?: boolean;
  onButtonPress?: () => void;
  onButtonRelease?: () => void;
}

interface WireSpec {
  id: string;
  from: { x: number; y: number; exitDir?: 'up' | 'down' | 'left' | 'right' };
  to: { x: number; y: number; enterDir?: 'up' | 'down' | 'left' | 'right' };
  color: string;
  isGnd?: boolean;
  isActive?: boolean;
  label: string;
}

interface PinTooltipTarget {
  id: string;
  x: number;
  y: number;
  pinTitle: string;
  avrRegister: string;
  mode: string;
  liveState: string;
  accent: string;
}

// Logical workbench coordinate space (scales smoothly to any container width)
const CANVAS_W = 800;
const CANVAS_H = 380;
const UNO_ORIGIN = { x: 42, y: 94 };

function buildSmoothBezier(w: WireSpec): string {
  const { x: x1, y: y1, exitDir = 'up' } = w.from;
  const { x: x2, y: y2, enterDir = 'left' } = w.to;
  const dist = Math.hypot(x2 - x1, y2 - y1);
  const spread = Math.min(82, Math.max(30, dist * 0.34));

  let cx1 = x1;
  let cy1 = y1;
  if (exitDir === 'up') cy1 -= spread;
  else if (exitDir === 'down') cy1 += spread;
  else if (exitDir === 'left') cx1 -= spread;
  else cx1 += spread;

  let cx2 = x2;
  let cy2 = y2;
  if (enterDir === 'up') cy2 -= spread;
  else if (enterDir === 'down') cy2 += spread;
  else if (enterDir === 'left') cx2 -= spread;
  else cx2 += spread;

  return `M ${x1} ${y1} C ${cx1} ${cy1}, ${cx2} ${cy2}, ${x2} ${y2}`;
}

export const BreadboardCanvas: React.FC<BreadboardCanvasProps> = ({
  simulationId,
  netlist,
  snapshot,
  buzzerMuted = false,
  onButtonPress,
  onButtonRelease,
}) => {
  const outerRef = useRef<HTMLDivElement | null>(null);
  const [scale, setScale] = useState<number>(1);
  const [hoveredPin, setHoveredPin] = useState<PinTooltipTarget | null>(null);

  useEffect(() => {
    const el = outerRef.current;
    if (!el) return;
    const updateScale = () => {
      const availableW = el.clientWidth;
      if (availableW > 0) {
        const nextScale = Math.min(1, Math.max(0.55, availableW / CANVAS_W));
        setScale(nextScale);
      }
    };
    updateScale();
    const ro = new ResizeObserver(updateScale);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const unoPin = (pinId: string) => {
    const pos = getUnoPinWorldPos(pinId, UNO_ORIGIN)!;
    return { x: pos.x, y: pos.y, exitDir: pos.side === 'top' ? ('up' as const) : ('down' as const) };
  };

  const digitalHigh = (pin: string) => Boolean(snapshot.digitalPins[pin]);
  const analogVolts = (pin: string) => snapshot.analogVoltages[pin] ?? 0;

  // Build netlist-driven wires & live tooltip targets for the active simulation
  const wires: WireSpec[] = [];
  const tooltipTargets: PinTooltipTarget[] = [];

  const pushUnoTooltip = (
    pinKey: string,
    mode: string,
    liveState: string,
    accent: string
  ) => {
    const geo = UNO_PIN_GEOMETRY[pinKey];
    if (!geo) return;
    const reg = geo.altFunction ? `${geo.avrRegister} / ${geo.altFunction}` : geo.avrRegister;
    tooltipTargets.push({
      id: `uno-${pinKey}`,
      x: UNO_ORIGIN.x + geo.x,
      y: UNO_ORIGIN.y + geo.y,
      pinTitle: `${geo.label} (${reg})`,
      avrRegister: reg,
      mode,
      liveState,
      accent,
    });
  };

  if (simulationId === 'sim1') {
    const redOn = digitalHigh('D13');
    const yellowOn = digitalHigh('D12');
    const greenOn = digitalHigh('D11');
    const d2High = !snapshot.buttonPressed;

    // Component coordinates
    const ledR = { x: 432, y: 44 };
    const resR = { x: 516, y: 80 };
    const ledY = { x: 432, y: 128 };
    const resY = { x: 516, y: 164 };
    const ledG = { x: 432, y: 212 };
    const resG = { x: 516, y: 248 };
    const btn = { x: 650, y: 132 };

    wires.push(
      // Red LED (D13)
      { id: 's1-d13', from: unoPin('D13'), to: { x: ledR.x + 25, y: ledR.y + 42, enterDir: 'down' }, color: '#F43F5E', isActive: redOn, label: 'D13 → Red LED Anode' },
      { id: 's1-r1', from: { x: ledR.x + 15, y: ledR.y + 42, exitDir: 'down' }, to: { x: resR.x, y: resR.y + 5.65, enterDir: 'left' }, color: '#F43F5E', isActive: redOn, label: 'Red LED Cathode → 220Ω' },
      { id: 's1-gnd1', from: { x: resR.x + 58.8, y: resR.y + 5.65, exitDir: 'right' }, to: { ...unoPin('GND.1'), enterDir: 'up' }, color: '#334155', isGnd: true, label: '220Ω → GND' },

      // Yellow LED (D12)
      { id: 's1-d12', from: unoPin('D12'), to: { x: ledY.x + 25, y: ledY.y + 42, enterDir: 'down' }, color: '#F59E0B', isActive: yellowOn, label: 'D12 → Yellow LED Anode' },
      { id: 's1-r2', from: { x: ledY.x + 15, y: ledY.y + 42, exitDir: 'down' }, to: { x: resY.x, y: resY.y + 5.65, enterDir: 'left' }, color: '#F59E0B', isActive: yellowOn, label: 'Yellow LED Cathode → 220Ω' },
      { id: 's1-gnd2', from: { x: resY.x + 58.8, y: resY.y + 5.65, exitDir: 'right' }, to: { ...unoPin('GND.2'), enterDir: 'down' }, color: '#334155', isGnd: true, label: '220Ω → GND' },

      // Green LED (D11)
      { id: 's1-d11', from: unoPin('D11'), to: { x: ledG.x + 25, y: ledG.y + 42, enterDir: 'down' }, color: '#10B981', isActive: greenOn, label: 'D11 → Green LED Anode' },
      { id: 's1-r3', from: { x: ledG.x + 15, y: ledG.y + 42, exitDir: 'down' }, to: { x: resG.x, y: resG.y + 5.65, enterDir: 'left' }, color: '#10B981', isActive: greenOn, label: 'Green LED Cathode → 220Ω' },
      { id: 's1-gnd3', from: { x: resG.x + 58.8, y: resG.y + 5.65, exitDir: 'right' }, to: { ...unoPin('GND.2'), enterDir: 'down' }, color: '#334155', isGnd: true, label: '220Ω → GND' },

      // Crosswalk Pushbutton (D2)
      { id: 's1-d2', from: unoPin('D2'), to: { x: btn.x, y: btn.y + 13, enterDir: 'left' }, color: '#06B6D4', isActive: !d2High, label: 'D2 (INT0) → Pushbutton' },
      { id: 's1-bgnd', from: { x: btn.x, y: btn.y + 32, exitDir: 'left' }, to: { ...unoPin('GND.3'), enterDir: 'down' }, color: '#334155', isGnd: true, label: 'Pushbutton → GND' }
    );

    pushUnoTooltip('D13', 'OUTPUT (Digital)', redOn ? 'HIGH · 5.00 V (RED ON)' : 'LOW · 0.00 V (OFF)', '#F43F5E');
    pushUnoTooltip('D12', 'OUTPUT (Digital)', yellowOn ? 'HIGH · 5.00 V (YELLOW ON)' : 'LOW · 0.00 V (OFF)', '#F59E0B');
    pushUnoTooltip('D11', 'OUTPUT (Digital)', greenOn ? 'HIGH · 5.00 V (GREEN ON)' : 'LOW · 0.00 V (OFF)', '#10B981');
    pushUnoTooltip('D2', 'INPUT_PULLUP', d2High ? 'HIGH · 5.00 V (Released)' : 'LOW · 0.00 V (PRESSED)', '#06B6D4');
    pushUnoTooltip('GND.1', 'GND RAIL', '0.00 V Reference', '#94A3B8');
    pushUnoTooltip('GND.2', 'GND RAIL', '0.00 V Reference', '#94A3B8');
    pushUnoTooltip('GND.3', 'GND RAIL', '0.00 V Reference', '#94A3B8');

    // Component lead tooltips
    tooltipTargets.push(
      { id: 'c-ledr', x: ledR.x + 25, y: ledR.y + 42, pinTitle: 'Red LED · Anode (+)', avrRegister: 'Wired to D13 (PORTB5)', mode: '220Ω Series Load', liveState: redOn ? 'FORWARD BIASED · ON' : 'OFF · 0.00 V', accent: '#F43F5E' },
      { id: 'c-ledy', x: ledY.x + 25, y: ledY.y + 42, pinTitle: 'Yellow LED · Anode (+)', avrRegister: 'Wired to D12 (PORTB4)', mode: '220Ω Series Load', liveState: yellowOn ? 'FORWARD BIASED · ON' : 'OFF · 0.00 V', accent: '#F59E0B' },
      { id: 'c-ledg', x: ledG.x + 25, y: ledG.y + 42, pinTitle: 'Green LED · Anode (+)', avrRegister: 'Wired to D11 (PORTB3)', mode: '220Ω Series Load', liveState: greenOn ? 'FORWARD BIASED · ON' : 'OFF · 0.00 V', accent: '#10B981' },
      { id: 'c-btn', x: btn.x, y: btn.y + 13, pinTitle: 'Crosswalk Button · Pin 1.L', avrRegister: 'Wired to D2 (PORTD2 / INT0)', mode: 'Active-Low Switch', liveState: d2High ? 'OPEN · 5.00 V (Pull-Up)' : 'CLOSED · 0.00 V (GND)', accent: '#06B6D4' }
    );
  } else if (simulationId === 'sim2') {
    const vA0 = analogVolts('A0');
    const vA1 = analogVolts('A1');
    const adc0 = Math.round((vA0 / 5.0) * 1023);
    const adc1 = Math.round((vA1 / 5.0) * 1023);
    const pwmPct = Math.round(snapshot.d9PwmDuty * 100);
    const pwmByte = Math.round(snapshot.d9PwmDuty * 255);
    const fanOn = digitalHigh('D8');

    const led = { x: 436, y: 40 };
    const res = { x: 518, y: 76 };
    const fan = { x: 648, y: 38 };
    const ldr = { x: 422, y: 162 };
    const tmp = { x: 460, y: 262 };

    wires.push(
      // Streetlight PWM LED (D9)
      { id: 's2-d9', from: unoPin('D9'), to: { x: led.x + 25, y: led.y + 42, enterDir: 'down' }, color: '#F59E0B', isActive: pwmByte > 0, label: 'D9 (OC1A) → Streetlight LED' },
      { id: 's2-r', from: { x: led.x + 15, y: led.y + 42, exitDir: 'down' }, to: { x: res.x, y: res.y + 5.65, enterDir: 'left' }, color: '#F59E0B', isActive: pwmByte > 0, label: 'LED Cathode → 220Ω' },
      { id: 's2-lgnd', from: { x: res.x + 58.8, y: res.y + 5.65, exitDir: 'right' }, to: { ...unoPin('GND.1'), enterDir: 'up' }, color: '#334155', isGnd: true, label: '220Ω → GND' },

      // Cooling Fan (D8)
      { id: 's2-d8', from: unoPin('D8'), to: { x: fan.x + 4, y: fan.y + 24, enterDir: 'left' }, color: '#06B6D4', isActive: fanOn, label: 'D8 → Cooling Fan IN' },
      { id: 's2-fgnd', from: { x: fan.x + 4, y: fan.y + 50, exitDir: 'left' }, to: { ...unoPin('GND.1'), enterDir: 'up' }, color: '#334155', isGnd: true, label: 'Cooling Fan → GND' },

      // LDR Photoresistor (5V, GND, A0)
      { id: 's2-ldr-vcc', from: unoPin('5V'), to: { x: ldr.x + 172, y: ldr.y + 16, enterDir: 'right' }, color: '#EF4444', label: '5V → LDR VCC' },
      { id: 's2-ldr-gnd', from: unoPin('GND.2'), to: { x: ldr.x + 172, y: ldr.y + 26, enterDir: 'right' }, color: '#334155', isGnd: true, label: 'GND → LDR GND' },
      { id: 's2-ldr-ao', from: unoPin('A0'), to: { x: ldr.x + 172, y: ldr.y + 45.5, enterDir: 'right' }, color: '#10B981', isActive: true, label: 'A0 (ADC0) → LDR AO' },

      // TMP36 Sensor (5V, GND, A1)
      { id: 's2-tmp-vcc', from: unoPin('5V'), to: { x: tmp.x + 135, y: tmp.y + 35.8, enterDir: 'right' }, color: '#EF4444', label: '5V → TMP36 Vs' },
      { id: 's2-tmp-gnd', from: unoPin('GND.3'), to: { x: tmp.x + 135, y: tmp.y + 26.2, enterDir: 'right' }, color: '#334155', isGnd: true, label: 'GND → TMP36 GND' },
      { id: 's2-tmp-out', from: unoPin('A1'), to: { x: tmp.x + 135, y: tmp.y + 45.5, enterDir: 'right' }, color: '#A855F7', isActive: true, label: 'A1 (ADC1) → TMP36 Vout' }
    );

    pushUnoTooltip('D9', 'OUTPUT (Timer1 PWM)', `${pwmPct}% Duty (${pwmByte}/255) · 490.2 Hz`, '#F59E0B');
    pushUnoTooltip('D8', 'OUTPUT (Hysteresis)', fanOn ? 'HIGH · 5.00 V (FAN ACTIVE)' : 'LOW · 0.00 V (STANDBY)', '#06B6D4');
    pushUnoTooltip('A0', 'ANALOG INPUT (ADC0)', `${vA0.toFixed(2)} V · ADC ${adc0} (${snapshot.ldrLux} lx)`, '#10B981');
    pushUnoTooltip('A1', 'ANALOG INPUT (ADC1)', `${vA1.toFixed(2)} V · ADC ${adc1} (${snapshot.tmp36TempC.toFixed(1)} °C)`, '#A855F7');
    pushUnoTooltip('5V', '5V POWER RAIL', '5.00 V Regulated AVCC', '#EF4444');
    pushUnoTooltip('GND.1', 'GND RAIL', '0.00 V Reference', '#94A3B8');
    pushUnoTooltip('GND.2', 'GND RAIL', '0.00 V Reference', '#94A3B8');
    pushUnoTooltip('GND.3', 'GND RAIL', '0.00 V Reference', '#94A3B8');

    tooltipTargets.push(
      { id: 'c-ldr', x: ldr.x + 172, y: ldr.y + 45.5, pinTitle: 'LDR Module · AO', avrRegister: 'Wired to A0 (PORTC0 / ADC0)', mode: '10kΩ Voltage Divider', liveState: `${vA0.toFixed(2)} V · R_LDR ${Math.round(snapshot.ldrOhms)} Ω`, accent: '#10B981' },
      { id: 'c-tmp', x: tmp.x + 135, y: tmp.y + 45.5, pinTitle: 'TMP36 · Vout', avrRegister: 'Wired to A1 (PORTC1 / ADC1)', mode: '10 mV/°C Linear Sensor', liveState: `${vA1.toFixed(2)} V · ${snapshot.tmp36TempC.toFixed(1)} °C`, accent: '#A855F7' },
      { id: 'c-fan', x: fan.x + 4, y: fan.y + 24, pinTitle: 'Cooling Fan · IN', avrRegister: 'Wired to D8 (PORTB0)', mode: 'Digital Thermal Actuator', liveState: fanOn ? 'HIGH · ACTIVE (≥ 30°C)' : 'LOW · STANDBY', accent: '#06B6D4' }
    );
  } else {
    // Simulation 3: HC-SR04 Ultrasonic Proximity & Parking Assist
    const greenOn = digitalHigh('D5');
    const yellowOn = digitalHigh('D4');
    const redOn = digitalHigh('D3');
    const buzzerOn = digitalHigh('D10');

    const hcsr = { x: 422, y: 36 };
    const buzzer = { x: 642, y: 40 };
    const ledG = { x: 420, y: 204 };
    const resG = { x: 492, y: 240 };
    const ledY = { x: 420, y: 280 };
    const resY = { x: 492, y: 316 };
    const ledR = { x: 604, y: 204 };
    const resR = { x: 676, y: 240 };

    wires.push(
      // HC-SR04 (5V, TRIG D7, ECHO D6, GND)
      { id: 's3-vcc', from: unoPin('5V'), to: { x: hcsr.x + 71.3, y: hcsr.y + 94.5, enterDir: 'down' }, color: '#EF4444', label: '5V → HC-SR04 VCC' },
      { id: 's3-trig', from: unoPin('D7'), to: { x: hcsr.x + 81.3, y: hcsr.y + 94.5, enterDir: 'down' }, color: '#06B6D4', isActive: snapshot.isRunning, label: 'D7 (PD7) → HC-SR04 TRIG' },
      { id: 's3-echo', from: unoPin('D6'), to: { x: hcsr.x + 91.3, y: hcsr.y + 94.5, enterDir: 'down' }, color: '#A855F7', isActive: !snapshot.outOfRange && snapshot.lastEchoUs > 0, label: 'D6 (PD6) → HC-SR04 ECHO' },
      { id: 's3-hgnd', from: unoPin('GND.1'), to: { x: hcsr.x + 101.3, y: hcsr.y + 94.5, enterDir: 'down' }, color: '#334155', isGnd: true, label: 'GND → HC-SR04 GND' },

      // Active Buzzer (D10)
      { id: 's3-d10', from: unoPin('D10'), to: { x: buzzer.x + 27, y: buzzer.y + 84, enterDir: 'down' }, color: '#F97316', isActive: buzzerOn, label: 'D10 (PB2) → Buzzer (+)' },
      { id: 's3-bgnd', from: { x: buzzer.x + 37, y: buzzer.y + 84, exitDir: 'down' }, to: { ...unoPin('GND.1'), enterDir: 'up' }, color: '#334155', isGnd: true, label: 'Buzzer (-) → GND' },

      // Green LED (D5)
      { id: 's3-d5', from: unoPin('D5'), to: { x: ledG.x + 25, y: ledG.y + 42, enterDir: 'down' }, color: '#10B981', isActive: greenOn, label: 'D5 → Safe Green LED' },
      { id: 's3-rg', from: { x: ledG.x + 15, y: ledG.y + 42, exitDir: 'down' }, to: { x: resG.x, y: resG.y + 5.65, enterDir: 'left' }, color: '#10B981', isActive: greenOn, label: 'Green LED → 220Ω' },
      { id: 's3-ggnd', from: { x: resG.x + 58.8, y: resG.y + 5.65, exitDir: 'right' }, to: { ...unoPin('GND.2'), enterDir: 'down' }, color: '#334155', isGnd: true, label: '220Ω → GND' },

      // Yellow LED (D4)
      { id: 's3-d4', from: unoPin('D4'), to: { x: ledY.x + 25, y: ledY.y + 42, enterDir: 'down' }, color: '#F59E0B', isActive: yellowOn, label: 'D4 → Caution Yellow LED' },
      { id: 's3-ry', from: { x: ledY.x + 15, y: ledY.y + 42, exitDir: 'down' }, to: { x: resY.x, y: resY.y + 5.65, enterDir: 'left' }, color: '#F59E0B', isActive: yellowOn, label: 'Yellow LED → 220Ω' },
      { id: 's3-ygnd', from: { x: resY.x + 58.8, y: resY.y + 5.65, exitDir: 'right' }, to: { ...unoPin('GND.2'), enterDir: 'down' }, color: '#334155', isGnd: true, label: '220Ω → GND' },

      // Red LED (D3)
      { id: 's3-d3', from: unoPin('D3'), to: { x: ledR.x + 25, y: ledR.y + 42, enterDir: 'down' }, color: '#F43F5E', isActive: redOn, label: 'D3 → Danger Red LED' },
      { id: 's3-rr', from: { x: ledR.x + 15, y: ledR.y + 42, exitDir: 'down' }, to: { x: resR.x, y: resR.y + 5.65, enterDir: 'left' }, color: '#F43F5E', isActive: redOn, label: 'Red LED → 220Ω' },
      { id: 's3-rgnd', from: { x: resR.x + 58.8, y: resR.y + 5.65, exitDir: 'right' }, to: { ...unoPin('GND.3'), enterDir: 'down' }, color: '#334155', isGnd: true, label: '220Ω → GND' }
    );

    pushUnoTooltip('D7', 'OUTPUT (HC-SR04 TRIG)', '10 µs HIGH Trigger Pulse', '#06B6D4');
    pushUnoTooltip(
      'D6',
      'INPUT (HC-SR04 ECHO)',
      snapshot.outOfRange
        ? 'TIMEOUT · 0 µs (OUT OF RANGE)'
        : `${snapshot.lastEchoUs.toFixed(0)} µs Pulse (${snapshot.distanceCm} cm)`,
      '#A855F7'
    );
    pushUnoTooltip('D5', 'OUTPUT (SAFE LED)', greenOn ? 'HIGH · 5.00 V (> 50 cm)' : 'LOW · 0.00 V', '#10B981');
    pushUnoTooltip('D4', 'OUTPUT (CAUTION LED)', yellowOn ? 'HIGH · 5.00 V (15–50 cm)' : 'LOW · 0.00 V', '#F59E0B');
    pushUnoTooltip('D3', 'OUTPUT (DANGER LED)', redOn ? 'HIGH · 5.00 V (< 15 cm)' : 'LOW · 0.00 V', '#F43F5E');
    pushUnoTooltip('D10', 'OUTPUT (ACTIVE BUZZER)', buzzerOn ? 'HIGH · 5.00 V (SOUNDING)' : 'LOW · 0.00 V (SILENT)', '#F97316');
    pushUnoTooltip('5V', '5V POWER RAIL', '5.00 V Regulated AVCC', '#EF4444');
    pushUnoTooltip('GND.1', 'GND RAIL', '0.00 V Reference', '#94A3B8');
    pushUnoTooltip('GND.2', 'GND RAIL', '0.00 V Reference', '#94A3B8');

    tooltipTargets.push(
      { id: 'c-trig', x: hcsr.x + 81.3, y: hcsr.y + 94.5, pinTitle: 'HC-SR04 · TRIG', avrRegister: 'Wired to D7 (PORTD7)', mode: '10 µs Trigger Input', liveState: snapshot.isRunning ? 'ACTIVE · 150 ms Ping Cycle' : 'IDLE', accent: '#06B6D4' },
      { id: 'c-echo', x: hcsr.x + 91.3, y: hcsr.y + 94.5, pinTitle: 'HC-SR04 · ECHO', avrRegister: 'Wired to D6 (PORTD6)', mode: '58.31 µs/cm Pulse Output', liveState: snapshot.outOfRange ? 'NO ECHO (> 400 cm)' : `${snapshot.lastEchoUs.toFixed(0)} µs (${snapshot.distanceCm} cm)`, accent: '#A855F7' },
      { id: 'c-buz', x: buzzer.x + 27, y: buzzer.y + 84, pinTitle: 'Active Buzzer · (+)', avrRegister: 'Wired to D10 (PORTB2)', mode: 'Proximity Alarm', liveState: buzzerOn ? 'HIGH · ALARM ACTIVE' : 'LOW · SILENT', accent: '#F97316' }
    );
  }

  return (
    <div
      ref={outerRef}
      style={{
        position: 'relative',
        width: '100%',
        height: `${Math.round(CANVAS_H * scale)}px`,
        backgroundColor: '#090D14',
        backgroundImage:
          'radial-gradient(rgba(6, 182, 212, 0.14) 1px, transparent 1px)',
        backgroundSize: '20px 20px',
        borderRadius: '8px',
        border: '1px solid #1F2937',
        overflow: 'hidden',
        userSelect: 'none',
      }}
    >
      {/* Scaled Logical Canvas Frame */}
      <div
        style={{
          position: 'relative',
          width: `${CANVAS_W}px`,
          height: `${CANVAS_H}px`,
          transform: `scale(${scale})`,
          transformOrigin: 'top left',
        }}
      >
        {/* Subtle Netlist Tag */}
        <div
          style={{
            position: 'absolute',
            top: 10,
            left: 14,
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            fontFamily: 'var(--font-mono)',
            fontSize: '10px',
            color: '#64748B',
            pointerEvents: 'none',
          }}
        >
          <span
            style={{
              width: '7px',
              height: '7px',
              borderRadius: '50%',
              backgroundColor: snapshot.isRunning ? '#10B981' : '#475569',
              boxShadow: snapshot.isRunning ? '0 0 8px #10B981' : 'none',
            }}
          />
          <span style={{ color: '#94A3B8', fontWeight: 700 }}>
            NETLIST: {netlist.id.toUpperCase()}
          </span>
          <span>· Hover any pin for live AVR register telemetry</span>
        </div>

        {/* Arduino Uno Board */}
        <div style={{ position: 'absolute', left: UNO_ORIGIN.x, top: UNO_ORIGIN.y }}>
          <WokwiArduinoUno
            ledPower={true}
            led13={digitalHigh('D13')}
            ledTX={snapshot.txActive}
            ledRX={false}
          />
        </div>

        {/* Simulation 1 Wokwi Components */}
        {simulationId === 'sim1' && (
          <>
            <div style={{ position: 'absolute', left: 432, top: 44 }}>
              <WokwiLed color="red" value={digitalHigh('D13')} label="RED D13" />
            </div>
            <div style={{ position: 'absolute', left: 516, top: 80 }}>
              <WokwiResistor value="220" />
            </div>

            <div style={{ position: 'absolute', left: 432, top: 128 }}>
              <WokwiLed color="yellow" value={digitalHigh('D12')} label="YEL D12" />
            </div>
            <div style={{ position: 'absolute', left: 516, top: 164 }}>
              <WokwiResistor value="220" />
            </div>

            <div style={{ position: 'absolute', left: 432, top: 212 }}>
              <WokwiLed color="green" value={digitalHigh('D11')} label="GRN D11" />
            </div>
            <div style={{ position: 'absolute', left: 516, top: 248 }}>
              <WokwiResistor value="220" />
            </div>

            <div style={{ position: 'absolute', left: 650, top: 132, zIndex: 12 }}>
              <WokwiPushbutton
                color="#06B6D4"
                pressed={snapshot.buttonPressed}
                label="CROSSWALK (D2)"
                onPress={onButtonPress}
                onRelease={onButtonRelease}
              />
            </div>
          </>
        )}

        {/* Simulation 2 Wokwi Components */}
        {simulationId === 'sim2' && (
          <>
            {/* Ambient light halo behind LDR */}
            <div
              style={{
                position: 'absolute',
                left: 396,
                top: 136,
                width: 226,
                height: 112,
                borderRadius: '50%',
                background: `radial-gradient(circle, rgba(245, 158, 11, ${
                  0.04 + (snapshot.ldrLux / 1000) * 0.22
                }) 0%, transparent 70%)`,
                pointerEvents: 'none',
              }}
            />
            <div style={{ position: 'absolute', left: 436, top: 40 }}>
              {snapshot.d9PwmDuty > 0.01 && (
                <div
                  style={{
                    position: 'absolute',
                    left: -18,
                    top: -16,
                    width: 76,
                    height: 76,
                    borderRadius: '50%',
                    background: `radial-gradient(circle, rgba(245, 158, 11, ${
                      0.15 + snapshot.d9PwmDuty * 0.65
                    }) 0%, transparent 70%)`,
                    pointerEvents: 'none',
                  }}
                />
              )}
              <WokwiLed
                color="yellow"
                value={snapshot.d9PwmDuty > 0.005}
                brightness={snapshot.d9PwmDuty}
                label={`PWM ${Math.round(snapshot.d9PwmDuty * 100)}%`}
              />
            </div>
            <div style={{ position: 'absolute', left: 518, top: 76 }}>
              <WokwiResistor value="220" />
            </div>

            {/* Cooling Fan Module on D8 */}
            <div style={{ position: 'absolute', left: 648, top: 38, width: 74, height: 74 }}>
              <div
                style={{
                  width: 74,
                  height: 74,
                  backgroundColor: '#111827',
                  border: `1.5px solid ${digitalHigh('D8') ? '#06B6D4' : '#334155'}`,
                  borderRadius: '10px',
                  boxShadow: digitalHigh('D8') ? '0 0 20px rgba(6, 182, 212, 0.35)' : 'none',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  position: 'relative',
                }}
              >
                <svg width="56" height="56" viewBox="0 0 64 64">
                  <circle cx="32" cy="32" r="27" fill="#0B0F17" stroke={digitalHigh('D8') ? '#06B6D4' : '#1F2937'} strokeWidth="2" />
                  <g className={digitalHigh('D8') ? 'robosa-fan-blades-active' : undefined}>
                    {[0, 72, 144, 216, 288].map((deg) => (
                      <path
                        key={deg}
                        d="M32 32 C35 20, 44 13, 50 18 C52 24, 43 31, 32 32 Z"
                        fill={digitalHigh('D8') ? '#06B6D4' : '#475569'}
                        transform={`rotate(${deg} 32 32)`}
                      />
                    ))}
                    <circle cx="32" cy="32" r="7" fill="#1E293B" stroke="#10B981" strokeWidth="1.5" />
                  </g>
                </svg>
              </div>
              <div
                style={{
                  marginTop: '4px',
                  textAlign: 'center',
                  fontFamily: 'var(--font-mono)',
                  fontSize: '9px',
                  fontWeight: 700,
                  color: digitalHigh('D8') ? '#06B6D4' : '#64748B',
                }}
              >
                FAN D8 · {digitalHigh('D8') ? 'ACTIVE' : 'STANDBY'}
              </div>
            </div>

            <div style={{ position: 'absolute', left: 422, top: 162 }}>
              <WokwiPhotoresistor />
              <div style={{ fontFamily: 'var(--font-mono)', fontSize: '9px', color: '#10B981', marginTop: '2px' }}>
                LDR (A0) · {snapshot.ldrLux} lx · {analogVolts('A0').toFixed(2)}V
              </div>
            </div>

            <div style={{ position: 'absolute', left: 460, top: 262 }}>
              <WokwiTmp36 />
              <div style={{ fontFamily: 'var(--font-mono)', fontSize: '9px', color: '#A855F7', marginTop: '2px' }}>
                TMP36 (A1) · {snapshot.tmp36TempC.toFixed(1)}°C · {analogVolts('A1').toFixed(2)}V
              </div>
            </div>
          </>
        )}

        {/* Simulation 3 Wokwi Components */}
        {simulationId === 'sim3' && (
          <>
            <div style={{ position: 'absolute', left: 422, top: 36 }}>
              <WokwiHcSr04 />
              <div
                style={{
                  position: 'absolute',
                  top: -16,
                  left: 0,
                  fontFamily: 'var(--font-mono)',
                  fontSize: '9px',
                  fontWeight: 700,
                  color: snapshot.outOfRange ? '#94A3B8' : '#06B6D4',
                  whiteSpace: 'nowrap',
                }}
              >
                HC-SR04 · TRIG D7 / ECHO D6 ·{' '}
                {snapshot.outOfRange ? 'OUT OF RANGE' : `${snapshot.distanceCm} cm`}
              </div>
            </div>

            <div style={{ position: 'absolute', left: 642, top: 40 }}>
              <WokwiBuzzer
                hasSignal={snapshot.isRunning && digitalHigh('D10')}
                muted={buzzerMuted}
                intensity={digitalHigh('D4') && !digitalHigh('D3') ? 'soft' : 'loud'}
              />
              <div
                style={{
                  textAlign: 'center',
                  fontFamily: 'var(--font-mono)',
                  fontSize: '9px',
                  fontWeight: 700,
                  color: digitalHigh('D10') ? '#F97316' : '#64748B',
                  marginTop: '2px',
                }}
              >
                BUZZER D10
              </div>
            </div>

            <div style={{ position: 'absolute', left: 420, top: 204 }}>
              <WokwiLed color="green" value={digitalHigh('D5')} label="SAFE D5" />
            </div>
            <div style={{ position: 'absolute', left: 492, top: 240 }}>
              <WokwiResistor value="220" />
            </div>

            <div style={{ position: 'absolute', left: 420, top: 280 }}>
              <WokwiLed color="yellow" value={digitalHigh('D4')} label="CAUT D4" />
            </div>
            <div style={{ position: 'absolute', left: 492, top: 316 }}>
              <WokwiResistor value="220" />
            </div>

            <div style={{ position: 'absolute', left: 604, top: 204 }}>
              <WokwiLed color="red" value={digitalHigh('D3')} label="DNGR D3" />
            </div>
            <div style={{ position: 'absolute', left: 676, top: 240 }}>
              <WokwiResistor value="220" />
            </div>
          </>
        )}

        {/* Netlist-Driven Cubic-Bezier SVG Jumper Wires */}
        <svg
          width={CANVAS_W}
          height={CANVAS_H}
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            pointerEvents: 'none',
            zIndex: 8,
            overflow: 'visible',
          }}
        >
          {wires.map((w) => {
            const path = buildSmoothBezier(w);
            return (
              <g key={w.id}>
                {/* Subtle dark casing outline for high contrast */}
                <path
                  d={path}
                  fill="none"
                  stroke={w.isGnd ? '#64748B' : '#020617'}
                  strokeWidth={w.isGnd ? 4.2 : 4.5}
                  strokeLinecap="round"
                  opacity={w.isGnd ? 0.45 : 0.75}
                />
                {/* Main wire insulation */}
                <path
                  d={path}
                  fill="none"
                  stroke={w.color}
                  strokeWidth={2.5}
                  strokeLinecap="round"
                  opacity={w.isGnd ? 0.92 : w.isActive ? 1 : 0.82}
                  style={
                    w.isActive && !w.isGnd
                      ? { filter: `drop-shadow(0 0 4px ${w.color})` }
                      : undefined
                  }
                />
                {/* Solder / header pin terminal dots */}
                <circle cx={w.from.x} cy={w.from.y} r={3} fill={w.color} stroke="#0B0F17" strokeWidth={1} />
                <circle cx={w.to.x} cy={w.to.y} r={3} fill={w.color} stroke="#0B0F17" strokeWidth={1} />
              </g>
            );
          })}
        </svg>

        {/* Interactive Pin Hover / Focus Targets for Live Telemetry Tooltips */}
        <svg
          width={CANVAS_W}
          height={CANVAS_H}
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            zIndex: 14,
            pointerEvents: 'none',
            overflow: 'visible',
          }}
        >
          {tooltipTargets.map((t) => {
            const isHovered = hoveredPin?.id === t.id;
            return (
              <g
                key={t.id}
                tabIndex={0}
                role="button"
                aria-label={`${t.pinTitle}: ${t.liveState}`}
                style={{ pointerEvents: 'auto', cursor: 'help', outline: 'none' }}
                onMouseEnter={() => setHoveredPin(t)}
                onMouseLeave={() => setHoveredPin((prev) => (prev?.id === t.id ? null : prev))}
                onFocus={() => setHoveredPin(t)}
                onBlur={() => setHoveredPin((prev) => (prev?.id === t.id ? null : prev))}
              >
                <circle
                  cx={t.x}
                  cy={t.y}
                  r={isHovered ? 8 : 6}
                  fill={isHovered ? `${t.accent}33` : 'transparent'}
                  stroke={isHovered ? t.accent : 'transparent'}
                  strokeWidth={2}
                />
              </g>
            );
          })}
        </svg>

        {/* Floating Live Electrical Pin Tooltip */}
        {hoveredPin && (
          <div
            style={{
              position: 'absolute',
              left: Math.min(CANVAS_W - 250, Math.max(12, hoveredPin.x + 14)),
              top: hoveredPin.y > 260 ? hoveredPin.y - 84 : hoveredPin.y + 12,
              width: '238px',
              backgroundColor: 'rgba(11, 15, 23, 0.96)',
              border: `1px solid ${hoveredPin.accent}`,
              borderRadius: '6px',
              padding: '8px 10px',
              boxShadow: '0 8px 24px rgba(0, 0, 0, 0.55)',
              fontFamily: 'var(--font-mono)',
              zIndex: 40,
              pointerEvents: 'none',
            }}
          >
            <div style={{ fontSize: '11px', fontWeight: 800, color: hoveredPin.accent, marginBottom: '4px' }}>
              {hoveredPin.pinTitle}
            </div>
            <div style={{ fontSize: '10px', color: '#94A3B8', marginBottom: '2px' }}>
              Mode: <span style={{ color: '#E2E8F0' }}>{hoveredPin.mode}</span>
            </div>
            <div style={{ fontSize: '10px', color: '#94A3B8' }}>
              State: <span style={{ color: '#10B981', fontWeight: 700 }}>{hoveredPin.liveState}</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
