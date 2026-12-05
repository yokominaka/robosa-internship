import React, { useCallback, useEffect, useRef, useState } from 'react';
import { PinState } from 'avr8js';
import { AVRRunner } from '../../simulator/core/AVRRunner';
import { parseHex } from '../../simulator/core/hexParser';
import { compileSketch } from '../../simulator/core/compileClient';
import { resolvePin } from '../../simulator/core/unoPinMap';
import type { UnoPin } from '../../simulator/core/types';
import { LedPeripheral } from '../../simulator/peripherals/LedPeripheral';
import { PushbuttonPeripheral } from '../../simulator/peripherals/PushbuttonPeripheral';
import { UartPeripheral } from '../../simulator/peripherals/UartPeripheral';
import {
  LdrPeripheral,
  computeLdrPhysics,
  type LdrState,
} from '../../simulator/peripherals/LdrPeripheral';
import {
  Tmp36Peripheral,
  computeTmp36Physics,
  type Tmp36State,
} from '../../simulator/peripherals/Tmp36Peripheral';
import { PwmActuatorPeripheral } from '../../simulator/peripherals/PwmActuatorPeripheral';
import {
  HcSr04Peripheral,
  type HcSr04State,
} from '../../simulator/peripherals/HcSr04Peripheral';
import type { CompilerDiagnostic } from '../CodeEditor';
import type { LabSimulationId, LiveHardwareSnapshot } from '../canvas/BreadboardCanvas';
import { SIMULATION_CATALOG } from './simulationCatalog';
import { WorkspaceHeader, type CompilerBackendStatus } from './WorkspaceHeader';
import { CodeEditorPane } from './CodeEditorPane';
import { HardwareBenchPane } from './HardwareBenchPane';
import { SerialMonitorPane, type SerialEntry } from './SerialMonitorPane';

interface FullCompileState extends CompilerBackendStatus {
  message: string;
  diagnostics?: CompilerDiagnostic[];
  rawOutput?: string;
}

const DIGITAL_PINS: UnoPin[] = ['D2', 'D3', 'D4', 'D5', 'D6', 'D7', 'D8', 'D9', 'D10', 'D11', 'D12', 'D13'];

const INITIAL_LUX = 250;
const INITIAL_TEMP_C = 25;
const INITIAL_DISTANCE_CM = 75;

function formatTimestamp(): string {
  const now = new Date();
  return now.toTimeString().slice(0, 8) + '.' + String(now.getMilliseconds()).padStart(3, '0');
}

function getActivePinsForSim(sim: LabSimulationId): string[] {
  if (sim === 'sim1') return ['D2', 'D11', 'D12', 'D13'];
  if (sim === 'sim2') return ['D8', 'D9', 'A0', 'A1'];
  return ['D3', 'D4', 'D5', 'D6', 'D7', 'D10'];
}

export interface RobosaLabWorkspaceProps {
  onOpenDebugHarness?: () => void;
}

