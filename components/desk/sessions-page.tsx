"use client";

import { useEffect, useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  CalendarDaysIcon,
  MessageSquareIcon,
  RefreshCwIcon,
} from "lucide-react";

import { MarketScheduleChart } from "@/components/charts/market-schedule-chart";
import { DurationFlow } from "@/components/desk/rolling-time";
import { SessionOrbitalDial } from "@/components/macro/session-orbital-dial";
import { Badge } from "@/components/panelui/badge";
import { DeskLoadingState } from "@/components/panelui/dot-matrix";
import { Button } from "@/components/panelui/button";
import { ButtonGroup } from "@/components/panelui/button-group";
import { Frame } from "@/components/panelui/frame";
import {
  FROSTED_COCKPIT_ISLAND,
  FROSTED_PANEL_CARD_TINTED,
  FROSTED_PANEL_CHROME,
  FROSTED_PANEL_SUBCARD,
} from "@/components/panelui/frosted-surface";
import { Progress } from "@/components/panelui/progress";
import { Dialog } from "@/components/panelui/dialog";
import { useDeskFetch } from "@/hooks/use-desk-fetch";
import type { DeskCalendarEvent, DeskSessionResponse } from "@/lib/desk";
import { buildTimelineNewsPins } from "@/lib/desk/macro-timeline";
import { DEFAULT_FOCUS_SYMBOL } from "@/lib/desk/defaults";
import { isMarketClosed, marketClosedReason } from "@/lib/forex/holiday-utils";
import {
  FOREX_SESSIONS,
  ICT_KILLZONES,
  ICT_MACROS,
  isInWindow,
  type SessionWindow,
  utcMinuteOfDay,
  windowMinuteOfDay,
} from "@/lib/forex/sessions/definitions";
import {
  isInEtWindow,
  nyMinuteOfDay,
  SILVER_BULLET_WINDOWS,
} from "@/lib/forex/sessions/silver-bullet";
import {
  formatDuration,
  minToHhMm,
  shiftMin,
  toUtcClockWindow,
  windowRemainingMin,
} from "@/lib/forex/sessions/window-math";
import { localizeError, useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

import { EmptyState } from "./empty-state";
import { PageHeader } from "./page-header";
import { SessionTimeline } from "./session-timeline";

const OVERLAP_START_UTC_MIN = 13 * 60;
const OVERLAP_END_UTC_MIN = 16 * 60;

export function selectFocusedWindows(
  windows: SessionWindow[],
  dateObj: Date,
  isClosed: boolean,
): SessionWindow[] {
  const active = isClosed
    ? []
    : windows.filter((w) => isInWindow(windowMinuteOfDay(dateObj, w), w));

  if (active.length >= 2) {
    return active.slice(0, 2);
  }

  const inactive = windows.filter((w) => !active.includes(w));
  if (!inactive.length) return active;

  const upcoming = [...inactive].sort((a, b) => {
    const mA = windowMinuteOfDay(dateObj, a);
    const mB = windowMinuteOfDay(dateObj, b);
    const dA = (a.startMin - mA + 1440) % 1440;
    const dB = (b.startMin - mB + 1440) % 1440;
    return dA - dB;
  });

  return [...active, upcoming[0]!].slice(0, 2);
}

export function SessionsPage({
  showHeader = false,
  refreshKey,
  todayEvents = [],
  nowMs,
}: {
  showHeader?: boolean;
  refreshKey?: number;
  todayEvents?: DeskCalendarEvent[];
  nowMs?: number | null;
} = {}) {
  const { t, locale } = useI18n();
  const isVi = locale === "vi";
  const [focusSymbol, setFocusSymbol] = useState<string>(DEFAULT_FOCUS_SYMBOL);
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [inspectedMinute, setInspectedMinute] = useState<number | null>(null);
  const [mobileView, setMobileView] = useState<"dial" | "map">("dial");
  const { data, error, loading, refetch } =
    useDeskFetch<DeskSessionResponse>(
      `/api/desk/session?symbol=${encodeURIComponent(focusSymbol)}`,
    );

  useEffect(() => {
    if (refreshKey !== undefined && refreshKey > 0) {
      void refetch();
    }
  }, [refreshKey, refetch]);

  // Standalone fallback timer when parent does not supply nowMs
  const [localNow, setLocalNow] = useState<number | null>(null);
  useEffect(() => {
    if (nowMs !== undefined) return;
    setLocalNow(Date.now());
    let lastMinute = Math.floor(Date.now() / 60_000);
    const id = setInterval(() => {
      const curr = Date.now();
      const minute = Math.floor(curr / 60_000);
      if (minute !== lastMinute) {
        lastMinute = minute;
        setLocalNow(curr);
      }
    }, 1000);
    return () => clearInterval(id);
  }, [nowMs]);

  const now = nowMs !== undefined ? nowMs : localNow;

  const baseDate = useMemo(
    () => (now != null ? new Date(now) : new Date()),
    [now],
  );

  const minuteOfDay = utcMinuteOfDay(now ?? 0);
  const isClosed = now != null ? isMarketClosed(baseDate, focusSymbol) : false;

  const newsPins = useMemo(
    () => buildTimelineNewsPins(todayEvents, baseDate),
    [todayEvents, baseDate],
  );

  const railSummary = useMemo(() => {
    const activeSessions = isClosed
      ? []
      : FOREX_SESSIONS.filter((w) =>
          isInWindow(windowMinuteOfDay(baseDate, w), w),
        );
    const primarySession =
      activeSessions[0] ??
      selectFocusedWindows(FOREX_SESSIONS, baseDate, isClosed)[0] ??
      null;
    const sessionActive = !isClosed && activeSessions.length > 0;
    const sessionMins = primarySession
      ? sessionActive
        ? Math.max(
            1,
            windowRemainingMin(
              windowMinuteOfDay(baseDate, primarySession),
              primarySession,
            ) ?? 0,
          )
        : (primarySession.startMin -
            windowMinuteOfDay(baseDate, primarySession) +
            1440) %
            1440 || 1440
      : 0;

    const nyMin = nyMinuteOfDay(baseDate);
    const activeSb = !isClosed
      ? SILVER_BULLET_WINDOWS.find((sb) =>
          isInEtWindow(nyMin, sb.startMinEt, sb.endMinEt),
        )
      : undefined;
    let sbInfo: { label: string; active: boolean; mins: number } | null = null;
    if (activeSb) {
      sbInfo = {
        label: activeSb.label.replace(" Silver Bullet", " SB"),
        active: true,
        mins: Math.max(1, activeSb.endMinEt - nyMin),
      };
    } else {
      let best: { label: string; mins: number } | null = null;
      for (const sb of SILVER_BULLET_WINDOWS) {
        const delta = (sb.startMinEt - nyMin + 1440) % 1440;
        if (delta > 0 && (!best || delta < best.mins)) {
          best = {
            label: sb.label.replace(" Silver Bullet", " SB"),
            mins: delta,
          };
        }
      }
      if (best) sbInfo = { ...best, active: false };
    }

    const activeKz = isClosed
      ? null
      : ICT_KILLZONES.find((w) =>
          isInWindow(windowMinuteOfDay(baseDate, w), w),
        ) ?? null;
    const nextKz =
      activeKz ?? selectFocusedWindows(ICT_KILLZONES, baseDate, isClosed)[0] ?? null;
    const kzMins = nextKz
      ? activeKz
        ? Math.max(
            1,
            windowRemainingMin(windowMinuteOfDay(baseDate, nextKz), nextKz) ?? 0,
          )
        : (nextKz.startMin - windowMinuteOfDay(baseDate, nextKz) + 1440) %
            1440 || 1440
      : 0;

    const activeMacro = !isClosed
      ? ICT_MACROS.find((w) =>
          isInWindow(windowMinuteOfDay(baseDate, w), w),
        ) ?? null
      : null;
    const nextMacro =
      activeMacro ??
      selectFocusedWindows(ICT_MACROS, baseDate, isClosed)[0] ??
      null;
    const macroUtcWin = nextMacro ? toUtcClockWindow(nextMacro, baseDate) : null;
    const macroTimeLabel = macroUtcWin
      ? `${minToHhMm(shiftMin(macroUtcWin.startMin, 7))}–${minToHhMm(shiftMin(macroUtcWin.endMin, 7))}`
      : null;

    return {
      activeSessions,
      primarySession,
      sessionActive,
      sessionMins,
      sbInfo,
      activeKz,
      nextKz,
      kzMins,
      activeMacro,
      nextMacro,
      macroTimeLabel,
    };
  }, [baseDate, isClosed]);

  const weekCells = useMemo(() => {
    if (now == null) return [];
    const start = new Date(now);
    const mondayOffset = (start.getUTCDay() + 6) % 7;
    start.setUTCDate(start.getUTCDate() - mondayOffset);
    start.setUTCHours(12, 0, 0, 0);
    const dayNames = isVi
      ? ["T2", "T3", "T4", "T5", "T6", "T7", "CN"]
      : ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
    const todayUtcDay = new Date(now).getUTCDay();
    const todayIdx = (todayUtcDay + 6) % 7;
    return Array.from({ length: 7 }, (_, index) => {
      const date = new Date(start);
      date.setUTCDate(start.getUTCDate() + index);
      const closed = marketClosedReason(date, locale, focusSymbol);
      const label = date.toLocaleDateString(isVi ? "vi-VN" : "en-GB", {
        weekday: "short",
        day: "numeric",
        month: "short",
        timeZone: "UTC",
      });
      return {
        short: dayNames[index] ?? "",
        isOpen: !closed,
        isToday: index === todayIdx,
        label: closed
          ? `${label} · ${closed}`
          : `${label} · ${isVi ? "mở cửa" : "open"}`,
      };
    });
  }, [now, locale, focusSymbol, isVi]);

  const overlapStatus = useMemo(() => {
    if (now == null) {
      return {
        isActive: false,
        pct: 0,
        mins: null as number | null,
        label: "LDN–NY Overlap",
      };
    }
    if (isClosed) {
      return {
        isActive: false,
        pct: 0,
        mins: null as number | null,
        label: isVi ? "Nghỉ cuối tuần" : "Weekend Closed",
      };
    }
    const active =
      minuteOfDay >= OVERLAP_START_UTC_MIN && minuteOfDay < OVERLAP_END_UTC_MIN;
    if (active) {
      const rem = OVERLAP_END_UTC_MIN - minuteOfDay;
      const pct = Math.round(
        ((minuteOfDay - OVERLAP_START_UTC_MIN) /
          (OVERLAP_END_UTC_MIN - OVERLAP_START_UTC_MIN)) *
          100,
      );
      return {
        isActive: true,
        pct,
        mins: rem,
        label: isVi
          ? `Overlap · Còn ${formatDuration(rem)}`
          : `Overlap · ${formatDuration(rem)} left`,
      };
    }
    const minsLeft =
      minuteOfDay < OVERLAP_START_UTC_MIN
        ? OVERLAP_START_UTC_MIN - minuteOfDay
        : 24 * 60 - minuteOfDay + OVERLAP_START_UTC_MIN;
    const pct = Math.max(
      8,
      Math.min(96, Math.round(((24 * 60 - minsLeft) / (24 * 60)) * 100)),
    );
    return {
      isActive: false,
      pct,
      mins: minsLeft,
      label: isVi
        ? `LDN–NY sau ${formatDuration(minsLeft)}`
        : `LDN–NY in ${formatDuration(minsLeft)}`,
    };
  }, [now, isClosed, minuteOfDay, isVi]);

  const killzoneCue = useMemo(() => {
    if (now == null || isClosed) {
      return "20:00–23:00 UTC+7";
    }
    const kz = ICT_KILLZONES.find((w) =>
      isInWindow(windowMinuteOfDay(baseDate, w), w),
    );
    if (!kz) {
      return isVi
        ? "Ngoài Killzone · Quan sát biên độ & chờ thanh khoản."
        : "Outside Killzone · Monitor range & await liquidity sweep.";
    }
    switch (kz.id) {
      case "london_kz":
        return isVi
          ? "London Open: Judas Swing quét thanh khoản, lập High/Low ngày."
          : "London Open: Judas Swing sweep & High/Low of Day setup.";
      case "ny_am":
        return isVi
          ? "NY AM: Sóng mở rộng tổ chức sau tin 08:30 ET."
          : "NY AM: Institutional expansion after 08:30 ET macro releases.";
      case "london_close":
        return isVi
          ? "London Close: Chốt lời liên ngân hàng, tiềm năng đảo chiều."
          : "London Close: Interbank profit-taking & counter-trend fade.";
      case "ny_pm":
        return isVi
          ? "NY PM: Tái cân bằng dòng tiền cuối ngày trước đóng cửa."
          : "NY PM: End-of-day rebalance before cash close.";
      case "asia":
        return isVi
          ? "Asia: Tích lũy biên độ Á, tạo thanh khoản 2 đầu."
          : "Asia: Range accumulation, building buyside/sellside pools.";
      default:
        return isVi
          ? "NY Lunch: Thanh khoản mỏng, thận trọng phá vỡ giả."
          : "NY Lunch: Thin midday liquidity, avoid false breakouts.";
    }
  }, [now, isClosed, baseDate, isVi]);

  const dialPrimaryLabel =
    railSummary.activeKz?.label.replace(" Killzone", "") ??
    railSummary.primarySession?.label ??
    t.sessions.offHours;
  const dialRemainingMins = railSummary.activeKz
    ? railSummary.kzMins
    : railSummary.sessionActive
      ? railSummary.sessionMins
      : null;

  return (
    <div
      data-amoled-cards="true"
      className="flex flex-col flex-1 min-h-0 h-full overflow-hidden gap-2 md:gap-2.5"
    >
      {showHeader ? (
        <PageHeader
          title={t.sessions.title}
          description={t.sessions.description}
          actions={
            <ButtonGroup aria-label={t.common.refresh}>
              <Button
                variant="outline"
                size="sm"
                onClick={refetch}
                disabled={loading}
              >
                <RefreshCwIcon
                  className={cn("size-3.5", loading && "animate-spin")}
                />
                {t.common.refresh}
              </Button>
              <Button
                size="sm"
                variant="outline"
                render={
                  <Link
                    to="/chat"
                    search={{
                      q: `${focusSymbol} m15: market_session includeSilverBullet`,
                    }}
                  />
                }
              >
                <MessageSquareIcon className="size-3.5" />
                <span className="hidden sm:inline">{t.common.chat} OHLC</span>
              </Button>
            </ButtonGroup>
          }
        />
      ) : null}

      {error ? (
        <EmptyState
          title={t.sessions.error}
          description={localizeError(error, locale)}
        />
      ) : loading && !data ? (
        <DeskLoadingState
          pattern="radar"
          label={t.sessions.loading}
          className="min-h-48"
        />
      ) : (
        <div className="flex flex-col flex-1 min-h-0 overflow-hidden gap-2 md:gap-2.5">
          {/* Mobile/Tablet View Switcher (< lg, Locked) */}
          <div
            role="tablist"
            aria-label={isVi ? "Chế độ xem phiên" : "Session view mode"}
            className="grid grid-cols-2 gap-1 rounded-xl border border-border/70 dark:border-white/[0.085] bg-muted/45 dark:bg-black/72 p-1 shrink-0 lg:hidden"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mobileView === "dial"}
              onClick={() => setMobileView("dial")}
              className={cn(
                "h-9 rounded-lg px-3 text-xs font-semibold transition-colors touch-manipulation",
                mobileView === "dial"
                  ? "bg-background dark:bg-[rgb(24_24_24/0.94)] text-foreground shadow-xs ring-1 ring-border/70 dark:ring-white/[0.12]"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {isVi ? "Đồng hồ 24H" : "24H Chronometer"}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mobileView === "map"}
              onClick={() => setMobileView("map")}
              className={cn(
                "h-9 rounded-lg px-3 text-xs font-semibold transition-colors touch-manipulation",
                mobileView === "map"
                  ? "bg-background dark:bg-[rgb(24_24_24/0.94)] text-foreground shadow-xs ring-1 ring-border/70 dark:ring-white/[0.12]"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {isVi ? "Bản đồ 24H" : "24H Session Map"}
            </button>
          </div>

        <div className="flex flex-col flex-1 min-h-0 overflow-hidden lg:grid lg:grid-cols-[356px_minmax(0,1fr)] xl:grid-cols-[384px_minmax(0,1fr)] gap-2.5 md:gap-3">
          {/* LEFT FRAME: 24H Chronometer + ICT Regime */}
          <Frame
            className={cn(
              "flex-col flex-1 min-h-0 overflow-hidden rounded-2xl",
              FROSTED_COCKPIT_ISLAND,
              mobileView === "dial" ? "flex" : "hidden lg:flex",
            )}
          >
            <Frame.Header className={cn("px-3.5 py-2 border-b border-border/60 dark:border-white/[0.08] shrink-0", FROSTED_PANEL_CHROME)}>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Frame.Title className="text-sm font-semibold tracking-tight text-foreground truncate">
                    {isVi ? "Đồng hồ 24H" : "24H Chronometer"}
                  </Frame.Title>
                  <Badge variant="secondary" size="sm" className="rounded-md font-mono">
                    UTC+7
                  </Badge>
                </div>

                <Badge
                  variant={isClosed ? "warning" : "success"}
                  size="md"
                  dot={!isClosed ? "pulse" : true}
                  className="rounded-full font-mono font-semibold uppercase"
                >
                  {isClosed ? (isVi ? "Nghỉ" : "Closed") : "Live"}
                </Badge>
              </div>
            </Frame.Header>

            <div className="flex flex-1 flex-col justify-between min-h-0 overflow-y-auto scrollbar-thin">
              {/* Horological Orbital Dial */}
              <div className="flex flex-1 items-center justify-center px-3 py-2 sm:px-4 sm:py-4">
                <SessionOrbitalDial
                  minuteOfDay={minuteOfDay}
                  inspectedMinute={inspectedMinute}
                  onInspectMinute={setInspectedMinute}
                  baseDate={baseDate}
                  newsPins={newsPins}
                  isClosed={isClosed}
                  hasLiveClock={now != null}
                  activeLabel={dialPrimaryLabel}
                  remainingMins={dialRemainingMins}
                  isVi={isVi}
                  className="max-w-[224px] sm:max-w-[260px] lg:max-w-[268px] xl:max-w-[288px]"
                />
              </div>

              {/* Rounded ICT Telemetry Cards */}
              <div className="flex flex-col gap-2 sm:gap-2.5 border-t border-border/55 p-2.5 sm:p-3.5 shrink-0">
                <div
                  className={cn(
                    "rounded-xl p-2.5 sm:p-3.5 space-y-2 sm:space-y-2.5",
                    railSummary.activeKz || railSummary.sessionActive
                      ? FROSTED_PANEL_CARD_TINTED
                      : FROSTED_PANEL_SUBCARD,
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 space-y-0.5">
                      <span className="block font-mono text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                        {railSummary.activeKz
                          ? isVi
                            ? "Killzone đang mở"
                            : "Active Killzone"
                          : railSummary.sessionActive
                            ? isVi
                              ? "Phiên đang mở"
                              : "Active Session"
                            : isVi
                              ? "Killzone kế tiếp"
                              : "Next Killzone"}
                      </span>
                      <div className="flex flex-wrap items-baseline gap-1.5 min-w-0">
                        <span className="truncate text-base font-bold text-foreground">
                          {railSummary.activeKz?.label ??
                            railSummary.nextKz?.label.replace(" Killzone", "") ??
                            railSummary.primarySession?.label ??
                            t.sessions.offHours}
                        </span>
                        {railSummary.activeSessions.length > 0 ? (
                          <span className="truncate text-xs font-medium text-muted-foreground">
                            · {railSummary.activeSessions.map((s) => s.label).join(" + ")}
                          </span>
                        ) : null}
                      </div>
                    </div>
                    <span
                      className={cn(
                        "font-mono text-base font-bold tabular-nums shrink-0",
                        railSummary.activeKz || railSummary.sessionActive
                          ? "text-primary"
                          : "text-muted-foreground",
                      )}
                    >
                      {railSummary.nextKz ? (
                        <DurationFlow
                          totalMinutes={railSummary.kzMins}
                          locale={isVi ? "vi" : "en"}
                        />
                      ) : (
                        "--"
                      )}
                    </span>
                  </div>

                  <p className="text-xs leading-relaxed text-muted-foreground line-clamp-2">
                    {killzoneCue}
                  </p>

                  <div className="space-y-1.5 pt-0.5">
                    <div className="flex items-center justify-between gap-2 font-mono text-[11.5px] tabular-nums">
                      <span
                        className={cn(
                          "inline-flex items-baseline gap-1 font-semibold",
                          overlapStatus.isActive
                            ? "text-primary"
                            : "text-muted-foreground",
                        )}
                      >
                        {overlapStatus.mins != null ? (
                          overlapStatus.isActive ? (
                            <>
                              <span>Overlap ·</span>
                              <DurationFlow
                                totalMinutes={overlapStatus.mins}
                                locale={isVi ? "vi" : "en"}
                                className="font-mono"
                              />
                            </>
                          ) : (
                            <>
                              <span>{isVi ? "LDN–NY sau" : "LDN–NY in"}</span>
                              <DurationFlow
                                totalMinutes={overlapStatus.mins}
                                locale={isVi ? "vi" : "en"}
                                className="font-mono"
                              />
                            </>
                          )
                        ) : (
                          overlapStatus.label
                        )}
                      </span>
                      <span className="text-muted-foreground">
                        <span className="text-primary font-semibold">20:00–23:00</span>
                      </span>
                    </div>
                    <Progress
                      value={overlapStatus.pct}
                      size="sm"
                      color={overlapStatus.isActive ? "primary" : "muted"}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 sm:gap-2.5">
                  <div
                    className={cn(
                      "flex flex-col justify-between gap-1 rounded-xl p-2.5 sm:p-3",
                      FROSTED_PANEL_SUBCARD,
                    )}
                  >
                    <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Silver Bullet
                    </span>
                    <span className="truncate text-xs font-semibold text-foreground">
                      {railSummary.sbInfo?.label ?? "--"}
                    </span>
                    <span
                      className={cn(
                        "font-mono text-sm font-bold tabular-nums",
                        railSummary.sbInfo?.active ? "text-primary" : "text-info",
                      )}
                    >
                      {railSummary.sbInfo ? (
                        <DurationFlow
                          totalMinutes={railSummary.sbInfo.mins}
                          locale={isVi ? "vi" : "en"}
                        />
                      ) : (
                        "--"
                      )}
                    </span>
                  </div>

                  <div
                    className={cn(
                      "flex flex-col justify-between gap-1 rounded-xl p-2.5 sm:p-3",
                      FROSTED_PANEL_SUBCARD,
                    )}
                  >
                    <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      {railSummary.activeMacro
                        ? isVi
                          ? "Macro đang mở"
                          : "Active Macro"
                        : isVi
                          ? "Macro kế tiếp"
                          : "Next Macro"}
                    </span>
                    <span className="truncate text-xs font-semibold text-foreground">
                      {railSummary.nextMacro?.label.replace(/\s*\(.*?\)/, "") ?? "--"}
                    </span>
                    <span className="font-mono text-sm font-bold tabular-nums text-info">
                      {railSummary.macroTimeLabel ?? "--"}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </Frame>

          {/* RIGHT FRAME: 24H Seismograph Map */}
          <Frame
            className={cn(
              "flex-col flex-1 min-h-0 overflow-hidden rounded-2xl",
              FROSTED_COCKPIT_ISLAND,
              mobileView === "map" ? "flex" : "hidden lg:flex",
            )}
          >
            <Frame.Header className={cn("px-3.5 py-2 border-b border-border/60 dark:border-white/[0.08] shrink-0", FROSTED_PANEL_CHROME)}>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Frame.Title className="text-sm font-semibold tracking-tight text-foreground truncate">
                    {t.sessions.dayMapTitle}
                  </Frame.Title>
                  <Badge variant="secondary" size="sm" className="hidden sm:inline-flex rounded-md font-mono">
                    24H
                  </Badge>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {weekCells.length ? (
                    <div
                      className={cn(
                        "hidden xl:flex items-center gap-1 rounded-xl px-2 py-1",
                        FROSTED_PANEL_SUBCARD,
                      )}
                      aria-label={isVi ? "Trạng thái 7 ngày" : "7-Day status"}
                    >
                      {weekCells.map((cell) => (
                        <span
                          key={cell.short}
                          title={cell.label}
                          aria-label={cell.label}
                          className={cn(
                            "inline-flex items-center justify-center rounded-md px-1.5 py-0.5 font-mono text-[11px] font-semibold leading-none transition-colors",
                            cell.isToday
                              ? cell.isOpen
                                ? "bg-primary text-primary-foreground"
                                : "bg-warn text-warning-foreground"
                              : cell.isOpen
                                ? "text-foreground/80"
                                : "text-muted-foreground/45",
                          )}
                        >
                          {cell.short}
                        </span>
                      ))}
                    </div>
                  ) : null}

                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setScheduleOpen(true)}
                    className="gap-1.5 rounded-xl px-3 text-xs font-semibold"
                  >
                    <CalendarDaysIcon className="size-3.5" />
                    <span className="hidden sm:inline">
                      {isVi ? "Lịch 7 ngày" : "7-Day"}
                    </span>
                  </Button>

                  <Dialog open={scheduleOpen} onOpenChange={setScheduleOpen}>
                    <Dialog.Content
                      variant="plain"
                      blur={true}
                      data-amoled-cards="true"
                      className="w-[calc(100vw-1rem)] sm:w-[min(96vw,1120px)] max-w-[1120px] min-w-0 overflow-hidden rounded-[24px] dark:bg-[rgb(8_8_8/0.86)] dark:border-white/[0.10] dark:shadow-[inset_0_1px_0_rgb(255_255_255/0.09),0_28px_72px_-14px_rgb(0_0_0/0.92)]"
                    >
                      <Dialog.Title className="sr-only">
                        {t.marketSchedule.cardTitle}
                      </Dialog.Title>
                      <div className="w-full max-w-full min-w-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-contain scrollbar-thin">
                        <MarketScheduleChart
                          embedded
                          initialSymbol={focusSymbol}
                          onSymbolChange={setFocusSymbol}
                        />
                      </div>
                    </Dialog.Content>
                  </Dialog>
                </div>
              </div>
            </Frame.Header>

            <div className="flex flex-col flex-1 min-h-0 bg-transparent">
              <SessionTimeline
                minuteOfDay={minuteOfDay}
                inspectedMinute={inspectedMinute}
                onInspectMinute={setInspectedMinute}
                newsPins={newsPins}
                todayEvents={todayEvents}
                baseDate={baseDate}
                hasLiveClock={now != null}
                isClosed={isClosed}
              />
            </div>
          </Frame>
        </div>
        </div>
      )}
    </div>
  );
}
