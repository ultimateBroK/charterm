import {
  analyzeBars,
  formatPrice,
  type OhlcBar,
} from "./analyze";
import { sanitizeOhlcValues } from "./candle";
import {
  getBucketTimes,
  isCanonicalSessionBar,
  normalizeTimeframe,
  TIMEFRAME_MS,
} from "./candle-aggregator";
import type { ForexDataSource } from "./data-source";
import { FOREX_PAIRS, type ForexSymbol } from "./instruments";
import type { ForexSeriesResult, ForexTimeframe } from "./series-types";
/**
 * Shared OHLC → ForexSeriesResult packaging (chart sample + fullBars + analysis).
 */
export function buildSeriesResultFromBars(options: {
  symbol: ForexSymbol;
  instrument: string;
  timeframe: ForexTimeframe;
  fromIso: string;
  toIso: string;
  bars: OhlcBar[];
  maxChartBars: number;
  source: ForexDataSource;
  cached?: boolean;
}): ForexSeriesResult | { error: string } {
  const {
    symbol,
    instrument,
    timeframe,
    fromIso,
    toIso,
    bars,
    maxChartBars,
    source,
    cached = false,
  } = options;

  if (bars.length === 0) {
    return { error: `Dữ liệu ${symbol} rỗng sau khi chuẩn hoá OHLC.` };
  }

  const canonTf = normalizeTimeframe(timeframe);
  const expectedPeriodMs = TIMEFRAME_MS[canonTf] ?? 60_000;
  const minStepMs = expectedPeriodMs * 0.70;

  const sanitizedBars: OhlcBar[] = [];
  for (const b of bars) {
    if (sanitizedBars.length === 0) {
      sanitizedBars.push(b);
      continue;
    }
    const prev = sanitizedBars[sanitizedBars.length - 1]!;
    if (b.timestamp - prev.timestamp >= minStepMs) {
      sanitizedBars.push(b);
    } else {
      let keepCurrent = false;
      if (canonTf === "h4" || canonTf === "d1") {
        const prevCanonical = isCanonicalSessionBar(prev.timestamp, canonTf, symbol);
        const currCanonical = isCanonicalSessionBar(b.timestamp, canonTf, symbol);
        if (!prevCanonical && currCanonical) keepCurrent = true;
        else if (prevCanonical && !currCanonical) keepCurrent = false;
        else keepCurrent = (b.volume ?? 0) > (prev.volume ?? 0);
      } else {
        keepCurrent = (b.volume ?? 0) > (prev.volume ?? 0);
      }
      if (keepCurrent) {
        sanitizedBars[sanitizedBars.length - 1] = b;
      }
    }
  }

  if (sanitizedBars.length === 0) {
    return { error: `Dữ liệu ${symbol} rỗng sau khi chuẩn hoá OHLC.` };
  }

  const analysisFull = analyzeBars(sanitizedBars);
  if (!analysisFull) {
    return { error: `Không phân tích được ${symbol}.` };
  }

  const sampled =
    sanitizedBars.length <= maxChartBars
      ? sanitizedBars
      : sanitizedBars.slice(sanitizedBars.length - maxChartBars);

  const decimals = FOREX_PAIRS[symbol].decimals;
  const roundBar = (b: OhlcBar): OhlcBar => ({
    ...b,
    open: formatPrice(b.open, decimals),
    high: formatPrice(b.high, decimals),
    low: formatPrice(b.low, decimals),
    close: formatPrice(b.close, decimals),
  });

  return {
    symbol,
    label: FOREX_PAIRS[symbol].label,
    instrument,
    timeframe,
    from: fromIso,
    to: toIso,
    bars: sampled.map(roundBar),
    fullBars: sanitizedBars.map(roundBar),
    analysisBars: sanitizedBars.length,
    source,
    analysis: {
      ...analysisFull,
      last: formatPrice(analysisFull.last, decimals),
      open: formatPrice(analysisFull.open, decimals),
      high: formatPrice(analysisFull.high, decimals),
      low: formatPrice(analysisFull.low, decimals),
      change: formatPrice(analysisFull.change, decimals),
      changePct: formatPrice(analysisFull.changePct, 3),
      range: formatPrice(analysisFull.range, decimals),
      rangePct: formatPrice(analysisFull.rangePct, 3),
      volatilityPct: formatPrice(analysisFull.volatilityPct, 3),
    },
    cached,
  };
}

