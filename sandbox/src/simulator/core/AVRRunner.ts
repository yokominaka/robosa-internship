import {
  CPU,
  AVRIOPort,
  portBConfig,
  portCConfig,
  portDConfig,
  AVRTimer,
  timer0Config,
  timer1Config,
  timer2Config,
  AVRUSART,
  usart0Config,
  AVRADC,
  adcConfig,
  ADCMuxInputType,
  type ADCMuxInput,
  avrInstruction,
} from 'avr8js';
import type { VirtualPeripheral } from './types';

export class AVRRunner {
  readonly CPU_FREQ_HZ = 16_000_000;
  private flash: Uint16Array;

  public cpu!: CPU;
  public portB!: AVRIOPort;
  public portC!: AVRIOPort;
  public portD!: AVRIOPort;
  public timer0!: AVRTimer;
  public timer1!: AVRTimer;
  public timer2!: AVRTimer;
  public usart!: AVRUSART;
  public adc!: AVRADC;

  /** Analog input voltages (0.0 V to 5.0 V) for ATmega328P channels ADC0..ADC5 (A0..A5) */
  private analogVoltages = new Float64Array(6);

  /** Incremented on reset(), dispose(), and loadProgram() to invalidate stale clock events */
  private runGeneration = 0;

  private peripherals: VirtualPeripheral[] = [];
  private running = false;
  private animationFrameId: number | null = null;
  private lastTimestamp = 0;

  constructor(flash?: Uint16Array) {
    this.flash = flash ?? new Uint16Array(0x4000);
    this.initHardware();
  }

  private initAdc(): void {
    this.adc = new AVRADC(this.cpu, adcConfig);
    for (let ch = 0; ch < 6; ch++) {
      this.adc.channelValues[ch] = this.analogVoltages[ch];
    }

    this.adc.onADCRead = (input: ADCMuxInput) => {
      let counts = 0;
      if (
        input.type === ADCMuxInputType.SingleEnded &&
        input.channel >= 0 &&
        input.channel < this.analogVoltages.length
      ) {
        const volts = this.analogVoltages[input.channel];
        counts = Math.min(1023, Math.max(0, Math.round((volts / 5.0) * 1023)));
      }
      // Schedule completion after authentic ATmega328P conversion cycles (sampleCycles)
      // so analogRead() never hangs and preserves realistic ADC timing.
      this.cpu.addClockEvent(() => {
        this.adc.completeADCRead(counts);
      }, this.adc.sampleCycles);
    };
  }

  private initHardware(): void {
    // 1. CPU with 0x4000 flash words (32 KB program flash for ATmega328P)
    this.cpu = new CPU(this.flash);

    // 2. GPIO Ports: Port B (0x25), Port C (0x28), Port D (0x2B)
    this.portB = new AVRIOPort(this.cpu, portBConfig);
    this.portC = new AVRIOPort(this.cpu, portCConfig);
    this.portD = new AVRIOPort(this.cpu, portDConfig);

    // Auto-pullup handler: In ATmega328P, pinMode(pin, INPUT_PULLUP) enables internal pullup resistors.
    // In avr8js, if an external peripheral hasn't set the pin, an InputPullUp pin's PIN register bit
    // remains 0 (LOW) unless setPin(bit, true) is called.
    const setupPullups = (port: AVRIOPort) => {
      port.addListener(() => {
        for (let bit = 0; bit < 8; bit++) {
          if (port.pinState(bit) === 3 /* PinState.InputPullUp */) {
            port.setPin(bit, true);
          }
        }
      });
    };
    setupPullups(this.portB);
    setupPullups(this.portC);
    setupPullups(this.portD);

    // 3. Timers: timer0, timer1, timer2
    this.timer0 = new AVRTimer(this.cpu, timer0Config);
    this.timer1 = new AVRTimer(this.cpu, timer1Config);
    this.timer2 = new AVRTimer(this.cpu, timer2Config);

    // 4. USART: usart0 at 16 MHz
    this.usart = new AVRUSART(this.cpu, usart0Config, this.CPU_FREQ_HZ);

    // 5. ADC: 10-bit 6-channel analog-to-digital converter (ADC0..ADC5)
    this.initAdc();
  }

  /**
   * Sets the analog input voltage for ADC channel 0..5 (Arduino Uno A0..A5).
   * Clamps voltage to the valid ATmega328P AVCC rail [0.0, 5.0] V.
   */
  public setAnalogVoltage(channel: number, volts: number): void {
    if (!Number.isInteger(channel) || channel < 0 || channel >= this.analogVoltages.length) {
      return;
    }
    const clamped = Math.min(5.0, Math.max(0, Number.isFinite(volts) ? volts : 0));
    this.analogVoltages[channel] = clamped;
    if (this.adc) {
      this.adc.channelValues[channel] = clamped;
    }
  }

  /**
   * Returns the current analog input voltage (0.0..5.0 V) for ADC channel 0..5.
   */
  public getAnalogVoltage(channel: number): number {
    if (!Number.isInteger(channel) || channel < 0 || channel >= this.analogVoltages.length) {
      return 0;
    }
    return this.analogVoltages[channel];
  }

  /**
   * Returns the current ATmega328P CPU cycle counter (16,000,000 cycles/sec).
   */
  public get cpuCycles(): number {
    return this.cpu.cycles;
  }

