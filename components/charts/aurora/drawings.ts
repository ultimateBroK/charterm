import type {
  AuroraTheme,
  TradingBox,
  TradingLevel,
  TradingSegment,
  ViewportState,
} from "./types";
import type { CandleDataBuffer } from "./data-buffer";
import {
  logicalToScreenX,
  logicalToTime,
  priceToScreenY,
  safeRoundRect,
  screenXToLogical,
  screenYToPrice,
  snap,
  timeToLogical,
} from "./spatial-math";
import { colorToRgba } from "./primitives-renderer";
import { LABEL_FONT, LABEL_FONT_FAMILY, LABEL_RADIUS } from "./label-layer";

export type ChartDrawingTool =
  | "cursor"
  | "measure"
  | "trendline"
  | "ray"
  | "horizontal"
  | "fvg_box"
  | "position_long"
  | "position_short";

export type MagnetMode = "off" | "weak" | "strong";

export type DrawingHandleKind = "p1" | "p2" | "stop" | "target" | "body";

export interface ChartDrawing {
  id: string;
  type: Exclude<ChartDrawingTool, "cursor" | "measure">;
  t1: number; // Unix seconds
  p1: number;
  t2?: number;
  p2?: number;
  stopPrice?: number;
  targetPrice?: number;
  color?: string;
  extendRight?: boolean;
  label?: string;
}

export interface SnapResult {
  time: number;
  price: number;
  snapped: boolean;
  snapX?: number;
  snapY?: number;
}

export interface MeasureStats {
  p1: number;
  p2: number;
  priceDelta: number;
  percentDelta: number;
  pointsDelta: number;
  barsCount: number;
  timeDeltaSec: number;
  durationStr: string;
}

export interface DrawingHit {
  drawingId: string;
  handle: DrawingHandleKind;
}

export interface DrawingDraftState {
  tool: Exclude<ChartDrawingTool, "cursor" | "horizontal">;
  t1: number;
  p1: number;
  t2: number;
  p2: number;
}

const STORAGE_PREFIX = "aurora:drawings:v1:";

export function getDrawingStorageKey(scope: string): string {
  return `${STORAGE_PREFIX}${scope}`;
}

export function loadChartDrawings(storageKey: string): ChartDrawing[] {
  if (typeof window === "undefined" || !window.localStorage) return [];
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (d): d is ChartDrawing =>
        Boolean(d) &&
        typeof d.id === "string" &&
        typeof d.type === "string" &&
        typeof d.t1 === "number" &&
        Number.isFinite(d.t1) &&
        typeof d.p1 === "number" &&
        Number.isFinite(d.p1),
    );
  } catch {
    return [];
  }
}

export function saveChartDrawings(storageKey: string, drawings: ChartDrawing[]): void {
  if (typeof window === "undefined" || !window.localStorage) return;
  try {
    if (drawings.length === 0) {
      window.localStorage.removeItem(storageKey);
    } else {
      window.localStorage.setItem(storageKey, JSON.stringify(drawings.slice(-200)));
    }
  } catch {
    /* ignore quota errors */
  }
}

export function formatDuration(seconds: number): string {
  const abs = Math.max(0, Math.round(Math.abs(seconds)));
  if (abs < 60) return `${abs}s`;
  const mins = Math.floor(abs / 60);
  if (mins < 60) return `${mins}m`;
  const hours = Math.floor(mins / 60);
  const remMins = mins % 60;
  if (hours < 24) return remMins > 0 ? `${hours}h ${remMins}m` : `${hours}h`;
  const days = Math.floor(hours / 24);
  const remHours = hours % 24;
  return remHours > 0 ? `${days}d ${remHours}h` : `${days}d`;
}

export function computePointsFactor(decimals: number): number {
  if (decimals >= 5) return 10000;
  if (decimals === 3) return 100;
  if (decimals === 2) return 10;
  return 1;
}

export function computeMeasureStats(
  t1: number,
  p1: number,
  t2: number,
  p2: number,
  times: Float64Array | number[],
  decimals: number,
): MeasureStats {
  const priceDelta = p2 - p1;
  const percentDelta = p1 !== 0 ? (priceDelta / p1) * 100 : 0;
  const ptsFactor = computePointsFactor(decimals);
  const pointsDelta = priceDelta * ptsFactor;
  const l1 = timeToLogical(t1, times);
  const l2 = timeToLogical(t2, times);
  const barsCount = Math.abs(Math.round(l2 - l1));
  const timeDeltaSec = Math.abs(t2 - t1);

  return {
    p1,
    p2,
    priceDelta,
    percentDelta,
    pointsDelta,
    barsCount,
    timeDeltaSec,
    durationStr: formatDuration(timeDeltaSec),
  };
}

export function applyAngleLock(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
): { x: number; y: number } {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const dist = Math.hypot(dx, dy);
  if (dist < 2) return { x: x2, y: y2 };
  const step = Math.PI / 4;
  const snappedAngle = Math.round(Math.atan2(dy, dx) / step) * step;
  return {
    x: x1 + Math.cos(snappedAngle) * dist,
    y: y1 + Math.sin(snappedAngle) * dist,
  };
}

