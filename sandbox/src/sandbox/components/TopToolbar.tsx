import React, { useEffect, useRef } from 'react';
import { isCircuitEditable } from '../sandboxReducer';
import { formatStudentValidationIssue } from '../studentCopy';
import type {
  SandboxComponent,
  SandboxExecutionMode,
  ValidationIssue,
} from '../types';

export interface TopToolbarProps {
  circuitName: string;
  components: readonly SandboxComponent[];
  mode: SandboxExecutionMode;
  canUndo: boolean;
  canRedo: boolean;
  validationIssues: readonly ValidationIssue[];
  validationPopoverOpen: boolean;
  codeDrawerOpen: boolean;
  rightDockOpen?: boolean;
  onRenameCircuit: (name: string) => void;
  onUndo: () => void;
  onRedo: () => void;
  onExportJson: () => void;
  onImportJsonFile: (file: File) => void;
  onToggleValidationPopover: () => void;
  onCloseValidationPopover: () => void;
  onToggleCodeDrawer: () => void;
  onToggleRightDock?: () => void;
  onStartSimulation: () => void;
  onStopSimulation: () => void;
  onOpenTour?: () => void;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
}

export const TopToolbar: React.FC<TopToolbarProps> = ({
  circuitName,
  components,
  mode,
  canUndo,
  canRedo,
  validationIssues,
  validationPopoverOpen,
  codeDrawerOpen,
  onRenameCircuit,
  onUndo,
  onRedo,
  onExportJson,
  onImportJsonFile,
  onToggleValidationPopover,
  onCloseValidationPopover,
  onToggleCodeDrawer,
  onStartSimulation,
  onStopSimulation,
  onOpenTour,
  theme,
  onToggleTheme,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const popoverAnchorRef = useRef<HTMLDivElement | null>(null);

  const editable = isCircuitEditable(mode);
  const isCompiling = mode === 'COMPILING' || mode === 'VALIDATING';
  const isSimActive = mode === 'RUNNING' || isCompiling;

  const errorCount = validationIssues.filter((i) => i.severity === 'error').length;
  const warningCount = validationIssues.filter((i) => i.severity === 'warning').length;

  useEffect(() => {
    if (!validationPopoverOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (
        popoverAnchorRef.current &&
        !popoverAnchorRef.current.contains(e.target as Node)
      ) {
        onCloseValidationPopover();
      }
    };
    window.addEventListener('mousedown', handleOutside);
    return () => window.removeEventListener('mousedown', handleOutside);
  }, [validationPopoverOpen, onCloseValidationPopover]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) {
      onImportJsonFile(file);
    }
  };

  let checkAccent = 'var(--rb-mint)';
  let checkBg = 'var(--rb-mint-soft)';
  let checkBorder = 'rgba(26, 209, 165, 0.42)';
  let checkLabel = 'Circuit Ready';

  if (errorCount > 0) {
    checkAccent = 'var(--rb-coral)';
    checkBg = 'var(--rb-coral-soft)';
    checkBorder = 'rgba(255, 82, 82, 0.48)';
    checkLabel =
      errorCount === 1 ? '1 Wire Needs Fixing' : `${errorCount} Wires Need Fixing`;
  } else if (warningCount > 0) {
    checkAccent = 'var(--rb-amber)';
    checkBg = 'var(--rb-amber-soft)';
    checkBorder = 'rgba(255, 176, 32, 0.45)';
    checkLabel = warningCount === 1 ? '1 Helpful Tip' : `${warningCount} Helpful Tips`;
  }

  return (
    <header
      style={{
        height: '54px',
        backgroundColor: 'var(--rb-bg-void)',
        borderBottom: '1px solid var(--rb-border)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '0 14px',
        gap: '12px',
        flexShrink: 0,
        zIndex: 60,
      }}
    >
      {/* Left: Authentic ROBOSA Brand + Project Title + Undo + Save / Open */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
        {/* ROBOSA wordmark only (icon removed) */}
        <div
          style={{
            fontFamily: 'var(--font-mono)',
            fontWeight: 800,
            fontSize: '16px',
            letterSpacing: '0.14em',
            lineHeight: 1,
            flexShrink: 0,
            paddingRight: '4px',
          }}
        >
          <span style={{ color: 'var(--rb-wordmark-robo)' }}>ROBO</span>
          <span style={{ color: 'var(--rb-wordmark-sa)' }}>SA</span>
        </div>

        <div
          style={{
            width: '1px',
            height: '22px',
            backgroundColor: 'var(--rb-border)',
            flexShrink: 0,
          }}
        />

        {/* Editable Invention Title */}
        <input
          data-tour-id="tour-project-name"
          type="text"
          aria-label="Invention name"
          value={circuitName}
          disabled={!editable}
          onChange={(e) => onRenameCircuit(e.target.value)}
          placeholder="Name your invention"
          title="Type a custom name for the circuit you are building."
          style={{
            height: '34px',
            width: '205px',
            padding: '0 11px',
            borderRadius: '7px',
            border: '1px solid var(--rb-border-strong)',
            backgroundColor: editable ? 'var(--rb-bg-canvas)' : 'var(--rb-bg-card)',
            color: editable ? 'var(--rb-text-main)' : 'var(--rb-text-secondary)',
            fontFamily: 'var(--font-sans)',
            fontSize: '13px',
            fontWeight: 600,
            outline: 'none',
          }}
        />

        {/* Undo & Redo Buttons */}
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
          <button
            data-tour-id="tour-undo"
            type="button"
            className="rb-icon-square-btn"
            disabled={!editable || !canUndo}
            onClick={onUndo}
            title="Step back to undo your last circuit change (Ctrl+Z)."
            aria-label="Undo last change"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
              <path
                d="M9 14L4 9L9 4"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M20 20V13C20 10.7909 18.2091 9 16 9H4"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>

          <button
            data-tour-id="tour-redo"
            type="button"
            className="rb-icon-square-btn"
            disabled={!editable || !canRedo}
            onClick={onRedo}
            title="Step forward to redo a change you just undid (Ctrl+Y)."
            aria-label="Redo undone change"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
              <path
                d="M15 14L20 9L15 4"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M4 20V13C4 10.7909 5.7909 9 8 9H20"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
        </div>

        {/* Save & Open Project Buttons */}
        <div
          data-tour-id="tour-save-open"
          style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
        >
          <button
            type="button"
            className="rb-toolbar-btn"
            onClick={onExportJson}
            title="Save your circuit and code to your computer so you can keep working later."
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
              <path
                d="M12 3V15M12 15L7 10M12 15L17 10M4 17V19C4 20.1 4.9 21 6 21H18C19.1 21 20 20.1 20 19V17"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <span>Save</span>
          </button>

          <button
            type="button"
            className="rb-toolbar-btn"
            disabled={!editable}
            onClick={() => fileInputRef.current?.click()}
            title={
              editable
                ? 'Open a saved Robosa circuit file from your computer.'
                : 'Stop the running circuit first before opening another project.'
            }
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
              <path
                d="M3 7C3 5.9 3.9 5 5 5H9.6L11.6 7H19C20.1 7 21 7.9 21 9V18C21 19.1 20.1 20 19 20H5C3.9 20 3 19.1 3 18V7Z"
                stroke="currentColor"
                strokeWidth="1.9"
                strokeLinejoin="round"
              />
            </svg>
            <span>Open</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,.robosa.json,application/json"
            onChange={handleFileChange}
            style={{ display: 'none' }}
          />
        </div>
      </div>

      {/* Right: Circuit Check + Code Editor + Run/Stop CTA + Tour Help Button */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '9px', flexShrink: 0 }}>
        {/* Rectangular Circuit Check Button + Student Coaching Popover */}
        <div ref={popoverAnchorRef} style={{ position: 'relative' }}>
          <button
            data-tour-id="tour-circuit-check"
            type="button"
            onClick={onToggleValidationPopover}
            aria-expanded={validationPopoverOpen}
            title="Check whether every part on your board has the power and ground wires it needs."
            style={{
              height: '34px',
              padding: '0 12px',
              borderRadius: '7px',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '7px',
              fontFamily: 'var(--font-sans)',
              fontSize: '12.5px',
              fontWeight: 700,
              backgroundColor: checkBg,
              border: `1px solid ${checkBorder}`,
              color: checkAccent,
              transition: 'transform 0.12s ease, filter 0.15s ease',
            }}
          >
            {errorCount > 0 ? (
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none">
                <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="2" />
                <path
                  d="M12 8V12.5M12 16H12.01"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                />
              </svg>
            ) : warningCount > 0 ? (
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none">
                <path
                  d="M12 4L21 20H3L12 4Z"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinejoin="round"
                />
                <path
                  d="M12 10V14M12 17H12.01"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
              </svg>
            ) : (
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none">
                <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="2" />
                <path
                  d="M8.5 12.5L10.8 14.8L15.5 9.8"
                  stroke="currentColor"
                  strokeWidth="2.1"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            )}
            <span>{checkLabel}</span>
          </button>

          {validationPopoverOpen && (
            <div
              role="dialog"
              aria-label="Circuit wiring check"
              className="rb-popover-panel"
              style={{
                position: 'absolute',
                top: '42px',
                right: 0,
                width: '370px',
                maxHeight: '360px',
                overflowY: 'auto',
                backgroundColor: 'var(--rb-bg-panel)',
                border: '1px solid var(--rb-border-strong)',
                borderRadius: '10px',
                padding: '14px',
                boxShadow: '0 18px 42px rgba(0, 0, 0, 0.72)',
                zIndex: 120,
                display: 'flex',
                flexDirection: 'column',
                gap: '10px',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  borderBottom: '1px solid var(--rb-border)',
                  paddingBottom: '8px',
                }}
              >
                <span
                  style={{
                    fontSize: '14px',
                    fontWeight: 700,
                    color: 'var(--rb-text-main)',
                  }}
                >
                  Circuit Check
                </span>
                <button
                  type="button"
                  onClick={onCloseValidationPopover}
                  aria-label="Close circuit check"
                  style={{
                    background: 'none',
                    border: 'none',
                    color: 'var(--rb-text-secondary)',
                    fontSize: '13px',
                    padding: '2px 5px',
                  }}
                >
                  ✕
                </button>
              </div>

              {validationIssues.length === 0 ? (
                <div
                  style={{
                    padding: '10px 12px',
                    borderRadius: '8px',
                    backgroundColor: 'var(--rb-mint-soft)',
                    border: '1px solid rgba(26, 209, 165, 0.35)',
                    color: 'var(--rb-mint-ink)',
                    fontSize: '12.5px',
                    lineHeight: 1.5,
                  }}
                >
                  Every wire on your board looks great! Press Run Circuit whenever you are ready to test your invention.
                </div>
              ) : (
                validationIssues.map((issue, idx) => {
                  const card = formatStudentValidationIssue(issue, components);
                  const isErr = card.severity === 'error';
                  return (
                    <div
                      key={`${issue.code}-${idx}`}
                      style={{
                        padding: '10px 12px',
                        borderRadius: '8px',
                        backgroundColor: isErr
                          ? 'var(--rb-coral-soft)'
                          : 'var(--rb-amber-soft)',
                        border: `1px solid ${
                          isErr
                            ? 'rgba(255, 82, 82, 0.42)'
                            : 'rgba(255, 176, 32, 0.42)'
                        }`,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '4px',
                      }}
                    >
                      <div
                        style={{
                          fontSize: '12.5px',
                          fontWeight: 700,
                          color: isErr ? 'var(--rb-coral-ink)' : 'var(--rb-amber-ink)',
                        }}
                      >
                        {card.title}
                      </div>
                      <div
                        style={{
                          fontSize: '12px',
                          color: 'var(--rb-text-main)',
                          lineHeight: 1.48,
                        }}
                      >
                        {card.guidance}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}
        </div>

        {/* Code & Serial Drawer Button */}
        <button
          data-tour-id="tour-code"
          type="button"
          onClick={onToggleCodeDrawer}
          className={`rb-toolbar-btn ${codeDrawerOpen ? 'rb-toolbar-btn--active' : ''}`}
          title="Open the Arduino code editor and watch messages in the Serial Monitor."
        >
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none">
            <path
              d="M8 7L3 12L8 17M16 7L21 12L16 17M13.5 5L10.5 19"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <span>Code</span>
        </button>

        {/* Primary Volt-Lime Run Circuit / Coral Stop Button */}
        {isSimActive ? (
          <button
            data-tour-id="tour-run"
            type="button"
            className="rb-cta-stop"
            onClick={onStopSimulation}
            title="Turn off the power so you can move parts and rewire your circuit."
          >
            {isCompiling ? (
              <>
                <span
                  className="robosa-spinner"
                  style={{
                    width: '12px',
                    height: '12px',
                    borderColor: 'rgba(22, 4, 4, 0.28)',
                    borderTopColor: '#160404',
                  }}
                />
                <span>Uploading...</span>
              </>
            ) : (
              <>
                <svg width="11" height="11" viewBox="0 0 12 12" fill="currentColor">
                  <rect x="1" y="1" width="10" height="10" rx="2" />
                </svg>
                <span>Stop</span>
              </>
            )}
          </button>
        ) : (
          <button
            data-tour-id="tour-run"
            type="button"
            className="rb-cta-run"
            onClick={onStartSimulation}
            title="Upload your code and power up your Arduino circuit!"
          >
            <svg width="12" height="12" viewBox="0 0 12 12" fill="currentColor">
              <path d="M2.2 1.3L10.6 6L2.2 10.7V1.3Z" />
            </svg>
            <span>Run Circuit</span>
          </button>
        )}

        {/* Top-Right ? Quick Tour Button (Matches Robosa Website Header) */}
        {onOpenTour && (
          <button
            data-tour-id="tour-help"
            type="button"
            className="rb-icon-square-btn"
            onClick={onOpenTour}
            title="Replay the quick walkthrough to see what every button on the workbench does."
            aria-label="Open quick walkthrough"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
              <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.8" />
              <path
                d="M9.6 9.4C9.9 8.1 11 7.4 12.2 7.4C13.6 7.4 14.7 8.3 14.7 9.6C14.7 10.7 13.9 11.3 12.9 11.8C12.2 12.2 12 12.7 12 13.5M12 16.6H12.01"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </svg>
          </button>
        )}

        {/* Dark / Light Theme Button (Beside the ? Button) */}
        <button
          data-tour-id="tour-theme"
          type="button"
          className="rb-icon-square-btn"
          onClick={onToggleTheme}
          title={
            theme === 'dark'
              ? 'Switch to the bright daylight theme.'
              : 'Switch to the dark night theme.'
          }
          aria-label={
            theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'
          }
        >
          {theme === 'dark' ? (
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
              <circle cx="12" cy="12" r="4.2" stroke="currentColor" strokeWidth="1.9" />
              <path
                d="M12 2.8V5M12 19V21.2M2.8 12H5M19 12H21.2M5.5 5.5L7 7M17 17L18.5 18.5M18.5 5.5L17 7M7 17L5.5 18.5"
                stroke="currentColor"
                strokeWidth="1.9"
                strokeLinecap="round"
              />
            </svg>
          ) : (
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
              <path
                d="M20 14.2A8 8 0 0 1 9.8 4a8 8 0 1 0 10.2 10.2Z"
                stroke="currentColor"
                strokeWidth="1.9"
                strokeLinejoin="round"
              />
            </svg>
          )}
        </button>
      </div>
    </header>
  );
};
