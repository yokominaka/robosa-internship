import React from 'react';
import { BREADBOARD_PITCH } from '../breadboardLayout';

export const LdrBareSvg: React.FC<{ lightPct: number }> = React.memo(({ lightPct }) => (
  <svg width={34} height={46} viewBox="0 0 34 46" style={{ display: 'block', userSelect: 'none' }}>
    <line x1={12.2} y1={26} x2={12.2} y2={44} stroke="#CBD5E1" strokeWidth={2.1} strokeLinecap="round" />
    <line x1={21.8} y1={26} x2={21.8} y2={44} stroke="#CBD5E1" strokeWidth={2.1} strokeLinecap="round" />
    {/* Ceramic Base & CdS Serpentine Track */}
    <circle cx={17} cy={15} r={12.5} fill="#E7D8C9" stroke="#9A7B56" strokeWidth={1.3} />
    <circle cx={17} cy={15} r={10} fill="#FEF3C7" opacity={0.25 + (lightPct / 100) * 0.55} />
    <path
      d="M9.5 11 H24.5 L9.5 15 H24.5 L9.5 19 H24.5"
      fill="none"
      stroke="#C2410C"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
));
LdrBareSvg.displayName = 'LdrBareSvg';

export const PhotodiodeSvg: React.FC<{ lightPct: number }> = React.memo(({ lightPct }) => (
  <svg width={34} height={46} viewBox="0 0 34 46" style={{ display: 'block', userSelect: 'none' }}>
    <line x1={12.2} y1={26} x2={12.2} y2={44} stroke="#CBD5E1" strokeWidth={2.1} strokeLinecap="round" />
    <line x1={21.8} y1={26} x2={21.8} y2={44} stroke="#CBD5E1" strokeWidth={2.1} strokeLinecap="round" />
    {/* Dark Optical Lens Dome */}
    <path
      d="M8 26 L8 13 C8 5, 26 5, 26 13 L26 26 Z"
      fill="#1E1B4B"
      stroke="#6366F1"
      strokeWidth={1.3}
    />
    <ellipse cx={14} cy={12} rx={3.5} ry={5} fill="#A5B4FC" opacity={0.2 + (lightPct / 100) * 0.5} />
    <rect x={6} y={24} width={22} height={4} rx={1} fill="#312E81" />
    <text x={12.2} y={35} fontSize="6.5" fontWeight="900" fill="#BEFF0A" fontFamily="monospace" textAnchor="middle">
      +
    </text>
    <text x={21.8} y={35} fontSize="7" fontWeight="900" fill="#94A3B8" fontFamily="monospace" textAnchor="middle">
      -
    </text>
  </svg>
));
PhotodiodeSvg.displayName = 'PhotodiodeSvg';

export const AmbientLightSensorSvg: React.FC<{ lightPct: number }> = React.memo(({ lightPct }) => {
  const xs = [22.4, 32.0, 41.6];
  const labels = ['VCC', 'SIG', 'GND'];
  return (
    <svg width={64} height={46} viewBox="0 0 64 46" style={{ display: 'block', userSelect: 'none' }}>
      {xs.map((x) => (
        <line key={x} x1={x} y1={34} x2={x} y2={44} stroke="#CBD5E1" strokeWidth={2.1} strokeLinecap="round" />
      ))}
      <rect x={4} y={3} width={56} height={33} rx={4} fill="#114034" stroke="#1AD1A5" strokeWidth={1.2} />
      {/* Gold Optical Sensing Chip */}
      <rect x={22} y={8} width={20} height={12} rx={2} fill="#0F172A" stroke="#FACC15" strokeWidth={1.1} />
      <rect
        x={25}
        y={10.5}
        width={14}
        height={7}
        rx={1}
        fill="#FEF08A"
        opacity={0.2 + (lightPct / 100) * 0.75}
      />
      <text x={32} y={25.5} fontSize="5.6" fontWeight="800" fill="#BEFF0A" fontFamily="monospace" textAnchor="middle">
        LUX {Math.round(lightPct)}%
      </text>
      {labels.map((lbl, idx) => (
        <text
          key={lbl}
          x={xs[idx]}
          y={33.5}
          fontSize="5"
          fontWeight="700"
          fill="#E2E8F0"
          fontFamily="monospace"
          textAnchor="middle"
        >
          {lbl}
        </text>
      ))}
    </svg>
  );
});
AmbientLightSensorSvg.displayName = 'AmbientLightSensorSvg';

