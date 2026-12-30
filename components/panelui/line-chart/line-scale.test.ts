import { describe, expect, it } from "bun:test";
import { lineDomain } from "./line-scale";

describe("lineDomain", () => {
  it("anchors non-negative curves at 0 instead of snapping negative", () => {
    const [low, high] = lineDomain(
      [{ pnl: 0 }, { pnl: 9_085 }, { pnl: 122_983.75 }],
      ["pnl"],
      4,
      [0],
    );
    expect(low).toBe(0);
    expect(high).toBeGreaterThanOrEqual(122_983.75);
  });

  it("caps non-positive drawdown curves at 0 instead of snapping positive", () => {
    const [low, high] = lineDomain(
      [{ dd: 0 }, { dd: -5_000 }, { dd: -12_000 }],
      ["dd"],
      4,
      [0],
    );
    expect(high).toBe(0);
    expect(low).toBeLessThanOrEqual(-12_000);
  });

  it("keeps headroom on both sides when data crosses zero", () => {
    const [low, high] = lineDomain(
      [{ pnl: -10_000 }, { pnl: 50_000 }],
      ["pnl"],
      4,
      [0],
    );
    expect(low).toBeLessThan(-10_000);
    expect(high).toBeGreaterThan(50_000);
  });

  it("handles high-balance equity curves cleanly", () => {
    const [low, high] = lineDomain(
      [{ eq: 10_000_000 }, { eq: 10_015_921.25 }, { eq: 10_122_983.75 }],
      ["eq"],
      4,
      [10_000_000],
    );
    expect(low).toBeLessThanOrEqual(10_000_000);
    expect(low).toBeGreaterThan(9_900_000);
    expect(high).toBeGreaterThanOrEqual(10_122_983.75);
  });
});
