import type { TradingCandle } from "@/lib/charts/types";
import { toUnixSeconds } from "@/lib/forex/candle";
import type { AuroraTheme, ChartSeriesStyle, ViewportState } from "./types";
import { colorToRgba } from "./primitives-utils";
import {
  calculateBarSpacing,
  logicalToScreenX,
  priceToScreenY,
  snap,
  snapCandleHorizontalGeometry,
} from "./spatial-math";

export type ChartSeriesStyleGroup =
  | "candles"
  | "lines"
  | "area"
  | "bars"
  | "heikin_ashi";

export type ChartSeriesStyleMeta = {
  id: ChartSeriesStyle;
  group: ChartSeriesStyleGroup;
  labelEn: string;
  labelVi: string;
};

export const CHART_SERIES_STYLES: readonly ChartSeriesStyleMeta[] = [
  { id: "bars", group: "candles", labelEn: "Bars", labelVi: "Thanh OHLC" },
  { id: "candles", group: "candles", labelEn: "Candles", labelVi: "Nến" },
  { id: "hollow_candles", group: "candles", labelEn: "Hollow candles", labelVi: "Nến rỗng" },
  { id: "hlc_bars", group: "candles", labelEn: "HLC bars", labelVi: "Thanh HLC" },
  { id: "line", group: "lines", labelEn: "Line", labelVi: "Đường" },
  { id: "line_markers", group: "lines", labelEn: "Line with markers", labelVi: "Đường có điểm" },
  { id: "step_line", group: "lines", labelEn: "Step line", labelVi: "Đường bậc thang" },
  { id: "area", group: "area", labelEn: "Area", labelVi: "Vùng" },
  { id: "hlc_area", group: "area", labelEn: "HLC area", labelVi: "Vùng HLC" },
  { id: "baseline", group: "area", labelEn: "Baseline", labelVi: "Đường cơ sở" },
  { id: "columns", group: "bars", labelEn: "Columns", labelVi: "Cột" },
  { id: "high_low", group: "bars", labelEn: "High-low", labelVi: "Cao-thấp" },
  { id: "heikin_ashi", group: "heikin_ashi", labelEn: "Heikin Ashi", labelVi: "Heikin Ashi" },
];

export const CHART_SERIES_STYLE_SET = new Set<ChartSeriesStyle>(
  CHART_SERIES_STYLES.map((s) => s.id),
);

export function normalizeChartSeriesStyle(raw?: unknown): ChartSeriesStyle {
  if (typeof raw === "string" && CHART_SERIES_STYLE_SET.has(raw as ChartSeriesStyle)) {
    return raw as ChartSeriesStyle;
  }
  return "candles";
}

export function getChartSeriesStyleMeta(style: ChartSeriesStyle): ChartSeriesStyleMeta {
  return (
    CHART_SERIES_STYLES.find((s) => s.id === style) ??
    CHART_SERIES_STYLES.find((s) => s.id === "candles")!
  );
}

/**
 * Pure Heikin Ashi transform preserving exact bar timestamps and volume.
 */
export function toHeikinAshiCandles(candles: ReadonlyArray<TradingCandle>): TradingCandle[] {
  const n = candles.length;
  if (n === 0) return [];
  const out = new Array<TradingCandle>(n);
  let prevHaOpen = 0;
  let prevHaClose = 0;

  for (let i = 0; i < n; i++) {
    const c = candles[i]!;
    const haClose = (c.open + c.high + c.low + c.close) * 0.25;
    const haOpen = i === 0 ? (c.open + c.close) * 0.5 : (prevHaOpen + prevHaClose) * 0.5;
    const haHigh = Math.max(c.high, haOpen, haClose);
    const haLow = Math.min(c.low, haOpen, haClose);

    out[i] = {
      time: c.time,
      open: haOpen,
      high: haHigh,
      low: haLow,
      close: haClose,
      ...(c.volume !== undefined ? { volume: c.volume } : {}),
    };
    prevHaOpen = haOpen;
    prevHaClose = haClose;
  }
  return out;
}

type ClosePoint = {
  x: number;
  y: number;
  yHigh: number;
  yLow: number;
  close: number;
  open: number;
  i: number;
};

