import React, { useRef } from 'react';
import type { LedColor } from '../componentRegistry';
import { isCircuitEditable, type LiveSensorValueUpdate } from '../sandboxReducer';
import { STUDENT_PART_PROFILES } from '../studentCopy';
import type {
  ComponentPropsMap,
  ComponentRotation,
  ComponentType,
  SandboxComponent,
  SandboxExecutionMode,
} from '../types';

export interface ComponentInspectorCardProps {
  component: SandboxComponent;
  mode: SandboxExecutionMode;
  isSnappedRight: boolean;
  floatingPos: { x: number; y: number };
  onChangeSnapped: (snapped: boolean) => void;
  onChangeFloatingPos: (pos: { x: number; y: number }) => void;
  onPreviewSnapZone?: (nearRightEdge: boolean) => void;
  getSnapContainerRect?: () => DOMRect | null;
  onUpdateProps: (payload: {
    id: string;
    label?: string;
    rotation?: ComponentRotation;
    props?: Partial<ComponentPropsMap[ComponentType]>;
  }) => void;
  onUpdateSensorValue: (payload: LiveSensorValueUpdate) => void;
  onDelete: (id: string) => void;
  onClose: () => void;
}

const LED_SWATCHES: { color: LedColor; label: string; hex: string }[] = [
  { color: 'red', label: 'Red', hex: '#FF5252' },
  { color: 'yellow', label: 'Yellow', hex: '#EAB308' },
  { color: 'green', label: 'Green', hex: '#1AD1A5' },
  { color: 'blue', label: 'Blue', hex: '#38BDF8' },
];

const BUTTON_SWATCHES = ['#1AD1A5', '#BEFF0A', '#FF5252', '#FFB020', '#A855F7'];

const RESISTOR_QUICK_PRESETS: readonly { label: string; ohms: number }[] = [
  { label: '220 Ω', ohms: 220 },
  { label: '330 Ω', ohms: 330 },
  { label: '1 kΩ', ohms: 1_000 },
  { label: '10 kΩ', ohms: 10_000 },
];

function formatResistanceLabel(ohms: number): string {
  if (ohms >= 1_000_000) {
    const m = ohms / 1_000_000;
    return `${Number.isInteger(m) ? m : m.toFixed(2)} MΩ`;
  }
  if (ohms >= 1_000) {
    const k = ohms / 1_000;
    return `${Number.isInteger(k) ? k : k.toFixed(2)} kΩ`;
  }
  return `${Math.round(ohms)} Ω`;
}

const CARD_WIDTH = 286;
const SNAP_THRESHOLD_PX = 68;

