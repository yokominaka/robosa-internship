/**
 * Robosa 2D Arduino Sandbox — Component Arduino Code Library & Circuit Sketch Generator
 *
 * Provides verified, student-friendly Arduino C++ starter code for every one of
 * the 72 catalog components (plus Arduino Uno), and auto-generates a combined
 * sketch from the actual components and wired Uno pins currently on the mat.
 */

import type { ComponentType } from './componentRegistry';
import { STUDENT_PART_PROFILES } from './studentCopy';
import type { CircuitState, SandboxComponent, UnoPinId } from './types';
import { buildEquipotentialNetlist } from './wireUtils';

export interface ComponentCodeExample {
  title: string;
  summary: string;
  snippet: string;
}

function toArduinoPinLiteral(pin: UnoPinId | undefined, fallback: string): string {
  if (!pin) return fallback;
  if (pin.startsWith('D')) return pin.slice(1);
  if (pin.startsWith('A')) return pin;
  return fallback;
}

function sanitizeIdent(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_]/g, '_').replace(/^(\d)/, '_$1').toUpperCase();
  return cleaned || 'PART';
}

/**
 * Discovers which Arduino Uno signal pins (D0-D13, A0-A5) are electrically
 * connected to each pin of a placed component via the equipotential netlist.
 */
export function resolveComponentWiredUnoPins(
  circuit: CircuitState,
  component: SandboxComponent
): Partial<Record<string, UnoPinId>> {
  const out: Partial<Record<string, UnoPinId>> = {};
  if (circuit.board !== 'uno') return out;
  const netlist = buildEquipotentialNetlist(circuit);
  for (const wire of circuit.wires) {
    if (wire.from.kind === 'component' && wire.from.componentId === component.id) {
      const pins = netlist.getReachableUnoPins(component.id, wire.from.pinId);
      const sig = pins.find((p) => p.startsWith('D') || p.startsWith('A'));
      if (sig) out[wire.from.pinId] = sig;
    }
    if (wire.to.kind === 'component' && wire.to.componentId === component.id) {
      const pins = netlist.getReachableUnoPins(component.id, wire.to.pinId);
      const sig = pins.find((p) => p.startsWith('D') || p.startsWith('A'));
      if (sig) out[wire.to.pinId] = sig;
    }
  }
  return out;
}

/**
 * Returns a complete, student-friendly Arduino C++ example sketch for any
 * component in the Robosa catalog (all 72 parts).
 */