function collectVisiblePoints(
  candleData: Float32Array,
  candleCount: number,
  viewport: ViewportState,
  mainPlotHeight: number,
  preserveAllForBars = false,
): ClosePoint[] {
  const { plotWidth } = viewport.dimensions;
  const { logicalRange, priceRange } = viewport;
  const startIdx = Math.max(0, Math.floor(logicalRange.from) - 2);
  const endIdx = Math.min(candleCount - 1, Math.ceil(logicalRange.to) + 2);
  if (startIdx > endIdx) return [];

  const visibleCount = endIdx - startIdx + 1;
  const maxVertices = Math.max(200, Math.ceil(plotWidth * 2));
  const points: ClosePoint[] = [];

  if (preserveAllForBars || visibleCount <= maxVertices) {
    for (let i = startIdx; i <= endIdx; i++) {
      const offset = i * 8;
      const open = candleData[offset + 2]!;
      const high = candleData[offset + 3]!;
      const low = candleData[offset + 4]!;
      const close = candleData[offset + 5]!;
      if (!Number.isFinite(close) || close <= 0) continue;
      const x = logicalToScreenX(i, logicalRange, plotWidth);
      const y = priceToScreenY(close, priceRange, mainPlotHeight);
      const yHigh = priceToScreenY(high, priceRange, mainPlotHeight);
      const yLow = priceToScreenY(low, priceRange, mainPlotHeight);
      if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
      points.push({ x, y, yHigh, yLow, close, open, i });
    }
    return points;
  }

  // Downsample per 0.5px column preserving local price extrema
  const bucketPx = 0.5;
  let curBucket = -Infinity;
  let minPt: ClosePoint | null = null;
  let maxPt: ClosePoint | null = null;

  const flushBucket = () => {
    if (!minPt || !maxPt) return;
    if (minPt === maxPt) {
      points.push(minPt);
    } else if (minPt.i <= maxPt.i) {
      points.push(minPt, maxPt);
    } else {
      points.push(maxPt, minPt);
    }
    minPt = null;
    maxPt = null;
  };

  for (let i = startIdx; i <= endIdx; i++) {
    const offset = i * 8;
    const open = candleData[offset + 2]!;
    const high = candleData[offset + 3]!;
    const low = candleData[offset + 4]!;
    const close = candleData[offset + 5]!;
    if (!Number.isFinite(close) || close <= 0) continue;
    const x = logicalToScreenX(i, logicalRange, plotWidth);
    const y = priceToScreenY(close, priceRange, mainPlotHeight);
    const yHigh = priceToScreenY(high, priceRange, mainPlotHeight);
    const yLow = priceToScreenY(low, priceRange, mainPlotHeight);
    if (!Number.isFinite(x) || !Number.isFinite(y)) continue;

    const bucket = Math.floor(x / bucketPx);
    if (bucket !== curBucket) {
      flushBucket();
      curBucket = bucket;
    }
    const pt: ClosePoint = { x, y, yHigh, yLow, close, open, i };
    if (!minPt || y < minPt.y) minPt = pt;
    if (!maxPt || y > maxPt.y) maxPt = pt;
  }
  flushBucket();
  return points;
}

type ResolvedSeriesPalette = {
  isDark: boolean;
  isMonochrome: boolean;
  bullFill: string;
  bearFill: string;
  bullStroke: string;
  bearStroke: string;
  bullWick: string;
  bearWick: string;
  bullBorder: string | undefined;
  bearBorder: string | undefined;
  borderWidth: number;
  lineAccent: string;
  baselineUpper: string;
  baselineLower: string;
};

