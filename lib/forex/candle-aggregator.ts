/**
 * In-Memory Realtime Candle Aggregator.
 * Aggregates incoming live ticks or M1 bars into multi-timeframe OHLCV candles
 * (M1, M3, M5, M15, M30, H1, H4, D1, etc.) with exact time bucketing and O(1) lookups.
 */

import { isCandleIntervalMarketClosed } from "./market-schedule";
import { toUnixSeconds } from "./candle";
import type { TradingCandle } from "@/lib/charts/types";

export type { TradingCandle };

export type TimeframeConfig = {
  ms: number;
  seconds: number;
  barsPerDay: number;
  defaultTtlMs: number;
};

export const TIMEFRAME_CONFIG: Record<string, TimeframeConfig> = {
  m1: { ms: 60_000, seconds: 60, barsPerDay: 1440, defaultTtlMs: 15_000 },
  m2: { ms: 120_000, seconds: 120, barsPerDay: 720, defaultTtlMs: 15_000 },
  m3: { ms: 180_000, seconds: 180, barsPerDay: 480, defaultTtlMs: 30_000 },
  m5: { ms: 300_000, seconds: 300, barsPerDay: 288, defaultTtlMs: 120_000 },
  m10: { ms: 600_000, seconds: 600, barsPerDay: 144, defaultTtlMs: 120_000 },
  m15: { ms: 900_000, seconds: 900, barsPerDay: 96, defaultTtlMs: 120_000 },
  m30: { ms: 1_800_000, seconds: 1800, barsPerDay: 48, defaultTtlMs: 120_000 },
  m45: { ms: 2_700_000, seconds: 2700, barsPerDay: 32, defaultTtlMs: 120_000 },
  h1: { ms: 3_600_000, seconds: 3600, barsPerDay: 24, defaultTtlMs: 180_000 },
  h2: { ms: 7_200_000, seconds: 7200, barsPerDay: 12, defaultTtlMs: 180_000 },
  h3: { ms: 10_800_000, seconds: 10800, barsPerDay: 8, defaultTtlMs: 180_000 },
  h4: { ms: 14_400_000, seconds: 14400, barsPerDay: 6, defaultTtlMs: 180_000 },
  h8: { ms: 28_800_000, seconds: 28800, barsPerDay: 3, defaultTtlMs: 180_000 },
  h12: { ms: 43_200_000, seconds: 43200, barsPerDay: 2, defaultTtlMs: 180_000 },
  d1: { ms: 86_400_000, seconds: 86400, barsPerDay: 1, defaultTtlMs: 300_000 },
  w1: { ms: 604_800_000, seconds: 604800, barsPerDay: 1 / 7, defaultTtlMs: 300_000 },
  mn: { ms: 2_592_000_000, seconds: 2592000, barsPerDay: 1 / 30, defaultTtlMs: 300_000 },
};

export const TIMEFRAME_MS: Record<string, number> = Object.fromEntries(
  Object.entries(TIMEFRAME_CONFIG).map(([k, v]) => [k, v.ms]),
);

export const TIMEFRAME_SECONDS: Record<string, number> = Object.fromEntries(
  Object.entries(TIMEFRAME_CONFIG).map(([k, v]) => [k, v.seconds]),
);

export type CandleSource = "mt5" | "gate" | "gate-ws" | "gate-tradfi-ws";

export type LiveCandle = {
  symbol: string;
  timeframe: string;
  time: number; // Unix seconds (UTC timestamp for chart engine)
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  isClosed: boolean;
  timestamp: number; // Unix ms when this candle was last updated
  source: CandleSource;
};

export type LiveTick = {
  symbol: string;
  price: number;
  volume?: number;
  timestamp?: number;
  source?: CandleSource;
};

export type M1Bar = {
  time: number; // Unix seconds
  open: number;
  high: number;
  low: number;
  close: number;
  volume?: number;
  source?: CandleSource;
  isClosed?: boolean;
};

export type AggregateResult = {
  current: LiveCandle;
  closed?: LiveCandle;
};

/**
 * Normalizes timeframes such as "1m", "5m", "1h", "M1", "M5", "H1" to canonical "m1", "m5", "h1", etc.
 */
