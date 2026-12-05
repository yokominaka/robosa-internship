import React, { useState, useEffect, useRef, useCallback } from 'react';
import { AVRRunner } from '../simulator/core/AVRRunner';
import { parseHex } from '../simulator/core/hexParser';
import { compileSketch } from '../simulator/core/compileClient';
import { LedPeripheral } from '../simulator/peripherals/LedPeripheral';
import { UartPeripheral } from '../simulator/peripherals/UartPeripheral';
import {
  LdrPeripheral,
  computeLdrPhysics,
  type LdrState,
} from '../simulator/peripherals/LdrPeripheral';
import {
  Tmp36Peripheral,
  computeTmp36Physics,
  type Tmp36State,
} from '../simulator/peripherals/Tmp36Peripheral';
import { PwmActuatorPeripheral } from '../simulator/peripherals/PwmActuatorPeripheral';
import { CLIMATE_CONTROLLER_SKETCH } from '../simulator/sketches/climateControllerSketch';
import type { CircuitWire } from '../simulator/core/circuitValidator';
import {
  validateClimateCircuit,
  buildClimateReferenceWiring,
  type ClimateComponentType,
  type ClimatePlacedComponent,
  type ClimateValidationResult,
} from '../simulator/core/climateCircuitValidator';
import { RobosaHeader, type ActiveMissionId } from './RobosaHeader';
import { LeftIconRail } from './LeftIconRail';
import { CodeEditor, type CompilerDiagnostic } from './CodeEditor';
import { ClimateWorkbenchCanvas } from './ClimateWorkbenchCanvas';
import { SerialMonitor } from './SerialMonitor';
import { MissionTasksDrawer, type MissionTaskItem } from './MissionTasksDrawer';

interface CompileStatus {
  state: 'idle' | 'compiling' | 'success' | 'error';
  message: string;
  cached?: boolean;
  duration?: number;
  diagnostics?: CompilerDiagnostic[];
  rawOutput?: string;
}

interface ClimateWorkspaceProps {
  activeMission: ActiveMissionId;
  onSelectMission: (mission: ActiveMissionId) => void;
  onOpenDebugHarness: () => void;
}

const INITIAL_LUX = 500;
const INITIAL_TEMP_C = 25;

const WIRE_COLORS = [
  { label: 'Lime (Signal)', value: '#c6ff00' },
  { label: 'Cyan (Sensor)', value: '#38bdf8' },
  { label: 'Amber (PWM)', value: '#facc15' },
  { label: 'Red (5V)', value: '#ef4444' },
  { label: 'Black (GND)', value: '#1a1a1a' },
];

