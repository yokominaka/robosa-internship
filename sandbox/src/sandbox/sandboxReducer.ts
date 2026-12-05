/**
 * Robosa 2D Arduino Sandbox — Mode-Locked State Machine Reducer (Netlist v2)
 */

import { isBreadboardType, isValidBreadboardHole } from './breadboardLayout';
import {
  isComponentType,
  isValidComponentPin,
  type MultimeterMode,
} from './componentRegistry';
import {
  CIRCUIT_SCHEMA_VERSION,
  SUPPORTED_BOARD_ID,
  type BoardPosition,
  type CircuitState,
  type ComponentPropsMap,
  type ComponentRotation,
  type ComponentType,
  type SandboxComponent,
  type SandboxExecutionMode,
  type SupportedBoardId,
  type ValidationIssue,
  type WireConnection,
  type WireEndpoint,
} from './types';
import { isUnoPinId } from './unoPinMap';
import { hasBlockingValidationErrors, validateCircuit } from './validateCircuit';
import {
  areSameEndpoint,
  isUnorderedSameWire,
  wireTouchesComponent,
  wireTouchesUno,
} from './wireUtils';

const MAX_UNDO_STEPS = 25;

export const DEFAULT_EMPTY_SKETCH = `void setup() {
  // Put your setup code here, to run once:
}

void loop() {
  // Put your main code here, to run repeatedly:
}
`;

export function createBlankCircuitState(sketch: string = DEFAULT_EMPTY_SKETCH): CircuitState {
  return {
    version: CIRCUIT_SCHEMA_VERSION,
    board: SUPPORTED_BOARD_ID,
    name: 'Blank Arduino Uno',
    components: [],
    wires: [],
    sketch,
  };
}

function cloneCircuitSnapshot(circuit: CircuitState): CircuitState {
  return {
    version: CIRCUIT_SCHEMA_VERSION,
    board: circuit.board,
    ...(circuit.name !== undefined ? { name: circuit.name } : {}),
    ...(circuit.boardPosition !== undefined
      ? { boardPosition: { ...circuit.boardPosition } }
      : {}),
    components: circuit.components.map((comp) => ({
      ...comp,
      props: { ...comp.props },
    })) as SandboxComponent[],
    wires: circuit.wires.map((wire) => ({
      ...wire,
      from: { ...wire.from },
      to: { ...wire.to },
    })),
    sketch: circuit.sketch,
  };
}

export interface SandboxStoreState {
  mode: SandboxExecutionMode;
  circuit: CircuitState;
  pastCircuits: CircuitState[];
  futureCircuits: CircuitState[];
  validationIssues: ValidationIssue[];
  compiledHex: string | null;
  errorMessage: string | null;
  lastBlockedAction: string | null;
}

export function createInitialSandboxState(
  initialCircuit: CircuitState = createBlankCircuitState()
): SandboxStoreState {
  return {
    mode: 'IDLE_EDIT',
    circuit: initialCircuit,
    pastCircuits: [],
    futureCircuits: [],
    validationIssues: validateCircuit(initialCircuit),
    compiledHex: null,
    errorMessage: null,
    lastBlockedAction: null,
  };
}

export function isCircuitEditable(mode: SandboxExecutionMode): boolean {
  return mode === 'IDLE_EDIT' || mode === 'ERROR';
}

// ─── Action Definitions ───────────────────────────────────────────────────────

