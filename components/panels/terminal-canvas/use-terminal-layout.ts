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
export const MOBILE_DOCK_GRIP_PX = 14;
export const MOBILE_DOCK_BOTTOM_PAD_PX = 4;
export const MOBILE_DOCK_CHROME_PX = MOBILE_DOCK_GRIP_PX + MOBILE_DOCK_BOTTOM_PAD_PX;
export const TERMINAL_LAYOUT_STORAGE_KEY = `react-resizable-panels:desk-terminal-layout:v7:${PANEL_IDS.join(":")}`;
const SINGLE_ORDER_DOCK_HEIGHT_STORAGE_KEY = "charterm:dock-single-order-px:v1";
const SINGLE_ORDER_DOCK_HEIGHT_PHONE_STORAGE_KEY = "charterm:dock-single-order-px:phone:v1";
export const DEFAULT_TERMINAL_LAYOUT: Layout = { chart: 81, bottom: 19 };

function readRootFontPx(): number {
  if (typeof document === "undefined") return 17;
  const raw = Number.parseFloat(document.documentElement.style.fontSize || getComputedStyle(document.documentElement).fontSize);
  return Number.isFinite(raw) && raw >= 12 && raw <= 32 ? raw : 17;
}

function maxSingleOrderDockPx(isPhone: boolean, rootFontPx = readRootFontPx()): number {
  const baseMax = isPhone ? 460 : 380;
  return Math.round(baseMax * Math.max(1, rootFontPx / 17));
}

export function resolveDefaultSingleOrderDockPx(isPhone = false): number {
  const rootFontPx = readRootFontPx();
  const basePx = isPhone ? 266 : 212;
  const maxPx = maxSingleOrderDockPx(isPhone, rootFontPx);
  const estimatedPx = Math.round(basePx * (rootFontPx / 17));
  if (typeof window === "undefined") return estimatedPx;
  const storageKey = isPhone
    ? SINGLE_ORDER_DOCK_HEIGHT_PHONE_STORAGE_KEY
    : SINGLE_ORDER_DOCK_HEIGHT_STORAGE_KEY;
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (raw) {
      const parsed = JSON.parse(raw) as { fontPx?: unknown; heightPx?: unknown };
      if (
        typeof parsed.fontPx === "number" &&
        Math.abs(parsed.fontPx - rootFontPx) < 0.25 &&
        typeof parsed.heightPx === "number" &&
        Number.isFinite(parsed.heightPx) &&
        parsed.heightPx >= 150 &&
        parsed.heightPx <= maxPx
      ) {
        return Math.round(parsed.heightPx);
      }
    }
  } catch {
    /* ignore */
  }
  return estimatedPx;
}

