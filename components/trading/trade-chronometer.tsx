"use client";

import * as React from "react";
import { parseTimeToUtcMs, formatToLocalDateTime } from "@/lib/telegram/formatters";
import { TimeFlow } from "@/components/desk/rolling-time";
import { cn } from "@/lib/utils";

export type HoldPhase = "scalp" | "intraday" | "swing";

export interface ElapsedDurationParts {
  totalSeconds: number;
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  phase: HoldPhase;
  formatted: string;
}

/**
 * Pure computation of elapsed holding duration between openTime and end timestamp.
 * Uses broker server offset alignment via parseTimeToUtcMs.
 */
export function computeElapsedParts(
  openTime?: string | null,
  endTime?: number | string | null,
  serverOffsetHours?: number,
): ElapsedDurationParts | null {
  if (!openTime) return null;
  const startMs = parseTimeToUtcMs(openTime, serverOffsetHours);
  const endMs =
    typeof endTime === "number"
      ? endTime
      : endTime
        ? parseTimeToUtcMs(endTime, serverOffsetHours)
        : Date.now();

  if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs < startMs - 10_000) {
    return null;
  }

  const totalSeconds = Math.max(0, Math.floor((endMs - startMs) / 1000));
  const days = Math.floor(totalSeconds / 86_400);
  const hours = Math.floor((totalSeconds % 86_400) / 3_600);
  const minutes = Math.floor((totalSeconds % 3_600) / 60);
  const seconds = totalSeconds % 60;

  const phase: HoldPhase =
    totalSeconds < 1_800 ? "scalp" : totalSeconds < 28_800 ? "intraday" : "swing";

  const pad = (n: number) => String(n).padStart(2, "0");
  const hms = `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
  const formatted = days > 0 ? `${days}d ${hms}` : hms;

  return {
    totalSeconds,
    days,
    hours,
    minutes,
    seconds,
    phase,
    formatted,
  };
}

const PHASE_META: Record<
  HoldPhase,
  {
    label: string;
    ringStroke: string;
    capsuleBorder: string;
    phaseBadge: string;
  }
> = {
  scalp: {
    label: "Scalp",
    ringStroke: "stroke-muted-foreground/80",
    capsuleBorder: "border-border/70 bg-muted/25",
    phaseBadge: "text-muted-foreground",
  },
  intraday: {
    label: "Intraday",
    ringStroke: "stroke-primary",
    capsuleBorder: "border-primary/25 bg-primary/[0.06]",
    phaseBadge: "text-primary/85",
  },
  swing: {
    label: "Swing",
    ringStroke: "stroke-warn",
    capsuleBorder: "border-warn/30 bg-warn/[0.07]",
    phaseBadge: "text-warn",
  },
};

/**
 * 14x14 machined chronometer dial.
 * Live mode sweeps smoothly around the 60-second bezel; closed mode shows a crisp static arc.
 */
function ChronometerDial({
  seconds,
  phase,
  mode,
}: {
  seconds: number;
  phase: HoldPhase;
  mode: "live" | "closed";
}) {
  const radius = 5.25;
  const circumference = 2 * Math.PI * radius;
  const progress = mode === "live" ? Math.max(1 / 60, (seconds % 60) / 60) : 0.72;
  const dashOffset = circumference * (1 - progress);

  return (
    <svg
      viewBox="0 0 14 14"
      width="14"
      height="14"
      aria-hidden="true"
      className="size-3.5 shrink-0"
    >
      {/* 12 o'clock bezel index notch */}
      <line
        x1="7"
        y1="0.75"
        x2="7"
        y2="2"
        className="stroke-muted-foreground/50"
        strokeWidth="1"
        strokeLinecap="round"
      />
      {/* Base dial track */}
      <circle
        cx="7"
        cy="7"
        r={radius}
        fill="none"
        className="stroke-border-strong/60"
        strokeWidth="1.25"
      />
      {/* Sweeping progress arc */}
      <circle
        cx="7"
        cy="7"
        r={radius}
        fill="none"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeDasharray={circumference}
        strokeDashoffset={dashOffset}
        transform="rotate(-90 7 7)"
        className={cn(
          mode === "live"
            ? cn(PHASE_META[phase].ringStroke, "transition-[stroke-dashoffset] duration-300 ease-out")
            : "stroke-muted-foreground/65",
        )}
      />
      {/* Center pivot dot */}
      <circle
        cx="7"
        cy="7"
        r="1"
        className={cn(
          mode === "live"
            ? phase === "swing"
              ? "fill-warn"
              : phase === "intraday"
                ? "fill-primary"
                : "fill-foreground/75"
            : "fill-muted-foreground/60",
        )}
      />
    </svg>
  );
}

export interface TradeChronometerProps {
  openTime?: string | null;
  /** End timestamp: live epoch ms when mode="live", or ISO/MT5 closeTime string when mode="closed". */
  endTime?: number | string | null;
  /** Live MT5 broker server UTC offset in hours (falls back to DST-aware MetaQuotes EET/EEST when omitted). */
  serverOffsetHours?: number;
  mode?: "live" | "closed";
  locale?: "vi" | "en";
  /** Display formatted open timestamp above the chronometer capsule. */
  showOpenTime?: boolean;
  /** Display SCALP / INTRA / SWING phase label on live mode. */
  showPhase?: boolean;
  /** Tighter spacing for compact table cells or mobile rows. */
  compact?: boolean;
  /** Plain one-line readout (`03:04:46 Intraday`) for dense headers: no dial, no capsule. */
  inline?: boolean;
  className?: string;
}

export const TradeChronometer = React.memo(function TradeChronometer({
  openTime,
  endTime,
  serverOffsetHours,
  mode = "live",
  locale = "en",
  showOpenTime = false,
  showPhase = true,
  compact = false,
  inline = false,
  className,
}: TradeChronometerProps) {
  const parts = React.useMemo(
    () => computeElapsedParts(openTime, endTime, serverOffsetHours),
    [openTime, endTime, serverOffsetHours],
  );

  const openTimeStr = React.useMemo(
    () => (showOpenTime && openTime ? formatToLocalDateTime(openTime, false, serverOffsetHours) : ""),
    [showOpenTime, openTime, serverOffsetHours],
  );

  if (inline) {
    if (!parts) {
      return (
        <span
          data-slot="trade-chronometer"
          data-mode={mode}
          className={cn("font-mono tabular-nums text-muted-foreground/60", className)}
        >
          —
        </span>
      );
    }
    const inlineMeta = PHASE_META[parts.phase];
    return (
      <span
        data-slot="trade-chronometer"
        data-mode={mode}
        data-phase={parts.phase}
        title={
          mode === "live"
            ? locale === "vi"
              ? `Đang giữ lệnh ${parts.formatted}`
              : `Holding for ${parts.formatted}`
            : locale === "vi"
              ? `Thời gian giữ lệnh: ${parts.formatted}`
              : `Held for ${parts.formatted}`
        }
        className={cn(
          "inline-flex items-baseline gap-1.5 whitespace-nowrap font-mono tabular-nums",
          className,
        )}
      >
        <span>{parts.formatted}</span>
        {mode === "live" && showPhase && (
          <span
            className={cn(
              "font-medium",
              parts.phase === "swing"
                ? "text-warn"
                : parts.phase === "intraday"
                  ? "text-bull"
                  : "text-muted-foreground",
            )}
          >
            {inlineMeta.label}
          </span>
        )}
      </span>
    );
  }

  if (!parts) {
    return (
      <div
        data-slot="trade-chronometer"
        data-mode={mode}
        className={cn("inline-flex flex-col leading-tight", className)}
      >
        {showOpenTime && (
          <span className="font-mono tabular-nums text-[11px] text-muted-foreground">
            {openTimeStr || "—"}
          </span>
        )}
        {!showOpenTime && (
          <span className="font-mono tabular-nums text-[11px] text-muted-foreground/60">
            —
          </span>
        )}
      </div>
    );
  }

  const meta = PHASE_META[parts.phase];
  const tooltip =
    mode === "live"
      ? locale === "vi"
        ? `Đang giữ lệnh ${parts.formatted}`
        : `Holding for ${parts.formatted}`
      : locale === "vi"
        ? `Thời gian giữ lệnh: ${parts.formatted}`
        : `Held for ${parts.formatted}`;

  return (
    <div
      data-slot="trade-chronometer"
      data-mode={mode}
      data-phase={parts.phase}
      title={tooltip}
      className={cn(
        "inline-flex flex-col whitespace-nowrap select-none",
        compact ? "gap-0.5" : "gap-1",
        className,
      )}
    >
      {showOpenTime && openTimeStr && (
        <span className="font-mono tabular-nums text-[10px] leading-none text-muted-foreground/80">
          {openTimeStr}
        </span>
      )}

      <div
        className={cn(
          "inline-flex items-center w-fit rounded-[6px] border font-mono tabular-nums leading-none",
          compact ? "gap-1 px-1.5 py-0.5 text-[10.5px]" : "gap-1.5 px-2 py-1 text-[11px]",
          mode === "live"
            ? meta.capsuleBorder
            : "border-border/50 bg-muted/20 text-muted-foreground",
        )}
      >
        <ChronometerDial seconds={parts.seconds} phase={parts.phase} mode={mode} />

        {parts.days > 0 && (
          <span className="px-1 py-px rounded-[3px] bg-foreground/10 text-[9.5px] font-semibold tracking-tight text-foreground">
            {parts.days}D
          </span>
        )}

        {mode === "live" ? (
          <TimeFlow
            hours={parts.hours}
            minutes={parts.minutes}
            seconds={parts.seconds}
            duration={240}
            className="font-semibold text-foreground/95 tracking-tight"
          />
        ) : (
          <span className="font-medium text-foreground/85 tracking-tight">
            {`${String(parts.hours).padStart(2, "0")}:${String(parts.minutes).padStart(2, "0")}:${String(parts.seconds).padStart(2, "0")}`}
          </span>
        )}

        {mode === "live" && showPhase && !compact && (
          <>
            <span className="h-2.5 w-px bg-border-strong/70" aria-hidden="true" />
            <span
              className={cn(
                "text-[9px] font-semibold tracking-[0.06em]",
                meta.phaseBadge,
              )}
            >
              {meta.label}
            </span>
          </>
        )}
      </div>
    </div>
  );
});
