import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { analyzeBars } from "./analyze";
import { resolveForexSymbol } from "./instruments";

describe("resolveForexSymbol", () => {
  it("resolves common aliases", () => {
    assert.equal(resolveForexSymbol("xauusd"), "XAUUSD");
    assert.equal(resolveForexSymbol("Gold"), "XAUUSD");
    assert.equal(resolveForexSymbol("eur/usd"), "EURUSD");
    assert.equal(resolveForexSymbol("cable"), "GBPUSD");
  });

  it("resolves majors and crosses", () => {
    assert.equal(resolveForexSymbol("usdjpy"), "USDJPY");
    assert.equal(resolveForexSymbol("EURJPY"), "EURJPY");
    assert.equal(resolveForexSymbol("silver"), "XAGUSD");
  });

  it("rejects unknown", () => {
    assert.equal(resolveForexSymbol("unknown_pair"), null);
    assert.equal(resolveForexSymbol("btc"), "BTCUSD");
    assert.equal(resolveForexSymbol("eth"), "ETHUSD");
  });
});

describe("analyzeBars", () => {
  it("computes trend and change", () => {
    const bars = [
      { timestamp: 1, open: 100, high: 101, low: 99, close: 100 },
      { timestamp: 2, open: 100, high: 103, low: 100, close: 102 },
      { timestamp: 3, open: 102, high: 105, low: 101, close: 104 },
    ];
    const a = analyzeBars(bars);
    assert.ok(a);
    assert.equal(a!.last, 104);
    assert.equal(a!.trend, "up");
    assert.ok(a!.changePct > 0);
  });
});
