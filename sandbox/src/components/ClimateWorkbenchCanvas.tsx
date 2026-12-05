import React, {
  useRef,
  useState,
  useEffect,
  useCallback,
  type MouseEvent,
} from 'react';
import '@wokwi/elements';
import type { CircuitWire } from '../simulator/core/circuitValidator';
import type {
  ClimatePlacedComponent,
  ClimateValidationResult,
} from '../simulator/core/climateCircuitValidator';
import type { LdrState } from '../simulator/peripherals/LdrPeripheral';
import type { Tmp36State } from '../simulator/peripherals/Tmp36Peripheral';
import { WireOverlay, type PinAnchor } from './WireOverlay';

interface WokwiPinInfo {
  name: string;
  x: number;
  y: number;
}

interface WokwiElement extends HTMLElement {
  pinInfo?: WokwiPinInfo[];
}

// ─── Layout Constants ─────────────────────────────────────────────────────────

const UNO_LEFT = 20;
const UNO_TOP = 64;
const UNO_W_PX = 304;
const UNO_H_PX = Math.round((53.34 / 72.58) * UNO_W_PX); // ≈ 223 px

const UNO_VB_X = -4;
const UNO_VB_W = 72.58;
const UNO_VB_H = 53.34;

const LED_W_PX = 40;
const LED_H_PX = 54;

const RES_W_PX = 76;
const RES_H_PX = 20;

const FAN_W_PX = 74;
const FAN_H_PX = 74;

// Photoresistor viewBox: "0 0 174 61.5"
const LDR_W_PX = 136;
const LDR_H_PX = Math.round((61.5 / 174) * LDR_W_PX); // 48 px

// NTC / TMP36 module viewBox: "0 0 135.4 71.782"
const TMP_W_PX = 114;
const TMP_H_PX = Math.round((71.782 / 135.4) * TMP_W_PX); // 60 px

const COMPONENT_SLOTS: Record<string, { x: number; y: number }> = {
  'led-streetlight': { x: 374, y: 38 },
  'res-220': { x: 452, y: 58 },
  'fan-1': { x: 374, y: 132 },
  'ldr-1': { x: 364, y: 244 },
  'tmp36-1': { x: 386, y: 326 },
};

const SNAP_RADIUS = 22;

export interface ClimateWorkbenchCanvasProps {
  placedComponents: ClimatePlacedComponent[];
  wires: CircuitWire[];
  validation: ClimateValidationResult | null;
  onRemoveComponent: (id: string) => void;
  onAddWire: (wire: CircuitWire) => void;
  onRemoveWire: (id: string) => void;
  currentWireColor: string;
  ldrState: LdrState;
  tmpState: Tmp36State;
  d9PwmDuty: number;
  d8FanActive: boolean;
}