export const ClimateWorkspace: React.FC<ClimateWorkspaceProps> = ({
  activeMission,
  onSelectMission,
  onOpenDebugHarness,
}) => {
  const [code, setCode] = useState<string>(CLIMATE_CONTROLLER_SKETCH);
  const [compileStatus, setCompileStatus] = useState<CompileStatus>({
    state: 'idle',
    message: 'Ready to compile',
  });
  const [isRunning, setIsRunning] = useState(false);
  const [cpuCycles, setCpuCycles] = useState(0);
  const [serialLogs, setSerialLogs] = useState<string[]>([]);

  // Circuit state
  const [placedComponents, setPlacedComponents] = useState<ClimatePlacedComponent[]>([]);
  const [wires, setWires] = useState<CircuitWire[]>([]);
  const [validation, setValidation] = useState<ClimateValidationResult | null>(null);
  const [currentWireColor, setCurrentWireColor] = useState('#c6ff00');

  // Environment sensor & live actuator states
  const [ldrState, setLdrState] = useState<LdrState>(() => computeLdrPhysics(INITIAL_LUX));
  const [tmpState, setTmpState] = useState<Tmp36State>(() => computeTmp36Physics(INITIAL_TEMP_C));
  const [d9PwmDuty, setD9PwmDuty] = useState<number>(0);
  const [d8FanActive, setD8FanActive] = useState<boolean>(false);

  // Task 3 milestone tracking
  const [sawDarkPwm, setSawDarkPwm] = useState(false);
  const [sawBrightPwm, setSawBrightPwm] = useState(false);
  const [sawFanOn, setSawFanOn] = useState(false);
  const [sawFanOffAfterOn, setSawFanOffAfterOn] = useState(false);

  // Refs for runner & mounted dynamic peripherals
  const runnerRef = useRef<AVRRunner | null>(null);
  const uartRef = useRef<UartPeripheral | null>(null);
  const mountedLdrRef = useRef<LdrPeripheral | null>(null);
  const mountedTmpRef = useRef<Tmp36Peripheral | null>(null);
  const mountedPwmRef = useRef<PwmActuatorPeripheral | null>(null);
  const mountedFanRef = useRef<LedPeripheral | null>(null);

  const luxValueRef = useRef<number>(INITIAL_LUX);
  const tempValueRef = useRef<number>(INITIAL_TEMP_C);

  // Initialize AVRRunner + UART once
  useEffect(() => {
    const runner = new AVRRunner();
    runnerRef.current = runner;

    const uart = new UartPeripheral('uart0', (line) => {
      setSerialLogs((prev) => [...prev, line]);
    });
    uartRef.current = uart;
    runner.mountPeripheral(uart);

    const intervalId = setInterval(() => {
      if (runnerRef.current) setCpuCycles(runnerRef.current.cpu.cycles);
    }, 100);

    return () => {
      clearInterval(intervalId);
      runner.dispose();
      runnerRef.current = null;
      uartRef.current = null;
      mountedLdrRef.current = null;
      mountedTmpRef.current = null;
      mountedPwmRef.current = null;
      mountedFanRef.current = null;
    };
  }, []);

  // Validate wiring & dynamically bind/unbind peripherals
  useEffect(() => {
    const result = validateClimateCircuit(placedComponents, wires);
    setValidation(result);

    const runner = runnerRef.current;
    if (!runner) return;

    // 1. Dynamic LDR binding (A0..A5)
    const validLdrPin = result.ldr?.status === 'valid' ? result.ldr.boundPin : undefined;
    if (mountedLdrRef.current && mountedLdrRef.current.pin !== validLdrPin) {
      const oldChannel = mountedLdrRef.current.adcChannel;
      runner.unmountPeripheral(mountedLdrRef.current.id);
      runner.setAnalogVoltage(oldChannel, 0);
      mountedLdrRef.current = null;
    }
    if (validLdrPin && !mountedLdrRef.current) {
      const ldr = new LdrPeripheral('sensor-ldr', validLdrPin, luxValueRef.current, (next) => {
        setLdrState(next);
      });
      runner.mountPeripheral(ldr);
      mountedLdrRef.current = ldr;
    }

    // 2. Dynamic TMP36 binding (A0..A5)
    const validTmpPin = result.tmp36?.status === 'valid' ? result.tmp36.boundPin : undefined;
    if (mountedTmpRef.current && mountedTmpRef.current.pin !== validTmpPin) {
      const oldChannel = mountedTmpRef.current.adcChannel;
      runner.unmountPeripheral(mountedTmpRef.current.id);
      runner.setAnalogVoltage(oldChannel, 0);
      mountedTmpRef.current = null;
    }
    if (validTmpPin && !mountedTmpRef.current) {
      const tmp = new Tmp36Peripheral('sensor-tmp36', validTmpPin, tempValueRef.current, (next) => {
        setTmpState(next);
      });
      runner.mountPeripheral(tmp);
      mountedTmpRef.current = tmp;
    }

    // 3. Dynamic Streetlight PWM binding (D0..D13)
    const ledCanRun =
      (result.streetlight?.status === 'valid' || result.streetlight?.status === 'overcurrent') &&
      !result.streetlight.isReversePolarity;
    const validPwmPin = ledCanRun ? result.streetlight?.boundPin : undefined;
    if (mountedPwmRef.current && mountedPwmRef.current.pin !== validPwmPin) {
      runner.unmountPeripheral(mountedPwmRef.current.id);
      mountedPwmRef.current = null;
      setD9PwmDuty(0);
    }
    if (validPwmPin && !mountedPwmRef.current) {
      const pwm = new PwmActuatorPeripheral('pwm-streetlight', validPwmPin, (duty) => {
        setD9PwmDuty(duty);
      });
      runner.mountPeripheral(pwm);
      mountedPwmRef.current = pwm;
    }

    // 4. Dynamic Cooling Fan binding (D0..D13)
    const validFanPin = result.fan?.status === 'valid' ? result.fan.boundPin : undefined;
    if (mountedFanRef.current && mountedFanRef.current.pin !== validFanPin) {
      runner.unmountPeripheral(mountedFanRef.current.id);
      mountedFanRef.current = null;
      setD8FanActive(false);
    }
    if (validFanPin && !mountedFanRef.current) {
      const fan = new LedPeripheral('fan-actuator', validFanPin, (isHigh) => {
        setD8FanActive(isHigh);
      });
      runner.mountPeripheral(fan);
      mountedFanRef.current = fan;
    }
  }, [placedComponents, wires]);

  // Track Task 3 verification milestones
  useEffect(() => {
    if (!isRunning) return;
    if (d9PwmDuty >= 0.5) setSawDarkPwm(true);
    if (d9PwmDuty <= 0.1) setSawBrightPwm(true);
    if (d8FanActive) setSawFanOn(true);
    if (sawFanOn && !d8FanActive) setSawFanOffAfterOn(true);
  }, [isRunning, d9PwmDuty, d8FanActive, sawFanOn]);

  const task1Complete = validation?.task1Complete ?? false;
  const task2Complete = validation?.task2Complete ?? false;
  const task3Complete =
    task1Complete && task2Complete && sawDarkPwm && sawBrightPwm && sawFanOn && sawFanOffAfterOn;

  const earnedXp =
    400 + (task1Complete ? 150 : 0) + (task2Complete ? 150 : 0) + (task3Complete ? 200 : 0);

  // Environment slider updates
  const handleLuxChange = useCallback((lux: number) => {
    const next = computeLdrPhysics(lux);
    luxValueRef.current = next.lux;
    setLdrState(next);
    mountedLdrRef.current?.setLux(next.lux);
  }, []);

  const handleTempChange = useCallback((tempC: number) => {
    const next = computeTmp36Physics(tempC);
    tempValueRef.current = next.tempC;
    setTmpState(next);
    mountedTmpRef.current?.setTemperatureC(next.tempC);
  }, []);

  // Compile & Run
  const compileAndStart = useCallback(async (sourceCode: string, label = 'Compiling sketch...') => {
    if (!runnerRef.current) return;
    setCompileStatus({ state: 'compiling', message: label });

    const result = await compileSketch(sourceCode);
    if (!result.success || !result.hex) {
      const rawText = result.error ?? 'Compilation failed';
      const diagnostics: CompilerDiagnostic[] = [];
      const regex = /sketch\.ino:(\d+):(\d+):\s+(error|fatal error|warning):\s+(.+)/g;
      let m: RegExpExecArray | null;
      while ((m = regex.exec(rawText)) !== null) {
        diagnostics.push({
          line: parseInt(m[1], 10),
          column: parseInt(m[2], 10),
          severity: m[3].includes('error') ? 'error' : 'warning',
          message: m[4].trim(),
        });
      }
      setCompileStatus({
        state: 'error',
        message: 'Compilation Failed',
        cached: result.cached,
        duration: result.duration,
        diagnostics,
        rawOutput: rawText,
      });
      return;
    }

    setCompileStatus({
      state: 'success',
      message: result.cached ? 'Build complete (Cache Hit)' : 'Build complete',
      cached: result.cached,
      duration: result.duration,
      diagnostics: [],
    });

    try {
      const flash = parseHex(result.hex);
      setSerialLogs([]);
      uartRef.current?.clear();
      runnerRef.current.loadProgram(flash);
      runnerRef.current.start();
      setIsRunning(true);
    } catch (err: unknown) {
      setCompileStatus({
        state: 'error',
        message: 'Program Load Error',
        rawOutput: err instanceof Error ? err.message : String(err),
      });
    }
  }, []);

  const handleCompileAndRun = () => compileAndStart(code);

  const handleStop = () => {
    runnerRef.current?.stop();
    setIsRunning(false);
  };

  const handleReset = () => {
    if (!runnerRef.current) return;
    runnerRef.current.reset();
    setIsRunning(false);
    setCpuCycles(0);
    setD9PwmDuty(0);
    setD8FanActive(false);
    // Re-push current sensor voltages if sensors are validly mounted
    if (mountedLdrRef.current) {
      mountedLdrRef.current.setLux(luxValueRef.current);
    }
    if (mountedTmpRef.current) {
      mountedTmpRef.current.setTemperatureC(tempValueRef.current);
    }
    setSerialLogs((prev) => [...prev, '--- SIMULATOR RESET ---']);
  };

  // Workbench component placement
  const handleAddComponent = useCallback((type: ClimateComponentType) => {
    setPlacedComponents((prev) => {
      const idMap: Record<ClimateComponentType, string> = {
        ldr: 'ldr-1',
        tmp36: 'tmp36-1',
        led: 'led-streetlight',
        resistor: 'res-220',
        fan: 'fan-1',
      };
      const id = idMap[type];
      if (prev.some((c) => c.id === id)) return prev;
      return [
        ...prev,
        {
          id,
          type,
          color: type === 'led' ? 'yellow' : undefined,
          value: type === 'resistor' ? 220 : undefined,
          x: 0,
          y: 0,
        },
      ];
    });
  }, []);

  const handleRemoveComponent = useCallback((id: string) => {
    setWires((prev) => prev.filter((w) => w.from.componentId !== id && w.to.componentId !== id));
    setPlacedComponents((prev) => prev.filter((c) => c.id !== id));
  }, []);

  const handleAddWire = useCallback((wire: CircuitWire) => {
    setWires((prev) => [...prev, wire]);
  }, []);

  const handleRemoveWire = useCallback((id: string) => {
    setWires((prev) => prev.filter((w) => w.id !== id));
  }, []);

  const handleLoadReferenceWiring = useCallback(() => {
    const { components, wires: refWires } = buildClimateReferenceWiring();
    setPlacedComponents(components);
    setWires(refWires);
  }, []);

  const handleClearWorkbench = useCallback(() => {
    setPlacedComponents([]);
    setWires([]);
    setD9PwmDuty(0);
    setD8FanActive(false);
  }, []);

  const handleQuickDemo = useCallback(async () => {
    handleLoadReferenceWiring();
    await new Promise<void>((r) => setTimeout(r, 150));
    await compileAndStart(code, 'Quick Demo — compiling sketch...');
  }, [handleLoadReferenceWiring, compileAndStart, code]);

  const hasLdr = placedComponents.some((c) => c.type === 'ldr');
  const hasTmp = placedComponents.some((c) => c.type === 'tmp36');
  const hasLed = placedComponents.some((c) => c.type === 'led');
  const hasRes = placedComponents.some((c) => c.type === 'resistor');
  const hasFan = placedComponents.some((c) => c.type === 'fan');

  const pwmByte = Math.round(d9PwmDuty * 255);
  const pwmPct = (d9PwmDuty * 100).toFixed(1);

  const missionTasks: MissionTaskItem[] = [
    {
      num: 1,
      title: 'Wire Analog Sensors (A0 & A1)',
      desc: 'Connect LDR (AO → A0) and TMP36 (OUT → A1) with 5V and GND power rails.',
      completed: task1Complete,
      active: !task1Complete,
      xp: '+150 XP',
    },
    {
      num: 2,
      title: 'Wire PWM Streetlight & Fan',
      desc: 'Connect Streetlight LED + 220Ω resistor to D9 (OC1A) and Cooling Fan to D8 (with GND).',
      completed: task2Complete,
      active: task1Complete && !task2Complete,
      xp: '+150 XP',
    },
    {
      num: 3,
      title: 'Verify PWM & Hysteresis',
      desc: 'Run firmware, sweep Lux (dark → bright) to dim D9 PWM, and cycle Temp (≥30°C → ≤28°C) to verify D8 hysteresis.',
      completed: task3Complete,
      active: task1Complete && task2Complete && !task3Complete,
      xp: '+200 XP',
    },
  ];

  return (
    <div
      style={{
        height: '100vh',
        display: 'flex',
        flexDirection: 'column',
        backgroundColor: 'var(--bg-canvas)',
        overflow: 'hidden',
      }}
    >
      {/* Top Robosa Header */}
      <RobosaHeader
        compileState={compileStatus}
        isRunning={isRunning}
        cpuCycles={cpuCycles}
        missionTitle="C1-M7 • DAYLIGHT & CLIMATE"
        xp={earnedXp}
        activeMission={activeMission}
        onSelectMission={onSelectMission}
        onOpenDebugHarness={onOpenDebugHarness}
      />

      {/* Body Row */}
      <div style={{ display: 'flex', flex: 1, overflow: 'hidden' }}>
        <LeftIconRail />

        <div
          style={{
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
            minWidth: 0,
          }}
        >
          {/* Main Two-Pane Grid */}
          <div
            style={{
              flex: 1,
              display: 'grid',
              gridTemplateColumns: 'minmax(420px, 1.0fr) minmax(520px, 1.25fr)',
              gap: '14px',
              padding: '14px',
              overflowY: 'auto',
              minHeight: 0,
              alignItems: 'start',
            }}
          >
            {/* LEFT PANE: Editable Code Editor + Controls */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', height: '100%', minHeight: '460px' }}>
              <div
                style={{
                  backgroundColor: 'var(--bg-panel)',
                  border: '1px solid var(--border-subtle)',
                  borderRadius: '6px',
                  overflow: 'hidden',
                  display: 'flex',
                  flexDirection: 'column',
                  flex: 1,
                }}
              >
                {/* Editor Toolbar */}
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: '8px 12px',
                    backgroundColor: '#0e1310',
                    borderBottom: '1px solid var(--border-subtle)',
                    gap: '8px',
                    flexWrap: 'wrap',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span style={{ fontSize: '12px' }}>📄</span>
                    <span
                      style={{
                        fontSize: '12px',
                        fontFamily: 'var(--font-mono)',
                        fontWeight: 700,
                        color: 'var(--text-primary)',
                      }}
                    >
                      climate_controller.ino
                    </span>
                    <span
                      style={{
                        fontSize: '10px',
                        padding: '2px 6px',
                        backgroundColor: '#182216',
                        borderRadius: '4px',
                        color: 'var(--text-muted)',
                        fontFamily: 'var(--font-mono)',
                      }}
                    >
                      Arduino C++
                    </span>
                  </div>

                  <div style={{ display: 'flex', gap: '6px', alignItems: 'center', flexWrap: 'wrap' }}>
                    <button
                      className="robosa-btn-chamfered"
                      onClick={handleCompileAndRun}
                      disabled={compileStatus.state === 'compiling'}
                    >
                      {compileStatus.state === 'compiling' ? '⟳ COMPILING...' : '▶ COMPILE & RUN'}
                    </button>

                    <button
                      onClick={handleStop}
                      disabled={!isRunning}
                      className="robosa-btn-secondary"
                      style={{ color: isRunning ? 'var(--crimson-fault)' : 'var(--text-dim)' }}
                    >
                      ■ Stop
                    </button>

                    <button onClick={handleReset} className="robosa-btn-secondary">
                      ↺ Reset
                    </button>

                    <button
                      onClick={handleQuickDemo}
                      disabled={compileStatus.state === 'compiling'}
                      title="Auto-wire the reference circuit, compile, and run immediately"
                      style={{
                        backgroundColor: 'rgba(198, 255, 0, 0.08)',
                        border: '1px solid rgba(198, 255, 0, 0.35)',
                        borderRadius: '4px',
                        padding: '7px 10px',
                        fontSize: '11px',
                        fontFamily: 'var(--font-mono)',
                        fontWeight: 700,
                        color: 'var(--volt-lime)',
                        cursor: compileStatus.state === 'compiling' ? 'wait' : 'pointer',
                      }}
                    >
                      ⚡ Quick Demo
                    </button>
                  </div>
                </div>

                {/* CodeEditor Body */}
                <div style={{ padding: '10px', flex: 1, minHeight: '420px', display: 'flex', flexDirection: 'column' }}>
                  <CodeEditor
                    code={code}
                    onChange={setCode}
                    diagnostics={compileStatus.diagnostics}
                  />
                </div>
              </div>

              {/* Compiler Diagnostics */}
              {compileStatus.rawOutput && (
                <div
                  style={{
                    backgroundColor: 'rgba(239, 68, 68, 0.06)',
                    border: '1px solid rgba(239, 68, 68, 0.3)',
                    borderRadius: '6px',
                    padding: '10px 12px',
                    maxHeight: '140px',
                    overflowY: 'auto',
                    fontFamily: 'var(--font-mono)',
                    fontSize: '11px',
                    color: 'var(--crimson-fault)',
                  }}
                >
                  <div style={{ fontWeight: 800, marginBottom: '6px' }}>⚠ Compiler Diagnostics</div>
                  <pre style={{ margin: 0, whiteSpace: 'pre-wrap', color: '#ff8a80' }}>
                    {compileStatus.rawOutput}
                  </pre>
                </div>
              )}

              {/* Wire Color Selector */}
              <div
                style={{
                  backgroundColor: 'var(--bg-panel)',
                  border: '1px solid var(--border-subtle)',
                  borderRadius: '6px',
                  padding: '8px 12px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '10px',
                  flexWrap: 'wrap',
                }}
              >
                <span
                  style={{
                    fontFamily: 'var(--font-mono)',
                    fontSize: '10px',
                    fontWeight: 700,
                    letterSpacing: '0.06em',
                    color: 'var(--text-muted)',
                    textTransform: 'uppercase',
                  }}
                >
                  Wire Color:
                </span>
                {WIRE_COLORS.map((wc) => (
                  <button
                    key={wc.value}
                    onClick={() => setCurrentWireColor(wc.value)}
                    title={wc.label}
                    style={{
                      width: '20px',
                      height: '20px',
                      borderRadius: '50%',
                      backgroundColor: wc.value,
                      border:
                        currentWireColor === wc.value
                          ? '2px solid var(--volt-lime)'
                          : '1px solid #3a4d2c',
                      cursor: 'pointer',
                      outline: currentWireColor === wc.value ? '1px solid var(--volt-lime)' : 'none',
                      outlineOffset: '2px',
                    }}
                  />
                ))}
                <span
                  style={{
                    fontFamily: 'var(--font-mono)',
                    fontSize: '10px',
                    color: 'var(--text-dim)',
                    marginLeft: 'auto',
                  }}
                >
                  Click 2 pins to wire · Esc cancels · Click wire + Del removes
                </span>
              </div>
            </div>

            {/* RIGHT PANE: Mission Kit Tray + Environment Control Deck + Workbench Canvas */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', minWidth: 0 }}>
              {/* Mission Kit Tray */}
              <div
                style={{
                  backgroundColor: 'var(--bg-panel)',
                  border: '1px solid var(--border-subtle)',
                  borderRadius: '6px',
                  padding: '9px 12px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: '8px',
                  userSelect: 'none',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                  <span
                    style={{
                      fontFamily: 'var(--font-mono)',
                      fontSize: '10px',
                      fontWeight: 800,
                      textTransform: 'uppercase',
                      letterSpacing: '0.06em',
                      color: 'var(--text-muted)',
                      marginRight: '2px',
                    }}
                  >
                    Mission Kit:
                  </span>
                  <KitBtn label="LDR Sensor" count={hasLdr ? 0 : 1} accent="#c6ff00" disabled={hasLdr} onClick={() => handleAddComponent('ldr')} />
                  <KitBtn label="TMP36 Sensor" count={hasTmp ? 0 : 1} accent="#38bdf8" disabled={hasTmp} onClick={() => handleAddComponent('tmp36')} />
                  <KitBtn label="Streetlight LED" count={hasLed ? 0 : 1} accent="#facc15" disabled={hasLed} onClick={() => handleAddComponent('led')} />
                  <KitBtn label="220Ω Resistor" count={hasRes ? 0 : 1} accent="#a855f7" disabled={hasRes} onClick={() => handleAddComponent('resistor')} />
                  <KitBtn label="Cooling Fan" count={hasFan ? 0 : 1} accent="#38bdf8" disabled={hasFan} onClick={() => handleAddComponent('fan')} />
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <button
                    onClick={handleLoadReferenceWiring}
                    style={{
                      backgroundColor: 'rgba(198, 255, 0, 0.08)',
                      border: '1px solid rgba(198, 255, 0, 0.3)',
                      borderRadius: '4px',
                      padding: '4px 9px',
                      color: 'var(--volt-lime)',
                      fontSize: '10px',
                      fontFamily: 'var(--font-mono)',
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    ⚡ Load Reference Wiring
                  </button>
                  <button
                    onClick={handleClearWorkbench}
                    style={{
                      backgroundColor: 'transparent',
                      border: '1px solid var(--border-subtle)',
                      borderRadius: '4px',
                      padding: '4px 8px',
                      color: 'var(--text-muted)',
                      fontSize: '10px',
                      fontFamily: 'var(--font-mono)',
                      cursor: 'pointer',
                    }}
                  >
                    Clear
                  </button>
                </div>
              </div>

              {/* Environment Simulator Control Deck */}
              <div
                style={{
                  backgroundColor: 'var(--bg-panel)',
                  border: '1px solid var(--border-subtle)',
                  borderRadius: '6px',
                  padding: '10px 12px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '10px',
                }}
              >
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                  {/* Ambient Light Slider Card */}
                  <div
                    style={{
                      backgroundColor: '#0c110b',
                      border: '1px solid var(--border-subtle)',
                      borderRadius: '5px',
                      padding: '8px 10px',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '6px',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontFamily: 'var(--font-mono)', fontSize: '10px', fontWeight: 800, color: 'var(--volt-lime)' }}>
                        ☀ AMBIENT LIGHT (A0)
                      </span>
                      <span style={{ fontFamily: 'var(--font-mono)', fontSize: '12px', fontWeight: 800, color: 'var(--text-primary)' }}>
                        {ldrState.lux} lx
                      </span>
                    </div>
                    <input
                      type="range"
                      className="robosa-slider"
                      min={1}
                      max={1000}
                      step={1}
                      value={ldrState.lux}
                      onChange={(e) => handleLuxChange(Number(e.target.value))}
                    />
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '10px', fontFamily: 'var(--font-mono)', color: 'var(--text-muted)' }}>
                      <span>R_LDR: <strong style={{ color: 'var(--text-primary)' }}>{Math.round(ldrState.resistanceOhms)}Ω</strong></span>
                      <span>V_out: <strong style={{ color: 'var(--volt-lime)' }}>{ldrState.voltage.toFixed(2)}V</strong></span>
                    </div>
                    <div style={{ display: 'flex', gap: '4px' }}>
                      {[
                        { label: 'Night 1 lx', val: 1 },
                        { label: 'Dusk 12 lx', val: 12 },
                        { label: 'Day 800 lx', val: 800 },
                      ].map((p) => (
                        <button
                          key={p.label}
                          onClick={() => handleLuxChange(p.val)}
                          style={{
                            flex: 1,
                            backgroundColor: '#141c13',
                            border: '1px solid var(--border-subtle)',
                            borderRadius: '3px',
                            padding: '2px 4px',
                            fontSize: '9px',
                            fontFamily: 'var(--font-mono)',
                            color: 'var(--text-muted)',
                            cursor: 'pointer',
                          }}
                        >
                          {p.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Ambient Temperature Slider Card */}
                  <div
                    style={{
                      backgroundColor: '#0c110b',
                      border: '1px solid var(--border-subtle)',
                      borderRadius: '5px',
                      padding: '8px 10px',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '6px',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontFamily: 'var(--font-mono)', fontSize: '10px', fontWeight: 800, color: 'var(--cyan-telemetry)' }}>
                        🌡 TEMPERATURE (A1)
                      </span>
                      <span style={{ fontFamily: 'var(--font-mono)', fontSize: '12px', fontWeight: 800, color: 'var(--text-primary)' }}>
                        {tmpState.tempC.toFixed(1)} °C
                      </span>
                    </div>
                    <input
                      type="range"
                      className="robosa-slider robosa-slider-cyan"
                      min={-10}
                      max={60}
                      step={0.5}
                      value={tmpState.tempC}
                      onChange={(e) => handleTempChange(Number(e.target.value))}
                    />
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '10px', fontFamily: 'var(--font-mono)', color: 'var(--text-muted)' }}>
                      <span>TMP36: <strong style={{ color: 'var(--text-primary)' }}>10 mV/°C</strong></span>
                      <span>V_out: <strong style={{ color: 'var(--cyan-telemetry)' }}>{tmpState.voltage.toFixed(2)}V</strong></span>
                    </div>
                    <div style={{ display: 'flex', gap: '4px' }}>
                      {[
                        { label: '25°C', val: 25 },
                        { label: '32°C ON', val: 32 },
                        { label: '29°C HOLD', val: 29 },
                        { label: '27.5°C OFF', val: 27.5 },
                      ].map((p) => (
                        <button
                          key={p.label}
                          onClick={() => handleTempChange(p.val)}
                          style={{
                            flex: 1,
                            backgroundColor: '#141c13',
                            border: '1px solid var(--border-subtle)',
                            borderRadius: '3px',
                            padding: '2px 3px',
                            fontSize: '9px',
                            fontFamily: 'var(--font-mono)',
                            color: 'var(--text-muted)',
                            cursor: 'pointer',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {p.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Live Actuator Telemetry Bar */}
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '1.2fr 1fr',
                    gap: '10px',
                    paddingTop: '4px',
                    borderTop: '1px solid var(--border-subtle)',
                  }}
                >
                  {/* D9 PWM Duty Meter */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontFamily: 'var(--font-mono)', fontSize: '10px' }}>
                      <span style={{ color: 'var(--text-muted)' }}>D9 STREETLIGHT PWM (490.2 Hz)</span>
                      <span style={{ color: 'var(--amber-xp)', fontWeight: 800 }}>
                        {pwmPct}% ({pwmByte}/255)
                      </span>
                    </div>
                    <div
                      style={{
                        height: '6px',
                        backgroundColor: '#172015',
                        borderRadius: '3px',
                        overflow: 'hidden',
                      }}
                    >
                      <div
                        style={{
                          width: `${Math.min(100, d9PwmDuty * 100)}%`,
                          height: '100%',
                          background: 'linear-gradient(90deg, #c6ff00, #facc15)',
                          transition: 'width 0.1s linear',
                        }}
                      />
                    </div>
                  </div>

                  {/* D8 Cooling Fan Telemetry Pill */}
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      backgroundColor: d8FanActive ? 'rgba(56, 189, 248, 0.1)' : '#0c110b',
                      border: `1px solid ${d8FanActive ? 'var(--cyan-telemetry)' : 'var(--border-subtle)'}`,
                      borderRadius: '4px',
                      padding: '4px 10px',
                      fontFamily: 'var(--font-mono)',
                      fontSize: '10px',
                    }}
                  >
                    <span style={{ color: 'var(--text-muted)' }}>D8 COOLING FAN</span>
                    <span
                      style={{
                        fontWeight: 800,
                        color: d8FanActive ? 'var(--cyan-telemetry)' : 'var(--text-dim)',
                      }}
                    >
                      {d8FanActive ? '● HIGH (ACTIVE)' : '○ LOW (STANDBY)'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Interactive Workbench Canvas */}
              <div style={{ overflowX: 'auto' }}>
                <ClimateWorkbenchCanvas
                  placedComponents={placedComponents}
                  wires={wires}
                  validation={validation}
                  onRemoveComponent={handleRemoveComponent}
                  onAddWire={handleAddWire}
                  onRemoveWire={handleRemoveWire}
                  currentWireColor={currentWireColor}
                  ldrState={ldrState}
                  tmpState={tmpState}
                  d9PwmDuty={d9PwmDuty}
                  d8FanActive={d8FanActive}
                />
              </div>
            </div>
          </div>

          {/* Serial Monitor */}
          <div style={{ padding: '0 14px' }}>
            <SerialMonitor
              logs={serialLogs}
              onClear={() => {
                setSerialLogs([]);
                uartRef.current?.clear();
              }}
              baudRate={9600}
            />
          </div>

          {/* Mission Tasks Drawer */}
          <MissionTasksDrawer tasks={missionTasks} />
        </div>
      </div>
    </div>
  );
};

const KitBtn: React.FC<{
  label: string;
  count: number;
  accent: string;
  disabled: boolean;
  onClick: () => void;
}> = ({ label, count, accent, disabled, onClick }) => (
  <button
    onClick={onClick}
    disabled={disabled}
    style={{
      display: 'flex',
      alignItems: 'center',
      gap: '5px',
      backgroundColor: disabled ? '#141a13' : '#1c261a',
      border: `1px solid ${disabled ? 'var(--border-subtle)' : `${accent}66`}`,
      borderRadius: '4px',
      padding: '4px 8px',
      color: disabled ? 'var(--text-dim)' : 'var(--text-primary)',
      fontSize: '10px',
      fontFamily: 'var(--font-mono)',
      cursor: disabled ? 'not-allowed' : 'pointer',
      opacity: disabled ? 0.5 : 1,
    }}
  >
    <span style={{ width: '7px', height: '7px', borderRadius: '50%', backgroundColor: accent }} />
    <span>{label}</span>
    <span style={{ color: 'var(--text-muted)', fontSize: '9px' }}>({count}/1)</span>
  </button>
);
