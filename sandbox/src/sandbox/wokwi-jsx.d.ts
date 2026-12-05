import type * as React from 'react';
import type {
  DipSwitch8Element,
  GasSensorElement,
  IRReceiverElement,
  IRRemoteElement,
  LCD1602Element,
  MembraneKeypadElement,
  PIRMotionSensorElement,
  PotentiometerElement,
  RGBLedElement,
  ResistorElement,
  ServoElement,
  SevenSegmentElement,
  SlideSwitchElement,
  TiltSwitchElement,
} from '@wokwi/elements';

type SandboxWokwiPotProps = Omit<React.HTMLAttributes<PotentiometerElement>, 'color'> & {
  ref?: React.Ref<PotentiometerElement>;
  min?: number;
  max?: number;
  value?: number;
  step?: number;
  [key: string]: unknown;
};

type SandboxWokwiResistorProps = Omit<React.HTMLAttributes<ResistorElement>, 'color'> & {
  ref?: React.Ref<ResistorElement>;
  value?: string;
  [key: string]: unknown;
};

type SandboxWokwiSlideSwitchProps = Omit<
  React.HTMLAttributes<SlideSwitchElement>,
  'color'
> & {
  ref?: React.Ref<SlideSwitchElement>;
  value?: number;
  [key: string]: unknown;
};

type SandboxWokwiDipSwitch8Props = Omit<
  React.HTMLAttributes<DipSwitch8Element>,
  'color'
> & {
  ref?: React.Ref<DipSwitch8Element>;
  values?: number[];
  [key: string]: unknown;
};

type SandboxWokwiGenericProps<T> = Omit<React.HTMLAttributes<T>, 'color'> & {
  ref?: React.Ref<T>;
  [key: string]: unknown;
};

declare global {
  namespace JSX {
    interface IntrinsicElements {
      'wokwi-potentiometer': SandboxWokwiPotProps;
      'wokwi-resistor': SandboxWokwiResistorProps;
      'wokwi-slide-switch': SandboxWokwiSlideSwitchProps;
      'wokwi-dip-switch-8': SandboxWokwiDipSwitch8Props;
      'wokwi-ir-receiver': SandboxWokwiGenericProps<IRReceiverElement>;
      'wokwi-pir-motion-sensor': SandboxWokwiGenericProps<PIRMotionSensorElement>;
      'wokwi-gas-sensor': SandboxWokwiGenericProps<GasSensorElement> & {
        ledPower?: boolean;
        ledD0?: boolean;
      };
      'wokwi-tilt-switch': SandboxWokwiGenericProps<TiltSwitchElement>;
      'wokwi-membrane-keypad': SandboxWokwiGenericProps<MembraneKeypadElement> & {
        columns?: '3' | '4';
        connector?: boolean;
      };
      'wokwi-rgb-led': SandboxWokwiGenericProps<RGBLedElement> & {
        ledRed?: number;
        ledGreen?: number;
        ledBlue?: number;
      };
      'wokwi-servo': SandboxWokwiGenericProps<ServoElement> & {
        angle?: number;
        horn?: 'single' | 'double' | 'cross';
      };
      'wokwi-ir-remote': SandboxWokwiGenericProps<IRRemoteElement>;
      'wokwi-7segment': SandboxWokwiGenericProps<SevenSegmentElement> & {
        digits?: number;
        colon?: boolean;
        colonValue?: boolean;
        pins?: 'top' | 'extend' | 'none';
        values?: number[];
        color?: string;
      };
      'wokwi-lcd1602': SandboxWokwiGenericProps<LCD1602Element> & {
        pins?: 'i2c' | 'full' | 'none';
        background?: 'green' | 'blue';
        backlight?: boolean;
        text?: string;
      };
    }
  }
}

export {};
