import React, { useMemo, useRef, useState } from 'react';
import type { CompilerDiagnostic } from '../CodeEditor';

export interface CodeEditorPaneProps {
  fileName: string;
  code: string;
  onChange: (nextCode: string) => void;
  onCompileAndRun: () => void;
  onTogglePause: () => void;
  onReset: () => void;
  onResetStarterSketch: () => void;
  isRunning: boolean;
  isPaused: boolean;
  compileState: {
    state: 'idle' | 'compiling' | 'success' | 'error';
    message: string;
    cached?: boolean;
    duration?: number;
    diagnostics?: CompilerDiagnostic[];
    rawOutput?: string;
  };
}

function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function highlightCppLine(line: string): string {
  let out = escapeHtml(line);
  out = out.replace(/(\/\/.*)$/g, '<span style="color:#64748B;font-style:italic">$1</span>');
  out = out.replace(/(&quot;[^&]*?&quot;|"[^"]*?")/g, '<span style="color:#34D399">$1</span>');
  out = out.replace(
    /\b(void|int|long|unsigned|float|double|bool|char|const|enum|struct|if|else|switch|case|break|return|for|while|true|false)\b/g,
    '<span style="color:#38BDF8;font-weight:600">$1</span>'
  );
  out = out.replace(
    /\b(setup|loop|pinMode|digitalWrite|digitalRead|analogRead|analogWrite|delay|delayMicroseconds|pulseIn|millis|map|Serial)\b/g,
    '<span style="color:#FBBF24">$1</span>'
  );
  out = out.replace(
    /\b(OUTPUT|INPUT|INPUT_PULLUP|HIGH|LOW|A0|A1|A2|A3|A4|A5)\b/g,
    '<span style="color:#C084FC;font-weight:600">$1</span>'
  );
  return out || ' ';
}

export const CodeEditorPane: React.FC<CodeEditorPaneProps> = ({
  fileName,
  code,
  onChange,
  onCompileAndRun,
  onTogglePause,
  onReset,
  onResetStarterSketch,
  isRunning,
  isPaused,
  compileState,
}) => {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const preRef = useRef<HTMLPreElement | null>(null);
  const gutterRef = useRef<HTMLDivElement | null>(null);

  const [activeLine, setActiveLine] = useState<number>(1);
  const [confirmResetSketch, setConfirmResetSketch] = useState<boolean>(false);

  const lines = useMemo(() => code.split('\n'), [code]);

  const errorLineMap = useMemo(() => {
    const map = new Map<number, CompilerDiagnostic>();
    for (const d of compileState.diagnostics ?? []) {
      map.set(d.line, d);
    }
    return map;
  }, [compileState.diagnostics]);

  const syncScroll = () => {
    const ta = textareaRef.current;
    if (!ta) return;
    if (preRef.current) {
      preRef.current.scrollTop = ta.scrollTop;
      preRef.current.scrollLeft = ta.scrollLeft;
    }
    if (gutterRef.current) {
      gutterRef.current.scrollTop = ta.scrollTop;
    }
  };

  const updateCursorLine = () => {
    const ta = textareaRef.current;
    if (!ta) return;
    const before = ta.value.slice(0, ta.selectionStart);
    setActiveLine(before.split('\n').length);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Tab') {
      e.preventDefault();
      const ta = e.currentTarget;
      const start = ta.selectionStart;
      const end = ta.selectionEnd;
      const updated = `${code.slice(0, start)}  ${code.slice(end)}`;
      onChange(updated);
      requestAnimationFrame(() => {
        if (textareaRef.current) {
          textareaRef.current.selectionStart = start + 2;
          textareaRef.current.selectionEnd = start + 2;
        }
      });
    }
  };

  const handleConfirmStarterReset = () => {
    setConfirmResetSketch(false);
    onResetStarterSketch();
  };

  return (
    <section
      style={{
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        minHeight: 0,
        backgroundColor: '#111827',
        border: '1px solid #1F2937',
        borderRadius: '10px',
        overflow: 'hidden',
      }}
    >
      {/* Top Action Toolbar */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '9px 12px',
          backgroundColor: '#0E1420',
          borderBottom: '1px solid #1F2937',
          gap: '8px',
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span
            style={{
              fontFamily: 'var(--font-mono)',
              fontSize: '12px',
              fontWeight: 700,
              color: '#F1F5F9',
            }}
          >
            {fileName}
          </span>
          <span
            style={{
              fontFamily: 'var(--font-mono)',
              fontSize: '10px',
              padding: '2px 6px',
              borderRadius: '4px',
              backgroundColor: '#1E293B',
              color: '#94A3B8',
            }}
          >
            Arduino C++
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
          <button
            onClick={onCompileAndRun}
            disabled={compileState.state === 'compiling'}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '7px 14px',
              borderRadius: '6px',
              border: 'none',
              background: 'linear-gradient(135deg, #06B6D4, #10B981)',
              color: '#04131C',
              fontFamily: 'var(--font-sans)',
              fontSize: '12px',
              fontWeight: 800,
              cursor: compileState.state === 'compiling' ? 'wait' : 'pointer',
              opacity: compileState.state === 'compiling' ? 0.7 : 1,
            }}
          >
            {compileState.state === 'compiling' ? (
              <>
                <span className="robosa-spinner" />
                <span>Compiling...</span>
              </>
            ) : (
              <>
                <span>▶</span>
                <span>Compile &amp; Run</span>
              </>
            )}
          </button>

          <button
            onClick={onTogglePause}
            disabled={!isRunning && !isPaused}
            style={{
              padding: '7px 10px',
              borderRadius: '6px',
              border: '1px solid #334155',
              backgroundColor: '#1E293B',
              color: isRunning || isPaused ? '#E2E8F0' : '#475569',
              fontFamily: 'var(--font-sans)',
              fontSize: '11.5px',
              fontWeight: 600,
              cursor: isRunning || isPaused ? 'pointer' : 'not-allowed',
            }}
          >
            {isPaused ? '▶ Resume' : '⏸ Pause'}
          </button>

          <button
            onClick={onReset}
            style={{
              padding: '7px 10px',
              borderRadius: '6px',
              border: '1px solid #334155',
              backgroundColor: '#1E293B',
              color: '#CBD5E1',
              fontFamily: 'var(--font-sans)',
              fontSize: '11.5px',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            ↺ Reset
          </button>

          {!confirmResetSketch ? (
            <button
              onClick={() => setConfirmResetSketch(true)}
              style={{
                padding: '7px 10px',
                borderRadius: '6px',
                border: '1px solid #1F2937',
                backgroundColor: 'transparent',
                color: '#94A3B8',
                fontFamily: 'var(--font-sans)',
                fontSize: '11px',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              Reset Starter
            </button>
          ) : (
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', backgroundColor: '#1E293B', padding: '3px 6px', borderRadius: '6px', border: '1px solid #F59E0B' }}>
              <span style={{ fontSize: '10px', color: '#FDE68A', fontFamily: 'var(--font-mono)' }}>Discard edits?</span>
              <button
                onClick={handleConfirmStarterReset}
                style={{ padding: '2px 7px', borderRadius: '4px', border: 'none', backgroundColor: '#EF4444', color: '#fff', fontSize: '10px', fontWeight: 700, cursor: 'pointer' }}
              >
                Yes
              </button>
              <button
                onClick={() => setConfirmResetSketch(false)}
                style={{ padding: '2px 7px', borderRadius: '4px', border: 'none', backgroundColor: '#334155', color: '#E2E8F0', fontSize: '10px', cursor: 'pointer' }}
              >
                No
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Compiler Diagnostics Banner */}
      {compileState.state === 'success' && (
        <div
          style={{
            padding: '7px 12px',
            backgroundColor: 'rgba(16, 185, 129, 0.1)',
            borderBottom: '1px solid rgba(16, 185, 129, 0.3)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            fontFamily: 'var(--font-mono)',
            fontSize: '11px',
            color: '#6EE7B7',
          }}
        >
          <span>✓ Compiled successfully{compileState.cached ? ' (cache hit)' : ''}</span>
          {compileState.duration !== undefined && <span>{compileState.duration} ms</span>}
        </div>
      )}

      {compileState.state === 'error' && (
        <div
          style={{
            padding: '8px 12px',
            backgroundColor: 'rgba(239, 68, 68, 0.1)',
            borderBottom: '1px solid rgba(239, 68, 68, 0.35)',
            maxHeight: '130px',
            overflowY: 'auto',
            fontFamily: 'var(--font-mono)',
            fontSize: '11px',
            color: '#FCA5A5',
          }}
        >
          <div style={{ fontWeight: 700, marginBottom: '4px', color: '#F87171' }}>
            ✕ Compilation Failed
          </div>
          {compileState.diagnostics && compileState.diagnostics.length > 0 ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
              {compileState.diagnostics.map((d, i) => (
                <div key={i}>
                  Line {d.line}:{d.column} [{d.severity}]: {d.message}
                </div>
              ))}
            </div>
          ) : (
            <pre style={{ margin: 0, whiteSpace: 'pre-wrap', fontSize: '10.5px', color: '#FECACA' }}>
              {compileState.rawOutput || compileState.message}
            </pre>
          )}
        </div>
      )}

      {/* Line-Numbered Syntax-Highlighted Editor Area */}
      <div style={{ position: 'relative', flex: 1, minHeight: 0, display: 'flex', backgroundColor: '#0B0F17', overflow: 'hidden' }}>
        {/* Line Numbers Gutter */}
        <div
          ref={gutterRef}
          style={{
            width: '46px',
            flexShrink: 0,
            backgroundColor: '#0E1420',
            borderRight: '1px solid #1F2937',
            padding: '12px 0',
            overflow: 'hidden',
            userSelect: 'none',
            fontFamily: 'var(--font-mono)',
            fontSize: '12.5px',
            lineHeight: '20px',
            textAlign: 'right',
          }}
        >
          {lines.map((_, idx) => {
            const ln = idx + 1;
            const hasErr = errorLineMap.has(ln);
            const isCurrent = activeLine === ln;
            return (
              <div
                key={ln}
                style={{
                  paddingRight: '10px',
                  height: '20px',
                  color: hasErr ? '#F87171' : isCurrent ? '#06B6D4' : '#475569',
                  fontWeight: hasErr || isCurrent ? 700 : 400,
                  backgroundColor: hasErr
                    ? 'rgba(239, 68, 68, 0.16)'
                    : isCurrent
                    ? 'rgba(6, 182, 212, 0.08)'
                    : 'transparent',
                }}
              >
                {ln}
              </div>
            );
          })}
        </div>

        {/* Overlay Highlighted Pre + Transparent Editable Textarea */}
        <div style={{ position: 'relative', flex: 1, overflow: 'hidden' }}>
          <pre
            ref={preRef}
            aria-hidden="true"
            style={{
              position: 'absolute',
              inset: 0,
              margin: 0,
              padding: '12px 14px',
              fontFamily: 'var(--font-mono)',
              fontSize: '12.5px',
              lineHeight: '20px',
              whiteSpace: 'pre',
              overflow: 'hidden',
              pointerEvents: 'none',
              color: '#E2E8F0',
              tabSize: 2,
            }}
          >
            {lines.map((line, idx) => {
              const ln = idx + 1;
              const isCurrent = activeLine === ln;
              const hasErr = errorLineMap.has(ln);
              return (
                <div
                  key={ln}
                  style={{
                    height: '20px',
                    backgroundColor: hasErr
                      ? 'rgba(239, 68, 68, 0.12)'
                      : isCurrent
                      ? 'rgba(6, 182, 212, 0.07)'
                      : 'transparent',
                  }}
                  dangerouslySetInnerHTML={{ __html: highlightCppLine(line) }}
                />
              );
            })}
          </pre>

          <textarea
            ref={textareaRef}
            value={code}
            onChange={(e) => {
              onChange(e.target.value);
              updateCursorLine();
            }}
            onScroll={syncScroll}
            onClick={updateCursorLine}
            onKeyUp={updateCursorLine}
            onKeyDown={handleKeyDown}
            spellCheck={false}
            autoCapitalize="off"
            autoComplete="off"
            autoCorrect="off"
            style={{
              position: 'absolute',
              inset: 0,
              width: '100%',
              height: '100%',
              margin: 0,
              padding: '12px 14px',
              border: 'none',
              outline: 'none',
              resize: 'none',
              background: 'transparent',
              color: 'transparent',
              caretColor: '#06B6D4',
              fontFamily: 'var(--font-mono)',
              fontSize: '12.5px',
              lineHeight: '20px',
              whiteSpace: 'pre',
              overflow: 'auto',
              tabSize: 2,
            }}
          />
        </div>
      </div>
    </section>
  );
};
