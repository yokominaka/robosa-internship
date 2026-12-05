import React from 'react';
import { BREADBOARD_PITCH } from '../breadboardLayout';

export const BjtTransistorSvg: React.FC<{ polarity: 'NPN' | 'PNP' }> = React.memo(
  ({ polarity }) => {
    const pins = polarity === 'NPN' ? ['C', 'B', 'E'] : ['E', 'B', 'C'];
    const xs = [9.4, 19.0, 28.6];
    return (
      <svg width={38} height={48} viewBox="0 0 38 48" style={{ display: 'block', userSelect: 'none' }}>
        {/* 3 Metallic TO-92 Leads */}
        {xs.map((x, idx) => (
          <line
            key={idx}
            x1={x}
            y1={28}
            x2={x}
            y2={46}
            stroke="#CBD5E1"
            strokeWidth={2.1}
            strokeLinecap="round"
          />
        ))}
        {/* TO-92 Black Molded Body */}
        <path
          d="M5 12 C5 4, 33 4, 33 12 L33 30 L5 30 Z"
          fill="#1A1F1C"
          stroke="#475569"
          strokeWidth={1.3}
        />
        <text
          x={19}
          y={17}
          fontSize="8"
          fontWeight="900"
          fill={polarity === 'NPN' ? '#BEFF0A' : '#1AD1A5'}
          fontFamily="monospace"
          textAnchor="middle"
        >
          {polarity}
        </text>
        {pins.map((label, idx) => (
          <text
            key={label}
            x={xs[idx]}
            y={27}
            fontSize="6.5"
            fontWeight="800"
            fill="#CBD5E1"
            fontFamily="monospace"
            textAnchor="middle"
          >
            {label}
          </text>
        ))}
      </svg>
    );
  }
);
BjtTransistorSvg.displayName = 'BjtTransistorSvg';

export const To220PackageSvg: React.FC<{
  partCode: string;
  accentColor: string;
  pinLabels: readonly [string, string, string];
}> = React.memo(({ partCode, accentColor, pinLabels }) => {
  const xs = [11.4, 21.0, 30.6];
  return (
    <svg width={42} height={58} viewBox="0 0 42 58" style={{ display: 'block', userSelect: 'none' }}>
      {/* 3 Metallic TO-220 Leads */}
      {xs.map((x, idx) => (
        <line
          key={idx}
          x1={x}
          y1={38}
          x2={x}
          y2={56}
          stroke="#CBD5E1"
          strokeWidth={2.3}
          strokeLinecap="round"
        />
      ))}
      {/* Brushed Aluminum Heatsink Tab */}
      <rect x={6} y={2} width={30} height={16} rx={2} fill="#CBD5E1" stroke="#64748B" strokeWidth={1.2} />
      <circle cx={21} cy={9.5} r={4.2} fill="#0F172A" stroke="#64748B" strokeWidth={1} />
      {/* Black Molded Resin Body */}
      <rect x={4} y={16} width={34} height={24} rx={2.5} fill="#181D1A" stroke="#475569" strokeWidth={1.2} />
      <text
        x={21}
        y={26.5}
        fontSize="6.8"
        fontWeight="900"
        fill={accentColor}
        fontFamily="monospace"
        textAnchor="middle"
      >
        {partCode}
      </text>
      {pinLabels.map((lbl, idx) => (
        <text
          key={lbl}
          x={xs[idx]}
          y={36.5}
          fontSize="5.6"
          fontWeight="800"
          fill="#CBD5E1"
          fontFamily="monospace"
          textAnchor="middle"
        >
          {lbl}
        </text>
      ))}
    </svg>
  );
});
To220PackageSvg.displayName = 'To220PackageSvg';

