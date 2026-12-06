# Hardware test codes

Small Arduino sketches to check each part on its own before running the robot code in
[`../esp32c6-code/`](../esp32c6-code/). Board for all of them: **XIAO_ESP32C6**. Open the `.ino`,
upload, then open the Serial Monitor at **115200** baud with line ending **Newline**.

| Folder | Tests | Libraries (Library Manager) |
| --- | --- | --- |
| [`servo_st3215_test/`](servo_st3215_test/) | Feetech ST3215-12V serial bus servo | **SCServo** (FT&WS) |
| [`max30102_test/`](max30102_test/) | DFRobot MAX30102 heart-rate / SpO2 module (SEN0344) | **DFRobot_BloodOxygen_S**, **DFRobot_RTU** |

## Servo — `servo_st3215_test.ino`

The ST3215 talks over one half-duplex signal wire, so put a **bus servo adapter** (e.g. Waveshare
Bus Servo Adapter (A) or Feetech FE-URT-1) between it and the XIAO:

| XIAO ESP32-C6 | Bus servo adapter |
| --- | --- |
| D6 (TX, GPIO16) | TX / signal in |
| D7 (RX, GPIO17) | RX / signal out |
| GND | GND |
| — | **12 V** supply into the adapter's power input (never into the XIAO) |

Bus speed is 1 Mbaud (the ST3215 default). On start it scans IDs 0–30 and prints what it finds.
Then type commands:

| Command | What it does |
| --- | --- |
| `scan` | Find servos on the bus |
| `id N` | Choose the servo to test (default 1) |
| `info` | Position, speed, load, voltage, temperature, current |
| `watch` | Print `info` 5× per second until you press Enter |
| `pos P` / `deg D` | Move to position 0–4095 / angle 0–360° |
| `center` | Move to the middle (2048) |
| `sweep` | 1024 ↔ 3072 three times, then back to the middle |
| `speed S` / `acc A` | Move speed (steps/s) / acceleration (0–254) |
| `free` / `lock` | Torque off (turn by hand) / torque on |
| `calib` | Save the **current** position as the new middle — stored in the servo |
| `setid N` | Change the servo's ID — stored in the servo; do it with **one** servo connected |

Nothing found? Check the 12 V supply and GND, then swap the D6/D7 wires.
Every new ST3215 ships as ID 1, so give each servo its own ID (`setid`) before putting several
on the same bus.

## MAX30102 — `max30102_test.ino`

| MAX30102 module | XIAO ESP32-C6 |
| --- | --- |
| SDA | D4 |
| SCL | D5 |
| VCC | 3V3 |
| GND | GND |

1. Scans the I2C bus and lists every address (the module is **0x57**).
2. Tells you whether 0x57 is the DFRobot module or a bare MAX30102 chip (a bare chip needs the
   SparkFun MAX3010x library instead).
3. Prints heart rate, SpO2 and temperature every 4 s. Put a fingertip on the sensor and keep it
   still — the first values take about 8–10 s; `-1` means no reading yet.

Type `scan` to scan again or `restart` to restart the sensor.
