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
import type { ChartDrawingTool } from "@/components/charts/aurora/drawings";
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
import { PerformanceHud } from "@/components/desk/mtf-hud";
import {
  buildTradeOverlays,
  DEFAULT_TRADE_OVERLAY_CONFIG,
  isMatchingSymbol,
  loadTradeOverlayPrefs,
  matchesNewsPriority,
  saveTradeOverlayPrefs,
  type NewsPriorityFilter,
  type TradeOverlayConfig,
} from "@/lib/desk/trade-overlays";
import { ChartSettingsDialog } from "@/components/desk/chart-settings-dialog";
import { ChartTemplateButton } from "@/components/desk/chart-template-button";
import { TimeframeBar } from "@/components/desk/timeframe-bar";
import { useCandleStream } from "@/lib/forex/use-candle-stream";
import { isSymbolMarketClosed } from "@/lib/forex/market-schedule";
import {
  useTerminalStreamData,
  useTerminalAnnotations,
} from "./terminal-canvas/index";
import {
  useBarReplay,
  mapReplayMarkersToTradingMarkers,
  filterPrimitivesForReplay,
} from "./terminal-canvas/use-bar-replay";
import { ReplayToolbar } from "./terminal-canvas/replay-toolbar";
import { CandleCountdownBadge } from "@/components/desk/candle-countdown-badge";
import { useTheme } from "@/components/theme-provider";
import { useI18n } from "@/lib/i18n";
import { LAB_SETTINGS_KEY, persistDataSourceToServer } from "@/lib/lab-settings";
import { getMigratedLocalStorageItem } from "@/lib/common/storage";
import { useMt5AutoRefresh } from "@/lib/mt5/use-mt5-auto-refresh";
import { fillCandleGaps, normalizeTimeframe, TIMEFRAME_MS, type LiveCandle } from "@/lib/forex/candle-aggregator";
import { DEFAULT_FOREX_DATA_SOURCE, type ForexDataSource } from "@/lib/forex/data-source";
import { FOREX_PAIRS, classifySymbol, type AssetClass } from "@/lib/forex/instruments";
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
  NewspaperIcon,
  PenToolIcon,
  RulerIcon,
  ZapIcon,
  ShieldAlertIcon,
} from "lucide-react";
import { ChartMarketStatusBadge } from "@/components/charts/chart-market-status-badge";
import { Button } from "@/components/panelui/button";
import { RollingNumber } from "@/components/panelui/rolling-number";
import { Switch } from "@/components/panelui/switch";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import {
  chartPanelMinSize,
  dockStripPx,
  isPhoneLayoutViewport,
  PHONE_CHROME_H,
  PHONE_CHROME_MIN0,
  PHONE_CHROME_SIZE,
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

type BottomTab = "positions" | "history" | "news";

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

const ASSET_CLASS_ORDER: AssetClass[] = ["metal", "forex", "index", "commodity", "crypto"];

const ASSET_CLASS_LABELS: Record<AssetClass, { vi: string; en: string }> = {
  metal: { vi: "Kim loại", en: "Metals" },
  forex: { vi: "Forex", en: "Forex" },
  index: { vi: "Chỉ số", en: "Indices" },
  commodity: { vi: "Hàng hóa", en: "Commodities" },
  crypto: { vi: "Crypto", en: "Crypto" },
};

const ALL_SYMBOLS = Object.values(FOREX_PAIRS).map((p) => ({
  symbol: p.symbol,
  name: p.label,
  assetClass: classifySymbol(p.symbol).assetClass,
}));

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
  const [mobileToolsOpen, setMobileToolsOpen] = useState(false);
  const [chartDrawingToolbarOpen, setChartDrawingToolbarOpen] = useState(false);
  const [chartActiveDrawingTool, setChartActiveDrawingTool] = useState<ChartDrawingTool>("cursor");
  const [chartDrawingCount, setChartDrawingCount] = useState(0);
  const [symbolSearch, setSymbolSearch] = useState("");
  const [symbolAssetFilter, setSymbolAssetFilter] = useState<"all" | AssetClass>("all");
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

  const groupedSymbols = useMemo(() => {
    const q = symbolSearch.trim().toLowerCase();
    const byClass = new Map<AssetClass, typeof ALL_SYMBOLS>();
    for (const cat of ASSET_CLASS_ORDER) byClass.set(cat, []);

    for (const item of ALL_SYMBOLS) {
      if (symbolAssetFilter !== "all" && item.assetClass !== symbolAssetFilter) continue;
      if (q) {
        const meta = ASSET_CLASS_LABELS[item.assetClass];
        const hay = `${item.symbol} ${item.name} ${meta.vi} ${meta.en}`.toLowerCase();
        if (!hay.includes(q)) continue;
      }
      byClass.get(item.assetClass)?.push(item);
    }

    return ASSET_CLASS_ORDER.map((cat) => ({
      assetClass: cat,
      items: byClass.get(cat) ?? [],
    })).filter((g) => g.items.length > 0);
  }, [symbolAssetFilter, symbolSearch]);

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
  const filteredNewsEvents = useMemo(() => {
    if (!calendarData?.events) return [];
    const baseCcy = symbol.slice(0, 3).toUpperCase();
    const quoteCcy = symbol.slice(3, 6).toUpperCase();
    return calendarData.events
      .filter((ev) => {
        const evCcy = ev.currency?.toUpperCase();
        if (evCcy !== baseCcy && evCcy !== quoteCcy && evCcy !== "USD") {
          return false;
        }
        return matchesNewsPriority(ev.impact, tradeOverlayConfig.newsPriorityFilter);
      })
      .sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime());
  }, [calendarData?.events, symbol, tradeOverlayConfig.newsPriorityFilter]);

  // Vela-style Timeline Marks: 1. Economic News (priority-filtered) -> 2. MT5 Closed Trades -> 3. Prop Reset
  const timelineMarks = useMemo<TimelineMark[]>(() => {
    const list: TimelineMark[] = [];

    // 1. Economic News Events (filtered by showTimelineNews & newsPriorityFilter, default High/Red)
    if (tradeOverlayConfig.showTimelineNews && filteredNewsEvents.length > 0) {
      for (const ev of filteredNewsEvents) {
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
              color: isHigh
                ? (isDark ? "#ff4660" : "#dc2626")
                : isMed
                  ? (isDark ? "#f59e0b" : "#d97706")
                  : (isDark ? "#38bdf8" : "#0284c7"),
              textColor: isHigh
                ? (isDark ? "#ff4660" : "#dc2626")
                : isMed
                  ? (isDark ? "#f59e0b" : "#d97706")
                  : (isDark ? "#38bdf8" : "#0284c7"),
              label: isHigh ? "!" : "N",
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
              at: ev.at,
            },
          });
        }
      }
    }

    // 2. MT5 Closed Trades
    if (tradeOverlayConfig.showTimelineTrades) {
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
              color: isWin ? (isDark ? "#00d67d" : "#16a34a") : (isDark ? "#ff4660" : "#dc2626"),
              textColor: isWin ? (isDark ? "#00d67d" : "#16a34a") : (isDark ? "#ff4660" : "#dc2626"),
              label: isBuy ? "B" : "S",
            },
            title: `Lệnh #${h.ticket} (${h.type} ${h.volume} lot)`,
            tooltip: `PnL: ${profit >= 0 ? "+" : ""}${profit.toFixed(2)}$ | Giá vào: ${h.openPrice}`,
            detail: `Mã vé: #${h.ticket}\nKhối lượng: ${h.volume} lots\nGiá mở: ${h.openPrice}\nGiá đóng: ${h.closePrice || "N/A"}\nLợi nhuận: ${profit >= 0 ? "+" : ""}${profit.toFixed(2)}$`,
            data: {
              ticket: h.ticket,
              type: h.type,
              volume: h.volume,
              openPrice: h.openPrice,
              closePrice: h.closePrice,
              closeTime: h.closeTime || h.openTime,
              profit: `${profit >= 0 ? "+" : ""}${profit.toFixed(2)}$`,
            },
          });
        }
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
        color: isDark ? "#a855f7" : "#7c3aed",
        textColor: isDark ? "#a855f7" : "#7c3aed",
        label: "R",
      },
      title: "Mốc Reset Daily Drawdown (00:00 UTC)",
      tooltip: "Thời điểm reset chỉ số lỗ tối đa ngày của quỹ Prop Firm và giãn spread qua đêm.",
      detail: "Mốc 00:00 UTC: Broker tính phí Swap qua đêm (Rollover). Thận trọng giãn spread trong 15 phút đầu phiên.",
    });

    return list;
  }, [
    filteredNewsEvents,
    currentSymbolHistory,
    tradeOverlayConfig.showTimelineNews,
    tradeOverlayConfig.showTimelineTrades,
    isDark,
  ]);

  const mt5Connected = Boolean(mt5Data?.connected);
  const needsMt5PricePoll =
    mt5Connected && dataSource === "gate" && currentSymbolPositions.length === 0;
  const { data: mt5PriceData } = useDeskFetch<{ connected: boolean; price: number | null }>(
    needsMt5PricePoll ? `/api/mt5/price?symbol=${encodeURIComponent(symbol)}` : null,
    {
      refreshIntervalMs: mt5RefreshIntervalMs,
      autoRefresh: isAutoRefreshEnabled && needsMt5PricePoll,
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

  const isLiveBarUnclosed = !barReplay.isReplayActive && Boolean(liveCandle && !liveCandle.isClosed);

  // Stable indicator candles: only advance on bar close, new bar bucket, or throttled to >= 1000ms
  const {
    indicatorCandles,
    currentPrice,
    liquiditySweeps,
    slWarnings,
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
    liveCandle: barReplay.isReplayActive ? null : liveCandle,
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
    isLiveBarUnclosed,
  });

  const chartCountdownTarget = useMemo(
    () => ({
      timeframe,
      symbol,
      disabled: barReplay.isReplayActive || isMarketClosed,
    }),
    [timeframe, symbol, barReplay.isReplayActive, isMarketClosed],
  );

  const effectiveChartOverlays = useMemo(() => {
    const mergedMarkers = barReplay.isReplayActive
      ? [...combinedMarkers, ...mapReplayMarkersToTradingMarkers(barReplay.replayMarkers)]
      : combinedMarkers;
    if (!barReplay.isReplayActive) {
      return {
        boxes: chartBoxes,
        lines: chartLines,
        segments: combinedSegments,
        polylines: chartPolylines,
        bands: chartBands,
        markers: mergedMarkers,
        marks: timelineMarks,
        levels: combinedLevels,
      };
    }
    return filterPrimitivesForReplay({
      cursorTime: barReplay.currentReplayCandle?.time,
      boxes: chartBoxes,
      lines: chartLines,
      segments: combinedSegments,
      polylines: chartPolylines,
      bands: chartBands,
      markers: mergedMarkers,
      marks: timelineMarks,
      levels: combinedLevels,
    });
  }, [
    barReplay.isReplayActive,
    barReplay.currentReplayCandle?.time,
    barReplay.replayMarkers,
    chartBoxes,
    chartLines,
    combinedSegments,
    chartPolylines,
    chartBands,
    combinedMarkers,
    timelineMarks,
    combinedLevels,
  ]);

  return (
    <div
      className={cn(
        "bg-card h-full w-full overflow-hidden flex flex-col rounded-xl border border-border/50 dark:border-white/[0.08]",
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
          {/* Unified adaptive chart toolbar: single row on wide containers, segmented second row on narrow containers */}
          <div className="@container/toolbar flex flex-col shrink-0 border-b border-border/50 dark:border-white/[0.07] bg-card/30 dark:bg-black/75">
            <div
              role="toolbar"
              aria-label={isVi ? "Thanh công cụ biểu đồ" : "Chart toolbar"}
              className="flex items-center justify-between gap-2 px-2 py-1.5 sm:px-2.5"
            >
              {/* Left Group: Instrument + Live Price + Market Status */}
              <div
                role="group"
                aria-label={isVi ? "Cặp tiền và phiên giao dịch" : "Instrument and market status"}
                className="flex items-center gap-1.5 min-w-0 shrink-0"
              >
                {/* Interactive Symbol Quick Selector Popover */}
                <Popover
                  open={symbolPopoverOpen}
                  onOpenChange={(open) => {
                    setSymbolPopoverOpen(open);
                    if (!open) setSymbolSearch("");
                  }}
                >
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      size="xs"
                      className={`h-7 pointer-coarse:h-11 ${PHONE_CHROME_H} gap-1.5 px-2 rounded-md border-border/60 dark:border-white/[0.1] bg-background/80 dark:bg-white/[0.03] font-mono touch-manipulation shrink-0`}
                      title={isVi ? "Đổi cặp giao dịch" : "Switch symbol"}
                    >
                      <CandlestickChartIcon className="size-3.5 text-primary shrink-0" />
                      <span className="font-bold text-xs tracking-tight text-foreground">{symbol}</span>
                      {liveCandle?.close ? (
                        <span className="inline-flex items-center h-5 px-1.5 rounded-[4px] font-mono text-[12px] font-semibold leading-none text-bull bg-bull/12 border border-bull/25 tabular-nums">
                          <RollingNumber
                            value={liveCandle.close}
                            format={{
                              minimumFractionDigits: decimals,
                              maximumFractionDigits: decimals,
                              useGrouping: false,
                            }}
                            duration={120}
                          />
                        </span>
                      ) : null}
                      <ChevronDownIcon className="size-3 text-muted-foreground shrink-0" />
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent
                    align="start"
                    className="w-[min(24.5rem,calc(100dvw-1rem))] p-0 overflow-hidden rounded-xl border border-border/80 bg-popover z-50"
                  >
                    {/* Search Input Bar */}
                    <div className="flex items-center gap-2 border-b border-border/55 px-3 py-2">
                      <SearchIcon className="size-3.5 text-muted-foreground shrink-0" aria-hidden="true" />
                      <input
                        type="text"
                        value={symbolSearch}
                        onChange={(e) => setSymbolSearch(e.target.value)}
                        placeholder={isVi ? "Tìm mã (XAUUSD, EURUSD, BTC...)" : "Search symbol (XAUUSD, EURUSD, BTC...)"}
                        className="w-full bg-transparent text-xs text-foreground placeholder:text-muted-foreground/75 outline-none"
                        autoFocus
                      />
                      {symbolSearch ? (
                        <button
                          type="button"
                          onClick={() => setSymbolSearch("")}
                          className="text-[10px] font-mono text-muted-foreground hover:text-foreground"
                          title={isVi ? "Xóa tìm kiếm" : "Clear search"}
                        >
                          ESC
                        </button>
                      ) : null}
                    </div>

                    {/* Asset Class Filter Tabs */}
                    <div
                      role="tablist"
                      aria-label={isVi ? "Lọc theo loại tài sản" : "Filter by asset class"}
                      className="flex items-center gap-1 overflow-x-auto border-b border-border/55 bg-background/40 px-2.5 py-1.5"
                    >
                      <button
                        type="button"
                        role="tab"
                        aria-selected={symbolAssetFilter === "all"}
                        onClick={() => setSymbolAssetFilter("all")}
                        className={cn(
                          "shrink-0 rounded-md px-2 py-1 font-mono text-[10px] transition-colors",
                          symbolAssetFilter === "all"
                            ? "bg-primary/18 text-primary font-semibold border border-primary/40"
                            : "text-muted-foreground hover:text-foreground border border-transparent",
                        )}
                      >
                        {isVi ? "Tất cả" : "All"}
                      </button>
                      {ASSET_CLASS_ORDER.map((cat) => {
                        const active = symbolAssetFilter === cat;
                        return (
                          <button
                            key={cat}
                            type="button"
                            role="tab"
                            aria-selected={active}
                            onClick={() => setSymbolAssetFilter(cat)}
                            className={cn(
                              "shrink-0 rounded-md px-2 py-1 font-mono text-[10px] transition-colors",
                              active
                                ? "bg-primary/18 text-primary font-semibold border border-primary/40"
                                : "text-muted-foreground hover:text-foreground border border-transparent",
                            )}
                          >
                            {isVi ? ASSET_CLASS_LABELS[cat].vi : ASSET_CLASS_LABELS[cat].en}
                          </button>
                        );
                      })}
                    </div>

                    {/* Scrollable Grouped Symbol List */}
                    <div className="max-h-[320px] overflow-y-auto p-2 space-y-2.5 scrollbar-thin">
                      {groupedSymbols.length === 0 ? (
                        <div className="py-6 text-center text-xs text-muted-foreground">
                          {isVi ? `Không tìm thấy mã "${symbolSearch}"` : `No symbols found for "${symbolSearch}"`}
                        </div>
                      ) : (
                        groupedSymbols.map((group) => (
                          <div key={group.assetClass} className="space-y-1">
                            <div className="flex items-center justify-between px-1.5 text-[9.5px] font-mono font-semibold uppercase tracking-wider text-muted-foreground">
                              <span>{isVi ? ASSET_CLASS_LABELS[group.assetClass].vi : ASSET_CLASS_LABELS[group.assetClass].en}</span>
                              <span className="tabular-nums opacity-70">{group.items.length}</span>
                            </div>
                            <div className="grid grid-cols-2 gap-1">
                              {group.items.map((item) => {
                                const isSelected = item.symbol === symbol;
                                return (
                                  <button
                                    key={item.symbol}
                                    type="button"
                                    onClick={() => handleSymbolChange(item.symbol)}
                                    className={cn(
                                      "flex items-center justify-between gap-1.5 rounded-lg border px-2 py-1.5 text-left transition-colors min-w-0",
                                      isSelected
                                        ? "border-primary/50 bg-primary/12 text-primary"
                                        : "border-border/45 bg-background/45 text-foreground hover:border-border hover:bg-muted/35",
                                    )}
                                  >
                                    <div className="min-w-0 flex-1">
                                      <div className="font-mono text-[11px] font-semibold leading-tight truncate">
                                        {item.symbol}
                                      </div>
                                      <div className="text-[9.5px] text-muted-foreground truncate">
                                        {item.name}
                                      </div>
                                    </div>
                                    {isSelected ? (
                                      <CheckIcon className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
                                    ) : null}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        ))
                      )}
                    </div>

                    {/* Quick Shortcut to Command Palette */}
                    <Button
                      variant="link"
                      size="sm"
                      onClick={() => {
                        setSymbolPopoverOpen(false);
                        setSymbolSearch("");
                        window.dispatchEvent(
                          new KeyboardEvent("keydown", { key: "k", metaKey: true, bubbles: true })
                        );
                      }}
                      className="w-full h-auto py-2 border-t border-border/55 bg-background/40 rounded-none gap-1.5 text-[11px] text-primary"
                    >
                      <SearchIcon className="size-3" />
                      <span>{isVi ? "Mở Command Palette (⌘K)" : "Open Command Palette (⌘K)"}</span>
                    </Button>
                  </PopoverContent>
                </Popover>

                {/* Interactive Symbol Market Status Badge & Schedule Popover */}
                <ChartMarketStatusBadge
                  symbol={symbol}
                  indicators={indicators}
                  onIndicatorsChange={handleIndicatorsChange}
                />
              </div>

              {/* Right Group: Timeframes + Template + Countdown + Actions */}
              <div className="flex flex-1 items-center gap-1.5 min-w-0 justify-end">
                <div
                  role="group"
                  aria-label={isVi ? "Khung thời gian" : "Timeframes"}
                  className="hidden @[960px]/toolbar:inline-flex items-center min-w-0 overflow-x-auto scrollbar-none"
                >
                  <TimeframeBar
                    timeframe={timeframe}
                    onTimeframeChange={handleTimeframeChange}
                  />
                </div>

                <span
                  role="separator"
                  aria-orientation="vertical"
                  className="hidden @[960px]/toolbar:block h-4 w-px bg-border/50 dark:bg-white/[0.08] shrink-0"
                />

                <div
                  role="group"
                  aria-label={isVi ? "Mẫu và đồng hồ nến" : "Template and candle timer"}
                  className="hidden @[520px]/toolbar:flex items-center gap-1.5 shrink-0"
                >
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
                      className={`inline-flex items-center gap-1.5 px-2 h-7 pointer-coarse:h-11 ${PHONE_CHROME_H} rounded-md border border-rose-500/40 bg-rose-500/15 font-mono text-xs text-rose-400 font-semibold shrink-0`}
                      title={marketClosedReason ?? (isVi ? "Thị trường hiện đang đóng cửa" : "Market is closed")}
                    >
                      <MoonIcon className="size-3 text-rose-400 shrink-0" />
                      <span>{isVi ? "Đóng cửa" : "Closed"}</span>
                    </div>
                  ) : (
                    <CandleCountdownBadge timeframe={timeframe} symbol={symbol} isVi={isVi} />
                  )}
                </div>

                <span
                  role="separator"
                  aria-orientation="vertical"
                  className="hidden @[520px]/toolbar:block h-4 w-px bg-border/50 dark:bg-white/[0.08] shrink-0"
                />

                <div
                  role="group"
                  aria-label={isVi ? "Tác vụ biểu đồ" : "Chart actions"}
                  className="flex items-center gap-1 shrink-0"
                >
                  <Popover open={mobileToolsOpen} onOpenChange={setMobileToolsOpen}>
                    <PopoverTrigger asChild>
                      <Button
                        variant="outline"
                        size="icon-xs"
                        className={`@[520px]/toolbar:hidden size-7 pointer-coarse:size-11 ${PHONE_CHROME_SIZE} rounded-md border-border/60 dark:border-white/[0.1] bg-background/80 dark:bg-white/[0.03] touch-manipulation`}
                        aria-label={isVi ? "Công cụ biểu đồ" : "Chart tools"}
                        title={isVi ? "Mẫu biểu đồ, tua nến" : "Template, replay"}
                      >
                        <EllipsisIcon className="size-3.5" />
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent
                      align="end"
                      tabIndex={-1}
                      onOpenAutoFocus={(e) => {
                        e.preventDefault();
                        (e.currentTarget as HTMLElement | null)?.focus({ preventScroll: true });
                      }}
                      className="w-64 p-2 flex flex-col gap-2"
                    >
                      <ChartTemplateButton
                        indicators={indicators}
                        onIndicatorsChange={handleIndicatorsChange}
                        onOpenAdvancedSettings={() => {
                          setMobileToolsOpen(false);
                          setChartSettingsTab("indicators");
                          setChartSettingsOpen(true);
                        }}
                        openOnHover={false}
                        className="h-10 w-full justify-start"
                      />
                      <Button
                        variant="outline"
                        size="md"
                        fullWidth
                        onClick={() => {
                          setMobileToolsOpen(false);
                          setChartActiveDrawingTool((prev) => (prev === "measure" ? "cursor" : "measure"));
                        }}
                        className={cn(
                          "justify-start gap-2 px-2.5 font-mono text-xs font-semibold touch-manipulation",
                          chartActiveDrawingTool === "measure" &&
                            "border-info/50 bg-info/15 text-info hover:not-disabled:bg-info/25 hover:not-disabled:text-info"
                        )}
                      >
                        <RulerIcon className="size-3.5" />
                        <span>{isVi ? "Đo giá & nến" : "Measure tool"}</span>
                      </Button>
                      <Button
                        variant="outline"
                        size="md"
                        fullWidth
                        onClick={() => {
                          setMobileToolsOpen(false);
                          setChartDrawingToolbarOpen((v) => !v);
                        }}
                        className={cn(
                          "justify-start gap-2 px-2.5 font-mono text-xs font-semibold touch-manipulation",
                          (chartDrawingToolbarOpen || chartActiveDrawingTool !== "cursor") &&
                            "border-primary/50 bg-primary/15 text-primary hover:not-disabled:bg-primary/25 hover:not-disabled:text-primary"
                        )}
                      >
                        <PenToolIcon className="size-3.5" />
                        <span>
                          {isVi ? "Công cụ vẽ" : "Drawing tools"}
                          {chartDrawingCount > 0 ? ` (${chartDrawingCount})` : ""}
                        </span>
                      </Button>
                      <Button
                        variant="outline"
                        size="md"
                        fullWidth
                        onClick={() => {
                          setMobileToolsOpen(false);
                          if (barReplay.isReplayActive) barReplay.stopReplay();
                          else barReplay.startReplay();
                        }}
                        className={cn(
                          "justify-start gap-2 px-2.5 font-mono text-xs font-semibold touch-manipulation",
                          barReplay.isReplayActive &&
                            "border-warn/50 bg-warn/20 text-warn hover:not-disabled:bg-warn/30 hover:not-disabled:text-warn"
                        )}
                      >
                        <HistoryIcon className="size-3.5" />
                        <span>{isVi ? "Tua nến" : "Bar replay"}</span>
                      </Button>
                    </PopoverContent>
                  </Popover>

                  {/* Measure Tool Button (docked cleanly in chart header bar) */}
                  <Button
                    variant="outline"
                    size="icon-xs"
                    onClick={() =>
                      setChartActiveDrawingTool((prev) => (prev === "measure" ? "cursor" : "measure"))
                    }
                    aria-pressed={chartActiveDrawingTool === "measure"}
                    className={cn(
                      `relative hidden @[520px]/toolbar:inline-flex size-7 pointer-coarse:size-11 ${PHONE_CHROME_SIZE} rounded-md border-border bg-card touch-manipulation`,
                      chartActiveDrawingTool === "measure"
                        ? "border-info/55 bg-info/15 text-info hover:not-disabled:bg-info/25 hover:not-disabled:text-info"
                        : "text-muted-foreground"
                    )}
                    title={
                      isVi
                        ? "Thước đo giá & nến (hoặc giữ Shift + Kéo chuột)"
                        : "Measure price & bars (or hold Shift + Drag)"
                    }
                    aria-label={isVi ? "Thước đo giá và nến" : "Measure tool"}
                  >
                    <RulerIcon className="size-3.5" />
                  </Button>

                  {/* Drawing Rail Toggle Button (docked cleanly in chart header bar) */}
                  <Button
                    variant="outline"
                    size="icon-xs"
                    onClick={() => setChartDrawingToolbarOpen((v) => !v)}
                    aria-pressed={chartDrawingToolbarOpen}
                    className={cn(
                      `relative hidden @[520px]/toolbar:inline-flex size-7 pointer-coarse:size-11 ${PHONE_CHROME_SIZE} rounded-md border-border bg-card touch-manipulation`,
                      chartDrawingToolbarOpen || (chartActiveDrawingTool !== "cursor" && chartActiveDrawingTool !== "measure")
                        ? "border-primary/55 bg-primary/15 text-primary hover:not-disabled:bg-primary/25 hover:not-disabled:text-primary"
                        : "text-muted-foreground"
                    )}
                    title={
                      isVi
                        ? "Công cụ vẽ biểu đồ (Alt+D)"
                        : "Chart drawing tools (Alt+D)"
                    }
                    aria-label={isVi ? "Công cụ vẽ biểu đồ" : "Drawing tools"}
                  >
                    <PenToolIcon className="size-3.5" />
                    {chartDrawingCount > 0 && (
                      <span className="absolute -top-1 -right-1 flex size-3.5 items-center justify-center rounded-full bg-primary text-[9px] font-mono font-bold tabular-nums text-primary-foreground">
                        {chartDrawingCount}
                      </span>
                    )}
                  </Button>

                  <Button
                    variant="outline"
                    size="icon-xs"
                    onClick={() => {
                      setChartSettingsTab("feed");
                      setChartSettingsOpen(true);
                    }}
                    className={`relative size-7 pointer-coarse:size-11 ${PHONE_CHROME_SIZE} rounded-md border-border bg-card touch-manipulation`}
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
                        isLiveConnected ? "bg-bull" : "bg-muted-foreground/50"
                      )}
                      title={dataSource === "gate" ? "Gate TradFi WS (~250ms)" : "MT5 Stream (~600ms)"}
                    />
                  </Button>

                  {/* Vela Bar Replay Button */}
                  <Button
                    variant="outline"
                    size="icon-xs"
                    onClick={() => {
                      if (barReplay.isReplayActive) barReplay.stopReplay();
                      else barReplay.startReplay();
                    }}
                    aria-pressed={barReplay.isReplayActive}
                    className={cn(
                      `relative hidden @[520px]/toolbar:inline-flex size-7 pointer-coarse:size-11 ${PHONE_CHROME_SIZE} rounded-md border-border bg-card touch-manipulation`,
                      barReplay.isReplayActive &&
                        "border-warn/50 bg-warn/20 text-warn hover:not-disabled:bg-warn/30 hover:not-disabled:text-warn"
                    )}
                    title={
                      isVi
                        ? "Vela Bar Replay: Tua lại và chạy nến lịch sử không có Lookahead Bias"
                        : "Vela Bar Replay: Step through historical candles without lookahead bias"
                    }
                    aria-label={isVi ? "Chế độ tua nến" : "Bar Replay Mode"}
                  >
                    <HistoryIcon className="size-3.5" />
                  </Button>

                  {/* Maximize / Restore Chart Button with Spring Motion */}
                  <Button
                    variant="outline"
                    size="icon-xs"
                    onClick={toggleMaximizeChart}
                    aria-pressed={isChartMaximized}
                    className={cn(
                      `size-7 pointer-coarse:size-11 ${PHONE_CHROME_SIZE} rounded-md border-border bg-card touch-manipulation`,
                      isChartMaximized
                        ? "border-primary/40 text-primary bg-primary/10 hover:not-disabled:bg-primary/20 hover:not-disabled:text-primary"
                        : "text-muted-foreground"
                    )}
                    title={isChartMaximized ? (isVi ? "Phục hồi bảng dưới (Ctrl+M)" : "Restore dock (Ctrl+M)") : (isVi ? "Tối đa hóa biểu đồ (Ctrl+M)" : "Maximize chart (Ctrl+M)")}
                    aria-label={isChartMaximized ? (isVi ? "Phục hồi bảng dưới" : "Restore dock") : (isVi ? "Tối đa hóa biểu đồ" : "Maximize chart")}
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
                  </Button>
                </div>
              </div>
            </div>

            {/* Compact Secondary Row for narrow containers / mobile / tablet split */}
            <div className="@[960px]/toolbar:hidden flex items-center justify-between gap-2 px-2 py-0.5 border-t border-border/30 dark:border-white/[0.05]">
              <div className="min-w-0 flex-1 overflow-x-auto scrollbar-none">
                <TimeframeBar
                  timeframe={timeframe}
                  onTimeframeChange={handleTimeframeChange}
                />
              </div>
              <div className="@[520px]/toolbar:hidden shrink-0">
                {isMarketClosed ? (
                  <div
                    className={`inline-flex h-7 pointer-coarse:h-11 ${PHONE_CHROME_H} items-center gap-1 rounded-md border border-rose-500/40 bg-rose-500/15 px-2 font-mono text-xs font-semibold text-rose-400`}
                    title={marketClosedReason ?? (isVi ? "Thị trường hiện đang đóng cửa" : "Market is closed")}
                  >
                    <MoonIcon className="size-3 shrink-0" />
                    <span>{isVi ? "Đóng" : "Closed"}</span>
                  </div>
                ) : (
                  <CandleCountdownBadge timeframe={timeframe} symbol={symbol} isVi={isVi} />
                )}
              </div>
            </div>
          </div>

          {/* Chart Canvas */}
          <div className="flex-1 w-full min-h-0 relative p-0 sm:p-0.5">
            {/* On-Chart Position HUD Overlay (bottom-left on mobile, top-right next to price scale on sm+) */}
            {tradeOverlayConfig.showPositionHud && currentSymbolPositions.length > 0 && (
              <div className="absolute bottom-8 left-2 z-20 pointer-events-auto flex flex-col gap-1 max-w-[calc(100%-4.75rem)] overflow-x-auto sm:bottom-auto sm:top-2.5 sm:left-auto sm:right-[76px] sm:items-end sm:max-w-md animate-in fade-in-50 duration-200 [scrollbar-width:none]">
                {currentSymbolPositions.length === 1 ? (() => {
                  const pos = currentSymbolPositions[0];
                  const isBuy = pos.type === "BUY";
                  const isProfit = pos.profit >= 0;
                  const ptsDiff = currentPrice > 0
                    ? (isBuy ? currentPrice - pos.openPrice : pos.openPrice - currentPrice)
                    : null;
                  const ptsDecimals = decimals > 2 ? 1 : 2;

                  return (
                    <div
                      key={`chart-pos-hud-${pos.ticket}`}
                      className="inline-flex whitespace-nowrap max-w-full items-center gap-1.5 sm:gap-2 px-2 sm:px-2.5 h-9 sm:h-7 rounded-lg border border-border/70 dark:border-white/[0.09] bg-background/90 dark:bg-black/80 backdrop-blur-md shadow-md text-xs font-mono select-none"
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
                          "font-bold text-[11px] tabular-nums inline-flex items-baseline",
                          isProfit ? "text-bull" : "text-bear"
                        )}
                      >
                        <RollingNumber
                          value={pos.profit}
                          format={{
                            style: "currency",
                            currency: "USD",
                            signDisplay: "exceptZero",
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          }}
                          duration={320}
                        />
                        {ptsDiff !== null && (
                          <span className="hidden sm:inline-flex items-baseline ml-1 font-normal opacity-85">
                            (
                            <RollingNumber
                              value={ptsDiff}
                              format={{
                                signDisplay: "exceptZero",
                                minimumFractionDigits: ptsDecimals,
                                maximumFractionDigits: ptsDecimals,
                                useGrouping: false,
                              }}
                              duration={280}
                            />
                            &nbsp;pts)
                          </span>
                        )}
                      </span>
                      <Button
                        variant="ghost"
                        size="icon-xs"
                        onClick={handleOpenPositionsTab}
                        className="ml-0.5 size-9 pointer-fine:size-6 text-muted-foreground touch-manipulation"
                        title={locale === "vi" ? "Xem chi tiết tab Vị Thế" : "View positions tab"}
                      >
                        <ExternalLinkIcon className="size-3" />
                      </Button>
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
                      <div className="inline-flex whitespace-nowrap max-w-full items-center gap-1.5 sm:gap-2 px-2 sm:px-2.5 h-9 sm:h-7 rounded-lg border border-border/70 dark:border-white/[0.09] bg-background/90 dark:bg-black/80 backdrop-blur-md shadow-md text-xs font-mono select-none">
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-primary/20 text-primary border border-primary/30 inline-flex items-baseline gap-1">
                          <RollingNumber value={currentSymbolPositions.length} format={{ maximumFractionDigits: 0 }} duration={260} />
                          <span>{locale === "vi" ? "VỊ THẾ" : "POS"} •</span>
                          <RollingNumber value={totalVol} format={{ minimumFractionDigits: 2, maximumFractionDigits: 2 }} duration={260} />
                          <span>L</span>
                        </span>
                        <span className="text-muted-foreground text-[11px] tabular-nums">
                          @{avgPrice.toFixed(decimals)}
                        </span>
                        <span className="text-muted-foreground/40 text-[10px]">•</span>
                        <span
                          className={cn(
                            "font-bold text-[11px] tabular-nums inline-flex items-baseline gap-1",
                            isProfit ? "text-bull" : "text-bear"
                          )}
                        >
                          <span>Net:</span>
                          <RollingNumber
                            value={totalProfit}
                            format={{
                              style: "currency",
                              currency: "USD",
                              signDisplay: "exceptZero",
                              minimumFractionDigits: 2,
                              maximumFractionDigits: 2,
                            }}
                            duration={320}
                          />
                        </span>
                        <Button
                          variant="ghost"
                          size="icon-xs"
                          onClick={() => setIsPositionHudExpanded((v) => !v)}
                          className="size-9 pointer-fine:size-6 text-muted-foreground touch-manipulation"
                          title={isPositionHudExpanded ? (locale === "vi" ? "Thu gọn" : "Collapse") : (locale === "vi" ? "Xem từng vị thế" : "Expand details")}
                        >
                          <ChevronDownIcon
                            className={cn(
                              "size-3.5 transition-transform duration-200",
                              isPositionHudExpanded && "rotate-180 text-primary"
                            )}
                          />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon-xs"
                          onClick={handleOpenPositionsTab}
                          className="size-9 pointer-fine:size-6 text-muted-foreground touch-manipulation"
                          title={locale === "vi" ? "Xem chi tiết tab Vị Thế" : "View positions tab"}
                        >
                          <ExternalLinkIcon className="size-3" />
                        </Button>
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
                            const ptsDecimals = decimals > 2 ? 1 : 2;

                            return (
                              <div
                                key={`chart-pos-hud-${pos.ticket}`}
                                className="inline-flex items-center gap-1.5 sm:gap-2 px-2 sm:px-2.5 h-6 rounded-md border border-border/60 bg-background/95 text-[11px] font-mono select-none"
                              >
                                <span
                                  className={cn(
                                    "px-1 py-0.2 rounded text-[10px] font-bold uppercase",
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
                                    "font-semibold text-[11px] tabular-nums ml-auto inline-flex items-baseline",
                                    isPosProfit ? "text-bull" : "text-bear"
                                  )}
                                >
                                  <RollingNumber
                                    value={pos.profit}
                                    format={{
                                      style: "currency",
                                      currency: "USD",
                                      signDisplay: "exceptZero",
                                      minimumFractionDigits: 2,
                                      maximumFractionDigits: 2,
                                    }}
                                    duration={320}
                                  />
                                  {ptsDiff !== null && (
                                    <span className="ml-1 font-normal opacity-80 text-[10px] inline-flex items-baseline">
                                      (
                                      <RollingNumber
                                        value={ptsDiff}
                                        format={{
                                          signDisplay: "exceptZero",
                                          minimumFractionDigits: ptsDecimals,
                                          maximumFractionDigits: ptsDecimals,
                                          useGrouping: false,
                                        }}
                                        duration={280}
                                      />
                                      &nbsp;pts)
                                    </span>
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
                  symbol={symbol}
                  timeframe={timeframe}
                  enableDrawingTools={true}
                  hideFloatingDrawingTriggers={true}
                  drawingToolbarOpen={chartDrawingToolbarOpen}
                  onDrawingToolbarOpenChange={setChartDrawingToolbarOpen}
                  activeDrawingTool={chartActiveDrawingTool}
                  onActiveDrawingToolChange={setChartActiveDrawingTool}
                  onDrawingCountChange={setChartDrawingCount}
                  lines={effectiveChartOverlays.lines}
                  boxes={effectiveChartOverlays.boxes}
                  segments={effectiveChartOverlays.segments}
                  polylines={effectiveChartOverlays.polylines}
                  levels={effectiveChartOverlays.levels}
                  bands={effectiveChartOverlays.bands}
                  markers={effectiveChartOverlays.markers}
                  marks={effectiveChartOverlays.marks}
                  fitContainerHeight={true}
                  decimals={decimals}
                  visibleBars={chartVisibleBars}
                  className="h-full w-full"
                  extraRightBars={12}
                  countdownTarget={chartCountdownTarget}
                  onLoadOlderCandles={handleLoadOlderCandles}
                  isLoadingOlder={isLoadingOlder}
                  onReplayFromTime={(_timeSec, barIndex) => {
                    barReplay.startReplay(barIndex);
                  }}
                  isDark={isDark}
                />
                <PerformanceHud
                  suite={seriesData?.indicators?.suite}
                  showMtfDash={indicators.mtf_dash}
                  currentTimeframe={timeframe}
                  onSelectTimeframe={handleTimeframeChange}
                  className=""
                />

                {/* Live Liquidity Sweep & MT5 SL Danger Pills */}
                {((indicators.liq && liquiditySweeps && liquiditySweeps.liveSweeps.length > 0) || slWarnings.length > 0) && (
                  <div
                    className={cn(
                      "absolute left-1/2 -translate-x-1/2 z-20 pointer-events-none flex flex-wrap items-center justify-center gap-1.5 max-w-[calc(100%-2rem)]",
                      barReplay.isReplayActive ? "top-22" : "top-2"
                    )}
                  >
                    {indicators.liq &&
                      liquiditySweeps?.liveSweeps.slice(0, 2).map((live) => {
                        const sideLabel = live.side === "buy_side" ? "BSL" : "SSL";
                        return (
                          <div
                            key={`live-sweep-pill-${live.id}`}
                            className="inline-flex items-center gap-1.5 px-2.5 h-6 rounded-full border border-amber-500/50 bg-amber-500/15 dark:bg-black/85 backdrop-blur-md text-amber-400 font-mono text-[10px] font-bold shadow-lg"
                          >
                            <ZapIcon className="size-3 shrink-0 animate-pulse" />
                            <span>
                              {isVi
                                ? `Đang quét ${sideLabel} @ ${live.level.toFixed(decimals)} — Chờ đóng nến`
                                : `Sweeping ${sideLabel} @ ${live.level.toFixed(decimals)} — Wait close`}
                            </span>
                          </div>
                        );
                      })}
                    {slWarnings.slice(0, 1).map((warn) => (
                      <div
                        key={`sl-warn-pill-${warn.ticket}`}
                        title={isVi ? warn.reasonVi : warn.reasonEn}
                        className="pointer-events-auto inline-flex items-center gap-1.5 px-2.5 h-6 rounded-full border border-rose-500/50 bg-rose-500/15 dark:bg-black/85 backdrop-blur-md text-rose-400 font-mono text-[10px] font-bold shadow-lg"
                      >
                        <ShieldAlertIcon className="size-3 shrink-0" />
                        <span>
                          {isVi
                            ? `SL #${warn.ticket} sát vùng ${warn.side === "BUY" ? "SSL" : "BSL"} (${warn.poolLevel.toFixed(decimals)}) → Nên dời ${warn.suggestedSafeSl.toFixed(decimals)}`
                            : `SL #${warn.ticket} near ${warn.side === "BUY" ? "SSL" : "BSL"} (${warn.poolLevel.toFixed(decimals)}) → Safe ${warn.suggestedSafeSl.toFixed(decimals)}`}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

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
          {/* Unified Pro Dock Header (32px desktop / 44px touch) */}
          <div className="flex flex-col border-b border-border/50 dark:border-white/[0.07] shrink-0 bg-card/30 dark:bg-black/75 backdrop-blur-md text-xs select-none">
          <div className={`flex items-center justify-between px-2 sm:px-3 h-11 pointer-fine:h-8 ${PHONE_CHROME_H} gap-1.5 sm:gap-2`}>
            {/* Left: Segmented Tab Switcher & Desktop Inline Telemetry */}
            <div className="flex items-center gap-2 min-w-0 flex-1">
              <div
                role="group"
                aria-label={isVi ? "Mục bảng điều khiển lệnh" : "Dock tabs"}
                className="inline-flex items-center gap-0.5 rounded-[7px] border border-border/50 bg-muted/20 p-0.5 min-w-0 max-w-full overflow-x-auto scrollbar-none"
              >
                {(
                  [
                    {
                      id: "positions" as const,
                      Icon: LayersIcon,
                      labelFull: isVi ? "Vị Thế Đang Mở" : "Open Positions",
                      labelShort: isVi ? "Vị Thế" : "Positions",
                      count: positions.length,
                    },
                    {
                      id: "history" as const,
                      Icon: HistoryIcon,
                      labelFull: isVi ? "Lịch Sử Vị Thế" : "Trade History",
                      labelShort: isVi ? "Lịch Sử" : "History",
                      count: history.length,
                    },
                    {
                      id: "news" as const,
                      Icon: NewspaperIcon,
                      labelFull: isVi ? "Tin Tức" : "News",
                      labelShort: isVi ? "Tin Tức" : "News",
                      count: filteredNewsEvents.length,
                    },
                  ] as const
                ).map((tab) => {
                  const isActive = activeBottomTab === tab.id;
                  const TabIcon = tab.Icon;
                  return (
                    <Button
                      key={tab.id}
                      variant="ghost"
                      size="sm"
                      aria-pressed={isActive}
                      onClick={(e) => {
                        setActiveBottomTab(tab.id);
                        e.currentTarget.scrollIntoView({ behavior: "smooth", inline: "nearest", block: "nearest" });
                        if (isChartMaximized) toggleMaximizeChart();
                      }}
                      className={cn(
                        `relative isolate h-auto gap-1 sm:gap-1.5 px-1.5 sm:px-2 min-h-9 pointer-fine:min-h-0 pointer-fine:py-0.5 ${PHONE_CHROME_MIN0} rounded-[5px] text-[11px] font-medium [transition-property:color,background-color] [transition-duration:var(--duration-fast)] [transition-timing-function:var(--ease-standard)] shrink-0 touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/80 focus-visible:ring-inset`,
                        isActive
                          ? "text-primary font-semibold hover:not-disabled:bg-transparent hover:not-disabled:text-primary"
                          : "text-muted-foreground hover:not-disabled:text-foreground hover:not-disabled:bg-muted/40"
                      )}
                    >
                      {isActive && (
                        <motion.span
                          layoutId="terminal-dock-tab-highlight"
                          initial={false}
                          transition={ARC_SPRING.morph}
                          aria-hidden
                          className="pointer-events-none absolute inset-0 -z-10 rounded-[5px] border border-primary/35 bg-primary/12 shadow-xs"
                        />
                      )}
                      <TabIcon className="size-3.5 shrink-0" />
                      {tab.labelShort !== tab.labelFull ? (
                        <>
                          <span className="hidden sm:inline">{tab.labelFull}</span>
                          <span className="sm:hidden">{tab.labelShort}</span>
                        </>
                      ) : (
                        <span>{tab.labelFull}</span>
                      )}
                      <span className="font-mono text-[11px] tabular-nums opacity-85">({tab.count})</span>
                    </Button>
                  );
                })}
              </div>

              {/* Vertical divider */}
              <div className="hidden sm:block h-3.5 w-px bg-border/50 shrink-0" />

              {/* Live Inline Metrics according to active tab (Desktop) */}
              {activeBottomTab === "news" ? (
                <div className="hidden sm:flex items-center gap-2 text-[11px] leading-none text-muted-foreground shrink-0 whitespace-nowrap">
                  <span className="inline-flex items-center gap-1.5 font-mono">
                    <span
                      className={cn(
                        "size-1.5 rounded-full",
                        tradeOverlayConfig.newsPriorityFilter === "high"
                          ? "bg-rose-500 shadow-[0_0_6px_rgba(244,63,94,0.8)]"
                          : tradeOverlayConfig.newsPriorityFilter === "medium_high"
                            ? "bg-amber-400"
                            : "bg-sky-400"
                      )}
                    />
                    <span className="text-foreground font-semibold">
                      {tradeOverlayConfig.newsPriorityFilter === "high"
                        ? (isVi ? "Ưu tiên: Tin đỏ" : "Priority: Red")
                        : tradeOverlayConfig.newsPriorityFilter === "medium_high"
                          ? (isVi ? "Đỏ + Cam" : "Red + Amber")
                          : (isVi ? "Tất cả tin" : "All Impact")}
                    </span>
                  </span>
                  <span className="text-border/60">·</span>
                  <span className="font-mono tabular-nums">{symbol} / USD</span>
                </div>
              ) : activeBottomTab === "positions" ? (
                <div className="hidden sm:flex items-center gap-2 text-[11px] leading-none text-muted-foreground shrink-0 whitespace-nowrap">
                  <span>
                    {filteredDockPositions.length !== positions.length ? (
                      <span className="inline-flex items-baseline gap-1">
                        <span className="font-mono font-semibold text-foreground tabular-nums">
                          <RollingNumber value={filteredDockPositions.length} format={{ maximumFractionDigits: 0 }} duration={240} />
                          /
                          <RollingNumber value={positions.length} format={{ maximumFractionDigits: 0 }} duration={240} />
                        </span>
                        <span>pos</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-baseline gap-1">
                        <span className="font-mono font-semibold text-foreground tabular-nums">
                          <RollingNumber value={positions.length} format={{ maximumFractionDigits: 0 }} duration={240} />
                        </span>
                        <span>pos</span>
                      </span>
                    )}
                  </span>
                  <span className="text-border/60">·</span>
                  <span className="inline-flex items-baseline gap-1">
                    <span>Vol:</span>
                    <span className="font-mono font-semibold text-foreground tabular-nums">
                      <RollingNumber value={dockPositionsVolume} format={{ minimumFractionDigits: 2, maximumFractionDigits: 2 }} duration={260} />L
                    </span>
                  </span>
                  <div
                    className={cn(
                      "px-2 py-0.5 rounded-[6px] text-[11px] font-semibold font-mono tabular-nums inline-flex items-center",
                      dockPositionsProfit >= 0
                        ? "bg-bull/12 text-bull border border-bull/25"
                        : "bg-bear/12 text-bear border border-bear/25"
                    )}
                  >
                    <RollingNumber
                      value={dockPositionsProfit}
                      format={{
                        style: "currency",
                        currency: "USD",
                        signDisplay: "exceptZero",
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      }}
                      duration={320}
                    />
                  </div>
                </div>
              ) : (
                <div className="hidden sm:flex items-center gap-2 text-[11px] leading-none text-muted-foreground shrink-0 whitespace-nowrap">
                  <span>
                    {filteredDockHistory.length !== history.length ? (
                      <span className="inline-flex items-baseline gap-1">
                        <span className="font-mono font-semibold text-foreground tabular-nums">
                          <RollingNumber value={filteredDockHistory.length} format={{ maximumFractionDigits: 0 }} duration={240} />
                          /
                          <RollingNumber value={history.length} format={{ maximumFractionDigits: 0 }} duration={240} />
                        </span>
                        <span>{locale === "vi" ? "đóng" : "closed"}</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-baseline gap-1">
                        <span className="font-mono font-semibold text-foreground tabular-nums">
                          <RollingNumber value={history.length} format={{ maximumFractionDigits: 0 }} duration={240} />
                        </span>
                        <span>{locale === "vi" ? "đóng" : "closed"}</span>
                      </span>
                    )}
                  </span>
                  <span className="text-border/60">·</span>
                  <span className="inline-flex items-baseline gap-1">
                    <span>WR:</span>
                    <span className="font-mono font-semibold text-bull tabular-nums">
                      <RollingNumber
                        value={dockHistoryWinRate / 100}
                        format={{ style: "percent", minimumFractionDigits: 1, maximumFractionDigits: 1 }}
                        duration={280}
                      />
                    </span>
                  </span>
                  <div
                    className={cn(
                      "px-2 py-0.5 rounded-[6px] text-[11px] font-semibold font-mono tabular-nums inline-flex items-center",
                      dockHistoryNetPnl >= 0
                        ? "bg-bull/12 text-bull border border-bull/25"
                        : "bg-bear/12 text-bear border border-bear/25"
                    )}
                  >
                    <RollingNumber
                      value={dockHistoryNetPnl}
                      format={{
                        style: "currency",
                        currency: "USD",
                        signDisplay: "exceptZero",
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      }}
                      duration={320}
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Right: Quick Overlay/News Filter, Search & Collapse/Expand */}
            <div className="flex items-center gap-1.5 shrink-0 pr-0.5">
              {/* Quick News & Trade Display Filter Popover */}
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    size="xs"
                    className="h-9 pointer-fine:h-6 gap-1.5 px-2 rounded-[6px] border-border/50 dark:border-white/[0.08] bg-background/60 dark:bg-black/60 font-mono text-[11px] text-foreground hover:not-disabled:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/75 touch-manipulation"
                    title={isVi ? "Bật/tắt hiển thị Lệnh & Tin tức" : "Toggle Trades & News overlays"}
                  >
                    <span
                      className={cn(
                        "size-1.5 rounded-full shrink-0",
                        !tradeOverlayConfig.showTimelineNews
                          ? "bg-muted-foreground/40"
                          : tradeOverlayConfig.newsPriorityFilter === "high"
                            ? "bg-rose-500 shadow-[0_0_6px_rgba(244,63,94,0.8)]"
                            : tradeOverlayConfig.newsPriorityFilter === "medium_high"
                              ? "bg-amber-400"
                              : "bg-sky-400"
                      )}
                    />
                    <span className="hidden md:inline">
                      {isVi ? "News" : "News"}:{" "}
                      {!tradeOverlayConfig.showTimelineNews
                        ? (isVi ? "Tắt" : "Off")
                        : tradeOverlayConfig.newsPriorityFilter === "high"
                          ? (isVi ? "Đỏ" : "High")
                          : tradeOverlayConfig.newsPriorityFilter === "medium_high"
                            ? (isVi ? "Đỏ+Cam" : "Med+")
                            : (isVi ? "Tất cả" : "All")}
                    </span>
                    <span className="text-border/60 hidden md:inline">|</span>
                    <span className="hidden md:inline text-muted-foreground">
                      {isVi ? "Lệnh" : "Trades"}:{" "}
                      <span className={cn("font-semibold", tradeOverlayConfig.showHistory || tradeOverlayConfig.showTimelineTrades ? "text-emerald-400" : "text-muted-foreground")}>
                        {tradeOverlayConfig.showHistory || tradeOverlayConfig.showTimelineTrades ? "ON" : "OFF"}
                      </span>
                    </span>
                    <ChevronDownIcon className="size-3 text-muted-foreground shrink-0" />
                  </Button>
                </PopoverTrigger>
                <PopoverContent
                  align="end"
                  className="w-72 p-3 rounded-xl border border-border/60 dark:border-white/[0.1] bg-background/95 dark:bg-black/95 backdrop-blur-2xl shadow-[0_20px_60px_rgba(0,0,0,0.85)] z-50 space-y-3 text-xs"
                >
                  <div className="flex items-center justify-between border-b border-border/40 dark:border-white/[0.08] pb-2">
                    <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-foreground">
                      {isVi ? "Hiển thị Lệnh & Tin Tức" : "Trades & News Filter"}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setChartSettingsTab("overlays");
                        setChartSettingsOpen(true);
                      }}
                      className="text-[10px] font-mono text-primary hover:underline"
                    >
                      {isVi ? "Nâng cao →" : "Advanced →"}
                    </button>
                  </div>

                  {/* News Priority Selector */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-semibold text-foreground">
                        {isVi ? "Tin tức dưới biểu đồ (News)" : "Economic News Rail"}
                      </span>
                      <Switch
                        label={isVi ? "Tin tức dưới biểu đồ (News)" : "Economic News Rail"}
                        checked={tradeOverlayConfig.showTimelineNews}
                        onCheckedChange={(checked) =>
                          handleTradeOverlayConfigChange({
                            ...tradeOverlayConfig,
                            showTimelineNews: checked,
                          })
                        }
                      />
                    </div>
                    <div className="grid grid-cols-3 gap-1 pt-0.5">
                      {(
                        [
                          {
                            id: "high",
                            label: isVi ? "Tin đỏ" : "Red",
                            dot: "bg-rose-500 shadow-[0_0_6px_rgba(244,63,94,0.8)]",
                            activeCls: "border-rose-500/50 bg-rose-500/15 text-rose-300 font-bold",
                          },
                          {
                            id: "medium_high",
                            label: isVi ? "Đỏ+Cam" : "Med+",
                            dot: "bg-amber-400 shadow-[0_0_6px_rgba(251,191,36,0.75)]",
                            activeCls: "border-amber-500/50 bg-amber-500/15 text-amber-300 font-bold",
                          },
                          {
                            id: "all",
                            label: isVi ? "Tất cả" : "All",
                            dot: "bg-sky-400 shadow-[0_0_6px_rgba(56,189,248,0.75)]",
                            activeCls: "border-sky-500/50 bg-sky-500/15 text-sky-300 font-bold",
                          },
                        ] as Array<{ id: NewsPriorityFilter; label: string; dot: string; activeCls: string }>
                      ).map((opt) => {
                        const selected = tradeOverlayConfig.newsPriorityFilter === opt.id;
                        return (
                          <Button
                            key={opt.id}
                            variant="outline"
                            size="xs"
                            disabled={!tradeOverlayConfig.showTimelineNews}
                            onClick={() =>
                              handleTradeOverlayConfigChange({
                                ...tradeOverlayConfig,
                                newsPriorityFilter: opt.id,
                              })
                            }
                            className={cn(
                              "h-7 gap-1 px-1.5 text-[11px] font-mono",
                              selected
                                ? opt.activeCls
                                : "border-border/50 dark:border-white/[0.08] bg-muted/20 dark:bg-white/[0.03] text-muted-foreground hover:text-foreground",
                            )}
                          >
                            <span className={cn("size-1.5 rounded-full shrink-0", opt.dot)} />
                            <span>{opt.label}</span>
                          </Button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Trade Toggles */}
                  <div className="space-y-2 pt-2 border-t border-border/40 dark:border-white/[0.08]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] text-foreground">
                        {isVi ? "Vị thế đang mở (MT5)" : "Open Positions"}
                      </span>
                      <Switch
                        label={isVi ? "Vị thế đang mở (MT5)" : "Open Positions"}
                        checked={tradeOverlayConfig.showPositions}
                        onCheckedChange={(checked) =>
                          handleTradeOverlayConfigChange({
                            ...tradeOverlayConfig,
                            showPositions: checked,
                          })
                        }
                      />
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] text-foreground">
                        {isVi ? "Lịch sử lệnh trên nến" : "Chart Trade Segments"}
                      </span>
                      <Switch
                        label={isVi ? "Lịch sử lệnh trên nến" : "Chart Trade Segments"}
                        checked={tradeOverlayConfig.showHistory}
                        onCheckedChange={(checked) =>
                          handleTradeOverlayConfigChange({
                            ...tradeOverlayConfig,
                            showHistory: checked,
                          })
                        }
                      />
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] text-foreground">
                        {isVi ? "Lịch sử lệnh dưới Timeline" : "Timeline Trade Pins"}
                      </span>
                      <Switch
                        label={isVi ? "Lịch sử lệnh dưới Timeline" : "Timeline Trade Pins"}
                        checked={tradeOverlayConfig.showTimelineTrades}
                        onCheckedChange={(checked) =>
                          handleTradeOverlayConfigChange({
                            ...tradeOverlayConfig,
                            showTimelineTrades: checked,
                          })
                        }
                      />
                    </div>
                  </div>
                </PopoverContent>
              </Popover>

              {/* Quick Search */}
              <div className="relative hidden sm:flex items-center">
                <SearchIcon className="absolute left-2 size-3 text-muted-foreground/75 pointer-events-none" />
                <input
                  type="text"
                  placeholder={locale === "vi" ? "Lọc mã / ticket..." : "Search..."}
                  value={dockSearchTerm}
                  onChange={(e) => setDockSearchTerm(e.target.value)}
                  className="w-36 sm:w-44 h-8 pointer-fine:h-6 text-[11px] font-sans rounded-[6px] border border-border/50 bg-background/60 pl-6.5 pr-5.5 text-foreground placeholder:text-muted-foreground/70 focus:outline-none focus:border-primary/50 transition-colors"
                />
                {dockSearchTerm && (
                  <Button
                    variant="ghost"
                    size="icon-xs"
                    onClick={() => setDockSearchTerm("")}
                    className="absolute right-0.5 size-5 rounded-[4px] text-muted-foreground"
                    title={locale === "vi" ? "Xóa tìm kiếm" : "Clear search"}
                  >
                    <XIcon className="size-2.5" />
                  </Button>
                )}
              </div>

              {/* Collapse / Expand Toggle */}
              <Button
                variant="outline"
                size="icon-xs"
                onClick={toggleMaximizeChart}
                className="size-9 pointer-fine:size-6 rounded-[6px] border-border/50 bg-background/60 text-muted-foreground hover:not-disabled:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/75 touch-manipulation"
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
              </Button>
            </div>
          </div>

          {/* Mobile-only Compact Telemetry Strip (unclipped full width when dock is open) */}
          {!isChartMaximized && (
            <div className="flex sm:hidden items-center justify-between gap-2 px-2.5 py-1 border-t border-border/35 dark:border-white/[0.05] bg-muted/15 text-[11px] font-mono text-muted-foreground">
              {activeBottomTab === "news" ? (
                <>
                  <span className="inline-flex items-center gap-1.5 min-w-0 truncate">
                    <span
                      className={cn(
                        "size-1.5 rounded-full shrink-0",
                        tradeOverlayConfig.newsPriorityFilter === "high"
                          ? "bg-rose-500 shadow-[0_0_6px_rgba(244,63,94,0.8)]"
                          : tradeOverlayConfig.newsPriorityFilter === "medium_high"
                            ? "bg-amber-400"
                            : "bg-sky-400"
                      )}
                    />
                    <span className="text-foreground font-semibold truncate">
                      {tradeOverlayConfig.newsPriorityFilter === "high"
                        ? (isVi ? "Ưu tiên: Tin đỏ" : "Priority: Red")
                        : tradeOverlayConfig.newsPriorityFilter === "medium_high"
                          ? (isVi ? "Đỏ + Cam" : "Red + Amber")
                          : (isVi ? "Tất cả tin" : "All Impact")}
                    </span>
                  </span>
                  <span className="tabular-nums shrink-0">{symbol} / USD</span>
                </>
              ) : activeBottomTab === "positions" ? (
                <>
                  <span className="inline-flex items-center gap-1.5 tabular-nums min-w-0 truncate">
                    <span className="font-semibold text-foreground">
                      {filteredDockPositions.length !== positions.length
                        ? `${filteredDockPositions.length}/${positions.length}`
                        : positions.length}
                    </span>
                    <span>pos</span>
                    <span className="text-border/60">·</span>
                    <span>Vol {dockPositionsVolume.toFixed(2)}L</span>
                  </span>
                  <div
                    className={cn(
                      "px-2 py-0.5 rounded-[6px] text-[11px] font-semibold tabular-nums inline-flex items-center shrink-0",
                      dockPositionsProfit >= 0
                        ? "bg-bull/15 text-bull border border-bull/25"
                        : "bg-bear/15 text-bear border border-bear/25"
                    )}
                  >
                    <RollingNumber
                      value={dockPositionsProfit}
                      format={{
                        style: "currency",
                        currency: "USD",
                        signDisplay: "exceptZero",
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      }}
                      duration={320}
                    />
                  </div>
                </>
              ) : (
                <>
                  <span className="inline-flex items-center gap-1.5 tabular-nums min-w-0 truncate">
                    <span className="font-semibold text-foreground">
                      {filteredDockHistory.length !== history.length
                        ? `${filteredDockHistory.length}/${history.length}`
                        : history.length}
                    </span>
                    <span>{locale === "vi" ? "đóng" : "closed"}</span>
                    <span className="text-border/60">·</span>
                    <span>
                      WR <span className="font-semibold text-bull">{dockHistoryWinRate.toFixed(1)}%</span>
                    </span>
                  </span>
                  <div
                    className={cn(
                      "px-2 py-0.5 rounded-[6px] text-[11px] font-semibold tabular-nums inline-flex items-center shrink-0",
                      dockHistoryNetPnl >= 0
                        ? "bg-bull/15 text-bull border border-bull/25"
                        : "bg-bear/15 text-bear border border-bear/25"
                    )}
                  >
                    <RollingNumber
                      value={dockHistoryNetPnl}
                      format={{
                        style: "currency",
                        currency: "USD",
                        signDisplay: "exceptZero",
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      }}
                      duration={320}
                    />
                  </div>
                </>
              )}
            </div>
          )}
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

          {!isChartMaximized && activeBottomTab === "news" && (
            <div className="flex-1 min-h-0 overflow-y-auto p-2.5 sm:p-3 space-y-1.5">
              {(() => {
                const q = dockSearchTerm.trim().toLowerCase();
                const shown = q
                  ? filteredNewsEvents.filter(
                      (ev) =>
                        ev.title.toLowerCase().includes(q) ||
                        ev.currency.toLowerCase().includes(q),
                    )
                  : filteredNewsEvents;
                if (shown.length === 0) {
                  return (
                    <div className="flex h-full min-h-[120px] flex-col items-center justify-center gap-1 text-xs text-muted-foreground font-mono">
                      <span>
                        {isVi
                          ? "Không có sự kiện tin tức khớp bộ lọc hiện tại."
                          : "No economic news matching current priority filter."}
                      </span>
                    </div>
                  );
                }
                return shown.map((ev, idx) => {
                  const isHigh = ev.impact === "high";
                  const isMed = ev.impact === "medium";
                  const accent = isHigh
                    ? "text-rose-400 border-rose-500/35 bg-rose-500/12"
                    : isMed
                      ? "text-amber-400 border-amber-500/35 bg-amber-500/12"
                      : "text-sky-400 border-sky-500/35 bg-sky-500/12";
                  const timeStr = new Date(ev.at).toLocaleString(isVi ? "vi-VN" : "en-US", {
                    month: "2-digit",
                    day: "2-digit",
                    hour: "2-digit",
                    minute: "2-digit",
                  });
                  return (
                    <div
                      key={`${ev.currency}-${ev.title}-${ev.at}-${idx}`}
                      className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 rounded-lg border border-border/50 dark:border-white/[0.07] bg-muted/20 dark:bg-white/[0.025] px-3 py-2 text-xs hover:bg-muted/35 dark:hover:bg-white/[0.045] transition-colors"
                    >
                      <div className="flex items-center gap-2 min-w-0 flex-1">
                        <span className={cn("px-1.5 py-0.5 rounded text-[10px] font-mono font-bold uppercase border shrink-0", accent)}>
                          {ev.currency} · {ev.impact.toUpperCase()}
                        </span>
                        <span className="font-medium text-foreground truncate">{ev.title}</span>
                      </div>
                      <div className="flex items-center gap-3 font-mono text-[11px] tabular-nums shrink-0">
                        <span className="text-muted-foreground">{timeStr}</span>
                        {ev.actual && (
                          <span className="text-emerald-400 font-semibold">
                            Act: {ev.actual}
                          </span>
                        )}
                        {ev.forecast && (
                          <span className="text-foreground/85">
                            Fcst: {ev.forecast}
                          </span>
                        )}
                        {ev.previous && (
                          <span className="hidden md:inline text-muted-foreground">
                            Prev: {ev.previous}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                });
              })()}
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
