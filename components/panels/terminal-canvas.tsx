"use client";

import { useMemo, useState, useEffect, useRef, useCallback, type CSSProperties } from "react";
import { useLocation, useNavigate } from "@tanstack/react-router";
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "@/components/ui/resizable";
import { TerminalBottomDock, type BottomDockTab } from "./terminal-canvas/terminal-bottom-dock";
import { useDeskFetch } from "@/hooks/use-desk-fetch";
import type { DeskSmcResponse } from "@/lib/desk";
import { AuroraChart } from "@/components/charts/aurora-chart";
import type { ChartDrawingTool } from "@auroragl/core";
import { PerformanceHud } from "@/components/desk/mtf-hud";
import {
  DEFAULT_TRADE_OVERLAY_CONFIG,
  loadTradeOverlayPrefs,
  saveTradeOverlayPrefs,
  type TradeOverlayConfig,
} from "@/lib/desk/trade-overlays";
import {
  DEFAULT_CHART_APPEARANCE,
  loadChartAppearancePrefs,
  normalizeUiTextScale,
  resolveChartTheme,
  saveChartAppearancePrefs,
  type ChartAppearanceConfig,
  type UiTextScale,
} from "@/lib/desk/chart-appearance";
import { useDeskContext } from "@/components/layout/desk-providers";
import { ChartSettingsDialog } from "@/components/desk/chart-settings-dialog";
import { ChartStyleButton } from "@/components/desk/chart-style-button";
import { normalizeSeriesStyle } from "@auroragl/core";
import type { SeriesStyle } from "@auroragl/core";
import { ChartIndicatorLegend } from "@/components/desk/chart-indicator-legend";
import { ChartDecisionStrip } from "@/components/desk/chart-decision-strip";
import {
  DEFAULT_CALM_MODE,
  loadChartCalmMode,
  saveChartCalmMode,
  type ChartCalmMode,
} from "@/lib/desk/chart-calm-mode";
import { TrendSignalsHud } from "@/components/desk/trend-signals-hud";
import { TimeframeBar } from "@/components/desk/timeframe-bar";
import {
  useMtfAnchorBars,
  useTerminalStreamData,
  useTerminalAnnotations,
  useMobileChartHudLayout,
  resolveEffectiveFreshness,
} from "./terminal-canvas/index";
import { useBarReplay } from "./terminal-canvas/use-bar-replay";
import { ReplayToolbar } from "./terminal-canvas/replay-toolbar";
import { useTheme } from "@/components/theme-provider";
import { useI18n } from "@/lib/i18n";
import {
  DEFAULT_TRACKING_ACCOUNT,
  loadLabSettings,
  persistDataSourceToServer,
  sanitizeTrackingAccountPreference,
  saveLabSettings,
  type LabSettings,
  type TrackingAccountPreference,
} from "@/lib/lab-settings";
import { DEFAULT_FOREX_DATA_SOURCE, isForexDataSource, type ForexDataSource } from "@/lib/forex/data-source";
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
import {
  type IndicatorVisibility,
  ACTIVE_INDICATOR_KEYS,
  DEFAULT_INDICATORS,
  loadIndicatorPrefs,
  saveIndicatorPrefs,
} from "@/lib/desk/indicator-profiles";
import {
  applyMutedVisibility,
  DEFAULT_INDICATOR_PARAMS,
  IND_LEGEND_COLLAPSED_KEY,
  loadIndicatorMuted,
  loadIndicatorParams,
  saveIndicatorMuted,
  saveIndicatorParams,
  type IndicatorMutedMap,
  type IndicatorParams,
} from "@/lib/desk/indicator-params";
import { useDeskChartFullscreen } from "@/components/shell/desk-shell";
import {
  DEFAULT_TERMINAL_LAYOUT,
  useTerminalLayout,
} from "./terminal-canvas/use-terminal-layout";
import { useTerminalProprStream } from "./terminal-canvas/use-terminal-propr-stream";
import { useTerminalTimelineMarks } from "./terminal-canvas/use-terminal-timeline-marks";
import { useTerminalIndicatorPipeline } from "./terminal-canvas/use-terminal-indicator-pipeline";
import { TerminalChartPositionHud } from "./terminal-canvas/terminal-chart-position-hud";
import { TerminalChartToolbarOverflow } from "./terminal-canvas/terminal-chart-toolbar-overflow";
import { publishDataQualitySnapshot } from "@/lib/desk/data-quality-store";
import {
  TerminalChartDoorPortal,
  TerminalChartEmptyState,
  TerminalChartLoading,
  TerminalChartSyncBadge,
  type ChartDoorPhase,
} from "./terminal-canvas/terminal-chart-loading";

