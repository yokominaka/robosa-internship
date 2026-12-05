/**
 * Robosa 2D Arduino Sandbox — Pure Netlist Validator (Netlist v2)
 *
 * Uses `buildEquipotentialNetlist(state)` so multi-hop connections (such as an LED
 * wired through a series `resistor` or `slide-switch` to Uno `GND` or `D13`) are
 * validated accurately, and standalone (`board === 'none'`) circuits skip Uno-only rules.
 */

import { COMPONENT_REGISTRY, isComponentType } from './componentRegistry';
import type { CircuitState, ValidationIssue } from './types';
import {
  UNO_PIN_IDS,
  UNO_PIN_MAP,
  isUnoPositiveSupplyPin,
  isUnoPowerRailPin,
} from './unoPinMap';
import { buildEquipotentialNetlist, formatWireSummaryLabel } from './wireUtils';

export function sketchUsesSerialBegin(sketch: string): boolean {
  if (!sketch) return false;
  const stripped = sketch
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/\/\/.*$/gm, ' ')
    .replace(/"(?:\\.|[^"\\])*"/g, '""')
    .replace(/'(?:\\.|[^'\\])*'/g, "''");

  return /\bSerial\s*\.\s*begin\s*\(/.test(stripped);
}

export function hasBlockingValidationErrors(issues: readonly ValidationIssue[]): boolean {
  return issues.some((issue) => issue.severity === 'error');
}

export function validateCircuit(state: CircuitState): ValidationIssue[] {
  const issues: ValidationIssue[] = [];

  // Standalone boardless circuits (Milestone 3+ battery/breadboard/logic mode)
  // skip Arduino Uno header pin checks.
  if (state.board === 'none') {
    return issues;
  }

  const netlist = buildEquipotentialNetlist(state);

  // ─── 1. PIN_CONFLICT (error): >= 2 direct wires on the same D0–D13 or A0–A5 pin ─
  for (const pinId of UNO_PIN_IDS) {
    if (isUnoPowerRailPin(pinId)) {
      continue;
    }
    const attachedWires = netlist.getDirectWiresOnUnoPin(pinId);
    if (attachedWires.length >= 2) {
      const endpoints = attachedWires.map((w) => formatWireSummaryLabel(w)).join(', ');
      issues.push({
        code: 'PIN_CONFLICT',
        severity: 'error',
        unoPin: pinId,
        wireIds: attachedWires.map((w) => w.id),
        message: `Pin conflict on Uno ${pinId}: ${attachedWires.length} signal wires attached (${endpoints}). Connect at most one signal wire per GPIO/ADC pin.`,
      });
    }
  }

  // ─── 2. MISSING_GROUND (error) & 3. MISSING_POWER (warning) ───────────────
  for (const component of state.components) {
    if (!isComponentType(component.type)) continue;
    const definition = COMPONENT_REGISTRY[component.type];
    const displayName = component.label
      ? `${definition.label} "${component.label}" (${component.id})`
      : `${definition.label} (${component.id})`;

    for (const pinDef of definition.pins) {
      if (pinDef.role === 'gnd' && pinDef.required) {
        const reachableUno = netlist.getReachableUnoPins(component.id, pinDef.id);
        const hasValidGround = reachableUno.includes('GND');

        if (!hasValidGround) {
          issues.push({
            code: 'MISSING_GROUND',
            severity: 'error',
            componentId: component.id,
            componentPin: pinDef.id,
            unoPin: 'GND',
            message: `${displayName} pin ${pinDef.id} is not wired to Uno GND.`,
          });
        }
      }
    }

    if (definition.isActiveSensor) {
      for (const pinDef of definition.pins) {
        if (pinDef.role === 'vcc') {
          const reachableUno = netlist.getReachableUnoPins(component.id, pinDef.id);
          const hasValidSupply = reachableUno.some((u) => isUnoPositiveSupplyPin(u));

          if (!hasValidSupply) {
            issues.push({
              code: 'MISSING_POWER',
              severity: 'warning',
              componentId: component.id,
              componentPin: pinDef.id,
              message: `${displayName} pin ${pinDef.id} is not wired to Uno 5V or 3.3V.`,
            });
          }
        }
      }
    }
  }

  // ─── 4. UART_PIN_IN_USE (warning): D0 or D1 wired when Serial.begin is used ─
  if (sketchUsesSerialBegin(state.sketch)) {
    for (const pinId of UNO_PIN_IDS) {
      if (!UNO_PIN_MAP[pinId].uartReserved) continue;
      const uartWires = netlist.getDirectWiresOnUnoPin(pinId);
      if (uartWires.length > 0) {
        const endpoints = uartWires.map((w) => formatWireSummaryLabel(w)).join(', ');
        issues.push({
          code: 'UART_PIN_IN_USE',
          severity: 'warning',
          unoPin: pinId,
          wireIds: uartWires.map((w) => w.id),
          message: `Uno ${pinId} (${UNO_PIN_MAP[pinId].label}) is wired (${endpoints}) while the sketch calls Serial.begin(), which may interfere with hardware UART communication.`,
        });
      }
    }
  }

  return issues;
}
