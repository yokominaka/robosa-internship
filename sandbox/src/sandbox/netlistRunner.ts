/**
 * Robosa 2D Arduino Sandbox — Dynamic `avr8js` NetlistRunner
 *
 * Instantiates an ATmega328P (`16 MHz`) virtual MCU from compiled Intel `.hex`
 * firmware and dynamically binds GPIO, PWM/Timer, ADC, HC-SR04 clock-event,
 * and UART peripherals purely by inspecting `CircuitState.components` and
 * `CircuitState.wires` (zero hardcoded pin numbers).
 */

import {
  ADCMuxInputType,
  AVRADC,
  AVRIOPort,
  AVRTimer,
  AVRTWI,
  AVRUSART,
  CPU,
  PinState,
  adcConfig,
  avrInstruction,
  portBConfig,
  portCConfig,
  portDConfig,
  timer0Config,
  timer1Config,
  timer2Config,
  twiConfig,
  usart0Config,
  type ADCMuxInput,
  type GPIOListener,
  type TWIEventHandler,
} from 'avr8js';
import { parseHex } from '../simulator/core/hexParser';
import type { LiveComponentRuntimeState } from './components/WokwiPartRenderer';
import type { UnoLedRuntimeState } from './components/WorkbenchCanvas';
import {
  Hd44780LcdController,
  Tm1637ClockDecoder,
} from './engine/displayDecoders';
import type {
  AnyComponentPinId,
  CircuitState,
  SandboxComponent,
  UnoPinId,
} from './types';
import { UNO_PIN_MAP, type AvrPortName } from './unoPinMap';
import { buildEquipotentialNetlist } from './wireUtils';

const CPU_FREQ_HZ = 16_000_000;
/** ~2.04 ms window (one full 490 Hz Timer1/Timer2 Phase-Correct PWM period at 16 MHz) */
const PWM_WINDOW_CYCLES = 32_640;

/** HC-SR04 timing constants at 16 MHz (16 cycles / µs) */
const HCSR04_MIN_TRIG_CYCLES = 144; // 9 µs
const HCSR04_BURST_DELAY_CYCLES = 4_000; // 250 µs
const HCSR04_CYCLES_PER_CM = 932.96; // 58.31 µs/cm * 16 cycles/µs
const HCSR04_OUT_OF_RANGE_CYCLES = 608_000; // 38 ms

export interface NetlistRunnerSnapshot {
  uno: UnoLedRuntimeState;
  components: Record<string, LiveComponentRuntimeState>;
}

export interface NetlistRunnerCallbacks {
  onSnapshot?: (snapshot: NetlistRunnerSnapshot) => void;
  onSerialLine?: (line: string) => void;
}

interface ResolvedGpioPin {
  unoPin: UnoPinId;
  port: AVRIOPort;
  bit: number;
  adcChannel?: number;
}

interface OutputDutyTracker {
  componentId: string;
  kind: 'led' | 'buzzer';
  port: AVRIOPort;
  bit: number;
  lastCycle: number;
  lastHigh: boolean;
  windowCycles: number;
  highCycles: number;
  edgeCount: number;
  dutyCycle: number;
  activeTone: boolean;
  resonanceHz: number;
  listener: GPIOListener;
}

interface BoundPushbutton {
  componentId: string;
  port: AVRIOPort;
  bit: number;
  pressed: boolean;
  bounceMs: number;
  bounceTimer: number | null;
  listener: GPIOListener;
}

interface BoundHcSr04 {
  componentId: string;
  trigPort: AVRIOPort;
  trigBit: number;
  echoPort: AVRIOPort;
  echoBit: number;
  distanceCm: number;
  powered: boolean;
  lastTrigHigh: boolean;
  trigRiseCycle: number;
  isMeasuring: boolean;
  listener: GPIOListener;
}

interface BoundKeypad4x4 {
  componentId: string;
  rows: Array<ResolvedGpioPin | null>;
  cols: Array<ResolvedGpioPin | null>;
  pressedKeys: Set<string>;
}

interface BoundServo {
  componentId: string;
  pwmPort: AVRIOPort;
  pwmBit: number;
  powered: boolean;
  lastHigh: boolean;
  riseCycle: number;
  angle: number;
}

interface BoundRgbLed {
  componentId: string;
  isAnode: boolean;
  red?: OutputDutyTracker;
  green?: OutputDutyTracker;
  blue?: OutputDutyTracker;
}

interface BoundSevenSegment {
  componentId: string;
  isAnode: boolean;
  pins: Array<ResolvedGpioPin | null>;
}

interface BoundClockDisplay {
  componentId: string;
  pinMode: 'tm1637' | 'parallel';
  decoder: Tm1637ClockDecoder;
  clk?: ResolvedGpioPin | null;
  dio?: ResolvedGpioPin | null;
  digPins?: Array<ResolvedGpioPin | null>;
  segPins?: Array<ResolvedGpioPin | null>;
  parallelValues: number[];
}

interface BoundLcd16x2 {
  componentId: string;
  pinMode: 'i2c' | 'full';
  i2cAddress: number;
  controller: Hd44780LcdController;
  powered: boolean;
  rs?: ResolvedGpioPin | null;
  e?: ResolvedGpioPin | null;
  d4to7?: Array<ResolvedGpioPin | null>;
}

// ─── Web Audio Buzzer Helper (Optional Piezo Feedback) ────────────────────────

class PiezoAudioSynthesizer {
  private ctx: AudioContext | null = null;
  private osc: OscillatorNode | null = null;
  private gain: GainNode | null = null;
  private currentFreq = 0;

  public update(active: boolean, frequencyHz: number): void {
    if (typeof window === 'undefined') return;
    if (!active) {
      this.stop();
      return;
    }

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    try {
      if (!this.ctx) {
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }

      const safeHz = Math.min(8000, Math.max(80, frequencyHz || 2400));
      if (!this.osc || !this.gain) {
        this.osc = this.ctx.createOscillator();
        this.gain = this.ctx.createGain();
        this.osc.type = 'square';
        this.osc.frequency.setValueAtTime(safeHz, this.ctx.currentTime);
        this.gain.gain.setValueAtTime(0.03, this.ctx.currentTime);
        this.osc.connect(this.gain);
        this.gain.connect(this.ctx.destination);
        this.osc.start();
        this.currentFreq = safeHz;
      } else if (Math.abs(this.currentFreq - safeHz) > 15) {
        this.osc.frequency.setValueAtTime(safeHz, this.ctx.currentTime);
        this.currentFreq = safeHz;
      }
    } catch {
      // Ignore autoplay / audio context errors
    }
  }

  public stop(): void {
    if (this.osc) {
      try {
        this.osc.stop();
        this.osc.disconnect();
      } catch {
        // ignore
      }
      this.osc = null;
    }
    if (this.gain) {
      try {
        this.gain.disconnect();
      } catch {
        // ignore
      }
      this.gain = null;
    }
    this.currentFreq = 0;
  }