function resolveSeriesPalette(theme: AuroraTheme): ResolvedSeriesPalette {
  const isDark = theme.isDark !== false;
  const bullFill = theme.bull;
  const bearFill = theme.bear;
  const bullStroke = theme.livePriceBull ?? theme.bullBorder ?? theme.bullWick ?? theme.bull;
  const bearStroke = theme.livePriceBear ?? theme.bearBorder ?? theme.bearWick ?? theme.bear;
  const bullWick =
    theme.bullWick && theme.bullWick.toLowerCase() !== theme.background.toLowerCase()
      ? theme.bullWick
      : bullStroke;
  const bearWick =
    theme.bearWick && theme.bearWick.toLowerCase() !== theme.background.toLowerCase()
      ? theme.bearWick
      : bearStroke;
  const borderWidth = theme.borderWidth ?? 0;
  const bullBorder = borderWidth > 0 ? (theme.bullBorder ?? bullStroke) : undefined;
  const bearBorder = borderWidth > 0 ? (theme.bearBorder ?? bearStroke) : undefined;
  const isMonochrome =
    bullFill.toLowerCase() === theme.background.toLowerCase() ||
    (Boolean(bullBorder) && bullStroke.toLowerCase() === bearStroke.toLowerCase());
  const lineAccent = isMonochrome
    ? theme.text
    : isDark
      ? "#3b82f6"
      : "#2563eb";
  const baselineUpper = bullStroke;
  const baselineLower = isMonochrome ? theme.textMuted : bearStroke;

  return {
    isDark,
    isMonochrome,
    bullFill,
    bearFill,
    bullStroke,
    bearStroke,
    bullWick,
    bearWick,
    bullBorder,
    bearBorder,
    borderWidth,
    lineAccent,
    baselineUpper,
    baselineLower,
  };
}

function tracePolyline(ctx: CanvasRenderingContext2D, points: ClosePoint[], step = false): void {
  if (points.length === 0) return;
  ctx.moveTo(points[0]!.x, points[0]!.y);
  for (let i = 1; i < points.length; i++) {
    const prev = points[i - 1]!;
    const cur = points[i]!;
    if (step) {
      ctx.lineTo(cur.x, prev.y);
    }
    ctx.lineTo(cur.x, cur.y);
  }
}

