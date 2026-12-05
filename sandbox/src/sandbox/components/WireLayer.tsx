import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  describeBreadboardGroup,
  getBreadboardWorldHoles,
  isBreadboardType,
  type BreadboardWorldHole,
} from '../breadboardLayout';
import {
  JUMPER_WIRE_SWATCHES,
  buildJumperWirePath,
  getAllUnoSocketHotspots,
  getComponentPinHotspots,
  isRecommendedComponentToComponentMatch,
  isRecommendedPinMatch,
  resolveDefaultWireColor,
  resolveWireEndpointAnchor,
  type ComponentPinHotspot,
  type PinTangentDir,
  type UnoSocketHotspot,
} from '../pinCoords';
import { isCircuitEditable } from '../sandboxReducer';
import { STUDENT_PART_PROFILES } from '../studentCopy';
import type {
  SandboxComponent,
  SandboxExecutionMode,
  SupportedBoardId,
  WireConnection,
  WireEndpoint,
} from '../types';
import type { LiveComponentRuntimeState } from './WokwiPartRenderer';

export type DraftWireAnchor =
  | { kind: 'component'; hotspot: ComponentPinHotspot }
  | { kind: 'uno'; socket: UnoSocketHotspot }
  | { kind: 'breadboard'; hole: BreadboardWorldHole };

export interface WireLayerProps {
  board: SupportedBoardId;
  components: readonly SandboxComponent[];
  wires: readonly WireConnection[];
  mode: SandboxExecutionMode;
  boardOrigin: { x: number; y: number };
  zoom?: number;
  theme: 'dark' | 'light';
  selectedWireId: string | null;
  activeSignalColor: string;
  draftStart: DraftWireAnchor | null;
  runtimeByComponent?: Readonly<Record<string, LiveComponentRuntimeState>>;
  onChangeActiveSignalColor: (hex: string) => void;
  onSetDraftStart: (draft: DraftWireAnchor | null) => void;
  onSelectWire: (wireId: string | null) => void;
  onCreateWire: (from: WireEndpoint, to: WireEndpoint, color: string) => void;
  onUpdateWireColor: (wireId: string, color: string) => void;
  onDeleteWire: (wireId: string) => void;
}

interface HoveredPinBadge {
  key: string;
  x: number;
  y: number;
  label: string;
}

function inferCursorDir(
  from: { x: number; y: number },
  cursor: { x: number; y: number }
): PinTangentDir {
  const dx = cursor.x - from.x;
  const dy = cursor.y - from.y;
  if (Math.abs(dx) > Math.abs(dy)) {
    return dx > 0 ? 'left' : 'right';
  }
  return dy > 0 ? 'up' : 'down';
}

function formatEndpointFriendlyName(
  ep: WireEndpoint,
  componentMap: ReadonlyMap<string, SandboxComponent>
): string {
  switch (ep.kind) {
    case 'uno':
      return `Arduino ${ep.unoPin}`;
    case 'component': {
      const comp = componentMap.get(ep.componentId);
      const name = comp
        ? comp.label?.trim() || STUDENT_PART_PROFILES[comp.type].friendlyName
        : ep.componentId;
      return `${name} (${ep.pinId})`;
    }
    case 'breadboard':
      return `Breadboard (${ep.holeId})`;
  }
}

function isEndpointCarryingLiveSignal(
  ep: WireEndpoint,
  componentMap: ReadonlyMap<string, SandboxComponent>,
  runtimeByComponent?: Readonly<Record<string, LiveComponentRuntimeState>>
): boolean {
  if (ep.kind === 'uno') {
    return ep.unoPin === '5V' || ep.unoPin === '3.3V';
  }
  if (ep.kind === 'component') {
    const comp = componentMap.get(ep.componentId);
    if (!comp) return false;
    const runtime = runtimeByComponent?.[comp.id];
    if (comp.type === 'led') return Boolean(runtime?.ledLit);
    if (comp.type === 'buzzer') return Boolean(runtime?.buzzerActive);
    if (comp.type === 'pushbutton') return Boolean(runtime?.buttonPressed);
    if (
      comp.type === 'potentiometer' ||
      comp.type === 'ldr' ||
      comp.type === 'tmp36' ||
      comp.type === 'hcsr04'
    ) {
      return true;
    }
  }
  return false;
}

