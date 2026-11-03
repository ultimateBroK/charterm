import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  ALL_TIMEFRAMES,
  DEFAULT_PINNED_TIMEFRAMES,
  canonicalTimeframeId,
  sortTimeframeIds,
  sortTimeframeItems,
  TimeframeItem,
} from "./timeframe-bar";

describe("TimeframeBar Component Tests", () => {
  it("ALL_TIMEFRAMES defines categories for minutes, hours, and macro", () => {
    assert.ok(ALL_TIMEFRAMES.length >= 12);
    const minuteTfs = ALL_TIMEFRAMES.filter((t) => t.category === "minute");
    const hourTfs = ALL_TIMEFRAMES.filter((t) => t.category === "hour");
    const dayTfs = ALL_TIMEFRAMES.filter((t) => t.category === "day");

    assert.ok(minuteTfs.some((t) => t.id === "m1"));
    assert.ok(minuteTfs.some((t) => t.id === "m3"));
    assert.ok(minuteTfs.some((t) => t.id === "m5"));
    assert.ok(minuteTfs.some((t) => t.id === "m15"));
    assert.ok(minuteTfs.some((t) => t.id === "m30"));

    assert.ok(hourTfs.some((t) => t.id === "h1"));
    assert.ok(hourTfs.some((t) => t.id === "h2"));
    assert.ok(hourTfs.some((t) => t.id === "h4"));
    assert.ok(hourTfs.some((t) => t.id === "h8"));

    assert.ok(dayTfs.some((t) => t.id === "d1"));
    assert.ok(dayTfs.some((t) => t.id === "w1"));
  });

  it("DEFAULT_PINNED_TIMEFRAMES matches standard TradingView pinned timeframes", () => {
    assert.deepEqual(DEFAULT_PINNED_TIMEFRAMES, ["m1", "m5", "m15", "m30", "h1", "h4", "d1"]);
  });

  describe("canonicalTimeframeId", () => {
    it("normalizes inverted aliases to canonical IDs", () => {
      assert.equal(canonicalTimeframeId("1m"), "m1");
      assert.equal(canonicalTimeframeId("3m"), "m3");
      assert.equal(canonicalTimeframeId("5m"), "m5");
      assert.equal(canonicalTimeframeId("15m"), "m15");
      assert.equal(canonicalTimeframeId("30m"), "m30");
      assert.equal(canonicalTimeframeId("1h"), "h1");
      assert.equal(canonicalTimeframeId("4h"), "h4");
      assert.equal(canonicalTimeframeId("1d"), "d1");
      assert.equal(canonicalTimeframeId("1w"), "w1");
    });

    it("handles uppercase input correctly", () => {
      assert.equal(canonicalTimeframeId("1M"), "m1");
      assert.equal(canonicalTimeframeId("1H"), "h1");
      assert.equal(canonicalTimeframeId("4H"), "h4");
      assert.equal(canonicalTimeframeId("1D"), "d1");
      assert.equal(canonicalTimeframeId("M5"), "m5");
      assert.equal(canonicalTimeframeId("H1"), "h1");
    });

    it("handles monthly aliases", () => {
      assert.equal(canonicalTimeframeId("mn"), "mn");
      assert.equal(canonicalTimeframeId("mn1"), "mn");
      assert.equal(canonicalTimeframeId("1mo"), "mn");
      assert.equal(canonicalTimeframeId("1month"), "mn");
      assert.equal(canonicalTimeframeId("month"), "mn");
    });

    it("falls back to h1 for null, undefined, or empty string", () => {
      assert.equal(canonicalTimeframeId(null), "h1");
      assert.equal(canonicalTimeframeId(undefined), "h1");
      assert.equal(canonicalTimeframeId(""), "h1");
      assert.equal(canonicalTimeframeId("   "), "h1");
    });
  });

  describe("sortTimeframeIds", () => {
    it("Case 1: fixes disordered timeframes from real-world screenshot", () => {
      // [ 5M ]  15M  1H  4H  1D  30M  3M  1M
      const disordered = ["m5", "m15", "h1", "h4", "d1", "m30", "m3", "m1"];
      const sorted = sortTimeframeIds(disordered);

      assert.deepEqual(sorted, [
        "m1",
        "m3",
        "m5",
        "m15",
        "m30",
        "h1",
        "h4",
        "d1",
      ]);
    });

    it("Case 2: normalizes and sorts mixed alias formats", () => {
      const mixedAliases = ["15m", "1h", "5m", "1d", "30m", "1m"];
      const sorted = sortTimeframeIds(mixedAliases);

      assert.deepEqual(sorted, ["m1", "m5", "m15", "m30", "h1", "d1"]);
    });

    it("deduplicates redundant items", () => {
      const withDuplicates = ["m1", "1m", "m5", "5m", "h1", "H1"];
      const sorted = sortTimeframeIds(withDuplicates);

      assert.deepEqual(sorted, ["m1", "m5", "h1"]);
    });

    it("places unknown timeframes at the end", () => {
      const withUnknown = ["h1", "unknown_tf", "m1"];
      const sorted = sortTimeframeIds(withUnknown);

      assert.equal(sorted[0], "m1");
      assert.equal(sorted[1], "h1");
      assert.equal(sorted[2], "unknown_tf");
    });
  });

  describe("sortTimeframeItems", () => {
    it("Case 3: correctly positions unpinned active timeframe in chronological order", () => {
      // Pinned: m1, m5, m15, m30, h1, h4, d1
      // Active unpinned: m3
      const pinnedItems = DEFAULT_PINNED_TIMEFRAMES.map(
        (id) => ALL_TIMEFRAMES.find((t) => t.id === id)!
      );
      const activeUnpinnedItem: TimeframeItem = ALL_TIMEFRAMES.find((t) => t.id === "m3")!;

      const merged = [...pinnedItems, activeUnpinnedItem];
      const visibleBarItems = sortTimeframeItems(merged);

      assert.equal(visibleBarItems.length, 8);
      // m3 should be at index 1 (between m1 and m5)
      assert.equal(visibleBarItems[0].id, "m1");
      assert.equal(visibleBarItems[1].id, "m3");
      assert.equal(visibleBarItems[2].id, "m5");
      assert.equal(visibleBarItems[3].id, "m15");
      assert.equal(visibleBarItems[4].id, "m30");
      assert.equal(visibleBarItems[5].id, "h1");
      assert.equal(visibleBarItems[6].id, "h4");
      assert.equal(visibleBarItems[7].id, "d1");
    });

    it("deduplicates items with identical canonical IDs", () => {
      const item1: TimeframeItem = { id: "m1", label: "1m", title: "1 phút", category: "minute" };
      const item2: TimeframeItem = { id: "1m", label: "1M", title: "1 phút", category: "minute" };
      const sorted = sortTimeframeItems([item1, item2]);

      assert.equal(sorted.length, 1);
      assert.equal(sorted[0].id, "m1");
    });
  });
});
