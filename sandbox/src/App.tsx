import React, { useEffect, useState } from 'react';
import { RobosaLabWorkspace } from './components/workspace/RobosaLabWorkspace';
import { DebugHarness } from './components/DebugHarness';
import { SandboxPage } from './sandbox/SandboxPage';
import './styles/robosa.css';

function isSandboxPathname(): boolean {
  if (typeof window === 'undefined') return false;
  const normalizedPath = window.location.pathname.replace(/\/+$/, '');
  return normalizedPath === '/sandbox';
}

export const App: React.FC = () => {
  const [isSandboxRoute, setIsSandboxRoute] = useState<boolean>(() => isSandboxPathname());
  const [showDebugHarness, setShowDebugHarness] = useState<boolean>(false);

  useEffect(() => {
    const handlePopState = () => {
      setIsSandboxRoute(isSandboxPathname());
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Standalone full-viewport 2D Arduino Sandbox route (/sandbox) — completely
  // isolated from the Simulations 1–3 lab workspace and tab navigation.
  if (isSandboxRoute) {
    return <SandboxPage />;
  }

  if (showDebugHarness) {
    return (
      <div style={{ minHeight: '100vh', background: '#fff', color: '#111' }}>
        <div
          style={{
            background: '#0E1420',
            borderBottom: '1px solid #1F2937',
            padding: '8px 16px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            fontFamily: 'var(--font-mono)',
            color: '#E2E8F0',
          }}
        >
          <span style={{ fontSize: '11px', fontWeight: 700 }}>
            ROBOSA PHASE 1 HEADLESS DEBUG HARNESS (SIMS 1–3)
          </span>
          <button
            onClick={() => setShowDebugHarness(false)}
            style={{
              background: 'linear-gradient(135deg, #06B6D4, #10B981)',
              color: '#04131C',
              border: 'none',
              borderRadius: '5px',
              padding: '5px 12px',
              fontSize: '11px',
              fontFamily: 'var(--font-mono)',
              fontWeight: 800,
              cursor: 'pointer',
            }}
          >
            ← Back to Robosa.io Robotics Lab UI
          </button>
        </div>
        <DebugHarness />
      </div>
    );
  }

  return <RobosaLabWorkspace onOpenDebugHarness={() => setShowDebugHarness(true)} />;
};

export default App;
