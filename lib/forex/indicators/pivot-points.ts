import type { OhlcBar } from "../analyze";

/**
 * Pivot points aligned with TradingView `ta.pivot_point_levels` + AIO Pine
 * (indi-pine/1.pine): type Fibonacci, Pivots Timeframe = Auto.
 *
 * Auto anchor (Pine):
 *   intraday ≤15m → Daily
 *   other intraday → Weekly
 *   daily         → Monthly
 *   higher        → Yearly (we map d1+ as monthly for FX desk)
 *
 * Historical segments: levels for period N come from prior period HLC and
 * span the full period (like TV screenshot: day/week boxes of P/R/S lines).
 */

export type PivotMethod =
  | "traditional"
  | "fibonacci"
  | "woodie"
  | "classic"
  | "camarilla"
  | "dm";

export type PivotAnchor = "auto" | "daily" | "weekly" | "monthly";
export type PivotResolvedAnchor = "daily" | "weekly" | "monthly";

export type PivotBasisPeriod =
  | "prior_day"
  | "prior_week"
  | "prior_month"
  | "lookback"
  | "daily"
  | "weekly"
  | "monthly";

export type PivotLevels = {
  pivot: number;
  r1: number;
  r2: number;
  r3: number;
  s1: number;
  s2: number;
  s3: number;
  r4?: number;
  s4?: number;
  r5?: number;
  s5?: number;
};

export type PivotPointsResult = PivotLevels & {
  method: PivotMethod;
  /** Resolved anchor after Auto */
  anchor: PivotResolvedAnchor;
  basis: {
    high: number;
    low: number;
    close: number;
    open?: number;
    period: PivotBasisPeriod;
    periodKey?: string;
  };
  /** Historical period segments for chart (AIO / TV style) */
  history?: PivotHistorySegment[];
};

export type PivotHistorySegment = {
  /** Period key this segment is drawn on (e.g. 2026-07-18) */
  periodKey: string;
  startTs: number;
  endTs: number;
  levels: PivotLevels;
  basis: {
    high: number;
    low: number;
    close: number;
    /** Prior period that produced these levels */
    fromKey: string;
  };
};

/** Pine autoAnchor from chart timeframe (aligned 1:1 with Rust `auto_pivot_anchor`) */
export function resolvePivotAnchor(
  chartTimeframe: string,
  anchor: PivotAnchor = "auto",
): PivotResolvedAnchor {
  if (anchor !== "auto") return anchor;
  switch (chartTimeframe.trim().toLowerCase()) {
    case "m1":
    case "m2":
    case "m3":
    case "m5":
    case "m10":
    case "m15":
      return "daily";
    case "m30":
    case "m45":
    case "h1":
    case "h2":
    case "h3":
    case "h4":
      return "weekly";
    case "h8":
    case "h12":
    case "d1":
    case "w1":
    case "mn":
      return "monthly";
    default:
      return "daily";
  }
}

function dayKey(ts: number): string {
  // Shift by +2 hours so 22:00 UTC (05:00 AM Vietnam time / 17:00 NY EST close) aligns to 00:00 UTC next day
  const shifted = ts + 2 * 3600 * 1000;
  return new Date(shifted).toISOString().slice(0, 10);
}

function weekKey(ts: number): string {
  // Shift by +2 hours to align weekly boundary to 05:00 AM Monday Vietnam time
  const shifted = ts + 2 * 3600 * 1000;
  const d = new Date(shifted);
  const tmp = new Date(
    Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()),
  );
  const day = tmp.getUTCDay() || 7;
  tmp.setUTCDate(tmp.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(tmp.getUTCFullYear(), 0, 1));
  const week = Math.ceil(
    ((tmp.getTime() - yearStart.getTime()) / 86400000 + 1) / 7,
  );
  return `${tmp.getUTCFullYear()}-W${String(week).padStart(2, "0")}`;
}

function monthKey(ts: number): string {
  const shifted = ts + 2 * 3600 * 1000;
  const d = new Date(shifted);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
}
function keyFnFor(anchor: PivotResolvedAnchor): (ts: number) => string {
  if (anchor === "weekly") return weekKey;
  if (anchor === "monthly") return monthKey;
  return dayKey;
}

function basisPeriodLabel(anchor: PivotResolvedAnchor): PivotBasisPeriod {
  if (anchor === "weekly") return "prior_week";
  if (anchor === "monthly") return "prior_month";
  return "prior_day";
}

