"use client";

import { memo, useMemo } from "react";
import { Link } from "@tanstack/react-router";
import {
  ArrowDownRightIcon,
  ArrowUpRightIcon,
  ClockIcon,
  FlameIcon,
  GlobeIcon,
  ZapIcon,
} from "lucide-react";

import type {
  DeskCalendarResponse,
  DeskSessionResponse,
  WatchlistResponse,
} from "@/lib/desk";
import {
  FOREX_SESSIONS,
  ICT_KILLZONES,
  isInSessionWindow,
  isInWindow,
} from "@/lib/forex/sessions/definitions";
import {
  formatDuration,
  windowRemainingMin,
} from "@/lib/forex/sessions/window-math";
import { useI18n } from "@/lib/i18n";
import { formatEventTimeShortPair, LABEL_UTC7 } from "@/lib/time/display";
import { cn } from "@/lib/utils";

import { AnimatedCounter } from "@/components/ui/animated-counter";
import { isMarketClosed, marketClosedReason } from "@/lib/forex/holiday-utils";

/** Sub-tile 1: Live Session Status */
const SessionKpiTile = memo(function SessionKpiTile({
  session,
}: {
  session?: DeskSessionResponse | null;
}) {
  const { t, locale } = useI18n();
  const isVi = locale === "vi";

  const sessionInfo = useMemo(() => {
    if (!session) return null;
    const nowMs = Date.parse(session.nowUtc) || Date.now();
    const isClosed = session.isClosed || isMarketClosed(new Date(nowMs));
    const closedReason = marketClosedReason(new Date(nowMs), locale) || (isVi ? "Nghỉ cuối tuần" : "Weekend Close");

    if (isClosed) {
      return {
        isClosed: true,
        closedReason,
        primary: null,
        rem: null,
        activeKz: [],
        sb: undefined,
      };
    }

    const minute = session.minuteOfDay;
    const active = FOREX_SESSIONS.filter((w) => isInWindow(minute, w));
    const primary =
      FOREX_SESSIONS.find((w) => w.id === session.sessions[0]?.id) ??
      active[0] ??
      null;
    const rem = primary
      ? windowRemainingMin(minute, {
          startMin: primary.startMin,
          endMin: primary.endMin,
        })
      : null;

    const activeKz = ICT_KILLZONES.filter((w) => isInSessionWindow(nowMs, w));
    const sb = session.silverBullets.find((s) => s.active);

    return {
      isClosed: false,
      closedReason: null,
      primary,
      rem,
      activeKz,
      sb,
    };
  }, [session, locale, isVi]);

  return (
    <Link
      to="/macro"
      className="glass-surface group flex flex-col justify-between rounded-2xl p-3.5 transition-all hover:glass-accent-ring"
    >
      <div className="flex items-center justify-between text-[11px] font-medium text-muted-foreground">
        <span className="flex items-center gap-1.5 uppercase tracking-wider text-[10px]">
          <GlobeIcon className="size-3 text-primary" />
          {t.overview.sessionsTitle}
        </span>
        {sessionInfo?.isClosed ? (
          <span className="inline-flex items-center gap-1 text-bear font-mono text-[10px]">
            <span className="size-1.5 rounded-full bg-bear" />
            CLOSED
          </span>
        ) : sessionInfo?.primary ? (
          <span className="inline-flex items-center gap-1 text-bull font-mono text-[10px]">
            <span className="size-1.5 rounded-full bg-bull animate-pulse" />
            LIVE
          </span>
        ) : (
          <span className="text-[10px] text-muted-foreground">
            {t.overview.sessionOff}
          </span>
        )}
      </div>

      <div className="mt-1.5 flex items-baseline justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold tracking-tight group-hover:text-primary">
            {sessionInfo?.isClosed
              ? sessionInfo.closedReason
              : sessionInfo?.primary
                ? sessionInfo.primary.label
                : t.common.none}
          </p>
          <p className="mt-0.5 font-mono text-[11px] text-muted-foreground">
            {sessionInfo?.isClosed
              ? (isVi ? "Mở cửa lại Th2 (04:00 UTC+7)" : "Reopens Mon 04:00 UTC+7")
              : sessionInfo?.rem != null
                ? `${formatDuration(sessionInfo.rem)} ${t.overview.remaining}`
                : t.overview.heroSessionQuiet}
          </p>
        </div>

        {(sessionInfo?.activeKz?.length || sessionInfo?.sb) ? (
          <div className="shrink-0 flex flex-col items-end gap-1">
            {sessionInfo.activeKz?.map((k) => (
              <span
                key={k.id}
                className="rounded bg-bear/15 px-1.5 py-0.5 font-mono text-[9px] font-bold text-bear uppercase"
              >
                KZ · {k.label}
              </span>
            ))}
            {sessionInfo.sb && (
              <span className="inline-flex items-center gap-0.5 rounded bg-info/15 px-1.5 py-0.5 font-mono text-[9px] font-bold text-info">
                <ZapIcon className="size-2.5" />
                SB
              </span>
            )}
          </div>
        ) : null}
      </div>
    </Link>
  );
});

