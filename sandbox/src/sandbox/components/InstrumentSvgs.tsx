import React from 'react';
import type { MultimeterMode } from '../componentRegistry';

const METER_MODE_META: Record<MultimeterMode, { label: string; dialAngle: number }> = {
  voltage: { label: 'DC VOLTS', dialAngle: -45 },
  current: { label: 'DC AMPS', dialAngle: -15 },
  resistance: { label: 'OHMS', dialAngle: 20 },
  continuity: { label: 'CONTINUITY', dialAngle: 52 },
};

export const MultimeterSvg: React.FC<{
  mode: MultimeterMode;
  displayText?: string;
  continuityBeep?: boolean;
}> = React.memo(({ mode, displayText, continuityBeep = false }) => {
  const meta = METER_MODE_META[mode];
  const readout = displayText ?? (mode === 'voltage' ? '0.00 V' : mode === 'current' ? '0.0 mA' : mode === 'resistance' ? 'OL' : 'OPEN');

  return (
    <svg width={116} height={136} viewBox="0 0 116 136" style={{ display: 'block', userSelect: 'none' }}>
      {/* Rugged Yellow Protective Bumper & Obsidian Case */}
      <rect x={2} y={2} width={112} height={128} rx={10} fill="#EAB308" stroke="#A16207" strokeWidth={1.6} />
      <rect x={8} y={8} width={100} height={116} rx={6} fill="#141916" stroke="#2D3A30" strokeWidth={1.2} />

      {/* Backlit Digital LCD Screen */}
      <rect
        x={15}
        y={15}
        width={86}
        height={38}
        rx={4}
        fill={continuityBeep ? '#1A2E14' : '#0B120D'}
        stroke={continuityBeep ? '#BEFF0A' : '#334436'}
        strokeWidth={1.2}
      />
      <text
        x={20}
        y={25}
        fontSize="6.5"
        fontWeight="700"
        fill="#1AD1A5"
        fontFamily="monospace"
      >
        {meta.label}
      </text>
      <text
        x={96}
        y={45}
        fontSize="14.5"
        fontWeight="900"
        fill={continuityBeep ? '#BEFF0A' : '#E8F7C6'}
        fontFamily="monospace"
        textAnchor="end"
      >
        {readout}
      </text>

      {/* Mode Labels Around Rotary Dial */}
      <text x={30} y={69} fontSize="7.5" fontWeight="800" fill={mode === 'voltage' ? '#BEFF0A' : '#94A3B8'} fontFamily="monospace">
        V
      </text>
      <text x={49} y={63} fontSize="7.5" fontWeight="800" fill={mode === 'current' ? '#BEFF0A' : '#94A3B8'} fontFamily="monospace">
        A
      </text>
      <text x={66} y={63} fontSize="7.5" fontWeight="800" fill={mode === 'resistance' ? '#BEFF0A' : '#94A3B8'} fontFamily="monospace">
        Ω
      </text>
      <text x={80} y={69} fontSize="6.5" fontWeight="800" fill={mode === 'continuity' ? '#BEFF0A' : '#94A3B8'} fontFamily="monospace">
        )))
      </text>

      {/* Rotary Mode Dial */}
      <circle cx={58} cy={86} r={17} fill="#1E2721" stroke="#475569" strokeWidth={1.5} />
      <g transform={`translate(58 86) rotate(${meta.dialAngle})`}>
        <rect x={-3} y={-14} width={6} height={28} rx={2} fill="#334155" stroke="#64748B" strokeWidth={0.8} />
        <rect x={-1.5} y={-13} width={3} height={7} rx={1} fill="#BEFF0A" />
      </g>

      {/* Bottom Red (+) and Black COM (-) Probe Sockets at (36, 132) & (80, 132) */}
      <text x={36} y={118} fontSize="7" fontWeight="800" fill="#FF6B6B" fontFamily="monospace" textAnchor="middle">
        V/Ω/A
      </text>
      <text x={80} y={118} fontSize="7" fontWeight="800" fill="#94A3B8" fontFamily="monospace" textAnchor="middle">
        COM
      </text>
      <circle cx={36} cy={130} r={5.2} fill="#DC2626" stroke="#FCA5A5" strokeWidth={1.1} />
      <circle cx={36} cy={130} r={2.3} fill="#0F172A" />
      <circle cx={80} cy={130} r={5.2} fill="#1E293B" stroke="#94A3B8" strokeWidth={1.1} />
      <circle cx={80} cy={130} r={2.3} fill="#020617" />
    </svg>
  );
});
MultimeterSvg.displayName = 'MultimeterSvg';

