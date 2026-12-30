/**
 * The arithmetic behind a candlestick chart, apart from the drawing so it can be
 * tested on its own: reading rows into candles, the price axis and which periods
 * get a label.
 */

/** Which columns of a row hold the four prices. */
export interface CandleKeys {
  open: string;
  high: string;
  low: string;
  close: string;
}

/** One period's four prices. */
export interface Ohlc {
  open: number;
  high: number;
  low: number;
  close: number;
}

/** One candle: a period that has all four prices, and where it sits along the axis. */
export interface Candle extends Ohlc {
  index: number;
  rising: boolean;
}

/** The closest two period labels may sit, in pixels, so they read as a calm row of times. */
const MIN_LABEL_SPACING = 96;

/** Half-width budget reserved at the left/right edges so centered X labels never bleed into the Y gutter. */
const X_LABEL_HALF_WIDTH_PX = 42;

/**
 * A row's four prices, or `null` if any of them is missing. A candle cannot be
 * drawn from some of them, unlike a point on a line.
 */
export function ohlcOf(row: Record<string, unknown> | null | undefined, keys: CandleKeys): Ohlc | null {
  if (!row) return null;
  const { [keys.open]: open, [keys.high]: high, [keys.low]: low, [keys.close]: close } = row;
  if (
    typeof open !== 'number' ||
    typeof high !== 'number' ||
    typeof low !== 'number' ||
    typeof close !== 'number' ||
    ![open, high, low, close].every(Number.isFinite)
  ) {
    return null;
  }
  return { open, high, low, close };
}

/**
 * The periods that can be drawn. A row with a missing price is skipped but keeps
 * its place along the axis, because the period still happened.
 */
export function candlesOf(data: readonly Record<string, unknown>[], keys: CandleKeys): Candle[] {
  return data.flatMap((row, index) => {
    const ohlc = ohlcOf(row, keys);
    return ohlc ? [{ ...ohlc, index, rising: ohlc.close >= ohlc.open }] : [];
  });
}

/**
 * The price axis: the lowest low to the highest high, with a tenth of the span as
 * margin so the extremes are not drawn on the frame.
 *
 * It does not reach for zero. A candle's prices sit close together and usually
 * far from the origin, and including zero would flatten every candle into a dash.
 */
export function candleExtent(
  candles: readonly Candle[],
  extraPrices: readonly number[] = []
): [number, number] {
  if (candles.length === 0 && extraPrices.length === 0) return [0, 1];
  let min = Infinity;
  let max = -Infinity;
  // A loop, because a long series spread into `Math.min` passes the engine's argument limit.
  for (const { low, high } of candles) {
    min = Math.min(min, low);
    max = Math.max(max, high);
  }
  for (const price of extraPrices) {
    if (typeof price === 'number' && Number.isFinite(price)) {
      min = Math.min(min, price);
      max = Math.max(max, price);
    }
  }
  if (!Number.isFinite(min) || !Number.isFinite(max)) return [0, 1];
  // A price that never moved still needs a span to divide by.
  if (min === max) {
    const nudge = Math.abs(min) * 0.05 || 1;
    return [min - nudge, max + nudge];
  }
  const margin = (max - min) * 0.1;
  return [min - margin, max + margin];
}

/**
 * Nice rounded price ticks inside `[min, max]` using 1 / 2 / 2.5 / 5 steps so
 * axes read like a trading terminal (`3610`, `3600`, `3590`) rather than raw
 * fractional divisions (`3616.49`, `3607.09`). Falls back to even division when
 * the domain is too narrow for multiple nice values.
 */
