import { describe, it, expect } from "bun:test";
import { evaluateTradeAgainstCandles } from "./candle-trade-evaluator";

describe("CandleTradeEvaluator", () => {
  it("detects buy TP hit", () => {
    const bars = [
      { open: 1.1, high: 1.105, low: 1.098, close: 1.102, timestamp: 1000 },
      { open: 1.102, high: 1.12, low: 1.101, close: 1.115, timestamp: 2000 },
    ];
    const res = evaluateTradeAgainstCandles({
      type: "buy",
      entryPrice: 1.1,
      tp: 1.118,
      sl: 1.09,
      bars,
      symbol: "EURUSD",
    });
    expect(res).not.toBeNull();
    expect(res?.status).toBe("TP_HIT");
    expect(res?.hitPrice).toBe(1.12);
    expect(res?.hitBarIndex).toBe(1);
  });

  it("detects sell SL hit", () => {
    const bars = [
      { open: 2000, high: 2010, low: 1990, close: 1995, timestamp: 1000 },
      { open: 1995, high: 2035, low: 1992, close: 2030, timestamp: 2000 },
    ];
    const res = evaluateTradeAgainstCandles({
      type: "sell",
      entryPrice: 2000,
      tp: 1950,
      sl: 2025,
      bars,
      symbol: "XAUUSD",
    });
    expect(res).not.toBeNull();
    expect(res?.status).toBe("SL_HIT");
    expect(res?.hitPrice).toBe(2035);
  });

  it("handles exactHitPrice option", () => {
    const bars = [
      { open: 2000, high: 2035, low: 1992, close: 2030, timestamp: 2000 },
    ];
    const res = evaluateTradeAgainstCandles({
      type: "sell",
      entryPrice: 2000,
      tp: 1950,
      sl: 2025,
      bars,
      symbol: "XAUUSD",
      exactHitPrice: true,
    });
    expect(res?.hitPrice).toBe(2025);
  });

  it("resolves ambiguity by closer level when both hit same bar", () => {
    const bars = [
      { open: 100, high: 110, low: 80, close: 95, timestamp: 1000 },
    ];
    // Entry 100, TP 108 (dist 8), SL 85 (dist 15) -> TP is closer
    const res = evaluateTradeAgainstCandles({
      type: "buy",
      entryPrice: 100,
      tp: 108,
      sl: 85,
      bars,
      resolveAmbiguityByCloser: true,
    });
    expect(res?.status).toBe("TP_HIT");
  });
});