function renderLineFamily(
  ctx: CanvasRenderingContext2D,
  style: "line" | "line_markers" | "step_line" | "area",
  candleData: Float32Array,
  candleCount: number,
  viewport: ViewportState,
  theme: AuroraTheme,
  mainPlotHeight: number,
  fastPass: boolean,
): void {
  const { plotWidth } = viewport.dimensions;
  const points = collectVisiblePoints(candleData, candleCount, viewport, mainPlotHeight);
  if (points.length === 0) return;

  const palette = resolveSeriesPalette(theme);
  const strokeColor = palette.lineAccent;
  const isStep = style === "step_line";
  const showArea = style === "area";
  const showMarkers = style === "line_markers";
  const barSpacing = calculateBarSpacing(viewport.logicalRange, plotWidth);

  if (showArea && !fastPass && points.length >= 2 && typeof ctx.createLinearGradient === "function") {
    let minY = Infinity;
    for (const p of points) {
      if (p.y < minY) minY = p.y;
    }
    const topY = Math.max(0, minY);
    const grad = ctx.createLinearGradient(0, topY, 0, mainPlotHeight);
    grad.addColorStop(
      0,
      colorToRgba(strokeColor, palette.isMonochrome ? 0.14 : palette.isDark ? 0.24 : 0.18),
    );
    grad.addColorStop(1, colorToRgba(strokeColor, 0.01));

    ctx.beginPath();
    ctx.moveTo(points[0]!.x, mainPlotHeight);
    ctx.lineTo(points[0]!.x, points[0]!.y);
    for (let i = 1; i < points.length; i++) {
      ctx.lineTo(points[i]!.x, points[i]!.y);
    }
    ctx.lineTo(points[points.length - 1]!.x, mainPlotHeight);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();
  }

  ctx.beginPath();
  tracePolyline(ctx, points, isStep);
  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = 1.75;
  ctx.lineJoin = isStep ? "miter" : "round";
  ctx.lineCap = "round";
  ctx.stroke();

  if (showMarkers && barSpacing >= 4.5 && points.length <= plotWidth) {
    const r = Math.min(3.2, Math.max(2.0, barSpacing * 0.22));
    ctx.fillStyle = theme.background;
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = 1.5;
    for (const p of points) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  const lastPt = points[points.length - 1]!;
  if (lastPt.x >= 0 && lastPt.x <= plotWidth) {
    ctx.fillStyle = strokeColor;
    ctx.beginPath();
    ctx.arc(lastPt.x, lastPt.y, 2.75, 0, Math.PI * 2);
    ctx.fill();
  }
}

function renderHlcArea(
  ctx: CanvasRenderingContext2D,
  candleData: Float32Array,
  candleCount: number,
  viewport: ViewportState,
  theme: AuroraTheme,
  mainPlotHeight: number,
): void {
  const { plotWidth } = viewport.dimensions;
  const points = collectVisiblePoints(candleData, candleCount, viewport, mainPlotHeight);
  if (points.length === 0) return;
  const palette = resolveSeriesPalette(theme);
  const accent = palette.lineAccent;

  if (points.length >= 2) {
    ctx.beginPath();
    ctx.moveTo(points[0]!.x, Math.min(points[0]!.yHigh, points[0]!.yLow));
    for (let i = 1; i < points.length; i++) {
      ctx.lineTo(points[i]!.x, Math.min(points[i]!.yHigh, points[i]!.yLow));
    }
    for (let i = points.length - 1; i >= 0; i--) {
      ctx.lineTo(points[i]!.x, Math.max(points[i]!.yHigh, points[i]!.yLow));
    }
    ctx.closePath();
    ctx.fillStyle = colorToRgba(
      accent,
      palette.isMonochrome ? 0.12 : palette.isDark ? 0.18 : 0.14,
    );
    ctx.fill();
  }

  ctx.beginPath();
  tracePolyline(ctx, points, false);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 1.5;
  ctx.lineJoin = "round";
  ctx.stroke();

  const lastPt = points[points.length - 1]!;
  if (lastPt.x >= 0 && lastPt.x <= plotWidth) {
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(lastPt.x, lastPt.y, 2.75, 0, Math.PI * 2);
    ctx.fill();
  }
}

function renderBaseline(
  ctx: CanvasRenderingContext2D,
  candleData: Float32Array,
  candleCount: number,
  viewport: ViewportState,
  theme: AuroraTheme,
  mainPlotHeight: number,
  fastPass: boolean,
): void {
  const { plotWidth } = viewport.dimensions;
  const points = collectVisiblePoints(candleData, candleCount, viewport, mainPlotHeight);
  if (points.length === 0) return;

  const palette = resolveSeriesPalette(theme);
  const midPrice = (viewport.priceRange.min + viewport.priceRange.max) * 0.5;
  const baseY = snap(priceToScreenY(midPrice, viewport.priceRange, mainPlotHeight));

  // Baseline horizontal reference
  ctx.save();
  ctx.setLineDash([4, 4]);
  ctx.strokeStyle = theme.textMuted;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, baseY);
  ctx.lineTo(plotWidth, baseY);
  ctx.stroke();
  ctx.restore();

  const drawHalf = (isTop: boolean) => {
    const color = isTop ? palette.baselineUpper : palette.baselineLower;
    ctx.save();
    ctx.beginPath();
    if (isTop) {
      ctx.rect(0, 0, plotWidth, Math.max(0, baseY));
    } else {
      ctx.rect(0, Math.max(0, baseY), plotWidth, Math.max(0, mainPlotHeight - baseY));
    }
    ctx.clip();

    if (!fastPass && points.length >= 2 && typeof ctx.createLinearGradient === "function") {
      const grad = isTop
        ? ctx.createLinearGradient(0, 0, 0, Math.max(1, baseY))
        : ctx.createLinearGradient(0, baseY, 0, mainPlotHeight);
      grad.addColorStop(
        isTop ? 0 : 1,
        colorToRgba(color, palette.isMonochrome ? 0.14 : palette.isDark ? 0.25 : 0.18),
      );
      grad.addColorStop(isTop ? 1 : 0, colorToRgba(color, 0.02));

      ctx.beginPath();
      ctx.moveTo(points[0]!.x, baseY);
      for (const p of points) {
        ctx.lineTo(p.x, p.y);
      }
      ctx.lineTo(points[points.length - 1]!.x, baseY);
      ctx.closePath();
      ctx.fillStyle = grad;
      ctx.fill();
    }

    ctx.beginPath();
    tracePolyline(ctx, points, false);
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.75;
    ctx.lineJoin = "round";
    ctx.stroke();
    ctx.restore();
  };

  drawHalf(true);
  drawHalf(false);
}

