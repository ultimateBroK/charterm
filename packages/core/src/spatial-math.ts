import type { LogicalRange, PriceRange, ScreenPoint } from "./types";

/**
 * 4-Layer Coordinate Space transformations:
 * 1. World Space: (time: number, price: number)
 * 2. Logical Index Space: index: number (continuous, gap-free trading bars)
 * 3. Screen Pixel Space: (x: number, y: number) in CSS pixels (multiply by DPR for physical pixels)
 * 4. Normalized Device Coordinates (NDC) for WebGL: [-1, 1] x [-1, 1]
 */

/**
 * Compute the median bar step in seconds from the most recent non-gap bar transitions.
 * Immune to weekend closures and session gap distortions that corrupt naive (last - first) / (n - 1).
 */
interface BarStepCacheEntry {
  length: number;
  firstTime: number;
  penultimateTime: number;
  lastTime: number;
  step: number;
}

const barStepCache = new WeakMap<Float64Array, BarStepCacheEntry>();

function computeMedianBarStep(times: Float64Array | number[], n: number): number {
  const sampleStart = Math.max(0, n - 21);
  const deltas: number[] = [];
  for (let i = sampleStart; i < n - 1; i++) {
    const d = times[i + 1]! - times[i]!;
    if (d > 0) deltas.push(d);
  }
  if (deltas.length === 0) return 60;
  deltas.sort((a, b) => a - b);
  return deltas[Math.floor(deltas.length / 2)]!;
}

export function getEstimatedBarStep(times: Float64Array | number[]): number {
  const n = times.length;
  if (n <= 1) return 60;

  if (times instanceof Float64Array) {
    const firstTime = times[0]!;
    const penultimateTime = times[n - 2]!;
    const lastTime = times[n - 1]!;
    const cached = barStepCache.get(times);
    if (
      cached &&
      cached.length === n &&
      cached.firstTime === firstTime &&
      cached.penultimateTime === penultimateTime &&
      cached.lastTime === lastTime
    ) {
      return cached.step;
    }

    const step = computeMedianBarStep(times, n);
    barStepCache.set(times, {
      length: n,
      firstTime,
      penultimateTime,
      lastTime,
      step,
    });
    return step;
  }

  return computeMedianBarStep(times, n);
}

/**
 * Binary search timestamp in sorted times array.
 * If timestamp is outside array bounds, extrapolates using estimated median step.
 */
export function timeToLogical(
  time: number,
  times: Float64Array | number[],
  barStep?: number,
): number {
  const n = times.length;
  if (n === 0) return 0;
  if (n === 1) return 0;

  const firstTime = times[0]!;
  const lastTime = times[n - 1]!;

  if (time < firstTime) {
    const step = barStep ?? getEstimatedBarStep(times);
    if (step <= 0) return 0;
    return (time - firstTime) / step;
  }
  if (time > lastTime) {
    const step = barStep ?? getEstimatedBarStep(times);
    if (step <= 0) return n - 1;
    return (n - 1) + (time - lastTime) / step;
  }

  if (time === firstTime) return 0;
  if (time === lastTime) return n - 1;

  // Fast uniform grid interpolation hint for O(1) expected time in financial bars
  const totalSpan = lastTime - firstTime;
  let low = 0;
  let high = n - 1;
  if (totalSpan > 0) {
    const estIdx = Math.floor(((time - firstTime) / totalSpan) * (n - 1));
    if (times[estIdx] === time) return estIdx;
    // Narrow search window around estimated index
    const candidateLow = Math.max(0, estIdx - 16);
    const candidateHigh = Math.min(n - 1, estIdx + 16);
    if (time >= times[candidateLow]! && time <= times[candidateHigh]!) {
      low = candidateLow;
      high = candidateHigh;
    }
  }

  while (low <= high) {
    const mid = (low + high) >> 1;
    const midTime = times[mid]!;
    if (midTime === time) return mid;
    if (midTime < time) {
      low = mid + 1;
    } else {
      high = mid - 1;
    }
  }

  // Linear interpolation between high and low
  if (high < 0) return 0;
  if (low >= n) return n - 1;
  const tLow = times[high]!;
  const tHigh = times[low]!;
  const delta = tHigh - tLow;
  if (delta <= 0) return high;
  return high + (time - tLow) / delta;
}

/**
 * Maps logical bar index to continuous timestamp.
 * Extrapolates out-of-bounds indices using estimated median step.
 */
