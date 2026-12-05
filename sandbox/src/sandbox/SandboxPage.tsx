import React, { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { compileSketch } from '../simulator/core/compileClient';
import { UNO_BOARD_ORIGIN } from './canvasLayout';
import {
  createDefaultComponentProps,
  type ComponentType,
} from './componentRegistry';
import {
  CodeSerialDrawer,
  type SandboxSerialEntry,
} from './components/CodeSerialDrawer';
import { ComponentInspectorCard } from './components/ComponentInspectorCard';
import { ComponentPalette } from './components/ComponentPalette';
import { PartObserverModal } from './components/PartObserverModal';
import {
  OnboardingTour,
  hasSeenSandboxTour,
} from './components/OnboardingTour';
import { TopToolbar } from './components/TopToolbar';
import { WireLayer, type DraftWireAnchor } from './components/WireLayer';
import type { LiveComponentRuntimeState } from './components/WokwiPartRenderer';
import { WorkbenchCanvas, type UnoLedRuntimeState } from './components/WorkbenchCanvas';
import { NetlistRunner } from './netlistRunner';
import {
  createElectricalSolverMemory,
  solveCircuitElectrical,
  type ElectricalSolverMemory,
} from './engine/electricalSolver';
import {
  SANDBOX_PRESETS,
  SANDBOX_PRESET_IDS,
  clonePresetCircuit,
  type SandboxPresetId,
} from './presets';
import {
  createInitialSandboxState,
  isCircuitEditable,
  sandboxReducer,
  type SandboxStoreState,
} from './sandboxReducer';
import './sandbox.css';
import {
  exportCircuitJson,
  loadAutosaveCircuit,
  parseCircuitJson,
  saveAutosaveCircuit,
} from './serialization';
import { STUDENT_PART_PROFILES } from './studentCopy';
import type {
  SandboxComponent,
  SupportedBoardId,
  WireEndpoint,
} from './types';
import { hasBlockingValidationErrors, validateCircuit } from './validateCircuit';

function formatSerialTimestamp(): string {
  const now = new Date();
  return (
    now.toTimeString().slice(0, 8) +
    '.' +
    String(now.getMilliseconds()).padStart(3, '0')
  );
}

function initSandboxStore(): SandboxStoreState {
  const saved = loadAutosaveCircuit();
  if (saved && saved.ok) {
    return createInitialSandboxState(saved.state);
  }
  return createInitialSandboxState(clonePresetCircuit('pushbutton-toggle'));
}

const THEME_STORAGE_KEY = 'robosa_sandbox_theme_v1';
const INSPECTOR_SNAP_STORAGE_KEY = 'robosa_sandbox_inspector_snapped_v1';

function readStoredTheme(): 'dark' | 'light' {
  try {
    return window.localStorage.getItem(THEME_STORAGE_KEY) === 'light' ? 'light' : 'dark';
  } catch {
    return 'dark';
  }
}

function readStoredInspectorSnapped(): boolean {
  try {
    return window.localStorage.getItem(INSPECTOR_SNAP_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export const SandboxPage: React.FC = () => {
  const [state, dispatch] = useReducer(sandboxReducer, undefined, initSandboxStore);
  const [theme, setTheme] = useState<'dark' | 'light'>(() => readStoredTheme());
  const [inspectorSnapped, setInspectorSnapped] = useState<boolean>(() =>
    readStoredInspectorSnapped()
  );
  const [inspectorPos, setInspectorPos] = useState<{ x: number; y: number }>({
    x: 16,
    y: 16,
  });
  const [snapPreview, setSnapPreview] = useState<boolean>(false);
  const canvasAreaRef = useRef<HTMLDivElement | null>(null);
  const [selectedComponentId, setSelectedComponentId] = useState<string | null>(null);
  const [selectedWireId, setSelectedWireId] = useState<string | null>(null);
  const [draftWireStart, setDraftWireStart] = useState<DraftWireAnchor | null>(null);
  const [activeSignalColor, setActiveSignalColor] = useState<string>('#10B981');
  const [canvasZoom, setCanvasZoom] = useState<number>(1);
  const [canvasPan, setCanvasPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [observedPart, setObservedPart] = useState<ComponentType | 'uno' | null>(null);

  const [validationPopoverOpen, setValidationPopoverOpen] = useState<boolean>(false);
  const [codeDrawerOpen, setCodeDrawerOpen] = useState<boolean>(false);
  const [rightDockOpen, setRightDockOpen] = useState<boolean>(true);
  const [tourOpen, setTourOpen] = useState<boolean>(() => !hasSeenSandboxTour());
  const [serialEntries, setSerialEntries] = useState<SandboxSerialEntry[]>([]);
  const [unoRuntime, setUnoRuntime] = useState<UnoLedRuntimeState>({
    ledPower: false,
    led13: false,
    ledTX: false,
    ledRX: false,
  });
  const [componentRuntime, setComponentRuntime] = useState<
    Record<string, LiveComponentRuntimeState>
  >({});

  const [toastMessage, setToastMessage] = useState<{
    kind: 'info' | 'error';
    text: string;
  } | null>(null);

  const runnerRef = useRef<NetlistRunner | null>(null);
  const solverMemoryRef = useRef<ElectricalSolverMemory>(createElectricalSolverMemory());
  const scopeBuffersRef = useRef<Record<string, number[]>>({});
  const motorAnglesRef = useRef<Record<string, number>>({});
  const pressedButtonsRef = useRef<Set<string>>(new Set());
  const pressedKeypadKeysRef = useRef<Map<string, Set<string>>>(new Map());
  const latestCircuitRef = useRef(state.circuit);
  latestCircuitRef.current = state.circuit;
  const compileSessionRef = useRef<number>(0);
  const serialIdRef = useRef<number>(1);
  const spawnCounterRef = useRef<number>(1);
  const wireCounterRef = useRef<number>(1);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((kind: 'info' | 'error', text: string) => {
    setToastMessage({ kind, text });
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
    }, 3800);
  }, []);

  const selectedComponent =
    selectedComponentId !== null
      ? state.circuit.components.find((c) => c.id === selectedComponentId) ?? null
      : null;
  const boardOrigin = state.circuit.boardPosition ?? UNO_BOARD_ORIGIN;

  const handleToggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next = prev === 'dark' ? 'light' : 'dark';
      try {
        window.localStorage.setItem(THEME_STORAGE_KEY, next);
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }, []);

  const handleChangeInspectorSnapped = useCallback((snapped: boolean) => {
    setInspectorSnapped(snapped);
    setSnapPreview(false);
    try {
      window.localStorage.setItem(INSPECTOR_SNAP_STORAGE_KEY, snapped ? '1' : '0');
    } catch {
      // ignore storage errors
    }
    if (!snapped) {
      const rect = canvasAreaRef.current?.getBoundingClientRect();
      if (rect) {
        setInspectorPos({ x: Math.max(16, rect.width - 286 - 20), y: 16 });
      }
    }
  }, []);

  const getCanvasAreaRect = useCallback(
    () => canvasAreaRef.current?.getBoundingClientRect() ?? null,
    []
  );

  const tearDownRunner = useCallback(() => {
    compileSessionRef.current++;
    if (runnerRef.current) {
      runnerRef.current.stop();
      runnerRef.current = null;
    }
    solverMemoryRef.current = createElectricalSolverMemory();
    scopeBuffersRef.current = {};
    motorAnglesRef.current = {};
    pressedButtonsRef.current.clear();
    pressedKeypadKeysRef.current.clear();
    setUnoRuntime({
      ledPower: false,
      led13: false,
      ledTX: false,
      ledRX: false,
    });
    setComponentRuntime({});
  }, []);

  useEffect(() => {
    const prevTitle = document.title;
    document.title = 'Robosa — 2D Circuit Workbench';
    return () => {
      document.title = prevTitle;
      if (runnerRef.current) {
        runnerRef.current.stop();
        runnerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    saveAutosaveCircuit(state.circuit);
  }, [state.circuit]);

  useEffect(() => {
    const runner = runnerRef.current;
    if (!runner || state.mode !== 'RUNNING') return;
    for (const comp of state.circuit.components) {
      runner.updateSensorComponent(comp);
    }
  }, [state.circuit.components, state.mode]);

  // Live Tier 1 Nodal DC/RC Electrical Solver loop while RUNNING (30 Hz)
  useEffect(() => {
    if (state.mode !== 'RUNNING') return;

    const tickElectrical = () => {
      const circuit = latestCircuitRef.current;
      const unoPinVoltages =
        circuit.board === 'uno' ? runnerRef.current?.getLiveUnoPinVoltages() : undefined;
      const res = solveCircuitElectrical(circuit, {
        dtSec: 0.033,
        memory: solverMemoryRef.current,
        pressedButtonIds: pressedButtonsRef.current,
        pressedKeypadKeys: pressedKeypadKeysRef.current,
        unoPinVoltages,
      });

      if (res.newlyBlownFuseIds.length > 0) {
        for (const fuseId of res.newlyBlownFuseIds) {
          dispatch({
            type: 'SET_LIVE_SENSOR_VALUE',
            payload: { id: fuseId, type: 'fuse', blown: true },
          });
        }
        showToast(
          'error',
          'A safety fuse melted to protect your circuit from too much current. Add a resistor and replace the fuse.'
        );
      }

      // Append latest CH1 voltage sample to each oscilloscope's rolling 90-point buffer
      for (const comp of circuit.components) {
        if (comp.type === 'oscilloscope') {
          const v = res.components[comp.id]?.voltageDropV ?? 0;
          const buf = scopeBuffersRef.current[comp.id] ?? [];
          const nextBuf = buf.length >= 90 ? [...buf.slice(buf.length - 89), v] : [...buf, v];
          scopeBuffersRef.current[comp.id] = nextBuf;
        }
      }

      setComponentRuntime((prev) => {
        const next: Record<string, LiveComponentRuntimeState> =
          circuit.board === 'none' ? {} : { ...prev };

        for (const [compId, reading] of Object.entries(res.components)) {
          const existing = next[compId] ?? {};
          const scopeBuf = scopeBuffersRef.current[compId];
          next[compId] = {
            ...existing,
            ...(reading.ledLit !== undefined
              ? {
                  ledLit: circuit.board === 'none' ? reading.ledLit : Boolean(existing.ledLit || reading.ledLit),
                  ledBrightness:
                    circuit.board === 'none'
                      ? reading.ledBrightness
                      : Math.max(existing.ledBrightness ?? 0, reading.ledBrightness ?? 0),
                }
              : {}),
            ...(reading.overCurrent !== undefined ? { overCurrent: reading.overCurrent } : {}),
            ...(reading.fuseBlown !== undefined ? { fuseBlown: reading.fuseBlown } : {}),
            ...(reading.reversePolarity !== undefined
              ? { reversePolarity: reading.reversePolarity }
              : {}),
            ...(reading.meterDisplay !== undefined
              ? {
                  meterDisplay: reading.meterDisplay,
                  continuityBeep: reading.continuityBeep,
                }
              : {}),
            ...(reading.psuMode !== undefined
              ? {
                  psuVoltageV: reading.psuVoltageV,
                  psuCurrentA: reading.psuCurrentA,
                  psuMode: reading.psuMode,
                }
              : {}),
            ...(reading.relayEnergized !== undefined
              ? { relayEnergized: reading.relayEnergized }
              : {}),
            ...(reading.gasPowerLed !== undefined
              ? {
                  gasPowerLed: circuit.board === 'none' ? reading.gasPowerLed : Boolean(existing.gasPowerLed || reading.gasPowerLed),
                  gasDigitalLed: circuit.board === 'none' ? reading.gasDigitalLed : Boolean(existing.gasDigitalLed || reading.gasDigitalLed),
                }
              : {}),
            ...(reading.bulbBrightness !== undefined
              ? { bulbBrightness: reading.bulbBrightness }
              : {}),
            ...(reading.motorVibrating !== undefined
              ? { motorVibrating: reading.motorVibrating }
              : {}),
            ...(reading.motorRpm !== undefined
              ? (() => {
                  const prevAngle = motorAnglesRef.current[compId] ?? 0;
                  const deltaDeg = (reading.motorRpm / 60) * 360 * 0.033;
                  const nextAngle = (prevAngle + deltaDeg) % 360;
                  motorAnglesRef.current[compId] = nextAngle;
                  return { motorRpm: reading.motorRpm, motorAngleDeg: nextAngle };
                })()
              : {}),
            ...(reading.rgbRed !== undefined
              ? {
                  rgbRed: circuit.board === 'none' ? reading.rgbRed : Math.max(existing.rgbRed ?? 0, reading.rgbRed),
                  rgbGreen: circuit.board === 'none' ? reading.rgbGreen : Math.max(existing.rgbGreen ?? 0, reading.rgbGreen ?? 0),
                  rgbBlue: circuit.board === 'none' ? reading.rgbBlue : Math.max(existing.rgbBlue ?? 0, reading.rgbBlue ?? 0),
                }
              : {}),
            ...(reading.sevenSegValues !== undefined && circuit.board === 'none'
              ? { sevenSegValues: reading.sevenSegValues }
              : {}),
            ...(scopeBuf !== undefined ? { scopeSamples: scopeBuf } : {}),
            ...(circuit.board === 'none' && reading.buzzerActive !== undefined
              ? { buzzerActive: reading.buzzerActive }
              : {}),
          };
        }

        if (circuit.board === 'none') {
          for (const btnId of pressedButtonsRef.current) {
            next[btnId] = { ...(next[btnId] ?? {}), buttonPressed: true };
          }
        }
        return next;
      });
    };

    tickElectrical();
    const timer = window.setInterval(tickElectrical, 33);
    return () => window.clearInterval(timer);
  }, [state.mode, showToast]);

  // Keyboard shortcuts: Escape, Ctrl/Cmd+Z Undo, and Delete/Backspace
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!isCircuitEditable(state.mode)) return;

      if (e.key === 'Escape') {
        setDraftWireStart(null);
        return;
      }

      const activeEl = document.activeElement;
      const inFormField =
        activeEl !== null &&
        (activeEl.tagName === 'INPUT' ||
          activeEl.tagName === 'TEXTAREA' ||
          activeEl.tagName === 'SELECT');

      if (inFormField) return;

      if ((e.ctrlKey || e.metaKey) && (e.key === '=' || e.key === '+')) {
        e.preventDefault();
        setCanvasZoom((prev) => Math.min(2.0, Math.round((prev + 0.15) * 100) / 100));
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key === '-') {
        e.preventDefault();
        setCanvasZoom((prev) => Math.max(0.45, Math.round((prev - 0.15) * 100) / 100));
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key === '0') {
        e.preventDefault();
        setCanvasZoom(1);
        setCanvasPan({ x: 0, y: 0 });
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        if (state.pastCircuits.length > 0) {
          e.preventDefault();
          setSelectedComponentId(null);
          setSelectedWireId(null);
          setDraftWireStart(null);
          dispatch({ type: 'UNDO' });
        }
        return;
      }

      if (
        (e.ctrlKey || e.metaKey) &&
        (e.key.toLowerCase() === 'y' || (e.key.toLowerCase() === 'z' && e.shiftKey))
      ) {
        if (state.futureCircuits.length > 0) {
          e.preventDefault();
          setSelectedComponentId(null);
          setSelectedWireId(null);
          setDraftWireStart(null);
          dispatch({ type: 'REDO' });
        }
        return;
      }

      if (e.key !== 'Delete' && e.key !== 'Backspace') return;

      if (selectedWireId) {
        e.preventDefault();
        dispatch({ type: 'REMOVE_WIRE', payload: { id: selectedWireId } });
        setSelectedWireId(null);
        return;
      }

      if (selectedComponentId) {
        e.preventDefault();
        dispatch({ type: 'REMOVE_COMPONENT', payload: { id: selectedComponentId } });
        setSelectedComponentId(null);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    selectedComponentId,
    selectedWireId,
    state.mode,
    state.pastCircuits.length,
    state.futureCircuits.length,
  ]);

  const handleUndo = useCallback(() => {
    setSelectedComponentId(null);
    setSelectedWireId(null);
    setDraftWireStart(null);
    dispatch({ type: 'UNDO' });
  }, []);

  const handleRedo = useCallback(() => {
    setSelectedComponentId(null);
    setSelectedWireId(null);
    setDraftWireStart(null);
    dispatch({ type: 'REDO' });
  }, []);

  const activePresetId: SandboxPresetId | 'custom' = (() => {
    for (const id of SANDBOX_PRESET_IDS) {
      if (SANDBOX_PRESETS[id].circuit.name === state.circuit.name) {
        return id;
      }
    }
    return 'custom';
  })();

  const handleSelectPreset = useCallback(
    (presetId: SandboxPresetId) => {
      setSelectedComponentId(null);
      setSelectedWireId(null);
      setDraftWireStart(null);
      dispatch({
        type: 'LOAD_CIRCUIT',
        payload: { circuit: clonePresetCircuit(presetId) },
      });
      showToast('info', 'Starter circuit loaded onto your workbench.');
    },
    [showToast]
  );

  const handleSpawnComponent = useCallback(
    (type: ComponentType) => {
      if (!isCircuitEditable(state.mode)) return;

      const existingIds = new Set(state.circuit.components.map((c) => c.id));
      let idx = state.circuit.components.filter((c) => c.type === type).length + 1;
      let candidateId = `${type}-${idx}`;
      while (existingIds.has(candidateId)) {
        idx++;
        candidateId = `${type}-${idx}`;
      }

      const offsetStep = (spawnCounterRef.current++ - 1) % 6;
      const spawnX = 530 + offsetStep * 26;
      const spawnY = 120 + offsetStep * 34;

      const newComponent = {
        id: candidateId,
        type,
        label: `${STUDENT_PART_PROFILES[type].friendlyName} ${idx}`,
        x: spawnX,
        y: spawnY,
        props: createDefaultComponentProps(type),
      } as SandboxComponent;

      dispatch({ type: 'ADD_COMPONENT', payload: newComponent });
      setSelectedWireId(null);
      setDraftWireStart(null);
      setSelectedComponentId(candidateId);
    },
    [state.mode, state.circuit.components]
  );

  const handleSetBoard = useCallback(
    (nextBoard: SupportedBoardId) => {
      if (!isCircuitEditable(state.mode)) return;
      setSelectedWireId(null);
      setDraftWireStart(null);
      dispatch({ type: 'SET_BOARD', payload: { board: nextBoard } });
      showToast(
        'info',
        nextBoard === 'uno'
          ? 'Arduino Uno board placed onto your workbench.'
          : 'Arduino Uno board removed so you can wire standalone circuits.'
      );
    },
    [state.mode, showToast]
  );

  const handleCreateWire = useCallback(
    (from: WireEndpoint, to: WireEndpoint, color: string) => {
      const existingIds = new Set(state.circuit.wires.map((w) => w.id));
      let idx = wireCounterRef.current++;
      let wireId = `wire-${idx}`;
      while (existingIds.has(wireId)) {
        idx = wireCounterRef.current++;
        wireId = `wire-${idx}`;
      }

      dispatch({
        type: 'ADD_WIRE',
        payload: {
          id: wireId,
          from,
          to,
          color,
        },
      });
      setSelectedComponentId(null);
      setSelectedWireId(wireId);
    },
    [state.circuit.wires]
  );

  const handleDeleteComponent = useCallback((id: string) => {
    dispatch({ type: 'REMOVE_COMPONENT', payload: { id } });
    setSelectedComponentId((prev) => (prev === id ? null : prev));
    setDraftWireStart(null);
  }, []);

  const handleDeleteWire = useCallback((wireId: string) => {
    dispatch({ type: 'REMOVE_WIRE', payload: { id: wireId } });
    setSelectedWireId((prev) => (prev === wireId ? null : prev));
  }, []);

  const handleExportJson = useCallback(() => {
    exportCircuitJson(state.circuit);
    showToast(
      'info',
      `Saved "${state.circuit.name ?? 'Untitled'}" to your downloads folder.`
    );
  }, [state.circuit, showToast]);

  const handleImportJsonFile = useCallback(
    (file: File) => {
      const reader = new FileReader();
      reader.onload = () => {
        const parsed = parseCircuitJson(String(reader.result ?? ''));
        if (!parsed.ok) {
          showToast('error', `We could not open that file: ${parsed.error}`);
          return;
        }
        setSelectedComponentId(null);
        setSelectedWireId(null);
        setDraftWireStart(null);
        dispatch({ type: 'LOAD_CIRCUIT', payload: { circuit: parsed.state } });
        showToast(
          'info',
          `Opened "${parsed.state.name ?? file.name}" on your workbench.`
        );
      };
      reader.onerror = () => {
        showToast('error', `We could not read "${file.name}" from your computer.`);
      };
      reader.readAsText(file);
    },
    [showToast]
  );

  // ─── Start / Stop Live Simulation Execution ─────────────────────────────────

  const handleStartSimulation = useCallback(async () => {
    setDraftWireStart(null);
    setSelectedWireId(null);

    const issues = validateCircuit(state.circuit);
    if (hasBlockingValidationErrors(issues)) {
      dispatch({ type: 'START_VALIDATION' });
      setValidationPopoverOpen(true);
      return;
    }

    tearDownRunner();

    // Boardless circuit mode: skip C++ sketch compilation and power up directly
    if (state.circuit.board === 'none') {
      setSerialEntries([]);
      dispatch({ type: 'SET_MODE', payload: { mode: 'RUNNING' } });
      return;
    }

    const currentSession = ++compileSessionRef.current;
    dispatch({ type: 'START_COMPILING' });

    const result = await compileSketch(state.circuit.sketch);

    if (compileSessionRef.current !== currentSession) {
      return;
    }

    if (!result.success || !result.hex) {
      const errText = result.error ?? 'Your Arduino sketch had a code mistake.';
      dispatch({ type: 'COMPILE_FAILED', payload: { error: errText } });
      setCodeDrawerOpen(true);
      showToast(
        'error',
        'Your code needs a quick fix before it can run. Check the red box in the Code panel.'
      );
      return;
    }

    try {
      setSerialEntries([]);
      const runner = new NetlistRunner(result.hex, state.circuit, {
        onSnapshot: (snap) => {
          setUnoRuntime(snap.uno);
          setComponentRuntime(snap.components);
        },
        onSerialLine: (line) => {
          setSerialEntries((prev) => {
            const next = [
              ...prev,
              {
                id: serialIdRef.current++,
                timestamp: formatSerialTimestamp(),
                text: line,
              },
            ];
            return next.length > 300 ? next.slice(next.length - 300) : next;
          });
        },
      });

      runnerRef.current = runner;
      dispatch({ type: 'COMPILE_SUCCEEDED', payload: { hex: result.hex } });
      runner.start();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      dispatch({
        type: 'COMPILE_FAILED',
        payload: { error: `Simulation startup issue: ${msg}` },
      });
      setCodeDrawerOpen(true);
    }
  }, [state.circuit, tearDownRunner, showToast]);

  const handleStopSimulation = useCallback(() => {
    tearDownRunner();
    dispatch({ type: 'STOP_SIMULATION' });
  }, [tearDownRunner]);

  const handleButtonPress = useCallback((componentId: string) => {
    pressedButtonsRef.current.add(componentId);
    runnerRef.current?.setButtonPressed(componentId, true);
  }, []);

  const handleButtonRelease = useCallback((componentId: string) => {
    pressedButtonsRef.current.delete(componentId);
    runnerRef.current?.setButtonPressed(componentId, false);
  }, []);

  const handleKeypadPress = useCallback((componentId: string, row: number, column: number) => {
    let set = pressedKeypadKeysRef.current.get(componentId);
    if (!set) {
      set = new Set();
      pressedKeypadKeysRef.current.set(componentId, set);
    }
    set.add(`${row}:${column}`);
    runnerRef.current?.setKeypadKeyPressed(componentId, row, column, true);
  }, []);

  const handleKeypadRelease = useCallback((componentId: string, row: number, column: number) => {
    pressedKeypadKeysRef.current.get(componentId)?.delete(`${row}:${column}`);
    runnerRef.current?.setKeypadKeyPressed(componentId, row, column, false);
  }, []);

  const handleIrRemotePress = useCallback(
    (_remoteId: string, key: string, irCode: number) => {
      const irSensors = latestCircuitRef.current.components.filter((c) => c.type === 'ir-sensor');
      for (const s of irSensors) {
        dispatch({
          type: 'SET_LIVE_SENSOR_VALUE',
          payload: { id: s.id, type: 'ir-sensor', signalActive: true, lastCode: irCode },
        });
      }
      showToast(
        'info',
        `IR Remote transmitted button "${key.toUpperCase()}" (code 0x${irCode.toString(16).toUpperCase()}) to your workbench.`
      );
    },
    [showToast]
  );

  const handleIrRemoteRelease = useCallback(() => {
    const irSensors = latestCircuitRef.current.components.filter((c) => c.type === 'ir-sensor');
    for (const s of irSensors) {
      dispatch({
        type: 'SET_LIVE_SENSOR_VALUE',
        payload: { id: s.id, type: 'ir-sensor', signalActive: false },
      });
    }
  }, []);

  return (
    <div className="rb-sandbox-shell" data-theme={theme}>
      <TopToolbar
        circuitName={state.circuit.name ?? ''}
        components={state.circuit.components}
        mode={state.mode}
        canUndo={state.pastCircuits.length > 0}
        canRedo={state.futureCircuits.length > 0}
        validationIssues={state.validationIssues}
        validationPopoverOpen={validationPopoverOpen}
        codeDrawerOpen={codeDrawerOpen}
        onRenameCircuit={(name) =>
          dispatch({ type: 'RENAME_CIRCUIT', payload: { name } })
        }
        onUndo={handleUndo}
        onRedo={handleRedo}
        onExportJson={handleExportJson}
        onImportJsonFile={handleImportJsonFile}
        onToggleValidationPopover={() => setValidationPopoverOpen((prev) => !prev)}
        onCloseValidationPopover={() => setValidationPopoverOpen(false)}
        onToggleCodeDrawer={() => setCodeDrawerOpen((prev) => !prev)}
        onStartSimulation={handleStartSimulation}
        onStopSimulation={handleStopSimulation}
        onOpenTour={() => setTourOpen(true)}
        theme={theme}
        onToggleTheme={handleToggleTheme}
      />

      {/* Full-Viewport Workbench Body */}
      <div
        style={{
          flex: 1,
          minHeight: 0,
          display: 'flex',
          position: 'relative',
          overflow: 'hidden',
        }}
      >
        {/* Working area: canvas plus floating part settings, resized when settings snap right */}
        <div
          ref={canvasAreaRef}
          style={{
            flex: 1,
            minWidth: 0,
            display: 'flex',
            position: 'relative',
            overflow: 'hidden',
          }}
        >
        <WorkbenchCanvas
          board={state.circuit.board}
          components={state.circuit.components}
          mode={state.mode}
          selectedComponentId={selectedComponentId}
          boardOrigin={boardOrigin}
          zoom={canvasZoom}
          pan={canvasPan}
          onChangeZoom={setCanvasZoom}
          onChangePan={setCanvasPan}
          onResetViewport={() => {
            setCanvasZoom(1);
            setCanvasPan({ x: 0, y: 0 });
          }}
          unoState={unoRuntime}
          runtimeByComponent={componentRuntime}
          onSelectComponent={(id) => {
            setSelectedComponentId(id);
            if (id !== null) {
              setSelectedWireId(null);
              setDraftWireStart(null);
            }
          }}
          onDragStartSnapshot={() => dispatch({ type: 'PUSH_UNDO_SNAPSHOT' })}
          onCanvasBackgroundClick={() => {
            setSelectedWireId(null);
            setDraftWireStart(null);
          }}
          onMoveBoard={(x, y) => dispatch({ type: 'MOVE_BOARD', payload: { x, y } })}
          onMoveComponent={(id, x, y) =>
            dispatch({ type: 'MOVE_COMPONENT', payload: { id, x, y } })
          }
          onUpdateSensorValue={(payload) =>
            dispatch({ type: 'SET_LIVE_SENSOR_VALUE', payload })
          }
          onButtonPress={handleButtonPress}
          onButtonRelease={handleButtonRelease}
          onKeypadPress={handleKeypadPress}
          onKeypadRelease={handleKeypadRelease}
          onIrRemotePress={handleIrRemotePress}
          onIrRemoteRelease={handleIrRemoteRelease}
          wireOverlay={
            <WireLayer
              board={state.circuit.board}
              components={state.circuit.components}
              wires={state.circuit.wires}
              mode={state.mode}
              boardOrigin={boardOrigin}
              zoom={canvasZoom}
              theme={theme}
              selectedWireId={selectedWireId}
              activeSignalColor={activeSignalColor}
              draftStart={draftWireStart}
              runtimeByComponent={componentRuntime}
              onChangeActiveSignalColor={setActiveSignalColor}
              onSetDraftStart={setDraftWireStart}
              onSelectWire={(wireId) => {
                setSelectedWireId(wireId);
                if (wireId !== null) {
                  setSelectedComponentId(null);
                }
              }}
              onCreateWire={handleCreateWire}
              onUpdateWireColor={(id, color) =>
                dispatch({ type: 'UPDATE_WIRE_COLOR', payload: { id, color } })
              }
              onDeleteWire={handleDeleteWire}
            />
          }
        />

        {/* Floating (moveable) part settings panel */}
        {selectedComponent && !inspectorSnapped && (
          <ComponentInspectorCard
            component={selectedComponent}
            mode={state.mode}
            isSnappedRight={false}
            floatingPos={inspectorPos}
            onChangeSnapped={handleChangeInspectorSnapped}
            onChangeFloatingPos={setInspectorPos}
            onPreviewSnapZone={setSnapPreview}
            getSnapContainerRect={getCanvasAreaRect}
            onUpdateProps={(payload) =>
              dispatch({ type: 'UPDATE_COMPONENT_PROPS', payload })
            }
            onUpdateSensorValue={(payload) =>
              dispatch({ type: 'SET_LIVE_SENSOR_VALUE', payload })
            }
            onDelete={handleDeleteComponent}
            onClose={() => setSelectedComponentId(null)}
          />
        )}

        {/* Right edge snap guide shown while dragging the panel close to the edge */}
        {snapPreview && !inspectorSnapped && (
          <div
            aria-hidden="true"
            style={{
              position: 'absolute',
              top: 0,
              right: 0,
              bottom: 0,
              width: '290px',
              backgroundColor: 'var(--rb-volt-soft)',
              borderLeft: '2px dashed var(--rb-border-olive)',
              zIndex: 44,
              pointerEvents: 'none',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'var(--rb-volt-ink)',
              fontSize: '13px',
              fontWeight: 700,
              fontFamily: 'var(--font-sans)',
            }}
          >
            Release to snap the settings here
          </div>
        )}
        </div>

        {/* Snapped (locked) part settings panel sits beside the canvas and shrinks the work area */}
        {selectedComponent && inspectorSnapped && (
          <ComponentInspectorCard
            component={selectedComponent}
            mode={state.mode}
            isSnappedRight
            floatingPos={inspectorPos}
            onChangeSnapped={handleChangeInspectorSnapped}
            onChangeFloatingPos={setInspectorPos}
            onPreviewSnapZone={setSnapPreview}
            getSnapContainerRect={getCanvasAreaRect}
            onUpdateProps={(payload) =>
              dispatch({ type: 'UPDATE_COMPONENT_PROPS', payload })
            }
            onUpdateSensorValue={(payload) =>
              dispatch({ type: 'SET_LIVE_SENSOR_VALUE', payload })
            }
            onDelete={handleDeleteComponent}
            onClose={() => setSelectedComponentId(null)}
          />
        )}

        <CodeSerialDrawer
          isOpen={codeDrawerOpen}
          circuit={state.circuit}
          sketch={state.circuit.sketch}
          mode={state.mode}
          compileError={state.errorMessage}
          serialEntries={serialEntries}
          onChangeSketch={(sketch) =>
            dispatch({ type: 'UPDATE_SKETCH', payload: { sketch } })
          }
          onSendSerial={(text) => {
            runnerRef.current?.sendSerialText(text);
            const cleanText = text.replace(/\r?\n$/, '');
            if (cleanText.length > 0) {
              setSerialEntries((prev) => {
                const next = [
                  ...prev,
                  {
                    id: serialIdRef.current++,
                    timestamp: formatSerialTimestamp(),
                    text: cleanText,
                    direction: 'rx' as const,
                  },
                ];
                return next.length > 250 ? next.slice(next.length - 250) : next;
              });
            }
          }}
          onClearSerial={() => setSerialEntries([])}
          onClose={() => setCodeDrawerOpen(false)}
        />

        <ComponentPalette
          isOpen={rightDockOpen}
          disabled={!isCircuitEditable(state.mode)}
          board={state.circuit.board}
          activePresetId={activePresetId}
          onToggleOpen={() => setRightDockOpen((prev) => !prev)}
          onSetBoard={handleSetBoard}
          onSpawnComponent={handleSpawnComponent}
          onObservePart={(target) => setObservedPart(target)}
          onSelectPreset={handleSelectPreset}
        />

        <PartObserverModal
          target={observedPart}
          board={state.circuit.board}
          editable={isCircuitEditable(state.mode)}
          onClose={() => setObservedPart(null)}
          onPlaceComponent={(type) => handleSpawnComponent(type)}
          onAddUnoBoard={() => handleSetBoard('uno')}
          onLoadCodeToEditor={(code) => {
            dispatch({ type: 'UPDATE_SKETCH', payload: { sketch: code } });
            setCodeDrawerOpen(true);
            showToast('info', 'Loaded the starter code into the Arduino Code panel.');
          }}
        />

        {toastMessage && (
          <div
            role="status"
            style={{
              position: 'absolute',
              bottom: '60px',
              right: rightDockOpen ? '340px' : '24px',
              transition: 'right 0.34s cubic-bezier(0.22, 1, 0.36, 1)',
              zIndex: 80,
              padding: '9px 14px',
              borderRadius: '8px',
              backgroundColor:
                toastMessage.kind === 'error'
                  ? 'var(--rb-error-banner-bg)'
                  : 'var(--rb-bg-panel)',
              border: `1px solid ${
                toastMessage.kind === 'error'
                  ? 'var(--rb-coral)'
                  : 'var(--rb-border-olive)'
              }`,
              color:
                toastMessage.kind === 'error'
                  ? 'var(--rb-coral-ink)'
                  : 'var(--rb-text-main)',
              fontFamily: 'var(--font-sans)',
              fontSize: '12.5px',
              fontWeight: 500,
              boxShadow: 'var(--rb-shadow-elevated)',
            }}
          >
            {toastMessage.text}
          </div>
        )}
      </div>

      <OnboardingTour
        isOpen={tourOpen}
        rightDockOpen={rightDockOpen}
        onEnsureRightDockOpen={() => setRightDockOpen(true)}
        onClose={() => setTourOpen(false)}
      />
    </div>
  );
};

export default SandboxPage;
