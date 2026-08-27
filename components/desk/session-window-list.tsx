"use client";

import { memo } from "react";

import type { SessionWindow } from "@/lib/forex/sessions/definitions";
import { isInWindow, windowMinuteOfDay } from "@/lib/forex/sessions/definitions";
import {
  formatDuration,
  formatRangeDual,
  formatRemaining,
  minToHhMm,
  nyUtcOffsetMin,
  shiftMin,
  toUtcClockWindow,
  windowProgress,
  windowRemainingMin,
} from "@/lib/forex/sessions/window-math";
import type { SilverBulletWindow } from "@/lib/forex/sessions/silver-bullet";
import {
  isInEtWindow,
  nyMinuteOfDay,
} from "@/lib/forex/sessions/silver-bullet";
import { useI18n } from "@/lib/i18n";
import { LABEL_UTC, LABEL_UTC7 } from "@/lib/time/display";
import { cn } from "@/lib/utils";

function WindowRow({
  label,
  rangeUtc,
  labelUtc = LABEL_UTC,
  rangeUtc7,
  labelUtc7 = LABEL_UTC7,
  active,
  progress,
  remaining,
  accent,
}: {
  label: string;
  rangeUtc: string;
  labelUtc?: string;
  rangeUtc7: string;
  labelUtc7?: string;
  active: boolean;
  progress?: number | null;
  remaining?: number | null;
  accent: "emerald" | "amber" | "violet";
}) {
  const { t } = useI18n();
  const bar =
    accent === "emerald"
      ? "bg-primary"
      : accent === "amber"
        ? "bg-warn"
        : "bg-violet-400";
  const ring = active
    ? accent === "emerald"
      ? "border-primary/35 bg-primary/10"
      : accent === "amber"
        ? "border-warn/30 bg-warn/5"
        : "border-violet-500/35 bg-violet-500/[0.1]"
    : "border glass-hairline bg-muted/20";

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
                  accent === "emerald" && "bg-primary-soft text-primary",
                  accent === "amber" && "bg-warn/15 text-warn",
                  accent === "violet" && "bg-violet-500/20 text-violet-600 dark:text-violet-200",
                )}
              >
                live
              </span>
            ) : null}
          </div>
          <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 font-mono text-[10px] tabular-nums">
            <span className="text-muted-foreground">
              {rangeUtc}{" "}
              <span className="text-muted-foreground/60">{labelUtc}</span>
            </span>
            <span className="text-primary">
              {rangeUtc7}{" "}
              <span className="text-muted-foreground/60">{labelUtc7}</span>
            </span>
          </div>
        </div>
        {active && remaining != null ? (
          <span className="shrink-0 text-[10px] font-medium text-muted-foreground">
            {formatDuration(remaining)} {t.overview.remaining}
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

import { isMarketClosed } from "@/lib/forex/holiday-utils";

function SessionWindowListImpl({
  windows,
  at,
  minuteOfDay,
  accent,
  className,
}: {
  windows: SessionWindow[];
  at?: Date | number | string;
  minuteOfDay?: number;
  accent: "emerald" | "amber";
  className?: string;
}) {
  const ts = at != null ? (typeof at === "string" ? new Date(at) : at) : new Date();
  const dateObj = typeof ts === "number" ? new Date(ts) : ts;
  const isClosed = isMarketClosed(dateObj);

  // Active first, then by start
  const sorted = [...windows].sort((a, b) => {
    const mA = windowMinuteOfDay(dateObj, a);
    const mB = windowMinuteOfDay(dateObj, b);
    const aa = !isClosed && isInWindow(mA, a) ? 0 : 1;
    const bb = !isClosed && isInWindow(mB, b) ? 0 : 1;
    if (aa !== bb) return aa - bb;
    return a.startMin - b.startMin;
  });

  return (
    <div className={cn("space-y-1.5", className)}>
      {sorted.map((w) => {
        const isNy = w.tz === "America/New_York";
        const mWin = windowMinuteOfDay(dateObj, w);
        const active = isClosed ? false : isInWindow(mWin, w);
        const utcWin = toUtcClockWindow(w, dateObj);
        const dual = formatRangeDual(w.startMin, w.endMin);

        const rangeUtc = dual.utc;
        const labelUtc = isNy ? "ET" : LABEL_UTC;
        const rangeUtc7 = isNy
          ? `${minToHhMm(shiftMin(utcWin.startMin, 7))}–${minToHhMm(shiftMin(utcWin.endMin, 7))}`
          : dual.utc7;
        const progress = windowProgress(mWin, w);
        const remaining = windowRemainingMin(mWin, w);

        return (
          <WindowRow
            key={w.id}
            label={w.label}
            rangeUtc={rangeUtc}
            labelUtc={labelUtc}
            rangeUtc7={rangeUtc7}
            labelUtc7={LABEL_UTC7}
            active={active}
            progress={progress}
            remaining={remaining}
            accent={accent}
          />
        );
      })}
    </div>
  );
}

export const SessionWindowList = memo(SessionWindowListImpl);

function SilverBulletListImpl({
  windows,
  at,
  className,
}: {
  windows: SilverBulletWindow[];
  at: Date | number | string;
  className?: string;
}) {
  const ts = typeof at === "string" ? new Date(at) : at;
  const dateObj = typeof ts === "number" ? new Date(ts) : ts;
  const mEt = nyMinuteOfDay(dateObj);
  const offset = nyUtcOffsetMin(dateObj);

  const fmtEt = (min: number) => {
    const h = Math.floor(min / 60);
    const mm = min % 60;
    return `${String(h).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
  };

  const isClosed = isMarketClosed(dateObj);

  return (
    <div className={cn("space-y-1.5", className)}>
      {windows.map((w) => {
        const active = isClosed ? false : isInEtWindow(mEt, w.startMinEt, w.endMinEt);
        let progress: number | null = null;
        let remaining: number | null = null;
        if (active) {
          const dur = w.endMinEt - w.startMinEt;
          const elapsed = mEt - w.startMinEt;
          progress = dur > 0 ? elapsed / dur : 0;
          remaining = Math.max(0, w.endMinEt - mEt);
        }

        const utcStart = (((w.startMinEt + offset) % (24 * 60)) + (24 * 60)) % (24 * 60);
        const utcEnd = (((w.endMinEt + offset) % (24 * 60)) + (24 * 60)) % (24 * 60);

        const utc7Start = shiftMin(utcStart, 7);
        const utc7End = shiftMin(utcEnd, 7);

        return (
          <WindowRow
            key={w.id}
            label={w.label.replace(" Silver Bullet", "")}
            rangeUtc={`${fmtEt(w.startMinEt)}–${fmtEt(w.endMinEt)}`}
            labelUtc="ET"
            rangeUtc7={`${minToHhMm(utc7Start)}–${minToHhMm(utc7End)}`}
            labelUtc7={LABEL_UTC7}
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

export const SilverBulletList = memo(SilverBulletListImpl);
