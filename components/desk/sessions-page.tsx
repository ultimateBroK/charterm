"use client";

import { useEffect, useState } from "react";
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


export function SessionsPage({
  showHeader = false,
  refreshKey,
}: {
  showHeader?: boolean;
  refreshKey?: number;
} = {}) {
  const { t, locale } = useI18n();
  const [focusSymbol, setFocusSymbol] = useState<string>(DEFAULT_FOCUS_SYMBOL);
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
        <div className="space-y-3">
          <SessionHero />

          <MarketScheduleChart
            initialSymbol={focusSymbol}
            onSymbolChange={setFocusSymbol}
          />
          <DeskCard
            flush
            title={t.sessions.dayMapTitle}
            description={t.sessions.dayMapDesc}
          >
            <SessionTimeline minuteOfDay={minuteOfDay} />
          </DeskCard>

          <div className="grid gap-3 lg:grid-cols-3">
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

          <p className="pt-0.5 text-center text-[10px] text-muted-foreground">
            {t.sessions.footerNote}
          </p>
        </div>
      )}
    </div>
  );
}
