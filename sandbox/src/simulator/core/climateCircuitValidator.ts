import type { UnoAnalogPin, UnoDigitalPin, UnoPin } from './types';
import type { CircuitWire } from './circuitValidator';

export type ClimateComponentType = 'ldr' | 'tmp36' | 'led' | 'resistor' | 'fan';

export interface ClimatePlacedComponent {
  id: string;
  type: ClimateComponentType;
  label?: string;
  color?: string;
  value?: string | number;
  x: number;
  y: number;
}

export interface AnalogSensorBinding {
  componentId: string;
  sensorType: 'ldr' | 'tmp36';
  boundPin?: UnoAnalogPin;
  hasVcc: boolean;
  hasGnd: boolean;
  status: 'valid' | 'missing_power' | 'disconnected';
  message?: string;
}

export interface PwmLedBinding {
  componentId: string;
  boundPin?: UnoDigitalPin;
  hasResistor: boolean;
  isReversePolarity: boolean;
  status: 'valid' | 'overcurrent' | 'reverse_polarity' | 'disconnected';
  message?: string;
}

export interface FanBinding {
  componentId: string;
  boundPin?: UnoDigitalPin;
  hasGndReturn: boolean;
  status: 'valid' | 'missing_gnd' | 'disconnected';
  message?: string;
}

export interface ClimateValidationResult {
  isValid: boolean;
  ldr?: AnalogSensorBinding;
  tmp36?: AnalogSensorBinding;
  streetlight?: PwmLedBinding;
  fan?: FanBinding;
  faults: string[];
  warnings: string[];
  task1Complete: boolean; // LDR -> A0 (5V+GND) & TMP36 -> A1 (5V+GND)
  task2Complete: boolean; // Streetlight LED + 220Ω -> D9 (GND) & Fan -> D8 (GND)
}

function parseUnoPin(pinName: string): {
  isDigital: boolean;
  isAnalog: boolean;
  pin?: UnoPin;
  isGnd: boolean;
  isVcc: boolean;
} {
  if (pinName.startsWith('GND')) {
    return { isDigital: false, isAnalog: false, isGnd: true, isVcc: false };
  }
  if (pinName === '5V') {
    return { isDigital: false, isAnalog: false, isGnd: false, isVcc: true };
  }
  const analogMatch = pinName.match(/^A([0-5])$/);
  if (analogMatch) {
    return {
      isDigital: false,
      isAnalog: true,
      pin: `A${analogMatch[1]}` as UnoAnalogPin,
      isGnd: false,
      isVcc: false,
    };
  }
  const digitalMatch = pinName.match(/^D?(\d+)$/);
  if (digitalMatch) {
    const num = parseInt(digitalMatch[1], 10);
    if (num >= 0 && num <= 13) {
      return {
        isDigital: true,
        isAnalog: false,
        pin: `D${num}` as UnoDigitalPin,
        isGnd: false,
        isVcc: false,
      };
    }
  }
  return { isDigital: false, isAnalog: false, isGnd: false, isVcc: false };
}

/**
 * Validates the student's Simulation 2 wiring netlist via undirected BFS graph traversal:
 * - Dynamic analog channel binding (A0..A5) for LDR and TMP36 (requires 5V + GND rails)
 * - Dynamic digital/PWM pin binding for Streetlight LED (with 220Ω resistor & polarity checks)
 * - Dynamic digital pin binding for Cooling Fan actuator (requires GND return)
 * - Direct 5V-to-GND short circuit detection
 */
