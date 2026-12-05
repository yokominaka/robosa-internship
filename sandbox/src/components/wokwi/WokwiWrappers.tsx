import React, { useEffect, useRef } from 'react';
import '@wokwi/elements';
import type {
  ArduinoUnoElement,
  LEDElement,
  PushbuttonElement,
  BuzzerElement,
} from '@wokwi/elements';

// ─── Arduino Uno Wrapper ──────────────────────────────────────────────────────

export interface WokwiArduinoUnoProps {
  ledPower?: boolean;
  led13?: boolean;
  ledTX?: boolean;
  ledRX?: boolean;
  style?: React.CSSProperties;
}

export const WokwiArduinoUno: React.FC<WokwiArduinoUnoProps> = ({
  ledPower = true,
  led13 = false,
  ledTX = false,
  ledRX = false,
  style,
}) => {
  const ref = useRef<ArduinoUnoElement | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.ledPower = ledPower;
    el.led13 = led13;
    el.ledTX = ledTX;
    el.ledRX = ledRX;
  }, [ledPower, led13, ledTX, ledRX]);

  return (
    <div style={{ display: 'inline-block', ...style }}>
      <wokwi-arduino-uno ref={ref} />
    </div>
  );
};

// ─── LED Wrapper ──────────────────────────────────────────────────────────────

export interface WokwiLedProps {
  color?: 'red' | 'yellow' | 'green' | 'blue' | 'white' | 'orange' | string;
  value?: boolean;
  brightness?: number;
  label?: string;
  flip?: boolean;
  style?: React.CSSProperties;
}

export const WokwiLed: React.FC<WokwiLedProps> = ({
  color = 'red',
  value = false,
  brightness = 1,
  label = '',
  flip = false,
  style,
}) => {
  const ref = useRef<LEDElement | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.color = color;
    el.value = value;
    el.brightness = value ? Math.min(1, Math.max(0.08, brightness)) : 0;
    el.label = label;
    el.flip = flip;
  }, [color, value, brightness, label, flip]);

  return (
    <div style={{ display: 'inline-block', ...style }}>
      <wokwi-led ref={ref} color={color} />
    </div>
  );
};

// ─── Pushbutton Wrapper (Custom Events: button-press / button-release) ────────

export interface WokwiPushbuttonProps {
  color?: string;
  pressed?: boolean;
  label?: string;
  onPress?: () => void;
  onRelease?: () => void;
  style?: React.CSSProperties;
}

export const WokwiPushbutton: React.FC<WokwiPushbuttonProps> = ({
  color = '#06B6D4',
  pressed,
  label = '',
  onPress,
  onRelease,
  style,
}) => {
  const ref = useRef<PushbuttonElement | null>(null);
  const onPressRef = useRef(onPress);
  const onReleaseRef = useRef(onRelease);

  useEffect(() => {
    onPressRef.current = onPress;
    onReleaseRef.current = onRelease;
  }, [onPress, onRelease]);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.color = color;
    el.label = label;
    if (pressed !== undefined) {
      el.pressed = pressed;
    }
  }, [color, label, pressed]);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const handlePress = () => onPressRef.current?.();
    const handleRelease = () => onReleaseRef.current?.();

    el.addEventListener('button-press', handlePress);
    el.addEventListener('button-release', handleRelease);
    return () => {
      el.removeEventListener('button-press', handlePress);
      el.removeEventListener('button-release', handleRelease);
    };
  }, []);

  return (
    <div style={{ display: 'inline-block', cursor: 'pointer', ...style }}>
      <wokwi-pushbutton ref={ref} color={color} />
    </div>
  );
};

// ─── Buzzer Wrapper (Visual + Web Audio Piezo Synthesizer) ─────────────────────