type BottomTab = BottomDockTab;

type TerminalCanvasProps = {
  symbol?: string;
  timeframe?: string;
  className?: string;
};

const CHART_DRAWING_TOOLBAR_OPEN_KEY = "charterm:chart-drawing-toolbar-open";

function scopedViewportStorageKey(baseKey: string): string {
  if (typeof window !== "undefined" && window.innerWidth < 640) {
    return `${baseKey}:phone`;
  }
  return baseKey;
}

export function TerminalCanvas({
  symbol: propSymbol,
  timeframe: propTimeframe,
  className,
}: TerminalCanvasProps) {
  const { locale } = useI18n();
  const isVi = locale === "vi";
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme !== "light";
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
  const [dockLockedContentPx, setDockLockedContentPx] = useState<number | null>(null);
  const [dockInnerScrollDisabled, setDockInnerScrollDisabled] = useState(false);
  const [mobileToolsOpen, setMobileToolsOpen] = useState(false);
  const [chartDrawingToolbarOpen, setChartDrawingToolbarOpen] = useState(false);
  const [isDrawingSideDrawerOpen, setIsDrawingSideDrawerOpen] = useState(false);
  const [chartHeaderInsetPx, setChartHeaderInsetPx] = useState(44);
  const [isCompactMobileChart, setIsCompactMobileChart] = useState(false);
  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    const mq = window.matchMedia("(max-width: 639px)");
    const sync = () => setIsCompactMobileChart(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);
  const seamlessPriceScale = useMemo(
    () => ({
      topInsetPx: chartHeaderInsetPx,
      bottomInsetPx: isCompactMobileChart && chartDrawingToolbarOpen ? 50 : 0,
      borderVisible: false,
    }),
    [chartHeaderInsetPx, isCompactMobileChart, chartDrawingToolbarOpen],
  );
  const [chartActiveDrawingTool, setChartActiveDrawingTool] = useState<ChartDrawingTool>("cursor");
  const [chartDrawingCount, setChartDrawingCount] = useState(0);
  const [indicators, setIndicators] =
    useState<IndicatorVisibility>(DEFAULT_INDICATORS);
  const [indicatorParams, setIndicatorParams] =
    useState<IndicatorParams>(DEFAULT_INDICATOR_PARAMS);
  const [mutedIndicators, setMutedIndicators] = useState<IndicatorMutedMap>({});
  const [calmMode, setCalmMode] = useState<ChartCalmMode>(DEFAULT_CALM_MODE);
  const [indicatorLegendCollapsed, setIndicatorLegendCollapsed] = useState(true);
  const [chartSettingsOpen, setChartSettingsOpen] = useState(false);
  const [chartSettingsTab, setChartSettingsTab] = useState<
    "feed" | "indicators" | "overlays" | "appearance"
  >("feed");
  const [tradeOverlayConfig, setTradeOverlayConfig] = useState<TradeOverlayConfig>(DEFAULT_TRADE_OVERLAY_CONFIG);
  const [chartAppearance, setChartAppearance] = useState<ChartAppearanceConfig>(DEFAULT_CHART_APPEARANCE);

  useEffect(() => {
    setIndicators(loadIndicatorPrefs());
    setIndicatorParams(loadIndicatorParams());
    setMutedIndicators(loadIndicatorMuted());
    const loadedCalm = loadChartCalmMode();
    setCalmMode(loadedCalm);
    try {
      const savedLegendCollapsed = window.localStorage.getItem(
        scopedViewportStorageKey(IND_LEGEND_COLLAPSED_KEY),
      );
      if (savedLegendCollapsed !== null) {
        setIndicatorLegendCollapsed(savedLegendCollapsed === "1");
      } else {
        setIndicatorLegendCollapsed(loadedCalm.compactLegend || window.innerWidth < 640);
      }
      setChartDrawingToolbarOpen(
        window.localStorage.getItem(
          scopedViewportStorageKey(CHART_DRAWING_TOOLBAR_OPEN_KEY),
        ) === "1",
      );
    } catch {
      /* ignore */
    }
    setTradeOverlayConfig(loadTradeOverlayPrefs());
    setChartAppearance(loadChartAppearancePrefs());
  }, []);

  const handleIndicatorsChange = useCallback(
    (next: IndicatorVisibility) => {
      setIndicators(next);
      saveIndicatorPrefs(next);
      setMutedIndicators((prevMuted) => {
        let changed = false;
        const cleaned = { ...prevMuted };
        for (const k of Object.keys(next) as Array<keyof IndicatorVisibility>) {
          if (next[k] && !indicators[k] && cleaned[k]) {
            delete cleaned[k];
            changed = true;
          }
        }
        if (changed) {
          saveIndicatorMuted(cleaned);
          return cleaned;
        }
        return prevMuted;
      });
    },
    [indicators],
  );

  const handleIndicatorParamsChange = useCallback((next: IndicatorParams) => {
    setIndicatorParams(next);
    saveIndicatorParams(next);
  }, []);

  const handleMutedIndicatorsChange = useCallback((next: IndicatorMutedMap) => {
    setMutedIndicators(next);
    saveIndicatorMuted(next);
  }, []);

  const handleChartDrawingToolbarOpenChange = useCallback((open: boolean) => {
    setChartDrawingToolbarOpen(open);
    try {
      window.localStorage.setItem(
        scopedViewportStorageKey(CHART_DRAWING_TOOLBAR_OPEN_KEY),
        open ? "1" : "0",
      );
    } catch {
      /* ignore */
    }
  }, []);

  const handleIndicatorLegendCollapsedChange = useCallback((collapsed: boolean) => {
    setIndicatorLegendCollapsed(collapsed);
    try {
      window.localStorage.setItem(
        scopedViewportStorageKey(IND_LEGEND_COLLAPSED_KEY),
        collapsed ? "1" : "0",
      );
    } catch {
      /* ignore */
    }
  }, []);

  const effectiveIndicators = useMemo(
    () => applyMutedVisibility(indicators, mutedIndicators),
    [indicators, mutedIndicators],
  );

  const activeIndicatorCount = useMemo(
    () => ACTIVE_INDICATOR_KEYS.filter((k) => Boolean(indicators[k])).length,
    [indicators],
  );

  const handleTradeOverlayConfigChange = useCallback((nextConfig: TradeOverlayConfig) => {
    setTradeOverlayConfig(nextConfig);
    saveTradeOverlayPrefs(nextConfig);
  }, []);

  const handleChartAppearanceChange = useCallback((next: ChartAppearanceConfig) => {
    setChartAppearance(next);
    saveChartAppearancePrefs(next);
  }, []);

  const activeSeriesStyle = normalizeSeriesStyle(chartAppearance.seriesStyle);
  const handleSeriesStyleChange = useCallback(
    (seriesStyle: SeriesStyle) => {
      setChartAppearance((prev) => {
        const next = { ...prev, seriesStyle };
        saveChartAppearancePrefs(next);
        return next;
      });
    },
    [],
  );

  const deskContext = useDeskContext();
  const [fallbackTextScale, setFallbackTextScale] = useState<UiTextScale>("standard");

  useEffect(() => {
    if (deskContext) return;
    setFallbackTextScale(normalizeUiTextScale(loadLabSettings().textScale));
    const onSettingsChanged = (e: Event) => {
      const detail = (e as CustomEvent<LabSettings>).detail;
      if (detail) {
        setFallbackTextScale(normalizeUiTextScale(detail.textScale));
      }
    };
    window.addEventListener("charterm:settings-changed", onSettingsChanged);
    return () => window.removeEventListener("charterm:settings-changed", onSettingsChanged);
  }, [deskContext]);

  const activeTextScale = normalizeUiTextScale(
    deskContext ? deskContext.settings.textScale : fallbackTextScale,
  );

  const resolvedAuroraTheme = useMemo(
    () => resolveChartTheme(isDark, chartAppearance, activeTextScale),
    [isDark, chartAppearance, activeTextScale],
  );

  const handleSymbolChange = useCallback(
    (newSymbol: string) => {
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
    },
    [navigate, timeframe],
  );

  const handleOpenPositionsTabSetting = useCallback(() => {
    setActiveBottomTab("positions");
  }, []);

  const handleToggleMeasure = useCallback(() => {
    setChartActiveDrawingTool((prev) => (prev === "measure" ? "cursor" : "measure"));
  }, []);

  const handleToggleDrawingToolbar = useCallback(() => {
    handleChartDrawingToolbarOpenChange(!chartDrawingToolbarOpen);
  }, [chartDrawingToolbarOpen, handleChartDrawingToolbarOpenChange]);

  const handleOpenIndicatorSettings = useCallback(() => {
    setChartSettingsTab("indicators");
    setChartSettingsOpen(true);
  }, []);

  const handleOpenAppearanceSettings = useCallback(() => {
    setChartSettingsTab("appearance");
    setChartSettingsOpen(true);
  }, []);

  const handleOpenOverlaySettings = useCallback(() => {
    setChartSettingsTab("overlays");
    setChartSettingsOpen(true);
  }, []);

  const handleOpenFeedSettings = useCallback(() => {
    setChartSettingsTab("feed");
    setChartSettingsOpen(true);
  }, []);

  const handleOpenCommandPalette = useCallback(() => {
    window.dispatchEvent(
      new KeyboardEvent("keydown", { key: "k", metaKey: true, bubbles: true }),
    );
  }, []);

  const handleTogglePositionHud = useCallback(() => {
    setIsPositionHudExpanded((v) => !v);
  }, []);

  const deskFullscreen = useDeskChartFullscreen();
  const {
    panelGroupRef,
    bottomPanelRef,
    isChartMaximized,
    setIsChartMaximized,
    isChartMaximizedRef,
    isTogglingMaximizeRef,
    dockStrip,
    dockStripRef,
    chartMin,
    chartVisibleBars,
    rightMarginPreset,
    chartExtraRightBars,
    handleRightMarginPresetChange,
    onLayoutChanged,
    isPositionHudExpanded,
    setIsPositionHudExpanded,
    fullscreenPhase,
    isChartFullscreen,
    chartSlotRef,
    chartStageHostRef,
    fullscreenBackdropRef,
    toggleChartFullscreen,
    handleOpenPositionsTab,
    toggleMaximizeChart,
    syncDockHeightLock,
  } = useTerminalLayout({
    deskFullscreen,
    chartSettingsOpen,
    onOpenPositionsTab: handleOpenPositionsTabSetting,
  });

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

  const [dataSource, setDataSource] = useState<ForexDataSource>(
    DEFAULT_FOREX_DATA_SOURCE,
  );
  const [trackingAccount, setTrackingAccount] = useState<TrackingAccountPreference>(
    DEFAULT_TRACKING_ACCOUNT,
  );

  useEffect(() => {
    const loaded = loadLabSettings();
    setDataSource(loaded.dataSource);
    setTrackingAccount(
      sanitizeTrackingAccountPreference(loaded.trackingAccount ?? DEFAULT_TRACKING_ACCOUNT),
    );
    const onSettingsChanged = (e: Event) => {
      const detail = (e as CustomEvent<LabSettings>).detail;
      if (!detail) return;
      if (isForexDataSource(detail.dataSource)) {
        setDataSource(detail.dataSource);
      }
      if (detail.trackingAccount) {
        setTrackingAccount(sanitizeTrackingAccountPreference(detail.trackingAccount));
      }
    };
    window.addEventListener("charterm:settings-changed", onSettingsChanged);
    return () => window.removeEventListener("charterm:settings-changed", onSettingsChanged);
  }, []);

  const handleDataSourceChange = useCallback((nextSource: ForexDataSource) => {
    setDataSource(nextSource);
    const current = loadLabSettings();
    saveLabSettings({ ...current, dataSource: nextSource });
    void persistDataSourceToServer(nextSource);
  }, []);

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
  } = useTerminalStreamData({ symbol, timeframe, dataSource, locale: isVi ? "vi" : "en" });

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

  const { data: smcData } = useDeskFetch<DeskSmcResponse>(
    `/api/desk/smc?symbol=${encodeURIComponent(symbol)}&timeframe=${encodeURIComponent(timeframe)}&source=${dataSource}`,
    { refreshIntervalMs }
  );

  const {
    calendarData,
    autoRefreshSec,
    setAutoRefreshSec,
    mt5IsLive,
    proprData,
    refetchPropr,
    isTrackingPropr,
    proprMergedMarks,
    positions,
    pendingOrders,
    history,
    account,
    currentSymbolPositions,
    currentSymbolHistory,
    mt5LivePrice,
    chartLastPrice,
    brokerDeltaStr,
    serverOffsetHours,
  } = useTerminalProprStream({
    symbol,
    dataSource,
    trackingAccount,
    activeBottomTab,
    onActiveBottomTabChange: setActiveBottomTab,
    candles,
    liveCandle,
  });

  const dataQualitySnapshot = useMemo(
    () => ({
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
    }),
    [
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
    ],
  );

  useEffect(() => {
    publishDataQualitySnapshot(dataQualitySnapshot);
  }, [dataQualitySnapshot]);

  useEffect(() => {
    return () => {
      publishDataQualitySnapshot(null);
    };
  }, []);

  const activeLockedTradeCount =
    activeBottomTab === "orders"
      ? isTrackingPropr
        ? (proprData?.openOrders?.length ?? 0)
        : 0
      : activeBottomTab === "positions"
        ? positions.length
        : 0;
  const isDockHeightLocked = !isChartMaximized && activeLockedTradeCount > 0;

  useEffect(() => {
    const fitsWithoutScroll = syncDockHeightLock(isDockHeightLocked, dockLockedContentPx);
    setDockInnerScrollDisabled(fitsWithoutScroll);
  }, [dockLockedContentPx, isDockHeightLocked, syncDockHeightLock]);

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
  });

  const isLiveBarUnclosed = !barReplay.isReplayActive && Boolean(liveCandle && !liveCandle.isClosed);

  const mtfAnchors = useMtfAnchorBars({
    symbol,
    dataSource,
    enabled: Boolean(
      effectiveIndicators.mtf_dash &&
        !barReplay.isReplayActive &&
        !seriesData?.indicators?.suite?.mtfDashboard,
    ),
    htfEnabled: Boolean(
      !barReplay.isReplayActive &&
        (effectiveIndicators.pp ||
          effectiveIndicators.htf ||
          effectiveIndicators.liq ||
          effectiveIndicators.mtf_dash),
    ),
  });

  const handleCalmModeChange = useCallback((next: ChartCalmMode) => {
    setCalmMode(next);
    saveChartCalmMode(next);
  }, []);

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
    tradeOverlayConfig,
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
    () => (effectiveIndicators.liq && liquiditySweeps ? liquiditySweeps.liveSweeps.slice(0, 2) : []),
    [effectiveIndicators.liq, liquiditySweeps],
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
            ? `${symbol} ${timeframe.toUpperCase()} · Nến đã đóng rút râu`
            : `${symbol} ${timeframe.toUpperCase()} · Candle closed with rejection`,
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
          ? `${symbol} ${timeframe.toUpperCase()} · Chờ đóng nến xác nhận`
          : `${symbol} ${timeframe.toUpperCase()} · Wait for candle close`,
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
        // Initial entry: hold doors shut while WebGL2 paints first frame, then open
        doorClosedAtRef.current = null;
        doorFromSymbolRef.current = null;
        setPendingOpenAfterClose(true);
        setDoorPhase("hold");
      } else {
        // Cached switch: close doors smoothly while new chart paints, then open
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
        // Wait 1 animation frame after candles commit so WebGL2 + HUDs finish painting before opening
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

  return (
    <div
      className={cn(
        "bg-transparent h-full w-full overflow-hidden flex flex-col",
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
        <ResizablePanel
          id="chart"
          defaultSize="81%"
          minSize={chartMin}
          className="flex flex-col min-h-0"
        >
          <div ref={chartSlotRef} className="relative flex-1 min-h-0 w-full h-full">
            {fullscreenPhase !== "inline" && (
              <div
                ref={fullscreenBackdropRef}
                aria-hidden="true"
                className="fixed inset-0 z-[44] bg-background/90 pointer-events-none motion-reduce:transition-none"
              />
            )}
            <div
              ref={chartStageHostRef}
              data-slot="terminal-chart-fullscreen-host"
              data-fullscreen-phase={fullscreenPhase}
              className={cn(
                "@container/chart flex flex-col min-h-0 bg-card",
                fullscreenPhase === "inline"
                  ? "h-full w-full rounded-xl overflow-hidden border border-border-strong/75 dark:border-white/[0.11] shadow-[inset_0_1px_0_rgb(255_255_255/0.55)] dark:shadow-[inset_0_1px_0_rgb(255_255_255/0.09)]"
                  : fullscreenPhase === "fullscreen"
                    ? "fixed inset-0 z-[45] overflow-hidden rounded-none border-0 shadow-none pt-[env(safe-area-inset-top,0px)] pb-[env(safe-area-inset-bottom,0px)] pl-[env(safe-area-inset-left,0px)] pr-[env(safe-area-inset-right,0px)]"
                    : "fixed z-[45] overflow-hidden [contain:layout_style_paint] ring-1 ring-inset ring-border/80 shadow-2xl pointer-events-none pt-[env(safe-area-inset-top,0px)] pb-[env(safe-area-inset-bottom,0px)] pl-[env(safe-area-inset-left,0px)] pr-[env(safe-area-inset-right,0px)]",
              )}
            >
              <DeskChartFrame
                isVi={isVi}
                surface="flush"
                seamlessHeader={true}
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
                expanded={isChartFullscreen}
                onToggleExpand={toggleChartFullscreen}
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
                      onSelect={handleSymbolChange}
                      onOpenCommandPalette={handleOpenCommandPalette}
                    />
                    <span className="h-3.5 w-px shrink-0 bg-border/80 dark:bg-white/12" aria-hidden="true" />
                    <ChartMarketStatusBadge
                      symbol={symbol}
                      dataSource={effectiveMarketSource}
                      indicators={indicators}
                      onIndicatorsChange={handleIndicatorsChange}
                      isLiveFeedActive={isLiveFeedActive}
                      surface="island"
                    />
                  </div>
                }
                controlsSlot={
                  <>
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
                          onTimeframeChange={handleTimeframeChange}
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
                          onSeriesStyleChange={handleSeriesStyleChange}
                          surface="island"
                        />
                        <Button
                          variant="ghost"
                          size="xs"
                          onClick={handleOpenIndicatorSettings}
                          data-testid="chart-indicators-trigger"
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
                          <span className="italic font-semibold text-xs leading-none text-primary">fx</span>
                          {activeIndicatorCount > 0 ? (
                            <>
                              <span className="text-muted-foreground/55 text-[10px]" aria-hidden="true">·</span>
                              <span className="inline-flex h-4 min-w-[16px] items-center justify-center rounded-md bg-primary/14 border border-primary/30 px-1 font-mono text-[11px] font-semibold leading-none text-primary tabular-nums">
                                {activeIndicatorCount}
                              </span>
                            </>
                          ) : null}
                        </Button>
                      </div>
                    </div>
                  </>
                }
                overflowSlot={
                  <TerminalChartToolbarOverflow
                    isVi={isVi}
                    open={mobileToolsOpen}
                    onOpenChange={setMobileToolsOpen}
                    seriesStyle={activeSeriesStyle}
                    onSeriesStyleChange={handleSeriesStyleChange}
                    activeIndicatorCount={activeIndicatorCount}
                    onOpenAdvancedSettings={handleOpenIndicatorSettings}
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
                    <Toolbar.Button
                      label={
                        isVi
                          ? `Cài đặt biểu đồ (Nguồn: ${dataSource === "propr" ? "Propr Hyperliquid WS ~4Hz" : dataSource === "gate" ? "Gate TradFi WS 250ms" : "MT5 Stream"}${brokerDeltaStr ? `, ΔMT5: ${brokerDeltaStr}` : ""}; Làm mới: ${autoRefreshSec}s)`
                          : `Chart Settings (Feed: ${dataSource === "propr" ? "Propr Hyperliquid WS ~4Hz" : dataSource === "gate" ? "Gate TradFi WS 250ms" : "MT5 Stream"}${brokerDeltaStr ? `, ΔMT5: ${brokerDeltaStr}` : ""}; Refresh: ${autoRefreshSec}s)`
                      }
                      onClick={handleOpenFeedSettings}
                      className="border border-transparent"
                    >
                      <SlidersHorizontalIcon className="text-primary" aria-hidden="true" />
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
                        "border-warn/45 bg-warn/15 text-warn shadow-[inset_0_1px_0_rgb(255_255_255/0.16),0_0_12px_-4px_var(--warn)] hover:bg-warn/20 hover:text-warn"
                      )}
                    >
                      <HistoryIcon aria-hidden="true" />
                    </Toolbar.Button>
                  </>
                }
                subHeaderSlot={
                  <>
                    <div className="@[860px]/toolbar:hidden flex flex-col gap-1.5 px-2 pb-1">
                      <div className="w-full min-w-0 overflow-x-auto scrollbar-none pr-1">
                        <TimeframeBar
                          timeframe={timeframe}
                          onTimeframeChange={handleTimeframeChange}
                        />
                      </div>
                    </div>

                    {hasChartAlertBanner && (
                      <div
                        role="status"
                        className={cn(
                          "flex flex-wrap items-center justify-between gap-1.5 px-2.5 py-1.5 border-t text-[11px] font-mono min-w-0",
                          showSlWarning
                            ? "border-bear/25 bg-bear/[0.08]"
                            : "border-info/20 bg-info/[0.04]"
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
                                  : `SL #${activeSlWarning.ticket} · ${activeSlWarning.side === "BUY" ? "SSL" : "BSL"} ${activeSlWarning.poolLevel.toFixed(decimals)} → Safe ${activeSlWarning.suggestedSafeSl.toFixed(decimals)}`}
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
                    onToggleExpanded={handleTogglePositionHud}
                    onOpenPositionsTab={handleOpenPositionsTab}
                  />
                )}

                {displayChart ? (
                  <div
                    ref={chartSceneRef}
                    data-slot="terminal-chart-scene"
                    className="relative flex flex-1 min-h-0 flex-col"
                  >
                    <AuroraChart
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
                      boxes={displayChart.overlays.boxes}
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
                      onOpenChartSettings={handleOpenAppearanceSettings}
                    />
                    {calmMode.showDecisionStrip && (
                      <ChartDecisionStrip
                        summary={decisionSummary}
                        isVi={isVi}
                        drawingRailOffset={chartDrawingToolbarOpen}
                      />
                    )}
                    <PerformanceHud
                      suite={displayChart.suite}
                      showMtfDash={effectiveIndicators.mtf_dash}
                      currentTimeframe={displayChart.timeframe}
                      onSelectTimeframe={handleTimeframeChange}
                      chartTheme={resolvedAuroraTheme.isDark ? "dark" : "light"}
                      topOffset={showChartPositionHud}
                      drawingRailOffset={chartDrawingToolbarOpen}
                      bottomOffset={chartDrawingToolbarOpen}
                      decisionStripOffset={calmMode.showDecisionStrip && Boolean(decisionSummary)}
                      mobileTopOffsetPx={mobileHudOffsets.mtfTopPx}
                      mobileBottomOffsetPx={mobileHudOffsets.mtfBottomPx}
                      stackOffsetPx={mobileHudOffsets.mtfStackPx}
                      className=""
                    />

                    <TrendSignalsHud
                      visible={Boolean(effectiveIndicators.trend_signals)}
                      indicator={displayChart.trendSignalsIndicator}
                      params={indicatorParams.trend_signals}
                      isVi={isVi}
                      topOffset={showChartPositionHud}
                      drawingRailOffset={chartDrawingToolbarOpen}
                      bottomOffset={chartDrawingToolbarOpen}
                      decisionStripOffset={calmMode.showDecisionStrip && Boolean(decisionSummary)}
                      mobileTopOffsetPx={mobileHudOffsets.trendTopPx}
                      mobileBottomOffsetPx={mobileHudOffsets.trendBottomPx}
                      stackOffsetPx={mobileHudOffsets.trendStackPx}
                    />

                    <ChartIndicatorLegend
                      indicators={indicators}
                      onIndicatorsChange={handleIndicatorsChange}
                      muted={mutedIndicators}
                      onMutedChange={handleMutedIndicatorsChange}
                      params={indicatorParams}
                      onParamsChange={handleIndicatorParamsChange}
                      collapsed={indicatorLegendCollapsed}
                      onCollapsedChange={handleIndicatorLegendCollapsedChange}
                      obstructed={isDrawingSideDrawerOpen}
                      timeframe={displayChart.timeframe}
                      calmMode={calmMode}
                      onCalmModeChange={handleCalmModeChange}
                      className={cn(
                        "transition-[left,top] duration-[220ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
                        chartDrawingToolbarOpen && "sm:left-[50px] sm:max-w-[calc(100%-8.5rem)]",
                      )}
                      onOpenFullSettings={handleOpenIndicatorSettings}
                    />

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
                      </div>
                    )}
                  </div>
                ) : chartLoading ? (
                  <TerminalChartLoading symbol={symbol} timeframe={timeframe} />
                ) : (
                  <TerminalChartEmptyState
                    symbol={symbol}
                    error={chartError}
                    onRetry={refetchSeries}
                  />
                )}
              </DeskChartFrame>
            </div>
          </div>
        </ResizablePanel>

        <ResizableHandle
          disabled={isDockHeightLocked}
          className={cn(
            "aria-[orientation=horizontal]:h-1.5 bg-transparent hover:bg-transparent before:content-[''] before:h-[2px] before:w-10 before:rounded-full before:bg-border/75 before:transition-colors",
            isDockHeightLocked
              ? "cursor-default before:opacity-35 hover:before:bg-border/75"
              : "hover:before:bg-primary/80 data-[resize-handle-active]:before:bg-primary",
          )}
        />

        <ResizablePanel
          id="bottom"
          defaultSize="19%"
          minSize="12%"
          collapsible={true}
          collapsedSize={`${dockStrip}px`}
          panelRef={bottomPanelRef}
          onResize={(size) => {
            if (isTogglingMaximizeRef.current) return;
            const collapsed = size.inPixels <= dockStripRef.current + 6 || size.asPercentage <= 4;
            isChartMaximizedRef.current = collapsed;
            setIsChartMaximized(collapsed);
          }}
          className="flex flex-col min-h-0 bg-transparent overflow-hidden"
        >
          <div className="h-full w-full flex flex-col min-h-0">
            <TerminalBottomDock
              activeTab={activeBottomTab}
              onTabChange={setActiveBottomTab}
              searchTerm={dockSearchTerm}
              onSearchTermChange={setDockSearchTerm}
              isChartMaximized={isChartMaximized}
              onToggleMaximizeChart={toggleMaximizeChart}
              symbol={symbol}
              locale={locale}
              positions={positions}
              proprPositions={isTrackingPropr ? (proprData?.openPositions ?? []) : undefined}
              openOrders={isTrackingPropr ? (proprData?.openOrders ?? []) : undefined}
              proprMarks={proprMergedMarks}
              proprAccount={isTrackingPropr ? (proprData?.selectedAccount ?? null) : null}
              proprDailyMetrics={isTrackingPropr ? (proprData?.dailyMetrics ?? null) : null}
              proprAccountId={isTrackingPropr ? (proprData?.selectedAccountId ?? null) : null}
              onRefreshPropr={refetchPropr}
              history={history}
              account={account}
              serverOffsetHours={serverOffsetHours}
              filteredNewsEvents={filteredNewsEvents}
              tradeOverlayConfig={tradeOverlayConfig}
              onTradeOverlayConfigChange={handleTradeOverlayConfigChange}
              onOpenOverlaySettings={handleOpenOverlaySettings}
              onSelectSymbol={handleSymbolChange}
              isHeightLocked={isDockHeightLocked}
              disableInnerScroll={dockInnerScrollDisabled}
              onLockedContentHeightChange={setDockLockedContentPx}
            />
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
        indicatorParams={indicatorParams}
        onIndicatorParamsChange={handleIndicatorParamsChange}
        mutedIndicators={mutedIndicators}
        onMutedIndicatorsChange={handleMutedIndicatorsChange}
        timeframe={displayChart?.timeframe ?? timeframe}
        tradeOverlayConfig={tradeOverlayConfig}
        onTradeOverlayConfigChange={handleTradeOverlayConfigChange}
        rightMarginPreset={rightMarginPreset}
        onRightMarginPresetChange={handleRightMarginPresetChange}
        chartAppearance={chartAppearance}
        onChartAppearanceChange={handleChartAppearanceChange}
      />
    </div>
  );
}
