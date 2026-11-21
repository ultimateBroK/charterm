"use client";

import { useMemo } from "react";
import { Link } from "@tanstack/react-router";
import {
  AlertTriangleIcon,
  CalendarIcon,
  ClockIcon,
  MessageSquareIcon,
  RefreshCwIcon,
} from "lucide-react";

import { RollingNumber } from "@/components/panelui/rolling-number";
import { DurationFlow, TimeFlow } from "@/components/desk/rolling-time";
import { Button } from "@/components/panelui/button";
import { ButtonGroup } from "@/components/panelui/button-group";
import type { DeskCalendarEvent, DeskSessionResponse } from "@/lib/desk/types";
import { isMarketClosed, marketClosedReason } from "@/lib/forex/holiday-utils";
import {
  FOREX_SESSIONS,
  ICT_KILLZONES,
  isInWindow,
  utcMinuteOfDay,
  windowMinuteOfDay,
} from "@/lib/forex/sessions/definitions";
import { formatDuration } from "@/lib/forex/sessions/window-math";
import { useI18n } from "@/lib/i18n";
import { formatTimePair, LABEL_UTC, LABEL_UTC7 } from "@/lib/time/display";
import { cn } from "@/lib/utils";

export type MacroPulseBarProps = {
  activeTab: "sessions" | "calendar" | "correlation";
  nowMs: number | null;
  sessionData: DeskSessionResponse | null;
  todayEvents: DeskCalendarEvent[];
  isRefreshing?: boolean;
  onRefresh: () => void;
  chatQuery: string;
};

const HAZARD_WINDOW_MS = 15 * 60_000;