/** Sub-tile 2: Next High Impact Event */
const CalendarKpiTile = memo(function CalendarKpiTile({
  calendar,
}: {
  calendar?: DeskCalendarResponse | null;
}) {
  const { t } = useI18n();

  const nextEvent = useMemo(() => {
    if (!calendar?.events?.length) return null;
    const highEvents = calendar.events.filter((e) => e.impact === "high");
    return highEvents[0] ?? calendar.events[0] ?? null;
  }, [calendar]);

  return (
    <Link
      to="/macro"
      search={{ tab: "calendar" }}
      className="glass-surface group flex flex-col justify-between rounded-2xl p-3.5 transition-all hover:glass-accent-ring"
    >
      <div className="flex items-center justify-between text-[11px] font-medium text-muted-foreground">
        <span className="flex items-center gap-1.5 uppercase tracking-wider text-[10px]">
          <ClockIcon className="size-3 text-warn" />
          {t.overview.nextHigh}
        </span>
        {nextEvent?.impact === "high" && (
          <span className="rounded bg-bear/15 px-1.5 py-0.5 font-mono text-[9px] font-bold text-bear uppercase">
            HIGH
          </span>
        )}
      </div>

      <div className="mt-1.5">
        {nextEvent ? (
          <>
            <div className="flex items-center gap-2">
              <span className="rounded bg-muted px-1 py-0.5 font-mono text-[10px] font-bold uppercase">
                {nextEvent.currency}
              </span>
              <p className="truncate text-sm font-semibold tracking-tight group-hover:text-primary">
                {nextEvent.title}
              </p>
            </div>
            <p className="mt-0.5 font-mono text-[11px] text-muted-foreground">
              {formatEventTimeShortPair(nextEvent.at).utc7} {LABEL_UTC7}
            </p>
          </>
        ) : (
          <p className="text-xs text-muted-foreground">
            {t.overview.calendarEmpty}
          </p>
        )}
      </div>
    </Link>
  );
});

/** Sub-tile 3: Top Watchlist Mover */
const TopMoverKpiTile = memo(function TopMoverKpiTile({
  watchlist,
}: {
  watchlist?: WatchlistResponse | null;
}) {
  const { t } = useI18n();

  const topMover = useMemo(() => {
    const items = watchlist?.items;
    if (!items?.length) return null;
    const valid = items.filter((i) => !i.error && i.bars > 0);
    if (!valid.length) return null;

    return [...valid].sort(
      (a, b) => Math.abs(b.changePct) - Math.abs(a.changePct),
    )[0];
  }, [watchlist]);

  if (!topMover) {
    return (
      <div className="glass-surface flex flex-col justify-center rounded-xl p-3 text-xs text-muted-foreground">
        {t.overview.loadingWatchlist}
      </div>
    );
  }

  return (
    <Link
      to="/"
      search={{ symbol: topMover.symbol, tf: topMover.timeframe }}
      className="glass-surface group flex flex-col justify-between rounded-2xl p-3.5 transition-all hover:glass-accent-ring"
    >
      <div className="flex items-center justify-between text-[11px] font-medium text-muted-foreground">
        <span className="flex items-center gap-1.5 uppercase tracking-wider text-[10px]">
          <FlameIcon className="size-3 text-bear" />
          {t.overview.moverUp}
        </span>
        <span
          className={cn(
            "inline-flex items-center gap-0.5 font-mono text-[11px] font-bold tabular-nums",
            topMover.changePct >= 0 ? "text-bull" : "text-bear",
          )}
        >
          {topMover.changePct >= 0 ? (
            <ArrowUpRightIcon className="size-3" />
          ) : (
            <ArrowDownRightIcon className="size-3" />
          )}
          <AnimatedCounter
            value={topMover.changePct}
            decimals={2}
            signDisplay="exceptZero"
            suffix="%"
          />
        </span>
      </div>

      <div className="mt-1.5 flex items-baseline justify-between">
        <div>
          <p className="font-mono text-sm font-bold tracking-tight group-hover:text-primary">
            {topMover.symbol}
          </p>
          <p className="mt-0.5 text-[10px] text-muted-foreground">
            {topMover.label}
          </p>
        </div>
        <span className="font-mono text-xs font-semibold tabular-nums text-foreground/90">
          <AnimatedCounter
            value={topMover.last}
            minDecimals={Math.min(topMover.decimals, 2)}
            maxDecimals={topMover.decimals}
          />
        </span>
      </div>
    </Link>
  );
});

export const OverviewKpiStrip = memo(function OverviewKpiStrip({
  session,
  calendar,
  watchlist,
  className,
}: {
  session?: DeskSessionResponse | null;
  calendar?: DeskCalendarResponse | null;
  watchlist?: WatchlistResponse | null;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "grid grid-cols-1 gap-2.5 sm:grid-cols-2 md:grid-cols-3 lg:gap-3",
        className,
      )}
    >
      <SessionKpiTile session={session} />
      <CalendarKpiTile calendar={calendar} />
      <TopMoverKpiTile watchlist={watchlist} />
    </div>
  );
});
