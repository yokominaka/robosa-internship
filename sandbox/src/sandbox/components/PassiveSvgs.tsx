import React from 'react';

function formatCapShort(uf: number): string {
  if (uf < 1) {
    return `${Math.round(uf * 1000)}n`;
  }
  return uf >= 1000 ? `${(uf / 1000).toFixed(1)}m` : `${Math.round(uf)}u`;
}

export const CeramicCapacitorSvg: React.FC<{ capacitanceUf: number }> = React.memo(
  ({ capacitanceUf }) => (
    <svg width={32} height={42} viewBox="0 0 32 42" style={{ display: 'block', userSelect: 'none' }}>
      {/* Metal Leads terminating at (11.2, 40) and (20.8, 40) */}
      <line x1={11.2} y1={22} x2={11.2} y2={40} stroke="#CBD5E1" strokeWidth={2.1} strokeLinecap="round" />
      <line x1={20.8} y1={22} x2={20.8} y2={40} stroke="#CBD5E1" strokeWidth={2.1} strokeLinecap="round" />
      {/* Tan Ceramic Disc Body */}
      <ellipse cx={16} cy={14} rx={12.5} ry={11.5} fill="#D98A42" stroke="#9A571E" strokeWidth={1.3} />
      <ellipse cx={13} cy={10} rx={5.5} ry={3.5} fill="#F1B375" opacity={0.45} />
      <text
        x={16}
        y={16.5}
        fontSize="7"
        fontWeight="800"
        fill="#2E1605"
        fontFamily="monospace"
        textAnchor="middle"
      >
        {formatCapShort(capacitanceUf)}
      </text>
    </svg>
  )
);
CeramicCapacitorSvg.displayName = 'CeramicCapacitorSvg';

export const PolarizedCapacitorSvg: React.FC<{
  capacitanceUf: number;
  reversePolarity?: boolean;
}> = React.memo(({ capacitanceUf, reversePolarity = false }) => (
  <svg width={36} height={48} viewBox="0 0 36 48" style={{ display: 'block', userSelect: 'none' }}>
    {/* Leads terminating at (+: 13.2, 46) and (-: 22.8, 46) */}
    <line x1={13.2} y1={28} x2={13.2} y2={46} stroke="#CBD5E1" strokeWidth={2.2} strokeLinecap="round" />
    <line x1={22.8} y1={28} x2={22.8} y2={46} stroke="#CBD5E1" strokeWidth={2.2} strokeLinecap="round" />
    {/* Cylinder Body */}
    <rect
      x={5}
      y={5}
      width={26}
      height={26}
      rx={4}
      fill={reversePolarity ? '#7F1D1D' : '#1E3A5F'}
      stroke={reversePolarity ? '#FF5252' : '#0F172A'}
      strokeWidth={1.3}
    />
    {/* Silver Cathode Stripe on Right (-) Side */}
    <rect x={22.5} y={5.6} width={7.8} height={24.8} rx={2} fill="#CBD5E1" />
    {/* Top Aluminum Vent Cap */}
    <ellipse cx={18} cy={5.5} rx={12.5} ry={3.2} fill="#E2E8F0" stroke="#94A3B8" strokeWidth={0.9} />
    <text x={11.5} y={17} fontSize="8" fontWeight="800" fill="#BEFF0A" fontFamily="monospace" textAnchor="middle">
      +
    </text>
    <text x={26.4} y={20} fontSize="10" fontWeight="900" fill="#1E293B" fontFamily="monospace" textAnchor="middle">
      -
    </text>
    <text x={13.5} y={27} fontSize="6.5" fontWeight="700" fill="#F8FAFC" fontFamily="monospace" textAnchor="middle">
      {formatCapShort(capacitanceUf)}
    </text>
  </svg>
));
PolarizedCapacitorSvg.displayName = 'PolarizedCapacitorSvg';

export const DiodeSvg: React.FC = React.memo(() => (
  <svg width={64} height={18} viewBox="0 0 64 18" style={{ display: 'block', userSelect: 'none' }}>
    <line x1={2} y1={9} x2={62} y2={9} stroke="#CBD5E1" strokeWidth={2.2} strokeLinecap="round" />
    <rect x={16} y={2.5} width={32} height={13} rx={2.5} fill="#181C1F" stroke="#475569" strokeWidth={1.1} />
    {/* Silver Cathode Band */}
    <rect x={40} y={3.1} width={5} height={11.8} fill="#E2E8F0" />
    <text x={28} y={11.2} fontSize="6" fontWeight="700" fill="#94A3B8" fontFamily="monospace" textAnchor="middle">
      1N4007
    </text>
  </svg>
));
DiodeSvg.displayName = 'DiodeSvg';

