import {
  logicalToScreenX,
  priceToScreenY,
  timeToLogical,
} from "../spatial-math";
import type { ViewportState } from "../types";
import {
  getDrawingHandlePositions,
  getTextNoteLayout,
  resolveChannelScreenGeometry,
  resolveSegmentScreenEndpoints,
} from "./geometry";
import type { ChartDrawing, DrawingHit } from "./types";

function pointToSegmentDistSq(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return (px - x1) ** 2 + (py - y1) ** 2;
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
  const projX = x1 + t * dx;
  const projY = y1 + t * dy;
  return (px - projX) ** 2 + (py - projY) ** 2;
}

export function hitTestDrawings(
  screenX: number,
  screenY: number,
  drawings: ChartDrawing[],
  viewport: ViewportState,
  times: Float64Array,
  plotHeight: number,
): DrawingHit | null {
  if (drawings.length === 0) return null;
  const { plotWidth } = viewport.dimensions;

  // 1. Anchor handles (highest priority; hidden drawings are skipped)
  for (let i = drawings.length - 1; i >= 0; i--) {
    const d = drawings[i]!;
    if (d.visible === false) continue;
    const handles = getDrawingHandlePositions(d, viewport, times, plotHeight);
    for (const h of handles) {
      if (Math.hypot(screenX - h.x, screenY - h.y) <= 10) {
        return { drawingId: d.id, handle: h.handle };
      }
    }
  }

  // 2. Crisp lines, paths, brushes, and text notes before filled box interiors
  for (let i = drawings.length - 1; i >= 0; i--) {
    const d = drawings[i]!;
    if (d.visible === false) continue;
    const y1 = priceToScreenY(d.p1, viewport.priceRange, plotHeight);

    if (d.type === "text") {
      const x1 = logicalToScreenX(timeToLogical(d.t1, times), viewport.logicalRange, plotWidth);
      const layout = getTextNoteLayout(d.label || "Note", d.fontSize ?? "md");
      const bx = x1 - layout.w / 2;
      const by = y1 - layout.h / 2;
      if (
        screenX >= bx - 4 &&
        screenX <= bx + layout.w + 4 &&
        screenY >= by - 4 &&
        screenY <= by + layout.h + 4
      ) {
        return { drawingId: d.id, handle: "body" };
      }
      continue;
    }

    if ((d.type === "path" || d.type === "brush") && d.points && d.points.length >= 2) {
      for (let idx = 0; idx < d.points.length - 1; idx++) {
        const a = d.points[idx]!;
        const b = d.points[idx + 1]!;
        const ax = logicalToScreenX(timeToLogical(a.time, times), viewport.logicalRange, plotWidth);
        const ay = priceToScreenY(a.price, viewport.priceRange, plotHeight);
        const bx = logicalToScreenX(timeToLogical(b.time, times), viewport.logicalRange, plotWidth);
        const by = priceToScreenY(b.price, viewport.priceRange, plotHeight);
        if (pointToSegmentDistSq(screenX, screenY, ax, ay, bx, by) <= 49) {
          return { drawingId: d.id, handle: "body" };
        }
      }
      continue;
    }

    if (d.type === "horizontal") {
      if (Math.abs(screenY - y1) <= 6) {
        return { drawingId: d.id, handle: "body" };
      }
      continue;
    }

    if (d.type === "horizontal_ray") {
      const x1 = logicalToScreenX(timeToLogical(d.t1, times), viewport.logicalRange, plotWidth);
      if (screenX >= x1 - 6 && Math.abs(screenY - y1) <= 6) {
        return { drawingId: d.id, handle: "body" };
      }
      continue;
    }

    if (d.type === "vertical") {
      const x1 = logicalToScreenX(timeToLogical(d.t1, times), viewport.logicalRange, plotWidth);
      if (Math.abs(screenX - x1) <= 6) {
        return { drawingId: d.id, handle: "body" };
      }
      continue;
    }

    if (d.type === "crossline") {
      const x1 = logicalToScreenX(timeToLogical(d.t1, times), viewport.logicalRange, plotWidth);
      if (Math.abs(screenY - y1) <= 6 || Math.abs(screenX - x1) <= 6) {
        return { drawingId: d.id, handle: "body" };
      }
      continue;
    }

    if (d.type === "channel" && d.t2 != null && d.p2 != null && d.p3 != null) {
      const x1 = logicalToScreenX(timeToLogical(d.t1, times), viewport.logicalRange, plotWidth);
      const x2 = logicalToScreenX(timeToLogical(d.t2, times), viewport.logicalRange, plotWidth);
      const y2 = priceToScreenY(d.p2, viewport.priceRange, plotHeight);
      const y3AtT1 = priceToScreenY(d.p3, viewport.priceRange, plotHeight);
      const geom = resolveChannelScreenGeometry(
        x1,
        y1,
        x2,
        y2,
        y3AtT1,
        plotWidth,
        plotHeight,
        Boolean(d.extendLeft),
        Boolean(d.extendRight),
      );
      if (
        pointToSegmentDistSq(screenX, screenY, geom.sx1, geom.sy1, geom.sx2, geom.sy2) <= 49 ||
        pointToSegmentDistSq(
          screenX,
          screenY,
          geom.sx1,
          geom.sy1 + geom.dy,
          geom.sx2,
          geom.sy2 + geom.dy,
        ) <= 49
      ) {
        return { drawingId: d.id, handle: "body" };
      }
      continue;
    }

    if (d.type !== "trendline" && d.type !== "ray" && d.type !== "extended_line" && d.type !== "arrow") continue;
    if (d.t2 == null || d.p2 == null) continue;
    const x1 = logicalToScreenX(timeToLogical(d.t1, times), viewport.logicalRange, plotWidth);
    const x2 = logicalToScreenX(timeToLogical(d.t2, times), viewport.logicalRange, plotWidth);
    const y2 = priceToScreenY(d.p2, viewport.priceRange, plotHeight);

    const { sx1, sy1, sx2, sy2 } = resolveSegmentScreenEndpoints(
      x1,
      y1,
      x2,
      y2,
      plotWidth,
      plotHeight,
      d.type === "extended_line" || Boolean(d.extendLeft),
      d.type === "ray" || d.type === "extended_line" || Boolean(d.extendRight),
    );
    if (pointToSegmentDistSq(screenX, screenY, sx1, sy1, sx2, sy2) <= 49) {
      return { drawingId: d.id, handle: "body" };
    }
  }

  // 3. Filled zones (FVG/Fib boxes, Channels, and R:R position planners)
  for (let i = drawings.length - 1; i >= 0; i--) {
    const d = drawings[i]!;
    if (d.visible === false) continue;
    if (
      d.type !== "fvg_box" &&
      d.type !== "rect" &&
      d.type !== "fib_retracement" &&
      d.type !== "channel" &&
      d.type !== "position_long" &&
      d.type !== "position_short"
    ) {
      continue;
    }
    if (d.t2 == null) continue;
    const y1 = priceToScreenY(d.p1, viewport.priceRange, plotHeight);
    const x1 = logicalToScreenX(timeToLogical(d.t1, times), viewport.logicalRange, plotWidth);
    const x2 = logicalToScreenX(timeToLogical(d.t2, times), viewport.logicalRange, plotWidth);

    if (d.type === "channel" && d.p2 != null && d.p3 != null) {
      const y2 = priceToScreenY(d.p2, viewport.priceRange, plotHeight);
      const y3AtT1 = priceToScreenY(d.p3, viewport.priceRange, plotHeight);
      const geom = resolveChannelScreenGeometry(
        x1,
        y1,
        x2,
        y2,
        y3AtT1,
        plotWidth,
        plotHeight,
        Boolean(d.extendLeft),
        Boolean(d.extendRight),
      );
      const minX = Math.min(geom.sx1, geom.sx2);
      const maxX = Math.max(geom.sx1, geom.sx2);
      if (screenX >= minX - 4 && screenX <= maxX + 4 && Math.abs(geom.sx2 - geom.sx1) > 1e-3) {
        const t = (screenX - geom.sx1) / (geom.sx2 - geom.sx1);
        const rail1Y = geom.sy1 + t * (geom.sy2 - geom.sy1);
        const rail2Y = rail1Y + geom.dy;
        const minY = Math.min(rail1Y, rail2Y);
        const maxY = Math.max(rail1Y, rail2Y);
        if (screenY >= minY - 4 && screenY <= maxY + 4) {
          return { drawingId: d.id, handle: "body" };
        }
      }
      continue;
    }

    if (d.type === "fvg_box" || d.type === "rect" || d.type === "fib_retracement") {
      if (d.p2 == null) continue;
      const y2 = priceToScreenY(d.p2, viewport.priceRange, plotHeight);
      const minX = d.extendLeft ? 0 : Math.min(x1, x2);
      const maxX = d.extendRight ? plotWidth : Math.max(x1, x2);
      const minY = Math.min(y1, y2);
      const maxY = Math.max(y1, y2);
      if (screenX >= minX - 4 && screenX <= maxX + 4 && screenY >= minY - 4 && screenY <= maxY + 4) {
        return { drawingId: d.id, handle: "body" };
      }
    } else if (d.type === "position_long" || d.type === "position_short") {
      const minX = Math.min(x1, x2);
      const maxX = d.extendRight ? plotWidth : Math.max(x1, x2);
      const stopY = priceToScreenY(d.stopPrice ?? d.p1, viewport.priceRange, plotHeight);
      const targetY = priceToScreenY(d.targetPrice ?? d.p2 ?? d.p1, viewport.priceRange, plotHeight);
      const minY = Math.min(y1, stopY, targetY);
      const maxY = Math.max(y1, stopY, targetY);
      if (screenX >= minX - 4 && screenX <= maxX + 4 && screenY >= minY - 4 && screenY <= maxY + 4) {
        return { drawingId: d.id, handle: "body" };
      }
    }
  }

  return null;
}