function isWireGroundEndpoint(ep: WireEndpoint): boolean {
  return ep.kind === 'uno' && ep.unoPin === 'GND';
}

export const WireLayer: React.FC<WireLayerProps> = ({
  board,
  components,
  wires,
  mode,
  boardOrigin,
  zoom = 1,
  theme,
  selectedWireId,
  activeSignalColor,
  draftStart,
  runtimeByComponent,
  onChangeActiveSignalColor,
  onSetDraftStart,
  onSelectWire,
  onCreateWire,
  onUpdateWireColor,
  onDeleteWire,
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [hoveredPin, setHoveredPin] = useState<HoveredPinBadge | null>(null);
  const [hoveredBreadboardStrip, setHoveredBreadboardStrip] = useState<{
    componentId: string;
    group: string;
  } | null>(null);
  const [cursorPos, setCursorPos] = useState<{ x: number; y: number } | null>(null);

  const editable = isCircuitEditable(mode);
  const isRunning = mode === 'RUNNING';
  const isLight = theme === 'light';
  const unoIdleFill = isLight ? 'rgba(255, 255, 255, 0.9)' : 'rgba(10, 15, 11, 0.55)';
  const unoIdleStroke = isLight ? 'rgba(67, 87, 70, 0.75)' : 'rgba(163, 179, 166, 0.55)';
  const partIdleFill = isLight ? 'rgba(255, 255, 255, 0.92)' : 'rgba(10, 15, 11, 0.7)';
  const partIdleStroke = isLight ? 'rgba(10, 123, 94, 0.9)' : 'rgba(26, 209, 165, 0.75)';
  const wireCasing = isLight ? 'rgba(16, 28, 18, 0.28)' : 'rgba(5, 8, 6, 0.8)';

  const unoHotspots = useMemo(
    () => (board === 'uno' ? getAllUnoSocketHotspots(boardOrigin) : []),
    [board, boardOrigin]
  );

  const componentHotspots = useMemo(
    () => components.flatMap((comp) => getComponentPinHotspots(comp)),
    [components]
  );

  const breadboardHoles = useMemo(
    () =>
      components
        .filter((comp) => isBreadboardType(comp.type))
        .flatMap((comp) => getBreadboardWorldHoles(comp)),
    [components]
  );

  const componentMap = useMemo(() => {
    const map = new Map<string, SandboxComponent>();
    for (const c of components) {
      map.set(c.id, c);
    }
    return map;
  }, [components]);

  useEffect(() => {
    if (!draftStart || !editable) {
      setCursorPos(null);
      return;
    }

    const handleWindowMove = (e: PointerEvent) => {
      const svgEl = svgRef.current;
      if (!svgEl) return;
      const rect = svgEl.getBoundingClientRect();
      setCursorPos({
        x: (e.clientX - rect.left) / zoom,
        y: (e.clientY - rect.top) / zoom,
      });
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onSetDraftStart(null);
      }
    };

    window.addEventListener('pointermove', handleWindowMove);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('pointermove', handleWindowMove);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [draftStart, editable, onSetDraftStart, zoom]);

  const handleComponentPinClick = (
    e: React.PointerEvent<SVGCircleElement>,
    hotspot: ComponentPinHotspot
  ) => {
    e.stopPropagation();
    if (!editable) return;

    onSelectWire(null);

    if (!draftStart) {
      onSetDraftStart({ kind: 'component', hotspot });
      setCursorPos({ x: hotspot.x, y: hotspot.y });
      return;
    }

    if (draftStart.kind === 'component') {
      const isSame =
        draftStart.hotspot.componentId === hotspot.componentId &&
        draftStart.hotspot.pinId === hotspot.pinId;
      if (isSame) {
        onSetDraftStart(null);
        return;
      }

      const fallbackRole =
        draftStart.hotspot.role === 'vcc' || hotspot.role === 'vcc'
          ? 'vcc'
          : draftStart.hotspot.role === 'gnd' || hotspot.role === 'gnd'
          ? 'gnd'
          : undefined;
      const color = resolveDefaultWireColor(undefined, activeSignalColor, fallbackRole);
      onCreateWire(
        {
          kind: 'component',
          componentId: draftStart.hotspot.componentId,
          pinId: draftStart.hotspot.pinId,
        },
        {
          kind: 'component',
          componentId: hotspot.componentId,
          pinId: hotspot.pinId,
        },
        color
      );
      onSetDraftStart(null);
      return;
    }

    if (draftStart.kind === 'breadboard') {
      const railRole =
        draftStart.hole.group === 'tp' || draftStart.hole.group === 'bp'
          ? 'vcc'
          : draftStart.hole.group === 'tn' || draftStart.hole.group === 'bn'
          ? 'gnd'
          : hotspot.role;
      const color = resolveDefaultWireColor(undefined, activeSignalColor, railRole);
      onCreateWire(
        {
          kind: 'breadboard',
          componentId: draftStart.hole.componentId,
          holeId: draftStart.hole.holeId,
        },
        {
          kind: 'component',
          componentId: hotspot.componentId,
          pinId: hotspot.pinId,
        },
        color
      );
      onSetDraftStart(null);
      return;
    }

    const color = resolveDefaultWireColor(
      draftStart.socket.unoPin,
      activeSignalColor,
      hotspot.role
    );
    onCreateWire(
      {
        kind: 'component',
        componentId: hotspot.componentId,
        pinId: hotspot.pinId,
      },
      {
        kind: 'uno',
        unoPin: draftStart.socket.unoPin,
        socketKey: draftStart.socket.socketKey,
      },
      color
    );
    onSetDraftStart(null);
  };

  const handleUnoSocketClick = (
    e: React.PointerEvent<SVGCircleElement>,
    socket: UnoSocketHotspot
  ) => {
    e.stopPropagation();
    if (!editable) return;

    onSelectWire(null);

    if (!draftStart) {
      onSetDraftStart({ kind: 'uno', socket });
      setCursorPos({ x: socket.x, y: socket.y });
      return;
    }

    if (draftStart.kind === 'uno') {
      const isSame = draftStart.socket.socketKey === socket.socketKey;
      onSetDraftStart(isSame ? null : { kind: 'uno', socket });
      return;
    }

    if (draftStart.kind === 'breadboard') {
      const color = resolveDefaultWireColor(socket.unoPin, activeSignalColor);
      onCreateWire(
        {
          kind: 'breadboard',
          componentId: draftStart.hole.componentId,
          holeId: draftStart.hole.holeId,
        },
        {
          kind: 'uno',
          unoPin: socket.unoPin,
          socketKey: socket.socketKey,
        },
        color
      );
      onSetDraftStart(null);
      return;
    }

    const color = resolveDefaultWireColor(
      socket.unoPin,
      activeSignalColor,
      draftStart.hotspot.role
    );
    onCreateWire(
      {
        kind: 'component',
        componentId: draftStart.hotspot.componentId,
        pinId: draftStart.hotspot.pinId,
      },
      {
        kind: 'uno',
        unoPin: socket.unoPin,
        socketKey: socket.socketKey,
      },
      color
    );
    onSetDraftStart(null);
  };

  const handleBreadboardHoleClick = (
    e: React.PointerEvent<SVGCircleElement>,
    hole: BreadboardWorldHole
  ) => {
    e.stopPropagation();
    if (!editable) return;

    onSelectWire(null);

    if (!draftStart) {
      onSetDraftStart({ kind: 'breadboard', hole });
      setCursorPos({ x: hole.x, y: hole.y });
      return;
    }

    const holeRole =
      hole.group === 'tp' || hole.group === 'bp'
        ? 'vcc'
        : hole.group === 'tn' || hole.group === 'bn'
        ? 'gnd'
        : undefined;

    if (draftStart.kind === 'breadboard') {
      const isSame =
        draftStart.hole.componentId === hole.componentId &&
        draftStart.hole.holeId === hole.holeId;
      if (isSame) {
        onSetDraftStart(null);
        return;
      }
      const startRole =
        draftStart.hole.group === 'tp' || draftStart.hole.group === 'bp'
          ? 'vcc'
          : draftStart.hole.group === 'tn' || draftStart.hole.group === 'bn'
          ? 'gnd'
          : undefined;
      const color = resolveDefaultWireColor(
        undefined,
        activeSignalColor,
        holeRole ?? startRole
      );
      onCreateWire(
        {
          kind: 'breadboard',
          componentId: draftStart.hole.componentId,
          holeId: draftStart.hole.holeId,
        },
        {
          kind: 'breadboard',
          componentId: hole.componentId,
          holeId: hole.holeId,
        },
        color
      );
      onSetDraftStart(null);
      return;
    }

    if (draftStart.kind === 'uno') {
      const color = resolveDefaultWireColor(
        draftStart.socket.unoPin,
        activeSignalColor,
        holeRole
      );
      onCreateWire(
        {
          kind: 'uno',
          unoPin: draftStart.socket.unoPin,
          socketKey: draftStart.socket.socketKey,
        },
        {
          kind: 'breadboard',
          componentId: hole.componentId,
          holeId: hole.holeId,
        },
        color
      );
      onSetDraftStart(null);
      return;
    }

    const color = resolveDefaultWireColor(
      undefined,
      activeSignalColor,
      holeRole ?? draftStart.hotspot.role
    );
    onCreateWire(
      {
        kind: 'component',
        componentId: draftStart.hotspot.componentId,
        pinId: draftStart.hotspot.pinId,
      },
      {
        kind: 'breadboard',
        componentId: hole.componentId,
        holeId: hole.holeId,
      },
      color
    );
    onSetDraftStart(null);
  };

  const selectedWire =
    selectedWireId !== null ? wires.find((w) => w.id === selectedWireId) ?? null : null;

  let draftPath: string | null = null;
  let draftColor = activeSignalColor;
  if (draftStart && cursorPos) {
    const startPt =
      draftStart.kind === 'component'
        ? { x: draftStart.hotspot.x, y: draftStart.hotspot.y, dir: draftStart.hotspot.dir }
        : draftStart.kind === 'uno'
        ? { x: draftStart.socket.x, y: draftStart.socket.y, dir: draftStart.socket.dir }
        : { x: draftStart.hole.x, y: draftStart.hole.y, dir: draftStart.hole.dir };

    if (draftStart.kind === 'uno') {
      draftColor = resolveDefaultWireColor(draftStart.socket.unoPin, activeSignalColor);
    } else if (draftStart.kind === 'breadboard') {
      if (draftStart.hole.group === 'tp' || draftStart.hole.group === 'bp') {
        draftColor = '#FF5252';
      } else if (draftStart.hole.group === 'tn' || draftStart.hole.group === 'bn') {
        draftColor = '#111827';
      }
    } else if (draftStart.hotspot.role === 'gnd') {
      draftColor = '#111827';
    } else if (draftStart.hotspot.role === 'vcc') {
      draftColor = '#FF5252';
    }

    draftPath = buildJumperWirePath(startPt, {
      x: cursorPos.x,
      y: cursorPos.y,
      dir: inferCursorDir(startPt, cursorPos),
    });
  }

  return (
    <>
      {/* Rectangular Wire Color & Action Bar (Top-Center of Canvas — Zero Pills) */}
      {editable && (selectedWire || draftStart) && (
        <div
          className="rb-popover-panel"
          onPointerDown={(e) => e.stopPropagation()}
          style={{
            position: 'absolute',
            top: '14px',
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 55,
            backgroundColor: 'var(--rb-bg-panel)',
            border: '1px solid var(--rb-border-strong)',
            borderRadius: '9px',
            padding: '8px 12px',
            display: 'flex',
            alignItems: 'center',
            gap: '11px',
            boxShadow: '0 14px 32px rgba(0, 0, 0, 0.65)',
          }}
        >
          <span
            style={{
              fontSize: '12px',
              fontWeight: 600,
              color: 'var(--rb-text-main)',
              whiteSpace: 'nowrap',
            }}
          >
            {selectedWire
              ? `Wire from ${formatEndpointFriendlyName(
                  selectedWire.from,
                  componentMap
                )} to ${formatEndpointFriendlyName(selectedWire.to, componentMap)}`
              : draftStart?.kind === 'breadboard'
              ? 'Click another breadboard hole, a part pin, or an Arduino socket to finish your wire'
              : draftStart?.kind === 'component'
              ? board === 'uno'
                ? 'Click a glowing pin on another part, a breadboard hole, or the Arduino board to finish your wire'
                : 'Click a glowing pin on another part or a breadboard hole to finish your wire'
              : 'Click a glowing pin on your part or a breadboard hole to finish your wire'}
          </span>

          <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
            {JUMPER_WIRE_SWATCHES.map((sw) => {
              const currentHex = selectedWire
                ? selectedWire.color ?? '#1AD1A5'
                : activeSignalColor;
              const isActive = currentHex.toLowerCase() === sw.hex.toLowerCase();
              return (
                <button
                  key={sw.hex}
                  type="button"
                  title={`Choose ${sw.name} wire color`}
                  onClick={() => {
                    if (selectedWire) {
                      onUpdateWireColor(selectedWire.id, sw.hex);
                    } else {
                      onChangeActiveSignalColor(sw.hex);
                    }
                  }}
                  style={{
                    width: '19px',
                    height: '19px',
                    borderRadius: '5px',
                    backgroundColor: sw.hex,
                    border: isActive
                      ? '2px solid var(--rb-volt)'
                      : '1px solid rgba(163, 179, 166, 0.45)',
                    padding: 0,
                  }}
                />
              );
            })}
          </div>

          {selectedWire ? (
            <button
              type="button"
              onClick={() => onDeleteWire(selectedWire.id)}
              style={{
                height: '27px',
                padding: '0 10px',
                borderRadius: '6px',
                border: '1px solid rgba(255, 82, 82, 0.5)',
                backgroundColor: 'var(--rb-coral-soft)',
                color: '#FF8A8A',
                fontFamily: 'var(--font-sans)',
                fontSize: '11.5px',
                fontWeight: 700,
              }}
            >
              Remove Wire
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onSetDraftStart(null)}
              style={{
                height: '27px',
                padding: '0 10px',
                borderRadius: '6px',
                border: '1px solid var(--rb-border-strong)',
                backgroundColor: 'var(--rb-bg-card)',
                color: 'var(--rb-text-secondary)',
                fontFamily: 'var(--font-sans)',
                fontSize: '11.5px',
                fontWeight: 600,
              }}
            >
              Cancel (Esc)
            </button>
          )}
        </div>
      )}

      {/* SVG Jumper Wires & Smart Pin Hotspots */}
      <svg
        ref={svgRef}
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          overflow: 'visible',
          pointerEvents: 'none',
          zIndex: 32,
        }}
      >
        {/* 1. Committed Colored Jumper Wires */}
        {wires.map((wire) => {
          if (board === 'none' && (wire.from.kind === 'uno' || wire.to.kind === 'uno')) {
            return null;
          }

          // First resolve any non-Uno endpoint so nearest-GND selection on Uno gets an accurate counterpart point
          const preliminaryFrom =
            wire.from.kind !== 'uno'
              ? resolveWireEndpointAnchor(wire.from, componentMap, boardOrigin)
              : null;
          const preliminaryTo =
            wire.to.kind !== 'uno'
              ? resolveWireEndpointAnchor(wire.to, componentMap, boardOrigin)
              : null;

          const fromAnchor =
            preliminaryFrom ??
            resolveWireEndpointAnchor(
              wire.from,
              componentMap,
              boardOrigin,
              preliminaryTo ?? undefined
            );
          const toAnchor =
            preliminaryTo ??
            resolveWireEndpointAnchor(
              wire.to,
              componentMap,
              boardOrigin,
              fromAnchor ?? undefined
            );

          if (!fromAnchor || !toAnchor) return null;

          const pathData = buildJumperWirePath(fromAnchor, toAnchor);
          const unoPinHint =
            wire.from.kind === 'uno'
              ? wire.from.unoPin
              : wire.to.kind === 'uno'
              ? wire.to.unoPin
              : undefined;
          const strokeColor =
            wire.color ?? resolveDefaultWireColor(unoPinHint, '#1AD1A5');
          const isDarkGnd =
            strokeColor.toLowerCase() === '#111827' ||
            strokeColor.toLowerCase() === '#1e293b' ||
            strokeColor.toLowerCase() === '#000000';
          const isSelected = wire.id === selectedWireId;
          const isGroundWire =
            isWireGroundEndpoint(wire.from) || isWireGroundEndpoint(wire.to);
          const hasLiveFlow =
            isRunning &&
            !isGroundWire &&
            (isEndpointCarryingLiveSignal(wire.from, componentMap, runtimeByComponent) ||
              isEndpointCarryingLiveSignal(wire.to, componentMap, runtimeByComponent));

          return (
            <g key={wire.id}>
              <path
                d={pathData}
                fill="none"
                stroke="transparent"
                strokeWidth={14}
                strokeLinecap="round"
                style={{
                  pointerEvents: editable ? 'stroke' : 'none',
                  cursor: editable ? 'var(--rb-cursor-pointer)' : 'default',
                }}
                onPointerDown={(e) => {
                  if (!editable) return;
                  e.stopPropagation();
                  onSetDraftStart(null);
                  onSelectWire(wire.id);
                }}
              />

              {isSelected && (
                <path
                  d={pathData}
                  fill="none"
                  stroke="var(--rb-volt)"
                  strokeWidth={8.5}
                  strokeLinecap="round"
                  strokeOpacity={0.38}
                  style={{ pointerEvents: 'none' }}
                />
              )}

              <path
                d={pathData}
                fill="none"
                stroke={isDarkGnd ? '#687A6B' : wireCasing}
                strokeWidth={5.2}
                strokeLinecap="round"
                style={{ pointerEvents: 'none' }}
              />

              <path
                d={pathData}
                fill="none"
                stroke={strokeColor}
                strokeWidth={3.4}
                strokeLinecap="round"
                style={{ pointerEvents: 'none' }}
              />

              {/* Subtle Flowing Electricity Stream While Running */}
              {hasLiveFlow && (
                <path
                  d={pathData}
                  fill="none"
                  stroke="#FFFFFF"
                  strokeOpacity={0.62}
                  strokeWidth={2}
                  strokeDasharray="5 19"
                  strokeLinecap="round"
                  className="rb-wire-current-stream"
                  style={{ pointerEvents: 'none' }}
                />
              )}

              <circle
                cx={fromAnchor.x}
                cy={fromAnchor.y}
                r={3.1}
                fill={strokeColor}
                stroke="#F4F7F2"
                strokeWidth={1}
                style={{ pointerEvents: 'none' }}
              />
              <circle
                cx={toAnchor.x}
                cy={toAnchor.y}
                r={3.1}
                fill={strokeColor}
                stroke="#F4F7F2"
                strokeWidth={1}
                style={{ pointerEvents: 'none' }}
              />
            </g>
          );
        })}

        {/* 2. Live Preview Rubber-Band Wire */}
        {draftPath && (
          <g style={{ pointerEvents: 'none' }}>
            <path
              d={draftPath}
              fill="none"
              stroke="rgba(190, 255, 10, 0.28)"
              strokeWidth={6.5}
              strokeLinecap="round"
            />
            <path
              d={draftPath}
              fill="none"
              stroke={draftColor === '#111827' ? '#A3B3A6' : draftColor}
              strokeWidth={3.2}
              strokeDasharray="6 5"
              strokeLinecap="round"
            />
          </g>
        )}

        {/* 3. Breadboard Tie-Point Hotspots with Live Row & Rail Continuity Glow */}
        {breadboardHoles.map((hole) => {
          const holeKey = `bb:${hole.componentId}:${hole.holeId}`;
          const isInHoveredStrip =
            hoveredBreadboardStrip !== null &&
            hoveredBreadboardStrip.componentId === hole.componentId &&
            hoveredBreadboardStrip.group === hole.group;
          const isExactHover = hoveredPin?.key === holeKey;
          const isDraftSource =
            draftStart?.kind === 'breadboard' &&
            draftStart.hole.componentId === hole.componentId &&
            draftStart.hole.holeId === hole.holeId;

          return (
            <circle
              key={holeKey}
              cx={hole.x}
              cy={hole.y}
              r={isExactHover || isDraftSource ? 4.4 : isInHoveredStrip ? 3.9 : 3.5}
              fill={
                isDraftSource || isExactHover
                  ? '#BEFF0A'
                  : isInHoveredStrip
                  ? 'rgba(190, 255, 10, 0.58)'
                  : 'transparent'
              }
              stroke={
                isDraftSource || isExactHover || isInHoveredStrip ? '#BEFF0A' : 'none'
              }
              strokeWidth={isExactHover || isDraftSource ? 1.8 : isInHoveredStrip ? 1.3 : 0}
              style={{
                pointerEvents: editable ? 'all' : 'none',
                cursor: 'var(--rb-cursor-wire)',
              }}
              onPointerEnter={() => {
                setHoveredBreadboardStrip({
                  componentId: hole.componentId,
                  group: hole.group,
                });
                setHoveredPin({
                  key: holeKey,
                  x: hole.x,
                  y: hole.y,
                  label: describeBreadboardGroup(hole.group),
                });
              }}
              onPointerLeave={() => {
                setHoveredBreadboardStrip((prev) =>
                  prev?.componentId === hole.componentId && prev?.group === hole.group
                    ? null
                    : prev
                );
                setHoveredPin((prev) => (prev?.key === holeKey ? null : prev));
              }}
              onPointerDown={(e) => handleBreadboardHoleClick(e, hole)}
            />
          );
        })}

        {/* 4. Arduino Uno Header Pin Hotspots with Smart Volt-Lime Recommendations */}
        {unoHotspots.map((socket) => {
          const isHovered = hoveredPin?.key === `uno:${socket.socketKey}`;
          const isDraftSource =
            draftStart?.kind === 'uno' &&
            draftStart.socket.socketKey === socket.socketKey;
          const isRecommendedTarget =
            draftStart?.kind === 'component' &&
            isRecommendedPinMatch(draftStart.hotspot.role, socket.unoPin);

          return (
            <circle
              key={`uno-${socket.socketKey}`}
              cx={socket.x}
              cy={socket.y}
              r={
                isHovered || isDraftSource
                  ? 6.4
                  : isRecommendedTarget
                  ? 5.8
                  : 4.2
              }
              fill={
                isDraftSource || isHovered
                  ? '#BEFF0A'
                  : isRecommendedTarget
                  ? 'rgba(190, 255, 10, 0.42)'
                  : unoIdleFill
              }
              stroke={
                isDraftSource || isHovered || isRecommendedTarget
                  ? '#BEFF0A'
                  : unoIdleStroke
              }
              strokeWidth={isHovered || isDraftSource || isRecommendedTarget ? 2 : 1.2}
              style={{
                pointerEvents: editable ? 'all' : 'none',
                cursor: 'var(--rb-cursor-wire)',
                transition: 'r 0.14s ease, fill 0.14s ease, stroke 0.14s ease',
              }}
              onPointerEnter={() =>
                setHoveredPin({
                  key: `uno:${socket.socketKey}`,
                  x: socket.x,
                  y: socket.y,
                  label: socket.tooltip,
                })
              }
              onPointerLeave={() =>
                setHoveredPin((prev) =>
                  prev?.key === `uno:${socket.socketKey}` ? null : prev
                )
              }
              onPointerDown={(e) => handleUnoSocketClick(e, socket)}
            />
          );
        })}

        {/* 4. Placed Component Pin Hotspots with Smart Volt-Lime Recommendations */}
        {componentHotspots.map((hotspot) => {
          const pinKey = `comp:${hotspot.componentId}:${hotspot.pinId}`;
          const isHovered = hoveredPin?.key === pinKey;
          const isDraftSource =
            draftStart?.kind === 'component' &&
            draftStart.hotspot.componentId === hotspot.componentId &&
            draftStart.hotspot.pinId === hotspot.pinId;
          const isRecommendedTarget =
            !isDraftSource &&
            ((draftStart?.kind === 'uno' &&
              isRecommendedPinMatch(hotspot.role, draftStart.socket.unoPin)) ||
              (draftStart?.kind === 'component' &&
                draftStart.hotspot.componentId !== hotspot.componentId &&
                isRecommendedComponentToComponentMatch(
                  draftStart.hotspot.role,
                  hotspot.role
                )));

          return (
            <circle
              key={pinKey}
              cx={hotspot.x}
              cy={hotspot.y}
              r={
                isHovered || isDraftSource
                  ? 6.5
                  : isRecommendedTarget
                  ? 5.8
                  : 4.4
              }
              fill={
                isDraftSource || isHovered
                  ? '#BEFF0A'
                  : isRecommendedTarget
                  ? 'rgba(190, 255, 10, 0.42)'
                  : partIdleFill
              }
              stroke={
                isDraftSource || isHovered || isRecommendedTarget
                  ? '#BEFF0A'
                  : partIdleStroke
              }
              strokeWidth={isHovered || isDraftSource || isRecommendedTarget ? 2 : 1.3}
              style={{
                pointerEvents: editable ? 'all' : 'none',
                cursor: 'var(--rb-cursor-wire)',
                transition: 'r 0.14s ease, fill 0.14s ease, stroke 0.14s ease',
              }}
              onPointerEnter={() =>
                setHoveredPin({
                  key: pinKey,
                  x: hotspot.x,
                  y: hotspot.y,
                  label: hotspot.tooltip,
                })
              }
              onPointerLeave={() =>
                setHoveredPin((prev) => (prev?.key === pinKey ? null : prev))
              }
              onPointerDown={(e) => handleComponentPinClick(e, hotspot)}
            />
          );
        })}
      </svg>

      {/* Plain-English Pin Helper Tooltip */}
      {hoveredPin && (
        <div
          style={{
            position: 'absolute',
            left: `${hoveredPin.x}px`,
            top: `${hoveredPin.y - 12}px`,
            transform: 'translate(-50%, -100%)',
            zIndex: 60,
            pointerEvents: 'none',
            backgroundColor: 'var(--rb-bg-panel)',
            border: '1px solid var(--rb-volt)',
            borderRadius: '7px',
            padding: '6px 10px',
            fontFamily: 'var(--font-sans)',
            fontSize: '11.5px',
            fontWeight: 600,
            color: 'var(--rb-text-main)',
            maxWidth: '290px',
            lineHeight: 1.38,
            boxShadow: '0 10px 24px rgba(0, 0, 0, 0.7)',
          }}
        >
          {hoveredPin.label}
        </div>
      )}
    </>
  );
};
