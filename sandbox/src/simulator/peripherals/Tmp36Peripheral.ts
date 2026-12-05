import type { AVRRunner } from '../core/AVRRunner';
import type { UnoAnalogPin, VirtualPeripheral } from '../core/types';
import { UNO_PIN_MAP } from '../core/unoPinMap';

export interface Tmp36State {
  tempC: number;
  voltage: number;
}

export type Tmp36StateListener = (state: Tmp36State) => void;

const MIN_TEMP_C = -10;
const MAX_TEMP_C = 60;
const OFFSET_VOLTS = 0.5;
const SCALE_VOLTS_PER_C = 0.01;

/**
 * TMP36 linear transfer function:
 *   V_out = 0.50 + 0.01 * T_C   (500 mV at 0°C, 10 mV/°C)
 */
export function computeTmp36Physics(rawTempC: number): Tmp36State {
  const tempC = Math.min(
    MAX_TEMP_C,
    Math.max(MIN_TEMP_C, Number.isFinite(rawTempC) ? rawTempC : 25)
  );
  const voltage = OFFSET_VOLTS + SCALE_VOLTS_PER_C * tempC;
  return { tempC, voltage };
}

export class Tmp36Peripheral implements VirtualPeripheral {
  public readonly id: string;
  public readonly pin: UnoAnalogPin;
  public readonly adcChannel: number;

  private runner: AVRRunner | null = null;
  private state: Tmp36State;
  private listeners = new Set<Tmp36StateListener>();

  constructor(
    id: string = 'sensor-tmp36',
    pin: UnoAnalogPin = 'A1',
    initialTempC: number = 25,
    onChange?: Tmp36StateListener
  ) {
    this.id = id;
    this.pin = pin;
    const mapping = UNO_PIN_MAP[pin];
    if (mapping.adcChannel === undefined) {
      throw new Error(`Pin ${pin} does not have an ADC channel`);
    }
    this.adcChannel = mapping.adcChannel;
    this.state = computeTmp36Physics(initialTempC);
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

  public setTemperatureC(tempC: number): void {
    this.state = computeTmp36Physics(tempC);
    if (this.runner) {
      this.runner.setAnalogVoltage(this.adcChannel, this.state.voltage);
    }
    this.notify();
  }

  public getState(): Tmp36State {
    return { ...this.state };
  }

  public getTemperatureC(): number {
    return this.state.tempC;
  }

  public getVoltage(): number {
    return this.state.voltage;
  }

  public subscribe(listener: Tmp36StateListener): () => void {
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