export function getDrawingHoverCursor(
  hit: DrawingHit | null,
  drawings: ChartDrawing[],
): string {
  if (!hit) return "crosshair";
  const target = drawings.find((d) => d.id === hit.drawingId);
  if (!target) return "crosshair";
  if (target.locked) return "default";
  if (
    target.type === "horizontal" ||
    hit.handle === "stop" ||
    hit.handle === "target" ||
    hit.handle === "top" ||
    hit.handle === "bottom" ||
    hit.handle === "p3"
  ) {
    return "ns-resize";
  }
  if (target.type === "vertical" || hit.handle === "left" || hit.handle === "right") {
    return "ew-resize";
  }
  if (
    (target.type === "fvg_box" || target.type === "rect" || target.type === "fib_retracement") &&
    target.t2 != null &&
    target.p2 != null &&
    (hit.handle === "p1" || hit.handle === "p2" || hit.handle === "p1x_p2y" || hit.handle === "p2x_p1y")
  ) {
    const mainDiagIsNwSe = (target.t1 <= target.t2) === (target.p1 >= target.p2);
    const isMainDiagHandle = hit.handle === "p1" || hit.handle === "p2";
    return isMainDiagHandle === mainDiagIsNwSe ? "nwse-resize" : "nesw-resize";
  }
  if (hit.handle === "body" || target.type === "text" || target.type === "crossline") return "move";
  return "grab";
}

/** Verify pointerId matches an active captured interaction (or allow when no pointer is captured). */
export function isMatchingCapturedPointer(
  activePointerId: number | null,
  pointerId: number,
): boolean {
  return activePointerId == null || pointerId === activePointerId;
}

/** Ignore non-primary mouse button releases while allowing touch/pen releases. */
export function isIgnoredMouseRelease(
  button: number,
  pointerType: string,
): boolean {
  return button !== 0 && pointerType === "mouse";
}
