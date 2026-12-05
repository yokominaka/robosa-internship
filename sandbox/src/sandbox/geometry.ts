/**
 * Robosa 2D Arduino Sandbox — Shared Rotation & Tangent Geometry Helpers
 */

import type { ComponentRotation } from './types';

export type PinTangentDir = 'up' | 'down' | 'left' | 'right';

const DIR_CLOCKWISE_ORDER: readonly PinTangentDir[] = ['up', 'right', 'down', 'left'];

export function rotateTangentDir(dir: PinTangentDir, rotation: ComponentRotation): PinTangentDir {
  const steps = (((rotation / 90) % 4) + 4) % 4;
  const idx = DIR_CLOCKWISE_ORDER.indexOf(dir);
  return DIR_CLOCKWISE_ORDER[(idx + steps) % 4];
}

export function rotatePointAroundCenter(
  localX: number,
  localY: number,
  width: number,
  height: number,
  rotation: ComponentRotation
): { x: number; y: number } {
  if (rotation === 0) {
    return { x: localX, y: localY };
  }
  const cx = width / 2;
  const cy = height / 2;
  const dx = localX - cx;
  const dy = localY - cy;

  switch (rotation) {
    case 90:
      return { x: cx - dy, y: cy + dx };
    case 180:
      return { x: cx - dx, y: cy - dy };
    case 270:
      return { x: cx + dy, y: cy - dx };
  }
}
