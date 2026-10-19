"use client";

import { useMemo, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "@/components/ui/resizable";
import { useDefaultLayout } from "react-resizable-panels";
import { OpenPositionsTable } from "@/components/mt5/open-positions-table";
import { WatchlistTable } from "@/components/desk/watchlist-table";
import { useDeskFetch } from "@/hooks/use-desk-fetch";
import { scoreMarketConfluence } from "@/lib/desk/interpret-confluence";
import { resolveSignalTier } from "@/lib/desk/interpret-tiers";
import type {
  DeskSeriesResponse,
  DeskSmcResponse,
  WatchlistResponse,
  DeskSessionResponse,
} from "@/lib/desk";
import type { ConfluenceScore, SignalTierInfo } from "@/lib/desk";
import type { InterpretInput } from "@/lib/desk/interpret-schema";
import type { Mt5Position, Mt5AccountSummary } from "@/lib/mt5/types";
import type { TradingCandle } from "@/components/charts/trading-chart";
import {
  CandlestickChartIcon,
  ListIcon,
  LayersIcon,
  SparklesIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";

const TradingChart = dynamic(
  () => import("@/components/charts/trading-chart").then((m) => m.TradingChart),
  {
    ssr: false,
    loading: () => (
      <div className="flex items-center justify-center h-full w-full bg-card/20 rounded-xl text-muted-foreground text-xs">
        Đang tải biểu đồ kỹ thuật...
      </div>
    ),
  }
);

type BottomTab = "positions" | "watchlist" | "insight";

type TerminalCanvasProps = {
  symbol?: string;
  timeframe?: string;
  className?: string;
};

type Mt5AccountResponse = {
  account?: Mt5AccountSummary;
  positions?: Mt5Position[];
  connected?: boolean;
};

const PANEL_IDS = ["chart", "bottom"];

// SSR-safe storage: server không có localStorage (TanStack Start SSR),
// useDefaultLayout đọc ngay trong render → shim no-op trên server.
const layoutStorage = {
  getItem(key: string): string | null {
    if (typeof window === "undefined") return null;
    return window.localStorage.getItem(key);
  },
  setItem(key: string, value: string): void {
    if (typeof window === "undefined") return;
    window.localStorage.setItem(key, value);
  },
};

export function TerminalCanvas({
  symbol: propSymbol,
  timeframe: propTimeframe,
  className,
}: TerminalCanvasProps) {
  const searchParams = useSearchParams();
  const router = useRouter();

  const symbol = (
    propSymbol || searchParams?.get("symbol") || "XAUUSD"
  ).toUpperCase();
  const timeframe = (
    propTimeframe ||
    searchParams?.get("tf") ||
    searchParams?.get("timeframe") ||
    "h1"
  ).toLowerCase();

  const [activeBottomTab, setActiveBottomTab] = useState<BottomTab>("positions");

  // P2 gate: layout persistence. react-resizable-panels owns the
  // localStorage key ("react-resizable-panels:desk-terminal-layout") and only
  // writes after real user drags/keyboard resizes.
  const { defaultLayout, onLayoutChanged } = useDefaultLayout({
    id: "desk-terminal-layout",
    panelIds: PANEL_IDS,
    storage: layoutStorage,
    onlySaveAfterUserInteractions: true,
  });

  const handleTimeframeChange = (newTf: string) => {
    const query = new URLSearchParams(
      searchParams ? searchParams.toString() : ""
    );
    query.set("tf", newTf.toLowerCase());
    if (!query.has("symbol")) query.set("symbol", symbol);
    router.push(`/?${query.toString()}`);
  };

  // Fetch candle series
  const { data: seriesData, loading: chartLoading } = useDeskFetch<DeskSeriesResponse>(
    `/api/desk/series?symbol=${symbol}&timeframe=${timeframe}`
  );

  // Fetch watchlist
  const { data: watchlistData } = useDeskFetch<WatchlistResponse>(
    `/api/desk/watchlist?timeframe=${timeframe}`
  );

  // Fetch SMC structure for the insight tab
  const { data: smcData, loading: smcLoading } = useDeskFetch<DeskSmcResponse>(
    `/api/desk/smc?symbol=${encodeURIComponent(symbol)}&timeframe=${encodeURIComponent(timeframe)}`
  );

  // Fetch session state for the killzone chip
  const { data: sessionData } = useDeskFetch<DeskSessionResponse>(
    "/api/desk/session",
    { refreshIntervalMs: 30_000 }
  );

  // Fetch MT5 live account + positions through the shared hook
  // (auto-refresh, abort-on-unmount, request de-dup) — replaces the
  // hand-rolled setInterval + mock fallback from P1.
  const { data: mt5Data } = useDeskFetch<Mt5AccountResponse>(
    "/api/mt5/account",
    { refreshIntervalMs: 5_000, autoRefresh: true }
  );
  const positions = mt5Data?.positions ?? [];

  const killzoneLabel = useMemo(() => {
    const active = sessionData?.killzones?.[0]?.label;
    if (active) return active;
    if (sessionData?.isClosed) return "Thị trường đóng";
    return "Giờ giữa phiên";
  }, [sessionData]);
  const candles: TradingCandle[] = (seriesData?.candle?.data ?? [])
    .filter(
      (d) =>
        d != null &&
        typeof d.time === "number" &&
        Number.isFinite(d.time) &&
        typeof d.open === "number" &&
        typeof d.high === "number" &&
        typeof d.low === "number" &&
        typeof d.close === "number"
    )
    .map((d) => ({
      time: d.time as number,
      open: d.open,
      high: d.high,
      low: d.low,
      close: d.close,
    }));

  // Deterministic confluence score from real desk data — same engine the
  // analyze page feeds the AI signal card (scoreMarketConfluence), computed
  // client-side so the tab renders instantly without a LLM round-trip.
  const insight = useMemo(() => {
    const smc = smcData;
    if (!seriesData || !smc) return null;
    const snapshot = seriesData.snapshot;
    if (!snapshot) return null;

    const input: InterpretInput = {
      symbol,
      timeframe,
      last: snapshot.last,
      decimals: snapshot.decimals,
      changePct: snapshot.changePct,
      trend: snapshot.trend,
      locale: "vi",
      bars: candles,
      indicators: seriesData.indicators,
      smc,
      sessions: sessionData
        ? {
            activeKillzones: sessionData.killzones.map((k) => k.label),
            silverBulletActive: sessionData.silverBullets.some((sb) => sb.active),
          }
        : null,
      correlations: null,
      calendar: null,
    };

    const pre = scoreMarketConfluence(input);
    const tier = resolveSignalTier(pre.score);
    return { pre, tier };
  }, [seriesData, smcData, sessionData, candles, symbol, timeframe]);

  const decimals = seriesData?.snapshot?.decimals ?? 2;
  const trend = seriesData?.snapshot?.trend;
  const bias = trend === "up" ? "bullish" : trend === "down" ? "bearish" : "neutral";
  const atr = seriesData?.indicators?.atr?.value;

  return (
    <div
      className={cn(
        "h-full w-full overflow-hidden flex flex-col rounded-xl border border-border/50 bg-card/60 backdrop-blur-xl",
        className
      )}
    >
      <ResizablePanelGroup
        orientation="vertical"
        className="h-full w-full"
        defaultLayout={defaultLayout}
        onLayoutChanged={onLayoutChanged}
      >
        {/* TẦNG 1: TRADING CHART (>= 58%) */}
        <ResizablePanel
          id="chart"
          defaultSize={62}
          minSize={40}
          className="flex flex-col min-h-0"
        >
          {/* Header Bar với 3 Chip tinh gọn (Bias, ATR, Killzone) & Timeframe Selector */}
          <div className="flex items-center justify-between px-3 py-1.5 border-b border-border/40 shrink-0 bg-background/40">
            <div className="flex items-center gap-2">
              <CandlestickChartIcon className="w-4 h-4 text-primary" />
              <span className="font-mono font-bold text-xs text-foreground">
                {symbol} · {timeframe.toUpperCase()}
              </span>

              {/* 3 Chip tinh gọn */}
              <div className="flex items-center gap-1.5 ml-2">
                <span
                  className={cn(
                    "text-[10px] font-semibold px-2 py-0.5 rounded-full border",
                    bias === "bullish"
                      ? "text-bull border-bull/40 bg-bull/10"
                      : bias === "bearish"
                        ? "text-bear border-bear/40 bg-bear/10"
                        : "text-muted-foreground border-border/40 bg-white/5"
                  )}
                >
                  Bias: {bias.toUpperCase()}
                </span>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full border border-border/40 bg-white/5 text-muted-foreground">
                  ATR: {typeof atr === "number" ? atr.toFixed(1) : "—"}
                </span>
                <span className="hidden sm:inline text-[10px] px-2 py-0.5 rounded-full border border-primary/30 bg-primary/10 text-primary">
                  Killzone: {killzoneLabel}
                </span>
              </div>
            </div>

            {/* Quick Timeframe Pills */}
            <div className="flex items-center gap-0.5 bg-muted/40 p-0.5 rounded-lg border border-border/40">
              {["m1", "m5", "m15", "h1", "h4", "d1"].map((tf) => (
                <button
                  key={tf}
                  type="button"
                  onClick={() => handleTimeframeChange(tf)}
                  className={cn(
                    "px-2 py-0.5 rounded text-[10px] font-mono font-bold uppercase transition-colors cursor-pointer",
                    timeframe === tf
                      ? "bg-primary text-black shadow-xs"
                      : "text-muted-foreground hover:text-foreground hover:bg-white/10"
                  )}
                >
                  {tf}
                </button>
              ))}
            </div>
          </div>

          {/* Chart Canvas */}
          <div className="flex-1 w-full min-h-0 relative p-1">
            {candles.length > 0 ? (
              <TradingChart
                key={`${symbol}-${timeframe}`}
                candles={candles}
                height={400}
                fitContainerHeight={true}
                decimals={decimals}
                visibleBars={140}
                className="h-full w-full"
              />
            ) : (
              <div className="flex items-center justify-center h-full text-xs text-muted-foreground">
                {chartLoading ? "Đang tải dữ liệu biểu đồ..." : "Chưa có dữ liệu nến."}
              </div>
            )}
          </div>
        </ResizablePanel>

        {/* HANDLE PHÂN CHIA CO GIÃN */}
        <ResizableHandle withHandle className="bg-border/60 hover:bg-primary transition-colors" />

        {/* TẦNG 2: PANEL PHỤ (VỊ THẾ / WATCHLIST / INSIGHT) */}
        <ResizablePanel
          id="bottom"
          defaultSize={38}
          minSize={20}
          className="flex flex-col min-h-0 bg-background/40"
        >
          {/* Tab Selection Header */}
          <div className="flex items-center justify-between px-3 border-b border-border/40 shrink-0 h-9 bg-card/40">
            <div className="flex items-center gap-1 overflow-x-auto scrollbar-none py-0.5">
              <button
                type="button"
                onClick={() => setActiveBottomTab("positions")}
                className={cn(
                  "flex items-center gap-1.5 px-2.5 sm:px-3 py-1 rounded-md text-xs font-semibold transition-colors shrink-0 whitespace-nowrap cursor-pointer",
                  activeBottomTab === "positions"
                    ? "bg-primary/15 text-primary border border-primary/30"
                    : "text-muted-foreground hover:text-foreground hover:bg-muted/60"
                )}
              >
                <LayersIcon className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Vị Thế Đang Mở ({positions.length})</span>
                <span className="sm:hidden">Vị Thế ({positions.length})</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveBottomTab("watchlist")}
                className={cn(
                  "flex items-center gap-1.5 px-2.5 sm:px-3 py-1 rounded-md text-xs font-semibold transition-colors shrink-0 whitespace-nowrap cursor-pointer",
                  activeBottomTab === "watchlist"
                    ? "bg-primary/15 text-primary border border-primary/30"
                    : "text-muted-foreground hover:text-foreground hover:bg-muted/60"
                )}
              >
                <ListIcon className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Bảng Giá Theo Dõi</span>
                <span className="sm:hidden">Bảng Giá</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveBottomTab("insight")}
                className={cn(
                  "flex items-center gap-1.5 px-2.5 sm:px-3 py-1 rounded-md text-xs font-semibold transition-colors shrink-0 whitespace-nowrap cursor-pointer",
                  activeBottomTab === "insight"
                    ? "bg-primary/15 text-primary border border-primary/30"
                    : "text-muted-foreground hover:text-foreground hover:bg-muted/60"
                )}
              >
                <SparklesIcon className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">SMC Quick Score</span>
                <span className="sm:hidden">SMC Score</span>
              </button>
            </div>

            <span className="text-[10px] text-muted-foreground hidden sm:inline font-mono">
              Co giãn: Kéo thanh chia
            </span>
          </div>

          {/* Tab Content with Localized Scroll */}
          <div className="flex-1 min-h-0 overflow-y-auto p-2 scrollbar-thin">
            {activeBottomTab === "positions" && (
              <OpenPositionsTable positions={positions} />
            )}

            {activeBottomTab === "watchlist" && watchlistData?.items && (
              <WatchlistTable items={watchlistData.items} compact highlightSymbol={symbol} />
            )}

            {activeBottomTab === "insight" && (
              <InsightPanel
                symbol={symbol}
                insight={insight}
                loading={smcLoading || chartLoading}
                smc={smcData}
              />
            )}
          </div>
        </ResizablePanel>
      </ResizablePanelGroup>
    </div>
  );
}

