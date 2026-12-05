/**
 * Robosa 2D Arduino Sandbox — Digital Logic IC Package Artwork (DIP-14 & DIP-16)
 *
 * Renders authentic black-epoxy 14-pin (76.4 x 46 px) and 16-pin (86 x 46 px)
 * DIP packages with exact 9.6 px breadboard pitch so every logic IC snaps
 * cleanly across a breadboard's center channel.
 */

import React from 'react';
import { BREADBOARD_PITCH } from '../breadboardLayout';
import type { LogicGateOp } from '../componentRegistry';
import type { LogicIcType } from '../engine/logicIcEngine';

interface LogicIcVisualSpec {
  pinsPerSide: 7 | 8;
  code: string;
  subtitle: string;
  accent?: string;
}

const TRIPLE_3IN_CODE: Record<LogicGateOp, string> = {
  NAND: '74HC10',
  AND: '74HC11',
  OR: '74HC4075',
  NOR: '74HC27',
};

const DUAL_4IN_CODE: Record<LogicGateOp, string> = {
  NAND: '74HC20',
  AND: '74HC21',
  OR: '74HC4072',
  NOR: '74HC4002',
};

function getLogicIcVisualSpec(type: LogicIcType, gateOp?: LogicGateOp): LogicIcVisualSpec {
  const op = gateOp ?? 'NAND';
  switch (type) {
    case 'ic-74hc00':
      return { pinsPerSide: 7, code: '74HC00', subtitle: 'QUAD NAND' };
    case 'ic-74hc08':
      return { pinsPerSide: 7, code: '74HC08', subtitle: 'QUAD AND' };
    case 'ic-74hc32':
      return { pinsPerSide: 7, code: '74HC32', subtitle: 'QUAD OR' };
    case 'ic-74hc02':
      return { pinsPerSide: 7, code: '74HC02', subtitle: 'QUAD NOR' };
    case 'ic-74hc86':
      return { pinsPerSide: 7, code: '74HC86', subtitle: 'QUAD XOR' };
    case 'ic-74hc04':
      return { pinsPerSide: 7, code: '74HC04', subtitle: 'HEX NOT' };
    case 'ic-triple-3in':
      return { pinsPerSide: 7, code: TRIPLE_3IN_CODE[op], subtitle: `3-IN ${op}`, accent: '#BEFF0A' };
    case 'ic-dual-4in':
      return { pinsPerSide: 7, code: DUAL_4IN_CODE[op], subtitle: `4-IN ${op}`, accent: '#BEFF0A' };
    case 'ic-4bit-latch':
      return { pinsPerSide: 8, code: '74HC75', subtitle: '4-BIT LATCH' };
    case 'ic-binary-counter':
      return { pinsPerSide: 7, code: '74HC93', subtitle: '4-BIT COUNT' };
    case 'ic-4bit-adder':
      return { pinsPerSide: 8, code: '74HC283', subtitle: '4-BIT ADDER' };
    case 'ic-shift-register':
      return { pinsPerSide: 8, code: '74HC595', subtitle: '8-BIT SHIFT' };
    case 'ic-7seg-decoder':
      return { pinsPerSide: 8, code: 'CD4511', subtitle: 'BCD 7-SEG' };
    case 'ic-dual-jk-ff':
      return { pinsPerSide: 7, code: '74HC73', subtitle: 'DUAL JK-FF' };
    case 'ic-dual-d-ff':
      return { pinsPerSide: 7, code: '74HC74', subtitle: 'DUAL D-FF' };
  }
}

export interface LogicIcSvgProps {
  type: LogicIcType;
  gateOp?: LogicGateOp;
}

export const LogicIcSvg: React.FC<LogicIcSvgProps> = React.memo(({ type, gateOp }) => {
  const spec = getLogicIcVisualSpec(type, gateOp);
  const width = spec.pinsPerSide === 8 ? 86 : 76.4;
  const bodyWidth = width - 8;
  const centerX = width / 2 + 2;
  const subtitleFill = spec.accent ?? '#1AD1A5';

  return (
    <svg
      width={width}
      height={46}
      viewBox={`0 0 ${width} 46`}
      style={{ display: 'block', userSelect: 'none' }}
    >
      {/* Metallic Breadboard-Pitched DIP Legs */}
      {Array.from({ length: spec.pinsPerSide }, (_, i) => {
        const cx = 9.4 + i * BREADBOARD_PITCH;
        return (
          <g key={i}>
            <rect x={cx - 1.4} y={6} width={2.8} height={6} rx={0.6} fill="#CBD5E1" />
            <rect x={cx - 1.4} y={34} width={2.8} height={6} rx={0.6} fill="#CBD5E1" />
          </g>
        );
      })}

      {/* Black Epoxy DIP Body */}
      <rect
        x={4}
        y={11}
        width={bodyWidth}
        height={24}
        rx={2.5}
        fill="#181C1A"
        stroke="#475569"
        strokeWidth={1.2}
      />

      {/* Pin-1 Orientation Notch & Volt-Lime Dot */}
      <path d="M4 19 A4 4 0 0 1 4 27" fill="#0B0F0C" stroke="#475569" strokeWidth={1} />
      <circle cx={9.8} cy={30.5} r={1.35} fill="#BEFF0A" />

      {/* Laser-Etched Part Number & Function Label */}
      <text
        x={centerX}
        y={21.8}
        fontSize="8.2"
        fontWeight="900"
        fill="#F1F5F9"
        fontFamily="monospace"
        textAnchor="middle"
      >
        {spec.code}
      </text>
      <text
        x={centerX}
        y={30.4}
        fontSize="5.4"
        fontWeight="700"
        fill={subtitleFill}
        fontFamily="monospace"
        textAnchor="middle"
      >
        {spec.subtitle}
      </text>
    </svg>
  );
});
LogicIcSvg.displayName = 'LogicIcSvg';
