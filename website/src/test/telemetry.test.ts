import { describe, expect, it } from "vitest";

import {
  boardsReady,
  combine,
  deviceIdOf,
  parseTelemetry,
  sideOfTopic,
  sidesForUnlabelled,
} from "@/lib/telemetry";

const T = "tensai/max30102/xiao-c6/telemetry";
const empty = { left: null, right: null };

describe("parseTelemetry", () => {
  it("reads the board's own single-sensor format, temperature as a string", () => {
    expect(
      parseTelemetry(T, '{"heart_rate":72,"spo2":98,"board_temp_c":"32.40","uptime_ms":1234}'),
    ).toEqual({ kind: "side", side: null, value: { hr: 72, temp: 32.4 } });
  });

  it("reads the DFRobot board format; no pulse (-1 or 0) shows as 0 bpm", () => {
    expect(
      parseTelemetry(
        T,
        '{"spo2":98,"heart_rate":72,"board_temp_c":32.40,"force_raw":1234,"force_kgf":null,"force_status":"uncalibrated","uptime_ms":5}',
      ),
    ).toEqual({ kind: "side", side: null, value: { hr: 72, temp: 32.4 } });
    expect(
      parseTelemetry(T, '{"spo2":-1,"heart_rate":-1,"board_temp_c":31.2,"force_raw":0}'),
    ).toMatchObject({ value: { hr: 0, temp: 31.2 } });
    expect(
      parseTelemetry(T, '{"side":"right","spo2":0,"heart_rate":0,"board_temp_c":30.5}'),
    ).toEqual({ kind: "side", side: "right", value: { hr: 0, temp: 30.5 } });
  });

  it("takes the side from a side field or from the deviceId in the topic", () => {
    expect(parseTelemetry(T, '{"heart_rate":72,"board_temp_c":32.4,"side":"left"}')).toMatchObject({
      side: "left",
    });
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

  it("keeps a side Not available (null) until it has a reading", () => {
    const out = combine(empty, { kind: "side", side: "left", value: { hr: 70, temp: 31.9 } });
    expect(out.left).toEqual({ hr: 70, temp: 31.9 });
    expect(out.right).toBeNull();
    expect(out.reading).toBeNull();
    const none = combine(out, { kind: "side", side: "left", value: null });
    expect(none.left).toBeNull();
  });

  it("uses an unlabelled reading for both sides", () => {
    const out = combine(empty, { kind: "side", side: null, value: { hr: 72, temp: 32.4 } });
    expect(out.reading).toEqual({ hrLeft: 72, hrRight: 72, tempLeft: 32.4, tempRight: 32.4 });
  });
});

describe("boardsReady", () => {
  it("knows each board's side from its name", () => {
    expect(sideOfTopic("tensai/max30102/xiao-c6-left/status")).toBe("left");
    expect(sideOfTopic("tensai/max30102/xiao-c6-right/status")).toBe("right");
    expect(sideOfTopic("tensai/max30102/AABBCCDDEEFF/status")).toBeNull();
  });

  it("is ready with at least one board", () => {
    expect(boardsReady(new Map())).toBe(false);
    expect(boardsReady(new Map([["a", "left"]]))).toBe(true);
    expect(
      boardsReady(
        new Map([
          ["a", "left"],
          ["b", "right"],
        ]),
      ),
    ).toBe(true);
  });

  it("accepts one board that sends both sides", () => {
    expect(boardsReady(new Map([["a", "both"]]))).toBe(true);
  });
});

describe("v2 XIAO boards (MAC topics, no side)", () => {
  const v2 = "tensai/vascguard/20261207-v2/AABBCCDDEEFF/telemetry";

  it("reads the MAC from the topic", () => {
    expect(deviceIdOf(v2)).toBe("AABBCCDDEEFF");
    expect(deviceIdOf("tensai/max30102/xiao-c6-left/telemetry")).toBe("xiao-c6-left");
  });

  it("reads a v2 message, -1 bpm as 0, and a board with no temperature yet as no reading", () => {
    const msg =
      '{"spo2":-1,"heart_rate":-1,"board_temp_c":31.75,"force_raw":12,"force_kgf":null,"force_status":"uncalibrated","uptime_ms":4000}';
    expect(parseTelemetry(v2, msg)).toEqual({
      kind: "side",
      side: null,
      value: { hr: 0, temp: 31.75 },
    });
    expect(parseTelemetry(v2, '{"spo2":-1,"heart_rate":-1,"board_temp_c":null}')).toEqual({
      kind: "side",
      side: null,
      value: null,
    });
  });

  it("gives a lone board the left side, and with two the lower MAC", () => {
    expect(sidesForUnlabelled(["BBB"], new Set()).get("BBB")).toBe("left");
    const two = sidesForUnlabelled(["BBB", "AAA"], new Set());
    expect(two.get("AAA")).toBe("left");
    expect(two.get("BBB")).toBe("right");
  });

  it("reads the finger board (xiao-finger-c6) as its side, and gives the MAC board the other", () => {
    const finger = "tensai/max30102/xiao-left/telemetry";
    expect(
      parseTelemetry(finger, '{"side":"left","spo2":-1,"heart_rate":-1,"board_temp_c":28.5}'),
    ).toEqual({ kind: "side", side: "left", value: { hr: 0, temp: 28.5 } });
    expect(sidesForUnlabelled(["A0F262773484"], new Set(["left"])).get("A0F262773484")).toBe(
      "right",
    );
  });

  it("gives one board the side that is still free, and follows pinned MACs", () => {
    expect(sidesForUnlabelled(["AAA"], new Set(["left"])).get("AAA")).toBe("right");
    const pinned = new Map<string, "left" | "right">([["AAA", "right"]]);
    expect(sidesForUnlabelled(["AAA"], new Set(), pinned).get("AAA")).toBe("right");
  });
});
