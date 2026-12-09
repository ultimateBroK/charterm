import { describe, expect, it } from "bun:test";
import type { OhlcBar } from "@/lib/forex/analyze";
import {
  advanceSignalLifecycle,
  computeSignalStats,
  decorateTrackedSignal,
  type TrackedSignalRecord,
} from "./signal-lifecycle";

const T0 = Date.UTC(2026, 10, 1, 12, 0, 0);
const M15 = 15 * 60 * 1000;

function makeRecord(overrides: Partial<TrackedSignalRecord> = {}): TrackedSignalRecord {
  return {
    id: "sig_test_1",
    symbol: "XAUUSD",
    timeframe: "m15",
    htfTimeframe: "h4",
    stance: "buy",
    setup: "smc_a_sequence",
    setupNameVi: "Chuỗi A SMC",
    setupNameEn: "SMC Sequence A",
    executionModel: "limit_ce",
    confirmedBarTime: T0,
    entryPrice: 2000,
    entryMin: 1999,
    entryMax: 2001,
    stopLoss: 1990, // Risk = 10
    activeStopLoss: 1990,
    takeProfit1: 2020, // +2R
    takeProfit2: 2040, // +4R
    rrRatio: 2.0,
    lotSize: 0.05,
    riskUsd: 50,
    riskPercent: 0.5,
    accountBalance: 10_000,
    scoreTotal: 8,
    scoreGrade: "A",
    scorecardJson: "{}",
    status: "PENDING",
    entryFilledAt: null,
    entryFilledPrice: null,
    tp1HitAt: null,
    invalidationReason: null,
    barsElapsed: 0,
    maxPendingBars: 10,
    currentPrice: 2003,
    hitPrice: null,
    hitTime: null,
    pnlPips: 0,
    realizedRr: 0,
    maxFavorablePips: 0,
    maxAdversePips: 0,
    dispatchedToTelegram: false,
    dispatchedToMt5: false,
    mt5Ticket: null,
    notesVi: [],
    createdAt: new Date(T0).toISOString(),
    evaluatedAt: new Date(T0).toISOString(),
    ...overrides,
  };
}

function bar(step: number, open: number, high: number, low: number, close: number): OhlcBar {
  return { timestamp: T0 + step * M15, open, high, low, close };
}

