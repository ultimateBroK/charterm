import { describe, expect, it } from "bun:test";
import { labelledPeriods } from "./candles";

describe("candlestick-chart candles helpers", () => {
  it("insets first and last X-axis ticks when total >= 6 to prevent Y-axis label overlap", () => {
    const ticks = labelledPeriods(60, 600, 5);
    expect(ticks.length).toBeGreaterThanOrEqual(4);
    expect(ticks[0]).toBeGreaterThan(0);
    expect(ticks[ticks.length - 1]).toBeLessThan(59);
  });

  it("handles small datasets gracefully", () => {
    expect(labelledPeriods(0, 400)).toEqual([]);
    expect(labelledPeriods(3, 400, 3)).toEqual([0, 1, 2]);
  });
});
