// VascGuard AI — XIAO ESP32-C6 + MAX30102 fingertip sensor
//
// 1. Joins the Wi-Fi hotspot in secrets.h.
// 2. Connects to the public HiveMQ MQTT broker and announces itself as online.
// 3. Waits. When "Start" is pressed on the VascGuard website, the site sends a start command,
//    and only then does the board record and stream readings — for the requested seconds.
//
// MQTT topics (base = tensai/max30102/<DEVICE_ID>):
//   <base>/status     retained {"state":"online"|"recording"|"offline"}  ("offline" = last will)
//   <base>/cmd        {"cmd":"start","seconds":30} or {"cmd":"stop"}       (sent by the website)
//   <base>/telemetry  {"heart_rate":72,"board_temp_c":32.4,"finger":true,"uptime_ms":123456}
//                     every 500 ms while recording
//
// One sensor is wired for now, so its reading is used for both the left and right side.
// When the second sensor is added, publish each reading with "side":"left" / "side":"right"
// (see publishTelemetry) and the website pairs them up automatically.
//
// Libraries (Arduino Library Manager): "SparkFun MAX3010x Pulse and Proximity Sensor Library",
// "PubSubClient" by Nick O'Leary. Board: "XIAO_ESP32C6" (esp32 by Espressif, 3.x).

#include <Wire.h>
#include <WiFi.h>
#include <PubSubClient.h>

#include "MAX30105.h"
#include "heartRate.h"

#include "secrets.h"  // WIFI_SSID, WIFI_PASSWORD — copy secrets.example.h to secrets.h

// ---- settings --------------------------------------------------------------------------------
const char *DEVICE_ID = "vascguard-c6";
const char *MQTT_HOST = "broker.hivemq.com";
const uint16_t MQTT_PORT = 1883;

const unsigned long PUBLISH_EVERY_MS = 500;
const unsigned long TEMP_EVERY_MS = 2000;  // die-temperature read blocks ~30 ms, so not too often
const unsigned long EXTRA_RECORD_MS = 3000;  // keep sending a little past the website's countdown
const int MAX_RECORD_SECONDS = 120;
const long FINGER_IR_MIN = 50000;  // IR level below this means no finger on the sensor

// ---- state -----------------------------------------------------------------------------------
const String BASE = String("tensai/max30102/") + DEVICE_ID;
const String TOPIC_STATUS = BASE + "/status";
const String TOPIC_CMD = BASE + "/cmd";
const String TOPIC_TELEMETRY = BASE + "/telemetry";

WiFiClient net;
PubSubClient mqtt(net);
MAX30105 sensor;
bool sensorOk = false;

bool recording = false;
unsigned long recordUntil = 0;
unsigned long lastPublish = 0;
unsigned long lastTempRead = 0;

const byte RATE_SIZE = 4;  // average the last few beats
byte rates[RATE_SIZE];
byte rateSpot = 0;
unsigned long lastBeat = 0;
int beatAvg = 0;
bool finger = false;
float tempC = 0;

// ---- LED (XIAO ESP32-C6 user LED is active LOW) ----------------------------------------------
void led(bool on) { digitalWrite(LED_BUILTIN, on ? LOW : HIGH); }

// ---- Wi-Fi -----------------------------------------------------------------------------------
// iPhones name their hotspot with a curly apostrophe (Keane’s) while it is usually typed with a
// straight one (Keane's), so compare names with all apostrophes made straight.
String normalizeSsid(String s) {
  s.replace("\xE2\x80\x99", "'");  // ’ RIGHT SINGLE QUOTATION MARK
  s.replace("\xE2\x80\x98", "'");  // ‘ LEFT SINGLE QUOTATION MARK
  return s;
}

