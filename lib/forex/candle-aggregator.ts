/**
 * In-Memory Realtime Candle Aggregator.
 * Aggregates incoming live ticks or M1 bars into multi-timeframe OHLCV candles
 * (M1, M3, M5, M15, M30, H1, H4, D1, etc.) with exact time bucketing and O(1) lookups.
 */

import { isCandleIntervalMarketClosed, isSymbolMarketClosed } from "./market-schedule";
import { sanitizeOhlcValues, toUnixMillis, toUnixSeconds } from "./candle";
import { isCryptoSymbol } from "./instruments";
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

const nyRolloverFmt = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/New_York",
  timeZoneName: "shortOffset",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const rolloverHourByDayCache = new Map<number, number>();

/**
 * Returns the UTC hour for 17:00 America/New_York on the UTC calendar day of `timestampMs`
 * (21 during EDT summer, 22 during EST winter). Cached per UTC day for O(1) hot-path lookups.
 */
export function getNyRolloverUtcHour(timestampMs: number): number {
  const dayKey = Math.floor(timestampMs / 86_400_000);
  const cached = rolloverHourByDayCache.get(dayKey);
  if (cached !== undefined) return cached;

  const probeMs = dayKey * 86_400_000 + 18 * 3_600_000;
  const parts = nyRolloverFmt.formatToParts(new Date(probeMs));
  const tzName = parts.find((p) => p.type === "timeZoneName")?.value ?? "GMT-5";
  const match = tzName.match(/GMT([+-]\d+)/);
  const offsetHours = match ? parseInt(match[1]!, 10) : -5;
  const rolloverUtcHour = 17 - offsetHours;

  if (rolloverHourByDayCache.size > 4096) {
    rolloverHourByDayCache.clear();
  }
  rolloverHourByDayCache.set(dayKey, rolloverUtcHour);
  return rolloverUtcHour;
}

/**
 * Returns the UTC ms of the 17:00 New York trading-day start containing `timestampMs`.
 */
export function getTradFiSessionStartMs(timestampMs: number): number {
  const dayStartUtcMs = Math.floor(timestampMs / 86_400_000) * 86_400_000;
  const todayRolloverMs = dayStartUtcMs + getNyRolloverUtcHour(dayStartUtcMs) * 3_600_000;
  if (timestampMs >= todayRolloverMs) {
    return todayRolloverMs;
  }
  const prevDayStartMs = dayStartUtcMs - 86_400_000;
  return prevDayStartMs + getNyRolloverUtcHour(prevDayStartMs) * 3_600_000;
}

/**
 * Checks whether a bar timestamp aligns with the canonical session boundary for H4 or D1.
 * - Crypto: UTC 00:00 anchor (H4: hour % 4 === 0, D1: hour === 0)
 * - TradFi: NY 17:00 rollover (21:00 UTC in EDT, 22:00 UTC in EST)
 */
export function isCanonicalSessionBar(
  timestampMs: number,
  timeframe: string,
  symbol?: string,
): boolean {
  const canonTf = normalizeTimeframe(timeframe);
  const utcHour = new Date(timestampMs).getUTCHours();
  const isCrypto = symbol ? isCryptoSymbol(symbol) : false;

  if (canonTf === "h4") {
    if (isCrypto) return utcHour % 4 === 0;
    const rolloverHour = getNyRolloverUtcHour(timestampMs);
    return (utcHour - rolloverHour + 24) % 4 === 0;
  }
  if (canonTf === "d1") {
    if (isCrypto) return utcHour === 0;
    return utcHour === getNyRolloverUtcHour(timestampMs);
  }
  return true;
}

const SESSION_ALIGNED_TFS = new Set(["h2", "h3", "h4", "h8", "h12", "d1"]);

/**
 * Returns bucket time in unix milliseconds and unix seconds for a given timestamp and timeframe.
 * When `symbol` is provided:
 * - Crypto aligns to 00:00 UTC.
 * - TradFi aligns multi-hour/daily bars (h2..d1) to 17:00 America/New_York (DST-aware).
 */
export function getBucketTimes(
  timestampMs: number,
  timeframe: string,
  symbol?: string,
): { bucketMs: number; bucketSec: number } {
  const canonTf = normalizeTimeframe(timeframe);
  const tfMs = TIMEFRAME_MS[canonTf] ?? 60_000;

  let bucketMs: number;
  if (SESSION_ALIGNED_TFS.has(canonTf)) {
    if (symbol) {
      if (isCryptoSymbol(symbol)) {
        bucketMs = Math.floor(timestampMs / tfMs) * tfMs;
      } else {
        const sessionStartMs = getTradFiSessionStartMs(timestampMs);
        bucketMs =
          canonTf === "d1"
            ? sessionStartMs
            : sessionStartMs + Math.floor((timestampMs - sessionStartMs) / tfMs) * tfMs;
      }
    } else if (canonTf === "h4" || canonTf === "d1") {
      // Legacy fallback when symbol is omitted (preserves 21:00 UTC test expectations)
      const sessionOffsetMs = 21 * 3600_000;
      bucketMs = Math.floor((timestampMs - sessionOffsetMs) / tfMs) * tfMs + sessionOffsetMs;
    } else {
      bucketMs = Math.floor(timestampMs / tfMs) * tfMs;
    }
  } else {
    bucketMs = Math.floor(timestampMs / tfMs) * tfMs;
  }

  const bucketSec = Math.floor(bucketMs / 1000);
  return { bucketMs, bucketSec };
}

/**
 * Anchors a consecutive open-market candle's open price to the prior bar's close
 * (clamping high/low to include the anchored open) so opening slippage/spread jumps
 * do not detach the new candle body. Preserves real gaps across market closures or >1.5 bars.
 */