type Bucket = {
  high: number;
  low: number;
  close: number;
  open: number;
  firstTs: number;
  lastTs: number;
};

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
        open: b.open,
        firstTs: b.timestamp,
        lastTs: b.timestamp,
      });
    } else {
      prev.high = Math.max(prev.high, b.high);
      prev.low = Math.min(prev.low, b.low);
      if (b.timestamp >= prev.lastTs) {
        prev.close = b.close;
        prev.lastTs = b.timestamp;
      }
      if (b.timestamp <= prev.firstTs) {
        prev.open = b.open;
        prev.firstTs = b.timestamp;
      }
    }
  }
  return map;
}

function fibLevels(
  high: number,
  low: number,
  close: number,
  decimals: number,
): PivotLevels {
  const range = high - low;
  const p = (high + low + close) / 3;
  const round = (n: number) => Number(n.toFixed(decimals));
  return {
    pivot: round(p),
    r1: round(p + 0.382 * range),
    r2: round(p + 0.618 * range),
    r3: round(p + 1.0 * range),
    r4: round(p + 1.618 * range),
    r5: round(p + 2.618 * range),
    s1: round(p - 0.382 * range),
    s2: round(p - 0.618 * range),
    s3: round(p - 1.0 * range),
    s4: round(p - 1.618 * range),
    s5: round(p - 2.618 * range),
  };
}

function traditionalLevels(
  high: number,
  low: number,
  close: number,
  decimals: number,
): PivotLevels {
  const p = (high + low + close) / 3;
  const range = high - low;
  const round = (n: number) => Number(n.toFixed(decimals));
  return {
    pivot: round(p),
    r1: round(2 * p - low),
    s1: round(2 * p - high),
    r2: round(p + range),
    s2: round(p - range),
    r3: round(high + 2 * (p - low)),
    s3: round(low - 2 * (high - p)),
    r4: round(3 * p + high - 3 * low),
    s4: round(3 * p + low - 3 * high),
    r5: round(4 * p + high - 4 * low),
    s5: round(4 * p + low - 4 * high),
  };
}

function levelsFromHlc(
  method: PivotMethod,
  high: number,
  low: number,
  close: number,
  decimals: number,
): PivotLevels {
  if (method === "fibonacci") return fibLevels(high, low, close, decimals);
  return traditionalLevels(high, low, close, decimals);
}

/**
 * Compute Fibonacci (default) pivot points with Auto timeframe + history.
 *
 * @param chartTimeframe desk TF (m5/m15/…) — used when anchor is "auto"
 */
