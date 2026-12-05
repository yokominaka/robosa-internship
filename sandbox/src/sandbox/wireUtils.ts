/**
 * Robosa 2D Arduino Sandbox — Generalized Wire & Equipotential Netlist Graph Utilities
 *
 * Resolves connectivity across `WireEndpoint`s (`uno`, `component`, `breadboard`)
 * and internal two-terminal series bridges (`resistor`, `slide-switch`) using
 * Union-Find so validation and simulation trace multi-hop paths cleanly.
 */

import {
  getBreadboardHoleGroup,
  getBreadboardWorldHoles,
  isBreadboardType,
} from './breadboardLayout';
import { getComponentPinHotspots } from './pinCoords';
import type {
  AnyComponentPinId,
  CircuitState,
  SandboxComponent,
  UnoPinId,
  WireConnection,
  WireEndpoint,
} from './types';

export function endpointToKey(endpoint: WireEndpoint): string {
  switch (endpoint.kind) {
    case 'uno':
      return `uno:${endpoint.unoPin}`;
    case 'component':
      return `comp:${endpoint.componentId}:${endpoint.pinId}`;
    case 'breadboard':
      return `bb:${endpoint.componentId}:${endpoint.holeId}`;
  }
}

export function areSameEndpoint(a: WireEndpoint, b: WireEndpoint): boolean {
  return endpointToKey(a) === endpointToKey(b);
}

export function isUnorderedSameWire(
  aFrom: WireEndpoint,
  aTo: WireEndpoint,
  bFrom: WireEndpoint,
  bTo: WireEndpoint
): boolean {
  return (
    (areSameEndpoint(aFrom, bFrom) && areSameEndpoint(aTo, bTo)) ||
    (areSameEndpoint(aFrom, bTo) && areSameEndpoint(aTo, bFrom))
  );
}

export function wireTouchesComponent(wire: WireConnection, componentId: string): boolean {
  return (
    (wire.from.kind === 'component' && wire.from.componentId === componentId) ||
    (wire.to.kind === 'component' && wire.to.componentId === componentId) ||
    (wire.from.kind === 'breadboard' && wire.from.componentId === componentId) ||
    (wire.to.kind === 'breadboard' && wire.to.componentId === componentId)
  );
}

export function wireTouchesUno(wire: WireConnection): boolean {
  return wire.from.kind === 'uno' || wire.to.kind === 'uno';
}

export function createComponentUnoWire(
  id: string,
  componentId: string,
  componentPin: AnyComponentPinId,
  unoPin: UnoPinId,
  color?: string
): WireConnection {
  return {
    id,
    from: { kind: 'component', componentId, pinId: componentPin },
    to: { kind: 'uno', unoPin },
    ...(color !== undefined ? { color } : {}),
  };
}

export function formatWireSummaryLabel(wire: WireConnection): string {
  const fmt = (ep: WireEndpoint): string => {
    switch (ep.kind) {
      case 'uno':
        return `Arduino ${ep.unoPin}`;
      case 'component':
        return `${ep.componentId}.${ep.pinId}`;
      case 'breadboard':
        return `${ep.componentId} (${ep.holeId})`;
    }
  };
  return `${fmt(wire.from)} to ${fmt(wire.to)}`;
}

// ─── Union-Find Equipotential Netlist Graph ───────────────────────────────────

export interface EquipotentialNetlist {
  /** Returns all `UnoPinId`s reachable from `(componentId, pinId)` (including via series resistors / switches) */
  getReachableUnoPins(componentId: string, pinId: AnyComponentPinId): UnoPinId[];
  /** Returns true if two endpoint keys belong to the same connected net */
  areConnected(keyA: string, keyB: string): boolean;
  /** Direct wires attached to a specific `UnoPinId` */
  getDirectWiresOnUnoPin(unoPin: UnoPinId): WireConnection[];
}