  public dispose(): void {
    this.stop();
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}

// ─── Dynamic NetlistRunner ────────────────────────────────────────────────────

export class NetlistRunner {
  public readonly cpu: CPU;
  public readonly portB: AVRIOPort;
  public readonly portC: AVRIOPort;
  public readonly portD: AVRIOPort;
  public readonly timer0: AVRTimer;
  public readonly timer1: AVRTimer;
  public readonly timer2: AVRTimer;
  public readonly usart: AVRUSART;
  public readonly adc: AVRADC;
  public readonly twi: AVRTWI;

  private readonly callbacks: NetlistRunnerCallbacks;
  private readonly adcCounts = new Uint16Array(6);

  private readonly outputTrackers: OutputDutyTracker[] = [];
  private readonly pushbuttons = new Map<string, BoundPushbutton>();
  private readonly ultrasonics = new Map<string, BoundHcSr04>();
  private readonly keypads = new Map<string, BoundKeypad4x4>();
  private readonly servos = new Map<string, BoundServo>();
  private readonly rgbLeds = new Map<string, BoundRgbLed>();
  private readonly sevenSegments = new Map<string, BoundSevenSegment>();
  private readonly clockDisplays = new Map<string, BoundClockDisplay>();
  private readonly lcds = new Map<string, BoundLcd16x2>();
  private activeI2cAddress: number | null = null;
  private readonly analogBindings = new Map<
    string,
    {
      component: SandboxComponent;
      supplyV: number;
      adcChannel?: number;
      digitalOut?: ResolvedGpioPin;
    }
  >();

  /** Bits driven actively by external digital peripherals (buttons, HC-SR04 echo, LDR DO) */
  private readonly externallyDrivenPins = new Set<string>();
  private readonly scheduledClockEvents = new Set<() => void>();
  private readonly portListeners: Array<{ port: AVRIOPort; listener: GPIOListener }> = [];
  private readonly circuitPortListeners: Array<{ port: AVRIOPort; listener: GPIOListener }> =
    [];
  private currentCircuit: CircuitState;

  private readonly piezoAudio = new PiezoAudioSynthesizer();

  private running = false;
  private disposed = false;
  private rafId: number | null = null;
  private lastFrameMs = 0;

  private serialBuffer = '';
  private serialFlushTimer: ReturnType<typeof setTimeout> | null = null;
  private serialRxQueue: number[] = [];
  private txGlowUntilMs = 0;
  private rxGlowUntilMs = 0;
  private d13HighCycles = 0;
  private d13WindowCycles = 0;
  private d13LastCycle = 0;
  private d13LastHigh = false;
  private d13Lit = false;

  constructor(hex: string, circuit: CircuitState, callbacks: NetlistRunnerCallbacks = {}) {
    this.callbacks = callbacks;
    this.currentCircuit = circuit;

    const flash = parseHex(hex);
    this.cpu = new CPU(flash);

    this.portB = new AVRIOPort(this.cpu, portBConfig);
    this.portC = new AVRIOPort(this.cpu, portCConfig);
    this.portD = new AVRIOPort(this.cpu, portDConfig);

    this.timer0 = new AVRTimer(this.cpu, timer0Config);
    this.timer1 = new AVRTimer(this.cpu, timer1Config);
    this.timer2 = new AVRTimer(this.cpu, timer2Config);

    this.usart = new AVRUSART(this.cpu, usart0Config, CPU_FREQ_HZ);
    this.adc = new AVRADC(this.cpu, adcConfig);
    this.twi = new AVRTWI(this.cpu, twiConfig, CPU_FREQ_HZ);

    this.setupAdc();
    this.setupUsart();
    this.setupTwi();
    this.setupBuiltInD13Tracker();
    this.bindCircuitNetlist(circuit);
    this.setupInternalPullups();
  }

  private getPort(portName: AvrPortName): AVRIOPort {
    switch (portName) {
      case 'PORTB':
        return this.portB;
      case 'PORTC':
        return this.portC;
      case 'PORTD':
        return this.portD;
    }
  }

  private resolveGpio(unoPin: UnoPinId): ResolvedGpioPin | null {
    const meta = UNO_PIN_MAP[unoPin];
    if (!meta || !meta.avrPort || meta.bit === undefined) {
      return null;
    }
    return {
      unoPin,
      port: this.getPort(meta.avrPort),
      bit: meta.bit,
      adcChannel: meta.adcChannel,
    };
  }

  private registerPortListener(port: AVRIOPort, listener: GPIOListener): void {
    port.addListener(listener);
    this.portListeners.push({ port, listener });
  }

  private registerCircuitPortListener(port: AVRIOPort, listener: GPIOListener): void {
    port.addListener(listener);
    this.circuitPortListeners.push({ port, listener });
  }

  private clearCircuitBindings(): void {
    for (const { port, listener } of this.circuitPortListeners) {
      port.removeListener(listener);
    }
    this.circuitPortListeners.length = 0;

    for (const pb of this.pushbuttons.values()) {
      if (pb.bounceTimer !== null && typeof window !== 'undefined') {
        window.clearTimeout(pb.bounceTimer);
      }
    }
    this.pushbuttons.clear();
    this.ultrasonics.clear();
    this.keypads.clear();
    this.servos.clear();
    this.rgbLeds.clear();
    this.sevenSegments.clear();
    this.clockDisplays.clear();
    this.lcds.clear();
    this.analogBindings.clear();
    this.outputTrackers.length = 0;
    this.externallyDrivenPins.clear();
  }

  private scheduleCycles(cb: () => void, deltaCycles: number): void {
    if (this.disposed) return;
    const wrapped = () => {
      this.scheduledClockEvents.delete(wrapped);
      if (this.disposed) return;
      cb();
    };
    this.scheduledClockEvents.add(wrapped);
    this.cpu.addClockEvent(wrapped, Math.max(1, Math.round(deltaCycles)));
  }

  private setupAdc(): void {
    this.adc.onADCRead = (input: ADCMuxInput) => {
      let counts = 0;
      if (
        input.type === ADCMuxInputType.SingleEnded &&
        input.channel >= 0 &&
        input.channel < this.adcCounts.length
      ) {
        counts = this.adcCounts[input.channel];
      }
      this.scheduleCycles(() => {
        this.adc.completeADCRead(counts);
      }, this.adc.sampleCycles);
    };
  }

  private flushSerialBuffer(): void {
    if (this.serialFlushTimer !== null) {
      clearTimeout(this.serialFlushTimer);
      this.serialFlushTimer = null;
    }
    if (this.serialBuffer.length > 0) {
      const line = this.serialBuffer.replace(/\r$/, '');
      this.serialBuffer = '';
      this.callbacks.onSerialLine?.(line);
    }
  }

  private pumpSerialRxQueue(): void {
    if (this.disposed || this.serialRxQueue.length === 0 || this.usart.rxBusy) {
      return;
    }
    const nextByte = this.serialRxQueue.shift();
    if (nextByte === undefined) return;
    this.rxGlowUntilMs =
      (typeof performance !== 'undefined' ? performance.now() : Date.now()) + 85;
    this.usart.writeByte(nextByte & 0xff);
  }