function uniqueWireId() {
  return `cwire-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function unoAnchor(pin: WokwiPinInfo): { x: number; y: number } {
  const mmX = pin.x * 0.254;
  const mmY = pin.y * 0.254;
  const canvasX = ((mmX - UNO_VB_X) / UNO_VB_W) * UNO_W_PX + UNO_LEFT;
  const canvasY = (mmY / UNO_VB_H) * UNO_H_PX + UNO_TOP;
  return { x: Math.round(canvasX), y: Math.round(canvasY) };
}

function placedComponentAnchors(comp: ClimatePlacedComponent): PinAnchor[] {
  const slot = COMPONENT_SLOTS[comp.id];
  if (!slot) return [];
  const { x: ox, y: oy } = slot;

  if (comp.type === 'led') {
    const sx = LED_W_PX / 40;
    const sy = LED_H_PX / 54;
    return [
      { componentId: comp.id, pinName: 'A', label: 'STREETLIGHT LED · A (Anode +)', x: ox + 25 * sx, y: oy + 42 * sy },
      { componentId: comp.id, pinName: 'C', label: 'STREETLIGHT LED · C (Cathode -)', x: ox + 15 * sx, y: oy + 42 * sy },
    ];
  }

  if (comp.type === 'resistor') {
    const midY = oy + RES_H_PX / 2;
    return [
      { componentId: comp.id, pinName: '1', label: '220Ω RES · 1', x: ox, y: midY },
      { componentId: comp.id, pinName: '2', label: '220Ω RES · 2', x: ox + RES_W_PX, y: midY },
    ];
  }

  if (comp.type === 'fan') {
    return [
      { componentId: comp.id, pinName: 'IN', label: 'COOLING FAN · IN (Signal)', x: ox + 4, y: oy + 24 },
      { componentId: comp.id, pinName: 'GND', label: 'COOLING FAN · GND (-)', x: ox + 4, y: oy + 50 },
    ];
  }

  if (comp.type === 'ldr') {
    const sx = LDR_W_PX / 174;
    const sy = LDR_H_PX / 61.5;
    return [
      { componentId: comp.id, pinName: 'VCC', label: 'LDR · VCC (5V)', x: Math.round(ox + 172 * sx), y: Math.round(oy + 16 * sy) },
      { componentId: comp.id, pinName: 'GND', label: 'LDR · GND (-)', x: Math.round(ox + 172 * sx), y: Math.round(oy + 26 * sy) },
      { componentId: comp.id, pinName: 'AO', label: 'LDR · AO (Analog Out)', x: Math.round(ox + 172 * sx), y: Math.round(oy + 45.5 * sy) },
    ];
  }

  if (comp.type === 'tmp36') {
    const sx = TMP_W_PX / 135.4;
    const sy = TMP_H_PX / 71.782;
    return [
      { componentId: comp.id, pinName: 'GND', label: 'TMP36 · GND (-)', x: Math.round(ox + 135 * sx), y: Math.round(oy + 26.2 * sy) },
      { componentId: comp.id, pinName: 'VCC', label: 'TMP36 · VCC (5V)', x: Math.round(ox + 135 * sx), y: Math.round(oy + 35.8 * sy) },
      { componentId: comp.id, pinName: 'OUT', label: 'TMP36 · OUT (Analog Vout)', x: Math.round(ox + 135 * sx), y: Math.round(oy + 45.5 * sy) },
    ];
  }

  return [];
}

export const ClimateWorkbenchCanvas: React.FC<ClimateWorkbenchCanvasProps> = ({
  placedComponents,
  wires,
  validation,
  onRemoveComponent,
  onAddWire,
  onRemoveWire,
  currentWireColor,
  ldrState,
  tmpState,
  d9PwmDuty,
  d8FanActive,
}) => {
  const canvasRef = useRef<HTMLDivElement>(null);
  const unoRef = useRef<WokwiElement | null>(null);

  const [pinAnchors, setPinAnchors] = useState<Map<string, PinAnchor>>(new Map());
  const [activeWireFrom, setActiveWireFrom] = useState<PinAnchor | null>(null);
  const [hoveredPin, setHoveredPin] = useState<PinAnchor | null>(null);
  const [mousePos, setMousePos] = useState<{ x: number; y: number } | null>(null);
  const [selectedWireId, setSelectedWireId] = useState<string | null>(null);

  const rebuildAnchors = useCallback(() => {
    const map = new Map<string, PinAnchor>();

    if (unoRef.current?.pinInfo) {
      for (const p of unoRef.current.pinInfo) {
        const { x, y } = unoAnchor(p);
        let label = `UNO · ${p.name}`;
        if (p.name.startsWith('GND')) label = 'UNO · GND';
        else if (p.name === '5V') label = 'UNO · 5V';
        else if (/^\d+$/.test(p.name)) label = `UNO · D${p.name}`;
        map.set(`uno:${p.name}`, { componentId: 'uno', pinName: p.name, x, y, label });
      }
    } else {
      const UNO_STATIC_PINS: WokwiPinInfo[] = [
        { name: 'GND.1', x: 115.5, y: 9 },
        { name: '13', x: 125, y: 9 },
        { name: '12', x: 134.5, y: 9 },
        { name: '11', x: 144, y: 9 },
        { name: '10', x: 153.5, y: 9 },
        { name: '9', x: 163, y: 9 },
        { name: '8', x: 172.5, y: 9 },
        { name: '7', x: 191, y: 9 },
        { name: '6', x: 200.5, y: 9 },
        { name: '5', x: 210, y: 9 },
        { name: '4', x: 219.5, y: 9 },
        { name: '3', x: 229, y: 9 },
        { name: '2', x: 236.5, y: 9 },
        { name: '1', x: 248, y: 9 },
        { name: '0', x: 257.5, y: 9 },
        { name: 'GND.2', x: 169.5, y: 191.5 },
        { name: '5V', x: 160, y: 191.5 },
        { name: 'GND.3', x: 179, y: 191.5 },
        { name: 'A0', x: 198, y: 191.5 },
        { name: 'A1', x: 207.5, y: 191.5 },
        { name: 'A2', x: 217, y: 191.5 },
        { name: 'A3', x: 226.5, y: 191.5 },
        { name: 'A4', x: 236, y: 191.5 },
        { name: 'A5', x: 245.5, y: 191.5 },
      ];
      for (const p of UNO_STATIC_PINS) {
        const { x, y } = unoAnchor(p);
        let label = `UNO · ${p.name}`;
        if (p.name.startsWith('GND')) label = 'UNO · GND';
        else if (p.name === '5V') label = 'UNO · 5V';
        else if (/^\d+$/.test(p.name)) label = `UNO · D${p.name}`;
        map.set(`uno:${p.name}`, { componentId: 'uno', pinName: p.name, x, y, label });
      }
    }

    for (const comp of placedComponents) {
      for (const anchor of placedComponentAnchors(comp)) {
        map.set(`${anchor.componentId}:${anchor.pinName}`, anchor);
      }
    }

    setPinAnchors(map);
  }, [placedComponents]);

  useEffect(() => {
    const timer = setTimeout(rebuildAnchors, 120);
    return () => clearTimeout(timer);
  }, [rebuildAnchors]);

  useEffect(() => {
    if (!canvasRef.current) return;
    const ro = new ResizeObserver(rebuildAnchors);
    ro.observe(canvasRef.current);
    return () => ro.disconnect();
  }, [rebuildAnchors]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setActiveWireFrom(null);
        setMousePos(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const getCanvasPos = useCallback((e: MouseEvent<HTMLDivElement>) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return { x: 0, y: 0 };
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }, []);

  const findNearestPin = useCallback(
    (pos: { x: number; y: number }): PinAnchor | null => {
      let best: PinAnchor | null = null;
      let bestDist = SNAP_RADIUS;
      for (const anchor of pinAnchors.values()) {
        const d = Math.hypot(anchor.x - pos.x, anchor.y - pos.y);
        if (d < bestDist) {
          bestDist = d;
          best = anchor;
        }
      }
      return best;
    },
    [pinAnchors]
  );

  const handleMouseMove = useCallback(
    (e: MouseEvent<HTMLDivElement>) => {
      const pos = getCanvasPos(e);
      setMousePos(pos);
      setHoveredPin(findNearestPin(pos));
    },
    [getCanvasPos, findNearestPin]
  );

  const handleMouseLeave = useCallback(() => {
    setHoveredPin(null);
    setMousePos(null);
  }, []);

  const handleCanvasClick = useCallback(
    (e: MouseEvent<HTMLDivElement>) => {
      e.stopPropagation();
      const pos = getCanvasPos(e);
      const nearPin = findNearestPin(pos);

      if (!nearPin) {
        setActiveWireFrom(null);
        setSelectedWireId(null);
        return;
      }

      if (!activeWireFrom) {
        setActiveWireFrom(nearPin);
        setSelectedWireId(null);
      } else {
        const isSame =
          nearPin.componentId === activeWireFrom.componentId &&
          nearPin.pinName === activeWireFrom.pinName;

        if (!isSame) {
          onAddWire({
            id: uniqueWireId(),
            from: { componentId: activeWireFrom.componentId, pinName: activeWireFrom.pinName },
            to: { componentId: nearPin.componentId, pinName: nearPin.pinName },
            color: currentWireColor,
          });
        }
        setActiveWireFrom(null);
      }
    },
    [activeWireFrom, currentWireColor, findNearestPin, getCanvasPos, onAddWire]
  );

  const streetlightBinding = validation?.streetlight;
  const fanBinding = validation?.fan;
  const ldrBinding = validation?.ldr;
  const tmpBinding = validation?.tmp36;

  // LED glows smoothly when validly wired (or overcurrent) and not reverse-biased
  const streetlightCanLight =
    (streetlightBinding?.status === 'valid' || streetlightBinding?.status === 'overcurrent') &&
    !streetlightBinding.isReversePolarity;
  const effectiveDuty = streetlightCanLight ? d9PwmDuty : 0;
  const effectiveFanSpinning = fanBinding?.status === 'valid' && d8FanActive;

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        backgroundColor: 'var(--bg-panel)',
        border: '1px solid var(--border-subtle)',
        borderRadius: '6px',
        overflow: 'hidden',
        userSelect: 'none',
      }}
    >
      {/* Fault & Warning Banners */}
      {validation && (validation.faults.length > 0 || validation.warnings.length > 0) && (
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          {validation.faults.map((msg, i) => (
            <div
              key={`fault-${i}`}
              style={{
                backgroundColor: 'rgba(239, 68, 68, 0.1)',
                borderBottom: '1px solid rgba(239, 68, 68, 0.4)',
                padding: '6px 14px',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                fontSize: '11px',
                fontFamily: 'var(--font-mono)',
                color: 'var(--crimson-fault)',
              }}
            >
              <span>⚡</span>
              <span>{msg}</span>
            </div>
          ))}
          {validation.warnings.map((msg, i) => (
            <div
              key={`warn-${i}`}
              style={{
                backgroundColor: 'rgba(250, 204, 21, 0.08)',
                borderBottom: '1px solid rgba(250, 204, 21, 0.3)',
                padding: '6px 14px',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                fontSize: '11px',
                fontFamily: 'var(--font-mono)',
                color: 'var(--amber-xp)',
              }}
            >
              <span>⚠</span>
              <span>{msg}</span>
            </div>
          ))}
        </div>
      )}

      {/* Main Interactive Canvas */}
      <div
        ref={canvasRef}
        style={{
          position: 'relative',
          width: '100%',
          minWidth: '540px',
          height: '420px',
          cursor: activeWireFrom ? 'crosshair' : hoveredPin ? 'pointer' : 'default',
          overflow: 'hidden',
        }}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        onClick={handleCanvasClick}
      >
        {/* Subtle Ambient Light Vignette on Canvas */}
        <div
          style={{
            position: 'absolute',
            inset: 0,
            background: `radial-gradient(circle at 430px 268px, rgba(250, 204, 21, ${
              0.015 + (ldrState.lux / 1000) * 0.09
            }), transparent 55%)`,
            pointerEvents: 'none',
            transition: 'background 0.2s ease',
          }}
        />

        {/* Arduino Uno */}
        <div
          style={{
            position: 'absolute',
            left: UNO_LEFT,
            top: UNO_TOP,
            width: UNO_W_PX,
            height: UNO_H_PX,
          }}
        >
          <wokwi-arduino-uno
            ref={(el: WokwiElement | null) => {
              unoRef.current = el;
              if (el) setTimeout(rebuildAnchors, 200);
            }}
            style={{ width: '100%', height: '100%', display: 'block' } as unknown as CSSStyleDeclaration}
          />
        </div>

        {/* Placed Components */}
        {placedComponents.map((comp) => {
          const slot = COMPONENT_SLOTS[comp.id];
          if (!slot) return null;

          if (comp.type === 'led') {
            const hasOvercurrent = streetlightBinding?.status === 'overcurrent';
            const isLit = effectiveDuty > 0.005;
            return (
              <div
                key={comp.id}
                style={{
                  position: 'absolute',
                  left: slot.x,
                  top: slot.y,
                  width: LED_W_PX,
                  height: LED_H_PX,
                }}
                title={`Streetlight PWM LED — ${streetlightBinding?.status ?? 'disconnected'}`}
              >
                {/* Smooth PWM radial glow halo */}
                {effectiveDuty > 0.01 && (
                  <div
                    style={{
                      position: 'absolute',
                      left: -16,
                      top: -14,
                      width: LED_W_PX + 32,
                      height: LED_W_PX + 32,
                      borderRadius: '50%',
                      background: `radial-gradient(circle, rgba(250, 204, 21, ${
                        0.15 + effectiveDuty * 0.65
                      }) 0%, rgba(250, 204, 21, 0) 70%)`,
                      pointerEvents: 'none',
                    }}
                  />
                )}
                <wokwi-led
                  color="yellow"
                  ref={(el: any) => {
                    if (el) {
                      el.value = isLit;
                      el.brightness = isLit ? Math.max(0.12, effectiveDuty) : 0;
                    }
                  }}
                  style={{ width: '100%', height: '100%', display: 'block' } as unknown as CSSStyleDeclaration}
                />
                <div
                  style={{
                    position: 'absolute',
                    top: -18,
                    left: -10,
                    whiteSpace: 'nowrap',
                    fontSize: '9px',
                    fontFamily: 'var(--font-mono)',
                    fontWeight: 700,
                    color: effectiveDuty > 0.01 ? 'var(--amber-xp)' : 'var(--text-muted)',
                    pointerEvents: 'none',
                  }}
                >
                  STREETLIGHT {Math.round(effectiveDuty * 100)}%
                </div>
                {hasOvercurrent && <FaultDot color="var(--amber-xp)" textColor="#080a08" />}
                <RemoveBtn onClick={() => onRemoveComponent(comp.id)} />
              </div>
            );
          }

          if (comp.type === 'resistor') {
            return (
              <div
                key={comp.id}
                style={{
                  position: 'absolute',
                  left: slot.x,
                  top: slot.y,
                  width: RES_W_PX,
                  height: RES_H_PX,
                  display: 'flex',
                  alignItems: 'center',
                }}
                title="220Ω Current-Limiting Resistor"
              >
                <wokwi-resistor
                  value="220"
                  style={{ width: '100%', height: '100%', display: 'block' } as unknown as CSSStyleDeclaration}
                />
                <div
                  style={{
                    position: 'absolute',
                    bottom: -14,
                    left: 18,
                    fontSize: '9px',
                    fontFamily: 'var(--font-mono)',
                    color: 'var(--text-muted)',
                    pointerEvents: 'none',
                  }}
                >
                  220Ω
                </div>
                <RemoveBtn onClick={() => onRemoveComponent(comp.id)} />
              </div>
            );
          }

          if (comp.type === 'fan') {
            const isMissingGnd = fanBinding?.status === 'missing_gnd';
            return (
              <div
                key={comp.id}
                style={{
                  position: 'absolute',
                  left: slot.x,
                  top: slot.y,
                  width: FAN_W_PX,
                  height: FAN_H_PX,
                }}
                title={`Cooling Fan Actuator (D8) — ${fanBinding?.status ?? 'disconnected'}`}
              >
                <div
                  style={{
                    width: '100%',
                    height: '100%',
                    backgroundColor: '#0e1510',
                    border: `1.5px solid ${
                      effectiveFanSpinning ? 'var(--cyan-telemetry)' : 'var(--border-active)'
                    }`,
                    borderRadius: '8px',
                    boxShadow: effectiveFanSpinning
                      ? '0 0 18px rgba(56, 189, 248, 0.35)'
                      : 'none',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    position: 'relative',
                    transition: 'border-color 0.2s ease, box-shadow 0.2s ease',
                  }}
                >
                  {/* Pin stubs on left edge: IN & GND */}
                  <div
                    style={{
                      position: 'absolute',
                      left: -3,
                      top: 20,
                      width: 8,
                      height: 8,
                      borderRadius: '50%',
                      backgroundColor: '#38bdf8',
                      border: '1px solid #080a08',
                    }}
                  />
                  <div
                    style={{
                      position: 'absolute',
                      left: -3,
                      top: 46,
                      width: 8,
                      height: 8,
                      borderRadius: '50%',
                      backgroundColor: '#64748b',
                      border: '1px solid #080a08',
                    }}
                  />

                  {/* Animated Turbine Rotor SVG */}
                  <svg width="56" height="56" viewBox="0 0 64 64">
                    <circle
                      cx="32"
                      cy="32"
                      r="27"
                      fill="#090e0a"
                      stroke={effectiveFanSpinning ? '#38bdf8' : '#2a3927'}
                      strokeWidth="2"
                    />
                    <g className={effectiveFanSpinning ? 'robosa-fan-blades-active' : undefined}>
                      {[0, 72, 144, 216, 288].map((deg) => (
                        <path
                          key={deg}
                          d="M32 32 C35 20, 44 13, 50 18 C52 24, 43 31, 32 32 Z"
                          fill={effectiveFanSpinning ? '#38bdf8' : '#4a5c47'}
                          opacity={effectiveFanSpinning ? 0.9 : 0.75}
                          transform={`rotate(${deg} 32 32)`}
                        />
                      ))}
                      <circle cx="32" cy="32" r="7" fill="#182216" stroke="#c6ff00" strokeWidth="1.5" />
                    </g>
                  </svg>
                </div>
                <div
                  style={{
                    position: 'absolute',
                    left: FAN_W_PX + 8,
                    top: 18,
                    whiteSpace: 'nowrap',
                    fontSize: '9px',
                    fontFamily: 'var(--font-mono)',
                    lineHeight: '1.5',
                    pointerEvents: 'none',
                  }}
                >
                  <div style={{ fontWeight: 800, color: effectiveFanSpinning ? 'var(--cyan-telemetry)' : 'var(--text-primary)' }}>
                    COOLING FAN
                  </div>
                  <div style={{ color: effectiveFanSpinning ? 'var(--volt-lime)' : 'var(--text-muted)' }}>
                    {effectiveFanSpinning ? '● HIGH (SPINNING)' : '○ LOW (IDLE)'}
                  </div>
                  <div style={{ color: 'var(--text-dim)', fontSize: '8px' }}>
                    {fanBinding?.boundPin ? `PIN ${fanBinding.boundPin}` : 'UNWIRED'}
                  </div>
                </div>
                {isMissingGnd && <FaultDot color="var(--crimson-fault)" textColor="#fff" />}
                <RemoveBtn onClick={() => onRemoveComponent(comp.id)} />
              </div>
            );
          }

          if (comp.type === 'ldr') {
            const hasFault = ldrBinding?.status === 'missing_power';
            return (
              <div
                key={comp.id}
                style={{
                  position: 'absolute',
                  left: slot.x,
                  top: slot.y,
                  width: LDR_W_PX,
                  height: LDR_H_PX,
                }}
                title={`LDR Photoresistor Module — ${ldrBinding?.status ?? 'disconnected'}`}
              >
                <wokwi-photoresistor-sensor
                  style={{ width: '100%', height: '100%', display: 'block' } as unknown as CSSStyleDeclaration}
                />
                <div
                  style={{
                    position: 'absolute',
                    top: -15,
                    left: 0,
                    whiteSpace: 'nowrap',
                    fontSize: '9px',
                    fontFamily: 'var(--font-mono)',
                    fontWeight: 700,
                    color: ldrBinding?.status === 'valid' ? 'var(--volt-lime)' : 'var(--text-muted)',
                    pointerEvents: 'none',
                  }}
                >
                  LDR · {ldrState.lux} lx · {ldrState.voltage.toFixed(2)}V
                  {ldrBinding?.boundPin ? ` → ${ldrBinding.boundPin}` : ''}
                </div>
                {hasFault && <FaultDot color="var(--crimson-fault)" textColor="#fff" />}
                <RemoveBtn onClick={() => onRemoveComponent(comp.id)} />
              </div>
            );
          }

          if (comp.type === 'tmp36') {
            const hasFault = tmpBinding?.status === 'missing_power';
            return (
              <div
                key={comp.id}
                style={{
                  position: 'absolute',
                  left: slot.x,
                  top: slot.y,
                  width: TMP_W_PX,
                  height: TMP_H_PX,
                }}
                title={`TMP36 Analog Temperature Sensor — ${tmpBinding?.status ?? 'disconnected'}`}
              >
                <wokwi-ntc-temperature-sensor
                  style={{ width: '100%', height: '100%', display: 'block' } as unknown as CSSStyleDeclaration}
                />
                {/* Crisp TMP36 silkscreen badge */}
                <div
                  style={{
                    position: 'absolute',
                    left: 44,
                    top: 19,
                    backgroundColor: '#0c1510',
                    border: '1px solid var(--cyan-telemetry)',
                    borderRadius: '3px',
                    padding: '1px 4px',
                    fontSize: '8px',
                    fontFamily: 'var(--font-mono)',
                    fontWeight: 800,
                    color: 'var(--cyan-telemetry)',
                    pointerEvents: 'none',
                  }}
                >
                  TMP36
                </div>
                <div
                  style={{
                    position: 'absolute',
                    bottom: -15,
                    left: 0,
                    whiteSpace: 'nowrap',
                    fontSize: '9px',
                    fontFamily: 'var(--font-mono)',
                    fontWeight: 700,
                    color: tmpBinding?.status === 'valid' ? 'var(--cyan-telemetry)' : 'var(--text-muted)',
                    pointerEvents: 'none',
                  }}
                >
                  TMP36 · {tmpState.tempC.toFixed(1)}°C · {tmpState.voltage.toFixed(2)}V
                  {tmpBinding?.boundPin ? ` → ${tmpBinding.boundPin}` : ''}
                </div>
                {hasFault && <FaultDot color="var(--crimson-fault)" textColor="#fff" />}
                <RemoveBtn onClick={() => onRemoveComponent(comp.id)} />
              </div>
            );
          }

          return null;
        })}

        {/* Magnetic Pin Snap Ring & Tooltip */}
        {hoveredPin && mousePos && (
          <>
            <svg
              style={{
                position: 'absolute',
                top: 0,
                left: 0,
                width: '100%',
                height: '100%',
                pointerEvents: 'none',
                zIndex: 15,
                overflow: 'visible',
              }}
            >
              <circle
                cx={hoveredPin.x}
                cy={hoveredPin.y}
                r={9}
                fill="none"
                stroke={activeWireFrom ? '#38bdf8' : '#c6ff00'}
                strokeWidth={2}
                opacity={0.9}
                style={{ filter: 'drop-shadow(0 0 5px #c6ff00)' }}
              />
              <circle
                cx={hoveredPin.x}
                cy={hoveredPin.y}
                r={3}
                fill={activeWireFrom ? '#38bdf8' : '#c6ff00'}
                opacity={0.9}
              />
            </svg>

            <div
              style={{
                position: 'absolute',
                left: Math.min(hoveredPin.x + 14, 370),
                top: Math.max(hoveredPin.y - 16, 6),
                backgroundColor: '#0d1409',
                border: '1px solid var(--border-active)',
                borderRadius: '4px',
                padding: '3px 8px',
                fontSize: '10px',
                fontFamily: 'var(--font-mono)',
                fontWeight: 700,
                color: 'var(--volt-lime)',
                whiteSpace: 'nowrap',
                pointerEvents: 'none',
                zIndex: 30,
              }}
            >
              {hoveredPin.label}
            </div>
          </>
        )}

        {/* Active Wire Origin Dot */}
        {activeWireFrom && (
          <svg
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              width: '100%',
              height: '100%',
              pointerEvents: 'none',
              zIndex: 14,
              overflow: 'visible',
            }}
          >
            <circle
              cx={activeWireFrom.x}
              cy={activeWireFrom.y}
              r={6}
              fill={currentWireColor}
              opacity={0.85}
            />
          </svg>
        )}

        {/* SVG Jumper Wire Overlay */}
        <WireOverlay
          wires={wires}
          pins={pinAnchors}
          activeWireFrom={activeWireFrom}
          mousePos={mousePos}
          selectedWireId={selectedWireId}
          onSelectWire={setSelectedWireId}
          onDeleteWire={onRemoveWire}
          currentWireColor={currentWireColor}
        />

        {/* Empty State Hint */}
        {placedComponents.length === 0 && (
          <div
            style={{
              position: 'absolute',
              right: 22,
              top: '50%',
              transform: 'translateY(-50%)',
              textAlign: 'center',
              pointerEvents: 'none',
            }}
          >
            <div
              style={{
                fontSize: '11px',
                fontFamily: 'var(--font-mono)',
                color: 'var(--text-dim)',
                lineHeight: '1.7',
              }}
            >
              Add sensors &amp; actuators from
              <br />
              the Mission Kit tray above,
              <br />
              or click ⚡ Quick Demo.
            </div>
          </div>
        )}

        {/* Active Wire Status Toast */}
        {activeWireFrom && (
          <div
            style={{
              position: 'absolute',
              bottom: 10,
              left: '50%',
              transform: 'translateX(-50%)',
              backgroundColor: 'rgba(56, 189, 248, 0.15)',
              border: '1px solid var(--cyan-telemetry)',
              borderRadius: '4px',
              padding: '4px 12px',
              fontSize: '10px',
              fontFamily: 'var(--font-mono)',
              color: 'var(--cyan-telemetry)',
              pointerEvents: 'none',
              zIndex: 25,
              whiteSpace: 'nowrap',
            }}
          >
            Wiring from <strong>{activeWireFrom.label}</strong> — click target pin or Esc to cancel
          </div>
        )}
      </div>
    </div>
  );
};

const FaultDot: React.FC<{ color: string; textColor: string }> = ({ color, textColor }) => (
  <div
    style={{
      position: 'absolute',
      top: -8,
      right: -8,
      backgroundColor: color,
      color: textColor,
      borderRadius: '50%',
      width: 16,
      height: 16,
      fontSize: 10,
      fontWeight: 900,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      pointerEvents: 'none',
      zIndex: 20,
    }}
  >
    !
  </div>
);

const RemoveBtn: React.FC<{ onClick: () => void }> = ({ onClick }) => (
  <button
    onClick={(e) => {
      e.stopPropagation();
      onClick();
    }}
    title="Remove component"
    style={{
      position: 'absolute',
      top: -8,
      left: -8,
      width: 16,
      height: 16,
      borderRadius: '50%',
      backgroundColor: '#ef4444',
      color: '#fff',
      border: 'none',
      fontSize: 10,
      fontWeight: 900,
      cursor: 'pointer',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 20,
      padding: 0,
      lineHeight: 1,
    }}
  >
    ×
  </button>
);
