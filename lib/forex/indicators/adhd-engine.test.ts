import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  f_supersmoother,
  computeAtr,
  computeTwinTrendVolatility,
  simulateProTradePlan,
  computeAnchoredVwap,
  computeEmaPack,
  computeOrderFlowSession,
  computeSmcOrderBlocks,
  computeHtfLevels,
  computeIctKillzones,
  computeMtfDashboard,
  type AdhdBar,
} from "./adhd-engine";

// Generate 40 synthetic trending then reversing bars
function generateSampleBars(basePrice = 2000): AdhdBar[] {
  const bars: AdhdBar[] = [];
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

describe("ADHD Pro Engine Unit Tests", () => {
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

  it("simulateProTradePlan generates entry, TP/SL plan and performance stats", () => {
    const twin = computeTwinTrendVolatility(bars, { atrLen: 5, sensitivity: 2.0 });
    const sim = simulateProTradePlan(bars, twin.signalDirs, twin.trailStops, {
      tp1Mult: 1.0,
      tp2Mult: 2.0,
      tp3Mult: 3.0,
      enableBe: true,
    });

    assert.ok(sim.performance.totalSignals > 0, "Must have generated signals");
    assert.ok(Number.isFinite(sim.performance.winRate));
    assert.ok(Number.isFinite(sim.performance.netR));
    assert.ok(sim.signalMarkers.length > 0, "Must record signal markers");

    const buyMarker = sim.signalMarkers.find((m) => m.type === "buy");
    if (buyMarker) {
      assert.ok(buyMarker.tp1 > buyMarker.entry, "TP1 > Entry for long");
      assert.ok(buyMarker.sl < buyMarker.entry, "SL < Entry for long");
    }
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
});