  /**
   * Sends student-typed Serial Monitor text into the ATmega328P USART RX register
   * so `Serial.available()` and `Serial.read()` work live just like Tinkercad.
   */
  public sendSerialText(text: string): void {
    if (this.disposed || !this.running || text.length === 0) return;
    for (let i = 0; i < text.length; i++) {
      this.serialRxQueue.push(text.charCodeAt(i) & 0xff);
    }
    this.pumpSerialRxQueue();
  }

  private setupUsart(): void {
    this.usart.onRxComplete = () => {
      this.pumpSerialRxQueue();
    };

    this.usart.onByteTransmit = (byte: number) => {
      if (this.disposed) return;
      this.txGlowUntilMs =
        (typeof performance !== 'undefined' ? performance.now() : Date.now()) + 85;
      const ch = String.fromCharCode(byte);
      if (ch === '\n') {
        if (this.serialFlushTimer !== null) {
          clearTimeout(this.serialFlushTimer);
          this.serialFlushTimer = null;
        }
        const line = this.serialBuffer.replace(/\r$/, '');
        this.serialBuffer = '';
        this.callbacks.onSerialLine?.(line);
      } else if (ch !== '\r') {
        this.serialBuffer += ch;
        if (this.serialBuffer.length >= 256) {
          this.flushSerialBuffer();
        } else {
          if (this.serialFlushTimer !== null) {
            clearTimeout(this.serialFlushTimer);
          }
          this.serialFlushTimer = setTimeout(() => {
            if (!this.disposed) {
              this.flushSerialBuffer();
            }
          }, 75);
        }
      }
    };
  }

  private setupTwi(): void {
    const handler: TWIEventHandler = {
      start: () => {
        this.twi.completeStart();
      },
      stop: () => {
        this.activeI2cAddress = null;
        this.twi.completeStop();
      },
      connectToSlave: (addr: number) => {
        const matched = [...this.lcds.values()].some(
          (l) => l.pinMode === 'i2c' && l.powered && l.i2cAddress === addr
        );
        this.activeI2cAddress = matched ? addr : null;
        this.twi.completeConnect(matched);
      },
      writeByte: (value: number) => {
        if (this.activeI2cAddress !== null) {
          for (const lcd of this.lcds.values()) {
            if (lcd.pinMode === 'i2c' && lcd.powered && lcd.i2cAddress === this.activeI2cAddress) {
              lcd.controller.writeI2cBackpackByte(value);
            }
          }
        }
        this.twi.completeWrite(this.activeI2cAddress !== null);
      },
      readByte: () => {
        this.twi.completeRead(0xff);
      },
    };
    this.twi.eventHandler = handler;
  }

  private setupBuiltInD13Tracker(): void {
    this.d13LastHigh = this.portB.pinState(5) === PinState.High;
    const listener: GPIOListener = () => {
      const now = this.cpu.cycles;
      const elapsed = now - this.d13LastCycle;
      if (elapsed > 0) {
        this.accumulateD13(elapsed, this.d13LastHigh);
        this.d13LastCycle = now;
      }
      this.d13LastHigh = this.portB.pinState(5) === PinState.High;
    };
    this.registerPortListener(this.portB, listener);
  }

  private accumulateD13(cycles: number, isHigh: boolean): void {
    let rem = cycles;
    while (rem > 0) {
      const need = PWM_WINDOW_CYCLES - this.d13WindowCycles;
      const step = rem < need ? rem : need;
      this.d13WindowCycles += step;
      if (isHigh) this.d13HighCycles += step;
      rem -= step;
      if (this.d13WindowCycles >= PWM_WINDOW_CYCLES) {
        this.d13Lit = this.d13HighCycles / this.d13WindowCycles > 0.02;
        this.d13WindowCycles = 0;
        this.d13HighCycles = 0;
      }
    }
  }

  private setupInternalPullups(): void {
    const attach = (portName: AvrPortName, port: AVRIOPort) => {
      const listener: GPIOListener = () => {
        for (let bit = 0; bit < 8; bit++) {
          const key = `${portName}:${bit}`;
          if (this.externallyDrivenPins.has(key)) continue;
          if (port.pinState(bit) === PinState.InputPullUp) {
            port.setPin(bit, true);
          }
        }
      };
      this.registerPortListener(port, listener);
    };
    attach('PORTB', this.portB);
    attach('PORTC', this.portC);
    attach('PORTD', this.portD);
  }

  // ─── Dynamic Circuit Binding ────────────────────────────────────────────────

