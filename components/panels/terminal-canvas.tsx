"use client";

import { useMemo, useState, lazy, Suspense } from "react";
import { useLocation, useNavigate } from "@tanstack/react-router";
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
import type { TradingBox, TradingCandle, TradingLevel } from "@/components/charts/trading-chart";
import { LiquidScorecardHud } from "@/components/desk/liquid-scorecard-hud";
import {
  derivePriceActionScorecard,
  type PriceActionScorecardResult,
} from "@/lib/forex/price-action-scorecard";
import {
  CandlestickChartIcon,
  ChevronDownIcon,
  ListIcon,
  LayersIcon,
  SearchIcon,
  SparklesIcon,
  ShieldCheckIcon,
} from "lucide-react";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";
const LazyTradingChart = lazy(() =>
  import("@/components/charts/trading-chart").then((m) => ({
    default: m.TradingChart,
  })),
);

function TradingChart(props: React.ComponentProps<typeof LazyTradingChart>) {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center h-full w-full bg-card/20 rounded-xl text-muted-foreground text-xs">
          Đang tải biểu đồ kỹ thuật...
        </div>
      }
    >
      <LazyTradingChart {...props} />
    </Suspense>
  );
}

type BottomTab = "positions" | "watchlist" | "scorecard" | "insight";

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

const QUICK_SYMBOLS = [
  { symbol: "XAUUSD", name: "Gold Spot", cat: "Metals" },
  { symbol: "EURUSD", name: "Euro / US Dollar", cat: "Forex" },
  { symbol: "GBPUSD", name: "British Pound", cat: "Forex" },
  { symbol: "USDJPY", name: "US Dollar / Yen", cat: "Forex" },
  { symbol: "BTCUSD", name: "Bitcoin / USD", cat: "Crypto" },
  { symbol: "US30", name: "Dow Jones 30", cat: "Indices" },
];

const TIMEFRAMES = [
  { id: "m1", label: "M1" },
  { id: "m5", label: "M5" },
  { id: "m15", label: "M15" },
  { id: "h1", label: "H1" },
  { id: "h4", label: "H4" },
  { id: "d1", label: "D1" },
];

