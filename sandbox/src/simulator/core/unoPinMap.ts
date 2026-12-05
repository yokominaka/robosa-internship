import type { AVRIOPort } from 'avr8js';
import type { AVRRunner } from './AVRRunner';
import type { CircuitNetlist, PinMapping, UnoPin } from './types';
import { CROSSWALK_NETLIST } from '../simulations/crosswalk/netlist';

export { CROSSWALK_NETLIST };

export const UNO_PIN_MAP: Record<UnoPin, PinMapping> = {
  // Digital Pins 0 to 7 -> PORTD bits 0 to 7
  D0: { pin: 'D0', port: 'D', bit: 0 },
  D1: { pin: 'D1', port: 'D', bit: 1 },
  D2: { pin: 'D2', port: 'D', bit: 2 },
  D3: { pin: 'D3', port: 'D', bit: 3 },
  D4: { pin: 'D4', port: 'D', bit: 4 },
  D5: { pin: 'D5', port: 'D', bit: 5 },
  D6: { pin: 'D6', port: 'D', bit: 6 },
  D7: { pin: 'D7', port: 'D', bit: 7 },

  // Digital Pins 8 to 13 -> PORTB bits 0 to 5
  D8: { pin: 'D8', port: 'B', bit: 0 },
  D9: { pin: 'D9', port: 'B', bit: 1 },
  D10: { pin: 'D10', port: 'B', bit: 2 },
  D11: { pin: 'D11', port: 'B', bit: 3 },
  D12: { pin: 'D12', port: 'B', bit: 4 },
  D13: { pin: 'D13', port: 'B', bit: 5 },

  // Analog Pins A0 to A5 -> PORTC bits 0 to 5 (ADC0 to ADC5)
  A0: { pin: 'A0', port: 'C', bit: 0, adcChannel: 0 },
  A1: { pin: 'A1', port: 'C', bit: 1, adcChannel: 1 },
  A2: { pin: 'A2', port: 'C', bit: 2, adcChannel: 2 },
  A3: { pin: 'A3', port: 'C', bit: 3, adcChannel: 3 },
  A4: { pin: 'A4', port: 'C', bit: 4, adcChannel: 4 },
  A5: { pin: 'A5', port: 'C', bit: 5, adcChannel: 5 },
};

export const CLIMATE_CONTROLLER_NETLIST: CircuitNetlist = {
  id: 'climate-controller',
  name: 'Automated Daylight & Climate Controller',
  description:
    'Arduino Uno multi-channel ADC and Timer1 PWM circuit with LDR voltage divider (A0/ADC0), TMP36 analog temperature sensor (A1/ADC1), PWM streetlight LED (D9/OC1A), hysteresis cooling fan actuator (D8/PB0), and 9600 baud UART telemetry.',
  powerRails: {
    vcc: '5V',
    gnd: 'GND',
  },
  components: [
    {
      id: 'sensor-ldr',
      type: 'ldr',
      name: 'Photoresistor (LDR) Voltage Divider',
      connections: {
        vcc: '5V',
        out: 'A0',
        gnd: 'GND',
      },
      properties: {
        pullDownOhms: 10000,
        mcuPort: 'PORTC',
        mcuBit: 0,
        adcChannel: 0,
      },
    },
    {
      id: 'sensor-tmp36',
      type: 'tmp36',
      name: 'TMP36 Analog Temperature Sensor',
      connections: {
        vs: '5V',
        vout: 'A1',
        gnd: 'GND',
      },
      properties: {
        offsetVolts: 0.5,
        scaleVoltsPerC: 0.01,
        mcuPort: 'PORTC',
        mcuBit: 1,
        adcChannel: 1,
      },
    },
    {
      id: 'led-streetlight',
      type: 'pwm-led',
      name: 'Streetlight LED (Hardware PWM)',
      connections: {
        anode: 'D9',
        cathode: 'GND',
      },
      properties: {
        resistorOhms: 220,
        mcuPort: 'PORTB',
        mcuBit: 1,
        timerChannel: 'OC1A',
        pwmFrequencyHz: 490.2,
      },
    },
    {
      id: 'actuator-fan',
      type: 'fan',
      name: 'Cooling Fan / Thermal Alert Actuator',
      connections: {
        control: 'D8',
        gnd: 'GND',
      },
      properties: {
        mcuPort: 'PORTB',
        mcuBit: 0,
        onThresholdC: 30.0,
        offThresholdC: 28.0,
      },
    },
    {
      id: 'uart-telemetry',
      type: 'uart',
      name: 'UART Serial Telemetry',
      connections: {
        rx: 'D0',
        tx: 'D1',
      },
      properties: {
        baudRate: 9600,
        port: 'AVRUSART',
      },
    },
  ],
};

