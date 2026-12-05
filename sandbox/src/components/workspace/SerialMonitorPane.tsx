import React, { useEffect, useRef, useState } from 'react';

export interface SerialEntry {
  text: string;
  timestamp: string;
}

export interface SerialMonitorPaneProps {
  entries: SerialEntry[];
  onClear: () => void;
  digitalPins: Record<string, boolean>;
  analogVoltages: Record<string, number>;
  activePins: string[];
}

const DIGITAL_PIN_ORDER = ['D2', 'D3', 'D4', 'D5', 'D6', 'D7', 'D8', 'D9', 'D10', 'D11', 'D12', 'D13'];

export const SerialMonitorPane: React.FC<SerialMonitorPaneProps> = ({
  entries,
  onClear,
  digitalPins,
  analogVoltages,
  activePins,
}) => {
  const [autoScroll, setAutoScroll] = useState(true);
  const [showTimestamps, setShowTimestamps] = useState(false);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (autoScroll && endRef.current) {
      endRef.current.scrollIntoView({ behavior: 'auto' });
    }
  }, [entries, autoScroll]);

  const activeSet = new Set(activePins);

  return (
    <section
      style={{
        backgroundColor: '#111827',
        border: '1px solid #1F2937',
        borderRadius: '10px',
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      {/* Header Bar */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '7px 12px',
          backgroundColor: '#0E1420',
          borderBottom: '1px solid #1F2937',
          flexWrap: 'wrap',
          gap: '8px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span style={{ fontFamily: 'var(--font-mono)', fontSize: '11px', fontWeight: 800, color: '#F1F5F9' }}>
            SERIAL MONITOR
          </span>
          <span
            style={{
              fontFamily: 'var(--font-mono)',
              fontSize: '10px',
              padding: '1px 6px',
              borderRadius: '4px',
              backgroundColor: 'rgba(6, 182, 212, 0.12)',
              border: '1px solid rgba(6, 182, 212, 0.35)',
              color: '#67E8F9',
            }}
          >
            9600 baud
          </span>
          <span style={{ fontFamily: 'var(--font-mono)', fontSize: '10px', color: '#64748B' }}>
            ({entries.length} lines)
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', fontFamily: 'var(--font-mono)', fontSize: '10.5px', color: '#94A3B8' }}>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={autoScroll}
              onChange={(e) => setAutoScroll(e.target.checked)}
              style={{ accentColor: '#06B6D4' }}
            />
            Auto-scroll
          </label>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={showTimestamps}
              onChange={(e) => setShowTimestamps(e.target.checked)}
              style={{ accentColor: '#06B6D4' }}
            />
            Timestamps
          </label>
          <button
            onClick={onClear}
            style={{
              padding: '3px 8px',
              borderRadius: '4px',
              border: '1px solid #334155',
              backgroundColor: '#1E293B',
              color: '#CBD5E1',
              fontFamily: 'var(--font-mono)',
              fontSize: '10px',
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            Clear
          </button>
        </div>
      </div>

      {/* Serial Output Log */}
      <div
        style={{
          height: '132px',
          overflowY: 'auto',
          backgroundColor: '#080C12',
          padding: '8px 12px',
          fontFamily: 'var(--font-mono)',
          fontSize: '11.5px',
          lineHeight: '1.55',
          color: '#34D399',
        }}
      >
        {entries.length === 0 ? (
          <div style={{ color: '#475569', fontStyle: 'italic' }}>
            Waiting for UART0 output... Click Compile &amp; Run to execute firmware on ATmega328P.
          </div>
        ) : (
          entries.map((entry, idx) => (
            <div key={idx} style={{ display: 'flex', gap: '8px' }}>
              <span style={{ color: '#334155', minWidth: '24px', textAlign: 'right', userSelect: 'none' }}>
                {idx + 1}
              </span>
              {showTimestamps && (
                <span style={{ color: '#64748B', userSelect: 'none' }}>[{entry.timestamp}]</span>
              )}
              <span style={{ color: entry.text.includes('OUT OF RANGE') ? '#FBBF24' : '#34D399', wordBreak: 'break-word' }}>
                {entry.text}
              </span>
            </div>
          ))
        )}
        <div ref={endRef} />
      </div>

      {/* Compact ATmega328P Live Pin Strip */}
      <div
        style={{
          padding: '7px 12px',
          backgroundColor: '#0E1420',
          borderTop: '1px solid #1F2937',
          display: 'flex',
          alignItems: 'center',
          gap: '5px',
          flexWrap: 'wrap',
        }}
      >
        <span style={{ fontFamily: 'var(--font-mono)', fontSize: '9.5px', fontWeight: 700, color: '#64748B', marginRight: '4px' }}>
          ATmega328P PINS:
        </span>

        {DIGITAL_PIN_ORDER.map((pin) => {
          const isHigh = Boolean(digitalPins[pin]);
          const isWired = activeSet.has(pin);
          return (
            <span
              key={pin}
              title={`${pin}: ${isHigh ? 'HIGH (5V)' : 'LOW (0V)'}`}
              style={{
                padding: '2px 5px',
                borderRadius: '4px',
                fontFamily: 'var(--font-mono)',
                fontSize: '9.5px',
                fontWeight: 700,
                backgroundColor: isHigh
                  ? 'rgba(16, 185, 129, 0.18)'
                  : isWired
                  ? '#111827'
                  : 'transparent',
                border: `1px solid ${
                  isHigh ? '#10B981' : isWired ? '#334155' : '#1E293B'
                }`,
                color: isHigh ? '#6EE7B7' : isWired ? '#94A3B8' : '#475569',
              }}
            >
              {pin}:{isHigh ? 'H' : 'L'}
            </span>
          );
        })}

        {(['A0', 'A1'] as const).map((apin) => {
          const volts = analogVoltages[apin] ?? 0;
          const isWired = activeSet.has(apin);
          return (
            <span
              key={apin}
              title={`${apin}: ${volts.toFixed(2)} V (ADC ${Math.round((volts / 5.0) * 1023)})`}
              style={{
                padding: '2px 6px',
                borderRadius: '4px',
                fontFamily: 'var(--font-mono)',
                fontSize: '9.5px',
                fontWeight: 700,
                backgroundColor: isWired ? 'rgba(6, 182, 212, 0.14)' : 'transparent',
                border: `1px solid ${isWired ? 'rgba(6, 182, 212, 0.45)' : '#1E293B'}`,
                color: isWired ? '#67E8F9' : '#475569',
              }}
            >
              {apin}:{volts.toFixed(2)}V
            </span>
          );
        })}
      </div>
    </section>
  );
};