function renderDenseEnvelopeBars(
  ctx: CanvasRenderingContext2D,
  candleData: Float32Array,
  candleCount: number,
  viewport: ViewportState,
  theme: AuroraTheme,
  mainPlotHeight: number,
  usePrevCloseColor: boolean,
): void {
  const { plotWidth } = viewport.dimensions;
  const { logicalRange, priceRange } = viewport;
  const palette = resolveSeriesPalette(theme);
  const startIdx = Math.max(0, Math.floor(logicalRange.from) - 2);
  const endIdx = Math.min(candleCount - 1, Math.ceil(logicalRange.to) + 2);
  let curCol = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  let lastClose = 0;
  let firstOpen = 0;
  let prevClose = 0;

  const flush = () => {
    if (curCol === -Infinity || !Number.isFinite(minY) || !Number.isFinite(maxY)) return;
    const isUp = usePrevCloseColor ? lastClose >= prevClose : lastClose >= firstOpen;
    ctx.fillStyle = isUp ? palette.bullStroke : palette.bearStroke;
    const top = Math.floor(minY);
    const h = Math.max(1, Math.ceil(maxY - minY));
    ctx.fillRect(curCol, top, 1, h);
  };

  for (let i = startIdx; i <= endIdx; i++) {
    const offset = i * 8;
    const open = candleData[offset + 2]!;
    const high = candleData[offset + 3]!;
    const low = candleData[offset + 4]!;
    const close = candleData[offset + 5]!;
    if (!Number.isFinite(high) || !Number.isFinite(low) || high <= 0 || low <= 0) continue;

    const col = Math.floor(logicalToScreenX(i, logicalRange, plotWidth));
    const yH = priceToScreenY(high, priceRange, mainPlotHeight);
    const yL = priceToScreenY(low, priceRange, mainPlotHeight);
    const yTop = Math.min(yH, yL);
    const yBot = Math.max(yH, yL);

    if (col !== curCol) {
      flush();
      curCol = col;
      minY = yTop;
      maxY = yBot;
      firstOpen = open;
      prevClose = i > 0 ? candleData[(i - 1) * 8 + 5]! : open;
      lastClose = close;
    } else {
      if (yTop < minY) minY = yTop;
      if (yBot > maxY) maxY = yBot;
      lastClose = close;
    }
  }
  flush();
}

function renderOhlcOrHlcBars(
  ctx: CanvasRenderingContext2D,
  candleData: Float32Array,
  candleCount: number,
  viewport: ViewportState,
  theme: AuroraTheme,
  candleWidth: number,
  mainPlotHeight: number,
  showOpenTick: boolean,
): void {
  const { plotWidth } = viewport.dimensions;
  const { logicalRange, priceRange } = viewport;
  const startIdx = Math.max(0, Math.floor(logicalRange.from) - 2);
  const endIdx = Math.min(candleCount - 1, Math.ceil(logicalRange.to) + 2);
  if (startIdx > endIdx) return;

  if (endIdx - startIdx + 1 > plotWidth * 2) {
    renderDenseEnvelopeBars(
      ctx,
      candleData,
      candleCount,
      viewport,
      theme,
      mainPlotHeight,
      !showOpenTick,
    );
    return;
  }

  const palette = resolveSeriesPalette(theme);
  const effDpr = Math.max(1, viewport.dimensions.dpr || 1);
  const barSpacing = calculateBarSpacing(logicalRange, plotWidth);
  const tickPx = Math.max(2, Math.floor(candleWidth * 0.55 * effDpr));
  const stemPx = Math.max(1, Math.round(effDpr));

  for (let i = startIdx; i <= endIdx; i++) {
    const offset = i * 8;
    const open = candleData[offset + 2]!;
    const high = candleData[offset + 3]!;
    const low = candleData[offset + 4]!;
    const close = candleData[offset + 5]!;
    if (!Number.isFinite(open) || !Number.isFinite(high) || !Number.isFinite(low) || !Number.isFinite(close) || low <= 0) {
      continue;
    }

    const prevClose = i > 0 ? candleData[(i - 1) * 8 + 5]! : open;
    const isUp = showOpenTick ? close >= open : close >= prevClose;
    const color = isUp ? palette.bullStroke : palette.bearStroke;

    const x = logicalToScreenX(i, logicalRange, plotWidth);
    const { centerPx } = snapCandleHorizontalGeometry(x, candleWidth, 1.0, barSpacing, effDpr);
    const yHigh = priceToScreenY(high, priceRange, mainPlotHeight);
    const yLow = priceToScreenY(low, priceRange, mainPlotHeight);
    const yOpen = priceToScreenY(open, priceRange, mainPlotHeight);
    const yClose = priceToScreenY(close, priceRange, mainPlotHeight);
    const topY = Math.min(yHigh, yLow);
    const botY = Math.max(yHigh, yLow);

    ctx.fillStyle = color;
    const stemCssX = (centerPx - stemPx * 0.5) / effDpr;
    const stemCssW = stemPx / effDpr;
    const tickCssW = tickPx / effDpr;

    ctx.fillRect(stemCssX, Math.floor(topY), stemCssW, Math.max(1, Math.ceil(botY - topY)));
    if (showOpenTick) {
      ctx.fillRect(stemCssX - tickCssW, Math.floor(yOpen), tickCssW, stemCssW);
    }
    ctx.fillRect(stemCssX + stemCssW, Math.floor(yClose), tickCssW, stemCssW);
  }
}