  /**
   * Schedules a cycle-accurate callback on the ATmega328P CPU clock event queue.
   * Guarded by `runGeneration` so callbacks scheduled before a reset()/dispose()/loadProgram()
   * become safe no-ops and can never mutate GPIO on a freshly reset CPU.
   *
   * Returns a cancellation function that removes the pending event from the CPU queue.
   */
  public scheduleClockEvent(callback: () => void, deltaCycles: number): () => void {
    const generation = this.runGeneration;
    const targetCpu = this.cpu;
    let cancelled = false;

    const guardedCallback = () => {
      if (cancelled || this.runGeneration !== generation) {
        return;
      }
      callback();
    };

    targetCpu.addClockEvent(guardedCallback, Math.max(1, Math.round(deltaCycles)));

    return () => {
      if (cancelled) return;
      cancelled = true;
      if (this.cpu === targetCpu) {
        targetCpu.clearClockEvent(guardedCallback);
      }
    };
  }

  public mountPeripheral(peripheral: VirtualPeripheral): void {
    // Ensure no duplicate registration of the same peripheral ID
    this.unmountPeripheral(peripheral.id);
    this.peripherals.push(peripheral);
    peripheral.mount(this);
  }

  public unmountPeripheral(id: string): void {
    const index = this.peripherals.findIndex((p) => p.id === id);
    if (index >= 0) {
      const [peripheral] = this.peripherals.splice(index, 1);
      peripheral.unmount();
    }
  }

  public unmountAllPeripherals(): void {
    for (const peripheral of this.peripherals) {
      try {
        peripheral.unmount();
      } catch (err) {
        console.error(`Error unmounting peripheral ${peripheral.id}:`, err);
      }
    }
    this.peripherals = [];
  }

  public getPeripherals(): readonly VirtualPeripheral[] {
    return this.peripherals;
  }

  public isRunning(): boolean {
    return this.running;
  }

  public start(): void {
    if (this.running) return;
    this.running = true;
    this.lastTimestamp = typeof performance !== 'undefined' ? performance.now() : Date.now();
    this.scheduleFrame();
  }

  public stop(): void {
    this.running = false;
    if (this.animationFrameId !== null) {
      if (typeof cancelAnimationFrame !== 'undefined') {
        cancelAnimationFrame(this.animationFrameId);
      } else {
        clearTimeout(this.animationFrameId);
      }
      this.animationFrameId = null;
    }
  }

  /**
   * Resets the simulation CPU, timers, USART, and ADC registers while preserving
   * mounted peripherals and clearing analog channel voltages cleanly.
   */
  public reset(): void {
    this.stop();
    this.runGeneration++;
    this.analogVoltages.fill(0);
    this.cpu.reset();
    this.timer0.reset();
    this.timer1.reset();
    this.timer2.reset();
    this.usart.reset();
    // Zero out data SRAM
    this.cpu.data.fill(0);
    this.cpu.SP = this.cpu.data.length - 1;
    this.cpu.cycles = 0;
    // Re-initialize ADC state so any in-flight conversion flag is cleared
    this.initAdc();
  }

  /**
   * Stops execution and cleanly unmounts all peripherals.
   */
  public dispose(): void {
    this.stop();
    this.runGeneration++;
    this.unmountAllPeripherals();
  }

  /**
   * Cleanly replaces the program flash, reinitializes CPU & peripherals,
   * completely unmounting old listeners to avoid any duplicate callbacks.
   */
  public loadProgram(flash: Uint16Array): void {
    this.stop();
    this.runGeneration++;

    // Preserve mounted peripherals
    const currentPeripherals = [...this.peripherals];

    // Cleanly unmount all existing peripheral listeners
    for (const p of currentPeripherals) {
      try {
        p.unmount();
      } catch (err) {
        console.error(`Error unmounting peripheral ${p.id}:`, err);
      }
    }
    this.peripherals = [];

    // Reinitialize hardware with fresh flash memory
    this.flash = flash;
    this.initHardware();

    // Re-mount peripherals onto fresh hardware
    for (const p of currentPeripherals) {
      this.mountPeripheral(p);
    }
  }

  /**
   * Executes a specific number of CPU cycles synchronously.
   */
  public executeCycles(cyclesToExecute: number): void {
    const startCycles = this.cpu.cycles;
    const targetCycles = startCycles + cyclesToExecute;
    while (this.cpu.cycles < targetCycles) {
      avrInstruction(this.cpu);
      this.cpu.tick();
    }

    const cyclesExecuted = this.cpu.cycles - startCycles;
    this.peripherals.forEach((p) => p.tick?.(cyclesExecuted));
  }

  private scheduleFrame(): void {
    if (!this.running) return;

    if (typeof requestAnimationFrame !== 'undefined') {
      this.animationFrameId = requestAnimationFrame(this.loopStep);
    } else {
      this.animationFrameId = setTimeout(() => this.loopStep(performance.now()), 16) as unknown as number;
    }
  }

  private loopStep = (currentTimestamp: number): void => {
    if (!this.running) return;

    const deltaMs = Math.min(Math.max(currentTimestamp - this.lastTimestamp, 0), 50); // Clamped to 50ms on tab switches
    this.lastTimestamp = currentTimestamp;

    // Compute cycles needed to match 16 MHz wall-clock time
    const cyclesToRun = Math.floor((deltaMs / 1000) * this.CPU_FREQ_HZ);
    const startCycles = this.cpu.cycles;
    const targetCycles = startCycles + cyclesToRun;

    while (this.running && this.cpu.cycles < targetCycles) {
      avrInstruction(this.cpu);
      this.cpu.tick();
    }

    const cyclesExecuted = this.cpu.cycles - startCycles;
    this.peripherals.forEach((p) => p.tick?.(cyclesExecuted));

    if (this.running) {
      this.scheduleFrame();
    }
  };
}
