import type { TradingCandle } from "@/lib/charts/types";
import type { OhlcBar } from "@/lib/forex/analyze";
import { sanitizeOhlcValues, toUnixMillis, toUnixSeconds } from "@/lib/forex/candle";
import { getBucketTimes, normalizeTimeframe, TIMEFRAME_MS } from "@/lib/forex/candle-aggregator";

export type SnapshotMilestone = "TP1_HIT" | "TP2_HIT" | "BE_HIT" | "SL_HIT";

export const SNAPSHOT_MILESTONE_ORDER: readonly SnapshotMilestone[] = [
  "TP1_HIT",
  "TP2_HIT",
  "BE_HIT",
  "SL_HIT",
] as const;

export const SNAPSHOT_TF_LADDER = ["m1", "m5", "m15", "m30", "h1", "h4", "d1"] as const;

export const SNAPSHOT_PRE_BARS = 10;
export const SNAPSHOT_POST_BARS = 6;
export const SNAPSHOT_MAX_TRADE_BARS = 48;
export const SNAPSHOT_MAX_AUTO_BARS = 72;
export const SNAPSHOT_MAX_MANUAL_BARS = 140;

/** Compact OHLC tuple: [timeSec, open, high, low, close]. */
export type CompactCandleTuple = [number, number, number, number, number];

export interface SignalMilestoneSnapshot {
  milestone: SnapshotMilestone;
  capturedAt: number; // ms epoch when milestone occurred / captured
  baseTimeframe: string;
  timeframe: string; // panoramic timeframe chosen (may equal baseTimeframe or be higher)
  autoUpgraded: boolean;
  holdDurationMs: number;
  milestonePrice: number;
  realizedRr: number;
  bars: CompactCandleTuple[];
}

export interface SignalSnapshotBundle {
  version: 1;
  latestMilestone: SnapshotMilestone;
  updatedAt: number;
  captures: Partial<Record<SnapshotMilestone, SignalMilestoneSnapshot>>;
}

export interface SignalSnapshotSummary {
  latestMilestone: SnapshotMilestone;
  capturedMilestones: SnapshotMilestone[];
  timeframe: string;
  baseTimeframe: string;
  autoUpgraded: boolean;
  updatedAt: number;
  barCount: number;
}

export interface PanoramicTimeframeSelection {
  baseTimeframe: string;
  timeframe: string;
  autoUpgraded: boolean;
  estimatedTradeBars: number;
  availableTimeframes: string[];
}

export interface SlicePanoramicResult {
  candles: TradingCandle[];
  truncatedStart: boolean;
}

function isPlausibleCandle(
  bar: { open: number; high: number; low: number; close: number },
  referencePrice?: number | null,
): boolean {
  if (
    !Number.isFinite(bar.open) ||
    !Number.isFinite(bar.high) ||
    !Number.isFinite(bar.low) ||
    !Number.isFinite(bar.close)
  ) {
    return false;
  }
  if (bar.open <= 0 || bar.high <= 0 || bar.low <= 0 || bar.close <= 0 || bar.high < bar.low) {
    return false;
  }
  if (referencePrice != null && Number.isFinite(referencePrice) && referencePrice > 0) {
    if (bar.low < referencePrice * 0.25 || bar.high > referencePrice * 4) {
      return false;
    }
  }
  return true;
}

export function getTimeframeMs(tf: string): number {
  const norm = normalizeTimeframe(tf);
  return TIMEFRAME_MS[norm] ?? 5 * 60_000;
}

export function getSnapshotCandidateTimeframes(baseTimeframe: string): string[] {
  const normBase = normalizeTimeframe(baseTimeframe || "m5");
  const baseMs = getTimeframeMs(normBase);
  const higher = SNAPSHOT_TF_LADDER.filter((tf) => getTimeframeMs(tf) > baseMs);
  return [normBase, ...higher];
}

/**
 * Selects the smallest timeframe >= baseTimeframe where the trade span [startMs, endMs]
 * fits comfortably within `maxTradeBars` (default 48), leaving room for pre/post context bars
 * so Entry is never cropped off the left edge on long-held trades.
 */