export function TerminalCanvas({
  symbol: propSymbol,
  timeframe: propTimeframe,
  className,
}: TerminalCanvasProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const searchParams = useMemo(
    () => new URLSearchParams(location.searchStr),
    [location.searchStr],
  );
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
  const [symbolPopoverOpen, setSymbolPopoverOpen] = useState(false);
  const [tfPopoverOpen, setTfPopoverOpen] = useState(false);

  const handleSymbolChange = (newSymbol: string) => {
    navigate({
      to: ".",
      search: (prev: any) => ({
        ...prev,
        symbol: newSymbol.toUpperCase(),
      }),
    });
    setSymbolPopoverOpen(false);
  };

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
    navigate({
      to: ".",
      search: (prev: any) => ({
        ...prev,
        symbol,
        tf: newTf.toLowerCase(),
      }),
    });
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
            activeKillzones: sessionData.killzones.map((k: { label: string }) => k.label),
            silverBulletActive: sessionData.silverBullets.some((sb: { active: boolean }) => sb.active),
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

  // 1. Structure & Bias Chip (Mục 3.2 Playbook)
  const structureBias = useMemo(() => {
    const lastStruct = smcData?.structure?.[smcData.structure.length - 1];
    if (lastStruct) {
      if (lastStruct.direction === "bull") return { text: "HH-HL BULLISH", type: "bull" as const };
      if (lastStruct.direction === "bear") return { text: "LH-LL BEARISH", type: "bear" as const };
    }
    if (bias === "bullish") return { text: "HH-HL BULLISH", type: "bull" as const };
    if (bias === "bearish") return { text: "LH-LL BEARISH", type: "bear" as const };
    return { text: "RANGE / EQ", type: "neutral" as const };
  }, [smcData, bias]);

  // 2. Nearest Liquidity Chip (Mục 4.4 Playbook)
  const nearestLiquidity = useMemo(() => {
    if (smcData?.drawOnLiquidity?.bsl) {
      const bsl = smcData.drawOnLiquidity.bsl;
      return `BSL ${bsl.level.toFixed(decimals)} Chưa Lấy`;
    }
    if (smcData?.drawOnLiquidity?.ssl) {
      const ssl = smcData.drawOnLiquidity.ssl;
      return `SSL ${ssl.level.toFixed(decimals)} Chưa Lấy`;
    }
    if (smcData?.liquidity && smcData.liquidity.length > 0) {
      const l = smcData.liquidity[0];
      const type = l.side === "buy_side" ? "BSL" : "SSL";
      return `${type} ${l.level.toFixed(decimals)} ${l.swept ? "Quét" : "Chưa Lấy"}`;
    }
    return "Thanh khoản: Chờ xác nhận";
  }, [smcData, decimals]);

  // 3. ATR Volatility Chip (Mục 2.3 Playbook: Nén / Bình thường / Displacement)
  const atrVolatility = useMemo(() => {
    if (!atr || candles.length === 0) return { label: "ATR: —", rel: 1, type: "normal" as const };
    const lastBar = candles[candles.length - 1];
    const range = Math.abs(lastBar.high - lastBar.low);
    const rel = range / atr;
    if (rel < 0.5) return { label: `Nén (<0.5 ATR: ${rel.toFixed(2)}x)`, rel, type: "compressed" as const };
    if (rel > 1.2) return { label: `Displacement (>1.2 ATR: ${rel.toFixed(2)}x)`, rel, type: "displacement" as const };
    return { label: `Bình thường (${rel.toFixed(2)}x ATR)`, rel, type: "normal" as const };
  }, [atr, candles]);

  // 4. Killzone & Silver Bullet Chip
  const sessionBadge = useMemo(() => {
    const isSb = sessionData?.silverBullets?.some((sb: { active: boolean }) => sb.active);
    if (isSb) return { text: "Silver Bullet", active: true, isSb: true };
    const activeKz = sessionData?.killzones?.[0]?.label;
    if (activeKz) return { text: `Killzone: ${activeKz}`, active: true, isSb: false };
    if (sessionData?.isClosed) return { text: "Thị trường đóng", active: false, isSb: false };
    return { text: "Giữa phiên ICT", active: false, isSb: false };
  }, [sessionData]);

  // 5. SMC Boxes (FVG & Order Block Optics) for TradingChart
  const chartBoxes: TradingBox[] = useMemo(() => {
    if (!smcData) return [];
    const boxes: TradingBox[] = [];

    const toSec = (ts?: number) => {
      if (!ts) return undefined;
      return ts > 1e11 ? Math.floor(ts / 1000) : ts;
    };

    // FVG Zones (BISI / SIBI) with Consequent Encroachment (50% CE)
    if (smcData.fvg) {
      for (let i = 0; i < smcData.fvg.length; i++) {
        const f = smcData.fvg[i];
        const isBull = f.direction === "bull";
        boxes.push({
          id: `fvg-${i}-${f.top}-${f.bottom}`,
          top: f.top,
          bottom: f.bottom,
          startTime: toSec(f.timestamp),
          endTime: toSec(f.mitigatedTimestamp),
          startBarIndex: f.index,
          extendRight: !f.mitigated,
          color: isBull ? "rgba(0, 223, 129, 0.12)" : "rgba(244, 63, 94, 0.12)",
          borderColor: isBull ? "rgba(0, 223, 129, 0.55)" : "rgba(244, 63, 94, 0.55)",
          label: isBull ? "+FVG (BISI)" : "-FVG (SIBI)",
          midline: true,
          midlineColor: isBull ? "rgba(0, 223, 129, 0.85)" : "rgba(244, 63, 94, 0.85)",
          midlineLabel: "CE 50%",
          dashed: f.mitigated,
          glassStyle: true,
          kind: "fvg",
        });
      }
    }

    // Order Blocks & Breakers with Mean Threshold (50% MT)
    if (smcData.orderBlocks) {
      for (let i = 0; i < smcData.orderBlocks.length; i++) {
        const ob = smcData.orderBlocks[i];
        const isBreaker = ob.isBreaker || ob.status === "breaker";
        const isBull = ob.direction === "bull";
        const isMitigated = ob.status === "mitigated" || ob.status === "invalidated";

        boxes.push({
          id: `ob-${i}-${ob.top}-${ob.bottom}`,
          top: ob.top,
          bottom: ob.bottom,
          startTime: toSec(ob.timestamp),
          endTime: toSec(ob.mitigatedTimestamp),
          startBarIndex: ob.index,
          extendRight: ob.status === "active" || isBreaker,
          color: isBreaker
            ? "rgba(168, 85, 247, 0.12)"
            : isBull
              ? "rgba(16, 185, 129, 0.14)"
              : "rgba(239, 68, 68, 0.14)",
          borderColor: isBreaker
            ? "rgba(168, 85, 247, 0.6)"
            : isBull
              ? "rgba(16, 185, 129, 0.6)"
              : "rgba(239, 68, 68, 0.6)",
          label: isBreaker ? "Breaker Block" : isBull ? "+OB" : "-OB",
          midline: true,
          midlineColor: isBreaker
            ? "rgba(168, 85, 247, 0.85)"
            : isBull
              ? "rgba(16, 185, 129, 0.85)"
              : "rgba(239, 68, 68, 0.85)",
          midlineLabel: "MT 50%",
          dashed: isMitigated || isBreaker,
          glassStyle: true,
          kind: isBreaker ? "breaker" : "ob",
        });
      }
    }

    return boxes;
  }, [smcData]);

  // 6. SMC Levels: Dealing Range Equilibrium (50% EQ) and Liquidity Targets
  const chartLevels: TradingLevel[] = useMemo(() => {
    const levels: TradingLevel[] = [];
    if (smcData?.premiumDiscount) {
      levels.push({
        price: smcData.premiumDiscount.equilibrium,
        title: "50% EQ (Cân Bằng)",
        color: "rgba(255, 255, 255, 0.45)",
        dashed: true,
      });
      if (smcData.premiumDiscount.levels) {
        levels.push({
          price: smcData.premiumDiscount.levels.ote618,
          title: "OTE 0.618",
          color: "rgba(245, 158, 11, 0.6)",
          dashed: true,
        });
        levels.push({
          price: smcData.premiumDiscount.levels.ote705,
          title: "OTE 0.705",
          color: "rgba(245, 158, 11, 0.85)",
          dashed: true,
        });
      }
    }

    if (smcData?.drawOnLiquidity?.bsl) {
      levels.push({
        price: smcData.drawOnLiquidity.bsl.level,
        title: `BSL ${smcData.drawOnLiquidity.bsl.description || ""}`,
        color: "rgba(244, 63, 94, 0.75)",
        dashed: true,
      });
    }
    if (smcData?.drawOnLiquidity?.ssl) {
      levels.push({
        price: smcData.drawOnLiquidity.ssl.level,
        title: `SSL ${smcData.drawOnLiquidity.ssl.description || ""}`,
        color: "rgba(16, 185, 129, 0.75)",
        dashed: true,
      });
    }

    return levels;
  }, [smcData]);

  // 7. 9-Point Scorecard (Mục 9.2 Playbook)
  const scorecardResult = useMemo(() => {
    const direction = smcData?.structure?.some((s) => s.direction === "bull")
      ? "buy"
      : smcData?.structure?.some((s) => s.direction === "bear")
        ? "sell"
        : "wait";

    return derivePriceActionScorecard(
      {
        last: smcData?.last ?? seriesData?.snapshot?.last ?? 0,
        smc: smcData,
        sessions: sessionData
          ? {
              activeKillzones: sessionData.killzones.map((k: { label: string }) => k.label),
              silverBulletActive: sessionData.silverBullets.some((sb: { active: boolean }) => sb.active),
            }
          : null,
      },
      direction,
      2.2
    );
  }, [smcData, seriesData, sessionData]);

  return (
    <div
      className={cn(
        "liquid-glass-panel h-full w-full overflow-hidden flex flex-col rounded-xl",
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
          {/* Header Bar với 4 Chip Liquid Glass & Timeframe Selector */}
          <div className="flex items-center justify-between px-3 py-1.5 border-b border-border/50 shrink-0 bg-background/50">
            <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto scrollbar-none py-0.5">
              {/* Interactive Symbol Quick Selector Popover */}
              <Popover open={symbolPopoverOpen} onOpenChange={setSymbolPopoverOpen}>
                <PopoverTrigger asChild>
                  <button
                    type="button"
                    className="inline-flex items-center gap-1.5 py-1 px-2.5 rounded-lg border border-border/60 bg-muted/40 text-xs font-mono hover:bg-muted/70 hover:border-primary/40 transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary cursor-pointer shrink-0"
                    title="Đổi cặp giao dịch"
                  >
                    <CandlestickChartIcon className="size-3.5 text-primary shrink-0" />
                    <span className="font-bold text-foreground">{symbol}</span>
                    <ChevronDownIcon className="size-3 text-muted-foreground" />
                  </button>
                </PopoverTrigger>
                <PopoverContent align="start" className="w-56 p-2 rounded-xl border border-border/70 bg-card/95 shadow-xl backdrop-blur-xl z-50">
                  <div className="flex items-center justify-between pb-1.5 px-1 border-b border-border/60 mb-1 text-[11px] font-semibold text-muted-foreground">
                    <span>Cặp giao dịch phổ biến</span>
                    <span className="text-[9px] font-mono">Click để chọn</span>
                  </div>
                  <div className="flex flex-col gap-0.5">
                    {QUICK_SYMBOLS.map((item) => (
                      <button
                        key={item.symbol}
                        type="button"
                        onClick={() => handleSymbolChange(item.symbol)}
                        className={cn(
                          "flex items-center justify-between px-2 py-1.5 rounded-lg text-xs transition-colors text-left cursor-pointer",
                          item.symbol === symbol
                            ? "bg-primary/15 text-primary font-bold border border-primary/30"
                            : "text-foreground hover:bg-muted/60"
                        )}
                      >
                        <span className="font-mono">{item.symbol}</span>
                        <span className="text-[10px] text-muted-foreground">{item.name}</span>
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setSymbolPopoverOpen(false);
                      window.dispatchEvent(
                        new KeyboardEvent("keydown", { key: "k", metaKey: true, bubbles: true })
                      );
                    }}
                    className="w-full mt-2 pt-1.5 border-t border-border/60 flex items-center justify-center gap-1.5 text-[11px] text-primary hover:underline cursor-pointer"
                  >
                    <SearchIcon className="size-3" />
                    <span>Tìm tất cả cặp (⌘K)</span>
                  </button>
                </PopoverContent>
              </Popover>

              {/* Timeframe Dropdown Popover for Mobile/Tablet (< sm) */}
              <Popover open={tfPopoverOpen} onOpenChange={setTfPopoverOpen}>
                <PopoverTrigger asChild>
                  <button
                    type="button"
                    className="sm:hidden inline-flex items-center gap-1 py-1 px-2 rounded-lg border border-border/60 bg-muted/40 text-[11px] font-mono hover:bg-muted/70 hover:border-primary/40 transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary cursor-pointer shrink-0"
                    title="Đổi khung thời gian"
                  >
                    <span className="text-foreground font-semibold uppercase">{timeframe}</span>
                    <ChevronDownIcon className="size-3 text-muted-foreground" />
                  </button>
                </PopoverTrigger>
                <PopoverContent align="start" className="w-48 p-2 rounded-xl border border-border/70 bg-card/95 shadow-xl backdrop-blur-xl z-50">
                  <div className="pb-1.5 px-1 border-b border-border/60 mb-1.5 text-[11px] font-semibold text-muted-foreground">
                    Khung thời gian (SMC)
                  </div>
                  <div className="grid grid-cols-3 gap-1">
                    {TIMEFRAMES.map((tf) => (
                      <button
                        key={tf.id}
                        type="button"
                        onClick={() => {
                          handleTimeframeChange(tf.id);
                          setTfPopoverOpen(false);
                        }}
                        className={cn(
                          "py-1.5 px-2 rounded-lg text-xs font-mono font-bold uppercase text-center transition-colors cursor-pointer",
                          tf.id.toLowerCase() === timeframe.toLowerCase()
                            ? "bg-primary text-primary-foreground font-bold shadow-xs"
                            : "text-foreground hover:bg-muted/60 bg-muted/20 border border-border/40"
                        )}
                      >
                        {tf.label}
                      </button>
                    ))}
                  </div>
                </PopoverContent>
              </Popover>

              {/* 4 Chip Kính Lỏng Thế Hệ Mới */}
              <div className="flex items-center gap-1.5 ml-1">
                {/* 1. Cấu trúc & Bias */}
                <span
                  className={cn(
                    "text-[10px] font-semibold px-2 py-0.5 rounded-full border shrink-0 transition-all font-mono",
                    structureBias.type === "bull"
                      ? "text-bull border-bull/40 bg-bull/10 shadow-[0_0_8px_rgba(0,223,129,0.15)]"
                      : structureBias.type === "bear"
                        ? "text-bear border-bear/40 bg-bear/10 shadow-[0_0_8px_rgba(244,63,94,0.15)]"
                        : "text-muted-foreground border-border/50 bg-muted/40"
                  )}
                  title="Cấu trúc & Bias theo mục 3.2 Playbook"
                >
                  {structureBias.text}
                </span>

                {/* 2. Thanh khoản gần nhất */}
                <span
                  className="hidden md:inline-flex text-[10px] font-mono px-2 py-0.5 rounded-full border border-border/50 bg-muted/30 text-foreground/80 shrink-0"
                  title="Thanh khoản mục tiêu theo mục 4.4 Playbook"
                >
                  {nearestLiquidity}
                </span>

                {/* 3. ATR Volatility */}
                <span
                  className={cn(
                    "hidden sm:inline-flex text-[10px] font-mono px-2 py-0.5 rounded-full border shrink-0",
                    atrVolatility.type === "displacement"
                      ? "text-primary border-primary/40 bg-primary/10 font-bold"
                      : atrVolatility.type === "compressed"
                        ? "text-amber-300 border-amber-500/40 bg-amber-500/10"
                        : "text-muted-foreground border-border/50 bg-muted/30"
                  )}
                  title="Biến động ATR(14) theo mục 2.3 Playbook"
                >
                  {atrVolatility.label}
                </span>

                {/* 4. Killzone & Silver Bullet */}
                <span
                  className={cn(
                    "hidden lg:inline-flex text-[10px] px-2 py-0.5 rounded-full border shrink-0 font-mono items-center gap-1",
                    sessionBadge.isSb
                      ? "border-primary/50 bg-primary/15 text-primary font-bold shadow-[0_0_10px_rgba(0,223,129,0.25)]"
                      : sessionBadge.active
                        ? "border-primary/35 bg-primary/10 text-primary font-medium"
                        : "border-border/50 bg-muted/30 text-muted-foreground"
                  )}
                  title="Trạng thái phiên giao dịch và Silver Bullet theo mục 5 Playbook"
                >
                  {sessionBadge.active && <span className="size-1.5 rounded-full bg-primary animate-pulse" />}
                  {sessionBadge.text}
                </span>
              </div>
            </div>

            {/* Quick Timeframe Pills (Desktop/Tablet >= sm) */}
            <div className="hidden sm:flex items-center gap-0.5 bg-muted/40 p-0.5 rounded-lg border border-border/40 shrink-0">
              {TIMEFRAMES.map((tf) => (
                <button
                  key={tf.id}
                  type="button"
                  onClick={() => handleTimeframeChange(tf.id)}
                  className={cn(
                    "px-2 py-0.5 rounded text-[10px] font-mono font-bold uppercase transition-colors cursor-pointer",
                    timeframe.toLowerCase() === tf.id.toLowerCase()
                      ? "bg-primary text-primary-foreground font-bold shadow-xs"
                      : "text-muted-foreground hover:text-foreground hover:bg-muted/60"
                  )}
                >
                  {tf.label}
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
                boxes={chartBoxes}
                levels={chartLevels}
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
          {/* Tab Selection Header — Liquid Glass Segmented Pills */}
          <div className="flex items-center justify-between px-3 border-b border-border/50 shrink-0 h-9 bg-card/50">
            <div className="flex items-center gap-1 overflow-x-auto scrollbar-none py-0.5">
              <button
                type="button"
                onClick={() => setActiveBottomTab("positions")}
                className={cn(
                  "flex items-center gap-1.5 px-2.5 sm:px-3 py-1 rounded-md text-xs font-semibold transition-all shrink-0 whitespace-nowrap cursor-pointer",
                  activeBottomTab === "positions"
                    ? "liquid-glass-chip bg-primary/15 text-primary border-primary/40 shadow-xs"
                    : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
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
                  "flex items-center gap-1.5 px-2.5 sm:px-3 py-1 rounded-md text-xs font-semibold transition-all shrink-0 whitespace-nowrap cursor-pointer",
                  activeBottomTab === "watchlist"
                    ? "liquid-glass-chip bg-primary/15 text-primary border-primary/40 shadow-xs"
                    : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
                )}
              >
                <ListIcon className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Bảng Giá Theo Dõi</span>
                <span className="sm:hidden">Bảng Giá</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveBottomTab("scorecard")}
                className={cn(
                  "flex items-center gap-1.5 px-2.5 sm:px-3 py-1 rounded-md text-xs font-semibold transition-all shrink-0 whitespace-nowrap cursor-pointer",
                  activeBottomTab === "scorecard"
                    ? "liquid-glass-chip bg-primary/15 text-primary border-primary/40 shadow-xs"
                    : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
                )}
              >
                <ShieldCheckIcon className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">
                  9 Tiêu Chí A+ ({scorecardResult.totalScore}/9 · Grade {scorecardResult.grade})
                </span>
                <span className="sm:hidden">9-Điểm A+ ({scorecardResult.totalScore}/9)</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveBottomTab("insight")}
                className={cn(
                  "flex items-center gap-1.5 px-2.5 sm:px-3 py-1 rounded-md text-xs font-semibold transition-all shrink-0 whitespace-nowrap cursor-pointer",
                  activeBottomTab === "insight"
                    ? "liquid-glass-chip bg-primary/15 text-primary border-primary/40 shadow-xs"
                    : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
                )}
              >
                <SparklesIcon className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Hợp Lưu SMC</span>
                <span className="sm:hidden">SMC</span>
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

            {activeBottomTab === "scorecard" && (
              <LiquidScorecardHud
                scorecard={scorecardResult}
                symbol={symbol}
                timeframe={timeframe}
              />
            )}

            {activeBottomTab === "insight" && (
              <div className="flex flex-col gap-2">
                <InsightPanel
                  symbol={symbol}
                  insight={insight}
                  loading={smcLoading || chartLoading}
                  smc={smcData}
                />
              </div>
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
      <div className="p-4 rounded-xl border border-border/50 bg-card/40 text-xs text-muted-foreground">
        Đang tính điểm hợp lưu SMC...
      </div>
    );
  }

  if (!insight) {
    return (
      <div className="p-4 rounded-xl border border-border/50 bg-card/40 text-xs text-muted-foreground">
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
    <div className="p-4 rounded-xl border border-border/50 bg-card/40 flex flex-col gap-3">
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
          <span className="px-2 py-0.5 rounded-full border border-border/40 bg-muted/40 text-muted-foreground font-mono capitalize">
            Vùng: {zone}
          </span>
        )}
        {lastStructure && (
          <span className="px-2 py-0.5 rounded-full border border-border/40 bg-muted/40 text-muted-foreground font-mono uppercase">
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
