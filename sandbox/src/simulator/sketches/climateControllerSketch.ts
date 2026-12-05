export const CLIMATE_CONTROLLER_SKETCH = `// Robosa Simulation 2: Automated Daylight & Climate Controller
// Hardware Pin Mapping (Arduino Uno 1-to-1 parity):
// - A0 (PC0 / ADC0): Photoresistor (LDR) Voltage Divider (5V -> LDR -> A0 -> 10k -> GND)
// - A1 (PC1 / ADC1): TMP36 Analog Temperature Sensor (500 mV @ 0C, 10 mV/C)
// - D9 (PB1 / OC1A): Streetlight LED (Hardware Timer1 PWM, ~490.2 Hz)
// - D8 (PB0):        Cooling Fan / Thermal Alert Actuator (Hysteresis: ON >= 30C, OFF <= 28C)
// - D0 / D1:         Hardware UART Serial (9600 baud)

const int PIN_LDR = A0;
const int PIN_TMP36 = A1;
const int PIN_STREETLIGHT_PWM = 9;
const int PIN_FAN = 8;

const unsigned long TELEMETRY_INTERVAL_MS = 500;
unsigned long lastTelemetryMs = 0;
bool fanActive = false;

void setup() {
  Serial.begin(9600);

  pinMode(PIN_STREETLIGHT_PWM, OUTPUT);
  pinMode(PIN_FAN, OUTPUT);

  analogWrite(PIN_STREETLIGHT_PWM, 0);
  digitalWrite(PIN_FAN, LOW);

  Serial.println("[BOOT] Automated Daylight & Climate Controller initialized.");
}

void loop() {
  // 1. Sample both analog sensors via ATmega328P 10-bit ADC
  int ldrRaw = analogRead(PIN_LDR);
  int tmpRaw = analogRead(PIN_TMP36);

  // 2. TMP36 datasheet conversion: Vout = 0.50V + 0.01V * TempC
  float voltage = tmpRaw * (5.0 / 1024.0);
  float tempC = (voltage - 0.5) * 100.0;

  // 3. Inverse streetlight PWM duty cycle on D9 (OC1A)
  int pwmDuty = 0;
  if (ldrRaw <= 200) {
    pwmDuty = 255;
  } else if (ldrRaw >= 750) {
    pwmDuty = 0;
  } else {
    pwmDuty = map(ldrRaw, 200, 750, 255, 0);
  }
  analogWrite(PIN_STREETLIGHT_PWM, pwmDuty);

  // 4. Thermal hysteresis control on D8 (PB0)
  if (!fanActive && tempC >= 30.0) {
    fanActive = true;
    digitalWrite(PIN_FAN, HIGH);
  } else if (fanActive && tempC <= 28.0) {
    fanActive = false;
    digitalWrite(PIN_FAN, LOW);
  }

  // 5. Periodic 9600-baud UART telemetry every 500 ms
  unsigned long now = millis();
  if (now - lastTelemetryMs >= TELEMETRY_INTERVAL_MS) {
    lastTelemetryMs = now;
    int pwmPercent = (pwmDuty * 100) / 255;

    Serial.print("LDR Raw: ");
    Serial.print(ldrRaw);
    Serial.print(" | Temp C: ");
    Serial.print(tempC, 1);
    Serial.print(" | D9 PWM %: ");
    Serial.print(pwmPercent);
    Serial.print("% (");
    Serial.print(pwmDuty);
    Serial.print("/255) | D8 Fan: ");
    Serial.println(fanActive ? "HIGH" : "LOW");
  }
}
`;
