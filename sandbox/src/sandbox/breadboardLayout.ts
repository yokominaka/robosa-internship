/**
 * Robosa 2D Arduino Sandbox — Breadboard Hole Geometry & Internal Strip Continuity
 *
 * Every breadboard uses the standard 0.1 inch (9.6 px at 96 DPI) hole pitch.
 * Terminal strips connect the five holes a-e (top half) and f-j (bottom half)
 * in each numbered column, and the power rails connect along their full length.
 */

import {
  rotatePointAroundCenter,
  rotateTangentDir,
  type PinTangentDir,
} from './geometry';
import type { ComponentType, SandboxComponent } from './types';

export const BREADBOARD_PITCH = 9.6;
const MARGIN_X = 16;
const EDGE_Y = 13;

export const BREADBOARD_TYPES = ['breadboard-full', 'breadboard-half', 'breadboard-mini'] as const;
export type BreadboardType = (typeof BREADBOARD_TYPES)[number];

export function isBreadboardType(type: ComponentType | string): type is BreadboardType {
  return (BREADBOARD_TYPES as readonly string[]).includes(type);
}

export type BreadboardRailId = 'tp' | 'tn' | 'bn' | 'bp';

export interface BreadboardRowGeometry {
  rails: boolean;
  railY: Partial<Record<BreadboardRailId, number>>;
  /** y for rows a..e */
  topRowsY: number[];
  /** y for rows f..j */
  bottomRowsY: number[];
  channelY: number;
}

export interface BreadboardSpec {
  type: BreadboardType;
  columns: number;
  rails: boolean;
  width: number;
  height: number;
  rows: BreadboardRowGeometry;
}

function buildRowGeometry(rails: boolean): { rows: BreadboardRowGeometry; height: number } {
  const P = BREADBOARD_PITCH;
  const railY: Partial<Record<BreadboardRailId, number>> = {};
  let aY = EDGE_Y;
  if (rails) {
    railY.tp = EDGE_Y;
    railY.tn = EDGE_Y + P;
    aY = EDGE_Y + P + 2.2 * P;
  }
  const topRowsY = [0, 1, 2, 3, 4].map((i) => aY + i * P);
  const fY = topRowsY[4] + 2 * P;
  const bottomRowsY = [0, 1, 2, 3, 4].map((i) => fY + i * P);
  const channelY = (topRowsY[4] + fY) / 2;
  let lastY = bottomRowsY[4];
  if (rails) {
    railY.bn = bottomRowsY[4] + 2.2 * P;
    railY.bp = railY.bn + P;
    lastY = railY.bp;
  }
  return {
    rows: { rails, railY, topRowsY, bottomRowsY, channelY },
    height: lastY + EDGE_Y,
  };
}

function makeSpec(type: BreadboardType, columns: number, rails: boolean): BreadboardSpec {
  const { rows, height } = buildRowGeometry(rails);
  return {
    type,
    columns,
    rails,
    width: MARGIN_X * 2 + (columns - 1) * BREADBOARD_PITCH,
    height,
    rows,
  };
}

export const BREADBOARD_SPECS: Readonly<Record<BreadboardType, BreadboardSpec>> = {
  'breadboard-full': makeSpec('breadboard-full', 63, true),
  'breadboard-half': makeSpec('breadboard-half', 30, true),
  'breadboard-mini': makeSpec('breadboard-mini', 17, false),
};

export interface BreadboardLocalHole {
  holeId: string;
  /** Connectivity group: `T12` / `B12` for terminal strips, `tp` / `tn` / `bn` / `bp` for rails */
  group: string;
  x: number;
  y: number;
  dir: PinTangentDir;
  kind: 'terminal' | 'rail';
  column: number;
  rowLabel: string;
}

const TOP_ROW_LETTERS = ['a', 'b', 'c', 'd', 'e'];
const BOTTOM_ROW_LETTERS = ['f', 'g', 'h', 'i', 'j'];

export function columnX(column: number): number {
  return MARGIN_X + (column - 1) * BREADBOARD_PITCH;
}

/** Real rails skip every sixth hole, giving the familiar groups of five. */
export function isRailHoleColumn(column: number): boolean {
  return (column - 1) % 6 !== 5;
}

const localHoleCache = new Map<BreadboardType, BreadboardLocalHole[]>();

export function getBreadboardLocalHoles(type: BreadboardType): BreadboardLocalHole[] {
  const cached = localHoleCache.get(type);
  if (cached) return cached;

  const spec = BREADBOARD_SPECS[type];
  const holes: BreadboardLocalHole[] = [];

  for (let c = 1; c <= spec.columns; c++) {
    const x = columnX(c);
    TOP_ROW_LETTERS.forEach((letter, i) => {
      holes.push({
        holeId: `${letter}${c}`,
        group: `T${c}`,
        x,
        y: spec.rows.topRowsY[i],
        dir: 'up',
        kind: 'terminal',
        column: c,
        rowLabel: letter,
      });
    });
    BOTTOM_ROW_LETTERS.forEach((letter, i) => {
      holes.push({
        holeId: `${letter}${c}`,
        group: `B${c}`,
        x,
        y: spec.rows.bottomRowsY[i],
        dir: 'down',
        kind: 'terminal',
        column: c,
        rowLabel: letter,
      });
    });

    if (spec.rails && isRailHoleColumn(c)) {
      (['tp', 'tn', 'bn', 'bp'] as const).forEach((rail) => {
        const y = spec.rows.railY[rail];
        if (y === undefined) return;
        holes.push({
          holeId: `${rail}${c}`,
          group: rail,
          x,
          y,
          dir: rail === 'tp' || rail === 'tn' ? 'up' : 'down',
          kind: 'rail',
          column: c,
          rowLabel: rail,
        });
      });
    }
  }

  localHoleCache.set(type, holes);
  return holes;
}

export function isValidBreadboardHole(type: BreadboardType, holeId: string): boolean {
  return getBreadboardLocalHoles(type).some((h) => h.holeId === holeId);
}

export function getBreadboardHoleGroup(type: BreadboardType, holeId: string): string | null {
  return getBreadboardLocalHoles(type).find((h) => h.holeId === holeId)?.group ?? null;
}

export interface BreadboardWorldHole extends BreadboardLocalHole {
  componentId: string;
}

export function getBreadboardWorldHoles(component: SandboxComponent): BreadboardWorldHole[] {
  if (!isBreadboardType(component.type)) return [];
  const spec = BREADBOARD_SPECS[component.type];
  const rotation = component.rotation ?? 0;
  return getBreadboardLocalHoles(component.type).map((h) => {
    const p = rotatePointAroundCenter(h.x, h.y, spec.width, spec.height, rotation);
    return {
      ...h,
      componentId: component.id,
      x: component.x + p.x,
      y: component.y + p.y,
      dir: rotateTangentDir(h.dir, rotation),
    };
  });
}

export function describeBreadboardGroup(group: string): string {
  switch (group) {
    case 'tp':
      return 'Top red power rail: every hole along this glowing line is connected together.';
    case 'tn':
      return 'Top blue ground rail: every hole along this glowing line is connected together.';
    case 'bp':
      return 'Bottom red power rail: every hole along this glowing line is connected together.';
    case 'bn':
      return 'Bottom blue ground rail: every hole along this glowing line is connected together.';
    default: {
      const half = group.startsWith('T') ? 'top half (a to e)' : 'bottom half (f to j)';
      return `Column ${group.slice(1)} ${half}: all five glowing holes are connected together.`;
    }
  }
}
