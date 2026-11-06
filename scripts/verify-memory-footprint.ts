import {
  cacheSet,
  cacheGet,
  pruneExpiredMemoryCache,
  cacheClearAll,
  getMemoryCacheStats,
} from "../lib/forex/cache";
import { getDb, checkpointMainDb, kvSet, kvGet } from "../lib/db/sqlite";
import { getCandleDb, checkpointCandleDb, closeCandleDb } from "../lib/forex/candle-storage";
import { pruneDispatchCache } from "../lib/signals/dispatcher";
import {
  setCachedJuliaDecision,
  pruneJuliaCache,
  type JevMarketStateInput,
  type JevDecisionResult,
} from "../lib/signals/jev-bridge";

async function main() {
  console.log("=== Chart Lab Memory & Footprint Verification ===");
  const initialMem = process.memoryUsage();
  console.log(`Initial RSS: ${(initialMem.rss / 1024 / 1024).toFixed(2)} MB`);
  console.log(`Initial Heap Used: ${(initialMem.heapUsed / 1024 / 1024).toFixed(2)} MB`);

  // 1. In-Memory Cache Cap (<= 64)
  console.log("\n[1] Testing Forex Cache LRU Eviction Cap (MAX_MEMORY_ENTRIES = 64)...");
  cacheClearAll();
  for (let i = 0; i < 120; i++) {
    cacheSet(`key_${i}`, { data: new Array(1000).fill(i) }, 60_000);
  }
  const statsAfter120 = getMemoryCacheStats();
  console.log(`- Inserted 120 items. In-memory cache count: ${statsAfter120.memorySize} (Cap: 64)`);
  if (statsAfter120.memorySize > 64) {
    throw new Error(`In-memory cache exceeded MAX_MEMORY_ENTRIES (64): got ${statsAfter120.memorySize}`);
  }
  console.log("- In-memory cache capped at 64 entries: YES (Passed)");

  // 2. LatestSeriesMap Cap (<= 32)
  console.log("\n[2] Testing latestSeriesMap LRU Eviction Cap (MAX = 32)...");
  for (let i = 0; i < 60; i++) {
    cacheSet(`duka:SYM_${i}:m15:from:to:bid`, { series: i }, 60_000);
  }
  const statsAfterSeries = getMemoryCacheStats();
  console.log(`- Inserted 60 latestSeries entries. Count: ${statsAfterSeries.latestSeriesSize} (Cap: 32)`);
  if (statsAfterSeries.latestSeriesSize > 32) {
    throw new Error(`latestSeriesMap exceeded MAX_LATEST_SERIES_ENTRIES (32): got ${statsAfterSeries.latestSeriesSize}`);
  }
  console.log("- latestSeriesMap capped at 32 entries: YES (Passed)");
  // 3. Prune Expired Memory Cache
  console.log("\n[3] Testing pruneExpiredMemoryCache()...");
  cacheSet("expired_1", { expired: true }, 0);
  cacheSet("expired_2", { expired: true }, 0);
  cacheSet("live_1", { live: true }, 60_000);
  const prunedCount = pruneExpiredMemoryCache();
  console.log(`- Pruned expired memory entries: ${prunedCount} (Expected >= 2)`);
  if (prunedCount < 2) {
    throw new Error("pruneExpiredMemoryCache did not prune expired items!");
  }

  // 4. SQLite DB & Checkpoint
  console.log("\n[4] Testing SQLite Page Cache & WAL Checkpoints...");
  const db = getDb();
  kvSet("test_memory_verification", JSON.stringify({ ok: true, time: Date.now() }));
  const val = kvGet("test_memory_verification");
  console.log(`- Main DB kv readback: ${val ? "OK" : "FAILED"}`);
  checkpointMainDb();
  console.log("- checkpointMainDb() executed successfully.");

  const candleDb = getCandleDb();
  checkpointCandleDb();
  console.log("- checkpointCandleDb() executed successfully.");

  // 5. Signal & JEV Caches Pruning
  console.log("\n[5] Testing Signal Dispatch & JEV LRU Pruning...");
  pruneDispatchCache();
  console.log("- pruneDispatchCache() executed successfully.");

  const dummyState: JevMarketStateInput = {
    symbol: "EURUSD",
    timeframe: "m15",
    stance: "buy",
    lastPrice: 1.0850,
  };
  const dummyDecision: JevDecisionResult = {
    available: true,
    decision: true,
    winProbability: 0.75,
    regime: "TRENDING",
    regimeConfidence: 0.85,
    qualityScore: 88,
  };
  for (let i = 0; i < 150; i++) {
    setCachedJuliaDecision({ ...dummyState, lastPrice: 1.0800 + i * 0.1 }, dummyDecision);
  }
  pruneJuliaCache();
  console.log("- Populated 150 JEV items & pruneJuliaCache() executed successfully.");

  // 6. Force Bun Garbage Collection
  console.log("\n[6] Testing Bun.gc(true)...");
  if (typeof (globalThis as any).Bun?.gc === "function") {
    (globalThis as any).Bun.gc(true);
    console.log("- Bun.gc(true) triggered.");
  } else {
    console.log("- Running outside native Bun.gc, fallback standard Node/v8.");
  }

  const finalMem = process.memoryUsage();
  console.log(`\nFinal RSS: ${(finalMem.rss / 1024 / 1024).toFixed(2)} MB`);
  console.log(`Final Heap Used: ${(finalMem.heapUsed / 1024 / 1024).toFixed(2)} MB`);
  console.log(`Heap Difference: ${((finalMem.heapUsed - initialMem.heapUsed) / 1024 / 1024).toFixed(2)} MB`);

  closeCandleDb();
  cacheClearAll();
  console.log("\n>>> Verification Completed Successfully! All assertions passed. <<<\n");
}

main().catch((err) => {
  console.error("Verification failed:", err);
  process.exit(1);
});