describe("signal-lifecycle state machine", () => {
  it("transitions PENDING -> ACTIVE -> TP1_HIT (SL=BE) -> TP2_HIT with 50/50 R math", () => {
    const rec = makeRecord();
    const bars: OhlcBar[] = [
      bar(1, 2003, 2004, 1999.5, 2002), // touches entry 2000 -> ACTIVE
      bar(2, 2002, 2021, 2001, 2019),   // hits TP1 2020 -> TP1_HIT, activeStopLoss -> 2000
      bar(3, 2019, 2042, 2015, 2040),   // hits TP2 2040 -> TP2_HIT (+0.5*2 + 0.5*4 = +3.0R)
    ];

    const after1 = advanceSignalLifecycle(rec, bars.slice(0, 1));
    expect(after1.status).toBe("ACTIVE");
    expect(after1.entryFilledAt).toBe(T0 + 1 * M15);
    expect(after1.activeStopLoss).toBe(1990);

    const after2 = advanceSignalLifecycle(rec, bars.slice(0, 2));
    expect(after2.status).toBe("TP1_HIT");
    expect(after2.tp1HitAt).toBe(T0 + 2 * M15);
    expect(after2.activeStopLoss).toBe(2000);

    const after3 = advanceSignalLifecycle(rec, bars);
    expect(after3.status).toBe("TP2_HIT");
    expect(after3.realizedRr).toBe(3.0);
    expect(after3.hitPrice).toBe(2040);
  });

  it("transitions TP1_HIT -> BE_HIT with +0.5*RR1 locked when runner retraces to entry", () => {
    const rec = makeRecord();
    const bars: OhlcBar[] = [
      bar(1, 2003, 2004, 2000, 2002),  // fill
      bar(2, 2002, 2022, 2001, 2018),  // TP1 hit -> SL moves to BE (2000)
      bar(3, 2018, 2020, 1999, 2001),  // hits BE 2000 -> BE_HIT (+0.5*2R = +1.0R)
    ];

    const res = advanceSignalLifecycle(rec, bars);
    expect(res.status).toBe("BE_HIT");
    expect(res.realizedRr).toBe(1.0);
    expect(res.hitPrice).toBe(2000);
  });

  it("closes permanently on SL_HIT and never reactivates even if price later rallies to TP2", () => {
    const rec = makeRecord();
    const bars: OhlcBar[] = [
      bar(1, 2003, 2004, 2000, 2001),
      bar(2, 2001, 2002, 1989, 1991), // SL hit at 1990
      bar(3, 1991, 2050, 1990, 2045), // huge rally afterwards — must stay SL_HIT!
    ];

    const res = advanceSignalLifecycle(rec, bars);
    expect(res.status).toBe("SL_HIT");
    expect(res.realizedRr).toBe(-1.0);
    expect(res.hitPrice).toBe(1990);

    const view = decorateTrackedSignal(res);
    expect(view.isValid).toBe(false);
    expect(view.isTerminal).toBe(true);
    expect(view.statusLabelVi).toContain("HẾT HIỆU LỰC");
  });

  it("prioritizes SL over TP1 conservatively when both trigger on the same bar", () => {
    const rec = makeRecord({ executionModel: "confirmation", status: "ACTIVE", entryFilledAt: T0, entryFilledPrice: 2000 });
    const bars: OhlcBar[] = [
      bar(1, 2000, 2030, 1985, 2025), // sweeps both SL (1990) and TP1 (2020)
    ];
    const res = advanceSignalLifecycle(rec, bars);
    expect(res.status).toBe("SL_HIT");
    expect(res.realizedRr).toBe(-1.0);
  });

  it("prioritizes BE over TP2 conservatively when both trigger on the same runner bar", () => {
    const rec = makeRecord();
    const bars: OhlcBar[] = [
      bar(1, 2003, 2004, 2000, 2002),
      bar(2, 2002, 2021, 2001, 2018), // TP1 hit -> BE active
      bar(3, 2018, 2045, 1998, 2042), // touches both BE (2000) and TP2 (2040)
    ];
    const res = advanceSignalLifecycle(rec, bars);
    expect(res.status).toBe("BE_HIT");
    expect(res.realizedRr).toBe(1.0);
  });

  it("marks PENDING as INVALIDATED when SL breaks before entry fill", () => {
    const rec = makeRecord();
    const bars: OhlcBar[] = [
      bar(1, 1988, 1989, 1985, 1986), // gapped below SL without ever filling entry
    ];
    const res = advanceSignalLifecycle(rec, bars);
    expect(res.status).toBe("INVALIDATED");
    expect(res.realizedRr).toBe(0);
  });

  it("marks PENDING as CHASED when price runs >65% toward TP1 before pulling back", () => {
    const rec = makeRecord(); // entryMax=2001, TP1=2020 (dist=20, 65% = 13 -> chaseLevel = 2014)
    const bars: OhlcBar[] = [
      bar(1, 2004, 2015, 2003, 2014),
    ];
    const res = advanceSignalLifecycle(rec, bars);
    expect(res.status).toBe("CHASED");
    expect(res.realizedRr).toBe(0);
  });

  it("marks PENDING as EXPIRED after exceeding maxPendingBars (10)", () => {
    const rec = makeRecord({ maxPendingBars: 10 });
    const bars: OhlcBar[] = Array.from({ length: 11 }, (_, idx) =>
      bar(idx + 1, 2005, 2008, 2003, 2006),
    );
    const res = advanceSignalLifecycle(rec, bars);
    expect(res.status).toBe("EXPIRED");
    expect(res.realizedRr).toBe(0);
  });

  it("handles SELL lifecycle symmetrically (fill -> TP1 -> TP2)", () => {
    const rec = makeRecord({
      stance: "sell",
      entryPrice: 2000,
      entryMin: 1999,
      entryMax: 2001,
      stopLoss: 2010,
      activeStopLoss: 2010,
      takeProfit1: 1980,
      takeProfit2: 1960,
    });
    const bars: OhlcBar[] = [
      bar(1, 1997, 2000.5, 1996, 1998), // fills sell limit
      bar(2, 1998, 1999, 1979, 1982),   // hits TP1 -> BE at 2000
      bar(3, 1982, 1985, 1958, 1960),   // hits TP2
    ];
    const res = advanceSignalLifecycle(rec, bars);
    expect(res.status).toBe("TP2_HIT");
    expect(res.realizedRr).toBe(3.0);
  });

  it("prevents phantom limit fills when candle stays far from entryPrice even if entryMin is wide", () => {
    // Reproduces the exact XAUUSD M5 screenshot scenario: SELL entry 3701.69, SL 3703.49, TP1 3675.74
    const rec = makeRecord({
      stance: "sell",
      executionModel: "limit_ce",
      entryPrice: 3701.69,
      entryMin: 3678.92,
      entryMax: 3702.85,
      stopLoss: 3703.49,
      activeStopLoss: 3703.49,
      takeProfit1: 3675.74,
      takeProfit2: 3662.77,
    });
    const bars: OhlcBar[] = [
      bar(1, 3681, 3683, 3677, 3678.01), // High 3683 never reached 3701.69, and price is >65% toward TP1
    ];
    const res = advanceSignalLifecycle(rec, bars);
    expect(res.status).toBe("CHASED");
    expect(res.entryFilledAt).toBeNull();
  });

  it("ignores cross-symbol or off-scale corrupt bars so EURUSD ticks never trigger XAUUSD TP2", () => {
    const rec = makeRecord({
      symbol: "XAUUSD",
      stance: "sell",
      status: "ACTIVE",
      entryPrice: 3592.36,
      entryFilledPrice: 3592.36,
      entryFilledAt: T0 + M15,
      stopLoss: 3602.36,
      activeStopLoss: 3602.36,
      takeProfit1: 3572.36,
      takeProfit2: 3562.36,
    });
    const res = advanceSignalLifecycle(rec, [], {
      timestamp: T0 + 2 * M15,
      open: 1.102,
      high: 1.103,
      low: 1.10,
      close: 1.101,
    });
    expect(res.status).toBe("ACTIVE");
    expect(res.tp1HitAt).toBeNull();
    expect(res.hitTime).toBeNull();
    expect(res.maxFavorablePips).toBe(0);
  });

  it("computes accurate win rate, TP1/TP2/BE/SL rates, fill rate, and expectancy", () => {
    const records: TrackedSignalRecord[] = [
      makeRecord({ id: "1", status: "TP2_HIT", realizedRr: 3.0 }),
      makeRecord({ id: "2", status: "BE_HIT", realizedRr: 1.0 }),
      makeRecord({ id: "3", status: "SL_HIT", realizedRr: -1.0 }),
      makeRecord({ id: "4", status: "SL_HIT", realizedRr: -1.0 }),
      makeRecord({ id: "5", status: "EXPIRED", realizedRr: 0 }),
      makeRecord({ id: "6", status: "PENDING", realizedRr: 0 }),
    ];

    const stats = computeSignalStats(records);
    expect(stats.totalSignals).toBe(6);
    expect(stats.closedTradesCount).toBe(4);
    expect(stats.winTrades).toBe(2);
    expect(stats.lossTrades).toBe(2);
    expect(stats.winRatePct).toBe(50.0);
    expect(stats.tp1HitRatePct).toBe(50.0);
    expect(stats.tp2HitRatePct).toBe(25.0);
    expect(stats.beHitRatePct).toBe(25.0);
    expect(stats.slHitRatePct).toBe(50.0);
    expect(stats.fillRatePct).toBe(80.0); // 4 filled / (4 filled + 1 expired)
    expect(stats.totalPnlR).toBe(2.0);
    expect(stats.expectancyR).toBe(0.5);
    expect(stats.profitFactor).toBe(2.0); // 4.0 gross win / 2.0 gross loss
  });

  it("stamps exact live-tick seconds when filling or closing on an active liveBar", () => {
    const rec = makeRecord({ timeframe: "m5" });
    const M5 = 5 * 60 * 1000;
    const fillBarOpen = T0 + M5;
    const fillTickMs = fillBarOpen + 134_000; // +2m 14s inside bar
    const slTickMs = fillBarOpen + 227_000; // +3m 47s inside SAME bar!

    const afterFill = advanceSignalLifecycle(
      rec,
      [],
      { timestamp: fillBarOpen, open: 2003, high: 2004, low: 1999.8, close: 2001 },
      fillTickMs,
    );
    expect(afterFill.status).toBe("ACTIVE");
    expect(afterFill.entryFilledAt).toBe(fillTickMs);

    // Subsequent live tick on the SAME candle breaches SL -> MUST transition immediately (no next-bar delay)
    const afterSameBarSl = advanceSignalLifecycle(
      afterFill,
      [],
      { timestamp: fillBarOpen, open: 2003, high: 2004, low: 1989.5, close: 1990 },
      slTickMs,
    );
    expect(afterSameBarSl.status).toBe("SL_HIT");
    expect(afterSameBarSl.hitTime).toBe(new Date(slTickMs).toISOString());
    expect(afterSameBarSl.realizedRr).toBe(-1.0);
  });

  it("expires PENDING orders across a weekend / multi-hour wall-clock gap instead of filling 48h later", () => {
    const rec = makeRecord({ timeframe: "m5", maxPendingBars: 10 });
    const sundayOpenTs = T0 + 48 * 60 * 60 * 1000; // 48 hours later
    const bars: OhlcBar[] = [
      { timestamp: sundayOpenTs, open: 2001, high: 2002, low: 1999, close: 2000 },
    ];
    const res = advanceSignalLifecycle(rec, bars);
    expect(res.status).toBe("EXPIRED");
    expect(res.entryFilledAt).toBeNull();
  });

  it("invalidates PENDING limit order when bar opens gapped >50% toward SL past entry", () => {
    const rec = makeRecord(); // BUY entry=2000, SL=1990 (riskDist=10, 50% = 5 -> open < 1995 invalidates)
    const bars: OhlcBar[] = [
      bar(1, 1994, 1996, 1993, 1995),
    ];
    const res = advanceSignalLifecycle(rec, bars);
    expect(res.status).toBe("INVALIDATED");
    expect(res.entryFilledAt).toBeNull();
  });

  it("does not award TP1_HIT on the limit fill bar when candle wicks to TP1 but closes below TP1", () => {
    const rec = makeRecord(); // BUY entry=2000, SL=1990, TP1=2020
    const bars: OhlcBar[] = [
      bar(1, 2002, 2022, 1999, 2010), // fills limit at 2000, wicks above TP1 2020, closes at 2010 < TP1
    ];
    const res = advanceSignalLifecycle(rec, bars);
    expect(res.status).toBe("ACTIVE");
    expect(res.entryFilledAt).toBe(T0 + 1 * M15);
    expect(res.tp1HitAt).toBeNull();
  });

  it("rejects forming liveBar spike (e.g. XAUUSD 3678 -> 3568) without triggering phantom TP2", () => {
    const rec = makeRecord({
      symbol: "XAUUSD",
      timeframe: "m5",
      stance: "sell",
      status: "ACTIVE",
      entryPrice: 3678.03,
      entryFilledPrice: 3678.03,
      entryFilledAt: T0 + 5 * 60_000,
      stopLoss: 3687.82,
      activeStopLoss: 3687.82,
      takeProfit1: 3658.45,
      takeProfit2: 3648.65,
      currentPrice: 3678.56,
      evaluatedAt: new Date(T0 + 5 * 60_000).toISOString(),
    });
    const res = advanceSignalLifecycle(
      rec,
      [],
      {
        timestamp: T0 + 10 * 60_000,
        open: 3678.56,
        high: 3680.46,
        low: 3568.24,
        close: 3568.24,
      },
      T0 + 10 * 60_000 + 30_000,
    );
    expect(res.status).toBe("ACTIVE");
    expect(res.tp1HitAt).toBeNull();
    expect(res.hitTime).toBeNull();
    expect(res.maxFavorablePips).toBe(0);
  });

  it("does not allow pre-fill wick on the limit fill bar to trigger TP1/TP2 on subsequent live ticks of the same bar", () => {
    const M5 = 5 * 60 * 1000;
    const fillBarOpen = T0 + M5;
    const rec = makeRecord({
      timeframe: "m5",
      stance: "sell",
      executionModel: "limit_ce",
      entryPrice: 3678.03,
      entryMin: 3676.0,
      entryMax: 3679.0,
      stopLoss: 3687.82,
      activeStopLoss: 3687.82,
      takeProfit1: 3658.45,
      takeProfit2: 3648.65,
      currentPrice: 3674,
    });

    // Tick 1: fills SELL limit on bar open 3674 -> high 3679 -> close 3677 (while earlier pre-fill wick touched 3657!)
    const filled = advanceSignalLifecycle(
      rec,
      [],
      { timestamp: fillBarOpen, open: 3674, high: 3679, low: 3657, close: 3677 },
      fillBarOpen + 60_000,
    );
    expect(filled.status).toBe("ACTIVE");
    expect(filled.entryFilledAt).toBe(fillBarOpen + 60_000);
    expect(filled.tp1HitAt).toBeNull();

    // Tick 2 on SAME fill bar: close is 3676 (above TP1=3658.45), bar.low still carries pre-fill 3657
    const nextTickSameBar = advanceSignalLifecycle(
      filled,
      [],
      { timestamp: fillBarOpen, open: 3674, high: 3679, low: 3657, close: 3676 },
      fillBarOpen + 90_000,
    );
    expect(nextTickSameBar.status).toBe("ACTIVE");
    expect(nextTickSameBar.tp1HitAt).toBeNull();
  });

  it("arms early BE at +1.2R and closes as 0R BE_HIT without inflating win/TP1 counts", () => {
    const rec = makeRecord({
      entryPrice: 2000,
      stopLoss: 1990, // 1R = 10
      activeStopLoss: 1990,
      takeProfit1: 2020, // +2R
      takeProfit2: 2030, // +3R
    });
    const bars: OhlcBar[] = [
      bar(1, 2002, 2003, 1999.5, 2001), // fills limit at 2000
      bar(2, 2001, 2013, 2000.5, 2011), // reaches +1.3R (>= +1.2R) without touching TP1 (2020)
      bar(3, 2011, 2012, 1999, 2000),   // pulls back to entry -> early BE_HIT (0R), NOT SL_HIT (-1R)
    ];

    const res = advanceSignalLifecycle(rec, bars);
    expect(res.status).toBe("BE_HIT");
    expect(res.realizedRr).toBe(0);
    expect(res.tp1HitAt).toBeNull();

    const stats = computeSignalStats([res]);
    expect(stats.beHitCount).toBe(1);
    expect(stats.slHitCount).toBe(0);
    expect(stats.winTrades).toBe(0);
    expect(stats.tp1ReachedCount).toBe(0);
  });
});