export function anchorConsecutiveOpen(
  prevTimeSec: number,
  prevClose: number,
  nextTimeSec: number,
  stepSec: number,
  ohlc: { open: number; high: number; low: number; close: number },
  symbol?: string,
): { open: number; high: number; low: number; close: number } {
  if (
    !Number.isFinite(prevClose) ||
    prevClose <= 0 ||
    nextTimeSec <= prevTimeSec ||
    nextTimeSec - prevTimeSec > stepSec * 1.5 ||
    ohlc.open === prevClose
  ) {
    return ohlc;
  }
  if (symbol && isSymbolMarketClosed(symbol, nextTimeSec * 1000).isClosed) {
    return ohlc;
  }
  return {
    open: prevClose,
    high: Math.max(prevClose, ohlc.high, ohlc.close),
    low: Math.min(prevClose, ohlc.low, ohlc.close),
    close: ohlc.close,
  };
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
  const { bucketSec } = getBucketTimes(tickTimeMs, canonTf, tick.symbol);
  const tickVol = tick.volume ?? 1;
  const source: CandleSource = tick.source ?? "gate";

  if (!Number.isFinite(tick.price) || tick.price <= 0) {
    if (currentCandle) return { current: currentCandle };
    return {
      current: {
        symbol: tick.symbol,
        timeframe: canonTf,
        time: bucketSec,
        open: 0,
        high: 0,
        low: 0,
        close: 0,
        volume: 0,
        isClosed: false,
        timestamp: tickTimeMs,
        source,
      },
    };
  }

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

    const tfSec = TIMEFRAME_SECONDS[canonTf] ?? 60;
    const anchored = anchorConsecutiveOpen(
      currentCandle.time,
      currentCandle.close,
      bucketSec,
      tfSec,
      { open: tick.price, high: tick.price, low: tick.price, close: tick.price },
      tick.symbol,
    );

    const newCandle: LiveCandle = {
      symbol: tick.symbol,
      timeframe: canonTf,
      time: bucketSec,
      open: anchored.open,
      high: anchored.high,
      low: anchored.low,
      close: anchored.close,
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
  const barTimeMs = toUnixMillis(bar.time);
  const { bucketSec } = getBucketTimes(barTimeMs, canonTf, symbol);
  const source: CandleSource = bar.source ?? "mt5";
  const barVol = Number.isFinite(bar.volume) ? (bar.volume ?? 0) : 0;
  const clean = sanitizeOhlcValues(bar.open, bar.high, bar.low, bar.close);

  if (!clean) {
    if (currentCandle) return { current: currentCandle };
    return {
      current: {
        symbol,
        timeframe: canonTf,
        time: bucketSec,
        open: 0,
        high: 0,
        low: 0,
        close: 0,
        volume: 0,
        isClosed: false,
        timestamp: Date.now(),
        source,
      },
    };
  }

  if (!currentCandle) {
    const newCandle: LiveCandle = {
      symbol,
      timeframe: canonTf,
      time: bucketSec,
      open: clean.open,
      high: clean.high,
      low: clean.low,
      close: clean.close,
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
      high: Math.max(currentCandle.high, clean.high),
      low: Math.min(currentCandle.low, clean.low),
      close: clean.close,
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

    const tfSec = TIMEFRAME_SECONDS[canonTf] ?? 60;
    const anchored = anchorConsecutiveOpen(
      currentCandle.time,
      currentCandle.close,
      bucketSec,
      tfSec,
      clean,
      symbol,
    );

    const newCandle: LiveCandle = {
      symbol,
      timeframe: canonTf,
      time: bucketSec,
      open: anchored.open,
      high: anchored.high,
      low: anchored.low,
      close: anchored.close,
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
    if (result.current.close > 0) {
      this.candles.set(key, result.current);
    }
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
    if (result.current.close > 0) {
      this.candles.set(key, result.current);
    }
    return result;
  }

  public clearTimeframe(symbol: string, timeframe: string): void {
    this.candles.delete(this.makeKey(symbol, timeframe));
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
  const cleanLive = liveCandle
    ? sanitizeOhlcValues(liveCandle.open, liveCandle.high, liveCandle.low, liveCandle.close)
    : null;

  if (!baseCandles || baseCandles.length === 0) {
    if (!liveCandle || !cleanLive) return [];
    const liveTimeSec = toUnixSeconds(liveCandle.time);
    const canonTf = normalizeTimeframe(timeframe);
    const stepMs = TIMEFRAME_MS[canonTf] ?? 60_000;
    if (liveCandle.symbol && isCandleIntervalMarketClosed(liveCandle.symbol, liveTimeSec * 1000, stepMs)) {
      return [];
    }
    return [
      {
        time: liveTimeSec,
        open: cleanLive.open,
        high: cleanLive.high,
        low: cleanLive.low,
        close: cleanLive.close,
        volume: liveCandle.volume,
      },
    ];
  }

  if (!liveCandle || !cleanLive) {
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
      high: Math.max(lastBar.high, cleanLive.high, cleanLive.close),
      low: Math.min(lastBar.low, cleanLive.low, cleanLive.close),
      close: cleanLive.close,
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

    const priorBar = copy[copy.length - 1]!;
    const anchored = anchorConsecutiveOpen(
      toUnixSeconds(priorBar.time),
      priorBar.close,
      liveTimeSec,
      stepSec,
      cleanLive,
      liveCandle.symbol,
    );

    copy.push({
      time: liveTimeSec,
      open: anchored.open,
      high: anchored.high,
      low: anchored.low,
      close: anchored.close,
      volume: liveCandle.volume,
    });
    return copy;
  }

  // Out-of-order or stale candle older than previous closed candle
  return baseCandles;
}
