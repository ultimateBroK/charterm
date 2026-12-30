import { sanitizeOhlcValues } from "./candle";

type Prices = { open: number; high: number; low: number; close: number; volume?: number };
type Bucket = Prices & { timestamp: number };

interface ResampleOptions<T> {
  /** Both callbacks use the caller's unit, either seconds or milliseconds. */
  time: (bar: T) => number;
  bucketStart: (time: number) => number;
  missingVolume: "zero" | "preserve";
  sanitize?: boolean;
}

/** Fold one source into chronological OHLCV buckets without mutating the input. */
export function resampleBars<T extends Prices>(bars: readonly T[], options: ResampleOptions<T>): Bucket[] {
  const { time, bucketStart, missingVolume, sanitize } = options;
  const out: Bucket[] = [];
  let previous = -Infinity;
  let current: Bucket | undefined;
  for (const bar of bars) {
    const t = time(bar);
    if (!Number.isFinite(t)) continue;
    if (t < previous) {
      // Already ordered streams avoid both a copy and a sort.
      const sorted = bars.filter(b => Number.isFinite(time(b))).sort((a, b) => time(a) - time(b));
      return resampleBars(sorted, options);
    }
    previous = t;
    const prices = sanitize ? sanitizeOhlcValues(bar.open, bar.high, bar.low, bar.close) : bar;
    if (!prices) continue;
    const timestamp = bucketStart(t);
    const volume = typeof bar.volume === "number" ? bar.volume : undefined;
    if (current?.timestamp !== timestamp) {
      current = {
        timestamp, open: prices.open, high: prices.high, low: prices.low, close: prices.close,
        volume: volume ?? (missingVolume === "zero" ? 0 : undefined),
      };
      out.push(current);
    } else {
      current.high = Math.max(current.high, prices.high);
      current.low = Math.min(current.low, prices.low);
      current.close = prices.close;
      if (volume !== undefined) current.volume = (current.volume ?? 0) + volume;
    }
  }
  return out;
}