export function validateClimateCircuit(
  components: ClimatePlacedComponent[],
  wires: CircuitWire[]
): ClimateValidationResult {
  const adj = new Map<string, Set<string>>();

  function addEdge(a: string, b: string) {
    if (!adj.has(a)) adj.set(a, new Set());
    if (!adj.has(b)) adj.set(b, new Set());
    adj.get(a)!.add(b);
    adj.get(b)!.add(a);
  }

  // Resistors conduct between pins 1 and 2
  for (const comp of components) {
    if (comp.type === 'resistor') {
      addEdge(`${comp.id}:1`, `${comp.id}:2`);
    }
  }

  // Common Uno GND rail continuity
  addEdge('uno:GND.1', 'uno:GND.2');
  addEdge('uno:GND.2', 'uno:GND.3');

  // Add student jumper wires
  for (const wire of wires) {
    addEdge(
      `${wire.from.componentId}:${wire.from.pinName}`,
      `${wire.to.componentId}:${wire.to.pinName}`
    );
  }

  function getReachable(startKey: string, traverseResistors = true): {
    visited: Set<string>;
    pathComponents: Set<string>;
  } {
    const visited = new Set<string>([startKey]);
    const pathComponents = new Set<string>();
    const queue: string[] = [startKey];

    while (queue.length > 0) {
      const curr = queue.shift()!;
      const [compId] = curr.split(':');
      pathComponents.add(compId);

      const neighbors = adj.get(curr);
      if (!neighbors) continue;

      for (const next of neighbors) {
        if (!traverseResistors) {
          const [nextCompId] = next.split(':');
          if (
            nextCompId === compId &&
            components.some((c) => c.id === compId && c.type === 'resistor')
          ) {
            continue;
          }
        }
        if (!visited.has(next)) {
          visited.add(next);
          queue.push(next);
        }
      }
    }

    return { visited, pathComponents };
  }

  const faults: string[] = [];
  const warnings: string[] = [];

  // 0. Dead short check: direct wire path from 5V to GND (ignoring resistors)
  const { visited: vccDirect } = getReachable('uno:5V', false);
  if (vccDirect.has('uno:GND.1') || vccDirect.has('uno:GND.2') || vccDirect.has('uno:GND.3')) {
    faults.push('SHORT CIRCUIT: Uno 5V rail is shorted directly to GND! Remove the shorting jumper.');
  }

  // Helper to validate a 3-pin powered analog sensor (VCC, GND, signalPin)
  function validateAnalogSensor(
    comp: ClimatePlacedComponent,
    sensorType: 'ldr' | 'tmp36',
    signalPinName: string,
    displayName: string
  ): AnalogSensorBinding {
    const { visited: fromVcc } = getReachable(`${comp.id}:VCC`);
    const { visited: fromGnd } = getReachable(`${comp.id}:GND`);
    const { visited: fromSig } = getReachable(`${comp.id}:${signalPinName}`);

    const hasVcc = fromVcc.has('uno:5V');
    const hasGnd =
      fromGnd.has('uno:GND.1') || fromGnd.has('uno:GND.2') || fromGnd.has('uno:GND.3');

    let boundPin: UnoAnalogPin | undefined;
    for (const key of fromSig) {
      if (key.startsWith('uno:')) {
        const parsed = parseUnoPin(key.split(':')[1]);
        if (parsed.isAnalog && parsed.pin) {
          boundPin = parsed.pin as UnoAnalogPin;
        }
      }
    }

    if (boundPin && hasVcc && hasGnd) {
      return {
        componentId: comp.id,
        sensorType,
        boundPin,
        hasVcc: true,
        hasGnd: true,
        status: 'valid',
      };
    }

    if (boundPin && (!hasVcc || !hasGnd)) {
      const missing = [!hasVcc ? '5V' : null, !hasGnd ? 'GND' : null].filter(Boolean).join(' and ');
      const msg = `POWER FAULT: ${displayName} (${signalPinName} → ${boundPin}) is missing ${missing} rail connection.`;
      faults.push(msg);
      return {
        componentId: comp.id,
        sensorType,
        boundPin,
        hasVcc,
        hasGnd,
        status: 'missing_power',
        message: msg,
      };
    }

    return {
      componentId: comp.id,
      sensorType,
      hasVcc,
      hasGnd,
      status: 'disconnected',
      message: `${displayName} needs 5V, GND, and ${signalPinName} wired to an Uno Analog pin (A0–A5).`,
    };
  }

  // 1. Validate LDR Sensor
  const ldrComp = components.find((c) => c.type === 'ldr');
  const ldr = ldrComp ? validateAnalogSensor(ldrComp, 'ldr', 'AO', 'LDR Photoresistor') : undefined;

  // 2. Validate TMP36 Sensor
  const tmpComp = components.find((c) => c.type === 'tmp36');
  const tmp36 = tmpComp ? validateAnalogSensor(tmpComp, 'tmp36', 'OUT', 'TMP36 Temp Sensor') : undefined;

  // Check if both sensors were wired to the same analog pin
  if (ldr?.boundPin && tmp36?.boundPin && ldr.boundPin === tmp36.boundPin) {
    faults.push(
      `PIN CONFLICT: Both LDR and TMP36 outputs are shorted onto ${ldr.boundPin}. Separate them onto A0 and A1.`
    );
  }

  // 3. Validate Streetlight PWM LED
  const ledComp = components.find((c) => c.type === 'led');
  let streetlight: PwmLedBinding | undefined;
  if (ledComp) {
    const { visited: fromA, pathComponents: compsA } = getReachable(`${ledComp.id}:A`);
    const { visited: fromC, pathComponents: compsC } = getReachable(`${ledComp.id}:C`);

    let anodePin: UnoDigitalPin | undefined;
    let cathodePin: UnoDigitalPin | undefined;
    let anodeGnd = false;
    let cathodeGnd = false;

    for (const key of fromA) {
      if (key.startsWith('uno:')) {
        const p = parseUnoPin(key.split(':')[1]);
        if (p.isDigital && p.pin) anodePin = p.pin as UnoDigitalPin;
        if (p.isGnd) anodeGnd = true;
      }
    }
    for (const key of fromC) {
      if (key.startsWith('uno:')) {
        const p = parseUnoPin(key.split(':')[1]);
        if (p.isDigital && p.pin) cathodePin = p.pin as UnoDigitalPin;
        if (p.isGnd) cathodeGnd = true;
      }
    }

    const hasResistor =
      Array.from(compsA).some((id) => components.some((c) => c.id === id && c.type === 'resistor')) ||
      Array.from(compsC).some((id) => components.some((c) => c.id === id && c.type === 'resistor'));

    if (anodePin && cathodeGnd) {
      if (!hasResistor) {
        const warnMsg = `OVERCURRENT WARNING: Streetlight LED on ${anodePin} has no 220Ω series resistor. Add a resistor to limit current.`;
        warnings.push(warnMsg);
        streetlight = {
          componentId: ledComp.id,
          boundPin: anodePin,
          hasResistor: false,
          isReversePolarity: false,
          status: 'overcurrent',
          message: warnMsg,
        };
      } else {
        streetlight = {
          componentId: ledComp.id,
          boundPin: anodePin,
          hasResistor: true,
          isReversePolarity: false,
          status: 'valid',
        };
      }
    } else if (cathodePin && anodeGnd) {
      const faultMsg = `REVERSE POLARITY: Streetlight LED is reversed (Cathode → ${cathodePin}, Anode → GND). Swap A and C.`;
      faults.push(faultMsg);
      streetlight = {
        componentId: ledComp.id,
        boundPin: cathodePin,
        hasResistor,
        isReversePolarity: true,
        status: 'reverse_polarity',
        message: faultMsg,
      };
    } else {
      streetlight = {
        componentId: ledComp.id,
        hasResistor,
        isReversePolarity: false,
        status: 'disconnected',
        message: 'Streetlight LED is not fully wired (needs D9 via 220Ω resistor and GND).',
      };
    }
  }

  // 4. Validate Cooling Fan Actuator
  const fanComp = components.find((c) => c.type === 'fan');
  let fan: FanBinding | undefined;
  if (fanComp) {
    const { visited: fromIn } = getReachable(`${fanComp.id}:IN`);
    const { visited: fromGnd } = getReachable(`${fanComp.id}:GND`);

    let inPin: UnoDigitalPin | undefined;
    for (const key of fromIn) {
      if (key.startsWith('uno:')) {
        const p = parseUnoPin(key.split(':')[1]);
        if (p.isDigital && p.pin) inPin = p.pin as UnoDigitalPin;
      }
    }
    const hasGndReturn =
      fromGnd.has('uno:GND.1') || fromGnd.has('uno:GND.2') || fromGnd.has('uno:GND.3');

    if (inPin && hasGndReturn) {
      fan = {
        componentId: fanComp.id,
        boundPin: inPin,
        hasGndReturn: true,
        status: 'valid',
      };
    } else if (inPin && !hasGndReturn) {
      const faultMsg = `OPEN CIRCUIT: Cooling Fan on ${inPin} is missing its GND return wire.`;
      faults.push(faultMsg);
      fan = {
        componentId: fanComp.id,
        boundPin: inPin,
        hasGndReturn: false,
        status: 'missing_gnd',
        message: faultMsg,
      };
    } else {
      fan = {
        componentId: fanComp.id,
        hasGndReturn,
        status: 'disconnected',
        message: 'Cooling Fan needs IN wired to D8 and GND wired to Uno GND.',
      };
    }
  }

  // 5. Mission Progression Checks
  const task1Complete =
    ldr?.status === 'valid' &&
    ldr.boundPin === 'A0' &&
    tmp36?.status === 'valid' &&
    tmp36.boundPin === 'A1';

  const task2Complete =
    streetlight?.status === 'valid' &&
    streetlight.boundPin === 'D9' &&
    fan?.status === 'valid' &&
    fan.boundPin === 'D8';

  return {
    isValid: faults.length === 0,
    ldr,
    tmp36,
    streetlight,
    fan,
    faults,
    warnings,
    task1Complete,
    task2Complete,
  };
}

