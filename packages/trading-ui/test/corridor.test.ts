import { expect, test } from "bun:test";
import { computePositionCorridor, formatSignedUsd } from "../src";

test("works with a minimal sell position and no broker metadata", () => {
  const metrics = computePositionCorridor({ type: "SELL", openPrice: 100, currentPrice: 98, sl: 101, tp: 96 });
  expect(metrics.rMultiple).toBe(2);
  expect(metrics.tpProgressPct).toBe(50);
  expect(formatSignedUsd(-0.001)).toBe("$0.00");
});

test("signed values use the requested precision even near zero", () => {
  expect(formatSignedUsd(-0.01, 1)).toBe("$0.0");
  expect(formatSignedUsd(0.004, 3)).toBe("+$0.004");
});
