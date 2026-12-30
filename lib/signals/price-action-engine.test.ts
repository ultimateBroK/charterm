import test from "node:test";
import assert from "node:assert/strict";
import {
  computeAdaptiveAPlusLevels,
  computeFixedAPlusLevels,
  computeFixedLotForBalance,
  computeRiskBasedLotSize,
  generatePriceActionSignal,
} from "./price-action-engine";
import type { OhlcBar } from "@/lib/forex/analyze";

/**
 * Helper to build synthetic OHLC bars.
 */
function makeBars(
  specs: Array<[number, number, number, number]>,
  startMs = 1700000000000,
  intervalMs = 900000,
): OhlcBar[] {
  return specs.map(([open, high, low, close], idx) => ({
    timestamp: startMs + idx * intervalMs,
    open,
    high,
    low,
    close,
  }));
}

test("Price Action Engine: Table 8.5 & Section 11 Lot Sizing for Gold (XAUUSD)", () => {
  // Test sizing logic directly through engine output
  // Playbook Section 11.2: Account $50,000, Risk 0.5% ($250), Stop 32 USD -> Lot = 0.078
  // Playbook Section 11.3: Account $50,000, Risk 0.5% ($250), Stop 16 USD -> Lot = 0.156
  // Table 8.5: Account $10,000, Risk 0.5% ($50), Stop 5 USD -> Lot = 0.100
  // Table 8.5: Account $10,000, Risk 1.0% ($100), Stop 5 USD -> Lot = 0.200

  // Create a minimal synthetic series that triggers a signal
  const basePrice = 2000.0;
  const bars: OhlcBar[] = [];
  for (let i = 0; i < 20; i++) {
    bars.push({
      timestamp: 1700000000000 + i * 900000,
      open: basePrice + i * 0.5,
      high: basePrice + i * 0.5 + 2.0,
      low: basePrice + i * 0.5 - 0.5,
      close: basePrice + i * 0.5 + 1.0,
    });
  }

  // 1. Account 50,000, Risk 0.5%
  const signal50k = generatePriceActionSignal({
    symbol: "XAUUSD",
    ltfBars: bars,
    accountBalance: 50_000,
    riskPercent: 0.5,
    isKillzone: true,
  });

  assert.equal(signal50k.accountBalance, 50_000);
  assert.equal(signal50k.riskPercent, 0.5);
  assert.equal(signal50k.riskUsd, 250);

  // 2. Account 10,000, Risk 1.0%
  const signal10k = generatePriceActionSignal({
    symbol: "XAUUSD",
    ltfBars: bars,
    accountBalance: 10_000,
    riskPercent: 1.0,
    isKillzone: true,
  });
  assert.equal(signal10k.accountBalance, 10_000);
  assert.equal(signal10k.riskPercent, 1.0);
  assert.equal(signal10k.riskUsd, 100);
});

test("Price Action Engine: Setup 6.6 (SMC 'A' Sequence: Sweep -> MSS -> FVG) & Grade A", () => {
  // Construct a sequence on M15:
  // 1. Prior range with established SSL at 2000.0
  // 2. Strong down sweep bar that pierces 1998.0 with long lower wick and closes back at 2002.0
  // 3. Huge displacement candle (MSS) surging up to 2012.0 leaving an FVG (e.g. 2003.0 to 2008.0)
  // 4. Retracement bar closing inside the FVG / CE
  const specs: Array<[number, number, number, number]> = [
    // Establish range / baseline
    [2005, 2008, 2003, 2006],
    [2006, 2007, 2002, 2004],
    [2004, 2006, 2001, 2003],
    [2003, 2005, 2000, 2002], // Low at 2000
    [2002, 2004, 2001, 2003],
    [2003, 2005, 2001, 2004],
    [2004, 2006, 2002, 2005],
    [2005, 2007, 2003, 2006],
    [2006, 2008, 2004, 2005],
    [2005, 2006, 2002, 2003],
    // Sweep candle: takes SSL at 2000, wicks to 1996, closes at 2002
    [2003, 2004, 1996, 2002],
    // Displacement candle: creates MSS, huge range up to 2014
    [2002, 2015, 2002, 2014],
    // Retracement into FVG [2004 - 2008]
    [2014, 2014, 2006, 2007],
    // Reaction candle: bounces from FVG, closes in top third at 2011
    [2007, 2012, 2006, 2011],
  ];

  const ltfBars = makeBars(specs);

  const signal = generatePriceActionSignal({
    symbol: "XAUUSD",
    ltfBars,
    timeframe: "m15",
    htfTimeframe: "h4",
    isKillzone: true,
    accountBalance: 50_000,
    riskPercent: 0.5,
  });

  assert.equal(signal.stance, "buy");
  assert.ok(signal.setup === "trend_pullback" || signal.setup === "false_breakout");
  assert.ok(signal.scorecard.totalScore >= 7, `Score should be >= 7, got ${signal.scorecard.totalScore}`);
  assert.equal(signal.scorecard.grade, "A");
  assert.ok(signal.rrRatio >= 2.0, `RR should be >= 2.0, got ${signal.rrRatio}`);
  assert.equal(signal.executable, true);
  assert.ok(signal.stopLoss < signal.entryPrice, "Stop loss must be below entry for Buy");
  assert.ok(signal.takeProfit1 > signal.entryPrice, "Take profit must be above entry for Buy");
  assert.ok(signal.lotSize > 0, "Lot size must be greater than 0");
});

