import type * as React from 'react';

type WokwiCustomElementProps<T extends HTMLElement = HTMLElement> =
  Omit<React.HTMLAttributes<T>, 'color'> & {
    ref?: React.Ref<T>;
    [key: string]: unknown;
  };

declare global {
  namespace JSX {
    interface IntrinsicElements {
      'wokwi-arduino-uno': WokwiCustomElementProps & {
        led13?: boolean;
        ledPower?: boolean;
        ledTX?: boolean;
        ledRX?: boolean;
      };
      'wokwi-led': WokwiCustomElementProps & {
        color?: string;
        lightColor?: string;
        value?: boolean;
        brightness?: number;
        label?: string;
        flip?: boolean;
      };
      'wokwi-pushbutton': WokwiCustomElementProps & {
        color?: string;
        pressed?: boolean;
        label?: string;
        xray?: boolean;
      };
      'wokwi-resistor': WokwiCustomElementProps & {
        value?: string | number;
      };
      'wokwi-photoresistor-sensor': WokwiCustomElementProps;
      'wokwi-ntc-temperature-sensor': WokwiCustomElementProps;
      'wokwi-hc-sr04': WokwiCustomElementProps;
      'wokwi-buzzer': WokwiCustomElementProps & {
        hasSignal?: boolean;
      };
    }
  }
}

export {};