export function normalizeTimeframe(tf: string): string {
  const clean = tf.trim().toLowerCase();
  // Handle inverted formats: 1m -> m1, 5m -> m5, 1h -> h1, 1d -> d1, 1w -> w1
  const invertedMatch = clean.match(/^(\d+)([mhdw])$/);
  if (invertedMatch) {
    const [, num, unit] = invertedMatch;
    return `${unit}${num}`;
  }
  return clean;
}

/**
 * Returns bucket time in unix milliseconds and unix seconds for a given timestamp and timeframe.
 */
export function getBucketTimes(timestampMs: number, timeframe: string): { bucketMs: number; bucketSec: number } {
  const canonTf = normalizeTimeframe(timeframe);
  const tfMs = TIMEFRAME_MS[canonTf] ?? 60_000;

  let bucketMs: number;
  if (canonTf === "h4") {
    const sessionOffsetMs = 21 * 3600_000;
    bucketMs = Math.floor((timestampMs - sessionOffsetMs) / 14_400_000) * 14_400_000 + sessionOffsetMs;
  } else if (canonTf === "d1") {
    const sessionOffsetMs = 21 * 3600_000;
    bucketMs = Math.floor((timestampMs - sessionOffsetMs) / 86_400_000) * 86_400_000 + sessionOffsetMs;
  } else {
    bucketMs = Math.floor(timestampMs / tfMs) * tfMs;
  }

  const bucketSec = Math.floor(bucketMs / 1000);
  return { bucketMs, bucketSec };
}

/**
 * Pure calculation function: processes a tick against an existing candle.
 */
export function aggregateTick(
  currentCandle: LiveCandle | null,
  tick: LiveTick,
  timeframe: string
): AggregateResult {
  const canonTf = normalizeTimeframe(timeframe);
  const tickTimeMs = tick.timestamp && Number.isFinite(tick.timestamp) ? tick.timestamp : Date.now();
  const { bucketSec } = getBucketTimes(tickTimeMs, canonTf);
  const tickVol = tick.volume ?? 1;
  const source: CandleSource = tick.source ?? "gate";

  if (!currentCandle) {
    const newCandle: LiveCandle = {
      symbol: tick.symbol,
      timeframe: canonTf,
      time: bucketSec,
      open: tick.price,
      high: tick.price,
      low: tick.price,
      close: tick.price,
      volume: tickVol,
      isClosed: false,
      timestamp: tickTimeMs,
      source,
    };
    return { current: newCandle };
  }

  // Same candle bucket
  if (bucketSec === currentCandle.time) {
    const updated: LiveCandle = {
      ...currentCandle,
      high: Math.max(currentCandle.high, tick.price),
      low: Math.min(currentCandle.low, tick.price),
      close: tick.price,
      volume: currentCandle.volume + tickVol,
      isClosed: false,
      timestamp: tickTimeMs,
      source,
    };
    return { current: updated };
  }

  // Crossed into a new time bucket
  if (bucketSec > currentCandle.time) {
    const closed: LiveCandle = {
      ...currentCandle,
      isClosed: true,
    };

    const newCandle: LiveCandle = {
      symbol: tick.symbol,
      timeframe: canonTf,
      time: bucketSec,
      open: tick.price,
      high: tick.price,
      low: tick.price,
      close: tick.price,
      volume: tickVol,
      isClosed: false,
      timestamp: tickTimeMs,
      source,
    };

    return { current: newCandle, closed };
  }

  // Late tick for older candle: update bounds if needed, do not shift current forward
  return {
    current: {
      ...currentCandle,
      high: Math.max(currentCandle.high, tick.price),
      low: Math.min(currentCandle.low, tick.price),
      close: tick.price,
      source,
    },
  };
}

/**
 * Pure calculation function: aggregates an M1 bar into the current candle.
 */