export function priceTicks([min, max]: readonly [number, number], count: number): number[] {
  const intervals = Math.max(1, Math.round(count));
  const span = max - min;
  if (!Number.isFinite(span) || span <= 0) {
    return Array.from({ length: intervals + 1 }, (_unused, index) => max - (span * index) / intervals);
  }

  const rawStep = span / intervals;
  const magnitude = Math.pow(10, Math.floor(Math.log10(rawStep)));
  const candidates = [1, 2, 2.5, 5, 10];
  let step = rawStep;
  for (const factor of candidates) {
    const candidate = factor * magnitude;
    if (candidate >= rawStep * 0.72) {
      step = candidate;
      break;
    }
  }

  const eps = step * 1e-6;
  const first = Math.ceil((min + eps) / step) * step;
  const nice: number[] = [];
  for (let v = first; v <= max - eps; v += step) {
    nice.push(Number(v.toPrecision(12)));
  }

  // Keep the chart readable if nice rounding leaves too few ticks.
  if (nice.length >= Math.max(2, intervals - 1) && nice.length <= intervals + 2) {
    return nice.reverse();
  }
  return Array.from({ length: intervals + 1 }, (_unused, index) => max - (span * index) / intervals);
}

/**
 * Which periods get a label: evenly spaced integer strides inside a width-aware
 * safe band so centered labels neither collide with each other nor hang into the
 * Y-axis gutter.
 */
export function labelledPeriods(total: number, width: number, ticks?: number): number[] {
  if (total <= 0) return [];
  const safeWidth = Math.max(width, MIN_LABEL_SPACING);
  const room = Math.max(1, Math.floor(safeWidth / MIN_LABEL_SPACING));
  const count = Math.max(1, Math.min(ticks ?? room, total));
  if (total >= 6 && count >= 2) {
    const edgeRatio = Math.min(0.18, Math.max(0.06, X_LABEL_HALF_WIDTH_PX / safeWidth));
    const insetStart = Math.max(1, Math.ceil((total - 1) * edgeRatio));
    const insetEnd = Math.min(total - 2, Math.floor((total - 1) * (1 - edgeRatio)));
    if (insetEnd > insetStart) {
      const span = insetEnd - insetStart;
      // Uniform integer stride avoids uneven visual gaps like 01:00 -> 02:45.
      const stride = Math.max(1, Math.floor(span / (count - 1)));
      const actualCount = Math.min(count, Math.floor(span / stride) + 1);
      const usedSpan = stride * (actualCount - 1);
      const offset = Math.floor((span - usedSpan) / 2);
      const start = insetStart + offset;
      return Array.from({ length: actualCount }, (_unused, i) => start + i * stride);
    }
  }
  const stride = Math.ceil(total / count);
  return Array.from({ length: Math.ceil(total / stride) }, (_unused, index) => index * stride);
}

/** What a period moved by, open to close, and that as a percentage of the open. */
export function changeOf({ open, close }: Pick<Ohlc, 'open' | 'close'>): { change: number; percent: number } {
  const change = close - open;
  return { change, percent: open === 0 ? 0 : (change / open) * 100 };
}

const ISO_DATETIME_RE = /^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2})(?::\d{2})?/;
const SHORT_DATETIME_RE = /^(\d{2}-\d{2})\s+(\d{2}:\d{2})/;

/** Extract date prefix and HH:mm time from common candle timestamp strings. */
function parseTimestampParts(raw: string): { date: string; shortDate: string; time: string } | null {
  const trimmed = raw.trim();
  const iso = ISO_DATETIME_RE.exec(trimmed);
  if (iso) {
    return { date: iso[1]!, shortDate: iso[1]!.slice(5), time: iso[2]! };
  }
  const short = SHORT_DATETIME_RE.exec(trimmed);
  if (short) {
    return { date: short[1]!, shortDate: short[1]!, time: short[2]! };
  }
  return null;
}

/**
 * Formats an X-axis timestamp compactly so adjacent ticks fit evenly without
 * repeating the same date on every label.
 * - Single-day series: `2026-12-19 10:15` -> `10:15`
 * - Multi-day series:  `2026-12-19 10:15` -> `12-19 10:15`
 */
