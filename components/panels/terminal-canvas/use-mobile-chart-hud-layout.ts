"use client";

import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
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
const HUD_STACK_ORDER_STORAGE_KEY = "charterm:hud-stack-order";

export type DockableHudId = "mtf" | "trend" | "orb";

const DEFAULT_HUD_TIE_BREAK: Record<DockableHudId, number> = {
  mtf: 1,
  trend: 2,
  orb: 3,
};

export interface MobileHudElementMeasure {
  position: HudPosition;
  width: number;
  height: number;
}

export interface DesktopHudElementMeasure {
  id: DockableHudId;
  position: HudPosition;
  width: number;
  height: number;
  /** Natural CSS `top` (for top-*) or `bottom` (for bottom-*) in px before stacking margin. */
  baseEdgePx: number;
  /** Optional measured horizontal range inside the chart scene (unaffected by transform). */
  xRange?: [number, number];
}

export interface HudArrivalOrder {
  mtf?: number;
  trend?: number;
  orb?: number;
}

export interface MobileChartHudLayoutInput {
  sceneWidth: number;
  legendStack: { width: number; height: number } | null;
  mtfHud: MobileHudElementMeasure | null;
  trendHud: MobileHudElementMeasure | null;
  orbHud?: MobileHudElementMeasure | null;
  positionHud: { width: number; height: number } | null;
  replayToolbar: { height: number } | null;
  drawingToolbarOpen: boolean;
  /** Monotonic arrival sequence per HUD at its current dock slot (smaller = arrived first). */
  arrivalOrder?: HudArrivalOrder;
}

