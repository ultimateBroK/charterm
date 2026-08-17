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
    assert.ok(s.available.includes("EMA"));
    assert.ok(s.available.includes("MTF") || s.factors.some((f) => f.id === "MTF"));
    assert.ok(s.factors.some((f) => f.id === "ADX" && f.side === "bull"));
  });

  it("prefers wait scaffold when ADX weak and mixed MTF", () => {
    const s = scoreMarketConfluence(
      baseInput({
        trend: "sideways",
        indicators: {
          ...baseInput().indicators,
          ema: {
            ...baseInput().indicators.ema,
            alignment: "mixed",
          },
          classic: {
            ...baseInput().indicators.classic!,
            adx: {
              adx: 12,
              plusDi: 18,
              minusDi: 17,
              strength: "weak",
              bias: "neutral",
            },
            macd: {
              macd: 0,
              signal: 0,
              histogram: 0,
              cross: "none",
            },
          },
        },
        smc: {
          ...baseInput().smc,
          structure: [],
          fvg: [],
          orderBlocks: [],
          mtf: {
            htfTimeframe: "h4",
            htfBias: "bullish",
            ltfBias: "bearish",
            confluence: "conflicted",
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
    assert.ok(s.factors.some((f) => f.id === "ADX" && f.side === "neutral"));
  });

  it("lists missing oscillator layers when classic absent", () => {
    const input = baseInput();
    delete (input.indicators as { classic?: unknown }).classic;
    const s = scoreMarketConfluence(input);
    assert.ok(s.missing.includes("RSI"));
    assert.ok(s.missing.includes("MACD"));
    assert.ok(s.missing.includes("ADX"));
    assert.ok(!s.factors.some((f) => f.id === "RSI"));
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
    for (const id of ["Trend", "EMA", "ADX", "MTF", "Structure"]) {
      for (const f of s.factors.filter((x) => x.id === id)) {
        assert.equal(f.family, "trend", `${id} should be trend family`);
      }
    }
    assert.equal(s.factors.find((f) => f.id === "RSI")?.family, "momentum");
    assert.equal(s.factors.find((f) => f.id === "MACD")?.family, "momentum");
    assert.equal(s.factors.find((f) => f.id === "Pivot")?.family, "location");
    assert.equal(s.factors.find((f) => f.id === "Premium/Discount")?.family, "location");
    assert.equal(s.factors.find((f) => f.id === "ATR")?.family, "volatility");
  });

  it("gates the score toward wait in a ranging regime (weak ADX)", () => {
    const ranging = scoreMarketConfluence(
      baseInput({
        indicators: {
          ...baseInput().indicators,
          classic: {
            ...baseInput().indicators.classic!,
            adx: {
              ...baseInput().indicators.classic!.adx,
              adx: 12,
              plusDi: 18,
              minusDi: 17,
              strength: "weak",
              bias: "neutral",
            },
          },
        },
      }),
    );
    assert.equal(ranging.regime, "ranging");
    assert.ok(ranging.factors.some((f) => f.id === "Regime"));
    // Directional weights halved → score pulled back vs the trending same-setup
    assert.ok(ranging.score < scoreMarketConfluence(baseInput()).score);
  });

  it("downgrades RSI oversold against a strong bearish trend (trap, not signal)", () => {
    const s = scoreMarketConfluence(
      baseInput({
        trend: "down",
        indicators: {
          ...baseInput().indicators,
          ema: {
            ...baseInput().indicators.ema,
            alignment: "bearish_stack",
            priceVsEma: { above21: false, above34: false, above89: false },
          },
          classic: {
            ...baseInput().indicators.classic!,
            rsi: {
              ...baseInput().indicators.classic!.rsi,
              value: 28,
              zone: "oversold",
            },
            adx: {
              ...baseInput().indicators.classic!.adx,
              adx: 34,
              plusDi: 14,
              minusDi: 26,
              strength: "strong",
              bias: "bearish",
            },
          },
        },
        smc: {
          ...baseInput().smc,
          structure: [{ type: "choch", direction: "bear", level: 1.09 }],
        },
      }),
    );
    const rsi = s.factors.find((f) => f.id === "RSI");
    assert.equal(rsi?.side, "neutral");
    assert.equal(rsi?.weight, 0.4);
    assert.ok(
      (rsi?.detail ?? "").includes("hạ cấp") ||
        (rsi?.detail ?? "").includes("downgraded"),
    );
  });

  it("family confidence: ≥3 aligned families + trending regime → high", () => {
    const s = scoreMarketConfluence(baseInput());
    assert.equal(confluenceConfidence(s), "high");
  });

  it("family confidence is capped in a ranging regime", () => {
    const ranging = scoreMarketConfluence(
      baseInput({
        indicators: {
          ...baseInput().indicators,
          classic: {
            ...baseInput().indicators.classic!,
            adx: {
              ...baseInput().indicators.classic!.adx,
              adx: 12,
              strength: "weak",
              bias: "neutral",
            },
          },
        },
      }),
    );
    assert.notEqual(confluenceConfidence(ranging), "high");
  });

  it("single-family story can never reach high confidence", () => {
    // Only the trend family aligns (MTF 2.0) — momentum/location neutral.
    const s = scoreMarketConfluence(
      baseInput({
        indicators: {
          ...baseInput().indicators,
          classic: {
            ...baseInput().indicators.classic!,
            rsi: { ...baseInput().indicators.classic!.rsi, value: 50, zone: "neutral" },
            macd: {
              ...baseInput().indicators.classic!.macd,
              macd: 0,
              signal: 0,
              histogram: 0,
              cross: "none",
            },
          },
        },
        smc: {
          ...baseInput().smc,
          fvg: [],
          orderBlocks: [],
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
    assert.equal(s.familyAlignment.alignedBull, 1);
    assert.equal(confluenceConfidence(s), "low");
  });
});

describe("wired confirmation layers (VWAP / Divergence / Kalman / GARCH)", () => {
  const classicAny = (input: InterpretInput) =>
    input.indicators.classic as Record<string, unknown>;

  it("scores VWAP bias as a momentum factor", () => {
    const input = baseInput();
    classicAny(input).vwap = {
      anchorType: "daily",
      vwap: 1.084,
      upper1: 1.086,
      lower1: 1.082,
      upper2: 1.088,
      lower2: 1.08,
      bias: "bullish",
      position: "above_upper1",
    };
    const s = scoreMarketConfluence(input);
    const vwap = s.factors.find((f) => f.id === "VWAP");
    assert.equal(vwap?.side, "bull");
    assert.equal(vwap?.family, "momentum");
  });

  it("scores a fresh strong bullish divergence as confirmation", () => {
    const input = baseInput();
    classicAny(input).divergence = {
      items: [
        {
          type: "bullish_regular",
          indicator: "rsi",
          barIndex1: 10,
          barIndex2: 12,
          price1: 1.08,
          price2: 1.078,
          indicator1: 30,
          indicator2: 38,
          strength: "strong",
          description: "",
        },
      ],
      hasBullish: true,
      hasBearish: false,
      activeSummary: "RSI bullish_regular",
    };
    const s = scoreMarketConfluence(input);
    const div = s.factors.find((f) => f.id === "Divergence");
    assert.equal(div?.side, "bull");
    assert.equal(div?.weight, 1.2);
  });

  it("adds a Kalman trend factor when bars are long enough", () => {
    const bars = Array.from({ length: 40 }, (_, i) => ({
      open: 1.08 + i * 0.0002,
      high: 1.081 + i * 0.0002,
      low: 1.079 + i * 0.0002,
      close: 1.0805 + i * 0.0002,
    }));
    const s = scoreMarketConfluence(baseInput({ bars }));
    const kal = s.factors.find((f) => f.id === "Kalman");
    assert.ok(kal, "Kalman factor should exist");
    assert.equal(kal?.family, "trend");
    assert.equal(kal?.side, "bull");
  });

  it("flags GARCH low-vol as ranging even with strong ADX", () => {
    // Big swings early, dead-flat later → current vol far below long-run mean
    const bars = [
      ...Array.from({ length: 15 }, (_, i) => ({
        open: 1.08 + (i % 2) * 0.01,
        high: 1.09 + (i % 2) * 0.01,
        low: 1.075 + (i % 2) * 0.01,
        close: 1.08 + (i % 2) * 0.01,
      })),
      ...Array.from({ length: 15 }, () => ({
        open: 1.08,
        high: 1.08,
        low: 1.08,
        close: 1.08,
      })),
    ];
    const s = scoreMarketConfluence(baseInput({ bars }));
    assert.ok(s.factors.some((f) => f.id === "GARCH"));
    assert.equal(s.regime, "ranging"); // GARCH low overrides ADX strong
    assert.ok(s.factors.some((f) => f.id === "Regime"));
  });

  it("skips derived layers when bars are too short", () => {
    const s = scoreMarketConfluence(
      baseInput({ bars: Array.from({ length: 5 }, () => ({ open: 1.08, high: 1.081, low: 1.079, close: 1.0805 })) }),
    );
    assert.ok(!s.factors.some((f) => f.id === "Kalman"));
    assert.ok(!s.factors.some((f) => f.id === "GARCH"));
  });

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
    // baseInput bull OB is [1.080 – 1.082], ATR 0.0012, last 1.085.
    // Latest candle wicks to 1.0812 (inside the zone) and closes 1.083 (back
    // above it) → strong sweep + reclaim trigger.
    const bars = [
      { open: 1.085, high: 1.0855, low: 1.084, close: 1.0845 },
      { open: 1.0845, high: 1.085, low: 1.0812, close: 1.083 },
    ];
    const s = scoreMarketConfluence(baseInput({ bars }));
    const poi = s.factors.find((f) => f.id === "POI Rejection");
    assert.equal(poi?.side, "bull");
    assert.equal(poi?.weight, 1.2);
    assert.equal(poi?.family, "timing");
    assert.ok(
      s.poiRejections.some(
        (r) => r.rejected && r.zone.type === "ob" && r.strength === "strong",
      ),
    );
  });

  it("does not trigger POI Rejection when no candle entered a zone", () => {
    const bars = [
      { open: 1.085, high: 1.0855, low: 1.084, close: 1.0845 },
      { open: 1.0845, high: 1.086, low: 1.084, close: 1.0855 }, // never reaches OB
    ];
    const s = scoreMarketConfluence(baseInput({ bars }));
    assert.ok(!s.factors.some((f) => f.id === "POI Rejection"));
  });
});

