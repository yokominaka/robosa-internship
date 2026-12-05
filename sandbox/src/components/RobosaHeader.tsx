import React from 'react';

export type ActiveMissionId = 'sim1' | 'sim2';

interface RobosaHeaderProps {
  compileState: {
    state: 'idle' | 'compiling' | 'success' | 'error';
    cached?: boolean;
    duration?: number;
  };
  isRunning: boolean;
  cpuCycles?: number;
  missionTitle?: string;
  xp?: number;
  activeMission?: ActiveMissionId;
  onSelectMission?: (mission: ActiveMissionId) => void;
  onOpenDebugHarness?: () => void;
}

export const RobosaHeader: React.FC<RobosaHeaderProps> = ({
  compileState,
  isRunning,
  cpuCycles = 0,
  missionTitle = 'C1-M6 • SMART CROSSWALK',
  xp = 400,
  activeMission,
  onSelectMission,
  onOpenDebugHarness,
}) => {
  return (
    <header
      style={{
        height: '52px',
        backgroundColor: 'var(--bg-panel)',
        borderBottom: '1px solid var(--border-subtle)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '0 16px',
        userSelect: 'none',
        zIndex: 50,
        gap: '12px',
      }}
    >
      {/* Left: Brand Wordmark + Mission Identity + Switcher */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0 }}>
        {/* Radar Icon & Wordmark */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', flexShrink: 0 }}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
            <circle cx="12" cy="12" r="10" stroke="var(--volt-lime)" strokeWidth="1.5" strokeOpacity="0.4" />
            <circle cx="12" cy="12" r="6" stroke="var(--volt-lime)" strokeWidth="1.5" strokeOpacity="0.7" />
            <circle cx="12" cy="12" r="2" fill="var(--volt-lime)" />
            <line x1="12" y1="2" x2="12" y2="22" stroke="var(--volt-lime)" strokeWidth="1" strokeOpacity="0.2" />
            <line x1="2" y1="12" x2="22" y2="12" stroke="var(--volt-lime)" strokeWidth="1" strokeOpacity="0.2" />
          </svg>
          <div style={{ fontFamily: 'var(--font-mono)', fontWeight: 900, fontSize: '15px', letterSpacing: '0.08em' }}>
            <span style={{ color: '#ffffff' }}>ROBO</span>
            <span style={{ color: 'var(--volt-lime)' }}>SA</span>
          </div>
        </div>

        <div style={{ width: '1px', height: '20px', backgroundColor: 'var(--border-subtle)', flexShrink: 0 }} />

        {/* Mission Title */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
          <span
            style={{
              fontFamily: 'var(--font-mono)',
              fontSize: '11px',
              fontWeight: 700,
              color: 'var(--text-primary)',
              letterSpacing: '0.04em',
              whiteSpace: 'nowrap',
            }}
          >
            {missionTitle}
          </span>
          <span
            style={{
              padding: '2px 6px',
              backgroundColor: '#182216',
              border: '1px solid var(--border-subtle)',
              borderRadius: '4px',
              fontSize: '10px',
              color: 'var(--text-muted)',
              fontFamily: 'var(--font-mono)',
              whiteSpace: 'nowrap',
            }}
          >
            HIL SIMULATION
          </span>
        </div>

        {/* Mission Switcher Pill */}
        {onSelectMission && activeMission && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              backgroundColor: '#0b0f0a',
              border: '1px solid var(--border-subtle)',
              borderRadius: '5px',
              padding: '2px',
              gap: '2px',
              marginLeft: '4px',
            }}
          >
            <button
              onClick={() => onSelectMission('sim1')}
              style={{
                padding: '3px 8px',
                borderRadius: '3px',
                border: 'none',
                fontFamily: 'var(--font-mono)',
                fontSize: '10px',
                fontWeight: 700,
                cursor: 'pointer',
                backgroundColor: activeMission === 'sim1' ? 'var(--volt-lime)' : 'transparent',
                color: activeMission === 'sim1' ? '#080a08' : 'var(--text-muted)',
              }}
            >
              SIM 1
            </button>
            <button
              onClick={() => onSelectMission('sim2')}
              style={{
                padding: '3px 8px',
                borderRadius: '3px',
                border: 'none',
                fontFamily: 'var(--font-mono)',
                fontSize: '10px',
                fontWeight: 700,
                cursor: 'pointer',
                backgroundColor: activeMission === 'sim2' ? 'var(--volt-lime)' : 'transparent',
                color: activeMission === 'sim2' ? '#080a08' : 'var(--text-muted)',
              }}
            >
              SIM 2
            </button>
          </div>
        )}
      </div>

      {/* Middle: Badges (XP & Cadet Rank) */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
        {/* XP Badge */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '5px',
            backgroundColor: 'rgba(250, 204, 21, 0.08)',
            border: '1px solid rgba(250, 204, 21, 0.3)',
            padding: '3px 9px',
            borderRadius: '4px',
            fontSize: '11px',
            fontFamily: 'var(--font-mono)',
            fontWeight: 700,
            color: 'var(--amber-xp)',
          }}
        >
          <span>★</span>
          <span>XP {xp}</span>
        </div>

        {/* Rank Badge */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '5px',
            backgroundColor: 'rgba(56, 189, 248, 0.08)',
            border: '1px solid rgba(56, 189, 248, 0.3)',
            padding: '3px 9px',
            borderRadius: '4px',
            fontSize: '11px',
            fontFamily: 'var(--font-mono)',
            fontWeight: 700,
            color: 'var(--cyan-telemetry)',
          }}
        >
          <span style={{ fontSize: '9px', opacity: 0.7 }}>RANK</span>
          <span>Circuit Cadet</span>
        </div>
      </div>

      {/* Right: Telemetry, Harness Toggle & Compiler Status Pill */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexShrink: 0 }}>
        {/* Engine Hertz / Cycles */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11px', fontFamily: 'var(--font-mono)' }}>
          <span
            style={{
              width: '6px',
              height: '6px',
              borderRadius: '50%',
              backgroundColor: isRunning ? 'var(--volt-lime)' : 'var(--text-dim)',
              boxShadow: isRunning ? '0 0 6px var(--volt-lime)' : 'none',
            }}
          />
          <span style={{ color: 'var(--text-muted)' }}>16 MHz</span>
          <span style={{ color: 'var(--text-dim)' }}>|</span>
          <span style={{ color: 'var(--text-muted)' }}>{cpuCycles.toLocaleString()} cycles</span>
        </div>

        {onOpenDebugHarness && (
          <button
            onClick={onOpenDebugHarness}
            title="Switch to Phase 1 Headless Debug Harness"
            style={{
              backgroundColor: '#141a13',
              border: '1px solid var(--border-subtle)',
              borderRadius: '4px',
              padding: '4px 8px',
              fontSize: '10px',
              fontFamily: 'var(--font-mono)',
              fontWeight: 700,
              color: 'var(--text-muted)',
              cursor: 'pointer',
            }}
          >
            DEBUG
          </button>
        )}

        {/* Compiler Cache Pill */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            padding: '4px 12px',
            borderRadius: '20px',
            fontSize: '11px',
            fontFamily: 'var(--font-mono)',
            fontWeight: 800,
            letterSpacing: '0.04em',
            textTransform: 'uppercase',
            backgroundColor:
              compileState.state === 'error'
                ? 'rgba(239, 68, 68, 0.12)'
                : compileState.state === 'success'
                ? 'rgba(198, 255, 0, 0.1)'
                : compileState.state === 'compiling'
                ? 'rgba(56, 189, 248, 0.12)'
                : '#141a13',
            border: `1px solid ${
              compileState.state === 'error'
                ? 'var(--crimson-fault)'
                : compileState.state === 'success'
                ? 'var(--volt-lime)'
                : compileState.state === 'compiling'
                ? 'var(--cyan-telemetry)'
                : 'var(--border-subtle)'
            }`,
            color:
              compileState.state === 'error'
                ? 'var(--crimson-fault)'
                : compileState.state === 'success'
                ? 'var(--volt-lime)'
                : compileState.state === 'compiling'
                ? 'var(--cyan-telemetry)'
                : 'var(--text-muted)',
          }}
        >
          {compileState.state === 'compiling' && 'COMPILING...'}
          {compileState.state === 'success' && (
            <span>
              {compileState.cached ? '⚡ CACHED' : '🔨 FRESH'}
              {compileState.duration !== undefined ? ` • ${compileState.duration}ms` : ''}
            </span>
          )}
          {compileState.state === 'error' && 'BUILD ERROR'}
          {compileState.state === 'idle' && 'SYSTEM READY'}
        </div>
      </div>
    </header>
  );
};
