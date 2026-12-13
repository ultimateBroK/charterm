import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  f_supersmoother,
  computeAtr,
  computeTwinTrendVolatility,
  computeAnchoredVwap,
  computeEmaPack,
  computeOrderFlowSession,
  computeSmcOrderBlocks,
  computeHtfLevels,
  computeIctKillzones,
  computeMtfDashboard,
  type SuiteBar,
} from "./suite-engine";

// Generate 40 synthetic trending then reversing bars
function generateSampleBars(basePrice = 2000): SuiteBar[] {
  const bars: SuiteBar[] = [];
  let price = basePrice;
  const baseTime = 1710000000; // ~ March 2024

  // 20 bars uptrend
  for (let i = 0; i < 20; i++) {
    const open = price;
    const high = open + 10 + (i % 3);
    const low = open - 3;
    const close = open + 7;
    bars.push({
      time: baseTime + i * 900, // 15m intervals
      open,
      high,
      low,
      close,
      volume: 1000 + i * 50,
    });
    price = close;
  }

  // 20 bars downtrend
  for (let i = 20; i < 40; i++) {
    const open = price;
    const high = open + 3;
    const low = open - 12 - (i % 3);
    const close = open - 8;
    bars.push({
      time: baseTime + i * 900,
      open,
      high,
      low,
      close,
      volume: 1200 + i * 30,
    });
    price = close;
  }

  return bars;
}

