// ==================================================
// HW test: Feetech ST3215-12V serial bus servo — XIAO ESP32-C6
//
// Type commands in the Serial Monitor (115200 baud, "Newline" line ending):
//   help            this list
//   scan            find servos on the bus (IDs 0–30)
//   id N            choose which servo the commands below talk to (default 1)
//   info            position, speed, load, voltage, temperature, current
//   watch           print info 5×/s until you press Enter
//   pos P           move to position P (0–4095, 2048 = middle, 4096 steps = 360°)
//   deg D           move to angle D (0–360°)
//   center          move to the middle (2048)
//   sweep           move 1024 ↔ 3072 three times, printing readings
//   speed S         move speed in steps/s (default 1500, max ~3400)
//   acc A           acceleration 0–254 (×100 steps/s², 0 = max) (default 50)
//   free / lock     torque off (turn it by hand) / torque on (holds position)
//   calib           make the CURRENT position the new middle (2048) — saved in the servo
//   setid N         change the servo's ID to N — saved in the servo. Do it with ONE servo on the bus.
//
// Wiring: the ST3215 uses one half-duplex signal wire, so it needs a bus servo adapter
// (e.g. Waveshare Bus Servo Adapter (A) or Feetech FE-URT-1) between it and the XIAO:
//   XIAO D6 (TX, GPIO16) → adapter TX/RX-in      XIAO D7 (RX, GPIO17) → adapter RX/TX-out
//   XIAO GND → adapter GND                         12 V supply → adapter power in (not the XIAO!)
// If "scan" finds nothing: check the 12 V supply, then swap the D6/D7 wires.
//
// Library: SCServo (FT&WS) — Board: XIAO_ESP32C6
// ==================================================

#include <Arduino.h>
#include <SCServo.h>

// --------------------------------------------------
// Settings
// --------------------------------------------------

constexpr uint32_t SERVO_BAUD = 1000000;  // ST3215 factory default
constexpr int8_t SERVO_RX_PIN = D7;       // GPIO17
constexpr int8_t SERVO_TX_PIN = D6;       // GPIO16

constexpr int SCAN_MAX_ID = 30;
constexpr int POS_MIN = 0;
constexpr int POS_MAX = 4095;
constexpr int POS_CENTER = 2048;

SMS_STS st;

int servoId = 1;
int moveSpeed = 1500;
int moveAcc = 50;

// --------------------------------------------------
// Helpers
// --------------------------------------------------

void printHelp()
{
  Serial.println();
  Serial.println("Commands: help, scan, id N, info, watch, pos P, deg D, center, sweep,");
  Serial.println("          speed S, acc A, free, lock, calib, setid N");
  Serial.printf("Current: id %d, speed %d, acc %d\n", servoId, moveSpeed, moveAcc);
}

void scanBus()
{
  Serial.printf("Scanning IDs 0-%d at %lu baud...\n", SCAN_MAX_ID, (unsigned long)SERVO_BAUD);

  int found = 0;

  for (int id = 0; id <= SCAN_MAX_ID; id++)
  {
    if (st.Ping(id) != -1)
    {
      Serial.printf("  Found servo ID %d\n", id);
      found++;
    }
  }

  if (found == 0)
  {
    Serial.println("  No servo found. Check 12 V power, GND, and try swapping D6/D7.");
  }
  else
  {
    Serial.printf("  %d servo(s) found.\n", found);
  }
}

// Reads everything in one go (FeedBack), then the Read* calls with -1 use that data.
bool printInfo()
{
  if (st.FeedBack(servoId) == -1)
  {
    Serial.printf("ID %d: no answer.\n", servoId);
    return false;
  }

  int pos = st.ReadPos(-1);
  int speed = st.ReadSpeed(-1);
  int load = st.ReadLoad(-1);
  int voltage = st.ReadVoltage(-1);  // 0.1 V
  int temp = st.ReadTemper(-1);      // °C
  int current = st.ReadCurrent(-1);  // ×6.5 mA
  int moving = st.ReadMove(-1);

  Serial.printf(
      "ID %d | pos %4d (%5.1f deg) | speed %5d | load %5.1f%% | %4.1f V | %2d C | %6.1f mA | %s\n",
      servoId,
      pos,
      pos * 360.0f / 4096.0f,
      speed,
      load / 10.0f,
      voltage / 10.0f,
      temp,
      current * 6.5f,
      moving ? "moving" : "still");

  if (voltage > 0 && voltage < 90)
  {
    Serial.println("  Warning: supply below 9 V — the ST3215-12V wants 12 V.");
  }

  return true;
}

void moveTo(int pos)
{
  pos = constrain(pos, POS_MIN, POS_MAX);

  Serial.printf("ID %d -> pos %d (%.1f deg), speed %d, acc %d\n",
                servoId, pos, pos * 360.0f / 4096.0f, moveSpeed, moveAcc);

  if (st.WritePosEx(servoId, pos, moveSpeed, moveAcc) == 0)
  {
    Serial.println("  No answer from servo.");
  }
}