export const ComponentInspectorCard: React.FC<ComponentInspectorCardProps> = ({
  component,
  mode,
  isSnappedRight,
  floatingPos,
  onChangeSnapped,
  onChangeFloatingPos,
  onPreviewSnapZone,
  getSnapContainerRect,
  onUpdateProps,
  onUpdateSensorValue,
  onDelete,
  onClose,
}) => {
  const dragStateRef = useRef<{
    pointerId: number;
    startClientX: number;
    startClientY: number;
    originX: number;
    originY: number;
    startedSnapped: boolean;
  } | null>(null);

  const profile = STUDENT_PART_PROFILES[component.type];
  const editable = isCircuitEditable(mode);
  const canAdjustSensor = editable || mode === 'RUNNING';
  const nextRotation = (((component.rotation ?? 0) + 90) % 360) as ComponentRotation;

  const handleHeaderPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    if ((e.target as HTMLElement).closest('button')) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);

    const containerRect = getSnapContainerRect?.();
    const startOriginX = isSnappedRight && containerRect
      ? Math.max(16, containerRect.width - CARD_WIDTH - 16)
      : floatingPos.x;
    const startOriginY = isSnappedRight ? 16 : floatingPos.y;

    dragStateRef.current = {
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      originX: startOriginX,
      originY: startOriginY,
      startedSnapped: isSnappedRight,
    };
  };

  const handleHeaderPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const active = dragStateRef.current;
    if (!active || active.pointerId !== e.pointerId) return;

    const dx = e.clientX - active.startClientX;
    const dy = e.clientY - active.startClientY;

    // If currently docked on the right, require a small deliberate leftward pull (> 24px) to undock
    if (active.startedSnapped) {
      if (Math.hypot(dx, dy) < 24) return;
      active.startedSnapped = false;
      onChangeSnapped(false);
    }

    const containerRect = getSnapContainerRect?.();
    const maxW = containerRect ? containerRect.width : 900;
    const maxH = containerRect ? containerRect.height : 640;

    const clampedX = Math.min(
      Math.max(12, maxW - CARD_WIDTH - 8),
      Math.max(12, Math.round(active.originX + dx))
    );
    const clampedY = Math.min(
      Math.max(12, maxH - 220),
      Math.max(12, Math.round(active.originY + dy))
    );

    onChangeFloatingPos({ x: clampedX, y: clampedY });

    const distFromRight = maxW - (clampedX + CARD_WIDTH);
    onPreviewSnapZone?.(distFromRight <= SNAP_THRESHOLD_PX);
  };

  const handleHeaderPointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    const active = dragStateRef.current;
    if (!active || active.pointerId !== e.pointerId) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }

    const containerRect = getSnapContainerRect?.();
    if (!active.startedSnapped && containerRect) {
      const dx = e.clientX - active.startClientX;
      const finalX = Math.min(
        Math.max(12, containerRect.width - CARD_WIDTH - 8),
        Math.max(12, Math.round(active.originX + dx))
      );
      const distFromRight = containerRect.width - (finalX + CARD_WIDTH);
      if (distFromRight <= SNAP_THRESHOLD_PX) {
        onChangeSnapped(true);
      }
    }

    onPreviewSnapZone?.(false);
    dragStateRef.current = null;
  };

  const containerStyle: React.CSSProperties = isSnappedRight
    ? {
        width: `${CARD_WIDTH}px`,
        height: '100%',
        flexShrink: 0,
        backgroundColor: 'var(--rb-bg-panel)',
        borderLeft: '1px solid var(--rb-border)',
        padding: '14px 15px',
        zIndex: 42,
        display: 'flex',
        flexDirection: 'column',
        gap: '12px',
        overflowY: 'auto',
      }
    : {
        position: 'absolute',
        left: `${floatingPos.x}px`,
        top: `${floatingPos.y}px`,
        width: `${CARD_WIDTH}px`,
        backgroundColor: 'var(--rb-bg-panel)',
        border: '1px solid var(--rb-border-strong)',
        borderRadius: '10px',
        padding: '13px 14px',
        boxShadow: 'var(--rb-shadow-elevated)',
        zIndex: 46,
        display: 'flex',
        flexDirection: 'column',
        gap: '11px',
      };

  return (
    <aside
      aria-label="Part settings"
      className={isSnappedRight ? undefined : 'rb-popover-panel'}
      onPointerDown={(e) => e.stopPropagation()}
      style={containerStyle}
    >
      {/* Draggable Title Bar with Snap / Float Toggle */}
      <div
        onPointerDown={handleHeaderPointerDown}
        onPointerMove={handleHeaderPointerMove}
        onPointerUp={handleHeaderPointerEnd}
        onPointerCancel={handleHeaderPointerEnd}
        title="Drag this header to move the panel, or pull it to the right edge to snap it in place."
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '8px',
          paddingBottom: '8px',
          borderBottom: '1px solid var(--rb-border)',
          cursor: 'var(--rb-cursor-grab)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '7px', minWidth: 0 }}>
          <svg
            width="13"
            height="13"
            viewBox="0 0 16 16"
            fill="currentColor"
            style={{ color: 'var(--rb-text-muted)', flexShrink: 0 }}
          >
            <rect x="3" y="2" width="2.2" height="2.2" rx="0.6" />
            <rect x="3" y="6.9" width="2.2" height="2.2" rx="0.6" />
            <rect x="3" y="11.8" width="2.2" height="2.2" rx="0.6" />
            <rect x="9" y="2" width="2.2" height="2.2" rx="0.6" />
            <rect x="9" y="6.9" width="2.2" height="2.2" rx="0.6" />
            <rect x="9" y="11.8" width="2.2" height="2.2" rx="0.6" />
          </svg>
          <span
            style={{
              fontSize: '14px',
              fontWeight: 700,
              color: 'var(--rb-text-main)',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {profile.friendlyName}
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '5px', flexShrink: 0 }}>
          <button
            type="button"
            onClick={() => onChangeSnapped(!isSnappedRight)}
            title={
              isSnappedRight
                ? 'Detach this panel so you can drag it anywhere over the canvas.'
                : 'Snap and lock this panel neatly onto the right side.'
            }
            style={{
              height: '25px',
              padding: '0 8px',
              borderRadius: '5px',
              border: '1px solid var(--rb-border-strong)',
              backgroundColor: isSnappedRight ? 'var(--rb-bg-olive)' : 'var(--rb-bg-card)',
              color: isSnappedRight ? 'var(--rb-volt-ink)' : 'var(--rb-text-secondary)',
              fontFamily: 'var(--font-sans)',
              fontSize: '11px',
              fontWeight: 600,
            }}
          >
            {isSnappedRight ? 'Float' : 'Snap Right'}
          </button>

          <button
            type="button"
            onClick={onClose}
            title="Close this part settings panel."
            aria-label="Close part settings"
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
      </div>

      {/* Name on Board */}
      <label
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: '5px',
          fontSize: '11.5px',
          color: 'var(--rb-text-secondary)',
        }}
      >
        <span>Label on your board</span>
        <input
          type="text"
          value={component.label ?? ''}
          disabled={!editable}
          placeholder={profile.friendlyName}
          onChange={(e) => onUpdateProps({ id: component.id, label: e.target.value })}
          style={{
            height: '30px',
            padding: '0 9px',
            borderRadius: '6px',
            border: '1px solid var(--rb-border-strong)',
            backgroundColor: 'var(--rb-bg-void)',
            color: editable ? 'var(--rb-text-main)' : 'var(--rb-text-muted)',
            fontFamily: 'var(--font-sans)',
            fontSize: '12.5px',
            outline: 'none',
          }}
        />
      </label>

      {/* Resistor Value & Quick Band Presets */}
      {component.type === 'resistor' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '7px' }}>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              fontSize: '11.5px',
              color: 'var(--rb-text-secondary)',
            }}
          >
            <span>Resistance value</span>
            <strong style={{ color: 'var(--rb-volt-ink)', fontFamily: 'var(--font-mono)' }}>
              {formatResistanceLabel(component.props.ohms)}
            </strong>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '5px' }}>
            {RESISTOR_QUICK_PRESETS.map((preset) => {
              const active = component.props.ohms === preset.ohms;
              return (
                <button
                  key={preset.ohms}
                  type="button"
                  disabled={!editable}
                  onClick={() =>
                    onUpdateProps({ id: component.id, props: { ohms: preset.ohms } })
                  }
                  style={{
                    height: '27px',
                    borderRadius: '6px',
                    border: active
                      ? '1.5px solid var(--rb-border-olive)'
                      : '1px solid var(--rb-border-strong)',
                    backgroundColor: active ? 'var(--rb-bg-olive)' : 'var(--rb-bg-card)',
                    color: active ? 'var(--rb-volt-ink)' : 'var(--rb-text-secondary)',
                    fontFamily: 'var(--font-mono)',
                    fontSize: '10.5px',
                    fontWeight: 700,
                    opacity: editable ? 1 : 0.45,
                  }}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
          <input
            type="number"
            min={1}
            max={10000000}
            step={10}
            disabled={!editable}
            aria-label="Resistance in ohms"
            value={component.props.ohms}
            onChange={(e) => {
              const next = Number(e.target.value);
              if (Number.isFinite(next) && next >= 1) {
                onUpdateProps({
                  id: component.id,
                  props: { ohms: Math.min(10_000_000, Math.max(1, Math.round(next))) },
                });
              }
            }}
            style={{
              height: '30px',
              padding: '0 9px',
              borderRadius: '6px',
              border: '1px solid var(--rb-border-strong)',
              backgroundColor: 'var(--rb-bg-void)',
              color: editable ? 'var(--rb-text-main)' : 'var(--rb-text-muted)',
              fontFamily: 'var(--font-mono)',
              fontSize: '12px',
              outline: 'none',
            }}
          />
        </div>
      )}

      {/* Slide Switch Lever Position */}
      {component.type === 'slide-switch' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <span style={{ fontSize: '11.5px', color: 'var(--rb-text-secondary)' }}>
            Switch lever position
          </span>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px' }}>
            {(['left', 'right'] as const).map((pos) => {
              const active = component.props.position === pos;
              return (
                <button
                  key={pos}
                  type="button"
                  disabled={!canAdjustSensor}
                  onClick={() =>
                    onUpdateSensorValue({
                      id: component.id,
                      type: 'slide-switch',
                      position: pos,
                    })
                  }
                  style={{
                    height: '29px',
                    borderRadius: '6px',
                    border: active
                      ? '1.5px solid var(--rb-border-olive)'
                      : '1px solid var(--rb-border-strong)',
                    backgroundColor: active ? 'var(--rb-bg-olive)' : 'var(--rb-bg-card)',
                    color: active ? 'var(--rb-volt-ink)' : 'var(--rb-text-secondary)',
                    fontFamily: 'var(--font-sans)',
                    fontSize: '11.5px',
                    fontWeight: 700,
                    opacity: canAdjustSensor ? 1 : 0.45,
                  }}
                >
                  {pos === 'left' ? 'Left (Pins 1 and 2)' : 'Right (Pins 2 and 3)'}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Ceramic Capacitor Value */}
      {component.type === 'capacitor' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11.5px', color: 'var(--rb-text-secondary)' }}>
            <span>Capacitance</span>
            <strong style={{ color: 'var(--rb-volt-ink)', fontFamily: 'var(--font-mono)' }}>
              {component.props.capacitanceUf < 1
                ? `${Math.round(component.props.capacitanceUf * 1000)} nF`
                : `${component.props.capacitanceUf} µF`}
            </strong>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '5px' }}>
            {[
              { label: '10 nF', uf: 0.01 },
              { label: '100 nF', uf: 0.1 },
              { label: '1 µF', uf: 1 },
              { label: '10 µF', uf: 10 },
            ].map((p) => {
              const active = component.props.capacitanceUf === p.uf;
              return (
                <button
                  key={p.uf}
                  type="button"
                  disabled={!editable}
                  onClick={() => onUpdateProps({ id: component.id, props: { capacitanceUf: p.uf } })}
                  style={{
                    height: '27px',
                    borderRadius: '6px',
                    border: active ? '1.5px solid var(--rb-border-olive)' : '1px solid var(--rb-border-strong)',
                    backgroundColor: active ? 'var(--rb-bg-olive)' : 'var(--rb-bg-card)',
                    color: active ? 'var(--rb-volt-ink)' : 'var(--rb-text-secondary)',
                    fontFamily: 'var(--font-mono)',
                    fontSize: '10px',
                    fontWeight: 700,
                    opacity: editable ? 1 : 0.45,
                  }}
                >
                  {p.label}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Polarized Electrolytic Capacitor Value */}
      {component.type === 'polarized-capacitor' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11.5px', color: 'var(--rb-text-secondary)' }}>
            <span>Capacitance</span>
            <strong style={{ color: 'var(--rb-volt-ink)', fontFamily: 'var(--font-mono)' }}>
              {component.props.capacitanceUf} µF
            </strong>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '5px' }}>
            {[10, 100, 470, 1000].map((uf) => {
              const active = component.props.capacitanceUf === uf;
              return (
                <button
                  key={uf}
                  type="button"
                  disabled={!editable}
                  onClick={() => onUpdateProps({ id: component.id, props: { capacitanceUf: uf } })}
                  style={{
                    height: '27px',
                    borderRadius: '6px',
                    border: active ? '1.5px solid var(--rb-border-olive)' : '1px solid var(--rb-border-strong)',
                    backgroundColor: active ? 'var(--rb-bg-olive)' : 'var(--rb-bg-card)',
                    color: active ? 'var(--rb-volt-ink)' : 'var(--rb-text-secondary)',
                    fontFamily: 'var(--font-mono)',
                    fontSize: '10px',
                    fontWeight: 700,
                    opacity: editable ? 1 : 0.45,
                  }}
                >
                  {uf}µF
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Zener Diode Clamping Voltage */}
      {component.type === 'zener-diode' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11.5px', color: 'var(--rb-text-secondary)' }}>
            <span>Zener breakdown voltage</span>
            <strong style={{ color: 'var(--rb-volt-ink)', fontFamily: 'var(--font-mono)' }}>
              {component.props.zenerVoltageV} V
            </strong>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '5px' }}>
            {[3.3, 5.1, 9.1, 12].map((vz) => {
              const active = component.props.zenerVoltageV === vz;
              return (
                <button
                  key={vz}
                  type="button"
                  disabled={!editable}
                  onClick={() => onUpdateProps({ id: component.id, props: { zenerVoltageV: vz } })}
                  style={{
                    height: '27px',
                    borderRadius: '6px',
                    border: active ? '1.5px solid var(--rb-border-olive)' : '1px solid var(--rb-border-strong)',
                    backgroundColor: active ? 'var(--rb-bg-olive)' : 'var(--rb-bg-card)',
                    color: active ? 'var(--rb-volt-ink)' : 'var(--rb-text-secondary)',
                    fontFamily: 'var(--font-mono)',
                    fontSize: '10.5px',
                    fontWeight: 700,
                    opacity: editable ? 1 : 0.45,
                  }}
                >
                  {vz}V
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Inductor Value */}
      {component.type === 'inductor' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11.5px', color: 'var(--rb-text-secondary)' }}>
            <span>Inductance</span>
            <strong style={{ color: 'var(--rb-volt-ink)', fontFamily: 'var(--font-mono)' }}>
              {component.props.inductanceMh} mH
            </strong>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '5px' }}>
            {[1, 10, 100, 500].map((mh) => {
              const active = component.props.inductanceMh === mh;
              return (
                <button
                  key={mh}
                  type="button"
                  disabled={!editable}
                  onClick={() => onUpdateProps({ id: component.id, props: { inductanceMh: mh } })}
                  style={{
                    height: '27px',
                    borderRadius: '6px',
                    border: active ? '1.5px solid var(--rb-border-olive)' : '1px solid var(--rb-border-strong)',
                    backgroundColor: active ? 'var(--rb-bg-olive)' : 'var(--rb-bg-card)',
                    color: active ? 'var(--rb-volt-ink)' : 'var(--rb-text-secondary)',
                    fontFamily: 'var(--font-mono)',
                    fontSize: '10px',
                    fontWeight: 700,
                    opacity: editable ? 1 : 0.45,
                  }}
                >
                  {mh}mH
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* 8-Switch DIP Bank Toggles */}
      {component.type === 'dip-switch-8' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <span style={{ fontSize: '11.5px', color: 'var(--rb-text-secondary)' }}>
            Toggle switches 1 through 8
          </span>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '5px' }}>
            {component.props.states.map((isOn, idx) => (
              <button
                key={idx}
                type="button"
                disabled={!canAdjustSensor}
                onClick={() => {
                  const next = [...component.props.states] as [
                    boolean,
                    boolean,
                    boolean,
                    boolean,
                    boolean,
                    boolean,
                    boolean,
                    boolean,
                  ];
                  next[idx] = !next[idx];
                  onUpdateSensorValue({ id: component.id, type: 'dip-switch-8', states: next });
                }}
                style={{
                  height: '27px',
                  borderRadius: '6px',
                  border: isOn ? '1.5px solid var(--rb-border-olive)' : '1px solid var(--rb-border-strong)',
                  backgroundColor: isOn ? 'var(--rb-bg-olive)' : 'var(--rb-bg-card)',
                  color: isOn ? 'var(--rb-volt-ink)' : 'var(--rb-text-secondary)',
                  fontFamily: 'var(--font-mono)',
                  fontSize: '10.5px',
                  fontWeight: 700,
                  opacity: canAdjustSensor ? 1 : 0.45,
                }}
              >
                {idx + 1}: {isOn ? 'ON' : 'OFF'}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Safety Fuse Rating & Replace Button */}
      {component.type === 'fuse' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '7px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11.5px', color: 'var(--rb-text-secondary)' }}>
            <span>Current limit</span>
            <strong style={{ color: component.props.blown ? 'var(--rb-coral-ink)' : 'var(--rb-volt-ink)', fontFamily: 'var(--font-mono)' }}>
              {component.props.blown ? 'Blown' : `${component.props.ratingMa} mA`}
            </strong>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '5px' }}>
            {[100, 250, 500, 1000].map((ma) => {
              const active = component.props.ratingMa === ma;
              return (
                <button
                  key={ma}
                  type="button"
                  disabled={!editable}
                  onClick={() => onUpdateProps({ id: component.id, props: { ratingMa: ma } })}
                  style={{
                    height: '27px',
                    borderRadius: '6px',
                    border: active ? '1.5px solid var(--rb-border-olive)' : '1px solid var(--rb-border-strong)',
                    backgroundColor: active ? 'var(--rb-bg-olive)' : 'var(--rb-bg-card)',
                    color: active ? 'var(--rb-volt-ink)' : 'var(--rb-text-secondary)',
                    fontFamily: 'var(--font-mono)',
                    fontSize: '10px',
                    fontWeight: 700,
                    opacity: editable ? 1 : 0.45,
                  }}
                >
                  {ma}mA
                </button>
              );
            })}
          </div>
          {component.props.blown && (
            <button
              type="button"
              onClick={() => onUpdateSensorValue({ id: component.id, type: 'fuse', blown: false })}
              style={{
                height: '29px',
                borderRadius: '6px',
                border: '1px solid var(--rb-border-olive)',
                backgroundColor: 'var(--rb-bg-olive)',
                color: 'var(--rb-volt-ink)',
                fontFamily: 'var(--font-sans)',
                fontSize: '12px',
                fontWeight: 700,
              }}
            >
              Replace Blown Fuse
            </button>
          )}
        </div>
      )}

      {/* AA Battery Cell Count */}
      {component.type === 'battery-aa' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11.5px', color: 'var(--rb-text-secondary)' }}>
            <span>Stacked AA cells</span>
            <strong style={{ color: 'var(--rb-volt-ink)', fontFamily: 'var(--font-mono)' }}>
              {(1.5 * component.props.cellCount).toFixed(1)} V
            </strong>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '5px' }}>
            {([1, 2, 3, 4] as const).map((n) => {
              const active = component.props.cellCount === n;
              return (
                <button
                  key={n}
                  type="button"
                  disabled={!editable}
                  onClick={() => onUpdateProps({ id: component.id, props: { cellCount: n } })}
                  style={{
                    height: '27px',
                    borderRadius: '6px',
                    border: active ? '1.5px solid var(--rb-border-olive)' : '1px solid var(--rb-border-strong)',
                    backgroundColor: active ? 'var(--rb-bg-olive)' : 'var(--rb-bg-card)',
                    color: active ? 'var(--rb-volt-ink)' : 'var(--rb-text-secondary)',
                    fontFamily: 'var(--font-mono)',
                    fontSize: '10.5px',
                    fontWeight: 700,
                    opacity: editable ? 1 : 0.45,
                  }}
                >
                  {n} Cell{n > 1 ? 's' : ''}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Solar Cell Sunlight Slider */}
      {component.type === 'solar-cell' && (
        <label
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '5px',
            fontSize: '11.5px',
            color: 'var(--rb-text-secondary)',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span>Sunlight strength</span>
            <strong style={{ color: 'var(--rb-volt-ink)', fontFamily: 'var(--font-mono)' }}>
              {component.props.sunlightPct}%
            </strong>
          </div>
          <input
            type="range"
            className="rb-volt-slider"
            min={0}
            max={100}
            step={1}
            disabled={!canAdjustSensor}
            value={component.props.sunlightPct}
            onChange={(e) =>
              onUpdateSensorValue({
                id: component.id,
                type: 'solar-cell',
                sunlightPct: Number(e.target.value),
              })
            }
          />
        </label>
      )}

      {/* Digital Multimeter Mode Selector */}
      {component.type === 'multimeter' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <span style={{ fontSize: '11.5px', color: 'var(--rb-text-secondary)' }}>
            Measurement dial mode
          </span>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '6px' }}>
            {(
              [
                { id: 'voltage', label: 'Volts (V)' },
                { id: 'current', label: 'Amps (A)' },
                { id: 'resistance', label: 'Ohms (Ω)' },
                { id: 'continuity', label: 'Continuity' },
              ] as const
            ).map((opt) => {
              const active = component.props.mode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  disabled={!canAdjustSensor}
                  onClick={() =>
                    onUpdateSensorValue({ id: component.id, type: 'multimeter', mode: opt.id })
                  }
                  style={{
                    height: '28px',
                    borderRadius: '6px',
                    border: active
                      ? '1.5px solid var(--rb-border-olive)'
                      : '1px solid var(--rb-border-strong)',
                    backgroundColor: active ? 'var(--rb-bg-olive)' : 'var(--rb-bg-card)',
                    color: active ? 'var(--rb-volt-ink)' : 'var(--rb-text-secondary)',
                    fontFamily: 'var(--font-sans)',
                    fontSize: '11.5px',
                    fontWeight: 700,
                    opacity: canAdjustSensor ? 1 : 0.45,
                  }}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Bench Power Supply Controls (Voltage, Current Limit, Output Toggle) */}
      {component.type === 'bench-power-supply' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '9px' }}>
          <label
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '5px',
              fontSize: '11.5px',
              color: 'var(--rb-text-secondary)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>Target voltage</span>
              <strong style={{ color: 'var(--rb-volt-ink)', fontFamily: 'var(--font-mono)' }}>
                {component.props.voltageV.toFixed(1)} V
              </strong>
            </div>
            <input
              type="range"
              className="rb-volt-slider"
              min={0}
              max={30}
              step={0.1}
              disabled={!canAdjustSensor}
              value={component.props.voltageV}
              onChange={(e) =>
                onUpdateSensorValue({
                  id: component.id,
                  type: 'bench-power-supply',
                  voltageV: Number(e.target.value),
                })
              }
            />
          </label>

          <label
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '5px',
              fontSize: '11.5px',
              color: 'var(--rb-text-secondary)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>Current limit (CC)</span>
              <strong style={{ color: 'var(--rb-mint-ink)', fontFamily: 'var(--font-mono)' }}>
                {component.props.currentLimitA.toFixed(2)} A
              </strong>
            </div>
            <input
              type="range"
              className="rb-volt-slider"
              min={0.05}
              max={5}
              step={0.05}
              disabled={!canAdjustSensor}
              value={component.props.currentLimitA}
              onChange={(e) =>
                onUpdateSensorValue({
                  id: component.id,
                  type: 'bench-power-supply',
                  currentLimitA: Number(e.target.value),
                })
              }
            />
          </label>

          <button
            type="button"
            disabled={!canAdjustSensor}
            onClick={() =>
              onUpdateSensorValue({
                id: component.id,
                type: 'bench-power-supply',
                outputEnabled: !component.props.outputEnabled,
              })
            }
            style={{
              height: '30px',
              borderRadius: '6px',
              border: component.props.outputEnabled
                ? '1.5px solid var(--rb-border-olive)'
                : '1px solid var(--rb-border-strong)',
              backgroundColor: component.props.outputEnabled
                ? 'var(--rb-bg-olive)'
                : 'var(--rb-bg-card)',
              color: component.props.outputEnabled
                ? 'var(--rb-volt-ink)'
                : 'var(--rb-text-secondary)',
              fontFamily: 'var(--font-sans)',
              fontSize: '12px',
              fontWeight: 700,
              opacity: canAdjustSensor ? 1 : 0.45,
            }}
          >
            {component.props.outputEnabled ? 'Output Power: ON' : 'Output Power: OFF'}
          </button>
        </div>
      )}

      {/* Mini Oscilloscope Scale & Timebase Controls */}
      {component.type === 'oscilloscope' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
            <span style={{ fontSize: '11.5px', color: 'var(--rb-text-secondary)' }}>
              Vertical scale (Volts per division)
            </span>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '5px' }}>
              {([1, 2, 5] as const).map((vdiv) => {
                const active = component.props.voltsPerDiv === vdiv;
                return (
                  <button
                    key={vdiv}
                    type="button"
                    disabled={!canAdjustSensor}
                    onClick={() =>
                      onUpdateSensorValue({
                        id: component.id,
                        type: 'oscilloscope',
                        voltsPerDiv: vdiv,
                      })
                    }
                    style={{
                      height: '27px',
                      borderRadius: '6px',
                      border: active
                        ? '1.5px solid var(--rb-border-olive)'
                        : '1px solid var(--rb-border-strong)',
                      backgroundColor: active ? 'var(--rb-bg-olive)' : 'var(--rb-bg-card)',
                      color: active ? 'var(--rb-volt-ink)' : 'var(--rb-text-secondary)',
                      fontFamily: 'var(--font-mono)',
                      fontSize: '10.5px',
                      fontWeight: 700,
                      opacity: canAdjustSensor ? 1 : 0.45,
                    }}
                  >
                    {vdiv} V/div
                  </button>
                );
              })}
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
            <span style={{ fontSize: '11.5px', color: 'var(--rb-text-secondary)' }}>
              Timebase (ms per division)
            </span>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '5px' }}>
              {([1, 5, 20, 100] as const).map((tb) => {
                const active = component.props.timebaseMsPerDiv === tb;
                return (
                  <button
                    key={tb}
                    type="button"
                    disabled={!canAdjustSensor}
                    onClick={() =>
                      onUpdateSensorValue({
                        id: component.id,
                        type: 'oscilloscope',
                        timebaseMsPerDiv: tb,
                      })
                    }
                    style={{
                      height: '27px',
                      borderRadius: '6px',
                      border: active
                        ? '1.5px solid var(--rb-border-olive)'
                        : '1px solid var(--rb-border-strong)',
                      backgroundColor: active ? 'var(--rb-bg-olive)' : 'var(--rb-bg-card)',
                      color: active ? 'var(--rb-volt-ink)' : 'var(--rb-text-secondary)',
                      fontFamily: 'var(--font-mono)',
                      fontSize: '10px',
                      fontWeight: 700,
                      opacity: canAdjustSensor ? 1 : 0.45,
                    }}
                  >
                    {tb}ms
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* N-Channel MOSFET Threshold Voltage */}
      {component.type === 'nmos-transistor' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11.5px', color: 'var(--rb-text-secondary)' }}>
            <span>Gate threshold voltage</span>
            <strong style={{ color: 'var(--rb-volt-ink)', fontFamily: 'var(--font-mono)' }}>
              {component.props.thresholdV.toFixed(1)} V
            </strong>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '5px' }}>
            {[1.5, 2.0, 4.0].map((vth) => {
              const active = component.props.thresholdV === vth;
              return (
                <button
                  key={vth}
                  type="button"
                  disabled={!editable}
                  onClick={() => onUpdateProps({ id: component.id, props: { thresholdV: vth } })}
                  style={{
                    height: '27px',
                    borderRadius: '6px',
                    border: active ? '1.5px solid var(--rb-border-olive)' : '1px solid var(--rb-border-strong)',
                    backgroundColor: active ? 'var(--rb-bg-olive)' : 'var(--rb-bg-card)',
                    color: active ? 'var(--rb-volt-ink)' : 'var(--rb-text-secondary)',
                    fontFamily: 'var(--font-mono)',
                    fontSize: '10.5px',
                    fontWeight: 700,
                    opacity: editable ? 1 : 0.45,
                  }}
                >
                  {vth.toFixed(1)}V
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* SPDT Relay Coil Voltage Rating */}
      {component.type === 'relay-spdt' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <span style={{ fontSize: '11.5px', color: 'var(--rb-text-secondary)' }}>
            Relay coil rating
          </span>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px' }}>
            {([5, 12] as const).map((v) => {
              const active = component.props.coilVoltageV === v;
              return (
                <button
                  key={v}
                  type="button"
                  disabled={!editable}
                  onClick={() => onUpdateProps({ id: component.id, props: { coilVoltageV: v } })}
                  style={{
                    height: '28px',
                    borderRadius: '6px',
                    border: active ? '1.5px solid var(--rb-border-olive)' : '1px solid var(--rb-border-strong)',
                    backgroundColor: active ? 'var(--rb-bg-olive)' : 'var(--rb-bg-card)',
                    color: active ? 'var(--rb-volt-ink)' : 'var(--rb-text-secondary)',
                    fontFamily: 'var(--font-mono)',
                    fontSize: '11px',
                    fontWeight: 700,
                    opacity: editable ? 1 : 0.45,
                  }}
                >
                  {v}V Coil
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Milestone 6 Live Input Sensor Controls */}
      {(component.type === 'ldr-bare' ||
        component.type === 'photodiode' ||
        component.type === 'ambient-light-sensor') && (
        <label style={{ display: 'flex', flexDirection: 'column', gap: '5px', fontSize: '11.5px', color: 'var(--rb-text-secondary)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span>Light intensity</span>
            <strong style={{ color: 'var(--rb-volt-ink)', fontFamily: 'var(--font-mono)' }}>
              {component.props.lightPct}%
            </strong>
          </div>
          <input
            type="range"
            className="rb-volt-slider"
            min={0}
            max={100}
            step={1}
            disabled={!canAdjustSensor}
            value={component.props.lightPct}
            onChange={(e) =>
              onUpdateSensorValue({
                id: component.id,
                type: component.type,
                lightPct: Number(e.target.value),
              })
            }
          />
        </label>
      )}

      {component.type === 'flex-sensor' && (
        <label style={{ display: 'flex', flexDirection: 'column', gap: '5px', fontSize: '11.5px', color: 'var(--rb-text-secondary)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span>Bend angle</span>
            <strong style={{ color: 'var(--rb-volt-ink)', fontFamily: 'var(--font-mono)' }}>
              {component.props.bendDeg}°
            </strong>
          </div>
          <input
            type="range"
            className="rb-volt-slider"
            min={0}
            max={90}
            step={1}
            disabled={!canAdjustSensor}
            value={component.props.bendDeg}
            onChange={(e) =>
              onUpdateSensorValue({ id: component.id, type: 'flex-sensor', bendDeg: Number(e.target.value) })
            }
          />
        </label>
      )}

      {component.type === 'force-sensor' && (
        <label style={{ display: 'flex', flexDirection: 'column', gap: '5px', fontSize: '11.5px', color: 'var(--rb-text-secondary)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span>Finger force</span>
            <strong style={{ color: 'var(--rb-volt-ink)', fontFamily: 'var(--font-mono)' }}>
              {component.props.forceN.toFixed(1)} N
            </strong>
          </div>
          <input
            type="range"
            className="rb-volt-slider"
            min={0}
            max={10}
            step={0.5}
            disabled={!canAdjustSensor}
            value={component.props.forceN}
            onChange={(e) =>
              onUpdateSensorValue({ id: component.id, type: 'force-sensor', forceN: Number(e.target.value) })
            }
          />
        </label>
      )}

      {component.type === 'soil-moisture' && (
        <label style={{ display: 'flex', flexDirection: 'column', gap: '5px', fontSize: '11.5px', color: 'var(--rb-text-secondary)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span>Soil moisture</span>
            <strong style={{ color: 'var(--rb-volt-ink)', fontFamily: 'var(--font-mono)' }}>
              {component.props.moisturePct}%
            </strong>
          </div>
          <input
            type="range"
            className="rb-volt-slider"
            min={0}
            max={100}
            step={1}
            disabled={!canAdjustSensor}
            value={component.props.moisturePct}
            onChange={(e) =>
              onUpdateSensorValue({ id: component.id, type: 'soil-moisture', moisturePct: Number(e.target.value) })
            }
          />
        </label>
      )}

      {component.type === 'gas-sensor' && (
        <label style={{ display: 'flex', flexDirection: 'column', gap: '5px', fontSize: '11.5px', color: 'var(--rb-text-secondary)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span>Smoke and gas level</span>
            <strong style={{ color: 'var(--rb-volt-ink)', fontFamily: 'var(--font-mono)' }}>
              {component.props.gasPpm} ppm
            </strong>
          </div>
          <input
            type="range"
            className="rb-volt-slider"
            min={0}
            max={1000}
            step={10}
            disabled={!canAdjustSensor}
            value={component.props.gasPpm}
            onChange={(e) =>
              onUpdateSensorValue({ id: component.id, type: 'gas-sensor', gasPpm: Number(e.target.value) })
            }
          />
        </label>
      )}

      {component.type === 'pir-sensor' && (
        <button
          type="button"
          disabled={!canAdjustSensor}
          onClick={() =>
            onUpdateSensorValue({
              id: component.id,
              type: 'pir-sensor',
              motionDetected: !component.props.motionDetected,
            })
          }
          style={{
            height: '30px',
            borderRadius: '6px',
            border: component.props.motionDetected
              ? '1.5px solid var(--rb-border-olive)'
              : '1px solid var(--rb-border-strong)',
            backgroundColor: component.props.motionDetected
              ? 'var(--rb-bg-olive)'
              : 'var(--rb-bg-card)',
            color: component.props.motionDetected
              ? 'var(--rb-volt-ink)'
              : 'var(--rb-text-secondary)',
            fontFamily: 'var(--font-sans)',
            fontSize: '12px',
            fontWeight: 700,
            opacity: canAdjustSensor ? 1 : 0.45,
          }}
        >
          {component.props.motionDetected ? 'Motion Detected (OUT HIGH)' : 'Simulate Motion Now'}
        </button>
      )}

      {component.type === 'tilt-sensor' && (
        <button
          type="button"
          disabled={!canAdjustSensor}
          onClick={() =>
            onUpdateSensorValue({
              id: component.id,
              type: 'tilt-sensor',
              tilted: !component.props.tilted,
            })
          }
          style={{
            height: '30px',
            borderRadius: '6px',
            border: component.props.tilted
              ? '1.5px solid var(--rb-border-olive)'
              : '1px solid var(--rb-border-strong)',
            backgroundColor: component.props.tilted ? 'var(--rb-bg-olive)' : 'var(--rb-bg-card)',
            color: component.props.tilted ? 'var(--rb-volt-ink)' : 'var(--rb-text-secondary)',
            fontFamily: 'var(--font-sans)',
            fontSize: '12px',
            fontWeight: 700,
            opacity: canAdjustSensor ? 1 : 0.45,
          }}
        >
          {component.props.tilted ? 'Tilted (OUT HIGH)' : 'Level (Click to Tilt)'}
        </button>
      )}

      {component.type === 'ir-sensor' && (
        <button
          type="button"
          disabled={!canAdjustSensor}
          onClick={() =>
            onUpdateSensorValue({
              id: component.id,
              type: 'ir-sensor',
              signalActive: !component.props.signalActive,
            })
          }
          style={{
            height: '30px',
            borderRadius: '6px',
            border: component.props.signalActive
              ? '1.5px solid var(--rb-border-olive)'
              : '1px solid var(--rb-border-strong)',
            backgroundColor: component.props.signalActive ? 'var(--rb-bg-olive)' : 'var(--rb-bg-card)',
            color: component.props.signalActive ? 'var(--rb-volt-ink)' : 'var(--rb-text-secondary)',
            fontFamily: 'var(--font-sans)',
            fontSize: '12px',
            fontWeight: 700,
            opacity: canAdjustSensor ? 1 : 0.45,
          }}
        >
          {component.props.signalActive ? 'IR Signal Active (DAT LOW)' : 'Send IR Test Pulse'}
        </button>
      )}

      {/* Milestone 7 Outputs & Displays Inspector Controls */}
      {component.type === 'rgb-led' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <span style={{ fontSize: '11.5px', color: 'var(--rb-text-secondary)' }}>
            Common pin wiring type
          </span>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px' }}>
            {(['cathode', 'anode'] as const).map((modeVal) => {
              const active = component.props.common === modeVal;
              return (
                <button
                  key={modeVal}
                  type="button"
                  disabled={!editable}
                  onClick={() => onUpdateProps({ id: component.id, props: { common: modeVal } })}
                  style={{
                    height: '28px',
                    borderRadius: '6px',
                    border: active ? '1.5px solid var(--rb-border-olive)' : '1px solid var(--rb-border-strong)',
                    backgroundColor: active ? 'var(--rb-bg-olive)' : 'var(--rb-bg-card)',
                    color: active ? 'var(--rb-volt-ink)' : 'var(--rb-text-secondary)',
                    fontFamily: 'var(--font-sans)',
                    fontSize: '11px',
                    fontWeight: 700,
                    opacity: editable ? 1 : 0.45,
                  }}
                >
                  {modeVal === 'cathode' ? 'Common GND' : 'Common 5V'}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {component.type === 'micro-servo' && (
        <label style={{ display: 'flex', flexDirection: 'column', gap: '5px', fontSize: '11.5px', color: 'var(--rb-text-secondary)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span>Starting arm angle</span>
            <strong style={{ color: 'var(--rb-volt-ink)', fontFamily: 'var(--font-mono)' }}>
              {component.props.angle}°
            </strong>
          </div>
          <input
            type="range"
            className="rb-volt-slider"
            min={0}
            max={180}
            step={1}
            disabled={!editable}
            value={component.props.angle}
            onChange={(e) =>
              onUpdateProps({ id: component.id, props: { angle: Number(e.target.value) } })
            }
          />
        </label>
      )}

      {(component.type === 'seven-segment' || component.type === 'seven-segment-clock') && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <span style={{ fontSize: '11.5px', color: 'var(--rb-text-secondary)' }}>
              Display glow color
            </span>
            <div style={{ display: 'flex', gap: '8px' }}>
              {LED_SWATCHES.map((sw) => {
                const active = component.props.color === sw.color;
                return (
                  <button
                    key={sw.color}
                    type="button"
                    disabled={!editable}
                    onClick={() => onUpdateProps({ id: component.id, props: { color: sw.color } })}
                    style={{
                      width: '28px',
                      height: '28px',
                      borderRadius: '6px',
                      backgroundColor: sw.hex,
                      border: active ? '2.5px solid var(--rb-text-main)' : '1px solid rgba(128,128,128,0.35)',
                      opacity: editable ? 1 : 0.45,
                    }}
                  />
                );
              })}
            </div>
          </div>

          {component.type === 'seven-segment-clock' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
              <span style={{ fontSize: '11.5px', color: 'var(--rb-text-secondary)' }}>
                Pinout wiring mode
              </span>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px' }}>
                {(
                  [
                    { id: 'tm1637', label: '4-Pin TM1637' },
                    { id: 'parallel', label: '12-Pin Parallel' },
                  ] as const
                ).map((opt) => {
                  const active = component.props.pinMode === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={!editable}
                      onClick={() => onUpdateProps({ id: component.id, props: { pinMode: opt.id } })}
                      style={{
                        height: '28px',
                        borderRadius: '6px',
                        border: active ? '1.5px solid var(--rb-border-olive)' : '1px solid var(--rb-border-strong)',
                        backgroundColor: active ? 'var(--rb-bg-olive)' : 'var(--rb-bg-card)',
                        color: active ? 'var(--rb-volt-ink)' : 'var(--rb-text-secondary)',
                        fontFamily: 'var(--font-sans)',
                        fontSize: '11px',
                        fontWeight: 700,
                        opacity: editable ? 1 : 0.45,
                      }}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {component.type === 'lcd-16x2' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
            <span style={{ fontSize: '11.5px', color: 'var(--rb-text-secondary)' }}>
              Pinout wiring mode
            </span>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px' }}>
              {(
                [
                  { id: 'i2c', label: '4-Pin I2C (0x27)' },
                  { id: 'full', label: '16-Pin Parallel' },
                ] as const
              ).map((opt) => {
                const active = component.props.pinMode === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={!editable}
                    onClick={() => onUpdateProps({ id: component.id, props: { pinMode: opt.id } })}
                    style={{
                      height: '28px',
                      borderRadius: '6px',
                      border: active ? '1.5px solid var(--rb-border-olive)' : '1px solid var(--rb-border-strong)',
                      backgroundColor: active ? 'var(--rb-bg-olive)' : 'var(--rb-bg-card)',
                      color: active ? 'var(--rb-volt-ink)' : 'var(--rb-text-secondary)',
                      fontFamily: 'var(--font-sans)',
                      fontSize: '11px',
                      fontWeight: 700,
                      opacity: editable ? 1 : 0.45,
                    }}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
            <span style={{ fontSize: '11.5px', color: 'var(--rb-text-secondary)' }}>
              Screen backlight color
            </span>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px' }}>
              {(['green', 'blue'] as const).map((bg) => {
                const active = component.props.background === bg;
                return (
                  <button
                    key={bg}
                    type="button"
                    disabled={!editable}
                    onClick={() => onUpdateProps({ id: component.id, props: { background: bg } })}
                    style={{
                      height: '28px',
                      borderRadius: '6px',
                      border: active ? '1.5px solid var(--rb-border-olive)' : '1px solid var(--rb-border-strong)',
                      backgroundColor: active ? 'var(--rb-bg-olive)' : 'var(--rb-bg-card)',
                      color: active ? 'var(--rb-volt-ink)' : 'var(--rb-text-secondary)',
                      fontFamily: 'var(--font-sans)',
                      fontSize: '11.5px',
                      fontWeight: 700,
                      opacity: editable ? 1 : 0.45,
                    }}
                  >
                    {bg === 'green' ? 'Classic Green' : 'Bright Blue'}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* LED Color Swatches */}
      {component.type === 'led' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <span style={{ fontSize: '11.5px', color: 'var(--rb-text-secondary)' }}>
            Choose a light color
          </span>
          <div style={{ display: 'flex', gap: '8px' }}>
            {LED_SWATCHES.map((sw) => {
              const active = component.props.color === sw.color;
              return (
                <button
                  key={sw.color}
                  type="button"
                  disabled={!editable}
                  onClick={() =>
                    onUpdateProps({ id: component.id, props: { color: sw.color } })
                  }
                  title={`Switch LED color to ${sw.label}`}
                  style={{
                    width: '28px',
                    height: '28px',
                    borderRadius: '6px',
                    backgroundColor: sw.hex,
                    border: active
                      ? '2.5px solid var(--rb-text-main)'
                      : '1px solid rgba(128,128,128,0.35)',
                    opacity: editable ? 1 : 0.45,
                  }}
                />
              );
            })}
          </div>
        </div>
      )}

      {/* Pushbutton Cap Swatches */}
      {component.type === 'pushbutton' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <span style={{ fontSize: '11.5px', color: 'var(--rb-text-secondary)' }}>
            Choose a button cap color
          </span>
          <div style={{ display: 'flex', gap: '7px' }}>
            {BUTTON_SWATCHES.map((hex) => (
              <button
                key={hex}
                type="button"
                disabled={!editable}
                onClick={() => onUpdateProps({ id: component.id, props: { color: hex } })}
                title="Change the cap color of this button"
                style={{
                  width: '25px',
                  height: '25px',
                  borderRadius: '6px',
                  backgroundColor: hex,
                  border:
                    component.props.color === hex
                      ? '2.5px solid var(--rb-text-main)'
                      : '1px solid rgba(128,128,128,0.35)',
                  opacity: editable ? 1 : 0.45,
                }}
              />
            ))}
          </div>
        </div>
      )}

      {/* Buzzer Tone Pitch */}
      {component.type === 'buzzer' && (
        <label
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '5px',
            fontSize: '11.5px',
            color: 'var(--rb-text-secondary)',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span>Default pitch</span>
            <strong style={{ color: 'var(--rb-volt-ink)', fontFamily: 'var(--font-mono)' }}>
              {component.props.frequencyHz} Hz
            </strong>
          </div>
          <input
            type="range"
            className="rb-volt-slider"
            min={200}
            max={5000}
            step={50}
            disabled={!editable}
            value={component.props.frequencyHz}
            onChange={(e) =>
              onUpdateProps({
                id: component.id,
                props: { frequencyHz: Number(e.target.value) },
              })
            }
          />
        </label>
      )}

      {/* Live Sensor Sliders */}
      {component.type === 'potentiometer' && (
        <label
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '5px',
            fontSize: '11.5px',
            color: 'var(--rb-text-secondary)',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span>Dial position</span>
            <strong style={{ color: 'var(--rb-volt-ink)', fontFamily: 'var(--font-mono)' }}>
              {component.props.value} ({((component.props.value / 1023) * 5).toFixed(2)}V)
            </strong>
          </div>
          <input
            type="range"
            className="rb-volt-slider"
            min={0}
            max={1023}
            step={1}
            disabled={!canAdjustSensor}
            value={component.props.value}
            onChange={(e) =>
              onUpdateSensorValue({
                id: component.id,
                type: 'potentiometer',
                value: Number(e.target.value),
              })
            }
          />
        </label>
      )}

      {component.type === 'ldr' && (
        <label
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '5px',
            fontSize: '11.5px',
            color: 'var(--rb-text-secondary)',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span>Room brightness</span>
            <strong style={{ color: 'var(--rb-volt-ink)', fontFamily: 'var(--font-mono)' }}>
              {component.props.rawAdc} / 1023
            </strong>
          </div>
          <input
            type="range"
            className="rb-volt-slider"
            min={0}
            max={1023}
            step={1}
            disabled={!canAdjustSensor}
            value={component.props.rawAdc}
            onChange={(e) =>
              onUpdateSensorValue({
                id: component.id,
                type: 'ldr',
                rawAdc: Number(e.target.value),
              })
            }
          />
        </label>
      )}

      {component.type === 'tmp36' && (
        <label
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '5px',
            fontSize: '11.5px',
            color: 'var(--rb-text-secondary)',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span>Air temperature</span>
            <strong style={{ color: 'var(--rb-volt-ink)', fontFamily: 'var(--font-mono)' }}>
              {component.props.celsius}°C
            </strong>
          </div>
          <input
            type="range"
            className="rb-volt-slider"
            min={-40}
            max={125}
            step={1}
            disabled={!canAdjustSensor}
            value={component.props.celsius}
            onChange={(e) =>
              onUpdateSensorValue({
                id: component.id,
                type: 'tmp36',
                celsius: Number(e.target.value),
              })
            }
          />
        </label>
      )}

      {component.type === 'hcsr04' && (
        <label
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '5px',
            fontSize: '11.5px',
            color: 'var(--rb-text-secondary)',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span>Object distance</span>
            <strong style={{ color: 'var(--rb-volt-ink)', fontFamily: 'var(--font-mono)' }}>
              {component.props.distanceCm} cm
            </strong>
          </div>
          <input
            type="range"
            className="rb-volt-slider"
            min={2}
            max={400}
            step={1}
            disabled={!canAdjustSensor}
            value={component.props.distanceCm}
            onChange={(e) =>
              onUpdateSensorValue({
                id: component.id,
                type: 'hcsr04',
                distanceCm: Number(e.target.value),
              })
            }
          />
        </label>
      )}

      {/* Configurable Multi-Input Logic Gate Selector (3-Input & 4-Input DIP ICs) */}
      {(component.type === 'ic-triple-3in' || component.type === 'ic-dual-4in') && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              fontSize: '11.5px',
              color: 'var(--rb-text-secondary)',
            }}
          >
            <span>Logic gate operation</span>
            <strong style={{ color: 'var(--rb-volt-ink)', fontFamily: 'var(--font-mono)' }}>
              {component.type === 'ic-triple-3in' ? '3-Input' : '4-Input'} {component.props.gateOp}
            </strong>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '5px' }}>
            {(['AND', 'NAND', 'OR', 'NOR'] as const).map((op) => {
              const active = component.props.gateOp === op;
              return (
                <button
                  key={op}
                  type="button"
                  disabled={!editable}
                  onClick={() => onUpdateProps({ id: component.id, props: { gateOp: op } })}
                  style={{
                    height: '28px',
                    borderRadius: '6px',
                    border: active
                      ? '1.5px solid var(--rb-border-olive)'
                      : '1px solid var(--rb-border-strong)',
                    backgroundColor: active ? 'var(--rb-bg-olive)' : 'var(--rb-bg-card)',
                    color: active ? 'var(--rb-volt-ink)' : 'var(--rb-text-secondary)',
                    fontFamily: 'var(--font-mono)',
                    fontSize: '10.5px',
                    fontWeight: 700,
                    opacity: editable ? 1 : 0.45,
                  }}
                >
                  {op}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Rotate & Remove Actions */}
      <div
        style={{
          display: 'flex',
          gap: '8px',
          paddingTop: '8px',
          borderTop: '1px solid var(--rb-border)',
        }}
      >
        <button
          type="button"
          disabled={!editable}
          onClick={() => onUpdateProps({ id: component.id, rotation: nextRotation })}
          title="Spin this part by 90 degrees on the workbench."
          style={{
            flex: 1,
            height: '30px',
            borderRadius: '6px',
            border: '1px solid var(--rb-border-strong)',
            backgroundColor: 'var(--rb-bg-card)',
            color: editable ? 'var(--rb-text-main)' : 'var(--rb-text-muted)',
            fontFamily: 'var(--font-sans)',
            fontSize: '12px',
            fontWeight: 600,
          }}
        >
          Rotate ({component.rotation ?? 0}°)
        </button>

        <button
          type="button"
          disabled={!editable}
          onClick={() => onDelete(component.id)}
          title="Remove this part and its wires from the board."
          style={{
            flex: 1,
            height: '30px',
            borderRadius: '6px',
            border: '1px solid rgba(239, 68, 68, 0.45)',
            backgroundColor: 'var(--rb-coral-soft)',
            color: editable ? 'var(--rb-coral-ink)' : 'var(--rb-text-muted)',
            fontFamily: 'var(--font-sans)',
            fontSize: '12px',
            fontWeight: 700,
          }}
        >
          Remove Part
        </button>
      </div>
    </aside>
  );
};
