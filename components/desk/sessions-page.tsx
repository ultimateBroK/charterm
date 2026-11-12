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
import { SessionTimeline } from "./session-timeline";
import {
  SessionWindowList,
  SilverBulletList,
} from "./session-window-list";
import { MarketScheduleChart } from "@/components/charts/market-schedule-chart";
import { DayGrid, type DayLevel } from "@/components/panelui/day-grid";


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
  const [sectionMode, setSectionMode] = useState<"radar" | "schedule" | "all">("radar");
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
        level: (closed ? 1 : 4) as DayLevel,
        label: closed ? `${label} · ${closed}` : `${label} · ${isVi ? "mở cửa" : "open"}`,
      };
    });
  }, [now, locale, focusSymbol, isVi]);

  const closedReason = now != null ? marketClosedReason(new Date(now), locale, focusSymbol) : null;

  return (
    <div className="flex flex-col space-y-2">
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
        <div className="space-y-2.5">
          <SessionHero />

          {/* High-Density Viewport Switcher: Keep 24h Radar & Killzones Above-the-Fold */}
          <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl glass-surface border border-border/40">
            <div className="flex items-center gap-1 overflow-x-auto scrollbar-none">
              {(
                [
                  {
                    id: "radar",
                    labelVi: "Bản Đồ 24h & ICT Killzones",
                    labelEn: "24h Map & ICT Killzones",
                  },
                  {
                    id: "schedule",
                    labelVi: "Lịch Giao Dịch 7 Ngày & Nghỉ Lễ",
                    labelEn: "7-Day Schedule & Holidays",
                  },
                  {
                    id: "all",
                    labelVi: "Hiện Tất Cả",
                    labelEn: "Show All",
                  },
                ] as const
              ).map((item) => {
                const active = sectionMode === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSectionMode(item.id)}
                    className={cn(
                      "px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap border",
                      active
                        ? "bg-primary/15 text-primary border-primary/45 font-bold shadow-2xs"
                        : "border-transparent text-muted-foreground hover:text-foreground hover:bg-muted/40"
                    )}
                  >
                    {isVi ? item.labelVi : item.labelEn}
                  </button>
                );
              })}
            </div>

            <span className="hidden sm:inline text-[11px] font-mono text-muted-foreground shrink-0">
              {t.sessions.footerNote}
            </span>
          </div>

          {weekCells.length === 7 ? (
            <DeskCard
              title={isVi ? "Tuần giao dịch" : "Trading week"}
              description={
                isVi
                  ? `Ngày mở cửa của ${focusSymbol}, thứ Hai đến Chủ nhật (UTC).`
                  : `${focusSymbol} open days, Monday through Sunday (UTC).`
              }
            >
              <div className="mx-auto w-full max-w-sm">
                <DayGrid
                  cells={weekCells}
                  columns={7}
                  color={weekCells.some((cell) => cell.level === 1) ? "warning" : "success"}
                  lens={false}
                  label={isVi ? "Tuần giao dịch" : "Trading week"}
                  summary={(counts) => {
                    const open = weekCells.filter((cell) => cell.level === 4).length;
                    return isVi
                      ? `Tuần giao dịch: ${open} ngày mở cửa trên ${counts.total}.`
                      : `Trading week: ${open} open days of ${counts.total}.`;
                  }}
                />
                <div className="mt-1 grid grid-cols-7 gap-1 text-center text-[10px] font-medium text-muted-foreground">
                  {(isVi
                    ? ["T2", "T3", "T4", "T5", "T6", "T7", "CN"]
                    : ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
                  ).map((day) => (
                    <span key={day}>{day}</span>
                  ))}
                </div>
              </div>
            </DeskCard>
          ) : null}

          {(sectionMode === "radar" || sectionMode === "all") && (
            <>
              <DeskCard
                flush
                title={t.sessions.dayMapTitle}
                description={t.sessions.dayMapDesc}
              >
                <SessionTimeline minuteOfDay={minuteOfDay} />
              </DeskCard>

              <div className="grid gap-2.5 lg:grid-cols-3">
                <DeskCard
                  flush
                  title={t.sessions.sessionsCard}
                  description={t.sessions.sessionsCardDesc}
                >
                  <SessionWindowList
                    windows={FOREX_SESSIONS}
                    minuteOfDay={minuteOfDay}
                    accent="emerald"
                  />
                </DeskCard>

                <DeskCard
                  flush
                  title={t.sessions.killzonesCard}
                  description={t.sessions.killzonesCardDesc}
                >
                  <SessionWindowList
                    windows={ICT_KILLZONES}
                    minuteOfDay={minuteOfDay}
                    accent="amber"
                  />
                </DeskCard>

                <DeskCard
                  flush
                  title={t.sessions.silverBulletCard}
                  description={t.sessions.silverBulletDesc}
                >
                  <SilverBulletList
                    windows={SILVER_BULLET_WINDOWS}
                    at={now ?? Date.now()}
                  />
                </DeskCard>
              </div>
            </>
          )}

          {(sectionMode === "schedule" || sectionMode === "all") && (
            <MarketScheduleChart
              initialSymbol={focusSymbol}
              onSymbolChange={setFocusSymbol}
            />
          )}
        </div>
      )}
    </div>
  );
}
