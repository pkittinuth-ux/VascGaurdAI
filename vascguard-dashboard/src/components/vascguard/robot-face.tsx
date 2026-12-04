import { useCallback, useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Hand,
  Plug,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Stethoscope,
  WifiOff,
} from "lucide-react";

import { analyze, averageReadings } from "@/lib/risk";
import type { Outcome, Reading, RiskLevel } from "@/lib/risk";
import { useSensor } from "@/lib/use-sensor";
import { cn } from "@/lib/utils";

import { EcgLine, Logo, Ring, TouchButton, VitalCard } from "./parts";

type Screen =
  "idle" | "intro" | "connecting" | "notFound" | "guide" | "measuring" | "retry" | "result";

const DEFAULT_URL = "ws://192.168.4.1:81";
const GUIDE_SECONDS = 10;
const MEASURE_SECONDS = 30;

const RISK_INFO: Record<
  RiskLevel,
  { th: string; en: string; advice: string; tone: string; Icon: typeof CheckCircle2 }
> = {
  low: {
    th: "ความเสี่ยงต่ำ",
    en: "LOW RISK",
    advice: "เยี่ยมมาก! สุขภาพหลอดเลือดอยู่ในเกณฑ์ดี",
    tone: "bg-success",
    Icon: CheckCircle2,
  },
  medium: {
    th: "ความเสี่ยงปานกลาง",
    en: "MEDIUM RISK",
    advice: "แนะนำให้ตรวจซ้ำอีกครั้งเพื่อยืนยันผล",
    tone: "bg-warning",
    Icon: AlertTriangle,
  },
  high: {
    th: "ความเสี่ยงสูง",
    en: "HIGH RISK",
    advice: "แนะนำให้ไปพบแพทย์เพื่อตรวจวินิจฉัยเพิ่มเติม",
    tone: "bg-pulse",
    Icon: ShieldAlert,
  },
};

function useCountdown(active: boolean, seconds: number, onDone: () => void): number {
  const [left, setLeft] = useState(seconds);
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    setLeft(seconds);
    const id = window.setInterval(() => {
      if (!active) {
        return;
      }
      setLeft((v) => {
        if (v <= 1) {
          window.clearInterval(id);
          window.setTimeout(() => {
            done.current();
          }, 0);
          return 0;
        }
        return v - 1;
      });
    }, 1000);
    return (): void => {
      window.clearInterval(id);
    };
  }, [active, seconds]);
  return left;
}

function Shell({ children, onHome }: { children: ReactNode; onHome?: () => void }): ReactNode {
  return (
    <div className="flex h-full flex-col px-10 py-6">
      <header className="flex items-center justify-between">
        <Logo />
        {onHome !== undefined && (
          <button
            type="button"
            onClick={onHome}
            className="glass rounded-full px-5 py-2 text-sm font-medium text-brand-deep active:scale-95"
          >
            กลับหน้าแรก
          </button>
        )}
      </header>
      <main className="flex min-h-0 flex-1 animate-rise items-center">{children}</main>
    </div>
  );
}

