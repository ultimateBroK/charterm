/**
 * Backfill historical candles from the local MT5 terminal into data/market-history.sqlite.
 *
 *   bun run scripts/backfill-mt5-history.ts --tf h1 --years 10
 *
 * fetchMt5Klines() only ever asks for a 60-day window, so multi-year backfill has to
 * page through get_chart_history itself. Bars are deduped by timestamp and written with
 * the canonical candle store, which is what the desk + train-gate read.
 */
import {
  callMt5Tool,
  getMt5TradeServerOffsetSec,
  isMt5StreamAvailable,
  parseMt5BarTime,
  resolveMt5BrokerSymbol,
  toMt5Period,
} from "@/lib/mt5/market-stream";
import { saveCandlesBatch } from "@/lib/forex/candle-storage";
import type { OhlcBar } from "@/lib/forex/analyze";

const args = process.argv.slice(2);
const pick = (flag: string, fallback: string) => {
  const i = args.indexOf(flag);
  return i >= 0 ? args[i + 1] : fallback;
};

const symbol = pick("--symbol", "XAUUSD").toUpperCase();
const timeframe = pick("--tf", "h1").toLowerCase();
const years = Number(pick("--years", "10"));
const windowDays = Number(pick("--window", "30"));

const available = await isMt5StreamAvailable();
if (!available) {
  console.error("[backfill] MT5 bridge is offline — open the terminal and retry");
  process.exit(1);
}

const brokerSymbol = await resolveMt5BrokerSymbol(symbol);
const period = toMt5Period(timeframe);
const offsetSec = await getMt5TradeServerOffsetSec();
console.log(`[backfill] ${symbol} -> broker "${brokerSymbol}" period=${period} offset=${offsetSec}s`);

const now = Date.now();
const startMs = now - years * 365 * 24 * 3600 * 1000;
const stepMs = windowDays * 24 * 3600 * 1000;
const byTs = new Map<number, OhlcBar>();

let windows = 0;
let emptyWindows = 0;
for (let from = startMs; from < now; from += stepMs) {
  const to = Math.min(from + stepMs, now);
  windows++;
  try {
    const raw = await callMt5Tool<unknown>(
      "get_chart_history",
      {
        symbol: brokerSymbol,
        period,
        datetime_from: new Date(from).toISOString(),
        datetime_to: new Date(to).toISOString(),
        limit: 5000,
      },
      { timeoutMs: 60_000 },
    );
    const rows = (Array.isArray(raw) ? raw : (raw as any)?.bars || (raw as any)?.history || []) as any[];
    if (!rows.length) {
      emptyWindows++;
      continue;
    }
    for (const b of rows) {
      const tsSec = parseMt5BarTime(b.time, offsetSec);
      const bar: OhlcBar = {
        timestamp: tsSec * 1000,
        open: Number(b.open),
        high: Number(b.high),
        low: Number(b.low),
        close: Number(b.close),
        volume: Number(b.tick_volume ?? b.volume ?? 0),
      };
      if (!Number.isFinite(bar.timestamp) || bar.timestamp <= 0) continue;
      if (!Number.isFinite(bar.close) || bar.close <= 0) continue;
      byTs.set(bar.timestamp, bar);
    }
    if (windows % 10 === 0) {
      console.log(`[backfill] windows=${windows} rows=${byTs.size} (empty=${emptyWindows})`);
    }
  } catch (err) {
    console.log(`[backfill] window ${new Date(from).toISOString().slice(0, 10)} failed: ${String(err).slice(0, 120)}`);
  }
}

const bars = [...byTs.values()].sort((a, b) => a.timestamp - b.timestamp);
console.log(`[backfill] fetched ${bars.length} unique ${timeframe} bars across ${windows} windows (empty=${emptyWindows})`);
if (!bars.length) process.exit(1);

const written = saveCandlesBatch(symbol, timeframe, bars);
const first = new Date(bars[0].timestamp).toISOString();
const last = new Date(bars[bars.length - 1].timestamp).toISOString();
console.log(`[backfill] wrote ${written} rows to ${symbol} ${timeframe} — ${first} .. ${last}`);