function renderHollowCandles(
  ctx: CanvasRenderingContext2D,
  candleData: Float32Array,
  candleCount: number,
  viewport: ViewportState,
  theme: AuroraTheme,
  candleWidth: number,
  mainPlotHeight: number,
): void {
  const { plotWidth } = viewport.dimensions;
  const { logicalRange, priceRange } = viewport;
  const startIdx = Math.max(0, Math.floor(logicalRange.from) - 2);
  const endIdx = Math.min(candleCount - 1, Math.ceil(logicalRange.to) + 2);
  if (startIdx > endIdx) return;

  if (endIdx - startIdx + 1 > plotWidth * 2) {
    renderDenseEnvelopeBars(ctx, candleData, candleCount, viewport, theme, mainPlotHeight, true);
    return;
  }

  const palette = resolveSeriesPalette(theme);
  const effDpr = Math.max(1, viewport.dimensions.dpr || 1);
  const barSpacing = calculateBarSpacing(logicalRange, plotWidth);
  const minBodyPx = Math.max(1, Math.round(effDpr));
  const strokeCss = Math.max(1, Math.min(1.5, candleWidth * 0.16));

  for (let i = startIdx; i <= endIdx; i++) {
    const offset = i * 8;
    const open = candleData[offset + 2]!;
    const high = candleData[offset + 3]!;
    const low = candleData[offset + 4]!;
    const close = candleData[offset + 5]!;
    if (!Number.isFinite(open) || !Number.isFinite(high) || !Number.isFinite(low) || !Number.isFinite(close) || low <= 0) {
      continue;
    }

    const prevClose = i > 0 ? candleData[(i - 1) * 8 + 5]! : open;
    const isBull = close >= prevClose;
    const strokeColor = isBull ? palette.bullStroke : palette.bearStroke;
    const fillColor = isBull ? palette.bullFill : palette.bearFill;
    const wickColor = isBull ? palette.bullWick : palette.bearWick;
    const borderColor = isBull ? palette.bullBorder : palette.bearBorder;
    const isHollow = close >= open;

    const x = logicalToScreenX(i, logicalRange, plotWidth);
    const { centerPx, bodyPx, wickPx } = snapCandleHorizontalGeometry(
      x,
      candleWidth,
      1.0,
      barSpacing,
      effDpr,
    );

    const rawYHigh = priceToScreenY(high, priceRange, mainPlotHeight) * effDpr;
    const rawYLow = priceToScreenY(low, priceRange, mainPlotHeight) * effDpr;
    const rawYOpen = priceToScreenY(open, priceRange, mainPlotHeight) * effDpr;
    const rawYClose = priceToScreenY(close, priceRange, mainPlotHeight) * effDpr;

    const rawBodyTop = Math.min(rawYOpen, rawYClose);
    const rawBodyBottom = Math.max(rawYOpen, rawYClose);
    let bodyTopPx = Math.floor(rawBodyTop + 0.5);
    let bodyBottomPx = Math.floor(rawBodyBottom + 0.5);
    if (bodyBottomPx - bodyTopPx < minBodyPx) {
      bodyBottomPx = bodyTopPx + minBodyPx;
    }

    const yHighPx = Math.min(bodyTopPx, Math.floor(Math.min(rawYHigh, rawYLow) + 0.5));
    const yLowPx = Math.max(bodyBottomPx, Math.floor(Math.max(rawYHigh, rawYLow) + 0.5));

    const bodyX = (centerPx - bodyPx * 0.5) / effDpr;
    const bodyW = bodyPx / effDpr;
    const bodyY = bodyTopPx / effDpr;
    const bodyH = (bodyBottomPx - bodyTopPx) / effDpr;
    const wickX = (centerPx - wickPx * 0.5) / effDpr;
    const wickW = wickPx / effDpr;

    ctx.fillStyle = wickColor;
    if (yHighPx < bodyTopPx) {
      ctx.fillRect(wickX, yHighPx / effDpr, wickW, (bodyTopPx - yHighPx) / effDpr);
    }
    if (yLowPx > bodyBottomPx) {
      ctx.fillRect(wickX, bodyBottomPx / effDpr, wickW, (yLowPx - bodyBottomPx) / effDpr);
    }

    if (isHollow && bodyW >= 3 && bodyH >= 3) {
      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = strokeCss;
      ctx.strokeRect(
        bodyX + strokeCss * 0.5,
        bodyY + strokeCss * 0.5,
        Math.max(1, bodyW - strokeCss),
        Math.max(1, bodyH - strokeCss),
      );
    } else if (!isHollow && palette.isMonochrome && fillColor.toLowerCase() === theme.background.toLowerCase()) {
      ctx.fillStyle = strokeColor;
      ctx.fillRect(bodyX, bodyY, bodyW, Math.max(1, bodyH));
    } else {
      ctx.fillStyle = isHollow ? strokeColor : fillColor;
      ctx.fillRect(bodyX, bodyY, bodyW, Math.max(1, bodyH));
      if (!isHollow && borderColor && bodyW >= 3 && bodyH >= 3) {
        const bw = Math.max(1 / effDpr, palette.borderWidth);
        ctx.strokeStyle = borderColor;
        ctx.lineWidth = bw;
        ctx.strokeRect(
          bodyX + bw * 0.5,
          bodyY + bw * 0.5,
          Math.max(0.5 / effDpr, bodyW - bw),
          Math.max(0.5 / effDpr, bodyH - bw),
        );
      }
    }
  }
}