export function selectPanoramicTimeframe(
  baseTimeframe: string,
  startMs: number,
  endMs: number | null | undefined,
  options?: { maxTradeBars?: number },
): PanoramicTimeframeSelection {
  const maxTradeBars = Math.max(12, options?.maxTradeBars ?? SNAPSHOT_MAX_TRADE_BARS);
  const ladder = getSnapshotCandidateTimeframes(baseTimeframe);
  const normBase = ladder[0]!;
  const safeStart = Number.isFinite(startMs) && startMs > 0 ? toUnixMillis(startMs) : 0;
  const safeEnd =
    endMs != null && Number.isFinite(endMs) && endMs > 0 ? toUnixMillis(endMs) : safeStart;
  const spanMs = safeStart > 0 && safeEnd > safeStart ? safeEnd - safeStart : 0;

  let chosenIdx = 0;
  let estimatedTradeBars = Math.max(1, Math.ceil(spanMs / getTimeframeMs(normBase)));

  for (let i = 0; i < ladder.length; i++) {
    const tf = ladder[i]!;
    const bars = Math.max(1, Math.ceil(spanMs / getTimeframeMs(tf)));
    chosenIdx = i;
    estimatedTradeBars = bars;
    if (bars <= maxTradeBars) {
      break;
    }
  }

  const chosenTf = ladder[chosenIdx]!;
  // Offer base timeframe + higher timeframes (up to 5 options), always including chosenTf
  const available = ladder.slice(0, Math.min(5, ladder.length));
  if (!available.includes(chosenTf)) {
    available[available.length - 1] = chosenTf;
  }

  return {
    baseTimeframe: normBase,
    timeframe: chosenTf,
    autoUpgraded: chosenIdx > 0,
    estimatedTradeBars,
    availableTimeframes: available,
  };
}

/**
 * Aggregates lower-timeframe OHLC bars into a higher timeframe using canonical session bucketing.
 */
export function resampleOhlcBars(
  bars: readonly OhlcBar[],
  targetTimeframe: string,
  symbol?: string,
): OhlcBar[] {
  if (bars.length === 0) return [];
  const normTf = normalizeTimeframe(targetTimeframe);
  const sorted = [...bars]
    .map((bar) => ({
      ...bar,
      timestamp: toUnixMillis(bar.timestamp),
    }))
    .filter((bar) => bar.timestamp > 0 && isPlausibleCandle(bar))
    .sort((a, b) => a.timestamp - b.timestamp);

  if (sorted.length === 0) return [];

  const buckets = new Map<number, OhlcBar>();
  for (const bar of sorted) {
    const clean = sanitizeOhlcValues(bar.open, bar.high, bar.low, bar.close);
    if (!clean) continue;
    const { bucketMs } = getBucketTimes(bar.timestamp, normTf, symbol);
    const prev = buckets.get(bucketMs);
    if (!prev) {
      buckets.set(bucketMs, {
        timestamp: bucketMs,
        open: clean.open,
        high: clean.high,
        low: clean.low,
        close: clean.close,
        volume: bar.volume ?? 0,
      });
    } else {
      prev.high = Math.max(prev.high, clean.high);
      prev.low = Math.min(prev.low, clean.low);
      prev.close = clean.close;
      prev.volume = (prev.volume ?? 0) + (bar.volume ?? 0);
    }
  }

  return Array.from(buckets.values()).sort((a, b) => a.timestamp - b.timestamp);
}

/**
 * Finds the candle bucket index containing `rawTs` (critical when viewing a signal on a higher TF,
 * e.g., an M5 event at 21:55 belongs inside the 21:45 M15 candle).
 */
export function findBarIndexForTimestamp(
  candles: readonly TradingCandle[],
  rawTs: number | string | null | undefined,
  timeframe?: string,
): number {
  if (rawTs == null || candles.length === 0) return -1;
  const ms = typeof rawTs === "number" ? toUnixMillis(rawTs) : Date.parse(rawTs);
  if (!Number.isFinite(ms) || ms <= 0) return -1;
  const targetSec = toUnixSeconds(ms);
  const tfSec = timeframe ? Math.max(60, Math.round(getTimeframeMs(timeframe) / 1000)) : 0;

  if (targetSec < candles[0]!.time - Math.max(tfSec, 300)) return -1;
  if (targetSec < candles[0]!.time) return 0;

  const last = candles[candles.length - 1]!;
  if (targetSec >= last.time) {
    // Allow matching within the last bar's span (or live forming bar)
    if (tfSec === 0 || targetSec <= last.time + tfSec * 2) {
      return candles.length - 1;
    }
    return candles.length - 1;
  }

  // Binary search for greatest index i where candles[i].time <= targetSec
  let lo = 0;
  let hi = candles.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (candles[mid]!.time <= targetSec) {
      lo = mid;
    } else {
      hi = mid - 1;
    }
  }

  // If there is a session gap where targetSec is much closer to lo + 1 than lo, prefer lo + 1
  if (lo + 1 < candles.length) {
    const curr = candles[lo]!;
    const next = candles[lo + 1]!;
    if (tfSec > 0 && targetSec >= curr.time + tfSec && next.time - targetSec < targetSec - curr.time) {
      return lo + 1;
    }
  }
  return lo;
}

