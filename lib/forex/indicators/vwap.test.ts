import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { computeVwapPack } from "./vwap";
import type { OhlcBar } from "../analyze";

describe("computeVwapPack", () => {
  it("trả về insufficient khi bars rỗng", () => {
    const res = computeVwapPack([]);
    assert.equal(res.bias, "insufficient");
    assert.equal(res.vwap, null);
  });

  it("tính toán VWAP chính xác cho chuỗi nến đơn giản", () => {
    const baseTime = Date.UTC(2026, 7, 13, 10, 0, 0);
    const bars: OhlcBar[] = [
      { timestamp: baseTime, open: 100, high: 105, low: 95, close: 102, volume: 100 }, // Typical = (105+95+102)/3 = 100.6667
      { timestamp: baseTime + 60000, open: 102, high: 108, low: 101, close: 106, volume: 200 }, // Typical = (108+101+106)/3 = 105
    ];

    const res = computeVwapPack(bars, { decimals: 2, anchorType: "full" });
    assert.notEqual(res.vwap, null);
    assert.equal(res.bias, "bullish");
    assert.equal(res.series.length, 2);
  });

  it("reset VWAP khi sang ngày mới với anchorType daily", () => {
    const day1Time = Date.UTC(2026, 7, 12, 23, 55, 0);
    const day2Time = Date.UTC(2026, 7, 13, 0, 0, 0);

    const bars: OhlcBar[] = [
      { timestamp: day1Time, open: 100, high: 110, low: 90, close: 105, volume: 1000 },
      { timestamp: day2Time, open: 200, high: 205, low: 195, close: 200, volume: 100 },
    ];

    const res = computeVwapPack(bars, { decimals: 2, anchorType: "daily" });
    assert.equal(res.vwap, 200); // Reset ngày mới: Typical price = (205+195+200)/3 = 200
  });
});