export type LiveSensorValueUpdate =
  | { id: string; type: 'potentiometer'; value: number }
  | { id: string; type: 'ldr'; rawAdc: number }
  | { id: string; type: 'tmp36'; celsius: number }
  | { id: string; type: 'hcsr04'; distanceCm: number }
  | { id: string; type: 'slide-switch'; position: 'left' | 'right' }
  | {
      id: string;
      type: 'dip-switch-8';
      states: [boolean, boolean, boolean, boolean, boolean, boolean, boolean, boolean];
    }
  | { id: string; type: 'solar-cell'; sunlightPct: number }
  | { id: string; type: 'fuse'; blown: boolean }
  | { id: string; type: 'multimeter'; mode: MultimeterMode }
  | {
      id: string;
      type: 'bench-power-supply';
      voltageV?: number;
      currentLimitA?: number;
      outputEnabled?: boolean;
    }
  | {
      id: string;
      type: 'oscilloscope';
      timebaseMsPerDiv?: 1 | 5 | 20 | 100;
      voltsPerDiv?: 1 | 2 | 5;
    }
  | { id: string; type: 'ldr-bare'; lightPct: number }
  | { id: string; type: 'photodiode'; lightPct: number }
  | { id: string; type: 'ambient-light-sensor'; lightPct: number }
  | { id: string; type: 'flex-sensor'; bendDeg: number }
  | { id: string; type: 'force-sensor'; forceN: number }
  | { id: string; type: 'ir-sensor'; signalActive: boolean; lastCode?: number }
  | { id: string; type: 'pir-sensor'; motionDetected: boolean }
  | { id: string; type: 'soil-moisture'; moisturePct: number }
  | { id: string; type: 'gas-sensor'; gasPpm: number }
  | { id: string; type: 'tilt-sensor'; tilted: boolean };

export type SandboxMutationAction =
  | {
      type: 'PUSH_UNDO_SNAPSHOT';
    }
  | {
      type: 'UNDO';
    }
  | {
      type: 'REDO';
    }
  | {
      type: 'SET_BOARD';
      payload: {
        board: SupportedBoardId;
        boardPosition?: BoardPosition;
      };
    }
  | {
      type: 'ADD_COMPONENT';
      payload: SandboxComponent;
    }
  | {
      type: 'MOVE_BOARD';
      payload: {
        x: number;
        y: number;
      };
    }
  | {
      type: 'MOVE_COMPONENT';
      payload: {
        id: string;
        x: number;
        y: number;
        rotation?: ComponentRotation;
      };
    }
  | {
      type: 'UPDATE_COMPONENT_PROPS';
      payload: {
        id: string;
        label?: string;
        rotation?: ComponentRotation;
        props?: Partial<ComponentPropsMap[ComponentType]>;
      };
    }
  | {
      type: 'REMOVE_COMPONENT';
      payload: {
        id: string;
      };
    }
  | {
      type: 'ADD_WIRE';
      payload: WireConnection;
    }
  | {
      type: 'UPDATE_WIRE_COLOR';
      payload: {
        id: string;
        color: string;
      };
    }
  | {
      type: 'REMOVE_WIRE';
      payload: {
        id: string;
      };
    }
  | {
      type: 'UPDATE_SKETCH';
      payload: {
        sketch: string;
      };
    }
  | {
      type: 'RENAME_CIRCUIT';
      payload: {
        name: string;
      };
    }
  | {
      type: 'LOAD_CIRCUIT';
      payload: {
        circuit: CircuitState;
      };
    };

export type SandboxLifecycleAction =
  | {
      type: 'SET_LIVE_SENSOR_VALUE';
      payload: LiveSensorValueUpdate;
    }
  | {
      type: 'START_VALIDATION';
    }
  | {
      type: 'START_COMPILING';
    }
  | {
      type: 'COMPILE_SUCCEEDED';
      payload: {
        hex: string;
      };
    }
  | {
      type: 'COMPILE_FAILED';
      payload: {
        error: string;
      };
    }
  | {
      type: 'STOP_SIMULATION';
    }
  | {
      type: 'SET_MODE';
      payload: {
        mode: SandboxExecutionMode;
        errorMessage?: string | null;
      };
    };

export type SandboxAction = SandboxMutationAction | SandboxLifecycleAction;

const GUARDED_MUTATION_TYPES: ReadonlySet<SandboxAction['type']> = new Set<
  SandboxMutationAction['type']
