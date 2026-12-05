import React, { useState, useEffect, useRef } from 'react';
import { AVRRunner } from '../simulator/core/AVRRunner';
import { parseHex } from '../simulator/core/hexParser';
import { compileSketch } from '../simulator/core/compileClient';
import { LedPeripheral } from '../simulator/peripherals/LedPeripheral';
import { PushbuttonPeripheral } from '../simulator/peripherals/PushbuttonPeripheral';
import { UartPeripheral } from '../simulator/peripherals/UartPeripheral';
import { LdrPeripheral, computeLdrPhysics, type LdrState } from '../simulator/peripherals/LdrPeripheral';
import { Tmp36Peripheral, computeTmp36Physics, type Tmp36State } from '../simulator/peripherals/Tmp36Peripheral';
import { PwmActuatorPeripheral } from '../simulator/peripherals/PwmActuatorPeripheral';
import {
  HcSr04Peripheral,
  expectedEchoUsForDistance,
  type HcSr04State,
} from '../simulator/peripherals/HcSr04Peripheral';
import { STARTER_SKETCH } from '../simulator/simulations/crosswalk/starterSketch';
import { CLIMATE_CONTROLLER_SKETCH } from '../simulator/sketches/climateControllerSketch';
import { ULTRASONIC_PARKING_SKETCH } from '../simulator/sketches/ultrasonicParkingSketch';

type SimulationMode = 'sim1' | 'sim2' | 'sim3';

interface CompileState {
  status: 'idle' | 'compiling' | 'success' | 'error';
  message: string;
  cached?: boolean;
  duration?: number;
  errorDetails?: string;
}

const INITIAL_LUX = 500;
const INITIAL_TEMP_C = 25;
const INITIAL_DISTANCE_CM = 75;

function getSketchForMode(mode: SimulationMode): string {
  if (mode === 'sim1') return STARTER_SKETCH;
  if (mode === 'sim2') return CLIMATE_CONTROLLER_SKETCH;
  return ULTRASONIC_PARKING_SKETCH;
}

