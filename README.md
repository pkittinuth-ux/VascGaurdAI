# VascGuard AI

Fingertip pulse and temperature screening robot: a touch-screen website plus two ESP32-C6 boards
(one per half of the robot, one MAX30102 sensor each), talking over MQTT. Live site: https://vascgaurd.vercel.app

## Where things are

| Folder | What it is | How to use it |
| --- | --- | --- |
| [`website/`](website/) | The VascGuard robot screen (React, TanStack Start) | `cd website`, `npm install`, `npm run dev` |
| [`esp32c6-code/`](esp32c6-code/) | Arduino code for the XIAO ESP32-C6 sensor boards | Open `xiao-v2-c6/xiao-v2-c6.ino` in Arduino IDE (same sketch on both boards); see its README for the other versions |
| [`esp32-servo-code/`](esp32-servo-code/) | Arduino code for the regular ESP32 that moves the two arm servos (right GPIO17, left GPIO16) | Open `esp32-servo-code/esp32-servo-code.ino` in Arduino IDE (board: ESP32 Dev Module) |
| [`HW_test-codes/`](HW_test-codes/) | Small sketches to test the servos and the MAX30102 on their own | See its README |
| [`mqtt-receiver/`](mqtt-receiver/) | Optional PC tool: watches the board's MQTT messages, can send test readings | `cd mqtt-receiver`, `npm install`, `npm start` |

### Inside `website/src/`

| Folder | What's in it |
| --- | --- |
| `pages/` | One file per screen / URL (`intro.tsx` → `/intro`, `measuring.tsx`, `result.tsx`, `print.tsx` …) |
| `components/vascguard/` | Shared robot-screen pieces: header/logo, buttons, heart, vital cards, session state; `arms.tsx` = arm poses per screen |
| `lib/` | Logic: `use-sensor.ts` (MQTT connection), `telemetry.ts` (message formats), `servo.ts` (robot arms), `risk.ts` (risk score) |
| `assets/` | Logo image |
| `test/` | Tests (`npm test`) |

## Wi-Fi password

`secrets.h` in each board folder (`esp32c6-code/xiao*`, `esp32-servo-code/`) holds the Wi-Fi name and password. It is git-ignored, so it stays on
this PC. On a fresh clone, copy `secrets.example.h` to `secrets.h` and fill it in.

## Deploy

Pushing to `main` deploys to Vercel; `vercel.json` builds the `website/` folder.