test("Price Action Engine: Setup 6.3 (Liquidity Sweep Reversal) Bearish", () => {
  // Construct a sequence where price sweeps a high (PDH/BSL at 2050.0), rejects with pinbar/upper wick, closes back down
  const specs: Array<[number, number, number, number]> = [
    [2040, 2045, 2038, 2043],
    [2043, 2047, 2041, 2046],
    [2046, 2049, 2044, 2048],
    [2048, 2050, 2045, 2049], // High at 2050
    [2049, 2049.5, 2045, 2047],
    [2047, 2048, 2044, 2046],
    [2046, 2048, 2043, 2045],
    [2045, 2047, 2042, 2044],
    [2044, 2046, 2041, 2043],
    [2043, 2045, 2040, 2042],
    // Sweep candle: sweeps to 2055 with long upper wick, closes down at 2044
    [2042, 2055, 2041, 2043],
  ];

  const ltfBars = makeBars(specs);
  const bearishHtf = makeBars([
    [2120, 2125, 2100, 2105],
    [2105, 2110, 2085, 2090],
    [2090, 2095, 2070, 2075],
    [2075, 2080, 2050, 2055],
    [2055, 2060, 2030, 2035],
    [2035, 2040, 2010, 2015],
  ]);

  const signal = generatePriceActionSignal({
    symbol: "XAUUSD",
    ltfBars,
    htfBars: bearishHtf,
    timeframe: "m15",
    isKillzone: true,
  });

  assert.equal(signal.stance, "sell");
  assert.ok(signal.scorecard.totalScore >= 8);
  assert.ok(signal.setup === "liquidity_sweep_reversal" || signal.setup === "false_breakout" || signal.setup === "trend_pullback");
  assert.ok(signal.stopLoss > signal.entryPrice, "Stop loss must be above entry for Sell");
  assert.ok(signal.takeProfit1 < signal.entryPrice, "Take profit must be below entry for Sell");
});

test("Price Action Engine: Setup 6.1 (Trend Pullback) in Bullish HTF", () => {
  // HTF is Bullish (HH-HL)
  const htfBars = makeBars([
    [1980, 2000, 1975, 1995],
    [1995, 2020, 1990, 2015],
    [2015, 2040, 2010, 2035],
    [2035, 2060, 2030, 2055],
    [2055, 2080, 2050, 2075],
  ]);

  // LTF pulls back into Discount, then forms a bullish reaction pin bar
  const ltfBars = makeBars([
    [2060, 2065, 2058, 2063],
    [2063, 2064, 2055, 2056],
    [2056, 2058, 2048, 2050],
    [2050, 2052, 2042, 2044],
    [2044, 2046, 2038, 2040],
    [2040, 2042, 2034, 2035],
    [2035, 2038, 2030, 2032],
    [2032, 2034, 2026, 2028],
    [2028, 2030, 2022, 2024],
    [2024, 2026, 2018, 2020],
    // Bullish pin bar reaction in discount
    [2020, 2028, 2014, 2027],
  ]);

  const signal = generatePriceActionSignal({
    symbol: "XAUUSD",
    ltfBars,
    htfBars,
    isKillzone: true,
  });

  assert.equal(signal.stance, "buy");
  assert.ok(signal.setup === "trend_pullback" || signal.setup === "liquidity_sweep_reversal" || signal.setup === "false_breakout");
  assert.equal(signal.scorecard.htfBias, "bullish");
  assert.ok(signal.rrRatio >= 2.0);
});

