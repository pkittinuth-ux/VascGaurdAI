import { describe, expect, it } from "vitest";

import { combine, parseTelemetry } from "@/lib/telemetry";

const T = "tensai/max30102/xiao-c6/telemetry";
const empty = { left: null, right: null };

describe("parseTelemetry", () => {
  it("reads the board's own single-sensor format, temperature as a string", () => {
    expect(
      parseTelemetry(T, '{"heart_rate":72,"spo2":98,"board_temp_c":"32.40","uptime_ms":1234}'),
    ).toEqual({ kind: "side", side: null, value: { hr: 72, temp: 32.4 } });
  });

  it("takes the side from a side field or from the deviceId in the topic", () => {
    expect(
      parseTelemetry(T, '{"heart_rate":72,"board_temp_c":32.4,"side":"left"}'),
    ).toMatchObject({ side: "left" });
    expect(
      parseTelemetry(
        "tensai/max30102/vascguard-right/telemetry",
        '{"heart_rate":72,"board_temp_c":32.4}',
      ),
    ).toMatchObject({ side: "right" });
  });

  it("reads messages that carry both sides", () => {
    const reading = { hrLeft: 74, hrRight: 77, tempLeft: 32.6, tempRight: 32.1 };
    expect(
      parseTelemetry(T, '{"hr_left":74,"hr_right":77,"temp_left_c":32.6,"temp_right_c":"32.1"}'),
    ).toEqual({ kind: "both", reading });
    expect(
      parseTelemetry(
        T,
        '{"left":{"heart_rate":74,"board_temp_c":32.6},"right":{"heart_rate":77,"temp_c":32.1}}',
      ),
    ).toEqual({ kind: "both", reading });
  });

  it("ignores bad JSON and unrelated messages", () => {
    expect(parseTelemetry(T, "not json")).toBeNull();
    expect(parseTelemetry(T, '{"hello":1}')).toBeNull();
  });
});

describe("combine", () => {
  it("waits for both sides, then pairs the latest of each", () => {
    const l = combine(empty, { kind: "side", side: "left", value: { hr: 74, temp: 32.6 } });
    expect(l.reading).toBeNull();
    const r = combine(l, { kind: "side", side: "right", value: { hr: 77, temp: 32.1 } });
    expect(r.reading).toEqual({ hrLeft: 74, hrRight: 77, tempLeft: 32.6, tempRight: 32.1 });
  });

  it("uses an unlabelled reading for both sides", () => {
    const out = combine(empty, { kind: "side", side: null, value: { hr: 72, temp: 32.4 } });
    expect(out.reading).toEqual({ hrLeft: 72, hrRight: 72, tempLeft: 32.4, tempRight: 32.4 });
  });
});
