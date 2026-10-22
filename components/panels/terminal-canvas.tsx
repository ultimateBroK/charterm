"use client";

import { useMemo, useState, useEffect, useRef, useCallback, lazy, Suspense } from "react";
import { useLocation, useNavigate } from "@tanstack/react-router";
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "@/components/ui/resizable";
import { useDefaultLayout, usePanelRef } from "react-resizable-panels";
import { OpenPositionsTable } from "@/components/mt5/open-positions-table";
const HistoryTradesTable = lazy(() =>
  import("@/components/mt5/history-trades-table").then((m) => ({ default: m.HistoryTradesTable }))
);
import { analyzePriceAction } from "@/lib/forex/price-action";
import { useDeskFetch } from "@/hooks/use-desk-fetch";
import type {
  DeskSeriesIndicators,
  DeskSeriesResponse,
  DeskSmcResponse,
  DeskSessionResponse,
} from "@/lib/desk";
import type { Mt5Position, Mt5AccountSummary, Mt5HistoryTrade } from "@/lib/mt5/types";
import type {
  TradingBand,
  TradingBox,
  TradingCandle,
  TradingLevel,
  TradingMarker,
  TradingPolyline,
  TradingSegment,
} from "@/components/charts/trading-chart";
import {
  buildCleanBands,
  buildCleanLines,
  buildCleanBoxes,
  buildCleanLevels,
  buildCleanMarkers,
  buildCleanPolylines,
  buildCleanSegments,
} from "@/lib/desk/chart-cleaner";
import { AdhdPerformanceHud } from "@/components/desk/adhd-hud";
import {
  buildTradeOverlays,
  DEFAULT_TRADE_OVERLAY_CONFIG,
  isMatchingSymbol,
} from "@/lib/desk/trade-overlays";
import { TimeframeBar } from "@/components/desk/timeframe-bar";
import { useCandleStream } from "@/lib/forex/use-candle-stream";
import { useCandleCountdown } from "@/lib/forex/use-candle-countdown";
import { useI18n } from "@/lib/i18n";
import { useMt5AutoRefresh, AUTO_REFRESH_OPTIONS } from "@/lib/mt5/use-mt5-auto-refresh";
import { fillCandleGaps, type LiveCandle } from "@/lib/forex/candle-aggregator";
import { FOREX_PAIRS } from "@/lib/forex/instruments";
import {
  CandlestickChartIcon,
  CheckIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  ClockIcon,
  ExternalLinkIcon,
  EyeIcon,
  HistoryIcon,
  LayersIcon,
  Maximize2Icon,
  Minimize2Icon,
  SearchIcon,
  TimerIcon,
  XIcon,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import {
  IndicatorToggles,
  type IndicatorVisibility,
  DEFAULT_INDICATORS,
} from "@/components/desk/indicator-toggles";
import {
  loadIndicatorPrefs,
  saveIndicatorPrefs,
} from "@/lib/desk/indicator-profiles";
const LazyTradingChart = lazy(() =>
  import("@/components/charts/trading-chart").then((m) => ({
    default: m.TradingChart,
  })),
);

function TradingChart(props: React.ComponentProps<typeof LazyTradingChart>) {
  const { locale } = useI18n();
  const isVi = locale === "vi";
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center h-full w-full bg-card/20 rounded-xl text-muted-foreground text-xs">
          {isVi ? "Đang tải biểu đồ kỹ thuật..." : "Loading technical chart..."}
        </div>
      }
    >
      <LazyTradingChart {...props} />
    </Suspense>
  );
}

type BottomTab = "positions" | "history";

type TerminalCanvasProps = {
  symbol?: string;
  timeframe?: string;
  className?: string;
};

