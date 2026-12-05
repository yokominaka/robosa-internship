import React, { useRef, useState } from 'react';
import { isBreadboardType } from '../breadboardLayout';
import {
  UNO_BOARD_DIMENSIONS,
  UNO_BOARD_ORIGIN,
  WORKBENCH_MIN_BOUNDS,
} from '../canvasLayout';
import { computeBreadboardPinSnap } from '../pinCoords';
import { isCircuitEditable, type LiveSensorValueUpdate } from '../sandboxReducer';
import { STUDENT_PART_PROFILES } from '../studentCopy';
import type {
  SandboxComponent,
  SandboxExecutionMode,
  SupportedBoardId,
} from '../types';
import {
  SandboxUnoBoard,
  WokwiPartRenderer,
  type LiveComponentRuntimeState,
} from './WokwiPartRenderer';

export interface UnoLedRuntimeState {
  ledPower?: boolean;
  led13?: boolean;
  ledTX?: boolean;
  ledRX?: boolean;
}

export interface WorkbenchCanvasProps {
  board: SupportedBoardId;
  components: readonly SandboxComponent[];
  mode: SandboxExecutionMode;
  selectedComponentId: string | null;
  boardOrigin: { x: number; y: number };
  zoom: number;
  pan: { x: number; y: number };
  onChangeZoom: (nextZoom: number) => void;
  onChangePan: (nextPan: { x: number; y: number }) => void;
  onResetViewport: () => void;
  unoState?: UnoLedRuntimeState;
  runtimeByComponent?: Readonly<Record<string, LiveComponentRuntimeState>>;
  onSelectComponent: (id: string | null) => void;
  onDragStartSnapshot?: () => void;
  onMoveBoard: (x: number, y: number) => void;
  onMoveComponent: (id: string, x: number, y: number) => void;
  onUpdateSensorValue: (payload: LiveSensorValueUpdate) => void;
  onButtonPress?: (componentId: string) => void;
  onButtonRelease?: (componentId: string) => void;
  onKeypadPress?: (componentId: string, row: number, column: number) => void;
  onKeypadRelease?: (componentId: string, row: number, column: number) => void;
  onIrRemotePress?: (componentId: string, key: string, irCode: number) => void;
  onIrRemoteRelease?: (componentId: string) => void;
  onCanvasBackgroundClick?: () => void;
  wireOverlay?: React.ReactNode;
}

interface ActiveDragState {
  /** `'__uno__'` identifies the Arduino board; otherwise a component id */
  targetId: string;
  pointerId: number;
  startClientX: number;
  startClientY: number;
  originX: number;
  originY: number;
}

const UNO_DRAG_ID = '__uno__';

