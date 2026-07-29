"use client";

import { memo } from "react";
import { useI18n } from "@/lib/i18n";
import {
  formatEventTimePair,
  formatEventTimeShortPair,
  LABEL_UTC,
  LABEL_UTC7,
} from "@/lib/time/display";
import { cn } from "@/lib/utils";

export type CalendarEventRow = {
  title: string;
  currency: string;
  at: string;
  impact: "high" | "medium" | "low" | "holiday" | "unknown";
  forecast?: string;
  previous?: string;
  actual?: string;
};

export type CalendarPanelProps = {
  events: CalendarEventRow[];
  from?: string;
  to?: string;
  highImpactCount?: number;
  cached?: boolean;
  className?: string;
  /**
   * table — desk research columns (Actual / Forecast / Previous)
   * compact — chat tool card with 3 labeled metric cells
   */
  variant?: "table" | "compact";
  maxHeightClassName?: string;
  /** Tighter overview density; omit empty A/F/P rows */
  dense?: boolean;
  /** Hide meta header strip */
  hideHeader?: boolean;
};

function impactClass(impact: CalendarEventRow["impact"]) {
  switch (impact) {
    case "high":
      return "border-red-500/40 bg-bear/15 text-bear";
    case "medium":
      return "border-amber-500/40 bg-warn/10 text-warn";
    case "holiday":
      return "border-border bg-muted/50 text-muted-foreground";
    default:
      return "border-border/60 bg-muted/30 text-muted-foreground";
  }
}

function formatWhenDual(iso: string) {
  const p = formatEventTimePair(iso);
  return (
    <span className="block space-y-0.5">
      <span className="block">
        {p.utc}{" "}
        <span className="text-muted-foreground/70">{LABEL_UTC}</span>
      </span>
      <span className="block text-primary">
        {p.utc7}{" "}
        <span className="text-muted-foreground/70">{LABEL_UTC7}</span>
      </span>
    </span>
  );
}

function formatTimeShortDual(iso: string) {
  const p = formatEventTimeShortPair(iso);
  return (
    <span className="block space-y-0.5 font-mono text-[11px] leading-tight tabular-nums">
      <span className="block text-muted-foreground">
        {p.utc}{" "}
        <span className="text-[9px] tracking-wide">{LABEL_UTC}</span>
      </span>
      <span className="block text-primary">
        {p.utc7}{" "}
        <span className="text-[9px] tracking-wide text-muted-foreground">
          {LABEL_UTC7}
        </span>
      </span>
    </span>
  );
}

function cell(value?: string) {
  const v = value?.trim();
  return v && v.length > 0 ? v : "—";
}

function MetricCell({
  label,
  value,
  emphasis,
}: {
  label: string;
  value?: string;
  emphasis?: boolean;
}) {
  const display = cell(value);
  const empty = display === "—";
  return (
    <div
      className={cn(
        "min-w-0 rounded-md border px-2 py-1.5",
        emphasis
          ? "border-primary/25 bg-primary-soft"
          : "border-border/40 bg-muted/20",
      )}
    >
      <div className="text-[9px] font-medium tracking-wide text-muted-foreground uppercase">
        {label}
      </div>
      <div
        className={cn(
          "mt-0.5 font-mono text-xs tabular-nums",
          empty
            ? "text-muted-foreground/70"
            : emphasis
              ? "font-semibold text-primary"
              : "text-foreground/90",
        )}
      >
        {display}
      </div>
    </div>
  );
}

function HeaderBar({
  highImpactCount,
  from,
  to,
  cached,
}: Pick<
  CalendarPanelProps,
  "highImpactCount" | "from" | "to" | "cached"
>) {
  const { t } = useI18n();
  return (
    <div className="mb-2 flex flex-wrap items-center gap-x-2 px-0.5 text-[11px] text-muted-foreground">
      <span className="font-medium text-foreground">{t.calendar.panelTitle}</span>
      <span className="opacity-40">·</span>
      <span>{t.calendar.ffWeek}</span>
      {highImpactCount != null ? (
        <>
          <span className="opacity-40">·</span>
          <span className="text-bear">
            {t.calendar.highCount.replace("{n}", String(highImpactCount))}
          </span>
        </>
      ) : null}
      {from && to ? (
        <>
          <span className="opacity-40">·</span>
          <span>
            {from.slice(0, 10)} → {to.slice(0, 10)}
          </span>
        </>
      ) : null}
      {cached ? (
        <>
          <span className="opacity-40">·</span>
          <span className="text-primary">{t.snapshot.cache}</span>
        </>
      ) : null}
    </div>
  );
}

