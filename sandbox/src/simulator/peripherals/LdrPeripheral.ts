import type { AVRRunner } from '../core/AVRRunner';
import type { UnoAnalogPin, VirtualPeripheral } from '../core/types';
import { UNO_PIN_MAP } from '../core/unoPinMap';

export interface LdrState {
  lux: number;
  resistanceOhms: number;
  voltage: number;
}

export type LdrStateListener = (state: LdrState) => void;

const MIN_LUX = 1;
const MAX_LUX = 1000;
const PULLDOWN_OHMS = 10_000;
const VCC_VOLTS = 5.0;

/**
 * Computes photoresistor resistance and 10kΩ pull-down divider output voltage:
 *   R_LDR = 10000 * (lux / 10)^(-0.7)
 *   V_out = 5.0 * (10000 / (10000 + R_LDR))
 */
export function computeLdrPhysics(rawLux: number): LdrState {
  const lux = Math.min(MAX_LUX, Math.max(MIN_LUX, Number.isFinite(rawLux) ? rawLux : MIN_LUX));
  const resistanceOhms = PULLDOWN_OHMS * Math.pow(lux / 10, -0.7);
  const voltage = VCC_VOLTS * (PULLDOWN_OHMS / (PULLDOWN_OHMS + resistanceOhms));
  return { lux, resistanceOhms, voltage };
}

export class LdrPeripheral implements VirtualPeripheral {
  public readonly id: string;
  public readonly pin: UnoAnalogPin;
  public readonly adcChannel: number;

  private runner: AVRRunner | null = null;
  private state: LdrState;
  private listeners = new Set<LdrStateListener>();

  constructor(
    id: string = 'sensor-ldr',
    pin: UnoAnalogPin = 'A0',
    initialLux: number = 500,
    onChange?: LdrStateListener
  ) {
    this.id = id;
    this.pin = pin;
    const mapping = UNO_PIN_MAP[pin];
    if (mapping.adcChannel === undefined) {
      throw new Error(`Pin ${pin} does not have an ADC channel`);
    }
    this.adcChannel = mapping.adcChannel;
    this.state = computeLdrPhysics(initialLux);
    if (onChange) {
      this.listeners.add(onChange);
    }
  }

  public mount(runner: AVRRunner): void {
    this.runner = runner;
    this.runner.setAnalogVoltage(this.adcChannel, this.state.voltage);
    this.notify();
  }

  public unmount(): void {
    this.runner = null;
  }

  public setLux(lux: number): void {
    this.state = computeLdrPhysics(lux);
    if (this.runner) {
      this.runner.setAnalogVoltage(this.adcChannel, this.state.voltage);
    }
    this.notify();
  }

  public getState(): LdrState {
    return { ...this.state };
  }

  public getLux(): number {
    return this.state.lux;
  }

  public getResistanceOhms(): number {
    return this.state.resistanceOhms;
  }

  public getVoltage(): number {
    return this.state.voltage;
  }

  public subscribe(listener: LdrStateListener): () => void {
    this.listeners.add(listener);
    listener(this.getState());
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify(): void {
    const snapshot = this.getState();
    for (const listener of this.listeners) {
      listener(snapshot);
    }
  }
}