export function MacroPulseBar({
  activeTab,
  nowMs,
  sessionData,
  todayEvents,
  isRefreshing = false,
  onRefresh,
  chatQuery,
}: MacroPulseBarProps) {
  const { t, locale } = useI18n();
  const isVi = locale === "vi";

  const clock = useMemo(() => {
    if (nowMs == null) {
      return { utc: "--:--:--", utc7: "--:--:--" };
    }
    return formatTimePair(nowMs);
  }, [nowMs]);

  const nowDate = useMemo(
    () => (nowMs != null ? new Date(nowMs) : null),
    [nowMs],
  );

  const isClosed =
    sessionData?.isClosed ?? (nowDate ? isMarketClosed(nowDate) : false);
  const closedReason = useMemo(
    () => (isClosed && nowDate ? marketClosedReason(nowDate, locale) : null),
    [isClosed, nowDate, locale],
  );
  const highTodayCount = useMemo(
    () => todayEvents.filter((e) => e.impact === "high").length,
    [todayEvents],
  );
  const ictState = useMemo(() => {
    if (!nowDate || isClosed) {
      return {
        sessions: [] as string[],
        killzone: null as string | null,
      };
    }

    const utcMin = utcMinuteOfDay(nowDate);
    const sessions = FOREX_SESSIONS.filter((w) => isInWindow(utcMin, w)).map(
      (w) => w.label,
    );
    const killzone =
      ICT_KILLZONES.find((w) => isInWindow(windowMinuteOfDay(nowDate, w), w))
        ?.label ?? null;

    return { sessions, killzone };
  }, [nowDate, isClosed]);

  const hazardState = useMemo(() => {
    const highEvents = todayEvents
      .filter((e) => e.impact === "high")
      .map((e) => ({ event: e, ts: Date.parse(e.at) }))
      .filter((x) => !Number.isNaN(x.ts))
      .sort((a, b) => a.ts - b.ts);

    if (!highEvents.length || nowMs == null) {
      return {
        kind: highEvents.length === 0 ? ("none" as const) : ("clear" as const),
        event: null as DeskCalendarEvent | null,
        deltaMin: 0,
      };
    }

    const activeHazard = highEvents.find(
      (x) => Math.abs(x.ts - nowMs) <= HAZARD_WINDOW_MS,
    );
    if (activeHazard) {
      return {
        kind: "hazard" as const,
        event: activeHazard.event,
        deltaMin: Math.round((activeHazard.ts - nowMs) / 60_000),
      };
    }

    const nextHigh = highEvents.find((x) => x.ts > nowMs);
    if (nextHigh) {
      return {
        kind: "upcoming" as const,
        event: nextHigh.event,
        deltaMin: Math.max(1, Math.round((nextHigh.ts - nowMs) / 60_000)),
      };
    }

    return {
      kind: "clear" as const,
      event: null as DeskCalendarEvent | null,
      deltaMin: 0,
    };
  }, [todayEvents, nowMs]);

  const sessionSummary = ictState.sessions.length
    ? ictState.sessions.join(" · ")
    : isClosed
      ? t.sessions.marketClosed
      : t.sessions.offHours;
  const mobileSessionSummary = ictState.sessions.length
    ? ictState.sessions
        .map((s) =>
          s === "London"
            ? "LDN"
            : s === "New York"
              ? "NY"
              : s === "Tokyo"
                ? "TYO"
                : s === "Sydney"
                  ? "SYD"
                  : s,
        )
        .join(" · ")
    : sessionSummary;

  const hazardBadgeClass =
    hazardState.kind === "hazard"
      ? "border-bear/50 bg-bear/10 text-bear hover:bg-bear/15"
      : hazardState.kind === "upcoming" && hazardState.deltaMin <= 60
        ? "border-warn/40 bg-warn/10 text-warn hover:bg-warn/15"
        : "border-border bg-muted/40 text-muted-foreground hover:text-foreground";

  return (
    <header
      className="rounded-xl border border-border bg-card px-2.5 py-1 md:px-3 md:py-1.5 shrink-0"
      data-macro-tab={activeTab}
    >
      <div className="flex flex-col gap-1 md:flex-row md:items-center md:justify-between md:gap-2">
        {/* Row 1 (mobile) / Left Cluster (desktop): Clock + Market State + Active Session/Killzone */}
        <div className="flex items-center justify-between gap-2 min-w-0 md:justify-start">
          <div className="flex items-center gap-2 min-w-0">
            <div className="flex items-baseline gap-1.5 shrink-0">
              <div className="flex items-baseline gap-1">
                <span className="font-sans text-[13px] md:text-base font-semibold tracking-tight tabular-nums text-foreground">
                  <TimeFlow time={clock.utc7} duration={280} />
                </span>
                <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                  {LABEL_UTC7}
                </span>
              </div>
              <span className="hidden xl:inline text-border/70">·</span>
              <div className="hidden xl:flex items-baseline gap-1">
                <span className="font-sans text-[13px] font-medium tabular-nums text-muted-foreground">
                  <TimeFlow time={clock.utc} duration={280} />
                </span>
                <span className="text-[11px] uppercase tracking-wider text-muted-foreground/75">
                  {LABEL_UTC}
                </span>
              </div>
            </div>

            <span
              title={closedReason ?? undefined}
              className={cn(
                "inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-semibold tracking-wide whitespace-nowrap shrink-0 max-w-[210px] sm:max-w-[280px] truncate",
                isClosed
                  ? "border-warn/40 bg-warn/10 text-warn"
                  : "border-primary/40 bg-primary/10 text-primary",
              )}
            >
              <span
                className={cn(
                  "size-1.5 rounded-full shrink-0",
                  isClosed ? "bg-warn" : "bg-primary",
                )}
              />
              <span className="truncate">
                {isClosed
                  ? closedReason ?? t.sessions.marketClosed
                  : t.sessions.deskOpen}
              </span>
            </span>

            {/* Active Session & Killzone (omitted when market is closed so closed status isn't duplicated) */}
            {(!isClosed || ictState.sessions.length > 0) && (
              <span className="inline-flex items-center gap-1.5 rounded-md border border-border bg-muted/40 px-2 py-0.5 text-[11px] font-medium text-foreground truncate min-w-0">
                <ClockIcon className="size-3 text-muted-foreground shrink-0 hidden sm:inline" />
                <span className="truncate">
                  <span className="sm:hidden">{mobileSessionSummary}</span>
                  <span className="hidden sm:inline">{sessionSummary}</span>
                  {ictState.killzone ? (
                    <span className="text-muted-foreground">
                      {" "}
                      · {ictState.killzone}
                    </span>
                  ) : null}
                </span>
              </span>
            )}
          </div>

          {/* Mobile Row 1 Refresh button */}
          <Button
            variant="outline"
            size="icon-xs"
            className="md:hidden"
            onClick={onRefresh}
            disabled={isRefreshing}
            aria-label={t.common.refresh}
            title={t.common.refresh}
          >
            <RefreshCwIcon
              className={cn("size-3.5", isRefreshing && "animate-spin")}
            />
          </Button>
        </div>

        {/* Row 2 (mobile) / Right Cluster (desktop): Tier-1 News + Tier-1 Count (mobile) + Actions (desktop) */}
        <div className="flex items-center justify-between gap-2 min-w-0 md:justify-end">
          <Link
            to="/macro"
            search={{ tab: "calendar" }}
            title={isVi ? "Mở Lịch kinh tế" : "Open Economic Calendar"}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px] transition-colors min-w-0 max-w-full",
              hazardBadgeClass,
            )}
          >
            {hazardState.kind === "hazard" || hazardState.kind === "upcoming" ? (
              <AlertTriangleIcon className="size-3.5 shrink-0" />
            ) : (
              <CalendarIcon className="size-3.5 shrink-0" />
            )}

            {hazardState.kind === "hazard" && hazardState.event ? (
              <span className="truncate font-mono font-semibold">
                {t.sessions.newsHazardPrefix} · {hazardState.event.currency}{" "}
                {hazardState.event.title}
              </span>
            ) : hazardState.kind === "upcoming" && hazardState.event ? (
              <span className="truncate font-medium">
                {t.sessions.nextTier1Prefix}:{" "}
                <span className="font-mono font-semibold">
                  {hazardState.event.currency}
                </span>{" "}
                {hazardState.event.title} ·{" "}
                <span className="font-mono tabular-nums inline-flex items-baseline gap-1">
                  <span>{isVi ? "còn" : "in"}</span>
                  <DurationFlow
                    totalMinutes={hazardState.deltaMin}
                    locale={isVi ? "vi" : "en"}
                    className="font-mono"
                  />
                </span>
              </span>
            ) : hazardState.kind === "none" ? (
              <span className="font-medium truncate">
                {t.sessions.noTier1Today}
              </span>
            ) : (
              <span className="font-medium truncate">
                {t.sessions.newsClear}
              </span>
            )}
          </Link>

          <span className="md:hidden shrink-0 inline-flex items-baseline gap-1 rounded-md border border-border/60 bg-muted/30 px-2 py-0.5 font-mono text-[11px] tabular-nums text-muted-foreground whitespace-nowrap">
            <span>Tier-1:</span>
            <RollingNumber value={highTodayCount} className="font-mono font-semibold text-foreground" />
            <span>{isVi ? "hôm nay" : "today"}</span>
          </span>

          <ButtonGroup aria-label={t.common.refresh} className="hidden md:flex shrink-0">
            <Button
              variant="outline"
              size="xs"
              onClick={onRefresh}
              disabled={isRefreshing}
            >
              <RefreshCwIcon
                className={cn("size-3.5", isRefreshing && "animate-spin")}
              />
              <span>{t.common.refresh}</span>
            </Button>
            <Button
              size="xs"
              variant="outline"
              render={<Link to="/chat" search={{ q: chatQuery }} />}
            >
              <MessageSquareIcon className="size-3.5" />
              <span>{t.common.chat}</span>
            </Button>
          </ButtonGroup>
        </div>
      </div>
    </header>
  );
}