>([
  'PUSH_UNDO_SNAPSHOT',
  'UNDO',
  'REDO',
  'SET_BOARD',
  'ADD_COMPONENT',
  'MOVE_BOARD',
  'MOVE_COMPONENT',
  'UPDATE_COMPONENT_PROPS',
  'REMOVE_COMPONENT',
  'ADD_WIRE',
  'UPDATE_WIRE_COLOR',
  'REMOVE_WIRE',
  'UPDATE_SKETCH',
  'RENAME_CIRCUIT',
  'LOAD_CIRCUIT',
]);

function isGuardedMutationAction(action: SandboxAction): action is SandboxMutationAction {
  return GUARDED_MUTATION_TYPES.has(action.type);
}

function appendUndoSnapshot(
  pastCircuits: readonly CircuitState[],
  current: CircuitState
): CircuitState[] {
  const next = [...pastCircuits, cloneCircuitSnapshot(current)];
  return next.length > MAX_UNDO_STEPS ? next.slice(next.length - MAX_UNDO_STEPS) : next;
}

function commitCircuitUpdate(
  state: SandboxStoreState,
  nextCircuit: CircuitState,
  recordUndo: boolean = false
): SandboxStoreState {
  return {
    ...state,
    mode: 'IDLE_EDIT',
    circuit: nextCircuit,
    pastCircuits: recordUndo
      ? appendUndoSnapshot(state.pastCircuits, state.circuit)
      : state.pastCircuits,
    futureCircuits: recordUndo ? [] : state.futureCircuits,
    validationIssues: validateCircuit(nextCircuit),
    compiledHex: null,
    errorMessage: null,
    lastBlockedAction: null,
  };
}

function isValidEndpointForCircuit(ep: WireEndpoint, circuit: CircuitState): boolean {
  switch (ep.kind) {
    case 'uno':
      return circuit.board === 'uno' && isUnoPinId(ep.unoPin);
    case 'component': {
      const comp = circuit.components.find((c) => c.id === ep.componentId);
      return Boolean(comp && isValidComponentPin(comp.type, ep.pinId));
    }
    case 'breadboard': {
      const bb = circuit.components.find((c) => c.id === ep.componentId);
      return Boolean(bb && isBreadboardType(bb.type) && isValidBreadboardHole(bb.type, ep.holeId));
    }
  }
}