export function saveSingleOrderDockPx(heightPx: number, isPhone = false): void {
  if (typeof window === "undefined") return;
  const rootFontPx = readRootFontPx();
  const maxPx = maxSingleOrderDockPx(isPhone, rootFontPx);
  if (!Number.isFinite(heightPx) || heightPx < 150 || heightPx > maxPx) return;
  const storageKey = isPhone
    ? SINGLE_ORDER_DOCK_HEIGHT_PHONE_STORAGE_KEY
    : SINGLE_ORDER_DOCK_HEIGHT_STORAGE_KEY;
  try {
    window.localStorage.setItem(
      storageKey,
      JSON.stringify({ fontPx: rootFontPx, heightPx: Math.round(heightPx) }),
    );
  } catch {
    /* ignore */
  }
}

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
  const hasUserResizedRef = useRef(false);
  const lastUnlockedLayoutRef = useRef<Layout>(DEFAULT_TERMINAL_LAYOUT);
  const toggleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const toggleCleanupRef = useRef<(() => void) | null>(null);
  const pendingExpandPanelPxRef = useRef<number | null>(null);
  const lastMeasuredDockPxRef = useRef<number | null>(null);
  const isDockHeightLockedRef = useRef(false);
  const [dockStrip, setDockStrip] = useState(34);
  const [chartMin, setChartMin] = useState<"28%" | "40%">("40%");
  const [viewportWidth, setViewportWidth] = useState(1440);
  const [chartVisibleBars, setChartVisibleBars] = useState(140);
  const [rightMarginPreset, setRightMarginPreset] = useState<RightMarginPreset>(
    DEFAULT_RIGHT_MARGIN_PRESET,
  );
  const rightMarginPresetRef = useRef<RightMarginPreset>(DEFAULT_RIGHT_MARGIN_PRESET);
  const [chartExtraRightBars, setChartExtraRightBars] = useState(() =>
    rightMarginBarsForWidth(1440, DEFAULT_RIGHT_MARGIN_PRESET),
  );
  const dockStripRef = useRef(34);

  const applyOpenDockFit = useCallback(
    (measuredPx: number, options?: { forceGrowOnly?: boolean; forceExact?: boolean }) => {
      if (!Number.isFinite(measuredPx) || measuredPx < 150) return;
      const isPhone =
        typeof window !== "undefined" &&
        isPhoneLayoutViewport(window.innerWidth, window.innerHeight);
      const phoneOuterPadPx = isPhone ? MOBILE_DOCK_CHROME_PX : 0;
      const groupEl =
        typeof document !== "undefined"
          ? document.getElementById("desk-terminal-layout")
          : null;
      const groupH = groupEl ? groupEl.getBoundingClientRect().height : 0;
      const maxPct = isPhone ? 0.56 : 0.48;
      const maxPanelPx =
        groupH > 0
          ? Math.max(dockStripRef.current + phoneOuterPadPx + 80, Math.floor(groupH * maxPct))
          : measuredPx + phoneOuterPadPx;
      const maxAllowedPx = Math.max(dockStripRef.current + 80, maxPanelPx - phoneOuterPadPx);
      const targetPx = Math.min(Math.max(Math.round(measuredPx), dockStripRef.current + 56), maxAllowedPx);
      const desiredPanelPx = targetPx + phoneOuterPadPx;
      saveSingleOrderDockPx(targetPx, isPhone);
      if (groupH > 0) {
        const bottomPct = Math.min(
          isPhone ? 56 : 48,
          Math.max(12, Math.round((desiredPanelPx / groupH) * 1000) / 10),
        );
        if (!hasUserResizedRef.current) {
          lastUnlockedLayoutRef.current = { chart: 100 - bottomPct, bottom: bottomPct };
        }
      }
      const panel = bottomPanelRef.current;
      if (!panel || isChartMaximizedRef.current) {
        return;
      }
      if (isTogglingMaximizeRef.current) {
        if (!hasUserResizedRef.current || options?.forceExact) {
          pendingExpandPanelPxRef.current = desiredPanelPx;
        }
        return;
      }
      const currentPx = panel.getSize().inPixels;
      const forceExact = options?.forceExact ?? isDockHeightLockedRef.current;
      if (forceExact) {
        if (Math.abs(currentPx - desiredPanelPx) > 1) {
          panel.resize(`${desiredPanelPx}px`);
        }
      } else if (options?.forceGrowOnly) {
        if (currentPx < desiredPanelPx - 1) {
          panel.resize(`${desiredPanelPx}px`);
        }
      } else if (Math.abs(currentPx - desiredPanelPx) > 1) {
        panel.resize(`${desiredPanelPx}px`);
      }
    },
    [bottomPanelRef],
  );

  const setDockHeightLocked = useCallback(
    (locked: boolean) => {
      const prev = isDockHeightLockedRef.current;
      isDockHeightLockedRef.current = locked;
      if (locked && !isChartMaximizedRef.current && lastMeasuredDockPxRef.current !== null) {
        applyOpenDockFit(lastMeasuredDockPxRef.current, { forceExact: true });
      } else if (locked && !prev && !isChartMaximizedRef.current) {
        const isPhone =
          typeof window !== "undefined" &&
          isPhoneLayoutViewport(window.innerWidth, window.innerHeight);
        applyOpenDockFit(resolveDefaultSingleOrderDockPx(isPhone), { forceExact: true });
      }
    },
    [applyOpenDockFit],
  );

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
      const strip = dockStripPx(width, height, coarse, readRootFontPx());
      const preset = rightMarginPresetRef.current;
      dockStripRef.current = strip;
      setDockStrip(strip);
      setChartMin(chartPanelMinSize(width, height));
      setViewportWidth((prev) => (prev === width ? prev : width));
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
        const raw = window.localStorage.getItem(key);
        if (raw) {
          const parsed = JSON.parse(raw) as Record<string, unknown>;
          if (
            parsed &&
            typeof parsed.chart === "number" &&
            typeof parsed.bottom === "number" &&
            Number.isFinite(parsed.chart) &&
            Number.isFinite(parsed.bottom)
          ) {
            const nextLayout = { chart: parsed.chart, bottom: parsed.bottom };
            hasUserResizedRef.current = true;
            if (parsed.bottom > 8) {
              lastUnlockedLayoutRef.current = nextLayout;
            }
            panelGroupRef.current?.setLayout(nextLayout);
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
        const groupEl =
          typeof document !== "undefined"
            ? document.getElementById("desk-terminal-layout")
            : null;
        const groupH = groupEl ? groupEl.getBoundingClientRect().height : 0;
        const defaultDockPx = resolveDefaultSingleOrderDockPx();
        const bottomPct =
          groupH > 0
            ? Math.min(25, Math.max(12, Math.round((defaultDockPx / groupH) * 1000) / 10))
            : DEFAULT_TERMINAL_LAYOUT.bottom;
        const defaultLayout = { chart: 100 - bottomPct, bottom: bottomPct };
        hasUserResizedRef.current = false;
        lastUnlockedLayoutRef.current = defaultLayout;
        panelGroupRef.current?.setLayout(defaultLayout);
        if (groupH > defaultDockPx * 2) {
          bottomPanelRef.current?.resize(`${defaultDockPx}px`);
        } else if (groupH <= 0 && typeof window !== "undefined") {
          window.requestAnimationFrame(() => {
            if (hasUserResizedRef.current || isChartMaximizedRef.current) return;
            const el = document.getElementById("desk-terminal-layout");
            const h = el ? el.getBoundingClientRect().height : 0;
            const px = resolveDefaultSingleOrderDockPx();
            if (h > px * 2) {
              bottomPanelRef.current?.resize(`${px}px`);
            }
          });
        }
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
    let widthRafId: number | null = null;
    let settingsRafId: number | null = null;
    const onResizeWidth = () => {
      if (widthRafId !== null) return;
      widthRafId = window.requestAnimationFrame(() => {
        widthRafId = null;
        const w = window.innerWidth;
        const h = window.innerHeight;
        const coarse = window.matchMedia("(pointer: coarse)").matches;
        const strip = dockStripPx(w, h, coarse, readRootFontPx());
        dockStripRef.current = strip;
        setDockStrip((prev) => (prev === strip ? prev : strip));
        setViewportWidth((prev) => (prev === w ? prev : w));
        if (!isChartMaximizedRef.current && lastMeasuredDockPxRef.current !== null) {
          applyOpenDockFit(lastMeasuredDockPxRef.current, {
            forceExact: isDockHeightLockedRef.current,
            forceGrowOnly: hasUserResizedRef.current,
          });
        }
      });
    };
    const onSettingsChanged = () => {
      if (settingsRafId !== null) window.cancelAnimationFrame(settingsRafId);
      settingsRafId = window.requestAnimationFrame(() => {
        settingsRafId = null;
        const w = window.innerWidth;
        const h = window.innerHeight;
        const coarse = window.matchMedia("(pointer: coarse)").matches;
        const phone = isPhoneLayoutViewport(w, h);
        const strip = dockStripPx(w, h, coarse, readRootFontPx());
        dockStripRef.current = strip;
        setDockStrip((prev) => (prev === strip ? prev : strip));
        if (isChartMaximizedRef.current) return;
        const target = lastMeasuredDockPxRef.current ?? resolveDefaultSingleOrderDockPx(phone);
        applyOpenDockFit(target, {
          forceExact: isDockHeightLockedRef.current,
          forceGrowOnly: hasUserResizedRef.current,
        });
      });
    };
    widthQuery.addEventListener("change", applySavedLayout);
    heightQuery.addEventListener("change", applySavedLayout);
    coarseQuery.addEventListener("change", applySavedLayout);
    barsPhone.addEventListener("change", onBars);
    barsDesk.addEventListener("change", onBars);
    window.addEventListener("resize", onResizeWidth, { passive: true });
    window.addEventListener("charterm:settings-changed", onSettingsChanged);
    return () => {
      if (widthRafId !== null) {
        window.cancelAnimationFrame(widthRafId);
      }
      if (settingsRafId !== null) {
        window.cancelAnimationFrame(settingsRafId);
      }
      widthQuery.removeEventListener("change", applySavedLayout);
      heightQuery.removeEventListener("change", applySavedLayout);
      coarseQuery.removeEventListener("change", applySavedLayout);
      barsPhone.removeEventListener("change", onBars);
      barsDesk.removeEventListener("change", onBars);
      window.removeEventListener("resize", onResizeWidth);
      window.removeEventListener("charterm:settings-changed", onSettingsChanged);
    };
  }, [applyOpenDockFit, bottomPanelRef, ensurePanelFlexBasisZero, panelGroupRef]);

  const onLayoutChanged = useCallback((layout: Layout, meta: LayoutChangedMeta) => {
    if (!meta.isUserInteraction || isDockHeightLockedRef.current || typeof window === "undefined") return;
    const requested = meta.requestedLayout ?? layout;
    hasUserResizedRef.current = true;
    if (typeof requested.bottom === "number" && requested.bottom > 8) {
      lastUnlockedLayoutRef.current = requested;
    }
    try {
      const phone = isPhoneLayoutViewport(window.innerWidth, window.innerHeight);
      window.localStorage.setItem(
        `${TERMINAL_LAYOUT_STORAGE_KEY}:${phone ? "phone" : "desk"}`,
        JSON.stringify(requested),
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

  const runSmoothPanelGlide = useCallback(
    (
      targetBottomPx: number | null,
      mutateLayout: () => void,
      options?: { isToggle?: boolean; durationMs?: number },
    ) => {
      toggleCleanupRef.current?.();
      toggleCleanupRef.current = null;
      if (toggleTimerRef.current !== null) {
        clearTimeout(toggleTimerRef.current);
        toggleTimerRef.current = null;
      }

      ensurePanelFlexBasisZero();
      if (options?.isToggle) {
        isTogglingMaximizeRef.current = true;
      }

      const reducedMotion =
        typeof window !== "undefined" &&
        Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
      const durationMs = options?.durationMs ?? 240;

      const groupEl =
        typeof document !== "undefined"
          ? document.getElementById("desk-terminal-layout")
          : null;
      const bottomEl =
        typeof document !== "undefined" ? document.getElementById("bottom") : null;

      let shouldWaitTransition = !reducedMotion && Boolean(bottomEl);

      if (!reducedMotion && groupEl && bottomEl && targetBottomPx !== null) {
        const bottomH = bottomEl.getBoundingClientRect().height;
        const deltaPx = Math.round(bottomH - targetBottomPx);
        if (Math.abs(deltaPx) > 2) {
          notifyChartLayoutGlide({
            axis: "y",
            deltaPx,
            durationMs,
            mode: "live-resize",
          });
          groupEl.setAttribute("data-dock-animating", "true");
          // Commit transition rule before flex-grow mutates
          void groupEl.offsetHeight;
        } else {
          shouldWaitTransition = false;
        }
      }

      mutateLayout();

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
        if (options?.isToggle) {
          isTogglingMaximizeRef.current = false;
          const pendingPx = pendingExpandPanelPxRef.current;
          pendingExpandPanelPxRef.current = null;
          if (
            pendingPx !== null &&
            !isChartMaximizedRef.current &&
            !hasUserResizedRef.current
          ) {
            const p = bottomPanelRef.current;
            if (p && Math.abs(p.getSize().inPixels - pendingPx) > 1) {
              p.resize(`${pendingPx}px`);
            }
          }
        }
        notifyChartLayoutGlideEnd();
      };

      if (!shouldWaitTransition || !bottomEl) {
        finish();
        return;
      }

      const onEnd = (e: TransitionEvent) => {
        if (e.target !== bottomEl || e.propertyName !== "flex-grow") return;
        finish();
      };
      bottomEl.addEventListener("transitionend", onEnd);
      toggleCleanupRef.current = () => {
        bottomEl.removeEventListener("transitionend", onEnd);
      };
      toggleTimerRef.current = setTimeout(finish, durationMs + 40);
    },
    [ensurePanelFlexBasisZero],
  );

  const animateDockPanel = useCallback(
    (action: "expand" | "collapse") => {
      const panel = bottomPanelRef.current;
      if (!panel) return;

      const isPhone =
        typeof window !== "undefined" &&
        isPhoneLayoutViewport(window.innerWidth, window.innerHeight);
      const unlockedBottom =
        !isPhone &&
        typeof lastUnlockedLayoutRef.current.bottom === "number" &&
        lastUnlockedLayoutRef.current.bottom >= 12
          ? lastUnlockedLayoutRef.current.bottom
          : DEFAULT_TERMINAL_LAYOUT.bottom;
      const expandPct = isPhone ? 36 : unlockedBottom;
      const groupEl =
        typeof document !== "undefined"
          ? document.getElementById("desk-terminal-layout")
          : null;
      const groupH = groupEl ? groupEl.getBoundingClientRect().height : 0;
      const defaultDockPx = resolveDefaultSingleOrderDockPx(isPhone);
      const phoneOuterPadPx = isPhone ? MOBILE_DOCK_CHROME_PX : 0;
      const phoneFits =
        groupH > 0 &&
        defaultDockPx + phoneOuterPadPx <= Math.floor(groupH * 0.56);
      const defaultContentPx =
        isPhone
          ? groupH > 0
            ? phoneFits
              ? defaultDockPx
              : Math.max(dockStripRef.current + 80, Math.floor(groupH * 0.56) - phoneOuterPadPx)
            : null
          : !hasUserResizedRef.current && groupH > defaultDockPx * 2
            ? defaultDockPx
            : null;
      const collapsedTargetPx = isPhone
        ? dockStripRef.current + MOBILE_DOCK_GRIP_PX
        : dockStripRef.current;
      const targetBottomH =
        action === "expand"
          ? defaultContentPx
            ? defaultContentPx + phoneOuterPadPx
            : Math.max(groupH * (expandPct / 100), collapsedTargetPx)
          : collapsedTargetPx;

      runSmoothPanelGlide(
        targetBottomH,
        () => {
          if (action === "expand") {
            const wasCollapsed = panel.isCollapsed() || panel.getSize().asPercentage <= 6;
            panel.expand();
            if (defaultContentPx) {
              panel.resize(`${defaultContentPx + phoneOuterPadPx}px`);
            } else if (wasCollapsed || (isPhone && panel.getSize().asPercentage < 40)) {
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
              panel.resize(`${collapsedTargetPx}px`);
            }
            isChartMaximizedRef.current = true;
            setIsChartMaximized(true);
          }
        },
        { isToggle: true, durationMs: 240 },
      );
    },
    [bottomPanelRef, panelGroupRef, runSmoothPanelGlide],
  );

  const syncMeasuredDefaultDockPx = useCallback(
    (measuredPx: number) => {
      if (!Number.isFinite(measuredPx) || measuredPx < 150) return;
      lastMeasuredDockPxRef.current = measuredPx;
      applyOpenDockFit(measuredPx, {
        forceExact: isDockHeightLockedRef.current,
        forceGrowOnly: hasUserResizedRef.current,
      });
    },
    [applyOpenDockFit],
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
    const isPhone =
      typeof window !== "undefined" &&
      isPhoneLayoutViewport(window.innerWidth, window.innerHeight);
    const collapsedPx = isPhone
      ? dockStripRef.current + MOBILE_DOCK_GRIP_PX
      : dockStripRef.current;
    const isCurrentlyCollapsed = isChartMaximizedRef.current || panel.isCollapsed() || size.inPixels <= collapsedPx + 6 || size.asPercentage <= 6;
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
  };
}
