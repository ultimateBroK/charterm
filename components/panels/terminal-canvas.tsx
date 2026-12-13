"use client";

import { useMemo, useState, useEffect, useRef, useCallback } from "react";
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
import type { ChartDrawingTool } from "@/components/charts/aurora/drawings";
import { PerformanceHud } from "@/components/desk/mtf-hud";
import { OrbIndicatorHud } from "@/components/desk/orb/orb-indicator-hud";
import {
  DEFAULT_TRADE_OVERLAY_CONFIG,
  loadTradeOverlayPrefs,
  saveTradeOverlayPrefs,
  type TradeOverlayConfig,
} from "@/lib/desk/trade-overlays";
import {
  DEFAULT_CHART_APPEARANCE,
  UI_TEXT_SCALE_CONFIG,
  loadChartAppearancePrefs,
  normalizeUiTextScale,
  resolveChartTheme,
  saveChartAppearancePrefs,
  type ChartAppearanceConfig,
} from "@/lib/desk/chart-appearance";
import { ChartSettingsDialog } from "@/components/desk/chart-settings-dialog";
import { ChartStyleButton } from "@/components/desk/chart-style-button";
import { ChartTemplateButton } from "@/components/desk/chart-template-button";
import { normalizeChartSeriesStyle } from "@/components/charts/aurora/series-styles";
import type { ChartSeriesStyle } from "@/components/charts/aurora/types";
import { ChartIndicatorLegend } from "@/components/desk/chart-indicator-legend";
import { TimeframeBar } from "@/components/desk/timeframe-bar";
import {
  useMtfAnchorBars,
  useTerminalStreamData,
  useTerminalAnnotations,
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
  BookOpenCheckIcon,
  HistoryIcon,
  SlidersHorizontalIcon,
  MoonIcon,
  ShieldAlertIcon,
  XIcon,
} from "lucide-react";
import { DeskChartFrame } from "@/components/charts/desk-chart-frame";
import { ChartMarketStatusBadge } from "@/components/charts/chart-market-status-badge";
import { DeskSymbolPicker } from "@/components/desk/desk-symbol-picker";
import { Badge } from "@/components/panelui/badge";
import { FROSTED_DOCK_SURFACE } from "@/components/panelui/frosted-surface";
import { Toolbar } from "@/components/panelui/toolbar";
import { appToaster } from "@/lib/ui/toaster";
import { cn } from "@/lib/utils";
import { PHONE_CHROME_H } from "@/lib/desk/chart-viewport";
import {
  type IndicatorVisibility,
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
import { useTerminalPlaybookPipeline } from "./terminal-canvas/use-terminal-indicator-pipeline";
import { TerminalChartPositionHud } from "./terminal-canvas/terminal-chart-position-hud";
import { TerminalChartToolbarOverflow } from "./terminal-canvas/terminal-chart-toolbar-overflow";

type BottomTab = BottomDockTab;

type TerminalCanvasProps = {
  symbol?: string;
  timeframe?: string;
  className?: string;
};

const CHART_DRAWING_TOOLBAR_OPEN_KEY = "charterm:chart-drawing-toolbar-open";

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
  const [mobileToolsOpen, setMobileToolsOpen] = useState(false);
  const [chartDrawingToolbarOpen, setChartDrawingToolbarOpen] = useState(false);
  const [chartActiveDrawingTool, setChartActiveDrawingTool] = useState<ChartDrawingTool>("cursor");
  const [chartDrawingCount, setChartDrawingCount] = useState(0);
  const [indicators, setIndicators] =
    useState<IndicatorVisibility>(DEFAULT_INDICATORS);
  const [indicatorParams, setIndicatorParams] =
    useState<IndicatorParams>(DEFAULT_INDICATOR_PARAMS);
  const [mutedIndicators, setMutedIndicators] = useState<IndicatorMutedMap>({});
  const [indicatorLegendCollapsed, setIndicatorLegendCollapsed] = useState(false);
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
    try {
      setIndicatorLegendCollapsed(
        window.localStorage.getItem(IND_LEGEND_COLLAPSED_KEY) === "1",
      );
      setChartDrawingToolbarOpen(
        window.localStorage.getItem(CHART_DRAWING_TOOLBAR_OPEN_KEY) === "1",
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
      window.localStorage.setItem(CHART_DRAWING_TOOLBAR_OPEN_KEY, open ? "1" : "0");
    } catch {
      /* ignore */
    }
  }, []);

  const handleIndicatorLegendCollapsedChange = useCallback((collapsed: boolean) => {
    setIndicatorLegendCollapsed(collapsed);
    try {
      window.localStorage.setItem(IND_LEGEND_COLLAPSED_KEY, collapsed ? "1" : "0");
    } catch {
      /* ignore */
    }
  }, []);

  const effectiveIndicators = useMemo(
    () => applyMutedVisibility(indicators, mutedIndicators),
    [indicators, mutedIndicators],
  );

  const handleTradeOverlayConfigChange = useCallback((nextConfig: TradeOverlayConfig) => {
    setTradeOverlayConfig(nextConfig);
    saveTradeOverlayPrefs(nextConfig);
  }, []);

  const handleChartAppearanceChange = useCallback((next: ChartAppearanceConfig) => {
    setChartAppearance(next);
    saveChartAppearancePrefs(next);
  }, []);

  const activeSeriesStyle = normalizeChartSeriesStyle(chartAppearance.seriesStyle);
  const handleSeriesStyleChange = useCallback(
    (seriesStyle: ChartSeriesStyle) => {
      setChartAppearance((prev) => {
        const next = { ...prev, seriesStyle };
        saveChartAppearancePrefs(next);
        return next;
      });
    },
    [],
  );

  useEffect(() => {
    if (typeof document === "undefined") return;
    const scaleKey = normalizeUiTextScale(chartAppearance.textScale);
    const rootPx = UI_TEXT_SCALE_CONFIG[scaleKey].rootFontPx;
    document.documentElement.style.fontSize = `${rootPx}px`;
    return () => {
      document.documentElement.style.fontSize = "";
    };
  }, [chartAppearance.textScale]);

  const resolvedAuroraTheme = useMemo(
    () => resolveChartTheme(isDark, chartAppearance),
    [isDark, chartAppearance],
  );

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
  };

  const handleOpenPositionsTabSetting = useCallback(() => {
    setActiveBottomTab("positions");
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
    chartLoading,
    seriesData,
    liveCandle,
    isLiveConnected,
    effectiveMarketSource,
    isMarketClosed,
    marketClosedReason,
    isHolidayLiveOverride,
    isLiveFeedActive,
    handleLoadOlderCandles,
    isLoadingOlder,
  } = useTerminalStreamData({ symbol, timeframe, dataSource, locale: isVi ? "vi" : "en" });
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
  const handleReplayFromTime = useCallback(
    (_timeSec: number, barIndex: number) => {
      startBarReplay(barIndex);
    },
    [startBarReplay],
  );
  const candles = barReplay.isReplayActive ? barReplay.replayCandles : streamCandles;
  const decimals = seriesData?.snapshot?.decimals ?? 2;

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
  });

  const {
    suite: effectiveSuite,
    currentPrice,
    liquiditySweeps,
    slWarnings,
    orbIndicatorStats,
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

  const {
    playbookOverlayEnabled,
    togglePlaybookOverlay,
    cyclePlaybookOverlayLayer,
    playbookSignal,
    playbookOverlayReport,
    playbookHasLiveSignal,
    playbookStance,
    playbookStanceLabel,
    playbookLayerLabel,
    playbookTooltip,
    effectiveChartOverlays,
  } = useTerminalPlaybookPipeline({
    symbol,
    accountBalance: account?.balance ?? account?.equity,
    candles,
    isVi,
    isDark: resolvedAuroraTheme.isDark,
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

  const renderPlaybookPill = (variant: "inline" | "floating") => (
    <div
      title={playbookTooltip}
      className={cn(
        "items-center gap-1 border border-info/30 pl-1.5 pr-1 font-mono text-[11px] leading-none tabular-nums text-[color-mix(in_oklab,var(--info),var(--foreground)_25%)] whitespace-nowrap",
        variant === "inline"
          ? `hidden @[1160px]/chart:inline-flex h-7 pointer-coarse:h-11 ${PHONE_CHROME_H} rounded-lg bg-info/[0.08] shrink-0`
          : cn("@[1160px]/chart:hidden pointer-events-auto inline-flex h-6 rounded-full", FROSTED_DOCK_SURFACE, "ring-info/35"),
      )}
    >
      <span className="inline-flex items-center gap-1">
        {playbookHasLiveSignal ? (
          <span
            aria-hidden="true"
            className={cn(
              "relative inline-flex size-1.5 shrink-0 rounded-full bg-current",
              playbookStance === "buy"
                ? "text-bull"
                : playbookStance === "sell"
                  ? "text-bear"
                  : "text-info",
            )}
          >
            <span className="absolute inset-0 rounded-full bg-current opacity-60 animate-ping motion-reduce:hidden" />
          </span>
        ) : (
          <span
            aria-hidden="true"
            className="inline-flex size-1.5 shrink-0 rounded-full bg-info/70"
          />
        )}
        <span className="font-semibold tracking-tight">PB</span>
        {playbookSignal.loading && !playbookOverlayReport ? (
          <span className="text-info/75 animate-pulse">…</span>
        ) : playbookOverlayReport?.topVerdict ? (
          <>
            <span
              className={cn(
                "hidden @[1380px]/chart:inline font-semibold",
                playbookStance === "buy"
                  ? "text-bull"
                  : playbookStance === "sell"
                    ? "text-bear"
                    : "text-info",
              )}
            >
              {playbookStanceLabel}
            </span>
            <span
              className={cn(
                "font-semibold",
                playbookStance === "buy"
                  ? "text-bull"
                  : playbookStance === "sell"
                    ? "text-bear"
                    : "text-info/85",
              )}
            >
              {playbookOverlayReport.topVerdict.totalScore}/9
            </span>
          </>
        ) : null}
      </span>
      <span aria-hidden="true" className="h-3 w-px bg-info/25 shrink-0" />
      <button
        type="button"
        onClick={cyclePlaybookOverlayLayer}
        aria-label={isVi ? "Đổi lớp hiển thị Playbook" : "Cycle Playbook overlay layer"}
        title={
          isVi
            ? "Bấm để đổi lớp hiển thị (Lệnh / POI / Cấu trúc / Tất cả)"
            : "Click to cycle overlay layer (Exec / POI / Struct / All)"
        }
        className="inline-flex items-center justify-center rounded-md h-4.5 px-1.5 bg-info/15 hover:bg-info/25 active:bg-info/30 text-[10px] text-info font-semibold leading-none transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-info"
      >
        {playbookLayerLabel}
      </button>
      <button
        type="button"
        onClick={togglePlaybookOverlay}
        aria-label={isVi ? "Tắt lớp phủ Playbook" : "Disable Playbook overlay"}
        title={isVi ? "Tắt lớp phủ Playbook" : "Disable Playbook overlay"}
        className="inline-flex size-4 items-center justify-center rounded-md text-info/75 hover:text-info hover:bg-info/20 active:bg-info/30 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-info"
      >
        <XIcon className="size-3" />
      </button>
    </div>
  );

  const showChartPositionHud =
    tradeOverlayConfig.showPositionHud &&
    (!tradeOverlayConfig.showPositions ||
      tradeOverlayConfig.entryStyle === "none" ||
      tradeOverlayConfig.density === "detailed") &&
    currentSymbolPositions.length > 0;

  return (
    <div
      className={cn(
        "bg-card h-full w-full overflow-hidden flex flex-col rounded-xl border border-border",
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
          defaultSize="68%"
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
                  ? "h-full w-full"
                  : fullscreenPhase === "fullscreen"
                    ? "fixed inset-0 z-[45] overflow-hidden rounded-none border-0 shadow-none pt-[env(safe-area-inset-top,0px)] pb-[env(safe-area-inset-bottom,0px)] pl-[env(safe-area-inset-left,0px)] pr-[env(safe-area-inset-right,0px)]"
                    : "fixed z-[45] overflow-hidden [contain:layout_style_paint] ring-1 ring-inset ring-border/80 shadow-2xl pointer-events-none pt-[env(safe-area-inset-top,0px)] pb-[env(safe-area-inset-bottom,0px)] pl-[env(safe-area-inset-left,0px)] pr-[env(safe-area-inset-right,0px)]",
              )}
            >
              <DeskChartFrame
                isVi={isVi}
                surface="flush"
                className="h-full"
                headerClassName={
                  fullscreenPhase === "entering" || fullscreenPhase === "exiting"
                    ? "[&_[role=toolbar]]:flex-nowrap [&_[role=toolbar]]:overflow-hidden"
                    : undefined
                }
                chartTheme={resolvedAuroraTheme.isDark ? "dark" : "light"}
                chartBackground={resolvedAuroraTheme.background}
                measureActive={chartActiveDrawingTool === "measure"}
                onToggleMeasure={() =>
                  setChartActiveDrawingTool((prev) => (prev === "measure" ? "cursor" : "measure"))
                }
                drawingOpen={chartDrawingToolbarOpen}
                drawingActive={
                  chartActiveDrawingTool !== "cursor" && chartActiveDrawingTool !== "measure"
                }
                drawingCount={chartDrawingCount}
                onToggleDrawing={() =>
                  handleChartDrawingToolbarOpenChange(!chartDrawingToolbarOpen)
                }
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
                  <>
                    <DeskSymbolPicker
                      symbol={symbol}
                      dataSource={dataSource}
                      isVi={isVi}
                      variant="terminal"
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
                      onOpenCommandPalette={() => {
                        window.dispatchEvent(
                          new KeyboardEvent("keydown", { key: "k", metaKey: true, bubbles: true })
                        );
                      }}
                    />
                    <ChartMarketStatusBadge
                      symbol={symbol}
                      dataSource={effectiveMarketSource}
                      indicators={indicators}
                      onIndicatorsChange={handleIndicatorsChange}
                      isLiveFeedActive={isLiveFeedActive}
                    />
                    {playbookOverlayEnabled && renderPlaybookPill("inline")}
                  </>
                }
                controlsSlot={
                  <>
                    <div
                      role="group"
                      aria-label={isVi ? "Khung thời gian" : "Timeframes"}
                      className="hidden @[860px]/toolbar:inline-flex items-center min-w-0 max-w-full overflow-x-auto scrollbar-none"
                    >
                      <TimeframeBar
                        timeframe={timeframe}
                        onTimeframeChange={handleTimeframeChange}
                      />
                    </div>

                    <div
                      role="group"
                      aria-label={isVi ? "Kiểu nến & mẫu chỉ báo" : "Chart style & indicator template"}
                      className="hidden @[700px]/toolbar:inline-flex items-center gap-1 shrink-0"
                    >
                      <ChartStyleButton
                        seriesStyle={activeSeriesStyle}
                        onSeriesStyleChange={handleSeriesStyleChange}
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
                        <Badge
                          variant="destructive"
                          size="sm"
                          className={`h-7 pointer-coarse:h-11 ${PHONE_CHROME_H} px-2 gap-1 font-mono font-semibold shrink-0`}
                          title={marketClosedReason ?? (isVi ? "Thị trường hiện đang đóng cửa" : "Market is closed")}
                        >
                          <MoonIcon className="size-3 shrink-0" />
                          <span>{isVi ? "Đóng cửa" : "Closed"}</span>
                        </Badge>
                      ) : null}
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
                    indicators={indicators}
                    onIndicatorsChange={handleIndicatorsChange}
                    onOpenAdvancedSettings={() => {
                      setChartSettingsTab("indicators");
                      setChartSettingsOpen(true);
                    }}
                    chartActiveDrawingTool={chartActiveDrawingTool}
                    onToggleMeasure={() =>
                      setChartActiveDrawingTool((prev) => (prev === "measure" ? "cursor" : "measure"))
                    }
                    chartDrawingToolbarOpen={chartDrawingToolbarOpen}
                    onToggleDrawingToolbar={() =>
                      handleChartDrawingToolbarOpenChange(!chartDrawingToolbarOpen)
                    }
                    chartDrawingCount={chartDrawingCount}
                    isReplayActive={barReplay.isReplayActive}
                    onToggleReplay={() => {
                      if (barReplay.isReplayActive) barReplay.stopReplay();
                      else barReplay.startReplay();
                    }}
                    playbookOverlayEnabled={playbookOverlayEnabled}
                    onTogglePlaybookOverlay={togglePlaybookOverlay}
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
                      onClick={() => {
                        setChartSettingsTab("feed");
                        setChartSettingsOpen(true);
                      }}
                      className="border border-transparent"
                    >
                      <SlidersHorizontalIcon className="text-primary" aria-hidden="true" />
                    </Toolbar.Button>

                    <Toolbar.Button
                      label={
                        isVi
                          ? "Tín hiệu Playbook H4 → M5: Bật/tắt lớp chiếu Entry, SL, TP, POI lên biểu đồ"
                          : "Playbook H4 → M5 Signal: Toggle Entry, SL, TP, and POI chart overlay"
                      }
                      aria-pressed={playbookOverlayEnabled}
                      onClick={togglePlaybookOverlay}
                      className={cn(
                        "hidden @[700px]/toolbar:inline-flex relative border border-transparent",
                        playbookOverlayEnabled &&
                        (playbookHasLiveSignal
                          ? "border-bull/45 bg-bull/15 text-bull hover:bg-bull/20 hover:text-bull"
                          : "border-primary/45 bg-primary/15 text-primary hover:bg-primary/20 hover:text-primary")
                      )}
                    >
                      <BookOpenCheckIcon aria-hidden="true" />
                      {playbookOverlayEnabled && playbookSignal.loading && !playbookOverlayReport ? (
                        <span className="absolute top-1 right-1 size-1.5 rounded-full bg-warn animate-pulse ring-1 ring-card shrink-0" />
                      ) : null}
                    </Toolbar.Button>

                    <Toolbar.Button
                      label={
                        isVi
                          ? "Vela Bar Replay: Tua lại và chạy nến lịch sử không có Lookahead Bias"
                          : "Vela Bar Replay: Step through historical candles without lookahead bias"
                      }
                      aria-pressed={barReplay.isReplayActive}
                      onClick={() => {
                        if (barReplay.isReplayActive) barReplay.stopReplay();
                        else barReplay.startReplay();
                      }}
                      className={cn(
                        "hidden @[700px]/toolbar:inline-flex border border-transparent",
                        barReplay.isReplayActive &&
                        "border-warn/45 bg-warn/15 text-warn hover:bg-warn/20 hover:text-warn"
                      )}
                    >
                      <HistoryIcon aria-hidden="true" />
                    </Toolbar.Button>
                  </>
                }
                subHeaderSlot={
                  <>
                    <div className="@[860px]/toolbar:hidden flex items-center justify-between gap-2 px-2 py-0.5 border-t border-border-subtle">
                      <div className="min-w-0 flex-1 overflow-x-auto scrollbar-none">
                        <TimeframeBar
                          timeframe={timeframe}
                          onTimeframeChange={handleTimeframeChange}
                        />
                      </div>
                      {isMarketClosed ? (
                        <div className="@[700px]/toolbar:hidden shrink-0">
                          <Badge
                            variant="destructive"
                            size="sm"
                            className={`h-7 pointer-coarse:h-11 ${PHONE_CHROME_H} px-2 gap-1 font-mono font-semibold`}
                            title={marketClosedReason ?? (isVi ? "Thị trường hiện đang đóng cửa" : "Market is closed")}
                          >
                            <MoonIcon className="size-3 shrink-0" />
                            <span>{isVi ? "Đóng" : "Closed"}</span>
                          </Badge>
                        </div>
                      ) : null}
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
                    onToggleExpanded={() => setIsPositionHudExpanded((v) => !v)}
                    onOpenPositionsTab={handleOpenPositionsTab}
                  />
                )}

                {candles.length > 0 ? (
                  <>
                    <AuroraChart
                      candles={candles}
                      chartStyle={activeSeriesStyle}
                      symbol={symbol}
                      timeframe={timeframe}
                      enableDrawingTools={true}
                      hideFloatingDrawingTriggers={true}
                      drawingToolbarOpen={chartDrawingToolbarOpen}
                      onDrawingToolbarOpenChange={handleChartDrawingToolbarOpenChange}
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
                      extraRightBars={chartExtraRightBars}
                      countdownTarget={chartCountdownTarget}
                      onLoadOlderCandles={handleLoadOlderCandles}
                      isLoadingOlder={isLoadingOlder}
                      onReplayFromTime={handleReplayFromTime}
                      isDark={resolvedAuroraTheme.isDark}
                      theme={resolvedAuroraTheme}
                      showGrid={chartAppearance.showGrid}
                    />
                    <PerformanceHud
                      suite={effectiveSuite ?? seriesData?.indicators?.suite}
                      showMtfDash={effectiveIndicators.mtf_dash}
                      currentTimeframe={timeframe}
                      onSelectTimeframe={handleTimeframeChange}
                      chartTheme={resolvedAuroraTheme.isDark ? "dark" : "light"}
                      topOffset={showChartPositionHud}
                      leftOffset={playbookOverlayEnabled}
                      drawingRailOffset={chartDrawingToolbarOpen}
                      className=""
                    />

                    <OrbIndicatorHud
                      stats={orbIndicatorStats}
                      visible={Boolean(effectiveIndicators.orb_fvg && indicatorParams.orb_fvg.showStatsHud)}
                      isVi={isVi}
                      topOffset={showChartPositionHud}
                      leftOffset={playbookOverlayEnabled}
                      drawingRailOffset={chartDrawingToolbarOpen}
                      onSelectTimeframe={handleTimeframeChange}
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
                      className={cn(
                        "transition-[left] duration-[220ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
                        chartDrawingToolbarOpen && "sm:left-[42px] sm:max-w-[calc(100%-7.75rem)]",
                      )}
                      onOpenFullSettings={() => {
                        setChartSettingsTab("indicators");
                        setChartSettingsOpen(true);
                      }}
                      extraBelowSlot={
                        playbookOverlayEnabled ? (
                          <div className="@[1160px]/chart:hidden pointer-events-none max-w-full">
                            {renderPlaybookPill("floating")}
                          </div>
                        ) : undefined
                      }
                    />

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
              </DeskChartFrame>
            </div>
          </div>
        </ResizablePanel>

        <ResizableHandle
          className="bg-border/60 hover:bg-primary/80 data-[resize-handle-active]:bg-primary transition-colors"
        />

        <ResizablePanel
          id="bottom"
          defaultSize="32%"
          minSize="15%"
          collapsible={true}
          collapsedSize={`${dockStrip}px`}
          panelRef={bottomPanelRef}
          onResize={(size) => {
            if (isTogglingMaximizeRef.current) return;
            const collapsed = size.inPixels <= dockStripRef.current + 6 || size.asPercentage <= 4;
            isChartMaximizedRef.current = collapsed;
            setIsChartMaximized(collapsed);
          }}
          className="flex flex-col min-h-0 bg-background/40 overflow-hidden"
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
              onOpenOverlaySettings={() => {
                setChartSettingsTab("overlays");
                setChartSettingsOpen(true);
              }}
              onSelectSymbol={handleSymbolChange}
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
