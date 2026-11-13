"use client";

import { memo } from "react";

import type { SessionWindow } from "@/lib/forex/sessions/definitions";
import { isInWindow, windowMinuteOfDay } from "@/lib/forex/sessions/definitions";
import {
  formatDuration,
  formatRangeDual,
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
  targetAssets,
  statusLabel,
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
  targetAssets?: string;
  statusLabel?: string;
}) {
  const { t, locale } = useI18n();
  const isVi = locale === "vi";
  const bar =
    accent === "emerald"
      ? "bg-primary"
      : accent === "amber"
        ? "bg-warn"
        : "bg-info";
  const rowTone = active
    ? accent === "emerald"
      ? "bg-primary/[0.07]"
      : accent === "amber"
        ? "bg-warn/[0.06]"
        : "bg-info/[0.07]"
    : "hover:bg-muted/25";
  const barAccent =
    accent === "emerald"
      ? "bg-primary"
      : accent === "amber"
        ? "bg-warn"
        : "bg-info";

  return (
    <div
      className={cn(
        "relative px-3 py-2 transition-colors",
        rowTone,
      )}
    >
      {active ? (
        <span
          aria-hidden
          className={cn(
            "absolute top-1.5 bottom-1.5 left-0 w-0.5 rounded-r-full",
            barAccent,
          )}
        />
      ) : null}
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 flex-wrap items-center gap-1.5">
          <span
            className={cn(
              "text-xs font-semibold tracking-tight leading-tight",
              active ? "text-foreground" : "text-foreground/85",
            )}
          >
            {label}
          </span>
          {active ? (
            <span
              className={cn(
                "rounded px-1.5 py-0 text-[9px] font-bold tracking-wide uppercase font-mono leading-tight",
                accent === "emerald" && "border border-primary/35 bg-primary/15 text-primary",
                accent === "amber" && "border border-warn/35 bg-warn/15 text-warn",
                accent === "violet" && "border border-info/35 bg-info/15 text-info",
              )}
            >
              LIVE
            </span>
          ) : statusLabel ? (
            <span className="font-mono text-[9px] text-muted-foreground/80 uppercase leading-tight">
              {statusLabel}
            </span>
          ) : null}
        </div>
        {active && remaining != null ? (
          <span className="shrink-0 font-mono text-[10px] font-semibold text-muted-foreground tabular-nums">
            {formatDuration(remaining)} {t.overview.remaining}
          </span>
        ) : null}
      </div>

      <div className="mt-0.5 flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 font-mono text-[10.5px] leading-tight tabular-nums">
        <div className="flex flex-wrap items-center gap-x-2">
          <span className="text-muted-foreground">
            {rangeUtc}{" "}
            <span className="font-medium text-muted-foreground/80">{labelUtc}</span>
          </span>
          <span className="text-primary font-medium">
            {rangeUtc7}{" "}
            <span className="text-muted-foreground/80 font-normal">{labelUtc7}</span>
          </span>
        </div>
        {targetAssets ? (
          <span className="rounded bg-info/10 px-1.5 py-0 font-mono text-[9px] font-semibold text-info truncate max-w-full">
            {targetAssets}
          </span>
        ) : null}
      </div>

      {active && progress != null ? (
        <div className="mt-1.5 flex items-center gap-2">
          <div className="h-1 flex-1 overflow-hidden rounded-full bg-muted/70">
            <div
              className={cn("h-full rounded-full transition-[width]", bar)}
              style={{ width: `${Math.round(progress * 100)}%` }}
            />
          </div>
          <span className="shrink-0 font-mono text-[9.5px] text-muted-foreground tabular-nums">
            {Math.round(progress * 100)}% {isVi ? "đã qua" : "elapsed"}
          </span>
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
    <div className={cn("divide-y divide-border/50", className)}>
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

        let statusLabel: string | undefined;
        if (!active && !isClosed) {
          if (mWin < w.startMin) {
            statusLabel = "Upcoming";
          } else if (mWin >= w.endMin) {
            statusLabel = "Passed";
          }
        }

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
            statusLabel={statusLabel}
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
  const SB_TARGETS: Record<string, string> = {
    london_sb: "EURUSD · GBPUSD · XAUUSD",
    ny_am_sb: "US30 · NAS100 · XAUUSD · Majors",
    ny_pm_sb: "NAS100 · US30 · EURUSD",
  };
  return (
    <div className={cn("divide-y divide-border/50", className)}>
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
            targetAssets={SB_TARGETS[w.id]}
          />
        );
      })}
    </div>
  );
}

