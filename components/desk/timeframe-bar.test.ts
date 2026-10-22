import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  ALL_TIMEFRAMES,
  DEFAULT_PINNED_TIMEFRAMES,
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
});