  private bindCircuitNetlist(circuit: CircuitState): void {
    const netlist = buildEquipotentialNetlist(circuit);

    const findSignalUnoPin = (
      compId: string,
      pinId: AnyComponentPinId
    ): UnoPinId | undefined =>
      netlist
        .getReachableUnoPins(compId, pinId)
        .find((u) => !UNO_PIN_MAP[u].isPowerRail);

    const hasGroundReturn = (compId: string, pinId: AnyComponentPinId): boolean =>
      netlist.getReachableUnoPins(compId, pinId).includes('GND');

    const resolveSupplyVoltage = (compId: string): number => {
      if (!hasGroundReturn(compId, 'GND')) return 0;
      const vccPins = netlist.getReachableUnoPins(compId, 'VCC');
      if (vccPins.includes('5V')) return 5.0;
      if (vccPins.includes('3.3V')) return 3.3;
      return 0;
    };

    for (const comp of circuit.components) {
      switch (comp.type) {
        case 'resistor':
        case 'capacitor':
        case 'polarized-capacitor':
        case 'diode':
        case 'zener-diode':
        case 'inductor':
        case 'slide-switch':
        case 'dip-switch-8':
        case 'fuse':
        case 'breadboard-full':
        case 'breadboard-half':
        case 'breadboard-mini':
        case 'header-8pin':
        case 'usb-standard-a':
        case 'battery-9v':
        case 'battery-aa':
        case 'battery-coin-3v':
        case 'solar-cell':
        case 'battery-potato':
        case 'battery-lemon':
        case 'multimeter':
        case 'bench-power-supply':
        case 'oscilloscope':
        case 'npn-transistor':
        case 'pnp-transistor':
        case 'nmos-transistor':
        case 'relay-spdt':
        case 'regulator-5v':
        case 'regulator-3v3':
        case 'l293d':
        case 'ldr-bare':
        case 'photodiode':
        case 'flex-sensor':
        case 'force-sensor':
        case 'light-bulb':
        case 'vibration-motor':
        case 'dc-motor':
        case 'ir-remote':
        case 'ic-74hc00':
        case 'ic-74hc08':
        case 'ic-74hc32':
        case 'ic-74hc02':
        case 'ic-74hc86':
        case 'ic-74hc04':
        case 'ic-triple-3in':
        case 'ic-dual-4in':
        case 'ic-4bit-latch':
        case 'ic-binary-counter':
        case 'ic-4bit-adder':
        case 'ic-shift-register':
        case 'ic-7seg-decoder':
        case 'ic-dual-jk-ff':
        case 'ic-dual-d-ff': {
          // Handled via equipotential netlist continuity and Tier 1 electrical solver
          break;
        }

        case 'rgb-led': {
          const isAnode = comp.props.common === 'anode';
          const comOk = isAnode
            ? netlist.getReachableUnoPins(comp.id, 'COM').includes('5V') ||
              netlist.getReachableUnoPins(comp.id, 'COM').includes('3.3V')
            : hasGroundReturn(comp.id, 'COM');
          if (!comOk) break;
          const makeCh = (pin: 'R' | 'G' | 'B') => {
            const u = findSignalUnoPin(comp.id, pin);
            const g = u ? this.resolveGpio(u) : null;
            return g ? this.bindOutputTracker(`${comp.id}:${pin}`, 'led', g, 0) : undefined;
          };
          this.rgbLeds.set(comp.id, {
            componentId: comp.id,
            isAnode,
            red: makeCh('R'),
            green: makeCh('G'),
            blue: makeCh('B'),
          });
          break;
        }

        case 'micro-servo': {
          const pwmUno = findSignalUnoPin(comp.id, 'PWM');
          const pwmGpio = pwmUno ? this.resolveGpio(pwmUno) : null;
          if (!pwmGpio) break;
          const vPlus = netlist.getReachableUnoPins(comp.id, 'V+');
          const powered =
            hasGroundReturn(comp.id, 'GND') && (vPlus.includes('5V') || vPlus.includes('3.3V'));
          const servo: BoundServo = {
            componentId: comp.id,
            pwmPort: pwmGpio.port,
            pwmBit: pwmGpio.bit,
            powered,
            lastHigh: pwmGpio.port.pinState(pwmGpio.bit) === PinState.High,
            riseCycle: this.cpu.cycles,
            angle: comp.props.angle,
          };
          this.registerCircuitPortListener(pwmGpio.port, () => {
            if (!servo.powered) return;
            const highNow = servo.pwmPort.pinState(servo.pwmBit) === PinState.High;
            if (highNow === servo.lastHigh) return;
            const now = this.cpu.cycles;
            if (highNow) {
              servo.riseCycle = now;
            } else {
              const pulseUs = (now - servo.riseCycle) / 16;
              if (pulseUs >= 400 && pulseUs <= 2600) {
                const clamped = Math.min(2400, Math.max(544, pulseUs));
                servo.angle = Math.round(((clamped - 544) / (2400 - 544)) * 180);
              }
            }
            servo.lastHigh = highNow;
          });
          this.servos.set(comp.id, servo);
          break;
        }

        case 'seven-segment': {
          const isAnode = comp.props.common === 'anode';
          const comOk = isAnode
            ? netlist.getReachableUnoPins(comp.id, 'COM').includes('5V')
            : hasGroundReturn(comp.id, 'COM');
          if (!comOk) break;
          const segPins = (['A', 'B', 'C', 'D', 'E', 'F', 'G', 'DP'] as const).map((p) => {
            const u = findSignalUnoPin(comp.id, p);
            return u ? this.resolveGpio(u) : null;
          });
          this.sevenSegments.set(comp.id, {
            componentId: comp.id,
            isAnode,
            pins: segPins,
          });
          break;
        }

        case 'seven-segment-clock': {
          const decoder = new Tm1637ClockDecoder();
          if (comp.props.pinMode === 'tm1637') {
            const clkUno = findSignalUnoPin(comp.id, 'CLK');
            const dioUno = findSignalUnoPin(comp.id, 'DIO');
            const clk = clkUno ? this.resolveGpio(clkUno) : null;
            const dio = dioUno ? this.resolveGpio(dioUno) : null;
            const bound: BoundClockDisplay = {
              componentId: comp.id,
              pinMode: 'tm1637',
              decoder,
              clk,
              dio,
              parallelValues: new Array(32).fill(0),
            };
            const onEdge = () => {
              if (!clk || !dio) return;
              const clkHigh = clk.port.pinState(clk.bit) !== PinState.Low;
              const dioHigh = dio.port.pinState(dio.bit) !== PinState.Low;
              decoder.updatePins(clkHigh, dioHigh);
            };
            const ports = new Set<AVRIOPort>();
            if (clk) ports.add(clk.port);
            if (dio) ports.add(dio.port);
            for (const p of ports) this.registerCircuitPortListener(p, onEdge);
            this.clockDisplays.set(comp.id, bound);
          } else {
            const digPins = (['DIG1', 'DIG2', 'DIG3', 'DIG4'] as const).map((p) => {
              const u = findSignalUnoPin(comp.id, p);
              return u ? this.resolveGpio(u) : null;
            });
            const segPins = (['A', 'B', 'C', 'D', 'E', 'F', 'G', 'DP'] as const).map((p) => {
              const u = findSignalUnoPin(comp.id, p);
              return u ? this.resolveGpio(u) : null;
            });
            const bound: BoundClockDisplay = {
              componentId: comp.id,
              pinMode: 'parallel',
              decoder,
              digPins,
              segPins,
              parallelValues: new Array(32).fill(0),
            };
            const onMux = () => {
              for (let d = 0; d < 4; d++) {
                const dg = digPins[d];
                if (!dg || dg.port.pinState(dg.bit) !== PinState.Low) continue;
                for (let s = 0; s < 8; s++) {
                  const sg = segPins[s];
                  bound.parallelValues[d * 8 + s] =
                    sg && sg.port.pinState(sg.bit) === PinState.High ? 1 : 0;
                }
              }
            };
            const ports = new Set<AVRIOPort>();
            for (const g of [...digPins, ...segPins]) if (g) ports.add(g.port);
            for (const p of ports) this.registerCircuitPortListener(p, onMux);
            this.clockDisplays.set(comp.id, bound);
          }
          break;
        }

        case 'lcd-16x2': {
          const controller = new Hd44780LcdController();
          if (comp.props.pinMode === 'i2c') {
            const powered =
              hasGroundReturn(comp.id, 'GND') &&
              (netlist.getReachableUnoPins(comp.id, 'VCC').includes('5V') ||
                netlist.getReachableUnoPins(comp.id, 'VCC').includes('3.3V'));
            this.lcds.set(comp.id, {
              componentId: comp.id,
              pinMode: 'i2c',
              i2cAddress: comp.props.i2cAddress,
              controller,
              powered,
            });
          } else {
            const rsUno = findSignalUnoPin(comp.id, 'RS');
            const eUno = findSignalUnoPin(comp.id, 'E');
            const rs = rsUno ? this.resolveGpio(rsUno) : null;
            const e = eUno ? this.resolveGpio(eUno) : null;
            const d4to7 = (['D4', 'D5', 'D6', 'D7'] as const).map((p) => {
              const u = findSignalUnoPin(comp.id, p);
              return u ? this.resolveGpio(u) : null;
            });
            const powered =
              hasGroundReturn(comp.id, 'VSS') &&
              netlist.getReachableUnoPins(comp.id, 'VDD').includes('5V');
            const bound: BoundLcd16x2 = {
              componentId: comp.id,
              pinMode: 'full',
              i2cAddress: comp.props.i2cAddress,
              controller,
              powered,
              rs,
              e,
              d4to7,
            };
            if (e) {
              this.registerCircuitPortListener(e.port, () => {
                if (!bound.powered || !rs) return;
                const rsHigh = rs.port.pinState(rs.bit) === PinState.High;
                const eHigh = e.port.pinState(e.bit) === PinState.High;
                let nib = 0;
                for (let b = 0; b < 4; b++) {
                  const dg = d4to7[b];
                  if (dg && dg.port.pinState(dg.bit) === PinState.High) {
                    nib |= 1 << b;
                  }
                }
                controller.writeParallelState(rsHigh, eHigh, nib);
              });
            }
            this.lcds.set(comp.id, bound);
          }
          break;
        }

        case 'ambient-light-sensor': {
          const supplyV = resolveSupplyVoltage(comp.id);
          const sigUno = findSignalUnoPin(comp.id, 'SIG');
          const sigGpio = sigUno ? this.resolveGpio(sigUno) : null;
          this.analogBindings.set(comp.id, {
            component: comp,
            supplyV,
            adcChannel: sigGpio?.adcChannel,
          });
          this.applyAnalogSensor(comp.id);
          break;
        }

        case 'soil-moisture': {
          const supplyV = resolveSupplyVoltage(comp.id);
          const aoUno = findSignalUnoPin(comp.id, 'AO');
          const doUno = findSignalUnoPin(comp.id, 'DO');
          const aoGpio = aoUno ? this.resolveGpio(aoUno) : null;
          const doGpio = doUno ? this.resolveGpio(doUno) : null;
          if (doUno && doGpio) {
            const doMeta = UNO_PIN_MAP[doUno];
            if (doMeta.avrPort) this.externallyDrivenPins.add(`${doMeta.avrPort}:${doGpio.bit}`);
          }
          this.analogBindings.set(comp.id, {
            component: comp,
            supplyV,
            adcChannel: aoGpio?.adcChannel,
            digitalOut: doGpio ?? undefined,
          });
          this.applyAnalogSensor(comp.id);
          break;
        }

        case 'gas-sensor': {
          const supplyV = resolveSupplyVoltage(comp.id);
          const aoUno = findSignalUnoPin(comp.id, 'AOUT');
          const doUno = findSignalUnoPin(comp.id, 'DOUT');
          const aoGpio = aoUno ? this.resolveGpio(aoUno) : null;
          const doGpio = doUno ? this.resolveGpio(doUno) : null;
          if (doUno && doGpio) {
            const doMeta = UNO_PIN_MAP[doUno];
            if (doMeta.avrPort) this.externallyDrivenPins.add(`${doMeta.avrPort}:${doGpio.bit}`);
          }
          this.analogBindings.set(comp.id, {
            component: comp,
            supplyV,
            adcChannel: aoGpio?.adcChannel,
            digitalOut: doGpio ?? undefined,
          });
          this.applyAnalogSensor(comp.id);
          break;
        }

        case 'pir-sensor':
        case 'tilt-sensor': {
          const supplyV = resolveSupplyVoltage(comp.id);
          const outUno = findSignalUnoPin(comp.id, 'OUT');
          const outGpio = outUno ? this.resolveGpio(outUno) : null;
          if (outUno && outGpio) {
            const meta = UNO_PIN_MAP[outUno];
            if (meta.avrPort) this.externallyDrivenPins.add(`${meta.avrPort}:${outGpio.bit}`);
          }
          this.analogBindings.set(comp.id, {
            component: comp,
            supplyV,
            digitalOut: outGpio ?? undefined,
          });
          this.applyAnalogSensor(comp.id);
          break;
        }

        case 'ir-sensor': {
          const supplyV = resolveSupplyVoltage(comp.id);
          const datUno = findSignalUnoPin(comp.id, 'DAT');
          const datGpio = datUno ? this.resolveGpio(datUno) : null;
          if (datUno && datGpio) {
            const meta = UNO_PIN_MAP[datUno];
            if (meta.avrPort) this.externallyDrivenPins.add(`${meta.avrPort}:${datGpio.bit}`);
          }
          this.analogBindings.set(comp.id, {
            component: comp,
            supplyV,
            digitalOut: datGpio ?? undefined,
          });
          this.applyAnalogSensor(comp.id);
          break;
        }

        case 'keypad-4x4': {
          const rowPins = (['R1', 'R2', 'R3', 'R4'] as const).map((p) => {
            const u = findSignalUnoPin(comp.id, p);
            return u ? this.resolveGpio(u) : null;
          });
          const colPins = (['C1', 'C2', 'C3', 'C4'] as const).map((p) => {
            const u = findSignalUnoPin(comp.id, p);
            return u ? this.resolveGpio(u) : null;
          });
          for (const c of colPins) {
            if (!c) continue;
            const meta = UNO_PIN_MAP[c.unoPin];
            if (meta.avrPort) this.externallyDrivenPins.add(`${meta.avrPort}:${c.bit}`);
            c.port.setPin(c.bit, true);
          }
          const bound: BoundKeypad4x4 = {
            componentId: comp.id,
            rows: rowPins,
            cols: colPins,
            pressedKeys: new Set(),
          };
          const syncMatrix = () => this.syncKeypadMatrix(bound);
          const uniquePorts = new Set<AVRIOPort>();
          for (const r of rowPins) if (r) uniquePorts.add(r.port);
          for (const c of colPins) if (c) uniquePorts.add(c.port);
          for (const port of uniquePorts) {
            this.registerCircuitPortListener(port, syncMatrix);
          }
          this.keypads.set(comp.id, bound);
          break;
        }

        case 'led': {
          const anodeUno = findSignalUnoPin(comp.id, 'A');
          if (!anodeUno || !hasGroundReturn(comp.id, 'C')) break;
          const gpio = this.resolveGpio(anodeUno);
          if (!gpio) break;
          this.bindOutputTracker(comp.id, 'led', gpio, 0);
          break;
        }

        case 'buzzer': {
          const sigUno = findSignalUnoPin(comp.id, '1');
          if (!sigUno || !hasGroundReturn(comp.id, '2')) break;
          const gpio = this.resolveGpio(sigUno);
          if (!gpio) break;
          this.bindOutputTracker(comp.id, 'buzzer', gpio, comp.props.frequencyHz);
          break;
        }

        case 'pushbutton': {
          const sigUno = findSignalUnoPin(comp.id, 'SIG');
          if (!sigUno || !hasGroundReturn(comp.id, 'GND')) break;
          const gpio = this.resolveGpio(sigUno);
          if (!gpio) break;
          const meta = UNO_PIN_MAP[sigUno];
          if (meta.avrPort) {
            this.externallyDrivenPins.add(`${meta.avrPort}:${gpio.bit}`);
          }

          gpio.port.setPin(gpio.bit, true);
          const entry: BoundPushbutton = {
            componentId: comp.id,
            port: gpio.port,
            bit: gpio.bit,
            pressed: false,
            bounceMs: comp.props.bounceMs,
            bounceTimer: null,
            listener: () => {
              gpio.port.setPin(gpio.bit, !entry.pressed);
            },
          };
          this.registerCircuitPortListener(gpio.port, entry.listener);
          this.pushbuttons.set(comp.id, entry);
          break;
        }

        case 'potentiometer': {
          const supplyV = resolveSupplyVoltage(comp.id);
          const sigUno = findSignalUnoPin(comp.id, 'SIG');
          const gpio = sigUno ? this.resolveGpio(sigUno) : null;
          this.analogBindings.set(comp.id, {
            component: comp,
            supplyV,
            adcChannel: gpio?.adcChannel,
            digitalOut: gpio ?? undefined,
          });
          this.applyAnalogSensor(comp.id);
          break;
        }

        case 'ldr': {
          const supplyV = resolveSupplyVoltage(comp.id);
          const aoUno = findSignalUnoPin(comp.id, 'AO');
          const doUno = findSignalUnoPin(comp.id, 'DO');
          const aoGpio = aoUno ? this.resolveGpio(aoUno) : null;
          const doGpio = doUno ? this.resolveGpio(doUno) : null;
          if (doUno && doGpio) {
            const doMeta = UNO_PIN_MAP[doUno];
            if (doMeta.avrPort) {
              this.externallyDrivenPins.add(`${doMeta.avrPort}:${doGpio.bit}`);
            }
          }
          this.analogBindings.set(comp.id, {
            component: comp,
            supplyV,
            adcChannel: aoGpio?.adcChannel,
            digitalOut: doGpio ?? undefined,
          });
          this.applyAnalogSensor(comp.id);
          break;
        }

        case 'tmp36': {
          const supplyV = resolveSupplyVoltage(comp.id);
          const outUno = findSignalUnoPin(comp.id, 'OUT');
          const outGpio = outUno ? this.resolveGpio(outUno) : null;
          this.analogBindings.set(comp.id, {
            component: comp,
            supplyV,
            adcChannel: outGpio?.adcChannel,
          });
          this.applyAnalogSensor(comp.id);
          break;
        }

        case 'hcsr04': {
          const supplyV = resolveSupplyVoltage(comp.id);
          const trigUno = findSignalUnoPin(comp.id, 'TRIG');
          const echoUno = findSignalUnoPin(comp.id, 'ECHO');
          if (!trigUno || !echoUno) break;
          const trigGpio = this.resolveGpio(trigUno);
          const echoGpio = this.resolveGpio(echoUno);
          if (!trigGpio || !echoGpio) break;

          const echoMeta = UNO_PIN_MAP[echoUno];
          if (echoMeta.avrPort) {
            this.externallyDrivenPins.add(`${echoMeta.avrPort}:${echoGpio.bit}`);
          }
          echoGpio.port.setPin(echoGpio.bit, false);

          const sensor: BoundHcSr04 = {
            componentId: comp.id,
            trigPort: trigGpio.port,
            trigBit: trigGpio.bit,
            echoPort: echoGpio.port,
            echoBit: echoGpio.bit,
            distanceCm: comp.props.distanceCm,
            powered: supplyV > 0,
            lastTrigHigh: trigGpio.port.pinState(trigGpio.bit) === PinState.High,
            trigRiseCycle: 0,
            isMeasuring: false,
            listener: () => {
              this.handleHcSr04Trigger(sensor);
            },
          };
          this.registerCircuitPortListener(trigGpio.port, sensor.listener);
          this.ultrasonics.set(comp.id, sensor);
          break;
        }
      }
    }
  }

