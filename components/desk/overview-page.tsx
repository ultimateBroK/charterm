"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  CandlestickChartIcon,
  MessageSquareIcon,
  RefreshCwIcon,
} from "lucide-react";

import { CalendarPanel } from "@/components/forex/calendar-panel";
import { DeskLoadingState } from "@/components/loaders/dot-matrix";
import { Button } from "@/components/ui/button";
import { useDeskFetch } from "@/hooks/use-desk-fetch";
import type {
  DeskCalendarResponse,
  DeskSessionResponse,
  WatchlistResponse,
} from "@/lib/desk";
import {
  DEFAULT_ANALYZE_SYMBOL,
  DEFAULT_ANALYZE_TF,
  DEFAULT_FOCUS_SYMBOL,
} from "@/lib/desk/defaults";
import { fill, useI18n } from "@/lib/i18n";

import { DeskCard } from "./desk-card";
import { EmptyState } from "./empty-state";
import { KpiStrip } from "./kpi-strip";
import { PageHeader } from "./page-header";
import { SessionClock } from "./session-clock";
import { WatchlistTable } from "./watchlist-table";

type AnalyzePref = { symbol: string; timeframe: string };

export function OverviewPage() {
  const { t } = useI18n();
  const wl = useDeskFetch<WatchlistResponse>("/api/desk/watchlist?timeframe=h1");
  const sess = useDeskFetch<DeskSessionResponse>("/api/desk/session");
  const cal = useDeskFetch<DeskCalendarResponse>(
    "/api/desk/calendar?scope=next_24h&limit=6",
  );
  const [pinned, setPinned] = useState<AnalyzePref>({
    symbol: DEFAULT_ANALYZE_SYMBOL,
    timeframe: DEFAULT_ANALYZE_TF,
  });

  useEffect(() => {
    try {
      const raw = localStorage.getItem("desk:analyze");
      if (raw) {
        const p = JSON.parse(raw) as AnalyzePref;
        if (p.symbol) setPinned(p);
      }
    } catch {
      /* ignore */
    }
  }, []);

  const refreshAll = () => {
    wl.refetch();
    sess.refetch();
    cal.refetch();
  };

  const loading = wl.loading || sess.loading || cal.loading;
  const pinHref = `/analyze?symbol=${pinned.symbol}&tf=${pinned.timeframe}`;
  const focusChat = `${DEFAULT_FOCUS_SYMBOL} h1: overview + levels + session`;

  return (
    <div className="pb-1">
      <PageHeader
        title={t.overview.title}
        description={`${DEFAULT_FOCUS_SYMBOL} · ${t.overview.description}`}
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              onClick={refreshAll}
              disabled={loading}
              className="h-8 border-white/10 bg-transparent"
            >
              <RefreshCwIcon
                className={`size-3.5 ${loading ? "animate-spin" : ""}`}
              />
              <span className="hidden sm:inline">{t.common.refresh}</span>
            </Button>
            <Button
              asChild
              size="sm"
              variant="secondary"
              className="h-8 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25"
            >
              <Link href={pinHref}>
                <CandlestickChartIcon className="size-3.5" />
                <span className="font-mono text-[12px]">
                  {pinned.symbol} {pinned.timeframe.toUpperCase()}
                </span>
              </Link>
            </Button>
            <Button asChild size="sm" className="h-8">
              <Link href={`/chat?q=${encodeURIComponent(focusChat)}`}>
                <MessageSquareIcon className="size-3.5" />
                {t.common.chat}
              </Link>
            </Button>
          </>
        }
      />

      {loading && !wl.data ? (
        <DeskLoadingState
          pattern="scan"
          label={t.overview.loading}
          className="min-h-20 py-5"
        />
      ) : (
        <KpiStrip
          watchlist={wl.data}
          session={sess.data}
          calendar={cal.data}
        />
      )}

      <div className="mt-3 grid gap-2.5 sm:mt-3.5 lg:grid-cols-12 lg:gap-3">
        <DeskCard
          flush
          title={t.overview.watchlistTitle}
          description={`${t.overview.watchlistDesc} · ${DEFAULT_FOCUS_SYMBOL}`}
          action={
            <Button
              asChild
              variant="ghost"
              size="sm"
              className="h-7 text-[11px] text-muted-foreground hover:text-emerald-300"
            >
              <Link href="/watchlist">{t.common.fullList}</Link>
            </Button>
          }
          className="lg:col-span-7"
          bodyClassName="pt-1"
        >
          {wl.error ? (
            <EmptyState
              title={t.overview.watchlistUnavailable}
              description={wl.error}
              chatQuery={`Phân tích ${DEFAULT_FOCUS_SYMBOL} h1 overview`}
            />
          ) : wl.loading && !wl.data ? (
            <DeskLoadingState
              pattern="scan"
              label={t.overview.loadingWatchlist}
              className="min-h-32 border-0 bg-transparent py-5"
            />
          ) : wl.data ? (
            <WatchlistTable items={wl.data.items} compact />
          ) : null}
        </DeskCard>

        <div className="flex flex-col gap-2.5 lg:col-span-5 lg:gap-3">
          <DeskCard
            flush
            title={t.overview.sessionsTitle}
            description={t.overview.sessionsDesc}
            action={
              <Button
                asChild
                variant="ghost"
                size="sm"
                className="h-7 text-[11px] text-muted-foreground hover:text-emerald-300"
              >
                <Link href="/sessions">{t.common.details}</Link>
              </Button>
            }
          >
            {sess.error ? (
              <p className="text-xs text-destructive">{sess.error}</p>
            ) : sess.loading && !sess.data ? (
              <DeskLoadingState
                pattern="radar"
                label={t.overview.loadingSession}
                className="min-h-24 border-0 bg-transparent py-3"
                size={28}
              />
            ) : sess.data ? (
              <SessionClock data={sess.data} compact />
            ) : null}
          </DeskCard>

          <DeskCard
            flush
            title={t.overview.calendarTitle}
            description={
              cal.data
                ? fill(t.overview.highImpactCount, {
                    n: cal.data.highImpactCount,
                  })
                : t.overview.calendarUpcoming
            }
            action={
              <Button
                asChild
                variant="ghost"
                size="sm"
                className="h-7 text-[11px] text-muted-foreground hover:text-emerald-300"
              >
                <Link href="/calendar">{t.common.all}</Link>
              </Button>
            }
            bodyClassName="pt-1"
          >
            {cal.error ? (
              <EmptyState
                title={t.overview.calendarUnavailable}
                description={cal.error}
                chatQuery="economic_calendar scope=next_24h"
              />
            ) : cal.loading && !cal.data ? (
              <DeskLoadingState
                pattern="loading"
                label={t.overview.loadingCalendar}
                className="min-h-28 border-0 bg-transparent py-3"
                size={28}
              />
            ) : cal.data ? (
              <CalendarPanel
                variant="compact"
                dense
                hideHeader
                events={cal.data.events.slice(0, 5)}
                highImpactCount={cal.data.highImpactCount}
              />
            ) : null}
          </DeskCard>
        </div>
      </div>

      <p className="mt-5 text-center text-[10px] tracking-wide text-muted-foreground/70">
        {t.common.educational}
      </p>
    </div>
  );
}
