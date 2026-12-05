import type { CircuitNetlist } from '../../simulator/core/types';
import {
  CROSSWALK_NETLIST,
  CLIMATE_CONTROLLER_NETLIST,
  ULTRASONIC_PARKING_NETLIST,
} from '../../simulator/core/unoPinMap';
import { STARTER_SKETCH } from '../../simulator/simulations/crosswalk/starterSketch';
import { CLIMATE_CONTROLLER_SKETCH } from '../../simulator/sketches/climateControllerSketch';
import { ULTRASONIC_PARKING_SKETCH } from '../../simulator/sketches/ultrasonicParkingSketch';
import type { LabSimulationId } from '../canvas/BreadboardCanvas';

export interface PinoutGuideRow {
  component: string;
  unoPin: string;
  avrRegister: string;
  mode: string;
  behavior: string;
}

export interface SimulationMeta {
  id: LabSimulationId;
  shortLabel: string;
  title: string;
  fileName: string;
  netlist: CircuitNetlist;
  starterSketch: string;
  objectives: string[];
  pinoutTable: PinoutGuideRow[];
}

export const SIMULATION_CATALOG: Record<LabSimulationId, SimulationMeta> = {
  sim1: {
    id: 'sim1',
    shortLabel: '01 · Pedestrian Crosswalk',
    title: 'Smart Pedestrian Crosswalk Controller',
    fileName: 'crosswalk_controller.ino',
    netlist: CROSSWALK_NETLIST,
    starterSketch: STARTER_SKETCH,
    objectives: [
      'Implement a non-blocking traffic state machine using millis() instead of delay().',
      'Configure an active-low pedestrian button on D2 using internal INPUT_PULLUP.',
      'Drive vehicle Red (D13), Yellow (D12), and Green (D11) LEDs and emit 9600-baud UART state logs.',
    ],
    pinoutTable: [
      { component: 'Vehicle Red LED', unoPin: 'D13', avrRegister: 'PORTB5 (PB5)', mode: 'OUTPUT', behavior: 'HIGH (5V) = ON via 220Ω to GND' },
      { component: 'Vehicle Yellow LED', unoPin: 'D12', avrRegister: 'PORTB4 (PB4)', mode: 'OUTPUT', behavior: 'HIGH (5V) = ON via 220Ω to GND' },
      { component: 'Vehicle Green LED', unoPin: 'D11', avrRegister: 'PORTB3 (PB3)', mode: 'OUTPUT', behavior: 'HIGH (5V) = ON via 220Ω to GND' },
      { component: 'Crosswalk Pushbutton', unoPin: 'D2', avrRegister: 'PORTD2 (INT0)', mode: 'INPUT_PULLUP', behavior: 'Idle = HIGH (5V); Pressed = LOW (GND)' },
      { component: 'UART Telemetry', unoPin: 'D0 / D1', avrRegister: 'PD0 / PD1', mode: 'Serial (9600)', behavior: 'Hardware UART ASCII state telemetry' },
    ],
  },
  sim2: {
    id: 'sim2',
    shortLabel: '02 · Daylight & Climate',
    title: 'Automated Daylight & Climate Controller',
    fileName: 'climate_controller.ino',
    netlist: CLIMATE_CONTROLLER_NETLIST,
    starterSketch: CLIMATE_CONTROLLER_SKETCH,
    objectives: [
      'Sample dual 10-bit analog channels (A0 LDR divider & A1 TMP36) via ATmega328P AVRADC.',
      'Modulate streetlight brightness smoothly on D9 (OC1A) using 490.2 Hz Timer1 hardware PWM.',
      'Prevent rapid relay/fan chatter on D8 using 2°C thermal hysteresis (ON ≥ 30°C, OFF ≤ 28°C).',
    ],
    pinoutTable: [
      { component: 'LDR Voltage Divider', unoPin: 'A0', avrRegister: 'PORTC0 (ADC0)', mode: 'ANALOG IN', behavior: '5V → LDR → A0 → 10kΩ → GND' },
      { component: 'TMP36 Temp Sensor', unoPin: 'A1', avrRegister: 'PORTC1 (ADC1)', mode: 'ANALOG IN', behavior: 'Vout = 0.50V + 0.01V × °C (5V, GND)' },
      { component: 'Streetlight LED (PWM)', unoPin: 'D9', avrRegister: 'PORTB1 (OC1A)', mode: 'PWM OUTPUT', behavior: 'analogWrite(9, 0–255) @ 490.2 Hz via 220Ω' },
      { component: 'Cooling Fan Actuator', unoPin: 'D8', avrRegister: 'PORTB0 (PB0)', mode: 'OUTPUT', behavior: 'HIGH ≥ 30°C, LOW ≤ 28°C (hysteresis)' },
      { component: 'UART Telemetry', unoPin: 'D0 / D1', avrRegister: 'PD0 / PD1', mode: 'Serial (9600)', behavior: 'Logs LDR Raw, Temp °C, PWM %, Fan every 500 ms' },
    ],
  },
  sim3: {
    id: 'sim3',
    shortLabel: '03 · Ultrasonic Parking',
    title: 'HC-SR04 Ultrasonic Proximity & Parking Assist',
    fileName: 'ultrasonic_parking.ino',
    netlist: ULTRASONIC_PARKING_NETLIST,
    starterSketch: ULTRASONIC_PARKING_SKETCH,
    objectives: [
      'Generate a 10 µs TRIG pulse on D7 and measure microsecond ECHO pulses on D6 with pulseIn().',
      'Convert acoustic time-of-flight (343 m/s → 58.31 µs/cm) to centimeters and handle >400 cm timeouts.',
      'Drive 3-zone proximity LEDs (D5 Safe, D4 Caution, D3 Danger) and an active buzzer on D10.',
    ],
    pinoutTable: [
      { component: 'HC-SR04 TRIG', unoPin: 'D7', avrRegister: 'PORTD7 (PD7)', mode: 'OUTPUT', behavior: '10 µs HIGH trigger pulse every 150 ms' },
      { component: 'HC-SR04 ECHO', unoPin: 'D6', avrRegister: 'PORTD6 (PD6)', mode: 'INPUT', behavior: 'HIGH for 58.31 µs/cm (0 on >400 cm timeout)' },
      { component: 'Safe Zone LED (Green)', unoPin: 'D5', avrRegister: 'PORTD5 (PD5)', mode: 'OUTPUT', behavior: 'HIGH when distance > 50 cm' },
      { component: 'Caution LED (Yellow)', unoPin: 'D4', avrRegister: 'PORTD4 (PD4)', mode: 'OUTPUT', behavior: 'HIGH when 15 cm ≤ distance ≤ 50 cm' },
      { component: 'Danger LED (Red)', unoPin: 'D3', avrRegister: 'PORTD3 (PD3)', mode: 'OUTPUT', behavior: 'HIGH when distance < 15 cm' },
      { component: 'Active Buzzer', unoPin: 'D10', avrRegister: 'PORTB2 (PB2)', mode: 'OUTPUT', behavior: 'Constant HIGH (< 15 cm); slow beep (15–50 cm)' },
    ],
  },
};

export const SIMULATION_ORDER: LabSimulationId[] = ['sim1', 'sim2', 'sim3'];