export function snapToCandleBuffer(
  timeSec: number,
  price: number,
  screenY: number,
  buffer: CandleDataBuffer,
  viewport: ViewportState,
  plotHeight: number,
  magnetMode: MagnetMode,
  forceStrong = false,
): SnapResult {
  const activeMode: MagnetMode = forceStrong ? "strong" : magnetMode;
  if (activeMode === "off" || buffer.count === 0) {
    return { time: timeSec, price, snapped: false };
  }

  const layout = buffer.getLayout();
  const times = layout.times;
  const logical = timeToLogical(timeSec, times);
  const idx = Math.max(0, Math.min(layout.count - 1, Math.round(logical)));
  const candle = buffer.getCandle(idx);
  if (!candle) {
    return { time: timeSec, price, snapped: false };
  }

  const ohlc = [candle.open, candle.high, candle.low, candle.close];
  let bestPrice = ohlc[0]!;
  let bestDistPx = Infinity;

  for (let i = 0; i < ohlc.length; i++) {
    const lvl = ohlc[i]!;
    const lvlY = priceToScreenY(lvl, viewport.priceRange, plotHeight);
    const distPx = Math.abs(screenY - lvlY);
    if (distPx < bestDistPx) {
      bestDistPx = distPx;
      bestPrice = lvl;
    }
  }

  const thresholdPx = activeMode === "weak" ? 16 : Infinity;
  if (bestDistPx > thresholdPx) {
    return { time: timeSec, price, snapped: false };
  }

  const snapX = logicalToScreenX(idx, viewport.logicalRange, viewport.dimensions.plotWidth);
  const snapY = priceToScreenY(bestPrice, viewport.priceRange, plotHeight);

  return {
    time: candle.time,
    price: bestPrice,
    snapped: true,
    snapX,
    snapY,
  };
}

export function createDefaultRiskRewardLevels(
  type: "position_long" | "position_short",
  entryPrice: number,
  secondPrice: number,
  priceRangeSpan: number,
): { stopPrice: number; targetPrice: number } {
  const isLong = type === "position_long";
  const minRisk = Math.max(Math.abs(entryPrice) * 0.0005, priceRangeSpan * 0.04);
  const rawDiff = Math.abs(secondPrice - entryPrice);

  if (rawDiff < minRisk * 0.35) {
    const risk = Math.max(minRisk, priceRangeSpan * 0.08);
    return isLong
      ? { stopPrice: entryPrice - risk, targetPrice: entryPrice + risk * 2 }
      : { stopPrice: entryPrice + risk, targetPrice: entryPrice - risk * 2 };
  }

  if (isLong) {
    if (secondPrice >= entryPrice) {
      const targetPrice = secondPrice;
      const risk = Math.max(minRisk * 0.5, (targetPrice - entryPrice) / 2);
      return { stopPrice: entryPrice - risk, targetPrice };
    }
    const stopPrice = secondPrice;
    const risk = entryPrice - stopPrice;
    return { stopPrice, targetPrice: entryPrice + risk * 2 };
  }

  if (secondPrice <= entryPrice) {
    const targetPrice = secondPrice;
    const risk = Math.max(minRisk * 0.5, (entryPrice - targetPrice) / 2);
    return { stopPrice: entryPrice + risk, targetPrice };
  }
  const stopPrice = secondPrice;
  const risk = stopPrice - entryPrice;
  return { stopPrice, targetPrice: entryPrice - risk * 2 };
}

export function drawingsToPrimitives(
  drawings: ChartDrawing[],
  decimals: number,
): {
  boxes: TradingBox[];
  segments: TradingSegment[];
  levels: TradingLevel[];
} {
  const boxes: TradingBox[] = [];
  const segments: TradingSegment[] = [];
  const levels: TradingLevel[] = [];
  const ptsFactor = computePointsFactor(decimals);

  for (const d of drawings) {
    if (d.type === "horizontal") {
      levels.push({
        price: d.p1,
        title: d.label || `Line ${d.p1.toFixed(decimals)}`,
        color: d.color || "#fbbf24",
        dashed: false,
      });
    } else if ((d.type === "trendline" || d.type === "ray") && d.t2 != null && d.p2 != null) {
      segments.push({
        id: `udraw-${d.id}`,
        t1: d.t1,
        y1: d.p1,
        t2: d.t2,
        y2: d.p2,
        color: d.color || "#38bdf8",
        lineWidth: 1.75,
        lineStyle: "solid",
        extend: d.type === "ray" || d.extendRight ? "right" : "none",
        endpoint: d.type === "ray" || d.extendRight ? "none" : "circle",
        kind: d.type === "ray" ? "ray" : "trendline",
        label: d.label,
      });
    } else if (d.type === "fvg_box" && d.t2 != null && d.p2 != null) {
      const top = Math.max(d.p1, d.p2);
      const bottom = Math.min(d.p1, d.p2);
      const tStart = Math.min(d.t1, d.t2);
      const tEnd = Math.max(d.t1, d.t2);
      boxes.push({
        id: `udraw-${d.id}`,
        top,
        bottom,
        startTime: tStart,
        endTime: tEnd,
        extendRight: d.extendRight,
        color: d.color || "rgba(56, 189, 248, 0.14)",
        borderColor: "#38bdf8",
        borderWidth: 1.25,
        midline: true,
        midlineLabel: "CE 50%",
        glassStyle: true,
        label: d.label || `Zone Δ ${(top - bottom).toFixed(decimals)}`,
        kind: "custom",
      });
    } else if (
      (d.type === "position_long" || d.type === "position_short") &&
      d.t2 != null
    ) {
      const entry = d.p1;
      const fallbackStop =
        d.type === "position_long" ? entry * 0.995 : entry * 1.005;
      const fallbackTarget =
        d.type === "position_long" ? entry * 1.01 : entry * 0.99;
      const stop = d.stopPrice ?? fallbackStop;
      const target = d.targetPrice ?? d.p2 ?? fallbackTarget;
      const riskDist = Math.abs(entry - stop);
      const rewardDist = Math.abs(target - entry);
      const ratio = riskDist > 0 ? rewardDist / riskDist : 0;
      const tStart = Math.min(d.t1, d.t2);
      const tEnd = Math.max(d.t1, d.t2);

      boxes.push({
        id: `udraw-${d.id}`,
        top: Math.max(entry, target, stop),
        bottom: Math.min(entry, target, stop),
        startTime: tStart,
        endTime: tEnd === tStart ? tStart + 60 : tEnd,
        color: "transparent",
        kind: "risk_reward",
        riskReward: {
          entry,
          target,
          stop,
          ratio,
          pipsGain: rewardDist * ptsFactor,
          pipsRisk: riskDist * ptsFactor,
        },
      });
    }
  }

  return { boxes, segments, levels };
}