test("Price Action Engine: Gatekeeper blocks trades when News blackout is active", () => {
  const specs: Array<[number, number, number, number]> = [
    [2005, 2008, 2003, 2006],
    [2006, 2007, 2002, 2004],
    [2004, 2006, 2001, 2003],
    [2003, 2005, 2000, 2002],
    [2002, 2004, 2001, 2003],
    [2003, 2005, 2001, 2004],
    [2004, 2006, 2002, 2005],
    [2005, 2007, 2003, 2006],
    [2006, 2008, 2004, 2005],
    [2005, 2006, 2002, 2003],
    // Sweep candle
    [2003, 2004, 1996, 2002],
    // Displacement
    [2002, 2015, 2002, 2014],
    [2014, 2016, 2012, 2015],
    [2015, 2015, 2006, 2007],
  ];

  const now = 1700000000000;
  const ltfBars = makeBars(specs, now - 14 * 900000);

  // Red news coming in 10 minutes
  const redNewsEvent = {
    title: "US CPI (YoY)",
    currency: "USD",
    impact: "high",
    at: new Date(now + 10 * 60_000).toISOString(),
  };

  const signalWithNews = generatePriceActionSignal({
    symbol: "XAUUSD",
    ltfBars,
    now,
    calendarEvents: [redNewsEvent],
    isKillzone: true,
  });

  // Must be blocked because of red news blackout
  assert.equal(signalWithNews.executable, false);
  assert.equal(signalWithNews.stance, "wait");
  const newsItem = signalWithNews.scorecard.items.find((i) => i.id === "news_filter");
  assert.ok(newsItem);
  assert.equal(newsItem.score, 0);
});

test("Price Action Engine: Gatekeeper blocks Grade B/C or sub-2.0R setups", () => {
  // Outside killzone, neutral HTF, counter-trend
  const bars = makeBars([
    [100, 101, 99, 100],
    [100, 101, 99, 100],
    [100, 101, 99, 100],
    [100, 101, 99, 100],
    [100, 101, 99, 100],
    [100, 101, 99, 100],
    [100, 101, 99, 100],
    [100, 101, 99, 100],
    [100, 101, 99, 100],
    [100, 101, 99, 100],
  ]);

  const signal = generatePriceActionSignal({
    symbol: "EURUSD",
    ltfBars: bars,
    isKillzone: false,
  });

  assert.equal(signal.executable, false);
  assert.equal(signal.stance, "wait");
  assert.ok(signal.scorecard.grade === "B" || signal.scorecard.grade === "C");
});

test("Price Action Engine: Setup 6.5 (False Breakout / Trap)", () => {
  // Price broke below support then aggressively trapped bears and closed back inside range
  const specs: Array<[number, number, number, number]> = [
    [100, 102, 98, 100],
    [100, 102, 98, 101],
    [101, 102, 98, 99],
    [99, 101, 98, 100],
    [100, 102, 98, 101],
    [101, 102, 98, 99],
    [99, 101, 98, 100],
    [100, 102, 98, 101],
    [101, 102, 98, 99],
    // False breakdown candle: breaks down to 95, closes back at 99
    [99, 100, 95, 99],
    // Strong green candle returning back into range
    [99, 102, 98.8, 101.5],
  ];

  const ltfBars = makeBars(specs);
  const bullishHtf = makeBars([
    [90, 94, 89, 93],
    [93, 97, 92, 96],
    [96, 100, 95, 99],
    [99, 103, 98, 102],
    [102, 106, 101, 105],
  ]);
  const signal = generatePriceActionSignal({
    symbol: "EURUSD",
    ltfBars,
    htfBars: bullishHtf,
    isKillzone: true,
  });

  assert.equal(signal.stance, "buy");
  assert.ok(signal.scorecard.totalScore >= 8);
  assert.ok(signal.setup === "false_breakout" || signal.setup === "liquidity_sweep_reversal" || signal.setup === "trend_pullback");
  assert.ok(signal.stopLoss < signal.entryPrice);
  assert.ok(signal.takeProfit1 > signal.entryPrice);
});

