import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  scoreMarketConfluence,
  buildFallbackSignal,
  ensureThreeTargets,
  confluenceConfidence,
  type InterpretInput,
} from "./interpret";

function baseInput(over: Partial<InterpretInput> = {}): InterpretInput {
  const base: InterpretInput = {
    symbol: "EURUSD",
    timeframe: "h1",
    last: 1.085,
    decimals: 5,
    changePct: 0.12,
    trend: "up",
    indicators: {
      ema: {
        ema21: 1.084,
        ema34: 1.083,
        ema89: 1.08,
        alignment: "bullish_stack",
        priceVsEma: { above21: true, above34: true, above89: true },
        overlay: [],
      },
      classic: {
        rsi: { period: 14, value: 58, zone: "neutral" },
        macd: {
          macd: 0.0002,
          signal: 0.0001,
          histogram: 0.0001,
          cross: "bullish",
        },
        adx: {
          adx: 28,
          plusDi: 24,
          minusDi: 16,
          strength: "strong",
          bias: "bullish",
        },
        atr: { value: 0.0012, pct: 0.11 },
        bollinger: {
          upper: 1.09,
          middle: 1.085,
          lower: 1.08,
          percentB: 0.5,
          bandwidth: 0.9,
          position: "inside",
        },
        overlay: [],
      },
      pivot: {
        method: "fibonacci",
        pivot: 1.082,
        r1: 1.088,
        r2: 1.092,
        r3: 1.096,
        s1: 1.078,
        s2: 1.074,
        s3: 1.07,
        basis: {
          high: 1.09,
          low: 1.07,
          close: 1.085,
          period: "prior_day",
        },
      },
      sr: {
        supports: [1.08, 1.075],
        resistances: [1.09, 1.095],
        method: "aio_pattern",
        swingLength: 5,
      },
    },
    smc: {
      structure: [{ type: "bos", direction: "bull", level: 1.083 }],
      fvg: [{ direction: "bull", top: 1.084, bottom: 1.082, mitigated: false }],
      orderBlocks: [
        {
          direction: "bull",
          top: 1.082,
          bottom: 1.08,
          status: "active",
        },
      ],
      liquidity: [
        { side: "buy_side", level: 1.092, swept: false, members: 3 },
      ],
      premiumDiscount: {
        zone: "discount",
        position: 0.35,
        equilibrium: 1.086,
        dealingRangeHigh: 1.095,
        dealingRangeLow: 1.077,
        impulse: "up",
        levels: { ote618: 1.081, ote705: 1.08, fib50: 1.086 },
      },
      nearestLevels: { support: 1.08, resistance: 1.09 },
      mtf: {
        htfTimeframe: "h4",
        htfBias: "bullish",
        ltfBias: "bullish",
        confluence: "aligned_bull",
      },
      modelBrief: "test",
      bars: 200,
    },
  };
  return {
    ...base,
    ...over,
    indicators: { ...base.indicators, ...over.indicators },
    smc: { ...base.smc, ...over.smc },
  };
}

describe("scoreMarketConfluence", () => {
  it("scores bullish multi-layer setup with positive net", () => {
    const s = scoreMarketConfluence(baseInput());
    assert.ok(s.bull > s.bear);
    assert.ok(s.net >= 1.5);
    assert.ok(s.available.includes("MTF") || s.factors.some((f) => f.id === "MTF"));
  });

  it("prefers wait scaffold when mixed MTF and equilibrium location", () => {
    const s = scoreMarketConfluence(
      baseInput({
        trend: "sideways",
        smc: {
          ...baseInput().smc,
          structure: [],
          fvg: [],
          orderBlocks: [],
          mtf: {
            htfTimeframe: "h4",
            htfBias: "bullish",
            ltfBias: "bearish",
            confluence: false,
          },
          premiumDiscount: {
            zone: "equilibrium",
            position: 0.5,
            equilibrium: 1.086,
            dealingRangeHigh: 1.095,
            dealingRangeLow: 1.077,
            levels: { ote618: 1.081, ote705: 1.08, fib50: 1.086 },
          },
        },
      }),
    );
    assert.ok(Math.abs(s.net) < 3);
    assert.equal(s.regime, "ranging");
  });

  it("generates structured fallback signal via buildFallbackSignal", () => {
    const input = baseInput();
    const pre = scoreMarketConfluence(input);
    const fallback = buildFallbackSignal(input, pre);
    assert.equal(fallback.signal, "buy");
    assert.ok(fallback.confluence.length >= 2);
    assert.ok(fallback.reasons.length >= 2);
    assert.ok(fallback.tradePlan.bias);
    assert.equal(fallback.model, "heuristic-fallback");
  });

  it("adapts factor details and fallback output according to locale", () => {
    const inputVi = baseInput({ locale: "vi" });
    const scoreVi = scoreMarketConfluence(inputVi);
    const fallbackVi = buildFallbackSignal(inputVi, scoreVi);
    assert.equal(fallbackVi.locale, "vi");
    assert.ok(fallbackVi.headline.includes("Tín hiệu"));
    assert.ok(scoreVi.factors.some((f) => f.detail.includes("Xu hướng") || f.detail.includes("tăng") || f.detail.includes("giảm")));

    const inputEn = baseInput({ locale: "en" });
    const scoreEn = scoreMarketConfluence(inputEn);
    const fallbackEn = buildFallbackSignal(inputEn, scoreEn);
    assert.equal(fallbackEn.locale, "en");
    assert.ok(fallbackEn.headline.includes("BUY Signal"));
    assert.ok(scoreEn.factors.some((f) => f.detail.includes("Price trend=")));
  });

  it("evaluates Price Action pinbar patterns and structure when bars provided", () => {
    const bars = [
      { open: 1.08, high: 1.085, low: 1.078, close: 1.084 },
      { open: 1.084, high: 1.086, low: 1.08, close: 1.082 },
      { open: 1.082, high: 1.088, low: 1.081, close: 1.086 },
      { open: 1.086, high: 1.087, low: 1.083, close: 1.085 },
      // Bullish Pinbar (long lower wick, close near high)
      { open: 1.085, high: 1.086, low: 1.072, close: 1.0855 },
    ];
    const input = baseInput({ bars });
    const score = scoreMarketConfluence(input);
    assert.ok(score.available.includes("Price Action"));
    assert.ok(score.factors.some((f) => f.id === "Price Action" && f.side === "bull"));
  });
});

