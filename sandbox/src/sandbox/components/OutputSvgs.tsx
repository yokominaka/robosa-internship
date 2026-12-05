import React from 'react';

export const LightBulbSvg: React.FC<{ brightness?: number }> = React.memo(({ brightness = 0 }) => {
  const b = Math.min(1, Math.max(0, brightness));
  return (
    <svg width={52} height={74} viewBox="0 0 52 74" style={{ display: 'block', userSelect: 'none' }}>
      {/* Warm Radial Glow Halo When Lit */}
      {b > 0.05 && (
        <circle
          cx={26}
          cy={26}
          r={24}
          fill="#FDE047"
          opacity={b * 0.42}
        />
      )}
      {/* Leads terminating at (18, 72) and (34, 72) */}
      <line x1={18} y1={56} x2={18} y2={72} stroke="#CBD5E1" strokeWidth={2.2} strokeLinecap="round" />
      <line x1={34} y1={56} x2={34} y2={72} stroke="#CBD5E1" strokeWidth={2.2} strokeLinecap="round" />
      {/* Glass Bulb Envelope */}
      <path
        d="M26 5 C13.5 5, 7 14, 7 25 C7 33, 13 38, 16 45 L36 45 C39 38, 45 33, 45 25 C45 14, 38.5 5, 26 5 Z"
        fill={b > 0.05 ? `rgba(254, 240, 138, ${0.28 + b * 0.68})` : 'rgba(226, 232, 240, 0.16)'}
        stroke={b > 0.05 ? '#FACC15' : '#94A3B8'}
        strokeWidth={1.5}
      />
      {/* Tungsten Filament */}
      <path
        d="M20 44 L21 26 L23.5 22 L26 26 L28.5 22 L31 26 L32 44"
        fill="none"
        stroke={b > 0.05 ? '#FFFFFF' : '#64748B'}
        strokeWidth={b > 0.05 ? 2 : 1.3}
        strokeLinejoin="round"
      />
      {/* Screw Base */}
      <rect x={15} y={45} width={22} height={13} rx={2.5} fill="#94A3B8" stroke="#475569" strokeWidth={1.2} />
      <line x1={16} y1={49.5} x2={36} y2={49.5} stroke="#475569" strokeWidth={1.1} />
      <line x1={16} y1={53.5} x2={36} y2={53.5} stroke="#475569" strokeWidth={1.1} />
    </svg>
  );
});
LightBulbSvg.displayName = 'LightBulbSvg';

export const VibrationMotorSvg: React.FC<{ vibrating?: boolean }> = React.memo(
  ({ vibrating = false }) => (
    <svg width={64} height={54} viewBox="0 0 64 54" style={{ display: 'block', userSelect: 'none' }}>
      {/* Leads (+ at 22, 52 and - at 42, 52) */}
      <line x1={22} y1={38} x2={22} y2={52} stroke="#FF5252" strokeWidth={2.2} strokeLinecap="round" />
      <line x1={42} y1={38} x2={42} y2={52} stroke="#38BDF8" strokeWidth={2.2} strokeLinecap="round" />
      {/* Vibration Ripple Arcs When Energized */}
      {vibrating && (
        <g stroke="#BEFF0A" strokeWidth={1.6} fill="none" strokeLinecap="round">
          <path d="M9 16 C5 21, 5 29, 9 34" />
          <path d="M5 12 C0 19, 0 31, 5 38" opacity={0.6} />
          <path d="M55 16 C59 21, 59 29, 55 34" />
          <path d="M59 12 C64 19, 64 31, 59 38" opacity={0.6} />
        </g>
      )}
      {/* Brushed Stainless Coin Disc */}
      <circle
        cx={32}
        cy={25}
        r={18}
        fill="#CBD5E1"
        stroke={vibrating ? '#BEFF0A' : '#64748B'}
        strokeWidth={vibrating ? 2 : 1.5}
      />
      <circle cx={32} cy={25} r={13} fill="#E2E8F0" stroke="#94A3B8" strokeWidth={1} />
      <text x={32} y={24} fontSize="6.2" fontWeight="900" fill="#1E293B" fontFamily="monospace" textAnchor="middle">
        VIBE
      </text>
      <text x={32} y={32} fontSize="5.5" fontWeight="800" fill={vibrating ? '#3F6212' : '#475569'} fontFamily="monospace" textAnchor="middle">
        {vibrating ? 'BUZZING' : '3V COIN'}
      </text>
    </svg>
  )
);
VibrationMotorSvg.displayName = 'VibrationMotorSvg';

export const DcMotorSvg: React.FC<{ rpm?: number; angleDeg?: number }> = React.memo(
  ({ rpm = 0, angleDeg = 0 }) => {
    const absRpm = Math.round(Math.abs(rpm));
    const dirLabel = absRpm < 10 ? 'STOP' : rpm > 0 ? `${absRpm} CW` : `${absRpm} CCW`;
    const active = absRpm >= 10;

    return (
      <svg width={92} height={64} viewBox="0 0 92 64" style={{ display: 'block', userSelect: 'none' }}>
        {/* Bottom Terminal Leads (+ at 22, 62 and - at 50, 62) */}
        <line x1={22} y1={49} x2={22} y2={62} stroke="#FF5252" strokeWidth={2.4} strokeLinecap="round" />
        <line x1={50} y1={49} x2={50} y2={62} stroke="#94A3B8" strokeWidth={2.4} strokeLinecap="round" />
        {/* Cylindrical Metallic Motor Can */}
        <rect
          x={6}
          y={10}
          width={60}
          height={40}
          rx={6}
          fill="#64748B"
          stroke={active ? '#BEFF0A' : '#334155'}
          strokeWidth={1.5}
        />
        {/* Metallic Highlight Band */}
        <rect x={8} y={13} width={56} height={9} rx={3} fill="#94A3B8" opacity={0.45} />
        {/* End Bell Cap on Left */}
        <rect x={4} y={14} width={8} height={32} rx={2} fill="#1E293B" />
        {/* Live RPM Readout Badge */}
        <rect x={14} y={24} width={44} height={15} rx={3} fill="#090D0A" stroke="#2B3C2C" strokeWidth={0.9} />
        <text
          x={36}
          y={34}
          fontSize="6.8"
          fontWeight="900"
          fill={active ? '#BEFF0A' : '#687A6B'}
          fontFamily="monospace"
          textAnchor="middle"
        >
          {dirLabel}
        </text>
        {/* Output Shaft & Spinning Rotor Disc on Right */}
        <rect x={66} y={27} width={10} height={6} fill="#CBD5E1" stroke="#475569" strokeWidth={0.8} />
        <g transform={`translate(80 30) rotate(${angleDeg})`}>
          <circle cx={0} cy={0} r={10} fill="#1E293B" stroke={active ? '#1AD1A5' : '#64748B'} strokeWidth={1.5} />
          <line x1={-7} y1={0} x2={7} y2={0} stroke="#BEFF0A" strokeWidth={2.2} strokeLinecap="round" />
          <line x1={0} y1={-7} x2={0} y2={7} stroke="#1AD1A5" strokeWidth={1.6} strokeLinecap="round" />
          <circle cx={0} cy={0} r={2.2} fill="#F8FAFC" />
        </g>
      </svg>
    );
  }
);
DcMotorSvg.displayName = 'DcMotorSvg';