describe("Indicator Suite Engine Unit Tests", () => {
  const bars = generateSampleBars();

  it("f_supersmoother filters price series without NaN", () => {
    const src = bars.map((b) => b.close);
    const smoothed = f_supersmoother(src, 3);
    assert.equal(smoothed.length, src.length);
    for (const v of smoothed) {
      assert.ok(Number.isFinite(v), "Smoothed value must be finite number");
    }
  });

  it("computeAtr calculates Wilder's ATR correctly", () => {
    const atr = computeAtr(bars, 10);
    assert.equal(atr.length, bars.length);
    assert.ok(atr[0]! > 0, "Initial ATR > 0");
    for (const v of atr) {
      assert.ok(Number.isFinite(v) && v > 0, "ATR must be positive finite");
    }
  });

  it("computeTwinTrendVolatility produces signal directions and trailing stop line", () => {
    const res = computeTwinTrendVolatility(bars, {
      atrLen: 5,
      sensitivity: 2.0,
    });
    assert.equal(res.signalDirs.length, bars.length);
    assert.equal(res.trailStops.length, bars.length);
    // In our generated data, bars initially trend up, then down
    assert.ok(res.signalDirs.includes(1), "Must detect uptrend");
    assert.ok(res.signalDirs.includes(-1), "Must detect downtrend");
  });

  it("computeAnchoredVwap calculates VWAP and StdDev bands", () => {
    const vwapRes = computeAnchoredVwap(bars, { anchor: "Daily", stdevMult: 1.5 });
    assert.equal(vwapRes.vwap.length, bars.length);
    assert.equal(vwapRes.upperBand.length, bars.length);
    assert.equal(vwapRes.lowerBand.length, bars.length);

    for (let i = 0; i < bars.length; i++) {
      assert.ok(vwapRes.upperBand[i]!.value >= vwapRes.vwap[i]!.value);
      assert.ok(vwapRes.lowerBand[i]!.value <= vwapRes.vwap[i]!.value);
    }
  });

  it("computeEmaPack computes EMA 89", () => {
    const ema = computeEmaPack(bars);
    assert.equal(ema.ema89.length, bars.length);
    assert.ok(Number.isFinite(ema.ema89[bars.length - 1]!.value));
  });

  it("computeOrderFlowSession calculates POC, VAH, VAL", () => {
    const ofRes = computeOrderFlowSession(bars, { anchor: "Daily", vaPct: 70 });
    assert.ok(ofRes.currentSession != null, "Must have current session");
    const s = ofRes.currentSession!;
    assert.ok(s.vah >= s.poc, `VAH (${s.vah}) >= POC (${s.poc})`);
    assert.ok(s.poc >= s.val, `POC (${s.poc}) >= VAL (${s.val})`);
  });

  it("computeSmcOrderBlocks identifies OB and Breakers", () => {
    const smc = computeSmcOrderBlocks(bars, { swingLen: 3, maxCount: 3 });
    assert.ok(Array.isArray(smc.bullObs));
    assert.ok(Array.isArray(smc.bearObs));
    assert.ok(Array.isArray(smc.bullBbs));
    assert.ok(Array.isArray(smc.bearBbs));
  });

  it("computeSmcOrderBlocks anchors to opposing candle, refines spike wicks, tracks mitigation, and flips Breakers at break bar", () => {
    const startSec = 1710000000;
    const seq = [
      // 0..8: form swing high at bar 4 (high = 110)
      { open: 102, high: 104, low: 101, close: 103 },
      { open: 103, high: 106, low: 102, close: 105 },
      { open: 105, high: 108, low: 104, close: 107 },
      { open: 107, high: 109, low: 106, close: 108 },
      { open: 108, high: 110, low: 107, close: 107.5 }, // pivot high = 110
      { open: 107.5, high: 108.5, low: 106, close: 106.5 },
      { open: 106.5, high: 107.5, low: 105, close: 105.5 },
      { open: 105.5, high: 106.5, low: 104, close: 104.5 },
      // 8: opposing bearish candle at swing low with spike wick -> refined to body & MT
      { open: 104.5, high: 105.0, low: 92.0, close: 101.0 }, // bar 8: body 101..104.5, MT = 102.75
      // 9: strong bullish break above 110 (must NOT select bar 9 itself as OB)
      { open: 101.2, high: 112.0, low: 101.0, close: 111.5 },
      // 10..11: price stays above, then bar 11 dips to MT (102.75) without closing below bottom -> mitigated OB
      { open: 111.5, high: 113.0, low: 108.0, close: 110.0 },
      { open: 110.0, high: 110.5, low: 102.4, close: 105.0 },
    ].map((c, idx) => ({ timestamp: (startSec + idx * 300) * 1000, ...c, volume: 100 }));

    const resMit = computeSmcOrderBlocks(seq, { swingLen: 3, timeframe: "m5", maxCount: 4 });
    assert.equal(resMit.bullObs.length, 1);
    const bullOb = resMit.bullObs[0]!;
    assert.equal(bullOb.startTime, startSec + 8 * 300);
    assert.equal(bullOb.top, 104.5);
    assert.equal(bullOb.bottom, 101.0);
    assert.equal(bullOb.mid, 102.75);
    assert.equal(bullOb.mitigated, true);

    // Next bar closes below bullOb.bottom -> converts into -BB anchored at flip bar
    const withFlip = [
      ...seq,
      { timestamp: (startSec + 12 * 300) * 1000, open: 105.0, high: 105.5, low: 99.5, close: 100.0, volume: 120 },
    ];
    const resFlip = computeSmcOrderBlocks(withFlip, { swingLen: 3, timeframe: "m5", maxCount: 4 });
    assert.equal(resFlip.bullObs.length, 0);
    assert.equal(resFlip.bearBbs.length, 1);
    assert.equal(resFlip.bearBbs[0]!.startTime, startSec + 12 * 300);
    assert.equal(resFlip.bearBbs[0]!.isBreaker, true);
  });

  it("computeHtfLevels extracts previous day and week high/low", () => {
    const htf = computeHtfLevels(bars);
    assert.ok(typeof htf === "object");
  });

  it("computeIctKillzones identifies session windows", () => {
    const kz = computeIctKillzones(bars);
    assert.ok(Array.isArray(kz));
  });

  it("computeMtfDashboard computes multi-timeframe consensus rating", () => {
    const mtf = computeMtfDashboard(bars);
    assert.equal(mtf.totalCount, 10);
    assert.equal(mtf.timeframes.length, 10);
    assert.ok(mtf.scorePct >= 0 && mtf.scorePct <= 100);
    assert.ok(mtf.ratingText.length > 0);
  });

  it("computeMtfDashboard provides independent EMA 89 trend and chart timeframe scale", () => {
    const mtfH1 = computeMtfDashboard(bars, { timeframe: "h1", decimals: 2 });
    assert.equal(mtfH1.totalCount, 10);
    const h1Badge = mtfH1.timeframes.find((t) => t.name === "1H");
    assert.ok(h1Badge != null);
    assert.ok(mtfH1.ema89Trend != null);
    assert.ok(typeof mtfH1.ema89Trend.isAbove === "boolean");
    assert.ok(typeof mtfH1.ema89Trend.emaValue === "number");
  });

  it("computeMtfDashboard incorporates htfBars for 1D macro consensus", () => {
    const fakeHtf = [
      { time: 1710000000, open: 2100, high: 2150, low: 2090, close: 2140 },
      { time: 1710086400, open: 2140, high: 2180, low: 2130, close: 2170 },
      { time: 1710172800, open: 2170, high: 2200, low: 2160, close: 2190 },
      { time: 1710259200, open: 2190, high: 2220, low: 2180, close: 2210 },
      { time: 1710345600, open: 2210, high: 2240, low: 2200, close: 2235 },
      { time: 1710432000, open: 2235, high: 2260, low: 2220, close: 2250 },
    ];
    const mtf = computeMtfDashboard(bars, { timeframe: "m15", htfBars: fakeHtf });
    const d1Badge = mtf.timeframes.find((t) => t.name === "1D");
    assert.ok(d1Badge != null);
    assert.equal(d1Badge.isBull, true);
  });

  it("computes pure MTF consensus without overriding by chart EMA 89", () => {
    // Generate 40 bars in a strong downtrend
    const downtrendBars: SuiteBar[] = [];
    let price = 3000;
    const baseTime = 1710000000;
    for (let i = 0; i < 40; i++) {
      const open = price;
      const close = open - 15;
      const high = open + 2;
      const low = close - 2;
      downtrendBars.push({
        time: baseTime + i * 3600, // 1H bars
        open,
        high,
        low,
        close,
        volume: 1000,
      });
      price = close;
    }

    const mtf = computeMtfDashboard(downtrendBars, { timeframe: "h1" });
    assert.ok(mtf.ema89Trend != null);
    assert.equal(mtf.ema89Trend.isAbove, false, "Must be below EMA 89");
    assert.ok(mtf.bullCount <= 2, "Downtrend should have low bull count");
    assert.ok(
      mtf.ratingText.includes("GIẢM") || mtf.ratingText.includes("SIÊU GIẢM"),
      `Pure MTF consensus should reflect downtrend: got ${mtf.ratingText}`
    );
  });

  it("incorporates h4Bars for 4H and 8H scales when on lower timeframes", () => {
    // Bearish H4 series
    const fakeH4 = [
      { time: 1710000000, open: 2200, high: 2210, low: 2180, close: 2185 },
      { time: 1710014400, open: 2185, high: 2190, low: 2160, close: 2165 },
      { time: 1710028800, open: 2165, high: 2170, low: 2140, close: 2145 },
      { time: 1710043200, open: 2145, high: 2150, low: 2120, close: 2125 },
      { time: 1710057600, open: 2125, high: 2130, low: 2100, close: 2105 },
      { time: 1710072000, open: 2105, high: 2110, low: 2080, close: 2085 },
    ];

    // Lower timeframe bars with a minor short-term bounce
    const m1Bars: SuiteBar[] = [];
    for (let i = 0; i < 20; i++) {
      m1Bars.push({
        time: 1710072000 + i * 60,
        open: 2085 + i,
        high: 2085 + i + 1,
        low: 2085 + i - 1,
        close: 2085 + i + 0.5,
        volume: 100,
      });
    }

    const mtf = computeMtfDashboard(m1Bars, { timeframe: "m1", h4Bars: fakeH4 });
    const h4Badge = mtf.timeframes.find((t) => t.name === "4H");
    assert.ok(h4Badge != null);
    // 4H badge must reflect fakeH4 bearishness, not the M1 bounce
    assert.equal(h4Badge.isBull, false, "4H scale should be bearish from h4Bars");
  });

  it("detects signal conflict when current timeframe contradicts HTF consensus", () => {
    // HTF bars heavily bearish
    const fakeHtf = [
      { time: 1710000000, open: 2200, high: 2210, low: 2150, close: 2160 },
      { time: 1710086400, open: 2160, high: 2170, low: 2100, close: 2110 },
      { time: 1710172800, open: 2110, high: 2120, low: 2050, close: 2060 },
      { time: 1710259200, open: 2060, high: 2070, low: 2000, close: 2010 },
      { time: 1710345600, open: 2010, high: 2020, low: 1950, close: 1960 },
    ];
    const fakeH4 = [
      { time: 1710000000, open: 2100, high: 2110, low: 2080, close: 2085 },
      { time: 1710014400, open: 2085, high: 2090, low: 2060, close: 2065 },
      { time: 1710028800, open: 2065, high: 2070, low: 2040, close: 2045 },
      { time: 1710043200, open: 2045, high: 2050, low: 2020, close: 2025 },
      { time: 1710057600, open: 2025, high: 2030, low: 2000, close: 2005 },
    ];

    // Chart bars on M5 showing a local breakout (bullish)
    const m5Bars: SuiteBar[] = [];
    for (let i = 0; i < 30; i++) {
      m5Bars.push({
        time: 1710057600 + i * 300,
        open: 2000 + i * 2,
        high: 2000 + i * 2 + 2,
        low: 2000 + i * 2 - 1,
        close: 2000 + i * 2 + 1.5,
        volume: 500,
      });
    }

    const mtf = computeMtfDashboard(m5Bars, { timeframe: "m5", htfBars: fakeHtf, h4Bars: fakeH4 });
    assert.equal(mtf.hasConflict, true, "Should report signal conflict between M5 and HTF");
    assert.ok(mtf.conflictMessage != null && mtf.conflictMessage.length > 0);
    assert.equal(mtf.suggestedTf, "4H");
  });

  it("computes VWAP, EMA 89, ICT Killzones, and MTF Dashboard over 1,500 bars within latency budget", () => {
    const bars: SuiteBar[] = new Array(1500);
    let price = 2500;
    const startSec = 1710000000;
    for (let i = 0; i < 1500; i++) {
      const delta = Math.sin(i * 0.11) * 3 + (i % 7 === 0 ? 1.5 : -0.4);
      const open = price;
      const close = price + delta;
      const high = Math.max(open, close) + 1.8;
      const low = Math.min(open, close) - 1.6;
      bars[i] = { time: startSec + i * 300, open, high, low, close, volume: 120 + (i % 50) };
      price = close;
    }

    const t0 = performance.now();
    const vwap = computeAnchoredVwap(bars, { anchor: "Daily", stdevMult: 1.5 });
    const vwapWeekly = computeAnchoredVwap(bars, { anchor: "Weekly", stdevMult: 1.5 });
    const ema = computeEmaPack(bars);
    const kz = computeIctKillzones(bars, { maxSessions: 60 });
    const mtf = computeMtfDashboard(bars, { timeframe: "m5" });
    const elapsedMs = performance.now() - t0;

    assert.equal(vwap.vwap.length, 1500);
    assert.equal(vwapWeekly.vwap.length, 1500);
    assert.equal(ema.ema89.length, 1500);
    assert.ok(kz.length > 0);
    assert.equal(mtf.timeframes.length, 10);
    assert.ok(elapsedMs < 150, `Expected <150ms for 1,500 bars, got ${elapsedMs.toFixed(2)}ms`);
  });

  it("annotates Asia killzones causally with Q25 compressed and Q75 expanded quantiles", () => {
    // Build 7 consecutive days of Asia window bars (01:00 UTC = ~20:00-21:00 NY) with varying ranges
    const asiaRanges = [10, 11, 12, 13, 14, 3, 25];
    const bars: SuiteBar[] = [];
    const baseUtcMidnight = Math.floor(Date.UTC(2026, 2, 16, 1, 0, 0) / 1000);
    for (let day = 0; day < asiaRanges.length; day++) {
      const t = baseUtcMidnight + day * 86400;
      const r = asiaRanges[day]!;
      bars.push({
        time: t,
        open: 2900,
        high: 2900 + r,
        low: 2900,
        close: 2900 + r * 0.5,
        volume: 100,
      });
    }

    const sessions = computeIctKillzones(bars, { maxSessions: 20 });
    const asiaSessions = sessions.filter((s) => s.name === "Asia");
    assert.equal(asiaSessions.length, asiaRanges.length);
    // First 4 sessions have <4 prior samples -> undefined quantile
    assert.equal(asiaSessions[0]!.asiaQuantile, undefined);
    // Range 3 vs [10,11,12,13,14] -> 0/5 = 0 <= 0.25 -> compressed
    assert.equal(asiaSessions[5]!.asiaQuantile, "compressed");
    // Range 25 vs [10,11,12,13,14,3] -> 6/6 = 1.0 >= 0.75 -> expanded
    assert.equal(asiaSessions[6]!.asiaQuantile, "expanded");
  });

  it("keeps all 10 MTF Matrix timeframe directions synchronized across 1m, 5m, 15m, and 1h charts when canonical anchors are provided", () => {
    const startSec = 1_760_000_000;
    const makeAnchor = (count: number, stepSec: number, slope: number): SuiteBar[] =>
      Array.from({ length: count }, (_, i) => {
        const open = 3700 + i * slope;
        const close = open + slope;
        return {
          time: startSec + i * stepSec,
          open,
          high: Math.max(open, close) + 1.5,
          low: Math.min(open, close) - 1.5,
          close,
        };
      });

    // Lower TFs rising while H1/H4/D1 are falling (exact opposite HTF vs LTF)
    const anchors = {
      m1Bars: makeAnchor(180, 60, 0.25),
      m5Bars: makeAnchor(180, 300, 0.4),
      h1Bars: makeAnchor(120, 3600, -1.2),
      h4Bars: makeAnchor(80, 14400, -2.5),
      htfBars: makeAnchor(60, 86400, -5.0),
    };

    const mtfOn1m = computeMtfDashboard(anchors.m1Bars, { timeframe: "m1", ...anchors });
    const mtfOn5m = computeMtfDashboard(anchors.m5Bars, { timeframe: "m5", ...anchors });
    const mtfOn15m = computeMtfDashboard(makeAnchor(150, 900, 0.8), { timeframe: "m15", ...anchors });
    const mtfOn1h = computeMtfDashboard(anchors.h1Bars, { timeframe: "h1", ...anchors });

    assert.equal(mtfOn1m.bullCount, mtfOn5m.bullCount);
    assert.equal(mtfOn5m.bullCount, mtfOn15m.bullCount);
    assert.equal(mtfOn15m.bullCount, mtfOn1h.bullCount);
    assert.equal(mtfOn1m.htfBias, "bear");
    assert.equal(mtfOn1h.htfBias, "bear");
    assert.deepEqual(mtfOn1m.timeframes, mtfOn5m.timeframes);
    assert.deepEqual(mtfOn5m.timeframes, mtfOn15m.timeframes);
    assert.deepEqual(mtfOn15m.timeframes, mtfOn1h.timeframes);
    assert.equal(mtfOn1m.hasConflict, true);
    assert.equal(mtfOn1h.hasConflict, false);
  });
});