  private bindOutputTracker(
    componentId: string,
    kind: 'led' | 'buzzer',
    gpio: ResolvedGpioPin,
    resonanceHz: number
  ): OutputDutyTracker {
    const tracker: OutputDutyTracker = {
      componentId,
      kind,
      port: gpio.port,
      bit: gpio.bit,
      lastCycle: this.cpu.cycles,
      lastHigh: gpio.port.pinState(gpio.bit) === PinState.High,
      windowCycles: 0,
      highCycles: 0,
      edgeCount: 0,
      dutyCycle: 0,
      activeTone: false,
      resonanceHz,
      listener: () => {
        const now = this.cpu.cycles;
        const elapsed = now - tracker.lastCycle;
        if (elapsed > 0) {
          this.accumulateOutput(tracker, elapsed, tracker.lastHigh);
          tracker.lastCycle = now;
        }
        const nextHigh = tracker.port.pinState(tracker.bit) === PinState.High;
        if (nextHigh !== tracker.lastHigh) {
          tracker.edgeCount++;
          tracker.lastHigh = nextHigh;
        }
      },
    };
    this.registerCircuitPortListener(gpio.port, tracker.listener);
    this.outputTrackers.push(tracker);
    return tracker;
  }

  private accumulateOutput(
    tracker: OutputDutyTracker,
    cycles: number,
    isHigh: boolean
  ): void {
    let rem = cycles;
    while (rem > 0) {
      const needed = PWM_WINDOW_CYCLES - tracker.windowCycles;
      const step = rem < needed ? rem : needed;
      tracker.windowCycles += step;
      if (isHigh) {
        tracker.highCycles += step;
      }
      rem -= step;

      if (tracker.windowCycles >= PWM_WINDOW_CYCLES) {
        tracker.dutyCycle = Math.min(
          1,
          Math.max(0, tracker.highCycles / tracker.windowCycles)
        );
        tracker.activeTone = tracker.edgeCount >= 2 || tracker.dutyCycle > 0.03;
        if (tracker.kind === 'buzzer' && tracker.edgeCount >= 2) {
          const windowSec = PWM_WINDOW_CYCLES / CPU_FREQ_HZ;
          tracker.resonanceHz = Math.round(tracker.edgeCount / 2 / windowSec);
        }
        tracker.windowCycles = 0;
        tracker.highCycles = 0;
        tracker.edgeCount = 0;
      }
    }
  }