export function filterActiveDragPrimitives(
  boxes: TradingBox[],
  segments: TradingSegment[],
  levels: TradingLevel[],
  activeDrag: ChartDrawing | null,
  drawings: ChartDrawing[],
  decimals: number,
): { boxes: TradingBox[]; segments: TradingSegment[]; levels: TradingLevel[] } {
  if (!activeDrag) return { boxes, segments, levels };
  const dragPrimId = `udraw-${activeDrag.id}`;
  const filteredBoxes = boxes.some((b) => b.id === dragPrimId)
    ? boxes.filter((b) => b.id !== dragPrimId)
    : boxes;
  const filteredSegments = segments.some((s) => s.id === dragPrimId)
    ? segments.filter((s) => s.id !== dragPrimId)
    : segments;

  let filteredLevels = levels;
  const orig = drawings.find((d) => d.id === activeDrag.id);
  if (orig?.type === "horizontal") {
    const expectedTitle = orig.label || `Line ${orig.p1.toFixed(decimals)}`;
    const expectedColor = orig.color || "#fbbf24";
    for (let i = levels.length - 1; i >= 0; i--) {
      const l = levels[i]!;
      if (
        !l.dashed &&
        l.price === orig.p1 &&
        l.title === expectedTitle &&
        l.color === expectedColor
      ) {
        filteredLevels = [...levels.slice(0, i), ...levels.slice(i + 1)];
        break;
      }
    }
  }

  return { boxes: filteredBoxes, segments: filteredSegments, levels: filteredLevels };
}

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

export function getDrawingHandlePositions(
  d: ChartDrawing,
  viewport: ViewportState,
  times: Float64Array,
  plotHeight: number,
): Array<{ handle: DrawingHandleKind; x: number; y: number; color: string }> {
  const { plotWidth } = viewport.dimensions;
  const x1 = logicalToScreenX(timeToLogical(d.t1, times), viewport.logicalRange, plotWidth);
  const y1 = priceToScreenY(d.p1, viewport.priceRange, plotHeight);

  if (d.type === "horizontal") {
    return [{ handle: "p1", x: Math.min(plotWidth - 24, Math.max(24, x1)), y: y1, color: "#fbbf24" }];
  }

  const handles: Array<{ handle: DrawingHandleKind; x: number; y: number; color: string }> = [
    { handle: "p1", x: x1, y: y1, color: "#38bdf8" },
  ];

  if (d.t2 != null && d.p2 != null) {
    const x2 = logicalToScreenX(timeToLogical(d.t2, times), viewport.logicalRange, plotWidth);
    if (d.type === "position_long" || d.type === "position_short") {
      const stop = d.stopPrice ?? d.p1;
      const target = d.targetPrice ?? d.p2;
      const midX = (x1 + x2) / 2;
      handles.push(
        { handle: "p2", x: x2, y: y1, color: "#94a3b8" },
        {
          handle: "target",
          x: midX,
          y: priceToScreenY(target, viewport.priceRange, plotHeight),
          color: "#10b981",
        },
        {
          handle: "stop",
          x: midX,
          y: priceToScreenY(stop, viewport.priceRange, plotHeight),
          color: "#f43f5e",
        },
      );
    } else {
      handles.push({
        handle: "p2",
        x: x2,
        y: priceToScreenY(d.p2, viewport.priceRange, plotHeight),
        color: "#38bdf8",
      });
    }
  }

  return handles;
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

  // 1. Anchor handles (highest priority)
  for (let i = drawings.length - 1; i >= 0; i--) {
    const d = drawings[i]!;
    const handles = getDrawingHandlePositions(d, viewport, times, plotHeight);
    for (const h of handles) {
      if (Math.hypot(screenX - h.x, screenY - h.y) <= 10) {
        return { drawingId: d.id, handle: h.handle };
      }
    }
  }

  // 2. Crisp lines (horizontal, trendline, ray) before filled box interiors
  for (let i = drawings.length - 1; i >= 0; i--) {
    const d = drawings[i]!;
    const y1 = priceToScreenY(d.p1, viewport.priceRange, plotHeight);

    if (d.type === "horizontal") {
      if (Math.abs(screenY - y1) <= 6) {
        return { drawingId: d.id, handle: "body" };
      }
      continue;
    }

    if (d.type !== "trendline" && d.type !== "ray") continue;
    if (d.t2 == null || d.p2 == null) continue;
    const x1 = logicalToScreenX(timeToLogical(d.t1, times), viewport.logicalRange, plotWidth);
    const x2 = logicalToScreenX(timeToLogical(d.t2, times), viewport.logicalRange, plotWidth);
    const y2 = priceToScreenY(d.p2, viewport.priceRange, plotHeight);

    let ex2 = x2;
    let ey2 = y2;
    if ((d.type === "ray" || d.extendRight) && x2 !== x1) {
      const slope = (y2 - y1) / (x2 - x1);
      const targetX = x2 > x1 ? plotWidth : 0;
      ex2 = targetX;
      ey2 = y1 + slope * (targetX - x1);
    }
    if (pointToSegmentDistSq(screenX, screenY, x1, y1, ex2, ey2) <= 49) {
      return { drawingId: d.id, handle: "body" };
    }
  }

  // 3. Filled zones (FVG/OB boxes and R:R position planners)
  for (let i = drawings.length - 1; i >= 0; i--) {
    const d = drawings[i]!;
    if (d.type !== "fvg_box" && d.type !== "position_long" && d.type !== "position_short") continue;
    if (d.t2 == null || d.p2 == null) continue;
    const y1 = priceToScreenY(d.p1, viewport.priceRange, plotHeight);
    const x1 = logicalToScreenX(timeToLogical(d.t1, times), viewport.logicalRange, plotWidth);
    const x2 = logicalToScreenX(timeToLogical(d.t2, times), viewport.logicalRange, plotWidth);
    const y2 = priceToScreenY(d.p2, viewport.priceRange, plotHeight);

    if (d.type === "fvg_box") {
      const minX = Math.min(x1, x2);
      const maxX = d.extendRight ? plotWidth : Math.max(x1, x2);
      const minY = Math.min(y1, y2);
      const maxY = Math.max(y1, y2);
      if (screenX >= minX - 4 && screenX <= maxX + 4 && screenY >= minY - 4 && screenY <= maxY + 4) {
        return { drawingId: d.id, handle: "body" };
      }
    } else {
      const minX = Math.min(x1, x2);
      const maxX = Math.max(x1, x2);
      const stopY = priceToScreenY(d.stopPrice ?? d.p1, viewport.priceRange, plotHeight);
      const targetY = priceToScreenY(d.targetPrice ?? d.p2, viewport.priceRange, plotHeight);
      const minY = Math.min(y1, stopY, targetY);
      const maxY = Math.max(y1, stopY, targetY);
      if (screenX >= minX - 4 && screenX <= maxX + 4 && screenY >= minY - 4 && screenY <= maxY + 4) {
        return { drawingId: d.id, handle: "body" };
      }
    }
  }

  return null;
}