export function formatCompactAxisLabel(raw: string, allLabels: readonly string[]): string {
  const parts = parseTimestampParts(raw);
  if (!parts) return raw;

  let firstDate: string | null = null;
  let sameDay = true;
  for (const label of allLabels) {
    const p = parseTimestampParts(label);
    if (!p) continue;
    if (firstDate === null) {
      firstDate = p.date;
    } else if (p.date !== firstDate) {
      sameDay = false;
      break;
    }
  }

  return sameDay ? parts.time : `${parts.shortDate} ${parts.time}`;
}

export interface ChartBoundsBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface AnnotationRectInput {
  id: string;
  label: string;
  color: string;
}

export interface ReferencePillInput extends AnnotationRectInput {
  /** Pixel y-coordinate of the horizontal reference line. */
  lineY: number;
}

export interface MarkerPillInput extends AnnotationRectInput {
  /** Pixel x-coordinate of the vertical marker line. */
  lineX: number;
}

export interface PlacedAnnotationPill {
  id: string;
  kind: 'reference' | 'marker';
  label: string;
  color: string;
  /** Pill background rect coordinates */
  x: number;
  y: number;
  width: number;
  height: number;
  /** Label anchor coordinates (middle baseline) */
  textX: number;
  textY: number;
}

const PILL_HEIGHT = 15;
const PILL_PAD_X = 5;
const PILL_GAP_X = 4;
const PILL_GAP_Y = 3;
const LANE_STEP_Y = PILL_HEIGHT + PILL_GAP_Y;

/** Conservative pixel width estimate for 10px semi-bold UI/mono annotation text. */
export function estimateAnnotationWidth(label: string, fontSize = 10): number {
  let units = 0;
  for (const ch of label) {
    if (ch === ' ' || ch === '.' || ch === ':' || ch === '·' || ch === '!' || ch === '|') {
      units += 0.34;
    } else if (ch === 'i' || ch === 'l' || ch === 'I' || ch === '1') {
      units += 0.42;
    } else if (ch === 'W' || ch === 'M' || ch === 'm' || ch === 'w' || ch === 'Đ') {
      units += 0.78;
    } else if (ch >= 'A' && ch <= 'Z') {
      units += 0.66;
    } else {
      units += 0.58;
    }
  }
  return Math.ceil(units * fontSize + PILL_PAD_X * 2);
}

function boxesOverlap(
  a: { x: number; y: number; width: number; height: number },
  b: { x: number; y: number; width: number; height: number },
  gapX = PILL_GAP_X,
  gapY = PILL_GAP_Y
): boolean {
  return (
    a.x < b.x + b.width + gapX &&
    a.x + a.width + gapX > b.x &&
    a.y < b.y + b.height + gapY &&
    a.y + a.height + gapY > b.y
  );
}

function clamp(value: number, min: number, max: number): number {
  if (max < min) return min;
  return Math.min(Math.max(value, min), max);
}

/**
 * Deterministic pixel-space layout solver for CandlestickChart ReferenceLine
 * and Marker label pills so badges never overlap each other or clip outside
 * the plot frame.
 */