export const BenchPowerSupplySvg: React.FC<{
  setVoltageV: number;
  liveVoltageV?: number;
  liveCurrentA?: number;
  psuMode?: 'CV' | 'CC' | 'OFF';
  outputEnabled: boolean;
}> = React.memo(({ setVoltageV, liveVoltageV, liveCurrentA, psuMode, outputEnabled }) => {
  const mode = psuMode ?? (outputEnabled ? 'CV' : 'OFF');
  const displayV = mode === 'OFF' ? 0 : liveVoltageV ?? setVoltageV;
  const displayA = mode === 'OFF' ? 0 : liveCurrentA ?? 0;

  return (
    <svg width={148} height={98} viewBox="0 0 148 98" style={{ display: 'block', userSelect: 'none' }}>
      {/* Metal Lab Enclosure */}
      <rect x={2} y={2} width={144} height={90} rx={7} fill="#161D18" stroke="#3B4D3F" strokeWidth={1.6} />
      <rect x={8} y={8} width={132} height={78} rx={4} fill="#0D120E" stroke="#243026" strokeWidth={1} />

      {/* Header Title & CV/CC Status Box */}
      <text x={15} y={19} fontSize="6.5" fontWeight="800" fill="#A3B3A6" fontFamily="monospace">
        DC POWER SUPPLY
      </text>
      <rect
        x={106}
        y={11}
        width={28}
        height={11}
        rx={2.5}
        fill={mode === 'CC' ? 'rgba(255,176,32,0.2)' : mode === 'CV' ? 'rgba(26,209,165,0.2)' : '#1C241E'}
        stroke={mode === 'CC' ? '#FFB020' : mode === 'CV' ? '#1AD1A5' : '#475569'}
        strokeWidth={0.9}
      />
      <text
        x={120}
        y={19}
        fontSize="6.8"
        fontWeight="900"
        fill={mode === 'CC' ? '#FFB020' : mode === 'CV' ? '#1AD1A5' : '#64748B'}
        fontFamily="monospace"
        textAnchor="middle"
      >
        {mode}
      </text>

      {/* Dual LED Display Readouts (Volts + Amps) */}
      <rect x={14} y={25} width={58} height={32} rx={3.5} fill="#060907" stroke="#263328" strokeWidth={1} />
      <text x={18} y={34} fontSize="6" fontWeight="700" fill="#687A6B" fontFamily="monospace">
        VOLTS
      </text>
      <text x={68} y={51} fontSize="13.5" fontWeight="900" fill={mode === 'OFF' ? '#475569' : '#BEFF0A'} fontFamily="monospace" textAnchor="end">
        {displayV.toFixed(1)}V
      </text>

      <rect x={76} y={25} width={58} height={32} rx={3.5} fill="#060907" stroke="#263328" strokeWidth={1} />
      <text x={80} y={34} fontSize="6" fontWeight="700" fill="#687A6B" fontFamily="monospace">
        AMPS
      </text>
      <text x={130} y={51} fontSize="13.5" fontWeight="900" fill={mode === 'CC' ? '#FFB020' : mode === 'OFF' ? '#475569' : '#1AD1A5'} fontFamily="monospace" textAnchor="end">
        {displayA.toFixed(2)}A
      </text>

      {/* Output Binding Posts (+ at 42, 94 and - at 106, 94) */}
      <text x={42} y={76} fontSize="7.5" fontWeight="800" fill="#FF6B6B" fontFamily="monospace" textAnchor="middle">
        + OUT
      </text>
      <text x={106} y={76} fontSize="7.5" fontWeight="800" fill="#94A3B8" fontFamily="monospace" textAnchor="middle">
        - GND
      </text>
      <circle cx={42} cy={91} r={5.4} fill="#DC2626" stroke="#FCA5A5" strokeWidth={1.2} />
      <circle cx={42} cy={91} r={2.3} fill="#0F172A" />
      <circle cx={106} cy={91} r={5.4} fill="#1E293B" stroke="#94A3B8" strokeWidth={1.2} />
      <circle cx={106} cy={91} r={2.3} fill="#020617" />
    </svg>
  );
});
BenchPowerSupplySvg.displayName = 'BenchPowerSupplySvg';

