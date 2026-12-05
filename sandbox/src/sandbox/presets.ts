/**
 * Robosa 2D Arduino Sandbox — Starter Circuit Presets (Schema v2)
 */

import {
  CIRCUIT_SCHEMA_VERSION,
  SUPPORTED_BOARD_ID,
  type AnyComponentPinId,
  type CircuitState,
  type SandboxComponent,
  type WireConnection,
} from './types';
import { createComponentUnoWire } from './wireUtils';

function createComponentWire(
  id: string,
  fromComp: string,
  fromPin: AnyComponentPinId,
  toComp: string,
  toPin: AnyComponentPinId,
  color: string
): WireConnection {
  return {
    id,
    from: { kind: 'component', componentId: fromComp, pinId: fromPin },
    to: { kind: 'component', componentId: toComp, pinId: toPin },
    color,
  };
}

export const SANDBOX_PRESET_IDS = [
  'blank-uno',
  'pushbutton-toggle',
  'analog-dimmer',
  'potato-power-lab',
  'logic-gate-lab',
  'motor-hbridge-lab',
] as const;

export type SandboxPresetId = (typeof SANDBOX_PRESET_IDS)[number];

export interface SandboxPreset {
  id: SandboxPresetId;
  title: string;
  description: string;
  circuit: CircuitState;
}

// ─── 1. Blank Arduino Uno ─────────────────────────────────────────────────────

export const BLANK_UNO_SKETCH = `void setup() {
  // Initialize pins or Serial here:
}

void loop() {
  // Main control loop:
}
`;

export const BLANK_UNO_CIRCUIT: CircuitState = {
  version: CIRCUIT_SCHEMA_VERSION,
  board: SUPPORTED_BOARD_ID,
  name: 'Blank Arduino Uno',
  components: [],
  wires: [],
  sketch: BLANK_UNO_SKETCH,
};

// ─── 2. Pushbutton LED Toggle ─────────────────────────────────────────────────

export const PUSHBUTTON_TOGGLE_SKETCH = `// Robosa Sandbox Preset: Pushbutton LED Toggle
// Pushbutton: SIG -> D2 (INPUT_PULLUP), GND -> GND
// Status LED: A   -> D13,               C   -> GND

const int BUTTON_PIN = 2;
const int LED_PIN = 13;

bool ledState = false;
bool lastReading = HIGH;
unsigned long lastDebounceMs = 0;
const unsigned long DEBOUNCE_DELAY_MS = 25;

void setup() {
  pinMode(BUTTON_PIN, INPUT_PULLUP);
  pinMode(LED_PIN, OUTPUT);
  digitalWrite(LED_PIN, LOW);
}

void loop() {
  bool reading = digitalRead(BUTTON_PIN);

  if (reading != lastReading) {
    lastDebounceMs = millis();
  }

  if ((millis() - lastDebounceMs) > DEBOUNCE_DELAY_MS) {
    static bool stableState = HIGH;
    if (reading != stableState) {
      stableState = reading;
      if (stableState == LOW) {
        ledState = !ledState;
        digitalWrite(LED_PIN, ledState ? HIGH : LOW);
      }
    }
  }

  lastReading = reading;
}
`;

export const PUSHBUTTON_TOGGLE_CIRCUIT: CircuitState = {
  version: CIRCUIT_SCHEMA_VERSION,
  board: SUPPORTED_BOARD_ID,
  name: 'Pushbutton LED Toggle',
  components: [
    {
      id: 'led-1',
      type: 'led',
      label: 'Status LED',
      x: 280,
      y: 86,
      props: {
        color: 'green',
      },
    },
    {
      id: 'btn-1',
      type: 'pushbutton',
      label: 'Toggle Button',
      x: 515,
      y: 260,
      props: {
        color: '#06B6D4',
        bounceMs: 5,
      },
    },
  ],
  wires: [
    createComponentUnoWire('wire-btn-sig', 'btn-1', 'SIG', 'D2', '#06B6D4'),
    createComponentUnoWire('wire-btn-gnd', 'btn-1', 'GND', 'GND', '#111827'),
    createComponentUnoWire('wire-led-a', 'led-1', 'A', 'D13', '#10B981'),
    createComponentUnoWire('wire-led-c', 'led-1', 'C', 'GND', '#111827'),
  ],
  sketch: PUSHBUTTON_TOGGLE_SKETCH,
};

// ─── 3. Analog Dimmer & Alert ─────────────────────────────────────────────────