export function aggregateM1Bar(
  currentCandle: LiveCandle | null,
  symbol: string,
  bar: M1Bar,
  timeframe: string
): AggregateResult {
  const canonTf = normalizeTimeframe(timeframe);
  const barTimeMs = bar.time * 1000;
  const { bucketSec } = getBucketTimes(barTimeMs, canonTf);
  const source: CandleSource = bar.source ?? "mt5";
  const barVol = bar.volume ?? 0;

  if (!currentCandle) {
    const newCandle: LiveCandle = {
      symbol,
      timeframe: canonTf,
      time: bucketSec,
      open: bar.open,
      high: bar.high,
      low: bar.low,
      close: bar.close,
      volume: barVol,
      isClosed: canonTf === "m1" ? (bar.isClosed ?? false) : false,
      timestamp: Date.now(),
      source,
    };
    return { current: newCandle };
  }

  if (bucketSec === currentCandle.time) {
    const updated: LiveCandle = {
      ...currentCandle,
      high: Math.max(currentCandle.high, bar.high),
      low: Math.min(currentCandle.low, bar.low),
      close: bar.close,
      volume: Math.max(currentCandle.volume, barVol),
      isClosed: canonTf === "m1" ? (bar.isClosed ?? false) : false,
      timestamp: Date.now(),
      source,
    };
    return { current: updated };
  }

  if (bucketSec > currentCandle.time) {
    const closed: LiveCandle = {
      ...currentCandle,
      isClosed: true,
    };

    const newCandle: LiveCandle = {
      symbol,
      timeframe: canonTf,
      time: bucketSec,
      open: bar.open,
      high: bar.high,
      low: bar.low,
      close: bar.close,
      volume: barVol,
      isClosed: canonTf === "m1" ? (bar.isClosed ?? false) : false,
      timestamp: Date.now(),
      source,
    };

    return { current: newCandle, closed };
  }

  return { current: currentCandle };
}

/**
 * Stateful in-memory manager for real-time aggregated candles across multiple symbols and timeframes.
 */
export class LiveCandleAggregator {
  // key format: `${symbol}:${timeframe}`
  private candles = new Map<string, LiveCandle>();

  private makeKey(symbol: string, timeframe: string): string {
    return `${symbol.trim().toUpperCase()}:${normalizeTimeframe(timeframe)}`;
  }

  public getCandle(symbol: string, timeframe: string): LiveCandle | null {
    return this.candles.get(this.makeKey(symbol, timeframe)) ?? null;
  }

  public setCandle(candle: LiveCandle): void {
    const key = this.makeKey(candle.symbol, candle.timeframe);
    this.candles.set(key, candle);
  }

  public seedFromHistory(
    symbol: string,
    timeframe: string,
    lastBar: {
      time: number;
      open: number;
      high: number;
      low: number;
      close: number;
      volume?: number;
      source?: CandleSource;
    }
  ): LiveCandle {
    const canonTf = normalizeTimeframe(timeframe);
    const key = this.makeKey(symbol, canonTf);
    const candle: LiveCandle = {
      symbol: symbol.trim().toUpperCase(),
      timeframe: canonTf,
      time: lastBar.time,
      open: lastBar.open,
      high: lastBar.high,
      low: lastBar.low,
      close: lastBar.close,
      volume: lastBar.volume ?? 0,
      isClosed: false,
      timestamp: Date.now(),
      source: lastBar.source ?? "gate",
    };
    this.candles.set(key, candle);
    return candle;
  }

  public processTick(
    symbol: string,
    timeframe: string,
    tick: { price: number; volume?: number; timestamp?: number; source?: CandleSource }
  ): AggregateResult {
    const key = this.makeKey(symbol, timeframe);
    const current = this.candles.get(key) ?? null;
    const result = aggregateTick(
      current,
      {
        symbol: symbol.trim().toUpperCase(),
        price: tick.price,
        volume: tick.volume,
        timestamp: tick.timestamp,
        source: tick.source,
      },
      timeframe
    );
    this.candles.set(key, result.current);
    return result;
  }

  public processM1Bar(
    symbol: string,
    timeframe: string,
    bar: M1Bar
  ): AggregateResult {
    const key = this.makeKey(symbol, timeframe);
    const current = this.candles.get(key) ?? null;
    const result = aggregateM1Bar(current, symbol.trim().toUpperCase(), bar, timeframe);
    this.candles.set(key, result.current);
    return result;
  }

  public clear(symbol?: string): void {
    if (!symbol) {
      this.candles.clear();
      return;
    }
    const prefix = `${symbol.trim().toUpperCase()}:`;
    for (const key of this.candles.keys()) {
      if (key.startsWith(prefix)) {
        this.candles.delete(key);
      }
    }
  }
}

