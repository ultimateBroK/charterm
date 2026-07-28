/**
/**
 * CLI script to pre-seed historical Forex data from 2020 to present into local persistent disk store.
 *
 * Usage:
 *   npx tsx scripts/seed-forex-history.mts
 */
import { fetchForexSeries, type ForexTimeframe } from "../lib/forex/series-fetcher";
import { FOREX_PAIRS, type ForexSymbol } from "../lib/forex/instruments";

const SYMBOLS: ForexSymbol[] = [
  "XAUUSD",
  "EURUSD",
  "GBPUSD",
  "USDJPY",
  "AUDUSD",
  "USDCAD",
];

const TIMEFRAMES: ForexTimeframe[] = ["d1", "h4", "h2", "h1", "m30", "m15", "m5"];

async function main() {
  console.log("==================================================");
  console.log("  Seeding Local Forex History (2020 -> Present)");
  console.log("==================================================");

  const fromDate = "2020-01-01";
  let totalSuccess = 0;
  let totalFailed = 0;

  for (const symbol of SYMBOLS) {
    const meta = FOREX_PAIRS[symbol];
    console.log(`\nProcessing ${symbol} (${meta.label})…`);

    for (const timeframe of TIMEFRAMES) {
      process.stdout.write(`  - ${timeframe.toUpperCase()}: fetching… `);
      try {
        const result = await fetchForexSeries({
          symbol,
          timeframe,
          fromDate,
          bypassCache: true, // Force full initial fetch & merge into persistent store
        });

        if ("error" in result) {
          console.log(`❌ Error: ${result.error}`);
          totalFailed++;
        } else {
          console.log(`✅ Loaded ${result.fullBars.length} bars (${result.from.slice(0, 10)} -> ${result.to.slice(0, 10)})`);
          totalSuccess++;
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        console.log(`❌ Exception: ${msg}`);
        totalFailed++;
      }

      // Polite 250ms pause between timeframe requests
      await new Promise((r) => setTimeout(r, 250));
    }
  }

  console.log("\n==================================================");
  console.log(`  Seeding Complete: ${totalSuccess} success, ${totalFailed} failed.`);
  console.log("  Data stored under .cache/forex-history/");
  console.log("==================================================\n");
}

void main();