const LiveSensorMiniPad: React.FC<{
  component: SandboxComponent;
  onUpdateSensorValue: (payload: LiveSensorValueUpdate) => void;
}> = ({ component, onUpdateSensorValue }) => {
  if (
    component.type !== 'potentiometer' &&
    component.type !== 'ldr' &&
    component.type !== 'tmp36' &&
    component.type !== 'hcsr04' &&
    component.type !== 'solar-cell' &&
    component.type !== 'bench-power-supply' &&
    component.type !== 'ldr-bare' &&
    component.type !== 'photodiode' &&
    component.type !== 'ambient-light-sensor' &&
    component.type !== 'flex-sensor' &&
    component.type !== 'force-sensor' &&
    component.type !== 'soil-moisture' &&
    component.type !== 'gas-sensor' &&
    component.type !== 'pir-sensor' &&
    component.type !== 'tilt-sensor'
  ) {
    return null;
  }

  const headerStyle: React.CSSProperties = {
    display: 'flex',
    justifyContent: 'space-between',
    fontSize: '10.5px',
    fontWeight: 700,
    color: 'var(--rb-volt-ink)',
  };

  return (
    <div
      onPointerDown={(e) => e.stopPropagation()}
      style={{
        position: 'absolute',
        left: '50%',
        top: 'calc(100% + 24px)',
        transform: 'translateX(-50%)',
        width: '154px',
        backgroundColor: 'var(--rb-bg-floating-chip)',
        border: '1px solid var(--rb-border-olive)',
        borderRadius: '7px',
        padding: '6px 9px',
        boxShadow: 'var(--rb-shadow-elevated)',
        zIndex: 38,
        display: 'flex',
        flexDirection: 'column',
        gap: '4px',
      }}
    >
      {component.type === 'potentiometer' && (
        <>
          <div style={headerStyle}>
            <span>Dial</span>
            <span>{component.props.value}</span>
          </div>
          <input
            type="range"
            className="rb-volt-slider"
            min={0}
            max={1023}
            step={1}
            value={component.props.value}
            onChange={(e) =>
              onUpdateSensorValue({
                id: component.id,
                type: 'potentiometer',
                value: Number(e.target.value),
              })
            }
          />
        </>
      )}

      {component.type === 'ldr' && (
        <>
          <div style={headerStyle}>
            <span>Light</span>
            <span>{Math.round((component.props.rawAdc / 1023) * 100)}%</span>
          </div>
          <input
            type="range"
            className="rb-volt-slider"
            min={0}
            max={1023}
            step={1}
            value={component.props.rawAdc}
            onChange={(e) =>
              onUpdateSensorValue({
                id: component.id,
                type: 'ldr',
                rawAdc: Number(e.target.value),
              })
            }
          />
        </>
      )}

      {component.type === 'tmp36' && (
        <>
          <div style={headerStyle}>
            <span>Temp</span>
            <span>{component.props.celsius}°C</span>
          </div>
          <input
            type="range"
            className="rb-volt-slider"
            min={-40}
            max={125}
            step={1}
            value={component.props.celsius}
            onChange={(e) =>
              onUpdateSensorValue({
                id: component.id,
                type: 'tmp36',
                celsius: Number(e.target.value),
              })
            }
          />
        </>
      )}

      {component.type === 'hcsr04' && (
        <>
          <div style={headerStyle}>
            <span>Distance</span>
            <span>{component.props.distanceCm} cm</span>
          </div>
          <input
            type="range"
            className="rb-volt-slider"
            min={2}
            max={400}
            step={1}
            value={component.props.distanceCm}
            onChange={(e) =>
              onUpdateSensorValue({
                id: component.id,
                type: 'hcsr04',
                distanceCm: Number(e.target.value),
              })
            }
          />
        </>
      )}

      {component.type === 'solar-cell' && (
        <>
          <div style={headerStyle}>
            <span>Sunlight</span>
            <span>{component.props.sunlightPct}%</span>
          </div>
          <input
            type="range"
            className="rb-volt-slider"
            min={0}
            max={100}
            step={1}
            value={component.props.sunlightPct}
            onChange={(e) =>
              onUpdateSensorValue({
                id: component.id,
                type: 'solar-cell',
                sunlightPct: Number(e.target.value),
              })
            }
          />
        </>
      )}

      {component.type === 'bench-power-supply' && (
        <>
          <div style={headerStyle}>
            <span>Voltage</span>
            <span>{component.props.voltageV.toFixed(1)} V</span>
          </div>
          <input
            type="range"
            className="rb-volt-slider"
            min={0}
            max={30}
            step={0.1}
            value={component.props.voltageV}
            onChange={(e) =>
              onUpdateSensorValue({
                id: component.id,
                type: 'bench-power-supply',
                voltageV: Number(e.target.value),
              })
            }
          />
        </>
      )}

      {(component.type === 'ldr-bare' ||
        component.type === 'photodiode' ||
        component.type === 'ambient-light-sensor') && (
        <>
          <div style={headerStyle}>
            <span>Light</span>
            <span>{component.props.lightPct}%</span>
          </div>
          <input
            type="range"
            className="rb-volt-slider"
            min={0}
            max={100}
            step={1}
            value={component.props.lightPct}
            onChange={(e) =>
              onUpdateSensorValue({
                id: component.id,
                type: component.type,
                lightPct: Number(e.target.value),
              })
            }
          />
        </>
      )}

      {component.type === 'flex-sensor' && (
        <>
          <div style={headerStyle}>
            <span>Bend</span>
            <span>{component.props.bendDeg}°</span>
          </div>
          <input
            type="range"
            className="rb-volt-slider"
            min={0}
            max={90}
            step={1}
            value={component.props.bendDeg}
            onChange={(e) =>
              onUpdateSensorValue({ id: component.id, type: 'flex-sensor', bendDeg: Number(e.target.value) })
            }
          />
        </>
      )}

      {component.type === 'force-sensor' && (
        <>
          <div style={headerStyle}>
            <span>Force</span>
            <span>{component.props.forceN.toFixed(1)} N</span>
          </div>
          <input
            type="range"
            className="rb-volt-slider"
            min={0}
            max={10}
            step={0.5}
            value={component.props.forceN}
            onChange={(e) =>
              onUpdateSensorValue({ id: component.id, type: 'force-sensor', forceN: Number(e.target.value) })
            }
          />
        </>
      )}

      {component.type === 'soil-moisture' && (
        <>
          <div style={headerStyle}>
            <span>Moisture</span>
            <span>{component.props.moisturePct}%</span>
          </div>
          <input
            type="range"
            className="rb-volt-slider"
            min={0}
            max={100}
            step={1}
            value={component.props.moisturePct}
            onChange={(e) =>
              onUpdateSensorValue({ id: component.id, type: 'soil-moisture', moisturePct: Number(e.target.value) })
            }
          />
        </>
      )}

      {component.type === 'gas-sensor' && (
        <>
          <div style={headerStyle}>
            <span>Gas</span>
            <span>{component.props.gasPpm} ppm</span>
          </div>
          <input
            type="range"
            className="rb-volt-slider"
            min={0}
            max={1000}
            step={10}
            value={component.props.gasPpm}
            onChange={(e) =>
              onUpdateSensorValue({ id: component.id, type: 'gas-sensor', gasPpm: Number(e.target.value) })
            }
          />
        </>
      )}

      {component.type === 'pir-sensor' && (
        <button
          type="button"
          onClick={() =>
            onUpdateSensorValue({
              id: component.id,
              type: 'pir-sensor',
              motionDetected: !component.props.motionDetected,
            })
          }
          style={{
            height: '24px',
            borderRadius: '5px',
            border: '1px solid var(--rb-border-olive)',
            backgroundColor: component.props.motionDetected ? 'var(--rb-volt)' : 'var(--rb-bg-card)',
            color: component.props.motionDetected ? '#080C06' : 'var(--rb-text-main)',
            fontSize: '10.5px',
            fontWeight: 700,
          }}
        >
          {component.props.motionDetected ? 'Motion: ON' : 'Trigger Motion'}
        </button>
      )}

      {component.type === 'tilt-sensor' && (
        <button
          type="button"
          onClick={() =>
            onUpdateSensorValue({
              id: component.id,
              type: 'tilt-sensor',
              tilted: !component.props.tilted,
            })
          }
          style={{
            height: '24px',
            borderRadius: '5px',
            border: '1px solid var(--rb-border-olive)',
            backgroundColor: component.props.tilted ? 'var(--rb-volt)' : 'var(--rb-bg-card)',
            color: component.props.tilted ? '#080C06' : 'var(--rb-text-main)',
            fontSize: '10.5px',
            fontWeight: 700,
          }}
        >
          {component.props.tilted ? 'Tilted: ON' : 'Tilt Sensor'}
        </button>
      )}
    </div>
  );
};