export const SilverBulletList = memo(SilverBulletListImpl);

/** Horizontal 3-column Silver Bullet Dock designed for wide cockpit placement below the 24h Liquidity Map */
export function SilverBulletDock({
  windows,
  at,
  className,
}: {
  windows: SilverBulletWindow[];
  at: Date | number | string;
  className?: string;
}) {
  const { locale } = useI18n();
  const isVi = locale === "vi";
  const ts = typeof at === "string" ? new Date(at) : at;
  const dateObj = typeof ts === "number" ? new Date(ts) : ts;
  const mEt = nyMinuteOfDay(dateObj);
  const offset = nyUtcOffsetMin(dateObj);
  const isClosed = isMarketClosed(dateObj);

  const fmtEt = (min: number) =>
    `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;

  const SB_TARGETS: Record<string, string> = {
    london_sb: "EURUSD · GBPUSD · XAUUSD",
    ny_am_sb: "US30 · NAS100 · XAUUSD",
    ny_pm_sb: "NAS100 · US30 · EURUSD",
  };

  return (
    <div className={cn("grid grid-cols-1 gap-2 sm:grid-cols-3", className)}>
      {windows.map((w) => {
        const active = isClosed ? false : isInEtWindow(mEt, w.startMinEt, w.endMinEt);
        const utcStart = (((w.startMinEt + offset) % (24 * 60)) + (24 * 60)) % (24 * 60);
        const utcEnd = (((w.endMinEt + offset) % (24 * 60)) + (24 * 60)) % (24 * 60);
        const utc7Start = shiftMin(utcStart, 7);
        const utc7End = shiftMin(utcEnd, 7);
        const remaining = active ? Math.max(0, w.endMinEt - mEt) : null;
        const startsIn = !active
          ? mEt < w.startMinEt
            ? w.startMinEt - mEt
            : 24 * 60 - mEt + w.startMinEt
          : null;

        return (
          <div
            key={w.id}
            className={cn(
              "flex flex-col justify-between rounded-xl border px-3 py-2 transition-colors",
              active
                ? "border-info/45 bg-info/[0.08]"
                : "border-border/60 bg-background/70 hover:bg-muted/20",
            )}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-foreground truncate">
                {w.label.replace(" Silver Bullet", " SB")}
              </span>
              {active ? (
                <span className="rounded bg-info/20 px-1.5 py-0 font-mono text-[9px] font-bold text-info uppercase">
                  LIVE · {remaining}m
                </span>
              ) : startsIn != null ? (
                <span className="font-mono text-[9.5px] text-muted-foreground tabular-nums">
                  {isVi ? `-${formatDuration(startsIn)}` : `in ${formatDuration(startsIn)}`}
                </span>
              ) : null}
            </div>
            <div className="mt-1 font-mono text-[10.5px] tabular-nums flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5">
              <span className="text-primary font-medium whitespace-nowrap">
                {minToHhMm(utc7Start)}–{minToHhMm(utc7End)} {LABEL_UTC7}
              </span>
              <span className="text-muted-foreground/80 whitespace-nowrap">
                {fmtEt(w.startMinEt)}–{fmtEt(w.endMinEt)} ET
              </span>
            </div>
            <div className="mt-1 truncate font-mono text-[9.5px] text-info/90">
              {SB_TARGETS[w.id]}
            </div>
          </div>
        );
      })}
    </div>
  );
}