// Finds the hotspot's exact broadcast name. If the scan doesn't see it, alternates between the
// name as written and the curly-apostrophe version (iPhone style). Lists what it saw, to debug.
String findSsid(int attempt) {
  const String wanted = normalizeSsid(WIFI_SSID);
  int n = WiFi.scanNetworks();
  Serial.printf("[WiFi] Scan found %d network(s):\n", n < 0 ? 0 : n);
  String exact;
  for (int i = 0; i < n; i++) {
    Serial.printf("         \"%s\"  %d dBm  ch %d\n", WiFi.SSID(i).c_str(), WiFi.RSSI(i),
                  WiFi.channel(i));
    if (exact.length() == 0 && normalizeSsid(WiFi.SSID(i)) == wanted) {
      exact = WiFi.SSID(i);
    }
  }
  WiFi.scanDelete();
  if (exact.length() > 0) {
    return exact;
  }
  Serial.println("[WiFi] Hotspot not in the scan — on the iPhone keep Settings > Personal Hotspot open");
  String guess = String(WIFI_SSID);
  if (attempt % 2 == 1) {
    guess.replace("'", "\xE2\x80\x99");  // try Keane’s (curly) as iPhones name it
  }
  return guess;
}

void connectWiFi() {
  if (WiFi.status() == WL_CONNECTED) {
    return;
  }
  WiFi.mode(WIFI_STA);
  WiFi.disconnect();
  delay(100);
  int attempt = 0;
  while (WiFi.status() != WL_CONNECTED) {
    String ssid = findSsid(attempt++);
    Serial.printf("[WiFi] Connecting to \"%s\"...\n", ssid.c_str());
    WiFi.begin(ssid.c_str(), WIFI_PASSWORD);
    for (int i = 0; i < 40 && WiFi.status() != WL_CONNECTED; i++) {  // ~20 s
      led(i % 2 == 0);  // fast blink while joining Wi-Fi
      delay(500);
    }
    if (WiFi.status() != WL_CONNECTED) {
      Serial.printf("[WiFi] Failed (status %d) — is the hotspot on (Maximize Compatibility)? Retrying.\n",
                    (int)WiFi.status());
      WiFi.disconnect();
    }
  }
  Serial.printf("[WiFi] Connected, IP %s\n", WiFi.localIP().toString().c_str());
}

// ---- MQTT ------------------------------------------------------------------------------------
void publishStatus(const char *state) {
  char buf[40];
  snprintf(buf, sizeof(buf), "{\"state\":\"%s\"}", state);
  mqtt.publish(TOPIC_STATUS.c_str(), buf, true);  // retained, so the website sees it at once
}

void resetBeats() {
  memset(rates, 0, sizeof(rates));
  rateSpot = 0;
  lastBeat = 0;
  beatAvg = 0;
}

void startRecording(int seconds) {
  seconds = constrain(seconds, 5, MAX_RECORD_SECONDS);
  resetBeats();
  if (sensorOk) {
    sensor.clearFIFO();
  }
  recording = true;
  recordUntil = millis() + (unsigned long)seconds * 1000UL + EXTRA_RECORD_MS;
  lastPublish = 0;
  lastTempRead = 0;
  publishStatus("recording");
  Serial.printf("[REC] Start, %d s\n", seconds);
}

void stopRecording() {
  if (!recording) {
    return;
  }
  recording = false;
  publishStatus("online");
  Serial.println("[REC] Stop");
}

// Commands from the website: {"cmd":"start","seconds":30} / {"cmd":"stop"}
void onMessage(char *topic, byte *payload, unsigned int length) {
  String msg;
  msg.reserve(length);
  for (unsigned int i = 0; i < length; i++) {
    msg += (char)payload[i];
  }
  Serial.printf("[MQTT] %s %s\n", topic, msg.c_str());
  if (msg.indexOf("\"start\"") >= 0) {
    int seconds = 30;
    int at = msg.indexOf("\"seconds\"");
    if (at >= 0) {
      int colon = msg.indexOf(':', at);
      if (colon >= 0) {
        seconds = msg.substring(colon + 1).toInt();
      }
    }
    startRecording(seconds);
  } else if (msg.indexOf("\"stop\"") >= 0) {
    stopRecording();
  }
}

void connectMqtt() {
  while (!mqtt.connected()) {
    connectWiFi();
    String clientId = String(DEVICE_ID) + "-" + String((uint32_t)esp_random(), HEX);
    Serial.printf("[MQTT] Connecting to %s as %s...\n", MQTT_HOST, clientId.c_str());
    // Last will: the broker marks this board offline if it drops off without saying goodbye.
    if (mqtt.connect(clientId.c_str(), nullptr, nullptr, TOPIC_STATUS.c_str(), 0, true,
                     "{\"state\":\"offline\"}")) {
      mqtt.subscribe(TOPIC_CMD.c_str());
      recording = false;
      publishStatus("online");
      Serial.printf("[MQTT] Connected. Waiting for Start on the website (%s)\n", TOPIC_CMD.c_str());
    } else {
      Serial.printf("[MQTT] Failed (state %d), retrying in 3 s\n", mqtt.state());
      delay(3000);
    }
  }
}

