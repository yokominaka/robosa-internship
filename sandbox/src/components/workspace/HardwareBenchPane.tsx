import React, { useRef, useState } from 'react';
import type { CircuitNetlist } from '../../simulator/core/types';
import { expectedEchoUsForDistance } from '../../simulator/peripherals/HcSr04Peripheral';
import {
  BreadboardCanvas,
  type LabSimulationId,
  type LiveHardwareSnapshot,
} from '../canvas/BreadboardCanvas';

export interface HardwareBenchPaneProps {
  simulationId: LabSimulationId;
  netlist: CircuitNetlist;
  snapshot: LiveHardwareSnapshot;
  // Sim 1
  onButtonPress: () => void;
  onButtonRelease: () => void;
  onButtonPulse: () => void;
  // Sim 2
  onLuxChange: (lux: number) => void;
  onTempChange: (tempC: number) => void;
  // Sim 3
  onDistanceChange: (cm: number) => void;
}

export const HardwareBenchPane: React.FC<HardwareBenchPaneProps> = ({
  simulationId,
  netlist,
  snapshot,
  onButtonPress,
  onButtonRelease,
  onButtonPulse,
  onLuxChange,
  onTempChange,
  onDistanceChange,
}) => {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [draggingObstacle, setDraggingObstacle] = useState(false);
  const [buzzerMuted, setBuzzerMuted] = useState(false);

  const updateDistanceFromPointer = (clientX: number) => {
    const el = trackRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const usableStart = rect.left + 44;
    const usableWidth = Math.max(40, rect.width - 68);
    const ratio = Math.min(1, Math.max(0, (clientX - usableStart) / usableWidth));
    const cm = Math.round(2 + ratio * (450 - 2));
    onDistanceChange(cm);
  };

  // Derive Sim 1 traffic phase from actual GPIO pins
  const d11 = Boolean(snapshot.digitalPins.D11);
  const d12 = Boolean(snapshot.digitalPins.D12);
  const d13 = Boolean(snapshot.digitalPins.D13);
  const sim1Phase: 'IDLE_GREEN' | 'YELLOW_TRANSITION' | 'PEDESTRIAN_WALK_RED' | 'STANDBY' = d13
    ? 'PEDESTRIAN_WALK_RED'
    : d12
    ? 'YELLOW_TRANSITION'
    : d11
    ? 'IDLE_GREEN'
    : 'STANDBY';

  // Derive Sim 3 zone from actual GPIO pins / distance
  const s3Zone = snapshot.outOfRange
    ? { label: 'OUT OF RANGE', color: '#94A3B8', bg: 'rgba(148, 163, 184, 0.12)' }
    : snapshot.digitalPins.D3
    ? { label: 'DANGER (< 15 cm)', color: '#F43F5E', bg: 'rgba(244, 63, 94, 0.16)' }
    : snapshot.digitalPins.D4
    ? { label: 'CAUTION (15–50 cm)', color: '#F59E0B', bg: 'rgba(245, 158, 11, 0.16)' }
    : snapshot.digitalPins.D5
    ? { label: 'SAFE (> 50 cm)', color: '#10B981', bg: 'rgba(16, 185, 129, 0.16)' }
    : { label: 'STANDBY', color: '#64748B', bg: 'rgba(100, 116, 139, 0.12)' };

  const obstaclePercent = ((snapshot.distanceCm - 2) / (450 - 2)) * 100;
  const displayEchoUs = snapshot.outOfRange
    ? 0
    : snapshot.lastEchoUs > 0
    ? snapshot.lastEchoUs
    : expectedEchoUsForDistance(snapshot.distanceCm);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', minWidth: 0 }}>
      {/* Interactive Wokwi Breadboard Canvas */}
      <BreadboardCanvas
        simulationId={simulationId}
        netlist={netlist}
        snapshot={snapshot}
        buzzerMuted={buzzerMuted}
        onButtonPress={onButtonPress}
        onButtonRelease={onButtonRelease}
      />

      {/* Simulation-Specific Physical Environment Controls */}
      <div
        style={{
          backgroundColor: '#111827',
          border: '1px solid #1F2937',
          borderRadius: '10px',
          padding: '12px 14px',
        }}
      >
        {/* ── SIMULATION 1 CONTROLS ── */}
        {simulationId === 'sim1' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px' }}>
              <div>
                <div style={{ fontFamily: 'var(--font-mono)', fontSize: '10px', fontWeight: 700, color: '#06B6D4', letterSpacing: '0.06em' }}>
                  PEDESTRIAN CROSSWALK INPUT (D2 · INPUT_PULLUP)
                </div>
                <div style={{ fontSize: '12px', color: '#94A3B8', marginTop: '2px' }}>
                  Click the physical blue button on the board or trigger it here to pull D2 LOW.
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <button
                  onMouseDown={onButtonPress}
                  onMouseUp={onButtonRelease}
                  onMouseLeave={() => {
                    if (snapshot.buttonPressed) onButtonRelease();
                  }}
                  onTouchStart={onButtonPress}
                  onTouchEnd={onButtonRelease}
                  style={{
                    padding: '8px 16px',
                    borderRadius: '6px',
                    border: `1px solid ${snapshot.buttonPressed ? '#06B6D4' : '#334155'}`,
                    backgroundColor: snapshot.buttonPressed ? '#06B6D4' : '#1E293B',
                    color: snapshot.buttonPressed ? '#04131C' : '#F1F5F9',
                    fontFamily: 'var(--font-mono)',
                    fontSize: '11.5px',
                    fontWeight: 800,
                    cursor: 'pointer',
                    userSelect: 'none',
                  }}
                >
                  {snapshot.buttonPressed ? '● D2 PULLED LOW' : 'Press & Hold Button (D2)'}
                </button>
                <button
                  onClick={onButtonPulse}
                  style={{
                    padding: '8px 12px',
                    borderRadius: '6px',
                    border: '1px solid rgba(16, 185, 129, 0.4)',
                    backgroundColor: 'rgba(16, 185, 129, 0.12)',
                    color: '#6EE7B7',
                    fontFamily: 'var(--font-mono)',
                    fontSize: '11px',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  Pulse (300ms)
                </button>
              </div>
            </div>

            {/* Live Traffic Phase Indicator */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px' }}>
              {(
                [
                  { id: 'IDLE_GREEN', label: 'IDLE_GREEN (D11)', color: '#10B981' },
                  { id: 'YELLOW_TRANSITION', label: 'YELLOW_TRANSITION (D12)', color: '#F59E0B' },
                  { id: 'PEDESTRIAN_WALK_RED', label: 'PEDESTRIAN_WALK_RED (D13)', color: '#F43F5E' },
                ] as const
              ).map((phase) => {
                const active = sim1Phase === phase.id;
                return (
                  <div
                    key={phase.id}
                    style={{
                      padding: '7px 10px',
                      borderRadius: '6px',
                      backgroundColor: active ? `${phase.color}1F` : '#0B0F17',
                      border: `1px solid ${active ? phase.color : '#1F2937'}`,
                      display: 'flex',
                      alignItems: 'center',
                      gap: '7px',
                      fontFamily: 'var(--font-mono)',
                      fontSize: '10.5px',
                      fontWeight: active ? 800 : 500,
                      color: active ? phase.color : '#64748B',
                    }}
                  >
                    <span
                      style={{
                        width: '7px',
                        height: '7px',
                        borderRadius: '50%',
                        backgroundColor: active ? phase.color : '#334155',
                        boxShadow: active ? `0 0 8px ${phase.color}` : 'none',
                      }}
                    />
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {phase.label}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ── SIMULATION 2 CONTROLS ── */}
        {simulationId === 'sim2' && (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
            {/* Ambient Light Control */}
            <div
              style={{
                backgroundColor: '#0B0F17',
                border: '1px solid #1F2937',
                borderRadius: '8px',
                padding: '10px 12px',
                display: 'flex',
                flexDirection: 'column',
                gap: '7px',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: '10.5px', fontWeight: 700, color: '#10B981' }}>
                  AMBIENT LIGHT (A0 / LDR)
                </span>
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: '12px', fontWeight: 800, color: '#F8FAFC' }}>
                  {snapshot.ldrLux} lux
                </span>
              </div>

              <input
                type="range"
                className="robosa-lab-slider"
                min={1}
                max={1000}
                step={1}
                value={snapshot.ldrLux}
                onChange={(e) => onLuxChange(Number(e.target.value))}
              />

              <div style={{ display: 'flex', justifyContent: 'space-between', fontFamily: 'var(--font-mono)', fontSize: '10px', color: '#94A3B8' }}>
                <span>R_LDR: <strong style={{ color: '#E2E8F0' }}>{Math.round(snapshot.ldrOhms)} Ω</strong></span>
                <span>A0: <strong style={{ color: '#10B981' }}>{(snapshot.analogVoltages.A0 ?? 0).toFixed(2)} V</strong></span>
                <span>D9: <strong style={{ color: '#F59E0B' }}>{Math.round(snapshot.d9PwmDuty * 100)}%</strong></span>
              </div>

              <div style={{ display: 'flex', gap: '5px' }}>
                {[
                  { label: 'Night 15 lux', val: 15 },
                  { label: 'Overcast 250 lux', val: 250 },
                  { label: 'Daylight 850 lux', val: 850 },
                ].map((preset) => (
                  <button
                    key={preset.label}
                    onClick={() => onLuxChange(preset.val)}
                    style={{
                      flex: 1,
                      padding: '4px 5px',
                      borderRadius: '4px',
                      border: '1px solid #1F2937',
                      backgroundColor: '#111827',
                      color: '#CBD5E1',
                      fontFamily: 'var(--font-mono)',
                      fontSize: '9.5px',
                      cursor: 'pointer',
                    }}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Temperature Control */}
            <div
              style={{
                backgroundColor: '#0B0F17',
                border: '1px solid #1F2937',
                borderRadius: '8px',
                padding: '10px 12px',
                display: 'flex',
                flexDirection: 'column',
                gap: '7px',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: '10.5px', fontWeight: 700, color: '#06B6D4' }}>
                  TEMPERATURE (A1 / TMP36)
                </span>
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: '12px', fontWeight: 800, color: '#F8FAFC' }}>
                  {snapshot.tmp36TempC.toFixed(1)} °C
                </span>
              </div>

              <input
                type="range"
                className="robosa-lab-slider robosa-lab-slider-cyan"
                min={-10}
                max={60}
                step={0.5}
                value={snapshot.tmp36TempC}
                onChange={(e) => onTempChange(Number(e.target.value))}
              />

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontFamily: 'var(--font-mono)', fontSize: '10px', color: '#94A3B8' }}>
                <span>A1: <strong style={{ color: '#A855F7' }}>{(snapshot.analogVoltages.A1 ?? 0).toFixed(2)} V</strong></span>
                <span
                  style={{
                    padding: '1px 6px',
                    borderRadius: '4px',
                    backgroundColor: snapshot.digitalPins.D8 ? 'rgba(6, 182, 212, 0.16)' : '#111827',
                    border: `1px solid ${snapshot.digitalPins.D8 ? '#06B6D4' : '#1F2937'}`,
                    color: snapshot.digitalPins.D8 ? '#67E8F9' : '#64748B',
                    fontWeight: 700,
                  }}
                >
                  D8 FAN: {snapshot.digitalPins.D8 ? 'ACTIVE' : 'STANDBY'}
                </span>
              </div>

              <div style={{ display: 'flex', gap: '5px' }}>
                {[
                  { label: 'Cool 20°C', val: 20 },
                  { label: 'Threshold 30°C', val: 30 },
                  { label: 'Hot 38°C', val: 38 },
                ].map((preset) => (
                  <button
                    key={preset.label}
                    onClick={() => onTempChange(preset.val)}
                    style={{
                      flex: 1,
                      padding: '4px 5px',
                      borderRadius: '4px',
                      border: '1px solid #1F2937',
                      backgroundColor: '#111827',
                      color: '#CBD5E1',
                      fontFamily: 'var(--font-mono)',
                      fontSize: '9.5px',
                      cursor: 'pointer',
                    }}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ── SIMULATION 3 CONTROLS: INTERACTIVE OBSTACLE RANGEFINDER TRACK ── */}
        {simulationId === 'sim3' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
              <div>
                <div style={{ fontFamily: 'var(--font-mono)', fontSize: '10.5px', fontWeight: 700, color: '#06B6D4', letterSpacing: '0.05em' }}>
                  ULTRASONIC OBSTACLE RANGEFINDER TRACK (2 cm – 450 cm)
                </div>
                <div style={{ fontFamily: 'var(--font-mono)', fontSize: '11px', color: '#94A3B8', marginTop: '2px' }}>
                  Distance: <strong style={{ color: '#F8FAFC' }}>{snapshot.distanceCm} cm</strong> · ECHO Pulse:{' '}
                  <strong style={{ color: '#A855F7' }}>
                    {snapshot.outOfRange ? 'TIMEOUT (0 µs)' : `${displayEchoUs.toFixed(0)} µs`}
                  </strong>
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <button
                  onClick={() => setBuzzerMuted((m) => !m)}
                  title={buzzerMuted ? 'Unmute Piezo Buzzer Audio' : 'Mute Piezo Buzzer Audio'}
                  style={{
                    padding: '4px 9px',
                    borderRadius: '999px',
                    backgroundColor: buzzerMuted ? '#1E293B' : 'rgba(249, 115, 22, 0.14)',
                    border: `1px solid ${buzzerMuted ? '#334155' : '#F97316'}`,
                    color: buzzerMuted ? '#94A3B8' : '#FDBA74',
                    fontFamily: 'var(--font-mono)',
                    fontSize: '10px',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  {buzzerMuted ? '🔇 Muted' : '🔊 Buzzer Audio ON'}
                </button>
                <div
                  style={{
                    padding: '4px 10px',
                    borderRadius: '999px',
                    backgroundColor: s3Zone.bg,
                    border: `1px solid ${s3Zone.color}`,
                    color: s3Zone.color,
                    fontFamily: 'var(--font-mono)',
                    fontSize: '10.5px',
                    fontWeight: 800,
                  }}
                >
                  {s3Zone.label}
                </div>
              </div>
            </div>

            {/* Draggable Rangefinder Acoustic Track */}
            <div
              ref={trackRef}
              onPointerDown={(e) => {
                setDraggingObstacle(true);
                e.currentTarget.setPointerCapture(e.pointerId);
                updateDistanceFromPointer(e.clientX);
              }}
              onPointerMove={(e) => {
                if (draggingObstacle) updateDistanceFromPointer(e.clientX);
              }}
              onPointerUp={() => setDraggingObstacle(false)}
              onPointerCancel={() => setDraggingObstacle(false)}
              style={{
                position: 'relative',
                height: '62px',
                backgroundColor: '#0B0F17',
                border: '1px solid #1F2937',
                borderRadius: '8px',
                cursor: draggingObstacle ? 'grabbing' : 'ew-resize',
                overflow: 'hidden',
                userSelect: 'none',
                touchAction: 'none',
              }}
            >
              {/* Zone bands background */}
              <div
                style={{
                  position: 'absolute',
                  left: '44px',
                  right: '24px',
                  top: 0,
                  bottom: 0,
                  display: 'flex',
                  opacity: 0.14,
                  pointerEvents: 'none',
                }}
              >
                <div style={{ width: `${((15 - 2) / 448) * 100}%`, backgroundColor: '#F43F5E' }} />
                <div style={{ width: `${((50 - 15) / 448) * 100}%`, backgroundColor: '#F59E0B' }} />
                <div style={{ width: `${((400 - 50) / 448) * 100}%`, backgroundColor: '#10B981' }} />
                <div style={{ flex: 1, backgroundColor: '#64748B' }} />
              </div>

              {/* HC-SR04 Emitter Block on Left */}
              <div
                style={{
                  position: 'absolute',
                  left: '8px',
                  top: '10px',
                  bottom: '10px',
                  width: '32px',
                  backgroundColor: '#1E293B',
                  border: '1px solid #06B6D4',
                  borderRadius: '5px',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'space-around',
                  pointerEvents: 'none',
                }}
              >
                <div style={{ width: '11px', height: '11px', borderRadius: '50%', border: '1.5px solid #94A3B8', backgroundColor: '#0F172A' }} />
                <div style={{ width: '11px', height: '11px', borderRadius: '50%', border: '1.5px solid #94A3B8', backgroundColor: '#0F172A' }} />
              </div>

              {/* Animated Ultrasonic Pulse Waves */}
              {snapshot.isRunning && (
                <div
                  style={{
                    position: 'absolute',
                    left: '42px',
                    width: `calc((100% - 68px) * ${obstaclePercent / 100})`,
                    top: 0,
                    bottom: 0,
                    overflow: 'hidden',
                    pointerEvents: 'none',
                  }}
                >
                  <div className="robosa-sonar-wave" style={{ animationDelay: '0s' }} />
                  <div className="robosa-sonar-wave" style={{ animationDelay: '0.45s' }} />
                  <div className="robosa-sonar-wave" style={{ animationDelay: '0.9s' }} />
                </div>
              )}

              {/* Distance Ruler Ticks */}
              <div
                style={{
                  position: 'absolute',
                  left: '44px',
                  right: '24px',
                  bottom: '4px',
                  display: 'flex',
                  justifyContent: 'space-between',
                  fontFamily: 'var(--font-mono)',
                  fontSize: '9px',
                  color: '#475569',
                  pointerEvents: 'none',
                }}
              >
                <span>2 cm</span>
                <span>150 cm</span>
                <span>300 cm</span>
                <span>400 cm (MAX)</span>
                <span>450 cm</span>
              </div>

              {/* Draggable Obstacle Block */}
              <div
                style={{
                  position: 'absolute',
                  left: `calc(44px + (100% - 68px) * ${obstaclePercent / 100} - 14px)`,
                  top: '8px',
                  bottom: '16px',
                  width: '28px',
                  backgroundColor: s3Zone.color,
                  border: '2px solid #F8FAFC',
                  borderRadius: '5px',
                  boxShadow: `0 0 12px ${s3Zone.color}88`,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#0B0F17',
                  fontFamily: 'var(--font-mono)',
                  fontSize: '10px',
                  fontWeight: 900,
                  pointerEvents: 'none',
                }}
              >
                ║
              </div>
            </div>

            {/* Quick Distance Presets */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '6px' }}>
              {[
                { label: '10 cm Danger', val: 10, color: '#F43F5E' },
                { label: '30 cm Caution', val: 30, color: '#F59E0B' },
                { label: '80 cm Safe', val: 80, color: '#10B981' },
                { label: '420 cm Out of Range', val: 420, color: '#94A3B8' },
              ].map((preset) => (
                <button
                  key={preset.label}
                  onClick={() => onDistanceChange(preset.val)}
                  style={{
                    padding: '5px 8px',
                    borderRadius: '5px',
                    border: `1px solid ${preset.color}55`,
                    backgroundColor: '#0B0F17',
                    color: preset.color,
                    fontFamily: 'var(--font-mono)',
                    fontSize: '10px',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
