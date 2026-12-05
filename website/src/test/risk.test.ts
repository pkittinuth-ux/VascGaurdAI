import { describe, expect, it } from "vitest";

import { analyze } from "@/lib/risk";

describe("analyze", () => {
  it("asks for a retry when pulse is below 50 BPM", () => {
    expect(analyze({ hrLeft: 45, hrRight: 72, tempLeft: 32, tempRight: 32 })).toEqual({
      kind: "retry",
    });
  });
  it("is low risk for symmetric readings", () => {
    expect(analyze({ hrLeft: 72, hrRight: 73, tempLeft: 32.4, tempRight: 32.5 })).toMatchObject({
      level: "low",
    });
  });
  it("is high risk for strong asymmetry", () => {
    expect(analyze({ hrLeft: 72, hrRight: 85, tempLeft: 33, tempRight: 31.5 })).toMatchObject({
      level: "high",
    });
  });
});