test("Price Action Engine: Execution Models (retest, limit_ce, confirmation)", () => {
  const specs: Array<[number, number, number, number]> = [
    [2005, 2008, 2003, 2006],
    [2006, 2007, 2002, 2004],
    [2004, 2006, 2001, 2003],
    [2003, 2005, 2000, 2002],
    [2002, 2004, 2001, 2003],
    [2003, 2005, 2001, 2004],
    [2004, 2006, 2002, 2005],
    [2005, 2007, 2003, 2006],
    [2006, 2008, 2004, 2005],
    [2005, 2006, 2002, 2003],
    [2003, 2004, 1996, 2002],
    [2002, 2015, 2002, 2014],
    [2014, 2014, 2006, 2007],
    [2007, 2012, 2006, 2011],
  ];

  const ltfBars = makeBars(specs);

  const confSig = generatePriceActionSignal({
    symbol: "XAUUSD",
    ltfBars,
    executionModel: "confirmation",
    isKillzone: true,
  });
  assert.equal(confSig.executionModel, "confirmation");

  const limitSig = generatePriceActionSignal({
    symbol: "XAUUSD",
    ltfBars,
    executionModel: "limit_ce",
    isKillzone: true,
  });
  assert.equal(limitSig.executionModel, "limit_ce");
  assert.ok(limitSig.entryPrice <= confSig.entryPrice, "Limit CE should have better or equal entry than confirmation");
});

test("Price Action Engine: Anti-Repainting & Live Tick Invariance (ticks do not alter confirmed setup or scorecard)", () => {
  // 14 confirmed bars with Setup 6.6 A+ completed at bar 13
  const confirmedSpecs: Array<[number, number, number, number]> = [
    [2005, 2008, 2003, 2006],
    [2006, 2007, 2002, 2004],
    [2004, 2006, 2001, 2003],
    [2003, 2005, 2000, 2002],
    [2002, 2004, 2001, 2003],
    [2003, 2005, 2001, 2004],
    [2004, 2006, 2002, 2005],
    [2005, 2007, 2003, 2006],
    [2006, 2008, 2004, 2005],
    [2005, 2006, 2002, 2003],
    [2003, 2004, 1996, 2002],
    [2002, 2015, 2002, 2014],
    [2014, 2014, 2006, 2007],
    [2007, 2012, 2006, 2011],
  ];

  const confirmedBars = makeBars(confirmedSpecs);
  const baseSignal = generatePriceActionSignal({
    symbol: "XAUUSD",
    ltfBars: confirmedBars,
    isKillzone: true,
    isLiveBarUnclosed: false,
  });

  assert.equal(baseSignal.stance, "buy");
  assert.ok(baseSignal.setup === "trend_pullback" || baseSignal.setup === "false_breakout");
  const baselineSetup = baseSignal.setup;
  assert.equal(baseSignal.scorecard.grade, "A");
  const baselineScore = baseSignal.scorecard.totalScore;
  const baselineEntry = baseSignal.entryPrice;
  const baselineSl = baseSignal.stopLoss;
  const baselineTp1 = baseSignal.takeProfit1;
  const baselineRr = baseSignal.rrRatio;

  // Simulate an unclosed live bar (Bar 14) receiving 10 wildly different ticks:
  const liveTicks = [2011.5, 2009.0, 2012.0, 2011.0, 2008.5, 2012.5, 2010.5, 2009.5, 2011.8, 2010.8];

  for (const tick of liveTicks) {
    const liveBar: OhlcBar = {
      timestamp: confirmedBars[confirmedBars.length - 1]!.timestamp + 900_000,
      open: 2011.0,
      high: Math.max(2011.0, tick),
      low: Math.min(2011.0, tick),
      close: tick,
    };
    const ltfBarsWithLive = [...confirmedBars, liveBar];

    const liveSignal = generatePriceActionSignal({
      symbol: "XAUUSD",
      ltfBars: ltfBarsWithLive,
      isKillzone: true,
      isLiveBarUnclosed: true,
      livePrice: tick,
    });

    // CRITICAL: Setup, stance, scorecard points, entry, SL, TP1, and RR MUST NOT REPAINT
    assert.equal(liveSignal.setup, baselineSetup, `Setup altered on tick ${tick}`);
    assert.equal(liveSignal.stance, "buy", `Stance altered on tick ${tick}`);
    assert.equal(liveSignal.scorecard.totalScore, baselineScore, `Scorecard altered on tick ${tick}`);
    assert.equal(liveSignal.scorecard.grade, "A", `Grade altered on tick ${tick}`);
    assert.equal(liveSignal.entryPrice, baselineEntry, `Entry altered on tick ${tick}`);
    assert.equal(liveSignal.stopLoss, baselineSl, `SL altered on tick ${tick}`);
    assert.equal(liveSignal.takeProfit1, baselineTp1, `TP1 altered on tick ${tick}`);
    assert.equal(liveSignal.rrRatio, baselineRr, `RR altered on tick ${tick}`);
    assert.equal(liveSignal.executionStatus, "in_zone", `Execution status should remain in_zone for tick ${tick}`);
  }
});

