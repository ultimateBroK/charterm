"use client";

import { useEffect, useLayoutEffect, useState, type RefObject } from "react";
import type { HudPosition } from "@/components/desk/hud-position";
import { isHudPosition } from "@/components/desk/hud-position";

const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

const MOBILE_HUD_BREAKPOINT_PX = 640;
const TOP_BASE_PX = 30; // matches top-[calc(var(--desk-chart-top-inset,0px)+1.875rem)]
const BOTTOM_HUD_BASE_PX = 46; // matches bottom-[calc(var(--aurora-time-scale-height,22px)+24px)]
const BOTTOM_DRAWING_BAR_BASE_PX = 80;
const BOTTOM_POS_HUD_BASE_PX = 32; // matches bottom-8
const HORIZONTAL_GAP_PX = 8;
const VERTICAL_GAP_PX = 6;
const PRICE_AXIS_RIGHT_PX = 56;
const LEFT_EDGE_PX = 6;

export interface MobileHudElementMeasure {
  position: HudPosition;
  width: number;
  height: number;
}

export interface MobileChartHudLayoutInput {
  sceneWidth: number;
  legendStack: { width: number; height: number } | null;
  mtfHud: MobileHudElementMeasure | null;
  trendHud: MobileHudElementMeasure | null;
  positionHud: { width: number; height: number } | null;
  replayToolbar: { height: number } | null;
  drawingToolbarOpen: boolean;
}

export interface MobileChartHudOffsets {
  mtfTopPx?: number;
  mtfBottomPx?: number;
  trendTopPx?: number;
  trendBottomPx?: number;
  replayBottomPx?: number;
}

const EMPTY_OFFSETS: MobileChartHudOffsets = {};

function hudXRange(
  position: HudPosition,
  width: number,
  sceneWidth: number,
): [number, number] {
  if (position.endsWith("-left")) {
    return [LEFT_EDGE_PX, LEFT_EDGE_PX + width];
  }
  if (position.endsWith("-center")) {
    const left = Math.max(LEFT_EDGE_PX, (sceneWidth - width) / 2);
    return [left, left + width];
  }
  const right = Math.max(LEFT_EDGE_PX + width, sceneWidth - PRICE_AXIS_RIGHT_PX);
  return [Math.max(LEFT_EDGE_PX, right - width), right];
}

function overlapsX(
  a: [number, number],
  b: [number, number],
  gap = HORIZONTAL_GAP_PX,
): boolean {
  return a[0] < b[1] + gap && b[0] < a[1] + gap;
}

/**
 * Computes non-overlapping mobile (<640px) vertical offsets for floating chart HUDs
 * from their measured intrinsic sizes and dock positions.
 */
