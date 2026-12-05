/**
 * Robosa 2D Arduino Sandbox — Student-Friendly Copy & Coaching Helpers
 *
 * Provides warm, clear, full-sentence explanations tailored for junior school
 * students (zero two-word sentences, zero middle dots, zero raw MCU jargon).
 */

import type { ComponentType, SandboxComponent, ValidationIssue } from './types';

export interface StudentPartProfile {
  friendlyName: string;
  summary: string;
  wiringTip: string;
}

export const STUDENT_PART_PROFILES: Readonly<Record<ComponentType, StudentPartProfile>> = {
  resistor: {
    friendlyName: 'Color-Band Resistor',
    summary: 'Slows down electrical current so delicate parts like LEDs stay safe and bright.',
    wiringTip: 'Place a 220 ohm resistor in line between an Arduino pin and the Plus leg of an LED.',
  },
  capacitor: {
    friendlyName: 'Ceramic Capacitor',
    summary: 'Stores a tiny burst of electrical charge and smooths out quick voltage bumps.',
    wiringTip: 'Wire the two legs across a power rail or pair it with a resistor to build a timer.',
  },
  'polarized-capacitor': {
    friendlyName: 'Polarized Capacitor',
    summary: 'Stores a larger charge like a tiny rechargeable tank, with a Plus side and a Minus stripe.',
    wiringTip: 'Always connect the Plus leg toward higher voltage and the Minus stripe leg toward ground.',
  },
  diode: {
    friendlyName: 'One-Way Diode',
    summary: 'Acts like a one-way door for electricity so current only flows toward the silver stripe.',
    wiringTip: 'Connect the Anode side toward power and the striped Cathode side toward your load.',
  },
  'zener-diode': {
    friendlyName: 'Zener Voltage Diode',
    summary: 'Blocks reverse current until voltage reaches its limit, then holds the voltage steady.',
    wiringTip: 'Wire a resistor in series and point the Zener band toward the positive voltage you want to clamp.',
  },
  inductor: {
    friendlyName: 'Inductor Coil',
    summary: 'A tiny copper wire coil that stores energy in a magnetic field when current flows through it.',
    wiringTip: 'Wire both coil leads in series with a resistor or LED to smooth sudden current changes.',
  },
  'slide-switch': {
    friendlyName: 'Slide Switch',
    summary: 'Flick the lever left or right to route electricity between two different paths.',
    wiringTip: 'Wire the middle Pin 2 to your signal and connect Pin 1 or Pin 3 to ground or power.',
  },
  'dip-switch-8': {
    friendlyName: '8-Switch DIP Bank',
    summary: 'Eight tiny switches in one red block so you can enter 8-bit binary patterns easily.',
    wiringTip: 'Click any switch lever to connect its top pin to its matching bottom pin.',
  },
  fuse: {
    friendlyName: 'Safety Glass Fuse',
    summary: 'Protects your circuit by melting its thin wire if too much current rushes through.',
    wiringTip: 'Place the fuse in series with a battery so a short circuit blows the fuse safely.',
  },
  led: {
    friendlyName: 'Glowing LED',
    summary: 'Shines in bright colors whenever electricity flows from the Plus leg to the Minus leg.',
    wiringTip: 'Wire the Plus (A) leg to a numbered pin and the Minus (C) leg to GND.',
  },
  pushbutton: {
    friendlyName: 'Push Button',
    summary: 'Closes the switch while you hold it down so your Arduino knows when you press it.',
    wiringTip: 'Wire SIG to a digital pin like D2 and connect GND to any GND socket.',
  },
  potentiometer: {
    friendlyName: 'Twist Dial',
    summary: 'Turn the knob smoothly from 0 to 1023 to dim lights or control sound.',
    wiringTip: 'Connect VCC to 5V, GND to GND, and the middle SIG pin to an A0 through A5 pin.',
  },
  ldr: {
    friendlyName: 'Light Sensor',
    summary: 'Senses how bright or dark the room is so your invention can react to sunlight.',
    wiringTip: 'Connect VCC to 5V, GND to GND, and AO to an analog pin like A0.',
  },
  tmp36: {
    friendlyName: 'Temperature Sensor',
    summary: 'Measures how warm or cool the air is in degrees Celsius.',
    wiringTip: 'Connect VCC to 5V, GND to GND, and OUT to an analog pin like A1.',
  },
  hcsr04: {
    friendlyName: 'Distance Sonar',
    summary: 'Sends out tiny sound waves to measure how many centimeters away an object is.',
    wiringTip: 'Connect VCC to 5V, GND to GND, and wire TRIG and ECHO to two digital pins.',
  },
  buzzer: {
    friendlyName: 'Piezo Buzzer',
    summary: 'Plays musical notes, beeps, and alarms when your code sends sound waves to it.',
    wiringTip: 'Wire Pin 1 to a digital pin like D10 and wire Pin 2 to GND.',
  },
  'breadboard-full': {
    friendlyName: 'Full Breadboard',
    summary: 'A big board with 830 holes where you can plug in parts without any soldering.',
    wiringTip: 'Drop parts onto the holes and they click into place, so every hole in a glowing column shares the same signal.',
  },
  'breadboard-half': {
    friendlyName: 'Small Breadboard',
    summary: 'A handy half-size board with 400 holes and power rails along both edges.',
    wiringTip: 'Run a wire from Arduino 5V to the red rail and from GND to the blue rail to power your whole board.',
  },
  'breadboard-mini': {
    friendlyName: 'Mini Breadboard',
    summary: 'A tiny 170 hole board that is perfect for small circuits with just a few parts.',
    wiringTip: 'Place a part across the middle gap so each leg lands in its own column of holes.',
  },
  'header-8pin': {
    friendlyName: '8-Pin Header',
    summary: 'A strip of eight metal pins that lets you plug wires and modules in neatly.',
    wiringTip: 'Push the header into a breadboard row so each pin gets its own column of holes.',
  },
  'usb-standard-a': {
    friendlyName: 'USB Power Plug',
    summary: 'A USB Type A connector that brings 5 volts of power into your circuit.',
    wiringTip: 'Wire VBUS to the red rail and GND to the blue rail of your breadboard for easy power.',
  },
  'battery-9v': {
    friendlyName: '9V Battery',
    summary: 'A strong 9 volt rectangular battery for powering standalone circuits without an Arduino.',
    wiringTip: 'Always add a 330 ohm or 1000 ohm resistor when wiring an LED to a 9V battery.',
  },
  'battery-aa': {
    friendlyName: '1.5V AA Battery',
    summary: 'A classic 1.5 volt battery that you can stack up to four cells in the settings panel.',
    wiringTip: 'Pick two or three AA cells in settings to reach 3V or 4.5V for lighting an LED.',
  },
  'battery-coin-3v': {
    friendlyName: '3V Coin Cell',
    summary: 'A slim 3 volt button battery that can light up red, yellow, or green LEDs directly.',
    wiringTip: 'Connect the Plus pin to an LED Plus leg and the Minus pin to the Minus leg.',
  },
  'solar-cell': {
    friendlyName: 'Solar Cell Panel',
    summary: 'Turns bright sunlight into clean electricity that rises as you slide the sun higher.',
    wiringTip: 'Slide the sunlight bar while running to watch your LED brighten and dim with the sun.',
  },
  'battery-potato': {
    friendlyName: 'Potato Battery',
    summary: 'A real science-fair galvanic cell using copper and zinc to produce about 0.85 volts.',
    wiringTip: 'Wire three or four potato batteries in series to add their voltages and glow an LED.',
  },
  'battery-lemon': {
    friendlyName: 'Lemon Battery',
    summary: 'A tangy citrus battery that generates about 0.95 volts between its copper and zinc nails.',
    wiringTip: 'Chain three lemon batteries from Plus to Minus to build enough voltage for a glowing LED.',
  },
  multimeter: {
    friendlyName: 'Digital Multimeter',
    summary: 'Measures live voltage, current, resistance, and wire continuity right on your circuit.',
    wiringTip: 'Touch the Red Plus probe and Black COM probe across any part to read its live value.',
  },
  'bench-power-supply': {
    friendlyName: 'Bench Power Supply',
    summary: 'A lab power box that lets you dial in any voltage from 0 to 30 volts with safe current limiting.',
    wiringTip: 'Wire the red Plus post and black Minus post to your breadboard rails and turn the dial live.',
  },
  oscilloscope: {
    friendlyName: 'Mini Oscilloscope',
    summary: 'Draws a live moving graph of voltage over time so you can watch signals and charging curves.',
    wiringTip: 'Connect CH1 to the wire you want to watch and connect GND to your circuit ground.',
  },
  'npn-transistor': {
    friendlyName: 'NPN Transistor',
    summary: 'Uses a tiny signal on its middle Base leg to switch a much bigger current between Collector and Emitter.',
    wiringTip: 'Connect Emitter to GND, feed Base through a 1k resistor, and put your LED above Collector.',
  },
  'pnp-transistor': {
    friendlyName: 'PNP Transistor',
    summary: 'A high-side electronic switch that turns ON whenever you pull its middle Base leg down toward ground.',
    wiringTip: 'Connect Emitter to positive power, pull Base low through a resistor, and wire Collector to your load.',
  },
  'nmos-transistor': {
    friendlyName: 'N-Channel MOSFET',
    summary: 'A super-efficient voltage switch that turns ON with almost zero current whenever Gate rises above its threshold.',
    wiringTip: 'Wire Source to GND, connect Gate to a switch or Arduino pin, and wire your load above Drain.',
  },
  'relay-spdt': {
    friendlyName: 'SPDT Power Relay',
    summary: 'Uses an electromagnet coil to click a mechanical switch between Normally Closed and Normally Open.',
    wiringTip: 'Power COIL1 and COIL2 with 5 volts to hear and see COM flip over to the NO contact.',
  },
  'regulator-5v': {
    friendlyName: '5V Regulator (7805)',
    summary: 'Turns a higher battery voltage like 9V or 12V into a rock-steady 5.0 volts for safe circuits.',
    wiringTip: 'Connect a 9V battery to IN and GND, then measure a steady 5.0 volts coming out of OUT.',
  },
  'regulator-3v3': {
    friendlyName: '3.3V Regulator',
    summary: 'Steps down 5V or 9V power to a smooth 3.3 volts for delicate modern chips and sensors.',
    wiringTip: 'Connect power to IN, wire GND to ground, and tap steady 3.3 volts from the middle OUT leg.',
  },
  l293d: {
    friendlyName: 'L293D Motor Driver',
    summary: 'A dual H-bridge chip that lets you spin motors forward or backward using tiny logic signals.',
    wiringTip: 'Power VCC1 with 5V, VCC2 with motor power, pull EN12 high, and toggle IN1 and IN2 to flip direction.',
  },
  'ldr-bare': {
    friendlyName: 'Photoresistor (2-Leg)',
    summary: 'A tiny light-sensitive resistor whose resistance drops smoothly whenever bright light shines on it.',
    wiringTip: 'Pair it with a 10k resistor to build your own voltage divider for reading room brightness.',
  },
  photodiode: {
    friendlyName: 'Photodiode',
    summary: 'A fast light-detecting diode that conducts more current whenever bright light hits its lens.',
    wiringTip: 'Wire a resistor in series and slide the light level up to watch current respond instantly.',
  },
  'ambient-light-sensor': {
    friendlyName: 'Ambient Light Sensor',
    summary: 'A compact breakout board that outputs a smooth voltage matching how bright the room is.',
    wiringTip: 'Connect VCC to 5V, GND to GND, and SIG to an analog pin like A0.',
  },
  'flex-sensor': {
    friendlyName: 'Flex Bend Sensor',
    summary: 'A bendable strip whose electrical resistance rises smoothly as you flex it up to 90 degrees.',
    wiringTip: 'Build a voltage divider with a 10k resistor to measure bending in a robot glove.',
  },
  'force-sensor': {
    friendlyName: 'Force Pressure Sensor',
    summary: 'Senses how hard you press on its round pad by lowering its resistance when squeezed.',
    wiringTip: 'Wire it in series with a 10k resistor or LED to react when someone presses the pad.',
  },
  'ir-sensor': {
    friendlyName: 'IR Receiver (38 kHz)',
    summary: 'Listens for invisible infrared light pulses from a remote control and sends signals on DAT.',
    wiringTip: 'Connect VCC to 5V, GND to GND, and wire DAT to a digital pin like D11.',
  },
  'pir-sensor': {
    friendlyName: 'PIR Motion Sensor',
    summary: 'Detects warm movement across the room and switches its OUT pin HIGH like a security alarm.',
    wiringTip: 'Connect VCC to 5V, GND to GND, and wire OUT to a digital pin like D2.',
  },
  'soil-moisture': {
    friendlyName: 'Soil Moisture Sensor',
    summary: 'Checks whether plant soil is dry or wet so you can build an automatic plant watering helper.',
    wiringTip: 'Connect VCC to 5V, GND to GND, and read moisture from AO or the DO switch pin.',
  },
  'gas-sensor': {
    friendlyName: 'Gas & Smoke Sensor',
    summary: 'Detects smoke and gas levels in the air so your Arduino can sound an early safety alarm.',
    wiringTip: 'Connect VCC to 5V, GND to GND, and wire AOUT to A0 or DOUT to a digital pin.',
  },
  'tilt-sensor': {
    friendlyName: 'Tilt Sensor',
    summary: 'Uses a tiny rolling metal ball inside to tell your circuit whenever the board gets tilted.',
    wiringTip: 'Connect VCC to 5V, GND to GND, and wire OUT to a digital pin to detect tipping.',
  },
  'keypad-4x4': {
    friendlyName: 'Keypad 4x4',
    summary: 'Sixteen clickable keys arranged in four rows and four columns for building secret door locks.',
    wiringTip: 'Connect rows R1 through R4 and columns C1 through C4 to eight Arduino digital pins.',
  },
  'rgb-led': {
    friendlyName: 'RGB Color LED',
    summary: 'Combines red, green, and blue lights inside one bulb so you can mix any rainbow color.',
    wiringTip: 'Connect COM to GND and wire R, G, and B to PWM pins like D9, D10, and D11.',
  },
  'light-bulb': {
    friendlyName: 'Light Bulb',
    summary: 'A classic glass filament lamp that glows warmer and brighter as more electrical power flows through.',
    wiringTip: 'Connect the two bulb leads across a battery or bench power supply to light it up.',
  },
  'vibration-motor': {
    friendlyName: 'Vibration Motor',
    summary: 'A tiny flat coin motor that buzzes and shakes like a game controller when powered.',
    wiringTip: 'Connect the Plus and Minus leads to a 3V battery or transistor switch to feel it buzz.',
  },
  'dc-motor': {
    friendlyName: 'Hobby DC Motor',
    summary: 'Spins clockwise or backward depending on wire polarity and shows its live speed in RPM.',
    wiringTip: 'Wire the motor to a battery or L293D H-Bridge driver to spin it forward and backward.',
  },
  'micro-servo': {
    friendlyName: 'Micro Servo (SG90)',
    summary: 'Rotates its white arm to any exact angle between 0 and 180 degrees from your Arduino code.',
    wiringTip: 'Connect V+ to 5V, GND to GND, and the orange PWM wire to Pin D9.',
  },
  'ir-remote': {
    friendlyName: 'IR Remote Control',
    summary: 'Sends wireless infrared button codes straight to every IR Receiver placed on your workbench.',
    wiringTip: 'Place an IR Receiver on your mat and click remote buttons while running to trigger signals.',
  },
  'seven-segment': {
    friendlyName: '7-Segment Display',
    summary: 'Lights up seven glowing bars to draw any digit from 0 through 9 plus a decimal point.',
    wiringTip: 'Wire COM to GND and power pins A through G to form numbers and letters.',
  },
  'seven-segment-clock': {
    friendlyName: '4-Digit Clock Display',
    summary: 'Shows four big glowing digits with a clock colon using just 4 TM1637 wires or 12 parallel pins.',
    wiringTip: 'Keep the 4-pin TM1637 mode to wire VCC, GND, CLK, and DIO cleanly to your Arduino.',
  },
  'lcd-16x2': {
    friendlyName: 'LCD 16x2 Screen',
    summary: 'Displays two crisp lines of 16 text characters over 4 I2C wires or full 16-pin parallel mode.',
    wiringTip: 'In I2C mode, wire GND to GND, VCC to 5V, SDA to A4, and SCL to A5.',
  },
  'ic-74hc00': {
    friendlyName: '74HC00 Quad NAND Gate',
    summary: 'Four universal 2-input NAND gates whose output turns LOW only when both inputs are HIGH.',
    wiringTip: 'Connect Pin 14 (VCC) to 5V and Pin 7 (GND) to ground before testing gate 1A, 1B, and 1Y.',
  },
  'ic-74hc08': {
    friendlyName: '74HC08 Quad AND Gate',
    summary: 'Four 2-input AND logic gates whose output turns HIGH only when both inputs are HIGH.',
    wiringTip: 'Power VCC and GND first, then feed two switches into 1A and 1B and watch 1Y light an LED.',
  },
  'ic-74hc32': {
    friendlyName: '74HC32 Quad OR Gate',
    summary: 'Four 2-input OR logic gates whose output turns HIGH whenever at least one input is HIGH.',
    wiringTip: 'Wire VCC to 5V and GND to ground, then connect inputs 1A and 1B to test output 1Y.',
  },
  'ic-74hc02': {
    friendlyName: '74HC02 Quad NOR Gate',
    summary: 'Four 2-input NOR logic gates whose output stays HIGH only when both inputs are LOW.',
    wiringTip: 'Notice that Pin 1 is output 1Y on a 74HC02, while Pins 2 and 3 are inputs 1A and 1B.',
  },
  'ic-74hc86': {
    friendlyName: '74HC86 Quad XOR Gate',
    summary: 'Four exclusive-OR gates whose output turns HIGH only when the two inputs are different.',
    wiringTip: 'Use an XOR gate with an AND gate to build your own half-adder circuit on a breadboard.',
  },
  'ic-74hc04': {
    friendlyName: '74HC04 Hex NOT Inverter',
    summary: 'Six fast NOT inverters that flip every HIGH input signal to LOW and every LOW signal to HIGH.',
    wiringTip: 'Power VCC and GND, then send any signal into 1A to get the exact opposite signal on 1Y.',
  },
  'ic-triple-3in': {
    friendlyName: 'Triple 3-Input Gate Chip',
    summary: 'Three 3-input logic gates that you can switch between AND, NAND, OR, and NOR in the inspector.',
    wiringTip: 'Click the chip to pick AND, NAND, OR, or NOR mode, and power VCC on Pin 14 and GND on Pin 7.',
  },
  'ic-dual-4in': {
    friendlyName: 'Dual 4-Input Gate Chip',
    summary: 'Two wide 4-input logic gates that you can switch between AND, NAND, OR, and NOR in the inspector.',
    wiringTip: 'Click the chip to choose its logic operation, then wire four inputs into 1A, 1B, 1C, and 1D.',
  },
  'ic-4bit-latch': {
    friendlyName: '74HC75 4-Bit Latch',
    summary: 'Stores four bits of binary memory and freezes them whenever the enable pins go LOW.',
    wiringTip: 'Hold LE12 or LE34 HIGH to load D1 through D4, then pull them LOW to lock the saved bits.',
  },
  'ic-binary-counter': {
    friendlyName: '74HC93 Binary Counter',
    summary: 'Counts digital clock pulses in binary from 0 up to 15 across four output pins Q0 through Q3.',
    wiringTip: 'Connect a jumper from Q0 to CP1 for full 4-bit counting, and pulse CP0 to count up.',
  },
  'ic-4bit-adder': {
    friendlyName: '74HC283 4-Bit Adder',
    summary: 'Adds two 4-bit binary numbers plus a carry-in bit instantly into four sum pins and carry-out.',
    wiringTip: 'Set number A on A0 through A3 and number B on B0 through B3 to read the sum on S0 through S3.',
  },
  'ic-shift-register': {
    friendlyName: '74HC595 Shift Register',
    summary: 'Turns 3 control wires into 8 parallel outputs so you can drive lots of LEDs easily.',
    wiringTip: 'Send data into DS, pulse SHCP to shift bits in, and pulse STCP to update outputs Q0 through Q7.',
  },
  'ic-7seg-decoder': {
    friendlyName: 'CD4511 7-Segment Decoder',
    summary: 'Converts a 4-bit binary number from 0 to 9 into the seven glowing bars of a 7-segment display.',
    wiringTip: 'Feed a binary count into A, B, C, and D, then wire outputs a through g to a common-cathode display.',
  },
  'ic-dual-jk-ff': {
    friendlyName: '74HC73 Dual J-K Flip-Flop',
    summary: 'Two falling-edge J-K flip-flops that set, reset, hold, or toggle their outputs on every clock pulse.',
    wiringTip: 'Tie both 1J and 1K HIGH to make 1Q toggle back and forth every time 1CLK drops LOW.',
  },
  'ic-dual-d-ff': {
    friendlyName: '74HC74 Dual D Flip-Flop',
    summary: 'Two rising-edge D flip-flops that capture and remember the D input each time the clock rises.',
    wiringTip: 'Wire 1QN back to 1D if you want the flip-flop to divide a clock signal cleanly in half.',
  },
};

