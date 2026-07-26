import assert from "node:assert/strict";
import test, { describe } from "node:test";

import { resolveForexSymbol } from "@/lib/forex/instruments";
import { fetchForexSeries } from "@/lib/forex/series-fetcher";
import { getDeskPrefs, setWatchlistPrefs } from "@/lib/desk/prefs";

describe("API Integration & Desk Services", () => {
  test("resolveForexSymbol maps aliases correctly", () => {
    assert.equal(resolveForexSymbol("gold"), "XAUUSD");
    assert.equal(resolveForexSymbol("xauusd"), "XAUUSD");
    assert.equal(resolveForexSymbol("eurusd"), "EURUSD");
    assert.equal(resolveForexSymbol("invalid_pair"), null);
  });

  test("getDeskPrefs returns valid default structure", () => {
    const prefs = getDeskPrefs();
    assert.ok(Array.isArray(prefs.symbols));
    assert.ok(prefs.symbols.includes("XAUUSD"));
    assert.equal(prefs.dataSource, "gate");
  });

  test("setWatchlistPrefs updates SQLite store", () => {
    setWatchlistPrefs(["XAUUSD", "EURUSD", "GBPUSD"]);
    const updated = getDeskPrefs();
    assert.deepEqual(updated.symbols, ["XAUUSD", "EURUSD", "GBPUSD"]);
  });

  test("fetchForexSeries fetches valid Gate series or handles cached data", async () => {
    const series = await fetchForexSeries({
      symbol: "XAUUSD",
      timeframe: "h1",
      maxChartBars: 10,
    });
    if ("error" in series) {
      assert.fail(`Expected series data but got error: ${series.error}`);
    } else {
      assert.equal(series.symbol, "XAUUSD");
      assert.equal(series.timeframe, "h1");
      assert.ok(Array.isArray(series.bars));
      assert.ok(series.bars.length > 0);
    }
  });
});
