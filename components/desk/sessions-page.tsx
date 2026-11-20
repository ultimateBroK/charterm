"use client";

import { useEffect, useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { CalendarDaysIcon, MessageSquareIcon, RefreshCwIcon } from "lucide-react";

import { MarketScheduleChart } from "@/components/charts/market-schedule-chart";
import { DeskLoadingState } from "@/components/ui/dot-matrix-loader";
import { DurationFlow } from "@/components/desk/rolling-time";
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
  windowRemainingMin,
} from "@/lib/forex/sessions/window-math";
import { localizeError, useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

import { DeskCard } from "./desk-card";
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
  const { data, error, loading, refetch } =
    useDeskFetch<DeskSessionResponse>(
      `/api/desk/session?symbol=${encodeURIComponent(focusSymbol)}`,
    );

  useEffect(() => {
    if (refreshKey !== undefined && refreshKey > 0) {
      void refetch();
    }
  }, [refreshKey, refetch]);

  // Standalone fallback timer when parent (e.g. direct route) does not supply nowMs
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

    const nextMacro =
      (!isClosed
        ? ICT_MACROS.find((w) =>
            isInWindow(windowMinuteOfDay(baseDate, w), w),
          )
        : null) ??
      selectFocusedWindows(ICT_MACROS, baseDate, isClosed)[0] ??
      null;

    return {
      primarySession,
      sessionActive,
      sessionMins,
      sbInfo,
      activeKz,
      nextKz,
      kzMins,
      nextMacro,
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
      return isVi
        ? "13:00–16:00 UTC · 20:00–23:00 UTC+7"
        : "13:00–16:00 UTC · 20:00–23:00 UTC+7";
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

  return (
    <div className="flex flex-col flex-1 min-h-0 h-full gap-1.5">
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
        <DeskCard
          flush
          className="flex-1 min-h-0"
          bodyClassName="flex-1 min-h-0 md:overflow-hidden flex flex-col justify-between gap-2 px-3 py-2 sm:px-4 sm:py-2.5"
          title={t.sessions.dayMapTitle}
          description={killzoneCue}
          action={
            <div className="flex items-center gap-2.5">
              {weekCells.length ? (
                <div
                  className="hidden sm:flex items-center gap-1.5"
                  aria-label={isVi ? "Trạng thái 7 ngày" : "7-Day status"}
                >
                  {weekCells.map((cell) => (
                    <span
                      key={cell.short}
                      title={cell.label}
                      aria-label={cell.label}
                      className={cn(
                        "size-2 rounded-full transition-colors",
                        cell.isToday
                          ? cell.isOpen
                            ? "bg-primary ring-2 ring-primary/40 ring-offset-1 ring-offset-card"
                            : "bg-warn ring-2 ring-warn/40 ring-offset-1 ring-offset-card"
                          : cell.isOpen
                            ? "bg-primary/45"
                            : "bg-muted-foreground/30",
                      )}
                    />
                  ))}
                </div>
              ) : null}

              <Button
                variant="outline"
                size="sm"
                onClick={() => setScheduleOpen(true)}
                className="h-7 px-2.5 text-[11px] font-semibold"
              >
                <CalendarDaysIcon className="size-3.5" />
                <span>{isVi ? "7 ngày" : "7-Day"}</span>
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
          }
        >
          {/* Merged Now & Next + Overlap Telemetry Tiles */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-1.5 shrink-0">
            {/* 1: Active / Next Session (Primary Live Hero Tile) */}
            <div
              className={cn(
                "flex items-center justify-between gap-2 rounded-xl border px-2.5 py-1.5 transition-colors",
                railSummary.sessionActive
                  ? "border-primary/35 bg-primary/[0.06]"
                  : "border-border/60 bg-background/60",
              )}
            >
              <div className="min-w-0">
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                  {railSummary.sessionActive ? (
                    <span className="size-1.5 rounded-full bg-primary animate-pulse shrink-0" />
                  ) : null}
                  {railSummary.sessionActive
                    ? isVi
                      ? "Đang mở"
                      : "Open now"
                    : isVi
                      ? "Phiên tiếp"
                      : "Next session"}
                </span>
                <span className="block truncate text-[12.5px] font-semibold text-foreground">
                  {railSummary.primarySession?.label ?? t.sessions.offHours}
                </span>
              </div>
              <span
                className={cn(
                  "font-sans text-base xl:text-lg font-bold tracking-tight tabular-nums shrink-0",
                  railSummary.sessionActive ? "text-primary" : "text-muted-foreground",
                )}
              >
                <DurationFlow totalMinutes={railSummary.sessionMins} />
              </span>
            </div>

            {/* 2: Next / Active Silver Bullet */}
            <div
              className={cn(
                "flex items-center justify-between gap-2 rounded-xl border px-2.5 py-1.5",
                railSummary.sbInfo?.active
                  ? "border-info/40 bg-info/[0.06]"
                  : "border-border/60 bg-background/60",
              )}
            >
              <div className="min-w-0">
                <span className="block text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Silver Bullet
                </span>
                <span className="block truncate text-[12.5px] font-semibold text-foreground">
                  {railSummary.sbInfo?.label ?? "—"}
                </span>
              </div>
              <span
                className={cn(
                  "font-sans text-base xl:text-lg font-bold tracking-tight tabular-nums shrink-0",
                  railSummary.sbInfo?.active ? "text-primary" : "text-info",
                )}
              >
                {railSummary.sbInfo ? <DurationFlow totalMinutes={railSummary.sbInfo.mins} /> : "—"}
              </span>
            </div>

            {/* 3: Active / Next Killzone + Macro */}
            <div
              className={cn(
                "flex items-center justify-between gap-2 rounded-xl border px-2.5 py-1.5",
                railSummary.activeKz
                  ? "border-primary/35 bg-primary/[0.05]"
                  : "border-border/60 bg-background/60",
              )}
            >
              <div className="min-w-0">
                <span className="block text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                  {railSummary.activeKz ? "Killzone" : isVi ? "KZ tiếp theo" : "Next KZ"}
                </span>
                <div className="flex items-baseline gap-1 min-w-0">
                  <span className="truncate text-[12.5px] font-semibold text-foreground">
                    {railSummary.nextKz?.label.replace(" Killzone", "") ?? "—"}
                  </span>
                  {railSummary.nextMacro ? (
                    <span className="hidden sm:inline truncate text-[10.5px] font-medium text-info">
                      · {railSummary.nextMacro.label.replace(" Macro", "")}
                    </span>
                  ) : null}
                </div>
              </div>
              <span
                className={cn(
                  "font-sans text-base xl:text-lg font-bold tracking-tight tabular-nums shrink-0",
                  railSummary.activeKz ? "text-primary" : "text-muted-foreground",
                )}
              >
                {railSummary.nextKz ? <DurationFlow totalMinutes={railSummary.kzMins} /> : "—"}
              </span>
            </div>

            {/* 4: LDN-NY overlap progress */}
            <div
              className={cn(
                "flex flex-col justify-center gap-1 rounded-xl border px-2.5 py-1.5 min-w-0",
                overlapStatus.isActive
                  ? "border-primary/35 bg-primary/[0.05]"
                  : "border-border/60 bg-background/60",
              )}
            >
              <div className="flex items-center justify-between gap-1.5">
                <span
                  className={cn(
                    "font-mono text-[11px] font-semibold tabular-nums truncate inline-flex items-baseline gap-1",
                    overlapStatus.isActive ? "text-primary" : "text-muted-foreground",
                  )}
                >
                  {overlapStatus.mins != null ? (
                    overlapStatus.isActive ? (
                      <>
                        <span>{isVi ? "Overlap ·" : "Overlap ·"}</span>
                        <DurationFlow totalMinutes={overlapStatus.mins} className="font-mono" />
                      </>
                    ) : (
                      <>
                        <span>{isVi ? "LDN–NY sau" : "LDN–NY in"}</span>
                        <DurationFlow totalMinutes={overlapStatus.mins} className="font-mono" />
                      </>
                    )
                  ) : (
                    overlapStatus.label
                  )}
                </span>
                <span className="hidden xl:inline font-mono text-[10px] text-muted-foreground tabular-nums shrink-0">
                  13–16 UTC
                </span>
              </div>
              <Progress
                value={overlapStatus.pct}
                size="sm"
                color={overlapStatus.isActive ? "primary" : "muted"}
              />
            </div>
          </div>

          <SessionTimeline
            minuteOfDay={minuteOfDay}
            inspectedMinute={inspectedMinute}
            onInspectMinute={setInspectedMinute}
            newsPins={newsPins}
            todayEvents={todayEvents}
            baseDate={baseDate}
            hasLiveClock={now != null}
          />
        </DeskCard>
      )}
    </div>
  );
}