/**
 * Slices a panoramic trade-centered candle window around [anchorStartMs, anchorEndMs].
 * Prioritizes keeping the entry/confirmation bar visible before trimming post/pre padding.
 */
export function slicePanoramicWindow(
  candles: readonly TradingCandle[],
  anchorStartMs: number,
  anchorEndMs: number | null | undefined,
  options: {
    isFrozenEnd: boolean;
    timeframe?: string;
    preBars?: number;
    postBars?: number;
    maxBars?: number;
  },
): SlicePanoramicResult {
  if (candles.length === 0) return { candles: [], truncatedStart: false };
  const preBars = options.preBars ?? SNAPSHOT_PRE_BARS;
  const postBars = options.postBars ?? SNAPSHOT_POST_BARS;
  const maxBars = options.maxBars ?? SNAPSHOT_MAX_AUTO_BARS;

  let startIdx = findBarIndexForTimestamp(candles, anchorStartMs, options.timeframe);
  if (startIdx < 0) startIdx = Math.max(0, candles.length - 30);

  let exitIdx = candles.length - 1;
  let endExclusive = candles.length;
  if (options.isFrozenEnd && anchorEndMs && Number.isFinite(anchorEndMs) && anchorEndMs > 0) {
    const foundExit = findBarIndexForTimestamp(candles, anchorEndMs, options.timeframe);
    if (foundExit >= 0) {
      exitIdx = Math.max(startIdx, foundExit);
      endExclusive = Math.min(candles.length, exitIdx + 1 + postBars);
    }
  }

  let windowStart = Math.max(0, startIdx - preBars);
  let truncatedStart = false;

  if (endExclusive - windowStart > maxBars) {
    // 1. First trim post-exit padding down to 2 bars
    const minEndExclusive = options.isFrozenEnd ? Math.min(candles.length, exitIdx + 3) : endExclusive;
    endExclusive = Math.max(minEndExclusive, Math.min(endExclusive, windowStart + maxBars));
  }

  if (endExclusive - windowStart > maxBars) {
    // 2. Next trim pre-entry padding down to 2 bars (preserving startIdx!)
    const minPreStart = Math.max(0, startIdx - 2);
    windowStart = Math.min(minPreStart, Math.max(0, endExclusive - maxBars));
  }

  if (endExclusive - windowStart > maxBars) {
    // 3. Trade itself spans more than maxBars on this TF -> anchor to end and flag truncatedStart
    windowStart = Math.max(0, endExclusive - maxBars);
    truncatedStart = windowStart > startIdx;
  }

  // Ensure a minimum readable context window when history is available
  if (endExclusive - windowStart < 18 && endExclusive >= 18) {
    windowStart = Math.max(0, endExclusive - 24);
  }

  return {
    candles: candles.slice(windowStart, endExclusive),
    truncatedStart,
  };
}

export function ohlcBarsToTradingCandles(
  bars: readonly OhlcBar[],
  referencePrice?: number | null,
): TradingCandle[] {
  const out: TradingCandle[] = [];
  for (const bar of bars) {
    const ms = toUnixMillis(bar.timestamp);
    if (!Number.isFinite(ms) || ms <= 0) continue;
    const clean = sanitizeOhlcValues(bar.open, bar.high, bar.low, bar.close);
    if (!clean || !isPlausibleCandle(clean, referencePrice)) continue;
    out.push({
      time: toUnixSeconds(ms),
      open: clean.open,
      high: clean.high,
      low: clean.low,
      close: clean.close,
    });
  }
  return out.sort((a, b) => a.time - b.time);
}

export function toCompactCandleTuples(candles: readonly TradingCandle[]): CompactCandleTuple[] {
  return candles.map((bar) => [bar.time, bar.open, bar.high, bar.low, bar.close]);
}

export function fromCompactCandleTuples(tuples: readonly CompactCandleTuple[]): TradingCandle[] {
  const out: TradingCandle[] = [];
  for (const tuple of tuples) {
    if (!Array.isArray(tuple) || tuple.length < 5) continue;
    const [time, open, high, low, close] = tuple;
    if (!Number.isFinite(time) || time <= 0) continue;
    const clean = sanitizeOhlcValues(open, high, low, close);
    if (!clean) continue;
    out.push({
      time: toUnixSeconds(time),
      open: clean.open,
      high: clean.high,
      low: clean.low,
      close: clean.close,
    });
  }
  return out;
}

