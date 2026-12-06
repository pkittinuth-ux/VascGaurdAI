import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { AlertTriangle, RotateCcw } from "lucide-react";
import type { ReactNode } from "react";

import { retryReason } from "@/lib/risk";
import { TouchButton } from "@/components/vascguard/parts";
import { useSession } from "@/components/vascguard/session";
import { Shell } from "@/components/vascguard/shell";

export const Route = createFileRoute("/retry")({
  head: () => ({ meta: [{ title: "VascGuard AI — ตรวจใหม่อีกครั้ง" }] }),
  component: RetryPage,
});

function RetryPage(): ReactNode {
  const { avg } = useSession();
  const navigate = useNavigate();
  return (
    <Shell>
      <div className="mx-auto flex max-w-2xl flex-col items-center gap-[clamp(0.75rem,2.5vmin,1.25rem)] text-center">
        <div className="grid size-[clamp(5rem,18vmin,8rem)] place-items-center rounded-full bg-warning/20">
          <AlertTriangle className="size-1/2 text-warning" />
        </div>
        <h2 className="text-fluid-2xl font-bold text-brand-deep">กรุณาตรวจใหม่อีกครั้ง</h2>
        {avg !== null && retryReason(avg) === "mismatch" ? (
          <p className="text-fluid-xl text-muted-foreground">
            ชีพจรนิ้วซ้ายและขวาไม่ตรงกัน ({Math.round(avg.hrLeft)} / {Math.round(avg.hrRight)} bpm)
            กรุณาวางนิ้วทั้งสองข้างนิ่ง ๆ และกดเบา ๆ เท่ากัน
          </p>
        ) : (
          <p className="text-fluid-xl text-muted-foreground">
            สัญญาณชีพจรอ่อนเกินไป
            {avg === null ? "" : ` (${Math.round(Math.min(avg.hrLeft, avg.hrRight))} bpm)`}{" "}
            กรุณาวางนิ้วให้แนบสนิทกับเซนเซอร์
          </p>
        )}
        <TouchButton
          variant="danger"
          className="mt-[clamp(0.5rem,2vmin,1rem)]"
          onClick={() => {
            void navigate({ to: "/guide" });
          }}
        >
          <RotateCcw className="size-[1.2em]" /> ลองอีกครั้ง
        </TouchButton>
      </div>
    </Shell>
  );
}
