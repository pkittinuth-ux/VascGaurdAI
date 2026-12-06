# VascGuard AI — servo board (regular ESP32)

Open **`esp32-servo-code.ino`** in Arduino IDE. Board: **ESP32 Dev Module**.
Libraries: **ESP32Servo**, **PubSubClient**.

Moves the robot's two arms. The board joins Wi-Fi (from `secrets.h`, git-ignored), connects to the
public HiveMQ broker and waits. On the website's instructions page (/guide) you type an angle and
press **ยกแขน แล้วเริ่มนับถอยหลัง**: both arms move there (smoothly, 90°/s), the board confirms, and
the 10-second countdown starts.

## Wiring

| Servo | ESP32 signal pin |
| --- | --- |
| Left arm | GPIO17 |
| Right arm | GPIO16 |

- Servo power → a separate supply at the servos' voltage. Never from the ESP32's 3V3/5V pins.
- Servo GND → that supply's GND **and** an ESP32 GND (shared ground).

## Settings at the top of the sketch

| Setting | Default | Change it when |
| --- | --- | --- |
| `START_DEG` | `0` | the arms' resting angle at power-up (they jump there once) |
| `LEFT_REVERSED` / `RIGHT_REVERSED` | `false` | one servo is mounted mirrored, so the same angle moves it the other way |
| `PULSE_MIN_US` / `PULSE_MAX_US` | `500` / `2500` | a servo buzzes or pushes on its end stop at 0° or 180° |
| `SPEED_DEG_PER_S` | `90` | arms should move faster or slower |

## MQTT

Broker `broker.hivemq.com:1883`, base topic `tensai/vascguard/servo`:

| Topic | Direction | Payload |
| --- | --- | --- |
| `<base>/cmd` | web → board | `{"cmd":"move","deg":120}` (both arms) or `{"cmd":"move","left":120,"right":60}` |
| `<base>/status` | board → web | retained `{"state":"online","left":120,"right":120}` after each move; `{"state":"offline"}` = last will |

Serial Monitor (115200) shows `MQTT connected. Waiting for the website.`, then
`Command: …`, `Moving: …` and `Arrived: …` for each move.
