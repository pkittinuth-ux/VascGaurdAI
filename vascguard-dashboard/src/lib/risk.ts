export interface Reading {
  hrLeft: number;
  hrRight: number;
  tempLeft: number;
  tempRight: number;
}

export type RiskLevel = "low" | "medium" | "high";

export type Outcome = { kind: "retry" } | { kind: "result"; level: RiskLevel; score: number };

// Minimum pulse (BPM) for a valid reading, per the screen flow.
export const MIN_VALID_BPM = 50;

export function averageReadings(samples: ReadonlyArray<Reading>): Reading | null {
  if (samples.length === 0) {
    return null;
  }
  const sum = samples.reduce(
    (acc, s) => ({
      hrLeft: acc.hrLeft + s.hrLeft,
      hrRight: acc.hrRight + s.hrRight,
      tempLeft: acc.tempLeft + s.tempLeft,
      tempRight: acc.tempRight + s.tempRight,
    }),
    { hrLeft: 0, hrRight: 0, tempLeft: 0, tempRight: 0 },
  );
  const n = samples.length;
  return {
    hrLeft: sum.hrLeft / n,
    hrRight: sum.hrRight / n,
    tempLeft: sum.tempLeft / n,
    tempRight: sum.tempRight / n,
  };
}

// Pulse below MIN_VALID_BPM on either side means a bad reading (retry).
// Otherwise risk comes from left/right asymmetry in pulse and fingertip temperature.
export function analyze(r: Reading): Outcome {
  if (r.hrLeft < MIN_VALID_BPM || r.hrRight < MIN_VALID_BPM) {
    return { kind: "retry" };
  }
  const hrDiff = Math.abs(r.hrLeft - r.hrRight);
  const tempDiff = Math.abs(r.tempLeft - r.tempRight);
  const score = Math.min(100, Math.round(hrDiff * 4 + tempDiff * 40));
  let level: RiskLevel = "low";
  if (score >= 60) {
    level = "high";
  } else if (score >= 30) {
    level = "medium";
  }
  return { kind: "result", level, score };
}
