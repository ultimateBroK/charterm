import type { OhlcBar } from "../analyze";

export type PivotFibResult = {
  method: "fibonacci";
  pivot: number;
  r1: number;
  r2: number;
  r3: number;
  s1: number;
  s2: number;
  s3: number;
  basis: {
    high: number;
    low: number;
    close: number;
    period: "prior_day" | "prior_week" | "lookback";
  };
};

function dayKey(ts: number): string {
  return new Date(ts).toISOString().slice(0, 10);
}

function weekKey(ts: number): string {
  const d = new Date(ts);
  // ISO-ish week: year + week number via Thursday rule simplified
  const tmp = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  const day = tmp.getUTCDay() || 7;
  tmp.setUTCDate(tmp.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(tmp.getUTCFullYear(), 0, 1));
  const week = Math.ceil(((tmp.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${tmp.getUTCFullYear()}-W${String(week).padStart(2, "0")}`;
}

type Bucket = { high: number; low: number; close: number; lastTs: number };

function bucketBars(
  bars: OhlcBar[],
  keyFn: (ts: number) => string,
): Map<string, Bucket> {
  const map = new Map<string, Bucket>();
  for (const b of bars) {
    const k = keyFn(b.timestamp);
    const prev = map.get(k);
    if (!prev) {
      map.set(k, {
        high: b.high,
        low: b.low,
        close: b.close,
        lastTs: b.timestamp,
      });
    } else {
      prev.high = Math.max(prev.high, b.high);
      prev.low = Math.min(prev.low, b.low);
      if (b.timestamp >= prev.lastTs) {
        prev.close = b.close;
        prev.lastTs = b.timestamp;
      }
    }
  }
  return map;
}

function fibFromHlc(
  high: number,
  low: number,
  close: number,
  period: PivotFibResult["basis"]["period"],
  decimals: number,
): PivotFibResult {
  const range = high - low;
  const p = (high + low + close) / 3;
  const round = (n: number) => Number(n.toFixed(decimals));
  return {
    method: "fibonacci",
    pivot: round(p),
    r1: round(p + 0.382 * range),
    r2: round(p + 0.618 * range),
    r3: round(p + 1.0 * range),
    s1: round(p - 0.382 * range),
    s2: round(p - 0.618 * range),
    s3: round(p - 1.0 * range),
    basis: {
      high: round(high),
      low: round(low),
      close: round(close),
      period,
    },
  };
}

/**
 * Fibonacci pivot from prior completed day/week (UTC buckets), else full lookback HLC.
 */
export function computePivotFib(
  bars: OhlcBar[],
  options?: {
    period?: "prior_day" | "prior_week";
    decimals?: number;
  },
): PivotFibResult | null {
  if (bars.length === 0) return null;
  const decimals = options?.decimals ?? 5;
  const period = options?.period ?? "prior_day";
  const keyFn = period === "prior_week" ? weekKey : dayKey;
  const buckets = bucketBars(bars, keyFn);
  const keys = [...buckets.keys()].sort();
  if (keys.length >= 2) {
    // Prior completed period = second-to-last bucket
    const prior = buckets.get(keys[keys.length - 2]!)!;
    return fibFromHlc(prior.high, prior.low, prior.close, period, decimals);
  }

  // Fallback: entire series HLC
  const high = Math.max(...bars.map((b) => b.high));
  const low = Math.min(...bars.map((b) => b.low));
  const close = bars[bars.length - 1]!.close;
  return fibFromHlc(high, low, close, "lookback", decimals);
}