export function buildMilestoneSnapshot(params: {
  milestone: SnapshotMilestone;
  capturedAt: number;
  baseTimeframe: string;
  timeframe: string;
  autoUpgraded: boolean;
  anchorStartMs: number;
  holdStartMs: number;
  milestonePrice: number;
  realizedRr: number;
  candles: readonly TradingCandle[];
  postBars?: number;
}): SignalMilestoneSnapshot | null {
  const sliced = slicePanoramicWindow(params.candles, params.anchorStartMs, params.capturedAt, {
    isFrozenEnd: true,
    timeframe: params.timeframe,
    preBars: SNAPSHOT_PRE_BARS,
    postBars: params.postBars ?? (params.milestone === "TP1_HIT" ? 2 : SNAPSHOT_POST_BARS),
    maxBars: SNAPSHOT_MAX_AUTO_BARS,
  });

  if (sliced.candles.length === 0) return null;

  return {
    milestone: params.milestone,
    capturedAt: Math.round(toUnixMillis(params.capturedAt)),
    baseTimeframe: normalizeTimeframe(params.baseTimeframe),
    timeframe: normalizeTimeframe(params.timeframe),
    autoUpgraded: params.autoUpgraded,
    holdDurationMs: Math.max(0, Math.round(toUnixMillis(params.capturedAt) - toUnixMillis(params.holdStartMs))),
    milestonePrice: params.milestonePrice,
    realizedRr: params.realizedRr,
    bars: toCompactCandleTuples(sliced.candles),
  };
}

export function mergeSnapshotIntoBundle(
  existing: SignalSnapshotBundle | null,
  capture: SignalMilestoneSnapshot,
): SignalSnapshotBundle {
  const captures: Partial<Record<SnapshotMilestone, SignalMilestoneSnapshot>> = {
    ...(existing?.captures ?? {}),
    [capture.milestone]: capture,
  };

  // Determine the most progressed milestone present in the bundle
  let latestMilestone: SnapshotMilestone = capture.milestone;
  if (captures.TP2_HIT) latestMilestone = "TP2_HIT";
  else if (captures.BE_HIT) latestMilestone = "BE_HIT";
  else if (captures.SL_HIT) latestMilestone = "SL_HIT";
  else if (captures.TP1_HIT) latestMilestone = "TP1_HIT";

  return {
    version: 1,
    latestMilestone,
    updatedAt: Math.max(existing?.updatedAt ?? 0, capture.capturedAt),
    captures,
  };
}

export function parseSnapshotBundle(raw: string | null | undefined): SignalSnapshotBundle | null {
  if (!raw || typeof raw !== "string") return null;
  try {
    const parsed = JSON.parse(raw) as Partial<SignalSnapshotBundle> | null;
    if (!parsed || parsed.version !== 1 || !parsed.captures || typeof parsed.captures !== "object") {
      return null;
    }
    const validCaptures: Partial<Record<SnapshotMilestone, SignalMilestoneSnapshot>> = {};
    for (const key of SNAPSHOT_MILESTONE_ORDER) {
      const cap = parsed.captures[key];
      if (cap && Array.isArray(cap.bars) && cap.bars.length > 0) {
        validCaptures[key] = cap;
      }
    }
    const available = SNAPSHOT_MILESTONE_ORDER.filter((m) => Boolean(validCaptures[m]));
    if (available.length === 0) return null;

    const latestMilestone =
      parsed.latestMilestone && validCaptures[parsed.latestMilestone]
        ? parsed.latestMilestone
        : available[available.length - 1]!;

    return {
      version: 1,
      latestMilestone,
      updatedAt:
        typeof parsed.updatedAt === "number" && Number.isFinite(parsed.updatedAt)
          ? parsed.updatedAt
          : validCaptures[latestMilestone]!.capturedAt,
      captures: validCaptures,
    };
  } catch {
    return null;
  }
}

export function summarizeSnapshotBundle(raw: string | null | undefined): SignalSnapshotSummary | null {
  const bundle = parseSnapshotBundle(raw);
  if (!bundle) return null;
  const latest = bundle.captures[bundle.latestMilestone];
  if (!latest) return null;
  const capturedMilestones = SNAPSHOT_MILESTONE_ORDER.filter((m) => Boolean(bundle.captures[m]));
  return {
    latestMilestone: bundle.latestMilestone,
    capturedMilestones,
    timeframe: latest.timeframe,
    baseTimeframe: latest.baseTimeframe,
    autoUpgraded: latest.autoUpgraded,
    updatedAt: bundle.updatedAt,
    barCount: latest.bars.length,
  };
}