test("Price Action Engine: Real-Time executionStatus transitions (in_zone, pending, chased, invalidated, in_profit, expired)", () => {
  const confirmedSpecs: Array<[number, number, number, number]> = [
    [2005, 2008, 2003, 2006],
    [2006, 2007, 2002, 2004],
    [2004, 2006, 2001, 2003],
    [2003, 2005, 2000, 2002],
    [2002, 2004, 2001, 2003],
    [2003, 2005, 2001, 2004],
    [2004, 2006, 2002, 2005],
    [2005, 2007, 2003, 2006],
    [2006, 2008, 2004, 2005],
    [2005, 2006, 2002, 2003],
    [2003, 2004, 1996, 2002],
    [2002, 2015, 2002, 2014],
    [2014, 2014, 2006, 2007],
    [2007, 2012, 2006, 2011],
  ];
  const confirmedBars = makeBars(confirmedSpecs);
  const baseSignal = generatePriceActionSignal({
    symbol: "XAUUSD",
    ltfBars: confirmedBars,
    isKillzone: true,
    isLiveBarUnclosed: false,
  });
  const sl = baseSignal.stopLoss;
  const tp1 = baseSignal.takeProfit1;
  const entryMax = baseSignal.entryMax;
  const entryMin = baseSignal.entryMin;
  const tpDist = Math.abs(tp1 - baseSignal.entryPrice);

  const makeLiveBars = (price: number) => [
    ...confirmedBars,
    {
      timestamp: confirmedBars[confirmedBars.length - 1]!.timestamp + 900_000,
      open: 2011.0,
      high: Math.max(2011.0, price),
      low: Math.min(2011.0, price),
      close: price,
    },
  ];

  // 1. In Zone: current price inside entry zone
  const inZoneSig = generatePriceActionSignal({
    symbol: "XAUUSD",
    ltfBars: makeLiveBars(2010.0),
    isKillzone: true,
    isLiveBarUnclosed: true,
    livePrice: 2010.0,
  });
  assert.equal(inZoneSig.executionStatus, "in_zone");
  assert.equal(inZoneSig.stance, "buy");
  assert.equal(inZoneSig.executable, true);

  // 2. Pending (limit_ce): current price > entryMax (waiting for pullback DOWN into BUY zone)
  const limitBase = generatePriceActionSignal({
    symbol: "XAUUSD",
    ltfBars: confirmedBars,
    executionModel: "limit_ce",
    isKillzone: true,
    isLiveBarUnclosed: false,
  });
  const limitTpDist = Math.abs(limitBase.takeProfit1 - limitBase.entryPrice);
  const pendingPrice = Number((limitBase.entryMax + limitTpDist * 0.2).toFixed(2));
  const pendingSig = generatePriceActionSignal({
    symbol: "XAUUSD",
    ltfBars: makeLiveBars(pendingPrice),
    executionModel: "limit_ce",
    isKillzone: true,
    isLiveBarUnclosed: true,
    livePrice: pendingPrice,
  });
  assert.equal(pendingSig.executionStatus, "pending");
  assert.equal(pendingSig.stance, "buy");
  assert.equal(pendingSig.executable, true);

  // 3. Invalidated: price breached stop loss
  const stoppedSig = generatePriceActionSignal({
    symbol: "XAUUSD",
    ltfBars: makeLiveBars(sl - 1.0),
    isKillzone: true,
    isLiveBarUnclosed: true,
    livePrice: sl - 1.0,
  });
  assert.equal(stoppedSig.executionStatus, "invalidated");
  assert.equal(stoppedSig.stance, "wait");
  assert.equal(stoppedSig.executable, false);
  assert.ok(stoppedSig.outcome, "Outcome must be defined on invalidated signal");
  assert.equal(stoppedSig.outcome?.status, "SL_HIT");
  assert.equal(stoppedSig.outcome?.hitPrice, sl);
  assert.equal(stoppedSig.outcome?.pnlR, -1.0);
  assert.ok(typeof stoppedSig.outcome?.pips === "number" && stoppedSig.outcome.pips < 0);
  assert.ok(stoppedSig.entryPrice > 0, "Original entryPrice must be preserved");
  assert.equal(stoppedSig.stopLoss, sl, "Original stopLoss must be preserved");
  assert.equal(stoppedSig.takeProfit1, tp1, "Original takeProfit1 must be preserved");
  // 4. In Profit: price touched or exceeded TP1
  const profitSig = generatePriceActionSignal({
    symbol: "XAUUSD",
    ltfBars: makeLiveBars(tp1 + 1.0),
    isKillzone: true,
    isLiveBarUnclosed: true,
    livePrice: tp1 + 1.0,
  });
  assert.equal(profitSig.executionStatus, "in_profit");
  assert.equal(profitSig.stance, "wait");
  assert.equal(profitSig.executable, false);
  assert.ok(profitSig.outcome, "Outcome must be defined on in_profit signal");
  assert.equal(profitSig.outcome?.status, "TP1_HIT");
  assert.equal(profitSig.outcome?.hitPrice, tp1);
  assert.equal(profitSig.outcome?.pnlR, profitSig.rrRatio);
  assert.ok(typeof profitSig.outcome?.pips === "number" && profitSig.outcome.pips > 0);
  assert.ok(profitSig.entryPrice > 0, "Original entryPrice must be preserved");
  assert.equal(profitSig.stopLoss, sl, "Original stopLoss must be preserved");
  assert.equal(profitSig.takeProfit1, tp1, "Original takeProfit1 must be preserved");
  // 5. Chased: price ran > 65% toward TP1 past entryMax
  const chasedPrice = entryMax + tpDist * 0.7;
  const chasedSig = generatePriceActionSignal({
    symbol: "XAUUSD",
    ltfBars: makeLiveBars(chasedPrice),
    isKillzone: true,
    isLiveBarUnclosed: true,
    livePrice: chasedPrice,
  });
  assert.equal(chasedSig.executionStatus, "chased");
  assert.equal(chasedSig.stance, "wait");
  assert.equal(chasedSig.executable, false);

  // 6. Expired: barsSinceConfirmation > maxBarsValid
  const expiredSig = generatePriceActionSignal({
    symbol: "XAUUSD",
    ltfBars: makeLiveBars(2010.0),
    isKillzone: true,
    isLiveBarUnclosed: true,
    livePrice: 2010.0,
    maxBarsValid: 4,
    barsSinceConfirmation: 5,
  });
  assert.equal(expiredSig.executionStatus, "expired");
  assert.equal(expiredSig.stance, "wait");
  assert.equal(expiredSig.executable, false);
});

