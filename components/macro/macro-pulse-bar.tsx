"use client";

import { useMemo } from "react";
import { Link } from "@tanstack/react-router";
import {
  AlertTriangleIcon,
  CalendarIcon,
  MessageSquareIcon,
  RefreshCwIcon,
} from "lucide-react";

import { RollingNumber } from "@/components/panelui/rolling-number";
import { DurationFlow, TimeFlow } from "@/components/desk/rolling-time";
import { Button } from "@/components/panelui/button";
import type { DeskCalendarEvent, DeskSessionResponse } from "@/lib/desk/types";
import { isMarketClosed, marketClosedReason } from "@/lib/forex/holiday-utils";
import {
  FOREX_SESSIONS,
  ICT_KILLZONES,
  isInWindow,
  utcMinuteOfDay,
  windowMinuteOfDay,
} from "@/lib/forex/sessions/definitions";
import { windowProgress } from "@/lib/forex/sessions/window-math";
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
  const reopenCountdown = isClosed
    ? ((isVi ? sessionData?.reopenCountdownVi : sessionData?.reopenCountdownEn) ??
      null)
    : null;
  const highTodayCount = useMemo(
    () => todayEvents.filter((e) => e.impact === "high").length,
    [todayEvents],
  );

  const ictState = useMemo(() => {
    if (!nowDate || isClosed) {
      return {
        sessions: [] as string[],
        killzone: null as string | null,
        killzonePct: 0,
      };
    }

    const utcMin = utcMinuteOfDay(nowDate);
    const sessions = FOREX_SESSIONS.filter((w) => isInWindow(utcMin, w)).map(
      (w) => w.label,
    );
    const kzWindow =
      ICT_KILLZONES.find((w) => isInWindow(windowMinuteOfDay(nowDate, w), w)) ??
      null;
    const kzProgress = kzWindow
      ? windowProgress(windowMinuteOfDay(nowDate, kzWindow), kzWindow) ?? 0
      : 0;

    return {
      sessions,
      killzone: kzWindow?.label ?? null,
      killzonePct: Math.round(kzProgress * 100),
    };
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
    ? ictState.sessions.join(" × ")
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
        .join("×")
    : sessionSummary;

  const hazardToneClass =
    hazardState.kind === "hazard"
      ? "text-bear hover:bg-bear/10"
      : hazardState.kind === "upcoming" && hazardState.deltaMin <= 60
        ? "text-warn hover:bg-warn/10"
        : "text-muted-foreground hover:bg-muted/40 hover:text-foreground";

  const hazardInner = (
    <>
      {hazardState.kind === "hazard" || hazardState.kind === "upcoming" ? (
        <AlertTriangleIcon className="size-3.5 shrink-0" />
      ) : (
        <CalendarIcon className="size-3.5 shrink-0 opacity-75" />
      )}

      {hazardState.kind === "hazard" && hazardState.event ? (
        <span className="truncate font-mono font-semibold">
          {t.sessions.newsHazardPrefix} · {hazardState.event.currency}{" "}
          {hazardState.event.title}
        </span>
      ) : hazardState.kind === "upcoming" && hazardState.event ? (
        <span className="truncate font-medium">
          {t.sessions.nextTier1Prefix}:{" "}
          <span className="font-mono font-semibold text-foreground">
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
        <span className="truncate">{t.sessions.noTier1Today}</span>
      ) : (
        <span className="truncate">{t.sessions.newsClear}</span>
      )}

      {highTodayCount > 0 ? (
        <span className="rounded bg-muted/50 px-1.5 py-0.5 font-mono text-[10px] font-semibold tabular-nums text-foreground/85 shrink-0">
          T1:<RollingNumber value={highTodayCount} />
        </span>
      ) : null}
    </>
  );

  return (
    <header
      className="relative rounded-xl border border-border/65 bg-card/25 overflow-hidden shrink-0"
      data-macro-tab={activeTab}
    >
      {/* Desktop Sleek Single-Line Telemetry Strip */}
      <div className="hidden md:flex items-center justify-between gap-3 h-9 px-3">
        {/* Left: Meridian Clock + Unified Market / Session Regime */}
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex items-baseline gap-1.5 shrink-0">
            <div className="flex items-baseline gap-1">
              <span className="font-mono text-[12px] font-semibold tracking-tight tabular-nums text-foreground">
                <TimeFlow time={clock.utc7} duration={280} />
              </span>
              <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-primary">
                {LABEL_UTC7}
              </span>
            </div>
            <span className="hidden xl:inline text-border/80 text-[11px]">·</span>
            <div className="hidden xl:flex items-baseline gap-1">
              <span className="font-mono text-[12px] font-medium tabular-nums text-muted-foreground">
                <TimeFlow time={clock.utc} duration={280} />
              </span>
              <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground/70">
                {LABEL_UTC}
              </span>
            </div>
          </div>

          <span className="h-3.5 w-px bg-border/60 shrink-0" aria-hidden />

          <div className="flex items-center gap-2 min-w-0 text-[11.5px]">
            <span
              className={cn(
                "size-1.5 rounded-full shrink-0",
                isClosed
                  ? "bg-warn"
                  : ictState.sessions.length > 0
                    ? "bg-primary"
                    : "bg-muted-foreground/60",
              )}
            />
            {isClosed ? (
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="truncate font-medium text-warn">
                  {closedReason ?? t.sessions.marketClosed}
                </span>
                {reopenCountdown ? (
                  <span className="hidden lg:inline font-mono text-[11px] tabular-nums text-muted-foreground shrink-0">
                    · {reopenCountdown}
                  </span>
                ) : null}
              </div>
            ) : (
              <div className="flex items-center gap-2 min-w-0">
                <span className="truncate font-semibold text-foreground">
                  {sessionSummary}
                </span>
                {ictState.killzone ? (
                  <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold text-primary shrink-0">
                    <span className="text-border/80">·</span>
                    <span>{ictState.killzone}</span>
                    <span className="hidden xl:inline text-[10.5px] tabular-nums text-muted-foreground">
                      {ictState.killzonePct}%
                    </span>
                  </span>
                ) : null}
              </div>
            )}
          </div>
        </div>

        {/* Right: Tier-1 Catalyst Pulse + Ghost Utility Actions */}
        <div className="flex items-center gap-2 shrink-0">
          {activeTab === "calendar" ? (
            <div
              className={cn(
                "flex items-center gap-1.5 rounded-md px-2 py-1 text-[11px] min-w-0 max-w-[300px]",
                hazardToneClass,
                "hover:bg-transparent",
              )}
            >
              {hazardInner}
            </div>
          ) : (
            <Link
              to="/macro"
              search={{ tab: "calendar" }}
              title={isVi ? "Mở Lịch kinh tế" : "Open Economic Calendar"}
              className={cn(
                "flex items-center gap-1.5 rounded-md px-2 py-1 text-[11px] transition-colors min-w-0 max-w-[300px]",
                hazardToneClass,
              )}
            >
              {hazardInner}
            </Link>
          )}

          <span className="h-3.5 w-px bg-border/60 shrink-0" aria-hidden />

          <div className="flex items-center gap-0.5 shrink-0">
            <Button
              variant="ghost"
              size="xs"
              onClick={onRefresh}
              disabled={isRefreshing}
              className="h-6.5 px-2 text-[11px] font-medium text-muted-foreground hover:text-foreground"
            >
              <RefreshCwIcon
                className={cn("size-3", isRefreshing && "animate-spin")}
              />
              <span>{t.common.refresh}</span>
            </Button>
            <Button
              size="xs"
              variant="ghost"
              className="h-6.5 px-2 text-[11px] font-medium text-muted-foreground hover:text-foreground"
              render={<Link to="/chat" search={{ q: chatQuery }} />}
            >
              <MessageSquareIcon className="size-3" />
              <span>{t.common.chat}</span>
            </Button>
          </div>
        </div>

        {!isClosed && ictState.killzone ? (
          <div
            aria-hidden
            className="pointer-events-none absolute inset-x-0 bottom-0 h-[1.5px] bg-border/25"
          >
            <div
              className="h-full bg-primary/75 transition-[width] duration-500"
              style={{ width: `${Math.max(4, ictState.killzonePct)}%` }}
            />
          </div>
        ) : null}
      </div>

      {/* Mobile Compact 2-Row Strip (< md) */}
      <div className="flex flex-col md:hidden divide-y divide-border/50">
        <div className="flex items-center justify-between gap-2 px-2.5 py-1.5">
          <div className="flex items-center gap-2 min-w-0">
            <div className="flex items-baseline gap-1 shrink-0">
              <span className="font-mono text-[12.5px] font-semibold tracking-tight tabular-nums text-foreground">
                <TimeFlow time={clock.utc7} duration={280} />
              </span>
              <span className="font-mono text-[10px] uppercase text-primary">
                +7
              </span>
            </div>
            <span className="h-3 w-px bg-border/60 shrink-0" aria-hidden />
            <div className="flex items-center gap-1.5 min-w-0 text-[11px]">
              <span
                className={cn(
                  "size-1.5 rounded-full shrink-0",
                  isClosed
                    ? "bg-warn"
                    : ictState.sessions.length > 0
                      ? "bg-primary"
                      : "bg-muted-foreground/60",
                )}
              />
              <span
                className={cn(
                  "truncate font-medium",
                  isClosed ? "text-warn" : "text-foreground",
                )}
              >
                {isClosed ? t.sessions.marketClosed : mobileSessionSummary}
              </span>
            </div>
          </div>

          <Button
            variant="ghost"
            size="icon-xs"
            onClick={onRefresh}
            disabled={isRefreshing}
            aria-label={t.common.refresh}
            title={t.common.refresh}
            className="text-muted-foreground hover:text-foreground"
          >
            <RefreshCwIcon
              className={cn("size-3.5", isRefreshing && "animate-spin")}
            />
          </Button>
        </div>

        <div className="flex items-center justify-between gap-2 px-2.5 py-1">
          {activeTab === "calendar" ? (
            <div
              className={cn(
                "inline-flex items-center gap-1.5 px-1 py-0.5 text-[11px] min-w-0 flex-1",
                hazardToneClass,
                "hover:bg-transparent",
              )}
            >
              {hazardState.kind === "hazard" || hazardState.kind === "upcoming" ? (
                <AlertTriangleIcon className="size-3 shrink-0" />
              ) : (
                <CalendarIcon className="size-3 shrink-0 opacity-75" />
              )}
              <span className="truncate">
                {hazardState.kind === "hazard" && hazardState.event
                  ? `${t.sessions.newsHazardPrefix} · ${hazardState.event.currency} ${hazardState.event.title}`
                  : hazardState.kind === "upcoming" && hazardState.event
                    ? `${hazardState.event.currency} ${hazardState.event.title} (${hazardState.deltaMin}m)`
                    : hazardState.kind === "none"
                      ? t.sessions.noTier1Today
                      : t.sessions.newsClear}
              </span>
            </div>
          ) : (
            <Link
              to="/macro"
              search={{ tab: "calendar" }}
              className={cn(
                "inline-flex items-center gap-1.5 rounded px-1 py-0.5 text-[11px] min-w-0 flex-1",
                hazardToneClass,
              )}
            >
              {hazardState.kind === "hazard" || hazardState.kind === "upcoming" ? (
                <AlertTriangleIcon className="size-3 shrink-0" />
              ) : (
                <CalendarIcon className="size-3 shrink-0 opacity-75" />
              )}
              <span className="truncate">
                {hazardState.kind === "hazard" && hazardState.event
                  ? `${t.sessions.newsHazardPrefix} · ${hazardState.event.currency} ${hazardState.event.title}`
                  : hazardState.kind === "upcoming" && hazardState.event
                    ? `${hazardState.event.currency} ${hazardState.event.title} (${hazardState.deltaMin}m)`
                    : hazardState.kind === "none"
                      ? t.sessions.noTier1Today
                      : t.sessions.newsClear}
              </span>
            </Link>
          )}

          {highTodayCount > 0 ? (
            <span className="shrink-0 font-mono text-[10.5px] tabular-nums text-muted-foreground whitespace-nowrap">
              T1:{" "}
              <RollingNumber
                value={highTodayCount}
                className="font-semibold text-foreground"
              />
            </span>
          ) : null}
        </div>
      </div>
    </header>
  );
}
