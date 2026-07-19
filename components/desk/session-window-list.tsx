"use client";

import type { SessionWindow } from "@/lib/forex/sessions/definitions";
import { isInWindow } from "@/lib/forex/sessions/definitions";
import {
  formatRangeDual,
  formatRemaining,
  windowProgress,
  windowRemainingMin,
} from "@/lib/forex/sessions/window-math";
import type { SilverBulletWindow } from "@/lib/forex/sessions/silver-bullet";
import {
  isInEtWindow,
  nyMinuteOfDay,
} from "@/lib/forex/sessions/silver-bullet";
import { LABEL_UTC, LABEL_UTC7 } from "@/lib/time/display";
import { cn } from "@/lib/utils";

function WindowRow({
  label,
  rangeUtc,
  rangeUtc7,
  active,
  progress,
  remaining,
  accent,
}: {
  label: string;
  rangeUtc: string;
  rangeUtc7: string;
  active: boolean;
  progress?: number | null;
  remaining?: number | null;
  accent: "emerald" | "amber" | "violet";
}) {
  const bar =
    accent === "emerald"
      ? "bg-emerald-400"
      : accent === "amber"
        ? "bg-amber-400"
        : "bg-violet-400";
  const ring = active
    ? accent === "emerald"
      ? "border-emerald-500/35 bg-emerald-500/[0.08]"
      : accent === "amber"
        ? "border-amber-500/30 bg-amber-500/[0.07]"
        : "border-violet-500/35 bg-violet-500/[0.1]"
    : "border-white/[0.05] bg-white/[0.02]";

  return (
    <div
      className={cn(
        "rounded-xl border px-3 py-2.5 transition-colors",
        ring,
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className={cn(
                "text-[13px] font-semibold tracking-tight",
                active ? "text-foreground" : "text-muted-foreground",
              )}
            >
              {label}
            </span>
            {active ? (
              <span
                className={cn(
                  "rounded px-1.5 py-px text-[9px] font-semibold tracking-wide uppercase",
                  accent === "emerald" && "bg-emerald-500/20 text-emerald-300",
                  accent === "amber" && "bg-amber-500/20 text-amber-300",
                  accent === "violet" && "bg-violet-500/25 text-violet-200",
                )}
              >
                live
              </span>
            ) : null}
          </div>
          <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 font-mono text-[10px] tabular-nums">
            <span className="text-muted-foreground">
              {rangeUtc}{" "}
              <span className="text-muted-foreground/60">{LABEL_UTC}</span>
            </span>
            <span className="text-emerald-400/85">
              {rangeUtc7}{" "}
              <span className="text-muted-foreground/60">{LABEL_UTC7}</span>
            </span>
          </div>
        </div>
        {active && remaining != null ? (
          <span className="shrink-0 text-[10px] font-medium text-muted-foreground">
            {formatRemaining(remaining)}
          </span>
        ) : null}
      </div>
      {active && progress != null ? (
        <div className="mt-2 h-1 overflow-hidden rounded-full bg-white/[0.06]">
          <div
            className={cn("h-full rounded-full transition-[width]", bar)}
            style={{ width: `${Math.round(progress * 100)}%` }}
          />
        </div>
      ) : null}
    </div>
  );
}

export function SessionWindowList({
  windows,
  minuteOfDay,
  accent,
  className,
}: {
  windows: SessionWindow[];
  minuteOfDay: number;
  accent: "emerald" | "amber";
  className?: string;
}) {
  // Active first, then by start
  const sorted = [...windows].sort((a, b) => {
    const aa = isInWindow(minuteOfDay, a) ? 0 : 1;
    const bb = isInWindow(minuteOfDay, b) ? 0 : 1;
    if (aa !== bb) return aa - bb;
    return a.startMin - b.startMin;
  });

  return (
    <div className={cn("space-y-1.5", className)}>
      {sorted.map((w) => {
        const dual = formatRangeDual(w.startMin, w.endMin);
        const active = isInWindow(minuteOfDay, w);
        return (
          <WindowRow
            key={w.id}
            label={w.label}
            rangeUtc={dual.utc}
            rangeUtc7={dual.utc7}
            active={active}
            progress={windowProgress(minuteOfDay, w)}
            remaining={windowRemainingMin(minuteOfDay, w)}
            accent={accent}
          />
        );
      })}
    </div>
  );
}

export function SilverBulletList({
  windows,
  at,
  className,
}: {
  windows: SilverBulletWindow[];
  at: Date | number | string;
  className?: string;
}) {
  const ts = typeof at === "string" ? new Date(at) : at;
  const mEt = nyMinuteOfDay(ts);

  const fmtEt = (min: number) => {
    const h = Math.floor(min / 60);
    const mm = min % 60;
    return `${String(h).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
  };

  return (
    <div className={cn("space-y-1.5", className)}>
      {windows.map((w) => {
        const active = isInEtWindow(mEt, w.startMinEt, w.endMinEt);
        let progress: number | null = null;
        let remaining: number | null = null;
        if (active) {
          const dur = w.endMinEt - w.startMinEt;
          const elapsed = mEt - w.startMinEt;
          progress = dur > 0 ? elapsed / dur : 0;
          remaining = Math.max(0, w.endMinEt - mEt);
        }
        return (
          <WindowRow
            key={w.id}
            label={w.label.replace(" Silver Bullet", "")}
            rangeUtc={`${fmtEt(w.startMinEt)}–${fmtEt(w.endMinEt)}`}
            rangeUtc7="ET (NY)"
            active={active}
            progress={progress}
            remaining={remaining}
            accent="violet"
          />
        );
      })}
    </div>
  );
}
