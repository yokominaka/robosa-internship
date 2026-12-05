import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  generateCircuitSketch,
  getComponentCodeExample,
  resolveComponentWiredUnoPins,
} from '../componentCodeLibrary';
import { COMPONENT_TYPES, type ComponentType } from '../componentRegistry';
import { isCircuitEditable } from '../sandboxReducer';
import { STUDENT_PART_PROFILES } from '../studentCopy';
import type { CircuitState, SandboxExecutionMode } from '../types';

export interface SandboxSerialEntry {
  id: number;
  timestamp: string;
  text: string;
  direction?: 'tx' | 'rx';
}

export interface CodeSerialDrawerProps {
  isOpen: boolean;
  circuit: CircuitState;
  sketch: string;
  mode: SandboxExecutionMode;
  compileError: string | null;
  serialEntries: readonly SandboxSerialEntry[];
  onChangeSketch: (nextSketch: string) => void;
  onSendSerial: (text: string) => void;
  onClearSerial: () => void;
  onClose: () => void;
}

type LineEndingMode = 'nl' | 'crlf' | 'none';

export const CodeSerialDrawer: React.FC<CodeSerialDrawerProps> = ({
  isOpen,
  circuit,
  sketch,
  mode,
  compileError,
  serialEntries,
  onChangeSketch,
  onSendSerial,
  onClearSerial,
  onClose,
}) => {
  const serialBottomRef = useRef<HTMLDivElement | null>(null);
  const editable = isCircuitEditable(mode);
  const isRunning = mode === 'RUNNING';

  const [partsBarExpanded, setPartsBarExpanded] = useState(true);
  const [selectedSnippetTarget, setSelectedSnippetTarget] = useState<string | null>(null);
  const [catalogBrowseType, setCatalogBrowseType] = useState<ComponentType>('led');
  const [copiedFlag, setCopiedFlag] = useState(false);

  const [serialInput, setSerialInput] = useState('');
  const [lineEnding, setLineEnding] = useState<LineEndingMode>('nl');

  useEffect(() => {
    if (isOpen) {
      serialBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [serialEntries.length, isOpen]);

  const placedComponents = useMemo(() => circuit.components, [circuit.components]);

  const activeSnippet = useMemo(() => {
    if (!selectedSnippetTarget) return null;
    if (selectedSnippetTarget === '__catalog__') {
      return {
        label: STUDENT_PART_PROFILES[catalogBrowseType].friendlyName,
        example: getComponentCodeExample(catalogBrowseType),
      };
    }
    const comp = placedComponents.find((c) => c.id === selectedSnippetTarget);
    if (!comp) return null;
    const wired = resolveComponentWiredUnoPins(circuit, comp);
    return {
      label: comp.label?.trim() || STUDENT_PART_PROFILES[comp.type].friendlyName,
      example: getComponentCodeExample(comp.type, wired),
    };
  }, [selectedSnippetTarget, catalogBrowseType, placedComponents, circuit]);

  if (!isOpen) return null;

  const lineCount = Math.max(1, sketch.split('\n').length);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Tab' && editable) {
      e.preventDefault();
      const target = e.currentTarget;
      const start = target.selectionStart;
      const end = target.selectionEnd;
      const updated = sketch.slice(0, start) + '  ' + sketch.slice(end);
      onChangeSketch(updated);
      requestAnimationFrame(() => {
        target.selectionStart = start + 2;
        target.selectionEnd = start + 2;
      });
    }
  };

  const handleGenerateCombined = () => {
    if (!editable) return;
    onChangeSketch(generateCircuitSketch(circuit));
  };

  const handleCopySnippet = (code: string) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(code).catch(() => {});
      setCopiedFlag(true);
      window.setTimeout(() => setCopiedFlag(false), 1400);
    }
  };

  const handleSubmitSerial = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isRunning || circuit.board !== 'uno') return;
    const suffix = lineEnding === 'nl' ? '\n' : lineEnding === 'crlf' ? '\r\n' : '';
    const payload = serialInput + suffix;
    if (payload.length === 0) return;
    onSendSerial(payload);
    setSerialInput('');
  };

  return (
    <aside
      aria-label="Arduino code and serial monitor panel"
      style={{
        width: '460px',
        height: '100%',
        backgroundColor: 'var(--rb-bg-panel)',
        borderLeft: '1px solid var(--rb-border)',
        display: 'flex',
        flexDirection: 'column',
        flexShrink: 0,
        zIndex: 48,
        boxShadow: 'var(--rb-shadow-elevated)',
      }}
    >
      {/* Clean Header */}
      <div
        style={{
          height: '46px',
          padding: '0 14px',
          borderBottom: '1px solid var(--rb-border)',
          backgroundColor: 'var(--rb-bg-void)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '8px',
          flexShrink: 0,
        }}
      >
        <div style={{ minWidth: 0 }}>
          <div
            style={{
              fontSize: '13.5px',
              fontWeight: 700,
              color: 'var(--rb-text-main)',
            }}
          >
            Arduino Code
          </div>
          {!editable && (
            <div style={{ fontSize: '11px', color: 'var(--rb-amber)' }}>
              Press Stop in the top bar whenever you want to edit your code.
            </div>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
          <button
            type="button"
            disabled={!editable}
            onClick={handleGenerateCombined}
            title="Automatically generate a starter Arduino sketch for all wired parts on your mat."
            style={{
              backgroundColor: editable ? 'var(--rb-bg-olive)' : 'var(--rb-bg-card)',
              border: editable
                ? '1px solid var(--rb-border-olive)'
                : '1px solid var(--rb-border-strong)',
              borderRadius: '6px',
              color: editable ? 'var(--rb-volt-ink)' : 'var(--rb-text-muted)',
              fontFamily: 'var(--font-sans)',
              fontSize: '11.5px',
              fontWeight: 700,
              padding: '4px 10px',
              opacity: editable ? 1 : 0.5,
            }}
          >
            Generate Code
          </button>

          <button
            type="button"
            onClick={onClose}
            title="Close the code panel so you can see more of your workbench."
            style={{
              backgroundColor: 'var(--rb-bg-card)',
              border: '1px solid var(--rb-border-strong)',
              borderRadius: '6px',
              color: 'var(--rb-text-secondary)',
              fontFamily: 'var(--font-sans)',
              fontSize: '12px',
              fontWeight: 600,
              padding: '4px 10px',
            }}
          >
            Close
          </button>
        </div>
      </div>

      {/* Component Code Explorer Strip */}
      <div
        style={{
          borderBottom: '1px solid var(--rb-border)',
          backgroundColor: 'var(--rb-bg-panel)',
          padding: '8px 12px',
          display: 'flex',
          flexDirection: 'column',
          gap: '7px',
          flexShrink: 0,
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '8px',
          }}
        >
          <span
            style={{
              fontSize: '11.5px',
              fontWeight: 700,
              color: 'var(--rb-text-secondary)',
            }}
          >
            Component Code ({placedComponents.length} on mat)
          </span>

          <button
            type="button"
            onClick={() => setPartsBarExpanded((prev) => !prev)}
            style={{
              background: 'none',
              border: 'none',
              color: 'var(--rb-text-muted)',
              fontFamily: 'var(--font-sans)',
              fontSize: '11px',
              fontWeight: 600,
              padding: '0 4px',
            }}
          >
            {partsBarExpanded ? 'Hide' : 'Show'}
          </button>
        </div>

        {partsBarExpanded && (
          <>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px' }}>
              {placedComponents.map((comp) => {
                const label =
                  comp.label?.trim() || STUDENT_PART_PROFILES[comp.type].friendlyName;
                const active = selectedSnippetTarget === comp.id;
                return (
                  <button
                    key={comp.id}
                    type="button"
                    onClick={() =>
                      setSelectedSnippetTarget((prev) => (prev === comp.id ? null : comp.id))
                    }
                    title={`View ready-to-run Arduino code for ${label}.`}
                    style={{
                      borderRadius: '6px',
                      border: active
                        ? '1px solid var(--rb-border-olive)'
                        : '1px solid var(--rb-border-strong)',
                      backgroundColor: active ? 'var(--rb-bg-olive)' : 'var(--rb-bg-card)',
                      color: active ? 'var(--rb-volt-ink)' : 'var(--rb-text-secondary)',
                      fontFamily: 'var(--font-sans)',
                      fontSize: '11px',
                      fontWeight: 600,
                      padding: '3px 8px',
                    }}
                  >
                    {label}
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() =>
                  setSelectedSnippetTarget((prev) =>
                    prev === '__catalog__' ? null : '__catalog__'
                  )
                }
                title="Browse ready-to-run Arduino code examples for every part in the catalog."
                style={{
                  borderRadius: '6px',
                  border:
                    selectedSnippetTarget === '__catalog__'
                      ? '1px solid var(--rb-border-olive)'
                      : '1px dashed var(--rb-border-strong)',
                  backgroundColor:
                    selectedSnippetTarget === '__catalog__'
                      ? 'var(--rb-bg-olive)'
                      : 'var(--rb-bg-void)',
                  color:
                    selectedSnippetTarget === '__catalog__'
                      ? 'var(--rb-volt-ink)'
                      : 'var(--rb-text-muted)',
                  fontFamily: 'var(--font-sans)',
                  fontSize: '11px',
                  fontWeight: 600,
                  padding: '3px 8px',
                }}
              >
                All {COMPONENT_TYPES.length} Parts Code
              </button>
            </div>

            {selectedSnippetTarget === '__catalog__' && (
              <select
                aria-label="Choose a part to inspect its Arduino code"
                value={catalogBrowseType}
                onChange={(e) => setCatalogBrowseType(e.target.value as ComponentType)}
                style={{
                  height: '28px',
                  borderRadius: '6px',
                  border: '1px solid var(--rb-border-strong)',
                  backgroundColor: 'var(--rb-bg-void)',
                  color: 'var(--rb-text-main)',
                  fontFamily: 'var(--font-sans)',
                  fontSize: '11.5px',
                  padding: '0 8px',
                  outline: 'none',
                }}
              >
                {COMPONENT_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {STUDENT_PART_PROFILES[t].friendlyName}
                  </option>
                ))}
              </select>
            )}

            {activeSnippet && (
              <div
                style={{
                  borderRadius: '7px',
                  border: '1px solid var(--rb-border-strong)',
                  backgroundColor: 'var(--rb-bg-void)',
                  overflow: 'hidden',
                }}
              >
                <div
                  style={{
                    padding: '6px 9px',
                    borderBottom: '1px solid var(--rb-border)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '6px',
                  }}
                >
                  <span
                    style={{
                      fontSize: '11px',
                      fontWeight: 700,
                      color: 'var(--rb-text-main)',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {activeSnippet.label}
                  </span>
                  <div style={{ display: 'flex', gap: '5px', flexShrink: 0 }}>
                    <button
                      type="button"
                      onClick={() => handleCopySnippet(activeSnippet.example.snippet)}
                      style={{
                        borderRadius: '5px',
                        border: '1px solid var(--rb-border-strong)',
                        backgroundColor: 'var(--rb-bg-card)',
                        color: 'var(--rb-text-secondary)',
                        fontFamily: 'var(--font-sans)',
                        fontSize: '10.5px',
                        fontWeight: 600,
                        padding: '2px 7px',
                      }}
                    >
                      {copiedFlag ? 'Copied' : 'Copy'}
                    </button>
                    <button
                      type="button"
                      disabled={!editable}
                      onClick={() => {
                        onChangeSketch(`${activeSnippet.example.snippet}\n`);
                        setSelectedSnippetTarget(null);
                      }}
                      title="Load this part's example code directly into the Arduino editor below."
                      style={{
                        borderRadius: '5px',
                        border: '1px solid var(--rb-border-olive)',
                        backgroundColor: 'var(--rb-bg-olive)',
                        color: 'var(--rb-volt-ink)',
                        fontFamily: 'var(--font-sans)',
                        fontSize: '10.5px',
                        fontWeight: 700,
                        padding: '2px 8px',
                        opacity: editable ? 1 : 0.45,
                      }}
                    >
                      Use in Editor
                    </button>
                  </div>
                </div>
                <div
                  style={{
                    padding: '5px 9px',
                    fontSize: '11px',
                    color: 'var(--rb-text-secondary)',
                    borderBottom: '1px solid var(--rb-border)',
                  }}
                >
                  {activeSnippet.example.summary}
                </div>
                <pre
                  style={{
                    margin: 0,
                    padding: '8px 9px',
                    maxHeight: '135px',
                    overflowY: 'auto',
                    fontFamily: 'var(--font-mono)',
                    fontSize: '11px',
                    lineHeight: 1.45,
                    color: 'var(--rb-text-main)',
                    userSelect: 'text',
                  }}
                >
                  {activeSnippet.example.snippet}
                </pre>
              </div>
            )}
          </>
        )}
      </div>

      {/* Sketch Editor */}
      <div
        style={{
          flex: '1 1 50%',
          minHeight: '140px',
          display: 'flex',
          backgroundColor: 'var(--rb-bg-void)',
          overflow: 'hidden',
        }}
      >
        <div
          aria-hidden="true"
          style={{
            width: '40px',
            padding: '10px 8px 10px 0',
            backgroundColor: 'var(--rb-bg-panel)',
            borderRight: '1px solid var(--rb-border)',
            fontFamily: 'var(--font-mono)',
            fontSize: '12px',
            lineHeight: '19px',
            color: 'var(--rb-text-muted)',
            textAlign: 'right',
            userSelect: 'none',
            overflow: 'hidden',
            flexShrink: 0,
          }}
        >
          {Array.from({ length: lineCount }, (_, idx) => (
            <div key={idx + 1}>{idx + 1}</div>
          ))}
        </div>

        <textarea
          aria-label="Arduino C++ code editor"
          value={sketch}
          readOnly={!editable}
          onChange={(e) => onChangeSketch(e.target.value)}
          onKeyDown={handleKeyDown}
          spellCheck={false}
          style={{
            flex: 1,
            height: '100%',
            border: 'none',
            outline: 'none',
            resize: 'none',
            padding: '10px 12px',
            backgroundColor: 'var(--rb-bg-void)',
            color: editable ? 'var(--rb-text-main)' : 'var(--rb-text-secondary)',
            fontFamily: 'var(--font-mono)',
            fontSize: '12px',
            lineHeight: '19px',
            tabSize: 2,
            overflowY: 'auto',
            userSelect: 'text',
          }}
        />
      </div>

      {/* Compiler Feedback Box */}
      {compileError && (
        <div
          role="alert"
          style={{
            maxHeight: '130px',
            overflowY: 'auto',
            backgroundColor: 'var(--rb-error-banner-bg)',
            borderTop: '1px solid rgba(255, 82, 82, 0.5)',
            padding: '10px 14px',
            fontSize: '11.5px',
            color: 'var(--rb-coral-ink)',
            whiteSpace: 'pre-wrap',
            lineHeight: 1.48,
            userSelect: 'text',
            flexShrink: 0,
          }}
        >
          <div style={{ fontWeight: 700, color: 'var(--rb-coral-ink)', marginBottom: '4px' }}>
            Check this line in your code:
          </div>
          <div style={{ fontFamily: 'var(--font-mono)' }}>{compileError}</div>
        </div>
      )}

      {/* Live Interactive Serial Monitor (TX + RX) */}
      <div
        style={{
          flex: '1 1 38%',
          minHeight: '175px',
          borderTop: '1px solid var(--rb-border)',
          display: 'flex',
          flexDirection: 'column',
          backgroundColor: 'var(--rb-bg-serial)',
        }}
      >
        <div
          style={{
            height: '38px',
            padding: '0 14px',
            backgroundColor: 'var(--rb-bg-panel)',
            borderBottom: '1px solid var(--rb-border)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexShrink: 0,
          }}
        >
          <span
            style={{
              fontSize: '12.5px',
              fontWeight: 700,
              color: 'var(--rb-text-main)',
            }}
          >
            Serial Monitor
          </span>
          <button
            type="button"
            onClick={onClearSerial}
            title="Clear all printed messages from the Serial Monitor."
            style={{
              backgroundColor: 'var(--rb-bg-card)',
              border: '1px solid var(--rb-border-strong)',
              borderRadius: '5px',
              color: 'var(--rb-text-secondary)',
              fontFamily: 'var(--font-sans)',
              fontSize: '11px',
              fontWeight: 600,
              padding: '3px 9px',
            }}
          >
            Clear Messages
          </button>
        </div>

        <div
          style={{
            flex: 1,
            overflowY: 'auto',
            padding: '9px 14px',
            fontFamily: 'var(--font-mono)',
            fontSize: '11.5px',
            lineHeight: 1.5,
            userSelect: 'text',
          }}
        >
          {serialEntries.length === 0 ? (
            <div style={{ color: 'var(--rb-text-muted)', fontFamily: 'var(--font-sans)', fontSize: '12px' }}>
              Messages printed with Serial.print() or Serial.println() will appear right here while your circuit runs.
            </div>
          ) : (
            serialEntries.map((entry) => (
              <div key={entry.id} style={{ display: 'flex', gap: '8px' }}>
                <span style={{ color: 'var(--rb-text-muted)', flexShrink: 0 }}>
                  [{entry.timestamp}]
                </span>
                <span
                  style={{
                    color:
                      entry.direction === 'rx'
                        ? 'var(--rb-mint)'
                        : 'var(--rb-volt-ink)',
                    whiteSpace: 'pre-wrap',
                  }}
                >
                  {entry.direction === 'rx' ? `> ${entry.text}` : entry.text}
                </span>
              </div>
            ))
          )}
          <div ref={serialBottomRef} />
        </div>

        {/* Serial RX Input Bar */}
        <form
          onSubmit={handleSubmitSerial}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            padding: '7px 10px',
            borderTop: '1px solid var(--rb-border)',
            backgroundColor: 'var(--rb-bg-panel)',
            flexShrink: 0,
          }}
        >
          <input
            type="text"
            aria-label="Send message to Arduino Serial Monitor"
            value={serialInput}
            disabled={!isRunning || circuit.board !== 'uno'}
            onChange={(e) => setSerialInput(e.target.value)}
            placeholder={
              !isRunning
                ? 'Press Run Circuit to send messages to Serial.read()'
                : circuit.board !== 'uno'
                ? 'Add an Arduino Uno board to use Serial Monitor'
                : 'Type a message to send to Serial.read()...'
            }
            style={{
              flex: 1,
              minWidth: 0,
              height: '28px',
              padding: '0 9px',
              borderRadius: '6px',
              border: '1px solid var(--rb-border-strong)',
              backgroundColor: 'var(--rb-bg-void)',
              color: 'var(--rb-text-main)',
              fontFamily: 'var(--font-mono)',
              fontSize: '11.5px',
              outline: 'none',
            }}
          />
          <select
            aria-label="Serial line ending"
            value={lineEnding}
            disabled={!isRunning || circuit.board !== 'uno'}
            onChange={(e) => setLineEnding(e.target.value as LineEndingMode)}
            style={{
              height: '28px',
              borderRadius: '6px',
              border: '1px solid var(--rb-border-strong)',
              backgroundColor: 'var(--rb-bg-card)',
              color: 'var(--rb-text-secondary)',
              fontFamily: 'var(--font-sans)',
              fontSize: '11px',
              padding: '0 6px',
              outline: 'none',
            }}
          >
            <option value="nl">Newline</option>
            <option value="crlf">NL &amp; CR</option>
            <option value="none">No ending</option>
          </select>
          <button
            type="submit"
            disabled={!isRunning || circuit.board !== 'uno'}
            style={{
              height: '28px',
              padding: '0 11px',
              borderRadius: '6px',
              border: '1px solid var(--rb-border-olive)',
              backgroundColor: 'var(--rb-bg-olive)',
              color: 'var(--rb-volt-ink)',
              fontFamily: 'var(--font-sans)',
              fontSize: '11.5px',
              fontWeight: 700,
              opacity: isRunning && circuit.board === 'uno' ? 1 : 0.45,
            }}
          >
            Send
          </button>
        </form>
      </div>
    </aside>
  );
};