test("Price Action Engine: Per-instrument A+ Risk/Target Profile (1R : 2R : 3R) & 0.05 lot per 10k", () => {
  // 1. XAUUSD BUY: SL = 10 giá (100p), TP1 = 20 giá (2R), TP2 = 30 giá (3R)
  const xauBuy = computeFixedAPlusLevels("XAUUSD", "buy", 3700, 2);
  assert.equal(xauBuy.stopLoss, 3690);
  assert.equal(xauBuy.takeProfit1, 3720);
  assert.equal(xauBuy.takeProfit2, 3730);

  // 2. XAUUSD SELL
  const xauSell = computeFixedAPlusLevels("XAUUSD", "sell", 3700, 2);
  assert.equal(xauSell.stopLoss, 3710);
  assert.equal(xauSell.takeProfit1, 3680);
  assert.equal(xauSell.takeProfit2, 3670);

  // 3. EURUSD (12 / 24 / 36 pips)
  const eurBuy = computeFixedAPlusLevels("EURUSD", "buy", 1.1, 5);
  assert.equal(eurBuy.stopLoss, 1.0988);
  assert.equal(eurBuy.takeProfit1, 1.1024);
  assert.equal(eurBuy.takeProfit2, 1.1036);

  // 4. GBPUSD (15 / 30 / 45 pips)
  const gbpBuy = computeFixedAPlusLevels("GBPUSD", "buy", 1.31, 5);
  assert.equal(gbpBuy.stopLoss, 1.3085);
  assert.equal(gbpBuy.takeProfit1, 1.313);
  assert.equal(gbpBuy.takeProfit2, 1.3145);

  // 5. USDJPY (18 / 36 / 54 pips)
  const jpySell = computeFixedAPlusLevels("USDJPY", "sell", 150.0, 3);
  assert.equal(jpySell.stopLoss, 150.18);
  assert.equal(jpySell.takeProfit1, 149.64);
  assert.equal(jpySell.takeProfit2, 149.46);

  // 6. BTCUSD (250 / 500 / 750 USD)
  const btcBuy = computeFixedAPlusLevels("BTCUSD", "buy", 62000, 2);
  assert.equal(btcBuy.stopLoss, 61750);
  assert.equal(btcBuy.takeProfit1, 62500);
  assert.equal(btcBuy.takeProfit2, 62750);

  // 7. Fixed volume per $10k balance
  assert.equal(computeFixedLotForBalance(10_000), 0.05);
  assert.equal(computeFixedLotForBalance(25_000), 0.125);
  assert.equal(computeFixedLotForBalance(50_000), 0.25);
  assert.equal(computeFixedLotForBalance(100_000), 0.5);
});

