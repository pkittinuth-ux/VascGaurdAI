import { createFileRoute, Navigate, useNavigate } from "@tanstack/react-router";
import { Bot, Hand } from "lucide-react";
import { useCallback, useState } from "react";
import type { ReactNode } from "react";

import { clampDeg, moveServos, SERVO_MAX_DEG, SERVO_MIN_DEG } from "@/lib/servo";
import type { ServoResult } from "@/lib/servo";
import { EcgLine, TouchButton } from "@/components/vascguard/parts";
import { useSession } from "@/components/vascguard/session";
import { GUIDE_SECONDS, MEASURE_SECONDS, Shell, useCountdown } from "@/components/vascguard/shell";

export const Route = createFileRoute("/guide")({
  head: () => ({ meta: [{ title: "VascGuard AI — วิธีการตรวจ" }] }),
  component: GuidePage,
});

// What the arm servos are doing, shown under the countdown.
type ArmState = "moving" | ServoResult;

const ARM_TEXT: Record<ArmState, string> = {
  moving: "กำลังยกแขนหุ่นยนต์…",
  moved: "ยกแขนหุ่นยนต์แล้ว",
  "no-answer": "ส่งคำสั่งแล้ว แต่บอร์ดเซอร์โวไม่ตอบ (ปิดอยู่ หรือยังไม่ต่อ Wi-Fi?)",
  failed: "เชื่อมต่อ MQTT ไม่ได้ ยกแขนไม่ได้",
};

function GuidePage(): ReactNode {
  const { sensor } = useSession();
  const connected = sensor.mode !== null;
  const navigate = useNavigate();
  const startMeasure = useCallback((): void => {
    void navigate({ to: "/measuring", replace: true });
  }, [navigate]);
  // For now the arm angle is typed in each time; the countdown starts once it is sent.
  const [degText, setDegText] = useState("90");
  const [started, setStarted] = useState(false);
  const [arm, setArm] = useState<ArmState | null>(null);
  const deg = Number(degText);
  const degValid = degText.trim() !== "" && Number.isFinite(deg) && deg >= SERVO_MIN_DEG && deg <= SERVO_MAX_DEG;
  const left = useCountdown(connected && started, GUIDE_SECONDS, startMeasure);

  const raiseArms = async (): Promise<void> => {
    setStarted(true);
    setArm("moving");
    setArm(await moveServos(deg));
  };

  // Opened directly or after a refresh: no sensor yet, so connect first.
  if (!connected) {
    return <Navigate to="/intro" replace />;
  }

  return (
    <Shell>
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
          {started ? (
            <>
              <TouchButton
                variant="danger"
                className="mt-[clamp(1rem,4vmin,2rem)] portrait:w-full portrait:sm:w-auto"
                onClick={startMeasure}
              >
                เริ่มตรวจทันที · อัตโนมัติใน {left} วินาที
              </TouchButton>
              {arm === null ? null : (
                <p className="mt-2 text-fluid-sm text-muted-foreground">
                  <Bot className="mr-1 inline size-[1.1em]" />
                  {ARM_TEXT[arm]} ({clampDeg(deg)}°)
                </p>
              )}
            </>
          ) : (
            <form
              className="mt-[clamp(1rem,4vmin,2rem)] flex flex-wrap items-center gap-[clamp(0.5rem,2vmin,1rem)]"
              onSubmit={(e) => {
                e.preventDefault();
                if (degValid) {
                  void raiseArms();
                }
              }}
            >
              <label className="flex items-center gap-2 text-fluid-lg text-brand-deep">
                <Bot className="size-[1.2em]" /> องศาแขนหุ่นยนต์
                <input
                  type="number"
                  inputMode="numeric"
                  min={SERVO_MIN_DEG}
                  max={SERVO_MAX_DEG}
                  value={degText}
                  onChange={(e) => {
                    setDegText(e.target.value);
                  }}
                  autoFocus
                  className="glass w-[6ch] rounded-lg px-3 py-1 text-center text-fluid-lg font-bold text-brand-deep"
                  aria-label={`องศาแขนหุ่นยนต์ ${SERVO_MIN_DEG}-${SERVO_MAX_DEG}`}
                />
                °
              </label>
              <TouchButton
                type="submit"
                variant="danger"
                disabled={!degValid}
                className="portrait:w-full portrait:sm:w-auto"
              >
                ยกแขน แล้วเริ่มนับถอยหลัง
              </TouchButton>
            </form>
          )}
        </div>
      </div>
    </Shell>
  );
}
