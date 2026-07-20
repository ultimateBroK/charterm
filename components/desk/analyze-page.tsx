"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  LayoutGridIcon,
  LineChartIcon,
  MessageSquareIcon,
  RefreshCwIcon,
  WaypointsIcon,
} from "lucide-react";
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "@/components/ui/resizable";

import { CandlestickChart } from "@/components/charts/candlestick-chart";
import { ForexSnapshot } from "@/components/forex/forex-snapshot";
import { SmcPanel } from "@/components/forex/smc-panel";
import { DeskLoadingState } from "@/components/loaders/dot-matrix";
import { Button } from "@/components/ui/button";
import { useDeskFetch } from "@/hooks/use-desk-fetch";
import type { DeskSeriesResponse } from "@/lib/desk";
import {
  DEFAULT_ANALYZE_SYMBOL,
  DEFAULT_ANALYZE_TF,
} from "@/lib/desk/defaults";
import type { DeskSmcResponse } from "@/lib/desk/smc";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

import { DeskCard } from "./desk-card";
import { EmptyState } from "./empty-state";
import { PageHeader } from "./page-header";
import { PairPicker } from "./pair-picker";

const PREF_KEY = "desk:analyze";

type ViewTab = "chart" | "smc" | "split";

export function AnalyzePage() {
  const { t } = useI18n();
  const searchParams = useSearchParams();
  const router = useRouter();
  const [symbol, setSymbol] = useState(
    searchParams.get("symbol")?.toUpperCase() || DEFAULT_ANALYZE_SYMBOL,
  );
  const [timeframe, setTimeframe] = useState(
    searchParams.get("tf")?.toLowerCase() || DEFAULT_ANALYZE_TF,
  );
  const [tab, setTab] = useState<ViewTab>("split");

  useEffect(() => {
    const qs = searchParams.get("symbol");
    const tf = searchParams.get("tf");
    if (qs) setSymbol(qs.toUpperCase());
    if (tf) setTimeframe(tf.toLowerCase());
  }, [searchParams]);

  useEffect(() => {
    try {
      localStorage.setItem(PREF_KEY, JSON.stringify({ symbol, timeframe }));
    } catch {
      /* ignore */
    }
  }, [symbol, timeframe]);

  const syncUrl = useCallback(
    (s: string, tf: string) => {
      const params = new URLSearchParams();
      params.set("symbol", s);
      params.set("tf", tf);
      router.replace(`/analyze?${params.toString()}`, { scroll: false });
    },
    [router],
  );

  const seriesUrl = `/api/desk/series?symbol=${encodeURIComponent(symbol)}&timeframe=${encodeURIComponent(timeframe)}`;
  const smcUrl = `/api/desk/smc?symbol=${encodeURIComponent(symbol)}&timeframe=${encodeURIComponent(timeframe)}`;

  const series = useDeskFetch<DeskSeriesResponse>(seriesUrl);
  const smc = useDeskFetch<DeskSmcResponse>(
    tab === "chart" ? null : smcUrl,
  );

  const refetch = () => {
    series.refetch();
    if (tab !== "chart") smc.refetch();
  };

  const loading = series.loading || (tab !== "chart" && smc.loading);
  const chatQ = `${symbol} ${timeframe}: phân tích ICT/SMC full — levels, liquidity, premium/discount, multi-TF.`;

  const viewTabs: Array<{
    id: ViewTab;
    label: string;
    icon: typeof LineChartIcon;
  }> = [
    { id: "chart", label: t.analyze.tabChart, icon: LineChartIcon },
    { id: "smc", label: t.analyze.tabSmc, icon: WaypointsIcon },
    { id: "split", label: t.analyze.tabSplit, icon: LayoutGridIcon },
  ];

  const chartMeta = series.data
    ? {
        title: `${series.data.symbol} · ${series.data.timeframe.toUpperCase()}`,
        description: series.data.candle.description,
      }
    : null;

  const chartBlock = series.data ? (
    <DeskCard
      title={chartMeta?.title}
      description={chartMeta?.description}
      flush
      className="h-full min-h-0"
      bodyClassName="pt-1.5 sm:pt-2"
    >
      <CandlestickChart
        id={series.data.candle.id}
        data={series.data.candle.data}
        height={tab === "chart" ? 360 : 300}
        variant="bare"
        className="max-w-full"
      />
    </DeskCard>
  ) : null;

  const smcDesc = smc.data?.mtf
    ? `HTF ${smc.data.mtf.htfTimeframe.toUpperCase()} ${smc.data.mtf.htfBias} · LTF ${smc.data.mtf.ltfBias} · ${smc.data.mtf.confluence}`
    : smc.data?.modelBrief
      ? smc.data.modelBrief.slice(0, 72)
      : undefined;

  const smcBlock = smc.data ? (
    <DeskCard
      title={t.analyze.smcTitle}
      description={smcDesc}
      flush
      className="h-full min-h-0"
      bodyClassName="overflow-y-auto max-h-[min(70vh,560px)] lg:max-h-none"
    >
      <SmcPanel
        symbol={smc.data.symbol}
        timeframe={smc.data.timeframe}
        last={smc.data.last}
        decimals={smc.data.decimals}
        structure={smc.data.structure}
        fvg={smc.data.fvg}
        orderBlocks={smc.data.orderBlocks}
        liquidity={smc.data.liquidity}
        premiumDiscount={smc.data.premiumDiscount}
        mtf={smc.data.mtf}
        nearestLevels={smc.data.nearestLevels}
        embedded
        className="max-w-none border-0 bg-transparent p-0 shadow-none"
      />
    </DeskCard>
  ) : smc.error ? (
    <EmptyState
      title={t.analyze.smcUnavailable}
      description={smc.error}
      chatQuery={chatQ}
    />
  ) : (
    <DeskLoadingState
      pattern="stream"
      label={t.analyze.loadingSmc}
      className="min-h-48"
    />
  );

  return (
    <div className="flex min-h-0 flex-col">
      <PageHeader
        title={t.analyze.title}
        description={t.analyze.description}
        actions={
          <>
            <PairPicker
              symbol={symbol}
              timeframe={timeframe}
              onSymbolChange={(s) => {
                setSymbol(s);
                syncUrl(s, timeframe);
              }}
              onTimeframeChange={(tf) => {
                setTimeframe(tf);
                syncUrl(symbol, tf);
              }}
            />

            <div
              className="flex rounded-lg border border-border/50 bg-background/40 p-0.5 dark:border-white/[0.08] dark:bg-black/30"
              role="tablist"
              aria-label={t.analyze.layoutAria}
            >
              {viewTabs.map((tabItem) => {
                const Icon = tabItem.icon;
                const active = tab === tabItem.id;
                return (
                  <button
                    key={tabItem.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setTab(tabItem.id)}
                    className={cn(
                      "inline-flex items-center gap-1 rounded-md px-2 py-1.5 text-[11px] font-medium capitalize touch-manipulation transition-colors sm:px-2.5",
                      active
                        ? "bg-emerald-500/15 text-emerald-300 shadow-sm"
                        : "text-muted-foreground hover:text-foreground/80",
                    )}
                  >
                    <Icon className="size-3 opacity-80" />
                    <span className="hidden sm:inline">{tabItem.label}</span>
                  </button>
                );
              })}
            </div>

            <Button
              variant="outline"
              size="sm"
              onClick={refetch}
              disabled={loading}
              className="h-8 border-border/50 dark:border-white/10"
            >
              <RefreshCwIcon
                className={cn("size-3.5", loading && "animate-spin")}
              />
              <span className="hidden sm:inline">{t.common.refresh}</span>
            </Button>
            <Button
              asChild
              size="sm"
              variant="secondary"
              className="h-8 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25"
            >
              <Link href={`/chat?q=${encodeURIComponent(chatQ)}`}>
                <MessageSquareIcon className="size-3.5" />
                <span className="hidden sm:inline">{t.common.askChat}</span>
              </Link>
            </Button>
          </>
        }
      />

      {series.error ? (
        <EmptyState
          title={t.analyze.seriesUnavailable}
          description={series.error}
          chatQuery={chatQ}
        />
      ) : series.loading && !series.data ? (
        <DeskLoadingState
          pattern="loading"
          label={t.analyze.loadingSeries}
          className="min-h-64"
        />
      ) : series.data ? (
        <div className="flex min-h-0 flex-col gap-3 sm:gap-3.5">
          <ForexSnapshot
            variant="desk"
            symbol={series.data.snapshot.symbol}
            label={series.data.snapshot.label}
            timeframe={series.data.snapshot.timeframe}
            from={series.data.snapshot.from}
            to={series.data.snapshot.to}
            bars={series.data.snapshot.bars}
            last={series.data.snapshot.last}
            changePct={series.data.snapshot.changePct}
            rangePct={series.data.snapshot.rangePct}
            volatilityPct={series.data.snapshot.volatilityPct}
            sma={series.data.snapshot.sma}
            trend={series.data.snapshot.trend}
            decimals={series.data.snapshot.decimals}
            cached={series.data.snapshot.cached}
          />

          <div className="space-y-3 lg:hidden">
            {tab === "chart" ? chartBlock : null}
            {tab === "smc" ? smcBlock : null}
            {tab === "split" ? (
              <>
                {chartBlock}
                {smcBlock}
              </>
            ) : null}
          </div>

          <div className="hidden min-h-[min(62vh,520px)] lg:block lg:flex-1">
            {tab === "chart" ? (
              chartBlock
            ) : tab === "smc" ? (
              smcBlock
            ) : (
              <ResizablePanelGroup
                orientation="horizontal"
                className="min-h-[min(62vh,520px)] gap-0"
              >
                <ResizablePanel defaultSize={60} minSize={38}>
                  <div className="h-full min-h-0 overflow-auto pr-1.5">
                    {chartBlock}
                  </div>
                </ResizablePanel>
                <ResizableHandle
                  withHandle
                  className="bg-border/40 dark:bg-white/[0.06]"
                />
                <ResizablePanel defaultSize={40} minSize={28}>
                  <div className="h-full min-h-0 overflow-auto pl-1.5">
                    {smcBlock}
                  </div>
                </ResizablePanel>
              </ResizablePanelGroup>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
