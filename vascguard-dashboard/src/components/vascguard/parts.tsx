import { Activity, HeartPulse, Thermometer } from "lucide-react";
import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

export function Logo({ className }: { className?: string }): ReactNode {
  return (
    <div className={cn("flex items-center gap-2", className)}>
      <div className="grid size-[clamp(2rem,6vmin,2.5rem)] place-items-center rounded-xl bg-brand text-primary-foreground">
        <Activity className="size-[60%]" />
      </div>
      <div className="leading-tight">
        <div className="text-fluid-base font-bold text-brand-deep">VascGuard AI</div>
        <div className="text-fluid-xs text-muted-foreground">Robotic Edition</div>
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
        "inline-flex min-h-[clamp(3rem,9vmin,4rem)] items-center justify-center gap-[0.6em] rounded-full px-[clamp(1.25rem,4.5vmin,2.5rem)] py-2 text-center text-fluid-lg font-semibold transition-transform select-none active:scale-95",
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
    <div className="glass w-full min-w-0 rounded-3xl p-[clamp(0.75rem,2.6vmin,1.25rem)]">
      <div className="mb-[clamp(0.25rem,1.5vmin,0.75rem)] inline-block rounded-full bg-warning px-[clamp(0.6rem,2vmin,1rem)] py-0.5 text-fluid-sm font-semibold text-brand-deep">
        {side}
      </div>
      <div className="flex items-center gap-3">
        <HeartPulse className="size-[clamp(1.6rem,5vmin,2.5rem)] shrink-0 animate-beat text-pulse" />
        <div>
          <div className="text-fluid-xs text-muted-foreground">HR</div>
          <div className="text-fluid-2xl font-bold whitespace-nowrap tabular-nums text-brand-deep">
            {hr === null ? "--" : Math.round(hr)}
            <span className="ml-1 text-fluid-sm font-medium">bpm</span>
          </div>
        </div>
      </div>
      <EcgLine className="my-[clamp(0.125rem,1vmin,0.5rem)] h-[clamp(1.25rem,4vmin,2rem)] w-full" />
      <div className="flex items-center gap-3 border-t border-border pt-[clamp(0.25rem,1.5vmin,0.75rem)]">
        <Thermometer className="size-[clamp(1.6rem,5vmin,2.5rem)] shrink-0 text-pulse" />
        <div>
          <div className="text-fluid-xs text-muted-foreground">อุณหภูมิ</div>
          <div className="text-fluid-2xl font-bold whitespace-nowrap tabular-nums text-brand-deep">
            {temp === null ? "--" : temp.toFixed(1)}
            <span className="ml-1 text-fluid-sm font-medium">°C</span>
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
    <div className="relative grid size-[clamp(8.5rem,30vmin,14rem)] shrink-0 place-items-center">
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
        <div className="text-fluid-4xl leading-none font-bold tabular-nums text-brand-deep">{value}</div>
        <div className="text-fluid-base text-muted-foreground">{label}</div>
      </div>
    </div>
  );
}
