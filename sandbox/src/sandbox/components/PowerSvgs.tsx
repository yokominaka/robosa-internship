import React from 'react';

export const Battery9VSvg: React.FC = React.memo(() => (
  <svg width={58} height={84} viewBox="0 0 58 84" style={{ display: 'block', userSelect: 'none' }}>
    {/* Top Snap Terminals (+ at x=19, - at x=39) */}
    <rect x={15} y={2} width={8} height={8} rx={1.5} fill="#CBD5E1" stroke="#64748B" strokeWidth={1} />
    <rect x={35} y={2} width={8} height={8} rx={1.5} fill="#94A3B8" stroke="#475569" strokeWidth={1} />
    {/* Main Obsidian & Copper-Gold 9V Casing */}
    <rect x={4} y={10} width={50} height={72} rx={6} fill="#141816" stroke="#475569" strokeWidth={1.4} />
    <rect x={5} y={11} width={48} height={24} rx={5} fill="#D97706" />
    {/* Polarity Labels */}
    <text x={19} y={26} fontSize="12" fontWeight="900" fill="#141816" fontFamily="monospace" textAnchor="middle">
      +
    </text>
    <text x={39} y={26} fontSize="13" fontWeight="900" fill="#141816" fontFamily="monospace" textAnchor="middle">
      -
    </text>
    {/* Voltage Badge */}
    <text x={29} y={56} fontSize="15" fontWeight="900" fill="#BEFF0A" fontFamily="monospace" textAnchor="middle">
      9V
    </text>
    <text x={29} y={70} fontSize="7" fontWeight="700" fill="#94A3B8" fontFamily="monospace" textAnchor="middle">
      ALKALINE
    </text>
  </svg>
));
Battery9VSvg.displayName = 'Battery9VSvg';

export const BatteryAaSvg: React.FC<{ cellCount: 1 | 2 | 3 | 4 }> = React.memo(({ cellCount }) => {
  const volts = (1.5 * cellCount).toFixed(1);
  return (
    <svg width={88} height={44} viewBox="0 0 88 44" style={{ display: 'block', userSelect: 'none' }}>
      {/* Negative End Contact (- at x=2, y=22) */}
      <rect x={1} y={16} width={5} height={12} rx={1} fill="#94A3B8" />
      {/* Positive Button Cap (+ at x=86, y=22) */}
      <rect x={81} y={15} width={6} height={14} rx={1.5} fill="#E2E8F0" stroke="#64748B" strokeWidth={0.9} />
      {/* Cylindrical Body */}
      <rect x={6} y={6} width={75} height={32} rx={4.5} fill="#18221D" stroke="#475569" strokeWidth={1.3} />
      <rect x={56} y={7} width={24} height={30} rx={3} fill="#D97706" />
      <text x={15} y={26} fontSize="13" fontWeight="900" fill="#94A3B8" fontFamily="monospace" textAnchor="middle">
        -
      </text>
      <text x={68} y={26} fontSize="13" fontWeight="900" fill="#111827" fontFamily="monospace" textAnchor="middle">
        +
      </text>
      <text x={36} y={21} fontSize="10.5" fontWeight="900" fill="#BEFF0A" fontFamily="monospace" textAnchor="middle">
        {volts}V
      </text>
      <text x={36} y={32} fontSize="7" fontWeight="700" fill="#CBD5E1" fontFamily="monospace" textAnchor="middle">
        {cellCount}x AA
      </text>
    </svg>
  );
});
BatteryAaSvg.displayName = 'BatteryAaSvg';

export const BatteryCoin3VSvg: React.FC = React.memo(() => (
  <svg width={56} height={58} viewBox="0 0 56 58" style={{ display: 'block', userSelect: 'none' }}>
    {/* Bottom Leads (+ at x=20, - at x=36, y=56) */}
    <line x1={20} y1={46} x2={20} y2={56} stroke="#FF5252" strokeWidth={2.4} strokeLinecap="round" />
    <line x1={36} y1={46} x2={36} y2={56} stroke="#94A3B8" strokeWidth={2.4} strokeLinecap="round" />
    {/* Metallic Silver Coin Cell */}
    <circle cx={28} cy={26} r={22} fill="#CBD5E1" stroke="#64748B" strokeWidth={1.6} />
    <circle cx={28} cy={26} r={17.5} fill="#E2E8F0" stroke="#94A3B8" strokeWidth={1} />
    <text x={28} y={21} fontSize="8" fontWeight="800" fill="#334155" fontFamily="monospace" textAnchor="middle">
      CR2032
    </text>
    <text x={28} y={33} fontSize="11" fontWeight="900" fill="#0F172A" fontFamily="monospace" textAnchor="middle">
      + 3V
    </text>
  </svg>
));
BatteryCoin3VSvg.displayName = 'BatteryCoin3VSvg';