type Mt5AccountResponse = {
  account?: Mt5AccountSummary;
  positions?: Mt5Position[];
  history?: Mt5HistoryTrade[];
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

const INSTRUMENT_CATEGORIES: Record<string, string> = {
  XAUUSD: "Metals",
  XAGUSD: "Metals",
  BTCUSD: "Crypto",
  ETHUSD: "Crypto",
  NAS100: "Indices",
  US30: "Indices",
  US500: "Indices",
  GER40: "Indices",
  UK100: "Indices",
  JPN225: "Indices",
  USIDX: "Indices",
  XTIUSD: "Commodities",
  XBRUSD: "Commodities",
};

const ALL_SYMBOLS = Object.values(FOREX_PAIRS).map((p) => ({
  symbol: p.symbol,
  name: p.label,
  cat: INSTRUMENT_CATEGORIES[p.symbol] ?? "Forex",
}));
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
  const { locale, t } = useI18n();
  const isVi = locale === "vi";
  const m = t.mt5Monitor;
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
  const [dockSearchTerm, setDockSearchTerm] = useState("");
  const [symbolPopoverOpen, setSymbolPopoverOpen] = useState(false);
  const [symbolSearch, setSymbolSearch] = useState("");
  const [tfPopoverOpen, setTfPopoverOpen] = useState(false);
  const [indicators, setIndicators] =
    useState<IndicatorVisibility>(DEFAULT_INDICATORS);

  useEffect(() => {
    setIndicators(loadIndicatorPrefs());
  }, []);

  const handleIndicatorsChange = (next: IndicatorVisibility) => {
    setIndicators(next);
    saveIndicatorPrefs(next);
  };

  const filteredSymbols = useMemo(() => {
    const q = symbolSearch.trim().toLowerCase();
    if (!q) return ALL_SYMBOLS;
    return ALL_SYMBOLS.filter(
      (s) =>
        s.symbol.toLowerCase().includes(q) ||
        s.name.toLowerCase().includes(q) ||
        s.cat.toLowerCase().includes(q)
    );
  }, [symbolSearch]);

  const handleSymbolChange = (newSymbol: string) => {
    navigate({
      to: ".",
      search: (prev: any) => {
        const next = {
          ...prev,
          symbol: newSymbol.toUpperCase(),
          tf: timeframe,
        };
        delete next.timeframe;
        return next;
      },
    });
    setSymbolPopoverOpen(false);
    setSymbolSearch("");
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

  const bottomPanelRef = usePanelRef();
  const [isChartMaximized, setIsChartMaximized] = useState(false);

  const [isPositionHudExpanded, setIsPositionHudExpanded] = useState(false);

  const handleOpenPositionsTab = () => {
    setActiveBottomTab("positions");
    const panel = bottomPanelRef.current;
    if (panel && (isChartMaximized || panel.isCollapsed())) {
      panel.expand();
      setIsChartMaximized(false);
    }
  };
  const toggleMaximizeChart = () => {
    const panel = bottomPanelRef.current;
    if (!panel) return;
    if (isChartMaximized || panel.isCollapsed()) {
      panel.expand();
      setIsChartMaximized(false);
    } else {
      panel.collapse();
      setIsChartMaximized(true);
    }
  };

  const handleTimeframeChange = useCallback(
    (newTf: string) => {
      const cleanTf = newTf.toLowerCase();
      navigate({
        to: ".",
        search: (prev: any) => {
          const next = { ...prev, symbol, tf: cleanTf };
          delete next.timeframe;
          return next;
        },
      });
    },
    [navigate, symbol],
  );

  // Fetch candle series
  const refreshIntervalMs =
    timeframe === "m5"  ? 180_000
    : timeframe === "m15" ? 300_000
    : timeframe === "m30" ? 600_000
    : 900_000;

  const { data: seriesData, loading: chartLoading } = useDeskFetch<DeskSeriesResponse>(
    `/api/desk/series?symbol=${symbol}&timeframe=${timeframe}`,
    { refreshIntervalMs }
  );

  // Fetch SMC structure for the insight tab
  const { data: smcData, loading: smcLoading } = useDeskFetch<DeskSmcResponse>(
    `/api/desk/smc?symbol=${encodeURIComponent(symbol)}&timeframe=${encodeURIComponent(timeframe)}`,
    { refreshIntervalMs }
  );

  // Fetch session state for the killzone chip
  const { data: sessionData } = useDeskFetch<DeskSessionResponse>(
    "/api/desk/session",
    { refreshIntervalMs: 30_000 }
  );

  // Fetch MT5 live account + positions through the shared hook
  // (auto-refresh, abort-on-unmount, request de-dup) — replaces the
  // hand-rolled setInterval + mock fallback from P1.
  const {
    autoRefreshSec,
    setAutoRefreshSec,
    refreshIntervalMs: mt5RefreshIntervalMs,
    isAutoRefreshEnabled,
  } = useMt5AutoRefresh();

  // Fetch MT5 live account + positions synchronized with Portfolio auto-refresh setting
  const { data: mt5Data } = useDeskFetch<Mt5AccountResponse>(
    "/api/mt5/account",
    {
      refreshIntervalMs: mt5RefreshIntervalMs,
      autoRefresh: isAutoRefreshEnabled,
    }
  );
  const positions = mt5Data?.positions ?? [];
  const history = mt5Data?.history ?? [];
  const account = mt5Data?.account;

  // Lọc vị thế khớp với mã symbol hiện tại trên biểu đồ (hỗ trợ các đuôi broker .x, .m, .raw, v.v.)
  const currentSymbolPositions = useMemo(() => {
    return positions.filter((p) => isMatchingSymbol(p.symbol, symbol));
  }, [positions, symbol]);
  const currentSymbolHistory = useMemo(() => {
    return history.filter((h) => isMatchingSymbol(h.symbol, symbol));
  }, [history, symbol]);


  // Thống kê docked metrics theo từ khóa tìm kiếm trên bottom dock
  const filteredDockPositions = useMemo(() => {
    const term = dockSearchTerm.trim().toLowerCase();
    if (!term) return positions;
    return positions.filter(
      (p) => p.symbol.toLowerCase().includes(term) || p.ticket.toString().includes(term)
    );
  }, [positions, dockSearchTerm]);

  const dockPositionsVolume = useMemo(
    () => filteredDockPositions.reduce((acc, p) => acc + p.volume, 0),
    [filteredDockPositions]
  );
  const dockPositionsProfit = useMemo(
    () => filteredDockPositions.reduce((acc, p) => acc + p.profit, 0),
    [filteredDockPositions]
  );

  const filteredDockHistory = useMemo(() => {
    const term = dockSearchTerm.trim().toLowerCase();
    if (!term) return history;
    return history.filter(
      (h) => h.symbol.toLowerCase().includes(term) || h.ticket.toString().includes(term)
    );
  }, [history, dockSearchTerm]);

  const dockHistoryWinRate = useMemo(() => {
    if (filteredDockHistory.length === 0) return 0;
    const wins = filteredDockHistory.filter((h) => h.profit >= 0).length;
    return (wins / filteredDockHistory.length) * 100;
  }, [filteredDockHistory]);

  const dockHistoryNetPnl = useMemo(
    () => filteredDockHistory.reduce((acc, h) => acc + h.profit + h.swap + h.commission, 0),
    [filteredDockHistory]
  );

  const killzoneLabel = useMemo(() => {
    const active = sessionData?.killzones?.[0]?.label;
    if (active) return active;
    if (sessionData?.isClosed) return isVi ? "Thị trường đóng" : "Market Closed";
    return isVi ? "Giờ giữa phiên" : "Between sessions";
  }, [sessionData, isVi]);
  // Subscribe to real-time O(1) multi-source candle stream (MT5 -> Gate WS -> Gate TradFi)
  const { liveCandle, isConnected: isLiveConnected, source: liveSource } = useCandleStream(symbol, timeframe);
  const { countdownStr } = useCandleCountdown(timeframe);


  const baseCandles = useMemo((): TradingCandle[] => {
    return (seriesData?.candle?.data ?? [])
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
      }))
      .sort((a, b) => a.time - b.time);
  }, [seriesData?.candle?.data]);

  const liveStreamBufferRef = useRef<Map<number, TradingCandle>>(new Map());

  // Fast live candle update with stream buffering & gap-filling for seamless streaming
  const candles = useMemo((): TradingCandle[] => {
    if (!baseCandles.length) {
      if (liveCandle) {
        return [
          {
            time: liveCandle.time,
            open: liveCandle.open,
            high: liveCandle.high,
            low: liveCandle.low,
            close: liveCandle.close,
          },
        ];
      }
      return [];
    }

    const lastHistoricalBar = baseCandles[baseCandles.length - 1]!;
    const lastHistoricalTime =
      lastHistoricalBar.time > 1e11
        ? Math.floor(lastHistoricalBar.time / 1000)
        : Math.floor(lastHistoricalBar.time);

    // Evict buffered candles that are already part of baseCandles
    const buffer = liveStreamBufferRef.current;
    for (const time of buffer.keys()) {
      if (time <= lastHistoricalTime) {
        buffer.delete(time);
      }
    }

    if (liveCandle) {
      const liveTime =
        liveCandle.time > 1e11
          ? Math.floor(liveCandle.time / 1000)
          : Math.floor(liveCandle.time);
      if (liveTime > lastHistoricalTime) {
        // Any earlier buffered bars prior to current live bucket are finalized
        for (const [t, b] of buffer.entries()) {
          if (t < liveTime) {
            (b as any).isClosed = true;
          }
        }

        const existing = buffer.get(liveTime);
        const isClosed = (existing as any)?.isClosed || Boolean(liveCandle.isClosed);
        if (existing) {
          buffer.set(liveTime, {
            time: liveTime,
            open: existing.open,
            high: (existing as any).isClosed
              ? existing.high
              : Math.max(existing.high, liveCandle.high, liveCandle.close),
            low: (existing as any).isClosed
              ? existing.low
              : Math.min(existing.low, liveCandle.low, liveCandle.close),
            close: (existing as any).isClosed ? existing.close : liveCandle.close,
            volume: Math.max(existing.volume ?? 0, liveCandle.volume ?? 0),
            ...(isClosed ? { isClosed: true } : {}),
          });
        } else {
          buffer.set(liveTime, {
            time: liveTime,
            open: liveCandle.open,
            high: liveCandle.high,
            low: liveCandle.low,
            close: liveCandle.close,
            volume: liveCandle.volume,
            ...(isClosed ? { isClosed: true } : {}),
          });
        }
      }
    }

    let combined = [...baseCandles];
    if (liveCandle && combined.length > 0) {
      const liveTime =
        liveCandle.time > 1e11
          ? Math.floor(liveCandle.time / 1000)
          : Math.floor(liveCandle.time);
      if (liveTime === lastHistoricalTime) {
        const lastIdx = combined.length - 1;
        const cur = combined[lastIdx]!;
        combined[lastIdx] = {
          ...cur,
          high: Math.max(cur.high, liveCandle.high, liveCandle.close),
          low: Math.min(cur.low, liveCandle.low, liveCandle.close),
          close: liveCandle.close,
          volume: Math.max(cur.volume ?? 0, liveCandle.volume ?? 0),
        };
      }
    }

    const bufferedBars = (Array.from(buffer.values()) as TradingCandle[]).sort((a, b) => a.time - b.time);
    for (const bar of bufferedBars) {
      combined = fillCandleGaps(combined, bar as unknown as LiveCandle, timeframe);
    }
    return combined;
  }, [baseCandles, liveCandle, timeframe]);
  // Stable indicator candles: only advance on bar close, new bar bucket, or throttled to >= 1000ms
  const [indicatorCandles, setIndicatorCandles] = useState<TradingCandle[]>(candles);
  const lastIndicatorTimeRef = useRef<number>(0);
  const lastIndicatorUpdateRef = useRef<number>(0);

  useEffect(() => {
    if (!candles.length) {
      if (indicatorCandles.length) setIndicatorCandles([]);
      return;
    }
    const lastBar = candles[candles.length - 1]!;
    const now = Date.now();
    const barTimeChanged = lastBar.time !== lastIndicatorTimeRef.current;
    const isThrottleExpired = now - lastIndicatorUpdateRef.current >= 1000;

    if (barTimeChanged || isThrottleExpired || liveCandle?.isClosed) {
      lastIndicatorTimeRef.current = lastBar.time;
      lastIndicatorUpdateRef.current = now;
      setIndicatorCandles(candles);
    }
  }, [candles, liveCandle?.isClosed, indicatorCandles.length]);
  const decimals = seriesData?.snapshot?.decimals ?? 2;
  // Lớp phủ vị thế mở (Levels, Markers, Ray segments) và lịch sử lệnh cũ (Markers, Segments, PnL)
  const tradeOverlays = useMemo(() => {
    return buildTradeOverlays({
      positions,
      history,
      symbol,
      candles: indicatorCandles,
      config: DEFAULT_TRADE_OVERLAY_CONFIG,
      decimals,
      isVi: locale === "vi",
    });
  }, [
    positions,
    history,
    symbol,
    indicatorCandles,
    decimals,
    locale,
  ]);
  // Phân tích Price Action trực tiếp từ chuỗi nến hiện tại
  const priceActionAnalysis = useMemo(() => {
    if (indicatorCandles && indicatorCandles.length >= 5) {
      return analyzePriceAction(indicatorCandles, decimals);
    }
    return null;
  }, [indicatorCandles, decimals]);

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
      return `BSL ${bsl.level.toFixed(decimals)} ${isVi ? "Chưa Lấy" : "Untaken"}`;
    }
    if (smcData?.drawOnLiquidity?.ssl) {
      const ssl = smcData.drawOnLiquidity.ssl;
      return `SSL ${ssl.level.toFixed(decimals)} ${isVi ? "Chưa Lấy" : "Untaken"}`;
    }
    if (smcData?.liquidity && smcData.liquidity.length > 0) {
      const l = smcData.liquidity[0];
      const type = l.side === "buy_side" ? "BSL" : "SSL";
      return `${type} ${l.level.toFixed(decimals)} ${l.swept ? (isVi ? "Quét" : "Swept") : (isVi ? "Chưa Lấy" : "Untaken")}`;
    }
    return isVi ? "Thanh khoản: Chờ xác nhận" : "Liquidity: Awaiting confirmation";
  }, [smcData, decimals, isVi]);

  // 3. ATR Volatility Chip (Mục 2.3 Playbook: Nén / Bình thường / Displacement)
  const atrVolatility = useMemo(() => {
    if (!atr || indicatorCandles.length === 0) return { label: "ATR: —", rel: 1, type: "normal" as const };
    const lastBar = indicatorCandles[indicatorCandles.length - 1];
    const range = Math.abs(lastBar.high - lastBar.low);
    const rel = range / atr;
    if (rel < 0.5) return { label: isVi ? `Nén (<0.5 ATR: ${rel.toFixed(2)}x)` : `Compression (<0.5 ATR: ${rel.toFixed(2)}x)`, rel, type: "compressed" as const };
    if (rel > 1.2) return { label: isVi ? `Displacement (>1.2 ATR: ${rel.toFixed(2)}x)` : `Displacement (>1.2 ATR: ${rel.toFixed(2)}x)`, rel, type: "displacement" as const };
    return { label: isVi ? `Bình thường (${rel.toFixed(2)}x ATR)` : `Normal (${rel.toFixed(2)}x ATR)`, rel, type: "normal" as const };
  }, [atr, indicatorCandles, isVi]);

  // 4. Killzone & Silver Bullet Chip
  const sessionBadge = useMemo(() => {
    const isSb = sessionData?.silverBullets?.some((sb: { active: boolean }) => sb.active);
    if (isSb) return { text: "Silver Bullet", active: true, isSb: true };
    const activeKz = sessionData?.killzones?.[0]?.label;
    if (activeKz) return { text: `Killzone: ${activeKz}`, active: true, isSb: false };
    if (sessionData?.isClosed) return { text: isVi ? "Thị trường đóng" : "Market Closed", active: false, isSb: false };
    return { text: isVi ? "Giữa phiên ICT" : "Mid ICT Session", active: false, isSb: false };
  }, [sessionData, isVi]);

  // 5. SMC Boxes (Clean Active FVG & OB) for TradingChart
  const chartLines = useMemo(() => {
    return buildCleanLines({
      adhd: seriesData?.indicators?.adhd,
      indicators,
      candles: indicatorCandles,
    });
  }, [seriesData?.indicators?.adhd, indicators, indicatorCandles]);

  // Giá thị trường hiện tại dùng chung cho SMC Boxes, Levels và Position HUD
  const currentPrice = useMemo(() => {
    return (
      smcData?.last ??
      seriesData?.snapshot?.last ??
      (indicatorCandles.length > 0 ? indicatorCandles[indicatorCandles.length - 1]?.close : 0) ??
      0
    );
  }, [smcData?.last, seriesData?.snapshot?.last, indicatorCandles]);

  // 5. SMC Boxes (Clean Active FVG & OB) for TradingChart
  const chartBoxes: TradingBox[] = useMemo(() => {
    return buildCleanBoxes({
      adhd: seriesData?.indicators?.adhd,
      candles: indicatorCandles,
      indicators,
      currentPrice,
    });
  }, [seriesData?.indicators?.adhd, indicators, currentPrice, indicatorCandles]);

  // 6. Clean Levels: Dealing Range Equilibrium (50% EQ), S/R, Liquidity (BSL/SSL), Pivot P
  const chartLevels: TradingLevel[] = useMemo(() => {
    return buildCleanLevels({
      adhd: seriesData?.indicators?.adhd,
      pivot: seriesData?.indicators?.pivot,
      currentPrice,
      indicators,
    });
  }, [seriesData?.indicators, indicators, currentPrice, indicatorCandles]);

  // 7. Clean Structure Event Markers (MSS / BOS / CHoCH)
  const chartMarkers: TradingMarker[] = useMemo(() => {
    return buildCleanMarkers({
      adhd: seriesData?.indicators?.adhd,
      indicators,
      candleData: indicatorCandles,
    });
  }, [seriesData?.indicators?.adhd, indicators, indicatorCandles]);
  // 8. TradingView-Style Segments (BOS / CHoCH / MSS / Liquidity)
  const chartSegments: TradingSegment[] = useMemo(() => {
    return buildCleanSegments({
      adhd: seriesData?.indicators?.adhd,
      pivot: seriesData?.indicators?.pivot,
      indicators,
      candles: indicatorCandles,
    });
  }, [seriesData?.indicators?.adhd, seriesData?.indicators?.pivot, indicators, indicatorCandles]);

  // 9. Zigzag Swing Polyline (HH / HL / LH / LL)
  const chartPolylines: TradingPolyline[] = useMemo(() => {
    return buildCleanPolylines({
      swings: smcData?.swings,
      indicators,
      candles: indicatorCandles,
    });
  }, [smcData?.swings, indicators, indicatorCandles]);

  // 10. Bollinger Bands / Indicator Clouds
  const chartBands: TradingBand[] = useMemo(() => {
    const rawIndicators = seriesData?.indicators as
      | (DeskSeriesIndicators & {
          bb?: {
            upper?: Array<{ time: number; value: number }>;
            lower?: Array<{ time: number; value: number }>;
          };
        })
      | undefined;
    const bb = rawIndicators?.bb;
    if (!bb || !bb.upper || !bb.lower) return [];
    return buildCleanBands({
      lines: [
        { key: "bb-upper", data: bb.upper },
        { key: "bb-lower", data: bb.lower },
      ],
      indicators,
    });
  }, [seriesData?.indicators, indicators]);

  // Gộp các mức SMC/Pivot cùng các đường vị thế thực tế
  const combinedLevels = useMemo(() => {
    return [...chartLevels, ...tradeOverlays.levels];
  }, [chartLevels, tradeOverlays.levels]);

  // Gộp structure markers cùng trade markers (được sắp xếp theo thời gian)
  const combinedMarkers = useMemo(() => {
    return [...chartMarkers, ...tradeOverlays.markers].sort(
      (a, b) => a.time - b.time
    );
  }, [chartMarkers, tradeOverlays.markers]);

  // Gộp structure segments cùng trade segments (rays & entry->exit lines)
  const combinedSegments = useMemo(() => {
    return [...chartSegments, ...tradeOverlays.segments];
  }, [chartSegments, tradeOverlays.segments]);


  return (
    <div
      className={cn(
        "liquid-glass-panel h-full w-full overflow-hidden flex flex-col rounded-lg",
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
          defaultSize="68%"
          minSize="40%"
          className="flex flex-col min-h-0"
        >
          {/* Header Bar với 3 Chip tinh gọn (Bias, ATR, Killzone) & Timeframe Selector */}
          {/* Header Bar với 4 Chip Liquid Glass & Timeframe Selector */}
          <div className="flex items-center justify-between px-2 sm:px-2.5 py-1 min-h-[34px] border-b border-border/50 shrink-0 bg-background/50">
            <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto scrollbar-none py-0.5">
              {/* Interactive Symbol Quick Selector Popover */}
              <Popover
                open={symbolPopoverOpen}
                onOpenChange={(open) => {
                  setSymbolPopoverOpen(open);
                  if (!open) setSymbolSearch("");
                }}
              >
                <PopoverTrigger asChild>
                  <button
                    type="button"
                    className="inline-flex items-center gap-1.5 py-0.5 px-2 h-7 rounded-md border border-border/60 bg-muted/40 text-xs font-mono hover:bg-muted/70 hover:border-primary/40 transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary cursor-pointer shrink-0"
                    title="Đổi cặp giao dịch"
                  >
                    <CandlestickChartIcon className="size-3.5 text-primary shrink-0" />
                    <span className="font-bold text-foreground">{symbol}</span>
                    {liveCandle?.close ? (
                      <span className="text-[11px] font-mono font-bold text-bull bg-bull/10 border border-bull/20 px-1.5 py-0.5 rounded">
                        {liveCandle.close.toFixed(decimals)}
                      </span>
                    ) : null}
                    <ChevronDownIcon className="size-3 text-muted-foreground" />
                  </button>
                </PopoverTrigger>
                <PopoverContent align="start" className="w-64 sm:w-72 p-2 rounded-xl glass-elevated z-50">
                  {/* Search Input Bar */}
                  <div className="relative flex items-center mb-2 px-2 py-1.5 rounded-lg bg-muted/40 border border-border/60 focus-within:border-primary/50 focus-within:ring-1 focus-within:ring-primary/30 transition-all">
                    <SearchIcon className="size-3.5 text-muted-foreground shrink-0 mr-1.5" />
                    <input
                      type="text"
                      value={symbolSearch}
                      onChange={(e) => setSymbolSearch(e.target.value)}
                      placeholder={isVi ? "Tìm cặp (XAU, EUR, BTC...)" : "Search pair (XAU, EUR, BTC...)"}
                      className="w-full bg-transparent text-xs font-mono text-foreground placeholder:text-muted-foreground/70 focus:outline-none"
                      autoFocus
                    />
                    {symbolSearch && (
                      <button
                        type="button"
                        onClick={() => setSymbolSearch("")}
                        className="text-muted-foreground hover:text-foreground text-[10px] px-1 py-0.5 rounded cursor-pointer"
                        title={isVi ? "Xóa tìm kiếm" : "Clear search"}
                      >
                        ✕
                      </button>
                    )}
                  </div>

                  <div className="flex items-center justify-between pb-1 px-1 border-b border-border/50 mb-1 text-[10.5px] font-semibold text-muted-foreground">
                    <span>{isVi ? `Danh sách cặp (${filteredSymbols.length})` : `Pairs (${filteredSymbols.length})`}</span>
                    <span className="text-[9px] font-mono">{isVi ? "Cuộn để xem thêm" : "Scroll for more"}</span>
                  </div>

                  {/* Scrollable Symbol List */}
                  <div className="flex flex-col gap-0.5 max-h-64 overflow-y-auto scrollbar-thin pr-0.5">
                    {filteredSymbols.length > 0 ? (
                      filteredSymbols.map((item) => (
                        <button
                          key={item.symbol}
                          type="button"
                          onClick={() => handleSymbolChange(item.symbol)}
                          className={cn(
                            "flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs transition-colors text-left cursor-pointer",
                            item.symbol === symbol
                              ? "bg-primary/15 text-primary font-bold border border-primary/30"
                              : "text-foreground hover:bg-muted/60"
                          )}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="font-mono font-semibold">{item.symbol}</span>
                            <span className="text-[10px] text-muted-foreground truncate">{item.name}</span>
                          </div>
                          <span className="text-[9px] font-mono text-muted-foreground/80 shrink-0 bg-muted/50 px-1.5 py-0.5 rounded border border-border/40">
                            {item.cat}
                          </span>
                        </button>
                      ))
                    ) : (
                      <div className="py-6 text-center text-xs text-muted-foreground">
                        {isVi ? `Không tìm thấy cặp "${symbolSearch}"` : `No pairs found for "${symbolSearch}"`}
                      </div>
                    )}
                  </div>

                  {/* Quick Shortcut to Command Palette */}
                  <button
                    type="button"
                    onClick={() => {
                      setSymbolPopoverOpen(false);
                      setSymbolSearch("");
                      window.dispatchEvent(
                        new KeyboardEvent("keydown", { key: "k", metaKey: true, bubbles: true })
                      );
                    }}
                    className="w-full mt-2 pt-1.5 border-t border-border/60 flex items-center justify-center gap-1.5 text-[11px] text-primary hover:underline cursor-pointer"
                  >
                    <SearchIcon className="size-3" />
                    <span>{isVi ? "Mở Command Palette (⌘K)" : "Open Command Palette (⌘K)"}</span>
                  </button>
                </PopoverContent>
              </Popover>

              {/* Timeframe Dropdown Popover for Mobile/Tablet (< sm) */}
              <Popover open={tfPopoverOpen} onOpenChange={setTfPopoverOpen}>
                <PopoverTrigger asChild>
                  <button
                    type="button"
                    className="sm:hidden inline-flex items-center gap-1 py-0.5 px-1.5 h-7 rounded-md border border-border/60 bg-muted/40 text-[10.5px] font-mono hover:bg-muted/70 hover:border-primary/40 transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary cursor-pointer shrink-0"
                    title={isVi ? "Đổi khung thời gian" : "Change timeframe"}
                  >
                    <span className="text-foreground font-semibold uppercase">{timeframe}</span>
                    <ChevronDownIcon className="size-3 text-muted-foreground" />
                  </button>
                </PopoverTrigger>
                <PopoverContent align="start" className="w-48 p-2 rounded-xl glass-elevated z-50">
                  <div className="pb-1.5 px-1 border-b border-border/60 mb-1.5 text-[11px] font-semibold text-muted-foreground">
                    {isVi ? "Khung thời gian (SMC)" : "Timeframes (SMC)"}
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
                      ? "text-bull border-bull/40 bg-bull/10"
                      : structureBias.type === "bear"
                        ? "text-bear border-bear/40 bg-bear/10"
                        : "text-muted-foreground border-border/50 bg-muted/40"
                  )}
                  title={isVi ? "Cấu trúc & Bias theo mục 3.2 Playbook" : "Structure & Bias (Playbook 3.2)"}
                >
                  {structureBias.text}
                </span>

                {/* 2. Thanh khoản gần nhất */}
                <span
                  className="hidden md:inline-flex text-[10px] font-mono px-2 py-0.5 rounded-full border border-border/50 bg-muted/30 text-foreground font-medium shrink-0"
                  title={isVi ? "Thanh khoản mục tiêu theo mục 4.4 Playbook" : "Target Liquidity (Playbook 4.4)"}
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
                        ? "text-amber-900 dark:text-amber-300 border-amber-500/40 bg-amber-500/15 dark:bg-amber-500/20 font-bold"
                        : "text-muted-foreground border-border/50 bg-muted/30"
                  )}
                  title={isVi ? "Biến động ATR(14) theo mục 2.3 Playbook" : "ATR(14) Volatility (Playbook 2.3)"}
                >
                  {atrVolatility.label}
                </span>

                {/* 4. Killzone & Silver Bullet */}
                <span
                  className={cn(
                    "hidden lg:inline-flex text-[10px] px-2 py-0.5 rounded-full border shrink-0 font-mono items-center gap-1",
                    sessionBadge.isSb
                      ? "border-primary/50 bg-primary/15 text-primary font-bold"
                      : sessionBadge.active
                        ? "border-primary/35 bg-primary/10 text-primary font-medium"
                        : "border-border/50 bg-muted/30 text-muted-foreground"
                  )}
                  title={isVi ? "Trạng thái phiên giao dịch và Silver Bullet theo mục 5 Playbook" : "Session & Silver Bullet status (Playbook 5)"}
                >
                  {sessionBadge.active && <span className="size-1.5 rounded-full bg-primary animate-pulse" />}
                  {sessionBadge.text}
                </span>
              </div>
            </div>

            {/* Indicator Presets & Quick Timeframe Pills */}
            {/* Indicator Presets & Quick Timeframe Pills & Maximize Chart Toggle */}
            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              <IndicatorToggles
                value={indicators}
                onChange={handleIndicatorsChange}
                compact
              />

              <div className="hidden sm:flex items-center shrink-0">
                <TimeframeBar
                  timeframe={timeframe}
                  onTimeframeChange={handleTimeframeChange}
                />
              </div>
              <div
                className="hidden sm:inline-flex items-center gap-1.5 px-2 py-0.5 h-7 rounded-md border border-border/60 bg-muted/40 font-mono text-xs text-foreground font-semibold shrink-0 cursor-default"
                title={isVi ? "Thời gian còn lại của nến hiện tại" : "Current candle countdown"}
              >
                <ClockIcon className="size-3 text-primary animate-pulse shrink-0" />
                <span className="tabular-nums">{countdownStr}</span>
              </div>

              {/* Synchronized Auto Refresh Dropdown (shared with Portfolio) */}
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    className="inline-flex items-center gap-1.5 px-2 py-0.5 h-7 rounded-md border border-border/60 bg-muted/40 font-mono text-xs text-foreground hover:bg-muted/70 hover:border-primary/40 transition-colors cursor-pointer shrink-0"
                    title={locale === "vi" ? "Chu kỳ làm mới MT5 (đồng bộ Portfolio)" : "MT5 Refresh Interval (sync with Portfolio)"}
                  >
                    <TimerIcon className="size-3 text-primary" />
                    <span className="font-semibold">
                      {autoRefreshSec === 0 ? (locale === "vi" ? "Tắt" : "Off") : `${autoRefreshSec}s`}
                    </span>
                    <ChevronDownIcon className="size-3 text-muted-foreground opacity-60" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-40 font-mono text-xs p-1 rounded-xl glass-elevated z-50">
                  <DropdownMenuLabel className="font-sans text-[11px] text-muted-foreground font-semibold px-2 py-1.5">
                    {locale === "vi" ? "Tự động làm mới MT5" : "MT5 Auto Refresh"}
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  {AUTO_REFRESH_OPTIONS.map((sec) => (
                    <DropdownMenuItem
                      key={sec}
                      onClick={() => setAutoRefreshSec(sec)}
                      className={cn(
                        "flex items-center justify-between px-2.5 py-1.5 cursor-pointer rounded-md text-xs",
                        autoRefreshSec === sec && "font-bold text-primary bg-primary/10"
                      )}
                    >
                      <span>
                        {sec === 0
                          ? (locale === "vi" ? "Tắt (Thủ công)" : "Off (Manual)")
                          : `${sec}s (${sec} ${locale === "vi" ? "giây" : "sec"})`}
                      </span>
                      {autoRefreshSec === sec && <CheckIcon className="size-3.5 text-primary" />}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>

              {/* Maximize / Restore Chart Button */}
              <button
                type="button"
                onClick={toggleMaximizeChart}
                className={cn(
                  "hidden sm:inline-flex items-center justify-center size-7 rounded-md border transition-colors cursor-pointer shrink-0",
                  isChartMaximized
                    ? "border-primary/40 text-primary bg-primary/10 hover:bg-primary/20"
                    : "border-border/60 text-muted-foreground hover:text-foreground hover:bg-muted/60"
                )}
                title={isChartMaximized ? "Phục hồi bảng dưới" : "Tối đa hóa biểu đồ"}
                aria-label={isChartMaximized ? "Phục hồi bảng dưới" : "Tối đa hóa biểu đồ"}
              >
                {isChartMaximized ? (
                  <Minimize2Icon className="size-3.5" />
                ) : (
                  <Maximize2Icon className="size-3.5" />
                )}
              </button>
            </div>
          </div>

          {/* Chart Canvas */}
          <div className="flex-1 w-full min-h-0 relative p-0 sm:p-0.5">
            {/* On-Chart Position HUD Overlay (Top-10 Left-3 để không đè lên OHLC legend tại Top-2) */}
            {currentSymbolPositions.length > 0 && (
              <div className="absolute top-10 left-3 z-20 pointer-events-auto flex flex-col gap-1 max-w-[calc(100%-1.5rem)] sm:max-w-md animate-in fade-in-50 duration-200">
                {currentSymbolPositions.length === 1 ? (() => {
                  const pos = currentSymbolPositions[0];
                  const isBuy = pos.type === "BUY";
                  const isProfit = pos.profit >= 0;
                  const ptsDiff = currentPrice > 0
                    ? (isBuy ? currentPrice - pos.openPrice : pos.openPrice - currentPrice)
                    : null;
                  const ptsFormatted = ptsDiff !== null
                    ? `${ptsDiff >= 0 ? "+" : ""}${ptsDiff.toFixed(decimals > 2 ? 1 : 2)} pts`
                    : null;

                  return (
                    <div
                      key={`chart-pos-hud-${pos.ticket}`}
                      className="inline-flex items-center gap-1.5 sm:gap-2 px-2 sm:px-2.5 h-7 rounded-lg border border-border/70 bg-background/85 backdrop-blur-md shadow-[var(--glass-shadow)] text-xs font-mono select-none"
                    >
                      <span
                        className={cn(
                          "px-1.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider border",
                          isBuy
                            ? "bg-bull/20 text-bull border-bull/30"
                            : "bg-bear/20 text-bear border-bear/30"
                        )}
                      >
                        {pos.type} {pos.volume}L
                      </span>
                      <span className="text-muted-foreground text-[11px] tabular-nums">
                        @{pos.openPrice.toFixed(decimals)}
                      </span>
                      <span className="text-muted-foreground/40 text-[10px]">•</span>
                      <span
                        className={cn(
                          "font-bold text-[11px] tabular-nums",
                          isProfit ? "text-bull" : "text-bear"
                        )}
                      >
                        {isProfit ? "+" : ""}${pos.profit.toFixed(2)}
                        {ptsFormatted && (
                          <span className="ml-1 font-normal opacity-85">({ptsFormatted})</span>
                        )}
                      </span>
                      <button
                        type="button"
                        onClick={handleOpenPositionsTab}
                        className="ml-0.5 p-0.5 rounded hover:bg-muted/60 text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                        title={locale === "vi" ? "Xem chi tiết tab Vị Thế" : "View positions tab"}
                      >
                        <ExternalLinkIcon className="size-3" />
                      </button>
                    </div>
                  );
                })() : (() => {
                  const totalVol = currentSymbolPositions.reduce((sum, p) => sum + p.volume, 0);
                  const totalProfit = currentSymbolPositions.reduce((sum, p) => sum + p.profit, 0);
                  const avgPrice = totalVol > 0
                    ? currentSymbolPositions.reduce((sum, p) => sum + p.openPrice * p.volume, 0) / totalVol
                    : 0;
                  const isProfit = totalProfit >= 0;

                  return (
                    <div className="flex flex-col gap-1">
                      {/* Summary Pill */}
                      <div className="inline-flex items-center gap-1.5 sm:gap-2 px-2 sm:px-2.5 h-7 rounded-lg border border-border/70 bg-background/85 backdrop-blur-md shadow-[var(--glass-shadow)] text-xs font-mono select-none">
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-primary/20 text-primary border border-primary/30">
                          {currentSymbolPositions.length} {locale === "vi" ? "VỊ THẾ" : "POS"} • {totalVol.toFixed(2)}L
                        </span>
                        <span className="text-muted-foreground text-[11px] tabular-nums">
                          @{avgPrice.toFixed(decimals)}
                        </span>
                        <span className="text-muted-foreground/40 text-[10px]">•</span>
                        <span
                          className={cn(
                            "font-bold text-[11px] tabular-nums",
                            isProfit ? "text-bull" : "text-bear"
                          )}
                        >
                          Net: {isProfit ? "+" : ""}${totalProfit.toFixed(2)}
                        </span>
                        <button
                          type="button"
                          onClick={() => setIsPositionHudExpanded((v) => !v)}
                          className="p-0.5 rounded hover:bg-muted/60 text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                          title={isPositionHudExpanded ? (locale === "vi" ? "Thu gọn" : "Collapse") : (locale === "vi" ? "Xem từng vị thế" : "Expand details")}
                        >
                          <ChevronDownIcon
                            className={cn(
                              "size-3.5 transition-transform duration-200",
                              isPositionHudExpanded && "rotate-180 text-primary"
                            )}
                          />
                        </button>
                        <button
                          type="button"
                          onClick={handleOpenPositionsTab}
                          className="p-0.5 rounded hover:bg-muted/60 text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                          title={locale === "vi" ? "Xem chi tiết tab Vị Thế" : "View positions tab"}
                        >
                          <ExternalLinkIcon className="size-3" />
                        </button>
                      </div>

                      {/* Expanded Position Chips */}
                      {isPositionHudExpanded && (
                        <div className="flex flex-col gap-1 pl-1 max-h-48 overflow-y-auto scrollbar-none animate-in fade-in-50 slide-in-from-top-1">
                          {currentSymbolPositions.map((pos) => {
                            const isBuy = pos.type === "BUY";
                            const isPosProfit = pos.profit >= 0;
                            const ptsDiff = currentPrice > 0
                              ? (isBuy ? currentPrice - pos.openPrice : pos.openPrice - currentPrice)
                              : null;
                            const ptsFormatted = ptsDiff !== null
                              ? `${ptsDiff >= 0 ? "+" : ""}${ptsDiff.toFixed(decimals > 2 ? 1 : 2)} pts`
                              : null;

                            return (
                              <div
                                key={`chart-pos-hud-${pos.ticket}`}
                                className="inline-flex items-center gap-1.5 sm:gap-2 px-2 sm:px-2.5 h-6 rounded-md border border-border/60 bg-background/80 backdrop-blur-md text-[11px] font-mono select-none"
                              >
                                <span
                                  className={cn(
                                    "px-1 py-0.2 rounded text-[9.5px] font-bold uppercase",
                                    isBuy
                                      ? "bg-bull/20 text-bull border border-bull/30"
                                      : "bg-bear/20 text-bear border border-bear/30"
                                  )}
                                >
                                  {pos.type} {pos.volume}L
                                </span>
                                <span className="text-muted-foreground text-[10px] tabular-nums">
                                  #{pos.ticket} @{pos.openPrice.toFixed(decimals)}
                                </span>
                                <span
                                  className={cn(
                                    "font-semibold text-[10.5px] tabular-nums ml-auto",
                                    isPosProfit ? "text-bull" : "text-bear"
                                  )}
                                >
                                  {isPosProfit ? "+" : ""}${pos.profit.toFixed(2)}
                                  {ptsFormatted && (
                                    <span className="ml-1 font-normal opacity-80 text-[10px]">({ptsFormatted})</span>
                                  )}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })()}
              </div>
            )}

            {candles.length > 0 ? (
              <>
                <TradingChart
                  key={`${symbol}-${timeframe}`}
                  candles={candles}
                  lines={chartLines}
                  boxes={chartBoxes}
                  segments={combinedSegments}
                  polylines={chartPolylines}
                  bands={chartBands}
                  levels={combinedLevels}
                  markers={combinedMarkers}
                  fitContainerHeight={true}
                  decimals={decimals}
                  visibleBars={140}
                  className="h-full w-full"
                  countdown={countdownStr}
                />
                <AdhdPerformanceHud
                  adhd={seriesData?.indicators?.adhd}
                  showMtfDash={indicators.mtf_dash}
                  currentTimeframe={timeframe}
                  onSelectTimeframe={handleTimeframeChange}
                  className="right-[72px] sm:right-[76px] top-3"
                />
              </>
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
          defaultSize="32%"
          minSize="15%"
          collapsible={true}
          collapsedSize="0%"
          panelRef={bottomPanelRef}
          onResize={(size) => {
            setIsChartMaximized(size.asPercentage <= 2);
          }}
          className="flex flex-col min-h-0 bg-background/40"
        >
          {/* Unified Pro Dock Header (32px h-8) */}
          <div className="flex items-center justify-between px-2 sm:px-2.5 border-b border-border/50 shrink-0 h-8 bg-card/50 text-xs gap-2 select-none">
            {/* Left: Tab Switcher & Inline Metrics */}
            <div className="flex items-center gap-1.5 min-w-0 overflow-x-auto scrollbar-none py-0.5">
              {/* Tab: Open Positions */}
              <button
                type="button"
                onClick={() => setActiveBottomTab("positions")}
                className={cn(
                  "flex items-center gap-1.5 px-2 py-0.5 rounded text-[11px] font-semibold transition-all shrink-0 whitespace-nowrap cursor-pointer",
                  activeBottomTab === "positions"
                    ? "liquid-glass-chip bg-primary/15 text-primary border-primary/40 shadow-xs"
                    : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
                )}
              >
                <LayersIcon className="size-3.5" />
                <span className="hidden sm:inline">{isVi ? `Vị Thế Đang Mở (${positions.length})` : `Open Positions (${positions.length})`}</span>
                <span className="sm:hidden">{isVi ? `Vị Thế (${positions.length})` : `Positions (${positions.length})`}</span>
              </button>

              {/* Tab: History Trades */}
              <button
                type="button"
                onClick={() => setActiveBottomTab("history")}
                className={cn(
                  "flex items-center gap-1.5 px-2 py-0.5 rounded text-[11px] font-semibold transition-all shrink-0 whitespace-nowrap cursor-pointer",
                  activeBottomTab === "history"
                    ? "liquid-glass-chip bg-primary/15 text-primary border-primary/40 shadow-xs"
                    : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
                )}
              >
                <HistoryIcon className="size-3.5" />
                <span className="hidden sm:inline">{isVi ? `Lịch Sử Vị Thế (${history.length})` : `Trade History (${history.length})`}</span>
                <span className="sm:hidden">{isVi ? `Lịch Sử (${history.length})` : `History (${history.length})`}</span>
              </button>

              {/* Vertical divider */}
              <div className="h-3.5 w-px bg-border/60 shrink-0 mx-0.5" />

              {/* Live Inline Metrics according to active tab */}
              {activeBottomTab === "positions" ? (
                <div className="flex items-center gap-1.5 sm:gap-2 text-[11px] text-muted-foreground shrink-0 whitespace-nowrap">
                  <span>
                    {filteredDockPositions.length !== positions.length ? (
                      <span>
                        <strong className="text-foreground">{filteredDockPositions.length}</strong>/{positions.length} pos
                      </span>
                    ) : (
                      <span>
                        <strong className="text-foreground">{positions.length}</strong> pos
                      </span>
                    )}
                  </span>
                  <span className="text-border/60">·</span>
                  <span>
                    Vol: <span className="font-semibold text-foreground font-mono">{dockPositionsVolume.toFixed(2)}L</span>
                  </span>
                  <div
                    className={cn(
                      "px-1.5 py-0.5 rounded text-[10.5px] font-bold font-mono inline-flex items-center",
                      dockPositionsProfit >= 0
                        ? "bg-bull/15 text-bull border border-bull/20"
                        : "bg-bear/15 text-bear border border-bear/20"
                    )}
                  >
                    <span>{dockPositionsProfit >= 0 ? "+" : ""}${dockPositionsProfit.toFixed(2)}</span>
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-1.5 sm:gap-2 text-[11px] text-muted-foreground shrink-0 whitespace-nowrap">
                  <span>
                    {filteredDockHistory.length !== history.length ? (
                      <span>
                        <strong className="text-foreground">{filteredDockHistory.length}</strong>/{history.length} {locale === "vi" ? "đóng" : "closed"}
                      </span>
                    ) : (
                      <span>
                        <strong className="text-foreground">{history.length}</strong> {locale === "vi" ? "đóng" : "closed"}
                      </span>
                    )}
                  </span>
                  <span className="text-border/60">·</span>
                  <span>
                    WR: <span className="font-semibold text-bull font-mono">{dockHistoryWinRate.toFixed(1)}%</span>
                  </span>
                  <div
                    className={cn(
                      "px-1.5 py-0.5 rounded text-[10.5px] font-bold font-mono inline-flex items-center",
                      dockHistoryNetPnl >= 0
                        ? "bg-bull/15 text-bull border border-bull/20"
                        : "bg-bear/15 text-bear border border-bear/20"
                    )}
                  >
                    <span>{dockHistoryNetPnl >= 0 ? "+" : ""}${dockHistoryNetPnl.toFixed(2)}</span>
                  </div>
                </div>
              )}
            </div>

            {/* Right: Search, Pop-out, Collapse/Expand */}
            <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
              {/* Quick Search */}
              <div className="relative flex items-center">
                <SearchIcon className="absolute left-2 size-3 text-muted-foreground pointer-events-none" />
                <input
                  type="text"
                  placeholder={locale === "vi" ? "Lọc mã / ticket..." : "Search..."}
                  value={dockSearchTerm}
                  onChange={(e) => setDockSearchTerm(e.target.value)}
                  className="w-28 sm:w-40 h-6 text-[11px] rounded border border-border/40 bg-background/60 pl-6 pr-5 text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary/50"
                />
                {dockSearchTerm && (
                  <button
                    type="button"
                    onClick={() => setDockSearchTerm("")}
                    className="absolute right-1.5 p-0.5 text-muted-foreground hover:text-foreground cursor-pointer"
                    title={locale === "vi" ? "Xóa tìm kiếm" : "Clear search"}
                  >
                    <XIcon className="size-2.5" />
                  </button>
                )}
              </div>

              {/* Collapse / Expand Toggle */}
              <button
                type="button"
                onClick={toggleMaximizeChart}
                className="inline-flex items-center justify-center size-6 rounded border border-border/40 bg-background/40 hover:bg-muted/60 text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                title={isChartMaximized ? (locale === "vi" ? "Mở rộng bảng dưới" : "Expand dock") : (locale === "vi" ? "Thu gọn bảng dưới" : "Collapse dock")}
                aria-label={isChartMaximized ? (locale === "vi" ? "Mở rộng bảng dưới" : "Expand dock") : (locale === "vi" ? "Thu gọn bảng dưới" : "Collapse dock")}
              >
                {isChartMaximized ? (
                  <ChevronUpIcon className="size-3.5" />
                ) : (
                  <ChevronDownIcon className="size-3.5" />
                )}
              </button>
            </div>
          </div>

          {/* Tab Content with Localized Scroll / Flattened Container */}
          {activeBottomTab === "positions" && (
            <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
              <OpenPositionsTable
                positions={positions}
                searchTerm={dockSearchTerm}
                hideToolbar
                variant="terminal"
                onSelectSymbol={handleSymbolChange}
              />
            </div>
          )}

          {activeBottomTab === "history" && (
            <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
              <Suspense
                fallback={
                  <div className="flex-1 flex items-center justify-center text-xs text-muted-foreground animate-pulse">
                    Đang tải lịch sử giao dịch...
                  </div>
                }
              >
                <HistoryTradesTable
                  history={history}
                  account={account}
                  searchTerm={dockSearchTerm}
                  hideToolbar
                  variant="terminal"
                  onSelectSymbol={handleSymbolChange}
                />
              </Suspense>
            </div>
          )}
        </ResizablePanel>
      </ResizablePanelGroup>
    </div>
  );
}