  private applyAnalogSensor(componentId: string): void {
    const binding = this.analogBindings.get(componentId);
    if (!binding) return;
    const { component, supplyV, adcChannel, digitalOut } = binding;

    if (supplyV <= 0) {
      if (adcChannel !== undefined) {
        this.adcCounts[adcChannel] = 0;
        this.adc.channelValues[adcChannel] = 0;
      }
      if (digitalOut) {
        digitalOut.port.setPin(digitalOut.bit, false);
      }
      return;
    }

    let volts = 0;
    switch (component.type) {
      case 'potentiometer': {
        const ratio = Math.min(1, Math.max(0, component.props.value / 1023));
        volts = ratio * supplyV;
        break;
      }
      case 'ldr': {
        const ratio = Math.min(1, Math.max(0, component.props.rawAdc / 1023));
        volts = ratio * supplyV;
        if (digitalOut) {
          digitalOut.port.setPin(digitalOut.bit, component.props.rawAdc >= 512);
        }
        break;
      }
      case 'tmp36': {
        volts = Math.min(
          supplyV,
          Math.max(0, 0.5 + 0.01 * component.props.celsius)
        );
        break;
      }
      case 'ambient-light-sensor': {
        volts = (component.props.lightPct / 100) * supplyV;
        break;
      }
      case 'soil-moisture': {
        volts = (component.props.moisturePct / 100) * supplyV;
        if (digitalOut) {
          digitalOut.port.setPin(digitalOut.bit, component.props.moisturePct >= 50);
        }
        break;
      }
      case 'gas-sensor': {
        volts = Math.min(1, component.props.gasPpm / 1000) * supplyV;
        if (digitalOut) {
          digitalOut.port.setPin(digitalOut.bit, component.props.gasPpm >= 350);
        }
        break;
      }
      case 'pir-sensor': {
        if (digitalOut) {
          digitalOut.port.setPin(digitalOut.bit, component.props.motionDetected);
        }
        break;
      }
      case 'tilt-sensor': {
        if (digitalOut) {
          digitalOut.port.setPin(digitalOut.bit, component.props.tilted);
        }
        break;
      }
      case 'ir-sensor': {
        if (digitalOut) {
          digitalOut.port.setPin(digitalOut.bit, !component.props.signalActive);
        }
        break;
      }
      default:
        break;
    }

    if (adcChannel !== undefined && adcChannel >= 0 && adcChannel < 6) {
      const counts = Math.min(1023, Math.max(0, Math.round((volts / 5.0) * 1023)));
      this.adcCounts[adcChannel] = counts;
      this.adc.channelValues[adcChannel] = volts;
    }
  }