export const FlexSensorSvg: React.FC<{ bendDeg: number }> = React.memo(({ bendDeg }) => (
  <svg width={112} height={22} viewBox="0 0 112 22" style={{ display: 'block', userSelect: 'none' }}>
    {/* 2 Left Pins at (2, 6.2) and (2, 15.8) */}
    <line x1={2} y1={6.2} x2={16} y2={6.2} stroke="#CBD5E1" strokeWidth={2.1} strokeLinecap="round" />
    <line x1={2} y1={15.8} x2={16} y2={15.8} stroke="#CBD5E1" strokeWidth={2.1} strokeLinecap="round" />
    {/* Flexible Amber/Charcoal Resistive Strip */}
    <rect x={14} y={3} width={96} height={16} rx={4} fill="#26221E" stroke="#D97706" strokeWidth={1.3} />
    {[22, 33, 44, 55, 66, 77, 88, 99].map((x) => (
      <rect
        key={x}
        x={x}
        y={5.5}
        width={7}
        height={11}
        rx={1}
        fill={bendDeg > 10 ? '#F59E0B' : '#92400E'}
        opacity={0.75}
      />
    ))}
    <rect x={44} y={5} width={28} height={12} rx={2} fill="rgba(7, 10, 8, 0.82)" />
    <text x={58} y={13.5} fontSize="7" fontWeight="800" fill="#BEFF0A" fontFamily="monospace" textAnchor="middle">
      {Math.round(bendDeg)}°
    </text>
  </svg>
));
FlexSensorSvg.displayName = 'FlexSensorSvg';

export const ForceSensorSvg: React.FC<{ forceN: number }> = React.memo(({ forceN }) => (
  <svg width={92} height={34} viewBox="0 0 92 34" style={{ display: 'block', userSelect: 'none' }}>
    {/* Right Tail Leads at (90, 12.2) and (90, 21.8) */}
    <line x1={74} y1={12.2} x2={90} y2={12.2} stroke="#CBD5E1" strokeWidth={2.1} strokeLinecap="round" />
    <line x1={74} y1={21.8} x2={90} y2={21.8} stroke="#CBD5E1" strokeWidth={2.1} strokeLinecap="round" />
    {/* Flexible Tail Ribbon */}
    <rect x={30} y={11} width={48} height={12} rx={2} fill="#1E293B" stroke="#64748B" strokeWidth={1} />
    {/* Circular Interdigitated FSR Pad */}
    <circle
      cx={18}
      cy={17}
      r={15}
      fill="#181C1F"
      stroke={forceN > 0.5 ? '#BEFF0A' : '#64748B'}
      strokeWidth={1.5}
    />
    <circle cx={18} cy={17} r={11.5} fill="#334155" />
    <circle cx={18} cy={17} r={11.5} fill="#BEFF0A" opacity={(forceN / 10) * 0.4} />
    {[11, 14, 17, 20, 23].map((y) => (
      <line key={y} x1={10} y1={y} x2={26} y2={y} stroke="#CBD5E1" strokeWidth={0.9} opacity={0.7} />
    ))}
    <text x={55} y={19.5} fontSize="7" fontWeight="800" fill="#BEFF0A" fontFamily="monospace" textAnchor="middle">
      {forceN.toFixed(1)}N
    </text>
  </svg>
));
ForceSensorSvg.displayName = 'ForceSensorSvg';

export const SoilMoistureSvg: React.FC<{ moisturePct: number }> = React.memo(({ moisturePct }) => {
  const xs = [21.6, 21.6 + BREADBOARD_PITCH, 21.6 + 2 * BREADBOARD_PITCH, 21.6 + 3 * BREADBOARD_PITCH];
  const labels = ['VCC', 'AO', 'DO', 'GND'];
  const wetH = Math.round((moisturePct / 100) * 42);
  return (
    <svg width={72} height={88} viewBox="0 0 72 88" style={{ display: 'block', userSelect: 'none' }}>
      {/* Top 4 Header Pins */}
      {xs.map((x) => (
        <line key={x} x1={x} y1={2} x2={x} y2={14} stroke="#CBD5E1" strokeWidth={2.1} strokeLinecap="round" />
      ))}
      {/* Sensor PCB Head */}
      <rect x={8} y={12} width={56} height={24} rx={3.5} fill="#14382A" stroke="#1AD1A5" strokeWidth={1.2} />
      {labels.map((lbl, idx) => (
        <text
          key={lbl}
          x={xs[idx]}
          y={20}
          fontSize="4.8"
          fontWeight="800"
          fill="#E2E8F0"
          fontFamily="monospace"
          textAnchor="middle"
        >
          {lbl}
        </text>
      ))}
      <text x={36} y={31.5} fontSize="6.5" fontWeight="800" fill="#BEFF0A" fontFamily="monospace" textAnchor="middle">
        SOIL {Math.round(moisturePct)}%
      </text>
      {/* Dual Gold Hygrometer Fork Tines */}
      <path d="M16 36 L16 78 C16 83, 28 83, 28 78 L28 36 Z" fill="#14382A" stroke="#FACC15" strokeWidth={1.4} />
      <path d="M44 36 L44 78 C44 83, 56 83, 56 78 L56 36 Z" fill="#14382A" stroke="#FACC15" strokeWidth={1.4} />
      {/* Moisture Wetness Indicator Overlay */}
      {wetH > 0 && (
        <g opacity={0.45}>
          <rect x={17} y={80 - wetH} width={10} height={wetH} rx={2} fill="#38BDF8" />
          <rect x={45} y={80 - wetH} width={10} height={wetH} rx={2} fill="#38BDF8" />
        </g>
      )}
    </svg>
  );
});
SoilMoistureSvg.displayName = 'SoilMoistureSvg';
