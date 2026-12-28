"use client";

import { useDemo } from "@/lib/gate/use-demo";
import { useMemo, useState, useEffect, useRef, useCallback } from "react";
import { useLocation, useNavigate } from "@tanstack/react-router";
import { useGroupRef, type Layout } from "react-resizable-panels";
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "@/components/ui/resizable";
import { TerminalBottomDock, type BottomDockTab } from "./terminal-canvas/terminal-bottom-dock";
import {
  TerminalChartPane,
  type PanePriceReport,
  type PaneSplitActions,
} from "./terminal-canvas/terminal-chart-pane";
import { SplitChartHeaderIslands } from "./terminal-canvas/split-chart-header-islands";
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
import {
  DEFAULT_CHART_LAYOUT_PREFS,
  DEFAULT_SPLIT_PRIMARY_TIMEFRAME,
  DEFAULT_SPLIT_SECONDARY_TIMEFRAME,
  getDefaultSecondaryTimeframe,
  loadChartLayoutPrefs,
  resolveEffectiveLayoutMode,
  saveChartLayoutPrefs,
  type ChartLayoutMode,
  type ChartLayoutPrefs,
  type ChartLayoutSync,
  type ChartPaneId,
} from "@/lib/desk/chart-layout";
import { useDeskContext } from "@/components/layout/desk-providers";
import { ChartSettingsDialog } from "@/components/desk/chart-settings-dialog";
import { ChartLayoutPopover } from "@/components/desk/chart-layout-popover";
import { normalizeSeriesStyle } from "@auroragl/core";
import type { SeriesStyle } from "@auroragl/core";
import {
  DEFAULT_CALM_MODE,
  loadChartCalmMode,
  saveChartCalmMode,
  type ChartCalmMode,
} from "@/lib/desk/chart-calm-mode";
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
import { cn } from "@/lib/utils";
import {
  type IndicatorVisibility,
  ACTIVE_INDICATOR_KEYS,
  DEFAULT_INDICATORS,
  EMPTY_INDICATORS,
  loadIndicatorPrefs,
  loadIndicatorPrefsForKey,
  saveIndicatorPrefs,
  saveIndicatorPrefsForKey,
} from "@/lib/desk/indicator-profiles";
import {
  applyMutedVisibility,
  DEFAULT_INDICATOR_PARAMS,
  IND_LEGEND_COLLAPSED_KEY,
  loadIndicatorMuted,
  loadIndicatorMutedForKey,
  loadIndicatorParams,
  loadIndicatorParamsForKey,
  saveIndicatorMuted,
  saveIndicatorMutedForKey,
  saveIndicatorParams,
  saveIndicatorParamsForKey,
  type IndicatorMutedMap,
  type IndicatorParams,
} from "@/lib/desk/indicator-params";
import { useDeskChartFullscreen } from "@/components/shell/desk-shell";
import {
  DEFAULT_TERMINAL_LAYOUT,
  useTerminalLayout,
} from "./terminal-canvas/use-terminal-layout";
import { useTerminalProprStream } from "./terminal-canvas/use-terminal-propr-stream";
import type { useTerminalTimelineMarks } from "./terminal-canvas/use-terminal-timeline-marks";
import { publishDataQualitySnapshot } from "@/lib/desk/data-quality-store";

type BottomTab = BottomDockTab;

type TerminalCanvasProps = {
  symbol?: string;
  timeframe?: string;
  className?: string;
};

const PANE_1_IND_KEY = "charterm:indicators:pane-1:v2";
const PANE_1_PARAMS_KEY = "charterm:indicator-params:pane-1";
const PANE_1_MUTED_KEY = "charterm:indicator-muted:pane-1";
const PANE_1_LEGEND_KEY = `${IND_LEGEND_COLLAPSED_KEY}:pane-1`;
const PANE_1_DEFAULT_INDICATORS: IndicatorVisibility = {
  ...EMPTY_INDICATORS,
  kz: true,
  pp: true,
};

function scopedViewportStorageKey(baseKey: string): string {
  if (typeof window !== "undefined" && window.innerWidth < 640) {
    return `${baseKey}:phone`;
  }
  return baseKey;
}

