import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";

import * as deskIndex from "./index";
import {
  DEFAULT_FOCUS_SYMBOL,
  DEFAULT_WATCHLIST,
  MAX_WATCHLIST,
  DEFAULT_WATCHLIST_TF,
  DEFAULT_ANALYZE_TF,
  DEFAULT_ANALYZE_SYMBOL,
  DESK_LOOKBACK_DAYS,
  DESK_ANALYZE_LOOKBACK,
  DESK_ANALYZE_MAX_BARS,
} from "./defaults";
import { buildDeskSmc } from "./smc";

describe("defaults", () => {
  it("exposes gold-first desk defaults", () => {
    assert.equal(DEFAULT_FOCUS_SYMBOL, "XAUUSD");
    assert.equal(DEFAULT_ANALYZE_SYMBOL, "XAUUSD");
    assert.deepEqual(DEFAULT_WATCHLIST, ["XAUUSD"]);
    assert.equal(MAX_WATCHLIST, 8);
    assert.equal(DEFAULT_WATCHLIST_TF, "h1");
    assert.equal(DEFAULT_ANALYZE_TF, "h1");
    assert.equal(DESK_ANALYZE_MAX_BARS, 2500);
  });

  it("has a lookback entry for every timeframe", () => {
    for (const tf of ["m5", "m15", "m30", "h1", "h2", "h4", "d1"] as const) {
      assert.equal(typeof DESK_LOOKBACK_DAYS[tf], "number");
      assert.equal(typeof DESK_ANALYZE_LOOKBACK[tf], "number");
    }
  });
});

describe("index re-exports", () => {
  it("surfaces the public desk API", () => {
    assert.equal(typeof deskIndex.parseWatchlistSymbols, "function");
    assert.equal(typeof deskIndex.parseTimeframe, "function");
    assert.equal(typeof deskIndex.buildSessionNow, "function");
    assert.equal(typeof deskIndex.parseCalendarScope, "function");
    assert.equal(typeof deskIndex.parseAnalyzeSymbol, "function");
    assert.equal(typeof deskIndex.parseCorrSymbols, "function");
    assert.equal(deskIndex.WATCHLIST_PREF_KEY, "desk:watchlist:symbols");
    assert.equal(deskIndex.DATA_SOURCE_PREF_KEY, "desk:dataSource");
    assert.deepEqual(deskIndex.DEFAULT_WATCHLIST, ["XAUUSD"]);
  });
});

// ── smc: only buildDeskSmc is exported (heavy IO). Exercise the error path. ──
const g = globalThis as any;
let savedFetch: typeof globalThis.fetch | undefined;

beforeEach(() => {
  savedFetch = g.fetch;
  g.fetch = async () => ({ ok: false, status: 500, json: async () => ({}) });
});
afterEach(() => {
  g.fetch = savedFetch;
});

describe("buildDeskSmc", () => {
  it("is an async function", () => {
    assert.equal(typeof buildDeskSmc, "function");
  });

  it("throws when the underlying series fetch fails", async () => {
    await assert.rejects(
      buildDeskSmc({ symbol: "USDCHF", timeframe: "h1", bypassCache: true }),
    );
  });

  it("throws with htf disabled ('none') when the fetch fails", async () => {
    await assert.rejects(
      buildDeskSmc({
        symbol: "USDCHF",
        timeframe: "h1",
        htfTimeframe: "none",
        bypassCache: true,
      }),
    );
  });
});
