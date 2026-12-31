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
  calendarStatus?: "loading" | "error" | "ready";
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
  calendarStatus = "ready",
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
      ? "bg-destructive/14 text-destructive hover:bg-destructive/20"
      : hazardState.kind === "upcoming" && hazardState.deltaMin <= 60
        ? "bg-warning/14 text-warning hover:bg-warning/20"
        : "bg-transparent text-muted-foreground hover:bg-foreground/[0.05] hover:text-foreground";

  const calendarMessage = calendarStatus === "error"
    ? t.calendar.error
    : calendarStatus === "loading" || nowMs == null
      ? t.calendar.loading
      : null;

  const highLabel =
    hazardState.kind === "clear"
      ? isVi
        ? "tin mạnh đã qua"
        : "high earlier"
      : isVi
        ? "tin mạnh"
        : "high";

  const hazardInner = calendarMessage ? (
    <span className="truncate">{calendarMessage}</span>
  ) : (
    <>
      {hazardState.kind === "hazard" || hazardState.kind === "upcoming" ? (
        <AlertTriangleIcon className="size-3.5 shrink-0" />
      ) : (
        <CalendarIcon className="size-3.5 shrink-0 opacity-75" />
      )}

      {hazardState.kind === "hazard" && hazardState.event ? (
        <span className="truncate font-mono font-semibold min-w-0">
          {t.sessions.newsHazardPrefix}: {hazardState.event.currency}{" "}
          {hazardState.event.title}
        </span>
      ) : hazardState.kind === "upcoming" && hazardState.event ? (
        <>
          <span className="inline-flex items-baseline gap-1.5 min-w-0 flex-1 font-medium">
            <span className="hidden lg:inline shrink-0 whitespace-nowrap">
              {t.sessions.nextTier1Prefix}:
            </span>
            <span className="shrink-0 font-mono font-semibold text-foreground">
              {hazardState.event.currency}
            </span>
            <span className="truncate min-w-0 text-foreground/95">
              {hazardState.event.title}
            </span>
          </span>
          <span className="shrink-0 whitespace-nowrap font-mono tabular-nums inline-flex items-baseline gap-1 ml-1 text-foreground">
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
        <span
          title={
            isVi
              ? `${highTodayCount} tin tác động mạnh hôm nay`
              : `${highTodayCount} high-impact events today`
          }
          className="inline-flex items-center gap-1.5 font-mono font-medium shrink-0 text-muted-foreground"
        >
          <span
            className={cn(
              "size-1.5 rounded-full shrink-0",
              hazardState.kind === "clear" ? "bg-muted-foreground/70" : "bg-bear",
            )}
            aria-hidden
          />
          <RollingNumber value={highTodayCount} />
          <span className="hidden lg:inline font-sans text-xs font-normal">{highLabel}</span>
        </span>
      ) : null}
    </>
  );

  const mobileHazardClass = cn(
    "inline-flex items-center justify-end min-w-0 min-h-8 rounded-md text-xs font-medium focus-visible:ring-2 focus-visible:ring-ring",
    hazardState.kind === "hazard" ? "text-destructive" :
      hazardState.kind === "upcoming" && hazardState.deltaMin <= 60 ? "text-warning" : "text-muted-foreground",
  );
  const mobileHazard = calendarMessage ? (
    <span className="truncate" title={calendarMessage}>{calendarMessage}</span>
  ) : hazardState.event ? (
    <span className="inline-flex min-w-0 items-center gap-1 text-micro min-[360px]:text-xs" title={hazardState.event.title}>
      <span className="font-mono shrink-0">{hazardState.event.currency}</span>
      <span className="sr-only sm:not-sr-only sm:truncate">{hazardState.event.title}</span>
      <span className="shrink-0 whitespace-nowrap font-mono tabular-nums">
        {hazardState.deltaMin === 0 ? (isVi ? "Bây giờ" : "Now") :
          hazardState.deltaMin < 0 ? (isVi ? `${-hazardState.deltaMin}p trước` : `${-hazardState.deltaMin}m ago`) :
          `${isVi ? "còn" : "in"} ${hazardState.deltaMin}${isVi ? "p" : "m"}`}
      </span>
    </span>
  ) : (
    <span className="truncate">
      {hazardState.kind === "none"
        ? isVi ? "Không có tin mạnh" : "No high-impact news"
        : isVi ? "Hết tin mạnh" : "All high done"}
    </span>
  );

  return (
    <Frame
      render={<header />}
      data-macro-surface="true"
      className={cn(
        "relative shrink-0 rounded-2xl overflow-hidden",
        FROSTED_COCKPIT_ISLAND,
      )}
      data-macro-tab={activeTab}
    >
      {/* Desktop Tonal Telemetry Strip */}
      <div className="hidden md:flex items-center justify-between gap-4 min-h-9 px-3 py-1">
        {/* Left: Local Clock + Session / Killzone Status */}
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex items-baseline gap-1.5 shrink-0">
            <span className="font-mono text-body font-semibold tabular-nums text-foreground">
              <TimeFlow time={clock.utc7} duration={280} />
            </span>
            <span className="font-mono text-micro font-medium text-primary">
              {LABEL_UTC7}
            </span>
          </div>

          <span className="h-3 w-px bg-foreground/[0.12] shrink-0" aria-hidden />

          {isClosed ? (
            <div className="flex items-center gap-2 min-w-0">
              <Badge
                variant="warning"
                size="sm"
                dot
                className="rounded-md border-0 bg-warning/14 text-warning"
              >
                {closedReason ?? t.sessions.marketClosed}
              </Badge>
              {reopenCountdown ? (
                <span className="hidden lg:inline font-mono text-xs tabular-nums text-muted-foreground shrink-0">
                  {reopenCountdown}
                </span>
              ) : null}
            </div>
          ) : (
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="truncate text-body font-medium text-foreground/95">
                {sessionSummary}
              </span>
              {ictState.killzone ? (
                <span className="inline-flex items-center gap-1.5 rounded-md bg-primary/[0.13] px-2 py-0.5 font-mono text-micro font-semibold text-primary shrink-0">
                  <span>{ictState.killzone}</span>
                  <span className="hidden xl:inline tabular-nums opacity-80">
                    {ictState.killzonePct}%
                  </span>
                </span>
              ) : null}
            </div>
          )}
        </div>

        {/* Right: Tier-1 Catalyst Pulse + Borderless Actions */}
        <div className="flex items-center justify-end gap-3 min-w-0 flex-1">
          {activeTab === "calendar" ? (
            <div
              className={cn(
                "flex items-center gap-2 rounded-lg px-2.5 py-1 text-xs min-w-0 max-w-[540px]",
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
                "flex items-center gap-2 rounded-lg px-2.5 py-1 text-xs transition-colors min-w-0 max-w-[540px] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring",
                hazardToneClass,
              )}
            >
              {hazardInner}
            </Link>
          )}

          <div className="flex items-center gap-0.5 shrink-0" aria-label={t.common.refresh}>
            <Button
              variant="ghost"
              size="sm"
              onClick={onRefresh}
              disabled={isRefreshing}
              aria-label={t.common.refresh}
              className="h-7 gap-1.5 rounded-lg px-2.5 text-xs font-medium text-muted-foreground hover:bg-foreground/[0.06] hover:text-foreground"
            >
              {isRefreshing ? (
                <Spinner variant="dither" size="sm" aria-hidden="true" role={undefined} />
              ) : (
                <RefreshCwIcon className="size-3.5" />
              )}
              <span className="sr-only lg:not-sr-only">{t.common.refresh}</span>
            </Button>
            <Button
              size="sm"
              variant="ghost"
              aria-label={t.common.chat}
              className="h-7 gap-1.5 rounded-lg px-2.5 text-xs font-medium text-muted-foreground hover:bg-foreground/[0.06] hover:text-foreground"
              render={<Link to="/chat" search={{ q: chatQuery }} />}
            >
              <MessageSquareIcon className="size-3.5" />
              <span className="sr-only lg:not-sr-only">{t.common.chat}</span>
            </Button>
          </div>
        </div>

        {!isClosed && ictState.killzone ? (
          <div
            aria-hidden
            className="pointer-events-none absolute inset-x-0 bottom-0 h-[1.5px] bg-foreground/[0.05] overflow-hidden"
          >
            <div
              className="h-full bg-primary/80 transition-[width] duration-500"
              style={{ width: `${Math.max(4, ictState.killzonePct)}%` }}
            />
          </div>
        ) : null}
      </div>

      {/* Mobile Compact Single-Row Locked Pulse Strip (< md) */}
      <div className="flex items-center justify-between gap-1.5 md:hidden min-h-10 px-2 py-0.5">
        <div className="flex items-center gap-1 shrink-0">
          <span className="font-mono text-xs font-semibold tabular-nums text-foreground" title={LABEL_UTC7}>
            <TimeFlow time={clock.utc7} duration={280} />
          </span>
          <span className="hidden min-[420px]:inline text-micro text-muted-foreground">{LABEL_UTC7}</span>
          <Badge
            variant={
              isClosed
                ? "warning"
                : ictState.sessions.length > 0
                  ? "success"
                  : "outline"
            }
            size="sm"
            dot={true}
            className="rounded-md border-0 min-w-0 max-[380px]:px-1.5"
          >
            {isClosed ? (isVi ? "Đóng" : "Closed") : mobileSessionSummary}
          </Badge>
        </div>

        <div className="flex items-center gap-1.5 min-w-0 flex-1 justify-end">
          {activeTab === "calendar" ? (
            <div className={mobileHazardClass}>{mobileHazard}</div>
          ) : (
            <Link to="/macro" search={{ tab: "calendar" }} className={mobileHazardClass}>
              {mobileHazard}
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
              className="hidden min-[380px]:inline-flex gap-1 rounded-md px-1.5 font-mono shrink-0"
            >
              <span
                className={cn(
                  "size-1.5 rounded-full shrink-0",
                  hazardState.kind === "clear" ? "bg-muted-foreground/70" : "bg-bear",
                )}
                aria-hidden
              />
              <RollingNumber value={highTodayCount} />
              <span className="sr-only sm:not-sr-only font-sans text-micro font-medium">
                {isVi ? "tin mạnh" : "high"}
              </span>
            </Badge>
          ) : null}

          <Button
            variant="ghost"
            size="icon-sm"
            onClick={onRefresh}
            disabled={isRefreshing}
            aria-label={t.common.refresh}
            title={t.common.refresh}
            className="size-9 rounded-lg shrink-0 touch-manipulation"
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