export function logicalToTime(
  logical: number,
  times: Float64Array | number[],
  barStep?: number,
): number {
  const n = times.length;
  if (n === 0) return 0;
  if (n === 1) {
    const step = barStep ?? getEstimatedBarStep(times);
    return times[0]! + logical * step;
  }
  const firstTime = times[0]!;
  const lastTime = times[n - 1]!;
  if (logical <= 0) {
    const step = barStep ?? getEstimatedBarStep(times);
    return firstTime + logical * step;
  }
  if (logical >= n - 1) {
    const step = barStep ?? getEstimatedBarStep(times);
    return lastTime + (logical - (n - 1)) * step;
  }

  const baseIndex = Math.floor(logical);
  const frac = logical - baseIndex;
  const t0 = times[baseIndex]!;
  const t1 = times[baseIndex + 1] ?? (t0 + (barStep ?? getEstimatedBarStep(times)));
  return t0 + frac * (t1 - t0);
}

/**
 * Maps logical bar index to screen pixel X coordinate.
 */
export function logicalToScreenX(
  logical: number,
  range: LogicalRange,
  plotWidth: number,
): number {
  const span = range.to - range.from;
  if (span <= 0) return 0;
  return ((logical - range.from) / span) * plotWidth;
}

/**
 * Maps screen pixel X coordinate to logical bar index.
 */
export function screenXToLogical(
  x: number,
  range: LogicalRange,
  plotWidth: number,
): number {
  if (plotWidth <= 0) return range.from;
  const span = range.to - range.from;
  return range.from + (x / plotWidth) * span;
}

function priceToNormalized(price: number, range: PriceRange): number {
  if (range.isLog && range.min > 0 && range.max > 0 && price > 0) {
    const logMin = Math.log(range.min);
    const logMax = Math.log(range.max);
    const logSpan = logMax - logMin;
    if (logSpan <= 0) return 0.5;
    return (Math.log(price) - logMin) / logSpan;
  }
  const span = range.max - range.min;
  if (span <= 0) return 0.5;
  return (price - range.min) / span;
}

/**
 * Maps price to screen pixel Y coordinate (0 = top, plotHeight = bottom).
 * Honors optional logarithmic and inverted scale flags on PriceRange.
 */
export function priceToScreenY(
  price: number,
  range: PriceRange,
  plotHeight: number,
  topOffset = 0,
): number {
  const span = range.max - range.min;
  if (span <= 0) return topOffset + plotHeight / 2;
  if (!range.isLog) {
    const ratio = range.inverted
      ? (price - range.min) / span
      : (range.max - price) / span;
    return topOffset + ratio * plotHeight;
  }
  const norm = priceToNormalized(price, range);
  const ratio = range.inverted ? norm : 1 - norm;
  return topOffset + ratio * plotHeight;
}

/**
 * Maps screen pixel Y coordinate to price.
 * Honors optional logarithmic and inverted scale flags on PriceRange.
 */
export function screenYToPrice(
  y: number,
  range: PriceRange,
  plotHeight: number,
  topOffset = 0,
): number {
  if (plotHeight <= 0) return (range.min + range.max) / 2;
  const rawRatio = (y - topOffset) / plotHeight;
  const norm = range.inverted ? rawRatio : 1 - rawRatio;
  if (range.isLog && range.min > 0 && range.max > 0) {
    const logMin = Math.log(range.min);
    const logMax = Math.log(range.max);
    return Math.exp(logMin + norm * (logMax - logMin));
  }
  const span = range.max - range.min;
  return range.min + norm * span;
}

/**
 * Converts screen pixel coordinates to WebGL Normalized Device Coordinates (NDC) [-1, 1].
 */
export function screenToNDC(
  x: number,
  y: number,
  screenWidth: number,
  screenHeight: number,
): ScreenPoint {
  if (screenWidth <= 0 || screenHeight <= 0) return { x: 0, y: 0 };
  return {
    x: (x / screenWidth) * 2.0 - 1.0,
    y: 1.0 - (y / screenHeight) * 2.0,
  };
}

/**
 * Calculates current candle spacing (pixels between bars).
 */
export function calculateBarSpacing(range: LogicalRange, plotWidth: number): number {
  const span = range.to - range.from;
  if (span <= 0) return 6;
  return plotWidth / span;
}

/**
 * Calculates visible price bounds given a logical range and candles array,
 * applying top and bottom percentage margins.
 */
