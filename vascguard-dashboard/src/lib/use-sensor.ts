import { z } from "zod";
import { useCallback, useEffect, useRef, useState } from "react";

import type { Reading } from "./risk";

export type SensorMode = "device" | "demo";

export interface Sensor {
  live: Reading | null;
  mode: SensorMode | null;
  connect: (url: string) => Promise<boolean>;
  startDemo: () => void;
  disconnect: () => void;
}

const Payload = z.object({ hrL: z.number(), hrR: z.number(), tL: z.number(), tR: z.number() });

function parseReading(raw: string): Reading | null {
  try {
    const d = Payload.safeParse(JSON.parse(raw));
    if (!d.success) {
      return null;
    }
    return { hrLeft: d.data.hrL, hrRight: d.data.hrR, tempLeft: d.data.tL, tempRight: d.data.tR };
  } catch {
    return null;
  }
}

// Reads fingertip data from the ESP32 over WebSocket: JSON {hrL, hrR, tL, tR} per message.
export function useSensor(): Sensor {
  const [live, setLive] = useState<Reading | null>(null);
  const [mode, setMode] = useState<SensorMode | null>(null);
  const ws = useRef<WebSocket | null>(null);
  const timer = useRef<number | null>(null);

  const disconnect = useCallback((): void => {
    ws.current?.close();
    ws.current = null;
    if (timer.current !== null) {
      window.clearInterval(timer.current);
      timer.current = null;
    }
    setMode(null);
    setLive(null);
  }, []);

  const connect = useCallback(
    (url: string): Promise<boolean> =>
      new Promise((resolve) => {
        disconnect();
        let settled = false;
        const finish = (ok: boolean): void => {
          if (!settled) {
            settled = true;
            resolve(ok);
          }
        };
        try {
          const sock = new WebSocket(url);
          const t = window.setTimeout(() => {
            sock.close();
            finish(false);
          }, 4000);
          sock.addEventListener("open", (): void => {
            window.clearTimeout(t);
            ws.current = sock;
            setMode("device");
            finish(true);
          });
          sock.addEventListener("error", (): void => {
            window.clearTimeout(t);
            finish(false);
          });
          sock.addEventListener("message", (e: MessageEvent<string>): void => {
            const r = parseReading(e.data);
            if (r !== null) {
              setLive(r);
            }
          });
          sock.addEventListener("close", (): void => {
            if (ws.current === sock) {
              ws.current = null;
              setMode(null);
            }
          });
        } catch {
          finish(false);
        }
      }),
    [disconnect],
  );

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

  return { live, mode, connect, startDemo, disconnect };
}
