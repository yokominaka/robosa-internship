import React from 'react';
import { BREADBOARD_PITCH } from '../breadboardLayout';

/**
 * 8-Pin Male Breakaway Header (0.1 inch / 9.6 px pitch).
 * Pin tips sit at `(4.8 + i * 9.6, 20)` so it snaps directly onto breadboards.
 */
export const Header8PinSvg: React.FC = React.memo(() => {
  const width = 8 * BREADBOARD_PITCH;
  const height = 22;

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      style={{ display: 'block', userSelect: 'none' }}
    >
      {/* Black Molded Plastic Shroud */}
      <rect
        x={0.5}
        y={2}
        width={width - 1}
        height={11.5}
        rx={2}
        fill="#1E2421"
        stroke="#455049"
        strokeWidth={1}
      />

      {/* 8 Gold Square Pins & Pin Numbers */}
      {Array.from({ length: 8 }, (_, idx) => {
        const cx = 4.8 + idx * BREADBOARD_PITCH;
        return (
          <g key={idx}>
            {/* Top Header Pin Post */}
            <rect
              x={cx - 1.6}
              y={0}
              width={3.2}
              height={3}
              rx={0.5}
              fill="#EAB308"
              stroke="#A16207"
              strokeWidth={0.4}
            />
            {/* Molded Segment Notch */}
            {idx > 0 && (
              <line
                x1={idx * BREADBOARD_PITCH}
                y1={2.5}
                x2={idx * BREADBOARD_PITCH}
                y2={13}
                stroke="#0F1411"
                strokeWidth={0.8}
              />
            )}
            {/* Pin Number */}
            <text
              x={cx}
              y={10.2}
              fontSize="6.5"
              fontWeight="700"
              fill="#D6E0D8"
              fontFamily="monospace"
              textAnchor="middle"
            >
              {idx + 1}
            </text>
            {/* Bottom Lead Pin (terminates at y = 20) */}
            <rect
              x={cx - 1.3}
              y={13.5}
              width={2.6}
              height={7.2}
              rx={0.6}
              fill="#FACC15"
              stroke="#A16207"
              strokeWidth={0.45}
            />
          </g>
        );
      })}
    </svg>
  );
});

Header8PinSvg.displayName = 'Header8PinSvg';

/**
 * USB Standard Type-A 5V Breakout Connector.
 * Right-edge breakout pads sit at `x = 56`, `y = 5.6 + i * 9.6` (VBUS, D-, D+, GND).
 */
export const UsbStandardASvg: React.FC = React.memo(() => {
  const width = 58;
  const height = 40;
  const labels = [
    { text: '5V', color: '#FF6B6B' },
    { text: 'D-', color: '#CBD5E1' },
    { text: 'D+', color: '#86EFAC' },
    { text: 'GND', color: '#94A3B8' },
  ];

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      style={{ display: 'block', userSelect: 'none' }}
    >
      {/* Green/Obsidian Breakout PCB */}
      <rect
        x={18}
        y={1}
        width={38}
        height={38}
        rx={3.5}
        fill="#133A29"
        stroke="#1AD1A5"
        strokeWidth={1.1}
      />

      {/* Brushed Metallic USB Type-A Plug Shield */}
      <rect
        x={0.8}
        y={7.5}
        width={22}
        height={25}
        rx={2}
        fill="#CBD5E1"
        stroke="#64748B"
        strokeWidth={1.2}
      />
      {/* Shield Cutout Windows */}
      <rect x={6} y={11.5} width={5.5} height={5} rx={0.8} fill="#475569" />
      <rect x={6} y={23.5} width={5.5} height={5} rx={0.8} fill="#475569" />
      <line x1={18} y1={8} x2={18} y2={32} stroke="#94A3B8" strokeWidth={1} />

      {/* PCB Silkscreen Label */}
      <text
        x={27.5}
        y={22}
        fontSize="6.5"
        fontWeight="800"
        fill="#BEFF0A"
        fontFamily="monospace"
        textAnchor="middle"
      >
        USB
      </text>

      {/* 4 Gold Breakout Pads at Exact 9.6 px Pitch */}
      {labels.map((pin, idx) => {
        const cy = 5.6 + idx * BREADBOARD_PITCH;
        return (
          <g key={pin.text}>
            <text
              x={49}
              y={cy + 2.2}
              fontSize="6"
              fontWeight="700"
              fill={pin.color}
              fontFamily="monospace"
              textAnchor="end"
            >
              {pin.text}
            </text>
            <circle
              cx={55}
              cy={cy}
              r={2.4}
              fill="#FACC15"
              stroke="#A16207"
              strokeWidth={0.7}
            />
            <circle cx={55} cy={cy} r={1} fill="#0F172A" />
          </g>
        );
      })}
    </svg>
  );
});

UsbStandardASvg.displayName = 'UsbStandardASvg';