/**
 * Merges a live candle update into baseCandles and bridges any missing time steps
 * with synthetic flat candles (dojis inheriting previous close) so charts render seamlessly without gaps.
 */
export function fillCandleGaps(
  baseCandles: TradingCandle[],
  liveCandle: LiveCandle | null,
  timeframe: string,
): TradingCandle[] {
  if (!baseCandles || baseCandles.length === 0) {
    if (!liveCandle) return [];
    const liveTimeSec = toUnixSeconds(liveCandle.time);
    const canonTf = normalizeTimeframe(timeframe);
    const stepMs = TIMEFRAME_MS[canonTf] ?? 60_000;
    if (liveCandle.symbol && isCandleIntervalMarketClosed(liveCandle.symbol, liveTimeSec * 1000, stepMs)) {
      return [];
    }
    return [
      {
        time: liveTimeSec,
        open: liveCandle.open,
        high: liveCandle.high,
        low: liveCandle.low,
        close: liveCandle.close,
        volume: liveCandle.volume,
      },
    ];
  }

  if (!liveCandle) {
    return baseCandles;
  }

  const lastIdx = baseCandles.length - 1;
  const lastBar = baseCandles[lastIdx]!;

  const lastTimeSec = toUnixSeconds(lastBar.time);
  const liveTimeSec = toUnixSeconds(liveCandle.time);
  const canonTf = normalizeTimeframe(timeframe);
  const stepMs = TIMEFRAME_MS[canonTf] ?? 60_000;
  const stepSec = Math.max(1, Math.floor(stepMs / 1000));

  // If live candle falls entirely in market closed hours (weekend, holiday, maintenance break),
  // halt appending or synthesizing any candles into closed time
  if (liveCandle.symbol && isCandleIntervalMarketClosed(liveCandle.symbol, liveTimeSec * 1000, stepMs)) {
    return baseCandles;
  }
  const minThresholdSec = Math.floor(stepSec * 0.70);
  // Same candle bucket or tick within current candle (or misaligned feed offset within threshold): overlay live price and bounds
  if (
    liveTimeSec === lastTimeSec ||
    (liveTimeSec <= lastTimeSec && lastTimeSec - liveTimeSec < stepSec) ||
    (liveTimeSec > lastTimeSec && liveTimeSec - lastTimeSec < minThresholdSec)
  ) {
    const updatedLast: TradingCandle = {
      ...lastBar,
      time: lastBar.time,
      open: lastBar.open,
      high: Math.max(lastBar.high, liveCandle.high, liveCandle.close),
      low: Math.min(lastBar.low, liveCandle.low, liveCandle.close),
      close: liveCandle.close,
      volume: (lastBar.volume ?? 0) + (liveCandle.volume ?? 0),
    };
    const copy = baseCandles.slice();
    copy[lastIdx] = updatedLast;
    return copy;
  }

  if (liveTimeSec > lastTimeSec) {
    const copy = [...baseCandles];
    const gapBars = Math.floor((liveTimeSec - lastTimeSec) / stepSec);
    // Fill gaps only for minor intervals (1 to 3 missed bars in an active session).
    // For larger gaps (> 3 bars, e.g. market weekend or session boundary),
    // do NOT synthesize flat dojis; append live bar directly as standard institutional practice.
    if (gapBars > 1 && gapBars <= 3) {
      let currTime = lastTimeSec + stepSec;
      while (currTime < liveTimeSec) {
        if (liveCandle.symbol && isCandleIntervalMarketClosed(liveCandle.symbol, currTime * 1000, stepMs)) {
          currTime += stepSec;
          continue;
        }
        copy.push({
          time: currTime,
          open: lastBar.close,
          high: lastBar.close,
          low: lastBar.close,
          close: lastBar.close,
          volume: 0,
        });
        currTime += stepSec;
      }
    }

    copy.push({
      time: liveTimeSec,
      open: liveCandle.open,
      high: liveCandle.high,
      low: liveCandle.low,
      close: liveCandle.close,
      volume: liveCandle.volume,
    });
    return copy;
  }

  // Out-of-order or stale candle older than previous closed candle
  return baseCandles;
}
