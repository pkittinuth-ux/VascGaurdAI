import { Activity, HeartPulse, Thermometer } from "lucide-react";
import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

export function Logo({ className }: { className?: string }): ReactNode {
  return (
    <div className={cn("flex items-center gap-2", className)}>
      <div className="grid size-10 place-items-center rounded-xl bg-brand text-primary-foreground">
        <Activity className="size-6" />
      </div>
      <div className="leading-tight">
        <div className="text-lg font-bold text-brand-deep">VascGuard AI</div>
        <div className="text-xs text-muted-foreground">Robotic Edition</div>
      </div>
    </div>
  );
}

export function TouchButton({
  children,
  onClick,
  variant = "primary",
  className,
}: {
  children: ReactNode;
  onClick: () => void;
  variant?: "primary" | "danger" | "ghost";
  className?: string;
}): ReactNode {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "inline-flex min-h-16 items-center justify-center gap-3 rounded-full px-10 text-xl font-semibold transition-transform select-none active:scale-95",
        variant === "primary" &&
          "bg-brand text-primary-foreground shadow-[0_14px_30px_-10px_var(--brand)]",
        variant === "danger" &&
          "bg-pulse text-primary-foreground shadow-[0_14px_30px_-10px_var(--pulse)]",
        variant === "ghost" && "glass text-brand-deep",
        className,
      )}
    >
      {children}
    </button>
  );
}

export function EcgLine({ className }: { className?: string }): ReactNode {
  return (
    <svg viewBox="0 0 300 60" className={cn("text-brand", className)} fill="none" aria-hidden>
      <path
        className="animate-ecg"
        d="M0 30 H80 L95 30 L105 8 L118 52 L128 30 H160 L170 22 L178 30 H300"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function VitalCard({
  side,
  hr,
  temp,
}: {
  side: string;
  hr: number | null;
  temp: number | null;
}): ReactNode {
  return (
    <div className="glass w-full rounded-3xl p-5">
      <div className="mb-3 inline-block rounded-full bg-warning px-4 py-1 text-sm font-semibold text-brand-deep">
        {side}
      </div>
      <div className="flex items-center gap-3">
        <HeartPulse className="size-10 animate-beat text-pulse" />
        <div>
          <div className="text-xs text-muted-foreground">HR</div>
          <div className="text-4xl font-bold tabular-nums text-brand-deep">
            {hr === null ? "--" : Math.round(hr)}
            <span className="ml-1 text-base font-medium">bpm</span>
          </div>
        </div>
      </div>
      <EcgLine className="my-2 h-8 w-full" />
      <div className="flex items-center gap-3 border-t border-border pt-3">
        <Thermometer className="size-10 text-pulse" />
        <div>
          <div className="text-xs text-muted-foreground">อุณหภูมิ</div>
          <div className="text-4xl font-bold tabular-nums text-brand-deep">
            {temp === null ? "--" : temp.toFixed(1)}
            <span className="ml-1 text-base font-medium">°C</span>
          </div>
        </div>
      </div>
    </div>
  );
}

export function Ring({
  value,
  total,
  label,
}: {
  value: number;
  total: number;
  label: string;
}): ReactNode {
  const r = 88;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative grid size-56 place-items-center">
      <span className="absolute inset-6 animate-ripple rounded-full border-2 border-brand/40" />
      <svg viewBox="0 0 200 200" className="absolute inset-0 -rotate-90">
        <circle cx="100" cy="100" r={r} stroke="var(--muted)" strokeWidth="12" fill="none" />
        <circle
          cx="100"
          cy="100"
          r={r}
          stroke="var(--brand)"
          strokeWidth="12"
          strokeLinecap="round"
          fill="none"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - value / total)}
          className="transition-[stroke-dashoffset] duration-1000 ease-linear"
        />
      </svg>
      <div className="text-center">
        <div className="text-6xl font-bold tabular-nums text-brand-deep">{value}</div>
        <div className="text-lg text-muted-foreground">{label}</div>
      </div>
    </div>
  );
}
