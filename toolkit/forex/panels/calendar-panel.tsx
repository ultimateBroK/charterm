"use client";

import { memo } from "react";
import { useI18n } from "@/lib/i18n";
import {
  formatEventTimePair,
  formatEventTimeShortPair,
  LABEL_UTC7,
} from "@/lib/time/display";
import { cn } from "@/lib/utils";
import { ToolReveal, ToolStaggerRow } from "./tool-motion";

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
   * table: desk research columns (Actual / Forecast / Previous)
   * compact: chat tool card with 3 labeled metric cells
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
      return "border-bear/40 bg-bear/15 text-bear";
    case "medium":
      return "border-warn/40 bg-warn/10 text-warn";
    case "holiday":
      return "border-border bg-muted/50 text-muted-foreground";
    default:
      return "border-border/60 bg-muted/30 text-muted-foreground";
  }
}

function formatWhenDual(iso: string) {
  const p = formatEventTimePair(iso);
  return (
    <span className="font-mono text-micro text-muted-foreground tabular-nums">
      {p.utc7} {LABEL_UTC7}
    </span>
  );
}

function formatTimeShortDual(iso: string) {
  const p = formatEventTimeShortPair(iso);
  return (
    <span className="block font-mono text-micro leading-tight tabular-nums text-primary">
      {p.utc7}{" "}
      <span className="text-micro text-muted-foreground">
        {LABEL_UTC7}
      </span>
    </span>
  );
}

function cell(value?: string) {
  const v = value?.trim();
  return v && v.length > 0 ? v : "—";
}

function MetricChip({
  label,
  value,
  emphasis,
}: {
  label: string;
  value: string;
  emphasis?: boolean;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-baseline gap-1.5 rounded-md border px-2 py-0.5 text-micro tabular-nums",
        emphasis
          ? "border-primary/25 bg-primary/10 text-primary"
          : "border-border/50 bg-muted/35 text-foreground/85",
      )}
    >
      <span className={cn("font-medium", emphasis ? "text-primary/80" : "text-muted-foreground")}>
        {label}
      </span>
      <span className="font-mono font-semibold">{value}</span>
    </span>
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
    <div className="mb-2 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 px-0.5 text-micro text-muted-foreground">
      <span className="font-medium text-foreground">{t.calendar.panelTitle}</span>
      {highImpactCount != null ? (
        <span className="text-bear">
          {t.calendar.highCount.replace("{n}", String(highImpactCount))}
        </span>
      ) : null}
      {from && to ? (
        <span>
          {from.slice(0, 10)} → {to.slice(0, 10)}
        </span>
      ) : null}
      {cached ? (
        <span className="text-muted-foreground">{t.snapshot.cache}</span>
      ) : null}
    </div>
  );
}

function impactRowAccent(impact: CalendarEventRow["impact"]) {
  switch (impact) {
    case "high":
      return "border-l-[3px] border-l-bear bg-bear/[0.06] hover:bg-bear/[0.10]";
    case "medium":
      return "border-l-[3px] border-l-warn bg-warn/[0.045] hover:bg-warn/[0.08]";
    default:
      return "border-l-[3px] border-l-border bg-transparent hover:bg-muted/30";
  }
}

function impactAriaLabel(impact: CalendarEventRow["impact"], isVi: boolean) {
  switch (impact) {
    case "high":
      return isVi ? "Tin mạnh" : "High impact";
    case "medium":
      return isVi ? "Tin trung bình" : "Medium impact";
    case "holiday":
      return isVi ? "Ngày lễ" : "Holiday";
    case "low":
      return isVi ? "Tin nhẹ" : "Low impact";
    default:
      return isVi ? "Sự kiện kinh tế" : "Economic event";
  }
}

function CompactList({
  events,
  maxHeightClassName,
  dense,
}: {
  events: CalendarEventRow[];
  maxHeightClassName?: string;
  dense?: boolean;
}) {
  const { locale, t } = useI18n();
  const isVi = locale === "vi";
  return (
    <ToolReveal
      className={cn(
        "overflow-hidden rounded-xl border border-border/60 bg-background/40 dark:bg-black/30",
        maxHeightClassName ? "overflow-y-auto" : null,
        maxHeightClassName,
      )}
    >
      <ul className="divide-y divide-border/40">
        {events.map((e, i) => {
          const actual = e.actual?.trim();
          const forecast = e.forecast?.trim();
          const previous = e.previous?.trim();
          const hasMetrics = Boolean(actual || forecast || previous);
          return (
            <li
              key={`${e.at}-${e.title}-${i}`}
              aria-label={`${impactAriaLabel(e.impact, isVi)}: ${e.currency} ${e.title}`}
              className={cn(
                "transition-colors duration-150",
                impactRowAccent(e.impact),
              )}
            >
              <ToolStaggerRow
                index={i}
                className={cn(
                  "flex flex-col gap-1.5 sm:flex-row sm:items-center sm:justify-between",
                  dense ? "px-2.5 py-2" : "px-3 py-2.5",
                )}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
                    <span className="font-mono text-micro font-semibold text-muted-foreground">
                      {e.currency}
                    </span>
                    <span className="text-xs font-medium leading-snug text-foreground [overflow-wrap:anywhere]">
                      {e.title}
                    </span>
                  </div>
                  <div>{formatWhenDual(e.at)}</div>
                </div>

                {hasMetrics ? (
                  <div className="flex shrink-0 flex-wrap items-center gap-1.5 sm:justify-end">
                    {actual ? <MetricChip label={t.calendar.actual} value={actual} emphasis /> : null}
                    {forecast ? <MetricChip label={t.calendar.forecast} value={forecast} /> : null}
                    {previous ? <MetricChip label={t.calendar.previous} value={previous} /> : null}
                  </div>
                ) : null}
              </ToolStaggerRow>
            </li>
          );
        })}
      </ul>
    </ToolReveal>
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
            <tr className="border-b border-border/50 text-micro font-medium text-muted-foreground">
              <th className="px-2 py-2.5 font-medium">
                {t.calendar.colTime} ({LABEL_UTC7})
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
                        "inline-block rounded border px-1.5 py-0.5 text-micro font-semibold uppercase",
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
 * Economic calendar panel: desk table or compact chat card.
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
