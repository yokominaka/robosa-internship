/**
 * Robosa 2D Arduino Sandbox — Part Observer Modal
 *
 * Lets students inspect any catalog component (or Arduino Uno) up close before
 * placing it on the mat: drag-to-pan & zoomable/rotatable preview, interactive
 * pin and breadboard-strip highlights (matching the workbench mat), two-way
 * pinout table highlighting, Arduino starter code, and one-click placement.
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  describeBreadboardGroup,
  getBreadboardWorldHoles,
  isBreadboardType,
} from '../breadboardLayout';
import { COMPONENT_DIMENSIONS, UNO_BOARD_DIMENSIONS } from '../canvasLayout';
import { getComponentCodeExample } from '../componentCodeLibrary';
import {
  COMPONENT_REGISTRY,
  createDefaultComponentProps,
  type ComponentType,
  type PinSignalRole,
} from '../componentRegistry';
import { getAllUnoSocketHotspots, getComponentPinHotspots } from '../pinCoords';
import { STUDENT_PART_PROFILES } from '../studentCopy';
import type { SandboxComponent, SupportedBoardId } from '../types';
import { SandboxUnoBoard, WokwiPartRenderer } from './WokwiPartRenderer';

export interface PartObserverModalProps {
  target: ComponentType | 'uno' | null;
  board: SupportedBoardId;
  editable: boolean;
  onClose: () => void;
  onPlaceComponent: (type: ComponentType) => void;
  onAddUnoBoard: () => void;
  onLoadCodeToEditor: (code: string) => void;
}

const ROLE_LABELS: Record<PinSignalRole, string> = {
  vcc: 'Power Supply',
  gnd: 'Ground',
  digital_drive: 'Digital Output',
  digital_sense: 'Digital Input',
  analog_sense: 'Analog Signal',
  passive: 'Passive Terminal',
};

const UNO_OVERVIEW_PINS = [
  { id: 'D0 - D1', role: 'Serial UART', description: 'USB Serial TX and RX communication pins.' },
  { id: 'D2 - D13', role: 'Digital I/O', description: 'Twelve programmable digital input and output pins (D3, D5, D6, D9, D10, D11 support PWM).' },
  { id: 'A0 - A5', role: 'Analog Input', description: 'Six 10-bit analog sensor inputs reading 0V to 5V (A4/A5 also serve as I2C SDA/SCL).' },
  { id: '5V & 3.3V', role: 'Power Supply', description: 'Regulated positive voltage rails to power sensors, logic chips, and displays.' },
  { id: 'GND', role: 'Ground', description: 'Common 0V negative return path shared by every circuit connected to the Uno.' },
];

const UNO_EXAMPLE_CODE = `void setup() {
  pinMode(LED_BUILTIN, OUTPUT);
  Serial.begin(9600);
  Serial.println("Arduino Uno is powered on!");
}

void loop() {
  digitalWrite(LED_BUILTIN, HIGH);
  Serial.println("Built-in Pin 13 LED ON");
  delay(600);
  digitalWrite(LED_BUILTIN, LOW);
  Serial.println("Built-in Pin 13 LED OFF");
  delay(600);
}`;

interface ActiveInspectionInfo {
  key: string;
  title: string;
  detail: string;
}

export const PartObserverModal: React.FC<PartObserverModalProps> = ({
  target,
  board,
  editable,
  onClose,
  onPlaceComponent,
  onAddUnoBoard,
  onLoadCodeToEditor,
}) => {
  const [previewZoom, setPreviewZoom] = useState(1.0);
  const [previewPan, setPreviewPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [previewRotation, setPreviewRotation] = useState<0 | 90 | 180 | 270>(0);
  const [isDraggingStage, setIsDraggingStage] = useState(false);
  const [hoveredPinId, setHoveredPinId] = useState<string | null>(null);
  const [hoveredBbGroup, setHoveredBbGroup] = useState<string | null>(null);
  const [hoveredInfo, setHoveredInfo] = useState<ActiveInspectionInfo | null>(null);
  const [copied, setCopied] = useState(false);

  const stagePanRef = useRef<{
    pointerId: number;
    startClientX: number;
    startClientY: number;
    originX: number;
    originY: number;
  } | null>(null);

  useEffect(() => {
    setPreviewZoom(1.0);
    setPreviewPan({ x: 0, y: 0 });
    setPreviewRotation(0);
    setHoveredPinId(null);
    setHoveredBbGroup(null);
    setHoveredInfo(null);
    setCopied(false);
  }, [target]);

  useEffect(() => {
    if (!target) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [target, onClose]);

  const previewComponent = useMemo<SandboxComponent | null>(() => {
    if (!target || target === 'uno') return null;
    return {
      id: `observe-${target}`,
      type: target,
      x: 0,
      y: 0,
      props: createDefaultComponentProps(target),
    } as SandboxComponent;
  }, [target]);

  const componentHotspots = useMemo(() => {
    if (!previewComponent || isBreadboardType(previewComponent.type)) return [];
    return getComponentPinHotspots(previewComponent);
  }, [previewComponent]);

  const breadboardHoles = useMemo(() => {
    if (!previewComponent || !isBreadboardType(previewComponent.type)) return [];
    return getBreadboardWorldHoles(previewComponent);
  }, [previewComponent]);

  const unoHotspots = useMemo(() => {
    if (target !== 'uno') return [];
    return getAllUnoSocketHotspots({ x: 0, y: 0 });
  }, [target]);

  if (!target) return null;

  const isUno = target === 'uno';
  const entry = isUno ? null : COMPONENT_REGISTRY[target];
  const profile = isUno ? null : STUDENT_PART_PROFILES[target];
  const codeExample = isUno
    ? {
        title: 'Arduino Uno R3',
        summary: 'Blinks the built-in LED on Pin 13 and prints live status messages to the Serial Monitor.',
        snippet: UNO_EXAMPLE_CODE,
      }
    : getComponentCodeExample(target);

  const rawDims = isUno
    ? { width: UNO_BOARD_DIMENSIONS.width, height: UNO_BOARD_DIMENSIONS.height }
    : COMPONENT_DIMENSIONS[target];
  const rotatedWidth =
    previewRotation === 90 || previewRotation === 270 ? rawDims.height : rawDims.width;
  const rotatedHeight =
    previewRotation === 90 || previewRotation === 270 ? rawDims.width : rawDims.height;
  const baseFitScale = Math.min(
    2.6,
    Math.max(0.45, Math.min(540 / rotatedWidth, 180 / rotatedHeight))
  );
  const effectiveScale = baseFitScale * previewZoom;

  const handleStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.button !== 1) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    stagePanRef.current = {
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      originX: previewPan.x,
      originY: previewPan.y,
    };
    setIsDraggingStage(true);
  };

  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const active = stagePanRef.current;
    if (!active || active.pointerId !== e.pointerId) return;
    const dx = e.clientX - active.startClientX;
    const dy = e.clientY - active.startClientY;
    setPreviewPan({
      x: Math.round(active.originX + dx),
      y: Math.round(active.originY + dy),
    });
  };

  const handleStagePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const active = stagePanRef.current;
    if (!active || active.pointerId !== e.pointerId) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    stagePanRef.current = null;
    setIsDraggingStage(false);
  };

  const handleStageWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.12 : 1 / 1.12;
    setPreviewZoom((z) => Math.min(3.2, Math.max(0.6, Math.round(z * factor * 100) / 100)));
  };

  const handleResetView = () => {
    setPreviewZoom(1.0);
    setPreviewPan({ x: 0, y: 0 });
    setPreviewRotation(0);
  };

  const handleCopy = () => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(codeExample.snippet).catch(() => {});
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1400);
    }
  };

  const pinRadius = Math.max(2.8, Math.min(5.2, 4.6 / Math.sqrt(effectiveScale)));

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Observe ${isUno ? 'Arduino Uno Board' : profile?.friendlyName}`}
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(6, 10, 7, 0.72)',
        backdropFilter: 'blur(4px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '20px',
        zIndex: 120,
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: 'min(780px, 95vw)',
          maxHeight: '90vh',
          backgroundColor: 'var(--rb-bg-panel)',
          border: '1px solid var(--rb-border-strong)',
          borderRadius: '10px',
          boxShadow: 'var(--rb-shadow-elevated)',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
        }}
      >
        {/* Modal Header */}
        <div
          style={{
            padding: '13px 18px',
            backgroundColor: 'var(--rb-bg-void)',
            borderBottom: '1px solid var(--rb-border)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
          }}
        >
          <div>
            <div
              style={{
                fontSize: '16px',
                fontWeight: 800,
                color: 'var(--rb-text-main)',
              }}
            >
              {isUno ? 'Arduino Uno R3 Board' : profile?.friendlyName}
            </div>
            <div
              style={{
                fontSize: '12px',
                color: 'var(--rb-text-secondary)',
                marginTop: '2px',
              }}
            >
              {isUno
                ? 'Programmable ATmega328P microcontroller board that runs your Arduino C++ sketches.'
                : profile?.summary}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close part observer"
            style={{
              backgroundColor: 'var(--rb-bg-card)',
              border: '1px solid var(--rb-border-strong)',
              borderRadius: '6px',
              color: 'var(--rb-text-secondary)',
              fontFamily: 'var(--font-sans)',
              fontSize: '12px',
              fontWeight: 600,
              padding: '5px 11px',
              flexShrink: 0,
            }}
          >
            Close
          </button>
        </div>

        {/* Scrollable Inspection Body */}
        <div
          style={{
            flex: 1,
            overflowY: 'auto',
            padding: '16px 18px',
            display: 'flex',
            flexDirection: 'column',
            gap: '16px',
          }}
        >
          {/* Interactive Drag-to-Move & Pin-Highlighting Inspection Stage */}
          <div
            onPointerDown={handleStagePointerDown}
            onPointerMove={handleStagePointerMove}
            onPointerUp={handleStagePointerUp}
            onPointerCancel={handleStagePointerUp}
            onWheel={handleStageWheel}
            style={{
              position: 'relative',
              height: '260px',
              minHeight: '260px',
              flexShrink: 0,
              borderRadius: '8px',
              border: '1px solid var(--rb-border-strong)',
              backgroundColor: 'var(--rb-bg-canvas)',
              backgroundImage:
                'linear-gradient(to right, var(--rb-grid-line) 1px, transparent 1px), linear-gradient(to bottom, var(--rb-grid-line) 1px, transparent 1px)',
              backgroundSize: `${22 * previewZoom}px ${22 * previewZoom}px`,
              backgroundPosition: `${previewPan.x}px ${previewPan.y}px`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              overflow: 'hidden',
              touchAction: 'none',
              cursor: isDraggingStage ? 'grabbing' : 'grab',
            }}
          >
            {/* Live Pin / Strip Readout Pill (Top-Left) */}
            <div
              style={{
                position: 'absolute',
                left: '10px',
                top: '10px',
                zIndex: 10,
                pointerEvents: 'none',
                maxWidth: 'calc(100% - 20px)',
                padding: '5px 10px',
                borderRadius: '6px',
                backgroundColor: 'var(--rb-bg-floating-chip)',
                border: hoveredInfo
                  ? '1px solid var(--rb-border-olive)'
                  : '1px solid var(--rb-border-strong)',
                fontSize: '11.5px',
                color: hoveredInfo ? 'var(--rb-text-main)' : 'var(--rb-text-secondary)',
                boxShadow: 'var(--rb-shadow-elevated)',
              }}
            >
              {hoveredInfo ? (
                <span>
                  <strong style={{ fontFamily: 'var(--font-mono)', color: 'var(--rb-volt-ink)' }}>
                    {hoveredInfo.title}:{' '}
                  </strong>
                  {hoveredInfo.detail}
                </span>
              ) : (
                'Drag to move, scroll to zoom, and hover any pin or hole to inspect its connection.'
              )}
            </div>

            {/* Transformed Part + Exact Mat-Matched Pin & Connection Overlay */}
            <div
              style={{
                position: 'relative',
                width: `${rawDims.width}px`,
                height: `${rawDims.height}px`,
                transform: `translate(${previewPan.x}px, ${previewPan.y}px) scale(${effectiveScale}) rotate(${previewRotation}deg)`,
                transformOrigin: 'center center',
                transition: isDraggingStage ? 'none' : 'transform 0.14s ease',
              }}
            >
              <div style={{ pointerEvents: 'none' }}>
                {isUno ? (
                  <SandboxUnoBoard ledPower />
                ) : (
                  previewComponent && <WokwiPartRenderer component={previewComponent} />
                )}
              </div>

              {/* Interactive Pin & Breadboard Strip SVG Overlay */}
              <svg
                width={rawDims.width}
                height={rawDims.height}
                viewBox={`0 0 ${rawDims.width} ${rawDims.height}`}
                style={{
                  position: 'absolute',
                  inset: 0,
                  overflow: 'visible',
                  zIndex: 4,
                }}
              >
                {/* 1. Standard Component Pin Hotspots */}
                {componentHotspots.map((hotspot) => {
                  const isActive = hoveredPinId === hotspot.pinId;
                  const pinDef = entry?.pins.find((p) => p.id === hotspot.pinId);
                  return (
                    <g key={hotspot.pinId}>
                      {isActive && (
                        <circle
                          cx={hotspot.x}
                          cy={hotspot.y}
                          r={pinRadius * 1.85}
                          fill="rgba(190, 255, 10, 0.28)"
                          stroke="#BEFF0A"
                          strokeWidth={1.1}
                          style={{ pointerEvents: 'none' }}
                        />
                      )}
                      <circle
                        cx={hotspot.x}
                        cy={hotspot.y}
                        r={pinRadius}
                        fill={isActive ? '#BEFF0A' : 'rgba(26, 209, 165, 0.28)'}
                        stroke={isActive ? '#080C06' : '#1AD1A5'}
                        strokeWidth={isActive ? 1.4 : 1.1}
                        style={{ cursor: 'pointer' }}
                        onPointerDown={(e) => e.stopPropagation()}
                        onPointerEnter={() => {
                          setHoveredPinId(hotspot.pinId);
                          setHoveredInfo({
                            key: hotspot.pinId,
                            title: `Pin ${hotspot.pinId}`,
                            detail: pinDef
                              ? `${ROLE_LABELS[pinDef.role]} — ${pinDef.description}`
                              : hotspot.tooltip,
                          });
                        }}
                        onPointerLeave={() => {
                          setHoveredPinId(null);
                          setHoveredInfo(null);
                        }}
                      />
                    </g>
                  );
                })}

                {/* 2. Breadboard Internal Copper Strip Highlights */}
                {breadboardHoles.map((hole) => {
                  const inActiveStrip = hoveredBbGroup !== null && hole.group === hoveredBbGroup;
                  return (
                    <circle
                      key={hole.holeId}
                      cx={hole.x}
                      cy={hole.y}
                      r={inActiveStrip ? 3.2 : 2.3}
                      fill={inActiveStrip ? 'rgba(190, 255, 10, 0.88)' : 'transparent'}
                      stroke={inActiveStrip ? '#080C06' : 'transparent'}
                      strokeWidth={inActiveStrip ? 0.8 : 0}
                      style={{ cursor: 'pointer' }}
                      onPointerDown={(e) => e.stopPropagation()}
                      onPointerEnter={() => {
                        setHoveredBbGroup(hole.group);
                        setHoveredInfo({
                          key: hole.group,
                          title: `Hole ${hole.holeId}`,
                          detail: `${describeBreadboardGroup(hole.group)} — all glowing holes are connected together underneath.`,
                        });
                      }}
                      onPointerLeave={() => {
                        setHoveredBbGroup(null);
                        setHoveredInfo(null);
                      }}
                    />
                  );
                })}

                {/* 3. Arduino Uno Socket Hotspots */}
                {unoHotspots.map((sock) => {
                  const isActive = hoveredPinId === sock.socketKey;
                  return (
                    <g key={sock.socketKey}>
                      {isActive && (
                        <circle
                          cx={sock.x}
                          cy={sock.y}
                          r={6.5}
                          fill="rgba(190, 255, 10, 0.3)"
                          stroke="#BEFF0A"
                          strokeWidth={1.2}
                          style={{ pointerEvents: 'none' }}
                        />
                      )}
                      <circle
                        cx={sock.x}
                        cy={sock.y}
                        r={3.8}
                        fill={isActive ? '#BEFF0A' : 'rgba(26, 209, 165, 0.22)'}
                        stroke={isActive ? '#080C06' : 'rgba(26, 209, 165, 0.85)'}
                        strokeWidth={1}
                        style={{ cursor: 'pointer' }}
                        onPointerDown={(e) => e.stopPropagation()}
                        onPointerEnter={() => {
                          setHoveredPinId(sock.socketKey);
                          setHoveredInfo({
                            key: sock.socketKey,
                            title: `Arduino ${sock.unoPin}`,
                            detail: sock.tooltip,
                          });
                        }}
                        onPointerLeave={() => {
                          setHoveredPinId(null);
                          setHoveredInfo(null);
                        }}
                      />
                    </g>
                  );
                })}
              </svg>
            </div>

            {/* Preview Zoom, Rotate & Reset Controls (Bottom-Right) */}
            <div
              onPointerDown={(e) => e.stopPropagation()}
              onWheel={(e) => e.stopPropagation()}
              style={{
                position: 'absolute',
                right: '10px',
                bottom: '10px',
                zIndex: 10,
                display: 'inline-flex',
                gap: '5px',
                padding: '4px',
                borderRadius: '7px',
                backgroundColor: 'var(--rb-bg-floating-chip)',
                border: '1px solid var(--rb-border-strong)',
              }}
            >
              <button
                type="button"
                onClick={() =>
                  setPreviewZoom((z) => Math.max(0.6, Math.round((z - 0.25) * 100) / 100))
                }
                title="Zoom out the part preview."
                style={{
                  width: '26px',
                  height: '26px',
                  borderRadius: '5px',
                  border: '1px solid var(--rb-border-strong)',
                  backgroundColor: 'var(--rb-bg-card)',
                  color: 'var(--rb-text-main)',
                  fontFamily: 'var(--font-mono)',
                  fontWeight: 700,
                }}
              >
                -
              </button>
              <button
                type="button"
                onClick={handleResetView}
                title="Reset preview zoom, position, and rotation."
                style={{
                  height: '26px',
                  padding: '0 7px',
                  borderRadius: '5px',
                  border: '1px solid var(--rb-border-strong)',
                  backgroundColor: 'var(--rb-bg-void)',
                  color: 'var(--rb-volt-ink)',
                  fontFamily: 'var(--font-mono)',
                  fontSize: '11px',
                  fontWeight: 700,
                }}
              >
                {Math.round(previewZoom * 100)}%
              </button>
              <button
                type="button"
                onClick={() =>
                  setPreviewZoom((z) => Math.min(3.2, Math.round((z + 0.25) * 100) / 100))
                }
                title="Zoom in closer on this part."
                style={{
                  width: '26px',
                  height: '26px',
                  borderRadius: '5px',
                  border: '1px solid var(--rb-border-strong)',
                  backgroundColor: 'var(--rb-bg-card)',
                  color: 'var(--rb-text-main)',
                  fontFamily: 'var(--font-mono)',
                  fontWeight: 700,
                }}
              >
                +
              </button>
              <button
                type="button"
                onClick={() =>
                  setPreviewRotation((r) => (((r + 90) % 360) as 0 | 90 | 180 | 270))
                }
                title="Rotate the part preview by 90 degrees."
                style={{
                  height: '26px',
                  padding: '0 8px',
                  borderRadius: '5px',
                  border: '1px solid var(--rb-border-strong)',
                  backgroundColor: 'var(--rb-bg-card)',
                  color: 'var(--rb-text-secondary)',
                  fontFamily: 'var(--font-sans)',
                  fontSize: '11px',
                  fontWeight: 600,
                }}
              >
                Rotate ({previewRotation}°)
              </button>
            </div>
          </div>

          {/* Wiring Tip Banner */}
          <div
            style={{
              flexShrink: 0,
              padding: '10px 12px',
              borderRadius: '7px',
              backgroundColor: 'var(--rb-bg-void)',
              border: '1px solid var(--rb-border)',
              fontSize: '12.5px',
              color: 'var(--rb-text-main)',
              lineHeight: 1.45,
            }}
          >
            <strong style={{ color: 'var(--rb-mint)' }}>Wiring Guide: </strong>
            {isUno
              ? 'Connect any component GND pin to an Arduino GND socket, and connect signal pins to numbered digital or analog pins.'
              : profile?.wiringTip}
          </div>

          {/* Pinout Reference Table (Two-Way Hover Highlight With Preview!) */}
          <div style={{ flexShrink: 0 }}>
            <div
              style={{
                fontSize: '12.5px',
                fontWeight: 700,
                color: 'var(--rb-text-main)',
                marginBottom: '7px',
              }}
            >
              Pinout Details (hover a row to highlight its pin above)
            </div>
            {isUno ? (
              <div
                style={{
                  borderRadius: '7px',
                  border: '1px solid var(--rb-border)',
                  overflow: 'hidden',
                }}
              >
                {UNO_OVERVIEW_PINS.map((pin, idx) => (
                  <div
                    key={pin.id}
                    style={{
                      display: 'grid',
                      gridTemplateColumns: '90px 120px 1fr',
                      gap: '10px',
                      padding: '7px 11px',
                      fontSize: '11.5px',
                      backgroundColor: idx % 2 === 0 ? 'var(--rb-bg-void)' : 'var(--rb-bg-panel)',
                      borderTop: idx > 0 ? '1px solid var(--rb-border)' : 'none',
                    }}
                  >
                    <strong style={{ fontFamily: 'var(--font-mono)', color: 'var(--rb-volt-ink)' }}>
                      {pin.id}
                    </strong>
                    <span style={{ color: 'var(--rb-mint)', fontWeight: 600 }}>{pin.role}</span>
                    <span style={{ color: 'var(--rb-text-secondary)' }}>{pin.description}</span>
                  </div>
                ))}
              </div>
            ) : entry && entry.pins.length > 0 ? (
              <div
                style={{
                  borderRadius: '7px',
                  border: '1px solid var(--rb-border)',
                  overflow: 'hidden',
                }}
              >
                {entry.pins.map((pin, idx) => {
                  const isRowActive = hoveredPinId === pin.id;
                  return (
                    <div
                      key={pin.id}
                      onPointerEnter={() => {
                        setHoveredPinId(pin.id);
                        setHoveredInfo({
                          key: pin.id,
                          title: `Pin ${pin.id}`,
                          detail: `${ROLE_LABELS[pin.role]} — ${pin.description}`,
                        });
                      }}
                      onPointerLeave={() => {
                        setHoveredPinId(null);
                        setHoveredInfo(null);
                      }}
                      style={{
                        display: 'grid',
                        gridTemplateColumns: '76px 118px 1fr',
                        gap: '10px',
                        padding: '6px 11px',
                        fontSize: '11.5px',
                        backgroundColor: isRowActive
                          ? 'var(--rb-bg-olive)'
                          : idx % 2 === 0
                          ? 'var(--rb-bg-void)'
                          : 'var(--rb-bg-panel)',
                        borderTop: idx > 0 ? '1px solid var(--rb-border)' : 'none',
                        cursor: 'pointer',
                        transition: 'background-color 0.14s ease',
                      }}
                    >
                      <strong style={{ fontFamily: 'var(--font-mono)', color: 'var(--rb-volt-ink)' }}>
                        {pin.id}
                      </strong>
                      <span style={{ color: 'var(--rb-mint)', fontWeight: 600 }}>
                        {ROLE_LABELS[pin.role]}
                      </span>
                      <span style={{ color: 'var(--rb-text-secondary)' }}>{pin.description}</span>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div
                style={{
                  padding: '9px 11px',
                  borderRadius: '7px',
                  border: '1px solid var(--rb-border)',
                  backgroundColor: 'var(--rb-bg-void)',
                  fontSize: '12px',
                  color: 'var(--rb-text-secondary)',
                }}
              >
                Hover any breadboard hole above to see all holes connected together on the same internal copper strip.
              </div>
            )}
          </div>

          {/* Arduino Code Preview */}
          <div style={{ flexShrink: 0 }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: '7px',
              }}
            >
              <span
                style={{
                  fontSize: '12.5px',
                  fontWeight: 700,
                  color: 'var(--rb-text-main)',
                }}
              >
                Arduino Starter Code
              </span>
              <div style={{ display: 'flex', gap: '6px' }}>
                <button
                  type="button"
                  onClick={handleCopy}
                  style={{
                    borderRadius: '6px',
                    border: '1px solid var(--rb-border-strong)',
                    backgroundColor: 'var(--rb-bg-card)',
                    color: 'var(--rb-text-secondary)',
                    fontFamily: 'var(--font-sans)',
                    fontSize: '11px',
                    fontWeight: 600,
                    padding: '3px 9px',
                  }}
                >
                  {copied ? 'Copied' : 'Copy Code'}
                </button>
                <button
                  type="button"
                  disabled={!editable}
                  onClick={() => {
                    onLoadCodeToEditor(`${codeExample.snippet}\n`);
                    onClose();
                  }}
                  style={{
                    borderRadius: '6px',
                    border: '1px solid var(--rb-border-olive)',
                    backgroundColor: 'var(--rb-bg-olive)',
                    color: 'var(--rb-volt-ink)',
                    fontFamily: 'var(--font-sans)',
                    fontSize: '11px',
                    fontWeight: 700,
                    padding: '3px 9px',
                    opacity: editable ? 1 : 0.45,
                  }}
                >
                  Open in Code Editor
                </button>
              </div>
            </div>
            <pre
              style={{
                margin: 0,
                padding: '10px 12px',
                borderRadius: '7px',
                border: '1px solid var(--rb-border)',
                backgroundColor: 'var(--rb-bg-void)',
                fontFamily: 'var(--font-mono)',
                fontSize: '11.5px',
                lineHeight: 1.48,
                color: 'var(--rb-text-main)',
                overflowX: 'auto',
                userSelect: 'text',
              }}
            >
              {codeExample.snippet}
            </pre>
          </div>
        </div>

        {/* Modal Footer CTA */}
        <div
          style={{
            padding: '12px 18px',
            backgroundColor: 'var(--rb-bg-void)',
            borderTop: '1px solid var(--rb-border)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
          }}
        >
          <span style={{ fontSize: '12px', color: 'var(--rb-text-secondary)' }}>
            Ready to build with this part on your workbench mat?
          </span>
          <button
            type="button"
            disabled={!editable || (isUno && board === 'uno')}
            onClick={() => {
              if (isUno) {
                onAddUnoBoard();
              } else {
                onPlaceComponent(target);
              }
              onClose();
            }}
            style={{
              height: '34px',
              padding: '0 16px',
              borderRadius: '7px',
              border: '1px solid var(--rb-border-olive)',
              backgroundColor: 'var(--rb-bg-olive)',
              color: 'var(--rb-volt-ink)',
              fontFamily: 'var(--font-sans)',
              fontSize: '12.5px',
              fontWeight: 700,
              opacity: !editable || (isUno && board === 'uno') ? 0.5 : 1,
            }}
          >
            {isUno
              ? board === 'uno'
                ? 'Already on Mat'
                : 'Place Arduino on Mat'
              : 'Place on Mat'}
          </button>
        </div>
      </div>
    </div>
  );
};