export function sandboxReducer(
  state: SandboxStoreState,
  action: SandboxAction
): SandboxStoreState {
  if (isGuardedMutationAction(action) && !isCircuitEditable(state.mode)) {
    return {
      ...state,
      lastBlockedAction: `Blocked ${action.type} while mode is ${state.mode} (must be IDLE_EDIT).`,
    };
  }

  switch (action.type) {
    case 'PUSH_UNDO_SNAPSHOT': {
      return {
        ...state,
        pastCircuits: appendUndoSnapshot(state.pastCircuits, state.circuit),
        futureCircuits: [],
      };
    }

    case 'UNDO': {
      if (state.pastCircuits.length === 0) {
        return state;
      }
      const restored = state.pastCircuits[state.pastCircuits.length - 1];
      const remaining = state.pastCircuits.slice(0, -1);
      return {
        ...state,
        mode: 'IDLE_EDIT',
        circuit: restored,
        pastCircuits: remaining,
        futureCircuits: appendUndoSnapshot(state.futureCircuits, state.circuit),
        validationIssues: validateCircuit(restored),
        compiledHex: null,
        errorMessage: null,
        lastBlockedAction: null,
      };
    }

    case 'REDO': {
      if (state.futureCircuits.length === 0) {
        return state;
      }
      const restored = state.futureCircuits[state.futureCircuits.length - 1];
      const remainingFuture = state.futureCircuits.slice(0, -1);
      return {
        ...state,
        mode: 'IDLE_EDIT',
        circuit: restored,
        pastCircuits: appendUndoSnapshot(state.pastCircuits, state.circuit),
        futureCircuits: remainingFuture,
        validationIssues: validateCircuit(restored),
        compiledHex: null,
        errorMessage: null,
        lastBlockedAction: null,
      };
    }

    case 'SET_BOARD': {
      const { board, boardPosition } = action.payload;
      if (state.circuit.board === board && boardPosition === undefined) {
        return state;
      }
      const nextWires =
        board === 'none'
          ? state.circuit.wires.filter((w) => !wireTouchesUno(w))
          : state.circuit.wires;
      const nextCircuit: CircuitState = {
        ...state.circuit,
        board,
        ...(boardPosition !== undefined ? { boardPosition } : {}),
        wires: nextWires,
      };
      return commitCircuitUpdate(state, nextCircuit, true);
    }

    case 'ADD_COMPONENT': {
      const incoming = action.payload;
      if (!incoming.id || !isComponentType(incoming.type)) {
        return state;
      }
      if (state.circuit.components.some((c) => c.id === incoming.id)) {
        return state;
      }
      const nextCircuit: CircuitState = {
        ...state.circuit,
        components: [...state.circuit.components, incoming],
      };
      return commitCircuitUpdate(state, nextCircuit, true);
    }

    case 'MOVE_BOARD': {
      const { x, y } = action.payload;
      return commitCircuitUpdate(
        state,
        {
          ...state.circuit,
          boardPosition: { x, y },
        },
        false
      );
    }

    case 'MOVE_COMPONENT': {
      const { id, x, y, rotation } = action.payload;
      let found = false;
      const nextComponents = state.circuit.components.map((comp) => {
        if (comp.id !== id) return comp;
        found = true;
        return {
          ...comp,
          x,
          y,
          ...(rotation !== undefined ? { rotation } : {}),
        };
      });
      if (!found) return state;
      return commitCircuitUpdate(
        state,
        {
          ...state.circuit,
          components: nextComponents,
        },
        false
      );
    }

    case 'UPDATE_COMPONENT_PROPS': {
      const { id, label, rotation, props } = action.payload;
      let found = false;
      const nextComponents = state.circuit.components.map((comp) => {
        if (comp.id !== id) return comp;
        found = true;
        return {
          ...comp,
          ...(label !== undefined ? { label } : {}),
          ...(rotation !== undefined ? { rotation } : {}),
          props: props ? ({ ...comp.props, ...props } as typeof comp.props) : comp.props,
        } as SandboxComponent;
      });
      if (!found) return state;
      return commitCircuitUpdate(
        state,
        {
          ...state.circuit,
          components: nextComponents,
        },
        true
      );
    }

    case 'REMOVE_COMPONENT': {
      const { id } = action.payload;
      const nextComponents = state.circuit.components.filter((c) => c.id !== id);
      if (nextComponents.length === state.circuit.components.length) {
        return state;
      }
      const nextWires = state.circuit.wires.filter((w) => !wireTouchesComponent(w, id));
      return commitCircuitUpdate(
        state,
        {
          ...state.circuit,
          components: nextComponents,
          wires: nextWires,
        },
        true
      );
    }

    case 'ADD_WIRE': {
      const wire = action.payload;
      if (!wire.id || areSameEndpoint(wire.from, wire.to)) {
        return state;
      }
      if (
        !isValidEndpointForCircuit(wire.from, state.circuit) ||
        !isValidEndpointForCircuit(wire.to, state.circuit)
      ) {
        return state;
      }
      // Prevent exact duplicate wire between the same pair of endpoints
      const filteredWires = state.circuit.wires.filter(
        (existing) =>
          existing.id !== wire.id &&
          !isUnorderedSameWire(existing.from, existing.to, wire.from, wire.to)
      );
      return commitCircuitUpdate(
        state,
        {
          ...state.circuit,
          wires: [...filteredWires, wire],
        },
        true
      );
    }

    case 'UPDATE_WIRE_COLOR': {
      const { id, color } = action.payload;
      let found = false;
      const nextWires = state.circuit.wires.map((w) => {
        if (w.id !== id) return w;
        found = true;
        return { ...w, color };
      });
      if (!found) return state;
      return commitCircuitUpdate(
        state,
        {
          ...state.circuit,
          wires: nextWires,
        },
        true
      );
    }

    case 'REMOVE_WIRE': {
      const { id } = action.payload;
      const nextWires = state.circuit.wires.filter((w) => w.id !== id);
      if (nextWires.length === state.circuit.wires.length) {
        return state;
      }
      return commitCircuitUpdate(
        state,
        {
          ...state.circuit,
          wires: nextWires,
        },
        true
      );
    }

    case 'UPDATE_SKETCH': {
      const nextCircuit: CircuitState = {
        ...state.circuit,
        sketch: action.payload.sketch,
      };
      return {
        ...state,
        mode: 'IDLE_EDIT',
        circuit: nextCircuit,
        validationIssues: validateCircuit(nextCircuit),
        compiledHex: null,
        lastBlockedAction: null,
      };
    }

    case 'RENAME_CIRCUIT': {
      return commitCircuitUpdate(
        state,
        {
          ...state.circuit,
          name: action.payload.name,
        },
        false
      );
    }

    case 'LOAD_CIRCUIT': {
      const loaded = cloneCircuitSnapshot(action.payload.circuit);
      return commitCircuitUpdate(state, loaded, true);
    }

    case 'SET_LIVE_SENSOR_VALUE': {
      if (!isCircuitEditable(state.mode) && state.mode !== 'RUNNING') {
        return state;
      }
      const update = action.payload;
      let changed = false;
      const nextComponents = state.circuit.components.map((comp) => {
        if (comp.id !== update.id || comp.type !== update.type) return comp;
        changed = true;
        switch (update.type) {
          case 'potentiometer':
            return {
              ...comp,
              props: { value: Math.min(1023, Math.max(0, Math.round(update.value))) },
            };
          case 'ldr':
            return {
              ...comp,
              props: { rawAdc: Math.min(1023, Math.max(0, Math.round(update.rawAdc))) },
            };
          case 'tmp36':
            return {
              ...comp,
              props: {
                celsius: Math.min(125, Math.max(-40, Math.round(update.celsius * 10) / 10)),
              },
            };
          case 'hcsr04':
            return {
              ...comp,
              props: {
                distanceCm: Math.min(400, Math.max(2, Math.round(update.distanceCm))),
              },
            };
          case 'slide-switch':
            return {
              ...comp,
              props: { position: update.position },
            };
          case 'dip-switch-8':
            return {
              ...comp,
              props: { states: [...update.states] },
            };
          case 'solar-cell':
            return {
              ...comp,
              props: {
                sunlightPct: Math.min(100, Math.max(0, Math.round(update.sunlightPct))),
              },
            };
          case 'fuse':
            return {
              ...comp,
              props: {
                ...comp.props,
                blown: update.blown,
              },
            };
          case 'multimeter':
            return {
              ...comp,
              props: { mode: update.mode },
            };
          case 'bench-power-supply': {
            if (comp.type !== 'bench-power-supply') return comp;
            return {
              ...comp,
              props: {
                voltageV:
                  update.voltageV !== undefined
                    ? Math.min(30, Math.max(0, Math.round(update.voltageV * 10) / 10))
                    : comp.props.voltageV,
                currentLimitA:
                  update.currentLimitA !== undefined
                    ? Math.min(5, Math.max(0.05, Math.round(update.currentLimitA * 100) / 100))
                    : comp.props.currentLimitA,
                outputEnabled:
                  update.outputEnabled !== undefined
                    ? update.outputEnabled
                    : comp.props.outputEnabled,
              },
            };
          }
          case 'oscilloscope': {
            if (comp.type !== 'oscilloscope') return comp;
            return {
              ...comp,
              props: {
                timebaseMsPerDiv: update.timebaseMsPerDiv ?? comp.props.timebaseMsPerDiv,
                voltsPerDiv: update.voltsPerDiv ?? comp.props.voltsPerDiv,
              },
            };
          }
          case 'ldr-bare':
          case 'photodiode':
          case 'ambient-light-sensor':
            return {
              ...comp,
              props: { lightPct: Math.min(100, Math.max(0, Math.round(update.lightPct))) },
            };
          case 'flex-sensor':
            return {
              ...comp,
              props: { bendDeg: Math.min(90, Math.max(0, Math.round(update.bendDeg))) },
            };
          case 'force-sensor':
            return {
              ...comp,
              props: { forceN: Math.min(10, Math.max(0, Math.round(update.forceN * 10) / 10)) },
            };
          case 'ir-sensor': {
            if (comp.type !== 'ir-sensor') return comp;
            return {
              ...comp,
              props: {
                signalActive: update.signalActive,
                lastCode: update.lastCode ?? comp.props.lastCode,
              },
            };
          }
          case 'pir-sensor':
            return { ...comp, props: { motionDetected: update.motionDetected } };
          case 'soil-moisture':
            return {
              ...comp,
              props: { moisturePct: Math.min(100, Math.max(0, Math.round(update.moisturePct))) },
            };
          case 'gas-sensor':
            return {
              ...comp,
              props: { gasPpm: Math.min(1000, Math.max(0, Math.round(update.gasPpm))) },
            };
          case 'tilt-sensor':
            return { ...comp, props: { tilted: update.tilted } };
        }
      }) as SandboxComponent[];

      if (!changed) return state;
      return {
        ...state,
        circuit: {
          ...state.circuit,
          components: nextComponents,
        },
      };
    }

    case 'START_VALIDATION': {
      const issues = validateCircuit(state.circuit);
      if (hasBlockingValidationErrors(issues)) {
        const errorCount = issues.filter((i) => i.severity === 'error').length;
        return {
          ...state,
          mode: 'ERROR',
          validationIssues: issues,
          compiledHex: null,
          errorMessage: `Please check ${errorCount} wiring connection(s) before running your circuit.`,
          lastBlockedAction: null,
        };
      }
      return {
        ...state,
        mode: 'VALIDATING',
        validationIssues: issues,
        compiledHex: null,
        errorMessage: null,
        lastBlockedAction: null,
      };
    }

    case 'START_COMPILING': {
      const issues = validateCircuit(state.circuit);
      if (hasBlockingValidationErrors(issues)) {
        const errorCount = issues.filter((i) => i.severity === 'error').length;
        return {
          ...state,
          mode: 'ERROR',
          validationIssues: issues,
          compiledHex: null,
          errorMessage: `Please check ${errorCount} wiring connection(s) before running your circuit.`,
          lastBlockedAction: null,
        };
      }
      return {
        ...state,
        mode: 'COMPILING',
        validationIssues: issues,
        errorMessage: null,
        lastBlockedAction: null,
      };
    }

    case 'COMPILE_SUCCEEDED': {
      if (state.mode !== 'COMPILING' && state.mode !== 'VALIDATING') {
        return state;
      }
      return {
        ...state,
        mode: 'RUNNING',
        compiledHex: action.payload.hex,
        errorMessage: null,
        lastBlockedAction: null,
      };
    }

    case 'COMPILE_FAILED': {
      return {
        ...state,
        mode: 'ERROR',
        compiledHex: null,
        errorMessage: action.payload.error,
        lastBlockedAction: null,
      };
    }

    case 'STOP_SIMULATION': {
      return {
        ...state,
        mode: 'IDLE_EDIT',
        errorMessage: null,
        lastBlockedAction: null,
      };
    }

    case 'SET_MODE': {
      const { mode, errorMessage } = action.payload;
      return {
        ...state,
        mode,
        errorMessage:
          mode === 'ERROR'
            ? errorMessage ?? state.errorMessage ?? 'Simulation paused so you can check your circuit.'
            : errorMessage ?? null,
        lastBlockedAction: null,
      };
    }

    default: {
      const _exhaustive: never = action;
      return _exhaustive;
    }
  }
}
