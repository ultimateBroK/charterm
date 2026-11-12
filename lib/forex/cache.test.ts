import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  cacheGet,
  cacheGetStale,
  cacheSet,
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
