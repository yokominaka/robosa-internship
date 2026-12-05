import { PinState, type AVRIOPort, type GPIOListener } from 'avr8js';
import type { AVRRunner } from '../core/AVRRunner';
import type { UnoPin, VirtualPeripheral } from '../core/types';
import { resolvePin } from '../core/unoPinMap';

export interface HcSr04State {
  distanceCm: number;
  lastEchoUs: number;
  outOfRange: boolean;
  pingCount: number;
}

export type HcSr04StateListener = (state: HcSr04State) => void;

const MIN_DISTANCE_CM = 2;
const MAX_SLIDER_CM = 450;
const MAX_VALID_RANGE_CM = 400;

/** 9 µs minimum trigger width at 16 MHz (1 µs tolerance below standard 10 µs TRIG pulse) */
const MIN_TRIG_PULSE_CYCLES = 144;
/** 250 µs transducer 8-cycle 40 kHz sonic burst delay at 16 MHz */
const BURST_DELAY_CYCLES = 4_000;
/** Round-trip speed of sound at 343 m/s: 2 / 0.0343 cm/µs ≈ 58.31 µs/cm */
const US_PER_CM = 58.31;
/** 58.31 µs/cm × 16 cycles/µs = 932.96 cycles/cm */
const CYCLES_PER_CM = 932.96;
/** 38,000 µs (38 ms) HC-SR04 out-of-range recovery period at 16 MHz */
const OUT_OF_RANGE_CYCLES = 608_000;

export function clampHcSr04Distance(rawCm: number): number {
  const safe = Number.isFinite(rawCm) ? rawCm : 75;
  return Math.min(MAX_SLIDER_CM, Math.max(MIN_DISTANCE_CM, safe));
}

export function expectedEchoUsForDistance(distanceCm: number): number {
  const clamped = clampHcSr04Distance(distanceCm);
  return clamped > MAX_VALID_RANGE_CM ? 0 : clamped * US_PER_CM;
}

/**
 * Cycle-accurate HC-SR04 Ultrasonic Distance Sensor virtual peripheral.
 *
 * Uses ATmega328P CPU cycle timestamping on TRIG (default D7 / PD7) and schedules
 * exact microsecond-accurate ECHO return pulses on ECHO (default D6 / PD6) directly
 * via `runner.scheduleClockEvent(...)` (`cpu.addClockEvent`), ensuring full compatibility
 * with Arduino's `pulseIn(ECHO, HIGH, 30000)`.
 */
export class HcSr04Peripheral implements VirtualPeripheral {
  public readonly id: string;
  public readonly trigPin: UnoPin;
  public readonly echoPin: UnoPin;

  private runner: AVRRunner | null = null;
  private trigPort: AVRIOPort | null = null;
  private trigBit = 7;
  private echoPort: AVRIOPort | null = null;
  private echoBit = 6;
  private trigListener: GPIOListener | null = null;

  private mounted = false;
  private lastTrigHigh = false;
  private trigRiseCycle = 0;
  private lastSeenCycle = 0;
  private isMeasuring = false;

  private cancelPendingEvent: (() => void) | null = null;

  private state: HcSr04State;
  private listeners = new Set<HcSr04StateListener>();

  constructor(
    id: string = 'sensor-hcsr04',
    trigPin: UnoPin = 'D7',
    echoPin: UnoPin = 'D6',
    initialDistanceCm: number = 75,
    onChange?: HcSr04StateListener
  ) {
    this.id = id;
    this.trigPin = trigPin;
    this.echoPin = echoPin;

    const clamped = clampHcSr04Distance(initialDistanceCm);
    this.state = {
      distanceCm: clamped,
      lastEchoUs: 0,
      outOfRange: clamped > MAX_VALID_RANGE_CM,
      pingCount: 0,
    };

    if (onChange) {
      this.listeners.add(onChange);
    }
  }

  public mount(runner: AVRRunner): void {
    this.runner = runner;
    const resolvedTrig = resolvePin(runner, this.trigPin);
    const resolvedEcho = resolvePin(runner, this.echoPin);

    this.trigPort = resolvedTrig.port;
    this.trigBit = resolvedTrig.bit;
    this.echoPort = resolvedEcho.port;
    this.echoBit = resolvedEcho.bit;

    this.mounted = true;
    this.isMeasuring = false;
    this.lastSeenCycle = runner.cpuCycles;
    this.trigRiseCycle = runner.cpuCycles;
    this.lastTrigHigh = this.trigPort.pinState(this.trigBit) === PinState.High;

    // Initialize ECHO pin LOW
    this.echoPort.setPin(this.echoBit, false);

    this.trigListener = () => {
      this.handleTrigPortChange();
    };
    this.trigPort.addListener(this.trigListener);

    this.notify();
  }

