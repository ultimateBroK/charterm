import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  cacheGet,
  cacheGetStale,
  cacheGetWithSwr,
  cacheSet,
  cacheFindLatest,
  periodMsForTimeframe,
  normalizeBucketTime,
  cleanupDiskCache,
  ttlForTimeframe,
  pruneExpiredMemoryCache,
} from "./cache";

// Unique prefix per run so disk artifacts never collide across test runs.
const P = `test_${Date.now()}_${Math.random().toString(36).slice(2)}`;
const key = (s: string) => `${P}:${s}`;

describe("cacheSet / cacheGet", () => {
  it("stores and retrieves a live value", () => {
    const k = key("live");
    cacheSet(k, { n: 42 }, 60_000);
    assert.deepEqual(cacheGet<{ n: number }>(k), { n: 42 });
  });

  it("returns null for an unknown key", () => {
    assert.equal(cacheGet(key("missing")), null);
  });

  it("treats a zero-TTL entry as expired", () => {
    const k = key("expired");
    cacheSet(k, "v", 0);
    assert.equal(cacheGet(k), null);
  });
});

describe("cacheGetStale", () => {
  it("returns an expired value regardless of TTL", () => {
    const k = key("stale");
    cacheSet(k, "still-here", 0);
    // Stale getter ignores TTL (memory hit, no eviction).
    assert.equal(cacheGetStale(k), "still-here");
    // Fresh getter treats it as expired.
    assert.equal(cacheGet(k), null);
  });

  it("returns null when nothing was ever stored", () => {
    assert.equal(cacheGetStale(key("never")), null);
  });
});

describe("cacheGetWithSwr", () => {
  it("returns a fresh cached hit without revalidating", async () => {
    const k = key("swr-hit");
    cacheSet(k, "cached", 60_000);
    let called = false;
    const r = await cacheGetWithSwr(
      k,
      async () => {
        called = true;
        return "new";
      },
      60_000,
    );
    assert.deepEqual(r, { value: "cached", isStale: false });
    assert.equal(called, false);
  });

  it("returns a stale value and revalidates in the background", async () => {
    const k = key("swr-stale");
    cacheSet(k, "old", 0); // expired but retained as stale
    // Let the fire-and-forget disk write flush so the stale path survives
    // cacheGet's eviction of the expired in-memory entry.
    await new Promise((r) => setTimeout(r, 120));
    let resolved!: () => void;
    const done = new Promise<void>((res) => {
      resolved = res;
    });
    const r = await cacheGetWithSwr(
      k,
      async () => {
        resolved();
        return "refreshed";
      },
      60_000,
    );
    assert.equal(r.value, "old");
    assert.equal(r.isStale, true);
    await done; // ensure background revalidate ran
  });

  it("fetches fresh synchronously when nothing is cached", async () => {
    const k = key("swr-fresh");
    const r = await cacheGetWithSwr(k, async () => "computed", 60_000);
    assert.deepEqual(r, { value: "computed", isStale: false });
    // Now it should be a live cache hit
    assert.equal(cacheGet(k), "computed");
  });
});

describe("cacheFindLatest", () => {
  it("indexes duka-prefixed keys by instrument:timeframe:priceType", () => {
    // parts: duka, instrument, timeframe, from, to, priceType
    cacheSet("duka:EURUSD:h1:2026-01-01:2026-01-02:bid", { series: 1 }, 60_000);
    assert.deepEqual(cacheFindLatest("EURUSD", "h1", "bid"), { series: 1 });
  });

  it("returns null for an unknown instrument", () => {
    assert.equal(cacheFindLatest("ZZZZZZ", "h1", "bid"), null);
  });
});

describe("periodMsForTimeframe", () => {
  it("maps timeframes to milliseconds", () => {
    assert.equal(periodMsForTimeframe("m5"), 5 * 60 * 1000);
    assert.equal(periodMsForTimeframe("m15"), 15 * 60 * 1000);
    assert.equal(periodMsForTimeframe("m30"), 30 * 60 * 1000);
    assert.equal(periodMsForTimeframe("h1"), 60 * 60 * 1000);
    assert.equal(periodMsForTimeframe("h2"), 2 * 60 * 60 * 1000);
    assert.equal(periodMsForTimeframe("h4"), 4 * 60 * 60 * 1000);
    assert.equal(periodMsForTimeframe("d1"), 24 * 60 * 60 * 1000);
    assert.equal(periodMsForTimeframe("bogus"), 60 * 60 * 1000);
  });
});

describe("normalizeBucketTime", () => {
  it("floors a date to the timeframe bucket", () => {
    const d = new Date("2026-07-15T12:34:56.000Z");
    assert.equal(normalizeBucketTime(d, "h1"), "2026-07-15T12:00:00.000Z");
    assert.equal(normalizeBucketTime(d, "d1"), "2026-07-15T00:00:00.000Z");
    assert.equal(normalizeBucketTime(d, "m15"), "2026-07-15T12:30:00.000Z");
  });
});

describe("ttlForTimeframe", () => {
  it("returns shorter TTLs for intraday, longer for daily", () => {
    assert.equal(ttlForTimeframe("m5"), 2 * 60 * 1000);
    assert.equal(ttlForTimeframe("m15"), 2 * 60 * 1000);
    assert.equal(ttlForTimeframe("m30"), 2 * 60 * 1000);
    assert.equal(ttlForTimeframe("h1"), 3 * 60 * 1000);
    assert.equal(ttlForTimeframe("h4"), 3 * 60 * 1000);
    assert.equal(ttlForTimeframe("d1"), 5 * 60 * 1000);
    assert.equal(ttlForTimeframe("bogus"), 3 * 60 * 1000);
  });
});

describe("eviction path", () => {
  it("stays functional after exceeding the memory cap", () => {
    for (let i = 0; i < 520; i++) {
      cacheSet(key(`bulk-${i}`), i, 60_000);
    }
    // Most recent insert is always retrievable.
    assert.equal(cacheGet(key("bulk-519")), 519);
  });
});

describe("cleanupDiskCache", () => {
  it("resolves with a removed count", async () => {
    const r = await cleanupDiskCache();
    assert.equal(typeof r.removed, "number");
    assert.ok(r.removed >= 0);
  });
});

describe("pruneExpiredMemoryCache", () => {
  it("removes expired entries from memory and returns pruned count", () => {
    cacheSet(key("prune-expired-1"), "val1", 0);
    cacheSet(key("prune-expired-2"), "val2", 0);
    cacheSet(key("prune-live"), "live", 60_000);
    const pruned = pruneExpiredMemoryCache();
    assert.ok(pruned >= 2);
    assert.equal(cacheGet(key("prune-live")), "live");
  });
});