function renderColumnsOrHighLow(
  ctx: CanvasRenderingContext2D,
  style: "columns" | "high_low",
  candleData: Float32Array,
  candleCount: number,
  viewport: ViewportState,
  theme: AuroraTheme,
  candleWidth: number,
  mainPlotHeight: number,
): void {
  const { plotWidth } = viewport.dimensions;
  const { logicalRange, priceRange } = viewport;
  const startIdx = Math.max(0, Math.floor(logicalRange.from) - 2);
  const endIdx = Math.min(candleCount - 1, Math.ceil(logicalRange.to) + 2);
  if (startIdx > endIdx) return;

  if (style === "high_low" && endIdx - startIdx + 1 > plotWidth * 2) {
    renderDenseEnvelopeBars(ctx, candleData, candleCount, viewport, theme, mainPlotHeight, false);
    return;
  }

  const palette = resolveSeriesPalette(theme);
  const effDpr = Math.max(1, viewport.dimensions.dpr || 1);
  const barSpacing = calculateBarSpacing(logicalRange, plotWidth);

  for (let i = startIdx; i <= endIdx; i++) {
    const offset = i * 8;
    const open = candleData[offset + 2]!;
    const high = candleData[offset + 3]!;
    const low = candleData[offset + 4]!;
    const close = candleData[offset + 5]!;
    if (!Number.isFinite(close) || close <= 0) continue;

    const prevClose = i > 0 ? candleData[(i - 1) * 8 + 5]! : open;
    const isUp = style === "columns" ? close >= prevClose : close >= open;
    const fillColor = isUp ? palette.bullFill : palette.bearFill;
    const borderColor = isUp ? palette.bullBorder : palette.bearBorder;
    const fallbackStroke = isUp ? palette.bullStroke : palette.bearStroke;
    const fillMatchesBg = fillColor.toLowerCase() === theme.background.toLowerCase();
    const needsOutline = Boolean(borderColor) || fillMatchesBg;

    const x = logicalToScreenX(i, logicalRange, plotWidth);
    const { centerPx, bodyPx } = snapCandleHorizontalGeometry(
      x,
      Math.max(2, candleWidth),
      1.0,
      barSpacing,
      effDpr,
    );
    const bx = (centerPx - bodyPx * 0.5) / effDpr;
    const bw = Math.max(1, bodyPx / effDpr);

    let top = 0;
    let h = 1;
    if (style === "columns") {
      const yClose = priceToScreenY(close, priceRange, mainPlotHeight);
      top = Math.max(0, Math.min(mainPlotHeight - 1, yClose));
      h = Math.max(1, mainPlotHeight - top);
    } else {
      const yH = priceToScreenY(high, priceRange, mainPlotHeight);
      const yL = priceToScreenY(low, priceRange, mainPlotHeight);
      top = Math.min(yH, yL);
      h = Math.max(1, Math.abs(yL - yH));
    }

    const drawOutline = needsOutline && bw >= 3 && h >= 3;
    const effectiveFill = fillMatchesBg && !drawOutline ? (borderColor ?? fallbackStroke) : fillColor;
    ctx.fillStyle =
      style === "columns"
        ? colorToRgba(effectiveFill, needsOutline ? 0.94 : 0.82)
        : effectiveFill;

    ctx.fillRect(bx, top, bw, h);
    if (drawOutline) {
      const strokeW = Math.max(1 / effDpr, palette.borderWidth || 1);
      ctx.strokeStyle = borderColor ?? fallbackStroke;
      ctx.lineWidth = strokeW;
      ctx.strokeRect(
        bx + strokeW * 0.5,
        top + strokeW * 0.5,
        Math.max(0.5 / effDpr, bw - strokeW),
        Math.max(0.5 / effDpr, h - strokeW),
      );
    }
  }
}