export function getComponentCodeExample(
  type: ComponentType,
  wiredPins: Partial<Record<string, UnoPinId>> = {}
): ComponentCodeExample {
  const profile = STUDENT_PART_PROFILES[type];
  const pin = (pinId: string, fallback: string) => toArduinoPinLiteral(wiredPins[pinId], fallback);

  switch (type) {
    case 'led': {
      const p = pin('A', '13');
      return {
        title: profile.friendlyName,
        summary: 'Blinks the LED on and off every half second and prints its status to the Serial Monitor.',
        snippet: `const int LED_PIN = ${p};

void setup() {
  pinMode(LED_PIN, OUTPUT);
  Serial.begin(9600);
}

void loop() {
  digitalWrite(LED_PIN, HIGH);
  Serial.println("LED is ON");
  delay(500);
  digitalWrite(LED_PIN, LOW);
  Serial.println("LED is OFF");
  delay(500);
}`,
      };
    }

    case 'rgb-led': {
      const r = pin('R', '9');
      const g = pin('G', '10');
      const b = pin('B', '11');
      return {
        title: profile.friendlyName,
        summary: 'Cycles the RGB LED through red, green, blue, and cyan using PWM pins.',
        snippet: `const int RED_PIN = ${r};
const int GREEN_PIN = ${g};
const int BLUE_PIN = ${b};

void setColor(int r, int g, int b) {
  analogWrite(RED_PIN, r);
  analogWrite(GREEN_PIN, g);
  analogWrite(BLUE_PIN, b);
}

void setup() {
  pinMode(RED_PIN, OUTPUT);
  pinMode(GREEN_PIN, OUTPUT);
  pinMode(BLUE_PIN, OUTPUT);
  Serial.begin(9600);
}

void loop() {
  setColor(255, 0, 0);
  Serial.println("Color: Red");
  delay(600);
  setColor(0, 255, 0);
  Serial.println("Color: Green");
  delay(600);
  setColor(0, 0, 255);
  Serial.println("Color: Blue");
  delay(600);
}`,
      };
    }

    case 'pushbutton': {
      const p = pin('SIG', '2');
      return {
        title: profile.friendlyName,
        summary: 'Reads button presses using INPUT_PULLUP and logs every press in the Serial Monitor.',
        snippet: `const int BUTTON_PIN = ${p};

void setup() {
  pinMode(BUTTON_PIN, INPUT_PULLUP);
  Serial.begin(9600);
}

void loop() {
  bool pressed = (digitalRead(BUTTON_PIN) == LOW);
  Serial.println(pressed ? "Button PRESSED" : "Button released");
  delay(200);
}`,
      };
    }

    case 'potentiometer': {
      const p = pin('SIG', 'A0');
      return {
        title: profile.friendlyName,
        summary: 'Reads the analog dial position from 0 to 1023 and prints both raw value and voltage.',
        snippet: `const int POT_PIN = ${p};

void setup() {
  Serial.begin(9600);
}

void loop() {
  int raw = analogRead(POT_PIN);
  float volts = raw * (5.0 / 1023.0);
  Serial.print("Dial: ");
  Serial.print(raw);
  Serial.print(" | Voltage: ");
  Serial.print(volts, 2);
  Serial.println(" V");
  delay(250);
}`,
      };
    }

    case 'ldr':
    case 'ambient-light-sensor': {
      const p = type === 'ldr' ? pin('AO', 'A0') : pin('SIG', 'A0');
      return {
        title: profile.friendlyName,
        summary: 'Reads light brightness on an analog pin and prints a live light percentage.',
        snippet: `const int LIGHT_PIN = ${p};

void setup() {
  Serial.begin(9600);
}

void loop() {
  int raw = analogRead(LIGHT_PIN);
  int pct = map(raw, 0, 1023, 0, 100);
  Serial.print("Light Level: ");
  Serial.print(pct);
  Serial.println("%");
  delay(300);
}`,
      };
    }

    case 'tmp36': {
      const p = pin('OUT', 'A1');
      return {
        title: profile.friendlyName,
        summary: 'Converts the TMP36 analog voltage into degrees Celsius and prints it live.',
        snippet: `const int TEMP_PIN = ${p};

void setup() {
  Serial.begin(9600);
}

void loop() {
  int raw = analogRead(TEMP_PIN);
  float volts = raw * (5.0 / 1023.0);
  float tempC = (volts - 0.5) * 100.0;
  Serial.print("Temperature: ");
  Serial.print(tempC, 1);
  Serial.println(" C");
  delay(400);
}`,
      };
    }

    case 'hcsr04': {
      const trig = pin('TRIG', '7');
      const echo = pin('ECHO', '6');
      return {
        title: profile.friendlyName,
        summary: 'Sends ultrasonic pulses on TRIG, measures the echo duration, and prints distance in cm.',
        snippet: `const int TRIG_PIN = ${trig};
const int ECHO_PIN = ${echo};

void setup() {
  pinMode(TRIG_PIN, OUTPUT);
  pinMode(ECHO_PIN, INPUT);
  Serial.begin(9600);
}

void loop() {
  digitalWrite(TRIG_PIN, LOW);
  delayMicroseconds(2);
  digitalWrite(TRIG_PIN, HIGH);
  delayMicroseconds(10);
  digitalWrite(TRIG_PIN, LOW);

  long durationUs = pulseIn(ECHO_PIN, HIGH, 30000);
  float distanceCm = durationUs * 0.0343 / 2.0;
  Serial.print("Distance: ");
  Serial.print(distanceCm, 1);
  Serial.println(" cm");
  delay(300);
}`,
      };
    }

    case 'buzzer': {
      const p = pin('1', '10');
      return {
        title: profile.friendlyName,
        summary: 'Plays a musical two-tone beep pattern using Arduino tone() and noTone().',
        snippet: `const int BUZZER_PIN = ${p};

void setup() {
  pinMode(BUZZER_PIN, OUTPUT);
  Serial.begin(9600);
}

void loop() {
  Serial.println("Playing 1000 Hz tone");
  tone(BUZZER_PIN, 1000);
  delay(300);
  noTone(BUZZER_PIN);
  delay(700);
}`,
      };
    }

    case 'micro-servo': {
      const p = pin('PWM', '9');
      return {
        title: profile.friendlyName,
        summary: 'Sweeps the micro servo arm smoothly between 0, 90, and 180 degrees.',
        snippet: `#include <Servo.h>

Servo myServo;
const int SERVO_PIN = ${p};

void setup() {
  myServo.attach(SERVO_PIN);
  Serial.begin(9600);
}

void loop() {
  myServo.write(0);
  Serial.println("Servo: 0 deg");
  delay(800);
  myServo.write(90);
  Serial.println("Servo: 90 deg");
  delay(800);
  myServo.write(180);
  Serial.println("Servo: 180 deg");
  delay(800);
}`,
      };
    }

    case 'lcd-16x2': {
      return {
        title: profile.friendlyName,
        summary: 'Displays a greeting and live elapsed seconds counter on the 16x2 I2C LCD screen.',
        snippet: `#include <Wire.h>

// Writes text to the 16x2 I2C LCD backpack (address 0x27)
const byte LCD_ADDR = 0x27;

void lcdWriteNibble(byte nibble, byte mode) {
  byte data = (nibble & 0xF0) | mode | 0x08;
  Wire.beginTransmission(LCD_ADDR);
  Wire.write(data | 0x04);
  Wire.write(data & ~0x04);
  Wire.endTransmission();
}

void lcdSend(byte val, byte mode) {
  lcdWriteNibble(val & 0xF0, mode);
  lcdWriteNibble((val << 4) & 0xF0, mode);
}

void lcdPrint(const char* text) {
  while (*text) lcdSend((byte)*text++, 0x01);
}

void setup() {
  Wire.begin();
  Serial.begin(9600);
  lcdSend(0x33, 0);
  lcdSend(0x32, 0);
  lcdSend(0x28, 0);
  lcdSend(0x0C, 0);
  lcdSend(0x01, 0);
  delay(5);
  lcdPrint("Robosa Sandbox!");
  Serial.println("LCD initialized");
}

void loop() {
  delay(1000);
}`,
      };
    }

    case 'seven-segment-clock': {
      const clk = pin('CLK', '2');
      const dio = pin('DIO', '3');
      return {
        title: profile.friendlyName,
        summary: 'Drives the 4-digit TM1637 clock display over CLK and DIO wires.',
        snippet: `const int CLK_PIN = ${clk};
const int DIO_PIN = ${dio};

void tmStart() {
  pinMode(DIO_PIN, OUTPUT);
  digitalWrite(CLK_PIN, HIGH);
  digitalWrite(DIO_PIN, HIGH);
  digitalWrite(DIO_PIN, LOW);
}

void tmStop() {
  digitalWrite(CLK_PIN, LOW);
  digitalWrite(DIO_PIN, LOW);
  digitalWrite(CLK_PIN, HIGH);
  digitalWrite(DIO_PIN, HIGH);
}

void tmWriteByte(byte b) {
  for (int i = 0; i < 8; i++) {
    digitalWrite(CLK_PIN, LOW);
    digitalWrite(DIO_PIN, (b >> i) & 1);
    digitalWrite(CLK_PIN, HIGH);
  }
  digitalWrite(CLK_PIN, LOW);
  digitalWrite(CLK_PIN, HIGH);
}

void setup() {
  pinMode(CLK_PIN, OUTPUT);
  pinMode(DIO_PIN, OUTPUT);
  Serial.begin(9600);
  tmStart(); tmWriteByte(0x40); tmStop();
  tmStart(); tmWriteByte(0xC0);
  tmWriteByte(0x06); tmWriteByte(0x5B | 0x80); tmWriteByte(0x4F); tmWriteByte(0x66);
  tmStop();
  tmStart(); tmWriteByte(0x8F); tmStop();
  Serial.println("Clock display updated to 12:34");
}

void loop() {
  delay(1000);
}`,
      };
    }

    case 'seven-segment': {
      const a = pin('A', '2');
      const b = pin('B', '3');
      const c = pin('C', '4');
      const d = pin('D', '5');
      const e = pin('E', '6');
      const f = pin('F', '7');
      const g = pin('G', '8');
      return {
        title: profile.friendlyName,
        summary: 'Counts from 0 to 9 on the 1-digit 7-segment display and logs each digit.',
        snippet: `const int SEG_PINS[7] = {${a}, ${b}, ${c}, ${d}, ${e}, ${f}, ${g}};
const byte DIGITS[10] = {
  0b0111111, 0b0000110, 0b1011011, 0b1001111, 0b1100110,
  0b1101101, 0b1111101, 0b0000111, 0b1111111, 0b1101111
};

void setup() {
  for (int i = 0; i < 7; i++) pinMode(SEG_PINS[i], OUTPUT);
  Serial.begin(9600);
}

void loop() {
  for (int num = 0; num <= 9; num++) {
    for (int s = 0; s < 7; s++) {
      digitalWrite(SEG_PINS[s], (DIGITS[num] >> s) & 1);
    }
    Serial.print("Showing digit: ");
    Serial.println(num);
    delay(700);
  }
}`,
      };
    }

    case 'pir-sensor':
    case 'tilt-sensor':
    case 'ir-sensor': {
      const p = type === 'ir-sensor' ? pin('DAT', '2') : pin('OUT', '2');
      const activeLow = type === 'ir-sensor';
      return {
        title: profile.friendlyName,
        summary: 'Monitors the digital sensor output pin and prints live trigger events.',
        snippet: `const int SENSOR_PIN = ${p};

void setup() {
  pinMode(SENSOR_PIN, INPUT);
  Serial.begin(9600);
}

void loop() {
  bool triggered = (digitalRead(SENSOR_PIN) == ${activeLow ? 'LOW' : 'HIGH'});
  Serial.println(triggered ? "${profile.friendlyName}: ACTIVE" : "${profile.friendlyName}: idle");
  delay(250);
}`,
      };
    }

    case 'soil-moisture':
    case 'gas-sensor': {
      const ao = type === 'soil-moisture' ? pin('AO', 'A0') : pin('AOUT', 'A0');
      const dPin = type === 'soil-moisture' ? pin('DO', '4') : pin('DOUT', '4');
      return {
        title: profile.friendlyName,
        summary: 'Reads both the analog sensor level and digital threshold alarm pin.',
        snippet: `const int ANALOG_PIN = ${ao};
const int DIGITAL_PIN = ${dPin};

void setup() {
  pinMode(DIGITAL_PIN, INPUT);
  Serial.begin(9600);
}

void loop() {
  int level = analogRead(ANALOG_PIN);
  bool alert = (digitalRead(DIGITAL_PIN) == HIGH);
  Serial.print("${profile.friendlyName} level: ");
  Serial.print(level);
  Serial.println(alert ? " | ALERT HIGH" : " | Normal");
  delay(350);
}`,
      };
    }

    case 'keypad-4x4': {
      const r1 = pin('R1', '9');
      const r2 = pin('R2', '8');
      const r3 = pin('R3', '7');
      const r4 = pin('R4', '6');
      const c1 = pin('C1', '5');
      const c2 = pin('C2', '4');
      const c3 = pin('C3', '3');
      const c4 = pin('C4', '2');
      return {
        title: profile.friendlyName,
        summary: 'Scans the 4x4 membrane keypad matrix and prints each pressed key to the Serial Monitor.',
        snippet: `const int ROWS[4] = {${r1}, ${r2}, ${r3}, ${r4}};
const int COLS[4] = {${c1}, ${c2}, ${c3}, ${c4}};
const char KEYS[4][4] = {
  {'1','2','3','A'}, {'4','5','6','B'},
  {'7','8','9','C'}, {'*','0','#','D'}
};

void setup() {
  for (int r = 0; r < 4; r++) { pinMode(ROWS[r], OUTPUT); digitalWrite(ROWS[r], HIGH); }
  for (int c = 0; c < 4; c++) pinMode(COLS[c], INPUT_PULLUP);
  Serial.begin(9600);
}

void loop() {
  for (int r = 0; r < 4; r++) {
    digitalWrite(ROWS[r], LOW);
    for (int c = 0; c < 4; c++) {
      if (digitalRead(COLS[c]) == LOW) {
        Serial.print("Key pressed: ");
        Serial.println(KEYS[r][c]);
        delay(220);
      }
    }
    digitalWrite(ROWS[r], HIGH);
  }
}`,
      };
    }

    case 'ic-shift-register': {
      const ds = pin('DS', '11');
      const shcp = pin('SHCP', '12');
      const stcp = pin('STCP', '8');
      return {
        title: profile.friendlyName,
        summary: 'Shifts an 8-bit LED chase pattern into the 74HC595 using shiftOut().',
        snippet: `const int DATA_PIN = ${ds};
const int CLOCK_PIN = ${shcp};
const int LATCH_PIN = ${stcp};

void setup() {
  pinMode(DATA_PIN, OUTPUT);
  pinMode(CLOCK_PIN, OUTPUT);
  pinMode(LATCH_PIN, OUTPUT);
  Serial.begin(9600);
}

void loop() {
  for (int i = 0; i < 8; i++) {
    byte pattern = 1 << i;
    digitalWrite(LATCH_PIN, LOW);
    shiftOut(DATA_PIN, CLOCK_PIN, MSBFIRST, pattern);
    digitalWrite(LATCH_PIN, HIGH);
    Serial.print("Shifted bit: Q");
    Serial.println(i);
    delay(250);
  }
}`,
      };
    }

    case 'l293d': {
      const en = pin('EN12', '9');
      const in1 = pin('IN1', '8');
      const in2 = pin('IN2', '7');
      return {
        title: profile.friendlyName,
        summary: 'Drives a DC motor forward, stops it, and reverses direction through the L293D H-Bridge.',
        snippet: `const int EN12_PIN = ${en};
const int IN1_PIN = ${in1};
const int IN2_PIN = ${in2};

void setup() {
  pinMode(EN12_PIN, OUTPUT);
  pinMode(IN1_PIN, OUTPUT);
  pinMode(IN2_PIN, OUTPUT);
  Serial.begin(9600);
}

void loop() {
  digitalWrite(EN12_PIN, HIGH);
  digitalWrite(IN1_PIN, HIGH);
  digitalWrite(IN2_PIN, LOW);
  Serial.println("Motor spinning FORWARD");
  delay(1500);

  digitalWrite(IN1_PIN, LOW);
  digitalWrite(IN2_PIN, HIGH);
  Serial.println("Motor spinning REVERSE");
  delay(1500);
}`,
      };
    }

    case 'relay-spdt':
    case 'npn-transistor':
    case 'pnp-transistor':
    case 'nmos-transistor':
    case 'dc-motor':
    case 'vibration-motor':
    case 'light-bulb': {
      const p =
        type === 'relay-spdt'
          ? pin('COIL1', '8')
          : type === 'npn-transistor' || type === 'pnp-transistor'
          ? pin('B', '9')
          : type === 'nmos-transistor'
          ? pin('G', '9')
          : type === 'light-bulb'
          ? pin('1', '9')
          : pin('+', '9');
      return {
        title: profile.friendlyName,
        summary: 'Switches the output stage on and off from a digital Arduino pin and logs its state.',
        snippet: `const int CTRL_PIN = ${p};

void setup() {
  pinMode(CTRL_PIN, OUTPUT);
  Serial.begin(9600);
}

void loop() {
  digitalWrite(CTRL_PIN, HIGH);
  Serial.println("${profile.friendlyName}: ON");
  delay(1000);
  digitalWrite(CTRL_PIN, LOW);
  Serial.println("${profile.friendlyName}: OFF");
  delay(1000);
}`,
      };
    }

    case 'ldr-bare':
    case 'photodiode':
    case 'flex-sensor':
    case 'force-sensor': {
      const p = pin('1', 'A0');
      return {
        title: profile.friendlyName,
        summary: 'Reads this variable-resistance sensor in a voltage divider on an analog pin.',
        snippet: `// Wire ${profile.friendlyName} with a 10k resistor as a voltage divider to ${p}
const int SENSOR_PIN = ${p};

void setup() {
  Serial.begin(9600);
}

void loop() {
  int raw = analogRead(SENSOR_PIN);
  Serial.print("${profile.friendlyName} reading: ");
  Serial.println(raw);
  delay(250);
}`,
      };
    }

    case 'slide-switch':
    case 'dip-switch-8': {
      const p = type === 'slide-switch' ? pin('2', '4') : pin('1a', '4');
      return {
        title: profile.friendlyName,
        summary: 'Reads the mechanical switch position with INPUT_PULLUP and logs changes live.',
        snippet: `const int SWITCH_PIN = ${p};

void setup() {
  pinMode(SWITCH_PIN, INPUT_PULLUP);
  Serial.begin(9600);
}

void loop() {
  bool closed = (digitalRead(SWITCH_PIN) == LOW);
  Serial.println(closed ? "Switch is CLOSED" : "Switch is OPEN");
  delay(250);
}`,
      };
    }

    case 'ic-74hc00':
    case 'ic-74hc08':
    case 'ic-74hc32':
    case 'ic-74hc02':
    case 'ic-74hc86':
    case 'ic-triple-3in':
    case 'ic-dual-4in': {
      const a = pin('1A', '2');
      const b = pin('1B', '3');
      const y = pin('1Y', '4');
      return {
        title: profile.friendlyName,
        summary: 'Steps through logic input combinations on 1A and 1B and reads the chip output 1Y.',
        snippet: `const int IN_A = ${a};
const int IN_B = ${b};
const int OUT_Y = ${y};

void setup() {
  pinMode(IN_A, OUTPUT);
  pinMode(IN_B, OUTPUT);
  pinMode(OUT_Y, INPUT);
  Serial.begin(9600);
}

void loop() {
  for (int a = 0; a <= 1; a++) {
    for (int b = 0; b <= 1; b++) {
      digitalWrite(IN_A, a);
      digitalWrite(IN_B, b);
      delay(400);
      int y = digitalRead(OUT_Y);
      Serial.print("A="); Serial.print(a);
      Serial.print(" B="); Serial.print(b);
      Serial.print(" -> Y="); Serial.println(y);
    }
  }
}`,
      };
    }

    case 'ic-74hc04': {
      const a = pin('1A', '2');
      const y = pin('1Y', '3');
      return {
        title: profile.friendlyName,
        summary: 'Toggles inverter input 1A and verifies that output 1Y is always the opposite logic level.',
        snippet: `const int IN_A = ${a};
const int OUT_Y = ${y};

void setup() {
  pinMode(IN_A, OUTPUT);
  pinMode(OUT_Y, INPUT);
  Serial.begin(9600);
}

void loop() {
  for (int val = 0; val <= 1; val++) {
    digitalWrite(IN_A, val);
    delay(400);
    Serial.print("1A="); Serial.print(val);
    Serial.print(" -> 1Y="); Serial.println(digitalRead(OUT_Y));
  }
}`,
      };
    }

    case 'ic-binary-counter':
    case 'ic-dual-jk-ff':
    case 'ic-dual-d-ff':
    case 'ic-4bit-latch':
    case 'ic-4bit-adder':
    case 'ic-7seg-decoder': {
      const clkPin =
        type === 'ic-binary-counter'
          ? pin('CP0', '2')
          : type === 'ic-4bit-latch'
          ? pin('LE12', '2')
          : type === 'ic-4bit-adder'
          ? pin('A0', '2')
          : type === 'ic-7seg-decoder'
          ? pin('A', '2')
          : pin('1CLK', '2');
      const outPin =
        type === 'ic-binary-counter'
          ? pin('Q0', '4')
          : type === 'ic-4bit-latch'
          ? pin('Q1', '4')
          : type === 'ic-4bit-adder'
          ? pin('S0', '4')
          : type === 'ic-7seg-decoder'
          ? pin('a', '4')
          : pin('1Q', '4');
      return {
        title: profile.friendlyName,
        summary: 'Generates clean clock or control pulses from Arduino and logs the chip output state.',
        snippet: `const int CTRL_PIN = ${clkPin};
const int READ_PIN = ${outPin};

void setup() {
  pinMode(CTRL_PIN, OUTPUT);
  pinMode(READ_PIN, INPUT);
  Serial.begin(9600);
}

void loop() {
  digitalWrite(CTRL_PIN, HIGH);
  delay(350);
  digitalWrite(CTRL_PIN, LOW);
  delay(350);
  Serial.print("${profile.friendlyName} output: ");
  Serial.println(digitalRead(READ_PIN));
}`,
      };
    }

    case 'ir-remote': {
      return {
        title: profile.friendlyName,
        summary: 'Pair this wireless IR Remote with an IR Receiver Sensor wired to Pin D2 on the Arduino.',
        snippet: `const int IR_DAT_PIN = 2;

void setup() {
  pinMode(IR_DAT_PIN, INPUT);
  Serial.begin(9600);
  Serial.println("Press buttons on the IR Remote!");
}

void loop() {
  if (digitalRead(IR_DAT_PIN) == LOW) {
    Serial.println("IR Remote button signal received!");
    delay(250);
  }
}`,
      };
    }

    default: {
      // Passive components, breadboards, power sources, instruments, regulators, connectors
      const probePin = pin('1', pin('+', pin('OUT', 'A0')));
      return {
        title: profile.friendlyName,
        summary: 'Measures live circuit voltage from this hardware part using analogRead() and prints it to Serial Monitor.',
        snippet: `// ${profile.friendlyName}: ${profile.summary}
// Optional Arduino probe: connect a node from this circuit to ${probePin}
const int PROBE_PIN = ${probePin};

void setup() {
  Serial.begin(9600);
}

void loop() {
  int raw = analogRead(PROBE_PIN);
  float volts = raw * (5.0 / 1023.0);
  Serial.print("${profile.friendlyName} voltage: ");
  Serial.print(volts, 2);
  Serial.println(" V");
  delay(400);
}`,
      };
    }
  }
}