export const ANALOG_DIMMER_ALERT_SKETCH = `// Robosa Sandbox Preset: Analog Dimmer & Alert
// Potentiometer: VCC -> 5V, SIG -> A0, GND -> GND
// Dimmer LED:    A   -> D9 (PWM),      C   -> GND
// Alert Buzzer:  1   -> D10,           2   -> GND

const int POT_PIN = A0;
const int LED_PWM_PIN = 9;
const int BUZZER_PIN = 10;
const int ALERT_THRESHOLD = 850;

void setup() {
  pinMode(LED_PWM_PIN, OUTPUT);
  pinMode(BUZZER_PIN, OUTPUT);
}

void loop() {
  int rawAdc = analogRead(POT_PIN);
  int pwmDuty = map(rawAdc, 0, 1023, 0, 255);
  analogWrite(LED_PWM_PIN, pwmDuty);

  if (rawAdc >= ALERT_THRESHOLD) {
    tone(BUZZER_PIN, 2400);
  } else {
    noTone(BUZZER_PIN);
  }

  delay(20);
}
`;

export const ANALOG_DIMMER_ALERT_CIRCUIT: CircuitState = {
  version: CIRCUIT_SCHEMA_VERSION,
  board: SUPPORTED_BOARD_ID,
  name: 'Analog Dimmer & Alert',
  components: [
    {
      id: 'buz-alert',
      type: 'buzzer',
      label: 'High-Level Alert',
      x: 245,
      y: 48,
      props: {
        frequencyHz: 2400,
      },
    },
    {
      id: 'led-dimmer',
      type: 'led',
      label: 'PWM LED',
      x: 360,
      y: 84,
      props: {
        color: 'yellow',
      },
    },
    {
      id: 'pot-1',
      type: 'potentiometer',
      label: 'Dimmer Dial',
      x: 350,
      y: 455,
      props: {
        value: 512,
      },
    },
  ],
  wires: [
    createComponentUnoWire('wire-pot-vcc', 'pot-1', 'VCC', '5V', '#EF4444'),
    createComponentUnoWire('wire-pot-sig', 'pot-1', 'SIG', 'A0', '#F97316'),
    createComponentUnoWire('wire-pot-gnd', 'pot-1', 'GND', 'GND', '#111827'),
    createComponentUnoWire('wire-led-pwm', 'led-dimmer', 'A', 'D9', '#EAB308'),
    createComponentUnoWire('wire-led-gnd', 'led-dimmer', 'C', 'GND', '#111827'),
    createComponentUnoWire('wire-buz-sig', 'buz-alert', '1', 'D10', '#06B6D4'),
    createComponentUnoWire('wire-buz-gnd', 'buz-alert', '2', 'GND', '#111827'),
  ],
  sketch: ANALOG_DIMMER_ALERT_SKETCH,
};

// ─── 4. Potato Battery LED Lab (Boardless) ────────────────────────────────────

export const POTATO_POWER_LAB_CIRCUIT: CircuitState = {
  version: CIRCUIT_SCHEMA_VERSION,
  board: 'none',
  name: 'Potato Battery LED Lab',
  components: [
    {
      id: 'bat-p1',
      type: 'battery-potato',
      label: 'Potato Cell 1',
      x: 110,
      y: 260,
      props: {},
    },
    {
      id: 'bat-p2',
      type: 'battery-potato',
      label: 'Potato Cell 2',
      x: 230,
      y: 260,
      props: {},
    },
    {
      id: 'bat-p3',
      type: 'battery-potato',
      label: 'Potato Cell 3',
      x: 350,
      y: 260,
      props: {},
    },
    {
      id: 'led-pot',
      type: 'led',
      label: 'Red LED',
      x: 490,
      y: 255,
      props: { color: 'red' },
    },
    {
      id: 'dmm-pot',
      type: 'multimeter',
      label: 'Voltmeter',
      x: 590,
      y: 195,
      props: { mode: 'voltage' },
    },
  ],
  wires: [
    createComponentWire('w-p1-p2', 'bat-p1', '-', 'bat-p2', '+', '#F97316'),
    createComponentWire('w-p2-p3', 'bat-p2', '-', 'bat-p3', '+', '#F97316'),
    createComponentWire('w-p1-led', 'bat-p1', '+', 'led-pot', 'A', '#EF4444'),
    createComponentWire('w-p3-led', 'bat-p3', '-', 'led-pot', 'C', '#111827'),
    createComponentWire('w-dmm-pos', 'dmm-pot', '+', 'led-pot', 'A', '#EF4444'),
    createComponentWire('w-dmm-neg', 'dmm-pot', '-', 'led-pot', 'C', '#111827'),
  ],
  sketch: BLANK_UNO_SKETCH,
};