export interface FriendlyValidationCard {
  title: string;
  guidance: string;
  severity: 'error' | 'warning';
}

export function formatStudentValidationIssue(
  issue: ValidationIssue,
  components: readonly SandboxComponent[]
): FriendlyValidationCard {
  const targetComp = issue.componentId
    ? components.find((c) => c.id === issue.componentId)
    : undefined;

  const partLabel = targetComp
    ? targetComp.label?.trim() || STUDENT_PART_PROFILES[targetComp.type].friendlyName
    : 'One of your parts';

  switch (issue.code) {
    case 'PIN_CONFLICT':
      return {
        severity: 'error',
        title: `Two signal wires are sharing ${issue.unoPin ?? 'the same pin'}`,
        guidance: `Move one of the wires off ${issue.unoPin ?? 'that socket'} so each signal leg gets its own numbered pin on the Arduino board.`,
      };

    case 'MISSING_GROUND':
      return {
        severity: 'error',
        title: `${partLabel} needs a ground wire`,
        guidance: `Connect pin ${issue.componentPin ?? 'GND'} on ${partLabel} to any GND socket on the Arduino board so electricity can complete the loop.`,
      };

    case 'MISSING_POWER':
      return {
        severity: 'warning',
        title: `${partLabel} is not connected to power yet`,
        guidance: `Connect the VCC pin on ${partLabel} to the 5V or 3.3V socket on the Arduino board so the sensor can turn on.`,
      };

    case 'UART_PIN_IN_USE':
      return {
        severity: 'warning',
        title: `Pin ${issue.unoPin ?? 'D0'} is shared with the Serial Monitor`,
        guidance: `Your code uses Serial.begin(), so moving this wire to Pin D2 or higher keeps your Serial Monitor messages clear.`,
      };
  }
}
