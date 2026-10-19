import { describe, it, expect } from "../test-compat";
import { scoreMarketConfluence } from "./interpret-confluence";
import type { InterpretInput } from "./interpret-schema";

describe("scoreMarketConfluence - Pure Price Action", () => {
  it("does not include lagging indicators (RSI, MACD, EMA, Bollinger, Divergence, Kalman, VWAP) in factors", () => {
    const input: InterpretInput = {
      symbol: "XAUUSD",
      timeframe: "m15",
      last: 4160.0,
      decimals: 2,
      indicators: {
        atr: { value: 5.0, pct: 0.12, overlay: [] },
        pivot: null,
        sr: {
          supports: [4150],
          resistances: [4180],
          method: "aio_pattern",
          swingLength: 5,
          levels: [],
        },
      },
      smc: {
        structure: [{ type: "bos", direction: "bull", level: 4150, time: "2026-10-17T10:00:00Z" }],
        fvg: [{ direction: "bull", top: 4155, bottom: 4152, mitigated: false, time: "2026-10-17T10:00:00Z" }],
        orderBlocks: [{ direction: "bull", top: 4150, bottom: 4146, status: "active", time: "2026-10-17T10:00:00Z" }],
        liquidity: [{ direction: "bull", side: "buy_side", level: 4180, swept: false, members: 3 }],
        premiumDiscount: {
          zone: "discount",
          position: 0.35,
          equilibrium: 4155,
          dealingRangeLow: 4130,
          dealingRangeHigh: 4180,
          levels: { ote618: 4145, ote705: 4141, ote79: 4136, fib50: 4155 },
        },
        nearestLevels: { support: 4150, resistance: 4180 },
        mtf: {
          htfTimeframe: "h4",
          htfBias: "bullish",
          ltfBias: "bullish",
          confluence: true,
          narrative: "HTF and LTF aligned bullish",
        },
        modelBrief: "Bullish SMC bias in discount",
      },
    };

    const res = scoreMarketConfluence(input);
    const factorIds = res.factors.map((f) => f.id);

    expect(factorIds).not.toContain("RSI");
    expect(factorIds).not.toContain("MACD");
    expect(factorIds).not.toContain("EMA");
    expect(factorIds).not.toContain("Bollinger");
    expect(factorIds).not.toContain("ADX");
    expect(factorIds).not.toContain("Divergence");
    expect(factorIds).not.toContain("VWAP");
    expect(factorIds).not.toContain("Kalman");
  });
});
