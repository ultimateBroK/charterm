import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";

import {
  parseWatchlistSymbols,
  parseTimeframe,
  buildWatchlist,
} from "./watchlist";
import { DEFAULT_WATCHLIST } from "./defaults";

const g = globalThis as any;
let savedFetch: typeof globalThis.fetch | undefined;

beforeEach(() => {
  savedFetch = g.fetch;
});
afterEach(() => {
  g.fetch = savedFetch;
});

describe("parseWatchlistSymbols", () => {
  it("returns default watchlist for empty input", () => {
    assert.deepEqual(parseWatchlistSymbols(undefined), [...DEFAULT_WATCHLIST]);
    assert.deepEqual(parseWatchlistSymbols("  "), [...DEFAULT_WATCHLIST]);
  });

  it("parses delimited symbols, resolves aliases, de-dupes", () => {
    assert.deepEqual(parseWatchlistSymbols("eurusd, gbpusd; eurusd"), [
      "EURUSD",
      "GBPUSD",
    ]);
    assert.deepEqual(parseWatchlistSymbols("gold"), ["XAUUSD"]);
  });

  it("caps at MAX_WATCHLIST (8) symbols", () => {
    const out = parseWatchlistSymbols(
      "eurusd gbpusd usdjpy usdchf audusd usdcad nzdusd eurgbp eurjpy gbpjpy",
    );
    assert.equal(out.length, 8);
  });

  it("falls back to default when nothing resolves", () => {
    assert.deepEqual(parseWatchlistSymbols("foo bar baz"), [...DEFAULT_WATCHLIST]);
  });
});

describe("parseTimeframe", () => {
  it("passes through canonical timeframes", () => {
    const allTfs = [
      "m1", "m2", "m3", "m5", "m10", "m15", "m30", "m45",
      "h1", "h2", "h3", "h4", "h8", "h12",
      "d1", "w1", "mn"
    ];
    for (const tf of allTfs) {
      assert.equal(parseTimeframe(tf), tf);
    }
  });
  it("normalizes human aliases", () => {
    assert.equal(parseTimeframe("1m"), "m1");
    assert.equal(parseTimeframe("3m"), "m3");
    assert.equal(parseTimeframe("3"), "m3");
    assert.equal(parseTimeframe("5m"), "m5");
    assert.equal(parseTimeframe("15"), "m15");
    assert.equal(parseTimeframe("30m"), "m30");
    assert.equal(parseTimeframe("1h"), "h1");
    assert.equal(parseTimeframe("2"), "h2");
    assert.equal(parseTimeframe("4h"), "h4");
    assert.equal(parseTimeframe("1d"), "d1");
    assert.equal(parseTimeframe("1w"), "w1");
    assert.equal(parseTimeframe("1mo"), "mn");
  });
  it("uses the fallback for unknown / empty input", () => {
    assert.equal(parseTimeframe(undefined), "h1"); // DEFAULT_WATCHLIST_TF
    assert.equal(parseTimeframe("weird", "h4"), "h4");
  });
});

// ── buildWatchlist drives emptyRow + sparkFromCloses via a stubbed Gate fetch ──
function klineResponse(count: number) {
  const now = Math.floor(Date.now() / 1000);
  const list = Array.from({ length: count }, (_, i) => {
    const base = 2000 + i;
    return {
      t: now - (count - i) * 3600,
      o: String(base),
      h: String(base + 2),
      l: String(base - 2),
      c: String(base + 1),
    };
  });
  return { data: { list } };
}

describe("buildWatchlist", () => {
  it("builds snapshot rows with sparklines on success", async () => {
    // 40 closes → forces sparkFromCloses to down-sample to 36 points.
    g.fetch = async () => ({ ok: true, json: async () => klineResponse(40) });
    const res = await buildWatchlist({
      symbols: ["XAUUSD"],
      timeframe: "h1",
      bypassCache: true,
    });
    assert.equal(res.timeframe, "h1");
    assert.equal(res.items.length, 1);
    const row = res.items[0]!;
    assert.equal(row.symbol, "XAUUSD");
    assert.equal(row.error, undefined);
    assert.ok(row.last > 0);
    assert.ok(row.spark.length > 0 && row.spark.length <= 36);
  });

  it("emits an empty error row when the upstream returns no data", async () => {
    g.fetch = async () => ({ ok: false, status: 500, json: async () => ({}) });
    const res = await buildWatchlist({
      symbols: ["USDCHF"],
      timeframe: "h1",
      bypassCache: true,
    });
    const row = res.items[0]!;
    assert.equal(row.last, 0);
    assert.equal(row.trend, "sideways");
    assert.ok(typeof row.error === "string" && row.error.length > 0);
    assert.deepEqual(row.spark, []);
  });
});