export const RobosaLabWorkspace: React.FC<RobosaLabWorkspaceProps> = ({
  onOpenDebugHarness,
}) => {
  const [activeSim, setActiveSim] = useState<LabSimulationId>('sim1');
  const [sketchesBySim, setSketchesBySim] = useState<Record<LabSimulationId, string>>({
    sim1: SIMULATION_CATALOG.sim1.starterSketch,
    sim2: SIMULATION_CATALOG.sim2.starterSketch,
    sim3: SIMULATION_CATALOG.sim3.starterSketch,
  });

  const [compileState, setCompileState] = useState<FullCompileState>({
    state: 'idle',
    message: 'Ready to compile',
  });
  const [isRunning, setIsRunning] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [cpuCycles, setCpuCycles] = useState(0);
  const [serialEntries, setSerialEntries] = useState<SerialEntry[]>([]);
  const [txActive, setTxActive] = useState(false);

  // Live hardware pin & peripheral telemetry
  const [digitalPins, setDigitalPins] = useState<Record<string, boolean>>({});
  const [analogVoltages, setAnalogVoltages] = useState<Record<string, number>>({ A0: 0, A1: 0 });
  const [buttonPressed, setButtonPressed] = useState(false);
  const [ldrState, setLdrState] = useState<LdrState>(() => computeLdrPhysics(INITIAL_LUX));
  const [tmpState, setTmpState] = useState<Tmp36State>(() => computeTmp36Physics(INITIAL_TEMP_C));
  const [d9PwmDuty, setD9PwmDuty] = useState(0);
  const [ultrasonicState, setUltrasonicState] = useState<HcSr04State>({
    distanceCm: INITIAL_DISTANCE_CM,
    lastEchoUs: 0,
    outOfRange: false,
    pingCount: 0,
  });

  // Refs to Phase 1 engine & peripherals
  const runnerRef = useRef<AVRRunner | null>(null);
  const uartRef = useRef<UartPeripheral | null>(null);
  const buttonRef = useRef<PushbuttonPeripheral | null>(null);
  const ldrRef = useRef<LdrPeripheral | null>(null);
  const tmpRef = useRef<Tmp36Peripheral | null>(null);
  const hcsr04Ref = useRef<HcSr04Peripheral | null>(null);
  const txTimerRef = useRef<number | null>(null);
  const hasLoadedProgramRef = useRef(false);

  // Mount fresh AVRRunner & simulation-specific Phase 1 peripherals on sim switch
  useEffect(() => {
    const runner = new AVRRunner();
    runnerRef.current = runner;
    hasLoadedProgramRef.current = false;

    const uart = new UartPeripheral('uart0', (line) => {
      setSerialEntries((prev) => {
        const next = [...prev, { text: line, timestamp: formatTimestamp() }];
        return next.length > 300 ? next.slice(next.length - 300) : next;
      });
      setTxActive(true);
      if (txTimerRef.current !== null) window.clearTimeout(txTimerRef.current);
      txTimerRef.current = window.setTimeout(() => setTxActive(false), 90);
    });
    uartRef.current = uart;
    runner.mountPeripheral(uart);

    buttonRef.current = null;
    ldrRef.current = null;
    tmpRef.current = null;
    hcsr04Ref.current = null;

    if (activeSim === 'sim1') {
      const ledRed = new LedPeripheral('led-d13', 'D13', (v) =>
        setDigitalPins((p) => ({ ...p, D13: v }))
      );
      const ledYellow = new LedPeripheral('led-d12', 'D12', (v) =>
        setDigitalPins((p) => ({ ...p, D12: v }))
      );
      const ledGreen = new LedPeripheral('led-d11', 'D11', (v) =>
        setDigitalPins((p) => ({ ...p, D11: v }))
      );
      const button = new PushbuttonPeripheral('btn-d2', 'D2', (isHigh) =>
        setDigitalPins((p) => ({ ...p, D2: isHigh }))
      );
      buttonRef.current = button;

      runner.mountPeripheral(ledRed);
      runner.mountPeripheral(ledYellow);
      runner.mountPeripheral(ledGreen);
      runner.mountPeripheral(button);
    } else if (activeSim === 'sim2') {
      const ldr = new LdrPeripheral('sensor-ldr', 'A0', INITIAL_LUX, (next) => {
        setLdrState(next);
        setAnalogVoltages((a) => ({ ...a, A0: next.voltage }));
      });
      const tmp = new Tmp36Peripheral('sensor-tmp36', 'A1', INITIAL_TEMP_C, (next) => {
        setTmpState(next);
        setAnalogVoltages((a) => ({ ...a, A1: next.voltage }));
      });
      const pwm = new PwmActuatorPeripheral('pwm-d9', 'D9', (duty) => {
        setD9PwmDuty(duty);
        setDigitalPins((p) => ({ ...p, D9: duty > 0.005 }));
      });
      const fan = new LedPeripheral('fan-d8', 'D8', (v) =>
        setDigitalPins((p) => ({ ...p, D8: v }))
      );
      ldrRef.current = ldr;
      tmpRef.current = tmp;

      runner.mountPeripheral(ldr);
      runner.mountPeripheral(tmp);
      runner.mountPeripheral(pwm);
      runner.mountPeripheral(fan);
    } else {
      const hcsr04 = new HcSr04Peripheral('sensor-hcsr04', 'D7', 'D6', INITIAL_DISTANCE_CM, (next) => {
        setUltrasonicState(next);
      });
      const green = new LedPeripheral('led-d5', 'D5', (v) =>
        setDigitalPins((p) => ({ ...p, D5: v }))
      );
      const yellow = new LedPeripheral('led-d4', 'D4', (v) =>
        setDigitalPins((p) => ({ ...p, D4: v }))
      );
      const red = new LedPeripheral('led-d3', 'D3', (v) =>
        setDigitalPins((p) => ({ ...p, D3: v }))
      );
      const buzzer = new LedPeripheral('buzzer-d10', 'D10', (v) =>
        setDigitalPins((p) => ({ ...p, D10: v }))
      );
      hcsr04Ref.current = hcsr04;

      runner.mountPeripheral(hcsr04);
      runner.mountPeripheral(green);
      runner.mountPeripheral(yellow);
      runner.mountPeripheral(red);
      runner.mountPeripheral(buzzer);
    }

    // Poll ATmega328P live register strip + cycle telemetry cleanly at ~13 Hz
    const pollId = window.setInterval(() => {
      const r = runnerRef.current;
      if (!r) return;
      setCpuCycles(r.cpuCycles);

      const pinSnapshot: Record<string, boolean> = {};
      for (const pin of DIGITAL_PINS) {
        const resolved = resolvePin(r, pin);
        const state = resolved.port.pinState(resolved.bit);
        if (state === PinState.High) {
          pinSnapshot[pin] = true;
        } else if (state === PinState.Input || state === PinState.InputPullUp) {
          const pinReg = r.cpu.data[resolved.port.portConfig.PIN];
          pinSnapshot[pin] = (pinReg & (1 << resolved.bit)) !== 0;
        } else {
          pinSnapshot[pin] = false;
        }
      }
      setDigitalPins((prev) => ({ ...prev, ...pinSnapshot }));
      setAnalogVoltages({
        A0: r.getAnalogVoltage(0),
        A1: r.getAnalogVoltage(1),
      });
    }, 75);

    return () => {
      window.clearInterval(pollId);
      if (txTimerRef.current !== null) window.clearTimeout(txTimerRef.current);
      runner.dispose();
      runnerRef.current = null;
      uartRef.current = null;
      buttonRef.current = null;
      ldrRef.current = null;
      tmpRef.current = null;
      hcsr04Ref.current = null;
    };
  }, [activeSim]);

  const handleSelectSim = useCallback(
    (nextSim: LabSimulationId) => {
      if (nextSim === activeSim) return;
      setIsRunning(false);
      setIsPaused(false);
      setCpuCycles(0);
      setSerialEntries([]);
      setTxActive(false);
      setCompileState({ state: 'idle', message: 'Ready to compile' });
      setDigitalPins({});
      setAnalogVoltages({ A0: 0, A1: 0 });
      setButtonPressed(false);
      setLdrState(computeLdrPhysics(INITIAL_LUX));
      setTmpState(computeTmp36Physics(INITIAL_TEMP_C));
      setD9PwmDuty(0);
      setUltrasonicState({
        distanceCm: INITIAL_DISTANCE_CM,
        lastEchoUs: 0,
        outOfRange: false,
        pingCount: 0,
      });
      setActiveSim(nextSim);
    },
    [activeSim]
  );

  const currentCode = sketchesBySim[activeSim];
  const currentMeta = SIMULATION_CATALOG[activeSim];

  const handleCodeChange = useCallback(
    (nextCode: string) => {
      setSketchesBySim((prev) => ({ ...prev, [activeSim]: nextCode }));
    },
    [activeSim]
  );

  const handleCompileAndRun = useCallback(async () => {
    const runner = runnerRef.current;
    if (!runner) return;

    setCompileState({ state: 'compiling', message: 'Compiling sketch...' });
    const result = await compileSketch(currentCode);

    if (!result.success || !result.hex) {
      const rawText = result.error ?? 'Compilation failed';
      const diagnostics: CompilerDiagnostic[] = [];
      const regex = /sketch\.ino:(\d+):(\d+):\s+(error|fatal error|warning):\s+(.+)/g;
      let match: RegExpExecArray | null;
      while ((match = regex.exec(rawText)) !== null) {
        diagnostics.push({
          line: parseInt(match[1], 10),
          column: parseInt(match[2], 10),
          severity: match[3].includes('error') ? 'error' : 'warning',
          message: match[4].trim(),
        });
      }
      setCompileState({
        state: 'error',
        message: 'Compilation failed',
        cached: result.cached,
        duration: result.duration,
        diagnostics,
        rawOutput: rawText,
      });
      return;
    }

    setCompileState({
      state: 'success',
      message: 'Compiled successfully',
      cached: result.cached,
      duration: result.duration,
      diagnostics: [],
    });

    try {
      const flash = parseHex(result.hex);
      setSerialEntries([]);
      uartRef.current?.clear();
      runner.loadProgram(flash);
      runner.start();
      hasLoadedProgramRef.current = true;
      setIsRunning(true);
      setIsPaused(false);
    } catch (err: unknown) {
      setCompileState({
        state: 'error',
        message: 'HEX load failed',
        rawOutput: err instanceof Error ? err.message : String(err),
      });
    }
  }, [currentCode]);

  const handleTogglePause = useCallback(() => {
    const runner = runnerRef.current;
    if (!runner || !hasLoadedProgramRef.current) return;
    if (isRunning) {
      runner.stop();
      setIsRunning(false);
      setIsPaused(true);
    } else if (isPaused) {
      runner.start();
      setIsRunning(true);
      setIsPaused(false);
    }
  }, [isRunning, isPaused]);

  const handleReset = useCallback(() => {
    const runner = runnerRef.current;
    if (!runner) return;
    runner.reset();
    setIsRunning(false);
    setIsPaused(false);
    setCpuCycles(0);
    setDigitalPins({});
    setButtonPressed(false);
    setD9PwmDuty(0);

    // Re-apply analog sensor voltages after reset clears analogVoltages
    if (activeSim === 'sim2') {
      ldrRef.current?.setLux(ldrState.lux);
      tmpRef.current?.setTemperatureC(tmpState.tempC);
    }
    setSerialEntries((prev) => [
      ...prev,
      { text: '--- SIMULATOR RESET ---', timestamp: formatTimestamp() },
    ]);
  }, [activeSim, ldrState.lux, tmpState.tempC]);

  const handleResetStarterSketch = useCallback(() => {
    setSketchesBySim((prev) => ({
      ...prev,
      [activeSim]: SIMULATION_CATALOG[activeSim].starterSketch,
    }));
  }, [activeSim]);

  // Sim 1 button callbacks (shared by both <wokwi-pushbutton> and control button)
  const handleButtonPress = useCallback(() => {
    setButtonPressed(true);
    buttonRef.current?.setPressed(true);
  }, []);

  const handleButtonRelease = useCallback(() => {
    setButtonPressed(false);
    buttonRef.current?.setPressed(false);
  }, []);

  const handleButtonPulse = useCallback(() => {
    handleButtonPress();
    window.setTimeout(() => {
      handleButtonRelease();
    }, 300);
  }, [handleButtonPress, handleButtonRelease]);

  // Sim 2 sensor callbacks
  const handleLuxChange = useCallback((lux: number) => {
    ldrRef.current?.setLux(lux);
  }, []);

  const handleTempChange = useCallback((tempC: number) => {
    tmpRef.current?.setTemperatureC(tempC);
  }, []);

  // Sim 3 obstacle distance callback
  const handleDistanceChange = useCallback((cm: number) => {
    hcsr04Ref.current?.setDistanceCm(cm);
  }, []);

  const hardwareSnapshot: LiveHardwareSnapshot = {
    isRunning,
    txActive,
    digitalPins,
    analogVoltages,
    buttonPressed,
    ldrLux: ldrState.lux,
    ldrOhms: ldrState.resistanceOhms,
    tmp36TempC: tmpState.tempC,
    d9PwmDuty,
    distanceCm: ultrasonicState.distanceCm,
    lastEchoUs: ultrasonicState.lastEchoUs,
    outOfRange: ultrasonicState.outOfRange,
  };

  return (
    <div
      style={{
        height: '100vh',
        display: 'flex',
        flexDirection: 'column',
        backgroundColor: '#0B0F17',
        color: '#E2E8F0',
        overflow: 'hidden',
      }}
    >
      <WorkspaceHeader
        activeSim={activeSim}
        onSelectSim={handleSelectSim}
        compilerStatus={compileState}
        isRunning={isRunning}
        cpuCycles={cpuCycles}
        onOpenDebugHarness={onOpenDebugHarness}
      />

      {/* Responsive Split-Pane Robotics Lab Workspace */}
      <main
        style={{
          flex: 1,
          minHeight: 0,
          display: 'grid',
          gridTemplateColumns: 'minmax(380px, 0.95fr) minmax(480px, 1.25fr)',
          gap: '12px',
          padding: '12px',
          overflow: 'hidden',
        }}
      >
        {/* Left Pane: Firmware Code Editor */}
        <CodeEditorPane
          fileName={currentMeta.fileName}
          code={currentCode}
          onChange={handleCodeChange}
          onCompileAndRun={handleCompileAndRun}
          onTogglePause={handleTogglePause}
          onReset={handleReset}
          onResetStarterSketch={handleResetStarterSketch}
          isRunning={isRunning}
          isPaused={isPaused}
          compileState={compileState}
        />

        {/* Right Pane: Interactive Breadboard, Environment Controls & Serial Monitor */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '10px',
            minHeight: 0,
            overflowY: 'auto',
            paddingRight: '2px',
          }}
        >
          <HardwareBenchPane
            simulationId={activeSim}
            netlist={currentMeta.netlist}
            snapshot={hardwareSnapshot}
            onButtonPress={handleButtonPress}
            onButtonRelease={handleButtonRelease}
            onButtonPulse={handleButtonPulse}
            onLuxChange={handleLuxChange}
            onTempChange={handleTempChange}
            onDistanceChange={handleDistanceChange}
          />

          <SerialMonitorPane
            entries={serialEntries}
            onClear={() => {
              setSerialEntries([]);
              uartRef.current?.clear();
            }}
            digitalPins={digitalPins}
            analogVoltages={analogVoltages}
            activePins={getActivePinsForSim(activeSim)}
          />
        </div>
      </main>
    </div>
  );
};
