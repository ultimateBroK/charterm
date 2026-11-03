import { fetchForexSeries, type ForexTimeframe } from "@/lib/forex/series-fetcher";
import { normalizeTimeframe } from "@/lib/forex/candle-aggregator";
import type { ForexDataSource } from "@/lib/forex/data-source";
import {
  FOREX_PAIRS,
  resolveForexSymbol,
  type ForexSymbol,
} from "@/lib/forex/instruments";
import { analysisBarsOf } from "@/lib/forex/series-bars";

import {
  DEFAULT_WATCHLIST,
  DEFAULT_WATCHLIST_TF,
  DESK_LOOKBACK_DAYS,
  MAX_WATCHLIST,
} from "./defaults";
import type { DeskSnapshotRow, WatchlistResponse } from "./types";

function emptyRow(
  symbol: ForexSymbol,
  label: string,
  timeframe: ForexTimeframe,
  decimals: number,
  error: string,
): DeskSnapshotRow {
  return {
    symbol,
    label,
    timeframe,
    last: 0,
    changePct: 0,
    rangePct: 0,
    volatilityPct: 0,
    trend: "sideways",
    decimals,
    bars: 0,
    from: "",
    to: "",
    spark: [],
    error,
  };
}

function sparkFromCloses(closes: number[], max = 36): number[] {
  if (closes.length === 0) return [];
  if (closes.length <= max) return closes;
  const step = closes.length / max;
  const out: number[] = [];
  for (let i = 0; i < max; i++) {
    out.push(closes[Math.min(closes.length - 1, Math.floor(i * step))]!);
  }
  return out;
}

async function mapPool<T, R>(
  items: T[],
  concurrency: number,
  fn: (item: T) => Promise<R>,
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let idx = 0;
  async function worker() {
    while (idx < items.length) {
      const i = idx++;
      results[i] = await fn(items[i]!);
    }
  }
  const n = Math.min(concurrency, Math.max(1, items.length));
  await Promise.all(Array.from({ length: n }, () => worker()));
  return results;
}

export function parseWatchlistSymbols(
  raw?: string | null,
): ForexSymbol[] {
  if (!raw?.trim()) return [...DEFAULT_WATCHLIST];
  const parts = raw
    .split(/[,;\s]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const out: ForexSymbol[] = [];
  for (const p of parts) {
    const sym = resolveForexSymbol(p);
    if (sym && !out.includes(sym)) out.push(sym);
    if (out.length >= MAX_WATCHLIST) break;
  }
  return out.length > 0 ? out : [...DEFAULT_WATCHLIST];
}

const VALID_FOREX_TIMEFRAMES: Record<ForexTimeframe, true> = {
  m1: true,
  m2: true,
  m3: true,
  m5: true,
  m10: true,
  m15: true,
  m30: true,
  m45: true,
  h1: true,
  h2: true,
  h3: true,
  h4: true,
  h8: true,
  h12: true,
  d1: true,
  w1: true,
  mn: true,
};

export function parseTimeframe(
  raw?: string | null,
  fallback: ForexTimeframe = DEFAULT_WATCHLIST_TF,
): ForexTimeframe {
  const v = (raw ?? "").toLowerCase().trim();
  if (!v) return fallback;

  if (VALID_FOREX_TIMEFRAMES[v as ForexTimeframe]) {
    return v as ForexTimeframe;
  }

  // Common aliases & shorthand
  if (v === "1m") return "m1";
  if (v === "2m") return "m2";
  if (v === "3m" || v === "3") return "m3";
  if (v === "5m" || v === "5") return "m5";
  if (v === "10m" || v === "10") return "m10";
  if (v === "15m" || v === "15") return "m15";
  if (v === "30m" || v === "30") return "m30";
  if (v === "45m" || v === "45") return "m45";
  if (v === "1h" || v === "1") return "h1";
  if (v === "2h" || v === "2") return "h2";
  if (v === "3h") return "h3";
  if (v === "4h" || v === "4") return "h4";
  if (v === "8h" || v === "8") return "h8";
  if (v === "12h" || v === "12") return "h12";
  if (v === "1d" || v === "d") return "d1";
  if (v === "1w" || v === "w") return "w1";
  if (
    v === "1mo" ||
    v === "1month" ||
    v === "month" ||
    v === "mn1" ||
    v === "mo"
  ) {
    return "mn";
  }

  const normalized = normalizeTimeframe(v);
  if (VALID_FOREX_TIMEFRAMES[normalized as ForexTimeframe]) {
    return normalized as ForexTimeframe;
  }

  return fallback;
}

export async function buildWatchlist(options?: {
  symbols?: ForexSymbol[];
  timeframe?: ForexTimeframe;
  bypassCache?: boolean;
  source?: ForexDataSource;
}): Promise<WatchlistResponse> {
  const symbols = (options?.symbols ?? DEFAULT_WATCHLIST).slice(
    0,
    MAX_WATCHLIST,
  );
  const timeframe = options?.timeframe ?? DEFAULT_WATCHLIST_TF;
  const lookbackDays = DESK_LOOKBACK_DAYS[timeframe];

  const items = await mapPool(symbols, 4, async (symbol): Promise<DeskSnapshotRow> => {
    const meta = FOREX_PAIRS[symbol];
    try {
      const series = await fetchForexSeries({
        symbol,
        timeframe,
        source: options?.source,
        lookbackDays,
        bypassCache: options?.bypassCache,
      });
      if ("error" in series) {
        return emptyRow(symbol, meta.label, timeframe, meta.decimals, series.error);
      }
      const bars = analysisBarsOf(series);
      const closes = bars.map((b) => b.close);
      const a = series.analysis;
      return {
        symbol,
        label: meta.label,
        timeframe,
        last: a.last,
        changePct: a.changePct,
        rangePct: a.rangePct,
        volatilityPct: a.volatilityPct,
        trend: a.trend,
        decimals: meta.decimals,
        bars: a.bars,
        from: series.from,
        to: series.to,
        cached: series.cached,
        spark: sparkFromCloses(closes),
      };
    } catch (err) {
      return emptyRow(
        symbol,
        meta.label,
        timeframe,
        meta.decimals,
        err instanceof Error ? err.message : "fetch failed",
      );
    }
  });

  return {
    items,
    timeframe,
    fetchedAt: new Date().toISOString(),
  };
}