export function buildEquipotentialNetlist(state: CircuitState): EquipotentialNetlist {
  const parent = new Map<string, string>();

  const find = (x: string): string => {
    let cur = parent.get(x);
    if (cur === undefined) {
      parent.set(x, x);
      return x;
    }
    if (cur !== x) {
      cur = find(cur);
      parent.set(x, cur);
    }
    return cur;
  };

  const union = (a: string, b: string): void => {
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) {
      parent.set(ra, rb);
    }
  };

  const directWiresByUnoPin = new Map<UnoPinId, WireConnection[]>();
  const recordUnoWire = (unoPin: UnoPinId, wire: WireConnection) => {
    const existing = directWiresByUnoPin.get(unoPin);
    if (existing) existing.push(wire);
    else directWiresByUnoPin.set(unoPin, [wire]);
  };

  const breadboardById = new Map<string, SandboxComponent>();
  const breadboardWorldHoles = new Map<string, ReturnType<typeof getBreadboardWorldHoles>>();
  for (const comp of state.components) {
    if (isBreadboardType(comp.type)) {
      breadboardById.set(comp.id, comp);
      breadboardWorldHoles.set(comp.id, getBreadboardWorldHoles(comp));
    }
  }

  const unionBreadboardEndpoint = (ep: WireEndpoint) => {
    if (ep.kind !== 'breadboard') return;
    const bb = breadboardById.get(ep.componentId);
    if (!bb || !isBreadboardType(bb.type)) return;
    const group = getBreadboardHoleGroup(bb.type, ep.holeId);
    if (group) {
      union(endpointToKey(ep), `bbgrp:${bb.id}:${group}`);
    }
  };

  // 1. Add all jumper wires (ignore Uno endpoints if board === 'none')
  for (const wire of state.wires) {
    if (state.board === 'none' && wireTouchesUno(wire)) {
      continue;
    }
    union(endpointToKey(wire.from), endpointToKey(wire.to));
    unionBreadboardEndpoint(wire.from);
    unionBreadboardEndpoint(wire.to);
    if (wire.from.kind === 'uno') {
      recordUnoWire(wire.from.unoPin, wire);
    }
    if (wire.to.kind === 'uno') {
      recordUnoWire(wire.to.unoPin, wire);
    }
  }

  // 2. Seat component pins that physically sit inside a breadboard hole (<= 3.5 px)
  if (breadboardById.size > 0) {
    for (const comp of state.components) {
      if (isBreadboardType(comp.type)) continue;
      const pins = getComponentPinHotspots(comp);
      for (const pin of pins) {
        for (const [bbId, holes] of breadboardWorldHoles) {
          let matchedGroup: string | null = null;
          for (const hole of holes) {
            if (Math.hypot(hole.x - pin.x, hole.y - pin.y) <= 3.5) {
              matchedGroup = hole.group;
              break;
            }
          }
          if (matchedGroup) {
            union(`comp:${comp.id}:${pin.pinId}`, `bbgrp:${bbId}:${matchedGroup}`);
            break;
          }
        }
      }
    }
  }

  // 3. Add internal continuity across series passives & closed mechanical switches
  for (const comp of state.components) {
    if (comp.type === 'resistor' || comp.type === 'inductor') {
      union(`comp:${comp.id}:1`, `comp:${comp.id}:2`);
    } else if (comp.type === 'fuse') {
      if (!comp.props.blown) {
        union(`comp:${comp.id}:1`, `comp:${comp.id}:2`);
      }
    } else if (comp.type === 'slide-switch') {
      if (comp.props.position === 'left') {
        union(`comp:${comp.id}:2`, `comp:${comp.id}:1`);
      } else {
        union(`comp:${comp.id}:2`, `comp:${comp.id}:3`);
      }
    } else if (comp.type === 'dip-switch-8') {
      for (let i = 0; i < 8; i++) {
        if (comp.props.states[i]) {
          union(`comp:${comp.id}:${i + 1}a`, `comp:${comp.id}:${i + 1}b`);
        }
      }
    }
  }

  // Index Uno pins by their root representative
  const unoPinsByRoot = new Map<string, UnoPinId[]>();
  if (state.board === 'uno') {
    for (const [key] of parent) {
      if (key.startsWith('uno:')) {
        const unoPin = key.slice(4) as UnoPinId;
        const r = find(key);
        const list = unoPinsByRoot.get(r);
        if (list) {
          if (!list.includes(unoPin)) list.push(unoPin);
        } else {
          unoPinsByRoot.set(r, [unoPin]);
        }
      }
    }
  }

  return {
    getReachableUnoPins(componentId: string, pinId: AnyComponentPinId): UnoPinId[] {
      const key = `comp:${componentId}:${pinId}`;
      if (!parent.has(key)) return [];
      return unoPinsByRoot.get(find(key)) ?? [];
    },
    areConnected(keyA: string, keyB: string): boolean {
      if (!parent.has(keyA) || !parent.has(keyB)) return keyA === keyB;
      return find(keyA) === find(keyB);
    },
    getDirectWiresOnUnoPin(unoPin: UnoPinId): WireConnection[] {
      if (state.board === 'none') return [];
      return directWiresByUnoPin.get(unoPin) ?? [];
    },
  };
}