export function renderMeasureOverlay(
  ctx: CanvasRenderingContext2D,
  draft: { t1: number; p1: number; t2: number; p2: number },
  viewport: ViewportState,
  times: Float64Array,
  plotHeight: number,
  decimals: number,
  theme: AuroraTheme,
): void {
  const { plotWidth } = viewport.dimensions;
  const x1 = logicalToScreenX(timeToLogical(draft.t1, times), viewport.logicalRange, plotWidth);
  const y1 = priceToScreenY(draft.p1, viewport.priceRange, plotHeight);
  const x2 = logicalToScreenX(timeToLogical(draft.t2, times), viewport.logicalRange, plotWidth);
  const y2 = priceToScreenY(draft.p2, viewport.priceRange, plotHeight);

  if (![x1, y1, x2, y2].every(Number.isFinite)) return;

  const stats = computeMeasureStats(draft.t1, draft.p1, draft.t2, draft.p2, times, decimals);
  const isUp = stats.priceDelta >= 0;
  const accent = isUp ? theme.bull : theme.bear;
  const isDark = theme.isDark !== false;

  const minX = Math.min(x1, x2);
  const minY = Math.min(y1, y2);
  const w = Math.abs(x2 - x1);
  const h = Math.abs(y2 - y1);

  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, plotWidth, plotHeight);
  ctx.clip();

  // Translucent measurement box
  ctx.fillStyle = colorToRgba(accent, isDark ? 0.14 : 0.1);
  ctx.fillRect(minX, minY, w, h);

  ctx.strokeStyle = colorToRgba(accent, 0.72);
  ctx.lineWidth = 1;
  ctx.strokeRect(snap(minX), snap(minY), Math.max(1, Math.floor(w)), Math.max(1, Math.floor(h)));

  // Crosshair midpoint axes inside box
  const midX = snap((x1 + x2) / 2);
  const midY = snap((y1 + y2) / 2);
  ctx.setLineDash([3, 3]);
  ctx.strokeStyle = colorToRgba(accent, 0.55);
  ctx.beginPath();
  if (h >= 12) {
    ctx.moveTo(midX, minY);
    ctx.lineTo(midX, minY + h);
  }
  if (w >= 12) {
    ctx.moveTo(minX, midY);
    ctx.lineTo(minX + w, midY);
  }
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Endpoint dots
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.arc(x1, y1, 3, 0, Math.PI * 2);
  ctx.arc(x2, y2, 3, 0, Math.PI * 2);
  ctx.fill();

  // Floating Obsidian Glass readout card
  const sign = stats.priceDelta >= 0 ? "+" : "";
  const line1 = `${sign}${stats.priceDelta.toFixed(decimals)} (${sign}${stats.percentDelta.toFixed(2)}%) · ${sign}${stats.pointsDelta.toFixed(0)} pts`;
  const line2 = `${stats.barsCount} bars · ${stats.durationStr}`;
  ctx.font = `600 11px ${LABEL_FONT_FAMILY}`;
  const tw1 = ctx.measureText(line1).width;
  ctx.font = `500 11px ${LABEL_FONT_FAMILY}`;
  const tw2 = ctx.measureText(line2).width;
  const pillW = Math.ceil(Math.max(tw1, tw2) + 18);
  const pillH = 36;
  const pillX = Math.round(Math.max(8, Math.min(plotWidth - pillW - 8, (x1 + x2) / 2 - pillW / 2)));
  const placeBelow = y2 >= y1;
  const rawPillY = placeBelow ? Math.max(y1, y2) + 8 : Math.min(y1, y2) - pillH - 8;
  const pillY = Math.round(Math.max(8, Math.min(plotHeight - pillH - 8, rawPillY)));

  ctx.fillStyle = isDark ? "rgba(8, 10, 14, 0.92)" : "rgba(255, 255, 255, 0.96)";
  ctx.strokeStyle = colorToRgba(accent, 0.65);
  ctx.lineWidth = 1;
  ctx.beginPath();
  safeRoundRect(ctx, pillX, pillY, pillW, pillH, LABEL_RADIUS + 2);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `600 11px ${LABEL_FONT_FAMILY}`;
  ctx.fillStyle = accent;
  ctx.fillText(line1, Math.round(pillX + pillW / 2), pillY + 12);

  ctx.font = `500 11px ${LABEL_FONT_FAMILY}`;
  ctx.fillStyle = theme.textMuted;
  ctx.fillText(line2, Math.round(pillX + pillW / 2), pillY + 25);

  ctx.restore();
}