export const RelaySpdtSvg: React.FC<{
  coilVoltageV: 5 | 12;
  energized?: boolean;
}> = React.memo(({ coilVoltageV, energized = false }) => (
  <svg width={88} height={64} viewBox="0 0 88 64" style={{ display: 'block', userSelect: 'none' }}>
    {/* 5 Bottom Contact Leads */}
    {[18, 32, 54, 66, 78].map((x) => (
      <line key={x} x1={x} y1={48} x2={x} y2={60} stroke="#CBD5E1" strokeWidth={2.2} strokeLinecap="round" />
    ))}
    {/* Cobalt Blue Relay Cube */}
    <rect
      x={4}
      y={4}
      width={80}
      height={46}
      rx={4.5}
      fill="#1D4ED8"
      stroke={energized ? '#BEFF0A' : '#1E3A8A'}
      strokeWidth={energized ? 1.8 : 1.4}
    />
    {/* Top Label & Live Coil Status Indicator */}
    <text x={11} y={15} fontSize="7" fontWeight="900" fill="#EFF6FF" fontFamily="monospace">
      RELAY {coilVoltageV}V
    </text>
    <rect
      x={63}
      y={8}
      width={15}
      height={8}
      rx={2}
      fill={energized ? '#BEFF0A' : '#1E3A8A'}
    />
    <text
      x={70.5}
      y={14}
      fontSize="5.5"
      fontWeight="900"
      fill={energized ? '#080C06' : '#93C5FD'}
      fontFamily="monospace"
      textAnchor="middle"
    >
      {energized ? 'ON' : 'OFF'}
    </text>

    {/* Live Internal Coil + Moving Armature Diagram */}
    <rect x={14} y={22} width={22} height={13} rx={2} fill="none" stroke="#93C5FD" strokeWidth={1.1} />
    <line x1={14} y1={35} x2={36} y2={22} stroke="#93C5FD" strokeWidth={1} />
    {/* Switch Armature moving from NC (54) to NO (78) */}
    <circle cx={54} cy={25} r={2.1} fill={!energized ? '#BEFF0A' : '#93C5FD'} />
    <circle cx={78} cy={25} r={2.1} fill={energized ? '#BEFF0A' : '#93C5FD'} />
    <circle cx={66} cy={36} r={2.2} fill="#FFFFFF" />
    <line
      x1={66}
      y1={36}
      x2={energized ? 77 : 55}
      y2={25.5}
      stroke="#BEFF0A"
      strokeWidth={2}
      strokeLinecap="round"
    />

    {/* Pin Silkscreen Labels */}
    <text x={18} y={46} fontSize="5.2" fontWeight="700" fill="#DBEAFE" fontFamily="monospace" textAnchor="middle">
      C1
    </text>
    <text x={32} y={46} fontSize="5.2" fontWeight="700" fill="#DBEAFE" fontFamily="monospace" textAnchor="middle">
      C2
    </text>
    <text x={54} y={46} fontSize="5.2" fontWeight="700" fill="#DBEAFE" fontFamily="monospace" textAnchor="middle">
      NC
    </text>
    <text x={66} y={46} fontSize="5.2" fontWeight="700" fill="#FFFFFF" fontFamily="monospace" textAnchor="middle">
      COM
    </text>
    <text x={78} y={46} fontSize="5.2" fontWeight="700" fill="#DBEAFE" fontFamily="monospace" textAnchor="middle">
      NO
    </text>
  </svg>
));
RelaySpdtSvg.displayName = 'RelaySpdtSvg';

export const L293DSvg: React.FC = React.memo(() => (
  <svg width={86} height={46} viewBox="0 0 86 46" style={{ display: 'block', userSelect: 'none' }}>
    {/* 16 DIP Metallic Legs at exact 9.6 px pitch */}
    {Array.from({ length: 8 }, (_, i) => {
      const cx = 9.4 + i * BREADBOARD_PITCH;
      return (
        <g key={i}>
          <rect x={cx - 1.4} y={6} width={2.8} height={6} rx={0.6} fill="#CBD5E1" />
          <rect x={cx - 1.4} y={34} width={2.8} height={6} rx={0.6} fill="#CBD5E1" />
        </g>
      );
    })}
    {/* Black Epoxy DIP-16 IC Body */}
    <rect x={4} y={11} width={78} height={24} rx={2.5} fill="#181C1A" stroke="#475569" strokeWidth={1.2} />
    {/* Pin-1 Orientation Semicircle Notch on Left */}
    <path d="M4 19 A4 4 0 0 1 4 27" fill="#0B0F0C" stroke="#475569" strokeWidth={1} />
    <circle cx={10} cy={30.5} r={1.4} fill="#BEFF0A" />
    {/* Laser Silkscreen */}
    <text x={45} y={22} fontSize="8.5" fontWeight="900" fill="#F1F5F9" fontFamily="monospace" textAnchor="middle">
      L293D
    </text>
    <text x={45} y={30.5} fontSize="5.6" fontWeight="700" fill="#1AD1A5" fontFamily="monospace" textAnchor="middle">
      H-BRIDGE DRIVER
    </text>
  </svg>
));
L293DSvg.displayName = 'L293DSvg';
