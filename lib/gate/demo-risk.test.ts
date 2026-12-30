import { describe, expect, test } from "bun:test";
import { contractCents, feeCents, lotSizeFromRisk, type Spec } from "./demo";

function makeXauSpec(partial: Partial<Spec> = {}): Spec {
  return {
    symbol: "XAUUSD",
    digits: 2,
    contract: 100,
    currency: "USD",
    fx: 1e8,
    minimumFee: 0,
    percentage: false,
    fee: 600_000, // $6/lot
    long: 0,
    short: 0,
    triple: 3,
    offset: 2,
    min: 1,
    max: 1000,
    step: 1,
    distance: 10,
    leverage: 100,
    leverages: [50, 100, 500],
    hedge: 0,
    fetched: 1_700_000_000_000,
    ...partial,
  };
}

describe("lotSizeFromRisk", () => {
  test("sizes XAUUSD lot so SL loss + commission stays within risk budget", () => {
    const spec = makeXauSpec();
    // Equity $10,000, risk 0.5% = $50 (5000 cents). Entry 3000.00, SL 2990.00 (1000 ticks = $10 move = $1000/lot).
    const lots = lotSizeFromRisk(spec, 300_000, 299_000, 1_000_000, 0.5, 100, 1_000_000, 1000);
    expect(lots).toBeGreaterThanOrEqual(spec.min);
    const totalRisk = contractCents(spec, 1000, lots) + feeCents(spec, lots);
    expect(totalRisk).toBeLessThanOrEqual(5000);
    // Next step would exceed the $50 risk budget
    const nextRisk = contractCents(spec, 1000, lots + 1) + feeCents(spec, lots + 1);
    expect(nextRisk).toBeGreaterThan(5000);
  });

  test("returns 0 for missing/equal SL, zero equity, or invalid risk%", () => {
    const spec = makeXauSpec();
    expect(lotSizeFromRisk(spec, 300_000, 0, 1_000_000, 0.5, 100, 1_000_000, 1000)).toBe(0);
    expect(lotSizeFromRisk(spec, 300_000, 300_000, 1_000_000, 0.5, 100, 1_000_000, 1000)).toBe(0);
    expect(lotSizeFromRisk(spec, 300_000, 299_000, 0, 0.5, 100, 1_000_000, 1000)).toBe(0);
    expect(lotSizeFromRisk(spec, 300_000, 299_000, 1_000_000, 0, 100, 1_000_000, 1000)).toBe(0);
    expect(lotSizeFromRisk(spec, 300_000, 299_000, 1_000_000, -1, 100, 1_000_000, 1000)).toBe(0);
  });

  test("caps lot size to free margin and contract maximum", () => {
    const spec = makeXauSpec({ fee: 0, max: 50 });
    // Very tight SL (1 tick) wants huge lots -> capped at max (50)
    const cappedMax = lotSizeFromRisk(spec, 300_000, 299_999, 10_000_000, 1, 500, 10_000_000, 50);
    expect(cappedMax).toBe(50);

    // Free margin only covers small lot at 1:10 leverage
    const cappedMargin = lotSizeFromRisk(spec, 300_000, 299_900, 10_000_000, 2, 10, 100_000, 1000);
    expect(cappedMargin).toBeGreaterThan(0);
    expect(contractCents(spec, 300_000, cappedMargin, 10)).toBeLessThanOrEqual(100_000);
  });

  test("respects non-unit volume step and returns 0 when budget < min lot risk", () => {
    const spec = makeXauSpec({ min: 10, step: 10, fee: 0 });
    // Budget $50, SL distance $1000/lot -> 0.05 lot < min 0.10 lot -> 0
    expect(lotSizeFromRisk(spec, 300_000, 299_000, 1_000_000, 0.5, 100, 1_000_000, 1000)).toBe(0);
    // Budget $250 -> 0.25 lot -> stepped down to 0.20 (20)
    expect(lotSizeFromRisk(spec, 300_000, 299_000, 5_000_000, 0.5, 100, 5_000_000, 1000)).toBe(20);
  });
});