export interface WokwiBuzzerProps {
  hasSignal?: boolean;
  muted?: boolean;
  /** 'soft' for light Caution beep, 'loud' for constant Danger alarm */
  intensity?: 'soft' | 'loud';
  style?: React.CSSProperties;
}

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new AudioCtx();
  }
  if (sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume().catch(() => {
      // Browser autoplay policy until user gesture
    });
  }
  return sharedAudioCtx;
}

export const WokwiBuzzer: React.FC<WokwiBuzzerProps> = ({
  hasSignal = false,
  muted = false,
  intensity = 'loud',
  style,
}) => {
  const ref = useRef<BuzzerElement | null>(null);
  const oscRef = useRef<OscillatorNode | null>(null);
  const gainRef = useRef<GainNode | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.hasSignal = hasSignal;
  }, [hasSignal]);

  useEffect(() => {
    const stopTone = () => {
      const osc = oscRef.current;
      const gain = gainRef.current;
      oscRef.current = null;
      gainRef.current = null;
      if (gain && sharedAudioCtx) {
        try {
          const now = sharedAudioCtx.currentTime;
          gain.gain.cancelScheduledValues(now);
          gain.gain.setValueAtTime(gain.gain.value, now);
          gain.gain.linearRampToValueAtTime(0.0001, now + 0.02);
        } catch {
          // ignore teardown errors
        }
      }
      if (osc) {
        try {
          osc.stop(sharedAudioCtx ? sharedAudioCtx.currentTime + 0.025 : undefined);
        } catch {
          // already stopped
        }
      }
    };

    if (hasSignal && !muted) {
      const ctx = getAudioContext();
      if (ctx && !oscRef.current) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        // Soft triangle tone for Caution (Yellow) slow beep; crisp square wave for Danger (Red) constant alarm
        osc.type = intensity === 'soft' ? 'triangle' : 'square';
        osc.frequency.setValueAtTime(intensity === 'soft' ? 1650 : 2400, ctx.currentTime);

        const targetVolume = intensity === 'soft' ? 0.035 : 0.065;
        gain.gain.setValueAtTime(0.0001, ctx.currentTime);
        gain.gain.linearRampToValueAtTime(targetVolume, ctx.currentTime + 0.015);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();

        oscRef.current = osc;
        gainRef.current = gain;
      }
    } else {
      stopTone();
    }

    return () => {
      stopTone();
    };
  }, [hasSignal, muted, intensity]);

  return (
    <div style={{ display: 'inline-block', ...style }}>
      <wokwi-buzzer ref={ref} />
    </div>
  );
};

// ─── Resistor, Photoresistor, TMP36, HC-SR04 Wrappers ─────────────────────────

export const WokwiResistor: React.FC<{ value?: string | number; style?: React.CSSProperties }> = ({
  value = '220',
  style,
}) => (
  <div style={{ display: 'inline-block', ...style }}>
    <wokwi-resistor value={String(value)} />
  </div>
);

export const WokwiPhotoresistor: React.FC<{ style?: React.CSSProperties }> = ({ style }) => (
  <div style={{ display: 'inline-block', ...style }}>
    <wokwi-photoresistor-sensor />
  </div>
);

export const WokwiTmp36: React.FC<{ style?: React.CSSProperties }> = ({ style }) => (
  <div style={{ position: 'relative', display: 'inline-block', ...style }}>
    <wokwi-ntc-temperature-sensor />
    <div
      style={{
        position: 'absolute',
        left: '52px',
        top: '23px',
        backgroundColor: '#0B0F17',
        border: '1px solid #06B6D4',
        borderRadius: '3px',
        padding: '1px 5px',
        fontSize: '9px',
        fontFamily: 'var(--font-mono)',
        fontWeight: 800,
        color: '#06B6D4',
        pointerEvents: 'none',
        letterSpacing: '0.04em',
      }}
    >
      TMP36
    </div>
  </div>
);

export const WokwiHcSr04: React.FC<{ style?: React.CSSProperties }> = ({ style }) => (
  <div style={{ display: 'inline-block', ...style }}>
    <wokwi-hc-sr04 />
  </div>
);