// ---- sensor ----------------------------------------------------------------------------------
void setupSensor() {
  Wire.begin();  // XIAO ESP32-C6: SDA = D4, SCL = D5
  sensorOk = sensor.begin(Wire, I2C_SPEED_FAST);
  if (!sensorOk) {
    Serial.println("[SENSOR] MAX30102 not found — check wiring (D4 SDA, D5 SCL, 3V3, GND)");
    return;
  }
  sensor.setup();                    // default LED/ADC settings from the SparkFun examples
  sensor.setPulseAmplitudeRed(0x0A);  // low red LED: shows the sensor is on
  sensor.setPulseAmplitudeGreen(0);
  sensor.enableDIETEMPRDY();
  Serial.println("[SENSOR] MAX30102 ready");
}

void readSensor() {
  long ir = sensor.getIR();
  finger = ir >= FINGER_IR_MIN;
  if (!finger) {
    resetBeats();
    return;
  }
  if (checkForBeat(ir)) {
    unsigned long now = millis();
    if (lastBeat != 0) {
      float bpm = 60.0f / ((now - lastBeat) / 1000.0f);
      if (bpm > 20 && bpm < 255) {
        rates[rateSpot++] = (byte)bpm;
        rateSpot %= RATE_SIZE;
        int sum = 0, count = 0;
        for (byte i = 0; i < RATE_SIZE; i++) {
          if (rates[i] > 0) {
            sum += rates[i];
            count++;
          }
        }
        beatAvg = count > 0 ? sum / count : 0;
      }
    }
    lastBeat = now;
  }
}

void publishTelemetry() {
  char buf[160];
  // Second sensor later: add ,\"side\":\"left\" (or \"right\") to tell the website which one.
  snprintf(buf, sizeof(buf),
           "{\"heart_rate\":%d,\"board_temp_c\":%.1f,\"finger\":%s,\"uptime_ms\":%lu}",
           finger ? beatAvg : 0, tempC, finger ? "true" : "false", millis());
  mqtt.publish(TOPIC_TELEMETRY.c_str(), buf);
}

// ---- main ------------------------------------------------------------------------------------
void setup() {
  Serial.begin(115200);
  pinMode(LED_BUILTIN, OUTPUT);
  led(false);
#if defined(WIFI_ENABLE) && defined(WIFI_ANT_CONFIG)
  // XIAO ESP32-C6 RF switch: enable it and use the built-in ceramic antenna.
  pinMode(WIFI_ENABLE, OUTPUT);
  digitalWrite(WIFI_ENABLE, LOW);
  pinMode(WIFI_ANT_CONFIG, OUTPUT);
  digitalWrite(WIFI_ANT_CONFIG, LOW);
#endif
  delay(300);
  Serial.println("\nVascGuard AI — XIAO ESP32-C6");

  setupSensor();
  mqtt.setServer(MQTT_HOST, MQTT_PORT);
  mqtt.setCallback(onMessage);
  mqtt.setKeepAlive(15);
  connectWiFi();
  connectMqtt();
}

void loop() {
  if (!mqtt.connected()) {
    connectMqtt();
  }
  mqtt.loop();

  if (!recording) {
    led(true);  // solid LED: connected and waiting for Start
    return;
  }

  unsigned long now = millis();
  led((now / 250) % 2 == 0);  // blinking LED: recording
  if (sensorOk) {
    readSensor();
    if (now - lastTempRead >= TEMP_EVERY_MS || lastTempRead == 0) {
      tempC = sensor.readTemperature();
      lastTempRead = now;
    }
  }
  if (now - lastPublish >= PUBLISH_EVERY_MS) {
    publishTelemetry();
    lastPublish = now;
  }
  if ((long)(now - recordUntil) >= 0) {
    stopRecording();
  }
}