export function computePivotPoints(
  bars: OhlcBar[],
  options?: {
    method?: PivotMethod;
    /** Explicit day/week override (legacy). Prefer `anchor`. */
    period?: "prior_day" | "prior_week";
    /** Pine "Pivots Timeframe" — default Auto */
    anchor?: PivotAnchor;
    /** Chart TF for Auto resolution */
    chartTimeframe?: string;
    decimals?: number;
    /** How many completed periods of history to keep (Pine max 15) */
    maxHistory?: number;
    /** Optional Higher Timeframe bars (e.g. D1 bars) for standard Daily/Weekly HLC calculation */
    htfBars?: OhlcBar[];
  },
): PivotPointsResult | null {
  if (bars.length === 0) return null;
  const decimals = options?.decimals ?? 5;
  const method = options?.method ?? "fibonacci";
  const maxHistory = options?.maxHistory ?? 12;

  let resolved: PivotResolvedAnchor;
  if (options?.period === "prior_week") resolved = "weekly";
  else if (options?.period === "prior_day") resolved = "daily";
  else {
    resolved = resolvePivotAnchor(
      options?.chartTimeframe ?? "m15",
      options?.anchor ?? "auto",
    );
  }

  const keyFn = keyFnFor(resolved);
  const chartBuckets = bucketBars(bars, keyFn);
  const chartKeys = [...chartBuckets.keys()].sort();
  if (chartKeys.length === 0) return null;

  // Use HTF bars (e.g. D1) if supplied to derive un-truncated HLC buckets
  const sourceBars = options?.htfBars && options.htfBars.length > 0 ? options.htfBars : bars;
  const buckets = bucketBars(sourceBars, keyFn);
  const keys = [...buckets.keys()].sort();

  const history: PivotHistorySegment[] = [];

  // If using htfBars, map each chart period key to its latest completed HTF bucket strictly < onKey
  if (options?.htfBars && options.htfBars.length > 0) {
    for (let i = 0; i < chartKeys.length; i++) {
      const onKey = chartKeys[i]!;
      const cur = chartBuckets.get(onKey)!;
      let fromKey: string | undefined;
      for (let k = keys.length - 1; k >= 0; k--) {
        if (keys[k]! < onKey) {
          fromKey = keys[k]!;
          break;
        }
      }
      if (!fromKey) continue;
      const prior = buckets.get(fromKey)!;
      if (!(prior.high > prior.low)) continue;

      const levels = levelsFromHlc(
        method,
        prior.high,
        prior.low,
        prior.close,
        decimals,
      );
      history.push({
        periodKey: onKey,
        startTs: cur.firstTs,
        endTs: cur.lastTs,
        levels,
        basis: {
          high: Number(prior.high.toFixed(decimals)),
          low: Number(prior.low.toFixed(decimals)),
          close: Number(prior.close.toFixed(decimals)),
          fromKey,
        },
      });
    }
  } else {
    // Levels for period keys[i] come from keys[i-1] HLC (standard pivot definition)
    for (let i = 1; i < keys.length; i++) {
      const fromKey = keys[i - 1]!;
      const onKey = keys[i]!;
      const prior = buckets.get(fromKey)!;
      const cur = buckets.get(onKey)!;
      if (!(prior.high > prior.low)) continue;

      const levels = levelsFromHlc(
        method,
        prior.high,
        prior.low,
        prior.close,
        decimals,
      );
      history.push({
        periodKey: onKey,
        startTs: cur.firstTs,
        endTs: cur.lastTs,
        levels,
        basis: {
          high: Number(prior.high.toFixed(decimals)),
          low: Number(prior.low.toFixed(decimals)),
          close: Number(prior.close.toFixed(decimals)),
          fromKey,
        },
      });
    }
  }

  // Keep last maxHistory segments
  const trimmed =
    history.length > maxHistory
      ? history.slice(history.length - maxHistory)
      : history;

  // Current = last segment; fallback single-bucket lookback
  let currentLevels: PivotLevels;
  let basisHigh: number;
  let basisLow: number;
  let basisClose: number;
  let basisPeriod: PivotBasisPeriod = basisPeriodLabel(resolved);
  let periodKey: string | undefined;

  if (trimmed.length > 0) {
    const last = trimmed[trimmed.length - 1]!;
    currentLevels = last.levels;
    basisHigh = last.basis.high;
    basisLow = last.basis.low;
    basisClose = last.basis.close;
    periodKey = last.periodKey;
  } else {
    const fallbackKey = keys.length > 1 ? keys[keys.length - 2]! : keys[0]!;
    const only = buckets.get(fallbackKey)!;
    if (!(only?.high > only?.low)) return null;
    currentLevels = levelsFromHlc(
      method,
      only.high,
      only.low,
      only.close,
      decimals,
    );
    basisHigh = Number(only.high.toFixed(decimals));
    basisLow = Number(only.low.toFixed(decimals));
    basisClose = Number(only.close.toFixed(decimals));
    basisPeriod = "lookback";
    periodKey = fallbackKey;
  }

  return {
    method,
    anchor: resolved,
    ...currentLevels,
    basis: {
      high: basisHigh,
      low: basisLow,
      close: basisClose,
      period: basisPeriod,
      periodKey,
    },
    history: trimmed,
  };
}

/** Colors matching AIO Pine / TV sample (P orange, R blue, S red) */
export const PIVOT_FIB_COLORS = {
  P: "rgba(251, 140, 0, 0.95)",
  R1: "rgba(0, 119, 255, 0.85)",
  R2: "rgba(0, 119, 255, 0.75)",
  R3: "rgba(0, 119, 255, 0.65)",
  R4: "rgba(0, 119, 255, 0.55)",
  R5: "rgba(0, 119, 255, 0.45)",
  S1: "rgba(255, 17, 0, 0.85)",
  S2: "rgba(255, 17, 0, 0.75)",
  S3: "rgba(255, 17, 0, 0.65)",
  S4: "rgba(255, 17, 0, 0.55)",
  S5: "rgba(255, 17, 0, 0.45)",
} as const;