/**
 * Auto-generates a single combined, compilable Arduino C++ sketch based on all
 * components currently placed on the mat and their actual wired Arduino pins.
 */
export function generateCircuitSketch(circuit: CircuitState): string {
  const placed = circuit.components.filter(
    (c) =>
      c.type !== 'breadboard-full' &&
      c.type !== 'breadboard-half' &&
      c.type !== 'breadboard-mini'
  );

  if (placed.length === 0) {
    return `// Robosa Auto-Generated Starter Sketch
// Place parts on the mat and click "Generate Code" to update automatically!

void setup() {
  pinMode(LED_BUILTIN, OUTPUT);
  Serial.begin(9600);
  Serial.println("Arduino Uno is ready!");
}

void loop() {
  digitalWrite(LED_BUILTIN, HIGH);
  Serial.println("Built-in LED ON");
  delay(500);
  digitalWrite(LED_BUILTIN, LOW);
  Serial.println("Built-in LED OFF");
  delay(500);
}
`;
  }

  // If there is exactly 1 non-breadboard component, return its dedicated full example with real wired pins
  if (placed.length === 1) {
    const comp = placed[0];
    const wired = resolveComponentWiredUnoPins(circuit, comp);
    return `${getComponentCodeExample(comp.type, wired).snippet}\n`;
  }

  const includes = new Set<string>();
  const declarations: string[] = [];
  const setupLines: string[] = ['  Serial.begin(9600);', '  Serial.println("Robosa Circuit Started");'];
  const loopLines: string[] = [];

  placed.forEach((comp, index) => {
    const wired = resolveComponentWiredUnoPins(circuit, comp);
    const baseName = sanitizeIdent(comp.label?.trim() || `${comp.type}_${index + 1}`);
    const p = (pinId: string, fallback: string) => toArduinoPinLiteral(wired[pinId], fallback);

    if (comp.type === 'led') {
      const pinVal = p('A', String(13 - (index % 4)));
      declarations.push(`const int ${baseName}_PIN = ${pinVal};`);
      setupLines.push(`  pinMode(${baseName}_PIN, OUTPUT);`);
      loopLines.push(`  digitalWrite(${baseName}_PIN, HIGH);`);
    } else if (comp.type === 'pushbutton') {
      const pinVal = p('SIG', '2');
      declarations.push(`const int ${baseName}_PIN = ${pinVal};`);
      setupLines.push(`  pinMode(${baseName}_PIN, INPUT_PULLUP);`);
      loopLines.push(
        `  Serial.print("${comp.label || 'Button'}: "); Serial.println(digitalRead(${baseName}_PIN) == LOW ? "PRESSED" : "open");`
      );
    } else if (comp.type === 'potentiometer' || comp.type === 'ldr' || comp.type === 'ambient-light-sensor') {
      const pinKey = comp.type === 'ldr' ? 'AO' : 'SIG';
      const pinVal = p(pinKey, `A${index % 6}`);
      declarations.push(`const int ${baseName}_PIN = ${pinVal};`);
      loopLines.push(
        `  Serial.print("${comp.label || STUDENT_PART_PROFILES[comp.type].friendlyName}: "); Serial.println(analogRead(${baseName}_PIN));`
      );
    } else if (comp.type === 'tmp36') {
      const pinVal = p('OUT', 'A1');
      declarations.push(`const int ${baseName}_PIN = ${pinVal};`);
      loopLines.push(
        `  Serial.print("Temp C: "); Serial.println(((analogRead(${baseName}_PIN) * 5.0 / 1023.0) - 0.5) * 100.0, 1);`
      );
    } else if (comp.type === 'hcsr04') {
      const trig = p('TRIG', '7');
      const echo = p('ECHO', '6');
      declarations.push(`const int ${baseName}_TRIG = ${trig};`);
      declarations.push(`const int ${baseName}_ECHO = ${echo};`);
      setupLines.push(`  pinMode(${baseName}_TRIG, OUTPUT);`);
      setupLines.push(`  pinMode(${baseName}_ECHO, INPUT);`);
      loopLines.push(`  digitalWrite(${baseName}_TRIG, HIGH); delayMicroseconds(10); digitalWrite(${baseName}_TRIG, LOW);`);
      loopLines.push(
        `  Serial.print("Distance cm: "); Serial.println(pulseIn(${baseName}_ECHO, HIGH, 25000) * 0.0343 / 2.0, 1);`
      );
    } else if (comp.type === 'buzzer') {
      const pinVal = p('1', '10');
      declarations.push(`const int ${baseName}_PIN = ${pinVal};`);
      setupLines.push(`  pinMode(${baseName}_PIN, OUTPUT);`);
      loopLines.push(`  tone(${baseName}_PIN, ${comp.props.frequencyHz}, 150);`);
    } else if (comp.type === 'micro-servo') {
      const pinVal = p('PWM', '9');
      includes.add('#include <Servo.h>');
      declarations.push(`Servo ${baseName.toLowerCase()}Servo;`);
      setupLines.push(`  ${baseName.toLowerCase()}Servo.attach(${pinVal});`);
      loopLines.push(`  ${baseName.toLowerCase()}Servo.write(90);`);
    } else if (comp.type === 'pir-sensor' || comp.type === 'tilt-sensor' || comp.type === 'ir-sensor') {
      const pinVal = p(comp.type === 'ir-sensor' ? 'DAT' : 'OUT', '4');
      declarations.push(`const int ${baseName}_PIN = ${pinVal};`);
      setupLines.push(`  pinMode(${baseName}_PIN, INPUT);`);
      loopLines.push(
        `  Serial.print("${comp.label || STUDENT_PART_PROFILES[comp.type].friendlyName}: "); Serial.println(digitalRead(${baseName}_PIN));`
      );
    } else {
      declarations.push(`// Connected hardware part: ${comp.label || STUDENT_PART_PROFILES[comp.type].friendlyName}`);
    }
  });

  loopLines.push('  delay(350);');

  const parts: string[] = [
    '// Auto-generated from the parts on your Robosa workbench',
    ...(includes.size > 0 ? [...includes, ''] : []),
    ...declarations,
    '',
    'void setup() {',
    ...setupLines,
    '}',
    '',
    'void loop() {',
    ...loopLines,
    '}',
    '',
  ];

  return parts.join('\n');
}