  public unmount(): void {
    this.mounted = false;
    this.cancelPendingEvent?.();
    this.cancelPendingEvent = null;

    if (this.trigPort && this.trigListener) {
      this.trigPort.removeListener(this.trigListener);
      this.trigListener = null;
    }
    if (this.echoPort) {
      this.echoPort.setPin(this.echoBit, false);
    }

    this.trigPort = null;
    this.echoPort = null;
    this.runner = null;
    this.isMeasuring = false;
    this.lastTrigHigh = false;
  }

  public setDistanceCm(cm: number): void {
    const clamped = clampHcSr04Distance(cm);
    this.state = {
      ...this.state,
      distanceCm: clamped,
      outOfRange: clamped > MAX_VALID_RANGE_CM,
    };
    this.notify();
  }

  public getState(): HcSr04State {
    return { ...this.state };
  }

  public getDistanceCm(): number {
    return this.state.distanceCm;
  }

  public subscribe(listener: HcSr04StateListener): () => void {
    this.listeners.add(listener);
    listener(this.getState());
    return () => {
      this.listeners.delete(listener);
    };
  }

  private handleTrigPortChange(): void {
    if (!this.mounted || !this.runner || !this.trigPort || !this.echoPort) return;

    const nowCycles = this.runner.cpuCycles;

    // Detect CPU reset cleanly so in-flight measurement state can never get stuck
    if (nowCycles < this.lastSeenCycle) {
      this.isMeasuring = false;
      this.lastTrigHigh = false;
      this.trigRiseCycle = nowCycles;
      this.cancelPendingEvent?.();
      this.cancelPendingEvent = null;
      this.echoPort.setPin(this.echoBit, false);
    }
    this.lastSeenCycle = nowCycles;

    const trigHigh = this.trigPort.pinState(this.trigBit) === PinState.High;
    if (trigHigh === this.lastTrigHigh) {
      return;
    }

    if (trigHigh) {
      // 1. Rising edge (LOW -> HIGH): timestamp start of TRIG pulse
      this.lastTrigHigh = true;
      this.trigRiseCycle = nowCycles;
      return;
    }

    // 2. Falling edge (HIGH -> LOW): validate pulse duration
    this.lastTrigHigh = false;
    const pulseCycles = nowCycles - this.trigRiseCycle;

    if (pulseCycles < MIN_TRIG_PULSE_CYCLES || this.isMeasuring) {
      return;
    }

    this.isMeasuring = true;
    const measuredDistance = this.state.distanceCm;

    if (measuredDistance > MAX_VALID_RANGE_CM) {
      // Out-of-range / no acoustic reflection: keep ECHO LOW so pulseIn(..., 30000) times out cleanly
      this.echoPort.setPin(this.echoBit, false);
      this.state = {
        ...this.state,
        lastEchoUs: 0,
        outOfRange: true,
        pingCount: this.state.pingCount + 1,
      };
      this.notify();

      this.cancelPendingEvent = this.runner.scheduleClockEvent(() => {
        this.cancelPendingEvent = null;
        if (!this.mounted) return;
        this.isMeasuring = false;
      }, OUT_OF_RANGE_CYCLES);
      return;
    }

    // Valid range (2..400 cm): schedule 250 µs (4,000-cycle) 40 kHz transducer burst delay
    this.cancelPendingEvent = this.runner.scheduleClockEvent(() => {
      this.cancelPendingEvent = null;
      if (!this.mounted || !this.runner || !this.echoPort) return;

      // Assert ECHO HIGH
      this.echoPort.setPin(this.echoBit, true);

      const echoUs = measuredDistance * US_PER_CM;
      const echoCycles = Math.round(measuredDistance * CYCLES_PER_CM);

      this.state = {
        ...this.state,
        lastEchoUs: echoUs,
        outOfRange: false,
        pingCount: this.state.pingCount + 1,
      };
      this.notify();

      // Schedule ECHO falling edge after exact round-trip acoustic flight cycles
      this.cancelPendingEvent = this.runner.scheduleClockEvent(() => {
        this.cancelPendingEvent = null;
        if (!this.mounted || !this.echoPort) return;
        this.echoPort.setPin(this.echoBit, false);
        this.isMeasuring = false;
      }, echoCycles);
    }, BURST_DELAY_CYCLES);
  }

  private notify(): void {
    const snapshot = this.getState();
    for (const listener of this.listeners) {
      listener(snapshot);
    }
  }
}
