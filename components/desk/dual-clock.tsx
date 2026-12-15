"use client";

import { useEffect, useState } from "react";

import { TimeFlow } from "@/components/desk/rolling-time";
import {
  formatDateTimePair,
  formatTimePair,
  LABEL_UTC,
  LABEL_UTC7,
} from "@/lib/time/display";
import { cn } from "@/lib/utils";

type DualClockProps = {
  /** Fixed instant (session snapshot); omit for live ticking */
  at?: string | Date | number;
  /** topbar = compact day+time; panel = large time readout */
  variant?: "topbar" | "panel" | "inline";
  /** Show only local time (UTC+7); parallel clocks live in the bottom StatusBar dock. */
  localOnly?: boolean;
  className?: string;
  live?: boolean;
};

/**
 * Show local time (UTC+7 / Asia/Ho_Chi_Minh) by default, with optional dual UTC view.
 *
 * Live clocks defer the first paint until mount so SSR HTML never
 * differs from the client's first render by a second (hydration mismatch).
 */
export function DualClock({
  at,
  variant = "panel",
  localOnly = true,
  className,
  live = !at,
}: DualClockProps) {
  // Fixed `at` is stable across SSR/CSR. Live clocks start unset and fill in after mount.
  const fixedMs = at != null ? new Date(at).getTime() : null;
  const [now, setNow] = useState<number | null>(() =>
    live && fixedMs == null ? null : (fixedMs ?? null),
  );

  useEffect(() => {
    if (fixedMs != null && !live) {
      setNow(fixedMs);
      return;
    }
    // Client-only: set current time then tick when live
    setNow(Date.now());
    if (!live) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [fixedMs, live]);

  // Placeholder keeps layout stable until client mount (live clocks only).
  if (now == null) {
    if (variant === "topbar") {
      return (
        <span
          className={cn(
            "hidden items-center gap-1.5 font-mono text-[10px] tabular-nums text-muted-foreground md:inline-flex lg:text-[11px]",
            className,
          )}
          aria-hidden
        >
          {!localOnly ? (
            <>
              <span>
                <span className="text-foreground/80">-- ---, --:--:--</span>
                <span className="ml-1 text-muted-foreground">{LABEL_UTC}</span>
              </span>
              <span className="text-muted-foreground/40">·</span>
            </>
          ) : null}
          <span>
            <span className="text-primary">-- ---, --:--:--</span>
            <span className="ml-1 text-muted-foreground">{LABEL_UTC7}</span>
          </span>
        </span>
      );
    }
    if (variant === "inline") {
      return (
        <span
          className={cn(
            "font-mono text-[11px] tabular-nums text-muted-foreground",
            className,
          )}
          aria-hidden
        >
          {!localOnly ? (
            <>
              --:--:-- {LABEL_UTC}
              <span className="mx-1 opacity-40">·</span>
            </>
          ) : null}
          --:--:-- {LABEL_UTC7}
        </span>
      );
    }
    return (
      <div
        className={cn(
          "flex flex-wrap items-end justify-between gap-x-4 gap-y-1",
          className,
        )}
        aria-hidden
      >
        {!localOnly ? (
          <div className="min-w-0">
            <p className="text-[10px] font-medium tracking-wide text-muted-foreground uppercase">
              {LABEL_UTC}
            </p>
            <p className="font-mono text-lg sm:text-xl font-semibold tracking-tight tabular-nums text-foreground/90 leading-tight">
              --:--:--
            </p>
          </div>
        ) : null}
        <div className={cn("min-w-0", !localOnly && "text-right")}>
          <p className="text-[10px] font-medium tracking-wide text-muted-foreground uppercase">
            {LABEL_UTC7}
          </p>
          <p className="font-mono text-lg sm:text-xl font-semibold tracking-tight tabular-nums text-primary/95 leading-tight">
            --:--:--
          </p>
        </div>
      </div>
    );
  }

  if (variant === "topbar") {
    const pair = formatDateTimePair(now);
    const timePair = formatTimePair(now);
    const dateOnlyUtc = pair.utc.replace(/,?\s*\d{2}:\d{2}:\d{2}/, "");
    const dateOnlyUtc7 = pair.utc7.replace(/,?\s*\d{2}:\d{2}:\d{2}/, "");
    return (
      <span
        className={cn(
          "hidden items-center gap-1.5 font-mono text-[10px] tabular-nums text-muted-foreground md:inline-flex lg:text-[11px]",
          className,
        )}
        title={
          localOnly
            ? `${pair.utc7} ${LABEL_UTC7}`
            : `${pair.utc} ${LABEL_UTC} · ${pair.utc7} ${LABEL_UTC7}`
        }
      >
        {!localOnly ? (
          <>
            <span className="inline-flex items-baseline gap-1">
              <span className="text-foreground/80">
                {dateOnlyUtc}, <TimeFlow time={timePair.utc} duration={280} className="font-mono" />
              </span>
              <span className="text-muted-foreground">{LABEL_UTC}</span>
            </span>
            <span className="text-muted-foreground/40">·</span>
          </>
        ) : null}
        <span className="inline-flex items-baseline gap-1">
          <span className="text-primary">
            {dateOnlyUtc7}, <TimeFlow time={timePair.utc7} duration={280} className="font-mono" />
          </span>
          <span className="text-muted-foreground">{LABEL_UTC7}</span>
        </span>
      </span>
    );
  }

  if (variant === "inline") {
    const pair = formatTimePair(now);
    return (
      <span
        className={cn(
          "inline-flex items-baseline gap-1 font-mono text-[11px] tabular-nums text-muted-foreground",
          className,
        )}
      >
        {!localOnly ? (
          <>
            <TimeFlow time={pair.utc} duration={280} className="font-mono" /> {LABEL_UTC}
            <span className="mx-0.5 opacity-40">·</span>
          </>
        ) : null}
        <TimeFlow time={pair.utc7} duration={280} className="font-mono" /> {LABEL_UTC7}
      </span>
    );
  }

  // panel
  const timePair = formatTimePair(now);
  const datePair = formatDateTimePair(now);
  const dateOnlyUtc = datePair.utc.replace(/,?\s*\d{2}:\d{2}:\d{2}/, "");
  const dateOnlyUtc7 = datePair.utc7.replace(/,?\s*\d{2}:\d{2}:\d{2}/, "");

  return (
    <div
      className={cn(
        "flex flex-wrap items-end justify-between gap-x-4 gap-y-1",
        className,
      )}
    >
      {!localOnly ? (
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <p className="text-[10px] font-medium tracking-wide text-muted-foreground uppercase">
              {LABEL_UTC}
            </p>
            <span className="text-[10px] font-mono text-muted-foreground">{dateOnlyUtc}</span>
          </div>
          <p className="font-mono text-lg sm:text-xl font-semibold tracking-tight tabular-nums text-foreground/90 leading-tight">
            <TimeFlow time={timePair.utc} duration={280} className="font-mono" />
          </p>
        </div>
      ) : null}
      <div className={cn("min-w-0", !localOnly && "text-right")}>
        <div className={cn("flex items-center gap-1.5", !localOnly && "justify-end")}>
          <span className="text-[10px] font-mono text-muted-foreground">{dateOnlyUtc7}</span>
          <p className="text-[10px] font-medium tracking-wide text-muted-foreground uppercase">
            {LABEL_UTC7}
          </p>
        </div>
        <p className="font-mono text-lg sm:text-xl font-semibold tracking-tight tabular-nums text-primary/95 leading-tight">
          <TimeFlow time={timePair.utc7} duration={280} className="font-mono" />
        </p>
      </div>
    </div>
  );
}