/**
 * Reference verified wiring preset for Simulation 2 (instructor / Quick Demo helper).
 */
export function buildClimateReferenceWiring(): {
  components: ClimatePlacedComponent[];
  wires: CircuitWire[];
} {
  const components: ClimatePlacedComponent[] = [
    { id: 'ldr-1', type: 'ldr', label: 'LDR Sensor', x: 0, y: 0 },
    { id: 'tmp36-1', type: 'tmp36', label: 'TMP36 Sensor', x: 0, y: 0 },
    { id: 'led-streetlight', type: 'led', color: 'yellow', label: 'Streetlight LED', x: 0, y: 0 },
    { id: 'res-220', type: 'resistor', value: 220, x: 0, y: 0 },
    { id: 'fan-1', type: 'fan', label: 'Cooling Fan', x: 0, y: 0 },
  ];

  const w = (
    id: string,
    fromComp: string,
    fromPin: string,
    toComp: string,
    toPin: string,
    color: string
  ): CircuitWire => ({
    id,
    from: { componentId: fromComp, pinName: fromPin },
    to: { componentId: toComp, pinName: toPin },
    color,
  });

  const wires: CircuitWire[] = [
    // Streetlight PWM LED: D9 -> LED:A, LED:C -> 220Ω:1, 220Ω:2 -> GND.1
    w('cw-led1', 'uno', '9', 'led-streetlight', 'A', '#facc15'),
    w('cw-led2', 'led-streetlight', 'C', 'res-220', '1', '#facc15'),
    w('cw-led3', 'res-220', '2', 'uno', 'GND.1', '#1a1a1a'),

    // Cooling Fan: D8 -> FAN:IN, FAN:GND -> GND.1
    w('cw-fan1', 'uno', '8', 'fan-1', 'IN', '#38bdf8'),
    w('cw-fan2', 'fan-1', 'GND', 'uno', 'GND.1', '#1a1a1a'),

    // LDR Photoresistor: 5V -> LDR:VCC, GND.2 -> LDR:GND, LDR:AO -> A0
    w('cw-ldr1', 'uno', '5V', 'ldr-1', 'VCC', '#ef4444'),
    w('cw-ldr2', 'uno', 'GND.2', 'ldr-1', 'GND', '#1a1a1a'),
    w('cw-ldr3', 'ldr-1', 'AO', 'uno', 'A0', '#c6ff00'),

    // TMP36 Temperature Sensor: 5V -> TMP36:VCC, GND.3 -> TMP36:GND, TMP36:OUT -> A1
    w('cw-tmp1', 'uno', '5V', 'tmp36-1', 'VCC', '#ef4444'),
    w('cw-tmp2', 'uno', 'GND.3', 'tmp36-1', 'GND', '#1a1a1a'),
    w('cw-tmp3', 'tmp36-1', 'OUT', 'uno', 'A1', '#38bdf8'),
  ];

  return { components, wires };
}