export function layoutAnnotationPills(params: {
  chart: ChartBoundsBox;
  referenceLines: readonly ReferencePillInput[];
  markers: readonly MarkerPillInput[];
  fontSize?: number;
}): PlacedAnnotationPill[] {
  const { chart, referenceLines, markers, fontSize = 10 } = params;
  if (chart.width <= 0 || chart.height <= 0) return [];

  const minX = chart.x + 2;
  const maxRight = chart.x + chart.width - 2;
  const minY = chart.y + 2;
  const maxBottom = chart.y + chart.height - 2;

  const placed: PlacedAnnotationPill[] = [];

  // 1. Place ReferenceLine pills along the right edge, sitting cleanly above their line.
  const sortedRefs = [...referenceLines].sort((a, b) => a.lineY - b.lineY);
  for (const ref of sortedRefs) {
    const label = ref.label.trim();
    if (!label) continue;
    const width = Math.min(estimateAnnotationWidth(label, fontSize), Math.max(24, chart.width - 8));
    const x = clamp(maxRight - width - 2, minX, maxRight - width);
    // Prefer resting just above the horizontal line; flip below if near the very top.
    const preferredY = ref.lineY - PILL_HEIGHT - 2;
    const baseY = preferredY >= minY ? preferredY : ref.lineY + 2;
    let y = clamp(baseY, minY, maxBottom - PILL_HEIGHT);

    let candidate = { x, y, width, height: PILL_HEIGHT };
    if (placed.some((p) => boxesOverlap(candidate, p, 2, 2))) {
      // Try below the line first, then nudge down gently if still crowded.
      const belowY = clamp(ref.lineY + 2, minY, maxBottom - PILL_HEIGHT);
      const belowCand = { x, y: belowY, width, height: PILL_HEIGHT };
      if (!placed.some((p) => boxesOverlap(belowCand, p, 2, 2))) {
        y = belowY;
      } else {
        let guard = 0;
        while (
          placed.some((p) => boxesOverlap({ x, y, width, height: PILL_HEIGHT }, p, 2, 2)) &&
          y + LANE_STEP_Y <= maxBottom - PILL_HEIGHT &&
          guard < 8
        ) {
          y += LANE_STEP_Y;
          guard += 1;
        }
      }
      candidate = { x, y, width, height: PILL_HEIGHT };
    }

    placed.push({
      id: ref.id,
      kind: 'reference',
      label,
      color: ref.color,
      x: candidate.x,
      y: candidate.y,
      width: candidate.width,
      height: candidate.height,
      textX: candidate.x + candidate.width / 2,
      textY: candidate.y + candidate.height / 2 + 0.5,
    });
  }

  // 2. Place Marker pills near the top edge, stacking vertically into clean lanes on collision.
  const compactMarkers = chart.width < 460;
  const orderedMarkers = [...markers].sort((a, b) => a.lineX - b.lineX);
  for (const marker of orderedMarkers) {
    const rawLabel = marker.label.trim();
    if (!rawLabel) continue;
    const numbered = compactMarkers ? /^(\d+)\./.exec(rawLabel) : null;
    const label = numbered ? numbered[1]! : rawLabel;
    const minPillWidth = numbered ? 16 : 24;
    const width = Math.min(
      Math.max(estimateAnnotationWidth(label, fontSize), minPillWidth),
      Math.max(minPillWidth, chart.width - 8)
    );

    const leftX = clamp(marker.lineX - width - 4, minX, maxRight - width);
    const rightX = clamp(marker.lineX + 4, minX, maxRight - width);
    const preferLeft = marker.lineX > chart.x + chart.width * 0.58;
    const sideCandidates = preferLeft ? [leftX, rightX] : [rightX, leftX];

    let chosenX = sideCandidates[0]!;
    let chosenY = minY;
    let found = false;

    const maxLanes = Math.max(1, Math.min(6, Math.floor((chart.height - 4) / LANE_STEP_Y)));
    for (let lane = 0; lane < maxLanes && !found; lane++) {
      const y = clamp(minY + 2 + lane * LANE_STEP_Y, minY, maxBottom - PILL_HEIGHT);
      for (const x of sideCandidates) {
        const cand = { x, y, width, height: PILL_HEIGHT };
        if (!placed.some((p) => boxesOverlap(cand, p))) {
          chosenX = x;
          chosenY = y;
          found = true;
          break;
        }
      }
    }

    if (!found) {
      chosenY = clamp(minY + 2 + (placed.length % maxLanes) * LANE_STEP_Y, minY, maxBottom - PILL_HEIGHT);
    }

    placed.push({
      id: marker.id,
      kind: 'marker',
      label,
      color: marker.color,
      x: chosenX,
      y: chosenY,
      width,
      height: PILL_HEIGHT,
      textX: chosenX + width / 2,
      textY: chosenY + PILL_HEIGHT / 2 + 0.5,
    });
  }

  return placed;
}
