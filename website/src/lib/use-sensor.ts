import { useCallback, useEffect, useRef, useState } from "react";
import type { MqttClient } from "mqtt";

import type { Reading } from "./risk";
import {
  combine,
  deviceBaseOf,
  MQTT_BROKER_URL,
  parseStatus,
  parseTelemetry,
  statusTopicFor,
} from "./telemetry";
import type { BoardCommand, Sides } from "./telemetry";

export type SensorMode = "device" | "demo";

export interface Sensor {
  live: Reading | null;
  mode: SensorMode | null;
  connect: (topic: string) => Promise<boolean>;
  // Tell the board to record for `seconds` (no-op in demo mode); readings then arrive in `live`.
  startRecording: (seconds: number) => void;
  stopRecording: () => void;
  startDemo: () => void;
  disconnect: () => void;
}

// How long to wait for the board to say it is online before giving up.
const BOARD_TIMEOUT_MS = 10_000;

const NO_SIDES: Sides = { left: null, right: null };

// Talks to the XIAO ESP32-C6 through the public HiveMQ broker, straight from the browser over
// secure WebSocket (wss), so it also works from the https site on Vercel. "Connected" means the
// board itself reported online (its retained status message) or sent a reading — not just that
// the broker answered. The board only streams readings after startRecording().
export function useSensor(): Sensor {
  const [live, setLive] = useState<Reading | null>(null);
  const [mode, setMode] = useState<SensorMode | null>(null);
  const client = useRef<MqttClient | null>(null);
  // tensai/max30102/<deviceId> of the board that answered; commands go to <base>/cmd.
  const board = useRef<string | null>(null);
  const sides = useRef<Sides>(NO_SIDES);
  // Bumped on every connect/disconnect so a slower, superseded connect gives up.
  const attempt = useRef(0);
  const timer = useRef<number | null>(null);

  const send = useCallback((cmd: BoardCommand): void => {
    const mc = client.current;
    if (mc !== null && board.current !== null) {
      mc.publish(`${board.current}/cmd`, JSON.stringify(cmd));
    }
  }, []);

  const disconnect = useCallback((): void => {
    attempt.current += 1;
    const mc = client.current;
    if (mc !== null) {
      send({ cmd: "stop" });
      // Not forced, so the stop command is flushed before the socket closes.
      mc.end();
    }
    client.current = null;
    board.current = null;
    sides.current = NO_SIDES;
    if (timer.current !== null) {
      window.clearInterval(timer.current);
      timer.current = null;
    }
    setMode(null);
    setLive(null);
  }, [send]);

  const connect = useCallback(
    async (topic: string): Promise<boolean> => {
      disconnect();
      const mine = attempt.current;
      // Loaded on demand: the mqtt browser bundle is only needed once someone starts a test.
      const { connect: mqttConnect } = await import("mqtt");
      if (mine !== attempt.current) {
        return false;
      }
      return new Promise((resolve) => {
        let settled = false;
        const mc = mqttConnect(MQTT_BROKER_URL, {
          clientId: `vascguard-web-${Math.random().toString(16).slice(2, 8)}`,
          clean: true,
          connectTimeout: 8000,
          reconnectPeriod: 3000,
        });
        client.current = mc;
        const current = (): boolean => client.current === mc && mine === attempt.current;

        let giveUp = 0;
        const finish = (ok: boolean): void => {
          if (settled) {
            return;
          }
          settled = true;
          window.clearTimeout(giveUp);
          if (ok) {
            setMode("device");
          } else {
            mc.end(true);
            if (client.current === mc) {
              client.current = null;
            }
          }
          resolve(ok);
        };
        giveUp = window.setTimeout(() => {
          finish(false);
        }, BOARD_TIMEOUT_MS);

        const statusTopic = statusTopicFor(topic);
        mc.on("connect", () => {
          mc.subscribe([topic, statusTopic], (err) => {
            if (err !== null) {
              finish(false);
            }
          });
        });
        mc.on("message", (msgTopic, payload) => {
          if (!current()) {
            return;
          }
          const raw = payload.toString();
          if (msgTopic.endsWith("/status")) {
            const state = parseStatus(raw);
            if (state === "online" || state === "recording") {
              board.current ??= deviceBaseOf(msgTopic);
              finish(true);
            }
            return;
          }
          const msg = parseTelemetry(msgTopic, raw);
          if (msg === null) {
            return;
          }
          // Boards without the status/cmd protocol just stream readings: accept those too.
          board.current ??= deviceBaseOf(msgTopic);
          const next = combine(sides.current, msg);
          sides.current = { left: next.left, right: next.right };
          if (next.reading !== null) {
            setLive(next.reading);
          }
          finish(true);
        });
      });
    },
    [disconnect],
  );

  const startRecording = useCallback(
    (seconds: number): void => {
      // Drop anything from before this run so only fresh readings are sampled.
      sides.current = NO_SIDES;
      if (client.current !== null) {
        setLive(null);
      }
      send({ cmd: "start", seconds });
    },
    [send],
  );

  const stopRecording = useCallback((): void => {
    send({ cmd: "stop" });
  }, [send]);

  const startDemo = useCallback((): void => {
    disconnect();
    setMode("demo");
    const jitter = (b: number, s: number): number => b + (Math.random() - 0.5) * s;
    timer.current = window.setInterval(() => {
      setLive({
        hrLeft: Math.round(jitter(74, 4)),
        hrRight: Math.round(jitter(77, 4)),
        tempLeft: Number(jitter(32.6, 0.3).toFixed(1)),
        tempRight: Number(jitter(32.1, 0.3).toFixed(1)),
      });
    }, 500);
  }, [disconnect]);

  useEffect(() => disconnect, [disconnect]);

  return { live, mode, connect, startRecording, stopRecording, startDemo, disconnect };
}