export function RobotFace(): ReactNode {
  const sensor = useSensor();
  const [screen, setScreen] = useState<Screen>("idle");
  const [url, setUrl] = useState(DEFAULT_URL);
  const [outcome, setOutcome] = useState<Extract<Outcome, { kind: "result" }> | null>(null);
  const [avg, setAvg] = useState<Reading | null>(null);
  const samples = useRef<Array<Reading>>([]);

  useEffect(() => {
    if (screen === "measuring" && sensor.live !== null) {
      samples.current.push(sensor.live);
    }
  }, [sensor.live, screen]);

  const goHome = useCallback((): void => {
    sensor.disconnect();
    setScreen("idle");
  }, [sensor]);

  const tryConnect = async (): Promise<void> => {
    setScreen("connecting");
    const ok = await sensor.connect(url);
    setScreen(ok ? "guide" : "notFound");
  };

  const startMeasure = useCallback((): void => {
    samples.current = [];
    setScreen("measuring");
  }, []);

  const finishMeasure = useCallback((): void => {
    const a = averageReadings(samples.current);
    setAvg(a);
    const res: Outcome = a === null ? { kind: "retry" } : analyze(a);
    if (res.kind === "retry") {
      setScreen("retry");
    } else {
      setOutcome(res);
      setScreen("result");
    }
  }, []);

  const guideLeft = useCountdown(screen === "guide", GUIDE_SECONDS, startMeasure);
  const measureLeft = useCountdown(screen === "measuring", MEASURE_SECONDS, finishMeasure);

  return (
    <div className="screen-bg grid h-screen w-screen place-items-center overflow-hidden">
      <div className="relative aspect-video max-h-screen w-full max-w-[calc(100vh*16/9)] overflow-hidden">
        {screen === "idle" && (
          <button
            type="button"
            onClick={() => {
              setScreen("intro");
            }}
            className="flex size-full flex-col items-center justify-center bg-brand-deep"
          >
            <div className="flex gap-[14%] w-full justify-center">
              {[0, 1].map((i) => (
                <svg
                  key={i}
                  viewBox="0 0 100 60"
                  className="w-[18%] animate-blink text-brand drop-shadow-[0_0_24px_var(--brand)]"
                >
                  <path
                    d="M10 50 Q50 0 90 50"
                    stroke="currentColor"
                    strokeWidth="12"
                    strokeLinecap="round"
                    fill="none"
                  />
                </svg>
              ))}
            </div>
            <div className="mt-[5%] flex w-[40%] justify-between px-[2%]">
              <span className="h-4 w-14 rounded-full bg-pulse/50 blur-sm" />
              <span className="h-4 w-14 rounded-full bg-pulse/50 blur-sm" />
            </div>
            <svg viewBox="0 0 100 30" className="mt-2 w-[10%] text-brand">
              <path
                d="M10 5 Q50 40 90 5"
                stroke="currentColor"
                strokeWidth="9"
                strokeLinecap="round"
                fill="none"
              />
            </svg>
            <p className="mt-[5%] animate-pulse text-lg text-primary-foreground/70">
              แตะหน้าจอเพื่อเริ่มต้น
            </p>
          </button>
        )}

        {screen === "intro" && (
          <Shell>
            <div className="grid w-full grid-cols-[1.2fr_1fr] items-center gap-12">
              <div>
                <span className="inline-flex items-center gap-2 rounded-full bg-brand/10 px-4 py-1.5 text-sm font-medium text-brand">
                  <Sparkles className="size-4" /> AI Vascular Screening
                </span>
                <h1 className="mt-4 text-5xl leading-tight font-bold text-brand-deep">
                  หุ่นยนต์คัดกรอง
                  <br />
                  ความเสี่ยง<span className="text-brand">หลอดเลือดส่วนปลาย</span>
                </h1>
                <p className="mt-5 max-w-xl text-xl text-muted-foreground">
                  ตรวจแบบไม่รุกล้ำ
                  ด้วยการวิเคราะห์ความสมมาตรของสัญญาณชีพจรและอุณหภูมิจากปลายนิ้วทั้งสองข้าง
                </p>
                <div className="mt-6 flex flex-wrap gap-3 text-base text-brand-deep">
                  {["ตรวจไว", "แม่นยำ", "ไม่เจ็บ", "รู้ผลใน 30 วินาที"].map((t) => (
                    <span key={t} className="glass rounded-full px-4 py-1.5">
                      {t}
                    </span>
                  ))}
                </div>
                <div className="mt-8 flex items-center gap-4">
                  <TouchButton variant="danger" onClick={() => void tryConnect()}>
                    <Stethoscope className="size-7" /> เริ่มการทำงาน
                  </TouchButton>
                </div>
                <label className="mt-6 flex items-center gap-2 text-sm text-muted-foreground">
                  <Plug className="size-4" /> อุปกรณ์:
                  <input
                    value={url}
                    onChange={(e) => {
                      setUrl(e.target.value);
                    }}
                    className="glass rounded-lg px-3 py-1 font-mono text-xs text-brand-deep"
                    aria-label="ที่อยู่อุปกรณ์"
                  />
                </label>
              </div>
              <div className="glass relative grid aspect-square place-items-center rounded-[3rem]">
                <HeartIllustration />
              </div>
            </div>
          </Shell>
        )}

        {screen === "connecting" && (
          <Shell>
            <div className="mx-auto flex flex-col items-center gap-6 text-center">
              <div className="relative grid size-40 place-items-center">
                <span className="absolute inset-0 animate-ripple rounded-full border-4 border-brand" />
                <Plug className="size-16 text-brand" />
              </div>
              <h2 className="text-4xl font-bold text-brand-deep">กำลังเชื่อมต่ออุปกรณ์...</h2>
              <p className="text-xl text-muted-foreground">กรุณารอสักครู่</p>
            </div>
          </Shell>
        )}

        {screen === "notFound" && (
          <Shell onHome={goHome}>
            <div className="mx-auto flex max-w-2xl flex-col items-center gap-5 text-center">
              <div className="grid size-32 place-items-center rounded-full bg-pulse/10">
                <WifiOff className="size-16 text-pulse" />
              </div>
              <h2 className="text-4xl font-bold text-brand-deep">ไม่พบการเชื่อมต่ออุปกรณ์</h2>
              <p className="text-xl text-muted-foreground">
                กรุณาตรวจสอบเซนเซอร์ที่ปลายแขนหุ่นยนต์ แล้วลองเชื่อมต่ออีกครั้ง
              </p>
              <div className="mt-4 flex gap-4">
                <TouchButton onClick={() => void tryConnect()}>
                  <RotateCcw className="size-6" /> เชื่อมต่ออีกครั้ง
                </TouchButton>
                <TouchButton
                  variant="ghost"
                  onClick={() => {
                    sensor.startDemo();
                    setScreen("guide");
                  }}
                >
                  โหมดสาธิต
                </TouchButton>
              </div>
            </div>
          </Shell>
        )}

        {screen === "guide" && (
          <Shell onHome={goHome}>
            <div className="grid w-full grid-cols-[1fr_1.1fr] items-center gap-12">
              <div className="glass relative grid aspect-[4/3] place-items-center rounded-[3rem]">
                <div className="flex items-end gap-10">
                  <Hand className="size-28 -scale-x-100 text-brand" />
                  <div className="grid size-28 place-items-center rounded-full bg-brand-deep text-4xl font-bold text-primary-foreground">
                    {MEASURE_SECONDS}s
                  </div>
                  <Hand className="size-28 text-brand" />
                </div>
                <EcgLine className="absolute bottom-8 h-12 w-3/4" />
              </div>
              <div>
                <h2 className="text-4xl font-bold text-brand-deep">วิธีการตรวจสอบสุขภาพ</h2>
                <ol className="mt-6 space-y-4">
                  {[
                    "วางนิ้วชี้ทั้งสองข้างที่ปลายแขนของหุ่นยนต์",
                    `ระบบจะตรวจวัดเป็นเวลา ${MEASURE_SECONDS} วินาที กรุณาอยู่นิ่ง ๆ`,
                    "เมื่อได้ยินเสียงสัญญาณ ให้เอานิ้วออกเพื่อประมวลผล",
                  ].map((t, i) => (
                    <li key={t} className="flex items-center gap-4 text-xl text-brand-deep">
                      <span className="grid size-11 shrink-0 place-items-center rounded-full bg-brand text-lg font-bold text-primary-foreground">
                        {i + 1}
                      </span>
                      {t}
                    </li>
                  ))}
                </ol>
                <TouchButton variant="danger" className="mt-8" onClick={startMeasure}>
                  เริ่มตรวจทันที · อัตโนมัติใน {guideLeft} วินาที
                </TouchButton>
              </div>
            </div>
          </Shell>
        )}

        {screen === "measuring" && (
          <Shell>
            <div className="grid w-full grid-cols-[1fr_auto_1fr] items-center gap-10">
              <VitalCard
                side="ปลายนิ้วซ้าย"
                hr={sensor.live?.hrLeft ?? null}
                temp={sensor.live?.tempLeft ?? null}
              />
              <div className="flex flex-col items-center gap-4">
                <Ring value={measureLeft} total={MEASURE_SECONDS} label="วินาที" />
                <div className="text-center">
                  <div className="text-2xl font-semibold text-brand-deep">
                    กำลังบันทึกค่าชีพจรและอุณหภูมิ
                  </div>
                  <div className="text-lg text-muted-foreground">กรุณาวางนิ้วนิ่ง ๆ</div>
                </div>
              </div>
              <VitalCard
                side="ปลายนิ้วขวา"
                hr={sensor.live?.hrRight ?? null}
                temp={sensor.live?.tempRight ?? null}
              />
            </div>
          </Shell>
        )}

        {screen === "retry" && (
          <Shell onHome={goHome}>
            <div className="mx-auto flex max-w-2xl flex-col items-center gap-5 text-center">
              <div className="grid size-32 place-items-center rounded-full bg-warning/20">
                <AlertTriangle className="size-16 text-warning" />
              </div>
              <h2 className="text-4xl font-bold text-brand-deep">กรุณาตรวจใหม่อีกครั้ง</h2>
              <p className="text-xl text-muted-foreground">
                สัญญาณชีพจรอ่อนเกินไป
                {avg === null ? "" : ` (${Math.round(Math.min(avg.hrLeft, avg.hrRight))} bpm)`}{" "}
                กรุณาวางนิ้วให้แนบสนิทกับเซนเซอร์
              </p>
              <TouchButton
                variant="danger"
                className="mt-4"
                onClick={() => {
                  setScreen("guide");
                }}
              >
                <RotateCcw className="size-6" /> ลองอีกครั้ง
              </TouchButton>
            </div>
          </Shell>
        )}

        {screen === "result" && outcome !== null && avg !== null && (
          <ResultView
            level={outcome.level}
            score={outcome.score}
            avg={avg}
            onRetry={() => {
              setScreen("guide");
            }}
            onHome={goHome}
          />
        )}
      </div>
    </div>
  );
}

