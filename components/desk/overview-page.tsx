"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  CandlestickChartIcon,
  MessageSquareIcon,
  RefreshCwIcon,
} from "lucide-react";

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
import { useI18n } from "@/lib/i18n";

import { DeskCard } from "./desk-card";
import { EmptyState } from "./empty-state";
import { MarketBoard } from "./market-board";
import { OverviewCalendarList } from "./overview-calendar-list";
import { OverviewHero } from "./overview-hero";
import { PageHeader } from "./page-header";
import { SessionPulseBar } from "./session-pulse-bar";

type AnalyzePref = { symbol: string; timeframe: string };

/**
 * Overview as a 2×2 lego grid — equal tiles, no orphan stacks.
 *
 *  ┌──────────── focus ────────────┬── session ──┐
 *  ├──────────── market ───────────┼── calendar ─┤
 *  └───────────────────────────────┴─────────────┘
 */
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

  const focus = useMemo(() => {
    const items = wl.data?.items;
    if (!items?.length) return null;
    return (
      items.find((i) => i.symbol === DEFAULT_FOCUS_SYMBOL && !i.error) ??
      items.find((i) => !i.error) ??
      null
    );
  }, [wl.data]);

  return (
    <div className="flex flex-col space-y-2">
      <PageHeader
        title={t.overview.title}
        description={t.overview.description}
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
              className="h-8 bg-primary-soft text-primary hover:bg-primary/25"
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

      {loading && !wl.data && !sess.data ? (
        <DeskLoadingState
          pattern="scan"
          label={t.overview.loading}
          className="min-h-40 py-8"
        />
      ) : (
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-12 lg:gap-3">
          {/* Row 1 — equal height tiles */}
          <OverviewHero
            focus={focus}
            session={sess.data}
            className="lg:col-span-7 lg:min-h-[280px]"
          />
          <SessionPulseBar
            data={sess.data}
            error={sess.error}
            className="lg:col-span-5 lg:min-h-[280px]"
          />

          {/* Row 2 — market + calendar, same card language */}
          <DeskCard
            flush
            title={t.overview.watchlistTitle}
            description={t.overview.marketBoardDesc}
            action={
              <Button
                asChild
                variant="ghost"
                size="sm"
                className="h-7 text-[11px] text-muted-foreground hover:text-primary"
              >
                <Link href="/watchlist">{t.common.fullList}</Link>
              </Button>
            }
            className="lg:col-span-7 lg:min-h-[320px]"
            bodyClassName="pt-0 pb-1"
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
                className="min-h-28 border-0 bg-transparent py-4"
              />
            ) : wl.data ? (
              <MarketBoard items={wl.data.items} />
            ) : null}
          </DeskCard>

          <OverviewCalendarList
            data={cal.data}
            error={cal.error}
            className="lg:col-span-5 lg:min-h-[320px]"
          />
        </div>
      )}

      <p className="pt-0.5 text-center text-[10px] tracking-wide text-muted-foreground/50">
        {t.common.educational}
      </p>
    </div>
  );
}