  private handleHcSr04Trigger(sensor: BoundHcSr04): void {
    if (this.disposed || !sensor.powered) return;

    const nowCycles = this.cpu.cycles;
    const isHigh = sensor.trigPort.pinState(sensor.trigBit) === PinState.High;
    if (isHigh === sensor.lastTrigHigh) return;

    if (isHigh) {
      sensor.lastTrigHigh = true;
      sensor.trigRiseCycle = nowCycles;
      return;
    }

    sensor.lastTrigHigh = false;
    const widthCycles = nowCycles - sensor.trigRiseCycle;
    if (widthCycles < HCSR04_MIN_TRIG_CYCLES || sensor.isMeasuring) {
      return;
    }

    sensor.isMeasuring = true;
    const distCm = sensor.distanceCm;

    if (distCm > 400 || distCm < 2) {
      sensor.echoPort.setPin(sensor.echoBit, false);
      this.scheduleCycles(() => {
        sensor.isMeasuring = false;
      }, HCSR04_OUT_OF_RANGE_CYCLES);
      return;
    }

    this.scheduleCycles(() => {
      sensor.echoPort.setPin(sensor.echoBit, true);
      const echoCycles = Math.round(distCm * HCSR04_CYCLES_PER_CM);
      this.scheduleCycles(() => {
        sensor.echoPort.setPin(sensor.echoBit, false);
        sensor.isMeasuring = false;
      }, echoCycles);
    }, HCSR04_BURST_DELAY_CYCLES);
  }

  // ─── Live UI Interaction Hooks ──────────────────────────────────────────────

  private syncKeypadMatrix(kp: BoundKeypad4x4): void {
    for (let c = 0; c < 4; c++) {
      const colGpio = kp.cols[c];
      if (!colGpio) continue;
      let pulledLow = false;
      for (let r = 0; r < 4; r++) {
        if (!kp.pressedKeys.has(`${r}:${c}`)) continue;
        const rowGpio = kp.rows[r];
        if (rowGpio && rowGpio.port.pinState(rowGpio.bit) === PinState.Low) {
          pulledLow = true;
          break;
        }
      }
      colGpio.port.setPin(colGpio.bit, !pulledLow);
    }
  }

  public setKeypadKeyPressed(
    componentId: string,
    row: number,
    column: number,
    pressed: boolean
  ): void {
    const kp = this.keypads.get(componentId);
    if (!kp || this.disposed) return;
    const key = `${row}:${column}`;
    if (pressed) kp.pressedKeys.add(key);
    else kp.pressedKeys.delete(key);
    this.syncKeypadMatrix(kp);
  }

  public setButtonPressed(componentId: string, pressed: boolean): void {
    const entry = this.pushbuttons.get(componentId);
    if (!entry || this.disposed) return;

    if (entry.bounceTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(entry.bounceTimer);
      entry.bounceTimer = null;
    }

    entry.pressed = pressed;
    entry.port.setPin(entry.bit, !pressed);
  }

  public updateSensorComponent(component: SandboxComponent): void {
    if (this.disposed) return;

    const prevComp = this.currentCircuit.components.find((c) => c.id === component.id);
    this.currentCircuit = {
      ...this.currentCircuit,
      components: this.currentCircuit.components.map((c) =>
        c.id === component.id ? component : c
      ),
    };

    if (component.type === 'slide-switch') {
      if (
        prevComp?.type === 'slide-switch' &&
        prevComp.props.position !== component.props.position
      ) {
        const pressedSnapshot = new Map<string, boolean>();
        for (const [id, pb] of this.pushbuttons) {
          pressedSnapshot.set(id, pb.pressed);
        }
        this.clearCircuitBindings();
        this.bindCircuitNetlist(this.currentCircuit);
        for (const [id, wasPressed] of pressedSnapshot) {
          if (wasPressed) {
            this.setButtonPressed(id, true);
          }
        }
        for (let bit = 0; bit < 8; bit++) {
          if (
            !this.externallyDrivenPins.has(`PORTB:${bit}`) &&
            this.portB.pinState(bit) === PinState.InputPullUp
          ) {
            this.portB.setPin(bit, true);
          }
          if (
            !this.externallyDrivenPins.has(`PORTC:${bit}`) &&
            this.portC.pinState(bit) === PinState.InputPullUp
          ) {
            this.portC.setPin(bit, true);
          }
          if (
            !this.externallyDrivenPins.has(`PORTD:${bit}`) &&
            this.portD.pinState(bit) === PinState.InputPullUp
          ) {
            this.portD.setPin(bit, true);
          }
        }
      }
      return;
    }

    if (component.type === 'hcsr04') {
      const ultra = this.ultrasonics.get(component.id);
      if (ultra) {
        ultra.distanceCm = component.props.distanceCm;
      }
      return;
    }

    const existing = this.analogBindings.get(component.id);
    if (existing) {
      existing.component = component;
      this.applyAnalogSensor(component.id);
    }
  }

  // ─── Execution Loop & Snapshot Emission ─────────────────────────────────────

  public start(): void {
    if (this.running || this.disposed) return;
    this.running = true;
    this.lastFrameMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    this.emitSnapshot();
    this.scheduleNextFrame();
  }

  /**
   * Synchronous cycle stepping helper (used by automated tests & headless verification).
   */
  public stepCycles(cycles: number): void {
    if (this.disposed) return;
    const target = this.cpu.cycles + Math.max(0, Math.floor(cycles));
    while (this.cpu.cycles < target && !this.disposed) {
      avrInstruction(this.cpu);
      this.cpu.tick();
    }
    this.flushWindowTrackers();
    this.emitSnapshot();
  }

