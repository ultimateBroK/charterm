"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  CalendarDaysIcon,
  MessageSquareIcon,
  RefreshCwIcon,
  RotateCcwIcon,
} from "lucide-react";

import { MarketScheduleChart } from "@/components/charts/market-schedule-chart";
import type { EnrichedCalendarEvent } from "@/components/desk/calendar-timeline";
import {
  MacroCalendarDock,
  MacroCatalystSidebarSection,
} from "@/components/desk/macro-calendar-dock";
import { DurationFlow } from "@/components/desk/rolling-time";
import { useMacroCalendar } from "@/components/desk/use-macro-calendar";
import { SessionOrbitalDial } from "@/components/macro/session-orbital-dial";
import { DeskLoadingState } from "@/components/ui/dot-matrix-loader";
import { Button } from "@/components/panelui/button";
import { ButtonGroup } from "@/components/panelui/button-group";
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
  initialFocusCalendar = false,
  focusCalendarSignal = 0,
}: {
  showHeader?: boolean;
  refreshKey?: number;
  todayEvents?: DeskCalendarEvent[];
  nowMs?: number | null;
  initialFocusCalendar?: boolean;
  focusCalendarSignal?: number;
} = {}) {
  const { t, locale } = useI18n();
  const isVi = locale === "vi";
  const [focusSymbol, setFocusSymbol] = useState<string>(DEFAULT_FOCUS_SYMBOL);
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [inspectedMinute, setInspectedMinute] = useState<number | null>(null);
  const [stageLayout, setStageLayout] = useState<"split" | "map" | "calendar">(
    initialFocusCalendar ? "calendar" : "split",
  );
  const calendarDockRef = useRef<HTMLDivElement | null>(null);
  const { data, error, loading, refetch } =
    useDeskFetch<DeskSessionResponse>(
      `/api/desk/session?symbol=${encodeURIComponent(focusSymbol)}`,
    );

  useEffect(() => {
    if (refreshKey !== undefined && refreshKey > 0) {
      void refetch();
    }
  }, [refreshKey, refetch]);

  useEffect(() => {
    if (initialFocusCalendar) {
      setStageLayout("calendar");
    }
  }, [initialFocusCalendar]);

  useEffect(() => {
    if (focusCalendarSignal <= 0) return;
    setStageLayout((curr) => (curr === "map" ? "split" : curr));
    calendarDockRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "nearest",
    });
  }, [focusCalendarSignal]);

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
  const cal = useMacroCalendar({ refreshKey, nowMs: now });

  const baseDate = useMemo(
    () => (now != null ? new Date(now) : new Date()),
    [now],
  );
  const selectedDayInfo = useMemo(
    () =>
      cal.selectedDay !== "all"
        ? cal.weekStrip.find((d) => d.key === cal.selectedDay) ?? null
        : null,
    [cal.selectedDay, cal.weekStrip],
  );
  const mapBaseDate = useMemo(
    () => (selectedDayInfo ? new Date(selectedDayInfo.iso) : baseDate),
    [selectedDayInfo, baseDate],
  );
  const mapEvents = useMemo(
    () => (cal.data ? cal.displayEvents : todayEvents),
    [cal.data, cal.displayEvents, todayEvents],
  );

  const minuteOfDay = utcMinuteOfDay(now ?? 0);
  const isClosed = now != null ? isMarketClosed(baseDate, focusSymbol) : false;
  const isMapClosed =
    now != null ? isMarketClosed(mapBaseDate, focusSymbol) : false;

  const newsPins = useMemo(
    () => buildTimelineNewsPins(mapEvents, mapBaseDate),
    [mapEvents, mapBaseDate],
  );

  const handleInspectEvent = (ev: EnrichedCalendarEvent) => {
    const parsed = Date.parse(ev.at);
    if (Number.isNaN(parsed)) return;
    setInspectedMinute(utcMinuteOfDay(new Date(parsed)));
    setStageLayout((curr) => (curr === "calendar" ? "split" : curr));
  };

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
      ? `${minToHhMm(shiftMin(macroUtcWin.startMin, 7))}–${minToHhMm(shiftMin(macroUtcWin.endMin, 7))} +7`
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
      return "13:00–16:00 UTC · 20:00–23:00 UTC+7";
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
    <div className="flex flex-col md:flex-1 md:min-h-0 md:h-full gap-1.5">
      {showHeader ? (
        <PageHeader
          title={t.sessions.title}
          description={t.sessions.description}
          actions={
            <ButtonGroup aria-label={t.common.refresh}>
              <Button
                variant="outline"
                size="xs"
                onClick={refetch}
                disabled={loading}
              >
                <RefreshCwIcon
                  className={cn("size-3.5", loading && "animate-spin")}
                />
                {t.common.refresh}
              </Button>
              <Button
                size="xs"
                variant="outline"
                render={
                  <Link
                    to="/chat"
                    search={{
                      q: `${focusSymbol} m15: forex_session includeSilverBullet`,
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
        <div className="rounded-2xl border border-border/75 bg-background flex flex-col lg:grid lg:grid-cols-[316px_minmax(0,1fr)] xl:grid-cols-[344px_minmax(0,1fr)] lg:flex-1 lg:min-h-0 divide-y lg:divide-y-0 lg:divide-x divide-border/60 overflow-hidden">
          {/* LEFT RAIL: 24H Chronometer + ICT Regime + Catalyst Spotlight */}
          <section className="flex flex-col bg-background lg:min-h-0 lg:overflow-y-auto scrollbar-thin">
            <div className="flex h-9 items-center justify-between gap-2 border-b border-border/60 bg-card/30 px-3 shrink-0 sticky top-0 z-10 backdrop-blur-md">
              <div className="flex items-center gap-2 min-w-0">
                <h2 className="text-[12.5px] font-semibold tracking-tight text-foreground truncate">
                  {isVi ? "Đồng hồ 24H" : "24H Chronometer"}
                </h2>
                <span className="rounded border border-border/60 bg-background px-1.5 py-0 font-mono text-[9.5px] font-semibold text-muted-foreground">
                  UTC / +7
                </span>
              </div>

              {inspectedMinute != null ? (
                <Button
                  variant="outline"
                  size="xs"
                  onClick={() => setInspectedMinute(null)}
                  className="h-6 gap-1 border-info/40 bg-info/10 px-2 text-[10px] font-semibold text-info hover:not-disabled:bg-info/20 hover:not-disabled:text-info"
                >
                  <RotateCcwIcon className="size-3" />
                  <span>{t.sessions.resetToLive}</span>
                </Button>
              ) : (
                <span
                  className={cn(
                    "inline-flex items-center gap-1 rounded border px-1.5 py-0.5 font-mono text-[9.5px] font-semibold uppercase leading-none",
                    isClosed
                      ? "border-warn/35 bg-warn/10 text-warn"
                      : "border-primary/35 bg-primary/10 text-primary",
                  )}
                >
                  <span
                    className={cn(
                      "size-1.5 rounded-full",
                      isClosed ? "bg-warn" : "bg-primary",
                    )}
                  />
                  {isClosed ? (isVi ? "Nghỉ" : "Closed") : "Live"}
                </span>
              )}
            </div>

            {/* Horological Orbital Dial */}
            <div className="flex items-center justify-center px-3 py-2 shrink-0">
              <SessionOrbitalDial
                minuteOfDay={minuteOfDay}
                inspectedMinute={inspectedMinute}
                onInspectMinute={setInspectedMinute}
                baseDate={mapBaseDate}
                newsPins={newsPins}
                isClosed={isMapClosed}
                hasLiveClock={now != null}
                activeLabel={dialPrimaryLabel}
                remainingMins={dialRemainingMins}
                isVi={isVi}
                className="max-w-[208px] xl:max-w-[224px]"
              />
            </div>

            {/* Flush Machined ICT Telemetry Rows */}
            <div className="divide-y divide-border/50 border-t border-border/60 bg-background shrink-0">
              <div
                className={cn(
                  "px-3 py-2 space-y-1.5",
                  (railSummary.activeKz || railSummary.sessionActive) &&
                    "bg-primary/[0.04]",
                )}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <span className="block font-mono text-[9.5px] font-semibold uppercase tracking-wider text-muted-foreground">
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
                    <div className="flex items-baseline gap-1.5 min-w-0">
                      <span className="truncate text-[13px] font-bold text-foreground">
                        {railSummary.activeKz?.label ??
                          railSummary.nextKz?.label.replace(" Killzone", "") ??
                          railSummary.primarySession?.label ??
                          t.sessions.offHours}
                      </span>
                      {railSummary.activeSessions.length > 0 ? (
                        <span className="truncate text-[11px] font-medium text-muted-foreground">
                          · {railSummary.activeSessions.map((s) => s.label).join(" + ")}
                        </span>
                      ) : null}
                    </div>
                  </div>
                  <span
                    className={cn(
                      "font-mono text-sm font-bold tabular-nums shrink-0",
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

                <p className="text-[11px] leading-snug text-muted-foreground/85 line-clamp-1">
                  {killzoneCue}
                </p>

                <div className="space-y-1 pt-0.5">
                  <div className="flex items-center justify-between gap-2 font-mono text-[10px] tabular-nums">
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
                    <span className="text-muted-foreground/75">13–16 UTC</span>
                  </div>
                  <Progress
                    value={overlapStatus.pct}
                    size="sm"
                    color={overlapStatus.isActive ? "primary" : "muted"}
                  />
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 px-3 py-1.5">
                <div className="min-w-0">
                  <span className="block font-mono text-[9.5px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Silver Bullet
                  </span>
                  <span className="block truncate text-xs font-semibold text-foreground">
                    {railSummary.sbInfo?.label ?? "--"}
                  </span>
                </div>
                <span
                  className={cn(
                    "font-mono text-xs font-bold tabular-nums shrink-0",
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

              <div className="flex items-center justify-between gap-2 px-3 py-1.5">
                <div className="min-w-0">
                  <span className="block font-mono text-[9.5px] font-semibold uppercase tracking-wider text-muted-foreground">
                    {railSummary.activeMacro
                      ? isVi
                        ? "Macro đang mở"
                        : "Active Macro"
                      : isVi
                        ? "Macro kế tiếp"
                        : "Next ICT Macro"}
                  </span>
                  <span className="block truncate text-xs font-semibold text-foreground">
                    {railSummary.nextMacro?.label.replace(/\s*\(.*?\)/, "") ?? "--"}
                  </span>
                </div>
                <span className="font-mono text-[11px] font-semibold tabular-nums text-info shrink-0">
                  {railSummary.macroTimeLabel ?? "--"}
                </span>
              </div>
            </div>

            {/* Integrated Catalyst Spotlight & Impact Summary */}
            <MacroCatalystSidebarSection
              cal={cal}
              showSurprises={true}
              className="border-t border-border/60 shrink-0"
            />
          </section>

          {/* RIGHT STAGE: Unified 24H Map + Integrated Economic Calendar Dock */}
          <section className="flex flex-col bg-background lg:flex-1 min-h-[540px] lg:min-h-0 overflow-hidden">
            <div className="flex h-9 items-center justify-between gap-2 border-b border-border/60 bg-card/30 px-3 shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <h2 className="text-[12.5px] font-semibold tracking-tight text-foreground truncate">
                  {stageLayout === "calendar"
                    ? t.calendar.title
                    : t.sessions.dayMapTitle}
                </h2>
                <span className="hidden sm:inline rounded border border-border/60 bg-background px-1.5 py-0 font-mono text-[9.5px] font-semibold text-muted-foreground">
                  {selectedDayInfo
                    ? `${selectedDayInfo.short} ${selectedDayInfo.dayNum}`
                    : "24H"}
                </span>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {weekCells.length ? (
                  <div
                    className="hidden xl:flex items-center gap-0.5 rounded-lg border border-border/60 bg-background px-1 py-0.5"
                    aria-label={isVi ? "Trạng thái 7 ngày" : "7-Day status"}
                  >
                    {weekCells.map((cell) => (
                      <span
                        key={cell.short}
                        title={cell.label}
                        aria-label={cell.label}
                        className={cn(
                          "inline-flex items-center justify-center rounded px-1 py-0 font-mono text-[9.5px] font-semibold leading-tight transition-colors",
                          cell.isToday
                            ? cell.isOpen
                              ? "bg-primary text-primary-foreground"
                              : "bg-warn text-warning-foreground"
                            : cell.isOpen
                              ? "text-foreground/75"
                              : "text-muted-foreground/40",
                        )}
                      >
                        {cell.short}
                      </span>
                    ))}
                  </div>
                ) : null}

                <ButtonGroup
                  aria-label={isVi ? "Chế độ hiển thị" : "Stage layout"}
                  className="shrink-0"
                >
                  {(
                    [
                      { id: "split", label: isVi ? "Gộp" : "Split" },
                      { id: "map", label: "Map" },
                      { id: "calendar", label: isVi ? "Lịch" : "Cal" },
                    ] as const
                  ).map((mode) => (
                    <Button
                      key={mode.id}
                      variant="ghost"
                      size="xs"
                      aria-pressed={stageLayout === mode.id}
                      onClick={() => setStageLayout(mode.id)}
                      className="h-6 px-2 text-[10.5px] font-semibold"
                    >
                      {mode.label}
                    </Button>
                  ))}
                </ButtonGroup>

                <Button
                  variant="outline"
                  size="xs"
                  onClick={() => setScheduleOpen(true)}
                  className="h-6 px-2 text-[10.5px] font-semibold"
                >
                  <CalendarDaysIcon className="size-3" />
                  <span className="hidden sm:inline">
                    {isVi ? "Lịch 7 ngày" : "7-Day"}
                  </span>
                </Button>

                <Dialog open={scheduleOpen} onOpenChange={setScheduleOpen}>
                  <Dialog.Content variant="plain" className="max-w-5xl">
                    <Dialog.Title className="sr-only">
                      {t.marketSchedule.cardTitle}
                    </Dialog.Title>
                    <Dialog.Body className="pt-12">
                      <MarketScheduleChart
                        initialSymbol={focusSymbol}
                        onSymbolChange={setFocusSymbol}
                      />
                    </Dialog.Body>
                  </Dialog.Content>
                </Dialog>
              </div>
            </div>

            {stageLayout !== "calendar" ? (
              <div
                className={cn(
                  "flex flex-col min-h-0",
                  stageLayout === "map"
                    ? "flex-1"
                    : "min-h-[250px] lg:flex-[1.05]",
                )}
              >
                <SessionTimeline
                  minuteOfDay={minuteOfDay}
                  inspectedMinute={inspectedMinute}
                  onInspectMinute={setInspectedMinute}
                  newsPins={newsPins}
                  todayEvents={mapEvents}
                  baseDate={mapBaseDate}
                  hasLiveClock={now != null}
                  isClosed={isMapClosed}
                />
              </div>
            ) : null}

            {stageLayout !== "map" ? (
              <div
                ref={calendarDockRef}
                className={cn(
                  "flex flex-col min-h-0",
                  stageLayout === "calendar"
                    ? "flex-1"
                    : "min-h-[260px] lg:flex-[0.95] border-t border-border/60",
                )}
              >
                <MacroCalendarDock
                  cal={cal}
                  onInspectEvent={handleInspectEvent}
                />
              </div>
            ) : null}
          </section>
        </div>
      )}
    </div>
  );
}
