import type { MqttClient, OnMessageCallback } from "mqtt";
import { z } from "zod";

import { MQTT_BROKER_URL } from "./telemetry";

// The robot's two arm servos are driven by a separate ESP32 (firmware: esp32-servo-code/),
// left servo on GPIO17, right on GPIO16. It listens on the same public HiveMQ broker:
//   <base>/cmd     {"cmd":"move","deg":120}  — both arms to 120°
//   <base>/status  {"state":"online","left":120,"right":120} — sent after it has arrived
//                  (retained; "offline" is its last will)
export const SERVO_BASE = "tensai/vascguard/servo";

const CONNECT_TIMEOUT_MS = 6000;
// Time for the arms to reach the angle (90°/s, so 180° takes 2 s) and the board to answer.
const ANSWER_TIMEOUT_MS = 5000;

export const SERVO_MIN_DEG = 0;
export const SERVO_MAX_DEG = 180;

// moved: the board says it got there. no-answer: sent, but the board didn't confirm
// (off, or not on Wi-Fi). failed: couldn't reach the broker.
export type ServoResult = "moved" | "no-answer" | "failed";

const Arrived = z.object({
  state: z.literal("online"),
  left: z.coerce.number(),
  right: z.coerce.number(),
});

interface ServoLink {
  client: MqttClient | null;
}

// One broker connection for the servo board, kept open between moves (also in demo mode,
// which has no sensor connection).
const link: ServoLink = { client: null };

async function servoClient(): Promise<MqttClient | null> {
  const existing = link.client;
  if (existing !== null && existing.connected) {
    return existing;
  }
  existing?.end(true);
  link.client = null;
  // Loaded on demand, like the sensor connection.
  const { connect } = await import("mqtt");
  const mc = connect(MQTT_BROKER_URL, {
    clientId: `vascguard-web-servo-${Math.random().toString(16).slice(2, 8)}`,
    clean: true,
    connectTimeout: CONNECT_TIMEOUT_MS,
    reconnectPeriod: 3000,
  });
  link.client = mc;
  return new Promise((resolve) => {
    const giveUp = window.setTimeout(() => {
      resolve(null);
    }, CONNECT_TIMEOUT_MS);
    mc.once("connect", () => {
      window.clearTimeout(giveUp);
      resolve(mc);
    });
  });
}

export function clampDeg(deg: number): number {
  return Math.round(Math.min(SERVO_MAX_DEG, Math.max(SERVO_MIN_DEG, deg)));
}

// Sends both arms to `deg` and waits for the board to say it has arrived.
export async function moveServos(deg: number): Promise<ServoResult> {
  const mc = await servoClient();
  if (mc === null) {
    return "failed";
  }
  const target = clampDeg(deg);
  const statusTopic = `${SERVO_BASE}/status`;
  return new Promise((resolve) => {
    let giveUp = 0;
    const finish = (result: ServoResult): void => {
      window.clearTimeout(giveUp);
      mc.removeListener("message", onMessage);
      resolve(result);
    };
    const onMessage: OnMessageCallback = (topic, payload, packet) => {
      // A retained status is from before this move.
      if (topic !== statusTopic || packet.retain) {
        return;
      }
      try {
        const parsed = Arrived.safeParse(JSON.parse(payload.toString()));
        if (parsed.success && parsed.data.left === target && parsed.data.right === target) {
          finish("moved");
        }
      } catch {
        // Not JSON: ignore.
      }
    };
    giveUp = window.setTimeout(() => {
      finish("no-answer");
    }, ANSWER_TIMEOUT_MS);
    mc.on("message", onMessage);
    mc.subscribe(statusTopic, () => {
      mc.publish(`${SERVO_BASE}/cmd`, JSON.stringify({ cmd: "move", deg: target }));
    });
  });
}
