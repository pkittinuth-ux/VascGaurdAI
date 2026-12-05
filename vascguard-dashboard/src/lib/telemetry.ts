import { z } from "zod";

import type { Reading } from "./risk";

// Messages from the XIAO ESP32-C6, as published to the public HiveMQ broker and read by
// xiao-c6-receiver/server.js. Topic: tensai/max30102/<deviceId>/telemetry. The board's own
// format is one sensor reading per message (numbers may arrive as strings):
//   { "heart_rate": 72, "spo2": 98, "board_temp_c": "32.40", "uptime_ms": 123456 }
// The board has a left and a right fingertip sensor. A message says which side it is from with
// a "side" (or "hand" / "sensor") field of "left"/"right"/"L"/"R", or with left/right in the
// deviceId part of the topic (e.g. tensai/max30102/vascguard-left/telemetry). A message with no
// side is used for both sides. Messages that carry both sides at once are also accepted:
//   { "hr_left": 74, "hr_right": 77, "temp_left_c": 32.6, "temp_right_c": 32.1 }
//   { "left": { "heart_rate": 74, "board_temp_c": 32.6 }, "right": { ... } }

export const MQTT_BROKER_URL = "wss://broker.hivemq.com:8884/mqtt";
export const DEFAULT_TOPIC = "tensai/max30102/+/telemetry";

// Control protocol with the board (firmware: xiao-c6-firmware/vascguard-c6):
//   <base>/status   retained {"state":"online"|"recording"|"offline"} ("offline" is the board's
//                   MQTT last will, so the broker sets it when the board drops off)
//   <base>/cmd      {"cmd":"start","seconds":30} or {"cmd":"stop"}, sent by this web app
//   <base>/telemetry readings, only while recording
// where <base> is tensai/max30102/<deviceId>.

// tensai/max30102/+/telemetry -> tensai/max30102/+/status
export function statusTopicFor(telemetryTopic: string): string {
  return telemetryTopic.replace(/\/telemetry$/u, "/status");
}

// tensai/max30102/<deviceId>/<anything> -> tensai/max30102/<deviceId>
export function deviceBaseOf(topic: string): string {
  return topic.slice(0, topic.lastIndexOf("/"));
}

// Commands this web app sends to <base>/cmd.
export type BoardCommand = { cmd: "start"; seconds: number } | { cmd: "stop" };

const Status = z.object({ state: z.enum(["online", "recording", "offline"]) });
export type BoardState = z.infer<typeof Status>["state"];

export function parseStatus(raw: string): BoardState | null {
  try {
    const parsed = Status.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data.state : null;
  } catch {
    return null;
  }
}

export type Side = "left" | "right";

export interface SideReading {
  hr: number;
  temp: number;
}

// Latest reading of each side, while waiting for the other one.
export interface Sides {
  left: SideReading | null;
  right: SideReading | null;
}

export interface Combined extends Sides {
  reading: Reading | null;
}

export type Telemetry =
  | { kind: "both"; reading: Reading }
  | { kind: "side"; side: Side | null; value: SideReading };

const num = z.coerce.number();
const label = {
  side: z.string().optional(),
  hand: z.string().optional(),
  sensor: z.string().optional(),
};

const SideFields = z.union([
  z.object({ heart_rate: num, board_temp_c: num, ...label }),
  z.object({ heart_rate: num, temp_c: num, ...label }),
  z.object({ hr: num, temp: num, ...label }),
]);
type SideFieldsData = z.infer<typeof SideFields>;

const Flat = z.object({ hr_left: num, hr_right: num, temp_left_c: num, temp_right_c: num });
const Short = z.object({ hrL: num, hrR: num, tL: num, tR: num });
const Nested = z.object({ left: SideFields, right: SideFields });
const Message = z.union([Flat, Short, Nested, SideFields]);

function toSideReading(fields: SideFieldsData): SideReading {
  if ("hr" in fields) {
    return { hr: fields.hr, temp: fields.temp };
  }
  return {
    hr: fields.heart_rate,
    temp: "board_temp_c" in fields ? fields.board_temp_c : fields.temp_c,
  };
}

function sideFromText(text: string): Side | null {
  const t = text.toLowerCase();
  if (t === "l" || t.includes("left") || t.endsWith("-l") || t.endsWith("_l")) {
    return "left";
  }
  if (t === "r" || t.includes("right") || t.endsWith("-r") || t.endsWith("_r")) {
    return "right";
  }
  return null;
}

// The deviceId segment of tensai/max30102/<deviceId>/telemetry.
function deviceIdOf(topic: string): string {
  return topic.split("/")[2] ?? "";
}

function fromMessage(topic: string, d: z.infer<typeof Message>): Telemetry {
  if ("hr_left" in d) {
    return {
      kind: "both",
      reading: { hrLeft: d.hr_left, hrRight: d.hr_right, tempLeft: d.temp_left_c, tempRight: d.temp_right_c },
    };
  }
  if ("hrL" in d) {
    return { kind: "both", reading: { hrLeft: d.hrL, hrRight: d.hrR, tempLeft: d.tL, tempRight: d.tR } };
  }
  if ("left" in d) {
    const left = toSideReading(d.left);
    const right = toSideReading(d.right);
    return {
      kind: "both",
      reading: { hrLeft: left.hr, hrRight: right.hr, tempLeft: left.temp, tempRight: right.temp },
    };
  }
  const tag = d.side ?? d.hand ?? d.sensor;
  const side = tag === undefined ? sideFromText(deviceIdOf(topic)) : sideFromText(tag);
  return { kind: "side", side, value: toSideReading(d) };
}

export function parseTelemetry(topic: string, raw: string): Telemetry | null {
  try {
    const parsed = Message.safeParse(JSON.parse(raw));
    return parsed.success ? fromMessage(topic, parsed.data) : null;
  } catch {
    return null;
  }
}

// Folds one message into the latest left/right readings and returns the combined reading once
// both sides are known.
export function combine(last: Sides, msg: Telemetry): Combined {
  if (msg.kind === "both") {
    const r = msg.reading;
    return {
      left: { hr: r.hrLeft, temp: r.tempLeft },
      right: { hr: r.hrRight, temp: r.tempRight },
      reading: r,
    };
  }
  const left = msg.side === "right" ? last.left : msg.value;
  const right = msg.side === "left" ? last.right : msg.value;
  const reading =
    left !== null && right !== null
      ? { hrLeft: left.hr, hrRight: right.hr, tempLeft: left.temp, tempRight: right.temp }
      : null;
  return { left, right, reading };
}
