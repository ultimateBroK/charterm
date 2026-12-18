"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useGroupRef, usePanelRef, type Layout, type LayoutChangedMeta } from "react-resizable-panels";
import {
  chartPanelMinSize,
  DEFAULT_RIGHT_MARGIN_PRESET,
  dockStripPx,
  effectiveVisibleBarsForWidth,
  isPhoneLayoutViewport,
  loadRightMarginPreset,
  rightMarginBarsForWidth,
  saveRightMarginPreset,
  type RightMarginPreset,
} from "@/lib/desk/chart-viewport";
import { notifyChartLayoutGlide, notifyChartLayoutGlideEnd } from "@/lib/terminal/layout-glide";
import type { useDeskChartFullscreen } from "@/components/shell/desk-shell";

const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

export type ChartFullscreenPhase = "inline" | "entering" | "fullscreen" | "exiting";

export const PANEL_IDS = ["chart", "bottom"];
export const TERMINAL_LAYOUT_STORAGE_KEY = `react-resizable-panels:desk-terminal-layout:${PANEL_IDS.join(":")}`;
export const DEFAULT_TERMINAL_LAYOUT: Layout = { chart: 64, bottom: 36 };

export type UseTerminalLayoutParams = {
  deskFullscreen: ReturnType<typeof useDeskChartFullscreen>;
  chartSettingsOpen: boolean;
  onOpenPositionsTab: () => void;
};

export function useTerminalLayout({
  deskFullscreen,
  chartSettingsOpen,
  onOpenPositionsTab,
}: UseTerminalLayoutParams) {
  const panelGroupRef = useGroupRef();
  const bottomPanelRef = usePanelRef();
  const [isChartMaximized, setIsChartMaximized] = useState(false);
  const isChartMaximizedRef = useRef(false);
  const isTogglingMaximizeRef = useRef(false);
  const toggleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const toggleCleanupRef = useRef<(() => void) | null>(null);
  const [dockStrip, setDockStrip] = useState(34);
  const [chartMin, setChartMin] = useState<"58%" | "40%">("40%");
  const [chartVisibleBars, setChartVisibleBars] = useState(140);
  const [rightMarginPreset, setRightMarginPreset] = useState<RightMarginPreset>(
    DEFAULT_RIGHT_MARGIN_PRESET,
  );
  const rightMarginPresetRef = useRef<RightMarginPreset>(DEFAULT_RIGHT_MARGIN_PRESET);
  const [chartExtraRightBars, setChartExtraRightBars] = useState(() =>
    rightMarginBarsForWidth(1440, DEFAULT_RIGHT_MARGIN_PRESET),
  );
  const dockStripRef = useRef(34);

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
            const nextBottom =
              phone && parsed.bottom > 8 && parsed.bottom < 38 ? 42 : parsed.bottom;
            const nextChart =
              phone && parsed.bottom > 8 && parsed.bottom < 38 ? 58 : parsed.chart;
            panelGroupRef.current?.setLayout({
              chart: nextChart,
              bottom: nextBottom,
            });
            const initialCollapsed = nextBottom <= 8;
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

      const isPhone =
        typeof window !== "undefined" &&
        isPhoneLayoutViewport(window.innerWidth, window.innerHeight);
      const expandPct = isPhone ? 42 : 36;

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
            ? Math.max(groupH * (expandPct / 100), dockStripRef.current)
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
        const wasCollapsed = panel.isCollapsed() || panel.getSize().asPercentage <= 6;
        panel.expand();
        if (wasCollapsed || (isPhone && panel.getSize().asPercentage < 40)) {
          panelGroupRef.current?.setLayout({
            chart: 100 - expandPct,
            bottom: expandPct,
          });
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

  const handleOpenPositionsTab = useCallback(() => {
    onOpenPositionsTab();
    const panel = bottomPanelRef.current;
    if (panel) {
      const size = panel.getSize();
      if (
        isChartMaximizedRef.current ||
        panel.isCollapsed() ||
        size.inPixels <= dockStripRef.current + 6 ||
        size.asPercentage <= 6
      ) {
        animateDockPanel("expand");
      }
    }
  }, [animateDockPanel, bottomPanelRef, onOpenPositionsTab]);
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

  return {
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
  };
}
