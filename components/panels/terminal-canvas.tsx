"use client";

import { useMemo, useState, useEffect, useLayoutEffect, useRef, useCallback } from "react";
import { useLocation, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "@/components/ui/resizable";
import { useGroupRef, usePanelRef, type Layout, type LayoutChangedMeta } from "react-resizable-panels";
import { TerminalBottomDock, type BottomDockTab } from "./terminal-canvas/terminal-bottom-dock";
import { useDeskFetch } from "@/hooks/use-desk-fetch";
import type {
  DeskSmcResponse,
  DeskCalendarResponse,
} from "@/lib/desk";
import type {
  Mt5Position,
  Mt5PendingOrder,
  Mt5AccountSummary,
  Mt5HistoryTrade,
} from "@/lib/mt5/types";
import { AuroraChart } from "@/components/charts/aurora-chart";
import type { ChartDrawingTool } from "@/components/charts/aurora/drawings";
import type { TimelineMark } from "@/lib/charts/types";
import { PerformanceHud } from "@/components/desk/mtf-hud";
import { OrbIndicatorHud } from "@/components/desk/orb/orb-indicator-hud";
import { FROSTED_POPOVER_SURFACE } from "@/components/panelui/frosted-surface";
import {
  DEFAULT_TRADE_OVERLAY_CONFIG,
  isMatchingSymbol,
  loadTradeOverlayPrefs,
  matchesNewsPriority,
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
import { ChartTemplateButton } from "@/components/desk/chart-template-button";
import { ChartIndicatorLegend } from "@/components/desk/chart-indicator-legend";
import { TimeframeBar } from "@/components/desk/timeframe-bar";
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
import { useTheme } from "@/components/theme-provider";
import {
  buildPlaybookChartOverlays,
  type PlaybookChartLayer,
} from "@/components/desk/playbook/playbook-chart-overlays";
import { usePlaybookSignal } from "@/components/desk/playbook/use-playbook-signal";
import { useI18n } from "@/lib/i18n";
import { formatDateTimeSeparated } from "@/lib/time/display";
import { formatTradeVolume, summarizeVenueVolume } from "@/lib/propr/volume-unit";
import {
  DEFAULT_TRACKING_ACCOUNT,
  LAB_SETTINGS_KEY,
  loadLabSettings,
  persistDataSourceToServer,
  sanitizeTrackingAccountPreference,
  saveLabSettings,
  type LabSettings,
  type TrackingAccountPreference,
} from "@/lib/lab-settings";
import { getMigratedLocalStorageItem } from "@/lib/common/storage";
import { useMt5AutoRefresh } from "@/lib/mt5/use-mt5-auto-refresh";
import { DEFAULT_FOREX_DATA_SOURCE, isForexDataSource, type ForexDataSource } from "@/lib/forex/data-source";
import { adaptProprSnapshotToMt5 } from "@/lib/propr/mt5-adapter";
import { subscribeProprStream } from "@/lib/propr/stream-client";
import {
  applyProprMutationToSnapshot,
  PROPR_ORDERS_CHANGED_EVENT,
  type ProprOrdersMutationDetail,
} from "@/lib/propr/optimistic-sync";
import type { ProprPortfolioSnapshot, ProprWsEvent } from "@/lib/propr/types";
import {
  BookOpenCheckIcon,
  ExternalLinkIcon,
  HistoryIcon,
  SlidersHorizontalIcon,
  MoonIcon,
  EllipsisIcon,
  PenToolIcon,
  RulerIcon,
  ShieldAlertIcon,
  XIcon,
} from "lucide-react";
import { CollapsibleContent, ToggleChevron } from "@/components/panelui/collapsible-motion";
import { DeskChartFrame } from "@/components/charts/desk-chart-frame";
import { ChartMarketStatusBadge } from "@/components/charts/chart-market-status-badge";
import { DeskSymbolPicker } from "@/components/desk/desk-symbol-picker";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { FROSTED_DOCK_SURFACE } from "@/components/panelui/frosted-surface";
import { RollingNumber } from "@/components/panelui/rolling-number";
import { Toolbar } from "@/components/panelui/toolbar";
import { appToaster } from "@/lib/ui/toaster";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/panelui/popover";
import { cn } from "@/lib/utils";
import {
  chartPanelMinSize,
  DEFAULT_RIGHT_MARGIN_PRESET,
  dockStripPx,
  effectiveVisibleBarsForWidth,
  isPhoneLayoutViewport,
  loadRightMarginPreset,
  PHONE_CHROME_H,
  PHONE_CHROME_SIZE,
  rightMarginBarsForWidth,
  saveRightMarginPreset,
  type RightMarginPreset,
} from "@/lib/desk/chart-viewport";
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
import { notifyChartLayoutGlide, notifyChartLayoutGlideEnd } from "@/lib/terminal/layout-glide";
import { useDeskChartFullscreen } from "@/components/shell/desk-shell";

const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

type ChartFullscreenPhase = "inline" | "entering" | "fullscreen" | "exiting";

type BottomTab = BottomDockTab;

type TerminalCanvasProps = {
  symbol?: string;
  timeframe?: string;
  className?: string;
};

const EMPTY_PENDING_ORDERS: Mt5PendingOrder[] = [];

type Mt5AccountResponse = {
  account?: Mt5AccountSummary;
  positions?: Mt5Position[];
  pendingOrders?: Mt5PendingOrder[];
  history?: Mt5HistoryTrade[];
  connected?: boolean;
  source?: string;
  serverOffsetHours?: number;
};

const PANEL_IDS = ["chart", "bottom"];
const TERMINAL_LAYOUT_STORAGE_KEY = `react-resizable-panels:desk-terminal-layout:${PANEL_IDS.join(":")}`;
const DEFAULT_TERMINAL_LAYOUT: Layout = { chart: 68, bottom: 32 };
const CHART_PLAYBOOK_OVERLAY_KEY = "charterm:chart-playbook-overlay";
const CHART_PLAYBOOK_LAYER_KEY = "charterm:chart-playbook-overlay-layer";
const CHART_DRAWING_TOOLBAR_OPEN_KEY = "charterm:chart-drawing-toolbar-open";
const PLAYBOOK_LAYER_ORDER: PlaybookChartLayer[] = ["execution", "poi", "structure", "all"];

function isPlaybookChartLayer(v: unknown): v is PlaybookChartLayer {
  return v === "execution" || v === "poi" || v === "structure" || v === "all";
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

  const [chartSettingsOpen, setChartSettingsOpen] = useState(false);
  const [chartSettingsTab, setChartSettingsTab] = useState<
    "feed" | "indicators" | "overlays" | "appearance"
  >("feed");
  const [tradeOverlayConfig, setTradeOverlayConfig] = useState<TradeOverlayConfig>(DEFAULT_TRADE_OVERLAY_CONFIG);
  const [chartAppearance, setChartAppearance] = useState<ChartAppearanceConfig>(DEFAULT_CHART_APPEARANCE);

  const handleTradeOverlayConfigChange = useCallback((nextConfig: TradeOverlayConfig) => {
    setTradeOverlayConfig(nextConfig);
    saveTradeOverlayPrefs(nextConfig);
  }, []);

  const handleChartAppearanceChange = useCallback((next: ChartAppearanceConfig) => {
    setChartAppearance(next);
    saveChartAppearancePrefs(next);
  }, []);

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

  // P2 gate: SSR-safe layout persistence without hydration mismatch.
  // Always render DEFAULT_TERMINAL_LAYOUT ({ chart: 68, bottom: 32 }) on SSR & initial client hydration
  // so Panel always mounts with flex-basis: 0px & flex-shrink: 1, then restore saved layout in useEffect.
  const panelGroupRef = useGroupRef();
  const bottomPanelRef = usePanelRef();
  const [isChartMaximized, setIsChartMaximized] = useState(false);
  const isChartMaximizedRef = useRef(false);
  const isTogglingMaximizeRef = useRef(false);
  const toggleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const toggleCleanupRef = useRef<(() => void) | null>(null);
  const [dockStrip, setDockStrip] = useState(28);
  const [chartMin, setChartMin] = useState<"58%" | "40%">("40%");
  const [chartVisibleBars, setChartVisibleBars] = useState(140);
  const [rightMarginPreset, setRightMarginPreset] = useState<RightMarginPreset>(
    DEFAULT_RIGHT_MARGIN_PRESET,
  );
  const rightMarginPresetRef = useRef<RightMarginPreset>(DEFAULT_RIGHT_MARGIN_PRESET);
  const [chartExtraRightBars, setChartExtraRightBars] = useState(() =>
    rightMarginBarsForWidth(1440, DEFAULT_RIGHT_MARGIN_PRESET),
  );
  const dockStripRef = useRef(28);

  const handleRightMarginPresetChange = useCallback((nextPreset: RightMarginPreset) => {
    setRightMarginPreset(nextPreset);
    rightMarginPresetRef.current = nextPreset;
    saveRightMarginPreset(nextPreset);
    const width = typeof window !== "undefined" ? window.innerWidth : 1440;
    setChartVisibleBars(effectiveVisibleBarsForWidth(width, nextPreset));
    setChartExtraRightBars(rightMarginBarsForWidth(width, nextPreset));
  }, []);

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
    const savedPreset = loadRightMarginPreset();
    setRightMarginPreset(savedPreset);
    rightMarginPresetRef.current = savedPreset;

    const readViewport = () => {
      const width = window.innerWidth;
      const height = window.innerHeight;
      const coarse = window.matchMedia("(pointer: coarse)").matches;
      const phone = isPhoneLayoutViewport(width, height);
      const strip = dockStripPx(width, height, coarse);
      const preset = rightMarginPresetRef.current;
      dockStripRef.current = strip;
      setDockStrip(strip);
      setChartMin(chartPanelMinSize(width, height));
      setChartVisibleBars((prev) => {
        const next = effectiveVisibleBarsForWidth(width, preset);
        return prev === next ? prev : next;
      });
      setChartExtraRightBars((prev) => {
        const next = rightMarginBarsForWidth(width, preset);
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
            const initialCollapsed = parsed.bottom <= 8;
            isChartMaximizedRef.current = initialCollapsed;
            setIsChartMaximized(initialCollapsed);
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
        isChartMaximizedRef.current = true;
        setIsChartMaximized(true);
      } else {
        panelGroupRef.current?.setLayout(DEFAULT_TERMINAL_LAYOUT);
        isChartMaximizedRef.current = false;
        setIsChartMaximized(false);
      }
      window.dispatchEvent(new Event("resize"));
    };

    applySavedLayout();
    const widthQuery = window.matchMedia("(max-width: 767px)");
    const heightQuery = window.matchMedia("(max-height: 520px)");
    const coarseQuery = window.matchMedia("(pointer: coarse)");
    const onBars = () => {
      const preset = rightMarginPresetRef.current;
      setChartVisibleBars((prev) => {
        const next = effectiveVisibleBarsForWidth(window.innerWidth, preset);
        return prev === next ? prev : next;
      });
      setChartExtraRightBars((prev) => {
        const next = rightMarginBarsForWidth(window.innerWidth, preset);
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
    } catch { }
  }, []);

  const [isPositionHudExpanded, setIsPositionHudExpanded] = useState(false);

  const deskFullscreen = useDeskChartFullscreen();
  const [fullscreenPhase, setFullscreenPhase] = useState<ChartFullscreenPhase>("inline");
  const fullscreenPhaseRef = useRef<ChartFullscreenPhase>("inline");
  const isChartFullscreen = fullscreenPhase === "entering" || fullscreenPhase === "fullscreen";
  const chartSlotRef = useRef<HTMLDivElement>(null);
  const chartStageHostRef = useRef<HTMLDivElement>(null);
  const fullscreenBackdropRef = useRef<HTMLDivElement>(null);
  const pendingFullscreenSettleRef = useRef(false);
  const fullscreenAnimRef = useRef<{
    startRect: DOMRect;
    startBackdropOpacity: string;
    targetPhase: "fullscreen" | "inline";
  } | null>(null);
  const fullscreenRafRef = useRef<number | null>(null);
  const fullscreenTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const fullscreenCleanupRef = useRef<(() => void) | null>(null);

  const clearFullscreenAnimTimers = useCallback(() => {
    if (fullscreenRafRef.current !== null && typeof cancelAnimationFrame !== "undefined") {
      cancelAnimationFrame(fullscreenRafRef.current);
      fullscreenRafRef.current = null;
    }
    if (fullscreenTimerRef.current !== null) {
      clearTimeout(fullscreenTimerRef.current);
      fullscreenTimerRef.current = null;
    }
    fullscreenCleanupRef.current?.();
    fullscreenCleanupRef.current = null;
  }, []);

  useEffect(() => {
    return () => {
      toggleCleanupRef.current?.();
      toggleCleanupRef.current = null;
      if (toggleTimerRef.current !== null) {
        clearTimeout(toggleTimerRef.current);
        toggleTimerRef.current = null;
      }
      isTogglingMaximizeRef.current = false;
      clearFullscreenAnimTimers();
      deskFullscreen?.setChartFullscreenAnimating(false);
      deskFullscreen?.setChartFullscreenActive(false);
    };
  }, [clearFullscreenAnimTimers, deskFullscreen]);

  useIsomorphicLayoutEffect(() => {
    const el = chartStageHostRef.current;
    if (!el) return;

    if (fullscreenPhase === "inline" || fullscreenPhase === "fullscreen") {
      el.style.transition = "";
      el.style.top = "";
      el.style.left = "";
      el.style.width = "";
      el.style.height = "";
      el.style.borderRadius = "";
      el.style.willChange = "";
      if (fullscreenBackdropRef.current) {
        fullscreenBackdropRef.current.style.willChange = "";
      }
      deskFullscreen?.setChartFullscreenAnimating(false);
      if (fullscreenPhase === "inline") {
        deskFullscreen?.setChartFullscreenActive(false);
      }
      if (pendingFullscreenSettleRef.current) {
        pendingFullscreenSettleRef.current = false;
        notifyChartLayoutGlideEnd();
      }
      return;
    }

    const anim = fullscreenAnimRef.current;
    if (!anim) return;

    clearFullscreenAnimTimers();
    deskFullscreen?.setChartFullscreenAnimating(true);

    el.style.transition = "none";
    el.style.willChange = "transform, opacity";
    el.style.top = `${anim.startRect.top}px`;
    el.style.left = `${anim.startRect.left}px`;
    el.style.width = `${anim.startRect.width}px`;
    el.style.height = `${anim.startRect.height}px`;
    el.style.borderRadius = anim.targetPhase === "fullscreen" ? "12px" : "0px";

    const backdropEl = fullscreenBackdropRef.current;
    if (backdropEl) {
      backdropEl.style.transition = "none";
      backdropEl.style.willChange = "opacity";
      backdropEl.style.opacity = anim.startBackdropOpacity;
    }

    void el.offsetHeight;

    const finish = () => {
      clearFullscreenAnimTimers();
      fullscreenAnimRef.current = null;
      pendingFullscreenSettleRef.current = true;
      fullscreenPhaseRef.current = anim.targetPhase;
      setFullscreenPhase(anim.targetPhase);
    };

    const durationMs = anim.targetPhase === "fullscreen" ? 260 : 240;

    fullscreenRafRef.current = requestAnimationFrame(() => {
      fullscreenRafRef.current = null;
      let targetTop = 0;
      let targetLeft = 0;
      let targetWidth = window.innerWidth;
      let targetHeight = window.innerHeight;
      let targetRadius = "0px";
      let targetBackdropOpacity = "1";

      if (anim.targetPhase === "inline") {
        const slotRect = chartSlotRef.current?.getBoundingClientRect();
        if (!slotRect || slotRect.width < 10 || slotRect.height < 10) {
          finish();
          return;
        }
        targetTop = slotRect.top;
        targetLeft = slotRect.left;
        targetWidth = slotRect.width;
        targetHeight = slotRect.height;
        targetRadius = "12px";
        targetBackdropOpacity = "0";
      }

      const pendingProps = new Set<string>();
      if (Math.abs(targetTop - anim.startRect.top) >= 0.5) pendingProps.add("top");
      if (Math.abs(targetLeft - anim.startRect.left) >= 0.5) pendingProps.add("left");
      if (Math.abs(targetWidth - anim.startRect.width) >= 0.5) pendingProps.add("width");
      if (Math.abs(targetHeight - anim.startRect.height) >= 0.5) pendingProps.add("height");
      if (pendingProps.size === 0) {
        finish();
        return;
      }

      const onEnd = (e: TransitionEvent) => {
        if (e.target !== el || !pendingProps.has(e.propertyName)) return;
        pendingProps.delete(e.propertyName);
        if (pendingProps.size === 0) {
          finish();
        }
      };
      el.addEventListener("transitionend", onEnd);
      fullscreenCleanupRef.current = () => {
        el.removeEventListener("transitionend", onEnd);
      };

      const easing = "cubic-bezier(0.32, 0.72, 0, 1)";
      el.style.transition = `top ${durationMs}ms ${easing}, left ${durationMs}ms ${easing}, width ${durationMs}ms ${easing}, height ${durationMs}ms ${easing}, border-radius ${durationMs}ms ${easing}`;
      el.style.top = `${targetTop}px`;
      el.style.left = `${targetLeft}px`;
      el.style.width = `${targetWidth}px`;
      el.style.height = `${targetHeight}px`;
      el.style.borderRadius = targetRadius;
      if (backdropEl) {
        backdropEl.style.transition = `opacity ${durationMs}ms ${easing}`;
        backdropEl.style.opacity = targetBackdropOpacity;
      }

      fullscreenTimerRef.current = setTimeout(finish, durationMs + 70);
    });

    return () => {
      clearFullscreenAnimTimers();
      deskFullscreen?.setChartFullscreenAnimating(false);
    };
  }, [clearFullscreenAnimTimers, deskFullscreen, fullscreenPhase]);

  const toggleChartFullscreen = useCallback(() => {
    if (typeof window === "undefined") return;
    const currentPhase = fullscreenPhaseRef.current;
    const wantOpen = currentPhase === "inline" || currentPhase === "exiting";
    const reducedMotion = Boolean(
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches,
    );

    if (reducedMotion) {
      clearFullscreenAnimTimers();
      fullscreenAnimRef.current = null;
      pendingFullscreenSettleRef.current = false;
      const el = chartStageHostRef.current;
      if (el) {
        el.style.transition = "";
        el.style.top = "";
        el.style.left = "";
        el.style.width = "";
        el.style.height = "";
        el.style.borderRadius = "";
        el.style.willChange = "";
      }
      notifyChartLayoutGlide({
        axis: "xy",
        deltaPx: 0,
        durationMs: 0,
        mode: "snap-crisp",
      });
      deskFullscreen?.setChartFullscreenActive(wantOpen);
      const nextPhase: ChartFullscreenPhase = wantOpen ? "fullscreen" : "inline";
      fullscreenPhaseRef.current = nextPhase;
      setFullscreenPhase(nextPhase);
      return;
    }

    if (wantOpen) {
      const startRect =
        currentPhase === "exiting" && chartStageHostRef.current
          ? chartStageHostRef.current.getBoundingClientRect()
          : chartSlotRef.current?.getBoundingClientRect();
      if (!startRect || startRect.width < 10 || startRect.height < 10) {
        notifyChartLayoutGlide({
          axis: "xy",
          deltaPx: 0,
          durationMs: 0,
          mode: "snap-crisp",
        });
        deskFullscreen?.setChartFullscreenActive(true);
        fullscreenPhaseRef.current = "fullscreen";
        setFullscreenPhase("fullscreen");
        return;
      }
      const startBackdropOpacity =
        currentPhase === "exiting" && fullscreenBackdropRef.current
          ? window.getComputedStyle(fullscreenBackdropRef.current).opacity || "0"
          : "0";
      notifyChartLayoutGlide({
        axis: "xy",
        deltaPx: Math.round(window.innerHeight - startRect.height),
        deltaW: Math.round(window.innerWidth - startRect.width),
        durationMs: 260,
        mode: "live-resize",
        targetW: window.innerWidth,
        targetH: window.innerHeight,
      });
      deskFullscreen?.setChartFullscreenActive(true);
      fullscreenAnimRef.current = {
        startRect,
        startBackdropOpacity,
        targetPhase: "fullscreen",
      };
      fullscreenPhaseRef.current = "entering";
      setFullscreenPhase("entering");
      return;
    }

    const currentRect =
      chartStageHostRef.current?.getBoundingClientRect() ??
      new DOMRect(0, 0, window.innerWidth, window.innerHeight);
    const slotRect = chartSlotRef.current?.getBoundingClientRect();
    const startBackdropOpacity = fullscreenBackdropRef.current
      ? window.getComputedStyle(fullscreenBackdropRef.current).opacity || "1"
      : "1";
    notifyChartLayoutGlide({
      axis: "xy",
      deltaPx: slotRect ? Math.round(slotRect.height - currentRect.height) : 0,
      deltaW: slotRect ? Math.round(slotRect.width - currentRect.width) : 0,
      durationMs: 240,
      mode: "live-resize",
    });
    fullscreenAnimRef.current = {
      startRect: currentRect,
      startBackdropOpacity,
      targetPhase: "inline",
    };
    fullscreenPhaseRef.current = "exiting";
    setFullscreenPhase("exiting");
  }, [clearFullscreenAnimTimers, deskFullscreen]);

  const animateDockPanel = useCallback(
    (action: "expand" | "collapse") => {
      const panel = bottomPanelRef.current;
      if (!panel) return;

      toggleCleanupRef.current?.();
      toggleCleanupRef.current = null;
      if (toggleTimerRef.current !== null) {
        clearTimeout(toggleTimerRef.current);
        toggleTimerRef.current = null;
      }

      ensurePanelFlexBasisZero();
      isTogglingMaximizeRef.current = true;

      const reducedMotion =
        typeof window !== "undefined" &&
        Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);

      const groupEl =
        typeof document !== "undefined"
          ? document.getElementById("desk-terminal-layout")
          : null;
      const bottomEl =
        typeof document !== "undefined" ? document.getElementById("bottom") : null;
      if (!reducedMotion && groupEl && bottomEl) {
        const groupH = groupEl.getBoundingClientRect().height;
        const bottomH = bottomEl.getBoundingClientRect().height;
        const targetBottomH =
          action === "expand"
            ? Math.max(groupH * 0.32, dockStripRef.current)
            : dockStripRef.current;
        const deltaPx = Math.round(bottomH - targetBottomH);
        if (Math.abs(deltaPx) > 4) {
          notifyChartLayoutGlide({
            axis: "y",
            deltaPx,
            durationMs: 300,
            mode: "live-resize",
          });
        }
        groupEl.setAttribute("data-dock-animating", "true");
        // Commit transition rule before flex-grow mutates
        void groupEl.offsetHeight;
      }

      if (action === "expand") {
        panel.expand();
        if (panel.isCollapsed() || panel.getSize().asPercentage <= 6) {
          panel.resize("32%");
        }
        isChartMaximizedRef.current = false;
        setIsChartMaximized(false);
      } else {
        panel.collapse();
        if (!panel.isCollapsed() && panel.getSize().asPercentage > 6) {
          panel.resize(`${dockStripRef.current}px`);
        }
        isChartMaximizedRef.current = true;
        setIsChartMaximized(true);
      }

      const finish = () => {
        toggleCleanupRef.current?.();
        toggleCleanupRef.current = null;
        if (toggleTimerRef.current !== null) {
          clearTimeout(toggleTimerRef.current);
          toggleTimerRef.current = null;
        }
        if (typeof document !== "undefined") {
          document.getElementById("desk-terminal-layout")?.removeAttribute("data-dock-animating");
        }
        isTogglingMaximizeRef.current = false;
        notifyChartLayoutGlideEnd();
      };

      if (reducedMotion) {
        finish();
        return;
      }

      if (bottomEl) {
        const onEnd = (e: TransitionEvent) => {
          if (e.target !== bottomEl || e.propertyName !== "flex-grow") return;
          finish();
        };
        bottomEl.addEventListener("transitionend", onEnd);
        toggleCleanupRef.current = () => {
          bottomEl.removeEventListener("transitionend", onEnd);
        };
      }

      toggleTimerRef.current = setTimeout(finish, 340);
    },
    [bottomPanelRef, ensurePanelFlexBasisZero],
  );

  const handleOpenPositionsTab = () => {
    setActiveBottomTab("positions");
    const panel = bottomPanelRef.current;
    if (panel) {
      const size = panel.getSize();
      if (isChartMaximizedRef.current || panel.isCollapsed() || size.inPixels <= dockStripRef.current + 6 || size.asPercentage <= 6) {
        animateDockPanel("expand");
      }
    }
  };
  const toggleMaximizeChart = useCallback(() => {
    const panel = bottomPanelRef.current;
    if (!panel) return;
    if (isTogglingMaximizeRef.current) {
      animateDockPanel(isChartMaximizedRef.current ? "expand" : "collapse");
      return;
    }
    const size = panel.getSize();
    const isCurrentlyCollapsed = isChartMaximizedRef.current || panel.isCollapsed() || size.inPixels <= dockStripRef.current + 6 || size.asPercentage <= 6;
    animateDockPanel(isCurrentlyCollapsed ? "expand" : "collapse");
  }, [animateDockPanel, bottomPanelRef]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && (e.key === "m" || e.key === "M")) {
        if (fullscreenPhaseRef.current !== "inline") return;
        e.preventDefault();
        toggleMaximizeChart();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [toggleMaximizeChart]);

  useEffect(() => {
    if (!isChartFullscreen) return;
    const onEscape = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented || chartSettingsOpen) return;
      const activeEl = document.activeElement;
      if (
        activeEl instanceof HTMLElement &&
        (activeEl.tagName === "INPUT" ||
          activeEl.tagName === "TEXTAREA" ||
          activeEl.isContentEditable ||
          activeEl.closest('[role="dialog"], [role="menu"], [data-slot="popover-content"]'))
      ) {
        return;
      }
      if (document.querySelector('[role="dialog"][data-open], [data-slot="popover-content"]')) {
        return;
      }
      e.preventDefault();
      toggleChartFullscreen();
    };
    window.addEventListener("keydown", onEscape);
    return () => window.removeEventListener("keydown", onEscape);
  }, [chartSettingsOpen, isChartFullscreen, toggleChartFullscreen]);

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

  // Data source & tracked account preference (synced instantaneously with Ctrl+, Settings)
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
  // Vela-style Bar Replay Engine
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
  // Fetch SMC structure for the insight tab
  const { data: smcData } = useDeskFetch<DeskSmcResponse>(
    `/api/desk/smc?symbol=${encodeURIComponent(symbol)}&timeframe=${encodeURIComponent(timeframe)}&source=${dataSource}`,
    { refreshIntervalMs }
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
      staleTime: 0,
    }
  );
  const mt5IsLive = Boolean(
    mt5Data?.connected &&
    mt5Data.account &&
    (mt5Data.source === "mt5-mcp" || mt5Data.source === "live")
  );

  // Fetch Propr Live ($5k/Funded) read-only account based on Settings trackingAccount preference:
  // - "mt5": stay locked on MT5
  // - "propr": always track selected Propr account even if MT5 is connected
  // - "auto": prioritize live MT5 when detected; fallback to Propr when MT5 is offline or Propr feed is active
  const shouldTrackPropr =
    trackingAccount.mode === "propr" ||
    (trackingAccount.mode === "auto" && (dataSource === "propr" || !mt5IsLive));
  const proprAccountUrl = shouldTrackPropr
    ? trackingAccount.proprAccountId
      ? `/api/propr/account?accountId=${encodeURIComponent(trackingAccount.proprAccountId)}`
      : "/api/propr/account"
    : null;
  const { data: proprData, refetch: refetchPropr } = useDeskFetch<
    ProprPortfolioSnapshot & { ok?: boolean }
  >(proprAccountUrl, {
    refreshIntervalMs: isAutoRefreshEnabled ? Math.max(mt5RefreshIntervalMs, 5_000) : 15_000,
    autoRefresh: shouldTrackPropr,
    staleTime: 0,
  });

  const queryClient = useQueryClient();
  const [proprLiveMarks, setProprLiveMarks] = useState<Record<string, number>>({});
  const proprLiveMarksRef = useRef<Record<string, number>>({});
  proprLiveMarksRef.current = proprLiveMarks;
  const proprAvailable = Boolean(proprData?.configured && proprData.selectedAccount);
  const isTrackingPropr = shouldTrackPropr && proprAvailable;

  // Stream live Propr mark prices & position/trade events via shared SSE hub when tracking Propr on Terminal
  useEffect(() => {
    if (!isTrackingPropr) return;
    let pending: Record<string, number> = {};
    let flushTimer: ReturnType<typeof setTimeout> | null = null;
    let refetchTimer: ReturnType<typeof setTimeout> | null = null;
    const unsubscribeStream = subscribeProprStream((parsed: ProprWsEvent) => {
      if (parsed?.type === "mark.updated" && parsed.data) {
        const hl = (parsed.data as { marks?: { hyperliquid?: Record<string, string | number> } })
          .marks?.hyperliquid;
        if (hl && typeof hl === "object") {
          let changed = false;
          for (const [asset, raw] of Object.entries(hl)) {
            const n = Number(raw);
            if (Number.isFinite(n) && n > 0) {
              pending[asset] = n;
              changed = true;
            }
          }
          if (changed && !flushTimer) {
            flushTimer = setTimeout(() => {
              flushTimer = null;
              const batch = pending;
              pending = {};
              if (Object.keys(batch).length > 0) {
                setProprLiveMarks((prev) => ({ ...prev, ...batch }));
              }
            }, 250);
          }
        }
      } else if (
        parsed?.type === "account.updated" ||
        parsed?.type === "order.created" ||
        parsed?.type === "order.updated" ||
        parsed?.type === "order.cancelled" ||
        parsed?.type === "order.triggered" ||
        parsed?.type === "order.filled" ||
        parsed?.type === "order.partially_filled" ||
        parsed?.type === "position.opened" ||
        parsed?.type === "position.updated" ||
        parsed?.type === "position.closed" ||
        parsed?.type === "position.liquidated" ||
        parsed?.type === "position.take_profit.hit" ||
        parsed?.type === "position.stop_loss.hit" ||
        parsed?.type === "trade.created"
      ) {
        if (refetchTimer) clearTimeout(refetchTimer);
        refetchTimer = setTimeout(() => {
          refetchTimer = null;
          void refetchPropr();
        }, 120);
      }
    });

    const onOrdersChanged = (e: Event) => {
      const detail = (e as CustomEvent<ProprOrdersMutationDetail | undefined>).detail;
      if (detail && proprAccountUrl) {
        queryClient.setQueryData<ProprPortfolioSnapshot & { ok?: boolean }>(
          [proprAccountUrl],
          (prev) => {
            if (!prev) return prev;
            return {
              ...applyProprMutationToSnapshot(prev, detail, proprLiveMarksRef.current),
              ok: prev.ok,
            };
          },
        );
      }
      if (refetchTimer) {
        clearTimeout(refetchTimer);
        refetchTimer = null;
      }
      void refetchPropr();
    };
    window.addEventListener(PROPR_ORDERS_CHANGED_EVENT, onOrdersChanged);
    return () => {
      unsubscribeStream();
      window.removeEventListener(PROPR_ORDERS_CHANGED_EVENT, onOrdersChanged);
      if (flushTimer) clearTimeout(flushTimer);
      if (refetchTimer) clearTimeout(refetchTimer);
    };
  }, [isTrackingPropr, refetchPropr, proprAccountUrl, queryClient]);

  useEffect(() => {
    if (!isTrackingPropr && activeBottomTab === "orders") {
      setActiveBottomTab("positions");
    }
  }, [isTrackingPropr, activeBottomTab]);

  const adaptedPropr = useMemo(() => {
    if (!isTrackingPropr || !proprData) return null;
    return adaptProprSnapshotToMt5(proprData, proprLiveMarks);
  }, [isTrackingPropr, proprData, proprLiveMarks]);

  const proprMergedMarks = useMemo(
    () => (isTrackingPropr ? { ...(proprData?.marks ?? {}), ...proprLiveMarks } : undefined),
    [isTrackingPropr, proprData?.marks, proprLiveMarks],
  );

  const positions = adaptedPropr ? adaptedPropr.positions : (mt5Data?.positions ?? []);
  const pendingOrders = adaptedPropr
    ? adaptedPropr.pendingOrders
    : (mt5Data?.pendingOrders ?? EMPTY_PENDING_ORDERS);
  const history = adaptedPropr ? adaptedPropr.history : (mt5Data?.history ?? []);
  const account = adaptedPropr ? adaptedPropr.account : mt5Data?.account;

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
    const chartIsDark = resolvedAuroraTheme.isDark;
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
                ? (chartIsDark ? "#ff4660" : "#dc2626")
                : isMed
                  ? (chartIsDark ? "#f59e0b" : "#d97706")
                  : (chartIsDark ? "#38bdf8" : "#0284c7"),
              textColor: isHigh
                ? (chartIsDark ? "#ff4660" : "#dc2626")
                : isMed
                  ? (chartIsDark ? "#f59e0b" : "#d97706")
                  : (chartIsDark ? "#38bdf8" : "#0284c7"),
              label: isHigh ? "!" : "N",
            },
            title: `[${ev.currency}] ${ev.title}`,
            tooltip: `Độ ảnh hưởng: ${ev.impact.toUpperCase()}${ev.forecast ? ` | Dự báo: ${ev.forecast}` : ""}${ev.actual ? ` | Thực tế: ${ev.actual}` : ""}`,
            detail: `Tiền tệ: ${ev.currency}\nThời gian: ${formatDateTimeSeparated(ev.at)}\nTrước đó: ${ev.previous || "N/A"}\nDự báo: ${ev.forecast || "N/A"}\nThực tế: ${ev.actual || "Chưa công bố"}`,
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
          const volDisplay = formatTradeVolume(h.volume, h.symbol, isTrackingPropr, "lots");
          const titleVolDisplay = formatTradeVolume(h.volume, h.symbol, isTrackingPropr, "lot");
          list.push({
            id: `trade-${h.ticket}`,
            time: tradeTime,
            group: "trade",
            glyph: {
              shape: "pin",
              color: isWin ? (chartIsDark ? "#00d67d" : "#16a34a") : (chartIsDark ? "#ff4660" : "#dc2626"),
              textColor: isWin ? (chartIsDark ? "#00d67d" : "#16a34a") : (chartIsDark ? "#ff4660" : "#dc2626"),
              label: isBuy ? "B" : "S",
            },
            title: `Lệnh #${h.ticket} (${h.type} ${titleVolDisplay})`,
            tooltip: `PnL: ${profit >= 0 ? "+" : ""}${profit.toFixed(2)}$ | Giá vào: ${h.openPrice.toFixed(decimals)}`,
            detail: `Mã vé: #${h.ticket}\nKhối lượng: ${volDisplay}\nGiá mở: ${h.openPrice.toFixed(decimals)}\nGiá đóng: ${h.closePrice ? h.closePrice.toFixed(decimals) : "N/A"}\nLợi nhuận: ${profit >= 0 ? "+" : ""}${profit.toFixed(2)}$`,
            data: {
              ticket: h.ticket,
              type: h.type,
              volume: h.volume,
              ...(isTrackingPropr ? { unitLabel: volDisplay.split(" ").slice(1).join(" ") } : {}),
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
        color: chartIsDark ? "#a855f7" : "#7c3aed",
        textColor: chartIsDark ? "#a855f7" : "#7c3aed",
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
    resolvedAuroraTheme.isDark,
    decimals,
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
  const serverOffsetHours = adaptedPropr ? 0 : mt5Data?.serverOffsetHours;

  const isLiveBarUnclosed = !barReplay.isReplayActive && Boolean(liveCandle && !liveCandle.isClosed);

  // Stable indicator candles: only advance on bar close, new bar bucket, or throttled to >= 1000ms
  const {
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

  const [playbookOverlayEnabled, setPlaybookOverlayEnabled] = useState(false);
  const [playbookOverlayLayer, setPlaybookOverlayLayer] = useState<PlaybookChartLayer>("execution");

  useEffect(() => {
    try {
      const savedOverlay = window.localStorage.getItem(CHART_PLAYBOOK_OVERLAY_KEY);
      if (savedOverlay === "1" || savedOverlay === "true") {
        setPlaybookOverlayEnabled(true);
      }
      const savedLayer = window.localStorage.getItem(CHART_PLAYBOOK_LAYER_KEY);
      if (isPlaybookChartLayer(savedLayer)) {
        setPlaybookOverlayLayer(savedLayer);
      }
    } catch {
      /* ignore storage access errors */
    }
  }, []);

  const togglePlaybookOverlay = useCallback(() => {
    setPlaybookOverlayEnabled((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(CHART_PLAYBOOK_OVERLAY_KEY, next ? "1" : "0");
      } catch {
        /* ignore */
      }
      return next;
    });
  }, []);

  const cyclePlaybookOverlayLayer = useCallback(() => {
    setPlaybookOverlayLayer((prev) => {
      const idx = PLAYBOOK_LAYER_ORDER.indexOf(prev);
      const next = PLAYBOOK_LAYER_ORDER[(idx + 1) % PLAYBOOK_LAYER_ORDER.length] ?? "execution";
      try {
        window.localStorage.setItem(CHART_PLAYBOOK_LAYER_KEY, next);
      } catch {
        /* ignore */
      }
      return next;
    });
  }, []);

  const playbookSignal = usePlaybookSignal({
    symbol,
    enabled: playbookOverlayEnabled,
    accountBalance: account?.balance ?? account?.equity,
  });
  const playbookOverlayReport = playbookSignal.report;
  const playbookOverlays = useMemo(() => {
    if (
      !playbookOverlayEnabled ||
      !playbookOverlayReport ||
      playbookOverlayReport.symbol.toUpperCase() !== symbol.toUpperCase() ||
      candles.length === 0
    ) {
      return null;
    }
    return buildPlaybookChartOverlays(
      playbookOverlayReport,
      candles,
      isVi,
      playbookOverlayLayer,
      { isDark: resolvedAuroraTheme.isDark },
    );
  }, [
    playbookOverlayEnabled,
    playbookOverlayReport,
    symbol,
    candles,
    isVi,
    playbookOverlayLayer,
    resolvedAuroraTheme.isDark,
  ]);
  const playbookHasLiveSignal = Boolean(
    playbookOverlayReport?.topVerdict?.executable ||
    (playbookOverlayReport?.trackedSignal && !playbookOverlayReport.trackedSignal.isTerminal),
  );
  const playbookStance = useMemo<"buy" | "sell" | "wait" | null>(() => {
    const tracked = playbookOverlayReport?.trackedSignal;
    if (tracked && tracked.isValid) {
      return tracked.stance === "buy" ? "buy" : "sell";
    }
    const stance = playbookOverlayReport?.topVerdict?.stance;
    if (!stance) return null;
    return stance === "buy" ? "buy" : stance === "sell" ? "sell" : "wait";
  }, [playbookOverlayReport]);
  const playbookStanceLabel =
    playbookStance === "buy"
      ? isVi
        ? "MUA"
        : "BUY"
      : playbookStance === "sell"
        ? isVi
          ? "BÁN"
          : "SELL"
        : playbookStance === "wait"
          ? isVi
            ? "CHỜ"
            : "WAIT"
          : null;
  const hasChartAlertBanner = showSlWarning;
  const playbookLayerLabel =
    playbookOverlayLayer === "execution"
      ? isVi
        ? "Lệnh"
        : "Exec"
      : playbookOverlayLayer === "poi"
        ? "POI"
        : playbookOverlayLayer === "structure"
          ? isVi
            ? "Cấu trúc"
            : "Struct"
          : isVi
            ? "Tất cả"
            : "All";
  const playbookTooltip = `Playbook H1→M5${playbookOverlayReport?.topVerdict && playbookStanceLabel
    ? ` · ${playbookStanceLabel} ${playbookOverlayReport.topVerdict.totalScore}/9`
    : ""
    } · ${playbookLayerLabel}`;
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

  const effectiveChartOverlays = useMemo(() => {
    const baseBoxes = playbookOverlays ? [...chartBoxes, ...playbookOverlays.boxes] : chartBoxes;
    const baseBands = playbookOverlays ? [...chartBands, ...playbookOverlays.bands] : chartBands;
    const baseLevels = playbookOverlays ? [...combinedLevels, ...playbookOverlays.levels] : combinedLevels;
    const baseSegments = playbookOverlays ? [...combinedSegments, ...playbookOverlays.segments] : combinedSegments;
    const baseMarkers = playbookOverlays
      ? [...combinedMarkers, ...playbookOverlays.markers].sort((a, b) => a.time - b.time)
      : combinedMarkers;
    const mergedMarkers = barReplay.isReplayActive
      ? [...baseMarkers, ...mapReplayMarkersToTradingMarkers(barReplay.replayMarkers)]
      : baseMarkers;
    if (!barReplay.isReplayActive) {
      return {
        boxes: baseBoxes,
        lines: chartLines,
        segments: baseSegments,
        polylines: chartPolylines,
        bands: baseBands,
        markers: mergedMarkers,
        marks: timelineMarks,
        levels: baseLevels,
      };
    }
    return filterPrimitivesForReplay({
      cursorTime: barReplay.currentReplayCandle?.time,
      boxes: baseBoxes,
      lines: chartLines,
      segments: baseSegments,
      polylines: chartPolylines,
      bands: baseBands,
      markers: mergedMarkers,
      marks: timelineMarks,
      levels: baseLevels,
    });
  }, [
    barReplay.isReplayActive,
    barReplay.currentReplayCandle?.time,
    barReplay.replayMarkers,
    playbookOverlays,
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
        {/* TẦNG 1: TRADING CHART (>= 58%) */}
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
                      aria-label={isVi ? "Mẫu chỉ báo" : "Indicator template"}
                      className="hidden @[700px]/toolbar:inline-flex items-center gap-1 shrink-0"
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
                  <Popover open={mobileToolsOpen} onOpenChange={setMobileToolsOpen}>
                    <PopoverTrigger
                      render={
                        <Button
                          variant="outline"
                          size="icon-xs"
                          className={`@[700px]/toolbar:hidden size-7 pointer-coarse:size-11 ${PHONE_CHROME_SIZE} rounded-lg border-border/75 bg-background/60 touch-manipulation`}
                          aria-label={isVi ? "Công cụ biểu đồ" : "Chart tools"}
                          title={isVi ? "Mẫu biểu đồ, tua nến" : "Template, replay"}
                        >
                          <EllipsisIcon className="size-3.5" />
                        </Button>
                      }
                    />
                    <PopoverContent
                      align="end"
                      initialFocus={false}
                      className="w-[min(19rem,calc(100dvw-1rem))] p-2.5 flex flex-col gap-2 rounded-2xl"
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
                        placement="menu"
                      />
                      <div className="grid grid-cols-2 gap-1.5">
                        <Button
                          variant="outline"
                          size="md"
                          fullWidth
                          onClick={() => {
                            setMobileToolsOpen(false);
                            setChartActiveDrawingTool((prev) => (prev === "measure" ? "cursor" : "measure"));
                          }}
                          className={cn(
                            "justify-start gap-2 px-3 font-mono text-xs font-semibold touch-manipulation",
                            chartActiveDrawingTool === "measure" &&
                            "border-info/50 bg-info/15 text-info hover:not-disabled:bg-info/25 hover:not-disabled:text-info"
                          )}
                        >
                          <RulerIcon className="size-3.5 shrink-0" />
                          <span className="truncate">{isVi ? "Đo giá" : "Measure"}</span>
                        </Button>
                        <Button
                          variant="outline"
                          size="md"
                          fullWidth
                          onClick={() => {
                            setMobileToolsOpen(false);
                            handleChartDrawingToolbarOpenChange(!chartDrawingToolbarOpen);
                          }}
                          className={cn(
                            "justify-start gap-2 px-3 font-mono text-xs font-semibold touch-manipulation",
                            (chartDrawingToolbarOpen || chartActiveDrawingTool !== "cursor") &&
                            "border-primary/50 bg-primary/15 text-primary hover:not-disabled:bg-primary/25 hover:not-disabled:text-primary"
                          )}
                        >
                          <PenToolIcon className="size-3.5 shrink-0" />
                          <span className="truncate">
                            {isVi ? "Vẽ" : "Draw"}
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
                            "justify-start gap-2 px-3 font-mono text-xs font-semibold touch-manipulation",
                            barReplay.isReplayActive &&
                            "border-warn/50 bg-warn/20 text-warn hover:not-disabled:bg-warn/30 hover:not-disabled:text-warn"
                          )}
                        >
                          <HistoryIcon className="size-3.5 shrink-0" />
                          <span className="truncate">{isVi ? "Tua nến" : "Replay"}</span>
                        </Button>
                        <Button
                          variant="outline"
                          size="md"
                          fullWidth
                          aria-pressed={playbookOverlayEnabled}
                          onClick={() => {
                            setMobileToolsOpen(false);
                            togglePlaybookOverlay();
                          }}
                          className={cn(
                            "justify-start gap-2 px-3 font-mono text-xs font-semibold touch-manipulation",
                            playbookOverlayEnabled &&
                            "border-primary/50 bg-primary/15 text-primary hover:not-disabled:bg-primary/25 hover:not-disabled:text-primary"
                          )}
                        >
                          <BookOpenCheckIcon className="size-3.5 shrink-0" />
                          <span className="truncate">Playbook</span>
                        </Button>
                      </div>
                    </PopoverContent>
                  </Popover>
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
                {/* On-Chart Position HUD Overlay (bottom-left on mobile, top-right next to price scale on sm+) */}
                {showChartPositionHud && (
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
                          className={cn(
                            "inline-flex whitespace-nowrap max-w-full items-center gap-1.5 sm:gap-2 px-2 sm:px-2.5 h-9 sm:h-7 rounded-xl hover:bg-card/85 dark:hover:bg-popover/82 text-xs font-mono select-none",
                            FROSTED_POPOVER_SURFACE,
                            "bg-card/95 dark:bg-popover/94 backdrop-blur-none shadow-none",
                          )}
                        >
                          <Badge
                            variant={isBuy ? "success" : "destructive"}
                            size="sm"
                            className="font-mono text-[10px] font-bold uppercase tracking-wider"
                          >
                            {pos.type} {formatTradeVolume(pos.volume, pos.symbol, isTrackingPropr, "L")}
                          </Badge>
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
                          <div
                            className={cn(
                              "inline-flex whitespace-nowrap max-w-full items-center gap-1.5 sm:gap-2 px-2 sm:px-2.5 h-9 sm:h-7 rounded-xl hover:bg-card/85 dark:hover:bg-popover/82 text-xs font-mono select-none",
                              FROSTED_POPOVER_SURFACE,
                              "bg-card/95 dark:bg-popover/94 backdrop-blur-none shadow-none",
                            )}
                          >
                            <Badge
                              variant="outline"
                              size="sm"
                              className="font-mono text-[10px] font-bold uppercase tracking-wider border-primary/35 bg-primary/12 text-primary inline-flex items-baseline gap-1"
                            >
                              <RollingNumber value={currentSymbolPositions.length} format={{ maximumFractionDigits: 0 }} duration={260} />
                              <span>{locale === "vi" ? "VỊ THẾ" : "POS"} •</span>
                              <RollingNumber
                                value={totalVol}
                                format={
                                  isTrackingPropr
                                    ? { minimumFractionDigits: 0, maximumFractionDigits: 4, useGrouping: false }
                                    : { minimumFractionDigits: 2, maximumFractionDigits: 2 }
                                }
                                duration={260}
                              />
                              <span>
                                {isTrackingPropr
                                  ? summarizeVenueVolume(currentSymbolPositions, true, "L").unitLabel
                                  : "L"}
                              </span>
                            </Badge>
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
                              aria-expanded={isPositionHudExpanded}
                              onClick={() => setIsPositionHudExpanded((v) => !v)}
                              className="size-9 pointer-fine:size-6 text-muted-foreground touch-manipulation transition-colors duration-150"
                              title={isPositionHudExpanded ? (locale === "vi" ? "Thu gọn" : "Collapse") : (locale === "vi" ? "Xem từng vị thế" : "Expand details")}
                            >
                              <ToggleChevron
                                open={isPositionHudExpanded}
                                className={cn(
                                  "size-3.5",
                                  isPositionHudExpanded && "text-primary"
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
                          <CollapsibleContent
                            open={isPositionHudExpanded}
                            innerClassName="flex flex-col gap-1 pl-1 max-h-48 overflow-y-auto scrollbar-none"
                          >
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
                                  className={cn(
                                    "inline-flex items-center gap-1.5 sm:gap-2 px-2 sm:px-2.5 h-6 rounded-lg hover:bg-card/85 dark:hover:bg-popover/82 text-[11px] font-mono select-none",
                                    FROSTED_POPOVER_SURFACE,
                                    "bg-card/95 dark:bg-popover/94 backdrop-blur-none shadow-none",
                                  )}
                                >
                                  <Badge
                                    variant={isBuy ? "success" : "destructive"}
                                    size="sm"
                                    className="h-4 px-1 text-[10px] font-bold uppercase"
                                  >
                                    {pos.type} {formatTradeVolume(pos.volume, pos.symbol, isTrackingPropr, "L")}
                                  </Badge>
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
                          </CollapsibleContent>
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
                      suite={seriesData?.indicators?.suite}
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

                    {/* Top-Left TradingView-style Indicator Legend & Parameter Config Window */}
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
              </DeskChartFrame>
            </div>
          </div>
        </ResizablePanel>

        {/* HANDLE PHÂN CHIA CO GIÃN */}
        <ResizableHandle
          className="bg-border/60 hover:bg-primary/80 data-[resize-handle-active]:bg-primary transition-colors"
        />

        {/* TẦNG 2: PANEL PHỤ (VỊ THẾ / LỊCH SỬ / TIN TỨC) */}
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