type InsightPanelData = {
  pre: ConfluenceScore;
  tier: SignalTierInfo;
};

type InsightPanelProps = {
  symbol: string;
  insight: InsightPanelData | null;
  loading: boolean;
  smc: DeskSmcResponse | null;
};

function InsightPanel({ symbol, insight, loading, smc }: InsightPanelProps) {
  if (loading && !insight) {
    return (
      <div className="p-4 rounded-xl border border-white/5 bg-white/[0.02] text-xs text-muted-foreground">
        Đang tính điểm hợp lưu SMC...
      </div>
    );
  }

  if (!insight) {
    return (
      <div className="p-4 rounded-xl border border-white/5 bg-white/[0.02] text-xs text-muted-foreground">
        Chưa đủ dữ liệu SMC/series để tính điểm hợp lưu.
      </div>
    );
  }

  const { pre, tier } = insight;
  const bullPct = Math.round(pre.bullPct);
  const topFactors = [...pre.factors]
    .sort((a, b) => b.weight - a.weight)
    .slice(0, 5);
  const zone = smc?.premiumDiscount?.zone;
  const lastStructure = smc?.mtf?.ltfLastStructure ?? smc?.mtf?.htfLastStructure;

  return (
    <div className="p-4 rounded-xl border border-white/5 bg-white/[0.02] flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-foreground">
          Hợp Lưu SMC {symbol}
        </span>
        <span className="font-mono text-xs text-primary font-bold">
          {tier.badgeVi} · {Math.round(pre.score)}/100
        </span>
      </div>

      <div className="flex items-center gap-2 text-[10px]">
        <span
          className={cn(
            "px-2 py-0.5 rounded-full border font-mono",
            pre.net > 0
              ? "text-bull border-bull/40 bg-bull/10"
              : pre.net < 0
                ? "text-bear border-bear/40 bg-bear/10"
                : "text-muted-foreground border-border/40"
          )}
        >
          Bull {bullPct}% · Bear {100 - bullPct}% · Net {pre.net >= 0 ? "+" : ""}
          {pre.net.toFixed(1)}
        </span>
        {zone && (
          <span className="px-2 py-0.5 rounded-full border border-border/40 bg-white/5 text-muted-foreground font-mono capitalize">
            Vùng: {zone}
          </span>
        )}
        {lastStructure && (
          <span className="px-2 py-0.5 rounded-full border border-border/40 bg-white/5 text-muted-foreground font-mono uppercase">
            {lastStructure.type} {lastStructure.direction}
          </span>
        )}
      </div>

      <div className="flex flex-col gap-1.5">
        {topFactors.map((f, idx) => (
          <div
            key={`${f.id}-${idx}`}
            className="flex items-center justify-between gap-2 py-1 border-b border-border/30 last:border-0"
          >
            <span className="text-[11px] text-foreground/90 truncate" title={f.detail}>
              {f.detail}
            </span>
            <span
              className={cn(
                "text-[10px] font-mono font-bold shrink-0",
                f.side === "bull"
                  ? "text-bull"
                  : f.side === "bear"
                    ? "text-bear"
                    : "text-muted-foreground"
              )}
            >
              {f.side === "bull" ? "+" : f.side === "bear" ? "−" : "~"}
              {f.weight.toFixed(1)}
            </span>
          </div>
        ))}
      </div>

      {pre.missing.length > 0 && (
        <p className="text-[10px] text-muted-foreground">
          Thiếu dữ liệu: {pre.missing.join(", ")}
        </p>
      )}
    </div>
  );
}
