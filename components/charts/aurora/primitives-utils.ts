import {
  calculateBarSpacing,
  logicalToScreenX,
  logicalToTime,
  priceToScreenY,
  safeRoundRect,
  snap,
  snapCandleHorizontalGeometry,
  timeToLogical,
} from "./spatial-math";
import { toUnixSeconds } from "@/lib/forex/candle";
import { getSourcePriority, stripTrailingPrice } from "@/lib/desk/level-confluence";
import type { CandleDataBuffer } from "./data-buffer";
import type {
  AuroraTheme,
  LogicalRange,
  PaneLayout,
  PriceRange,
  TradingBand,
  TradingBox,
  TradingLevel,
  TradingLine,
  TradingMarker,
  TradingPane,
  TradingPolyline,
  TradingSegment,
  TimelineMark,
  ViewportState,
  CandlePulseState,
} from "./types";
import {
  DASH_DASHED,
  DASH_DOTTED,
  getScaledFont,
  LABEL_FONT,
  LABEL_FONT_FAMILY,
  LABEL_HEIGHT,
  LABEL_PRIORITY,
  LABEL_RADIUS,
  measureFlatLabel,
  measureTextWidthCached,
  submitFlatLabel,
  submitLabel,
} from "./label-layer";

export interface PrimitiveRenderOptions {
  ctx: CanvasRenderingContext2D;
  viewport: ViewportState;
  theme: AuroraTheme;
  times: Float64Array;
  boxes?: TradingBox[];
  lines?: TradingLine[];
  levels?: TradingLevel[];
  markers?: TradingMarker[];
  panes?: TradingPane[];
  segments?: TradingSegment[];
  polylines?: TradingPolyline[];
  bands?: TradingBand[];
  marks?: TimelineMark[];
  decimals?: number;
  priceTicks?: number[];
  timeTicks?: Array<{ logical: number; text: string }>;
}


const COLOR_RGBA_CACHE_MAX = 512;
const colorRgbaCache = new Map<string, string>();

/**
 * Normalizes any color format (hex, rgb, rgba) to rgba(r, g, b, alpha) string.
 * Ensures gradients and glass transparency work consistently across all color representations.
 */
export function colorToRgba(color: string, alpha: number): string {
  if (!color) return `rgba(255, 255, 255, ${alpha})`;
  const cacheKey = `${color}\0${alpha}`;
  const cached = colorRgbaCache.get(cacheKey);
  if (cached !== undefined) return cached;

  const trimmed = color.trim();
  let result = trimmed;

  // Hex format: #RGB, #RGBA, #RRGGBB, #RRGGBBAA
  if (trimmed.startsWith("#")) {
    let hex = trimmed.slice(1);
    if (hex.length === 3 || hex.length === 4) {
      hex = hex
        .split("")
        .map((c) => c + c)
        .join("");
    }
    if (hex.length >= 6) {
      const r = parseInt(hex.slice(0, 2), 16) || 0;
      const g = parseInt(hex.slice(2, 4), 16) || 0;
      const b = parseInt(hex.slice(4, 6), 16) || 0;
      result = `rgba(${r}, ${g}, ${b}, ${alpha})`;
    }
  } else {
    // rgb / rgba format
    const rgbMatch = trimmed.match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
    if (rgbMatch) {
      const r = parseInt(rgbMatch[1]!, 10);
      const g = parseInt(rgbMatch[2]!, 10);
      const b = parseInt(rgbMatch[3]!, 10);
      result = `rgba(${r}, ${g}, ${b}, ${alpha})`;
    } else if (/rgba?\([^\)]+\)/i.test(trimmed)) {
      // Fallback for rgba replacement if already ending with digits/dots and closing paren
      result = trimmed.replace(/,\s*[\d.]+\)$/g, `, ${alpha})`);
    }
  }

  if (colorRgbaCache.size >= COLOR_RGBA_CACHE_MAX) {
    colorRgbaCache.clear();
  }
  colorRgbaCache.set(cacheKey, result);
  return result;
}

const DARK_SURFACE_CACHE_MAX = 256;
const darkSurfaceCache = new Map<string, boolean>();

export function isDarkSurfaceColor(color: string, fallback: boolean): boolean {
  const trimmed = color.trim();
  const cacheKey = `${trimmed}\0${fallback ? 1 : 0}`;
  const cached = darkSurfaceCache.get(cacheKey);
  if (cached !== undefined) return cached;

  let r: number | null = null;
  let g: number | null = null;
  let b: number | null = null;
  let a = 1;

  if (trimmed.startsWith("#")) {
    let hex = trimmed.slice(1);
    if (hex.length === 3 || hex.length === 4) {
      hex = hex
        .split("")
        .map((c) => c + c)
        .join("");
    }
    if (hex.length >= 6) {
      r = parseInt(hex.slice(0, 2), 16);
      g = parseInt(hex.slice(2, 4), 16);
      b = parseInt(hex.slice(4, 6), 16);
      if (hex.length >= 8) {
        a = parseInt(hex.slice(6, 8), 16) / 255;
      }
    }
  } else {
    const m = trimmed.match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([\d.]+))?\s*\)$/i);
    if (m) {
      r = parseInt(m[1]!, 10);
      g = parseInt(m[2]!, 10);
      b = parseInt(m[3]!, 10);
      if (m[4] !== undefined) a = Number(m[4]);
    }
  }

  const result =
    r == null || g == null || b == null || !Number.isFinite(a) || a < 0.35
      ? fallback
      : 0.299 * r + 0.587 * g + 0.114 * b < 140;

  if (darkSurfaceCache.size >= DARK_SURFACE_CACHE_MAX) {
    darkSurfaceCache.clear();
  }
  darkSurfaceCache.set(cacheKey, result);
  return result;
}
/**
 * Draws an arrowhead pointing from (fromX, fromY) to (toX, toY).
 */