export interface MobileChartHudOffsets {
  mtfTopPx?: number;
  mtfBottomPx?: number;
  trendTopPx?: number;
  trendBottomPx?: number;
  orbTopPx?: number;
  orbBottomPx?: number;
  replayBottomPx?: number;
  /** Desktop (>=640px) relative stacking margin-top / margin-bottom deltas in px. */
  mtfStackPx?: number;
  trendStackPx?: number;
  orbStackPx?: number;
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

function sortByArrival<T extends { id: DockableHudId }>(
  items: T[],
  arrivalOrder?: HudArrivalOrder,
): T[] {
  return [...items].sort((a, b) => {
    const oa = arrivalOrder?.[a.id] ?? DEFAULT_HUD_TIE_BREAK[a.id];
    const ob = arrivalOrder?.[b.id] ?? DEFAULT_HUD_TIE_BREAK[b.id];
    if (oa !== ob) return oa - ob;
    return DEFAULT_HUD_TIE_BREAK[a.id] - DEFAULT_HUD_TIE_BREAK[b.id];
  });
}

function resolveStackedEdgeOffset(
  baseEdge: number,
  height: number,
  xRange: [number, number],
  occupied: Array<{ x: [number, number]; start: number; end: number }>,
): number {
  let target = baseEdge;
  let moved = true;
  while (moved) {
    moved = false;
    for (const box of occupied) {
      if (!overlapsX(xRange, box.x)) continue;
      if (target < box.end + VERTICAL_GAP_PX && target + height + VERTICAL_GAP_PX > box.start) {
        target = Math.ceil(box.end + VERTICAL_GAP_PX);
        moved = true;
      }
    }
  }
  return target;
}

/**
 * Computes arrival-order-aware desktop (>=640px) relative stacking margins so HUDs
 * sharing an anchor or overlapping horizontally never collide. The HUD that arrived
 * first stays anchored; later arrivals stack away from the edge (down on top-*, up on bottom-*).
 */
export function computeDesktopHudStackOffsets(
  sceneWidth: number,
  huds: DesktopHudElementMeasure[],
  arrivalOrder?: HudArrivalOrder,
): Pick<MobileChartHudOffsets, "mtfStackPx" | "trendStackPx" | "orbStackPx"> {
  if (sceneWidth <= 0 || huds.length <= 1) return {};

  const ordered = sortByArrival(
    huds.filter((h) => h.width > 0 && h.height > 0),
    arrivalOrder,
  );

  const occupiedTop: Array<{ x: [number, number]; start: number; end: number }> = [];
  const occupiedBottom: Array<{ x: [number, number]; start: number; end: number }> = [];
  const result: Pick<MobileChartHudOffsets, "mtfStackPx" | "trendStackPx" | "orbStackPx"> = {};

  for (const hud of ordered) {
    const isTop = hud.position.startsWith("top-");
    const occupied = isTop ? occupiedTop : occupiedBottom;
    const xRange = hud.xRange ?? hudXRange(hud.position, hud.width, sceneWidth);
    const target = resolveStackedEdgeOffset(hud.baseEdgePx, hud.height, xRange, occupied);
    occupied.push({ x: xRange, start: target, end: target + hud.height });
    const delta = Math.max(0, Math.round(target - hud.baseEdgePx));
    if (delta > 0) {
      if (hud.id === "mtf") result.mtfStackPx = delta;
      else if (hud.id === "trend") result.trendStackPx = delta;
      else if (hud.id === "orb") result.orbStackPx = delta;
    }
  }

  return result;
}

/**
 * Computes non-overlapping mobile (<640px) vertical offsets for floating chart HUDs
 * from their measured intrinsic sizes, dock positions, and arrival order.
 */
export function computeMobileChartHudOffsets(
  input: MobileChartHudLayoutInput,
): MobileChartHudOffsets {
  const {
    sceneWidth,
    legendStack,
    mtfHud,
    trendHud,
    orbHud = null,
    positionHud,
    replayToolbar,
    drawingToolbarOpen,
    arrivalOrder,
  } = input;

  if (sceneWidth <= 0 || sceneWidth >= MOBILE_HUD_BREAKPOINT_PX) {
    return EMPTY_OFFSETS;
  }

  const movableHuds = sortByArrival(
    [
      mtfHud ? { id: "mtf" as const, ...mtfHud } : null,
      trendHud ? { id: "trend" as const, ...trendHud } : null,
      orbHud ? { id: "orb" as const, ...orbHud } : null,
    ].filter((h): h is { id: DockableHudId } & MobileHudElementMeasure => h !== null),
    arrivalOrder,
  );

  const occupiedTop: Array<{ x: [number, number]; start: number; end: number }> = [];
  if (legendStack && legendStack.width > 0 && legendStack.height > 0) {
    occupiedTop.push({
      x: [LEFT_EDGE_PX, LEFT_EDGE_PX + legendStack.width],
      start: TOP_BASE_PX,
      end: TOP_BASE_PX + legendStack.height,
    });
  }

  const topOffsets: Partial<Record<DockableHudId, number>> = {};
  for (const hud of movableHuds) {
    if (!hud.position.startsWith("top-") || hud.width <= 0 || hud.height <= 0) continue;
    const xRange = hudXRange(hud.position, hud.width, sceneWidth);
    const targetTop = resolveStackedEdgeOffset(TOP_BASE_PX, hud.height, xRange, occupiedTop);
    occupiedTop.push({ x: xRange, start: targetTop, end: targetTop + hud.height });
    if (targetTop > TOP_BASE_PX) {
      topOffsets[hud.id] = targetTop;
    }
  }

  // Bottom HUDs use `bottom` offset from the bottom edge of the chart plot.
  const occupiedBottom: Array<{ x: [number, number]; start: number; end: number }> = [];
  const posHudBaseBottom = drawingToolbarOpen
    ? BOTTOM_DRAWING_BAR_BASE_PX
    : BOTTOM_POS_HUD_BASE_PX;

  if (positionHud && positionHud.width > 0 && positionHud.height > 0) {
    occupiedBottom.push({
      x: [LEFT_EDGE_PX, LEFT_EDGE_PX + positionHud.width],
      start: posHudBaseBottom,
      end: posHudBaseBottom + positionHud.height,
    });
  }

  let replayBottomPx: number | undefined;
  if (replayToolbar && replayToolbar.height > 0) {
    const replayX: [number, number] = [LEFT_EDGE_PX, Math.max(LEFT_EDGE_PX, sceneWidth - LEFT_EDGE_PX)];
    const targetBottom = resolveStackedEdgeOffset(
      posHudBaseBottom,
      replayToolbar.height,
      replayX,
      occupiedBottom,
    );
    occupiedBottom.push({
      x: replayX,
      start: targetBottom,
      end: targetBottom + replayToolbar.height,
    });
    replayBottomPx = targetBottom;
  }

  const hudBaseBottom = drawingToolbarOpen ? BOTTOM_DRAWING_BAR_BASE_PX : BOTTOM_HUD_BASE_PX;
  const bottomOffsets: Partial<Record<DockableHudId, number>> = {};
  for (const hud of movableHuds) {
    if (!hud.position.startsWith("bottom-") || hud.width <= 0 || hud.height <= 0) continue;
    const xRange = hudXRange(hud.position, hud.width, sceneWidth);
    const targetBottom = resolveStackedEdgeOffset(hudBaseBottom, hud.height, xRange, occupiedBottom);
    occupiedBottom.push({ x: xRange, start: targetBottom, end: targetBottom + hud.height });
    if (targetBottom > hudBaseBottom) {
      bottomOffsets[hud.id] = targetBottom;
    }
  }

  return {
    mtfTopPx: topOffsets.mtf,
    mtfBottomPx: bottomOffsets.mtf,
    trendTopPx: topOffsets.trend,
    trendBottomPx: bottomOffsets.trend,
    orbTopPx: topOffsets.orb,
    orbBottomPx: bottomOffsets.orb,
    replayBottomPx,
  };
}

function readHudPosition(el: Element): HudPosition {
  const rawPos = el.getAttribute("data-hud-position");
  return isHudPosition(rawPos) ? rawPos : "top-right";
}

function readHudMeasure(el: Element | null): MobileHudElementMeasure | null {
  if (!el) return null;
  const htmlEl = el as HTMLElement;
  const width = htmlEl.offsetWidth || el.getBoundingClientRect().width;
  const height = htmlEl.offsetHeight || el.getBoundingClientRect().height;
  if (width <= 0 || height <= 0) return null;
  return {
    position: readHudPosition(el),
    width,
    height,
  };
}

function readDesktopHudMeasure(
  id: DockableHudId,
  el: Element | null,
  sceneWidth: number,
): DesktopHudElementMeasure | null {
  if (!el) return null;
  const htmlEl = el as HTMLElement;
  const width = htmlEl.offsetWidth || el.getBoundingClientRect().width;
  const height = htmlEl.offsetHeight || el.getBoundingClientRect().height;
  if (width <= 0 || height <= 0) return null;

  const position = readHudPosition(el);
  const cs = window.getComputedStyle(htmlEl);
  const isTop = position.startsWith("top-");
  const rawEdge = isTop ? parseFloat(cs.top) : parseFloat(cs.bottom);
  const baseEdgePx = Number.isFinite(rawEdge) ? rawEdge : isTop ? TOP_BASE_PX : BOTTOM_HUD_BASE_PX;

  let xRange: [number, number] | undefined;
  const rawLeft = cs.left;
  const rawRight = cs.right;
  if (position.endsWith("-left") && rawLeft && rawLeft !== "auto") {
    const left = parseFloat(rawLeft);
    if (Number.isFinite(left)) xRange = [left, left + width];
  } else if (position.endsWith("-right") && rawRight && rawRight !== "auto") {
    const rightInset = parseFloat(rawRight);
    if (Number.isFinite(rightInset)) {
      const right = Math.max(width, sceneWidth - rightInset);
      xRange = [Math.max(0, right - width), right];
    }
  } else if (position.endsWith("-center")) {
    const left = Math.max(0, (sceneWidth - width) / 2);
    xRange = [left, left + width];
  }

  return { id, position, width, height, baseEdgePx, xRange };
}

function offsetsEqual(a: MobileChartHudOffsets, b: MobileChartHudOffsets): boolean {
  return (
    a.mtfTopPx === b.mtfTopPx &&
    a.mtfBottomPx === b.mtfBottomPx &&
    a.trendTopPx === b.trendTopPx &&
    a.trendBottomPx === b.trendBottomPx &&
    a.orbTopPx === b.orbTopPx &&
    a.orbBottomPx === b.orbBottomPx &&
    a.replayBottomPx === b.replayBottomPx &&
    a.mtfStackPx === b.mtfStackPx &&
    a.trendStackPx === b.trendStackPx &&
    a.orbStackPx === b.orbStackPx
  );
}

interface PersistedStackState {
  nextSeq: number;
  order: Partial<Record<DockableHudId, number>>;
  positions: Partial<Record<DockableHudId, HudPosition>>;
}

function loadStackState(): PersistedStackState {
  try {
    const raw = window.localStorage.getItem(HUD_STACK_ORDER_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedStackState>;
      if (parsed && typeof parsed === "object" && typeof parsed.nextSeq === "number") {
        return {
          nextSeq: Math.max(1, Math.floor(parsed.nextSeq)),
          order: parsed.order && typeof parsed.order === "object" ? parsed.order : {},
          positions: parsed.positions && typeof parsed.positions === "object" ? parsed.positions : {},
        };
      }
    }
  } catch {
    /* ignore storage errors */
  }
  return { nextSeq: 1, order: {}, positions: {} };
}

function saveStackState(state: PersistedStackState): void {
  try {
    window.localStorage.setItem(HUD_STACK_ORDER_STORAGE_KEY, JSON.stringify(state));
  } catch {
    /* ignore storage errors */
  }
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
    showOrbHud?: boolean;
    showChartPositionHud: boolean;
    isReplayActive: boolean;
  },
): MobileChartHudOffsets {
  const [offsets, setOffsets] = useState<MobileChartHudOffsets>(EMPTY_OFFSETS);
  const stackStateRef = useRef<PersistedStackState | null>(null);

  useIsomorphicLayoutEffect(() => {
    const sceneEl = sceneRef.current;
    if (!deps.active || !sceneEl) {
      setOffsets((prev) => (offsetsEqual(prev, EMPTY_OFFSETS) ? prev : EMPTY_OFFSETS));
      return;
    }

    if (stackStateRef.current === null) {
      stackStateRef.current = loadStackState();
    }

    const syncArrivalOrder = (
      present: Array<{ id: DockableHudId; position: HudPosition }>,
    ): HudArrivalOrder => {
      const state = stackStateRef.current!;
      let changed = false;
      const presentIds = new Set<DockableHudId>();
      for (const item of present) {
        presentIds.add(item.id);
        const prevPos = state.positions[item.id];
        if (prevPos !== item.position || typeof state.order[item.id] !== "number") {
          state.positions[item.id] = item.position;
          state.order[item.id] = state.nextSeq++;
          changed = true;
        }
      }
      // Drop disappeared HUDs so when they reappear they stack on top of whatever stayed put.
      for (const id of ["mtf", "trend", "orb"] as const) {
        if (!presentIds.has(id) && state.positions[id] !== undefined) {
          delete state.positions[id];
          delete state.order[id];
          changed = true;
        }
      }
      if (changed) saveStackState(state);
      return state.order;
    };

    let rafId: number | null = null;

    const measure = () => {
      const sceneWidth = sceneEl.clientWidth;
      if (sceneWidth <= 0) {
        setOffsets((prev) => (offsetsEqual(prev, EMPTY_OFFSETS) ? prev : EMPTY_OFFSETS));
        return;
      }

      const mtfEl = sceneEl.querySelector('[data-testid="mtf-hud"]');
      const trendEl = sceneEl.querySelector('[data-testid="trend-signals-hud"]');
      const orbEl = sceneEl.querySelector('[data-testid="orb-indicator-hud"]');

      if (sceneWidth >= MOBILE_HUD_BREAKPOINT_PX) {
        const desktopHuds = [
          readDesktopHudMeasure("mtf", mtfEl, sceneWidth),
          readDesktopHudMeasure("trend", trendEl, sceneWidth),
          readDesktopHudMeasure("orb", orbEl, sceneWidth),
        ].filter((h): h is DesktopHudElementMeasure => h !== null);

        const arrivalOrder = syncArrivalOrder(
          desktopHuds.map((h) => ({ id: h.id, position: h.position })),
        );
        const next = computeDesktopHudStackOffsets(sceneWidth, desktopHuds, arrivalOrder);
        setOffsets((prev) => (offsetsEqual(prev, next) ? prev : next));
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
      const mtfHud = readHudMeasure(mtfEl);
      const trendHud = readHudMeasure(trendEl);
      const orbHud = readHudMeasure(orbEl);
      const posHudEl =
        sceneEl.parentElement?.querySelector('[data-testid="terminal-chart-position-hud"]') ?? null;
      const posRect = posHudEl ? posHudEl.getBoundingClientRect() : null;
      const replayEl = sceneEl.querySelector('[data-testid="replay-toolbar"]');
      const replayRect = replayEl ? replayEl.getBoundingClientRect() : null;

      const present: Array<{ id: DockableHudId; position: HudPosition }> = [];
      if (mtfHud) present.push({ id: "mtf", position: mtfHud.position });
      if (trendHud) present.push({ id: "trend", position: trendHud.position });
      if (orbHud) present.push({ id: "orb", position: orbHud.position });
      const arrivalOrder = syncArrivalOrder(present);

      const next = computeMobileChartHudOffsets({
        sceneWidth,
        legendStack:
          legendWidth > 0 && legendHeight > 0
            ? { width: legendWidth, height: legendHeight }
            : null,
        mtfHud,
        trendHud,
        orbHud,
        positionHud:
          posRect && posRect.width > 0 && posRect.height > 0
            ? { width: posRect.width, height: posRect.height }
            : null,
        replayToolbar:
          replayRect && replayRect.height > 0 ? { height: replayRect.height } : null,
        drawingToolbarOpen: deps.drawingToolbarOpen,
        arrivalOrder,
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
      '[data-testid="orb-indicator-hud"]',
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
    deps.showOrbHud,
    deps.showChartPositionHud,
    deps.isReplayActive,
  ]);

  return offsets;
}