export function computeEdgeAutoPanVelocity(
  relX: number,
  plotWidth: number,
  marginPx = 36,
  maxPxPerSec = 520,
): number {
  if (plotWidth <= marginPx * 2) return 0;
  if (relX < marginPx) {
    const ratio = Math.min(1, Math.max(0, (marginPx - relX) / marginPx));
    return -maxPxPerSec * ratio * ratio;
  }
  if (relX > plotWidth - marginPx) {
    const ratio = Math.min(1, Math.max(0, (relX - (plotWidth - marginPx)) / marginPx));
    return maxPxPerSec * ratio * ratio;
  }
  return 0;
}

export function getDrawingHoverCursor(
  hit: DrawingHit | null,
  drawings: ChartDrawing[],
): string {
  if (!hit) return "crosshair";
  const target = drawings.find((d) => d.id === hit.drawingId);
  if (!target) return "crosshair";
  if (
    target.type === "horizontal" ||
    hit.handle === "stop" ||
    hit.handle === "target"
  ) {
    return "ns-resize";
  }
  if (hit.handle === "body") return "move";
  return "grab";
}

function drawCompactHudPill(
  ctx: CanvasRenderingContext2D,
  text: string,
  anchorX: number,
  anchorY: number,
  plotWidth: number,
  plotHeight: number,
  accent: string,
  theme: AuroraTheme,
  alignRightEdge = false,
): void {
  const isDark = theme.isDark !== false;
  ctx.font = `600 11px ${LABEL_FONT_FAMILY}`;
  const textW = ctx.measureText(text).width;
  const pillW = Math.ceil(textW + 14);
  const pillH = 22;
  const rawX = alignRightEdge ? plotWidth - pillW - 6 : anchorX + 12;
  const rawY = alignRightEdge ? anchorY - pillH / 2 : anchorY - pillH - 8;
  const pillX = Math.round(Math.max(8, Math.min(plotWidth - pillW - 8, rawX)));
  const pillY = Math.round(Math.max(8, Math.min(plotHeight - pillH - 8, rawY)));

  ctx.fillStyle = isDark ? "rgba(8, 10, 14, 0.92)" : "rgba(255, 255, 255, 0.96)";
  ctx.strokeStyle = colorToRgba(accent, 0.7);
  ctx.lineWidth = 1;
  ctx.beginPath();
  safeRoundRect(ctx, pillX, pillY, pillW, pillH, LABEL_RADIUS + 2);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = theme.text;
  ctx.fillText(text, Math.round(pillX + pillW / 2), pillY + pillH / 2);
}

function renderTrendlineReadout(
  ctx: CanvasRenderingContext2D,
  t1: number,
  p1: number,
  t2: number,
  p2: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  plotWidth: number,
  plotHeight: number,
  times: Float64Array,
  decimals: number,
  theme: AuroraTheme,
  accent: string,
): void {
  const stats = computeMeasureStats(t1, p1, t2, p2, times, decimals);
  const sign = stats.priceDelta >= 0 ? "+" : "";
  const rawAngle = Math.round((Math.atan2(-(y2 - y1), x2 - x1) * 180) / Math.PI);
  const angleDeg = rawAngle === 0 ? 0 : rawAngle;
  const text = `${sign}${stats.priceDelta.toFixed(decimals)} (${sign}${stats.percentDelta.toFixed(2)}%) · ${stats.barsCount} bars · ${angleDeg}°`;
  drawCompactHudPill(ctx, text, x2, y2, plotWidth, plotHeight, accent, theme);
}