// ─── 5. AND Logic Gate Lab (Boardless) ────────────────────────────────────────

export const LOGIC_GATE_LAB_CIRCUIT: CircuitState = {
  version: CIRCUIT_SCHEMA_VERSION,
  board: 'none',
  name: 'AND Logic Gate Lab',
  components: [
    {
      id: 'psu-logic',
      type: 'bench-power-supply',
      label: '5V Bench Supply',
      x: 90,
      y: 190,
      props: { voltageV: 5, currentLimitA: 1, outputEnabled: true },
    },
    {
      id: 'sw-a',
      type: 'slide-switch',
      label: 'Input A',
      x: 295,
      y: 175,
      props: { position: 'right' },
    },
    {
      id: 'sw-b',
      type: 'slide-switch',
      label: 'Input B',
      x: 295,
      y: 265,
      props: { position: 'right' },
    },
    {
      id: 'ic-and',
      type: 'ic-74hc08',
      label: '74HC08 AND',
      x: 410,
      y: 220,
      props: {},
    },
    {
      id: 'res-and',
      type: 'resistor',
      label: '220 Ohm',
      x: 535,
      y: 250,
      props: { ohms: 220 },
    },
    {
      id: 'led-and',
      type: 'led',
      label: 'Output LED',
      x: 635,
      y: 225,
      props: { color: 'green' },
    },
  ],
  wires: [
    createComponentWire('w-vcc-ic', 'psu-logic', '+', 'ic-and', 'VCC', '#EF4444'),
    createComponentWire('w-gnd-ic', 'psu-logic', '-', 'ic-and', 'GND', '#111827'),
    createComponentWire('w-swa-hi', 'psu-logic', '+', 'sw-a', '3', '#EF4444'),
    createComponentWire('w-swa-lo', 'psu-logic', '-', 'sw-a', '1', '#111827'),
    createComponentWire('w-swb-hi', 'psu-logic', '+', 'sw-b', '3', '#EF4444'),
    createComponentWire('w-swb-lo', 'psu-logic', '-', 'sw-b', '1', '#111827'),
    createComponentWire('w-swa-1a', 'sw-a', '2', 'ic-and', '1A', '#06B6D4'),
    createComponentWire('w-swb-1b', 'sw-b', '2', 'ic-and', '1B', '#EAB308'),
    createComponentWire('w-1y-res', 'ic-and', '1Y', 'res-and', '1', '#10B981'),
    createComponentWire('w-res-led', 'res-and', '2', 'led-and', 'A', '#10B981'),
    createComponentWire('w-led-gnd', 'led-and', 'C', 'psu-logic', '-', '#111827'),
  ],
  sketch: BLANK_UNO_SKETCH,
};

// ─── 6. H-Bridge Motor Reverser (Boardless) ───────────────────────────────────

