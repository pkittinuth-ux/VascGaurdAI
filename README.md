# VascGuard AI

Fingertip pulse and temperature screening robot: a touch-screen website plus an ESP32-C6 board
with MAX30102 sensors, talking over MQTT. Live site: https://vascgaurd.vercel.app

## Where things are

| Folder | What it is | How to use it |
| --- | --- | --- |
| [`website/`](website/) | The VascGuard robot screen (React, TanStack Start) | `cd website`, `npm install`, `npm run dev` |
| [`esp32c6-code/`](esp32c6-code/) | Arduino code for the XIAO ESP32-C6 board | Open `esp32c6-code/esp32c6-code.ino` in Arduino IDE |
| [`mqtt-receiver/`](mqtt-receiver/) | Optional PC tool: watches the board's MQTT messages, can send test readings | `cd mqtt-receiver`, `npm install`, `npm start` |

### Inside `website/src/`

| Folder | What's in it |
| --- | --- |
| `pages/` | One file per screen / URL (`intro.tsx` → `/intro`, `measuring.tsx`, `result.tsx`, `print.tsx` …) |
| `components/vascguard/` | Shared robot-screen pieces: header/logo, buttons, heart, vital cards, session state |
| `lib/` | Logic: `use-sensor.ts` (MQTT connection), `telemetry.ts` (message formats), `risk.ts` (risk score) |
| `assets/` | Logo image |
| `test/` | Tests (`npm test`) |

## Wi-Fi password

`esp32c6-code/secrets.h` holds the Wi-Fi name and password. It is git-ignored, so it stays on
this PC. On a fresh clone, copy `secrets.example.h` to `secrets.h` and fill it in.

## Deploy

Pushing to `main` deploys to Vercel; `vercel.json` builds the `website/` folder.
