"use client";

import type { DeskSessionResponse } from "@/lib/desk";
import {
  FOREX_SESSIONS,
  isInWindow,
  utcMinuteOfDay,
} from "@/lib/forex/sessions/definitions";
import {
  formatRemaining,
  windowRemainingMin,
} from "@/lib/forex/sessions/window-math";
import { cn } from "@/lib/utils";

import { Badge } from "@/components/ui/badge";

import { DualClock } from "./dual-clock";

/**
 * Compact session strip for Overview — full logic lives on /sessions.
 */
export function SessionClock({
  data,
  className,
  compact,
}: {
  data: DeskSessionResponse;
  className?: string;
  compact?: boolean;
}) {
  const minute = data.minuteOfDay ?? utcMinuteOfDay(new Date(data.nowUtc));
  const primary = data.sessions[0];
  const rem =
    primary != null
      ? windowRemainingMin(minute, {
          startMin: primary.startMin,
          endMin: primary.endMin,
        })
      : null;

  // Fallback progress from definitions if API window incomplete
  const liveSession =
    primary ??
    FOREX_SESSIONS.find((w) => isInWindow(minute, w)) ??
    null;

  return (
    <div className={cn(compact ? "space-y-2.5" : "space-y-3", className)}>
      <DualClock at={data.nowUtc} variant="panel" live />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1">
          {data.sessions.length === 0 ? (
            <span className="text-[11px] text-muted-foreground">Quiet</span>
          ) : (
            data.sessions.map((s) => (
              <Badge
                key={s.id}
                variant="secondary"
                className="rounded-md border-0 bg-emerald-500/15 px-2 py-0.5 text-[11px] font-medium text-emerald-300"
              >
                {s.label}
              </Badge>
            ))
          )}
          {data.killzones.map((s) => (
            <Badge
              key={s.id}
              variant="outline"
              className="rounded-md border-amber-500/30 px-2 py-0.5 text-[11px] text-amber-300"
            >
              {s.label.replace(" Killzone", " KZ")}
            </Badge>
          ))}
        </div>
        {rem != null || liveSession ? (
          <span className="text-[10px] text-muted-foreground">
            {rem != null
              ? formatRemaining(rem)
              : liveSession
                ? liveSession.label
                : null}
          </span>
        ) : null}
      </div>

      <div>
        <p className="mb-1 text-[10px] font-medium tracking-wide text-muted-foreground uppercase">
          Silver Bullet · ET
        </p>
        <div className="flex flex-wrap gap-1">
          {data.silverBullets.map((sb) => (
            <Badge
              key={sb.id}
              variant={sb.active ? "default" : "outline"}
              className={cn(
                "rounded-md px-2 py-0.5 text-[11px]",
                sb.active
                  ? "border-0 bg-violet-500/85 text-white hover:bg-violet-500/85"
                  : "border-white/10 text-muted-foreground",
              )}
            >
              {sb.label.replace(" Silver Bullet", "")}
              {sb.active ? " · now" : ""}
            </Badge>
          ))}
        </div>
      </div>
    </div>
  );
}
