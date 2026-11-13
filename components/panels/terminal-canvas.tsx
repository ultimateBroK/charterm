"use client";

import { useMemo, useState, useEffect, useRef, useCallback, lazy, Suspense, memo } from "react";
import { motion } from "motion/react";
import { ARC_SPRING, SPRING_SNAPPY } from "@/lib/motion";
import { useLocation, useNavigate } from "@tanstack/react-router";
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "@/components/ui/resizable";
import { useGroupRef, usePanelRef, type Layout, type LayoutChangedMeta } from "react-resizable-panels";
import { OpenPositionsTable } from "@/components/mt5/open-positions-table";
const HistoryTradesTable = lazy(() =>
  import("@/components/mt5/history-trades-table").then((m) => ({ default: m.HistoryTradesTable }))
);
import { useDeskFetch } from "@/hooks/use-desk-fetch";
import type {
  DeskSeriesIndicators,
  DeskSeriesResponse,
  DeskSmcResponse,
  DeskSessionResponse,
  DeskCalendarResponse,
} from "@/lib/desk";
import type { Mt5Position, Mt5AccountSummary, Mt5HistoryTrade } from "@/lib/mt5/types";
import { AuroraChart } from "@/components/charts/aurora-chart";
import type {
  TradingBand,
  TradingBox,
  TradingCandle,
  TradingLevel,
  TradingMarker,
  TradingPolyline,
  TradingSegment,
  TimelineMark,
} from "@/lib/charts/types";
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
  loadTradeOverlayPrefs,
  saveTradeOverlayPrefs,
  type TradeOverlayConfig,
} from "@/lib/desk/trade-overlays";
import { ChartSettingsDialog } from "@/components/desk/chart-settings-dialog";
import { ChartTemplateButton } from "@/components/desk/chart-template-button";
import { ALL_TIMEFRAMES, TimeframeBar } from "@/components/desk/timeframe-bar";
import { useCandleStream } from "@/lib/forex/use-candle-stream";
import { isSymbolMarketClosed } from "@/lib/forex/market-schedule";
import {
  useTerminalStreamData,
  useTerminalAnnotations,
} from "./terminal-canvas/index";
import { useBarReplay } from "./terminal-canvas/use-bar-replay";
import { ReplayToolbar } from "./terminal-canvas/replay-toolbar";

import {
  type DrawingToolType,
  type MagnetMode,
  type UserDrawing,
  convertDrawingsToPrimitives,
  snapToCandleOHLC,
} from "./terminal-canvas/drawing-tools";
import { CandleCountdownBadge } from "@/components/desk/candle-countdown-badge";
import { useTheme } from "@/components/theme-provider";
import { useI18n } from "@/lib/i18n";
import { LAB_SETTINGS_KEY, persistDataSourceToServer } from "@/lib/lab-settings";
import { getMigratedLocalStorageItem } from "@/lib/common/storage";
import { useMt5AutoRefresh } from "@/lib/mt5/use-mt5-auto-refresh";
import { fillCandleGaps, normalizeTimeframe, TIMEFRAME_MS, type LiveCandle } from "@/lib/forex/candle-aggregator";
import { DEFAULT_FOREX_DATA_SOURCE, type ForexDataSource } from "@/lib/forex/data-source";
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
  SlidersHorizontalIcon,
  TimerIcon,
  XIcon,
  MoonIcon,
  EllipsisIcon,
} from "lucide-react";
import { ChartMarketStatusBadge } from "@/components/charts/chart-market-status-badge";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { NumberFlow } from "@/components/ui/number-flow";
import {
  chartPanelMinSize,
  dockStripPx,
  isPhoneLayoutViewport,
  visibleBarsForWidth,
} from "@/lib/desk/chart-viewport";
import {
  type IndicatorVisibility,
  DEFAULT_INDICATORS,
} from "@/lib/desk/indicator-profiles";
import {
  loadIndicatorPrefs,
  saveIndicatorPrefs,
} from "@/lib/desk/indicator-profiles";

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
  serverOffsetHours?: number;
};

