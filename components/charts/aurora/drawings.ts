import type { TradingCandle } from "@/lib/charts/types";
import { toUnixSeconds } from "@/lib/forex/candle";
import type {
  AuroraTheme,
  TradingBox,
  TradingLevel,
  TradingPolyline,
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
  | "extended_line"
  | "arrow"
  | "horizontal"
  | "horizontal_ray"
  | "vertical"
  | "crossline"
  | "channel"
  | "fvg_box"
  | "rect"
  | "fib_retracement"
  | "path"
  | "brush"
  | "text"
  | "position_long"
  | "position_short";

export type MagnetMode = "off" | "weak" | "strong";

export type DrawingLineStyle = "solid" | "dashed" | "dotted";

export type DrawingFontSize = "sm" | "md" | "lg";

export type DrawingHandleKind =
  | "p1"
  | "p2"
  | "p3"
  | "p1x_p2y"
  | "p2x_p1y"
  | "top"
  | "bottom"
  | "left"
  | "right"
  | "stop"
  | "target"
  | "body"
  | `pt:${number}`;

export const DRAWING_COLOR_PRESETS_DARK = [
  "#38bdf8",
  "#fbbf24",
  "#10b981",
  "#f43f5e",
  "#a855f7",
  "#f8fafc",
] as const;

export const DRAWING_COLOR_PRESETS_LIGHT = [
  "#0284c7",
  "#d97706",
  "#059669",
  "#e11d48",
  "#7c3aed",
  "#0f172a",
] as const;

export const DRAWING_COLOR_PRESETS = DRAWING_COLOR_PRESETS_DARK;

export const FIB_RETRACEMENT_RATIOS = [
  0, 0.236, 0.382, 0.5, 0.618, 0.705, 0.786, 1,
] as const;

export function getDrawingColorPresets(isDark: boolean): readonly string[] {
  return isDark ? DRAWING_COLOR_PRESETS_DARK : DRAWING_COLOR_PRESETS_LIGHT;
}

export function resolveDefaultDrawingColor(
  type: ChartDrawingTool,
  isDark = true,
): string {
  switch (type) {
    case "horizontal":
    case "horizontal_ray":
      return isDark ? "#fbbf24" : "#d97706";
    case "vertical":
    case "crossline":
      return isDark ? "#a855f7" : "#7c3aed";
    case "channel":
      return isDark ? "#38bdf8" : "#0284c7";
    case "fib_retracement":
      return isDark ? "#f59e0b" : "#b45309";
    case "path":
      return isDark ? "#a855f7" : "#7c3aed";
    case "brush":
      return isDark ? "#fbbf24" : "#d97706";
    case "text":
      return isDark ? "#f8fafc" : "#0f172a";
    case "position_long":
      return isDark ? "#10b981" : "#059669";
    case "position_short":
      return isDark ? "#f43f5e" : "#e11d48";
    default:
      return isDark ? "#38bdf8" : "#0284c7";
  }
}

export function resolveDrawingDisplayColor(
  color: string | undefined,
  type: ChartDrawingTool,
  isDark = true,
): string {
  if (!color || !color.trim()) {
    return resolveDefaultDrawingColor(type, isDark);
  }
  const normalized = color.trim().toLowerCase();
  if (isDark) {
    const lightIdx = DRAWING_COLOR_PRESETS_LIGHT.findIndex(
      (c) => c.toLowerCase() === normalized,
    );
    if (lightIdx !== -1) return DRAWING_COLOR_PRESETS_DARK[lightIdx]!;
  } else {
    const darkIdx = DRAWING_COLOR_PRESETS_DARK.findIndex(
      (c) => c.toLowerCase() === normalized,
    );
    if (darkIdx !== -1) return DRAWING_COLOR_PRESETS_LIGHT[darkIdx]!;
  }
  return color;
}

export interface DrawingPoint {
  time: number;
  price: number;
}

export interface ChartDrawing {
  id: string;
  type: Exclude<ChartDrawingTool, "cursor" | "measure">;
  t1: number; // Unix seconds
  p1: number;
  t2?: number;
  p2?: number;
  t3?: number;
  p3?: number;
  points?: DrawingPoint[];
  stopPrice?: number;
  targetPrice?: number;
  color?: string;
  fillOpacity?: number;
  lineWidth?: number;
  lineStyle?: DrawingLineStyle;
  extendLeft?: boolean;
  extendRight?: boolean;
  showMidline?: boolean;
  arrowEnd?: boolean;
  fontSize?: DrawingFontSize;
  showBg?: boolean;
  label?: string;
  locked?: boolean;
  visible?: boolean;
}

export interface DrawingTextNote {
  id: string;
  time: number;
  price: number;
  text: string;
  color: string;
  fontSize: DrawingFontSize;
  showBg: boolean;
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
  tool: Exclude<
    ChartDrawingTool,
    "cursor" | "horizontal" | "horizontal_ray" | "vertical" | "crossline" | "text"
  >;
  t1: number;
  p1: number;
  t2: number;
  p2: number;
  t3?: number;
  p3?: number;
  step?: 1 | 2;
  points?: DrawingPoint[];
  color?: string;
}

const STORAGE_PREFIX = "aurora:drawings:v1:";
const HIDE_ALL_STORAGE_PREFIX = "aurora:drawings-hidden:v1:";
const MAGNET_MODE_STORAGE_PREFIX = "aurora:drawing-magnet:v1:";
const STAY_MODE_STORAGE_PREFIX = "aurora:drawing-stay:v1:";

export function getDrawingStorageKey(scope: string): string {
  return `${STORAGE_PREFIX}${scope}`;
}

export function getHideAllDrawingsStorageKey(scope: string): string {
  return `${HIDE_ALL_STORAGE_PREFIX}${scope}`;
}

export function getMagnetModeStorageKey(scope: string): string {
  return `${MAGNET_MODE_STORAGE_PREFIX}${scope}`;
}

export function getStayInDrawingModeStorageKey(scope: string): string {
  return `${STAY_MODE_STORAGE_PREFIX}${scope}`;
}

export function loadHideAllDrawings(storageKey: string): boolean {
  if (typeof window === "undefined" || !window.localStorage) return false;
  try {
    return window.localStorage.getItem(storageKey) === "1";
  } catch {
    return false;
  }
}

export function saveHideAllDrawings(storageKey: string, hidden: boolean): void {
  if (typeof window === "undefined" || !window.localStorage) return;
  try {
    if (hidden) {
      window.localStorage.setItem(storageKey, "1");
    } else {
      window.localStorage.removeItem(storageKey);
    }
  } catch {
    /* ignore storage errors */
  }
}

export function loadMagnetMode(storageKey: string): MagnetMode {
  if (typeof window === "undefined" || !window.localStorage) return "off";
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (raw === "weak" || raw === "strong" || raw === "off") return raw;
    return "off";
  } catch {
    return "off";
  }
}

export function saveMagnetMode(storageKey: string, mode: MagnetMode): void {
  if (typeof window === "undefined" || !window.localStorage) return;
  try {
    if (mode === "off") {
      window.localStorage.removeItem(storageKey);
    } else {
      window.localStorage.setItem(storageKey, mode);
    }
  } catch {
    /* ignore storage errors */
  }
}

export function loadStayInDrawingMode(storageKey: string): boolean {
  if (typeof window === "undefined" || !window.localStorage) return false;
  try {
    return window.localStorage.getItem(storageKey) === "1";
  } catch {
    return false;
  }
}

export function saveStayInDrawingMode(storageKey: string, stay: boolean): void {
  if (typeof window === "undefined" || !window.localStorage) return;
  try {
    if (stay) {
      window.localStorage.setItem(storageKey, "1");
    } else {
      window.localStorage.removeItem(storageKey);
    }
  } catch {
    /* ignore storage errors */
  }
}

const VALID_LINE_STYLES = new Set<DrawingLineStyle>(["solid", "dashed", "dotted"]);
const VALID_FONT_SIZES = new Set<DrawingFontSize>(["sm", "md", "lg"]);
const VALID_DRAWING_TYPES = new Set<ChartDrawing["type"]>([
  "trendline",
  "ray",
  "extended_line",
  "arrow",
  "horizontal",
  "horizontal_ray",
  "vertical",
  "crossline",
  "channel",
  "fvg_box",
  "rect",
  "fib_retracement",
  "path",
  "brush",
  "text",
  "position_long",
  "position_short",
]);

function sanitizePoints(raw: unknown): DrawingPoint[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const out: DrawingPoint[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const pt = item as Record<string, unknown>;
    if (
      typeof pt.time === "number" &&
      Number.isFinite(pt.time) &&
      typeof pt.price === "number" &&
      Number.isFinite(pt.price)
    ) {
      out.push({ time: pt.time, price: pt.price });
    }
  }
  return out.length >= 2 ? out : undefined;
}