export const OscilloscopeSvg: React.FC<{
  samples?: readonly number[];
  voltsPerDiv: 1 | 2 | 5;
  timebaseMsPerDiv: 1 | 5 | 20 | 100;
}> = React.memo(({ samples = [], voltsPerDiv, timebaseMsPerDiv }) => {
  const screenX = 11;
  const screenY = 16;
  const screenW = 146;
  const screenH = 68;
  const zeroY = screenY + screenH * 0.72; // 0V baseline slightly below center for 0..+V signals
  const pxPerDivY = screenH / 4;

  const latestV = samples.length > 0 ? samples[samples.length - 1] : 0;

  let pointsStr = '';
  if (samples.length >= 2) {
    const stepX = screenW / Math.max(1, samples.length - 1);
    pointsStr = samples
      .map((v, idx) => {
        const x = screenX + idx * stepX;
        const rawY = zeroY - (v / voltsPerDiv) * pxPerDivY;
        const clampedY = Math.min(screenY + screenH - 2, Math.max(screenY + 2, rawY));
        return `${x.toFixed(1)},${clampedY.toFixed(1)}`;
      })
      .join(' ');
  } else {
    pointsStr = `${screenX},${zeroY.toFixed(1)} ${screenX + screenW},${zeroY.toFixed(1)}`;
  }

  return (
    <svg width={168} height={116} viewBox="0 0 168 116" style={{ display: 'block', userSelect: 'none' }}>
      {/* Oscilloscope Outer Bezel */}
      <rect x={2} y={2} width={164} height={108} rx={8} fill="#141A16" stroke="#36483A" strokeWidth={1.6} />

      {/* Top Status Strip */}
      <text x={12} y={12} fontSize="6.5" fontWeight="800" fill="#1AD1A5" fontFamily="monospace">
        MINI SCOPE CH1
      </text>
      <text x={156} y={12} fontSize="6.8" fontWeight="800" fill="#BEFF0A" fontFamily="monospace" textAnchor="end">
        {latestV.toFixed(2)}V  {voltsPerDiv}V/d  {timebaseMsPerDiv}ms
      </text>

      {/* Dark Phosphor Graticule Screen */}
      <rect x={screenX} y={screenY} width={screenW} height={screenH} rx={4} fill="#050B07" stroke="#28382B" strokeWidth={1.1} />

      {/* Vertical Grid Divisions */}
      {[1, 2, 3, 4, 5, 6, 7].map((i) => {
        const gx = screenX + (screenW / 8) * i;
        return (
          <line
            key={`vx-${i}`}
            x1={gx}
            y1={screenY}
            x2={gx}
            y2={screenY + screenH}
            stroke="rgba(26, 209, 165, 0.14)"
            strokeWidth={0.7}
          />
        );
      })}

      {/* Horizontal Grid Divisions */}
      {[1, 2, 3].map((i) => {
        const gy = screenY + (screenH / 4) * i;
        return (
          <line
            key={`hy-${i}`}
            x1={screenX}
            y1={gy}
            x2={screenX + screenW}
            y2={gy}
            stroke="rgba(26, 209, 165, 0.14)"
            strokeWidth={0.7}
          />
        );
      })}

      {/* 0V Reference Dashed Axis */}
      <line
        x1={screenX}
        y1={zeroY}
        x2={screenX + screenW}
        y2={zeroY}
        stroke="rgba(163, 179, 166, 0.32)"
        strokeWidth={0.8}
        strokeDasharray="3 3"
      />

      {/* Glowing Volt-Lime Live Waveform Trace */}
      <polyline
        fill="none"
        stroke="rgba(190, 255, 10, 0.28)"
        strokeWidth={4}
        strokeLinecap="round"
        strokeLinejoin="round"
        points={pointsStr}
      />
      <polyline
        fill="none"
        stroke="#BEFF0A"
        strokeWidth={1.7}
        strokeLinecap="round"
        strokeLinejoin="round"
        points={pointsStr}
      />

      {/* Bottom BNC Connectors (CH1 at 46, 112 and GND at 122, 112) */}
      <text x={46} y={98} fontSize="7" fontWeight="800" fill="#BEFF0A" fontFamily="monospace" textAnchor="middle">
        CH1 PROBE
      </text>
      <text x={122} y={98} fontSize="7" fontWeight="800" fill="#94A3B8" fontFamily="monospace" textAnchor="middle">
        GND CLIP
      </text>
      <circle cx={46} cy={110} r={5.2} fill="#1E293B" stroke="#BEFF0A" strokeWidth={1.2} />
      <circle cx={46} cy={110} r={2.2} fill="#BEFF0A" />
      <circle cx={122} cy={110} r={5.2} fill="#1E293B" stroke="#94A3B8" strokeWidth={1.2} />
      <circle cx={122} cy={110} r={2.2} fill="#020617" />
    </svg>
  );
});
OscilloscopeSvg.displayName = 'OscilloscopeSvg';