export function computeMobileChartHudOffsets(
  input: MobileChartHudLayoutInput,
): MobileChartHudOffsets {
  const {
    sceneWidth,
    legendStack,
    mtfHud,
    trendHud,
    positionHud,
    replayToolbar,
    drawingToolbarOpen,
  } = input;

  if (sceneWidth <= 0 || sceneWidth >= MOBILE_HUD_BREAKPOINT_PX) {
    return EMPTY_OFFSETS;
  }

  const occupiedTop: Array<{ x: [number, number]; top: number; bottom: number }> = [];
  if (legendStack && legendStack.width > 0 && legendStack.height > 0) {
    occupiedTop.push({
      x: [LEFT_EDGE_PX, LEFT_EDGE_PX + legendStack.width],
      top: TOP_BASE_PX,
      bottom: TOP_BASE_PX + legendStack.height,
    });
  }

  const placeTop = (hud: MobileHudElementMeasure | null): number | undefined => {
    if (!hud || !hud.position.startsWith("top-") || hud.width <= 0 || hud.height <= 0) {
      return undefined;
    }
    const xRange = hudXRange(hud.position, hud.width, sceneWidth);
    let targetTop = TOP_BASE_PX;
    for (const box of occupiedTop) {
      if (overlapsX(xRange, box.x) && targetTop < box.bottom + VERTICAL_GAP_PX) {
        targetTop = Math.ceil(box.bottom + VERTICAL_GAP_PX);
      }
    }
    occupiedTop.push({
      x: xRange,
      top: targetTop,
      bottom: targetTop + hud.height,
    });
    return targetTop > TOP_BASE_PX ? targetTop : undefined;
  };

  const mtfTopPx = placeTop(mtfHud);
  const trendTopPx = placeTop(trendHud);

  // Bottom HUDs use `bottom` offset from the bottom edge of the chart plot.
  const occupiedBottom: Array<{ x: [number, number]; bottom: number; top: number }> = [];
  const posHudBaseBottom = drawingToolbarOpen
    ? BOTTOM_DRAWING_BAR_BASE_PX
    : BOTTOM_POS_HUD_BASE_PX;

  if (positionHud && positionHud.width > 0 && positionHud.height > 0) {
    occupiedBottom.push({
      x: [LEFT_EDGE_PX, LEFT_EDGE_PX + positionHud.width],
      bottom: posHudBaseBottom,
      top: posHudBaseBottom + positionHud.height,
    });
  }

  let replayBottomPx: number | undefined;
  if (replayToolbar && replayToolbar.height > 0) {
    let targetBottom = posHudBaseBottom;
    const replayX: [number, number] = [LEFT_EDGE_PX, Math.max(LEFT_EDGE_PX, sceneWidth - LEFT_EDGE_PX)];
    for (const box of occupiedBottom) {
      if (overlapsX(replayX, box.x) && targetBottom < box.top + VERTICAL_GAP_PX) {
        targetBottom = Math.ceil(box.top + VERTICAL_GAP_PX);
      }
    }
    occupiedBottom.push({
      x: replayX,
      bottom: targetBottom,
      top: targetBottom + replayToolbar.height,
    });
    replayBottomPx = targetBottom;
  }

  const hudBaseBottom = drawingToolbarOpen ? BOTTOM_DRAWING_BAR_BASE_PX : BOTTOM_HUD_BASE_PX;
  const placeBottom = (hud: MobileHudElementMeasure | null): number | undefined => {
    if (!hud || !hud.position.startsWith("bottom-") || hud.width <= 0 || hud.height <= 0) {
      return undefined;
    }
    const xRange = hudXRange(hud.position, hud.width, sceneWidth);
    let targetBottom = hudBaseBottom;
    for (const box of occupiedBottom) {
      if (
        overlapsX(xRange, box.x) &&
        targetBottom < box.top + VERTICAL_GAP_PX &&
        targetBottom + hud.height + VERTICAL_GAP_PX > box.bottom
      ) {
        targetBottom = Math.ceil(box.top + VERTICAL_GAP_PX);
      }
    }
    occupiedBottom.push({
      x: xRange,
      bottom: targetBottom,
      top: targetBottom + hud.height,
    });
    return targetBottom > hudBaseBottom ? targetBottom : undefined;
  };

  const mtfBottomPx = placeBottom(mtfHud);
  const trendBottomPx = placeBottom(trendHud);

  return {
    mtfTopPx,
    mtfBottomPx,
    trendTopPx,
    trendBottomPx,
    replayBottomPx,
  };
}

function readHudMeasure(el: Element | null): MobileHudElementMeasure | null {
  if (!el) return null;
  const rect = el.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return null;
  const rawPos = el.getAttribute("data-hud-position");
  const position: HudPosition = isHudPosition(rawPos) ? rawPos : "top-right";
  return {
    position,
    width: rect.width,
    height: rect.height,
  };
}

function offsetsEqual(a: MobileChartHudOffsets, b: MobileChartHudOffsets): boolean {
  return (
    a.mtfTopPx === b.mtfTopPx &&
    a.mtfBottomPx === b.mtfBottomPx &&
    a.trendTopPx === b.trendTopPx &&
    a.trendBottomPx === b.trendBottomPx &&
    a.replayBottomPx === b.replayBottomPx
  );
}