export const ZenerDiodeSvg: React.FC<{ zenerVoltageV: number }> = React.memo(({ zenerVoltageV }) => (
  <svg width={64} height={18} viewBox="0 0 64 18" style={{ display: 'block', userSelect: 'none' }}>
    <line x1={2} y1={9} x2={62} y2={9} stroke="#CBD5E1" strokeWidth={2.2} strokeLinecap="round" />
    {/* Glass Orange Zener Body */}
    <rect x={16} y={2.5} width={32} height={13} rx={3} fill="#EA580C" stroke="#9A3412" strokeWidth={1.1} />
    {/* Black Cathode Band */}
    <rect x={40.5} y={3.1} width={4.8} height={11.8} fill="#0F172A" />
    <text x={28} y={11.2} fontSize="6.5" fontWeight="800" fill="#FFF7ED" fontFamily="monospace" textAnchor="middle">
      {zenerVoltageV}V
    </text>
  </svg>
));
ZenerDiodeSvg.displayName = 'ZenerDiodeSvg';

export const InductorSvg: React.FC<{ inductanceMh: number }> = React.memo(({ inductanceMh }) => (
  <svg width={64} height={22} viewBox="0 0 64 22" style={{ display: 'block', userSelect: 'none' }}>
    <line x1={2} y1={11} x2={62} y2={11} stroke="#CBD5E1" strokeWidth={2.2} strokeLinecap="round" />
    {/* Ferrite Core */}
    <rect x={14} y={6.5} width={36} height={9} rx={2} fill="#334155" stroke="#1E293B" strokeWidth={1} />
    {/* Wound Copper Coils */}
    {[18, 24, 30, 36, 42].map((cx) => (
      <ellipse
        key={cx}
        cx={cx}
        cy={11}
        rx={3.2}
        ry={7.8}
        fill="none"
        stroke="#D97706"
        strokeWidth={2.4}
      />
    ))}
    <text x={32} y={13} fontSize="5.8" fontWeight="800" fill="#FEF3C7" fontFamily="monospace" textAnchor="middle">
      {inductanceMh}mH
    </text>
  </svg>
));
InductorSvg.displayName = 'InductorSvg';

export const FuseSvg: React.FC<{ ratingMa: number; blown: boolean }> = React.memo(
  ({ ratingMa, blown }) => (
    <svg width={64} height={18} viewBox="0 0 64 18" style={{ display: 'block', userSelect: 'none' }}>
      <line x1={2} y1={9} x2={62} y2={9} stroke="#CBD5E1" strokeWidth={2.2} strokeLinecap="round" />
      {/* Glass Tube */}
      <rect
        x={16}
        y={2.5}
        width={32}
        height={13}
        rx={2}
        fill={blown ? 'rgba(69, 26, 26, 0.72)' : 'rgba(226, 232, 240, 0.25)'}
        stroke={blown ? '#FF5252' : '#94A3B8'}
        strokeWidth={1.1}
      />
      {/* Metal End Caps */}
      <rect x={12} y={2} width={8} height={14} rx={1.5} fill="#CBD5E1" stroke="#64748B" strokeWidth={0.9} />
      <rect x={44} y={2} width={8} height={14} rx={1.5} fill="#CBD5E1" stroke="#64748B" strokeWidth={0.9} />
      {/* Inner Filament (Intact or Melted) */}
      {blown ? (
        <g stroke="#FF5252" strokeWidth={1.4} strokeLinecap="round">
          <line x1={20} y1={9} x2={27} y2={6.5} />
          <line x1={37} y1={11.5} x2={44} y2={9} />
        </g>
      ) : (
        <line x1={20} y1={9} x2={44} y2={9} stroke="#FACC15" strokeWidth={1.5} />
      )}
      <text
        x={32}
        y={14}
        fontSize="5.2"
        fontWeight="700"
        fill={blown ? '#FCA5A5' : '#E2E8F0'}
        fontFamily="monospace"
        textAnchor="middle"
      >
        {blown ? 'BLOWN' : `${ratingMa}mA`}
      </text>
    </svg>
  )
);
FuseSvg.displayName = 'FuseSvg';
