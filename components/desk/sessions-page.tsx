"use client";

import { useEffect, useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { AlertTriangleIcon, MessageSquareIcon, RefreshCwIcon } from "lucide-react";

import { DeskLoadingState } from "@/components/ui/dot-matrix-loader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useDeskFetch } from "@/hooks/use-desk-fetch";
import type { DeskSessionResponse } from "@/lib/desk";
import { DEFAULT_FOCUS_SYMBOL } from "@/lib/desk/defaults";
import { marketClosedReason } from "@/lib/forex/holiday-utils";
import {
  FOREX_SESSIONS,
  ICT_KILLZONES,
  utcMinuteOfDay,
} from "@/lib/forex/sessions/definitions";
import { SILVER_BULLET_WINDOWS } from "@/lib/forex/sessions/silver-bullet";
import { localizeError, useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

import { DeskCard } from "./desk-card";
import { EmptyState } from "./empty-state";
import { PageHeader } from "./page-header";
import { SessionHero } from "./session-hero";
import { SessionTimeline, SessionTimelineLegend } from "./session-timeline";
import {
  SessionWindowList,
  SilverBulletDock,
} from "./session-window-list";
import { MarketScheduleChart } from "@/components/charts/market-schedule-chart";


export function SessionsPage({
  showHeader = false,
  refreshKey,
}: {
  showHeader?: boolean;
  refreshKey?: number;
} = {}) {
  const { t, locale } = useI18n();
  const isVi = locale === "vi";
  const [focusSymbol, setFocusSymbol] = useState<string>(DEFAULT_FOCUS_SYMBOL);
  const [sectionMode, setSectionMode] = useState<"radar" | "schedule">("radar");
  const [windowTab, setWindowTab] = useState<"all" | "sessions" | "killzones">("all");
  const { data, error, loading, refetch } =
    useDeskFetch<DeskSessionResponse>(`/api/desk/session?symbol=${encodeURIComponent(focusSymbol)}`);

  useEffect(() => {
    if (refreshKey !== undefined && refreshKey > 0) {
      void refetch();
    }
  }, [refreshKey, refetch]);
  // Everything on this page (timeline, window lists, silver bullet) is
  // minute-granular, so we tick every second but only re-render when the
  // UTC minute flips — avoiding 60x redundant whole-page re-renders.
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    let lastMinute = Math.floor(Date.now() / 60_000);
    const id = setInterval(() => {
      const t = Date.now();
      const minute = Math.floor(t / 60_000);
      if (minute !== lastMinute) {
        lastMinute = minute;
        setNow(t);
      }
    }, 1000);
    return () => clearInterval(id);
  }, []);

  const minuteOfDay = utcMinuteOfDay(now ?? 0);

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
        label: closed ? `${label} · ${closed}` : `${label} · ${isVi ? "mở cửa" : "open"}`,
      };
    });
  }, [now, locale, focusSymbol, isVi]);

  const closedReason = now != null ? marketClosedReason(new Date(now), locale, focusSymbol) : null;

  return (
    <div className="flex flex-col lg:flex-1 lg:min-h-0 lg:h-full gap-2">
      {showHeader ? (
        <PageHeader
          title={t.sessions.title}
          description={t.sessions.description}
          actions={
            <>
              <Button
                variant="outline"
                size="sm"
                className="h-8"
                onClick={refetch}
                disabled={loading}
              >
                <RefreshCwIcon
                  className={cn("size-3.5", loading && "animate-spin")}
                />
                {t.common.refresh}
              </Button>
              <Button asChild size="sm" variant="secondary" className="h-8">
                <Link
                  to="/chat"
                  search={{
                    q: `${focusSymbol} m15: forex_session includeSilverBullet`,
                  }}
                >
                  <MessageSquareIcon className="size-3.5" />
                  <span className="hidden sm:inline">{t.common.chat} OHLC</span>
                </Link>
              </Button>
            </>
          }
        />
      ) : null}

      {closedReason ? (
        <div className="rounded-2xl border border-warn/30 bg-warn/10 px-4 py-3">
          <div className="flex items-center gap-2">
            <AlertTriangleIcon className="size-4 shrink-0 text-warn" />
            <span className="text-sm font-medium text-warn">
              {closedReason}
            </span>
            <Badge
              variant="outline"
              className="ml-auto shrink-0 border-warn/40 text-[10px] text-warn"
            >
              {focusSymbol} · {t.sessions.marketClosed}
            </Badge>
          </div>
        </div>
      ) : null}

      {error ? (
        <EmptyState title={t.sessions.error} description={localizeError(error, locale)} />
      ) : loading && !data ? (
        <DeskLoadingState
          pattern="radar"
          label={t.sessions.loading}
          className="min-h-48"
        />
      ) : (
        <div className="flex flex-col lg:flex-1 lg:min-h-0 gap-2.5">
          <SessionHero
            sectionMode={sectionMode}
            onSectionModeChange={setSectionMode}
            weekCells={weekCells}
          />

          {sectionMode === "radar" && (
            <div className="grid grid-cols-1 gap-2.5 lg:grid-cols-[minmax(0,1.38fr)_minmax(340px,1fr)] lg:flex-1 lg:min-h-0">
              {/* LEFT STAGE: 24h Liquidity Curve + UTC Day Map + Silver Bullet Dock */}
              <div className="flex flex-col gap-2.5 lg:min-h-0">
                <DeskCard
                  flush
                  className="lg:flex-1 lg:min-h-0"
                  bodyClassName="lg:flex-1 lg:min-h-0 flex flex-col justify-between px-3 py-2.5 sm:px-4 sm:py-3"
                  title={t.sessions.dayMapTitle}
                  action={<SessionTimelineLegend className="hidden sm:flex" />}
                >
                  <SessionTimeline minuteOfDay={minuteOfDay} showLegend={false} />
                  <div className="mt-2 border-t border-border/40 pt-2 sm:hidden">
                    <SessionTimelineLegend />
                  </div>
                </DeskCard>

                <DeskCard
                  flush
                  title={t.sessions.silverBulletCard}
                  className="shrink-0"
                  bodyClassName="px-3 py-2.5 sm:px-3.5 sm:py-2.5"
                >
                  <SilverBulletDock
                    windows={SILVER_BULLET_WINDOWS}
                    at={now ?? Date.now()}
                  />
                </DeskCard>
              </div>

              {/* RIGHT STAGE: Unified Live Windows Inspector */}
              <DeskCard
                flush
                title={isVi ? "Khung giờ giao dịch" : "Trading Windows"}
                className="lg:min-h-0"
                bodyClassName="lg:flex-1 lg:min-h-0 lg:overflow-y-auto p-0 sm:p-0 scrollbar-thin"
                action={
                  <div className="inline-flex rounded-lg border border-border/60 bg-background/80 p-0.5">
                    {(
                      [
                        { id: "all", vi: "Tất cả", en: "All" },
                        { id: "sessions", vi: "Phiên (4)", en: "Sessions (4)" },
                        { id: "killzones", vi: "Killzone (6)", en: "KZ (6)" },
                      ] as const
                    ).map((tabItem) => {
                      const active = windowTab === tabItem.id;
                      return (
                        <button
                          key={tabItem.id}
                          type="button"
                          onClick={() => setWindowTab(tabItem.id)}
                          className={cn(
                            "rounded-md px-2 py-0.5 text-[10.5px] font-semibold transition-colors cursor-pointer touch-manipulation whitespace-nowrap",
                            active
                              ? "bg-primary/15 text-primary font-bold"
                              : "text-muted-foreground hover:text-foreground",
                          )}
                        >
                          {isVi ? tabItem.vi : tabItem.en}
                        </button>
                      );
                    })}
                  </div>
                }
              >
                {windowTab !== "killzones" ? (
                  <div>
                    {windowTab === "all" ? (
                      <div className="border-b border-border/50 bg-muted/20 px-3 py-1 text-[10px] font-bold tracking-wider text-muted-foreground uppercase">
                        {t.sessions.sessionsCard}
                      </div>
                    ) : null}
                    <SessionWindowList
                      windows={FOREX_SESSIONS}
                      minuteOfDay={minuteOfDay}
                      accent="emerald"
                    />
                  </div>
                ) : null}

                {windowTab !== "sessions" ? (
                  <div className={cn(windowTab === "all" && "border-t border-border/70")}>
                    {windowTab === "all" ? (
                      <div className="border-b border-border/50 bg-muted/20 px-3 py-1 text-[10px] font-bold tracking-wider text-muted-foreground uppercase">
                        {t.sessions.killzonesCard}
                      </div>
                    ) : null}
                    <SessionWindowList
                      windows={ICT_KILLZONES}
                      minuteOfDay={minuteOfDay}
                      accent="amber"
                    />
                  </div>
                ) : null}
              </DeskCard>
            </div>
          )}

          {sectionMode === "schedule" && (
            <MarketScheduleChart
              initialSymbol={focusSymbol}
              onSymbolChange={setFocusSymbol}
              className="lg:flex-1 lg:min-h-0"
            />
          )}
        </div>
      )}
    </div>
  );
}