export const ULTRASONIC_PARKING_NETLIST: CircuitNetlist = {
  id: 'ultrasonic-parking-assist',
  name: 'HC-SR04 Ultrasonic Proximity & Parking Assist',
  description:
    'Cycle-accurate Arduino Uno HC-SR04 ultrasonic rangefinder (TRIG D7/PD7, ECHO D6/PD6) with 3-zone proximity LEDs (Green D5, Yellow D4, Red D3), active buzzer (D10/PB2), and 9600 baud UART telemetry.',
  powerRails: {
    vcc: '5V',
    gnd: 'GND',
  },
  components: [
    {
      id: 'sensor-hcsr04',
      type: 'hc-sr04',
      name: 'HC-SR04 Ultrasonic Distance Sensor',
      connections: {
        vcc: '5V',
        trig: 'D7',
        echo: 'D6',
        gnd: 'GND',
      },
      properties: {
        trigPort: 'PORTD',
        trigBit: 7,
        echoPort: 'PORTD',
        echoBit: 6,
        burstDelayUs: 250,
        usPerCm: 58.31,
        maxRangeCm: 400,
      },
    },
    {
      id: 'led-safe-green',
      type: 'led',
      name: 'Safe Zone LED (Green)',
      connections: {
        anode: 'D5',
        cathode: 'GND',
      },
      properties: {
        color: 'green',
        resistorOhms: 220,
        mcuPort: 'PORTD',
        mcuBit: 5,
      },
    },
    {
      id: 'led-caution-yellow',
      type: 'led',
      name: 'Caution Zone LED (Yellow)',
      connections: {
        anode: 'D4',
        cathode: 'GND',
      },
      properties: {
        color: 'yellow',
        resistorOhms: 220,
        mcuPort: 'PORTD',
        mcuBit: 4,
      },
    },
    {
      id: 'led-danger-red',
      type: 'led',
      name: 'Danger Zone LED (Red)',
      connections: {
        anode: 'D3',
        cathode: 'GND',
      },
      properties: {
        color: 'red',
        resistorOhms: 220,
        mcuPort: 'PORTD',
        mcuBit: 3,
      },
    },
    {
      id: 'actuator-buzzer',
      type: 'buzzer',
      name: 'Active Proximity Buzzer',
      connections: {
        positive: 'D10',
        negative: 'GND',
      },
      properties: {
        mcuPort: 'PORTB',
        mcuBit: 2,
      },
    },
    {
      id: 'uart-telemetry',
      type: 'uart',
      name: 'UART Serial Telemetry',
      connections: {
        rx: 'D0',
        tx: 'D1',
      },
      properties: {
        baudRate: 9600,
        port: 'AVRUSART',
      },
    },
  ],
};

export interface ResolvedPin {
  port: AVRIOPort;
  bit: number;
  mapping: PinMapping;
}

export function resolvePin(runner: AVRRunner, pin: UnoPin): ResolvedPin {
  const mapping = UNO_PIN_MAP[pin];
  if (!mapping) {
    throw new Error(`Unknown Uno pin: ${pin}`);
  }

  let port: AVRIOPort;
  switch (mapping.port) {
    case 'B':
      port = runner.portB;
      break;
    case 'C':
      port = runner.portC;
      break;
    case 'D':
      port = runner.portD;
      break;
    default:
      throw new Error(`Unsupported port: ${mapping.port}`);
  }

  return { port, bit: mapping.bit, mapping };
}
