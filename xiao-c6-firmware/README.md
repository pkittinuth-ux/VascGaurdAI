# VascGuard AI — XIAO ESP32-C6 firmware

Arduino sketch for the Seeed XIAO ESP32-C6 with a MAX30102 fingertip sensor. The board joins
Wi-Fi, connects to the public HiveMQ MQTT broker, says it is **online**, and then waits. When
**Start** is pressed on the VascGuard website, the site sends a start command and the board
records and streams readings for the length of the test.

## Wiring (one sensor for now)

| MAX30102 | XIAO ESP32-C6 |
| -------- | ------------- |
| VIN      | 3V3           |
| GND      | GND           |
| SDA      | D4            |
| SCL      | D5            |

The single sensor's reading is used for both the left and right fingertip on the website.
For the second sensor, publish each reading with `"side":"left"` / `"side":"right"` (see
`publishTelemetry` in the sketch); the website already pairs them up.

## Setup

1. Arduino IDE → Boards Manager → install **esp32 by Espressif Systems** (3.x).
   Board: **XIAO_ESP32C6**.
2. Library Manager → install:
   - **SparkFun MAX3010x Pulse and Proximity Sensor Library**
   - **PubSubClient** by Nick O'Leary
3. In `vascguard-c6/`, copy `secrets.example.h` to `secrets.h` and put in the Wi-Fi name and
   password. `secrets.h` is git-ignored so the password is never pushed.
   If the Wi-Fi is an iPhone hotspot, turn on **Maximize Compatibility** (the C6 needs 2.4 GHz).
   Curly vs straight apostrophes in the hotspot name don't matter — the sketch matches either.
4. Open `vascguard-c6/vascguard-c6.ino`, upload, and open the Serial Monitor at 115200 baud.

## LED

| LED           | Meaning                                   |
| ------------- | ----------------------------------------- |
| fast blink    | joining Wi-Fi                             |
| solid on      | connected to MQTT, waiting for Start      |
| steady blink  | recording (after Start on the website)    |

## MQTT

Broker `broker.hivemq.com:1883` (the website uses the same broker over `wss://…:8884/mqtt`).
Base topic `tensai/max30102/vascguard-c6`:

| Topic               | Direction    | Payload                                                         |
| ------------------- | ------------ | --------------------------------------------------------------- |
| `<base>/status`     | board → web  | retained `{"state":"online"\|"recording"\|"offline"}` (offline = last will) |
| `<base>/cmd`        | web → board  | `{"cmd":"start","seconds":30}` / `{"cmd":"stop"}`               |
| `<base>/telemetry`  | board → web  | `{"heart_rate":72,"board_temp_c":32.4,"finger":true,"uptime_ms":…}` every 500 ms while recording |

`heart_rate` is 0 until a finger is on the sensor and a few beats are found; the website ignores
those samples. `board_temp_c` is the MAX30102's die temperature.

On the website keep the default topic `tensai/max30102/+/telemetry` (any board), or use
`tensai/max30102/vascguard-c6/telemetry` to listen to this board only.