test("Price Action Engine: Structural/ATR-Adaptive 1R:2R:3R clamps stops to [1.8x, 3.0x] ATR and blocks counter-trend Grade A", () => {
  // 1. XAUUSD M5 (ATR = 7.80): tight structural SL ($3) gets widened to >= 1.8x ATR ($14.04)
  const xau = computeAdaptiveAPlusLevels({
    symbol: "XAUUSD",
    direction: "buy",
    entryPrice: 3650,
    structuralStopLoss: 3647,
    atr: 7.8,
    decimals: 2,
  });
  assert.ok(xau.slDist >= 7.8 * 1.8 - 0.02, `Expected SL >= 1.8x ATR, got ${xau.slDist}`);
  assert.equal(Number(((xau.takeProfit1 - 3650) / (3650 - xau.stopLoss)).toFixed(2)), 2.0);
  assert.equal(Number(((xau.takeProfit2 - 3650) / (3650 - xau.stopLoss)).toFixed(2)), 3.0);

  // 2. EURUSD M5 (ATR = 0.00037): wide structural SL (0.0020) gets capped at 3.0x ATR (0.00111)
  const eur = computeAdaptiveAPlusLevels({
    symbol: "EURUSD",
    direction: "sell",
    entryPrice: 1.1,
    structuralStopLoss: 1.102,
    atr: 0.00037,
    decimals: 5,
  });
  assert.ok(eur.slDist <= 0.00037 * 3.0 + 0.00002, `Expected SL <= 3.0x ATR, got ${eur.slDist}`);
  assert.equal(Number(((1.1 - eur.takeProfit1) / (eur.stopLoss - 1.1)).toFixed(2)), 2.0);

  // 3. Counter-trend BUY against strongly bearish HTF must NOT be executable Grade A
  const ltfSpecs: Array<[number, number, number, number]> = [
    [2005, 2008, 2003, 2006],
    [2006, 2007, 2002, 2004],
    [2004, 2006, 2001, 2003],
    [2003, 2005, 2000, 2002],
    [2002, 2004, 2001, 2003],
    [2003, 2005, 2001, 2004],
    [2004, 2006, 2002, 2005],
    [2005, 2007, 2003, 2006],
    [2006, 2008, 2004, 2005],
    [2005, 2006, 2002, 2003],
    [2003, 2004, 1996, 2002],
    [2002, 2015, 2002, 2014],
    [2014, 2014, 2006, 2007],
    [2007, 2012, 2006, 2011],
  ];
  const bearishHtf = makeBars([
    [2120, 2125, 2100, 2105],
    [2105, 2110, 2085, 2090],
    [2090, 2095, 2070, 2075],
    [2075, 2080, 2050, 2055],
    [2055, 2060, 2030, 2035],
    [2035, 2040, 2010, 2015],
  ]);
  const counterSig = generatePriceActionSignal({
    symbol: "XAUUSD",
    ltfBars: makeBars(ltfSpecs),
    htfBars: bearishHtf,
    isKillzone: true,
    isLiveBarUnclosed: false,
  });
  assert.equal(counterSig.executable, false, "Counter-trend signal against bearish HTF must not be executable");
  assert.equal(counterSig.stance, "wait");
});

