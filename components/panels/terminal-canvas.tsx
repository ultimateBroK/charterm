"use client";

import { useDemo } from "@/lib/gate/use-demo";
import { deskToast } from "@/lib/ui/toaster";
import { useExness } from "@/lib/exness/use-exness";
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
import { secondarySplitViewportForWidth } from "@/lib/desk/chart-viewport";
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
  DEFAULT_LAB_SETTINGS,
  DEFAULT_TRACKING_ACCOUNT,
  loadLabSettings,
  normalizeColorPalette,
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
  MOBILE_DOCK_CHROME_PX,
  MOBILE_DOCK_GRIP_PX,
  resolveDefaultSingleOrderDockPx,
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
  const calmModeRef = useRef<ChartCalmMode>(DEFAULT_CALM_MODE);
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
    calmModeRef.current = loadedCalm;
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
    const prev = calmModeRef.current;
    calmModeRef.current = next;
    setCalmMode(next);
    saveChartCalmMode(next);
    if (next.compactLegend !== prev.compactLegend) {
      setLegendCollapsedByPane({ "pane-0": next.compactLegend, "pane-1": next.compactLegend });
      try {
        window.localStorage.setItem(
          scopedViewportStorageKey(IND_LEGEND_COLLAPSED_KEY),
          next.compactLegend ? "1" : "0",
        );
        window.localStorage.setItem(
          scopedViewportStorageKey(PANE_1_LEGEND_KEY),
          next.compactLegend ? "1" : "0",
        );
      } catch {
        /* ignore */
      }
    }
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
  const [fallbackColorPalette, setFallbackColorPalette] = useState(
    () => normalizeColorPalette(DEFAULT_LAB_SETTINGS.colorPalette),
  );

  useEffect(() => {
    if (deskContext) return;
    const loaded = loadLabSettings();
    setFallbackTextScale(normalizeUiTextScale(loaded.textScale));
    setFallbackColorPalette(normalizeColorPalette(loaded.colorPalette));
    const onSettingsChanged = (e: Event) => {
      const detail = (e as CustomEvent<LabSettings>).detail;
      if (detail) {
        setFallbackTextScale(normalizeUiTextScale(detail.textScale));
        setFallbackColorPalette(normalizeColorPalette(detail.colorPalette));
      }
    };
    window.addEventListener("charterm:settings-changed", onSettingsChanged);
    return () => window.removeEventListener("charterm:settings-changed", onSettingsChanged);
  }, [deskContext]);

  const activeTextScale = normalizeUiTextScale(
    deskContext ? deskContext.settings.textScale : fallbackTextScale,
  );
  const activeColorPalette = normalizeColorPalette(
    deskContext ? deskContext.settings.colorPalette : fallbackColorPalette,
  );

  const resolvedAuroraTheme = useMemo(
    () => resolveChartTheme(isDark, chartAppearance, activeTextScale, activeColorPalette),
    [isDark, chartAppearance, activeTextScale, activeColorPalette],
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
    viewportWidth,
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
    syncMeasuredDefaultDockPx,
    setDockHeightLocked,
  } = useTerminalLayout({
    deskFullscreen,
    chartSettingsOpen,
    onOpenPositionsTab: handleOpenPositionsTabSetting,
  });

  const demo=useDemo();
  const exness = useExness();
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
    if (demo || exness) return;
    const prevSource = dataSource;
    setDataSource(nextSource);
    const current = loadLabSettings();
    saveLabSettings({ ...current, dataSource: nextSource });
    void persistDataSourceToServer(nextSource).catch((err) => {
      setDataSource(prevSource);
      const latest = loadLabSettings();
      saveLabSettings({ ...latest, dataSource: prevSource });
      deskToast.error(
        err instanceof Error
          ? err.message
          : isVi
            ? "Không thể lưu nguồn giá lên server."
            : "Failed to persist price feed to server.",
      );
    });
  }, [demo, exness, dataSource, isVi]);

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

  const openOrdersCount = exness
    ? (exness.snapshot?.orders?.length ?? 0)
    : demo
      ? demo.view.orders.length
      : isTrackingPropr
        ? (proprData?.openOrders?.length ?? 0)
        : 0;
  const activeLockedTradeCount =
    activeBottomTab === "orders"
      ? openOrdersCount
      : activeBottomTab === "positions"
        ? positions.length
        : 0;
  const isDockHeightLocked = !isChartMaximized && activeLockedTradeCount > 0;
  const isHandleLocked = isCompactMobileChart ? false : isDockHeightLocked;

  useEffect(() => {
    setDockHeightLocked(isHandleLocked);
  }, [isHandleLocked, setDockHeightLocked]);
  const phoneGripH = MOBILE_DOCK_GRIP_PX;
  const effectiveCollapsedDockPx = isCompactMobileChart ? dockStrip + phoneGripH : dockStrip;
  const lastMeasuredPhoneContentPxRef = useRef<number | null>(null);
  const phoneSheetDragRef = useRef<{
    pointerId: number;
    startY: number;
    startH: number;
    lastY: number;
    lastT: number;
    velocityY: number;
    moved: boolean;
  } | null>(null);
  const phoneSnapRafRef = useRef<number | null>(null);
  const phoneUserSizedRef = useRef(false);
  const [phoneSheetDragging, setPhoneSheetDragging] = useState(false);

  useEffect(() => {
    return () => {
      if (phoneSnapRafRef.current !== null) {
        cancelAnimationFrame(phoneSnapRafRef.current);
      }
    };
  }, []);

  const snapPhoneDockHeight = useCallback(
    (targetPx: number, collapsed: boolean) => {
      const panel = bottomPanelRef.current;
      if (!panel) return;
      if (phoneSnapRafRef.current !== null) {
        cancelAnimationFrame(phoneSnapRafRef.current);
        phoneSnapRafRef.current = null;
      }
      const startPx = panel.getSize().inPixels;
      const endPx = Math.round(targetPx);
      const reduced =
        typeof window !== "undefined" &&
        Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);

      const finish = () => {
        if (collapsed) {
          panel.collapse();
          if (!panel.isCollapsed() && panel.getSize().asPercentage > 6) {
            panel.resize(`${dockStripRef.current + phoneGripH}px`);
          }
          isChartMaximizedRef.current = true;
          setIsChartMaximized(true);
        } else {
          if (panel.isCollapsed() || panel.getSize().asPercentage <= 6) {
            panel.expand();
          }
          panel.resize(`${endPx}px`);
          isChartMaximizedRef.current = false;
          setIsChartMaximized(false);
        }
      };

      if (reduced || Math.abs(endPx - startPx) <= 2) {
        finish();
        return;
      }

      if (!collapsed && (panel.isCollapsed() || panel.getSize().asPercentage <= 6)) {
        panel.expand();
      }
      const t0 = performance.now();
      const duration = 220;
      const step = (now: number) => {
        const p = Math.min(1, (now - t0) / duration);
        const eased = 1 - Math.pow(1 - p, 3);
        const cur = Math.round(startPx + (endPx - startPx) * eased);
        panel.resize(`${cur}px`);
        if (p < 1) {
          phoneSnapRafRef.current = requestAnimationFrame(step);
        } else {
          phoneSnapRafRef.current = null;
          finish();
        }
      };
      phoneSnapRafRef.current = requestAnimationFrame(step);
    },
    [bottomPanelRef, dockStripRef, isChartMaximizedRef, setIsChartMaximized],
  );

  const handleMeasuredDefaultDockPx = useCallback(
    (measuredPx: number) => {
      if (isCompactMobileChart) {
        lastMeasuredPhoneContentPxRef.current = measuredPx;
        if (phoneUserSizedRef.current) return;
      }
      syncMeasuredDefaultDockPx(measuredPx);
    },
    [isCompactMobileChart, syncMeasuredDefaultDockPx],
  );

  const handlePhoneGripPointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (!isCompactMobileChart || e.button > 0) return;
      const panel = bottomPanelRef.current;
      if (!panel) return;
      e.preventDefault();
      if (phoneSnapRafRef.current !== null) {
        cancelAnimationFrame(phoneSnapRafRef.current);
        phoneSnapRafRef.current = null;
      }
      e.currentTarget.setPointerCapture(e.pointerId);
      const now = performance.now();
      phoneSheetDragRef.current = {
        pointerId: e.pointerId,
        startY: e.clientY,
        startH: panel.getSize().inPixels,
        lastY: e.clientY,
        lastT: now,
        velocityY: 0,
        moved: false,
      };
      setPhoneSheetDragging(true);
    },
    [isCompactMobileChart, bottomPanelRef],
  );

  const handlePhoneGripPointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      const st = phoneSheetDragRef.current;
      if (!st || st.pointerId !== e.pointerId) return;
      const panel = bottomPanelRef.current;
      const groupEl = document.getElementById("desk-terminal-layout");
      if (!panel || !groupEl) return;
      const groupH = groupEl.getBoundingClientRect().height;
      const deltaY = st.startY - e.clientY;
      if (Math.abs(deltaY) > 4) st.moved = true;
      const now = performance.now();
      const dt = Math.max(1, now - st.lastT);
      st.velocityY = (st.lastY - e.clientY) / dt; // positive = flicking up
      st.lastY = e.clientY;
      st.lastT = now;

      const minPx = dockStripRef.current + phoneGripH;
      const maxPx = Math.max(minPx + 120, Math.floor(groupH * 0.72));
      const nextPx = Math.min(maxPx, Math.max(minPx, st.startH + deltaY));
      if (nextPx <= minPx + 4) {
        panel.collapse();
      } else {
        if (panel.isCollapsed()) panel.expand();
        panel.resize(`${Math.round(nextPx)}px`);
      }
    },
    [bottomPanelRef, dockStripRef],
  );

  const handlePhoneGripPointerUp = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      const st = phoneSheetDragRef.current;
      if (!st || st.pointerId !== e.pointerId) return;
      phoneSheetDragRef.current = null;
      setPhoneSheetDragging(false);
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }

      const panel = bottomPanelRef.current;
      const groupEl = document.getElementById("desk-terminal-layout");
      if (!panel || !groupEl) return;
      const groupH = groupEl.getBoundingClientRect().height;
      const curH = panel.getSize().inPixels;
      const collapsedPx = dockStripRef.current + phoneGripH;
      const contentPx =
        lastMeasuredPhoneContentPxRef.current ??
        resolveDefaultSingleOrderDockPx(true);
      const peekPx = Math.min(
        Math.max(Math.round(contentPx) + MOBILE_DOCK_CHROME_PX, collapsedPx + 140),
        Math.round(groupH * 0.56),
      );
      const expandedPx = Math.round(groupH * 0.68);

      // Quick tap cleanly toggles Collapsed <-> Peek; dragging uses velocity-aware 3-detent snap
      if (!st.moved) {
        phoneUserSizedRef.current = true;
        if (curH <= collapsedPx + 12) {
          snapPhoneDockHeight(peekPx, false);
        } else {
          snapPhoneDockHeight(collapsedPx, true);
        }
        return;
      }

      if (st.velocityY > 0.45) {
        phoneUserSizedRef.current = true;
        snapPhoneDockHeight(curH < peekPx - 24 ? peekPx : expandedPx, false);
        return;
      }
      if (st.velocityY < -0.45) {
        phoneUserSizedRef.current = true;
        if (curH > peekPx + 24) snapPhoneDockHeight(peekPx, false);
        else snapPhoneDockHeight(collapsedPx, true);
        return;
      }

      // Nearest detent snap
      const distCollapsed = Math.abs(curH - collapsedPx);
      const distPeek = Math.abs(curH - peekPx);
      const distExpanded = Math.abs(curH - expandedPx);
      phoneUserSizedRef.current = true;
      if (distCollapsed <= distPeek && distCollapsed <= distExpanded) {
        snapPhoneDockHeight(collapsedPx, true);
      } else if (distExpanded <= distPeek) {
        snapPhoneDockHeight(expandedPx, false);
      } else {
        snapPhoneDockHeight(peekPx, false);
      }
    },
    [bottomPanelRef, dockStripRef, snapPhoneDockHeight],
  );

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
    accountSourceLabel: exness
      ? "Exness"
      : demo
        ? "Gate Demo"
        : isTrackingPropr
          ? "Propr"
          : account?.broker?.trim() || "MT5",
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

  const isVerticalSplit = isSplit && effectiveLayoutMode === "split-vertical";
  const secondaryPaneViewport = useMemo(() => {
    if (!isVerticalSplit) {
      return { visibleBars: chartVisibleBars, extraRightBars: chartExtraRightBars };
    }
    return secondarySplitViewportForWidth(
      viewportWidth,
      chartLayoutPrefs.splitRatio,
      rightMarginPreset,
    );
  }, [
    isVerticalSplit,
    viewportWidth,
    chartLayoutPrefs.splitRatio,
    rightMarginPreset,
    chartVisibleBars,
    chartExtraRightBars,
  ]);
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
                  ? "h-full w-full rounded-2xl overflow-hidden border border-border-strong/85 dark:border-white/[0.16] shadow-none"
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
                          chartVisibleBars={secondaryPaneViewport.visibleBars}
                          chartExtraRightBars={secondaryPaneViewport.extraRightBars}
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
          disabled={isHandleLocked}
          className={cn(
            "aria-[orientation=horizontal]:h-1.5 bg-transparent hover:bg-transparent before:content-[''] before:h-[2px] before:w-10 before:rounded-full before:bg-border/75 before:transition-[background-color,width] duration-150",
            isCompactMobileChart && "hidden",
            isHandleLocked
              ? "cursor-default before:opacity-35 hover:before:bg-border/75"
              : "hover:before:bg-primary/80 data-[resize-handle-active]:before:bg-primary data-[resize-handle-active]:before:w-14",
          )}
        />

        <ResizablePanel
          id="bottom"
          defaultSize="19%"
          minSize={isHandleLocked ? "0%" : "12%"}
          collapsible={true}
          collapsedSize={`${effectiveCollapsedDockPx}px`}
          panelRef={bottomPanelRef}
          onResize={(size) => {
            if (isTogglingMaximizeRef.current) return;
            const collapsed = size.inPixels <= effectiveCollapsedDockPx + 6 || size.asPercentage <= 4;
            isChartMaximizedRef.current = collapsed;
            setIsChartMaximized(collapsed);
          }}
          className="flex flex-col min-h-0 bg-transparent overflow-hidden"
        >
          <div className="h-full w-full flex flex-col min-h-0 pb-1 sm:pb-0">
            {isCompactMobileChart && (
              <div
                role="separator"
                tabIndex={0}
                aria-orientation="horizontal"
                data-slot="mobile-dock-grip"
                aria-label={locale === "vi" ? "Chạm để đóng/mở dock, kéo để đổi chiều cao" : "Tap to toggle dock, drag to resize"}
                onPointerDown={handlePhoneGripPointerDown}
                onPointerMove={handlePhoneGripPointerMove}
                onPointerUp={handlePhoneGripPointerUp}
                onPointerCancel={handlePhoneGripPointerUp}
                onKeyDown={(e) => {
                  if (e.key !== "Enter" && e.key !== " ") return;
                  e.preventDefault();
                  toggleMaximizeChart();
                }}
                className="relative z-20 flex h-3.5 shrink-0 items-center justify-center touch-none select-none cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring after:absolute after:-top-3 after:bottom-0 after:inset-x-0 after:content-['']"
              >
                <span
                  className={cn(
                    "rounded-full transition-[background-color,width,transform] duration-150",
                    phoneSheetDragging
                      ? "h-1 w-14 bg-primary scale-y-110"
                      : "h-1 w-10 bg-border-strong/85 active:bg-primary active:w-14",
                  )}
                  aria-hidden="true"
                />
              </div>
            )}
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
              isHeightLocked={isCompactMobileChart ? false : isDockHeightLocked}
              onMeasuredDefaultHeightChange={handleMeasuredDefaultDockPx}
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
        dataSourceDisabled={Boolean(demo || exness)}
        decimals={activePriceReport.decimals}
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
        calmMode={calmMode}
        onCalmModeChange={handleCalmModeChange}
      />
    </div>
  );
}