const PERIOD_MS_TO_TF: Record<number, string> = {
  7_200_000: "h2",
  10_800_000: "h3",
  14_400_000: "h4",
  28_800_000: "h8",
  43_200_000: "h12",
  86_400_000: "d1",
};

/** Aggregate lower-TF bars into higher TF (e.g. 1m → 5m, 1h → 2h, 4h → 8h). */
export function aggregateOhlcBars(
  bars: OhlcBar[],
  periodMs: number,
  symbol?: string,
): OhlcBar[] {
  if (bars.length === 0 || periodMs <= 0) return [];
  const sorted = [...bars].sort((a, b) => a.timestamp - b.timestamp);
  const groups = new Map<number, OhlcBar[]>();
  const sessionTf = symbol ? PERIOD_MS_TO_TF[periodMs] : undefined;

  for (const bar of sorted) {
    const clean = sanitizeOhlcValues(bar.open, bar.high, bar.low, bar.close);
    if (!clean) continue;
    const bucket = sessionTf
      ? getBucketTimes(bar.timestamp, sessionTf, symbol).bucketMs
      : Math.floor(bar.timestamp / periodMs) * periodMs;
    const normalizedBar: OhlcBar = {
      ...bar,
      open: clean.open,
      high: clean.high,
      low: clean.low,
      close: clean.close,
    };
    const list = groups.get(bucket);
    if (list) list.push(normalizedBar);
    else groups.set(bucket, [normalizedBar]);
  }

  const out: OhlcBar[] = [];
  for (const [bucket, group] of [...groups.entries()].sort(
    (a, b) => a[0] - b[0],
  )) {
    if (group.length === 0) continue;
    const first = group[0]!;
    const last = group[group.length - 1]!;
    let high = first.high;
    let low = first.low;
    let volume = 0;
    let hasVol = false;
    for (const g of group) {
      if (g.high > high) high = g.high;
      if (g.low < low) low = g.low;
      if (typeof g.volume === "number") {
        volume += g.volume;
        hasVol = true;
      }
    }
    out.push({
      timestamp: bucket,
      open: first.open,
      high,
      low,
      close: last.close,
      volume: hasVol ? volume : undefined,
    });
  }
  return out;
}

/**
 * Merge fine-grained (M5) bars into a higher timeframe series (H1, H4, D1, etc.)
 * to ensure that unclosed/in-progress candles contain up-to-the-minute prices.
 */
export function mergeM5IntoSeries(
  mainBars: OhlcBar[],
  m5Bars: OhlcBar[],
  periodMs: number,
): OhlcBar[] {
  if (!m5Bars || m5Bars.length === 0) return mainBars;
  if (periodMs <= 5 * 60 * 1000) return mainBars;

  const barMap = new Map<number, OhlcBar>();
  for (const b of mainBars) {
    const bucketTs = Math.floor(b.timestamp / periodMs) * periodMs;
    barMap.set(bucketTs, { ...b, timestamp: bucketTs });
  }

  for (const m of m5Bars) {
    const bucketTs = Math.floor(m.timestamp / periodMs) * periodMs;
    const existing = barMap.get(bucketTs);
    if (!existing) {
      barMap.set(bucketTs, {
        timestamp: bucketTs,
        open: m.open,
        high: m.high,
        low: m.low,
        close: m.close,
        volume: m.volume,
      });
    } else {
      existing.high = Math.max(existing.high, m.high);
      existing.low = Math.min(existing.low, m.low);
      existing.close = m.close;
      if (m.volume != null) {
        existing.volume = (existing.volume || 0) + m.volume;
      }
    }
  }

  return Array.from(barMap.values()).sort((a, b) => a.timestamp - b.timestamp);
}