test("Price Action Engine: Revives breakout_retest & false_breakout, tightens bare-wick sweep, and enforces 8/9 gate", () => {
  const bullishHtf = makeBars([
    [1960, 1980, 1955, 1975],
    [1975, 1995, 1970, 1990],
    [1990, 2010, 1985, 2005],
    [2005, 2025, 2000, 2020],
    [2020, 2040, 2015, 2035],
  ]);

  // 1. Breakout Retest must trigger when signalCandle closes cleanly above prior 20-bar range high
  const rangeBars: Array<[number, number, number, number]> = Array.from({ length: 12 }, (_, idx) => [
    2000 + (idx % 2 === 0 ? 0 : 1),
    2005,
    1998,
    2001,
  ]);
  rangeBars.push([2001, 2016, 2001, 2015]); // displacement breakout above 2005
  const breakoutSig = generatePriceActionSignal({
    symbol: "XAUUSD",
    ltfBars: makeBars(rangeBars),
    htfBars: bullishHtf,
    onlySetup: "breakout_retest",
    isKillzone: true,
    isLiveBarUnclosed: false,
  });
  assert.equal(breakoutSig.setup, "breakout_retest");
  assert.equal(breakoutSig.stance, "buy");
  assert.equal(breakoutSig.executable, true);

  // 2. False Breakout must trigger explicitly when prevBar pierces priorTrapLow and signalCandle reclaims inside
  const trapSpecs: Array<[number, number, number, number]> = [
    ...Array.from({ length: 10 }, () => [100, 102, 98, 100] as [number, number, number, number]),
    [99, 100, 95, 99],
    [99, 103.5, 98.8, 103],
  ];
  const trapSig = generatePriceActionSignal({
    symbol: "XAUUSD",
    ltfBars: makeBars(trapSpecs),
    htfBars: bullishHtf,
    onlySetup: "false_breakout",
    isKillzone: true,
    isLiveBarUnclosed: false,
  });
  assert.equal(trapSig.setup, "false_breakout");
  assert.equal(trapSig.stance, "buy");
  assert.ok(trapSig.scorecard.totalScore >= 8);
  assert.equal(trapSig.executable, true);

  // 3. Bare long-wick candle inside a range WITHOUT sweeping a swing/key level must NOT trigger liquidity_sweep_reversal
  const bareWickSpecs: Array<[number, number, number, number]> = [
    [2000, 2010, 1980, 2002], // deep prior low at 1980 (unswept)
    [2002, 2008, 1995, 2003],
    [2003, 2009, 1996, 2004],
    [2004, 2008, 1997, 2002],
    [2002, 2007, 1996, 2001],
    [2001, 2006, 1995, 2002],
    [2002, 2007, 1996, 2003],
    [2003, 2008, 1997, 2002],
    [2002, 2006, 1996, 2001],
    [2001, 2005, 1995, 2000],
    // Long lower wick inside range (low 1996 > 1995 & 1980 — no liquidity sweep)
    [1999, 2003, 1996, 2002.5],
  ];
  const noSweepSig = generatePriceActionSignal({
    symbol: "XAUUSD",
    ltfBars: makeBars(bareWickSpecs),
    htfBars: bullishHtf,
    onlySetup: "liquidity_sweep_reversal",
    isKillzone: true,
    isLiveBarUnclosed: false,
  });
  assert.equal(noSweepSig.executable, false);
  assert.equal(noSweepSig.stance, "wait");

  // 4. Score 7/9 (Grade A on paper) must be blocked by MIN_EXECUTABLE_SCORE = 8 gatekeeper
  const score7Sig = generatePriceActionSignal({
    symbol: "XAUUSD",
    ltfBars: makeBars(trapSpecs),
    // No HTF bars (neutral HTF) + outside killzone -> score = 7/9
    onlySetup: "false_breakout",
    isKillzone: false,
    isLiveBarUnclosed: false,
  });
  assert.equal(score7Sig.scorecard.totalScore, 7);
  assert.equal(score7Sig.executable, false);
  assert.equal(score7Sig.stance, "wait");
});

test("Price Action Engine: computeRiskBasedLotSize floors to 0.01 step from stop distance", () => {
  // $10,000 * 0.5% = $50 risk. $10 stop on XAUUSD ($100/pt/lot) -> 0.05 lot
  assert.equal(computeRiskBasedLotSize("XAUUSD", 4000, 3990, 50), 0.05);
  // $12 stop -> $50 / $1200 = 0.0416 -> floored to 0.04 (never rounds up past risk cap)
  assert.equal(computeRiskBasedLotSize("XAUUSD", 4000, 3988, 50), 0.04);
  // $60 stop -> 0.0083 < 0.01 -> 0 (cannot fit 0.01 lot inside $50 risk)
  assert.equal(computeRiskBasedLotSize("XAUUSD", 4000, 3940, 50), 0);
});
