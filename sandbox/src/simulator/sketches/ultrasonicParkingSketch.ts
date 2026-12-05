export const ULTRASONIC_PARKING_SKETCH = `// Robosa Simulation 3: HC-SR04 Ultrasonic Proximity & Parking Assist
// Hardware Pin Mapping (Arduino Uno 1-to-1 parity):
// - D7 (PD7): HC-SR04 TRIG (OUTPUT, 10 us HIGH trigger pulse)
// - D6 (PD6): HC-SR04 ECHO (INPUT, pulseIn HIGH duration = 58.31 us/cm)
// - D5 (PD5): Safe Zone LED - Green (HIGH when distance > 50 cm)
// - D4 (PD4): Caution Zone LED - Yellow (HIGH when 15 cm <= distance <= 50 cm)
// - D3 (PD3): Danger Zone LED - Red (HIGH when distance < 15 cm)
// - D10 (PB2): Active Buzzer (Constant HIGH < 15 cm, Slow Beep 15-50 cm)
// - D0 / D1: Hardware UART Serial (9600 baud)

const int TRIG_PIN = 7;
const int ECHO_PIN = 6;
const int GREEN_LED = 5;
const int YELLOW_LED = 4;
const int RED_LED = 3;
const int BUZZER_PIN = 10;

const unsigned long PING_INTERVAL_MS = 150;
const unsigned long CAUTION_BEEP_ON_MS = 120;
const unsigned long CAUTION_BEEP_OFF_MS = 480;

enum ParkingZone {
  ZONE_OUT_OF_RANGE,
  ZONE_SAFE,
  ZONE_CAUTION,
  ZONE_DANGER
};

ParkingZone currentZone = ZONE_OUT_OF_RANGE;
unsigned long lastPingMs = 0;
unsigned long lastBuzzerToggleMs = 0;
bool buzzerBeepHigh = false;
bool initialPingPending = true;

void setZoneLeds(bool greenOn, bool yellowOn, bool redOn) {
  digitalWrite(GREEN_LED, greenOn ? HIGH : LOW);
  digitalWrite(YELLOW_LED, yellowOn ? HIGH : LOW);
  digitalWrite(RED_LED, redOn ? HIGH : LOW);
}

void updateBuzzer(unsigned long now) {
  if (currentZone == ZONE_DANGER) {
    // Red zone: constant alarm
    buzzerBeepHigh = true;
    digitalWrite(BUZZER_PIN, HIGH);
  } else if (currentZone == ZONE_CAUTION) {
    // Yellow zone: slow intermittent beep (120 ms ON, 480 ms OFF)
    unsigned long phaseDuration = buzzerBeepHigh ? CAUTION_BEEP_ON_MS : CAUTION_BEEP_OFF_MS;
    if (now - lastBuzzerToggleMs >= phaseDuration) {
      lastBuzzerToggleMs = now;
      buzzerBeepHigh = !buzzerBeepHigh;
      digitalWrite(BUZZER_PIN, buzzerBeepHigh ? HIGH : LOW);
    }
  } else {
    // Safe or Out of Range: silent
    buzzerBeepHigh = false;
    digitalWrite(BUZZER_PIN, LOW);
  }
}

void setup() {
  Serial.begin(9600);

  pinMode(TRIG_PIN, OUTPUT);
  pinMode(ECHO_PIN, INPUT);
  pinMode(GREEN_LED, OUTPUT);
  pinMode(YELLOW_LED, OUTPUT);
  pinMode(RED_LED, OUTPUT);
  pinMode(BUZZER_PIN, OUTPUT);

  digitalWrite(TRIG_PIN, LOW);
  setZoneLeds(false, false, false);
  digitalWrite(BUZZER_PIN, LOW);

  Serial.println("[BOOT] HC-SR04 Ultrasonic Parking Assist initialized.");
}

void loop() {
  unsigned long now = millis();

  // Keep non-blocking buzzer pattern responsive on every loop iteration
  updateBuzzer(now);

  if (!initialPingPending && (now - lastPingMs < PING_INTERVAL_MS)) {
    return;
  }
  initialPingPending = false;
  lastPingMs = now;

  // 1. Issue clean 10 us ultrasonic trigger pulse on TRIG (D7)
  digitalWrite(TRIG_PIN, LOW);
  delayMicroseconds(2);
  digitalWrite(TRIG_PIN, HIGH);
  delayMicroseconds(10);
  digitalWrite(TRIG_PIN, LOW);

  // 2. Measure ECHO (D6) HIGH pulse width with 30 ms timeout
  long duration = pulseIn(ECHO_PIN, HIGH, 30000);

  // 3. Handle out-of-range / timeout (duration == 0)
  if (duration == 0) {
    currentZone = ZONE_OUT_OF_RANGE;
    setZoneLeds(false, false, false);
    updateBuzzer(millis());
    Serial.println("Echo (us): 0 | Distance (cm): --- | Zone: OUT OF RANGE");
    return;
  }

  // 4. Speed of sound (343 m/s = 0.0343 cm/us), divided by 2 for round-trip
  float distanceCm = (duration * 0.0343) / 2.0;

  const char* zoneLabel = "SAFE";
  if (distanceCm > 50.0) {
    currentZone = ZONE_SAFE;
    zoneLabel = "SAFE";
    setZoneLeds(true, false, false);
  } else if (distanceCm >= 15.0) {
    if (currentZone != ZONE_CAUTION) {
      // Start caution zone immediately with a light beep
      lastBuzzerToggleMs = millis();
      buzzerBeepHigh = true;
      digitalWrite(BUZZER_PIN, HIGH);
    }
    currentZone = ZONE_CAUTION;
    zoneLabel = "CAUTION";
    setZoneLeds(false, true, false);
  } else {
    currentZone = ZONE_DANGER;
    zoneLabel = "DANGER";
    setZoneLeds(false, false, true);
  }

  updateBuzzer(millis());

  Serial.print("Echo (us): ");
  Serial.print(duration);
  Serial.print(" | Distance (cm): ");
  Serial.print(distanceCm, 1);
  Serial.print(" | Zone: ");
  Serial.println(zoneLabel);
}
`;
