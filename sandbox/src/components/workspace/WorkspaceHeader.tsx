import React, { useState } from 'react';
import { getCompileEndpointLabel } from '../../simulator/core/compileClient';
import type { LabSimulationId } from '../canvas/BreadboardCanvas';
import { SIMULATION_CATALOG, SIMULATION_ORDER } from './simulationCatalog';

export interface CompilerBackendStatus {
  state: 'idle' | 'compiling' | 'success' | 'error';
  cached?: boolean;
  duration?: number;
}

interface WorkspaceHeaderProps {
  activeSim: LabSimulationId;
  onSelectSim: (id: LabSimulationId) => void;
  compilerStatus: CompilerBackendStatus;
  isRunning: boolean;
  cpuCycles: number;
  onOpenDebugHarness?: () => void;
}

export const WorkspaceHeader: React.FC<WorkspaceHeaderProps> = ({
  activeSim,
  onSelectSim,
  compilerStatus,
  isRunning,
  cpuCycles,
  onOpenDebugHarness,
}) => {
  const [guideOpen, setGuideOpen] = useState(false);
  const meta = SIMULATION_CATALOG[activeSim];
  const hostLabel = getCompileEndpointLabel();

  return (
    <>
      <header
        style={{
          height: '56px',
          backgroundColor: '#0E1420',
          borderBottom: '1px solid #1F2937',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '0 16px',
          gap: '12px',
          flexShrink: 0,
          userSelect: 'none',
          zIndex: 50,
        }}
      >
        {/* Left: Robosa.io Brand + Simulation Switcher Pills */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px', minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '9px', flexShrink: 0 }}>
            <div
              style={{
                width: '28px',
                height: '28px',
                borderRadius: '7px',
                background: 'linear-gradient(135deg, rgba(6,182,212,0.22), rgba(16,185,129,0.22))',
                border: '1px solid rgba(6,182,212,0.45)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                <circle cx="12" cy="12" r="9" stroke="#06B6D4" strokeWidth="1.8" strokeOpacity="0.6" />
                <circle cx="12" cy="12" r="4.5" stroke="#10B981" strokeWidth="1.8" />
                <circle cx="12" cy="12" r="1.8" fill="#06B6D4" />
              </svg>
            </div>
            <div>
              <div style={{ fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize: '14px', letterSpacing: '-0.01em', lineHeight: 1.1 }}>
                <span style={{ color: '#F8FAFC' }}>Robosa</span>
                <span style={{ color: '#06B6D4' }}>.io</span>
              </div>
              <div style={{ fontFamily: 'var(--font-mono)', fontSize: '9px', color: '#64748B', letterSpacing: '0.08em' }}>
                ROBOTICS LAB
              </div>
            </div>
          </div>

          <div style={{ width: '1px', height: '24px', backgroundColor: '#1F2937', flexShrink: 0 }} />

          {/* 3 Simulation Switcher Pills */}
          <nav
            aria-label="Simulation selector"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '4px',
              backgroundColor: '#0B0F17',
              border: '1px solid #1F2937',
              borderRadius: '8px',
              padding: '3px',
              overflowX: 'auto',
            }}
          >
            {SIMULATION_ORDER.map((id) => {
              const item = SIMULATION_CATALOG[id];
              const isActive = activeSim === id;
              return (
                <button
                  key={id}
                  onClick={() => onSelectSim(id)}
                  style={{
                    padding: '5px 11px',
                    borderRadius: '5px',
                    border: isActive ? '1px solid rgba(6, 182, 212, 0.45)' : '1px solid transparent',
                    backgroundColor: isActive ? 'rgba(6, 182, 212, 0.14)' : 'transparent',
                    color: isActive ? '#E0F2FE' : '#94A3B8',
                    fontFamily: 'var(--font-mono)',
                    fontSize: '11px',
                    fontWeight: isActive ? 700 : 500,
                    cursor: 'pointer',
                    whiteSpace: 'nowrap',
                    transition: 'all 0.15s ease',
                  }}
                >
                  {item.shortLabel}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Right: Clock Telemetry, Compiler Status Badge, Circuit Guide Toggle */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexShrink: 0 }}>
          {/* 16 MHz Engine Status */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              fontFamily: 'var(--font-mono)',
              fontSize: '11px',
              color: '#94A3B8',
            }}
          >
            <span
              style={{
                width: '7px',
                height: '7px',
                borderRadius: '50%',
                backgroundColor: isRunning ? '#10B981' : '#475569',
                boxShadow: isRunning ? '0 0 8px rgba(16, 185, 129, 0.7)' : 'none',
              }}
            />
            <span>16 MHz</span>
            <span style={{ color: '#334155' }}>|</span>
            <span style={{ color: '#CBD5E1', minWidth: '82px', textAlign: 'right' }}>
              {(cpuCycles / 1_000_000).toFixed(2)}M cyc
            </span>
          </div>

          {/* Compiler Backend Status Badge */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              padding: '4px 10px',
              borderRadius: '999px',
              fontFamily: 'var(--font-mono)',
              fontSize: '10px',
              fontWeight: 700,
              backgroundColor:
                compilerStatus.state === 'error'
                  ? 'rgba(239, 68, 68, 0.12)'
                  : compilerStatus.state === 'success'
                  ? 'rgba(16, 185, 129, 0.12)'
                  : compilerStatus.state === 'compiling'
                  ? 'rgba(6, 182, 212, 0.15)'
                  : '#111827',
              border: `1px solid ${
                compilerStatus.state === 'error'
                  ? 'rgba(239, 68, 68, 0.45)'
                  : compilerStatus.state === 'success'
                  ? 'rgba(16, 185, 129, 0.45)'
                  : compilerStatus.state === 'compiling'
                  ? 'rgba(6, 182, 212, 0.5)'
                  : '#1F2937'
              }`,
              color:
                compilerStatus.state === 'error'
                  ? '#FCA5A5'
                  : compilerStatus.state === 'success'
                  ? '#6EE7B7'
                  : compilerStatus.state === 'compiling'
                  ? '#67E8F9'
                  : '#94A3B8',
            }}
          >
            <span
              style={{
                width: '6px',
                height: '6px',
                borderRadius: '50%',
                backgroundColor:
                  compilerStatus.state === 'error'
                    ? '#EF4444'
                    : compilerStatus.state === 'compiling'
                    ? '#06B6D4'
                    : '#10B981',
              }}
            />
            <span>
              {compilerStatus.state === 'compiling'
                ? 'Compiling...'
                : compilerStatus.state === 'success'
                ? `${compilerStatus.cached ? 'Cached' : 'Built'} · ${hostLabel}${
                    compilerStatus.duration !== undefined ? ` (${compilerStatus.duration}ms)` : ''
                  }`
                : compilerStatus.state === 'error'
                ? `Error · ${hostLabel}`
                : `Connected · ${hostLabel}`}
            </span>
          </div>

          {/* Circuit & Pinout Guide Drawer Toggle */}
          <button
            onClick={() => setGuideOpen(true)}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '6px 11px',
              borderRadius: '6px',
              border: '1px solid rgba(6, 182, 212, 0.4)',
              backgroundColor: 'rgba(6, 182, 212, 0.1)',
              color: '#67E8F9',
              fontFamily: 'var(--font-sans)',
              fontSize: '12px',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            <span>Circuit &amp; Pinout Guide</span>
          </button>

          {onOpenDebugHarness && (
            <button
              onClick={onOpenDebugHarness}
              title="Open Phase 1 Headless Verification Harness"
              style={{
                padding: '6px 8px',
                borderRadius: '6px',
                border: '1px solid #1F2937',
                backgroundColor: '#111827',
                color: '#64748B',
                fontFamily: 'var(--font-mono)',
                fontSize: '10px',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              P1 DEBUG
            </button>
          )}
        </div>
      </header>

      {/* Slide-Over Circuit & Pinout Guide Drawer */}
      {guideOpen && (
        <div
          onClick={() => setGuideOpen(false)}
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(2, 6, 23, 0.7)',
            backdropFilter: 'blur(3px)',
            zIndex: 100,
            display: 'flex',
            justifyContent: 'flex-end',
          }}
        >
          <aside
            onClick={(e) => e.stopPropagation()}
            style={{
              width: 'min(540px, 92vw)',
              height: '100%',
              backgroundColor: '#0E1420',
              borderLeft: '1px solid #1F2937',
              padding: '20px 22px',
              overflowY: 'auto',
              display: 'flex',
              flexDirection: 'column',
              gap: '18px',
              boxShadow: '-12px 0 36px rgba(0, 0, 0, 0.6)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <div>
                <div style={{ fontFamily: 'var(--font-mono)', fontSize: '11px', color: '#06B6D4', fontWeight: 700 }}>
                  CIRCUIT &amp; PINOUT REFERENCE · {meta.shortLabel.toUpperCase()}
                </div>
                <h2 style={{ margin: '4px 0 0 0', fontSize: '18px', color: '#F8FAFC' }}>{meta.title}</h2>
              </div>
              <button
                onClick={() => setGuideOpen(false)}
                style={{
                  backgroundColor: '#111827',
                  border: '1px solid #334155',
                  color: '#CBD5E1',
                  borderRadius: '6px',
                  padding: '4px 10px',
                  fontFamily: 'var(--font-mono)',
                  fontSize: '12px',
                  cursor: 'pointer',
                }}
              >
                ✕ Close
              </button>
            </div>

            <p style={{ margin: 0, fontSize: '13px', lineHeight: 1.6, color: '#94A3B8' }}>
              {meta.netlist.description}
            </p>

            {/* Learning Objectives */}
            <div
              style={{
                backgroundColor: '#111827',
                border: '1px solid #1F2937',
                borderRadius: '8px',
                padding: '12px 14px',
              }}
            >
              <div style={{ fontFamily: 'var(--font-mono)', fontSize: '11px', fontWeight: 700, color: '#10B981', marginBottom: '8px' }}>
                LEARNING OBJECTIVES
              </div>
              <ul style={{ margin: 0, paddingLeft: '18px', display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '12.5px', color: '#CBD5E1', lineHeight: 1.5 }}>
                {meta.objectives.map((obj, idx) => (
                  <li key={idx}>{obj}</li>
                ))}
              </ul>
            </div>

            {/* Hardware Pinout Table */}
            <div>
              <div style={{ fontFamily: 'var(--font-mono)', fontSize: '11px', fontWeight: 700, color: '#06B6D4', marginBottom: '8px' }}>
                ARDUINO UNO 1-TO-1 HARDWARE PINOUT
              </div>
              <div style={{ border: '1px solid #1F2937', borderRadius: '8px', overflow: 'hidden' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '11.5px' }}>
                  <thead>
                    <tr style={{ backgroundColor: '#111827', color: '#94A3B8', fontFamily: 'var(--font-mono)', textAlign: 'left' }}>
                      <th style={{ padding: '8px 10px', borderBottom: '1px solid #1F2937' }}>Component</th>
                      <th style={{ padding: '8px 10px', borderBottom: '1px solid #1F2937' }}>Pin</th>
                      <th style={{ padding: '8px 10px', borderBottom: '1px solid #1F2937' }}>AVR Reg</th>
                      <th style={{ padding: '8px 10px', borderBottom: '1px solid #1F2937' }}>Electrical Behavior</th>
                    </tr>
                  </thead>
                  <tbody>
                    {meta.pinoutTable.map((row, idx) => (
                      <tr key={idx} style={{ borderBottom: '1px solid #1F2937', color: '#E2E8F0' }}>
                        <td style={{ padding: '8px 10px', fontWeight: 600 }}>{row.component}</td>
                        <td style={{ padding: '8px 10px', fontFamily: 'var(--font-mono)', color: '#06B6D4', fontWeight: 700 }}>{row.unoPin}</td>
                        <td style={{ padding: '8px 10px', fontFamily: 'var(--font-mono)', color: '#94A3B8', fontSize: '10.5px' }}>{row.avrRegister}</td>
                        <td style={{ padding: '8px 10px', color: '#CBD5E1' }}>{row.behavior}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </aside>
        </div>
      )}
    </>
  );
};