export function useMobileChartHudLayout(
  sceneRef: RefObject<HTMLDivElement | null>,
  deps: {
    active: boolean;
    drawingToolbarOpen: boolean;
    indicatorLegendCollapsed: boolean;
    activeIndicatorCount: number;
    showMtfDash: boolean;
    showTrendSignals: boolean;
    showChartPositionHud: boolean;
    isReplayActive: boolean;
  },
): MobileChartHudOffsets {
  const [offsets, setOffsets] = useState<MobileChartHudOffsets>(EMPTY_OFFSETS);

  useIsomorphicLayoutEffect(() => {
    const sceneEl = sceneRef.current;
    if (!deps.active || !sceneEl) {
      setOffsets((prev) => (offsetsEqual(prev, EMPTY_OFFSETS) ? prev : EMPTY_OFFSETS));
      return;
    }

    let rafId: number | null = null;

    const measure = () => {
      const sceneWidth = sceneEl.clientWidth;
      if (sceneWidth >= MOBILE_HUD_BREAKPOINT_PX || sceneWidth <= 0) {
        setOffsets((prev) => (offsetsEqual(prev, EMPTY_OFFSETS) ? prev : EMPTY_OFFSETS));
        return;
      }

      const legendEl = sceneEl.querySelector('[data-testid="indicator-legend-stack"]');
      const legendControlsEl = sceneEl.querySelector('[data-testid="indicator-legend-controls"]');
      const legendRect = legendEl ? legendEl.getBoundingClientRect() : null;
      const legendControlsRect = legendControlsEl
        ? legendControlsEl.getBoundingClientRect()
        : null;
      const legendWidth =
        legendControlsRect && legendControlsRect.width > 0
          ? legendControlsRect.width
          : (legendRect?.width ?? 0);
      const legendHeight = legendRect?.height ?? 0;
      const mtfEl = sceneEl.querySelector('[data-testid="mtf-hud"]');
      const trendEl = sceneEl.querySelector('[data-testid="trend-signals-hud"]');
      const posHudEl =
        sceneEl.parentElement?.querySelector('[data-testid="terminal-chart-position-hud"]') ?? null;
      const posRect = posHudEl ? posHudEl.getBoundingClientRect() : null;
      const replayEl = sceneEl.querySelector('[data-testid="replay-toolbar"]');
      const replayRect = replayEl ? replayEl.getBoundingClientRect() : null;

      const next = computeMobileChartHudOffsets({
        sceneWidth,
        legendStack:
          legendWidth > 0 && legendHeight > 0
            ? { width: legendWidth, height: legendHeight }
            : null,
        mtfHud: readHudMeasure(mtfEl),
        trendHud: readHudMeasure(trendEl),
        positionHud:
          posRect && posRect.width > 0 && posRect.height > 0
            ? { width: posRect.width, height: posRect.height }
            : null,
        replayToolbar:
          replayRect && replayRect.height > 0 ? { height: replayRect.height } : null,
        drawingToolbarOpen: deps.drawingToolbarOpen,
      });

      setOffsets((prev) => (offsetsEqual(prev, next) ? prev : next));
    };

    const scheduleMeasure = () => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = null;
        measure();
      });
    };

    measure();

    if (typeof ResizeObserver === "undefined") {
      window.addEventListener("resize", scheduleMeasure);
      return () => {
        if (rafId !== null) window.cancelAnimationFrame(rafId);
        window.removeEventListener("resize", scheduleMeasure);
      };
    }

    const observer = new ResizeObserver(scheduleMeasure);
    observer.observe(sceneEl);
    for (const selector of [
      '[data-testid="indicator-legend-stack"]',
      '[data-testid="mtf-hud"]',
      '[data-testid="trend-signals-hud"]',
      '[data-testid="replay-toolbar"]',
    ]) {
      const target = sceneEl.querySelector(selector);
      if (target) observer.observe(target);
    }
    const posTarget = sceneEl.parentElement?.querySelector(
      '[data-testid="terminal-chart-position-hud"]',
    );
    if (posTarget) observer.observe(posTarget);

    const mutationObserver = new MutationObserver(scheduleMeasure);
    mutationObserver.observe(sceneEl, {
      attributes: true,
      attributeFilter: ["data-hud-position", "aria-expanded"],
      subtree: true,
    });

    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      observer.disconnect();
      mutationObserver.disconnect();
    };
  }, [
    sceneRef,
    deps.active,
    deps.drawingToolbarOpen,
    deps.indicatorLegendCollapsed,
    deps.activeIndicatorCount,
    deps.showMtfDash,
    deps.showTrendSignals,
    deps.showChartPositionHud,
    deps.isReplayActive,
  ]);

  return offsets;
}