const PANEL_IDS = ["chart", "bottom"];
const TERMINAL_LAYOUT_STORAGE_KEY = `react-resizable-panels:desk-terminal-layout:${PANEL_IDS.join(":")}`;
const DEFAULT_TERMINAL_LAYOUT: Layout = { chart: 68, bottom: 32 };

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
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme !== "light";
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
  const [indicators, setIndicators] =
    useState<IndicatorVisibility>(DEFAULT_INDICATORS);

  useEffect(() => {
    setIndicators(loadIndicatorPrefs());
  }, []);

  const handleIndicatorsChange = (next: IndicatorVisibility) => {
    setIndicators(next);
    saveIndicatorPrefs(next);
  };

  const [chartSettingsOpen, setChartSettingsOpen] = useState(false);
  const [chartSettingsTab, setChartSettingsTab] = useState<"feed" | "indicators" | "overlays">("feed");
  const [tradeOverlayConfig, setTradeOverlayConfig] = useState<TradeOverlayConfig>(() => loadTradeOverlayPrefs());

  const handleTradeOverlayConfigChange = useCallback((nextConfig: TradeOverlayConfig) => {
    setTradeOverlayConfig(nextConfig);
    saveTradeOverlayPrefs(nextConfig);
  }, []);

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

  // P2 gate: SSR-safe layout persistence without hydration mismatch.
  // Always render DEFAULT_TERMINAL_LAYOUT ({ chart: 68, bottom: 32 }) on SSR & initial client hydration
  // so Panel always mounts with flex-basis: 0px & flex-shrink: 1, then restore saved layout in useEffect.
  const panelGroupRef = useGroupRef();
  const bottomPanelRef = usePanelRef();
  const [isChartMaximized, setIsChartMaximized] = useState(false);
  const [isTogglingMaximize, setIsTogglingMaximize] = useState(false);
  const [dockStrip, setDockStrip] = useState(32);
  const [chartMin, setChartMin] = useState<"58%" | "40%">("40%");
  const [chartVisibleBars, setChartVisibleBars] = useState(140);
  const dockStripRef = useRef(32);

  const ensurePanelFlexBasisZero = useCallback(() => {
    if (typeof document === "undefined") return;
    for (const panelId of PANEL_IDS) {
      const el = document.getElementById(panelId);
      if (el && el.hasAttribute("data-panel")) {
        if (el.style.flexBasis !== "0px" && el.style.flexBasis !== "0%") {
          el.style.flexBasis = "0px";
        }
        if (el.style.flexShrink !== "1") {
          el.style.flexShrink = "1";
        }
      }
    }
  }, []);

  useEffect(() => {
    const readViewport = () => {
      const width = window.innerWidth;
      const height = window.innerHeight;
      const coarse = window.matchMedia("(pointer: coarse)").matches;
      const phone = isPhoneLayoutViewport(width, height);
      const strip = dockStripPx(width, height, coarse);
      dockStripRef.current = strip;
      setDockStrip(strip);
      setChartMin(chartPanelMinSize(width, height));
      setChartVisibleBars((prev) => {
        const next = visibleBarsForWidth(width);
        return prev === next ? prev : next;
      });
      return { phone, strip };
    };

    const applySavedLayout = () => {
      ensurePanelFlexBasisZero();
      const { phone, strip } = readViewport();
      const bucket = phone ? "phone" : "desk";
      try {
        const key = `${TERMINAL_LAYOUT_STORAGE_KEY}:${bucket}`;
        let raw = window.localStorage.getItem(key);
        if (!raw && bucket === "desk") {
          raw = window.localStorage.getItem(TERMINAL_LAYOUT_STORAGE_KEY);
        }
        if (raw) {
          const parsed = JSON.parse(raw) as Record<string, unknown>;
          if (
            parsed &&
            typeof parsed.chart === "number" &&
            typeof parsed.bottom === "number" &&
            Number.isFinite(parsed.chart) &&
            Number.isFinite(parsed.bottom)
          ) {
            panelGroupRef.current?.setLayout({
              chart: parsed.chart,
              bottom: parsed.bottom,
            });
            setIsChartMaximized(parsed.bottom <= 8);
            return;
          }
        }
      } catch {
        /* keep the fallback below */
      }
      if (phone) {
        const panel = bottomPanelRef.current;
        panel?.collapse();
        if (panel && !panel.isCollapsed()) panel.resize(`${strip}px`);
        setIsChartMaximized(true);
      } else {
        panelGroupRef.current?.setLayout(DEFAULT_TERMINAL_LAYOUT);
        setIsChartMaximized(false);
      }
      window.dispatchEvent(new Event("resize"));
    };

    applySavedLayout();
    const widthQuery = window.matchMedia("(max-width: 767px)");
    const heightQuery = window.matchMedia("(max-height: 520px)");
    const coarseQuery = window.matchMedia("(pointer: coarse)");
    const onBars = () => {
      setChartVisibleBars((prev) => {
        const next = visibleBarsForWidth(window.innerWidth);
        return prev === next ? prev : next;
      });
    };
    const barsPhone = window.matchMedia("(max-width: 639px)");
    const barsDesk = window.matchMedia("(min-width: 1280px)");
    widthQuery.addEventListener("change", applySavedLayout);
    heightQuery.addEventListener("change", applySavedLayout);
    coarseQuery.addEventListener("change", applySavedLayout);
    barsPhone.addEventListener("change", onBars);
    barsDesk.addEventListener("change", onBars);
    return () => {
      widthQuery.removeEventListener("change", applySavedLayout);
      heightQuery.removeEventListener("change", applySavedLayout);
      coarseQuery.removeEventListener("change", applySavedLayout);
      barsPhone.removeEventListener("change", onBars);
      barsDesk.removeEventListener("change", onBars);
    };
  }, [bottomPanelRef, ensurePanelFlexBasisZero, panelGroupRef]);

  const onLayoutChanged = useCallback((layout: Layout, meta: LayoutChangedMeta) => {
    if (!meta.isUserInteraction || typeof window === "undefined") return;
    try {
      const phone = isPhoneLayoutViewport(window.innerWidth, window.innerHeight);
      window.localStorage.setItem(
        `${TERMINAL_LAYOUT_STORAGE_KEY}:${phone ? "phone" : "desk"}`,
        JSON.stringify(meta.requestedLayout ?? layout),
      );
    } catch {}
  }, []);

  const [isPositionHudExpanded, setIsPositionHudExpanded] = useState(false);

  const handleOpenPositionsTab = () => {
    setActiveBottomTab("positions");
    ensurePanelFlexBasisZero();
    const panel = bottomPanelRef.current;
    if (panel) {
      const size = panel.getSize();
      if (isChartMaximized || panel.isCollapsed() || size.inPixels <= dockStripRef.current + 6 || size.asPercentage <= 6) {
        setIsTogglingMaximize(true);
        panel.expand();
        if (panel.isCollapsed() || panel.getSize().asPercentage <= 6) {
          panel.resize("32%");
        }
        setIsChartMaximized(false);
        setTimeout(() => {
          setIsTogglingMaximize(false);
          window.dispatchEvent(new Event("resize"));
        }, 260);
      }
    }
  };
  const toggleMaximizeChart = useCallback(() => {
    const panel = bottomPanelRef.current;
    if (!panel) return;
    ensurePanelFlexBasisZero();
    setIsTogglingMaximize(true);
    const size = panel.getSize();
    const isCurrentlyCollapsed = isChartMaximized || panel.isCollapsed() || size.inPixels <= dockStripRef.current + 6 || size.asPercentage <= 6;
    if (isCurrentlyCollapsed) {
      panel.expand();
      if (panel.isCollapsed() || panel.getSize().asPercentage <= 6) {
        panel.resize("32%");
      }
      setIsChartMaximized(false);
    } else {
      panel.collapse();
      if (!panel.isCollapsed() && panel.getSize().asPercentage > 6) {
        panel.resize(`${dockStripRef.current}px`);
      }
      setIsChartMaximized(true);
    }
    setTimeout(() => {
      setIsTogglingMaximize(false);
      window.dispatchEvent(new Event("resize"));
    }, 260);
  }, [isChartMaximized, ensurePanelFlexBasisZero]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && (e.key === "m" || e.key === "M")) {
        e.preventDefault();
        toggleMaximizeChart();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [toggleMaximizeChart]);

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

  // Data source preference: Gate TradFi (continuous sub-second WS) or MT5
  const [dataSource, setDataSource] = useState<ForexDataSource>(
    DEFAULT_FOREX_DATA_SOURCE,
  );

  useEffect(() => {
    try {
      const raw = getMigratedLocalStorageItem(LAB_SETTINGS_KEY, "chat-lab:settings");
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed.dataSource === "gate" || parsed.dataSource === "mt5") {
          setDataSource(parsed.dataSource);
        }
      }
    } catch {}
  }, []);

  const handleDataSourceChange = useCallback((nextSource: ForexDataSource) => {
    setDataSource(nextSource);
    try {
      const raw = getMigratedLocalStorageItem(LAB_SETTINGS_KEY, "chat-lab:settings");
      const parsed = raw ? JSON.parse(raw) : {};
      parsed.dataSource = nextSource;
      localStorage.setItem(LAB_SETTINGS_KEY, JSON.stringify(parsed));
    } catch {}
    void persistDataSourceToServer(nextSource);
  }, []);

  const {
    candles: streamCandles,
    chartLoading,
    refetchSeries,
    seriesData,
    liveCandle,
    isLiveConnected,
    liveSource,
    isMarketClosed,
    marketClosedReason,
    handleLoadOlderCandles,
    isLoadingOlder,
  } = useTerminalStreamData({ symbol, timeframe, dataSource });
  const refreshIntervalMs =
    timeframe === "m5"
      ? 180_000
      : timeframe === "m15"
        ? 300_000
        : timeframe === "m30"
          ? 600_000
          : 900_000;
  // Vela-style Bar Replay Engine
  const barReplay = useBarReplay({
    candles: streamCandles,
    timeframe,
  });
  const candles = barReplay.isReplayActive ? barReplay.replayCandles : streamCandles;

  // User Interactive Drawing State
  const [activeDrawingTool, setActiveDrawingTool] = useState<DrawingToolType>("cursor");
  const [magnetMode, setMagnetMode] = useState<MagnetMode>("off");
  const [userDrawings, setUserDrawings] = useState<UserDrawing[]>([]);
  const [drawingHistory, setDrawingHistory] = useState<UserDrawing[][]>([]);
  const [pendingAnchor, setPendingAnchor] = useState<{ time: number; price: number } | null>(null);


  const handleCycleMagnet = useCallback(() => {
    setMagnetMode((prev) => (prev === "off" ? "weak" : prev === "weak" ? "strong" : "off"));
  }, []);


  const handleUndoDrawing = useCallback(() => {
    if (drawingHistory.length === 0) return;
    const prev = drawingHistory[drawingHistory.length - 1]!;
    setDrawingHistory((h) => h.slice(0, -1));
    setUserDrawings(prev);
  }, [drawingHistory]);

  const handleClearDrawings = useCallback(() => {
    if (userDrawings.length === 0) return;
    setDrawingHistory((h) => [...h, userDrawings]);
    setUserDrawings([]);
  }, [userDrawings]);

  const handleChartPointerClick = useCallback(
    (coords: {
      time: number;
      price: number;
      logical: number;
      screenX: number;
      screenY: number;
      shiftKey: boolean;
      ctrlKey: boolean;
    }) => {
      if (activeDrawingTool === "cursor") return;
      const snapped = snapToCandleOHLC(
        coords.time,
        coords.price,
        candles,
        magnetMode,
        coords.ctrlKey
      );

      if (activeDrawingTool === "horizontal") {
        const newDrawing: UserDrawing = {
          id: `h-${Date.now()}`,
          type: "horizontal",
          t1: snapped.time,
          p1: snapped.price,
        };
        setDrawingHistory((h) => [...h, userDrawings]);
        setUserDrawings((prev) => [...prev, newDrawing]);
        setActiveDrawingTool("cursor");
        setPendingAnchor(null);
        return;
      }

      if (!pendingAnchor) {
        setPendingAnchor({ time: snapped.time, price: snapped.price });
      } else {
        const newDrawing: UserDrawing = {
          id: `draw-${Date.now()}`,
          type: activeDrawingTool,
          t1: pendingAnchor.time,
          p1: pendingAnchor.price,
          t2: snapped.time,
          p2: snapped.price,
        };
        setDrawingHistory((h) => [...h, userDrawings]);
        setUserDrawings((prev) => [...prev, newDrawing]);
        setActiveDrawingTool("cursor");
        setPendingAnchor(null);
      }
    },
    [activeDrawingTool, magnetMode, candles, pendingAnchor, userDrawings]
  );
  const decimals = seriesData?.snapshot?.decimals ?? 2;
  // Fetch SMC structure for the insight tab
  const { data: smcData, loading: smcLoading } = useDeskFetch<DeskSmcResponse>(
    `/api/desk/smc?symbol=${encodeURIComponent(symbol)}&timeframe=${encodeURIComponent(timeframe)}&source=${dataSource}`,
    { refreshIntervalMs }
  );

  // Fetch session state for the killzone chip
  const { data: sessionData } = useDeskFetch<DeskSessionResponse>(
    "/api/desk/session",
    { refreshIntervalMs: 30_000 }
  );
  // Fetch economic calendar for timeline marks lane
  const { data: calendarData } = useDeskFetch<DeskCalendarResponse>(
    "/api/desk/calendar?scope=week&limit=40",
    { refreshIntervalMs: 60_000 }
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
  // Vela-style Timeline Marks for Economic News, MT5 Closed Trades & Prop Reset
  const timelineMarks = useMemo<TimelineMark[]>(() => {
    const list: TimelineMark[] = [];

    // 1. Economic News Events
    if (calendarData?.events) {
      const baseCcy = symbol.slice(0, 3).toUpperCase();
      const quoteCcy = symbol.slice(3, 6).toUpperCase();

      for (const ev of calendarData.events) {
        const evCcy = ev.currency?.toUpperCase();
        if (evCcy === baseCcy || evCcy === quoteCcy || evCcy === "USD") {
          const evTime = Math.floor(new Date(ev.at).getTime() / 1000);
          if (evTime > 0) {
            const isHigh = ev.impact === "high";
            const isMed = ev.impact === "medium";
            list.push({
              id: `news-${ev.title}-${evTime}`,
              time: evTime,
              group: "news",
              glyph: {
                shape: isHigh ? "circle" : "square",
                color: isHigh ? "#ef4444" : isMed ? "#f59e0b" : "#3b82f6",
                textColor: "#ffffff",
                label: "N",
              },
              title: `[${ev.currency}] ${ev.title}`,
              tooltip: `Độ ảnh hưởng: ${ev.impact.toUpperCase()}${ev.forecast ? ` | Dự báo: ${ev.forecast}` : ""}${ev.actual ? ` | Thực tế: ${ev.actual}` : ""}`,
              detail: `Tiền tệ: ${ev.currency}\nThời gian: ${ev.at}\nTrước đó: ${ev.previous || "N/A"}\nDự báo: ${ev.forecast || "N/A"}\nThực tế: ${ev.actual || "Chưa công bố"}`,
              data: {
                currency: ev.currency,
                impact: ev.impact,
                forecast: ev.forecast || "-",
                actual: ev.actual || "-",
                previous: ev.previous || "-",
              },
            });
          }
        }
      }
    }

    // 2. MT5 Closed Trades
    for (const h of currentSymbolHistory) {
      const tradeTime = h.closeTime
        ? Math.floor(new Date(h.closeTime).getTime() / 1000)
        : h.openTime
          ? Math.floor(new Date(h.openTime).getTime() / 1000)
          : 0;
      if (tradeTime > 0) {
        const isBuy = h.type === "BUY";
        const profit = typeof h.profit === "number" ? h.profit : 0;
        const isWin = profit >= 0;
        list.push({
          id: `trade-${h.ticket}`,
          time: tradeTime,
          group: "trade",
          glyph: {
            shape: "pin",
            color: isWin ? "#10b981" : "#f43f5e",
            textColor: "#ffffff",
            label: isBuy ? "B" : "S",
          },
          title: `Lệnh #${h.ticket} (${h.type} ${h.volume} lot)`,
          tooltip: `PnL: ${profit >= 0 ? "+" : ""}${profit.toFixed(2)}$ | Giá vào: ${h.openPrice}`,
          detail: `Mã vé: #${h.ticket}\nKhối lượng: ${h.volume} lots\nGiá mở: ${h.openPrice}\nGiá đóng: ${h.closePrice || "N/A"}\nLợi nhuận: ${profit >= 0 ? "+" : ""}${profit.toFixed(2)}$`,
          data: {
            ticket: h.ticket,
            type: h.type,
            volume: h.volume,
            profit: `${profit >= 0 ? "+" : ""}${profit.toFixed(2)}$`,
          },
        });
      }
    }

    // 3. Prop Firm Daily Reset Mark (00:00 UTC)
    const now = new Date();
    const utcMidnight = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 0, 0, 0) / 1000;
    list.push({
      id: `prop-reset-${utcMidnight}`,
      time: utcMidnight,
      group: "prop_reset",
      glyph: {
        shape: "diamond",
        color: "#a855f7",
        textColor: "#ffffff",
        label: "R",
      },
      title: "Mốc Reset Daily Drawdown (00:00 UTC)",
      tooltip: "Thời điểm reset chỉ số lỗ tối đa ngày của quỹ Prop Firm và giãn spread qua đêm.",
      detail: "Mốc 00:00 UTC: Broker tính phí Swap qua đêm (Rollover). Thận trọng giãn spread trong 15 phút đầu phiên.",
    });

    return list;
  }, [calendarData, currentSymbolHistory, symbol]);

  const mt5Connected = Boolean(mt5Data?.connected);
  const { data: mt5PriceData } = useDeskFetch<{ connected: boolean; price: number | null }>(
    mt5Connected ? `/api/mt5/price?symbol=${encodeURIComponent(symbol)}` : null,
    {
      refreshIntervalMs: mt5RefreshIntervalMs,
      autoRefresh: isAutoRefreshEnabled && mt5Connected,
    }
  );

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

  // Broker Basis Delta computation (Gate TradFi vs MT5 Broker Quotes)
  const mt5LivePrice = currentSymbolPositions[0]?.currentPrice ?? mt5PriceData?.price ?? null;
  const chartLastPrice = liveCandle?.close ?? (candles.length ? candles[candles.length - 1]!.close : null);

  const brokerDelta = useMemo(() => {
    if (dataSource !== "gate" || !mt5Connected || mt5LivePrice == null || chartLastPrice == null) {
      return null;
    }
    return mt5LivePrice - chartLastPrice;
  }, [dataSource, mt5Connected, mt5LivePrice, chartLastPrice]);

  const brokerDeltaStr = useMemo(() => {
    if (brokerDelta == null) return null;
    const sign = brokerDelta >= 0 ? "+" : "-";
    const abs = Math.abs(brokerDelta);
    if (abs > 100 || (chartLastPrice && chartLastPrice > 100)) {
      return `${sign}$${abs.toFixed(2)}`;
    }
    return `${sign}${abs.toFixed(4)}`;
  }, [brokerDelta, chartLastPrice]);
  const serverOffsetHours = mt5Data?.serverOffsetHours;

  // Stable indicator candles: only advance on bar close, new bar bucket, or throttled to >= 1000ms
  const {
    indicatorCandles,
    currentPrice,
    chartLines,
    chartBoxes,
    chartLevels,
    chartMarkers,
    chartSegments,
    chartPolylines,
    chartBands,
    tradeOverlays,
    combinedLevels,
    combinedMarkers,
    combinedSegments,
  } = useTerminalAnnotations({
    candles,
    liveCandle,
    seriesData,
    smcData,
    positions,
    history,
    symbol,
    timeframe,
    indicators,
    tradeOverlayConfig,
    locale,
    isDark,
    brokerOffsetHours: serverOffsetHours,
  });

  // Convert user drawings to primitives
  const drawingPrimitives = useMemo(() => {
    return convertDrawingsToPrimitives(
      userDrawings,
      candles,
      account?.balance ?? 10000,
      1.0,
      decimals
    );
  }, [userDrawings, candles, account?.balance, decimals]);

  const allChartBoxes = useMemo(() => {
    return [...chartBoxes, ...drawingPrimitives.boxes];
  }, [chartBoxes, drawingPrimitives.boxes]);

  const allChartSegments = useMemo(() => {
    return [...combinedSegments, ...drawingPrimitives.segments];
  }, [combinedSegments, drawingPrimitives.segments]);

  const allChartLevels = useMemo(() => {
    return [...combinedLevels, ...drawingPrimitives.levels];
  }, [combinedLevels, drawingPrimitives.levels]);

  return (
    <div
      className={cn(
        "liquid-glass-panel h-full w-full overflow-hidden flex flex-col rounded-xl border border-border/40",
        className
      )}
    >
      <ResizablePanelGroup
        orientation="vertical"
        id="desk-terminal-layout"
        className="h-full w-full"
        groupRef={panelGroupRef}
        defaultLayout={DEFAULT_TERMINAL_LAYOUT}
        onLayoutChanged={onLayoutChanged}
      >
        {/* TẦNG 1: TRADING CHART (>= 58%) */}
        <ResizablePanel
          id="chart"
          defaultSize="68%"
          minSize={chartMin}
          className={cn(
            "flex flex-col min-h-0 bg-background/50",
            isTogglingMaximize && "transition-[flex-grow,flex-basis,flex] duration-250 ease-[cubic-bezier(0.16,1,0.3,1)]"
          )}
        >
          {/* Header: symbol and price stay put. Timeframes are their own row on a phone. */}
          <div className="flex flex-col shrink-0 border-b border-border/40 bg-card/20">
          <div className="flex items-center justify-between gap-1 px-2 py-1 sm:px-2.5 sm:py-0.5 min-h-11 pointer-fine:sm:min-h-8">
            <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 flex-1 overflow-x-auto scrollbar-none py-0.5">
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
                    className="inline-flex items-center gap-1.5 py-0.5 px-2 h-11 pointer-fine:h-7 rounded-md border border-border/50 bg-muted/30 text-xs font-mono hover:bg-muted/60 hover:border-primary/40 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring cursor-pointer shrink-0 touch-manipulation"
                    title="Đổi cặp giao dịch"
                  >
                    <CandlestickChartIcon className="size-3.5 text-primary shrink-0" />
                    <span className="font-bold text-foreground">{symbol}</span>
                    {liveCandle?.close ? (
                      <span className="text-[11px] font-sans font-semibold text-bull bg-bull/10 border border-bull/20 px-1.5 py-0.5 rounded tabular-nums">
                        <NumberFlow
                          value={liveCandle.close}
                          format={{
                            minimumFractionDigits: decimals,
                            maximumFractionDigits: decimals,
                          }}
                          duration={300}
                        />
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
                      className="w-full bg-transparent text-xs font-mono text-foreground placeholder:text-muted-foreground/70 focus:outline-none focus-visible:ring-1 focus-visible:ring-primary"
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

              {/* Interactive Symbol Market Status Badge & Schedule Popover */}
              <ChartMarketStatusBadge
                symbol={symbol}
                indicators={indicators}
                onIndicatorsChange={handleIndicatorsChange}
              />

            </div>

            {/* From sm up, timeframes sit in the header. Below sm they are the row under it. */}
            <div className="flex items-center gap-1 shrink-0">
              <div className="hidden min-w-0 max-w-[46vw] items-center gap-1 overflow-x-auto [scrollbar-width:none] sm:flex [&::-webkit-scrollbar]:hidden">
                <TimeframeBar
                  timeframe={timeframe}
                  onTimeframeChange={handleTimeframeChange}
                />
                <ChartTemplateButton
                  indicators={indicators}
                  onIndicatorsChange={handleIndicatorsChange}
                  onOpenAdvancedSettings={() => {
                    setChartSettingsTab("indicators");
                    setChartSettingsOpen(true);
                  }}
                />
                {isMarketClosed ? (
                  <div
                    className="inline-flex items-center gap-1.5 px-2 py-0.5 h-7 rounded-md border border-rose-500/40 bg-rose-500/15 font-mono text-xs text-rose-400 font-semibold shrink-0"
                    title={marketClosedReason ?? (isVi ? "Thị trường hiện đang đóng cửa" : "Market is closed")}
                  >
                    <MoonIcon className="size-3 text-rose-400 shrink-0" />
                    <span>{isVi ? "Đóng cửa" : "Closed"}</span>
                  </div>
                ) : (
                  <CandleCountdownBadge timeframe={timeframe} symbol={symbol} isVi={isVi} />
                )}
              </div>

              <Popover>
                <PopoverTrigger asChild>
                  <button
                    type="button"
                    className="sm:hidden inline-flex items-center justify-center size-11 rounded-md border border-border/60 bg-muted/40 text-foreground hover:bg-muted/70 hover:text-primary transition-colors cursor-pointer shrink-0 touch-manipulation focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                    aria-label={isVi ? "Công cụ biểu đồ" : "Chart tools"}
                    title={isVi ? "Mẫu, đếm nến, tua nến" : "Template, countdown, replay"}
                  >
                    <EllipsisIcon className="size-4" />
                  </button>
                </PopoverTrigger>
                <PopoverContent align="end" className="w-64 p-2 flex flex-col gap-2">
                  <ChartTemplateButton
                    indicators={indicators}
                    onIndicatorsChange={handleIndicatorsChange}
                    onOpenAdvancedSettings={() => {
                      setChartSettingsTab("indicators");
                      setChartSettingsOpen(true);
                    }}
                    className="h-11 w-full justify-start"
                  />
                  {isMarketClosed ? (
                    <div className="flex h-11 items-center gap-1.5 rounded-md border border-rose-500/40 bg-rose-500/15 px-2.5 font-mono text-xs font-semibold text-rose-400">
                      <MoonIcon className="size-3 shrink-0" />
                      <span>{isVi ? "Đóng cửa" : "Closed"}</span>
                    </div>
                  ) : (
                    <CandleCountdownBadge timeframe={timeframe} symbol={symbol} isVi={isVi} placement="row" />
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      if (barReplay.isReplayActive) barReplay.stopReplay();
                      else barReplay.startReplay();
                    }}
                    className={cn(
                      "inline-flex h-11 w-full items-center gap-2 rounded-md border px-2.5 font-mono text-xs font-semibold touch-manipulation focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                      barReplay.isReplayActive
                        ? "border-amber-500/50 bg-amber-500/20 text-amber-400"
                        : "border-border/60 bg-muted/40 text-foreground"
                    )}
                  >
                    <HistoryIcon className="size-3.5" />
                    <span>{isVi ? "Tua nến" : "Bar replay"}</span>
                  </button>
                </PopoverContent>
              </Popover>

              <button
                type="button"
                onClick={() => {
                  setChartSettingsTab("feed");
                  setChartSettingsOpen(true);
                }}
                className="relative inline-flex items-center justify-center size-11 pointer-fine:size-7 rounded-md border border-border/60 bg-muted/40 text-foreground hover:bg-muted/70 hover:border-primary/40 hover:text-primary transition-colors cursor-pointer shrink-0 active:scale-95 touch-manipulation focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                title={
                  isVi
                    ? `Cài đặt biểu đồ (Nguồn: ${dataSource === "gate" ? "Gate TradFi WS 250ms" : "MT5 Stream"}${brokerDeltaStr ? `, ΔMT5: ${brokerDeltaStr}` : ""}; Làm mới: ${autoRefreshSec}s)`
                    : `Chart Settings (Feed: ${dataSource === "gate" ? "Gate TradFi WS 250ms" : "MT5 Stream"}${brokerDeltaStr ? `, ΔMT5: ${brokerDeltaStr}` : ""}; Refresh: ${autoRefreshSec}s)`
                }
                aria-label={isVi ? "Cài đặt biểu đồ" : "Chart Settings"}
              >
                <SlidersHorizontalIcon className="size-3.5 text-primary shrink-0" />
                <span
                  className={cn(
                    "absolute top-1 right-1 size-1.5 rounded-full ring-1 ring-background shrink-0",
                    isLiveConnected ? "bg-emerald-400 animate-pulse" : "bg-muted-foreground/50"
                  )}
                  title={dataSource === "gate" ? "Gate TradFi WS (~250ms)" : "MT5 Stream (~600ms)"}
                />
              </button>

              {/* Vela Bar Replay Button */}
              <button
                type="button"
                onClick={() => {
                  if (barReplay.isReplayActive) barReplay.stopReplay();
                  else barReplay.startReplay();
                }}
                className={cn(
                  "relative hidden sm:inline-flex items-center justify-center size-11 pointer-fine:size-7 rounded-md border transition-colors cursor-pointer shrink-0 active:scale-95 touch-manipulation focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                  barReplay.isReplayActive
                    ? "border-amber-500/50 bg-amber-500/20 text-amber-400 shadow-xs"
                    : "border-border/60 bg-muted/40 text-foreground hover:bg-muted/70 hover:text-amber-400"
                )}
                title="Vela Bar Replay: Tua lại và chạy nến lịch sử không có Lookahead Bias (Backtest SMC & Tape Reading)"
                aria-label="Bar Replay Mode"
              >
                <HistoryIcon className="size-3.5" />
              </button>


              {/* Maximize / Restore Chart Button with Spring Motion */}
              <button
                type="button"
                onClick={toggleMaximizeChart}
                className={cn(
                  "inline-flex items-center justify-center size-11 pointer-fine:size-7 rounded-md border transition-all duration-150 cursor-pointer shrink-0 active:scale-95 touch-manipulation focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                  isChartMaximized
                    ? "border-primary/40 text-primary bg-primary/10 hover:bg-primary/20 shadow-xs"
                    : "border-border/60 text-muted-foreground hover:text-foreground hover:bg-muted/60"
                )}
                title={isChartMaximized ? (isVi ? "Phục hồi bảng dưới (Ctrl+M)" : "Restore dock (Ctrl+M)") : (isVi ? "Tối đa hóa biểu đồ (Ctrl+M)" : "Maximize chart (Ctrl+M)")}
                aria-label={isChartMaximized ? "Phục hồi bảng dưới" : "Tối đa hóa biểu đồ"}
              >
                <motion.div
                  key={isChartMaximized ? "maximized" : "restored"}
                  initial={{ scale: 0.75, rotate: isChartMaximized ? -30 : 30, opacity: 0 }}
                  animate={{ scale: 1, rotate: 0, opacity: 1 }}
                  transition={SPRING_SNAPPY}
                >
                  {isChartMaximized ? (
                    <Minimize2Icon className="size-3.5" />
                  ) : (
                    <Maximize2Icon className="size-3.5" />
                  )}
                </motion.div>
              </button>
            </div>
          </div>
            <div className="flex items-center gap-1.5 px-2 pb-1.5 sm:hidden">
              <div className="flex flex-1 min-w-0 items-center gap-1 overflow-x-auto snap-x [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                {TIMEFRAMES.map((tf) => {
                  const active = tf.id.toLowerCase() === timeframe.toLowerCase();
                  return (
                    <button
                      key={tf.id}
                      type="button"
                      onClick={() => handleTimeframeChange(tf.id)}
                      aria-pressed={active}
                      className={cn(
                        "inline-flex h-10 min-w-10 shrink-0 snap-start items-center justify-center rounded-md px-2.5 font-mono text-xs font-bold uppercase touch-manipulation focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                        active
                          ? "bg-primary text-primary-foreground"
                          : "border border-border/50 bg-muted/30 text-foreground"
                      )}
                    >
                      {tf.label}
                    </button>
                  );
                })}
                {!TIMEFRAMES.some((tf) => tf.id.toLowerCase() === timeframe.toLowerCase()) && (
                  <button
                    type="button"
                    aria-pressed={true}
                    className="inline-flex h-10 min-w-10 shrink-0 snap-start items-center justify-center rounded-md px-2.5 font-mono text-xs font-bold uppercase bg-primary text-primary-foreground touch-manipulation"
                  >
                    {timeframe.toUpperCase()}
                  </button>
                )}
              </div>

              <Popover>
                <PopoverTrigger asChild>
                  <button
                    type="button"
                    aria-label={isVi ? "Tất cả khung thời gian" : "All timeframes"}
                    className="inline-flex size-10 shrink-0 items-center justify-center rounded-md border border-border/50 bg-muted/30 text-muted-foreground hover:text-foreground touch-manipulation focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  >
                    <ChevronDownIcon className="size-4" />
                  </button>
                </PopoverTrigger>
                <PopoverContent align="end" className="w-[min(18rem,calc(100vw-1rem))] p-2.5">
                  <div className="grid grid-cols-4 gap-1.5">
                    {ALL_TIMEFRAMES.map((tf) => {
                      const active = tf.id.toLowerCase() === timeframe.toLowerCase();
                      return (
                        <button
                          key={tf.id}
                          type="button"
                          onClick={() => handleTimeframeChange(tf.id)}
                          aria-pressed={active}
                          className={cn(
                            "inline-flex h-10 items-center justify-center rounded-md font-mono text-xs font-bold touch-manipulation",
                            active
                              ? "bg-primary text-primary-foreground"
                              : "border border-border/50 bg-muted/30 text-foreground hover:bg-muted/60"
                          )}
                        >
                          {tf.label}
                        </button>
                      );
                    })}
                  </div>
                </PopoverContent>
              </Popover>

              <div className="shrink-0">
                {isMarketClosed ? (
                  <div
                    className="inline-flex h-10 items-center gap-1 rounded-md border border-rose-500/40 bg-rose-500/15 px-2 font-mono text-xs font-semibold text-rose-400"
                    title={marketClosedReason ?? (isVi ? "Thị trường hiện đang đóng cửa" : "Market is closed")}
                  >
                    <MoonIcon className="size-3 shrink-0" />
                    <span>{isVi ? "Đóng" : "Closed"}</span>
                  </div>
                ) : (
                  <CandleCountdownBadge timeframe={timeframe} symbol={symbol} isVi={isVi} placement="row" />
                )}
              </div>
            </div>
          </div>

          {/* Chart Canvas */}
          <div className="flex-1 w-full min-h-0 relative p-0 sm:p-0.5">
            {/* On-Chart Position HUD Overlay (Top-10 Left-3 để không đè lên OHLC legend tại Top-2) */}
            {tradeOverlayConfig.showPositionHud && currentSymbolPositions.length > 0 && (
              <div className="absolute top-10 left-2 z-20 pointer-events-auto flex flex-col gap-1 max-w-[calc(100%-4.75rem)] overflow-x-auto sm:top-10 sm:left-3 sm:max-w-md animate-in fade-in-50 duration-200 [scrollbar-width:none]">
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
                      className="inline-flex whitespace-nowrap max-w-full items-center gap-1.5 sm:gap-2 px-2 sm:px-2.5 h-9 sm:h-7 rounded-lg border border-border/70 bg-background/85 backdrop-blur-md shadow-[var(--glass-shadow)] text-xs font-mono select-none"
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
                          <span className="hidden sm:inline ml-1 font-normal opacity-85">({ptsFormatted})</span>
                        )}
                      </span>
                      <button
                        type="button"
                        onClick={handleOpenPositionsTab}
                        className="ml-0.5 inline-flex min-h-9 min-w-9 pointer-fine:min-h-0 pointer-fine:min-w-0 items-center justify-center p-1.5 -m-1 rounded hover:bg-muted/60 text-muted-foreground hover:text-foreground transition-colors cursor-pointer touch-manipulation"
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
                      <div className="inline-flex whitespace-nowrap max-w-full items-center gap-1.5 sm:gap-2 px-2 sm:px-2.5 h-9 sm:h-7 rounded-lg border border-border/70 bg-background/85 backdrop-blur-md shadow-[var(--glass-shadow)] text-xs font-mono select-none">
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
                          className="inline-flex min-h-9 min-w-9 pointer-fine:min-h-0 pointer-fine:min-w-0 items-center justify-center p-1 pointer-fine:p-0.5 rounded hover:bg-muted/60 text-muted-foreground hover:text-foreground transition-colors cursor-pointer touch-manipulation"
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
                          className="inline-flex min-h-9 min-w-9 pointer-fine:min-h-0 pointer-fine:min-w-0 items-center justify-center p-1 pointer-fine:p-0.5 rounded hover:bg-muted/60 text-muted-foreground hover:text-foreground transition-colors cursor-pointer touch-manipulation"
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
                <AuroraChart
                  candles={candles}
                  lines={chartLines}
                  boxes={allChartBoxes}
                  segments={allChartSegments}
                  levels={allChartLevels}
                  bands={chartBands}
                  markers={combinedMarkers}
                  marks={timelineMarks}
                  fitContainerHeight={true}
                  decimals={decimals}
                  visibleBars={chartVisibleBars}
                  className="h-full w-full"
                  extraRightBars={12}
                  onLoadOlderCandles={handleLoadOlderCandles}
                  isLoadingOlder={isLoadingOlder}
                  onPointerClick={handleChartPointerClick}
                  isDark={isDark}
                />
                <AdhdPerformanceHud
                  adhd={seriesData?.indicators?.adhd}
                  showMtfDash={indicators.mtf_dash}
                  currentTimeframe={timeframe}
                  onSelectTimeframe={handleTimeframeChange}
                  className=""
                />

                {/* Vela Replay Toolbar (Docked top-center) */}
                {barReplay.isReplayActive && (
                  <ReplayToolbar
                    replay={barReplay}
                    className="absolute top-11 left-1/2 -translate-x-1/2 z-30 pointer-events-auto max-w-[calc(100%-1rem)]"
                  />
                )}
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
          collapsedSize={`${dockStrip}px`}
          panelRef={bottomPanelRef}
          onResize={(size) => {
            setIsChartMaximized(size.inPixels <= dockStripRef.current + 6 || size.asPercentage <= 4);
          }}
          className={cn(
            "flex flex-col min-h-0 bg-background/40 overflow-hidden",
            isTogglingMaximize && "transition-[flex-grow,flex-basis,flex] duration-250 ease-[cubic-bezier(0.16,1,0.3,1)]"
          )}
        >
          <div className="flex flex-col h-full w-full min-h-0">
          {/* Unified Pro Dock Header (32px h-8) */}
          <div className="flex items-center justify-between px-2 sm:px-2.5 border-b border-border/40 shrink-0 h-11 pointer-fine:h-8 bg-card/40 text-xs gap-2 select-none">
            {/* Left: Tab Switcher & Inline Metrics */}
            <div className="flex items-center gap-1.5 min-w-0 overflow-x-auto scrollbar-none py-0.5">
              {/* Tab: Open Positions */}
              <button
                type="button"
                onClick={() => {
                  setActiveBottomTab("positions");
                  if (isChartMaximized) toggleMaximizeChart();
                }}
                className={cn(
                  "relative isolate flex items-center gap-1.5 px-2.5 min-h-11 pointer-fine:min-h-0 pointer-fine:py-0.5 rounded text-[11px] font-semibold [transition-property:color,background-color] [transition-duration:var(--duration-fast)] [transition-timing-function:var(--ease-standard)] shrink-0 whitespace-nowrap cursor-pointer touch-manipulation focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                  activeBottomTab === "positions"
                    ? "text-primary"
                    : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
                )}
              >
                {activeBottomTab === "positions" && (
                  <motion.span
                    layoutId="terminal-dock-tab-highlight"
                    initial={false}
                    transition={ARC_SPRING.morph}
                    aria-hidden
                    className="pointer-events-none absolute inset-0 -z-10 rounded-[inherit] border border-primary/30 bg-primary/12 shadow-xs"
                  />
                )}
                <LayersIcon className="size-3.5" />
                <span className="hidden sm:inline">{isVi ? `Vị Thế Đang Mở (${positions.length})` : `Open Positions (${positions.length})`}</span>
                <span className="sm:hidden">{isVi ? `Vị Thế (${positions.length})` : `Positions (${positions.length})`}</span>
              </button>

              {/* Tab: History Trades */}
              <button
                type="button"
                onClick={() => {
                  setActiveBottomTab("history");
                  if (isChartMaximized) toggleMaximizeChart();
                }}
                className={cn(
                  "relative isolate flex items-center gap-1.5 px-2.5 min-h-11 pointer-fine:min-h-0 pointer-fine:py-0.5 rounded text-[11px] font-semibold [transition-property:color,background-color] [transition-duration:var(--duration-fast)] [transition-timing-function:var(--ease-standard)] shrink-0 whitespace-nowrap cursor-pointer touch-manipulation focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                  activeBottomTab === "history"
                    ? "text-primary"
                    : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
                )}
              >
                {activeBottomTab === "history" && (
                  <motion.span
                    layoutId="terminal-dock-tab-highlight"
                    initial={false}
                    transition={ARC_SPRING.morph}
                    aria-hidden
                    className="pointer-events-none absolute inset-0 -z-10 rounded-[inherit] border border-primary/30 bg-primary/12 shadow-xs"
                  />
                )}
                <HistoryIcon className="size-3.5" />
                <span className="hidden sm:inline">{isVi ? `Lịch Sử Vị Thế (${history.length})` : `Trade History (${history.length})`}</span>
                <span className="sm:hidden">{isVi ? `Lịch Sử (${history.length})` : `History (${history.length})`}</span>
              </button>

              {/* Vertical divider */}
              <div className="hidden sm:block h-3.5 w-px bg-border/60 shrink-0 mx-0.5" />

              {/* Live Inline Metrics according to active tab */}
              {activeBottomTab === "positions" ? (
                <>
                  <div
                    className={cn(
                      "sm:hidden px-1.5 py-0.5 rounded text-[11px] font-bold font-mono inline-flex items-center shrink-0",
                      dockPositionsProfit >= 0
                        ? "bg-bull/15 text-bull border border-bull/20"
                        : "bg-bear/15 text-bear border border-bear/20"
                    )}
                  >
                    <span>{dockPositionsProfit >= 0 ? "+" : ""}${dockPositionsProfit.toFixed(2)}</span>
                  </div>
                  <div className="hidden sm:flex items-center gap-1.5 sm:gap-2 text-[11px] text-muted-foreground shrink-0 whitespace-nowrap">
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
                </>
              ) : (
                <>
                  <div
                    className={cn(
                      "sm:hidden px-1.5 py-0.5 rounded text-[11px] font-bold font-mono inline-flex items-center shrink-0",
                      dockHistoryNetPnl >= 0
                        ? "bg-bull/15 text-bull border border-bull/20"
                        : "bg-bear/15 text-bear border border-bear/20"
                    )}
                  >
                    <span>{dockHistoryNetPnl >= 0 ? "+" : ""}${dockHistoryNetPnl.toFixed(2)}</span>
                  </div>
                  <div className="hidden sm:flex items-center gap-1.5 sm:gap-2 text-[11px] text-muted-foreground shrink-0 whitespace-nowrap">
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
                </>
              )}
            </div>

            {/* Right: Search, Pop-out, Collapse/Expand */}
            <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
              {/* Quick Search */}
              <div className="relative hidden sm:flex items-center">
                <SearchIcon className="absolute left-2 size-3 text-muted-foreground pointer-events-none" />
                <input
                  type="text"
                  placeholder={locale === "vi" ? "Lọc mã / ticket..." : "Search..."}
                  value={dockSearchTerm}
                  onChange={(e) => setDockSearchTerm(e.target.value)}
                  className="w-32 sm:w-40 h-9 sm:h-6.5 text-[11px] rounded-md border border-border/50 bg-muted/30 pl-6 pr-5 text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary/50 transition-colors"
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
                className="inline-flex items-center justify-center size-11 pointer-fine:size-7 rounded-md border border-border/50 bg-muted/30 hover:bg-muted/60 text-muted-foreground hover:text-foreground transition-colors cursor-pointer active:scale-95 touch-manipulation focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                title={isChartMaximized ? (locale === "vi" ? "Mở rộng bảng dưới (Ctrl+M)" : "Expand dock (Ctrl+M)") : (locale === "vi" ? "Thu gọn bảng dưới (Ctrl+M)" : "Collapse dock (Ctrl+M)")}
                aria-label={isChartMaximized ? "Mở rộng bảng dưới" : "Thu gọn bảng dưới"}
              >
                <motion.div
                  key={isChartMaximized ? "collapsed" : "expanded"}
                  initial={{ scale: 0.8, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={SPRING_SNAPPY}
                >
                  {isChartMaximized ? (
                    <ChevronUpIcon className="size-3.5" />
                  ) : (
                    <ChevronDownIcon className="size-3.5" />
                  )}
                </motion.div>
              </button>
            </div>
          </div>
          {/* Tab Content with Localized Scroll / Flattened Container */}
          {!isChartMaximized && activeBottomTab === "positions" && (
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

          {!isChartMaximized && activeBottomTab === "history" && (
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
          </div>
        </ResizablePanel>
      </ResizablePanelGroup>
      <ChartSettingsDialog
        open={chartSettingsOpen}
        onOpenChange={setChartSettingsOpen}
        defaultTab={chartSettingsTab}
        dataSource={dataSource}
        onDataSourceChange={handleDataSourceChange}
        isLiveConnected={isLiveConnected}
        symbol={symbol}
        chartLastPrice={chartLastPrice}
        mt5LivePrice={mt5LivePrice}
        brokerDeltaStr={brokerDeltaStr}
        autoRefreshSec={autoRefreshSec}
        onAutoRefreshSecChange={setAutoRefreshSec}
        indicators={indicators}
        onIndicatorsChange={handleIndicatorsChange}
        tradeOverlayConfig={tradeOverlayConfig}
        onTradeOverlayConfigChange={handleTradeOverlayConfigChange}
      />
    </div>
  );
}
