"use client";

import { useMemo, useState, useEffect, useRef, useCallback, type CSSProperties, type ReactNode } from "react";
import { useDemo } from "@/lib/gate/use-demo";
import { useExness } from "@/lib/exness/use-exness";
import { ReplayPaperBar } from "@/components/gate/replay-paper-bar";
import { useDeskFetch } from "@/hooks/use-desk-fetch";
import type { DeskCalendarResponse, DeskSmcResponse } from "@/lib/desk";
import type { Mt5HistoryTrade, Mt5PendingOrder, Mt5Position } from "@/lib/mt5/types";
import type { Candle } from "@/lib/charts/types";
import { AuroraChart } from "@/components/charts/aurora-chart";
import type { AuroraTheme, ChartDrawingTool, SeriesStyle } from "@auroragl/core";
import { PerformanceHud } from "@/components/desk/mtf-hud";
import { isMatchingSymbol, type TradeOverlayConfig } from "@/lib/desk/trade-overlays";
import type { ChartAppearanceConfig } from "@/lib/desk/chart-appearance";
import { ChartStyleButton } from "@/components/desk/chart-style-button";
import { ChartIndicatorLegend } from "@/components/desk/chart-indicator-legend";
import {
  ChartDecisionStrip,
  isChartDecisionStripVisible,
} from "@/components/desk/chart-decision-strip";
import type { ChartCalmMode } from "@/lib/desk/chart-calm-mode";
import { TrendSignalsHud } from "@/components/desk/trend-signals-hud";
import { TimeframeBar } from "@/components/desk/timeframe-bar";
import {
  useMtfAnchorBars,
  useTerminalStreamData,
  useTerminalAnnotations,
  useMobileChartHudLayout,
  resolveEffectiveFreshness,
} from "./index";
import { useBarReplay } from "./use-bar-replay";
import { ReplayToolbar } from "./replay-toolbar";
import type { ForexDataSource } from "@/lib/forex/data-source";
import { normalizeTimeframe } from "@/lib/forex/candle-aggregator";
import type { ChartPaneId } from "@/lib/desk/chart-layout";
import {
  HistoryIcon,
  SlidersHorizontalIcon,
  ShieldAlertIcon,
  XIcon,
} from "lucide-react";
import { DeskChartFrame } from "@/components/charts/desk-chart-frame";
import { ChartMarketStatusBadge } from "@/components/charts/chart-market-status-badge";
import { DeskSymbolPicker } from "@/components/desk/desk-symbol-picker";
import { Button } from "@/components/panelui/button";
import { FROSTED_COCKPIT_ISLAND } from "@/components/panelui/frosted-surface";
import { Toolbar } from "@/components/panelui/toolbar";
import { appToaster } from "@/lib/ui/toaster";
import { cn } from "@/lib/utils";
import { PHONE_CHROME_H } from "@/lib/desk/chart-viewport";
import type { IndicatorVisibility } from "@/lib/desk/indicator-profiles";
import type { IndicatorMutedMap, IndicatorParams } from "@/lib/desk/indicator-params";
import { useTerminalTimelineMarks } from "./use-terminal-timeline-marks";
import { useTerminalIndicatorPipeline } from "./use-terminal-indicator-pipeline";
import { TerminalChartPositionHud } from "./terminal-chart-position-hud";
import { TerminalChartToolbarOverflow } from "./terminal-chart-toolbar-overflow";
import { publishDataQualitySnapshot } from "@/lib/desk/data-quality-store";
import {
  TerminalChartDoorPortal,
  TerminalChartEmptyState,
  TerminalChartLoading,
  TerminalChartSyncBadge,
  type ChartDoorPhase,
} from "./terminal-chart-loading";
import type { ChartFullscreenPhase } from "./use-terminal-layout";

const CHART_DRAWING_TOOLBAR_OPEN_KEY = "charterm:chart-drawing-toolbar-open";
const SMC_STALE_TIME_MS = 45_000;

function scopedViewportStorageKey(baseKey: string, paneId: ChartPaneId): string {
  const suffix = paneId === "pane-1" ? ":pane-1" : "";
  if (typeof window !== "undefined" && window.innerWidth < 640) {
    return `${baseKey}:phone${suffix}`;
  }
  return `${baseKey}${suffix}`;
}

export function canonicalizeSmcUrl(symbol: string, timeframe: string, source: string): string {
  const sym = symbol.trim().toUpperCase();
  const tf = normalizeTimeframe(timeframe);
  const src = source.trim().toLowerCase();
  return `/api/desk/structure?symbol=${encodeURIComponent(sym)}&timeframe=${encodeURIComponent(tf)}&source=${encodeURIComponent(src)}`;
}

export type PanePriceReport = {
  symbol: string;
  chartLastPrice: number | null;
  liveCandle: Candle | null;
  candles: Candle[];
  decimals: number;
  isLiveConnected: boolean;
};

export type PaneSplitActions = {
  toggleDraw: () => void;
  toggleMeasure: () => void;
  toggleReplay: () => void;
  drawingOpen: boolean;
  drawingActive: boolean;
  drawingCount: number;
  measureActive: boolean;
  replayActive: boolean;
  livePrice: number | null;
  priceTrend: "bull" | "bear" | "flat";
  decimals: number;
  effectiveMarketSource: string;
  isLiveFeedActive: boolean;
};

export type TerminalChartPaneProps = {
  paneId: ChartPaneId;
  isActive: boolean;
  isSplit: boolean;
  /** Desktop split mode uses the 3 shared floating islands above both panes. */
  seamlessSplitHeader?: boolean;
  /** True when both split panes show the same symbol (deduplicates S/R & compacts secondary SL/TP). */
  sameSplitSymbol?: boolean;
  /** Reports live toolbar action callbacks & price snapshot to the shared split header islands. */
  onRegisterPaneActions?: (paneId: ChartPaneId, actions: PaneSplitActions) => void;
  onActivate: () => void;
  symbol: string;
  timeframe: string;
  onSymbolChange: (symbol: string) => void;
  onTimeframeChange: (timeframe: string) => void;
  dataSource: ForexDataSource;
  locale: "vi" | "en";
  isVi: boolean;
  isCompactMobileChart: boolean;
  indicators: IndicatorVisibility;
  effectiveIndicators: IndicatorVisibility;
  indicatorParams: IndicatorParams;
  mutedIndicators: IndicatorMutedMap;
  activeIndicatorCount: number;
  indicatorLegendCollapsed: boolean;
  onIndicatorsChange: (next: IndicatorVisibility) => void;
  onIndicatorParamsChange: (next: IndicatorParams) => void;
  onMutedIndicatorsChange: (next: IndicatorMutedMap) => void;
  onIndicatorLegendCollapsedChange: (collapsed: boolean) => void;
  calmMode: ChartCalmMode;
  tradeOverlayConfig: TradeOverlayConfig;
  chartAppearance: ChartAppearanceConfig;
  onShowMarketBreaksChange?: (show: boolean) => void;
  activeSeriesStyle: SeriesStyle;
  onSeriesStyleChange: (style: SeriesStyle) => void;
  resolvedAuroraTheme: AuroraTheme;
  chartVisibleBars: number;
  chartExtraRightBars: number;
  syncCrosshair: boolean;
  syncTime: boolean;
  syncDateRange: boolean;
  syncDrawings: boolean;
  layoutGlideScale?: number | (() => number);
  // Shared lifted account/calendar state (never refetched per pane)
  calendarData: DeskCalendarResponse | null;
  positions: Mt5Position[];
  pendingOrders: Mt5PendingOrder[];
  history: Mt5HistoryTrade[];
  isTrackingPropr: boolean;
  accountSourceLabel?: string;
  serverOffsetHours: number | undefined;
  mt5LivePrice: number | null;
  brokerDeltaStr: string | null;
  autoRefreshSec: number;
  isPositionHudExpanded: boolean;
  onTogglePositionHud: () => void;
  onOpenPositionsTab: () => void;
  onOpenIndicatorSettings: () => void;
  onOpenAppearanceSettings: () => void;
  onOpenFeedSettings: () => void;
  onOpenCommandPalette: () => void;
  isChartFullscreen: boolean;
  fullscreenPhase: ChartFullscreenPhase;
  onToggleChartFullscreen: () => void;
  layoutControlSlot?: ReactNode;
  onActivePriceReport?: (report: PanePriceReport) => void;
  onCalendarEventsChange?: (events: ReturnType<typeof useTerminalTimelineMarks>["filteredNewsEvents"]) => void;
};