export const WorkbenchCanvas: React.FC<WorkbenchCanvasProps> = ({
  board,
  components,
  mode,
  selectedComponentId,
  boardOrigin,
  zoom,
  pan,
  onChangeZoom,
  onChangePan,
  onResetViewport,
  unoState,
  runtimeByComponent,
  onSelectComponent,
  onDragStartSnapshot,
  onMoveBoard,
  onMoveComponent,
  onUpdateSensorValue,
  onButtonPress,
  onButtonRelease,
  onKeypadPress,
  onKeypadRelease,
  onIrRemotePress,
  onIrRemoteRelease,
  onCanvasBackgroundClick,
  wireOverlay,
}) => {
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [isPanning, setIsPanning] = useState(false);
  const [snapHighlights, setSnapHighlights] = useState<
    Array<{ breadboardId: string; holeId: string; x: number; y: number }>
  >([]);
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<ActiveDragState | null>(null);
  const panDragRef = useRef<{
    pointerId: number;
    startClientX: number;
    startClientY: number;
    originPanX: number;
    originPanY: number;
    moved: boolean;
  } | null>(null);

  const editable = isCircuitEditable(mode);
  const isRunning = mode === 'RUNNING';
  const MIN_ZOOM = 0.45;
  const MAX_ZOOM = 2.0;

  const clampZoom = (val: number) =>
    Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Math.round(val * 100) / 100));

  const beginDrag = (
    e: React.PointerEvent<HTMLDivElement>,
    targetId: string,
    originX: number,
    originY: number
  ) => {
    if (e.button !== 0) return;
    e.stopPropagation();

    if (targetId === UNO_DRAG_ID) {
      onSelectComponent(null);
      onCanvasBackgroundClick?.();
    } else {
      onSelectComponent(targetId);
    }

    if (!editable) return;

    e.currentTarget.setPointerCapture(e.pointerId);
    onDragStartSnapshot?.();
    dragRef.current = {
      targetId,
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      originX,
      originY,
    };
    setDraggingId(targetId);
  };

  const handleDragMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const active = dragRef.current;
    if (!active || active.pointerId !== e.pointerId || !editable) return;

    const dx = (e.clientX - active.startClientX) / zoom;
    const dy = (e.clientY - active.startClientY) / zoom;

    const nextX = Math.min(
      WORKBENCH_MIN_BOUNDS.maxX,
      Math.max(WORKBENCH_MIN_BOUNDS.minX, Math.round(active.originX + dx))
    );
    const nextY = Math.min(
      WORKBENCH_MIN_BOUNDS.maxY,
      Math.max(WORKBENCH_MIN_BOUNDS.minY, Math.round(active.originY + dy))
    );

    if (active.targetId === UNO_DRAG_ID) {
      onMoveBoard(nextX, nextY);
    } else {
      const draggedComp = components.find((c) => c.id === active.targetId);
      if (draggedComp && !isBreadboardType(draggedComp.type)) {
        const snap = computeBreadboardPinSnap(draggedComp, nextX, nextY, components, 10);
        setSnapHighlights(snap.snapped ? snap.matchedHoles : []);
        onMoveComponent(active.targetId, snap.x, snap.y);
      } else {
        setSnapHighlights([]);
        onMoveComponent(active.targetId, nextX, nextY);
      }
    }
  };

  const handleDragEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    const active = dragRef.current;
    if (!active || active.pointerId !== e.pointerId) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    dragRef.current = null;
    setDraggingId(null);
    setSnapHighlights([]);
  };

  const handleViewportPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.button !== 1) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    panDragRef.current = {
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      originPanX: pan.x,
      originPanY: pan.y,
      moved: false,
    };
    setIsPanning(true);
  };

  const handleViewportPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const active = panDragRef.current;
    if (!active || active.pointerId !== e.pointerId) return;
    const dx = e.clientX - active.startClientX;
    const dy = e.clientY - active.startClientY;
    if (Math.hypot(dx, dy) >= 4) {
      active.moved = true;
    }
    onChangePan({
      x: Math.round(active.originPanX + dx),
      y: Math.round(active.originPanY + dy),
    });
  };

  const handleViewportPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const active = panDragRef.current;
    if (!active || active.pointerId !== e.pointerId) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    const wasClick = !active.moved;
    panDragRef.current = null;
    setIsPanning(false);
    if (wasClick) {
      onSelectComponent(null);
      onCanvasBackgroundClick?.();
    }
  };

  const handleViewportWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    const vp = viewportRef.current;
    if (!vp) return;
    const rect = vp.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    const factor = e.deltaY < 0 ? 1.1 : 1 / 1.1;
    const nextZoom = clampZoom(zoom * factor);
    if (nextZoom === zoom) return;
    const nextPanX = Math.round(mx - ((mx - pan.x) / zoom) * nextZoom);
    const nextPanY = Math.round(my - ((my - pan.y) / zoom) * nextZoom);
    onChangeZoom(nextZoom);
    onChangePan({ x: nextPanX, y: nextPanY });
  };

  const stepZoom = (delta: number) => {
    const vp = viewportRef.current;
    const nextZoom = clampZoom(zoom + delta);
    if (nextZoom === zoom) return;
    if (vp) {
      const cx = vp.clientWidth / 2;
      const cy = vp.clientHeight / 2;
      onChangePan({
        x: Math.round(cx - ((cx - pan.x) / zoom) * nextZoom),
        y: Math.round(cy - ((cy - pan.y) / zoom) * nextZoom),
      });
    }
    onChangeZoom(nextZoom);
  };

  const unoDragging = draggingId === UNO_DRAG_ID;
  const unoClasses = [
    'rb-uno-node',
    editable ? 'rb-uno-node--editable' : '',
    unoDragging ? 'rb-uno-node--dragging' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div
      ref={viewportRef}
      className="rb-canvas-viewport"
      onPointerDown={handleViewportPointerDown}
      onPointerMove={handleViewportPointerMove}
      onPointerUp={handleViewportPointerUp}
      onPointerCancel={handleViewportPointerUp}
      onWheel={handleViewportWheel}
      style={{
        cursor: isPanning ? 'grabbing' : 'grab',
        backgroundPosition: `0 0, ${pan.x}px ${pan.y}px, ${pan.x}px ${pan.y}px`,
        backgroundSize: `100% 100%, ${24 * zoom}px ${24 * zoom}px, ${24 * zoom}px ${24 * zoom}px`,
      }}
    >
      {/* Floating Student-Friendly Zoom Controls (Bottom-Right) */}
      <div
        onPointerDown={(e) => e.stopPropagation()}
        onWheel={(e) => e.stopPropagation()}
        aria-label="Mat zoom controls"
        style={{
          position: 'absolute',
          right: '16px',
          bottom: '16px',
          zIndex: 35,
          display: 'inline-flex',
          alignItems: 'center',
          gap: '4px',
          padding: '4px',
          borderRadius: '8px',
          backgroundColor: 'var(--rb-bg-floating-chip)',
          border: '1px solid var(--rb-border-strong)',
          boxShadow: 'var(--rb-shadow-elevated)',
        }}
      >
        <button
          type="button"
          onClick={() => stepZoom(-0.15)}
          disabled={zoom <= MIN_ZOOM}
          title="Zoom out to see more of the workbench mat."
          aria-label="Zoom out"
          style={{
            width: '28px',
            height: '28px',
            borderRadius: '6px',
            border: '1px solid var(--rb-border-strong)',
            backgroundColor: 'var(--rb-bg-card)',
            color: 'var(--rb-text-main)',
            fontFamily: 'var(--font-mono)',
            fontSize: '15px',
            fontWeight: 700,
            opacity: zoom <= MIN_ZOOM ? 0.4 : 1,
          }}
        >
          -
        </button>

        <button
          type="button"
          onClick={onResetViewport}
          title="Reset the mat back to 100% zoom and center position."
          aria-label="Reset mat zoom and position"
          style={{
            height: '28px',
            minWidth: '52px',
            padding: '0 8px',
            borderRadius: '6px',
            border: '1px solid var(--rb-border-strong)',
            backgroundColor: 'var(--rb-bg-void)',
            color: 'var(--rb-volt-ink)',
            fontFamily: 'var(--font-mono)',
            fontSize: '11.5px',
            fontWeight: 700,
          }}
        >
          {Math.round(zoom * 100)}%
        </button>

        <button
          type="button"
          onClick={() => stepZoom(0.15)}
          disabled={zoom >= MAX_ZOOM}
          title="Zoom in closer to inspect pins and wiring details."
          aria-label="Zoom in"
          style={{
            width: '28px',
            height: '28px',
            borderRadius: '6px',
            border: '1px solid var(--rb-border-strong)',
            backgroundColor: 'var(--rb-bg-card)',
            color: 'var(--rb-text-main)',
            fontFamily: 'var(--font-mono)',
            fontSize: '15px',
            fontWeight: 700,
            opacity: zoom >= MAX_ZOOM ? 0.4 : 1,
          }}
        >
          +
        </button>
      </div>

      {/* Friendly Full-Sentence Workbench Tip Bar (Bottom-Left) */}
      <div
        style={{
          position: 'absolute',
          left: '16px',
          bottom: '16px',
          zIndex: 20,
          pointerEvents: 'none',
          backgroundColor: 'var(--rb-bg-floating-chip)',
          border: '1px solid var(--rb-border-strong)',
          borderRadius: '8px',
          padding: '7px 12px',
          fontFamily: 'var(--font-sans)',
          fontSize: '12px',
          color: 'var(--rb-text-secondary)',
          maxWidth: '520px',
        }}
      >
        {editable
          ? board === 'uno'
            ? 'Drag empty mat space to pan, scroll to zoom, drag any part to move it, or click pins to wire.'
            : 'Drag empty mat space to pan, scroll to zoom, drag parts anywhere, or click any two pins to wire.'
          : isRunning
          ? board === 'uno'
            ? 'Your Arduino is powered on! Drag empty mat to pan, scroll to zoom, or press buttons and sliders live.'
            : 'Your circuit is powered on! Drag empty mat to pan, scroll to zoom, or adjust your parts live.'
          : 'Uploading your code to the Arduino Uno right now, so hang tight for a moment.'}
      </div>

      <div
        className="rb-canvas-stage"
        style={{
          transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
          transformOrigin: '0 0',
        }}
      >
        {/* Moveable Arduino Uno Board (Optional when board === 'uno') */}
        {board === 'uno' && (
          <div
            data-tour-id="tour-workbench-uno"
            className={unoClasses}
            onPointerDown={(e) => beginDrag(e, UNO_DRAG_ID, boardOrigin.x, boardOrigin.y)}
            onPointerMove={handleDragMove}
            onPointerUp={handleDragEnd}
            onPointerCancel={handleDragEnd}
            style={{
              left: `${boardOrigin.x}px`,
              top: `${boardOrigin.y}px`,
              width: `${UNO_BOARD_DIMENSIONS.width}px`,
              height: `${UNO_BOARD_DIMENSIONS.height}px`,
              zIndex: unoDragging ? 30 : 10,
            }}
          >
            <SandboxUnoBoard
              ledPower={unoState?.ledPower ?? isRunning}
              led13={unoState?.led13 ?? false}
              ledTX={unoState?.ledTX ?? false}
              ledRX={unoState?.ledRX ?? false}
            />
            <div
              style={{
                position: 'absolute',
                left: '50%',
                bottom: '-22px',
                transform: 'translateX(-50%)',
                fontFamily: 'var(--font-sans)',
                fontSize: '11.5px',
                fontWeight: 600,
                color: 'var(--rb-text-muted)',
                whiteSpace: 'nowrap',
                pointerEvents: 'none',
              }}
            >
              Arduino Uno Board
            </div>
          </div>
        )}

        {/* Placed Sandbox Peripheral Parts */}
        {components.map((comp) => {
          const isSelected = comp.id === selectedComponentId;
          const isDragging = comp.id === draggingId;
          const isBreadboard = isBreadboardType(comp.type);
          const caption =
            comp.label?.trim() || STUDENT_PART_PROFILES[comp.type].friendlyName;

          const classes = [
            'rb-part-node',
            editable ? 'rb-part-node--editable' : '',
            isSelected ? 'rb-part-node--selected' : '',
            isDragging ? 'rb-part-node--dragging' : '',
          ]
            .filter(Boolean)
            .join(' ');

          return (
            <div
              key={comp.id}
              data-component-id={comp.id}
              className={classes}
              onPointerDown={(e) => beginDrag(e, comp.id, comp.x, comp.y)}
              onPointerMove={handleDragMove}
              onPointerUp={handleDragEnd}
              onPointerCancel={handleDragEnd}
              style={{
                left: `${comp.x}px`,
                top: `${comp.y}px`,
                transform: comp.rotation ? `rotate(${comp.rotation}deg)` : undefined,
                transformOrigin: 'center center',
                zIndex: isBreadboard
                  ? isDragging
                    ? 12
                    : 5
                  : isDragging
                  ? 30
                  : isSelected
                  ? 25
                  : 15,
              }}
            >
              <WokwiPartRenderer
                component={comp}
                runtimeState={runtimeByComponent?.[comp.id]}
                interactiveControls={isRunning}
                onButtonPress={onButtonPress}
                onButtonRelease={onButtonRelease}
                onPotentiometerInput={(id, value) =>
                  onUpdateSensorValue({ id, type: 'potentiometer', value })
                }
                onSlideSwitchChange={(id, position) =>
                  onUpdateSensorValue({ id, type: 'slide-switch', position })
                }
                onDipSwitchChange={(id, states) =>
                  onUpdateSensorValue({ id, type: 'dip-switch-8', states })
                }
                onKeypadPress={onKeypadPress}
                onKeypadRelease={onKeypadRelease}
                onIrRemotePress={onIrRemotePress}
                onIrRemoteRelease={onIrRemoteRelease}
              />
              <div className="rb-part-caption">{caption}</div>

              {isRunning && (
                <LiveSensorMiniPad
                  component={comp}
                  onUpdateSensorValue={onUpdateSensorValue}
                />
              )}
            </div>
          );
        })}

        {/* Live Volt-Lime Snap Indicators While Seating Pins into a Breadboard */}
        {snapHighlights.length > 0 && (
          <svg
            style={{
              position: 'absolute',
              inset: 0,
              width: '100%',
              height: '100%',
              overflow: 'visible',
              pointerEvents: 'none',
              zIndex: 35,
            }}
          >
            {snapHighlights.map((h) => (
              <circle
                key={`${h.breadboardId}-${h.holeId}`}
                cx={h.x}
                cy={h.y}
                r={5.5}
                fill="rgba(190, 255, 10, 0.35)"
                stroke="#BEFF0A"
                strokeWidth={1.8}
              />
            ))}
          </svg>
        )}

        {wireOverlay}
      </div>
    </div>
  );
};

export { UNO_BOARD_ORIGIN };