export function sanitizeDrawing(raw: unknown): ChartDrawing | null {
  if (!raw || typeof raw !== "object") return null;
  const d = raw as Record<string, unknown>;
  if (
    typeof d.id !== "string" ||
    !d.id.trim() ||
    typeof d.type !== "string" ||
    !VALID_DRAWING_TYPES.has(d.type as ChartDrawing["type"]) ||
    typeof d.t1 !== "number" ||
    !Number.isFinite(d.t1) ||
    typeof d.p1 !== "number" ||
    !Number.isFinite(d.p1)
  ) {
    return null;
  }
  const normalized: ChartDrawing = {
    id: d.id,
    type: d.type as ChartDrawing["type"],
    t1: d.t1,
    p1: d.p1,
  };
  if (typeof d.t2 === "number" && Number.isFinite(d.t2)) normalized.t2 = d.t2;
  if (typeof d.p2 === "number" && Number.isFinite(d.p2)) normalized.p2 = d.p2;
  if (typeof d.t3 === "number" && Number.isFinite(d.t3)) normalized.t3 = d.t3;
  if (typeof d.p3 === "number" && Number.isFinite(d.p3)) normalized.p3 = d.p3;
  const pts = sanitizePoints(d.points);
  if (pts) normalized.points = pts;
  if (typeof d.stopPrice === "number" && Number.isFinite(d.stopPrice)) normalized.stopPrice = d.stopPrice;
  if (typeof d.targetPrice === "number" && Number.isFinite(d.targetPrice)) normalized.targetPrice = d.targetPrice;
  if (typeof d.color === "string" && d.color.trim()) normalized.color = d.color;
  if (typeof d.fillOpacity === "number" && Number.isFinite(d.fillOpacity)) {
    normalized.fillOpacity = Math.max(0.02, Math.min(0.85, d.fillOpacity));
  }
  if (typeof d.lineWidth === "number" && Number.isFinite(d.lineWidth)) {
    normalized.lineWidth = Math.max(1, Math.min(4, d.lineWidth));
  }
  if (typeof d.lineStyle === "string" && VALID_LINE_STYLES.has(d.lineStyle as DrawingLineStyle)) {
    normalized.lineStyle = d.lineStyle as DrawingLineStyle;
  }
  if (typeof d.extendLeft === "boolean") normalized.extendLeft = d.extendLeft;
  if (typeof d.extendRight === "boolean") normalized.extendRight = d.extendRight;
  if (typeof d.showMidline === "boolean") normalized.showMidline = d.showMidline;
  if (typeof d.arrowEnd === "boolean") normalized.arrowEnd = d.arrowEnd;
  if (typeof d.fontSize === "string" && VALID_FONT_SIZES.has(d.fontSize as DrawingFontSize)) {
    normalized.fontSize = d.fontSize as DrawingFontSize;
  }
  if (typeof d.showBg === "boolean") normalized.showBg = d.showBg;
  if (typeof d.label === "string") normalized.label = d.label;
  if (typeof d.locked === "boolean") normalized.locked = d.locked;
  if (typeof d.visible === "boolean") normalized.visible = d.visible;
  return normalized;
}

export function loadChartDrawings(storageKey: string): ChartDrawing[] {
  if (typeof window === "undefined" || !window.localStorage) return [];
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const out: ChartDrawing[] = [];
    for (const item of parsed) {
      const sanitized = sanitizeDrawing(item);
      if (sanitized) out.push(sanitized);
    }
    return out;
  } catch {
    return [];
  }
}

