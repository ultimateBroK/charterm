"use client";

import Link from "next/link";

import type { DeskCalendarResponse } from "@/lib/desk";
import {
  formatEventTimeShortPair,
  LABEL_UTC,
  LABEL_UTC7,
} from "@/lib/time/display";
import { fill, useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

function impactTone(impact: string) {
  if (impact === "high") return "text-bear bg-bear/15";
  if (impact === "medium") return "text-warn bg-amber-500/12";
  return "text-muted-foreground bg-muted/30";
}

/**
 * Calendar as a flat list tile — same rhythm as MarketBoard rows.
 * No nested “highlight” card that sticks out of the grid.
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
  const { t } = useI18n();
  const events = data?.events.slice(0, 5) ?? [];

  return (
    <section
      className={cn(
        "glass-surface flex h-full flex-col rounded-2xl",
        className,
      )}
    >
      <header className="flex items-center justify-between gap-2 border-b glass-hairline px-3.5 py-2">
        <div className="min-w-0">
          <h3 className="text-[13px] font-semibold tracking-tight">
            {t.overview.calendarTitle}
          </h3>
          <p className="text-[11px] text-muted-foreground">
            {data
              ? fill(t.overview.highImpactCount, { n: data.highImpactCount })
              : t.overview.calendarUpcoming}
          </p>
        </div>
        <Link
          href="/calendar"
          className="shrink-0 text-[11px] text-muted-foreground hover:text-primary"
        >
          {t.common.all}
        </Link>
      </header>

      <div className="min-h-0 flex-1 px-2 py-1">
        {error ? (
          <p className="px-1.5 py-2 text-xs text-destructive">{error}</p>
        ) : events.length === 0 ? (
          <p className="px-1.5 py-3 text-[12px] text-muted-foreground">
            {t.overview.calendarEmpty}
          </p>
        ) : (
          <ul className="divide-y divide-border/30 dark:divide-white/[0.04]">
            {events.map((e, i) => {
              const pair = formatEventTimeShortPair(e.at);
              return (
                <li
                  key={`${e.at}-${e.title}-${i}`}
                  className="flex items-start gap-2.5 px-1.5 py-2.5"
                >
                  <span
                    className={cn(
                      "mt-0.5 shrink-0 rounded px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide",
                      impactTone(e.impact),
                    )}
                  >
                    {e.currency}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[12px] font-medium leading-snug">
                      {e.title}
                    </p>
                    <p className="mt-0.5 font-mono text-[10px] tabular-nums text-muted-foreground">
                      {pair.utc}{" "}
                      <span className="opacity-60">{LABEL_UTC}</span>
                      <span className="mx-1 opacity-30">·</span>
                      <span className="text-primary">{pair.utc7}</span>{" "}
                      <span className="opacity-60">{LABEL_UTC7}</span>
                    </p>
                  </div>
                  {e.impact === "high" ? (
                    <span className="mt-0.5 shrink-0 text-[9px] font-medium tracking-wide text-bear/90 uppercase">
                      high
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