const EMPTY_NEWS_EVENTS: ReturnType<typeof useTerminalTimelineMarks>["filteredNewsEvents"] = [];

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
  const hasExplicitTimeframeParam = Boolean(
    propTimeframe ||
      searchParams?.get("tf") ||
      searchParams?.get("timeframe"),
  );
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
  const [isCompactMobileChart, setIsCompactMobileChart] = useState(false);
  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    const mq = window.matchMedia("(max-width: 639px)");
    const sync = () => setIsCompactMobileChart(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  // Dual-chart layout state (strictly 1 or 2 panes max)
  const [chartLayoutPrefs, setChartLayoutPrefs] = useState<ChartLayoutPrefs>(
    DEFAULT_CHART_LAYOUT_PREFS,
  );
  const [activePaneId, setActivePaneId] = useState<ChartPaneId>("pane-0");
  const [paneActionsById, setPaneActionsById] = useState<Partial<Record<ChartPaneId, PaneSplitActions>>>({});
  const [settingsPaneId, setSettingsPaneId] = useState<ChartPaneId>("pane-0");
  const [secondarySymbol, setSecondarySymbol] = useState<string>(symbol);
  const [secondaryTimeframe, setSecondaryTimeframe] = useState<string>(() =>
    getDefaultSecondaryTimeframe(timeframe),
  );
  const hasInitializedSecondaryRef = useRef(false);

  const handleRegisterPaneActions = useCallback(
    (paneId: ChartPaneId, actions: PaneSplitActions) => {
      setPaneActionsById((prev) => {
        const cur = prev[paneId];
        if (
          cur &&
          cur.drawingOpen === actions.drawingOpen &&
          cur.drawingActive === actions.drawingActive &&
          cur.drawingCount === actions.drawingCount &&
          cur.measureActive === actions.measureActive &&
          cur.replayActive === actions.replayActive &&
          cur.livePrice === actions.livePrice &&
          cur.priceTrend === actions.priceTrend &&
          cur.decimals === actions.decimals &&
          cur.effectiveMarketSource === actions.effectiveMarketSource &&
          cur.isLiveFeedActive === actions.isLiveFeedActive
        ) {
          return prev;
        }
        return { ...prev, [paneId]: actions };
      });
    },
    [],
  );

  // Per-pane independent indicator state:
  // pane-0 keeps existing global storage keys; pane-1 defaults to Session (kz) + Pivot (pp).
  const [indicatorsByPane, setIndicatorsByPane] = useState<Record<ChartPaneId, IndicatorVisibility>>({
    "pane-0": DEFAULT_INDICATORS,
    "pane-1": PANE_1_DEFAULT_INDICATORS,
  });
  const [paramsByPane, setParamsByPane] = useState<Record<ChartPaneId, IndicatorParams>>({
    "pane-0": DEFAULT_INDICATOR_PARAMS,
    "pane-1": DEFAULT_INDICATOR_PARAMS,
  });
  const [mutedByPane, setMutedByPane] = useState<Record<ChartPaneId, IndicatorMutedMap>>({
    "pane-0": {},
    "pane-1": {},
  });
  const [legendCollapsedByPane, setLegendCollapsedByPane] = useState<Record<ChartPaneId, boolean>>({
    "pane-0": true,
    "pane-1": true,
  });

  const [calmMode, setCalmMode] = useState<ChartCalmMode>(DEFAULT_CALM_MODE);
  const [chartSettingsOpen, setChartSettingsOpen] = useState(false);
  const [chartSettingsTab, setChartSettingsTab] = useState<
    "feed" | "indicators" | "overlays" | "appearance"
  >("feed");
  const [tradeOverlayConfig, setTradeOverlayConfig] = useState<TradeOverlayConfig>(DEFAULT_TRADE_OVERLAY_CONFIG);
  const [chartAppearance, setChartAppearance] = useState<ChartAppearanceConfig>(DEFAULT_CHART_APPEARANCE);

  useEffect(() => {
    const loadedLayout = loadChartLayoutPrefs();
    setChartLayoutPrefs(loadedLayout);
    setIndicatorsByPane({
      "pane-0": loadIndicatorPrefs(),
      "pane-1": loadIndicatorPrefsForKey(PANE_1_IND_KEY, PANE_1_DEFAULT_INDICATORS),
    });
    setParamsByPane({
      "pane-0": loadIndicatorParams(),
      "pane-1": loadIndicatorParamsForKey(PANE_1_PARAMS_KEY),
    });
    setMutedByPane({
      "pane-0": loadIndicatorMuted(),
      "pane-1": loadIndicatorMutedForKey(PANE_1_MUTED_KEY),
    });
    const loadedCalm = loadChartCalmMode();
    setCalmMode(loadedCalm);
    try {
      const savedLegend0 = window.localStorage.getItem(
        scopedViewportStorageKey(IND_LEGEND_COLLAPSED_KEY),
      );
      const savedLegend1 = window.localStorage.getItem(
        scopedViewportStorageKey(PANE_1_LEGEND_KEY),
      );
      setLegendCollapsedByPane({
        "pane-0":
          savedLegend0 !== null
            ? savedLegend0 === "1"
            : loadedCalm.compactLegend || window.innerWidth < 640,
        "pane-1": savedLegend1 !== null ? savedLegend1 === "1" : true,
      });
    } catch {
      /* ignore */
    }
    setTradeOverlayConfig(loadTradeOverlayPrefs());
    setChartAppearance(loadChartAppearancePrefs());
  }, []);

  const effectiveLayoutMode = resolveEffectiveLayoutMode(
    chartLayoutPrefs.mode,
    isCompactMobileChart,
  );
  const isSplit = effectiveLayoutMode !== "single";
  const resolvedActivePaneId: ChartPaneId = isSplit ? activePaneId : "pane-0";
  const resolvedSettingsPaneId: ChartPaneId = isSplit ? settingsPaneId : "pane-0";

  // Keep pane-0 mounted across single <-> split transitions (zero SSE/WebGL churn)
  // while deterministically applying 50/50 (or user's saved splitRatio) whenever split opens.
  const splitGroupRef = useGroupRef();
  const isSplitRef = useRef(isSplit);
  isSplitRef.current = isSplit;
  const splitRatioRef = useRef(chartLayoutPrefs.splitRatio);
  splitRatioRef.current = chartLayoutPrefs.splitRatio;
  const effectiveLayoutModeRef = useRef(effectiveLayoutMode);
  effectiveLayoutModeRef.current = effectiveLayoutMode;
  const isApplyingSplitLayoutRef = useRef(false);
  const prevLayoutModeRef = useRef<ChartLayoutMode | null>(null);
  const [splitEnterPhase, setSplitEnterPhase] = useState<"vertical" | "horizontal" | null>(null);
  const enteringSplitNow: "vertical" | "horizontal" | null =
    prevLayoutModeRef.current !== null &&
    prevLayoutModeRef.current !== effectiveLayoutMode &&
    effectiveLayoutMode !== "single"
      ? effectiveLayoutMode === "split-vertical"
        ? "vertical"
        : "horizontal"
      : null;
  const activeSplitEnter = splitEnterPhase ?? enteringSplitNow;

  useEffect(() => {
    const prev = prevLayoutModeRef.current;
    prevLayoutModeRef.current = effectiveLayoutMode;
    if (prev === null || prev === effectiveLayoutMode) return;
    if (effectiveLayoutMode === "single") {
      setSplitEnterPhase(null);
      return;
    }
    const reduced =
      typeof window !== "undefined" &&
      Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
    if (reduced) {
      setSplitEnterPhase(null);
      return;
    }

    setSplitEnterPhase(
      effectiveLayoutMode === "split-vertical" ? "vertical" : "horizontal",
    );
    const timer = window.setTimeout(() => setSplitEnterPhase(null), 320);
    return () => window.clearTimeout(timer);
  }, [effectiveLayoutMode]);

  const getGlideScaleForPane = useCallback((paneId: ChartPaneId): number => {
    if (!isSplitRef.current || effectiveLayoutModeRef.current !== "split-vertical") {
      return 1;
    }
    const liveLayout = splitGroupRef.current?.getLayout();
    const p0 = liveLayout?.["pane-0"];
    const p1 = liveLayout?.["pane-1"];
    if (typeof p0 === "number" && typeof p1 === "number" && p0 + p1 > 0) {
      return paneId === "pane-0" ? p0 / (p0 + p1) : p1 / (p0 + p1);
    }
    const ratio = splitRatioRef.current;
    return paneId === "pane-0" ? ratio / 100 : (100 - ratio) / 100;
  }, []);
  const getPane0GlideScale = useCallback(() => getGlideScaleForPane("pane-0"), [getGlideScaleForPane]);
  const getPane1GlideScale = useCallback(() => getGlideScaleForPane("pane-1"), [getGlideScaleForPane]);

  useEffect(() => {
    if (!isSplit) {
      isApplyingSplitLayoutRef.current = true;
      const raf = window.requestAnimationFrame(() => {
        splitGroupRef.current?.setLayout({ "pane-0": 100 });
        window.requestAnimationFrame(() => {
          isApplyingSplitLayoutRef.current = false;
        });
      });
      return () => window.cancelAnimationFrame(raf);
    }

    const ratio = splitRatioRef.current;
    isApplyingSplitLayoutRef.current = true;
    const raf = window.requestAnimationFrame(() => {
      splitGroupRef.current?.setLayout({
        "pane-0": ratio,
        "pane-1": 100 - ratio,
      });
      window.requestAnimationFrame(() => {
        isApplyingSplitLayoutRef.current = false;
      });
    });
    return () => window.cancelAnimationFrame(raf);
  }, [isSplit, effectiveLayoutMode]);

  const navigatePrimary = useCallback(
    (nextSymbol: string, nextTf: string, options?: { replace?: boolean }) => {
      navigate({
        to: ".",
        replace: options?.replace,
        search: (prev: Record<string, unknown>) => {
          const next: Record<string, unknown> = {
            ...prev,
            symbol: nextSymbol.toUpperCase(),
            tf: nextTf.toLowerCase(),
          };
          delete next.timeframe;
          return next;
        },
      });
    },
    [navigate],
  );

  useEffect(() => {
    if (!isSplit) return;
    if (!hasInitializedSecondaryRef.current) {
      hasInitializedSecondaryRef.current = true;
      setSecondarySymbol(symbol);
      if (chartLayoutPrefs.sync.interval) {
        setSecondaryTimeframe(timeframe);
      } else {
        setSecondaryTimeframe(DEFAULT_SPLIT_SECONDARY_TIMEFRAME);
        if (!hasExplicitTimeframeParam && timeframe !== DEFAULT_SPLIT_PRIMARY_TIMEFRAME) {
          navigatePrimary(symbol, DEFAULT_SPLIT_PRIMARY_TIMEFRAME, { replace: true });
        }
      }
    }
  }, [
    isSplit,
    symbol,
    timeframe,
    hasExplicitTimeframeParam,
    chartLayoutPrefs.sync.interval,
    navigatePrimary,
  ]);

  const handleLayoutModeChange = useCallback(
    (nextMode: ChartLayoutMode) => {
      const isFirstInit = nextMode !== "single" && !hasInitializedSecondaryRef.current;
      const openingFromSingle = nextMode !== "single" && effectiveLayoutMode === "single";
      if (isFirstInit) {
        hasInitializedSecondaryRef.current = true;
        setSecondarySymbol(symbol);
      }
      if (isFirstInit || openingFromSingle) {
        if (chartLayoutPrefs.sync.interval) {
          setSecondaryTimeframe(timeframe);
        } else {
          setSecondaryTimeframe(DEFAULT_SPLIT_SECONDARY_TIMEFRAME);
          if (timeframe !== DEFAULT_SPLIT_PRIMARY_TIMEFRAME) {
            navigatePrimary(symbol, DEFAULT_SPLIT_PRIMARY_TIMEFRAME);
          }
        }
      }
      if (nextMode === "single") {
        setActivePaneId("pane-0");
        setSettingsPaneId("pane-0");
      }
      setChartLayoutPrefs((prev) => {
        const next: ChartLayoutPrefs = { ...prev, mode: nextMode };
        saveChartLayoutPrefs(next);
        return next;
      });
    },
    [symbol, timeframe, effectiveLayoutMode, chartLayoutPrefs.sync.interval, navigatePrimary],
  );

  const handleLayoutSyncChange = useCallback(
    (key: keyof ChartLayoutSync, checked: boolean) => {
      setChartLayoutPrefs((prev) => {
        const next: ChartLayoutPrefs = {
          ...prev,
          sync: { ...prev.sync, [key]: checked },
        };
        saveChartLayoutPrefs(next);
        return next;
      });
      if (checked && isSplit) {
        if (key === "symbol") {
          if (resolvedActivePaneId === "pane-0") {
            setSecondarySymbol(symbol);
          } else {
            navigatePrimary(secondarySymbol, timeframe);
          }
        } else if (key === "interval") {
          if (resolvedActivePaneId === "pane-0") {
            setSecondaryTimeframe(timeframe);
          } else {
            navigatePrimary(symbol, secondaryTimeframe);
          }
        }
      }
    },
    [isSplit, resolvedActivePaneId, symbol, timeframe, secondarySymbol, secondaryTimeframe, navigatePrimary],
  );

  const handleSplitLayoutChanged = useCallback((layout: Layout) => {
    if (!isSplitRef.current || isApplyingSplitLayoutRef.current) return;
    const ratio = layout["pane-0"];
    const second = layout["pane-1"];
    if (typeof ratio !== "number" || typeof second !== "number" || !Number.isFinite(ratio)) return;
    setChartLayoutPrefs((prev) => {
      if (Math.abs(prev.splitRatio - ratio) < 0.5) return prev;
      const next: ChartLayoutPrefs = { ...prev, splitRatio: ratio };
      saveChartLayoutPrefs(next);
      return next;
    });
  }, []);

  const handlePrimarySymbolChange = useCallback(
    (newSymbol: string) => {
      const upper = newSymbol.toUpperCase();
      navigatePrimary(upper, timeframe);
      if (isSplit && chartLayoutPrefs.sync.symbol) {
        setSecondarySymbol(upper);
      }
    },
    [navigatePrimary, timeframe, isSplit, chartLayoutPrefs.sync.symbol],
  );

  const handlePrimaryTimeframeChange = useCallback(
    (newTf: string) => {
      const cleanTf = newTf.toLowerCase();
      navigatePrimary(symbol, cleanTf);
      if (isSplit && chartLayoutPrefs.sync.interval) {
        setSecondaryTimeframe(cleanTf);
      }
    },
    [navigatePrimary, symbol, isSplit, chartLayoutPrefs.sync.interval],
  );

  const handleSecondarySymbolChange = useCallback(
    (newSymbol: string) => {
      const upper = newSymbol.toUpperCase();
      setSecondarySymbol(upper);
      if (isSplit && chartLayoutPrefs.sync.symbol) {
        navigatePrimary(upper, timeframe);
      }
    },
    [isSplit, chartLayoutPrefs.sync.symbol, navigatePrimary, timeframe],
  );

  const handleSecondaryTimeframeChange = useCallback(
    (newTf: string) => {
      const cleanTf = newTf.toLowerCase();
      setSecondaryTimeframe(cleanTf);
      if (isSplit && chartLayoutPrefs.sync.interval) {
        navigatePrimary(symbol, cleanTf);
      }
    },
    [isSplit, chartLayoutPrefs.sync.interval, navigatePrimary, symbol],
  );

  // Per-pane indicator updaters
  const makeIndicatorsHandler = useCallback(
    (pane: ChartPaneId) => (next: IndicatorVisibility) => {
      setIndicatorsByPane((prev) => {
        const old = prev[pane];
        if (pane === "pane-0") saveIndicatorPrefs(next);
        else saveIndicatorPrefsForKey(PANE_1_IND_KEY, next);
        setMutedByPane((prevMuted) => {
          const curMuted = prevMuted[pane];
          let changed = false;
          const cleaned = { ...curMuted };
          for (const k of Object.keys(next) as Array<keyof IndicatorVisibility>) {
            if (next[k] && !old[k] && cleaned[k]) {
              delete cleaned[k];
              changed = true;
            }
          }
          if (!changed) return prevMuted;
          if (pane === "pane-0") saveIndicatorMuted(cleaned);
          else saveIndicatorMutedForKey(PANE_1_MUTED_KEY, cleaned);
          return { ...prevMuted, [pane]: cleaned };
        });
        return { ...prev, [pane]: next };
      });
    },
    [],
  );

  const handlePane0IndicatorsChange = useMemo(() => makeIndicatorsHandler("pane-0"), [makeIndicatorsHandler]);
  const handlePane1IndicatorsChange = useMemo(() => makeIndicatorsHandler("pane-1"), [makeIndicatorsHandler]);

  const makeParamsHandler = useCallback(
    (pane: ChartPaneId) => (next: IndicatorParams) => {
      setParamsByPane((prev) => ({ ...prev, [pane]: next }));
      if (pane === "pane-0") saveIndicatorParams(next);
      else saveIndicatorParamsForKey(PANE_1_PARAMS_KEY, next);
    },
    [],
  );
  const handlePane0ParamsChange = useMemo(() => makeParamsHandler("pane-0"), [makeParamsHandler]);
  const handlePane1ParamsChange = useMemo(() => makeParamsHandler("pane-1"), [makeParamsHandler]);

  const makeMutedHandler = useCallback(
    (pane: ChartPaneId) => (next: IndicatorMutedMap) => {
      setMutedByPane((prev) => ({ ...prev, [pane]: next }));
      if (pane === "pane-0") saveIndicatorMuted(next);
      else saveIndicatorMutedForKey(PANE_1_MUTED_KEY, next);
    },
    [],
  );
  const handlePane0MutedChange = useMemo(() => makeMutedHandler("pane-0"), [makeMutedHandler]);
  const handlePane1MutedChange = useMemo(() => makeMutedHandler("pane-1"), [makeMutedHandler]);

  const makeLegendCollapsedHandler = useCallback(
    (pane: ChartPaneId) => (collapsed: boolean) => {
      setLegendCollapsedByPane((prev) => ({ ...prev, [pane]: collapsed }));
      try {
        window.localStorage.setItem(
          scopedViewportStorageKey(pane === "pane-0" ? IND_LEGEND_COLLAPSED_KEY : PANE_1_LEGEND_KEY),
          collapsed ? "1" : "0",
        );
      } catch {
        /* ignore */
      }
    },
    [],
  );
  const handlePane0LegendCollapsedChange = useMemo(() => makeLegendCollapsedHandler("pane-0"), [makeLegendCollapsedHandler]);
  const handlePane1LegendCollapsedChange = useMemo(() => makeLegendCollapsedHandler("pane-1"), [makeLegendCollapsedHandler]);

  const handleCalmModeChange = useCallback((next: ChartCalmMode) => {
    setCalmMode(next);
    saveChartCalmMode(next);
  }, []);

  const effectiveIndicators0 = useMemo(
    () => applyMutedVisibility(indicatorsByPane["pane-0"], mutedByPane["pane-0"]),
    [indicatorsByPane, mutedByPane],
  );
  const effectiveIndicators1 = useMemo(
    () => applyMutedVisibility(indicatorsByPane["pane-1"], mutedByPane["pane-1"]),
    [indicatorsByPane, mutedByPane],
  );
  const activeCount0 = useMemo(
    () => ACTIVE_INDICATOR_KEYS.filter((k) => Boolean(indicatorsByPane["pane-0"][k])).length,
    [indicatorsByPane],
  );
  const activeCount1 = useMemo(
    () => ACTIVE_INDICATOR_KEYS.filter((k) => Boolean(indicatorsByPane["pane-1"][k])).length,
    [indicatorsByPane],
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
  const handleSeriesStyleChange = useCallback((seriesStyle: SeriesStyle) => {
    setChartAppearance((prev) => {
      const next = { ...prev, seriesStyle };
      saveChartAppearancePrefs(next);
      return next;
    });
  }, []);

  const handleShowMarketBreaksChange = useCallback((showMarketBreaks: boolean) => {
    setChartAppearance((prev) => {
      const next = { ...prev, showMarketBreaks };
      saveChartAppearancePrefs(next);
      return next;
    });
  }, []);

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

  const handleOpenPositionsTabSetting = useCallback(() => {
    setActiveBottomTab("positions");
  }, []);

  const openSettingsFor = useCallback(
    (pane: ChartPaneId, tab: "feed" | "indicators" | "overlays" | "appearance") => {
      setSettingsPaneId(pane);
      setActivePaneId(pane);
      setChartSettingsTab(tab);
      setChartSettingsOpen(true);
    },
    [],
  );

  const handleOpenOverlaySettings = useCallback(() => {
    setSettingsPaneId(resolvedActivePaneId);
    setChartSettingsTab("overlays");
    setChartSettingsOpen(true);
  }, [resolvedActivePaneId]);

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
    syncMeasuredDefaultDockPx,
  } = useTerminalLayout({
    deskFullscreen,
    chartSettingsOpen,
    onOpenPositionsTab: handleOpenPositionsTabSetting,
  });

  const demo=useDemo();
  const [savedSource, setDataSource] = useState<ForexDataSource>(
    DEFAULT_FOREX_DATA_SOURCE,
  );
  const dataSource=demo ? "gate" : savedSource;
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
    if(demo) return;
    setDataSource(nextSource);
    const current = loadLabSettings();
    saveLabSettings({ ...current, dataSource: nextSource });
    void persistDataSourceToServer(nextSource);
  }, [demo]);

  const [activePriceReport, setActivePriceReport] = useState<PanePriceReport>({
    symbol,
    chartLastPrice: null,
    liveCandle: null,
    candles: [],
    decimals: 2,
    isLiveConnected: false,
  });
  const [filteredNewsEvents, setFilteredNewsEvents] = useState(EMPTY_NEWS_EVENTS);

  const activeSymbol = resolvedActivePaneId === "pane-1" ? secondarySymbol : symbol;
  const settingsSymbol = resolvedSettingsPaneId === "pane-1" ? secondarySymbol : symbol;
  const settingsTimeframe = resolvedSettingsPaneId === "pane-1" ? secondaryTimeframe : timeframe;

  // Lifted once for both panes: 0 duplicate MT5, Propr, or Economic Calendar requests
  const {
    calendarData,
    autoRefreshSec,
    setAutoRefreshSec,
    proprData,
    refetchPropr,
    isTrackingPropr,
    proprMergedMarks,
    positions,
    pendingOrders,
    history,
    account,
    mt5LivePrice,
    chartLastPrice,
    brokerDeltaStr,
    serverOffsetHours,
  } = useTerminalProprStream({
    symbol: activeSymbol,
    dataSource,
    trackingAccount,
    activeBottomTab,
    onActiveBottomTabChange: setActiveBottomTab,
    candles: activePriceReport.candles,
    liveCandle: activePriceReport.liveCandle,
  });

  useEffect(() => {
    return () => {
      publishDataQualitySnapshot(null);
    };
  }, []);

  const openOrdersCount = demo
    ? demo.view.orders.length
    : isTrackingPropr
      ? (proprData?.openOrders?.length ?? 0)
      : 0;
  const hasAnyOpenTrades = positions.length > 0 || openOrdersCount > 0;
  const activeLockedTradeCount =
    activeBottomTab === "orders"
      ? openOrdersCount
      : activeBottomTab === "positions"
        ? positions.length
        : 0;
  const isDockHeightLocked = !isChartMaximized && activeLockedTradeCount > 0;

  useEffect(() => {
    const fitsWithoutScroll =
      syncDockHeightLock(isDockHeightLocked, dockLockedContentPx, {
        preserveHeightOnUnlock: activeBottomTab !== "positions" || hasAnyOpenTrades,
        useCachedLockHeight: activeBottomTab === "orders" && (positions.length > 0 || openOrdersCount > 0),
      }) &&
      activeLockedTradeCount <= 1;
    setDockInnerScrollDisabled(fitsWithoutScroll);
  }, [
    activeBottomTab,
    activeLockedTradeCount,
    dockLockedContentPx,
    hasAnyOpenTrades,
    isDockHeightLocked,
    openOrdersCount,
    positions.length,
    syncDockHeightLock,
  ]);

  const layoutControlSlot = useMemo(
    () => (
      <ChartLayoutPopover
        prefs={chartLayoutPrefs}
        onModeChange={handleLayoutModeChange}
        onSyncChange={handleLayoutSyncChange}
        isCompactMobile={isCompactMobileChart}
        isVi={isVi}
      />
    ),
    [chartLayoutPrefs, handleLayoutModeChange, handleLayoutSyncChange, isCompactMobileChart, isVi],
  );

  const sameSplitSymbol =
    symbol.trim().toUpperCase() === secondarySymbol.trim().toUpperCase();

  const sharedPaneProps = {
    isSplit,
    dataSource,
    locale: (isVi ? "vi" : "en") as "vi" | "en",
    isVi,
    isCompactMobileChart,
    calmMode,
    onCalmModeChange: handleCalmModeChange,
    tradeOverlayConfig,
    chartAppearance,
    onShowMarketBreaksChange: handleShowMarketBreaksChange,
    activeSeriesStyle,
    onSeriesStyleChange: handleSeriesStyleChange,
    resolvedAuroraTheme,
    chartVisibleBars,
    chartExtraRightBars,
    syncCrosshair: chartLayoutPrefs.sync.crosshair,
    syncTime: chartLayoutPrefs.sync.time,
    syncDateRange: chartLayoutPrefs.sync.dateRange,
    syncDrawings: chartLayoutPrefs.sync.drawings,
    calendarData,
    positions,
    pendingOrders,
    history,
    isTrackingPropr,
    serverOffsetHours,
    mt5LivePrice,
    brokerDeltaStr,
    autoRefreshSec,
    isPositionHudExpanded,
    onTogglePositionHud: handleTogglePositionHud,
    onOpenPositionsTab: handleOpenPositionsTab,
    onOpenCommandPalette: handleOpenCommandPalette,
    isChartFullscreen,
    fullscreenPhase,
    onToggleChartFullscreen: toggleChartFullscreen,
    onActivePriceReport: setActivePriceReport,
    onCalendarEventsChange: setFilteredNewsEvents,
  };

  const splitDefaultLayout: Layout | undefined = useMemo(
    () =>
      isSplit
        ? {
            "pane-0": chartLayoutPrefs.splitRatio,
            "pane-1": 100 - chartLayoutPrefs.splitRatio,
          }
        : undefined,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [isSplit],
  );

  const seamlessSplitHeader =
    isSplit && !isCompactMobileChart && effectiveLayoutMode === "split-vertical";
  const splitTargetPaneId: ChartPaneId = resolvedActivePaneId;
  const splitTargetSymbol = splitTargetPaneId === "pane-0" ? symbol : secondarySymbol;
  const splitTargetTimeframe = splitTargetPaneId === "pane-0" ? timeframe : secondaryTimeframe;
  const splitTargetIndicators = indicatorsByPane[splitTargetPaneId];
  const splitTargetMuted = mutedByPane[splitTargetPaneId];
  const splitTargetParams = paramsByPane[splitTargetPaneId];
  const splitTargetActiveCount = splitTargetPaneId === "pane-0" ? activeCount0 : activeCount1;

  return (
    <div
      className={cn(
        "bg-transparent h-full w-full overflow-hidden flex flex-col",
        className,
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
              data-layout-mode={effectiveLayoutMode}
              className={cn(
                "@container/chart relative flex flex-col min-h-0 bg-card",
                fullscreenPhase === "inline"
                  ? "h-full w-full rounded-xl overflow-hidden border border-border-strong/75 dark:border-white/[0.11] shadow-[inset_0_1px_0_rgb(255_255_255/0.55)] dark:shadow-[inset_0_1px_0_rgb(255_255_255/0.09)]"
                  : fullscreenPhase === "fullscreen"
                    ? "fixed inset-0 z-[45] overflow-hidden rounded-none border-0 shadow-none pt-[env(safe-area-inset-top,0px)] pb-[env(safe-area-inset-bottom,0px)] pl-[env(safe-area-inset-left,0px)] pr-[env(safe-area-inset-right,0px)]"
                    : "fixed z-[45] overflow-hidden [contain:layout_style_paint] ring-1 ring-inset ring-border/80 shadow-2xl pointer-events-none pt-[env(safe-area-inset-top,0px)] pb-[env(safe-area-inset-bottom,0px)] pl-[env(safe-area-inset-left,0px)] pr-[env(safe-area-inset-right,0px)]",
              )}
            >
              {seamlessSplitHeader ? (
                <SplitChartHeaderIslands
                  isVi={isVi}
                  chartTheme={resolvedAuroraTheme.isDark ? "dark" : "light"}
                  chartBackground={resolvedAuroraTheme.background}
                  focusedPaneId={splitTargetPaneId}
                  symbol={splitTargetSymbol}
                  timeframe={splitTargetTimeframe}
                  leftTimeframe={timeframe}
                  rightTimeframe={secondaryTimeframe}
                  onFocusPane={setActivePaneId}
                  dataSource={dataSource}
                  onSelectSymbol={
                    splitTargetPaneId === "pane-0"
                      ? handlePrimarySymbolChange
                      : handleSecondarySymbolChange
                  }
                  onSelectTimeframe={
                    splitTargetPaneId === "pane-0"
                      ? handlePrimaryTimeframeChange
                      : handleSecondaryTimeframeChange
                  }
                  onOpenCommandPalette={handleOpenCommandPalette}
                  seriesStyle={activeSeriesStyle}
                  onSeriesStyleChange={handleSeriesStyleChange}
                  indicators={splitTargetIndicators}
                  onIndicatorsChange={
                    splitTargetPaneId === "pane-0"
                      ? handlePane0IndicatorsChange
                      : handlePane1IndicatorsChange
                  }
                  showMarketBreaks={chartAppearance.showMarketBreaks !== false}
                  onShowMarketBreaksChange={handleShowMarketBreaksChange}
                  muted={splitTargetMuted}
                  onMutedChange={
                    splitTargetPaneId === "pane-0"
                      ? handlePane0MutedChange
                      : handlePane1MutedChange
                  }
                  params={splitTargetParams}
                  activeIndicatorCount={splitTargetActiveCount}
                  calmMode={calmMode}
                  onCalmModeChange={handleCalmModeChange}
                  onOpenIndicatorSettings={() => openSettingsFor(splitTargetPaneId, "indicators")}
                  onOpenFeedSettings={() => openSettingsFor(splitTargetPaneId, "feed")}
                  layoutControlSlot={layoutControlSlot}
                  isFullscreen={isChartFullscreen}
                  onToggleFullscreen={toggleChartFullscreen}
                  brokerDeltaStr={brokerDeltaStr}
                  autoRefreshSec={autoRefreshSec}
                  actions={paneActionsById[splitTargetPaneId]}
                />
              ) : null}
              <ResizablePanelGroup
                groupRef={splitGroupRef}
                orientation={effectiveLayoutMode === "split-vertical" ? "horizontal" : "vertical"}
                id="desk-chart-split-group"
                className="h-full w-full"
                defaultLayout={splitDefaultLayout}
                onLayoutChanged={handleSplitLayoutChanged}
              >
                <ResizablePanel
                  id="pane-0"
                  defaultSize={isSplit ? `${chartLayoutPrefs.splitRatio}%` : "100%"}
                  minSize="25%"
                >
                  <div
                    className={cn(
                      "flex flex-col min-h-0 min-w-0 h-full w-full",
                      activeSplitEnter === "vertical" &&
                        "animate-[charterm-split-settle-left_280ms_cubic-bezier(0.22,1,0.36,1)_both] motion-reduce:animate-none",
                      activeSplitEnter === "horizontal" &&
                        "animate-[charterm-split-settle-top_280ms_cubic-bezier(0.22,1,0.36,1)_both] motion-reduce:animate-none",
                    )}
                  >
                    <TerminalChartPane
                      {...sharedPaneProps}
                      paneId="pane-0"
                      isActive={!isSplit || resolvedActivePaneId === "pane-0"}
                      layoutGlideScale={getPane0GlideScale}
                      seamlessSplitHeader={seamlessSplitHeader}
                      sameSplitSymbol={sameSplitSymbol}
                      onRegisterPaneActions={handleRegisterPaneActions}
                      onActivate={() => setActivePaneId("pane-0")}
                      symbol={symbol}
                      timeframe={timeframe}
                      onSymbolChange={handlePrimarySymbolChange}
                      onTimeframeChange={handlePrimaryTimeframeChange}
                      indicators={indicatorsByPane["pane-0"]}
                      effectiveIndicators={effectiveIndicators0}
                      indicatorParams={paramsByPane["pane-0"]}
                      mutedIndicators={mutedByPane["pane-0"]}
                      activeIndicatorCount={activeCount0}
                      indicatorLegendCollapsed={legendCollapsedByPane["pane-0"]}
                      onIndicatorsChange={handlePane0IndicatorsChange}
                      onIndicatorParamsChange={handlePane0ParamsChange}
                      onMutedIndicatorsChange={handlePane0MutedChange}
                      onIndicatorLegendCollapsedChange={handlePane0LegendCollapsedChange}
                      onOpenIndicatorSettings={() => openSettingsFor("pane-0", "indicators")}
                      onOpenAppearanceSettings={() => openSettingsFor("pane-0", "appearance")}
                      onOpenFeedSettings={() => openSettingsFor("pane-0", "feed")}
                      layoutControlSlot={layoutControlSlot}
                    />
                  </div>
                </ResizablePanel>

                {isSplit ? (
                  <>
                    <ResizableHandle
                      className={cn(
                        effectiveLayoutMode === "split-vertical"
                          ? "w-px aria-[orientation=vertical]:w-px after:absolute after:inset-y-0 after:-left-[3px] after:w-[7px]"
                          : "h-px aria-[orientation=horizontal]:h-px after:absolute after:inset-x-0 after:-top-[3px] after:h-[7px]",
                        "relative z-[15] bg-border/80 dark:bg-white/[0.10] before:hidden hover:bg-primary/80 data-[resize-handle-active]:bg-primary transition-colors",
                        activeSplitEnter &&
                          "animate-[charterm-cockpit-reveal_260ms_cubic-bezier(0.22,1,0.36,1)_both] motion-reduce:animate-none",
                      )}
                    />

                    <ResizablePanel
                      id="pane-1"
                      defaultSize={`${100 - chartLayoutPrefs.splitRatio}%`}
                      minSize="25%"
                    >
                      <div
                        className={cn(
                          "flex flex-col min-h-0 min-w-0 h-full w-full",
                          activeSplitEnter === "vertical" &&
                            "animate-[charterm-split-enter-right_280ms_cubic-bezier(0.22,1,0.36,1)_both] motion-reduce:animate-none",
                          activeSplitEnter === "horizontal" &&
                            "animate-[charterm-split-enter-bottom_280ms_cubic-bezier(0.22,1,0.36,1)_both] motion-reduce:animate-none",
                        )}
                      >
                        <TerminalChartPane
                          {...sharedPaneProps}
                          paneId="pane-1"
                          isActive={resolvedActivePaneId === "pane-1"}
                          layoutGlideScale={getPane1GlideScale}
                          seamlessSplitHeader={seamlessSplitHeader}
                          sameSplitSymbol={sameSplitSymbol}
                          onRegisterPaneActions={handleRegisterPaneActions}
                          onActivate={() => setActivePaneId("pane-1")}
                          symbol={secondarySymbol}
                          timeframe={secondaryTimeframe}
                          onSymbolChange={handleSecondarySymbolChange}
                          onTimeframeChange={handleSecondaryTimeframeChange}
                          indicators={indicatorsByPane["pane-1"]}
                          effectiveIndicators={effectiveIndicators1}
                          indicatorParams={paramsByPane["pane-1"]}
                          mutedIndicators={mutedByPane["pane-1"]}
                          activeIndicatorCount={activeCount1}
                          indicatorLegendCollapsed={legendCollapsedByPane["pane-1"]}
                          onIndicatorsChange={handlePane1IndicatorsChange}
                          onIndicatorParamsChange={handlePane1ParamsChange}
                          onMutedIndicatorsChange={handlePane1MutedChange}
                          onIndicatorLegendCollapsedChange={handlePane1LegendCollapsedChange}
                          onOpenIndicatorSettings={() => openSettingsFor("pane-1", "indicators")}
                          onOpenAppearanceSettings={() => openSettingsFor("pane-1", "appearance")}
                          onOpenFeedSettings={() => openSettingsFor("pane-1", "feed")}
                        />
                      </div>
                    </ResizablePanel>
                  </>
                ) : null}
              </ResizablePanelGroup>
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
              symbol={activeSymbol}
              locale={locale}
              positions={positions}
              proprPositions={isTrackingPropr ? (proprData?.openPositions ?? []) : undefined}
              openOrders={demo ? demo.view.orders : isTrackingPropr ? (proprData?.openOrders ?? []) : undefined}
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
              onSelectSymbol={
                resolvedActivePaneId === "pane-1"
                  ? handleSecondarySymbolChange
                  : handlePrimarySymbolChange
              }
              isHeightLocked={isDockHeightLocked}
              disableInnerScroll={dockInnerScrollDisabled}
              onLockedContentHeightChange={setDockLockedContentPx}
              onMeasuredDefaultHeightChange={syncMeasuredDefaultDockPx}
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
        isLiveConnected={activePriceReport.isLiveConnected}
        symbol={settingsSymbol}
        chartLastPrice={chartLastPrice ?? activePriceReport.chartLastPrice}
        mt5LivePrice={mt5LivePrice}
        brokerDeltaStr={brokerDeltaStr}
        autoRefreshSec={autoRefreshSec}
        onAutoRefreshSecChange={setAutoRefreshSec}
        indicators={indicatorsByPane[resolvedSettingsPaneId]}
        onIndicatorsChange={
          resolvedSettingsPaneId === "pane-1"
            ? handlePane1IndicatorsChange
            : handlePane0IndicatorsChange
        }
        indicatorParams={paramsByPane[resolvedSettingsPaneId]}
        onIndicatorParamsChange={
          resolvedSettingsPaneId === "pane-1"
            ? handlePane1ParamsChange
            : handlePane0ParamsChange
        }
        mutedIndicators={mutedByPane[resolvedSettingsPaneId]}
        onMutedIndicatorsChange={
          resolvedSettingsPaneId === "pane-1"
            ? handlePane1MutedChange
            : handlePane0MutedChange
        }
        timeframe={settingsTimeframe}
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