  private scheduleNextFrame(): void {
    if (!this.running || this.disposed) return;
    if (typeof requestAnimationFrame !== 'undefined') {
      this.rafId = requestAnimationFrame(this.onAnimationFrame);
    }
  }

  private onAnimationFrame = (timestampMs: number): void => {
    if (!this.running || this.disposed) return;

    const deltaMs = Math.min(Math.max(timestampMs - this.lastFrameMs, 0), 50);
    this.lastFrameMs = timestampMs;

    const cyclesToRun = Math.floor((deltaMs / 1000) * CPU_FREQ_HZ);
    const targetCycles = this.cpu.cycles + cyclesToRun;

    while (this.running && !this.disposed && this.cpu.cycles < targetCycles) {
      avrInstruction(this.cpu);
      this.cpu.tick();
    }

    this.flushWindowTrackers();
    this.emitSnapshot();

    if (this.running && !this.disposed) {
      this.scheduleNextFrame();
    }
  };

  private flushWindowTrackers(): void {
    const now = this.cpu.cycles;

    const d13Elapsed = now - this.d13LastCycle;
    if (d13Elapsed > 0) {
      const highNow = this.portB.pinState(5) === PinState.High;
      this.accumulateD13(d13Elapsed, highNow);
      this.d13LastCycle = now;
      this.d13LastHigh = highNow;
    }

    for (const tracker of this.outputTrackers) {
      const elapsed = now - tracker.lastCycle;
      const highNow = tracker.port.pinState(tracker.bit) === PinState.High;
      if (elapsed > 0) {
        this.accumulateOutput(tracker, elapsed, highNow);
        tracker.lastCycle = now;
      }
      tracker.lastHigh = highNow;
    }
  }

  /**
   * Samples live voltages (0V or 5V) of all Arduino Uno digital & analog output pins
   * so the Digital Multimeter and Mini Oscilloscope can probe Arduino signals live.
   */
  public getLiveUnoPinVoltages(): Partial<Record<UnoPinId, number>> {
    const out: Partial<Record<UnoPinId, number>> = {};
    for (const [pinId, meta] of Object.entries(UNO_PIN_MAP)) {
      if (!meta.avrPort || meta.bit === undefined) continue;
      const port = this.getPort(meta.avrPort);
      const st = port.pinState(meta.bit);
      if (st === PinState.High || st === PinState.InputPullUp) {
        out[pinId as UnoPinId] = 5.0;
      } else if (st === PinState.Low) {
        out[pinId as UnoPinId] = 0.0;
      }
    }
    return out;
  }

  public getSnapshot(): NetlistRunnerSnapshot {
    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const components: Record<string, LiveComponentRuntimeState> = {};

    let anyBuzzerOn = false;
    let activeBuzzerFreq = 2400;

    for (const tracker of this.outputTrackers) {
      if (tracker.kind === 'led') {
        const isLit = tracker.dutyCycle > 0.01;
        components[tracker.componentId] = {
          ...components[tracker.componentId],
          ledLit: isLit,
          ledBrightness: isLit ? tracker.dutyCycle : 0,
        };
      } else {
        const buzzerActive = tracker.activeTone;
        if (buzzerActive) {
          anyBuzzerOn = true;
          activeBuzzerFreq = tracker.resonanceHz || 2400;
        }
        components[tracker.componentId] = {
          ...components[tracker.componentId],
          buzzerActive,
        };
      }
    }

    this.piezoAudio.update(this.running && anyBuzzerOn, activeBuzzerFreq);

    for (const [id, pb] of this.pushbuttons) {
      components[id] = {
        ...components[id],
        buttonPressed: pb.pressed,
      };
    }

    for (const [id, binding] of this.analogBindings) {
      if (binding.component.type === 'ldr') {
        const powered = binding.supplyV > 0;
        components[id] = {
          ...components[id],
          ldrPowerLed: powered,
          ldrDigitalLed: powered && binding.component.props.rawAdc >= 512,
        };
      } else if (binding.component.type === 'gas-sensor') {
        const powered = binding.supplyV > 0;
        components[id] = {
          ...components[id],
          gasPowerLed: powered,
          gasDigitalLed: powered && binding.component.props.gasPpm >= 350,
        };
      }
    }

    for (const [id, rgb] of this.rgbLeds) {
      const readDuty = (t?: OutputDutyTracker) => {
        if (!t) return 0;
        return rgb.isAnode ? 1 - t.dutyCycle : t.dutyCycle;
      };
      components[id] = {
        ...components[id],
        rgbRed: readDuty(rgb.red),
        rgbGreen: readDuty(rgb.green),
        rgbBlue: readDuty(rgb.blue),
      };
    }

    for (const [id, servo] of this.servos) {
      components[id] = {
        ...components[id],
        servoAngle: servo.angle,
      };
    }

    for (const [id, seg] of this.sevenSegments) {
      const values = seg.pins.map((g) => {
        if (!g) return 0;
        const isHigh = g.port.pinState(g.bit) === PinState.High;
        return (seg.isAnode ? !isHigh : isHigh) ? 1 : 0;
      });
      components[id] = {
        ...components[id],
        sevenSegValues: values,
      };
    }

    for (const [id, clk] of this.clockDisplays) {
      const snap =
        clk.pinMode === 'tm1637'
          ? clk.decoder.getSnapshot()
          : { values: [...clk.parallelValues], colonValue: false };
      components[id] = {
        ...components[id],
        sevenSegValues: snap.values,
        colonValue: snap.colonValue,
      };
    }

    for (const [id, lcd] of this.lcds) {
      const snap = lcd.controller.getSnapshot();
      components[id] = {
        ...components[id],
        lcdText: snap.text,
        lcdBacklight: lcd.powered && snap.backlight,
        lcdCursor: snap.cursor,
        lcdBlink: snap.blink,
        lcdCursorX: snap.cursorX,
        lcdCursorY: snap.cursorY,
      };
    }

    return {
      uno: {
        ledPower: true,
        led13: this.d13Lit,
        ledTX: nowMs < this.txGlowUntilMs,
        ledRX: nowMs < this.rxGlowUntilMs,
      },
      components,
    };
  }

  private emitSnapshot(): void {
    this.callbacks.onSnapshot?.(this.getSnapshot());
  }

  // ─── Clean Stop & Resource Teardown ─────────────────────────────────────────

  public stop(): void {
    this.running = false;
    this.disposed = true;

    if (this.rafId !== null && typeof cancelAnimationFrame !== 'undefined') {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }

    for (const cb of this.scheduledClockEvents) {
      this.cpu.clearClockEvent(cb);
    }
    this.scheduledClockEvents.clear();

    this.clearCircuitBindings();
    for (const { port, listener } of this.portListeners) {
      port.removeListener(listener);
    }
    this.portListeners.length = 0;

    this.flushSerialBuffer();
    this.serialRxQueue.length = 0;

    this.usart.onByteTransmit = null;
    this.usart.onRxComplete = null;
    this.piezoAudio.dispose();
  }
}
