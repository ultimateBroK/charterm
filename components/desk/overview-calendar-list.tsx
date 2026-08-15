"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import { BellIcon, CalendarIcon, FilterIcon } from "lucide-react";

import type { DeskCalendarResponse } from "@/lib/desk";
import {
  formatEventTimeShortPair,
  LABEL_UTC,
  LABEL_UTC7,
} from "@/lib/time/display";
import { fill, localizeError, useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

function impactTone(impact: string) {
  if (impact === "high") return "text-bear bg-bear/15 border border-bear/30 font-bold";
  if (impact === "medium") return "text-warn bg-warn/10 font-semibold";
  return "text-muted-foreground bg-muted/40 font-medium";
}

function getCountdownText(eventTimeIso: string, t: ReturnType<typeof useI18n>["t"]): string | null {
  try {
    const eventMs = Date.parse(eventTimeIso);
    const nowMs = Date.now();
    const diffMs = eventMs - nowMs;
    if (diffMs <= 0) return null;
    const diffMin = Math.floor(diffMs / 60000);
    if (diffMin < 60) return fill(t.overview.inMinutes, { n: diffMin });
    const diffH = Math.floor(diffMin / 60);
    const remM = diffMin % 60;
    if (diffH < 24) {
      return remM > 0
        ? fill(t.overview.inHoursMinutes, { h: diffH, m: remM })
        : fill(t.overview.inHours, { h: diffH });
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Calendar as a flat list tile with High-Impact toggle filter & localized countdowns.
 */
export function OverviewCalendarList({
  data,
  error,
  className,
}: {
  data?: DeskCalendarResponse | null;
  error?: string | null;
  className?: string;
}) {
  const { t, locale } = useI18n();
  const [highOnly, setHighOnly] = useState(false);

  const displayEvents = useMemo(() => {
    if (!data?.events) return [];
    let list = data.events;
    if (highOnly) {
      list = list.filter((e) => e.impact === "high");
    }
    return list.slice(0, 6);
  }, [data, highOnly]);

  return (
    <section
      className={cn(
        "glass-surface flex h-full flex-col rounded-2xl",
        className,
      )}
    >
      <header className="flex items-center justify-between gap-2 border-b glass-hairline px-4 py-3">
        <div className="min-w-0">
          <h3 className="flex items-center gap-1.5 text-[13px] font-bold tracking-tight">
            <CalendarIcon className="size-3.5 text-warn" />
            {t.overview.calendarTitle}
          </h3>
          <p className="mt-0.5 text-[11px] text-muted-foreground">
            {data
              ? fill(t.overview.highImpactCount, { n: data.highImpactCount })
              : t.overview.calendarUpcoming}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setHighOnly(!highOnly)}
            className={cn(
              "inline-flex items-center gap-1 rounded-md px-2 py-1 text-[10px] font-semibold transition-all cursor-pointer",
              highOnly
                ? "bg-bear/20 text-bear border border-bear/30"
                : "bg-muted/40 text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
            title={t.overview.nextHigh}
          >
            <FilterIcon className="size-2.5" />
            HIGH
          </button>
          <Link
            href="/calendar"
            className="shrink-0 text-[11px] font-semibold text-muted-foreground hover:text-primary transition-colors"
          >
            {t.common.all}
          </Link>
        </div>
      </header>

      <div className="min-h-0 flex-1 px-3 py-1.5">
        {error ? (
          <p className="px-1.5 py-2 text-xs text-destructive">{localizeError(error, locale)}</p>
        ) : displayEvents.length === 0 ? (
          <p className="px-1.5 py-4 text-center text-[12px] text-muted-foreground">
            {t.overview.calendarEmpty}
          </p>
        ) : (
          <ul className="divide-y divide-border/30">
            {displayEvents.map((e, i) => {
              const pair = formatEventTimeShortPair(e.at);
              const countdown = getCountdownText(e.at, t);

              return (
                <li
                  key={`${e.at}-${e.title}-${i}`}
                  className="flex items-start gap-2.5 py-2.5 px-1 hover:bg-accent/30 rounded-lg transition-colors"
                >
                  <span
                    className={cn(
                      "mt-0.5 shrink-0 rounded px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-wide",
                      impactTone(e.impact),
                    )}
                  >
                    {e.currency}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1">
                      <p className="truncate text-[12px] font-semibold leading-snug">
                        {e.title}
                      </p>
                      {countdown && (
                        <span className="shrink-0 font-mono text-[9px] font-bold text-warn bg-warn/10 px-1.5 py-0.5 rounded">
                          {countdown}
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 font-mono text-[10px] tabular-nums text-muted-foreground">
                      {pair.utc}{" "}
                      <span className="opacity-60">{LABEL_UTC}</span>
                      <span className="mx-1 opacity-30">·</span>
                      <span className="font-semibold text-primary">{pair.utc7}</span>{" "}
                      <span className="opacity-60">{LABEL_UTC7}</span>
                    </p>
                  </div>
                  {e.impact === "high" ? (
                    <span className="mt-0.5 shrink-0 flex items-center gap-0.5 text-[9px] font-bold tracking-wide text-bear uppercase bg-bear/10 px-1 py-0.5 rounded">
                      <BellIcon className="size-2.5 animate-pulse" />
                      HIGH
                    </span>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