export function calculateVisiblePriceRange(
  candleData: Float32Array,
  candleCount: number,
  stride: number,
  range: LogicalRange,
  margins: { top: number; bottom: number } = { top: 0.1, bottom: 0.1 },
): PriceRange {
  if (candleCount === 0) {
    return { min: 0, max: 100 };
  }

  const startIdx = Math.max(0, Math.floor(range.from));
  const endIdx = Math.min(candleCount - 1, Math.ceil(range.to));

  if (startIdx > endIdx) {
    // Range is out of bounds (panned into the past or future)
    const fallbackIdx = range.to < 0 ? 0 : Math.max(0, candleCount - 1);
    const high = candleData[fallbackIdx * stride + 3]!;
    const low = candleData[fallbackIdx * stride + 4]!;
    const diff = high - low;
    const pad = diff === 0 ? (high !== 0 ? Math.abs(high) * 0.02 : 1) : diff;
    return { min: low - pad * margins.bottom, max: high + pad * margins.top };
  }

  let minLow = Infinity;
  let maxHigh = -Infinity;

  for (let i = startIdx; i <= endIdx; i++) {
    const high = candleData[i * stride + 3]!;
    const low = candleData[i * stride + 4]!;
    if (high > maxHigh) maxHigh = high;
    if (low < minLow) minLow = low;
  }

  if (!Number.isFinite(minLow) || !Number.isFinite(maxHigh) || minLow > maxHigh) {
    minLow = 0;
    maxHigh = 100;
  }

  const diff = maxHigh - minLow;
  const padding = diff === 0 ? (maxHigh !== 0 ? Math.abs(maxHigh) * 0.02 : 1) : diff;

  return {
    min: minLow - padding * margins.bottom,
    max: maxHigh + padding * margins.top,
  };
}

/**
 * Generates human-friendly nice tick intervals for numeric axes.
 */
export function getNiceTickStep(range: number, targetTicks = 6): number {
  if (range <= 0 || !Number.isFinite(range)) return 1;
  const rawStep = range / targetTicks;
  const mag = Math.pow(10, Math.floor(Math.log10(rawStep)));
  const residual = rawStep / mag;

  let niceFraction: number;
  if (residual < 1.5) niceFraction = 1;
  else if (residual < 3) niceFraction = 2;
  else if (residual < 7) niceFraction = 5;
  else niceFraction = 10;

  return niceFraction * mag;
}

/**
 * Snaps pixel coordinate to 0.5 boundary for sharp 1px grid and crosshair lines.
 */
export function snap(val: number): number {
  return Math.floor(val) + 0.5;
}

export interface CandleHorizontalPixelGeometry {
  centerPx: number;
  bodyPx: number;
  wickPx: number;
}

/**
 * Computes physical-pixel-aligned candle center, body width, and wick width
 * with matched odd/even parity so the wick is always dead-center inside the body.
 */
export function snapCandleHorizontalGeometry(
  rawCenterXCss: number,
  candleWidthCss: number,
  wickWidthCss: number,
  barSpacingCss: number,
  dpr = 1,
): CandleHorizontalPixelGeometry {
  const effDpr = Math.max(1, dpr);
  const wickPx = Math.max(1, Math.floor(wickWidthCss * effDpr + 0.5));
  const wickOdd = wickPx % 2 === 1;

  const spacingPx = barSpacingCss * effDpr;
  const rawBodyPx = candleWidthCss * effDpr;
  let bodyPx: number;
  if (rawBodyPx < 1.5 && wickPx <= 1) {
    bodyPx = 1;
  } else if (wickOdd) {
    bodyPx = Math.max(1, 2 * Math.floor(rawBodyPx * 0.5) + 1);
  } else {
    bodyPx = Math.max(2, 2 * Math.floor(rawBodyPx * 0.5 + 0.5));
  }

  if (spacingPx >= 3 && bodyPx >= spacingPx - 0.5) {
    const reduced = bodyPx - 2;
    if (reduced >= wickPx) {
      bodyPx = reduced;
    }
  }

  const rawCenterPx = rawCenterXCss * effDpr;
  const centerPx = wickOdd ? Math.floor(rawCenterPx) + 0.5 : Math.floor(rawCenterPx + 0.5);

  return { centerPx, bodyPx, wickPx };
}

/**
 * Safely draws a rounded rectangle with fallback to standard rect for older browsers.
 */
export function safeRoundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const ctxWithRoundRect = ctx as CanvasRenderingContext2D & {
    roundRect?: (x: number, y: number, w: number, h: number, r: number) => void;
  };
  if (typeof ctxWithRoundRect.roundRect === "function") {
    ctxWithRoundRect.roundRect(x, y, w, h, r);
  } else {
    ctx.rect(x, y, w, h);
  }
}