export function TerminalChartPane({
  paneId,
  isActive,
  isSplit,
  seamlessSplitHeader = false,
  sameSplitSymbol = false,
  onRegisterPaneActions,
  onActivate,
  symbol,
  timeframe,
  onSymbolChange,
  onTimeframeChange,
  dataSource,
  locale,
  isVi,
  isCompactMobileChart,
  indicators,
  effectiveIndicators,
  indicatorParams,
  mutedIndicators,
  activeIndicatorCount,
  indicatorLegendCollapsed,
  onIndicatorsChange,
  onIndicatorParamsChange,
  onMutedIndicatorsChange,
  onIndicatorLegendCollapsedChange,
  calmMode,
  tradeOverlayConfig,
  chartAppearance,
  onShowMarketBreaksChange,
  activeSeriesStyle,
  onSeriesStyleChange,
  resolvedAuroraTheme,
  chartVisibleBars,
  chartExtraRightBars,
  syncCrosshair,
  syncTime,
  syncDateRange,
  syncDrawings,
  layoutGlideScale,
  calendarData,
  positions,
  pendingOrders,
  history,
  isTrackingPropr,
  accountSourceLabel,
  serverOffsetHours,
  mt5LivePrice,
  brokerDeltaStr,
  autoRefreshSec,
  isPositionHudExpanded,
  onTogglePositionHud,
  onOpenPositionsTab,
  onOpenIndicatorSettings,
  onOpenAppearanceSettings,
  onOpenFeedSettings,
  onOpenCommandPalette,
  isChartFullscreen,
  fullscreenPhase,
  onToggleChartFullscreen,
  layoutControlSlot,
  onActivePriceReport,
  onCalendarEventsChange,
}: TerminalChartPaneProps) {
  const [mobileToolsOpen, setMobileToolsOpen] = useState(false);
  const [chartDrawingToolbarOpen, setChartDrawingToolbarOpen] = useState(false);
  const [isDrawingSideDrawerOpen, setIsDrawingSideDrawerOpen] = useState(false);
  const [chartHeaderInsetPx, setChartHeaderInsetPx] = useState(44);
  const [chartActiveDrawingTool, setChartActiveDrawingTool] = useState<ChartDrawingTool>("cursor");
  const [chartDrawingCount, setChartDrawingCount] = useState(0);

  useEffect(() => {
    try {
      setChartDrawingToolbarOpen(
        paneId === "pane-0" &&
          window.localStorage.getItem(
            scopedViewportStorageKey(CHART_DRAWING_TOOLBAR_OPEN_KEY, paneId),
          ) === "1",
      );
    } catch {
      /* ignore */
    }
  }, [paneId]);

  const handleChartDrawingToolbarOpenChange = useCallback(
    (open: boolean) => {
      setChartDrawingToolbarOpen(open);
      try {
        window.localStorage.setItem(
          scopedViewportStorageKey(CHART_DRAWING_TOOLBAR_OPEN_KEY, paneId),
          open ? "1" : "0",
        );
      } catch {
        /* ignore */
      }
    },
    [paneId],
  );

  const handleToggleMeasure = useCallback(() => {
    setChartActiveDrawingTool((prev) => (prev === "measure" ? "cursor" : "measure"));
  }, []);

  const handleToggleDrawingToolbar = useCallback(() => {
    handleChartDrawingToolbarOpenChange(!chartDrawingToolbarOpen);
  }, [chartDrawingToolbarOpen, handleChartDrawingToolbarOpenChange]);

  const seamlessPriceScale = useMemo(
    () => ({
      topInsetPx: chartHeaderInsetPx,
      bottomInsetPx: isCompactMobileChart && chartDrawingToolbarOpen ? 50 : 0,
      borderVisible: false,
    }),
    [chartHeaderInsetPx, isCompactMobileChart, chartDrawingToolbarOpen],
  );

  const {
    candles: streamCandles,
    chartError,
    chartLoading,
    chartFetching,
    refetchSeries,
    seriesData,
    liveCandle,
    isLiveConnected,
    effectiveMarketSource,
    isMarketClosed,
    isHolidayLiveOverride,
    isLiveFeedActive,
    freshness,
    uiRxLagMs,
    handleLoadOlderCandles,
    isLoadingOlder,
  } = useTerminalStreamData({ symbol, timeframe, dataSource, locale });

  const streamSwitchKey = `${symbol}:${timeframe}:${dataSource}`;
  const prevStreamSwitchKeyRef = useRef(streamSwitchKey);
  const [pendingSwitchKey, setPendingSwitchKey] = useState<string | null>(null);

  useEffect(() => {
    if (prevStreamSwitchKeyRef.current !== streamSwitchKey) {
      prevStreamSwitchKeyRef.current = streamSwitchKey;
      setPendingSwitchKey(streamSwitchKey);
    }
  }, [streamSwitchKey]);

  useEffect(() => {
    if (pendingSwitchKey === streamSwitchKey && !chartFetching) {
      setPendingSwitchKey(null);
    }
  }, [pendingSwitchKey, streamSwitchKey, chartFetching]);

  const isSwitchSyncing =
    pendingSwitchKey === streamSwitchKey && chartFetching && streamCandles.length > 0;
  const refreshIntervalMs =
    timeframe === "m5"
      ? 180_000
      : timeframe === "m15"
        ? 300_000
        : timeframe === "m30"
          ? 600_000
          : 900_000;

  const barReplay = useBarReplay({
    candles: streamCandles,
    timeframe,
  });
  const startBarReplay = barReplay.startReplay;
  const stopBarReplay = barReplay.stopReplay;
  const isReplayActive = barReplay.isReplayActive;
  const handleToggleReplay = useCallback(() => {
    if (isReplayActive) stopBarReplay();
    else startBarReplay();
  }, [isReplayActive, startBarReplay, stopBarReplay]);
  const handleReplayFromTime = useCallback(
    (_timeSec: number, barIndex: number) => {
      startBarReplay(barIndex);
    },
    [startBarReplay],
  );
  const candles = barReplay.isReplayActive ? barReplay.replayCandles : streamCandles;
  const decimals = seriesData?.snapshot?.decimals ?? 2;
  const hudFreshness = barReplay.isReplayActive
    ? resolveEffectiveFreshness({
        rawFreshness: freshness,
        isLiveConnected,
        isMarketClosed,
        isReplayActive: true,
      })
    : freshness;

  const demo = useDemo();
  const exness = useExness();
  // The normal SMC endpoint resolves crypto symbols to spot and aliases unknown tickers.
  const smcUrl = demo || (exness && !exness.configured)
    ? null
    : canonicalizeSmcUrl(symbol, timeframe, exness ? "exness" : dataSource);
  const { data: smcData } = useDeskFetch<DeskSmcResponse>(smcUrl, {
    refreshIntervalMs,
    staleTime: SMC_STALE_TIME_MS,
  });

  const currentSymbolPositions = useMemo(
    () => positions.filter((p) => isMatchingSymbol(p.symbol, symbol)),
    [positions, symbol],
  );
  const currentSymbolHistory = useMemo(
    () => history.filter((h) => isMatchingSymbol(h.symbol, symbol)),
    [history, symbol],
  );

  const chartLastPrice =
    liveCandle?.close ?? (candles.length ? candles[candles.length - 1]!.close : null);

  useEffect(() => {
    if (!isActive || !onActivePriceReport) return;
    onActivePriceReport({
      symbol,
      chartLastPrice,
      liveCandle,
      candles,
      decimals,
      isLiveConnected,
    });
  }, [isActive, onActivePriceReport, symbol, chartLastPrice, liveCandle, candles, decimals, isLiveConnected]);

  useEffect(() => {
    if (!isActive) return;
    publishDataQualitySnapshot({
      symbol,
      feedSource: effectiveMarketSource,
      status: hudFreshness.status,
      ageMs: hudFreshness.ageMs,
      ageBasis: hudFreshness.ageBasis,
      chartPrice: chartLastPrice ?? 0,
      brokerPrice: barReplay.isReplayActive ? null : mt5LivePrice,
      decimals,
      barCount: candles.length,
      expectedMinBars: 200,
      uiRxLagMs: barReplay.isReplayActive ? null : uiRxLagMs,
    });
  }, [
    isActive,
    symbol,
    effectiveMarketSource,
    hudFreshness.status,
    hudFreshness.ageMs,
    hudFreshness.ageBasis,
    chartLastPrice,
    barReplay.isReplayActive,
    mt5LivePrice,
    decimals,
    candles.length,
    uiRxLagMs,
  ]);

  const resolvedAccountSourceLabel =
    accountSourceLabel ??
    (exness ? "Exness" : demo ? "Gate Demo" : isTrackingPropr ? "Propr" : "MT5");

  const { filteredNewsEvents, timelineMarks } = useTerminalTimelineMarks({
    calendarData,
    symbol,
    newsPriorityFilter: tradeOverlayConfig.newsPriorityFilter,
    showTimelineNews: tradeOverlayConfig.showTimelineNews,
    showTimelineTrades: tradeOverlayConfig.showTimelineTrades,
    currentSymbolHistory,
    isDark: resolvedAuroraTheme.isDark,
    decimals,
    isTrackingPropr,
    accountSourceLabel: resolvedAccountSourceLabel,
  });

  useEffect(() => {
    if (isActive && onCalendarEventsChange) {
      onCalendarEventsChange(filteredNewsEvents);
    }
  }, [isActive, onCalendarEventsChange, filteredNewsEvents]);

  const isLiveBarUnclosed = !barReplay.isReplayActive && Boolean(liveCandle && !liveCandle.isClosed);

  // Only fetch MTF anchor series for the active pane (or single mode) to avoid 5x extra requests in split view.
  const mtfAnchors = useMtfAnchorBars({
    symbol,
    dataSource,
    enabled: Boolean(
      (isActive || !isSplit) &&
        effectiveIndicators.mtf_dash &&
        !barReplay.isReplayActive &&
        !seriesData?.indicators?.suite?.mtfDashboard,
    ),
    htfEnabled: Boolean(
      (isActive || !isSplit) &&
        !barReplay.isReplayActive &&
        (effectiveIndicators.pp ||
          effectiveIndicators.htf ||
          effectiveIndicators.liq ||
          effectiveIndicators.mtf_dash),
    ),
  });

  const effectiveTradeOverlayConfig = useMemo(
    () =>
      seamlessSplitHeader && sameSplitSymbol && paneId === "pane-1"
        ? { ...tradeOverlayConfig, density: "compact" as const }
        : tradeOverlayConfig,
    [seamlessSplitHeader, sameSplitSymbol, paneId, tradeOverlayConfig],
  );

  const {
    suite: effectiveSuite,
    currentPrice,
    decisionSummary,
    liquiditySweeps,
    slWarnings,
    trendSignalsIndicator,
    chartLines,
    chartBoxes,
    chartPolylines,
    chartBands,
    combinedLevels,
    combinedMarkers,
    combinedSegments,
  } = useTerminalAnnotations({
    candles,
    liveCandle: barReplay.isReplayActive ? null : liveCandle,
    seriesData,
    smcData,
    positions,
    pendingOrders,
    history,
    symbol,
    dataSource: effectiveMarketSource,
    timeframe,
    indicators: effectiveIndicators,
    indicatorParams,
    tradeOverlayConfig: effectiveTradeOverlayConfig,
    locale,
    isDark: resolvedAuroraTheme.isDark,
    brokerOffsetHours: serverOffsetHours,
    isLiveBarUnclosed,
    isPropr: isTrackingPropr,
    mtfAnchors,
    isReplayActive: barReplay.isReplayActive,
    calmMode,
    showMarketBreaks: chartAppearance.showMarketBreaks !== false,
    showMarketBreakLabels: chartAppearance.showMarketBreakLabels !== false,
  });

  const chartCountdownTarget = useMemo(
    () => ({
      timeframe,
      symbol,
      disabled: barReplay.isReplayActive || isMarketClosed,
      ignoreHolidayClosed: isHolidayLiveOverride,
      source: effectiveMarketSource,
    }),
    [timeframe, symbol, barReplay.isReplayActive, isMarketClosed, isHolidayLiveOverride, effectiveMarketSource],
  );

  const [dismissedSlWarningSig, setDismissedSlWarningSig] = useState<string | null>(null);
  const activeSlWarning = slWarnings[0] ?? null;
  const slWarningSig = activeSlWarning
    ? `${activeSlWarning.ticket}:${activeSlWarning.poolLevel.toFixed(decimals)}:${activeSlWarning.suggestedSafeSl.toFixed(decimals)}`
    : null;
  const showSlWarning = Boolean(activeSlWarning && dismissedSlWarningSig !== slWarningSig);
  const hasChartAlertBanner = showSlWarning;
  const activeLiveSweeps = useMemo(
    () =>
      isActive && effectiveIndicators.liq && liquiditySweeps
        ? liquiditySweeps.liveSweeps.slice(0, 2)
        : [],
    [isActive, effectiveIndicators.liq, liquiditySweeps],
  );

  const liveSweepToastsRef = useRef<
    Map<
      string,
      {
        toastId: string;
        liveId: string;
        sideLabel: "BSL" | "SSL";
        levelText: string;
        symbol: string;
        timeframe: string;
      }
    >
  >(new Map());
  const announcedSweepKeysRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    const activeMap = new Map<string, (typeof activeLiveSweeps)[number]>();
    for (const live of activeLiveSweeps) {
      const key = `${symbol}:${timeframe}:${live.id}:${live.sweepTime ?? 0}`;
      activeMap.set(key, live);
    }

    for (const [key, entry] of [...liveSweepToastsRef.current.entries()]) {
      if (activeMap.has(key)) continue;
      liveSweepToastsRef.current.delete(key);
      const confirmed =
        entry.symbol === symbol &&
        entry.timeframe === timeframe &&
        Boolean(liquiditySweeps?.recentSweeps.some((s) => s.id === entry.liveId));
      if (confirmed) {
        appToaster.update(entry.toastId, {
          title: isVi
            ? `Đã xác nhận quét ${entry.sideLabel} @ ${entry.levelText}`
            : `Confirmed ${entry.sideLabel} sweep @ ${entry.levelText}`,
          description: isVi
            ? `${symbol} ${timeframe.toUpperCase()}: Nến đã đóng rút râu`
            : `${symbol} ${timeframe.toUpperCase()}: Candle closed with rejection`,
          type: "success",
          timeout: 4500,
        });
      } else {
        appToaster.close(entry.toastId);
      }
    }

    for (const [key, live] of activeMap.entries()) {
      if (announcedSweepKeysRef.current.has(key)) continue;
      announcedSweepKeysRef.current.add(key);
      if (announcedSweepKeysRef.current.size > 40) {
        const oldest = announcedSweepKeysRef.current.values().next().value;
        if (oldest !== undefined) announcedSweepKeysRef.current.delete(oldest);
      }
      const sideLabel = live.side === "buy_side" ? "BSL" : "SSL";
      const levelText = live.level.toFixed(decimals);
      const toastId = appToaster.add({
        title: isVi
          ? `Đang quét ${sideLabel} @ ${levelText}`
          : `Sweeping ${sideLabel} @ ${levelText}`,
        description: isVi
          ? `${symbol} ${timeframe.toUpperCase()}: Chờ đóng nến xác nhận`
          : `${symbol} ${timeframe.toUpperCase()}: Wait for candle close`,
        type: "warning",
        timeout: 6500,
        data: { effect: "timer" },
        onClose: () => {
          liveSweepToastsRef.current.delete(key);
        },
      });
      liveSweepToastsRef.current.set(key, {
        toastId,
        liveId: live.id,
        sideLabel,
        levelText,
        symbol,
        timeframe,
      });
    }
  }, [activeLiveSweeps, liquiditySweeps, symbol, timeframe, decimals, isVi]);

  useEffect(() => {
    const map = liveSweepToastsRef.current;
    return () => {
      for (const entry of map.values()) {
        appToaster.close(entry.toastId);
      }
      map.clear();
    };
  }, []);

  const { effectiveChartOverlays } = useTerminalIndicatorPipeline({
    barReplay,
    chartBoxes,
    chartBands,
    combinedLevels,
    combinedSegments,
    combinedMarkers,
    chartLines,
    chartPolylines,
    timelineMarks,
  });

  const showChartPositionHud =
    candles.length > 0 &&
    tradeOverlayConfig.showPositionHud &&
    (!tradeOverlayConfig.showPositions ||
      tradeOverlayConfig.entryStyle === "none" ||
      tradeOverlayConfig.density === "detailed") &&
    currentSymbolPositions.length > 0;

  type ReadyChartSnapshot = {
    key: string;
    symbol: string;
    timeframe: string;
    candles: typeof candles;
    decimals: number;
    suite: typeof effectiveSuite;
    trendSignalsIndicator: typeof trendSignalsIndicator;
    overlays: typeof effectiveChartOverlays;
    countdownTarget: typeof chartCountdownTarget;
  };
  const lastReadyChartRef = useRef<ReadyChartSnapshot | null>(null);
  const [doorPhase, setDoorPhase] = useState<ChartDoorPhase>("idle");
  const [lastDoorSignal, setLastDoorSignal] = useState<string>("empty");
  const doorTimerRef = useRef<number | null>(null);
  const doorClosedAtRef = useRef<number | null>(null);
  const doorFromSymbolRef = useRef<string | null>(null);

  const settleDoorPortal = useCallback(() => {
    if (doorTimerRef.current !== null && typeof window !== "undefined") {
      window.clearTimeout(doorTimerRef.current);
      doorTimerRef.current = null;
    }
    doorClosedAtRef.current = null;
    setDoorPhase("idle");
  }, []);

  const prevReadySymbol = lastReadyChartRef.current?.symbol ?? null;

  if (candles.length > 0) {
    lastReadyChartRef.current = {
      key: streamSwitchKey,
      symbol,
      timeframe,
      candles,
      decimals,
      suite: effectiveSuite ?? seriesData?.indicators?.suite,
      trendSignalsIndicator,
      overlays: effectiveChartOverlays,
      countdownTarget: chartCountdownTarget,
    };
  }

  const isSwitchingUncached =
    candles.length === 0 && chartLoading && lastReadyChartRef.current !== null;
  const displayChart: ReadyChartSnapshot | null =
    candles.length > 0
      ? lastReadyChartRef.current
      : isSwitchingUncached
        ? lastReadyChartRef.current
        : null;

  // A CFD session can reopen a few minutes after the generic forex session.
  const session = demo?.snapshot?.quote;
  const displayBoxes = useMemo(() => {
    const boxes = displayChart?.overlays.boxes ?? [];
    if (!demo || isReplayActive) return boxes;
    if (!session || session.symbol !== displayChart?.symbol || session.open || !session.reopens)
      return boxes.filter((box) => !box.isLiveHalt);
    const local = new Date(session.reopens + 7 * 3600_000).toISOString().slice(0, 16).replace("T", " ");
    return boxes.map((box) => box.isLiveHalt ? {
      ...box,
      label: isVi ? "Gate CFD đã đóng cửa" : "Gate CFD closed",
      reopenTimeStr: local + " (UTC+7)",
    } : box);
  }, [displayChart?.overlays.boxes, displayChart?.symbol, session, demo, isReplayActive, isVi]);

  const chartSceneRef = useRef<HTMLDivElement>(null);
  const mobileHudOffsets = useMobileChartHudLayout(chartSceneRef, {
    active: Boolean(displayChart),
    drawingToolbarOpen: chartDrawingToolbarOpen,
    indicatorLegendCollapsed,
    activeIndicatorCount,
    showMtfDash: Boolean(effectiveIndicators.mtf_dash && displayChart?.suite?.mtfDashboard),
    showTrendSignals: Boolean(
      effectiveIndicators.trend_signals &&
        indicatorParams.trend_signals.showPerfTable &&
        displayChart?.trendSignalsIndicator,
    ),
    showChartPositionHud,
    isReplayActive: barReplay.isReplayActive,
  });

  const targetDoorSignal = isSwitchingUncached
    ? `closed:${streamSwitchKey}`
    : candles.length > 0
      ? `ready:${streamSwitchKey}`
      : "empty";

  const [pendingOpenAfterClose, setPendingOpenAfterClose] = useState(false);

  if (targetDoorSignal !== lastDoorSignal) {
    setLastDoorSignal(targetDoorSignal);
    if (targetDoorSignal.startsWith("closed:")) {
      doorClosedAtRef.current = Date.now();
      doorFromSymbolRef.current = prevReadySymbol;
      setPendingOpenAfterClose(false);
      setDoorPhase("closed");
    } else if (targetDoorSignal.startsWith("ready:")) {
      const reduced =
        typeof window !== "undefined" &&
        window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
      if (reduced) {
        doorClosedAtRef.current = null;
        doorFromSymbolRef.current = null;
        setPendingOpenAfterClose(false);
        setDoorPhase("idle");
      } else if (doorPhase === "closed") {
        setPendingOpenAfterClose(true);
      } else if (prevReadySymbol === null) {
        doorClosedAtRef.current = null;
        doorFromSymbolRef.current = null;
        setPendingOpenAfterClose(true);
        setDoorPhase("hold");
      } else {
        doorClosedAtRef.current = Date.now();
        doorFromSymbolRef.current = prevReadySymbol;
        setPendingOpenAfterClose(true);
        setDoorPhase("closed");
      }
    } else {
      doorClosedAtRef.current = null;
      doorFromSymbolRef.current = null;
      setPendingOpenAfterClose(false);
      setDoorPhase("idle");
    }
  }

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (doorTimerRef.current !== null) {
      window.clearTimeout(doorTimerRef.current);
      doorTimerRef.current = null;
    }
    let raf1: number | null = null;

    if (pendingOpenAfterClose && (doorPhase === "closed" || doorPhase === "hold")) {
      const MIN_DOOR_CLOSED_MS = 160;
      const elapsed =
        doorPhase === "hold"
          ? MIN_DOOR_CLOSED_MS
          : doorClosedAtRef.current != null
            ? Date.now() - doorClosedAtRef.current
            : MIN_DOOR_CLOSED_MS;
      const waitMs = Math.max(0, MIN_DOOR_CLOSED_MS - elapsed);
      doorTimerRef.current = window.setTimeout(() => {
        doorTimerRef.current = null;
        raf1 = window.requestAnimationFrame(() => {
          doorClosedAtRef.current = null;
          setPendingOpenAfterClose(false);
          setDoorPhase("opening");
        });
      }, waitMs);
    } else if (doorPhase === "opening") {
      doorTimerRef.current = window.setTimeout(settleDoorPortal, 540);
    }
    return () => {
      if (doorTimerRef.current !== null) {
        window.clearTimeout(doorTimerRef.current);
        doorTimerRef.current = null;
      }
      if (raf1 !== null) window.cancelAnimationFrame(raf1);
    };
  }, [doorPhase, pendingOpenAfterClose, streamSwitchKey, settleDoorPortal]);

  const auroraPaneId = paneId === "pane-0" ? "terminal-pane-0" : "terminal-pane-1";
  const isSecondaryCompactSplit = seamlessSplitHeader && sameSplitSymbol && paneId === "pane-1";
  const livePriceVal = liveCandle?.close ?? null;
  const livePriceTrend: "bull" | "bear" | "flat" = liveCandle
    ? liveCandle.close > liveCandle.open
      ? "bull"
      : liveCandle.close < liveCandle.open
        ? "bear"
        : "flat"
    : "flat";
  const isDrawingActive =
    chartActiveDrawingTool !== "cursor" && chartActiveDrawingTool !== "measure";
  const isMeasureActive = chartActiveDrawingTool === "measure";

  useEffect(() => {
    if (!onRegisterPaneActions) return;
    onRegisterPaneActions(paneId, {
      toggleDraw: handleToggleDrawingToolbar,
      toggleMeasure: handleToggleMeasure,
      toggleReplay: handleToggleReplay,
      drawingOpen: chartDrawingToolbarOpen,
      drawingActive: isDrawingActive,
      drawingCount: chartDrawingCount,
      measureActive: isMeasureActive,
      replayActive: isReplayActive,
      livePrice: livePriceVal,
      priceTrend: livePriceTrend,
      decimals,
      effectiveMarketSource,
      isLiveFeedActive,
    });
  }, [
    onRegisterPaneActions,
    paneId,
    handleToggleDrawingToolbar,
    handleToggleMeasure,
    handleToggleReplay,
    chartDrawingToolbarOpen,
    isDrawingActive,
    chartDrawingCount,
    isMeasureActive,
    isReplayActive,
    livePriceVal,
    livePriceTrend,
    decimals,
    effectiveMarketSource,
    isLiveFeedActive,
  ]);

  const hasVisibleDecisionStrip =
    calmMode.showDecisionStrip &&
    activeIndicatorCount > 0 &&
    !isSecondaryCompactSplit &&
    isChartDecisionStripVisible(decisionSummary, {
      hideEma: seamlessSplitHeader,
      hideMtf: Boolean(effectiveIndicators.mtf_dash),
    });
  const avoidRightHudInDecisionStrip = Boolean(
    isSplit &&
      effectiveIndicators.trend_signals &&
      indicatorParams.trend_signals.showPerfTable,
  );

  return (
    <div
      data-slot="terminal-chart-pane"
      data-pane-id={paneId}
      data-pane-active={isActive ? "true" : "false"}
      data-hide-edge-toggle={seamlessSplitHeader || (isSplit && !isActive) ? "true" : undefined}
      onPointerDownCapture={isSplit && !isActive ? onActivate : undefined}
      onFocusCapture={isSplit && !isActive ? onActivate : undefined}
      className={cn(
        "@container/pane relative flex flex-col min-h-0 min-w-0 h-full w-full overflow-hidden bg-card",
        isSplit &&
          isActive &&
          "after:pointer-events-none after:absolute after:inset-x-0 after:top-0 after:z-[35] after:h-[2px] after:bg-primary after:content-['']",
        seamlessSplitHeader &&
          "[&_[data-slot=aurora-ohlc-bar]]:opacity-0 [&_[data-slot=aurora-ohlc-bar]]:transition-opacity [&_[data-slot=aurora-ohlc-bar]]:duration-150 hover:[&_[data-slot=aurora-ohlc-bar]]:opacity-100",
      )}
    >
      <DeskChartFrame
        isVi={isVi}
        surface="flush"
        seamlessHeader={true}
        hideHeader={seamlessSplitHeader}
        forcedTopInsetPx={seamlessSplitHeader ? 44 : undefined}
        onHeaderInsetChange={setChartHeaderInsetPx}
        className="h-full"
        headerClassName={
          fullscreenPhase === "entering" || fullscreenPhase === "exiting"
            ? "[&_[role=toolbar]]:flex-nowrap [&_[role=toolbar]]:overflow-hidden"
            : undefined
        }
        chartTheme={resolvedAuroraTheme.isDark ? "dark" : "light"}
        chartBackground={resolvedAuroraTheme.background}
        measureActive={chartActiveDrawingTool === "measure"}
        onToggleMeasure={handleToggleMeasure}
        drawingOpen={chartDrawingToolbarOpen}
        drawingActive={
          chartActiveDrawingTool !== "cursor" && chartActiveDrawingTool !== "measure"
        }
        drawingCount={chartDrawingCount}
        onToggleDrawing={handleToggleDrawingToolbar}
        hideDrawActionsOnNarrow={true}
        expanded={paneId === "pane-0" ? isChartFullscreen : undefined}
        onToggleExpand={paneId === "pane-0" ? onToggleChartFullscreen : undefined}
        expandLabel={
          isChartFullscreen
            ? isVi
              ? "Thu nhỏ biểu đồ"
              : "Exit fullscreen"
            : isVi
              ? "Mở biểu đồ toàn màn hình"
              : "Fullscreen chart"
        }
        expandTitle={
          isChartFullscreen
            ? isVi
              ? "Thu nhỏ biểu đồ (Esc)"
              : "Exit fullscreen (Esc)"
            : isVi
              ? "Mở biểu đồ toàn màn hình"
              : "Fullscreen chart"
        }
        leftSlot={
          <div
            data-slot="chart-island-identity"
            className={cn(
              "inline-flex items-center rounded-xl p-0.5 gap-0.5 min-w-0 max-w-full",
              FROSTED_COCKPIT_ISLAND,
            )}
          >
            <DeskSymbolPicker
              symbol={symbol}
              dataSource={dataSource}
              isVi={isVi}
              surface="island"
              className="@max-[480px]/toolbar:gap-1 @max-[480px]/toolbar:px-1 @max-[330px]/toolbar:px-0.5"
              livePrice={liveCandle?.close ?? null}
              priceTrend={
                liveCandle
                  ? liveCandle.close > liveCandle.open
                    ? "bull"
                    : liveCandle.close < liveCandle.open
                      ? "bear"
                      : "flat"
                  : "flat"
              }
              decimals={decimals}
              onSelect={onSymbolChange}
              onOpenCommandPalette={onOpenCommandPalette}
            />
            <span className="h-3.5 w-px shrink-0 bg-border/80 dark:bg-white/12" aria-hidden="true" />
            <ChartMarketStatusBadge
              symbol={symbol}
              dataSource={effectiveMarketSource}
              showMarketBreaks={chartAppearance.showMarketBreaks !== false}
              onShowMarketBreaksChange={onShowMarketBreaksChange}
              isLiveFeedActive={isLiveFeedActive}
              surface="island"
              className="@max-[480px]/toolbar:px-1"
            />
          </div>
        }
        controlsSlot={
          <div
            data-slot="chart-island-lens"
            className={cn(
              "hidden @[700px]/toolbar:inline-flex items-center rounded-xl p-0.5 gap-0.5 min-w-0 max-w-full",
              FROSTED_COCKPIT_ISLAND,
            )}
          >
            <div
              role="group"
              aria-label={isVi ? "Khung thời gian" : "Timeframes"}
              className="hidden @[860px]/toolbar:inline-flex items-center min-w-0 max-w-full overflow-x-auto scrollbar-none"
            >
              <TimeframeBar
                timeframe={timeframe}
                onTimeframeChange={onTimeframeChange}
                surface="island"
              />
            </div>

            <span
              aria-hidden="true"
              className="hidden @[860px]/toolbar:inline-block mx-0.5 h-3.5 w-px shrink-0 bg-border/80 dark:bg-white/12"
            />

            <div
              role="group"
              aria-label={isVi ? "Kiểu nến & chỉ báo" : "Chart style & indicators"}
              className="inline-flex items-center gap-0.5 shrink-0"
            >
              <ChartStyleButton
                seriesStyle={activeSeriesStyle}
                onSeriesStyleChange={onSeriesStyleChange}
                surface="island"
              />
              <Button
                variant="ghost"
                size="xs"
                onClick={onOpenIndicatorSettings}
                data-testid={paneId === "pane-0" ? "chart-indicators-trigger" : undefined}
                className={`gap-1 px-2 h-7 pointer-coarse:h-11 ${PHONE_CHROME_H} rounded-lg border border-transparent bg-transparent font-mono text-xs touch-manipulation text-foreground/90 hover:not-disabled:bg-foreground/[0.06] dark:hover:not-disabled:bg-white/[0.08]`}
                title={
                  isVi
                    ? `Chỉ báo trên biểu đồ (${activeIndicatorCount} đang bật)`
                    : `Chart Indicators (${activeIndicatorCount} active)`
                }
                aria-label={
                  isVi
                    ? `Chỉ báo (${activeIndicatorCount})`
                    : `Indicators (${activeIndicatorCount})`
                }
              >
                <span className="font-medium text-xs leading-none text-foreground">fx</span>
                {activeIndicatorCount > 0 ? (
                  <>
                    <span className="font-mono text-micro font-medium text-muted-foreground tabular-nums">
                      {activeIndicatorCount}
                    </span>
                  </>
                ) : null}
              </Button>
            </div>
          </div>
        }
        overflowSlot={
          <TerminalChartToolbarOverflow
            isVi={isVi}
            open={mobileToolsOpen}
            onOpenChange={setMobileToolsOpen}
            seriesStyle={activeSeriesStyle}
            onSeriesStyleChange={onSeriesStyleChange}
            activeIndicatorCount={activeIndicatorCount}
            onOpenAdvancedSettings={onOpenIndicatorSettings}
            chartActiveDrawingTool={chartActiveDrawingTool}
            onToggleMeasure={handleToggleMeasure}
            chartDrawingToolbarOpen={chartDrawingToolbarOpen}
            onToggleDrawingToolbar={handleToggleDrawingToolbar}
            chartDrawingCount={chartDrawingCount}
            isReplayActive={barReplay.isReplayActive}
            onToggleReplay={handleToggleReplay}
          />
        }
        extraActionsSlot={
          <>
            {isSplit ? (
              <Toolbar.Button
                label={
                  isVi
                    ? `Chỉ báo (${activeIndicatorCount})`
                    : `Indicators (${activeIndicatorCount})`
                }
                onClick={() => {
                  if (!isActive) onActivate();
                  onOpenIndicatorSettings();
                }}
                className={cn(
                  "@[700px]/toolbar:hidden border border-transparent",
                  activeIndicatorCount > 0 && "text-primary",
                )}
              >
                <span className="font-medium text-micro leading-none">fx</span>
              </Toolbar.Button>
            ) : null}
            {layoutControlSlot}
            <Toolbar.Button
              label={
                demo
                  ? isVi
                    ? `Cài đặt biểu đồ (${demo.market === "futures" ? "Gate Perps 24/7" : "Gate CFD"})`
                    : `Chart settings (${demo.market === "futures" ? "Gate Perps 24/7" : "Gate CFD"})`
                  : isVi
                  ? `Cài đặt biểu đồ (Nguồn: ${dataSource === "propr" ? "Propr Hyperliquid WS ~4Hz" : dataSource === "gate" ? "Gate TradFi WS 250ms" : "MT5 Stream"}${brokerDeltaStr ? `, ΔMT5: ${brokerDeltaStr}` : ""}; Làm mới: ${autoRefreshSec}s)`
                  : `Chart Settings (Feed: ${dataSource === "propr" ? "Propr Hyperliquid WS ~4Hz" : dataSource === "gate" ? "Gate TradFi WS 250ms" : "MT5 Stream"}${brokerDeltaStr ? `, ΔMT5: ${brokerDeltaStr}` : ""}; Refresh: ${autoRefreshSec}s)`
              }
              onClick={() => {
                if (!isActive) onActivate();
                onOpenFeedSettings();
              }}
              className="border border-transparent"
            >
              <SlidersHorizontalIcon aria-hidden="true" />
            </Toolbar.Button>

            <Toolbar.Button
              label={
                isVi
                  ? "Vela Bar Replay: Tua lại và chạy nến lịch sử không có Lookahead Bias"
                  : "Vela Bar Replay: Step through historical candles without lookahead bias"
              }
              aria-pressed={barReplay.isReplayActive}
              onClick={handleToggleReplay}
              className={cn(
                "hidden @[700px]/toolbar:inline-flex border border-transparent",
                barReplay.isReplayActive &&
                  "border-warn/45 bg-warn/15 text-warn hover:bg-warn/20 hover:text-warn",
              )}
            >
              <HistoryIcon aria-hidden="true" />
            </Toolbar.Button>
          </>
        }
        subHeaderSlot={
          <>
            <div className="@[860px]/toolbar:hidden flex flex-col gap-1 px-1.5 pb-1">
              <div className="w-full min-w-0 overflow-x-auto scrollbar-none pr-1">
                <TimeframeBar
                  timeframe={timeframe}
                  onTimeframeChange={onTimeframeChange}
                />
              </div>
            </div>

            {hasChartAlertBanner && (
              <div
                role="status"
                className={cn(
                  "flex flex-wrap items-center justify-between gap-1.5 px-2.5 py-1.5 border-t text-micro font-mono min-w-0",
                  showSlWarning
                    ? "border-bear/25 bg-bear/[0.08]"
                    : "border-info/20 bg-info/[0.04]",
                )}
              >
                <div className="flex flex-wrap items-center gap-1.5 min-w-0 flex-1">
                  {showSlWarning && activeSlWarning && (
                    <div
                      title={isVi ? activeSlWarning.reasonVi : activeSlWarning.reasonEn}
                      className="flex items-center gap-1.5 min-w-0 flex-1 text-bear font-semibold"
                    >
                      <ShieldAlertIcon className="size-3.5 shrink-0" />
                      <span className="truncate sm:hidden">
                        {isVi
                          ? `SL #${activeSlWarning.ticket} sát ${activeSlWarning.side === "BUY" ? "SSL" : "BSL"} ${activeSlWarning.poolLevel.toFixed(decimals)} → Dời ${activeSlWarning.suggestedSafeSl.toFixed(decimals)}`
                          : `SL #${activeSlWarning.ticket} (${activeSlWarning.side === "BUY" ? "SSL" : "BSL"} ${activeSlWarning.poolLevel.toFixed(decimals)}) → Safe ${activeSlWarning.suggestedSafeSl.toFixed(decimals)}`}
                      </span>
                      <span className="hidden sm:inline truncate">
                        {isVi
                          ? `SL #${activeSlWarning.ticket} sát vùng ${activeSlWarning.side === "BUY" ? "SSL" : "BSL"} (${activeSlWarning.poolLevel.toFixed(decimals)}) → Nên dời ${activeSlWarning.suggestedSafeSl.toFixed(decimals)}`
                          : `SL #${activeSlWarning.ticket} near ${activeSlWarning.side === "BUY" ? "SSL" : "BSL"} (${activeSlWarning.poolLevel.toFixed(decimals)}) → Safe ${activeSlWarning.suggestedSafeSl.toFixed(decimals)}`}
                      </span>
                    </div>
                  )}
                </div>

                {showSlWarning && slWarningSig && (
                  <button
                    type="button"
                    onClick={() => setDismissedSlWarningSig(slWarningSig)}
                    aria-label={isVi ? "Ẩn cảnh báo SL" : "Dismiss SL warning"}
                    title={isVi ? "Ẩn cảnh báo SL" : "Dismiss SL warning"}
                    className="shrink-0 size-5 rounded-md inline-flex items-center justify-center text-bear/80 hover:text-bear hover:bg-bear/15 transition-colors touch-manipulation"
                  >
                    <XIcon className="size-3.5" />
                  </button>
                )}
              </div>
            )}
          </>
        }
      >
        {showChartPositionHud && (
          <TerminalChartPositionHud
            currentSymbolPositions={currentSymbolPositions}
            currentPrice={currentPrice}
            decimals={decimals}
            isTrackingPropr={isTrackingPropr}
            locale={locale}
            isPositionHudExpanded={isPositionHudExpanded}
            drawingToolbarOpen={chartDrawingToolbarOpen}
            onToggleExpanded={onTogglePositionHud}
            onOpenPositionsTab={onOpenPositionsTab}
          />
        )}

        {displayChart ? (
          <div
            ref={chartSceneRef}
            data-slot="terminal-chart-scene"
            className="relative flex flex-1 min-h-0 flex-col"
          >
            <AuroraChart
              paneId={auroraPaneId}
              syncCrosshair={isSplit && syncCrosshair}
              syncTime={isSplit && syncTime}
              syncDateRange={isSplit && syncDateRange}
              syncDrawings={isSplit && syncDrawings}
              layoutGlideScale={layoutGlideScale}
              drawingStorageKey={
                isSplit && !syncDrawings && paneId === "pane-1"
                  ? `aurora:drawings:${displayChart.symbol.toUpperCase()}:pane-1`
                  : undefined
              }
              candles={displayChart.candles}
              chartStyle={activeSeriesStyle}
              symbol={displayChart.symbol}
              timeframe={displayChart.timeframe}
              enableDrawingTools={true}
              hideFloatingDrawingTriggers={true}
              drawingToolbarOpen={chartDrawingToolbarOpen}
              onDrawingToolbarOpenChange={handleChartDrawingToolbarOpenChange}
              onDrawingSideDrawerOpenChange={setIsDrawingSideDrawerOpen}
              activeDrawingTool={chartActiveDrawingTool}
              onActiveDrawingToolChange={setChartActiveDrawingTool}
              onDrawingCountChange={setChartDrawingCount}
              priceScale={seamlessPriceScale}
              lines={displayChart.overlays.lines}
              boxes={displayBoxes}
              segments={displayChart.overlays.segments}
              polylines={displayChart.overlays.polylines}
              levels={displayChart.overlays.levels}
              bands={displayChart.overlays.bands}
              markers={displayChart.overlays.markers}
              marks={displayChart.overlays.marks}
              fitContainerHeight={true}
              decimals={displayChart.decimals}
              visibleBars={chartVisibleBars}
              className="h-full w-full"
              extraRightBars={chartExtraRightBars}
              countdownTarget={displayChart.countdownTarget}
              onLoadOlderCandles={handleLoadOlderCandles}
              isLoadingOlder={isLoadingOlder}
              onReplayFromTime={handleReplayFromTime}
              isDark={resolvedAuroraTheme.isDark}
              theme={resolvedAuroraTheme}
              showGrid={chartAppearance.showGrid}
              hideBottomLegend={calmMode.hideBottomLegend}
              onOpenChartSettings={onOpenAppearanceSettings}
            />
            <ChartDecisionStrip
              visible={hasVisibleDecisionStrip}
              summary={decisionSummary}
              isVi={isVi}
              drawingRailOffset={chartDrawingToolbarOpen}
              hasTimelineMarks={displayChart.overlays.marks.length > 0}
              hideEma={seamlessSplitHeader}
              hideMtf={Boolean(effectiveIndicators.mtf_dash)}
              avoidRightHud={avoidRightHudInDecisionStrip}
            />
            {!isSecondaryCompactSplit && (
              <PerformanceHud
                suite={displayChart.suite}
                showMtfDash={effectiveIndicators.mtf_dash}
                currentTimeframe={displayChart.timeframe}
                onSelectTimeframe={onTimeframeChange}
                chartTheme={resolvedAuroraTheme.isDark ? "dark" : "light"}
                topOffset={showChartPositionHud}
                drawingRailOffset={chartDrawingToolbarOpen}
                bottomOffset={chartDrawingToolbarOpen}
                decisionStripOffset={hasVisibleDecisionStrip}
                decisionStripHasMarks={displayChart.overlays.marks.length > 0}
                mobileTopOffsetPx={mobileHudOffsets.mtfTopPx}
                mobileBottomOffsetPx={mobileHudOffsets.mtfBottomPx}
                stackOffsetPx={mobileHudOffsets.mtfStackPx}
                className=""
              />
            )}

            <TrendSignalsHud
              visible={Boolean(effectiveIndicators.trend_signals)}
              indicator={displayChart.trendSignalsIndicator}
              params={indicatorParams.trend_signals}
              isVi={isVi}
              chartTheme={resolvedAuroraTheme.isDark ? "dark" : "light"}
              compact={isSplit}
              positionStorageKey={
                paneId === "pane-1"
                  ? "charterm:trend-signals-hud-position:pane-1"
                  : "charterm:trend-signals-hud-position"
              }
              topOffset={showChartPositionHud}
              drawingRailOffset={chartDrawingToolbarOpen}
              bottomOffset={chartDrawingToolbarOpen}
              decisionStripOffset={hasVisibleDecisionStrip}
              decisionStripHasMarks={displayChart.overlays.marks.length > 0}
              mobileTopOffsetPx={mobileHudOffsets.trendTopPx}
              mobileBottomOffsetPx={mobileHudOffsets.trendBottomPx}
              stackOffsetPx={mobileHudOffsets.trendStackPx}
            />

            {activeIndicatorCount > 0 && !seamlessSplitHeader ? (
              <ChartIndicatorLegend
                indicators={indicators}
                onIndicatorsChange={onIndicatorsChange}
                muted={mutedIndicators}
                onMutedChange={onMutedIndicatorsChange}
                params={indicatorParams}
                onParamsChange={onIndicatorParamsChange}
                collapsed={indicatorLegendCollapsed}
                onCollapsedChange={onIndicatorLegendCollapsedChange}
                obstructed={isDrawingSideDrawerOpen}
                timeframe={displayChart.timeframe}
                className={cn(
                  "transition-[left,top] duration-[220ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
                  chartDrawingToolbarOpen && "sm:left-[50px] sm:max-w-[calc(100%-8.5rem)]",
                )}
                onOpenFullSettings={() => {
                  if (!isActive) onActivate();
                  onOpenIndicatorSettings();
                }}
              />
            ) : null}

            {doorPhase !== "idle" && (
              <TerminalChartDoorPortal
                key={streamSwitchKey}
                phase={doorPhase}
                fromSymbol={
                  doorPhase === "closed" || doorPhase === "hold"
                    ? doorFromSymbolRef.current
                    : undefined
                }
                toSymbol={symbol}
                timeframe={timeframe}
                onOpenEnd={settleDoorPortal}
              />
            )}

            {doorPhase === "idle" && isSwitchSyncing && (
              <TerminalChartSyncBadge
                symbol={symbol}
                timeframe={timeframe}
              />
            )}

            {barReplay.isReplayActive && (
              <div
                style={
                  typeof mobileHudOffsets.replayBottomPx === "number"
                    ? ({ "--replay-mobile-bottom": `${mobileHudOffsets.replayBottomPx}px` } as CSSProperties)
                    : undefined
                }
                className="absolute bottom-[var(--replay-mobile-bottom,2rem)] sm:top-[calc(var(--desk-chart-top-inset,0px)+2.25rem)] sm:bottom-auto left-1/2 -translate-x-1/2 z-30 pointer-events-auto w-[calc(100%-1rem)] sm:w-auto max-w-[calc(100%-1rem)]"
              >
                <ReplayToolbar
                  replay={barReplay}
                  className="max-w-full"
                />
                {demo && (
                  <div className="mt-1.5 flex justify-center">
                    <ReplayPaperBar
                      symbol={symbol}
                      contractSize={demo.snapshot?.spec.symbol === symbol.toUpperCase() ? demo.snapshot.spec.contract : 100}
                      fx={demo.snapshot?.spec.symbol === symbol.toUpperCase() && demo.snapshot.spec.fx ? demo.snapshot.spec.fx / 1e8 : 1}
                      initialUsd={(demo.snapshot?.totals?.balance ?? demo.snapshot?.account.initial ?? 1_000_000) / 100}
                      currentBar={barReplay.currentReplayCandle}
                      vi={locale === "vi"}
                    />
                  </div>
                )}
              </div>
            )}
          </div>
        ) : chartLoading || (exness && exness.configLoading && !exness.configured) ? (
          <TerminalChartLoading symbol={symbol} timeframe={timeframe} />
        ) : exness && !exness.configured ? (
          <TerminalChartEmptyState
            symbol={symbol}
            error={
              isVi
                ? "Chưa kết nối Exness Trader API. Nhấn Cấu hình ở bảng Order bên phải để tải nến & tick Exness trực tiếp."
                : "Exness Trader API is not connected yet. Open Exness API settings on the Order panel to stream live candles and ticks."
            }
            onRetry={() => exness.refresh()}
          />
        ) : (
          <TerminalChartEmptyState
            symbol={symbol}
            error={chartError}
            onRetry={refetchSeries}
          />
        )}
      </DeskChartFrame>
    </div>
  );
}
