"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  MessageSquareIcon,
  RefreshCwIcon,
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
import { cn } from "@/lib/utils";

import { DeskCard } from "./desk-card";
import { EmptyState } from "./empty-state";
import { PageHeader } from "./page-header";
import { PairPicker } from "./pair-picker";

const PREF_KEY = "desk:analyze";

export function AnalyzePage() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const [symbol, setSymbol] = useState(
    searchParams.get("symbol")?.toUpperCase() || DEFAULT_ANALYZE_SYMBOL,
  );
  const [timeframe, setTimeframe] = useState(
    searchParams.get("tf")?.toLowerCase() || DEFAULT_ANALYZE_TF,
  );
  const [tab, setTab] = useState<"chart" | "smc" | "split">("split");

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

  const chartBlock = series.data ? (
    <DeskCard
      title={`${series.data.symbol} · ${series.data.timeframe.toUpperCase()}`}
      description={series.data.candle.description}
      bodyClassName="pt-2 overflow-x-auto"
      className="h-full min-h-0"
    >
      <CandlestickChart
        id={series.data.candle.id}
        data={series.data.candle.data}
        title={series.data.candle.title}
        description={series.data.candle.description}
        height={280}
        className="max-w-full"
      />
    </DeskCard>
  ) : null;

  const smcBlock = smc.data ? (
    <DeskCard
      title="SMC / ICT"
      description={smc.data.mtf?.narrative ?? smc.data.modelBrief.slice(0, 80)}
      className="h-full min-h-0"
      bodyClassName="overflow-y-auto max-h-[70vh] lg:max-h-none"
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
        className="max-w-none border-0 bg-transparent p-0 shadow-none"
      />
    </DeskCard>
  ) : smc.error ? (
    <EmptyState title="SMC unavailable" description={smc.error} chatQuery={chatQ} />
  ) : (
    <DeskLoadingState
      pattern="stream"
      label="Loading SMC…"
      className="min-h-48"
    />
  );

  return (
    <div className="flex min-h-0 flex-col">
      <PageHeader
        title="Analyze"
        description="Chart + SMC side-by-side on desktop · tabs on mobile."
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
            <div className="flex rounded-lg border border-border/60 p-0.5">
              {(["chart", "smc", "split"] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTab(t)}
                  className={cn(
                    "rounded-md px-2.5 py-1.5 text-xs font-medium capitalize touch-manipulation",
                    tab === t
                      ? "bg-emerald-500/15 text-emerald-300"
                      : "text-muted-foreground",
                  )}
                >
                  {t}
                </button>
              ))}
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={refetch}
              disabled={loading}
            >
              <RefreshCwIcon
                className={`size-3.5 ${loading ? "animate-spin" : ""}`}
              />
              <span className="hidden sm:inline">Refresh</span>
            </Button>
            <Button asChild size="sm" variant="secondary">
              <Link href={`/chat?q=${encodeURIComponent(chatQ)}`}>
                <MessageSquareIcon className="size-3.5" />
                <span className="hidden sm:inline">Ask Chat</span>
              </Link>
            </Button>
          </>
        }
      />

      {series.error ? (
        <EmptyState
          title="Series unavailable"
          description={series.error}
          chatQuery={chatQ}
        />
      ) : series.loading && !series.data ? (
        <DeskLoadingState
          pattern="loading"
          label="Loading series…"
          className="min-h-64"
        />
      ) : series.data ? (
        <div className="space-y-3 sm:space-y-4">
          <ForexSnapshot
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

          {/* Mobile / tablet: stack or single pane */}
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

          {/* Desktop: resizable split */}
          <div className="hidden min-h-[420px] lg:block">
            {tab === "chart" ? (
              chartBlock
            ) : tab === "smc" ? (
              smcBlock
            ) : (
              <ResizablePanelGroup
                orientation="horizontal"
                className="min-h-[420px] rounded-xl border border-border/40"
              >
                <ResizablePanel defaultSize={58} minSize={35}>
                  <div className="h-full overflow-auto p-1">{chartBlock}</div>
                </ResizablePanel>
                <ResizableHandle withHandle />
                <ResizablePanel defaultSize={42} minSize={28}>
                  <div className="h-full overflow-auto p-1">{smcBlock}</div>
                </ResizablePanel>
              </ResizablePanelGroup>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
