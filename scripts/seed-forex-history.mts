#!/usr/bin/env bun
/**
 * CLI script to download and seed historical candle data from Gate TradFi
 * into the local SQLite database (./data/market-history.sqlite).
 *
 * Usage:
 *   bun run scripts/seed-forex-history.mts
 *   bun run seed:forex --symbol=XAUUSD --timeframe=h1 --days=365
 *   bun run seed:forex --symbols=XAUUSD,EURUSD --timeframes=d1,h1
 */

import { existsSync, statSync } from "node:fs";
import path from "node:path";
import { fetchGateKlines } from "../lib/forex/gate";
import type { ForexTimeframe } from "../lib/forex/series-types";
import {
  saveCandlesBatch,
  getCandleBounds,
  getDatabaseStats,
} from "../lib/forex/candle-storage";
import { FOREX_PAIRS, resolveForexSymbol } from "../lib/forex/instruments";

const sleep = (ms: number): Promise<void> => {
  const { promise, resolve } = Promise.withResolvers<void>();
  setTimeout(resolve, ms);
  return promise;
};

const DEFAULT_SYMBOLS = [
  "XAUUSD",
  "EURUSD",
  "GBPUSD",
  "USDJPY",
  "NAS100",
  "US30",
];

const DEFAULT_TIMEFRAMES: ForexTimeframe[] = ["d1", "h4", "h1", "m15", "m5"];

function getChunkDays(tf: ForexTimeframe): number {
  switch (tf) {
    case "m1":
      return 14;
    case "m3":
    case "m5":
    case "m15":
    case "m30":
    case "m45":
      return 30;
    case "h1":
    case "h2":
    case "h3":
    case "h4":
    case "h8":
    case "h12":
      return 180;
    case "d1":
    case "w1":
    case "mn":
      return 365 * 5; // 5 years
    default:
      return 60;
  }
}

function getDefaultDays(tf: ForexTimeframe): number {
  switch (tf) {
    case "d1":
    case "w1":
    case "mn":
      return 365 * 5; // 5 years
    case "h4":
    case "h2":
    case "h1":
      return 365 * 2; // 2 years
    case "m30":
    case "m15":
      return 365; // 1 year
    case "m5":
      return 180; // 6 months
    case "m1":
      return 60; // 2 months
    default:
      return 90;
  }
}

function parseCliArgs(): {
  symbols: string[];
  timeframes: ForexTimeframe[];
  days?: number;
} {
  const args = process.argv.slice(2);
  let symbols = [...DEFAULT_SYMBOLS];
  let timeframes = [...DEFAULT_TIMEFRAMES];
  let days: number | undefined;

  for (const arg of args) {
    if (arg.startsWith("--symbol=")) {
      const val = arg.split("=")[1]?.toUpperCase();
      if (val) symbols = [val];
    } else if (arg.startsWith("--symbols=")) {
      const vals = arg.split("=")[1]?.split(",").map((s) => s.trim().toUpperCase());
      if (vals && vals.length > 0) symbols = vals;
    } else if (arg.startsWith("--timeframe=")) {
      const val = arg.split("=")[1]?.toLowerCase() as ForexTimeframe;
      if (val) timeframes = [val];
    } else if (arg.startsWith("--timeframes=")) {
      const vals = arg.split("=")[1]?.split(",").map((s) => s.trim().toLowerCase() as ForexTimeframe);
      if (vals && vals.length > 0) timeframes = vals;
    } else if (arg.startsWith("--days=")) {
      const val = Number(arg.split("=")[1]);
      if (Number.isFinite(val) && val > 0) days = val;
    }
  }

  return { symbols, timeframes, days };
}