function hasAnyMetric(e: CalendarEventRow) {
  return Boolean(
    e.actual?.trim() || e.forecast?.trim() || e.previous?.trim(),
  );
}

function CompactList({
  events,
  maxHeightClassName,
  dense,
}: {
  events: CalendarEventRow[];
  maxHeightClassName?: string;
  /** Overview: tighter cards; hide A/F/P row when all empty */
  dense?: boolean;
}) {
  const { t } = useI18n();
  return (
    <ul
      className={cn(
        dense ? "space-y-1.5" : "space-y-2",
        maxHeightClassName ? "overflow-y-auto pr-0.5" : null,
        maxHeightClassName,
      )}
    >
      {events.map((e, i) => {
        const showMetrics = !dense || hasAnyMetric(e);
        return (
          <li
            key={`${e.at}-${e.title}-${i}`}
            className={cn(
              "rounded-lg border border-border/30 bg-background/30 text-xs dark:border-white/[0.05] dark:bg-white/[0.02]",
              dense ? "px-2 py-1.5" : "px-2.5 py-2",
              e.impact === "high" &&
                "border-bear/25 bg-bear/5 dark:border-bear/25",
            )}
          >
            <div className="flex flex-wrap items-start gap-1.5">
              <span
                className={cn(
                  "shrink-0 rounded border px-1.5 py-px text-[9px] font-semibold tracking-wide uppercase",
                  impactClass(e.impact),
                )}
              >
                {e.impact}
              </span>
              <span className="w-8 shrink-0 text-[11px] font-semibold text-foreground">
                {e.currency}
              </span>
              <div className="min-w-0 flex-1">
                <div className="truncate text-[12px] font-medium leading-snug text-foreground/90">
                  {e.title}
                </div>
                <div className="text-[10px] text-muted-foreground">
                  {formatWhenDual(e.at)}
                </div>
              </div>
            </div>
            {showMetrics ? (
              <div
                className={cn(
                  "grid grid-cols-3 gap-1",
                  dense ? "mt-1.5" : "mt-2 gap-1.5",
                )}
              >
                <MetricCell label={t.calendar.actual} value={e.actual} emphasis />
                <MetricCell label={t.calendar.forecast} value={e.forecast} />
                <MetricCell label={t.calendar.previous} value={e.previous} />
              </div>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}

function TableView({
  events,
  maxHeightClassName,
}: {
  events: CalendarEventRow[];
  maxHeightClassName?: string;
}) {
  const { t } = useI18n();
  return (
    <>
      {/* Desktop / tablet: full columns */}
      <div
        className={cn(
          "desk-scroll-x hidden md:block",
          maxHeightClassName ?? "max-h-[min(70vh,40rem)]",
          "overflow-y-auto",
        )}
      >
        <table className="w-full min-w-[720px] border-collapse text-left text-sm">
          <thead className="glass-nav sticky top-0 z-[1]">
            <tr className="border-b border-border/50 text-[10px] font-medium tracking-wide text-muted-foreground uppercase">
              <th className="px-2 py-2.5 font-medium">
                {t.calendar.colTime} · {LABEL_UTC} / {LABEL_UTC7}
              </th>
              <th className="px-2 py-2.5 font-medium">{t.calendar.colImpact}</th>
              <th className="px-2 py-2.5 font-medium">{t.calendar.colCcy}</th>
              <th className="px-2 py-2.5 font-medium">{t.calendar.colEvent}</th>
              <th className="px-2 py-2.5 text-right font-medium">
                {t.calendar.actual}
              </th>
              <th className="px-2 py-2.5 text-right font-medium">
                {t.calendar.forecast}
              </th>
              <th className="px-2 py-2.5 text-right font-medium">
                {t.calendar.previous}
              </th>
            </tr>
          </thead>
          <tbody>
            {events.map((e, i) => {
              const actual = cell(e.actual);
              const forecast = cell(e.forecast);
              const previous = cell(e.previous);
              return (
                <tr
                  key={`${e.at}-${e.title}-${i}`}
                  className={cn(
                    "border-b border-border/30 last:border-0 hover:bg-muted/25",
                    e.impact === "high" && "bg-bear/5",
                  )}
                >
                  <td className="whitespace-nowrap px-2 py-2.5 align-top">
                    {formatTimeShortDual(e.at)}
                  </td>
                  <td className="px-2 py-2.5">
                    <span
                      className={cn(
                        "inline-block rounded border px-1.5 py-0.5 text-[10px] font-semibold uppercase",
                        impactClass(e.impact),
                      )}
                    >
                      {e.impact}
                    </span>
                  </td>
                  <td className="px-2 py-2.5 text-xs font-semibold">
                    {e.currency}
                  </td>
                  <td
                    className="max-w-[16rem] truncate px-2 py-2.5 text-xs text-foreground/90"
                    title={e.title}
                  >
                    {e.title}
                  </td>
                  <td
                    className={cn(
                      "px-2 py-2.5 text-right font-mono text-xs tabular-nums",
                      actual === "—"
                        ? "text-muted-foreground/70"
                        : "font-semibold text-primary",
                    )}
                  >
                    {actual}
                  </td>
                  <td
                    className={cn(
                      "px-2 py-2.5 text-right font-mono text-xs tabular-nums",
                      forecast === "—"
                        ? "text-muted-foreground/70"
                        : "text-foreground/85",
                    )}
                  >
                    {forecast}
                  </td>
                  <td
                    className={cn(
                      "px-2 py-2.5 text-right font-mono text-xs tabular-nums",
                      previous === "—"
                        ? "text-muted-foreground/70"
                        : "text-muted-foreground",
                    )}
                  >
                    {previous}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Mobile: stacked cards with labeled metrics */}
      <div className="md:hidden">
        <CompactList
          events={events}
          maxHeightClassName={maxHeightClassName ?? "max-h-[min(70vh,36rem)]"}
        />
      </div>
    </>
  );
}

function EmptyCalendarMessage() {
  const { t } = useI18n();
  return (
    <p className="px-1 py-4 text-xs text-muted-foreground">
      {t.calendar.noMatchFilter}
    </p>
  );
}

/**
 * Economic calendar panel — desk table or compact chat card.
 * Actual / Forecast / Previous always labeled (never only a/f/p).
 */
export const CalendarPanel = memo(function CalendarPanel({
  events,
  from,
  to,
  highImpactCount,
  cached,
  className,
  variant = "compact",
  maxHeightClassName,
  dense,
  hideHeader,
}: CalendarPanelProps) {
  return (
    <div
      className={cn(
        "glass-surface w-full rounded-lg px-3 py-2",
        variant === "table" &&
          "max-w-none border-0 bg-transparent p-0 shadow-none [backdrop-filter:none] [-webkit-backdrop-filter:none]",
        variant === "compact" && "max-w-(--thread-max-width)",
        dense &&
          "border-0 bg-transparent p-0 shadow-none [backdrop-filter:none] [-webkit-backdrop-filter:none]",
        className,
      )}
      data-slot="economic-calendar"
      data-variant={variant}
    >
      {!hideHeader ? (
        <HeaderBar
          highImpactCount={highImpactCount}
          from={from}
          to={to}
          cached={cached}
        />
      ) : null}

      {events.length === 0 ? (
        <EmptyCalendarMessage />
      ) : variant === "table" ? (
        <TableView events={events} maxHeightClassName={maxHeightClassName} />
      ) : (
        <CompactList
          events={events}
          maxHeightClassName={maxHeightClassName}
          dense={dense}
        />
      )}
    </div>
  );
});
