import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  computeLadderBounds,
  computeScenarioMetrics,
  formatPlanPrice,
  parseTradePlanSpec,
} from "./trade-plan-spec";

const REAL_THREAD_PLAN = JSON.stringify({
  symbol: "xauusd",
  tf: "m15",
  verdict: "WAIT",
  price: 3633.74,
  confidence: "low",
  conflict: "M15 BUY 93/100 ≠ H4/H1 giảm",
  sessionNote: "Đóng cửa sớm Noel",
  range: [3649.25, 3611.42],
  atr: 7.04,
  balance: 10000,
  defaultRiskPct: 0.5,
  scenarios: [
    {
      side: "SELL",
      entry: 3647.5,
      sl: 3653.5,
      tp: [3634, 3620],
      invalidate: "M15 > 3662.1",
    },
    {
      side: "BUY",
      entry: 3614,
      sl: 3602.5,
      tp: [3634, 3649],
      invalidate: "M15 < 3602",
    },
    {
      side: "WAIT",
      note: "Biên 3611–3649, thiếu M5 xác nhận",
    },
  ],
  triggers: [
    { side: "SELL", text: "M5 pin bar tại 3647–3649, đóng dưới 3646" },
    { side: "BUY", text: "M5 rút râu dưới 3613 rồi đóng trên 3615" },
    { side: "RISK", text: "Đêm Noel thanh khoản mỏng, hạ còn 0.5%" },
  ],
});

describe("trade-plan-spec", () => {
  it("returns null for empty, streaming, or invalid JSON", () => {
    assert.equal(parseTradePlanSpec(""), null);
    assert.equal(parseTradePlanSpec('{"symbol":"XAUUSD","verdict":"WAIT"'), null);
    assert.equal(parseTradePlanSpec('{"symbol":"XAUUSD","scenarios":[]}'), null);
    assert.equal(parseTradePlanSpec("[]"), null);
  });

  it("normalizes symbol, timeframe, ordered range bounds, and scenarios", () => {
    const spec = parseTradePlanSpec(REAL_THREAD_PLAN);
    assert.ok(spec);
    assert.equal(spec.symbol, "XAUUSD");
    assert.equal(spec.tf, "M15");
    assert.equal(spec.verdict, "WAIT");
    assert.equal(spec.confidence, "low");
    assert.deepEqual(spec.range, [3611.42, 3649.25]);
    assert.equal(spec.defaultRiskPct, 0.5);
    assert.equal(spec.scenarios.length, 3);
    assert.equal(spec.triggers.length, 3);
  });

  it("computes exact Gold pip distances, R:R, and floored lot sizing", () => {
    const spec = parseTradePlanSpec(REAL_THREAD_PLAN)!;
    const sell = spec.scenarios[0]!;
    const buy = spec.scenarios[1]!;

    const sell1pct = computeScenarioMetrics(spec.symbol, sell, 10_000, 1);
    assert.ok(sell1pct);
    assert.equal(sell1pct.distancePips, 60);
    assert.equal(sell1pct.lot, 0.16);
    assert.equal(Math.round(sell1pct.actualRiskUsd), 96);
    assert.deepEqual(sell1pct.rr, [2.3, 4.6]);

    const buy1pct = computeScenarioMetrics(spec.symbol, buy, 10_000, 1);
    assert.ok(buy1pct);
    assert.equal(buy1pct.distancePips, 115);
    assert.equal(buy1pct.lot, 0.08);
    assert.equal(Math.round(buy1pct.actualRiskUsd), 92);
    assert.deepEqual(buy1pct.rr, [1.7, 3]);

    const sellHalf = computeScenarioMetrics(spec.symbol, sell, 10_000, 0.5);
    assert.ok(sellHalf);
    assert.equal(sellHalf.lot, 0.08);
    assert.equal(Math.round(sellHalf.actualRiskUsd), 48);
  });

  it("drops invalid BUY/SELL scenarios missing entry/sl or equal entry/sl", () => {
    const spec = parseTradePlanSpec(
      JSON.stringify({
        symbol: "EURUSD",
        scenarios: [
          { side: "BUY", entry: 1.1, sl: 1.1, tp: [1.12] },
          { side: "SELL", entry: 1.1, sl: 1.105, tp: [1.09] },
        ],
      }),
    );
    assert.ok(spec);
    assert.equal(spec.scenarios.length, 1);
    assert.equal(spec.scenarios[0]?.side, "SELL");
    assert.equal(formatPlanPrice("EURUSD", 1.1), "1.10000");
    assert.equal(formatPlanPrice("USDJPY", 155.2), "155.200");
  });

  it("computes padded ladder bounds covering price, range, and focused scenario", () => {
    const spec = parseTradePlanSpec(REAL_THREAD_PLAN)!;
    const allBounds = computeLadderBounds(spec, "ALL");
    assert.ok(allBounds);
    assert.ok(allBounds.min < 3602.5);
    assert.ok(allBounds.max > 3653.5);

    const sellBounds = computeLadderBounds(spec, "SELL");
    assert.ok(sellBounds);
    assert.ok(sellBounds.min < 3611.42);
    assert.ok(sellBounds.max > 3653.5);
  });

  it("flags balanceIsDefault when balance is omitted", () => {
    const withBalance = parseTradePlanSpec(REAL_THREAD_PLAN)!;
    assert.equal(withBalance.balanceIsDefault, false);

    const withoutBalance = parseTradePlanSpec(
      JSON.stringify({
        symbol: "XAUUSD",
        scenarios: [{ side: "BUY", entry: 3614, sl: 3602.5, tp: [3634] }],
      }),
    )!;
    assert.equal(withoutBalance.balance, 10_000);
    assert.equal(withoutBalance.balanceIsDefault, true);
  });
});