async function backfillSymbolTimeframe(
  symbol: string,
  timeframe: ForexTimeframe,
  totalDays: number,
): Promise<{ fetched: number; saved: number }> {
  const nowSec = Math.floor(Date.now() / 1000);
  const startSec = nowSec - totalDays * 86400;
  const chunkSec = getChunkDays(timeframe) * 86400;

  let totalFetched = 0;
  let totalSaved = 0;
  let cursor = startSec;

  const totalChunks = Math.ceil((nowSec - startSec) / chunkSec);
  let chunkIdx = 0;

  while (cursor < nowSec) {
    chunkIdx++;
    const nextCursor = Math.min(cursor + chunkSec, nowSec);
    const fromStr = new Date(cursor * 1000).toISOString().slice(0, 10);
    const toStr = new Date(nextCursor * 1000).toISOString().slice(0, 10);

    try {
      const bars = await fetchGateKlines(symbol, timeframe, {
        beginTimeSec: cursor,
        endTimeSec: nextCursor,
      });

      if (bars.length > 0) {
        const saved = saveCandlesBatch(symbol, timeframe, bars);
        totalFetched += bars.length;
        totalSaved += saved;
        process.stdout.write(
          `\r    Chunk [${chunkIdx}/${totalChunks}] ${fromStr} -> ${toStr}: ${bars.length} bars (saved ${saved})`,
        );
      } else {
        process.stdout.write(
          `\r    Chunk [${chunkIdx}/${totalChunks}] ${fromStr} -> ${toStr}: 0 bars (market closed/empty)`,
        );
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      process.stdout.write(
        `\r    Chunk [${chunkIdx}/${totalChunks}] ${fromStr} -> ${toStr}: fetch error: ${msg}`,
      );
    }

    cursor = nextCursor;
    // Rate limit delay (250ms between chunks)
    await sleep(250);
  }

  process.stdout.write("\n");
  return { fetched: totalFetched, saved: totalSaved };
}

async function main() {
  const { symbols, timeframes, days: cliDays } = parseCliArgs();

  console.log("==================================================================");
  console.log("  Gate TradFi Historical Candle Seeder -> SQLite Store");
  console.log("  Target DB: ./data/market-history.sqlite");
  console.log(`  Symbols: ${symbols.join(", ")}`);
  console.log(`  Timeframes: ${timeframes.join(", ")}`);
  if (cliDays) console.log(`  Days requested: ${cliDays}`);
  console.log("==================================================================\n");

  let grandTotalSaved = 0;

  for (const rawSymbol of symbols) {
    const symbol = resolveForexSymbol(rawSymbol) ?? rawSymbol.toUpperCase();
    const meta = FOREX_PAIRS[symbol as keyof typeof FOREX_PAIRS];
    const label = meta ? meta.label : symbol;

    console.log(`[Symbol] ${symbol} (${label})`);

    for (const tf of timeframes) {
      const days = cliDays ?? getDefaultDays(tf);
      console.log(`  - Timeframe: ${tf.toUpperCase()} (${days} days)`);

      const res = await backfillSymbolTimeframe(symbol, tf, days);
      grandTotalSaved += res.saved;

      const bounds = getCandleBounds(symbol, tf);
      if (bounds) {
        const fromIso = new Date(bounds.earliestTs).toISOString().slice(0, 10);
        const toIso = new Date(bounds.latestTs).toISOString().slice(0, 10);
        console.log(`    Total in DB: ${bounds.count.toLocaleString()} bars (${fromIso} -> ${toIso})`);
      }
    }
    console.log("");
  }

  const stats = getDatabaseStats();
  const dbPath = path.join(process.cwd(), "data", "market-history.sqlite");
  const sizeMb = existsSync(dbPath) ? (statSync(dbPath).size / (1024 * 1024)).toFixed(2) : "0";

  console.log("==================================================================");
  console.log(`  Seeding Complete: ${grandTotalSaved.toLocaleString()} candles processed.`);
  console.log(`  Total Candles in DB: ${stats.totalCandles.toLocaleString()} across ${stats.series.length} series.`);
  console.log(`  Database File Size: ${sizeMb} MB`);
  console.log("==================================================================\n");
}

void main();
