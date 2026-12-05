import { createFileRoute, useNavigate } from "@tanstack/react-router";
import type { ReactNode } from "react";

export const Route = createFileRoute("/")({
  head: () => ({ meta: [{ title: "VascGuard AI — หน้าจอหุ่นยนต์" }] }),
  component: IdlePage,
});

// The robot's resting face: tap anywhere to begin.
function IdlePage(): ReactNode {
  const navigate = useNavigate();
  return (
    <button
      type="button"
      onClick={() => {
        void navigate({ to: "/intro" });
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
  );
}