describe("ensureThreeTargets — context-only targets", () => {
  it("keeps valid LLM targets and the nearest real resistance for buy", () => {
    const out = ensureThreeTargets(
      ["1.1200", "1.1350"],
      "buy",
      1.1,
      5,
      1.08,
      1.125,
    );
    assert.deepEqual(out, ["1.12000", "1.12500", "1.13500"]);
  });

  it("returns an empty list instead of fabricating prices when no level exists", () => {
    // Old behavior invented T1/T2/T3 as last ± riskStep — a fabricated price
    // that later polluted backtest TP. Now: no context level → no targets.
    assert.deepEqual(ensureThreeTargets([], "buy", 1.1, 5), []);
    assert.deepEqual(ensureThreeTargets([], "sell", 1.1, 5), []);
  });

  it("drops LLM targets that lie on the wrong side of last", () => {
    const out = ensureThreeTargets(["1.08", "1.12"], "buy", 1.1, 5);
    assert.deepEqual(out, ["1.12000"]); // 1.08 is below last → invalid for buy
  });

  it("adds the nearest real support as a target for sell", () => {
    const out = ensureThreeTargets([], "sell", 1.1, 5, 1.085, 1.12);
    assert.deepEqual(out, ["1.08500"]);
  });

  it("returns no targets for wait", () => {
    assert.deepEqual(ensureThreeTargets(["1.2"], "wait", 1.1, 5), []);
  });

  it("caps at 3 targets and de-dupes near-identical levels", () => {
    const out = ensureThreeTargets(
      ["1.1200", "1.1205", "1.1300", "1.1400"],
      "buy",
      1.1,
      5,
      1.08,
      1.1201, // within 0.05% of 1.1200 → deduped
    );
    assert.equal(out.length, 3);
    assert.deepEqual(out, ["1.12000", "1.13000", "1.14000"]);
  });
});