export const DebugHarness: React.FC = () => {
  const [simMode, setSimMode] = useState<SimulationMode>('sim3');
  const [code, setCode] = useState<string>(ULTRASONIC_PARKING_SKETCH);
  const [compileState, setCompileState] = useState<CompileState>({
    status: 'idle',
    message: 'Ready to compile',
  });
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [serialLogs, setSerialLogs] = useState<string[]>([]);

  // Simulation 1 electrical pin states
  const [pinStates, setPinStates] = useState({
    d13Red: false,
    d12Yellow: false,
    d11Green: false,
    d2PinLevel: true,
    buttonPhysicalPressed: false,
  });

  // Simulation 2 sensor & actuator states
  const [ldrState, setLdrState] = useState<LdrState>(() => computeLdrPhysics(INITIAL_LUX));
  const [tmpState, setTmpState] = useState<Tmp36State>(() => computeTmp36Physics(INITIAL_TEMP_C));
  const [d9PwmDuty, setD9PwmDuty] = useState<number>(0);
  const [d8FanHigh, setD8FanHigh] = useState<boolean>(false);

  // Simulation 3 ultrasonic sensor & actuator states
  const [ultrasonicState, setUltrasonicState] = useState<HcSr04State>({
    distanceCm: INITIAL_DISTANCE_CM,
    lastEchoUs: 0,
    outOfRange: false,
    pingCount: 0,
  });
  const [sim3Outputs, setSim3Outputs] = useState({
    d5Green: false,
    d4Yellow: false,
    d3Red: false,
    d10Buzzer: false,
  });

  const runnerRef = useRef<AVRRunner | null>(null);
  const uartRef = useRef<UartPeripheral | null>(null);

  // Sim 1 peripheral refs
  const buttonRef = useRef<PushbuttonPeripheral | null>(null);

  // Sim 2 peripheral refs
  const ldrRef = useRef<LdrPeripheral | null>(null);
  const tmpRef = useRef<Tmp36Peripheral | null>(null);
  const pwmRef = useRef<PwmActuatorPeripheral | null>(null);

  // Sim 3 peripheral refs
  const hcsr04Ref = useRef<HcSr04Peripheral | null>(null);

  const serialEndRef = useRef<HTMLDivElement | null>(null);

  // Mount / remount runner & peripherals whenever simulation mode changes
  useEffect(() => {
    const runner = new AVRRunner();
    runnerRef.current = runner;

    const uart = new UartPeripheral('uart0', (line) => {
      setSerialLogs((prev) => [...prev, line]);
    });
    uartRef.current = uart;
    runner.mountPeripheral(uart);

    buttonRef.current = null;
    ldrRef.current = null;
    tmpRef.current = null;
    pwmRef.current = null;
    hcsr04Ref.current = null;

    if (simMode === 'sim1') {
      const ledRed = new LedPeripheral('led-d13', 'D13', (isLit) => {
        setPinStates((prev) => ({ ...prev, d13Red: isLit }));
      });
      const ledYellow = new LedPeripheral('led-d12', 'D12', (isLit) => {
        setPinStates((prev) => ({ ...prev, d12Yellow: isLit }));
      });
      const ledGreen = new LedPeripheral('led-d11', 'D11', (isLit) => {
        setPinStates((prev) => ({ ...prev, d11Green: isLit }));
      });
      const button = new PushbuttonPeripheral('btn-d2', 'D2', (isHigh) => {
        setPinStates((prev) => ({ ...prev, d2PinLevel: isHigh }));
      });

      buttonRef.current = button;

      runner.mountPeripheral(ledRed);
      runner.mountPeripheral(ledYellow);
      runner.mountPeripheral(ledGreen);
      runner.mountPeripheral(button);
    } else if (simMode === 'sim2') {
      const ldr = new LdrPeripheral('sensor-ldr', 'A0', INITIAL_LUX, (next) => {
        setLdrState(next);
      });
      const tmp = new Tmp36Peripheral('sensor-tmp36', 'A1', INITIAL_TEMP_C, (next) => {
        setTmpState(next);
      });
      const pwm = new PwmActuatorPeripheral('pwm-d9', 'D9', (duty) => {
        setD9PwmDuty(duty);
      });
      const fan = new LedPeripheral('fan-d8', 'D8', (isHigh) => {
        setD8FanHigh(isHigh);
      });

      ldrRef.current = ldr;
      tmpRef.current = tmp;
      pwmRef.current = pwm;

      runner.mountPeripheral(ldr);
      runner.mountPeripheral(tmp);
      runner.mountPeripheral(pwm);
      runner.mountPeripheral(fan);
    } else {
      const hcsr04 = new HcSr04Peripheral(
        'sensor-hcsr04',
        'D7',
        'D6',
        INITIAL_DISTANCE_CM,
        (next) => {
          setUltrasonicState(next);
        }
      );
      const safeGreen = new LedPeripheral('led-d5-green', 'D5', (isHigh) => {
        setSim3Outputs((prev) => ({ ...prev, d5Green: isHigh }));
      });
      const cautionYellow = new LedPeripheral('led-d4-yellow', 'D4', (isHigh) => {
        setSim3Outputs((prev) => ({ ...prev, d4Yellow: isHigh }));
      });
      const dangerRed = new LedPeripheral('led-d3-red', 'D3', (isHigh) => {
        setSim3Outputs((prev) => ({ ...prev, d3Red: isHigh }));
      });
      const buzzer = new LedPeripheral('buzzer-d10', 'D10', (isHigh) => {
        setSim3Outputs((prev) => ({ ...prev, d10Buzzer: isHigh }));
      });

      hcsr04Ref.current = hcsr04;

      runner.mountPeripheral(hcsr04);
      runner.mountPeripheral(safeGreen);
      runner.mountPeripheral(cautionYellow);
      runner.mountPeripheral(dangerRed);
      runner.mountPeripheral(buzzer);
    }

    return () => {
      runner.dispose();
      runnerRef.current = null;
      uartRef.current = null;
      buttonRef.current = null;
      ldrRef.current = null;
      tmpRef.current = null;
      pwmRef.current = null;
      hcsr04Ref.current = null;
    };
  }, [simMode]);

  useEffect(() => {
    serialEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [serialLogs]);

  const handleSwitchSimulation = (nextMode: SimulationMode) => {
    if (nextMode === simMode) return;
    setIsRunning(false);
    setSerialLogs([]);
    setCompileState({ status: 'idle', message: 'Ready to compile' });
    setPinStates({
      d13Red: false,
      d12Yellow: false,
      d11Green: false,
      d2PinLevel: true,
      buttonPhysicalPressed: false,
    });
    setLdrState(computeLdrPhysics(INITIAL_LUX));
    setTmpState(computeTmp36Physics(INITIAL_TEMP_C));
    setD9PwmDuty(0);
    setD8FanHigh(false);
    setUltrasonicState({
      distanceCm: INITIAL_DISTANCE_CM,
      lastEchoUs: 0,
      outOfRange: false,
      pingCount: 0,
    });
    setSim3Outputs({
      d5Green: false,
      d4Yellow: false,
      d3Red: false,
      d10Buzzer: false,
    });
    setCode(getSketchForMode(nextMode));
    setSimMode(nextMode);
  };

  const handleCompileAndRun = async () => {
    if (!runnerRef.current) return;

    setCompileState({
      status: 'compiling',
      message: 'Compiling sketch via http://localhost:8080/compile...',
    });

    const result = await compileSketch(code);

    if (!result.success || !result.hex) {
      setCompileState({
        status: 'error',
        message: 'Compilation Failed',
        cached: result.cached,
        duration: result.duration,
        errorDetails: result.error || 'Unknown compilation error',
      });
      return;
    }

    setCompileState({
      status: 'success',
      message: `Compilation Succeeded (${result.cached ? 'CACHED' : 'FRESH'} in ${result.duration}ms)`,
      cached: result.cached,
      duration: result.duration,
      errorDetails: undefined,
    });

    try {
      const flash = parseHex(result.hex);
      setSerialLogs([]);
      uartRef.current?.clear();

      runnerRef.current.loadProgram(flash);
      runnerRef.current.start();
      setIsRunning(true);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      setCompileState({
        status: 'error',
        message: 'HEX Parsing / Runner Load Error',
        errorDetails: msg,
      });
    }
  };

  const handleStop = () => {
    if (runnerRef.current) {
      runnerRef.current.stop();
      setIsRunning(false);
    }
  };

  const handleReset = () => {
    if (!runnerRef.current) return;
    runnerRef.current.reset();
    setIsRunning(false);
    if (simMode === 'sim1') {
      setPinStates({
        d13Red: false,
        d12Yellow: false,
        d11Green: false,
        d2PinLevel: true,
        buttonPhysicalPressed: false,
      });
    } else if (simMode === 'sim2') {
      setD9PwmDuty(0);
      setD8FanHigh(false);
      ldrRef.current?.setLux(ldrState.lux);
      tmpRef.current?.setTemperatureC(tmpState.tempC);
    } else {
      setSim3Outputs({
        d5Green: false,
        d4Yellow: false,
        d3Red: false,
        d10Buzzer: false,
      });
    }
    setSerialLogs((prev) => [...prev, '--- SIMULATOR RESET ---']);
  };

  const handleClearSerial = () => {
    setSerialLogs([]);
    uartRef.current?.clear();
  };

  // Sim 1 button handlers
  const handleButtonPressStart = () => {
    if (buttonRef.current) {
      buttonRef.current.setPressed(true);
      setPinStates((prev) => ({
        ...prev,
        buttonPhysicalPressed: true,
        d2PinLevel: buttonRef.current?.getPinLevel() ?? false,
      }));
    }
  };

  const handleButtonPressEnd = () => {
    if (buttonRef.current) {
      buttonRef.current.setPressed(false);
      setPinStates((prev) => ({
        ...prev,
        buttonPhysicalPressed: false,
        d2PinLevel: buttonRef.current?.getPinLevel() ?? true,
      }));
    }
  };

  const handleMomentaryClick = () => {
    handleButtonPressStart();
    setTimeout(() => {
      handleButtonPressEnd();
    }, 300);
  };

  // Sim 2 slider handlers
  const handleLuxChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    ldrRef.current?.setLux(Number(e.target.value));
  };

  const handleTempChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    tmpRef.current?.setTemperatureC(Number(e.target.value));
  };

  // Sim 3 slider handler
  const handleDistanceChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    hcsr04Ref.current?.setDistanceCm(Number(e.target.value));
  };

  const pwmByte = Math.round(d9PwmDuty * 255);
  const pwmPercent = (d9PwmDuty * 100).toFixed(1);
  const expectedEchoUs = expectedEchoUsForDistance(ultrasonicState.distanceCm);

  return (
    <div style={{ fontFamily: 'monospace', padding: '16px', maxWidth: '1200px', margin: '0 auto', background: '#fff', color: '#111' }}>
      {/* Top Simulation Switcher */}
      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '12px', borderBottom: '2px solid #222', paddingBottom: '10px' }}>
        {(
          [
            { id: 'sim1', label: 'Simulation 1: Crosswalk' },
            { id: 'sim2', label: 'Simulation 2: Daylight & Climate' },
            { id: 'sim3', label: 'Simulation 3: Ultrasonic Parking Assist' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            onClick={() => handleSwitchSimulation(tab.id)}
            style={{
              padding: '8px 14px',
              fontWeight: simMode === tab.id ? 'bold' : 'normal',
              background: simMode === tab.id ? '#222' : '#eee',
              color: simMode === tab.id ? '#fff' : '#111',
              border: '1px solid #222',
              cursor: 'pointer',
            }}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <h1 style={{ margin: '0 0 6px 0' }}>
        {simMode === 'sim1'
          ? 'Robosa Simulation 1 — Phase 1 Debug Verification Harness'
          : simMode === 'sim2'
          ? 'Robosa Simulation 2 — Daylight & Climate Phase 1 Debug Harness'
          : 'Robosa Simulation 3 — HC-SR04 Ultrasonic Parking Assist Phase 1 Debug Harness'}
      </h1>
      <p style={{ color: '#444', marginTop: 0 }}>
        Headless <code>avr8js</code> ATmega328P engine (16 MHz wall-clock loop, cycle-accurate <code>cpu.addClockEvent</code>, GPIO, AVRADC, Timer1 PWM, UART0).
      </p>

      {/* Toolbar Controls */}
      <div style={{ display: 'flex', gap: '8px', marginBottom: '12px', alignItems: 'center' }}>
        <button
          onClick={handleCompileAndRun}
          disabled={compileState.status === 'compiling'}
          style={{ padding: '8px 16px', fontWeight: 'bold', cursor: 'pointer' }}
        >
          {compileState.status === 'compiling' ? 'Compiling...' : 'Compile & Run'}
        </button>
        <button onClick={handleStop} disabled={!isRunning} style={{ padding: '8px 16px', cursor: 'pointer' }}>
          Stop
        </button>
        <button onClick={handleReset} style={{ padding: '8px 16px', cursor: 'pointer' }}>
          Reset
        </button>
        <span style={{ marginLeft: '12px' }}>
          Simulation Engine Status: <strong>{isRunning ? 'RUNNING (16 MHz)' : 'STOPPED'}</strong>
        </span>
      </div>

      {/* Live Compile Status Diagnostic */}
      <div
        style={{
          padding: '10px',
          marginBottom: '16px',
          border: '1px solid #ccc',
          background:
            compileState.status === 'error'
              ? '#ffebee'
              : compileState.status === 'success'
              ? '#e8f5e9'
              : '#f5f5f5',
        }}
      >
        <div>
          <strong>Compile Status: </strong>
          <span style={{ textTransform: 'uppercase', fontWeight: 'bold' }}>{compileState.status}</span> —{' '}
          {compileState.message}
        </div>
        {compileState.duration !== undefined && (
          <div>
            <strong>Build Duration: </strong> {compileState.duration} ms |{' '}
            <strong>Cache Hit: </strong> {compileState.cached ? 'YES (Cached)' : 'NO (Fresh Build)'}
          </div>
        )}
        {compileState.errorDetails && (
          <pre
            style={{
              color: '#c62828',
              whiteSpace: 'pre-wrap',
              marginTop: '8px',
              padding: '8px',
              background: '#fff',
              border: '1px solid #ffcdd2',
            }}
          >
            {compileState.errorDetails}
          </pre>
        )}
      </div>

      {/* Simulation-specific Hardware Verification Panel */}
      {simMode === 'sim1' && (
        <div style={{ border: '2px solid #333', padding: '12px', marginBottom: '16px', background: '#fafafa' }}>
          <h3 style={{ margin: '0 0 10px 0' }}>Electrical Pin State Verification (ATmega328P Parity)</h3>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px' }}>
            <div style={{ padding: '10px', border: '1px solid #999', background: pinStates.d13Red ? '#ffcdd2' : '#fff' }}>
              <div><strong>D13 (PORTB Bit 5):</strong></div>
              <div>Component: Vehicle Red LED</div>
              <div>Logic State: <strong>{pinStates.d13Red ? 'HIGH (5V - ON)' : 'LOW (0V - OFF)'}</strong></div>
            </div>
            <div style={{ padding: '10px', border: '1px solid #999', background: pinStates.d12Yellow ? '#fff9c4' : '#fff' }}>
              <div><strong>D12 (PORTB Bit 4):</strong></div>
              <div>Component: Vehicle Yellow LED</div>
              <div>Logic State: <strong>{pinStates.d12Yellow ? 'HIGH (5V - ON)' : 'LOW (0V - OFF)'}</strong></div>
            </div>
            <div style={{ padding: '10px', border: '1px solid #999', background: pinStates.d11Green ? '#c8e6c9' : '#fff' }}>
              <div><strong>D11 (PORTB Bit 3):</strong></div>
              <div>Component: Vehicle Green LED</div>
              <div>Logic State: <strong>{pinStates.d11Green ? 'HIGH (5V - ON)' : 'LOW (0V - OFF)'}</strong></div>
            </div>
            <div style={{ padding: '10px', border: '1px solid #999', background: !pinStates.d2PinLevel ? '#b3e5fc' : '#fff' }}>
              <div><strong>D2 (PORTD Bit 2 / INT0):</strong></div>
              <div>Component: Crosswalk Button (INPUT_PULLUP)</div>
              <div>Electrical Pin Level: <strong>{pinStates.d2PinLevel ? 'HIGH (5V - Released)' : 'LOW (GND - Shorted)'}</strong></div>
              <div>Switch Physical State: <strong>{pinStates.buttonPhysicalPressed ? 'PRESSED' : 'RELEASED'}</strong></div>
            </div>
          </div>

          <div style={{ marginTop: '14px', display: 'flex', gap: '10px', alignItems: 'center' }}>
            <strong>Pedestrian Button Control: </strong>
            <button
              onMouseDown={handleButtonPressStart}
              onMouseUp={handleButtonPressEnd}
              onMouseLeave={handleButtonPressEnd}
              onTouchStart={handleButtonPressStart}
              onTouchEnd={handleButtonPressEnd}
              style={{
                padding: '10px 20px',
                fontSize: '14px',
                fontWeight: 'bold',
                cursor: 'pointer',
                background: pinStates.buttonPhysicalPressed ? '#0288d1' : '#e0e0e0',
                color: pinStates.buttonPhysicalPressed ? '#fff' : '#000',
                userSelect: 'none',
              }}
            >
              Press &amp; Hold Crosswalk Button (D2)
            </button>
            <button onClick={handleMomentaryClick} style={{ padding: '10px 14px', cursor: 'pointer' }}>
              Click (300ms Pulse)
            </button>
          </div>
        </div>
      )}

      {simMode === 'sim2' && (
        <div style={{ border: '2px solid #333', padding: '12px', marginBottom: '16px', background: '#fafafa' }}>
          <h3 style={{ margin: '0 0 12px 0' }}>
            Simulation 2 — Analog Sensors (AVRADC) &amp; Actuators (Timer1 PWM / Hysteresis)
          </h3>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '16px' }}>
            <div style={{ padding: '10px', border: '1px solid #999', background: '#fff' }}>
              <label htmlFor="ldr-lux-slider" style={{ display: 'block', fontWeight: 'bold', marginBottom: '6px' }}>
                Ambient Light (A0 / ADC0): {ldrState.lux} Lux
              </label>
              <input
                id="ldr-lux-slider"
                type="range"
                min={1}
                max={1000}
                step={1}
                value={ldrState.lux}
                onChange={handleLuxChange}
                style={{ width: '100%' }}
              />
              <div style={{ marginTop: '6px', fontSize: '13px' }}>
                R_LDR: <strong>{ldrState.resistanceOhms.toFixed(1)} &Omega;</strong> | A0 Voltage:{' '}
                <strong>{ldrState.voltage.toFixed(3)} V</strong>
              </div>
            </div>

            <div style={{ padding: '10px', border: '1px solid #999', background: '#fff' }}>
              <label htmlFor="tmp36-temp-slider" style={{ display: 'block', fontWeight: 'bold', marginBottom: '6px' }}>
                Ambient Temperature (A1 / ADC1): {tmpState.tempC.toFixed(1)} &deg;C
              </label>
              <input
                id="tmp36-temp-slider"
                type="range"
                min={-10}
                max={60}
                step={0.5}
                value={tmpState.tempC}
                onChange={handleTempChange}
                style={{ width: '100%' }}
              />
              <div style={{ marginTop: '6px', fontSize: '13px' }}>
                A1 Voltage: <strong>{tmpState.voltage.toFixed(3)} V</strong> (0.50V + 0.01V/&deg;C)
              </div>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
            <div style={{ padding: '10px', border: '1px solid #999', background: pwmByte > 0 ? '#fff9c4' : '#fff' }}>
              <div><strong>D9 (PORTB Bit 1 / OC1A) — Streetlight PWM:</strong></div>
              <div style={{ marginTop: '4px' }}>
                Duty Cycle: <strong>{pwmPercent}%</strong> | PWM Value: <strong>{pwmByte} / 255</strong>
              </div>
            </div>

            <div style={{ padding: '10px', border: '1px solid #999', background: d8FanHigh ? '#ffcdd2' : '#fff' }}>
              <div><strong>D8 (PORTB Bit 0) — Cooling Fan Actuator:</strong></div>
              <div style={{ marginTop: '4px' }}>
                Logic State: <strong>{d8FanHigh ? 'HIGH (ON)' : 'LOW (OFF)'}</strong>
              </div>
            </div>
          </div>
        </div>
      )}

      {simMode === 'sim3' && (
        <div style={{ border: '2px solid #333', padding: '12px', marginBottom: '16px', background: '#fafafa' }}>
          <h3 style={{ margin: '0 0 12px 0' }}>
            Simulation 3 — HC-SR04 Ultrasonic Sensor (TRIG D7 / ECHO D6) &amp; Proximity Actuators
          </h3>

          {/* Obstacle Distance Slider */}
          <div style={{ padding: '10px', border: '1px solid #999', background: '#fff', marginBottom: '14px' }}>
            <label htmlFor="hcsr04-distance-slider" style={{ display: 'block', fontWeight: 'bold', marginBottom: '6px' }}>
              Obstacle Distance: {ultrasonicState.distanceCm} cm{' '}
              {ultrasonicState.distanceCm > 400 ? '(OUT OF RANGE > 400 cm)' : ''}
            </label>
            <input
              id="hcsr04-distance-slider"
              type="range"
              min={2}
              max={450}
              step={1}
              value={ultrasonicState.distanceCm}
              onChange={handleDistanceChange}
              style={{ width: '100%' }}
            />
            <div style={{ marginTop: '6px', fontSize: '13px', display: 'flex', gap: '16px', flexWrap: 'wrap' }}>
              <span>
                Target Distance: <strong>{ultrasonicState.distanceCm} cm</strong>
              </span>
              <span>
                Expected Echo Width:{' '}
                <strong>
                  {ultrasonicState.distanceCm > 400 ? 'TIMEOUT (0 µs)' : `${expectedEchoUs.toFixed(1)} µs`}
                </strong>
              </span>
              <span>
                Last Emitted Echo:{' '}
                <strong>
                  {ultrasonicState.outOfRange ? 'OUT OF RANGE' : `${ultrasonicState.lastEchoUs.toFixed(1)} µs`}
                </strong>
              </span>
              <span>
                Ping Count: <strong>{ultrasonicState.pingCount}</strong>
              </span>
            </div>
          </div>

          {/* Raw Digital Output Indicators */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px' }}>
            <div style={{ padding: '10px', border: '1px solid #999', background: sim3Outputs.d5Green ? '#c8e6c9' : '#fff' }}>
              <div><strong>D5 (PORTD Bit 5):</strong></div>
              <div>SAFE GREEN LED (&gt; 50 cm)</div>
              <div>Logic State: <strong>{sim3Outputs.d5Green ? 'HIGH (ON)' : 'LOW (OFF)'}</strong></div>
            </div>

            <div style={{ padding: '10px', border: '1px solid #999', background: sim3Outputs.d4Yellow ? '#fff9c4' : '#fff' }}>
              <div><strong>D4 (PORTD Bit 4):</strong></div>
              <div>CAUTION YELLOW LED (15–50 cm)</div>
              <div>Logic State: <strong>{sim3Outputs.d4Yellow ? 'HIGH (ON)' : 'LOW (OFF)'}</strong></div>
            </div>

            <div style={{ padding: '10px', border: '1px solid #999', background: sim3Outputs.d3Red ? '#ffcdd2' : '#fff' }}>
              <div><strong>D3 (PORTD Bit 3):</strong></div>
              <div>DANGER RED LED (&lt; 15 cm)</div>
              <div>Logic State: <strong>{sim3Outputs.d3Red ? 'HIGH (ON)' : 'LOW (OFF)'}</strong></div>
            </div>

            <div style={{ padding: '10px', border: '1px solid #999', background: sim3Outputs.d10Buzzer ? '#ffe0b2' : '#fff' }}>
              <div><strong>D10 (PORTB Bit 2):</strong></div>
              <div>ACTIVE PROXIMITY BUZZER (&lt; 15 cm)</div>
              <div>Logic State: <strong>{sim3Outputs.d10Buzzer ? 'HIGH (SOUNDING)' : 'LOW (SILENT)'}</strong></div>
            </div>
          </div>
        </div>
      )}

      {/* Code Editor and Serial Monitor Split */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
        <div>
          <h3>Arduino C++ Sketch Editor</h3>
          <textarea
            value={code}
            onChange={(e) => setCode(e.target.value)}
            spellCheck={false}
            rows={28}
            style={{
              width: '100%',
              boxSizing: 'border-box',
              fontFamily: 'monospace',
              fontSize: '13px',
              padding: '8px',
              background: '#222',
              color: '#f8f8f2',
              borderRadius: '4px',
            }}
          />
        </div>

        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h3>UART Serial Monitor (9600 Baud)</h3>
            <button onClick={handleClearSerial} style={{ padding: '4px 10px', cursor: 'pointer' }}>
              Clear
            </button>
          </div>
          <pre
            style={{
              height: '430px',
              overflowY: 'auto',
              background: '#111',
              color: '#00ff66',
              padding: '10px',
              boxSizing: 'border-box',
              margin: 0,
              borderRadius: '4px',
              fontSize: '13px',
              border: '1px solid #444',
            }}
          >
            {serialLogs.length === 0 ? (
              <span style={{ color: '#777' }}>[Serial Monitor Idle - Waiting for UART output...]</span>
            ) : (
              serialLogs.map((log, index) => <div key={index}>{log}</div>)
            )}
            <div ref={serialEndRef} />
          </pre>
        </div>
      </div>
    </div>
  );
};
