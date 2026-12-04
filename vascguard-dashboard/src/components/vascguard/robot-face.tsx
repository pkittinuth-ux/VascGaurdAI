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
    <div className="safe-pad flex h-full flex-col">
      <header className="flex shrink-0 items-center justify-between gap-3">
        <Logo />
        {onHome !== undefined && (
          <button
            type="button"
            onClick={onHome}
            className="glass rounded-full px-[clamp(0.9rem,3vmin,1.25rem)] py-[clamp(0.35rem,1.2vmin,0.5rem)] text-fluid-sm font-medium whitespace-nowrap text-brand-deep active:scale-95"
          >
            กลับหน้าแรก
          </button>
        )}
      </header>
      {/* m-auto centres the screen when it fits and lets it scroll (not clip) when it doesn't. */}
      <main className="flex min-h-0 flex-1 animate-rise overflow-y-auto overscroll-contain">
        <div className="m-auto w-full py-[clamp(0.5rem,2.5vmin,1.5rem)]">{children}</div>
      </main>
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
    <div className="screen-bg h-dvh w-full overflow-hidden">
      <div className="relative size-full overflow-hidden">
        {screen === "idle" && (
          <button
            type="button"
            onClick={() => {
              setScreen("intro");
            }}
            className="flex size-full flex-col items-center justify-center bg-brand-deep"
          >
            <div className="flex justify-center gap-[clamp(3rem,16vmin,11rem)]">
              {[0, 1].map((i) => (
                <svg
                  key={i}
                  viewBox="0 0 100 60"
                  className="w-[clamp(5rem,24vmin,16rem)] animate-blink text-brand drop-shadow-[0_0_24px_var(--brand)]"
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
            <div className="mt-[5vmin] flex w-[clamp(11rem,54vmin,36rem)] justify-between px-[2vmin]">
              <span className="h-[clamp(0.75rem,2.4vmin,1rem)] w-[clamp(2.5rem,9vmin,3.5rem)] rounded-full bg-pulse/50 blur-sm" />
              <span className="h-[clamp(0.75rem,2.4vmin,1rem)] w-[clamp(2.5rem,9vmin,3.5rem)] rounded-full bg-pulse/50 blur-sm" />
            </div>
            <svg viewBox="0 0 100 30" className="mt-2 w-[clamp(3rem,13vmin,8rem)] text-brand">
              <path
                d="M10 5 Q50 40 90 5"
                stroke="currentColor"
                strokeWidth="9"
                strokeLinecap="round"
                fill="none"
              />
            </svg>
            <p className="mt-[6vmin] animate-pulse px-6 text-fluid-xl text-primary-foreground/70">
              แตะหน้าจอเพื่อเริ่มต้น
            </p>
          </button>
        )}

        {screen === "intro" && (
          <Shell>
            <div className="grid w-full items-center gap-[clamp(1.25rem,5vmin,3rem)] portrait:grid-cols-1 landscape:grid-cols-[1.2fr_1fr]">
              <div className="min-w-0">
                <span className="inline-flex items-center gap-2 rounded-full bg-brand/10 px-[clamp(0.75rem,2.5vmin,1rem)] py-1 text-fluid-sm font-medium text-brand">
                  <Sparkles className="size-[1.1em]" /> AI Vascular Screening
                </span>
                <h1 className="mt-[clamp(0.5rem,2vmin,1rem)] text-fluid-3xl leading-tight font-bold text-brand-deep">
                  หุ่นยนต์คัดกรอง
                  <br />
                  ความเสี่ยง<span className="text-brand">หลอดเลือดส่วนปลาย</span>
                </h1>
                <p className="mt-[clamp(0.5rem,2.4vmin,1.25rem)] max-w-xl text-fluid-xl text-muted-foreground">
                  ตรวจแบบไม่รุกล้ำ
                  ด้วยการวิเคราะห์ความสมมาตรของสัญญาณชีพจรและอุณหภูมิจากปลายนิ้วทั้งสองข้าง
                </p>
                <div className="mt-[clamp(0.75rem,3vmin,1.5rem)] flex flex-wrap gap-[clamp(0.4rem,1.5vmin,0.75rem)] text-fluid-base text-brand-deep">
                  {["ตรวจไว", "แม่นยำ", "ไม่เจ็บ", "รู้ผลใน 30 วินาที"].map((t) => (
                    <span key={t} className="glass rounded-full px-[clamp(0.75rem,2.5vmin,1rem)] py-1">
                      {t}
                    </span>
                  ))}
                </div>
                <div className="mt-[clamp(1rem,4vmin,2rem)] flex items-center gap-4">
                  <TouchButton
                    variant="danger"
                    className="portrait:w-full portrait:sm:w-auto"
                    onClick={() => void tryConnect()}
                  >
                    <Stethoscope className="size-[1.3em]" /> เริ่มการทำงาน
                  </TouchButton>
                </div>
                <label className="mt-[clamp(0.75rem,3vmin,1.5rem)] flex flex-wrap items-center gap-2 text-fluid-sm text-muted-foreground">
                  <Plug className="size-[1.1em]" /> อุปกรณ์:
                  <input
                    value={url}
                    onChange={(e) => {
                      setUrl(e.target.value);
                    }}
                    className="glass w-[min(100%,16rem)] min-w-0 rounded-lg px-3 py-1 font-mono text-xs text-brand-deep"
                    aria-label="ที่อยู่อุปกรณ์"
                  />
                </label>
              </div>
              <div className="glass relative mx-auto grid aspect-square w-full place-items-center overflow-hidden rounded-[clamp(1.5rem,5vmin,3rem)] portrait:order-first portrait:max-w-[min(100%,32dvh)] landscape:max-w-[min(100%,68dvh)]">
                <HeartIllustration />
              </div>
            </div>
          </Shell>
        )}

        {screen === "connecting" && (
          <Shell>
            <div className="mx-auto flex flex-col items-center gap-[clamp(1rem,3vmin,1.5rem)] text-center">
              <div className="relative grid size-[clamp(6rem,22vmin,10rem)] place-items-center">
                <span className="absolute inset-0 animate-ripple rounded-full border-4 border-brand" />
                <Plug className="size-[40%] text-brand" />
              </div>
              <h2 className="text-fluid-2xl font-bold text-brand-deep">กำลังเชื่อมต่ออุปกรณ์...</h2>
              <p className="text-fluid-xl text-muted-foreground">กรุณารอสักครู่</p>
            </div>
          </Shell>
        )}

        {screen === "notFound" && (
          <Shell onHome={goHome}>
            <div className="mx-auto flex max-w-2xl flex-col items-center gap-[clamp(0.75rem,2.5vmin,1.25rem)] text-center">
              <div className="grid size-[clamp(5rem,18vmin,8rem)] place-items-center rounded-full bg-pulse/10">
                <WifiOff className="size-1/2 text-pulse" />
              </div>
              <h2 className="text-fluid-2xl font-bold text-brand-deep">ไม่พบการเชื่อมต่ออุปกรณ์</h2>
              <p className="text-fluid-xl text-muted-foreground">
                กรุณาตรวจสอบเซนเซอร์ที่ปลายแขนหุ่นยนต์ แล้วลองเชื่อมต่ออีกครั้ง
              </p>
              <div className="mt-[clamp(0.5rem,2vmin,1rem)] flex flex-wrap justify-center gap-[clamp(0.75rem,2.5vmin,1rem)]">
                <TouchButton onClick={() => void tryConnect()}>
                  <RotateCcw className="size-[1.2em]" /> เชื่อมต่ออีกครั้ง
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
            <div className="grid w-full items-center gap-[clamp(1.25rem,5vmin,3rem)] portrait:grid-cols-1 landscape:grid-cols-[1fr_1.1fr]">
              <div className="glass relative mx-auto grid aspect-[4/3] w-full place-items-center rounded-[clamp(1.5rem,5vmin,3rem)] portrait:max-w-[min(100%,calc(30dvh*4/3))] landscape:max-w-[min(100%,calc(62dvh*4/3))]">
                <div className="flex items-end gap-[clamp(1rem,4vmin,2.5rem)] pb-[8%]">
                  <Hand className="size-[clamp(3.5rem,13vmin,7rem)] -scale-x-100 text-brand" />
                  <div className="grid size-[clamp(3.5rem,13vmin,7rem)] place-items-center rounded-full bg-brand-deep text-fluid-2xl font-bold text-primary-foreground">
                    {MEASURE_SECONDS}s
                  </div>
                  <Hand className="size-[clamp(3.5rem,13vmin,7rem)] text-brand" />
                </div>
                <EcgLine className="absolute bottom-[6%] h-[14%] w-3/4" />
              </div>
              <div className="min-w-0">
                <h2 className="text-fluid-2xl font-bold text-brand-deep">วิธีการตรวจสอบสุขภาพ</h2>
                <ol className="mt-[clamp(0.75rem,3vmin,1.5rem)] space-y-[clamp(0.5rem,2vmin,1rem)]">
                  {[
                    "วางนิ้วชี้ทั้งสองข้างที่ปลายแขนของหุ่นยนต์",
                    `ระบบจะตรวจวัดเป็นเวลา ${MEASURE_SECONDS} วินาที กรุณาอยู่นิ่ง ๆ`,
                    "เมื่อได้ยินเสียงสัญญาณ ให้เอานิ้วออกเพื่อประมวลผล",
                  ].map((t, i) => (
                    <li
                      key={t}
                      className="flex items-center gap-[clamp(0.6rem,2vmin,1rem)] text-fluid-xl text-brand-deep"
                    >
                      <span className="grid size-[clamp(2rem,6vmin,2.75rem)] shrink-0 place-items-center rounded-full bg-brand text-fluid-base font-bold text-primary-foreground">
                        {i + 1}
                      </span>
                      {t}
                    </li>
                  ))}
                </ol>
                <TouchButton
                  variant="danger"
                  className="mt-[clamp(1rem,4vmin,2rem)] portrait:w-full portrait:sm:w-auto"
                  onClick={startMeasure}
                >
                  เริ่มตรวจทันที · อัตโนมัติใน {guideLeft} วินาที
                </TouchButton>
              </div>
            </div>
          </Shell>
        )}

        {screen === "measuring" && (
          <Shell>
            <div className="grid w-full items-center gap-[clamp(0.75rem,4vmin,2.5rem)] portrait:grid-cols-2 landscape:grid-cols-[1fr_auto_1fr]">
              <VitalCard
                side="ปลายนิ้วซ้าย"
                hr={sensor.live?.hrLeft ?? null}
                temp={sensor.live?.tempLeft ?? null}
              />
              <div className="flex flex-col items-center gap-[clamp(0.5rem,2vmin,1rem)] portrait:order-first portrait:col-span-2">
                <Ring value={measureLeft} total={MEASURE_SECONDS} label="วินาที" />
                <div className="text-center">
                  <div className="text-fluid-xl font-semibold text-brand-deep">
                    กำลังบันทึกค่าชีพจรและอุณหภูมิ
                  </div>
                  <div className="text-fluid-lg text-muted-foreground">กรุณาวางนิ้วนิ่ง ๆ</div>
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
            <div className="mx-auto flex max-w-2xl flex-col items-center gap-[clamp(0.75rem,2.5vmin,1.25rem)] text-center">
              <div className="grid size-[clamp(5rem,18vmin,8rem)] place-items-center rounded-full bg-warning/20">
                <AlertTriangle className="size-1/2 text-warning" />
              </div>
              <h2 className="text-fluid-2xl font-bold text-brand-deep">กรุณาตรวจใหม่อีกครั้ง</h2>
              <p className="text-fluid-xl text-muted-foreground">
                สัญญาณชีพจรอ่อนเกินไป
                {avg === null ? "" : ` (${Math.round(Math.min(avg.hrLeft, avg.hrRight))} bpm)`}{" "}
                กรุณาวางนิ้วให้แนบสนิทกับเซนเซอร์
              </p>
              <TouchButton
                variant="danger"
                className="mt-[clamp(0.5rem,2vmin,1rem)]"
                onClick={() => {
                  setScreen("guide");
                }}
              >
                <RotateCcw className="size-[1.2em]" /> ลองอีกครั้ง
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
      <div className="grid w-full gap-[clamp(0.75rem,3vmin,2rem)] portrait:grid-cols-1 landscape:grid-cols-[1fr_1.3fr]">
        <div
          className={cn(
            "flex flex-col items-center justify-center rounded-[clamp(1.5rem,4.5vmin,2.5rem)] p-[clamp(1rem,4vmin,2rem)] text-center text-primary-foreground",
            info.tone,
          )}
        >
          <div className="text-fluid-sm tracking-[0.3em] opacity-80">AI ANALYSIS</div>
          <info.Icon className="my-[clamp(0.5rem,2vmin,1rem)] size-[clamp(3rem,13vmin,6rem)]" />
          <div className="text-fluid-3xl font-bold">{info.en}</div>
          <div className="mt-1 text-fluid-xl">{info.th}</div>
          <div className="mt-[clamp(0.5rem,2vmin,1rem)] rounded-full bg-background/25 px-[clamp(0.75rem,2.5vmin,1.25rem)] py-1 text-fluid-lg">
            คะแนนความเสี่ยง {score}/100
          </div>
        </div>
        <div className="flex min-w-0 flex-col gap-[clamp(0.6rem,2.4vmin,1.25rem)]">
          <div className="glass rounded-3xl p-[clamp(0.9rem,3vmin,1.5rem)]">
            <div className="text-fluid-sm text-muted-foreground">คำแนะนำ</div>
            <div className="mt-1 text-fluid-xl font-semibold text-brand-deep">{info.advice}</div>
          </div>
          <div className="grid grid-cols-2 gap-[clamp(0.5rem,2vmin,1rem)]">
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
              <div key={k} className="glass min-w-0 rounded-2xl p-[clamp(0.6rem,2vmin,1rem)]">
                <div className="text-fluid-sm text-muted-foreground">{k}</div>
                <div className="text-fluid-2xl font-bold tabular-nums text-brand-deep">
                  {v} <span className="text-fluid-sm font-medium">{u}</span>
                </div>
              </div>
            ))}
          </div>
          <div className="flex flex-wrap gap-[clamp(0.6rem,2.4vmin,1rem)]">
            <TouchButton className="flex-1 sm:flex-none" onClick={onRetry}>
              <RotateCcw className="size-[1.2em]" /> ตรวจอีกครั้ง
            </TouchButton>
            <TouchButton variant="ghost" className="flex-1 sm:flex-none" onClick={onHome}>
              เสร็จสิ้น
            </TouchButton>
          </div>
          <p className="text-fluid-xs text-muted-foreground">
            ผลนี้เป็นการคัดกรองเบื้องต้น ไม่ใช่การวินิจฉัยทางการแพทย์
          </p>
        </div>
      </div>
    </Shell>
  );
}

// Sized in percentages of its square card, so it scales with the card on every screen.
function HeartIllustration(): ReactNode {
  return (
    <div className="relative grid size-full place-items-center">
      <span className="absolute size-[64%] animate-ripple rounded-full bg-pulse/20" />
      <span className="absolute size-[48%] rounded-full bg-brand/10" />
      <svg
        viewBox="0 0 24 24"
        className="relative size-[40%] animate-beat text-pulse drop-shadow-[0_10px_30px_var(--pulse)]"
        fill="currentColor"
        aria-hidden
      >
        <path d="M12 21s-7.5-4.6-10-9.4C.4 8.4 2.3 4.5 6 4.5c2.1 0 3.4 1.1 4 2.2.6-1.1 1.9-2.2 4-2.2 3.7 0 5.6 3.9 4 7.1C19.5 16.4 12 21 12 21Z" />
      </svg>
      <EcgLine className="absolute h-[16%] w-[80%] text-primary-foreground" />
    </div>
  );
}