describe("factor families, regime gate & family confidence", () => {
  it("assigns orthogonal families to factors", () => {
    const s = scoreMarketConfluence(baseInput());
    for (const id of ["Trend", "MTF", "Structure"]) {
      for (const f of s.factors.filter((x) => x.id === id)) {
        assert.equal(f.family, "structure", `${id} should be structure family`);
      }
    }
    assert.equal(s.factors.find((f) => f.id === "Pivot")?.family, "poi_liquidity");
    assert.equal(s.factors.find((f) => f.id === "Premium/Discount")?.family, "location");
    assert.equal(s.factors.find((f) => f.id === "OB")?.family, "poi_liquidity");
    assert.equal(s.factors.find((f) => f.id === "FVG")?.family, "poi_liquidity");
  });

  it("gates the score in a ranging regime", () => {
    const ranging = scoreMarketConfluence(
      baseInput({
        trend: "sideways",
        smc: {
          ...baseInput().smc,
          structure: [],
          mtf: {
            htfTimeframe: "h4",
            htfBias: "neutral",
            ltfBias: "neutral",
            confluence: true,
          },
          premiumDiscount: {
            zone: "equilibrium",
            position: 0.5,
            equilibrium: 1.086,
            dealingRangeHigh: 1.095,
            dealingRangeLow: 1.077,
            impulse: "up",
            levels: { ote618: 1.081, ote705: 1.08, fib50: 1.086 },
          },
        },
      }),
    );
    assert.equal(ranging.regime, "ranging");
    // Directional weights damped in ranging regime
    assert.ok(ranging.score <= scoreMarketConfluence(baseInput()).score);
  });

  it("downgrades counter-trend candlestick without POI rejection", () => {
    const s = scoreMarketConfluence(
      baseInput({
        trend: "down",
        smc: {
          ...baseInput().smc,
          orderBlocks: [],
          fvg: [],
          premiumDiscount: null,
          structure: [{ type: "choch", direction: "bear", level: 1.09 }],
          mtf: {
            htfTimeframe: "h4",
            htfBias: "bearish",
            ltfBias: "bearish",
            confluence: true,
          },
        },
        bars: [
          { open: 1.09, high: 1.092, low: 1.085, close: 1.086 },
          { open: 1.086, high: 1.087, low: 1.082, close: 1.083 },
          { open: 1.083, high: 1.084, low: 1.08, close: 1.081 },
          { open: 1.081, high: 1.082, low: 1.078, close: 1.079 },
          // Bullish Pinbar against strong bear MTF
          { open: 1.079, high: 1.08, low: 1.07, close: 1.0795 },
        ],
      }),
    );
    const pa = s.factors.find((f) => f.id === "Price Action");
    assert.ok(pa);
    assert.equal(pa?.side, "neutral");
    assert.ok(
      (pa?.detail ?? "").includes("hạ cấp") ||
        (pa?.detail ?? "").includes("downgraded"),
    );
  });

  it("family confidence: ≥3 aligned families + trending regime → high", () => {
    const s = scoreMarketConfluence(baseInput());
    assert.equal(confluenceConfidence(s), "high");
  });

  it("family confidence is capped in a ranging regime", () => {
    const ranging = scoreMarketConfluence(
      baseInput({
        trend: "sideways",
        smc: {
          ...baseInput().smc,
          structure: [],
          mtf: {
            htfTimeframe: "h4",
            htfBias: "neutral",
            ltfBias: "neutral",
            confluence: true,
          },
          premiumDiscount: {
            zone: "equilibrium",
            position: 0.5,
            equilibrium: 1.086,
            dealingRangeHigh: 1.095,
            dealingRangeLow: 1.077,
            impulse: "up",
            levels: { ote618: 1.081, ote705: 1.08, fib50: 1.086 },
          },
        },
      }),
    );
    assert.notEqual(confluenceConfidence(ranging), "high");
  });

  it("single-family story can never reach high confidence", () => {
    const s = scoreMarketConfluence(
      baseInput({
        smc: {
          ...baseInput().smc,
          fvg: [],
          orderBlocks: [],
          liquidity: [],
          nearestLevels: { support: undefined, resistance: undefined },
          mtf: {
            htfTimeframe: "h4",
            htfBias: "bullish",
            ltfBias: "bullish",
            confluence: true,
          },
          premiumDiscount: {
            zone: "equilibrium",
            position: 0.5,
            equilibrium: 1.086,
            dealingRangeHigh: 1.095,
            dealingRangeLow: 1.077,
            impulse: "up",
            levels: { ote618: 1.081, ote705: 1.08, fib50: 1.086 },
          },
        },
      }),
    );
    assert.notEqual(confluenceConfidence(s), "high");
  });
});

describe("pure price action confirmation layers (POI Rejection & Sessions)", () => {
  it("scores session killzone timing as a neutral timing factor", () => {
    const s = scoreMarketConfluence(
      baseInput({
        sessions: { activeKillzones: ["london"], silverBulletActive: true },
      }),
    );
    const sess = s.factors.find((f) => f.id === "Sessions");
    assert.equal(sess?.side, "neutral");
    assert.equal(sess?.family, "timing");
    assert.ok(s.available.includes("Sessions"));
  });

  it("scores Silver Bullet window without killzone labels", () => {
    const s = scoreMarketConfluence(
      baseInput({ sessions: { silverBulletActive: true } }),
    );
    const sess = s.factors.find((f) => f.id === "Sessions");
    assert.equal(sess?.weight, 0.8);
  });

  it("adds a POI Rejection trigger when a candle reclaims a bull OB", () => {
    const bars = [
      { open: 1.085, high: 1.0855, low: 1.084, close: 1.0845 },
      { open: 1.0845, high: 1.085, low: 1.0812, close: 1.083 },
    ];
    const s = scoreMarketConfluence(baseInput({ bars }));
    const poi = s.factors.find((f) => f.id === "POI Rejection");
    assert.equal(poi?.side, "bull");
    assert.equal(poi?.weight, 1.2);
    assert.equal(poi?.family, "poi_liquidity");
    assert.ok(
      s.poiRejections.some(
        (r) => r.rejected && r.zone.type === "ob" && r.strength === "strong",
      ),
    );
  });

  it("does not trigger POI Rejection when no candle entered a zone", () => {
    const bars = [
      { open: 1.085, high: 1.0855, low: 1.084, close: 1.0845 },
      { open: 1.0845, high: 1.086, low: 1.084, close: 1.0855 },
    ];
    const s = scoreMarketConfluence(baseInput({ bars }));
    assert.ok(!s.factors.some((f) => f.id === "POI Rejection"));
  });
});

