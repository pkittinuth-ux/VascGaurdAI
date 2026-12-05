import { createContext, useContext, useMemo, useState } from "react";
import type { ReactNode } from "react";

import type { Outcome, Reading } from "@/lib/risk";
import { useSensor } from "@/lib/use-sensor";
import type { Sensor } from "@/lib/use-sensor";

export const DEFAULT_URL = "ws://192.168.4.1:81";

export type ResultOutcome = Extract<Outcome, { kind: "result" }>;

export interface MeasurementRecord {
  at: Date;
  demo: boolean;
}

// State shared by every page: the live sensor link (it must survive page changes), the
// device address typed on /intro, and the last measurement for /result and /retry.
export interface Session {
  sensor: Sensor;
  url: string;
  setUrl: (url: string) => void;
  avg: Reading | null;
  setAvg: (avg: Reading | null) => void;
  outcome: ResultOutcome | null;
  setOutcome: (outcome: ResultOutcome | null) => void;
  // When the last measurement finished and whether it came from demo mode; printed on the receipt.
  record: MeasurementRecord | null;
  setRecord: (record: MeasurementRecord | null) => void;
}

const SessionContext = createContext<Session | null>(null);

export function SessionProvider({ children }: { children: ReactNode }): ReactNode {
  const sensor = useSensor();
  const [url, setUrl] = useState(DEFAULT_URL);
  const [avg, setAvg] = useState<Reading | null>(null);
  const [outcome, setOutcome] = useState<ResultOutcome | null>(null);
  const [record, setRecord] = useState<MeasurementRecord | null>(null);

  const value = useMemo<Session>(
    () => ({ sensor, url, setUrl, avg, setAvg, outcome, setOutcome, record, setRecord }),
    [sensor, url, avg, outcome, record],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): Session {
  const session = useContext(SessionContext);
  if (session === null) {
    throw new Error("useSession must be used inside <SessionProvider>");
  }
  return session;
}