function renderFvgReadout(
  ctx: CanvasRenderingContext2D,
  p1: number,
  p2: number,
  x2: number,
  y2: number,
  plotWidth: number,
  plotHeight: number,
  decimals: number,
  theme: AuroraTheme,
  accent: string,
): void {
  const top = Math.max(p1, p2);
  const bottom = Math.min(p1, p2);
  const ce = (top + bottom) / 2;
  const delta = top - bottom;
  const text = `Δ ${delta.toFixed(decimals)} · CE ${ce.toFixed(decimals)}`;
  drawCompactHudPill(ctx, text, x2, y2, plotWidth, plotHeight, accent, theme);
}

function renderLiveDrawingGeometry(
  ctx: CanvasRenderingContext2D,
  drawing: ChartDrawing,
  viewport: ViewportState,
  times: Float64Array,
  plotHeight: number,
  decimals: number,
  theme: AuroraTheme,
): void {
  const { plotWidth } = viewport.dimensions;
  const y1 = priceToScreenY(drawing.p1, viewport.priceRange, plotHeight);
  if (!Number.isFinite(y1)) return;

  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, plotWidth, plotHeight);
  ctx.clip();

  if (drawing.type === "horizontal") {
    const accent = drawing.color || "#fbbf24";
    const snappedY = snap(y1);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.moveTo(0, snappedY);
    ctx.lineTo(plotWidth, snappedY);
    ctx.stroke();

    const labelText = drawing.label
      ? `${drawing.label} · ${drawing.p1.toFixed(decimals)}`
      : drawing.p1.toFixed(decimals);
    drawCompactHudPill(ctx, labelText, plotWidth, snappedY, plotWidth, plotHeight, accent, theme, true);
    ctx.restore();
    return;
  }

  if (drawing.t2 == null || drawing.p2 == null) {
    ctx.restore();
    return;
  }

  const x1 = logicalToScreenX(timeToLogical(drawing.t1, times), viewport.logicalRange, plotWidth);
  const x2 = logicalToScreenX(timeToLogical(drawing.t2, times), viewport.logicalRange, plotWidth);
  const y2 = priceToScreenY(drawing.p2, viewport.priceRange, plotHeight);
  if (![x1, x2, y2].every(Number.isFinite)) {
    ctx.restore();
    return;
  }

  if (drawing.type === "trendline" || drawing.type === "ray") {
    const accent = drawing.color || "#38bdf8";
    let ex2 = x2;
    let ey2 = y2;
    if ((drawing.type === "ray" || drawing.extendRight) && x2 !== x1) {
      const slope = (y2 - y1) / (x2 - x1);
      const targetX = x2 > x1 ? plotWidth : 0;
      ex2 = targetX;
      ey2 = y1 + slope * (targetX - x1);
    }
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.75;
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(ex2, ey2);
    ctx.stroke();

    renderTrendlineReadout(
      ctx,
      drawing.t1,
      drawing.p1,
      drawing.t2,
      drawing.p2,
      x1,
      y1,
      x2,
      y2,
      plotWidth,
      plotHeight,
      times,
      decimals,
      theme,
      accent,
    );
  } else if (drawing.type === "fvg_box") {
    const accent = "#38bdf8";
    const minX = Math.min(x1, x2);
    const maxX = drawing.extendRight ? plotWidth : Math.max(x1, x2);
    const minY = Math.min(y1, y2);
    const w = Math.max(2, maxX - minX);
    const h = Math.abs(y2 - y1);

    ctx.fillStyle = drawing.color || "rgba(56, 189, 248, 0.14)";
    ctx.fillRect(minX, minY, w, h);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.25;
    ctx.strokeRect(snap(minX), snap(minY), Math.max(1, Math.floor(w)), Math.max(1, Math.floor(h)));
    if (h >= 12) {
      const midY = snap(minY + h / 2);
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(minX, midY);
      ctx.lineTo(minX + w, midY);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    renderFvgReadout(ctx, drawing.p1, drawing.p2, x2, y2, plotWidth, plotHeight, decimals, theme, accent);
  } else if (drawing.type === "position_long" || drawing.type === "position_short") {
    const entry = drawing.p1;
    const fallbackStop = drawing.type === "position_long" ? entry * 0.995 : entry * 1.005;
    const fallbackTarget = drawing.type === "position_long" ? entry * 1.01 : entry * 0.99;
    const stop = drawing.stopPrice ?? fallbackStop;
    const target = drawing.targetPrice ?? drawing.p2 ?? fallbackTarget;
    const yStop = priceToScreenY(stop, viewport.priceRange, plotHeight);
    const yTarget = priceToScreenY(target, viewport.priceRange, plotHeight);
    const minX = Math.min(x1, x2);
    const w = Math.max(20, Math.abs(x2 - x1));
    const targetMinY = Math.min(y1, yTarget);
    const targetH = Math.abs(yTarget - y1);
    const stopMinY = Math.min(y1, yStop);
    const stopH = Math.abs(yStop - y1);

    ctx.fillStyle = "rgba(16, 185, 129, 0.12)";
    ctx.fillRect(minX, targetMinY, w, targetH);
    ctx.fillStyle = "rgba(244, 63, 94, 0.12)";
    ctx.fillRect(minX, stopMinY, w, stopH);

    ctx.lineWidth = 1;
    ctx.strokeStyle = "rgba(16, 185, 129, 0.55)";
    ctx.strokeRect(snap(minX), snap(targetMinY), Math.floor(w), Math.floor(targetH));
    ctx.strokeStyle = "rgba(244, 63, 94, 0.55)";
    ctx.strokeRect(snap(minX), snap(stopMinY), Math.floor(w), Math.floor(stopH));

    ctx.strokeStyle = "rgba(248, 250, 252, 0.9)";
    ctx.beginPath();
    ctx.moveTo(minX, snap(y1));
    ctx.lineTo(minX + w, snap(y1));
    ctx.stroke();

    const riskDist = Math.abs(entry - stop);
    const rewardDist = Math.abs(target - entry);
    const ratio = riskDist > 0 ? rewardDist / riskDist : 0;
    const ptsFactor = computePointsFactor(decimals);
    const pipsGain = rewardDist * ptsFactor;
    const rrText = `R:R 1:${ratio.toFixed(2)} (+${pipsGain.toFixed(0)}p)`;
    drawCompactHudPill(ctx, rrText, minX + w, y1, plotWidth, plotHeight, "#10b981", theme);
  }

  ctx.restore();
}