export function drawArrowhead(
  ctx: CanvasRenderingContext2D,
  fromX: number,
  fromY: number,
  toX: number,
  toY: number,
  size = 8,
): void {
  const angle = Math.atan2(toY - fromY, toX - fromX);
  ctx.save();
  ctx.translate(toX, toY);
  ctx.rotate(angle);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(-size, -size * 0.45);
  ctx.lineTo(-size * 0.7, 0);
  ctx.lineTo(-size, size * 0.45);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}
/**
 * Renders grid lines on Canvas 2D with sub-pixel snapping.
 */
export function renderGrid(
  ctx: CanvasRenderingContext2D,
  viewport: ViewportState,
  theme: AuroraTheme,
  priceTicks: number[],
  timeTicks: Array<{ logical: number; text: string; isDayBoundary?: boolean }>,
  mainPlotHeight: number,
  options?: { fastPass?: boolean },
): void {
  if (theme.showGrid === false) return;
  const { plotWidth } = viewport.dimensions;
  ctx.save();
  ctx.strokeStyle = theme.grid;
  ctx.lineWidth = 1;
  ctx.setLineDash([]);

  const visibleYs: number[] = [];
  const visibleXs: number[] = [];
  const dayBoundaryXs: number[] = [];

  // Horizontal price grid lines in main plot
  ctx.beginPath();
  for (const price of priceTicks) {
    const y = priceToScreenY(price, viewport.priceRange, mainPlotHeight);
    if (y >= 0 && y <= mainPlotHeight) {
      const snappedY = snap(y);
      visibleYs.push(snappedY);
      ctx.moveTo(0, snappedY);
      ctx.lineTo(plotWidth, snappedY);
    }
  }

  // Vertical time grid lines across full height
  const totalHeight = viewport.dimensions.plotHeight;
  for (const tick of timeTicks) {
    const x = logicalToScreenX(tick.logical, viewport.logicalRange, plotWidth);
    if (x >= 0 && x <= plotWidth) {
      const snappedX = snap(x);
      visibleXs.push(snappedX);
      if (tick.isDayBoundary) {
        dayBoundaryXs.push(snappedX);
      } else {
        ctx.moveTo(snappedX, 0);
        ctx.lineTo(snappedX, totalHeight);
      }
    }
  }
  ctx.stroke();

  // TradingView-style subtle vertical day separators on intraday timeframes
  if (dayBoundaryXs.length > 0) {
    ctx.strokeStyle =
      theme.isDark !== false
        ? "rgba(255, 255, 255, 0.085)"
        : "rgba(100, 116, 139, 0.28)";
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    for (const sx of dayBoundaryXs) {
      ctx.moveTo(sx, 0);
      ctx.lineTo(sx, totalHeight);
    }
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Telemetry intersection cross-ticks (+) at major grid nodes (skipped mid-motion for higher 120Hz+ FPS)
  if (!options?.fastPass && visibleXs.length > 0 && visibleYs.length > 0) {
    ctx.strokeStyle = theme.gridCross ?? (theme.isDark !== false ? "rgba(255, 255, 255, 0.085)" : "rgba(100, 116, 139, 0.22)");
    ctx.beginPath();
    const arm = 2.5;
    for (const sx of visibleXs) {
      for (const sy of visibleYs) {
        ctx.moveTo(sx - arm, sy);
        ctx.lineTo(sx + arm, sy);
        ctx.moveTo(sx, sy - arm);
        ctx.lineTo(sx, sy + arm);
      }
    }
    ctx.stroke();
  }

  ctx.restore();
}

export const RIGHT_RAIL_MIN_PX = 180;
export const POS_LANE_RESERVE_PX = 138;

export function computeRightMarginBounds(times: Float64Array, viewport: ViewportState) {
  const { plotWidth } = viewport.dimensions;
  const lastCandleX =
    times.length > 0
      ? logicalToScreenX(times.length - 1, viewport.logicalRange, plotWidth)
      : plotWidth;
  const marginLeftX = lastCandleX + 10;
  const rightMarginPx = plotWidth - marginLeftX;
  return { lastCandleX, marginLeftX, rightMarginPx };
}

/**
 * Binary search index bounds in sorted time-series data for visible viewport frustum culling.
 */
export function findTimeBounds(
  data: Array<{ time: number; value: number }>,
  fromTime: number,
  toTime: number,
): [number, number] {
  const n = data.length;
  if (n === 0 || data[n - 1]!.time < fromTime || data[0]!.time > toTime) return [1, 0];

  let low = 0;
  let high = n - 1;
  let startIdx = 0;
  while (low <= high) {
    const mid = (low + high) >> 1;
    if (data[mid]!.time < fromTime) {
      low = mid + 1;
    } else {
      startIdx = mid;
      high = mid - 1;
    }
  }

  low = 0;
  high = n - 1;
  let endIdx = n - 1;
  while (low <= high) {
    const mid = (low + high) >> 1;
    if (data[mid]!.time <= toTime) {
      endIdx = mid;
      low = mid + 1;
    } else {
      high = mid - 1;
    }
  }

  return [Math.max(0, startIdx - 2), Math.min(n - 1, endIdx + 2)];
}

export const ZOOMED_OUT_DENSITY_SPACING_PX = 2.6;
export const LINE_CHART_LOD_SPACING_PX = ZOOMED_OUT_DENSITY_SPACING_PX;

export function isZoomedOutBarDensity(candleSpacing: number): boolean {
  return Number.isFinite(candleSpacing) && candleSpacing > 0 && candleSpacing < ZOOMED_OUT_DENSITY_SPACING_PX;
}

export const shouldRenderZoomedOutLineChart = isZoomedOutBarDensity;
