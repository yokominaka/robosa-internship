import { PinState, type AVRIOPort, type GPIOListener } from 'avr8js';
import type { AVRRunner } from '../core/AVRRunner';
import type { UnoPin, VirtualPeripheral } from '../core/types';
import { resolvePin } from '../core/unoPinMap';

export type PwmDutyListener = (dutyCycle: number) => void;

/**
 * Measures hardware PWM duty cycle on a digital output pin (default D9 / PB1 / OC1A).
 *
 * On Arduino Uno at 16 MHz, Timer1 runs in 8-bit Phase-Correct PWM mode with prescaler 64:
 *   Period = 2 * 255 * 64 = 32,640 CPU cycles (~490.196 Hz).
 *
 * Uses both GPIO edge-transition accounting (for sub-frame cycle accuracy when OC1A toggles
 * multiple times inside a single 16.67 ms animation frame) and `tick(cpuCycles)` (for steady
 * 0%/100% DC states with no edge transitions).
 */
export class PwmActuatorPeripheral implements VirtualPeripheral {
  public static readonly WINDOW_CYCLES = 32_640;
  private static readonly EMIT_THRESHOLD = 0.005;

  public readonly id: string;
  public readonly pin: UnoPin;

  private runner: AVRRunner | null = null;
  private port: AVRIOPort | null = null;
  private bit = 1;
  private listener: GPIOListener | null = null;

  private lastCycle = 0;
  private lastPinHigh = false;
  private windowCycles = 0;
  private highCycles = 0;

  private dutyCycle = 0;
  private lastEmittedDuty = -1;
  private onChange?: PwmDutyListener;

  constructor(id: string = 'pwm-d9', pin: UnoPin = 'D9', onChange?: PwmDutyListener) {
    this.id = id;
    this.pin = pin;
    this.onChange = onChange;
  }

  public mount(runner: AVRRunner): void {
    this.runner = runner;
    const resolved = resolvePin(runner, this.pin);
    this.port = resolved.port;
    this.bit = resolved.bit;

    this.lastCycle = runner.cpu.cycles;
    this.lastPinHigh = this.port.pinState(this.bit) === PinState.High;
    this.windowCycles = 0;
    this.highCycles = 0;
    this.dutyCycle = 0;
    this.lastEmittedDuty = 0;
    this.onChange?.(0);

    // Track exact CPU cycle transitions whenever Timer1 OC1A or digitalWrite toggles the pin
    this.listener = () => {
      if (!this.runner || !this.port) return;
      const now = this.runner.cpu.cycles;
      const elapsed = now - this.lastCycle;
      if (elapsed > 0) {
        this.accumulate(elapsed, this.lastPinHigh);
        this.lastCycle = now;
      }
      this.lastPinHigh = this.port.pinState(this.bit) === PinState.High;
    };
    this.port.addListener(this.listener);
  }

  public tick(cpuCycles: number): void {
    if (!this.runner || !this.port) return;

    const now = this.runner.cpu.cycles;
    let remaining = now - this.lastCycle;
    if (remaining < 0) {
      // CPU was reset
      this.lastCycle = now;
      remaining = cpuCycles;
    } else if (remaining === 0 && cpuCycles > 0 && now === 0) {
      // Direct synthetic tick() call in isolation
      remaining = cpuCycles;
    }

    const isHigh = this.port.pinState(this.bit) === PinState.High;
    if (remaining > 0) {
      this.accumulate(remaining, isHigh);
      this.lastCycle = now;
    }
    this.lastPinHigh = isHigh;
  }

  public unmount(): void {
    if (this.port && this.listener) {
      this.port.removeListener(this.listener);
      this.listener = null;
    }
    this.port = null;
    this.runner = null;
    this.windowCycles = 0;
    this.highCycles = 0;
    this.dutyCycle = 0;
    this.lastEmittedDuty = -1;
    this.onChange?.(0);
  }

  public getDutyCycle(): number {
    return this.dutyCycle;
  }

  public getPwmByte(): number {
    return Math.round(this.dutyCycle * 255);
  }

  private accumulate(cycles: number, isHigh: boolean): void {
    let rem = cycles;
    while (rem > 0) {
      const needed = PwmActuatorPeripheral.WINDOW_CYCLES - this.windowCycles;
      const step = rem < needed ? rem : needed;
      this.windowCycles += step;
      if (isHigh) {
        this.highCycles += step;
      }
      rem -= step;

      if (this.windowCycles >= PwmActuatorPeripheral.WINDOW_CYCLES) {
        const measured = Math.min(1, Math.max(0, this.highCycles / this.windowCycles));
        this.dutyCycle = measured;
        this.windowCycles = 0;
        this.highCycles = 0;

        if (
          this.lastEmittedDuty < 0 ||
          Math.abs(measured - this.lastEmittedDuty) >= PwmActuatorPeripheral.EMIT_THRESHOLD
        ) {
          this.lastEmittedDuty = measured;
          this.onChange?.(measured);
        }
      }
    }
  }
}