export function renderDrawingHud(
  ctx: CanvasRenderingContext2D,
  options: {
    viewport: ViewportState;
    times: Float64Array;
    plotHeight: number;
    decimals: number;
    theme: AuroraTheme;
    drawings: ChartDrawing[];
    selectedDrawingId: string | null;
    liveDragDrawing?: ChartDrawing | null;
    hoveredDrawing?: DrawingHit | null;
    draft: DrawingDraftState | null;
    measurePreview: { t1: number; p1: number; t2: number; p2: number } | null;
    snapIndicator: { x: number; y: number } | null;
  },
): void {
  const {
    viewport,
    times,
    plotHeight,
    decimals,
    theme,
    drawings,
    selectedDrawingId,
    liveDragDrawing = null,
    hoveredDrawing = null,
    draft,
    measurePreview,
    snapIndicator,
  } = options;
  const { plotWidth } = viewport.dimensions;

  // 1. Live Dragged Drawing Geometry (120fps HUD-only drag preview)
  if (liveDragDrawing) {
    renderLiveDrawingGeometry(ctx, liveDragDrawing, viewport, times, plotHeight, decimals, theme);
  }

  // 2. Selected / Live Dragged Drawing Anchor Handles (prefer liveDragDrawing over stale drawings entry)
  const handleTarget =
    selectedDrawingId != null
      ? liveDragDrawing && liveDragDrawing.id === selectedDrawingId
        ? liveDragDrawing
        : drawings.find((d) => d.id === selectedDrawingId) ?? null
      : liveDragDrawing;

  if (handleTarget) {
    const handles = getDrawingHandlePositions(handleTarget, viewport, times, plotHeight);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, plotWidth, plotHeight);
    ctx.clip();
    for (const h of handles) {
      ctx.fillStyle = theme.isDark !== false ? "#05070a" : "#ffffff";
      ctx.strokeStyle = h.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(h.x, h.y, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  // 3. Hover Pre-Highlight Rings (only when not actively dragging)
  if (hoveredDrawing && !liveDragDrawing) {
    const hoveredTarget = drawings.find((d) => d.id === hoveredDrawing.drawingId);
    if (hoveredTarget) {
      const handles = getDrawingHandlePositions(hoveredTarget, viewport, times, plotHeight);
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, plotWidth, plotHeight);
      ctx.clip();
      for (const h of handles) {
        const isHoveredHandle = hoveredDrawing.handle === h.handle;
        const radius = isHoveredHandle ? 5.5 : 3.5;
        ctx.fillStyle = colorToRgba(h.color, isHoveredHandle ? 0.24 : 0.1);
        ctx.strokeStyle = colorToRgba(h.color, isHoveredHandle ? 0.9 : 0.5);
        ctx.lineWidth = isHoveredHandle ? 1.75 : 1.25;
        ctx.beginPath();
        ctx.arc(h.x, h.y, radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  // 4. Live Draft Preview (while placing second anchor)
  if (draft) {
    if (draft.tool === "measure") {
      renderMeasureOverlay(ctx, draft, viewport, times, plotHeight, decimals, theme);
    } else {
      const x1 = logicalToScreenX(timeToLogical(draft.t1, times), viewport.logicalRange, plotWidth);
      const y1 = priceToScreenY(draft.p1, viewport.priceRange, plotHeight);
      const x2 = logicalToScreenX(timeToLogical(draft.t2, times), viewport.logicalRange, plotWidth);
      const y2 = priceToScreenY(draft.p2, viewport.priceRange, plotHeight);

      if ([x1, y1, x2, y2].every(Number.isFinite)) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, 0, plotWidth, plotHeight);
        ctx.clip();

        if (draft.tool === "trendline" || draft.tool === "ray") {
          let ex2 = x2;
          let ey2 = y2;
          if (draft.tool === "ray" && x2 !== x1) {
            const slope = (y2 - y1) / (x2 - x1);
            const targetX = x2 > x1 ? plotWidth : 0;
            ex2 = targetX;
            ey2 = y1 + slope * (targetX - x1);
          }
          ctx.strokeStyle = "#38bdf8";
          ctx.lineWidth = 1.75;
          ctx.setLineDash([4, 3]);
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(ex2, ey2);
          ctx.stroke();
          ctx.setLineDash([]);
          renderTrendlineReadout(
            ctx,
            draft.t1,
            draft.p1,
            draft.t2,
            draft.p2,
            x1,
            y1,
            x2,
            y2,
            plotWidth,
            plotHeight,
            times,
            decimals,
            theme,
            "#38bdf8",
          );
        } else if (draft.tool === "fvg_box") {
          const minX = Math.min(x1, x2);
          const minY = Math.min(y1, y2);
          const w = Math.abs(x2 - x1);
          const h = Math.abs(y2 - y1);
          ctx.fillStyle = "rgba(56, 189, 248, 0.14)";
          ctx.fillRect(minX, minY, w, h);
          ctx.strokeStyle = "#38bdf8";
          ctx.lineWidth = 1.25;
          ctx.strokeRect(snap(minX), snap(minY), Math.max(1, Math.floor(w)), Math.max(1, Math.floor(h)));
          if (h >= 12) {
            const midY = snap(minY + h / 2);
            ctx.setLineDash([3, 3]);
            ctx.beginPath();
            ctx.moveTo(minX, midY);
            ctx.lineTo(minX + w, midY);
            ctx.stroke();
          }
          ctx.setLineDash([]);
          renderFvgReadout(ctx, draft.p1, draft.p2, x2, y2, plotWidth, plotHeight, decimals, theme, "#38bdf8");
        } else if (draft.tool === "position_long" || draft.tool === "position_short") {
          const span = Math.abs(viewport.priceRange.max - viewport.priceRange.min);
          const { stopPrice, targetPrice } = createDefaultRiskRewardLevels(
            draft.tool,
            draft.p1,
            draft.p2,
            span,
          );
          const yStop = priceToScreenY(stopPrice, viewport.priceRange, plotHeight);
          const yTarget = priceToScreenY(targetPrice, viewport.priceRange, plotHeight);
          const minX = Math.min(x1, x2);
          const w = Math.max(24, Math.abs(x2 - x1));
          ctx.fillStyle = "rgba(16, 185, 129, 0.12)";
          ctx.fillRect(minX, Math.min(y1, yTarget), w, Math.abs(yTarget - y1));
          ctx.fillStyle = "rgba(244, 63, 94, 0.12)";
          ctx.fillRect(minX, Math.min(y1, yStop), w, Math.abs(yStop - y1));
          ctx.strokeStyle = "rgba(248, 250, 252, 0.8)";
          ctx.beginPath();
          ctx.moveTo(minX, snap(y1));
          ctx.lineTo(minX + w, snap(y1));
          ctx.stroke();
        }

        ctx.setLineDash([]);
        ctx.fillStyle = "#38bdf8";
        ctx.beginPath();
        ctx.arc(x1, y1, 3.5, 0, Math.PI * 2);
        ctx.arc(x2, y2, 3.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
  }

  // 5. Persistent or Shift+Drag Measure Overlay
  if (measurePreview) {
    renderMeasureOverlay(ctx, measurePreview, viewport, times, plotHeight, decimals, theme);
  }

  // 6. Magnet OHLC Snap Indicator
  if (snapIndicator && Number.isFinite(snapIndicator.x) && Number.isFinite(snapIndicator.y)) {
    ctx.save();
    ctx.strokeStyle = "#a855f7";
    ctx.fillStyle = "rgba(168, 85, 247, 0.25)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(snapIndicator.x, snapIndicator.y, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}

export function applyDrawingHandleDrag(
  drawing: ChartDrawing,
  handle: DrawingHandleKind,
  nextTime: number,
  nextPrice: number,
  anchorStart?: { t: number; p: number; original: ChartDrawing },
): ChartDrawing {
  if (handle === "body" && anchorStart) {
    const dt = nextTime - anchorStart.t;
    const dp = nextPrice - anchorStart.p;
    const orig = anchorStart.original;
    return {
      ...orig,
      t1: orig.t1 + dt,
      p1: orig.p1 + dp,
      t2: orig.t2 != null ? orig.t2 + dt : undefined,
      p2: orig.p2 != null ? orig.p2 + dp : undefined,
      stopPrice: orig.stopPrice != null ? orig.stopPrice + dp : undefined,
      targetPrice: orig.targetPrice != null ? orig.targetPrice + dp : undefined,
    };
  }
  if (drawing.type === "horizontal") {
    return { ...drawing, p1: nextPrice };
  }
  if (drawing.type === "position_long" || drawing.type === "position_short") {
    if (handle === "target") {
      return { ...drawing, targetPrice: nextPrice };
    }
    if (handle === "stop") {
      return { ...drawing, stopPrice: nextPrice };
    }
    if (handle === "p2") {
      return { ...drawing, t2: nextTime };
    }
    // Dragging p1 shifts entry price & start time
    return { ...drawing, t1: nextTime, p1: nextPrice };
  }
  if (handle === "p1") {
    return { ...drawing, t1: nextTime, p1: nextPrice };
  }
  if (handle === "p2") {
    return { ...drawing, t2: nextTime, p2: nextPrice };
  }
  return drawing;
}

export function screenPointToChartCoords(
  screenX: number,
  screenY: number,
  viewport: ViewportState,
  times: Float64Array,
  plotHeight: number,
): { time: number; price: number; logical: number } {
  const logical = screenXToLogical(screenX, viewport.logicalRange, viewport.dimensions.plotWidth);
  const clampedY = Math.max(0, Math.min(plotHeight, screenY));
  const price = screenYToPrice(clampedY, viewport.priceRange, plotHeight);
  const time =
    times.length > 0
      ? logicalToTime(logical, times)
      : Math.floor(Date.now() / 1000);
  return { time, price, logical };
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