export function cloneChartDrawing(
  drawing: ChartDrawing,
  offsetTimeSec = 0,
  offsetPrice = 0,
): ChartDrawing {
  return {
    ...drawing,
    id: `${drawing.type}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    t1: drawing.t1 + offsetTimeSec,
    p1: drawing.p1 + offsetPrice,
    t2: drawing.t2 != null ? drawing.t2 + offsetTimeSec : undefined,
    p2: drawing.p2 != null ? drawing.p2 + offsetPrice : undefined,
    t3: drawing.t3 != null ? drawing.t3 + offsetTimeSec : undefined,
    p3: drawing.p3 != null ? drawing.p3 + offsetPrice : undefined,
    points: drawing.points
      ? drawing.points.map((pt) => ({
          time: pt.time + offsetTimeSec,
          price: pt.price + offsetPrice,
        }))
      : undefined,
    stopPrice: drawing.stopPrice != null ? drawing.stopPrice + offsetPrice : undefined,
    targetPrice: drawing.targetPrice != null ? drawing.targetPrice + offsetPrice : undefined,
    locked: false,
    visible: true,
  };
}

export function getDrawingLineDash(style?: DrawingLineStyle): number[] {
  if (style === "dashed") return [6, 4];
  if (style === "dotted") return [2, 3];
  return [];
}

export function resolveSegmentScreenEndpoints(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  plotWidth: number,
  plotHeight: number,
  extendLeft: boolean,
  extendRight: boolean,
): { sx1: number; sy1: number; sx2: number; sy2: number } {
  let sx1 = x1;
  let sy1 = y1;
  let sx2 = x2;
  let sy2 = y2;
  const dx = x2 - x1;
  const dy = y2 - y1;

  if (Math.abs(dx) < 1e-6) {
    if (Math.abs(dy) < 1e-6) return { sx1, sy1, sx2, sy2 };
    if (extendRight) {
      sy2 = dy > 0 ? plotHeight : 0;
    }
    if (extendLeft) {
      sy1 = dy > 0 ? 0 : plotHeight;
    }
    return { sx1, sy1, sx2, sy2 };
  }

  const slope = dy / dx;
  if (extendRight) {
    const targetX = dx > 0 ? plotWidth : 0;
    sx2 = targetX;
    sy2 = y1 + slope * (targetX - x1);
  }
  if (extendLeft) {
    const targetX = dx > 0 ? 0 : plotWidth;
    sx1 = targetX;
    sy1 = y1 + slope * (targetX - x1);
  }
  return { sx1, sy1, sx2, sy2 };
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
  const stepIndex = Math.round(Math.atan2(dy, dx) / step);
  const normalized = ((stepIndex % 8) + 8) % 8;
  if (normalized === 0 || normalized === 4) {
    return { x: x2, y: y1 };
  }
  if (normalized === 2 || normalized === 6) {
    return { x: x1, y: y2 };
  }
  const snappedAngle = stepIndex * step;
  return {
    x: x1 + Math.cos(snappedAngle) * dist,
    y: y1 + Math.sin(snappedAngle) * dist,
  };
}

export function resolveAngleLockedCoords(
  anchorTime: number,
  anchorPrice: number,
  cursorScreenX: number,
  cursorScreenY: number,
  viewport: ViewportState,
  times: Float64Array,
  plotHeight: number,
): { time: number; price: number } {
  const { plotWidth } = viewport.dimensions;
  const ax = logicalToScreenX(timeToLogical(anchorTime, times), viewport.logicalRange, plotWidth);
  const ay = priceToScreenY(anchorPrice, viewport.priceRange, plotHeight);
  if (!Number.isFinite(ax) || !Number.isFinite(ay)) {
    return screenPointToChartCoords(cursorScreenX, cursorScreenY, viewport, times, plotHeight);
  }
  const dx = cursorScreenX - ax;
  const dy = cursorScreenY - ay;
  const dist = Math.hypot(dx, dy);
  if (dist < 2) {
    return { time: anchorTime, price: anchorPrice };
  }
  const step = Math.PI / 4;
  const stepIndex = Math.round(Math.atan2(dy, dx) / step);
  const normalized = ((stepIndex % 8) + 8) % 8;

  // Exact horizontal lock: keep exact anchorPrice with zero float roundtrip drift
  if (normalized === 0 || normalized === 4) {
    const coords = screenPointToChartCoords(cursorScreenX, ay, viewport, times, plotHeight);
    return { time: coords.time, price: anchorPrice };
  }

  // Exact vertical lock: keep exact anchorTime
  if (normalized === 2 || normalized === 6) {
    const coords = screenPointToChartCoords(ax, cursorScreenY, viewport, times, plotHeight);
    return { time: anchorTime, price: coords.price };
  }

  const locked = applyAngleLock(ax, ay, cursorScreenX, cursorScreenY);
  const coords = screenPointToChartCoords(locked.x, locked.y, viewport, times, plotHeight);
  return { time: coords.time, price: coords.price };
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
  rawCandles?: ReadonlyArray<TradingCandle>,
): SnapResult {
  const activeMode: MagnetMode = forceStrong ? "strong" : magnetMode;
  if (activeMode === "off" || buffer.count === 0) {
    return { time: timeSec, price, snapped: false };
  }

  const layout = buffer.getLayout();
  const times = layout.times;
  const logical = timeToLogical(timeSec, times);
  const idx = Math.max(0, Math.min(layout.count - 1, Math.round(logical)));
  const bufCandle = buffer.getCandle(idx);
  if (!bufCandle) {
    return { time: timeSec, price, snapped: false };
  }

  let candle = bufCandle;
  if (rawCandles && rawCandles.length > 0) {
    let rawMatch: TradingCandle | undefined;
    if (rawCandles.length === layout.count) {
      rawMatch = rawCandles[idx];
    } else {
      let lo = 0;
      let hi = rawCandles.length - 1;
      while (lo <= hi) {
        const mid = (lo + hi) >> 1;
        const c = rawCandles[mid]!;
        const t = toUnixSeconds(c.time);
        if (t === bufCandle.time) {
          rawMatch = c;
          break;
        }
        if (t < bufCandle.time) lo = mid + 1;
        else hi = mid - 1;
      }
    }
    if (
      rawMatch &&
      Number.isFinite(rawMatch.open) &&
      Number.isFinite(rawMatch.high) &&
      Number.isFinite(rawMatch.low) &&
      Number.isFinite(rawMatch.close)
    ) {
      candle = {
        time: bufCandle.time,
        open: rawMatch.open,
        high: rawMatch.high,
        low: rawMatch.low,
        close: rawMatch.close,
      };
    }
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

function buildFibInternalLevels(
  p1: number,
  p2: number,
  baseColor: string,
  decimals: number,
  isDark: boolean,
): NonNullable<TradingBox["internalLevels"]> {
  const bottom = Math.min(p1, p2);
  const span = Math.abs(p1 - p2);
  const oteAccent = isDark ? "#f59e0b" : "#b45309";
  const eqAccent = isDark ? "#38bdf8" : "#0284c7";
  return FIB_RETRACEMENT_RATIOS.map((lvlRatio) => {
    const levelPrice = p2 + lvlRatio * (p1 - p2);
    const ratioInBox = span > 0 ? (levelPrice - bottom) / span : lvlRatio;
    const isEq = lvlRatio === 0.5;
    const isOte = lvlRatio === 0.618 || lvlRatio === 0.705;
    return {
      ratio: ratioInBox,
      label: `${lvlRatio} (${levelPrice.toFixed(decimals)})`,
      color: isEq ? eqAccent : isOte ? oteAccent : baseColor,
      dashed: lvlRatio !== 0 && lvlRatio !== 1 && lvlRatio !== 0.618,
    };
  });
}

export function resolveChannelScreenGeometry(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  y3AtT1: number,
  plotWidth: number,
  plotHeight: number,
  extendLeft: boolean,
  extendRight: boolean,
): {
  sx1: number;
  sy1: number;
  sx2: number;
  sy2: number;
  dy: number;
  p3HandleX: number;
  p3HandleY: number;
} {
  const dy = y3AtT1 - y1;
  const { sx1, sy1, sx2, sy2 } = resolveSegmentScreenEndpoints(
    x1,
    y1,
    x2,
    y2,
    plotWidth,
    plotHeight,
    extendLeft,
    extendRight,
  );
  return {
    sx1,
    sy1,
    sx2,
    sy2,
    dy,
    p3HandleX: (x1 + x2) / 2,
    p3HandleY: (y1 + y2) / 2 + dy,
  };
}

export function getTextNoteLayout(
  text: string,
  fontSize: DrawingFontSize = "md",
  ctx?: CanvasRenderingContext2D,
): {
  fontPx: number;
  font: string;
  lines: string[];
  lineH: number;
  padX: number;
  padY: number;
  w: number;
  h: number;
} {
  const fontPx = fontSize === "sm" ? 11 : fontSize === "lg" ? 15 : 13;
  const font = `600 ${fontPx}px ${LABEL_FONT_FAMILY}`;
  const raw = text.trim() || "Note";
  const lines = raw.split(/\r?\n/).slice(0, 8);
  const lineH = Math.round(fontPx * 1.35);
  const padX = fontSize === "sm" ? 8 : fontSize === "lg" ? 12 : 10;
  const padY = fontSize === "sm" ? 4 : fontSize === "lg" ? 7 : 5;
  let maxW = 0;
  if (ctx) {
    ctx.font = font;
    for (const line of lines) {
      maxW = Math.max(maxW, ctx.measureText(line).width);
    }
  } else {
    for (const line of lines) {
      maxW = Math.max(maxW, line.length * fontPx * 0.62);
    }
  }
  const w = Math.max(36, Math.ceil(maxW + padX * 2));
  const h = Math.max(22, lines.length * lineH + padY * 2);
  return { fontPx, font, lines, lineH, padX, padY, w, h };
}

export function drawingsToPrimitives(
  drawings: ChartDrawing[],
  decimals: number,
  isDark = true,
): {
  boxes: TradingBox[];
  segments: TradingSegment[];
  levels: TradingLevel[];
  polylines: TradingPolyline[];
  notes: DrawingTextNote[];
} {
  const boxes: TradingBox[] = [];
  const segments: TradingSegment[] = [];
  const levels: TradingLevel[] = [];
  const polylines: TradingPolyline[] = [];
  const notes: DrawingTextNote[] = [];
  const ptsFactor = computePointsFactor(decimals);

  for (const d of drawings) {
    if (d.visible === false) continue;

    if (d.type === "horizontal") {
      const style = d.lineStyle ?? "solid";
      levels.push({
        id: `udraw-${d.id}`,
        price: d.p1,
        title: d.label
          ? `${d.label} · ${d.p1.toFixed(decimals)}`
          : `Line ${d.p1.toFixed(decimals)}`,
        color: resolveDrawingDisplayColor(d.color, d.type, isDark),
        dashed: style !== "solid",
        lineWidth: d.lineWidth ?? 1.5,
        lineStyle: style,
      });
    } else if (d.type === "horizontal_ray") {
      const style = d.lineStyle ?? "solid";
      segments.push({
        id: `udraw-${d.id}`,
        t1: d.t1,
        y1: d.p1,
        t2: d.t1 + 3600,
        y2: d.p1,
        color: resolveDrawingDisplayColor(d.color, d.type, isDark),
        lineWidth: d.lineWidth ?? 1.5,
        lineStyle: style,
        extend: "right",
        endpoint: "none",
        endpointStart: "hollow_circle",
        kind: "ray",
        label: d.label || `Ray ${d.p1.toFixed(decimals)}`,
      });
    } else if (d.type === "vertical") {
      const style = d.lineStyle ?? "solid";
      segments.push({
        id: `udraw-${d.id}`,
        t1: d.t1,
        y1: d.p1,
        t2: d.t1,
        y2: d.p1,
        color: resolveDrawingDisplayColor(d.color, d.type, isDark),
        lineWidth: d.lineWidth ?? 1.5,
        lineStyle: style,
        extend: "none",
        endpoint: "none",
        kind: "vertical",
        label: d.label,
        labelPosition: "left",
      });
    } else if (d.type === "crossline") {
      const style = d.lineStyle ?? "solid";
      const color = resolveDrawingDisplayColor(d.color, d.type, isDark);
      const width = d.lineWidth ?? 1.5;
      levels.push({
        id: `udraw-${d.id}`,
        price: d.p1,
        title: d.label
          ? `${d.label} · ${d.p1.toFixed(decimals)}`
          : `Cross ${d.p1.toFixed(decimals)}`,
        color,
        dashed: style !== "solid",
        lineWidth: width,
        lineStyle: style,
      });
      segments.push({
        id: `udraw-${d.id}`,
        t1: d.t1,
        y1: d.p1,
        t2: d.t1,
        y2: d.p1,
        color,
        lineWidth: width,
        lineStyle: style,
        extend: "none",
        endpoint: "none",
        kind: "vertical",
        label: d.label,
        labelPosition: "left",
      });
    } else if (
      (d.type === "trendline" ||
        d.type === "ray" ||
        d.type === "extended_line" ||
        d.type === "arrow") &&
      d.t2 != null &&
      d.p2 != null
    ) {
      const extendRight =
        d.type === "ray" || d.type === "extended_line" || Boolean(d.extendRight);
      const extendLeft = d.type === "extended_line" || Boolean(d.extendLeft);
      const extend =
        extendLeft && extendRight
          ? "both"
          : extendLeft
            ? "left"
            : extendRight
              ? "right"
              : "none";
      segments.push({
        id: `udraw-${d.id}`,
        t1: d.t1,
        y1: d.p1,
        t2: d.t2,
        y2: d.p2,
        color: resolveDrawingDisplayColor(d.color, d.type, isDark),
        lineWidth: d.lineWidth ?? 1.75,
        lineStyle: d.lineStyle ?? "solid",
        extend,
        endpoint:
          d.type === "arrow"
            ? "arrow_right"
            : extend !== "none"
              ? "none"
              : "circle",
        kind: d.type === "ray" ? "ray" : "trendline",
        label: d.label,
      });
    } else if (
      d.type === "channel" &&
      d.t2 != null &&
      d.p2 != null &&
      d.p3 != null
    ) {
      const baseColor = resolveDrawingDisplayColor(d.color, d.type, isDark);
      const fillOpacity = d.fillOpacity ?? (isDark ? 0.1 : 0.08);
      const dp = d.p3 - d.p1;
      const top = Math.max(d.p1, d.p2, d.p1 + dp, d.p2 + dp);
      const bottom = Math.min(d.p1, d.p2, d.p1 + dp, d.p2 + dp);
      boxes.push({
        id: `udraw-${d.id}`,
        top,
        bottom,
        startTime: Math.min(d.t1, d.t2),
        endTime: Math.max(d.t1, d.t2),
        extendLeft: d.extendLeft,
        extendRight: d.extendRight,
        color: colorToRgba(baseColor, fillOpacity),
        borderColor: baseColor,
        borderWidth: d.lineWidth ?? 1.5,
        borderStyle: d.lineStyle ?? "solid",
        label: d.label,
        kind: "custom",
        channel: {
          t1: d.t1,
          p1: d.p1,
          t2: d.t2,
          p2: d.p2,
          p3: d.p3,
          showMidline: d.showMidline !== false,
          fillColor: colorToRgba(baseColor, fillOpacity),
        },
      });
    } else if ((d.type === "fvg_box" || d.type === "rect") && d.t2 != null && d.p2 != null) {
      const top = Math.max(d.p1, d.p2);
      const bottom = Math.min(d.p1, d.p2);
      const tStart = Math.min(d.t1, d.t2);
      const tEnd = Math.max(d.t1, d.t2);
      const baseColor = resolveDrawingDisplayColor(d.color, d.type, isDark);
      const isFvg = d.type === "fvg_box";
      const fillOpacity = d.fillOpacity ?? (isDark ? (isFvg ? 0.14 : 0.12) : (isFvg ? 0.11 : 0.09));
      boxes.push({
        id: `udraw-${d.id}`,
        top,
        bottom,
        startTime: tStart,
        endTime: tEnd,
        extendLeft: d.extendLeft,
        extendRight: d.extendRight,
        color: colorToRgba(baseColor, fillOpacity),
        borderColor: baseColor,
        borderWidth: d.lineWidth ?? 1.25,
        borderStyle: d.lineStyle ?? "solid",
        midline: isFvg ? d.showMidline !== false : Boolean(d.showMidline),
        midlineLabel: isFvg ? "CE 50%" : undefined,
        glassStyle: isFvg,
        label: isFvg ? d.label || `Zone Δ ${(top - bottom).toFixed(decimals)}` : d.label,
        kind: "custom",
      });
    } else if (d.type === "fib_retracement" && d.t2 != null && d.p2 != null) {
      const top = Math.max(d.p1, d.p2);
      const bottom = Math.min(d.p1, d.p2);
      const tStart = Math.min(d.t1, d.t2);
      const tEnd = Math.max(d.t1, d.t2);
      const baseColor = resolveDrawingDisplayColor(d.color, d.type, isDark);
      const fillOpacity = d.fillOpacity ?? (isDark ? 0.08 : 0.06);
      boxes.push({
        id: `udraw-${d.id}`,
        top,
        bottom,
        startTime: tStart,
        endTime: tEnd === tStart ? tStart + 60 : tEnd,
        extendLeft: d.extendLeft,
        extendRight: d.extendRight,
        color: colorToRgba(baseColor, fillOpacity),
        borderColor: baseColor,
        borderWidth: d.lineWidth ?? 1,
        borderStyle: d.lineStyle ?? "dashed",
        dashed: (d.lineStyle ?? "dashed") !== "solid",
        midline: false,
        internalLevels: buildFibInternalLevels(
          d.p1,
          d.p2,
          baseColor,
          decimals,
          isDark,
        ),
        label: d.label,
        kind: "custom",
      });
    } else if (
      (d.type === "path" || d.type === "brush") &&
      d.points &&
      d.points.length >= 2
    ) {
      const baseColor = resolveDrawingDisplayColor(d.color, d.type, isDark);
      polylines.push({
        id: `udraw-${d.id}`,
        points: d.points.map((pt) => ({ time: pt.time, price: pt.price })),
        color: baseColor,
        lineWidth: d.lineWidth ?? (d.type === "brush" ? 2.25 : 1.75),
        lineStyle: d.lineStyle ?? "solid",
        endpoint: d.type === "path" && d.arrowEnd !== false ? "arrow_right" : "none",
        smooth: d.type === "brush",
        label: d.label,
        kind: "custom",
      });
    } else if (d.type === "text") {
      notes.push({
        id: `udraw-${d.id}`,
        time: d.t1,
        price: d.p1,
        text: d.label?.trim() || "Note",
        color: resolveDrawingDisplayColor(d.color, d.type, isDark),
        fontSize: d.fontSize ?? "md",
        showBg: d.showBg !== false,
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
        extendRight: d.extendRight,
        color: "transparent",
        kind: "risk_reward",
        label: d.label,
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

  return { boxes, segments, levels, polylines, notes };
}

export function filterActiveDragPrimitives(
  boxes: TradingBox[],
  segments: TradingSegment[],
  levels: TradingLevel[],
  activeDrag: ChartDrawing | null,
  drawings: ChartDrawing[],
  decimals: number,
  isDark = true,
  polylines: TradingPolyline[] = [],
  notes: DrawingTextNote[] = [],
): {
  boxes: TradingBox[];
  segments: TradingSegment[];
  levels: TradingLevel[];
  polylines: TradingPolyline[];
  notes: DrawingTextNote[];
} {
  if (!activeDrag) return { boxes, segments, levels, polylines, notes };
  const dragPrimId = `udraw-${activeDrag.id}`;
  const filteredBoxes = boxes.some((b) => b.id === dragPrimId)
    ? boxes.filter((b) => b.id !== dragPrimId)
    : boxes;
  const filteredSegments = segments.some((s) => s.id === dragPrimId)
    ? segments.filter((s) => s.id !== dragPrimId)
    : segments;
  const filteredPolylines = polylines.some((p) => p.id === dragPrimId)
    ? polylines.filter((p) => p.id !== dragPrimId)
    : polylines;
  const filteredNotes = notes.some((n) => n.id === dragPrimId)
    ? notes.filter((n) => n.id !== dragPrimId)
    : notes;

  let filteredLevels = levels;
  if (levels.some((l) => l.id === dragPrimId)) {
    filteredLevels = levels.filter((l) => l.id !== dragPrimId);
  } else {
    const orig = drawings.find((d) => d.id === activeDrag.id);
    if (orig?.type === "horizontal") {
      const expectedTitle = orig.label
        ? `${orig.label} · ${orig.p1.toFixed(decimals)}`
        : `Line ${orig.p1.toFixed(decimals)}`;
      const expectedColor = resolveDrawingDisplayColor(orig.color, orig.type, isDark);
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
  }

  return {
    boxes: filteredBoxes,
    segments: filteredSegments,
    levels: filteredLevels,
    polylines: filteredPolylines,
    notes: filteredNotes,
  };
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
  isDark = true,
): Array<{ handle: DrawingHandleKind; x: number; y: number; color: string }> {
  if (d.visible === false) return [];
  const { plotWidth } = viewport.dimensions;
  const x1 = logicalToScreenX(timeToLogical(d.t1, times), viewport.logicalRange, plotWidth);
  const y1 = priceToScreenY(d.p1, viewport.priceRange, plotHeight);
  const lockAccent = d.locked ? "#94a3b8" : null;
  const resolvedColor = resolveDrawingDisplayColor(d.color, d.type, isDark);

  if (d.type === "horizontal") {
    return [
      {
        handle: "p1",
        x: Math.min(plotWidth - 24, Math.max(24, x1)),
        y: y1,
        color: lockAccent ?? resolvedColor,
      },
    ];
  }

  if (d.type === "horizontal_ray" || d.type === "crossline") {
    return [
      {
        handle: "p1",
        x: x1,
        y: y1,
        color: lockAccent ?? resolvedColor,
      },
    ];
  }

  if (d.type === "vertical") {
    return [
      {
        handle: "p1",
        x: x1,
        y: plotHeight / 2,
        color: lockAccent ?? resolvedColor,
      },
    ];
  }

  if (d.type === "text") {
    const layout = getTextNoteLayout(d.label || "Note", d.fontSize ?? "md");
    return [
      {
        handle: "p1",
        x: x1 - layout.w / 2,
        y: y1,
        color: lockAccent ?? resolvedColor,
      },
    ];
  }

  if (d.type === "path" && d.points && d.points.length >= 2) {
    const primaryColor = lockAccent ?? resolvedColor;
    const out: Array<{ handle: DrawingHandleKind; x: number; y: number; color: string }> = [];
    for (let i = 0; i < d.points.length; i++) {
      const pt = d.points[i]!;
      out.push({
        handle: `pt:${i}`,
        x: logicalToScreenX(timeToLogical(pt.time, times), viewport.logicalRange, plotWidth),
        y: priceToScreenY(pt.price, viewport.priceRange, plotHeight),
        color: primaryColor,
      });
    }
    return out;
  }

  if (d.type === "brush" && d.points && d.points.length >= 2) {
    const primaryColor = lockAccent ?? resolvedColor;
    const first = d.points[0]!;
    const last = d.points[d.points.length - 1]!;
    return [
      {
        handle: "body",
        x: logicalToScreenX(timeToLogical(first.time, times), viewport.logicalRange, plotWidth),
        y: priceToScreenY(first.price, viewport.priceRange, plotHeight),
        color: primaryColor,
      },
      {
        handle: "body",
        x: logicalToScreenX(timeToLogical(last.time, times), viewport.logicalRange, plotWidth),
        y: priceToScreenY(last.price, viewport.priceRange, plotHeight),
        color: primaryColor,
      },
    ];
  }

  const primaryColor = lockAccent ?? resolvedColor;
  const handles: Array<{ handle: DrawingHandleKind; x: number; y: number; color: string }> = [
    { handle: "p1", x: x1, y: y1, color: primaryColor },
  ];

  if (d.t2 != null) {
    const x2 = logicalToScreenX(timeToLogical(d.t2, times), viewport.logicalRange, plotWidth);
    if (d.type === "position_long" || d.type === "position_short") {
      const stop = d.stopPrice ?? d.p1;
      const target = d.targetPrice ?? d.p2 ?? d.p1;
      const midX = (x1 + x2) / 2;
      handles.push(
        { handle: "p2", x: x2, y: y1, color: "#94a3b8" },
        {
          handle: "target",
          x: midX,
          y: priceToScreenY(target, viewport.priceRange, plotHeight),
          color: lockAccent ?? (isDark ? "#10b981" : "#059669"),
        },
        {
          handle: "stop",
          x: midX,
          y: priceToScreenY(stop, viewport.priceRange, plotHeight),
          color: lockAccent ?? (isDark ? "#f43f5e" : "#e11d48"),
        },
      );
    } else if (d.p2 != null && (d.type === "fvg_box" || d.type === "rect" || d.type === "fib_retracement")) {
      const y2 = priceToScreenY(d.p2, viewport.priceRange, plotHeight);
      const minX = Math.min(x1, x2);
      const maxX = Math.max(x1, x2);
      const minY = Math.min(y1, y2);
      const maxY = Math.max(y1, y2);
      const midX = (minX + maxX) / 2;
      const midY = (minY + maxY) / 2;
      handles.push(
        { handle: "p2", x: x2, y: y2, color: primaryColor },
        { handle: "p1x_p2y", x: x1, y: y2, color: primaryColor },
        { handle: "p2x_p1y", x: x2, y: y1, color: primaryColor },
      );
      if (maxX - minX >= 28) {
        handles.push(
          { handle: "top", x: midX, y: minY, color: primaryColor },
          { handle: "bottom", x: midX, y: maxY, color: primaryColor },
        );
      }
      if (maxY - minY >= 28) {
        handles.push(
          { handle: "left", x: minX, y: midY, color: primaryColor },
          { handle: "right", x: maxX, y: midY, color: primaryColor },
        );
      }
    } else if (d.type === "channel" && d.p2 != null && d.p3 != null) {
      const y2 = priceToScreenY(d.p2, viewport.priceRange, plotHeight);
      const y3AtT1 = priceToScreenY(d.p3, viewport.priceRange, plotHeight);
      const dy = y3AtT1 - y1;
      handles.push(
        { handle: "p2", x: x2, y: y2, color: primaryColor },
        {
          handle: "p3",
          x: (x1 + x2) / 2,
          y: (y1 + y2) / 2 + dy,
          color: primaryColor,
        },
      );
    } else if (d.p2 != null) {
      handles.push({
        handle: "p2",
        x: x2,
        y: priceToScreenY(d.p2, viewport.priceRange, plotHeight),
        color: primaryColor,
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

function parseCssColorRgb(color: string): [number, number, number] | null {
  const c = color.trim();
  if (c.startsWith("#")) {
    let hex = c.slice(1);
    if (hex.length === 3 || hex.length === 4) {
      hex = hex
        .split("")
        .map((ch) => ch + ch)
        .join("");
    }
    if (hex.length < 6) return null;
    const r = parseInt(hex.slice(0, 2), 16);
    const g = parseInt(hex.slice(2, 4), 16);
    const b = parseInt(hex.slice(4, 6), 16);
    return [r, g, b].every(Number.isFinite) ? [r, g, b] : null;
  }
  const m = c.match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
}

function relativeLuminance([r, g, b]: [number, number, number]): number {
  const lin = (v: number) => {
    const x = v / 255;
    return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

/**
 * Candle colors can match the canvas (e.g. Monochrome Paper: white bull on white). Overlay strokes
 * and fills derived from such a color vanish, so fall back to the theme text color when the
 * contrast ratio against the background is too low.
 */
export function resolveOverlayAccent(accent: string, background: string, fallback: string): string {
  const fg = parseCssColorRgb(accent);
  const bg = parseCssColorRgb(background);
  if (!fg || !bg) return accent;
  const a = relativeLuminance(fg);
  const b = relativeLuminance(bg);
  const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  return ratio < 2.2 ? fallback : accent;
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
  const accent = resolveOverlayAccent(isUp ? theme.bull : theme.bear, theme.background, theme.text);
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

function drawHudArrowhead(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  size = 8,
): void {
  const angle = Math.atan2(y2 - y1, x2 - x1);
  if (!Number.isFinite(angle)) return;
  ctx.beginPath();
  ctx.moveTo(x2, y2);
  ctx.lineTo(
    x2 - size * Math.cos(angle - Math.PI / 6),
    y2 - size * Math.sin(angle - Math.PI / 6),
  );
  ctx.lineTo(
    x2 - size * Math.cos(angle + Math.PI / 6),
    y2 - size * Math.sin(angle + Math.PI / 6),
  );
  ctx.closePath();
  ctx.fill();
}

function renderFibPreview(
  ctx: CanvasRenderingContext2D,
  p1: number,
  p2: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  plotWidth: number,
  plotHeight: number,
  decimals: number,
  theme: AuroraTheme,
  accent: string,
  fillOpacity: number,
  lineWidth: number,
  lineStyle?: DrawingLineStyle,
  extendLeft?: boolean,
  extendRight?: boolean,
): void {
  const isDark = theme.isDark !== false;
  const minX = extendLeft ? 0 : Math.min(x1, x2);
  const maxX = extendRight ? plotWidth : Math.max(x1, x2);
  const minY = Math.min(y1, y2);
  const w = Math.max(2, maxX - minX);
  const h = Math.abs(y2 - y1);

  ctx.fillStyle = colorToRgba(accent, fillOpacity);
  ctx.fillRect(minX, minY, w, h);
  ctx.strokeStyle = accent;
  ctx.lineWidth = lineWidth;
  ctx.setLineDash(getDrawingLineDash(lineStyle ?? "dashed"));
  ctx.strokeRect(
    snap(minX),
    snap(minY),
    Math.max(1, Math.floor(w)),
    Math.max(1, Math.floor(h)),
  );
  ctx.setLineDash([]);

  const span = Math.abs(p1 - p2);
  if (h >= 8 && span > 0) {
    const bottom = Math.min(p1, p2);
    const maxY = minY + h;
    ctx.font = `500 10px ${LABEL_FONT_FAMILY}`;
    ctx.textAlign = "left";
    ctx.textBaseline = "bottom";
    for (const lvlRatio of FIB_RETRACEMENT_RATIOS) {
      const price = p2 + lvlRatio * (p1 - p2);
      const ratioInBox = (price - bottom) / span;
      const lvlY = snap(maxY - h * ratioInBox);
      if (lvlY < minY || lvlY > maxY) continue;
      ctx.strokeStyle =
        lvlRatio === 0.5
          ? resolveDefaultDrawingColor("trendline", isDark)
          : accent;
      ctx.globalAlpha = isDark ? 0.55 : 0.72;
      ctx.setLineDash(
        lvlRatio !== 0 && lvlRatio !== 1 && lvlRatio !== 0.618 ? [2, 2] : [],
      );
      ctx.beginPath();
      ctx.moveTo(minX, lvlY);
      ctx.lineTo(minX + w, lvlY);
      ctx.stroke();
      ctx.globalAlpha = 1;
      if (w >= 48) {
        ctx.fillStyle =
          lvlRatio === 0.5
            ? resolveDefaultDrawingColor("trendline", isDark)
            : accent;
        ctx.fillText(
          `${lvlRatio} (${price.toFixed(decimals)})`,
          minX + 4,
          lvlY - 2,
        );
      }
    }
    ctx.setLineDash([]);
  }
  drawCompactHudPill(
    ctx,
    `Fib Δ ${span.toFixed(decimals)}`,
    x2,
    y2,
    plotWidth,
    plotHeight,
    accent,
    theme,
  );
}

function drawTextNoteBox(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  text: string,
  color: string,
  fontSize: DrawingFontSize,
  showBg: boolean,
  theme: AuroraTheme,
): void {
  const isDark = theme.isDark !== false;
  const layout = getTextNoteLayout(text, fontSize, ctx);
  const bx = Math.round(x1 - layout.w / 2);
  const by = Math.round(y1 - layout.h / 2);

  if (showBg) {
    ctx.fillStyle = isDark ? "rgba(8, 10, 14, 0.88)" : "rgba(255, 255, 255, 0.94)";
    ctx.strokeStyle = colorToRgba(color, 0.65);
    ctx.lineWidth = 1;
    ctx.beginPath();
    safeRoundRect(ctx, bx, by, layout.w, layout.h, LABEL_RADIUS + 1);
    ctx.fill();
    ctx.stroke();
  }

  ctx.font = layout.font;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = color;
  const startY = by + layout.padY + layout.lineH / 2;
  for (let i = 0; i < layout.lines.length; i++) {
    ctx.fillText(layout.lines[i]!, Math.round(x1), Math.round(startY + i * layout.lineH));
  }
}

export function renderTextNotes(
  ctx: CanvasRenderingContext2D,
  notes: DrawingTextNote[],
  viewport: ViewportState,
  times: Float64Array,
  plotHeight: number,
  theme: AuroraTheme,
): void {
  if (!notes || notes.length === 0) return;
  const { plotWidth } = viewport.dimensions;
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, plotWidth, plotHeight);
  ctx.clip();

  for (const n of notes) {
    const x1 = logicalToScreenX(timeToLogical(n.time, times), viewport.logicalRange, plotWidth);
    const y1 = priceToScreenY(n.price, viewport.priceRange, plotHeight);
    if (!Number.isFinite(x1) || !Number.isFinite(y1)) continue;
    if (x1 < -180 || x1 > plotWidth + 180 || y1 < -80 || y1 > plotHeight + 80) continue;
    drawTextNoteBox(ctx, x1, y1, n.text, n.color, n.fontSize, n.showBg, theme);
  }

  ctx.restore();
}

function renderChannelPreview(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  y3AtT1: number,
  plotWidth: number,
  plotHeight: number,
  accent: string,
  fillOpacity: number,
  lineWidth: number,
  lineStyle: DrawingLineStyle | undefined,
  extendLeft: boolean,
  extendRight: boolean,
  showMidline: boolean,
): void {
  const geom = resolveChannelScreenGeometry(
    x1,
    y1,
    x2,
    y2,
    y3AtT1,
    plotWidth,
    plotHeight,
    extendLeft,
    extendRight,
  );
  ctx.fillStyle = colorToRgba(accent, fillOpacity);
  ctx.beginPath();
  ctx.moveTo(geom.sx1, geom.sy1);
  ctx.lineTo(geom.sx2, geom.sy2);
  ctx.lineTo(geom.sx2, geom.sy2 + geom.dy);
  ctx.lineTo(geom.sx1, geom.sy1 + geom.dy);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = accent;
  ctx.lineWidth = lineWidth;
  ctx.setLineDash(getDrawingLineDash(lineStyle));
  ctx.beginPath();
  ctx.moveTo(geom.sx1, geom.sy1);
  ctx.lineTo(geom.sx2, geom.sy2);
  ctx.moveTo(geom.sx1, geom.sy1 + geom.dy);
  ctx.lineTo(geom.sx2, geom.sy2 + geom.dy);
  ctx.stroke();

  if (showMidline && Math.abs(geom.dy) >= 8) {
    ctx.setLineDash([4, 4]);
    ctx.globalAlpha = 0.65;
    ctx.beginPath();
    ctx.moveTo(geom.sx1, geom.sy1 + geom.dy / 2);
    ctx.lineTo(geom.sx2, geom.sy2 + geom.dy / 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  ctx.setLineDash([]);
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
  if (drawing.visible === false) return;
  const isDark = theme.isDark !== false;
  const { plotWidth } = viewport.dimensions;
  const y1 = priceToScreenY(drawing.p1, viewport.priceRange, plotHeight);
  if (!Number.isFinite(y1)) return;

  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, plotWidth, plotHeight);
  ctx.clip();

  if (drawing.type === "text") {
    const x1 = logicalToScreenX(timeToLogical(drawing.t1, times), viewport.logicalRange, plotWidth);
    if (Number.isFinite(x1)) {
      const accent = resolveDrawingDisplayColor(drawing.color, drawing.type, isDark);
      drawTextNoteBox(
        ctx,
        x1,
        y1,
        drawing.label?.trim() || "Note",
        accent,
        drawing.fontSize ?? "md",
        drawing.showBg !== false,
        theme,
      );
    }
    ctx.restore();
    return;
  }

  if ((drawing.type === "path" || drawing.type === "brush") && drawing.points && drawing.points.length >= 2) {
    const accent = resolveDrawingDisplayColor(drawing.color, drawing.type, isDark);
    const pts: Array<{ x: number; y: number }> = [];
    for (const pt of drawing.points) {
      const px = logicalToScreenX(timeToLogical(pt.time, times), viewport.logicalRange, plotWidth);
      const py = priceToScreenY(pt.price, viewport.priceRange, plotHeight);
      if (Number.isFinite(px) && Number.isFinite(py)) pts.push({ x: px, y: py });
    }
    if (pts.length >= 2) {
      ctx.strokeStyle = accent;
      ctx.lineWidth = drawing.lineWidth ?? (drawing.type === "brush" ? 2.25 : 1.75);
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.setLineDash(getDrawingLineDash(drawing.lineStyle));
      ctx.beginPath();
      ctx.moveTo(pts[0]!.x, pts[0]!.y);
      if (drawing.type === "brush" && pts.length >= 3) {
        for (let i = 1; i < pts.length - 1; i++) {
          const midX = (pts[i]!.x + pts[i + 1]!.x) / 2;
          const midY = (pts[i]!.y + pts[i + 1]!.y) / 2;
          ctx.quadraticCurveTo(pts[i]!.x, pts[i]!.y, midX, midY);
        }
        const last = pts[pts.length - 1]!;
        ctx.lineTo(last.x, last.y);
      } else {
        for (let i = 1; i < pts.length; i++) {
          ctx.lineTo(pts[i]!.x, pts[i]!.y);
        }
      }
      ctx.stroke();
      ctx.setLineDash([]);
      if (drawing.type === "path" && drawing.arrowEnd !== false) {
        const a = pts[pts.length - 2]!;
        const b = pts[pts.length - 1]!;
        ctx.fillStyle = accent;
        drawHudArrowhead(ctx, a.x, a.y, b.x, b.y, 8);
      }
    }
    ctx.restore();
    return;
  }

  if (drawing.type === "horizontal") {
    const accent = resolveDrawingDisplayColor(drawing.color, drawing.type, isDark);
    const snappedY = snap(y1);
    ctx.strokeStyle = accent;
    ctx.lineWidth = drawing.lineWidth ?? 1.5;
    ctx.setLineDash(getDrawingLineDash(drawing.lineStyle));
    ctx.beginPath();
    ctx.moveTo(0, snappedY);
    ctx.lineTo(plotWidth, snappedY);
    ctx.stroke();
    ctx.setLineDash([]);

    const labelText = drawing.label
      ? `${drawing.label} · ${drawing.p1.toFixed(decimals)}`
      : drawing.p1.toFixed(decimals);
    drawCompactHudPill(ctx, labelText, plotWidth, snappedY, plotWidth, plotHeight, accent, theme, true);
    ctx.restore();
    return;
  }

  if (drawing.type === "horizontal_ray") {
    const x1 = logicalToScreenX(timeToLogical(drawing.t1, times), viewport.logicalRange, plotWidth);
    if (!Number.isFinite(x1)) {
      ctx.restore();
      return;
    }
    const accent = resolveDrawingDisplayColor(drawing.color, drawing.type, isDark);
    const snappedY = snap(y1);
    ctx.strokeStyle = accent;
    ctx.lineWidth = drawing.lineWidth ?? 1.5;
    ctx.setLineDash(getDrawingLineDash(drawing.lineStyle));
    ctx.beginPath();
    ctx.moveTo(x1, snappedY);
    ctx.lineTo(plotWidth, snappedY);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = theme.background;
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(x1, snappedY, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    const labelText = drawing.label
      ? `${drawing.label} · ${drawing.p1.toFixed(decimals)}`
      : `Ray · ${drawing.p1.toFixed(decimals)}`;
    drawCompactHudPill(ctx, labelText, plotWidth, snappedY, plotWidth, plotHeight, accent, theme, true);
    ctx.restore();
    return;
  }

  if (drawing.type === "vertical") {
    const x1 = snap(logicalToScreenX(timeToLogical(drawing.t1, times), viewport.logicalRange, plotWidth));
    if (!Number.isFinite(x1)) {
      ctx.restore();
      return;
    }
    const accent = resolveDrawingDisplayColor(drawing.color, drawing.type, isDark);
    ctx.strokeStyle = accent;
    ctx.lineWidth = drawing.lineWidth ?? 1.5;
    ctx.setLineDash(getDrawingLineDash(drawing.lineStyle));
    ctx.beginPath();
    ctx.moveTo(x1, 0);
    ctx.lineTo(x1, plotHeight);
    ctx.stroke();
    ctx.setLineDash([]);
    if (drawing.label) {
      drawCompactHudPill(ctx, drawing.label, x1, 24, plotWidth, plotHeight, accent, theme);
    }
    ctx.restore();
    return;
  }

  if (drawing.type === "crossline") {
    const x1 = snap(logicalToScreenX(timeToLogical(drawing.t1, times), viewport.logicalRange, plotWidth));
    if (!Number.isFinite(x1)) {
      ctx.restore();
      return;
    }
    const accent = resolveDrawingDisplayColor(drawing.color, drawing.type, isDark);
    const snappedY = snap(y1);
    ctx.strokeStyle = accent;
    ctx.lineWidth = drawing.lineWidth ?? 1.5;
    ctx.setLineDash(getDrawingLineDash(drawing.lineStyle));
    ctx.beginPath();
    ctx.moveTo(0, snappedY);
    ctx.lineTo(plotWidth, snappedY);
    ctx.moveTo(x1, 0);
    ctx.lineTo(x1, plotHeight);
    ctx.stroke();
    ctx.setLineDash([]);

    const labelText = drawing.label
      ? `${drawing.label} · ${drawing.p1.toFixed(decimals)}`
      : drawing.p1.toFixed(decimals);
    drawCompactHudPill(ctx, labelText, plotWidth, snappedY, plotWidth, plotHeight, accent, theme, true);
    ctx.restore();
    return;
  }

  if (drawing.t2 == null) {
    ctx.restore();
    return;
  }

  const x1 = logicalToScreenX(timeToLogical(drawing.t1, times), viewport.logicalRange, plotWidth);
  const x2 = logicalToScreenX(timeToLogical(drawing.t2, times), viewport.logicalRange, plotWidth);

  if (drawing.type === "position_long" || drawing.type === "position_short") {
    const entry = drawing.p1;
    const fallbackStop = drawing.type === "position_long" ? entry * 0.995 : entry * 1.005;
    const fallbackTarget = drawing.type === "position_long" ? entry * 1.01 : entry * 0.99;
    const stop = drawing.stopPrice ?? fallbackStop;
    const target = drawing.targetPrice ?? drawing.p2 ?? fallbackTarget;
    const yStop = priceToScreenY(stop, viewport.priceRange, plotHeight);
    const yTarget = priceToScreenY(target, viewport.priceRange, plotHeight);
    const minX = Math.min(x1, x2);
    const rawW = drawing.extendRight ? Math.max(20, plotWidth - minX) : Math.max(20, Math.abs(x2 - x1));
    const w = rawW;
    const targetMinY = Math.min(y1, yTarget);
    const targetH = Math.abs(yTarget - y1);
    const stopMinY = Math.min(y1, yStop);
    const stopH = Math.abs(yStop - y1);
    const bullAccent = isDark ? "#10b981" : "#059669";
    const bearAccent = isDark ? "#f43f5e" : "#e11d48";

    ctx.fillStyle = colorToRgba(bullAccent, isDark ? 0.12 : 0.14);
    ctx.fillRect(minX, targetMinY, w, targetH);
    ctx.fillStyle = colorToRgba(bearAccent, isDark ? 0.12 : 0.14);
    ctx.fillRect(minX, stopMinY, w, stopH);

    ctx.lineWidth = 1;
    ctx.strokeStyle = colorToRgba(bullAccent, isDark ? 0.55 : 0.72);
    ctx.strokeRect(snap(minX), snap(targetMinY), Math.floor(w), Math.floor(targetH));
    ctx.strokeStyle = colorToRgba(bearAccent, isDark ? 0.55 : 0.72);
    ctx.strokeRect(snap(minX), snap(stopMinY), Math.floor(w), Math.floor(stopH));

    ctx.strokeStyle = isDark ? "rgba(248, 250, 252, 0.9)" : "rgba(15, 23, 42, 0.88)";
    ctx.beginPath();
    ctx.moveTo(minX, snap(y1));
    ctx.lineTo(minX + w, snap(y1));
    ctx.stroke();

    const riskDist = Math.abs(entry - stop);
    const rewardDist = Math.abs(target - entry);
    const ratio = riskDist > 0 ? rewardDist / riskDist : 0;
    const ptsFactor = computePointsFactor(decimals);
    const pipsGain = rewardDist * ptsFactor;
    const rrText = `R:R 1:${ratio.toFixed(2)} (+${pipsGain.toFixed(0)}p) · E ${entry.toFixed(decimals)} · SL ${stop.toFixed(decimals)} · TP ${target.toFixed(decimals)}`;
    drawCompactHudPill(ctx, rrText, Math.min(plotWidth - 16, minX + w), y1, plotWidth, plotHeight, bullAccent, theme);
    ctx.restore();
    return;
  }

  if (drawing.p2 == null) {
    ctx.restore();
    return;
  }

  const y2 = priceToScreenY(drawing.p2, viewport.priceRange, plotHeight);
  if (![x1, x2, y2].every(Number.isFinite)) {
    ctx.restore();
    return;
  }

  if (drawing.type === "channel" && drawing.p3 != null) {
    const accent = resolveDrawingDisplayColor(drawing.color, drawing.type, isDark);
    const y3AtT1 = priceToScreenY(drawing.p3, viewport.priceRange, plotHeight);
    renderChannelPreview(
      ctx,
      x1,
      y1,
      x2,
      y2,
      y3AtT1,
      plotWidth,
      plotHeight,
      accent,
      drawing.fillOpacity ?? (isDark ? 0.1 : 0.08),
      drawing.lineWidth ?? 1.5,
      drawing.lineStyle,
      Boolean(drawing.extendLeft),
      Boolean(drawing.extendRight),
      drawing.showMidline !== false,
    );
    const dp = Math.abs(drawing.p3 - drawing.p1);
    drawCompactHudPill(
      ctx,
      `Channel Δ ${dp.toFixed(decimals)}`,
      x2,
      y2,
      plotWidth,
      plotHeight,
      accent,
      theme,
    );
  } else if (
    drawing.type === "trendline" ||
    drawing.type === "ray" ||
    drawing.type === "extended_line" ||
    drawing.type === "arrow"
  ) {
    const accent = resolveDrawingDisplayColor(drawing.color, drawing.type, isDark);
    const { sx1, sy1, sx2, sy2 } = resolveSegmentScreenEndpoints(
      x1,
      y1,
      x2,
      y2,
      plotWidth,
      plotHeight,
      drawing.type === "extended_line" || Boolean(drawing.extendLeft),
      drawing.type === "ray" || drawing.type === "extended_line" || Boolean(drawing.extendRight),
    );
    ctx.strokeStyle = accent;
    ctx.lineWidth = drawing.lineWidth ?? 1.75;
    ctx.setLineDash(getDrawingLineDash(drawing.lineStyle));
    ctx.beginPath();
    ctx.moveTo(sx1, sy1);
    ctx.lineTo(sx2, sy2);
    ctx.stroke();
    ctx.setLineDash([]);
    if (drawing.type === "arrow") {
      ctx.fillStyle = accent;
      drawHudArrowhead(ctx, sx1, sy1, sx2, sy2, 8);
    }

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
  } else if (drawing.type === "fvg_box" || drawing.type === "rect") {
    const accent = resolveDrawingDisplayColor(drawing.color, drawing.type, isDark);
    const minX = drawing.extendLeft ? 0 : Math.min(x1, x2);
    const maxX = drawing.extendRight ? plotWidth : Math.max(x1, x2);
    const minY = Math.min(y1, y2);
    const w = Math.max(2, maxX - minX);
    const h = Math.abs(y2 - y1);
    const isFvg = drawing.type === "fvg_box";

    ctx.fillStyle = colorToRgba(accent, drawing.fillOpacity ?? (isDark ? (isFvg ? 0.14 : 0.12) : (isFvg ? 0.11 : 0.09)));
    ctx.fillRect(minX, minY, w, h);
    ctx.strokeStyle = accent;
    ctx.lineWidth = drawing.lineWidth ?? 1.25;
    ctx.setLineDash(getDrawingLineDash(drawing.lineStyle));
    ctx.strokeRect(snap(minX), snap(minY), Math.max(1, Math.floor(w)), Math.max(1, Math.floor(h)));
    ctx.setLineDash([]);
    const showMid = isFvg ? drawing.showMidline !== false : Boolean(drawing.showMidline);
    if (showMid && h >= 12) {
      const midY = snap(minY + h / 2);
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(minX, midY);
      ctx.lineTo(minX + w, midY);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    if (isFvg) {
      renderFvgReadout(ctx, drawing.p1, drawing.p2, x2, y2, plotWidth, plotHeight, decimals, theme, accent);
    }
  } else if (drawing.type === "fib_retracement") {
    const accent = resolveDrawingDisplayColor(drawing.color, drawing.type, isDark);
    renderFibPreview(
      ctx,
      drawing.p1,
      drawing.p2,
      x1,
      y1,
      x2,
      y2,
      plotWidth,
      plotHeight,
      decimals,
      theme,
      accent,
      drawing.fillOpacity ?? (isDark ? 0.08 : 0.06),
      drawing.lineWidth ?? 1,
      drawing.lineStyle,
      drawing.extendLeft,
      drawing.extendRight,
    );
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
  const isDark = theme.isDark !== false;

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

  if (handleTarget && handleTarget.visible !== false) {
    const handles = getDrawingHandlePositions(handleTarget, viewport, times, plotHeight, isDark);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, plotWidth, plotHeight);
    ctx.clip();
    for (const h of handles) {
      ctx.fillStyle = isDark ? "#05070a" : "#ffffff";
      ctx.strokeStyle = h.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      if (handleTarget.locked) {
        ctx.rect(h.x - 3.5, h.y - 3.5, 7, 7);
      } else {
        ctx.arc(h.x, h.y, 4.5, 0, Math.PI * 2);
      }
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  // 3. Hover Pre-Highlight Rings (only when not actively dragging)
  if (hoveredDrawing && !liveDragDrawing) {
    const hoveredTarget = drawings.find((d) => d.id === hoveredDrawing.drawingId);
    if (hoveredTarget && hoveredTarget.visible !== false) {
      const handles = getDrawingHandlePositions(hoveredTarget, viewport, times, plotHeight, isDark);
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

  // 4. Live Draft Preview (while placing second/third/multi anchor)
  if (draft) {
    if (draft.tool === "measure") {
      renderMeasureOverlay(ctx, draft, viewport, times, plotHeight, decimals, theme);
    } else if (draft.tool === "path" || draft.tool === "brush") {
      const draftAccent = resolveDrawingDisplayColor(draft.color, draft.tool, isDark);
      const rawPts =
        draft.tool === "path"
          ? [...(draft.points ?? [{ time: draft.t1, price: draft.p1 }]), { time: draft.t2, price: draft.p2 }]
          : (draft.points ?? [{ time: draft.t1, price: draft.p1 }, { time: draft.t2, price: draft.p2 }]);
      const pts: Array<{ x: number; y: number }> = [];
      for (const pt of rawPts) {
        const px = logicalToScreenX(timeToLogical(pt.time, times), viewport.logicalRange, plotWidth);
        const py = priceToScreenY(pt.price, viewport.priceRange, plotHeight);
        if (Number.isFinite(px) && Number.isFinite(py)) pts.push({ x: px, y: py });
      }
      if (pts.length >= 2) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, 0, plotWidth, plotHeight);
        ctx.clip();
        ctx.strokeStyle = draftAccent;
        ctx.lineWidth = draft.tool === "brush" ? 2.25 : 1.75;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        if (draft.tool === "path") ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.moveTo(pts[0]!.x, pts[0]!.y);
        if (draft.tool === "brush" && pts.length >= 3) {
          for (let i = 1; i < pts.length - 1; i++) {
            const midX = (pts[i]!.x + pts[i + 1]!.x) / 2;
            const midY = (pts[i]!.y + pts[i + 1]!.y) / 2;
            ctx.quadraticCurveTo(pts[i]!.x, pts[i]!.y, midX, midY);
          }
          const last = pts[pts.length - 1]!;
          ctx.lineTo(last.x, last.y);
        } else {
          for (let i = 1; i < pts.length; i++) {
            ctx.lineTo(pts[i]!.x, pts[i]!.y);
          }
        }
        ctx.stroke();
        ctx.setLineDash([]);
        if (draft.tool === "path") {
          const a = pts[pts.length - 2]!;
          const b = pts[pts.length - 1]!;
          ctx.fillStyle = draftAccent;
          drawHudArrowhead(ctx, a.x, a.y, b.x, b.y, 8);
          for (const p of pts) {
            ctx.beginPath();
            ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
            ctx.fill();
          }
          const confirmedCount = draft.points?.length ?? 1;
          if (confirmedCount >= 2) {
            drawCompactHudPill(
              ctx,
              `${confirmedCount} pts · Enter / DblClick`,
              b.x,
              b.y,
              plotWidth,
              plotHeight,
              draftAccent,
              theme,
            );
          }
        }
        ctx.restore();
      }
    } else {
      const x1 = logicalToScreenX(timeToLogical(draft.t1, times), viewport.logicalRange, plotWidth);
      const y1 = priceToScreenY(draft.p1, viewport.priceRange, plotHeight);
      const x2 = logicalToScreenX(timeToLogical(draft.t2, times), viewport.logicalRange, plotWidth);
      const y2 = priceToScreenY(draft.p2, viewport.priceRange, plotHeight);

      if ([x1, y1, x2, y2].every(Number.isFinite)) {
        const draftAccent = resolveDrawingDisplayColor(draft.color, draft.tool, isDark);
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, 0, plotWidth, plotHeight);
        ctx.clip();

        if (draft.tool === "channel") {
          if (draft.step === 2 && draft.p3 != null) {
            const y3AtT1 = priceToScreenY(draft.p3, viewport.priceRange, plotHeight);
            renderChannelPreview(
              ctx,
              x1,
              y1,
              x2,
              y2,
              y3AtT1,
              plotWidth,
              plotHeight,
              draftAccent,
              isDark ? 0.1 : 0.08,
              1.5,
              "solid",
              false,
              false,
              true,
            );
            const dp = Math.abs(draft.p3 - draft.p1);
            drawCompactHudPill(
              ctx,
              `Channel Δ ${dp.toFixed(decimals)}`,
              x2,
              y2,
              plotWidth,
              plotHeight,
              draftAccent,
              theme,
            );
          } else {
            ctx.strokeStyle = draftAccent;
            ctx.lineWidth = 1.5;
            ctx.setLineDash([4, 3]);
            ctx.beginPath();
            ctx.moveTo(x1, y1);
            ctx.lineTo(x2, y2);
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
              draftAccent,
            );
          }
        } else if (
          draft.tool === "trendline" ||
          draft.tool === "ray" ||
          draft.tool === "extended_line" ||
          draft.tool === "arrow"
        ) {
          const { sx1, sy1, sx2, sy2 } = resolveSegmentScreenEndpoints(
            x1,
            y1,
            x2,
            y2,
            plotWidth,
            plotHeight,
            draft.tool === "extended_line",
            draft.tool === "ray" || draft.tool === "extended_line",
          );
          ctx.strokeStyle = draftAccent;
          ctx.lineWidth = 1.75;
          ctx.setLineDash([4, 3]);
          ctx.beginPath();
          ctx.moveTo(sx1, sy1);
          ctx.lineTo(sx2, sy2);
          ctx.stroke();
          ctx.setLineDash([]);
          if (draft.tool === "arrow") {
            ctx.fillStyle = draftAccent;
            drawHudArrowhead(ctx, sx1, sy1, sx2, sy2, 8);
          }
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
            draftAccent,
          );
        } else if (draft.tool === "fvg_box" || draft.tool === "rect") {
          const minX = Math.min(x1, x2);
          const minY = Math.min(y1, y2);
          const w = Math.abs(x2 - x1);
          const h = Math.abs(y2 - y1);
          const isFvg = draft.tool === "fvg_box";
          ctx.fillStyle = colorToRgba(draftAccent, isDark ? (isFvg ? 0.14 : 0.12) : (isFvg ? 0.11 : 0.09));
          ctx.fillRect(minX, minY, w, h);
          ctx.strokeStyle = draftAccent;
          ctx.lineWidth = 1.25;
          ctx.strokeRect(snap(minX), snap(minY), Math.max(1, Math.floor(w)), Math.max(1, Math.floor(h)));
          if (isFvg && h >= 12) {
            const midY = snap(minY + h / 2);
            ctx.setLineDash([3, 3]);
            ctx.beginPath();
            ctx.moveTo(minX, midY);
            ctx.lineTo(minX + w, midY);
            ctx.stroke();
          }
          ctx.setLineDash([]);
          if (isFvg) {
            renderFvgReadout(ctx, draft.p1, draft.p2, x2, y2, plotWidth, plotHeight, decimals, theme, draftAccent);
          }
        } else if (draft.tool === "fib_retracement") {
          renderFibPreview(
            ctx,
            draft.p1,
            draft.p2,
            x1,
            y1,
            x2,
            y2,
            plotWidth,
            plotHeight,
            decimals,
            theme,
            draftAccent,
            isDark ? 0.08 : 0.06,
            1,
            "dashed",
          );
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
          const bullAccent = isDark ? "#10b981" : "#059669";
          const bearAccent = isDark ? "#f43f5e" : "#e11d48";
          ctx.fillStyle = colorToRgba(bullAccent, isDark ? 0.12 : 0.14);
          ctx.fillRect(minX, Math.min(y1, yTarget), w, Math.abs(yTarget - y1));
          ctx.fillStyle = colorToRgba(bearAccent, isDark ? 0.12 : 0.14);
          ctx.fillRect(minX, Math.min(y1, yStop), w, Math.abs(yStop - y1));
          ctx.strokeStyle = isDark ? "rgba(248, 250, 252, 0.8)" : "rgba(15, 23, 42, 0.82)";
          ctx.beginPath();
          ctx.moveTo(minX, snap(y1));
          ctx.lineTo(minX + w, snap(y1));
          ctx.stroke();
        }

        ctx.setLineDash([]);
        ctx.fillStyle = draftAccent;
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
  if (drawing.locked) return drawing;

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
      t3: orig.t3 != null ? orig.t3 + dt : undefined,
      p3: orig.p3 != null ? orig.p3 + dp : undefined,
      points: orig.points
        ? orig.points.map((pt) => ({ time: pt.time + dt, price: pt.price + dp }))
        : undefined,
      stopPrice: orig.stopPrice != null ? orig.stopPrice + dp : undefined,
      targetPrice: orig.targetPrice != null ? orig.targetPrice + dp : undefined,
    };
  }
  if (drawing.type === "horizontal") {
    return { ...drawing, p1: nextPrice };
  }
  if (drawing.type === "horizontal_ray" || drawing.type === "crossline" || drawing.type === "text") {
    return { ...drawing, t1: nextTime, p1: nextPrice };
  }
  if (drawing.type === "vertical") {
    return { ...drawing, t1: nextTime };
  }
  if (drawing.type === "path" && drawing.points && handle.startsWith("pt:")) {
    const idx = Number(handle.slice(3));
    if (Number.isInteger(idx) && idx >= 0 && idx < drawing.points.length) {
      const nextPoints = drawing.points.map((pt, i) =>
        i === idx ? { time: nextTime, price: nextPrice } : pt,
      );
      const first = nextPoints[0]!;
      const last = nextPoints[nextPoints.length - 1]!;
      return {
        ...drawing,
        points: nextPoints,
        t1: first.time,
        p1: first.price,
        t2: last.time,
        p2: last.price,
      };
    }
    return drawing;
  }
  if (drawing.type === "channel" && drawing.t2 != null && drawing.p2 != null) {
    if (handle === "p3") {
      const spanT = drawing.t2 - drawing.t1;
      const ratio = Math.abs(spanT) > 1e-6 ? (nextTime - drawing.t1) / spanT : 0;
      const baseAtTime = drawing.p1 + (drawing.p2 - drawing.p1) * ratio;
      const dp = nextPrice - baseAtTime;
      return { ...drawing, t3: nextTime, p3: drawing.p1 + dp };
    }
    if (handle === "p1") {
      const dp = (drawing.p3 ?? drawing.p1) - drawing.p1;
      return { ...drawing, t1: nextTime, p1: nextPrice, p3: nextPrice + dp };
    }
    if (handle === "p2") {
      return { ...drawing, t2: nextTime, p2: nextPrice };
    }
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
  if (
    (drawing.type === "fvg_box" || drawing.type === "rect" || drawing.type === "fib_retracement") &&
    drawing.t2 != null &&
    drawing.p2 != null
  ) {
    if (handle === "p1x_p2y") {
      return { ...drawing, t1: nextTime, p2: nextPrice };
    }
    if (handle === "p2x_p1y") {
      return { ...drawing, t2: nextTime, p1: nextPrice };
    }
    if (handle === "top") {
      return drawing.p1 >= drawing.p2
        ? { ...drawing, p1: nextPrice }
        : { ...drawing, p2: nextPrice };
    }
    if (handle === "bottom") {
      return drawing.p1 <= drawing.p2
        ? { ...drawing, p1: nextPrice }
        : { ...drawing, p2: nextPrice };
    }
    if (handle === "left") {
      return drawing.t1 <= drawing.t2
        ? { ...drawing, t1: nextTime }
        : { ...drawing, t2: nextTime };
    }
    if (handle === "right") {
      return drawing.t1 >= drawing.t2
        ? { ...drawing, t1: nextTime }
        : { ...drawing, t2: nextTime };
    }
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
