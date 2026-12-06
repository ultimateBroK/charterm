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
import { windowProgress } from "@/lib/forex/sessions/window-math";
import { useI18n } from "@/lib/i18n";
import { formatTimePair, LABEL_UTC, LABEL_UTC7 } from "@/lib/time/display";
import { cn } from "@/lib/utils";

export type MacroPulseBarProps = {
  activeTab: "sessions" | "correlation";
  nowMs: number | null;
  sessionData: DeskSessionResponse | null;
  todayEvents: DeskCalendarEvent[];
  isRefreshing?: boolean;
  onRefresh: () => void;
  onFocusCalendar?: () => void;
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
  onFocusCalendar,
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
      ? "bg-bear/10 text-bear hover:bg-bear/15"
      : hazardState.kind === "upcoming" && hazardState.deltaMin <= 60
        ? "bg-warn/10 text-warn hover:bg-warn/15"
        : "text-muted-foreground hover:bg-muted/30 hover:text-foreground";

  return (
    <header
      className="rounded-xl border border-border/75 bg-background overflow-hidden shrink-0"
      data-macro-tab={activeTab}
    >
      {/* Desktop Observatory Meridian Strip */}
      <div className="hidden md:flex items-stretch divide-x divide-border/60">
        {/* Chamber 1: Meridian Clock + Market Status */}
        <div className="flex items-center gap-3 px-3 py-1.5 shrink-0">
          <div className="flex items-baseline gap-2">
            <div className="flex items-baseline gap-1">
              <span className="font-mono text-[15px] font-bold tracking-tight tabular-nums text-foreground">
                <TimeFlow time={clock.utc7} duration={280} />
              </span>
              <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-primary">
                {LABEL_UTC7}
              </span>
            </div>
            <span className="text-border/80">/</span>
            <div className="hidden xl:flex items-baseline gap-1">
              <span className="font-mono text-xs font-medium tabular-nums text-muted-foreground">
                <TimeFlow time={clock.utc} duration={280} />
              </span>
              <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground/75">
                {LABEL_UTC}
              </span>
            </div>
          </div>

          <span
            title={closedReason ?? undefined}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap",
              isClosed
                ? "border-warn/35 bg-warn/10 text-warn"
                : "border-primary/35 bg-primary/10 text-primary",
            )}
          >
            <span
              className={cn(
                "size-1.5 rounded-full shrink-0",
                isClosed ? "bg-warn" : "bg-primary",
              )}
            />
            <span>
              {isClosed ? closedReason ?? t.sessions.marketClosed : t.sessions.deskOpen}
            </span>
          </span>
        </div>

        {/* Chamber 2: Active Session Window & Killzone Elapsed Hairline */}
        <div className="relative flex flex-1 min-w-0 items-center justify-between gap-2 px-3 py-1.5">
          <div className="flex items-center gap-2 min-w-0">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-muted-foreground shrink-0">
              {isVi ? "Phiên" : "Window"}
            </span>
            <span className="truncate text-[12px] font-semibold text-foreground">
              {sessionSummary}
            </span>
            {ictState.killzone ? (
              <span className="rounded bg-primary/12 px-1.5 py-0.5 font-mono text-[10.5px] font-semibold text-primary shrink-0">
                {ictState.killzone}
              </span>
            ) : null}
          </div>
          {ictState.killzone ? (
            <span className="hidden xl:inline font-mono text-[10px] tabular-nums text-muted-foreground shrink-0">
              {ictState.killzonePct}%
            </span>
          ) : null}
          {ictState.killzone ? (
            <div
              aria-hidden
              className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] bg-border/30"
            >
              <div
                className="h-full bg-primary/80 transition-[width] duration-500"
                style={{ width: `${Math.max(4, ictState.killzonePct)}%` }}
              />
            </div>
          ) : null}
        </div>

        {/* Chamber 3: Macro Hazard Telegraph */}
        {(() => {
          const hazardContent = (
            <>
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
                <span className="truncate font-medium">
                  {t.sessions.noTier1Today}
                </span>
              ) : (
                <span className="truncate font-medium">{t.sessions.newsClear}</span>
              )}

              {highTodayCount > 0 ? (
                <span className="ml-auto rounded border border-border/70 bg-background/60 px-1.5 py-0 font-mono text-[10px] font-semibold tabular-nums text-foreground shrink-0">
                  T1:<RollingNumber value={highTodayCount} />
                </span>
              ) : null}
            </>
          );

          const sharedClass = cn(
            "flex items-center gap-2 px-3 py-1.5 text-[11px] transition-colors min-w-0 max-w-[340px]",
            hazardToneClass,
          );

          if (onFocusCalendar) {
            return (
              <button
                type="button"
                onClick={onFocusCalendar}
                title={isVi ? "Mở Lịch kinh tế" : "Focus Economic Calendar"}
                className={cn(sharedClass, "cursor-pointer text-left")}
              >
                {hazardContent}
              </button>
            );
          }

          return (
            <Link
              to="/macro"
              search={{ tab: "calendar" }}
              title={isVi ? "Mở Lịch kinh tế" : "Open Economic Calendar"}
              className={sharedClass}
            >
              {hazardContent}
            </Link>
          );
        })()}

        {/* Chamber 4: Actions */}
        <div className="flex items-center px-2.5 py-1.5 shrink-0">
          <ButtonGroup aria-label={t.common.refresh}>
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

      {/* Mobile Compact 2-Row Strip (< md) */}
      <div className="flex flex-col md:hidden divide-y divide-border/50">
        <div className="flex items-center justify-between gap-2 px-2.5 py-1.5">
          <div className="flex items-center gap-2 min-w-0">
            <div className="flex items-baseline gap-1 shrink-0">
              <span className="font-mono text-[13px] font-bold tracking-tight tabular-nums text-foreground">
                <TimeFlow time={clock.utc7} duration={280} />
              </span>
              <span className="font-mono text-[10px] uppercase text-primary">
                +7
              </span>
            </div>
            <span
              className={cn(
                "inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10.5px] font-semibold whitespace-nowrap shrink-0",
                isClosed
                  ? "bg-warn/10 text-warn"
                  : "bg-primary/10 text-primary",
              )}
            >
              <span
                className={cn(
                  "size-1.5 rounded-full shrink-0",
                  isClosed ? "bg-warn" : "bg-primary",
                )}
              />
              {isClosed ? t.sessions.marketClosed : t.sessions.deskOpen}
            </span>
            {(!isClosed || ictState.sessions.length > 0) && (
              <span className="truncate font-mono text-[11px] font-medium text-muted-foreground">
                {mobileSessionSummary}
              </span>
            )}
          </div>

          <Button
            variant="outline"
            size="icon-xs"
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

        <div className="flex items-center justify-between gap-2 px-2.5 py-1">
          <Link
            to="/macro"
            search={{ tab: "calendar" }}
            className={cn(
              "inline-flex items-center gap-1.5 rounded px-1.5 py-0.5 text-[11px] min-w-0 flex-1",
              hazardToneClass,
            )}
          >
            {hazardState.kind === "hazard" || hazardState.kind === "upcoming" ? (
              <AlertTriangleIcon className="size-3 shrink-0" />
            ) : (
              <CalendarIcon className="size-3 shrink-0" />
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

          <span className="shrink-0 font-mono text-[10.5px] tabular-nums text-muted-foreground whitespace-nowrap">
            T1:{" "}
            <RollingNumber
              value={highTodayCount}
              className="font-semibold text-foreground"
            />
          </span>
        </div>
      </div>
    </header>
  );
}
