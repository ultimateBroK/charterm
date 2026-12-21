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
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { ButtonGroup } from "@/components/panelui/button-group";
import { Spinner } from "@/components/panelui/spinner";
import { Frame } from "@/components/panelui/frame";
import { FROSTED_COCKPIT_ISLAND } from "@/components/panelui/frosted-surface";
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
import { formatTimePair, LABEL_UTC7 } from "@/lib/time/display";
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
      ? "border-destructive/35 bg-destructive/10 text-destructive hover:bg-destructive/15"
      : hazardState.kind === "upcoming" && hazardState.deltaMin <= 60
        ? "border-warning/35 bg-warning/10 text-warning hover:bg-warning/15"
        : "border-border/70 dark:border-white/[0.08] bg-muted/40 dark:bg-black/35 text-muted-foreground hover:bg-muted/70 dark:hover:bg-white/[0.06] hover:text-foreground";

  const hazardInner = (
    <>
      {hazardState.kind === "hazard" || hazardState.kind === "upcoming" ? (
        <AlertTriangleIcon className="size-3.5 shrink-0" />
      ) : (
        <CalendarIcon className="size-3.5 shrink-0 opacity-75" />
      )}

      {hazardState.kind === "hazard" && hazardState.event ? (
        <span className="truncate font-mono font-semibold min-w-0">
          {t.sessions.newsHazardPrefix} · {hazardState.event.currency}{" "}
          {hazardState.event.title}
        </span>
      ) : hazardState.kind === "upcoming" && hazardState.event ? (
        <>
          <span className="inline-flex items-baseline gap-1.5 min-w-0 flex-1 font-medium">
            <span className="shrink-0 whitespace-nowrap">
              {t.sessions.nextTier1Prefix}:
            </span>
            <span className="shrink-0 font-mono font-semibold text-foreground">
              {hazardState.event.currency}
            </span>
            <span className="truncate min-w-0 text-foreground/95">
              {hazardState.event.title}
            </span>
          </span>
          <span className="shrink-0 whitespace-nowrap font-mono tabular-nums inline-flex items-baseline gap-1 text-foreground">
            <span className="text-muted-foreground">·</span>
            <span>{isVi ? "còn" : "in"}</span>
            <DurationFlow
              totalMinutes={hazardState.deltaMin}
              locale={isVi ? "vi" : "en"}
              className="font-mono font-semibold"
            />
          </span>
        </>
      ) : hazardState.kind === "none" ? (
        <span className="truncate">{t.sessions.noTier1Today}</span>
      ) : (
        <span className="truncate">{t.sessions.newsClear}</span>
      )}

      {highTodayCount > 0 ? (
        <Badge
          variant={hazardState.kind === "hazard" ? "destructive" : "secondary"}
          size="sm"
          title={
            isVi
              ? `${highTodayCount} tin tác động mạnh hôm nay`
              : `${highTodayCount} high-impact events today`
          }
          className="gap-1.5 rounded-full px-1.5 py-0 h-5 font-mono font-semibold shrink-0 dark:border-white/[0.08] dark:bg-white/[0.05]"
        >
          <span className="size-1.5 rounded-full bg-bear shrink-0" aria-hidden />
          <RollingNumber value={highTodayCount} />
          <span className="font-sans text-[11px] font-medium">
            {isVi ? "tin mạnh" : "high"}
          </span>
        </Badge>
      ) : null}
    </>
  );

  return (
    <Frame
      render={<header />}
      className={cn("relative shrink-0 rounded-2xl overflow-hidden", FROSTED_COCKPIT_ISLAND)}
      data-macro-tab={activeTab}
    >
      {/* Desktop Sleek PanelUI Telemetry Bar */}
      <div className="hidden md:flex items-center justify-between gap-3 min-h-9 px-3 py-1">
        {/* Left: Local Clock + Session / Killzone Status */}
        <div className="flex items-center gap-2 min-w-0">
          <div className="flex items-baseline gap-1.5 shrink-0">
            <span className="font-mono text-xs font-semibold tracking-tight tabular-nums text-foreground">
              <TimeFlow time={clock.utc7} duration={280} />
            </span>
            <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-primary">
              {LABEL_UTC7}
            </span>
          </div>

          <span className="h-3.5 w-px bg-border/70 dark:bg-white/[0.09] shrink-0" aria-hidden />

          {isClosed ? (
            <div className="flex items-center gap-1.5 min-w-0">
              <Badge variant="warning" size="sm" dot className="rounded-full">
                {closedReason ?? t.sessions.marketClosed}
              </Badge>
              {reopenCountdown ? (
                <span className="hidden lg:inline font-mono text-xs tabular-nums text-muted-foreground shrink-0">
                  {reopenCountdown}
                </span>
              ) : null}
            </div>
          ) : (
            <div className="flex items-center gap-1.5 min-w-0">
              <Badge
                variant={ictState.sessions.length > 0 ? "success" : "outline"}
                size="sm"
                dot={ictState.sessions.length > 0 ? "pulse" : true}
                className="rounded-full font-semibold"
              >
                {sessionSummary}
              </Badge>
              {ictState.killzone ? (
                <Badge
                  variant="info"
                  size="sm"
                  className="rounded-full font-mono font-semibold shrink-0"
                >
                  <span>{ictState.killzone}</span>
                  <span className="hidden xl:inline opacity-75">
                    · {ictState.killzonePct}%
                  </span>
                </Badge>
              ) : null}
            </div>
          )}
        </div>

        {/* Right: Tier-1 Catalyst Pulse + PanelUI ButtonGroup Actions */}
        <div className="flex items-center justify-end gap-2 min-w-0 flex-1">
          {activeTab === "calendar" ? (
            <div
              className={cn(
                "flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs min-w-0 max-w-[540px]",
                hazardToneClass,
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
                "flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs transition-colors min-w-0 max-w-[540px]",
                hazardToneClass,
              )}
            >
              {hazardInner}
            </Link>
          )}

          <ButtonGroup aria-label={t.common.refresh} className="shrink-0">
            <Button
              variant="ghost"
              size="sm"
              onClick={onRefresh}
              disabled={isRefreshing}
              className="h-6.5 gap-1.5 px-2 text-xs font-medium"
            >
              {isRefreshing ? (
                <Spinner variant="dither" size="sm" aria-hidden="true" role={undefined} />
              ) : (
                <RefreshCwIcon className="size-3.5" />
              )}
              <span>{t.common.refresh}</span>
            </Button>
            <Button
              size="sm"
              variant="ghost"
              className="h-6.5 gap-1.5 px-2 text-xs font-medium"
              render={<Link to="/chat" search={{ q: chatQuery }} />}
            >
              <MessageSquareIcon className="size-3.5" />
              <span>{t.common.chat}</span>
            </Button>
          </ButtonGroup>
        </div>

        {!isClosed && ictState.killzone ? (
          <div
            aria-hidden
            className="pointer-events-none absolute inset-x-4 bottom-0 h-[2px] rounded-full bg-border/25 overflow-hidden"
          >
            <div
              className="h-full bg-primary/75 transition-[width] duration-500"
              style={{ width: `${Math.max(4, ictState.killzonePct)}%` }}
            />
          </div>
        ) : null}
      </div>

      {/* Mobile Compact Single-Row Locked Pulse Strip (< md) */}
      <div className="flex items-center justify-between gap-1.5 md:hidden min-h-[36px] px-2.5 py-1">
        <div className="flex items-center gap-1.5 shrink-0">
          <span className="font-mono text-xs font-semibold tracking-tight tabular-nums text-foreground">
            <TimeFlow time={clock.utc7} duration={280} />
          </span>
          <Badge
            variant={
              isClosed
                ? "warning"
                : ictState.sessions.length > 0
                  ? "success"
                  : "outline"
            }
            size="sm"
            dot={!isClosed && ictState.sessions.length > 0 ? "pulse" : true}
            className="rounded-full shrink-0"
          >
            {isClosed ? (isVi ? "Đóng" : "Closed") : mobileSessionSummary}
          </Badge>
        </div>

        <div className="flex items-center gap-1.5 min-w-0 flex-1 justify-end">
          {activeTab === "calendar" ? (
            <div
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-xs min-w-0 flex-1",
                hazardToneClass,
              )}
            >
              {hazardState.kind === "hazard" || hazardState.kind === "upcoming" ? (
                <AlertTriangleIcon className="size-3.5 shrink-0" />
              ) : (
                <CalendarIcon className="size-3.5 shrink-0 opacity-75" />
              )}
              <span className="truncate font-medium">
                {hazardState.kind === "hazard" && hazardState.event
                  ? `${t.sessions.newsHazardPrefix} · ${hazardState.event.currency} ${hazardState.event.title}`
                  : hazardState.kind === "upcoming" && hazardState.event
                    ? `${hazardState.event.currency} ${hazardState.event.title} (${hazardState.deltaMin}m)`
                    : hazardState.kind === "none"
                      ? isVi ? "Không tin mạnh" : "No Tier-1"
                      : isVi ? "Hết tin mạnh" : "Tier-1 done"}
              </span>
            </div>
          ) : (
            <Link
              to="/macro"
              search={{ tab: "calendar" }}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-xs min-w-0 flex-1",
                hazardToneClass,
              )}
            >
              {hazardState.kind === "hazard" || hazardState.kind === "upcoming" ? (
                <AlertTriangleIcon className="size-3.5 shrink-0" />
              ) : (
                <CalendarIcon className="size-3.5 shrink-0 opacity-75" />
              )}
              <span className="truncate font-medium">
                {hazardState.kind === "hazard" && hazardState.event
                  ? `${t.sessions.newsHazardPrefix} · ${hazardState.event.currency} ${hazardState.event.title}`
                  : hazardState.kind === "upcoming" && hazardState.event
                    ? `${hazardState.event.currency} ${hazardState.event.title} (${hazardState.deltaMin}m)`
                    : hazardState.kind === "none"
                      ? isVi ? "Không tin mạnh" : "No Tier-1"
                      : isVi ? "Hết tin mạnh" : "Tier-1 done"}
              </span>
            </Link>
          )}

          {highTodayCount > 0 ? (
            <Badge
              variant="secondary"
              size="sm"
              title={
                isVi
                  ? `${highTodayCount} tin tác động mạnh hôm nay`
                  : `${highTodayCount} high-impact events today`
              }
              className="gap-1 rounded-full px-1.5 font-mono shrink-0"
            >
              <span className="size-1.5 rounded-full bg-bear shrink-0" aria-hidden />
              <RollingNumber value={highTodayCount} />
              <span className="sr-only sm:not-sr-only font-sans text-[11px] font-medium">
                {isVi ? "tin mạnh" : "high"}
              </span>
            </Badge>
          ) : null}

          <Button
            variant="outline"
            size="icon-sm"
            onClick={onRefresh}
            disabled={isRefreshing}
            aria-label={t.common.refresh}
            title={t.common.refresh}
            className="size-7 rounded-lg shrink-0 touch-manipulation"
          >
            {isRefreshing ? (
              <Spinner variant="dither" size="sm" aria-hidden="true" role={undefined} />
            ) : (
              <RefreshCwIcon className="size-3.5" />
            )}
          </Button>
        </div>
      </div>
    </Frame>
  );
}