export const MOTOR_HBRIDGE_LAB_CIRCUIT: CircuitState = {
  version: CIRCUIT_SCHEMA_VERSION,
  board: 'none',
  name: 'H-Bridge Motor Reverser',
  components: [
    {
      id: 'psu-mot',
      type: 'bench-power-supply',
      label: '9V Motor Supply',
      x: 75,
      y: 195,
      props: { voltageV: 9, currentLimitA: 2, outputEnabled: true },
    },
    {
      id: 'reg-5v',
      type: 'regulator-5v',
      label: 'LM7805 5V',
      x: 275,
      y: 130,
      props: {},
    },
    {
      id: 'sw-dir',
      type: 'slide-switch',
      label: 'Direction Switch',
      x: 280,
      y: 265,
      props: { position: 'right' },
    },
    {
      id: 'ic-not',
      type: 'ic-74hc04',
      label: '74HC04 Inverter',
      x: 375,
      y: 255,
      props: {},
    },
    {
      id: 'ic-hbridge',
      type: 'l293d',
      label: 'L293D Driver',
      x: 505,
      y: 215,
      props: {},
    },
    {
      id: 'mot-1',
      type: 'dc-motor',
      label: 'Hobby DC Motor',
      x: 640,
      y: 210,
      props: {},
    },
  ],
  wires: [
    createComponentWire('w-m-vin', 'psu-mot', '+', 'reg-5v', 'IN', '#EF4444'),
    createComponentWire('w-m-gnd1', 'psu-mot', '-', 'reg-5v', 'GND', '#111827'),
    createComponentWire('w-m-vcc2', 'psu-mot', '+', 'ic-hbridge', 'VCC2', '#F97316'),
    createComponentWire('w-m-vcc1', 'reg-5v', 'OUT', 'ic-hbridge', 'VCC1', '#EF4444'),
    createComponentWire('w-m-en12', 'reg-5v', 'OUT', 'ic-hbridge', 'EN12', '#EAB308'),
    createComponentWire('w-m-hb-gnd', 'reg-5v', 'GND', 'ic-hbridge', 'GND1', '#111827'),
    createComponentWire('w-m-not-vcc', 'reg-5v', 'OUT', 'ic-not', 'VCC', '#EF4444'),
    createComponentWire('w-m-not-gnd', 'reg-5v', 'GND', 'ic-not', 'GND', '#111827'),
    createComponentWire('w-m-sw-hi', 'reg-5v', 'OUT', 'sw-dir', '3', '#EF4444'),
    createComponentWire('w-m-sw-lo', 'reg-5v', 'GND', 'sw-dir', '1', '#111827'),
    createComponentWire('w-m-in1', 'sw-dir', '2', 'ic-hbridge', 'IN1', '#06B6D4'),
    createComponentWire('w-m-not-in', 'sw-dir', '2', 'ic-not', '1A', '#06B6D4'),
    createComponentWire('w-m-in2', 'ic-not', '1Y', 'ic-hbridge', 'IN2', '#A855F7'),
    createComponentWire('w-m-out1', 'ic-hbridge', 'OUT1', 'mot-1', '+', '#10B981'),
    createComponentWire('w-m-out2', 'ic-hbridge', 'OUT2', 'mot-1', '-', '#3B82F6'),
  ],
  sketch: BLANK_UNO_SKETCH,
};

export const SANDBOX_PRESETS: Readonly<Record<SandboxPresetId, SandboxPreset>> = {
  'blank-uno': {
    id: 'blank-uno',
    title: 'Blank Arduino Uno',
    description: 'Empty Uno board with minimal setup()/loop() starter sketch.',
    circuit: BLANK_UNO_CIRCUIT,
  },
  'pushbutton-toggle': {
    id: 'pushbutton-toggle',
    title: 'Pushbutton LED Toggle',
    description: 'Debounced INPUT_PULLUP button on D2 toggling an LED on D13.',
    circuit: PUSHBUTTON_TOGGLE_CIRCUIT,
  },
  'analog-dimmer': {
    id: 'analog-dimmer',
    title: 'Analog Dimmer & Alert',
    description: 'Potentiometer on A0 driving PWM brightness on D9 and tone alert on D10.',
    circuit: ANALOG_DIMMER_ALERT_CIRCUIT,
  },
  'potato-power-lab': {
    id: 'potato-power-lab',
    title: 'Potato Battery LED Lab',
    description: 'Three potato cells wired in series to light a red LED and show live voltage on a multimeter.',
    circuit: POTATO_POWER_LAB_CIRCUIT,
  },
  'logic-gate-lab': {
    id: 'logic-gate-lab',
    title: 'AND Logic Gate Lab',
    description: 'Interactive 74HC08 AND gate powered at 5V with two slide switches and a glowing output LED.',
    circuit: LOGIC_GATE_LAB_CIRCUIT,
  },
  'motor-hbridge-lab': {
    id: 'motor-hbridge-lab',
    title: 'H-Bridge Motor Reverser',
    description: 'Flip one slide switch with a 74HC04 inverter and L293D driver to spin a DC motor forward or backward.',
    circuit: MOTOR_HBRIDGE_LAB_CIRCUIT,
  },
};

export const SANDBOX_PRESET_LIST: readonly SandboxPreset[] = SANDBOX_PRESET_IDS.map(
  (id) => SANDBOX_PRESETS[id]
);

export function clonePresetCircuit(id: SandboxPresetId): CircuitState {
  const source = SANDBOX_PRESETS[id].circuit;
  return {
    version: source.version,
    board: source.board,
    ...(source.name !== undefined ? { name: source.name } : {}),
    ...(source.boardPosition !== undefined
      ? { boardPosition: { ...source.boardPosition } }
      : {}),
    components: source.components.map((comp) => ({
      ...comp,
      props: { ...comp.props },
    })) as SandboxComponent[],
    wires: source.wires.map((wire) => ({
      ...wire,
      from: { ...wire.from },
      to: { ...wire.to },
    })),
    sketch: source.sketch,
  };
}
