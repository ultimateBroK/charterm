import assert from "node:assert/strict";
import { test } from "node:test";

import { evaluatePosition } from "./position-evaluator";
import type { OhlcBar } from "./analyze";

test("evaluatePosition correctly detects SELL TP hit when candle low touches TP", () => {
  const bars: OhlcBar[] = [
    { open: 4075, high: 4078, low: 4070, close: 4072, timestamp: 1000 },
    { open: 4072, high: 4075, low: 4066.25, close: 4068.94, timestamp: 2000 }, // Low (4066.25) <= TP (4068.08)
    { open: 4068.94, high: 4072, low: 4069, close: 4070.02, timestamp: 3000 }, // Price pulled back to 4070.02
  ];

  const result = evaluatePosition(
    bars,
    { type: "sell", entryPrice: 4108.0, tp: 4068.08, sl: 4120.0 },
    2,
  );

  assert.ok(result);
  assert.equal(result?.status, "TP_HIT");
  assert.equal(result?.hitPrice, 4066.25);
  assert.equal(result?.lowestLow, 4066.25);
  assert.equal(result?.highestHigh, 4078);
  assert.ok(result?.summaryVi.includes("ĐÃ ĐÓNG BẰNG TP"));
});

test("evaluatePosition correctly detects BUY TP hit when candle high touches TP", () => {
  const bars: OhlcBar[] = [
    { open: 2000, high: 2010, low: 1995, close: 2005, timestamp: 1000 },
    { open: 2005, high: 2025, low: 2004, close: 2020, timestamp: 2000 }, // High (2025) >= TP (2020)
  ];

  const result = evaluatePosition(
    bars,
    { type: "buy", entryPrice: 2000, tp: 2020, sl: 1990 },
    2,
  );

  assert.ok(result);
  assert.equal(result?.status, "TP_HIT");
  assert.equal(result?.hitPrice, 2025);
  assert.equal(result?.highestHigh, 2025);
});
