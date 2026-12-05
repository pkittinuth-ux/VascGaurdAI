import { useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";

import { Logo } from "./parts";
import { useSession } from "./session";

export const GUIDE_SECONDS = 10;
export const MEASURE_SECONDS = 30;

export function useCountdown(active: boolean, seconds: number, onDone: () => void): number {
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

// Drops the sensor link and returns to the robot face.
export function useGoHome(): () => void {
  const { sensor } = useSession();
  const navigate = useNavigate();
  return useCallback((): void => {
    sensor.disconnect();
    void navigate({ to: "/" });
  }, [sensor, navigate]);
}

export function Shell({ children, home = false }: { children: ReactNode; home?: boolean }): ReactNode {
  const goHome = useGoHome();
  return (
    <div className="safe-pad flex h-full flex-col print:block print:h-auto print:p-0">
      <header className="flex shrink-0 items-center justify-between gap-3 print:hidden">
        <Logo />
        {home && (
          <button
            type="button"
            onClick={goHome}
            className="glass rounded-full px-[clamp(0.9rem,3vmin,1.25rem)] py-[clamp(0.35rem,1.2vmin,0.5rem)] text-fluid-sm font-medium whitespace-nowrap text-brand-deep active:scale-95"
          >
            กลับหน้าแรก
          </button>
        )}
      </header>
      {/* m-auto centres the screen when it fits and lets it scroll (not clip) when it doesn't. */}
      <main className="flex min-h-0 flex-1 animate-rise overflow-y-auto overscroll-contain print:block print:animate-none print:overflow-visible">
        <div className="m-auto w-full py-[clamp(0.5rem,2.5vmin,1.5rem)] print:m-0 print:p-0">{children}</div>
      </main>
    </div>
  );
}