function ResultView({
  level,
  score,
  avg,
  onRetry,
  onHome,
}: {
  level: RiskLevel;
  score: number;
  avg: Reading;
  onRetry: () => void;
  onHome: () => void;
}): ReactNode {
  const info = RISK_INFO[level];
  return (
    <Shell onHome={onHome}>
      <div className="grid w-full grid-cols-[1fr_1.3fr] gap-8">
        <div
          className={cn(
            "flex flex-col items-center justify-center rounded-[2.5rem] p-8 text-center text-primary-foreground",
            info.tone,
          )}
        >
          <div className="text-sm tracking-[0.3em] opacity-80">AI ANALYSIS</div>
          <info.Icon className="my-4 size-24" />
          <div className="text-5xl font-bold">{info.en}</div>
          <div className="mt-1 text-2xl">{info.th}</div>
          <div className="mt-4 rounded-full bg-background/25 px-5 py-1 text-lg">
            คะแนนความเสี่ยง {score}/100
          </div>
        </div>
        <div className="flex flex-col gap-5">
          <div className="glass rounded-3xl p-6">
            <div className="text-sm text-muted-foreground">คำแนะนำ</div>
            <div className="mt-1 text-2xl font-semibold text-brand-deep">{info.advice}</div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            {[
              ["ชีพจร ซ้าย / ขวา", `${Math.round(avg.hrLeft)} / ${Math.round(avg.hrRight)}`, "bpm"],
              [
                "อุณหภูมิ ซ้าย / ขวา",
                `${avg.tempLeft.toFixed(1)} / ${avg.tempRight.toFixed(1)}`,
                "°C",
              ],
              ["ส่วนต่างชีพจร", Math.abs(avg.hrLeft - avg.hrRight).toFixed(1), "bpm"],
              ["ส่วนต่างอุณหภูมิ", Math.abs(avg.tempLeft - avg.tempRight).toFixed(2), "°C"],
            ].map(([k, v, u]) => (
              <div key={k} className="glass rounded-2xl p-4">
                <div className="text-sm text-muted-foreground">{k}</div>
                <div className="text-3xl font-bold tabular-nums text-brand-deep">
                  {v} <span className="text-base font-medium">{u}</span>
                </div>
              </div>
            ))}
          </div>
          <div className="flex gap-4">
            <TouchButton onClick={onRetry}>
              <RotateCcw className="size-6" /> ตรวจอีกครั้ง
            </TouchButton>
            <TouchButton variant="ghost" onClick={onHome}>
              เสร็จสิ้น
            </TouchButton>
          </div>
          <p className="text-xs text-muted-foreground">
            ผลนี้เป็นการคัดกรองเบื้องต้น ไม่ใช่การวินิจฉัยทางการแพทย์
          </p>
        </div>
      </div>
    </Shell>
  );
}

function HeartIllustration(): ReactNode {
  return (
    <div className="relative grid place-items-center">
      <span className="absolute size-64 animate-ripple rounded-full bg-pulse/20" />
      <span className="absolute size-48 rounded-full bg-brand/10" />
      <svg
        viewBox="0 0 24 24"
        className="relative size-40 animate-beat text-pulse drop-shadow-[0_10px_30px_var(--pulse)]"
        fill="currentColor"
        aria-hidden
      >
        <path d="M12 21s-7.5-4.6-10-9.4C.4 8.4 2.3 4.5 6 4.5c2.1 0 3.4 1.1 4 2.2.6-1.1 1.9-2.2 4-2.2 3.7 0 5.6 3.9 4 7.1C19.5 16.4 12 21 12 21Z" />
      </svg>
      <EcgLine className="absolute h-16 w-80 text-primary-foreground" />
    </div>
  );
}
