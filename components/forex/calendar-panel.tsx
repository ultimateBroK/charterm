"use client";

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
};

function impactClass(impact: CalendarEventRow["impact"]) {
  switch (impact) {
    case "high":
      return "border-red-500/40 bg-red-500/15 text-red-300";
    case "medium":
      return "border-amber-500/40 bg-amber-500/10 text-amber-300";
    case "holiday":
      return "border-border bg-muted/50 text-muted-foreground";
    default:
      return "border-border/60 bg-muted/30 text-muted-foreground";
  }
}

function formatWhen(iso: string) {
  try {
    const d = new Date(iso);
    return d.toLocaleString(undefined, {
      weekday: "short",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return iso.slice(0, 16);
  }
}

export function CalendarPanel({
  events,
  from,
  to,
  highImpactCount,
  cached,
  className,
}: CalendarPanelProps) {
  return (
    <div
      className={cn(
        "w-full max-w-2xl rounded-lg border border-border/60 bg-card/70 px-3 py-2 backdrop-blur",
        className,
      )}
      data-slot="economic-calendar"
    >
      <div className="mb-2 flex flex-wrap items-center gap-x-2 text-[11px] text-muted-foreground">
        <span className="font-medium text-foreground">Economic calendar</span>
        <span className="opacity-40">·</span>
        <span>Forex Factory week</span>
        {highImpactCount != null ? (
          <>
            <span className="opacity-40">·</span>
            <span className="text-red-400">{highImpactCount} high</span>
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
            <span className="text-emerald-500/80">cache</span>
          </>
        ) : null}
      </div>

      {events.length === 0 ? (
        <p className="text-xs text-muted-foreground">Không có sự kiện khớp filter.</p>
      ) : (
        <ul className="max-h-80 space-y-1.5 overflow-y-auto pr-1">
          {events.map((e, i) => (
            <li
              key={`${e.at}-${e.title}-${i}`}
              className="flex flex-wrap items-start gap-2 rounded-md border border-border/40 bg-background/40 px-2 py-1.5 text-xs"
            >
              <span
                className={cn(
                  "shrink-0 rounded border px-1.5 py-0.5 text-[10px] font-semibold uppercase",
                  impactClass(e.impact),
                )}
              >
                {e.impact}
              </span>
              <span className="w-10 shrink-0 font-medium text-foreground">
                {e.currency}
              </span>
              <div className="min-w-0 flex-1">
                <div className="font-medium text-foreground/90">{e.title}</div>
                <div className="text-[11px] text-muted-foreground">
                  {formatWhen(e.at)}
                  {e.forecast ? ` · f ${e.forecast}` : ""}
                  {e.previous ? ` · p ${e.previous}` : ""}
                  {e.actual ? ` · a ${e.actual}` : ""}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
