"use client";

import { useEffect, useState } from "react";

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
  /** topbar = compact day+time; panel = large dual times */
  variant?: "topbar" | "panel" | "inline";
  className?: string;
  live?: boolean;
};

/**
 * Show UTC and UTC+7 (Asia/Ho_Chi_Minh) side by side.
 */
export function DualClock({
  at,
  variant = "panel",
  className,
  live = !at,
}: DualClockProps) {
  const [now, setNow] = useState(() =>
    at != null ? new Date(at).getTime() : Date.now(),
  );

  useEffect(() => {
    if (at != null) {
      setNow(new Date(at).getTime());
      if (!live) return;
    }
    if (!live) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [at, live]);

  if (variant === "topbar") {
    const pair = formatDateTimePair(now);
    return (
      <span
        className={cn(
          "hidden items-center gap-1.5 font-mono text-[10px] tabular-nums text-muted-foreground sm:inline-flex lg:text-[11px]",
          className,
        )}
        title={`${pair.utc} ${LABEL_UTC} · ${pair.utc7} ${LABEL_UTC7}`}
      >
        <span>
          <span className="text-foreground/80">{pair.utc}</span>
          <span className="ml-1 text-muted-foreground/70">{LABEL_UTC}</span>
        </span>
        <span className="text-muted-foreground/40">·</span>
        <span>
          <span className="text-emerald-400/90">{pair.utc7}</span>
          <span className="ml-1 text-muted-foreground/70">{LABEL_UTC7}</span>
        </span>
      </span>
    );
  }

  if (variant === "inline") {
    const pair = formatTimePair(now);
    return (
      <span
        className={cn(
          "font-mono text-[11px] tabular-nums text-muted-foreground",
          className,
        )}
      >
        {pair.utc} {LABEL_UTC}
        <span className="mx-1 opacity-40">·</span>
        {pair.utc7} {LABEL_UTC7}
      </span>
    );
  }

  // panel
  const pair = formatTimePair(now);
  return (
    <div
      className={cn(
        "flex flex-wrap items-end justify-between gap-x-4 gap-y-1",
        className,
      )}
    >
      <div className="min-w-0">
        <p className="text-[10px] font-medium tracking-wide text-muted-foreground uppercase">
          {LABEL_UTC}
        </p>
        <p className="font-mono text-xl font-semibold tracking-tight tabular-nums text-foreground/90">
          {pair.utc}
        </p>
      </div>
      <div className="min-w-0 text-right">
        <p className="text-[10px] font-medium tracking-wide text-muted-foreground uppercase">
          {LABEL_UTC7}
        </p>
        <p className="font-mono text-xl font-semibold tracking-tight tabular-nums text-emerald-300/95">
          {pair.utc7}
        </p>
      </div>
    </div>
  );
}