// Waits until the servo stops (or timeout), printing a few readings.
void waitUntilStill(uint32_t timeoutMs)
{
  uint32_t start = millis();

  delay(100);

  while (millis() - start < timeoutMs)
  {
    if (!printInfo())
      return;

    if (st.ReadMove(-1) == 0)
      return;

    delay(200);
  }

  Serial.println("  Still moving after timeout (blocked or too slow?).");
}

void sweep()
{
  for (int i = 0; i < 3; i++)
  {
    moveTo(1024);
    waitUntilStill(4000);
    moveTo(3072);
    waitUntilStill(4000);
  }

  moveTo(POS_CENTER);
  waitUntilStill(4000);
  Serial.println("Sweep done.");
}

void watch()
{
  Serial.println("Watching... press Enter to stop.");

  while (Serial.available() == 0)
  {
    printInfo();
    delay(200);
  }

  while (Serial.available() > 0)
    Serial.read();
}

void changeId(int newId)
{
  if (newId < 0 || newId > 253)
  {
    Serial.println("ID must be 0-253.");
    return;
  }

  Serial.printf("Changing ID %d -> %d...\n", servoId, newId);

  st.unLockEprom(servoId);
  st.writeByte(servoId, SMS_STS_ID, newId);
  st.LockEprom(newId);

  delay(50);

  if (st.Ping(newId) != -1)
  {
    servoId = newId;
    Serial.printf("  Done. Now talking to ID %d.\n", servoId);
  }
  else
  {
    Serial.println("  Servo did not answer on the new ID. Run 'scan'.");
  }
}

void calibrateCenter()
{
  Serial.printf("Setting the current position of ID %d as the middle (2048)...\n", servoId);

  if (st.CalibrationOfs(servoId) == -1)
  {
    Serial.println("  No answer from servo.");
    return;
  }

  delay(50);
  printInfo();
}

// --------------------------------------------------
// Command line
// --------------------------------------------------

void handleCommand(String line)
{
  line.trim();

  if (line.length() == 0)
    return;

  int space = line.indexOf(' ');
  String cmd = space < 0 ? line : line.substring(0, space);
  String arg = space < 0 ? "" : line.substring(space + 1);
  bool hasArg = arg.length() > 0;
  int n = arg.toInt();

  cmd.toLowerCase();

  Serial.print("> ");
  Serial.println(line);

  if (cmd == "help")
    printHelp();
  else if (cmd == "scan")
    scanBus();
  else if (cmd == "id" && hasArg)
  {
    servoId = n;
    Serial.printf("Talking to ID %d.\n", servoId);
    printInfo();
  }
  else if (cmd == "info")
    printInfo();
  else if (cmd == "watch")
    watch();
  else if (cmd == "pos" && hasArg)
  {
    moveTo(n);
    waitUntilStill(5000);
  }
  else if (cmd == "deg" && hasArg)
  {
    moveTo(lround(arg.toFloat() * 4096.0f / 360.0f));
    waitUntilStill(5000);
  }
  else if (cmd == "center")
  {
    moveTo(POS_CENTER);
    waitUntilStill(5000);
  }
  else if (cmd == "sweep")
    sweep();
  else if (cmd == "speed" && hasArg)
  {
    moveSpeed = constrain(n, 1, 4000);
    Serial.printf("Speed %d steps/s.\n", moveSpeed);
  }
  else if (cmd == "acc" && hasArg)
  {
    moveAcc = constrain(n, 0, 254);
    Serial.printf("Acceleration %d.\n", moveAcc);
  }
  else if (cmd == "free")
  {
    st.EnableTorque(servoId, 0);
    Serial.println("Torque OFF — you can turn the horn by hand.");
  }
  else if (cmd == "lock")
  {
    st.EnableTorque(servoId, 1);
    Serial.println("Torque ON — holding position.");
  }
  else if (cmd == "calib")
    calibrateCenter();
  else if (cmd == "setid" && hasArg)
    changeId(n);
  else
    Serial.println("Unknown command. Type 'help'.");
}

// --------------------------------------------------
// Setup / Loop
// --------------------------------------------------

void setup()
{
  Serial.begin(115200);

  delay(1500);

  Serial.println();
  Serial.println("=== HW test: Feetech ST3215-12V servo ===");
  Serial.printf("Bus: Serial1 %lu baud, TX D6 (GPIO16), RX D7 (GPIO17)\n",
                (unsigned long)SERVO_BAUD);

  Serial1.begin(SERVO_BAUD, SERIAL_8N1, SERVO_RX_PIN, SERVO_TX_PIN);
  st.pSerial = &Serial1;

  delay(200);

  scanBus();
  printInfo();
  printHelp();
}

void loop()
{
  if (Serial.available() > 0)
  {
    handleCommand(Serial.readStringUntil('\n'));
  }
}
