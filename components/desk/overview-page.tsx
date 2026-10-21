"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  CandlestickChartIcon,
  MessageSquareIcon,
  RefreshCwIcon,
} from "lucide-react";

import { DeskLoadingState } from "@/components/ui/dot-matrix-loader";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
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
import { useI18n, localizeError } from "@/lib/i18n";

import { CurrencyStrengthMatrix } from "./currency-strength-matrix";
import { DeskCard } from "./desk-card";
import { EmptyState } from "./empty-state";
import { MarketBoard } from "./market-board";
import { MarketTickerMarquee } from "./market-ticker-marquee";
import { OverviewCalendarList } from "./overview-calendar-list";
import { OverviewHero } from "./overview-hero";
import { OverviewKpiStrip } from "./overview-kpi-strip";
import { PageHeader } from "./page-header";
import { SessionPulseBar } from "./session-pulse-bar";

type AnalyzePref = { symbol: string; timeframe: string };

/**
 * Overview Command Desk Page with KPI Strip & Lego Grid.
 */
export function OverviewPage() {
  const { t, locale } = useI18n();
  const wl = useDeskFetch<WatchlistResponse>("/api/desk/watchlist?timeframe=h1");
  const sess = useDeskFetch<DeskSessionResponse>("/api/desk/session");
  const cal = useDeskFetch<DeskCalendarResponse>(
    "/api/desk/calendar?scope=next_24h&limit=6",
  );
  const [focusSymbol, setFocusSymbol] = useState<string>(DEFAULT_FOCUS_SYMBOL);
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

  const refreshAll = useCallback(() => {
    wl.refetch();
    sess.refetch();
    cal.refetch();
  }, [wl, sess, cal]);

  const handleSelectSymbol = useCallback((sym: string) => {
    setFocusSymbol(sym);
  }, []);

  const loading = wl.loading || sess.loading || cal.loading;
  const pinHref = `/?symbol=${pinned.symbol}&tf=${pinned.timeframe}`;
  const focusChat = `${focusSymbol} h1: overview + levels + session`;

  const focus = useMemo(() => {
    const items = wl.data?.items;
    if (!items?.length) return null;
    return (
      items.find((i) => i.symbol === focusSymbol && !i.error) ??
      items.find((i) => i.symbol === DEFAULT_FOCUS_SYMBOL && !i.error) ??
      items.find((i) => !i.error) ??
      null
    );
  }, [wl.data, focusSymbol]);

  return (
    <div className="flex flex-col space-y-2">
      {/* Header */}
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
              className="h-8 border-border/60 bg-transparent hover:bg-accent/40"
            >
              <RefreshCwIcon
                className={cn("size-3.5", loading && "animate-spin")}
                aria-hidden
              />
              <span className="hidden sm:inline">{t.common.refresh}</span>
            </Button>
            <Button
              asChild
              size="sm"
              variant="secondary"
              className="h-8 bg-primary-soft text-primary hover:bg-primary/25"
            >
              <Link to="/" search={{ symbol: pinned.symbol, tf: pinned.timeframe }}>
                <CandlestickChartIcon className="size-3.5" />
                <span className="font-mono text-[12px] font-semibold">
                  {pinned.symbol} {pinned.timeframe.toUpperCase()}
                </span>
              </Link>
            </Button>
            <Button asChild size="sm" className="h-8">
              <Link to="/chat" search={{ q: focusChat }}>
                <MessageSquareIcon className="size-3.5" />
                {t.common.chat}
              </Link>
            </Button>
          </>
        }
      />

      {/* Top Quick KPI Strip */}
      <OverviewKpiStrip
        session={sess.data}
        calendar={cal.data}
        watchlist={wl.data}
      />

      {/* Live Market Ticker Marquee */}
      {wl.data?.items && wl.data.items.length > 0 && (
        <MarketTickerMarquee items={wl.data.items} />
      )}

      {/* Main Grid */}
      {loading && !wl.data && !sess.data ? (
        <DeskLoadingState
          pattern="scan"
          label={t.overview.loading}
          className="min-h-40 py-8"
        />
      ) : (
        <div className="grid grid-cols-1 gap-2 xl:grid-cols-12 xl:gap-2.5">
          {/* Row 1 — Hero Focus Tile + Live Session Pulse */}
          <OverviewHero
            focus={focus}
            session={sess.data}
            watchlistItems={wl.data?.items}
            onSelectSymbol={handleSelectSymbol}
            className="xl:col-span-7 xl:min-h-[260px]"
          />
          <SessionPulseBar
            data={sess.data}
            error={sess.error}
            className="xl:col-span-5 xl:min-h-[260px]"
          />

          {/* Row 2 — Currency Strength Matrix */}
          <CurrencyStrengthMatrix
            items={wl.data?.items}
            className="xl:col-span-12"
          />

          {/* Row 3 — Market Board + Calendar Timeline */}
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
                <Link to="/" search={{ tab: "watchlist" }}>{t.common.fullList}</Link>
              </Button>
            }
            className="xl:col-span-7 xl:min-h-[340px]"
            bodyClassName="pt-0 pb-1"
          >
            {wl.error ? (
              <EmptyState
                title={t.overview.watchlistUnavailable}
                description={localizeError(wl.error, locale)}
                chatQuery={
                  locale === "vi"
                    ? `Phân tích ${DEFAULT_FOCUS_SYMBOL} h1 overview`
                    : `Analyze ${DEFAULT_FOCUS_SYMBOL} h1 overview`
                }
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
            className="xl:col-span-5 xl:min-h-[340px]"
          />
        </div>
      )}

      <p className="pt-1 text-center text-[10px] tracking-wide text-muted-foreground/50">
        {t.common.educational}
      </p>
    </div>
  );
}