/**
 * Renders non-WebGL2 series display styles (Bars, Hollow Candles, HLC Bars,
 * Line, Line with Markers, Step Line, Area, HLC Area, Baseline, Columns, High-Low).
 */
export function renderSeriesByStyle(
  ctx: CanvasRenderingContext2D,
  style: ChartSeriesStyle,
  candleData: Float32Array,
  candleCount: number,
  viewport: ViewportState,
  theme: AuroraTheme,
  candleWidth: number,
  mainPlotHeight: number,
  options?: { fastPass?: boolean },
): void {
  if (candleCount === 0) return;
  const { plotWidth } = viewport.dimensions;
  const fastPass = Boolean(options?.fastPass);

  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, plotWidth, mainPlotHeight);
  ctx.clip();

  switch (style) {
    case "bars":
      renderOhlcOrHlcBars(ctx, candleData, candleCount, viewport, theme, candleWidth, mainPlotHeight, true);
      break;
    case "hlc_bars":
      renderOhlcOrHlcBars(ctx, candleData, candleCount, viewport, theme, candleWidth, mainPlotHeight, false);
      break;
    case "hollow_candles":
      renderHollowCandles(ctx, candleData, candleCount, viewport, theme, candleWidth, mainPlotHeight);
      break;
    case "line":
    case "line_markers":
    case "step_line":
    case "area":
      renderLineFamily(ctx, style, candleData, candleCount, viewport, theme, mainPlotHeight, fastPass);
      break;
    case "hlc_area":
      renderHlcArea(ctx, candleData, candleCount, viewport, theme, mainPlotHeight);
      break;
    case "baseline":
      renderBaseline(ctx, candleData, candleCount, viewport, theme, mainPlotHeight, fastPass);
      break;
    case "columns":
    case "high_low":
      renderColumnsOrHighLow(ctx, style, candleData, candleCount, viewport, theme, candleWidth, mainPlotHeight);
      break;
    default:
      break;
  }

  ctx.restore();
}

/**
 * Resolves the latest real market OHLC bar for live price lines/badges even when
 * the chart buffer holds synthetic Heikin Ashi candles.
 */
export function resolveLiveMarketCandle(
  buffer: { getCandle: (idx: number) => { time: number; open: number; high: number; low: number; close: number } | null },
  count: number,
  rawCandles?: ReadonlyArray<TradingCandle>,
): { time: number; open: number; high: number; low: number; close: number } | null {
  if (rawCandles && rawCandles.length > 0) {
    const rawLast = rawCandles[rawCandles.length - 1];
    if (
      rawLast &&
      Number.isFinite(rawLast.open) &&
      Number.isFinite(rawLast.high) &&
      Number.isFinite(rawLast.low) &&
      Number.isFinite(rawLast.close)
    ) {
      return {
        time: toUnixSeconds(rawLast.time),
        open: rawLast.open,
        high: rawLast.high,
        low: rawLast.low,
        close: rawLast.close,
      };
    }
  }
  return count > 0 ? buffer.getCandle(count - 1) : null;
}
