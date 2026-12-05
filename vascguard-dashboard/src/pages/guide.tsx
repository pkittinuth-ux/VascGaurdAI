import { createFileRoute, Navigate, useNavigate } from "@tanstack/react-router";
import { Hand } from "lucide-react";
import { useCallback } from "react";
import type { ReactNode } from "react";

import { EcgLine, TouchButton } from "@/components/vascguard/parts";
import { useSession } from "@/components/vascguard/session";
import { GUIDE_SECONDS, MEASURE_SECONDS, Shell, useCountdown } from "@/components/vascguard/shell";

export const Route = createFileRoute("/guide")({
  head: () => ({ meta: [{ title: "VascGuard AI — วิธีการตรวจ" }] }),
  component: GuidePage,
});

function GuidePage(): ReactNode {
  const { sensor } = useSession();
  const connected = sensor.mode !== null;
  const navigate = useNavigate();
  const startMeasure = useCallback((): void => {
    void navigate({ to: "/measuring", replace: true });
  }, [navigate]);
  const left = useCountdown(connected, GUIDE_SECONDS, startMeasure);

  // Opened directly or after a refresh: no sensor yet, so connect first.
  if (!connected) {
    return <Navigate to="/intro" replace />;
  }

  return (
    <Shell home>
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
            เริ่มตรวจทันที · อัตโนมัติใน {left} วินาที
          </TouchButton>
        </div>
      </div>
    </Shell>
  );
}
