/**
 * Robosa 2D Arduino Sandbox — Core Schema & Generalized Netlist v2 Types
 *
 * Supports generalized `WireEndpoint`s (`uno`, `component`, `breadboard`),
 * optional host microcontroller (`board: 'uno' | 'none'`), and seamless
 * backward-compatible upgrading from Schema v1.
 */

import type {
  AnyComponentPinId,
  ComponentPinIdMap,
  ComponentPropsMap,
  ComponentType,
  PaletteCategoryId,
} from './componentRegistry';
import type {
  UnoAnalogPinId,
  UnoDigitalPinId,
  UnoPinId,
  UnoPowerPinId,
  UnoSignalPinId,
} from './unoPinMap';

export type {
  AnyComponentPinId,
  ComponentPinIdMap,
  ComponentPropsMap,
  ComponentType,
  PaletteCategoryId,
  UnoAnalogPinId,
  UnoDigitalPinId,
  UnoPinId,
  UnoPowerPinId,
  UnoSignalPinId,
};

// ─── Execution State Machine Modes ────────────────────────────────────────────

export const SANDBOX_EXECUTION_MODES = [
  'IDLE_EDIT',
  'VALIDATING',
  'COMPILING',
  'RUNNING',
  'ERROR',
] as const;

export type SandboxExecutionMode = (typeof SANDBOX_EXECUTION_MODES)[number];

// ─── Circuit Schema Constants & Entities (Netlist v2) ─────────────────────────

export const CIRCUIT_SCHEMA_VERSION = 2 as const;
export const LEGACY_CIRCUIT_SCHEMA_VERSION = 1 as const;
export const SUPPORTED_BOARD_ID = 'uno' as const;

export type SupportedBoardId = 'uno' | 'none';

export type ComponentRotation = 0 | 90 | 180 | 270;

export interface SandboxComponentBase<T extends ComponentType = ComponentType> {
  id: string;
  type: T;
  x: number;
  y: number;
  rotation?: ComponentRotation;
  label?: string;
  props: ComponentPropsMap[T];
}

export type SandboxComponent = {
  [K in ComponentType]: SandboxComponentBase<K>;
}[ComponentType];

export type WireEndpoint =
  | {
      kind: 'uno';
      unoPin: UnoPinId;
      socketKey?: string;
    }
  | {
      kind: 'component';
      componentId: string;
      pinId: AnyComponentPinId;
    }
  | {
      kind: 'breadboard';
      componentId: string;
      holeId: string;
    };

export interface WireConnection {
  id: string;
  from: WireEndpoint;
  to: WireEndpoint;
  color?: string;
  waypoints?: Array<{ x: number; y: number }>;
}

export interface BoardPosition {
  x: number;
  y: number;
}

export interface CircuitState {
  version: typeof CIRCUIT_SCHEMA_VERSION;
  board: SupportedBoardId;
  name?: string;
  boardPosition?: BoardPosition;
  components: SandboxComponent[];
  wires: WireConnection[];
  sketch: string;
}

// ─── Netlist Validation Issue Schema ──────────────────────────────────────────

export type ValidationSeverity = 'error' | 'warning';

export type ValidationIssueCode =
  | 'PIN_CONFLICT'
  | 'MISSING_GROUND'
  | 'MISSING_POWER'
  | 'UART_PIN_IN_USE';

export interface ValidationIssue {
  code: ValidationIssueCode;
  severity: ValidationSeverity;
  message: string;
  unoPin?: UnoPinId;
  componentId?: string;
  componentPin?: AnyComponentPinId;
  wireIds?: string[];
}
