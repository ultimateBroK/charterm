import { describe, expect, test } from "bun:test";
import { canMoveToBreakEven, partialCloseQuantity, proprBreakEvenPrice, proprNetPnl } from "./position-actions";
import { resolveProprAsset } from "./symbol-map";

describe("Propr position controls", () => {
  test("a break-even move must improve protection on every stop", () => {
    expect(canMoveToBreakEven(true, 100, 101, [0, 99])).toBe(true);
    expect(canMoveToBreakEven(false, 100, 99, [101])).toBe(true);
    expect(canMoveToBreakEven(true, 100, 99, [])).toBe(false);
    expect(canMoveToBreakEven(false, 100, 101, [])).toBe(false);
    expect(canMoveToBreakEven(true, 100, 102, [99, 101])).toBe(false);
    expect(canMoveToBreakEven(false, 100, 98, [100])).toBe(false);
    expect(canMoveToBreakEven(true, 100, NaN, [])).toBe(false);
  });

  test("partial reductions round down to size steps and leave a tradable remainder", () => {
    const gold = resolveProprAsset("XAUUSD");
    expect(partialCloseQuantity(2, 25, gold)).toBe(0.5);
    expect(partialCloseQuantity(0.023, 50, gold)).toBe(0.011);
    expect(partialCloseQuantity(0.023, 25, gold)).toBeNull();
    expect(partialCloseQuantity(0.023, 75, gold)).toBeNull();
    expect(partialCloseQuantity(0.019, 50, gold)).toBeNull();
    expect(partialCloseQuantity(0.02, 50, gold)).toBe(0.01);
    expect(partialCloseQuantity(2, 100, gold)).toBeNull();
    expect(partialCloseQuantity(5, 50, { minQuantity: 1, qtyStep: 1 })).toBe(2);
  });
});

test("Propr BE funds a taker exit at the actual stop price for both directions", () => {
  const entry = 3565.9;
  const qty = 2;
  for (const long of [true, false]) {
    const dir = long ? 1 : -1;
    for (const funding of [-0.25, 0, 0.45, 8.1]) {
      const costs = { paidFees: 1.5, funding, takerRate: 0.0005 };
      const stop = proprBreakEvenPrice(long, entry, qty, 2, costs)!;
      const net = (exit: number) => proprNetPnl(dir * (exit - entry) * qty, exit * qty, costs);
      expect(net(stop)).toBeGreaterThanOrEqual(-1e-9);
      expect(net(stop - dir * 0.01)).toBeLessThan(0);
      if (funding === -0.25) expect(stop).toBe(long ? 3568.56 : 3563.24);
    }
  }
});

test("Propr BE honors exact price boundaries and rejects invalid rates or volume", () => {
  const costs = { paidFees: 0.07, funding: -0.02, takerRate: 0 };
  expect(proprBreakEvenPrice(true, 100, 1, 2, costs)).toBe(100.09);
  expect(proprBreakEvenPrice(false, 100, 1, 2, costs)).toBe(99.91);
  expect(proprBreakEvenPrice(true, 100, 0, 2, costs)).toBeNull();
  expect(proprBreakEvenPrice(false, 100, 1, 2, { ...costs, takerRate: NaN })).toBeNull();
});
