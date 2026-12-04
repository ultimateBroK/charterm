import { buildDeskSeries } from "@/lib/desk";
import type { OhlcBar } from "@/lib/forex/analyze";
import { TIMEFRAME_MS } from "@/lib/forex/candle-aggregator";
import { getCandleDb, queryHistoricalCandles } from "@/lib/forex/candle-storage";
import type { AlgoDataCatalogItem, AlgoHtfTimeframe, AlgoTimeframe } from "./types";

const DEFAULT_CORE_SYMBOLS = ["XAUUSD", "EURUSD", "GBPUSD", "USDJPY", "BTCUSD", "NAS100", "US500"];

function mergeAndSortBars(primary: OhlcBar[], secondary: OhlcBar[]): OhlcBar[] {
  const byTs = new Map<number, OhlcBar>();
  for (const bar of primary) {
    byTs.set(bar.timestamp, bar);
  }
  for (const bar of secondary) {
    if (!byTs.has(bar.timestamp)) {
      byTs.set(bar.timestamp, bar);
    }
  }
  return Array.from(byTs.values()).sort((a, b) => a.timestamp - b.timestamp);
}

function seriesResponseToBars(series: Awaited<ReturnType<typeof buildDeskSeries>>): OhlcBar[] {
  const raw = series?.candle?.data;
  if (!Array.isArray(raw)) return [];
  const out: OhlcBar[] = [];
  for (const c of raw) {
    const ts = c.timestamp ?? (c.time ? c.time * 1000 : NaN);
    if (!Number.isFinite(ts) || ts <= 0) continue;
    const vol = (c as { volume?: unknown }).volume;
    out.push({
      timestamp: ts,
      open: c.open,
      high: c.high,
      low: c.low,
      close: c.close,
      volume: typeof vol === "number" ? vol : undefined,
    });
  }
  return out;
}

export interface LoadedAlgoBars {
  ltfBars: OhlcBar[];
  htfBars: OhlcBar[];
  source: "sqlite" | "sqlite+feed" | "feed";
}

/**
 * Loads deep historical bars from `market-history.sqlite` first and backfills via `buildDeskSeries`
 * when local candle depth is below target.
 */
export async function loadAlgoHistoricalBars(options: {
  symbol: string;
  timeframe: AlgoTimeframe;
  htfTimeframe?: AlgoHtfTimeframe;
  barsCount?: number;
}): Promise<LoadedAlgoBars> {
  const symbol = options.symbol.toUpperCase().trim();
  const timeframe = options.timeframe;
  const htfTimeframe = options.htfTimeframe ?? "h1";
  const barsCount = Math.max(300, Math.min(25000, options.barsCount ?? 3000));

  let ltfBars = queryHistoricalCandles({
    symbol,
    timeframe,
    limit: barsCount,
  });
  let usedFeed = false;

  if (ltfBars.length < Math.min(barsCount, 300)) {
    try {
      const remote = await buildDeskSeries({ symbol, timeframe });
      const fetched = seriesResponseToBars(remote);
      if (fetched.length > 0) {
        ltfBars = mergeAndSortBars(ltfBars, fetched).slice(-barsCount);
        usedFeed = true;
      }
    } catch {
      // Keep whatever SQLite already holds
    }
  }

  let htfBars: OhlcBar[] = [];
  if (htfTimeframe !== "none" && ltfBars.length > 0) {
    const htfMs = TIMEFRAME_MS[htfTimeframe] ?? 60 * 60 * 1000;
    const earliestNeeded = ltfBars[0]!.timestamp - 80 * htfMs;
    htfBars = queryHistoricalCandles({
      symbol,
      timeframe: htfTimeframe,
      fromTs: earliestNeeded,
      toTs: ltfBars[ltfBars.length - 1]!.timestamp + htfMs,
    });

    if (htfBars.length < 80) {
      try {
        const remoteHtf = await buildDeskSeries({ symbol, timeframe: htfTimeframe });
        const fetchedHtf = seriesResponseToBars(remoteHtf);
        if (fetchedHtf.length > 0) {
          htfBars = mergeAndSortBars(htfBars, fetchedHtf);
          usedFeed = true;
        }
      } catch {
        // Graceful continue without HTF
      }
    }
  }

  const source =
    ltfBars.length === 0
      ? "feed"
      : usedFeed
        ? "sqlite+feed"
        : "sqlite";

  return { ltfBars, htfBars, source };
}

/**
 * Queries SQLite `historical_candles` inventory grouped by symbol & timeframe
 * so Algo Lab displays exact available candle depth per asset.
 */
export function getAvailableAlgoCatalog(): AlgoDataCatalogItem[] {
  const bySymbol = new Map<string, AlgoDataCatalogItem>();

  for (const sym of DEFAULT_CORE_SYMBOLS) {
    bySymbol.set(sym, { symbol: sym, timeframes: [], totalCandles: 0 });
  }

  try {
    const db = getCandleDb();
    const rows = db
      .prepare(
        `SELECT symbol, timeframe, COUNT(*) as cnt
         FROM historical_candles
         GROUP BY symbol, timeframe
         ORDER BY symbol ASC, cnt DESC`,
      )
      .all() as Array<{ symbol: string; timeframe: string; cnt: number }>;

    for (const row of rows) {
      const sym = row.symbol.toUpperCase();
      let item = bySymbol.get(sym);
      if (!item) {
        item = { symbol: sym, timeframes: [], totalCandles: 0 };
        bySymbol.set(sym, item);
      }
      item.timeframes.push({ timeframe: row.timeframe.toLowerCase(), count: Number(row.cnt) });
      item.totalCandles += Number(row.cnt);
    }
  } catch {
    // Fallback to default core symbols if DB not yet initialized
  }

  return Array.from(bySymbol.values()).sort((a, b) => b.totalCandles - a.totalCandles);
}