export const SolarCellSvg: React.FC<{ sunlightPct: number }> = React.memo(({ sunlightPct }) => {
  const glow = Math.min(1, Math.max(0, sunlightPct / 100));
  return (
    <svg width={96} height={64} viewBox="0 0 96 64" style={{ display: 'block', userSelect: 'none' }}>
      {/* Leads (+ at x=32, - at x=64, y=62) */}
      <line x1={32} y1={52} x2={32} y2={62} stroke="#FF5252" strokeWidth={2.4} strokeLinecap="round" />
      <line x1={64} y1={52} x2={64} y2={62} stroke="#94A3B8" strokeWidth={2.4} strokeLinecap="round" />
      {/* Aluminum Frame */}
      <rect x={2} y={2} width={92} height={51} rx={4} fill="#1E293B" stroke="#94A3B8" strokeWidth={1.6} />
      {/* Photovoltaic Silicon Wafer */}
      <rect x={6} y={6} width={84} height={43} rx={2} fill="#1D4ED8" />
      {/* Sunlight Sheen */}
      <rect x={6} y={6} width={84} height={43} rx={2} fill="#FEF08A" opacity={glow * 0.28} />
      {/* Grid Busbars */}
      {[20, 34, 48, 62, 76].map((x) => (
        <line key={x} x1={x} y1={6} x2={x} y2={49} stroke="#93C5FD" strokeWidth={0.9} opacity={0.75} />
      ))}
      {[17, 28, 39].map((y) => (
        <line key={y} x1={6} y1={y} x2={90} y2={y} stroke="#93C5FD" strokeWidth={0.8} opacity={0.65} />
      ))}
      <rect x={27} y={36} width={42} height={11} rx={2.5} fill="rgba(7, 10, 8, 0.78)" />
      <text x={48} y={44} fontSize="7" fontWeight="800" fill="#BEFF0A" fontFamily="monospace" textAnchor="middle">
        SUN {Math.round(sunlightPct)}%
      </text>
    </svg>
  );
});
SolarCellSvg.displayName = 'SolarCellSvg';

export const PotatoBatterySvg: React.FC = React.memo(() => (
  <svg width={86} height={56} viewBox="0 0 86 56" style={{ display: 'block', userSelect: 'none' }}>
    {/* Copper (+) Electrode at (24, 8) */}
    <rect x={21} y={6} width={6} height={18} rx={1.5} fill="#EA580C" stroke="#9A3412" strokeWidth={1} />
    {/* Zinc Nail (-) Electrode at (62, 8) */}
    <rect x={59} y={6} width={6} height={18} rx={1.5} fill="#CBD5E1" stroke="#64748B" strokeWidth={1} />
    {/* Russet Potato Body */}
    <path
      d="M12 34 C10 21, 26 16, 44 17 C64 18, 78 24, 75 37 C72 49, 54 53, 37 52 C20 51, 13 45, 12 34 Z"
      fill="#B8874D"
      stroke="#7C5427"
      strokeWidth={1.6}
    />
    <ellipse cx={26} cy={29} rx={3} ry={1.6} fill="#8C6232" opacity={0.55} />
    <ellipse cx={60} cy={41} rx={3.5} ry={1.8} fill="#8C6232" opacity={0.55} />
    <text x={24} y={32} fontSize="9" fontWeight="900" fill="#FFF7ED" fontFamily="monospace" textAnchor="middle">
      +
    </text>
    <text x={62} y={32} fontSize="10" fontWeight="900" fill="#1E293B" fontFamily="monospace" textAnchor="middle">
      -
    </text>
    <text x={43} y={42} fontSize="8" fontWeight="800" fill="#2E1605" fontFamily="monospace" textAnchor="middle">
      0.85V
    </text>
  </svg>
));
PotatoBatterySvg.displayName = 'PotatoBatterySvg';

export const LemonBatterySvg: React.FC = React.memo(() => (
  <svg width={86} height={56} viewBox="0 0 86 56" style={{ display: 'block', userSelect: 'none' }}>
    {/* Copper (+) Electrode at (24, 8) */}
    <rect x={21} y={6} width={6} height={18} rx={1.5} fill="#EA580C" stroke="#9A3412" strokeWidth={1} />
    {/* Zinc Nail (-) Electrode at (62, 8) */}
    <rect x={59} y={6} width={6} height={18} rx={1.5} fill="#CBD5E1" stroke="#64748B" strokeWidth={1} />
    {/* Bright Yellow Lemon Body */}
    <path
      d="M8 35 C12 20, 27 16, 43 16 C59 16, 74 20, 78 35 C74 49, 59 53, 43 53 C27 53, 12 49, 8 35 Z"
      fill="#FACC15"
      stroke="#CA8A04"
      strokeWidth={1.6}
    />
    <ellipse cx={36} cy={24} rx={14} ry={4} fill="#FEF08A" opacity={0.6} />
    <text x={24} y={34} fontSize="9" fontWeight="900" fill="#7C2D12" fontFamily="monospace" textAnchor="middle">
      +
    </text>
    <text x={62} y={34} fontSize="10" fontWeight="900" fill="#1E293B" fontFamily="monospace" textAnchor="middle">
      -
    </text>
    <text x={43} y={44} fontSize="8" fontWeight="800" fill="#422006" fontFamily="monospace" textAnchor="middle">
      0.95V
    </text>
  </svg>
));
LemonBatterySvg.displayName = 'LemonBatterySvg';
