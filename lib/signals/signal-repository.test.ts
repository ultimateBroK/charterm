import { describe, expect, it } from "bun:test";
import { DatabaseSync } from "node:sqlite";
import { runMigrations } from "@/lib/db/migrate";
import type { OhlcBar } from "@/lib/forex/analyze";
import type { PriceActionSignal } from "./price-action-engine";
import {
  cancelPendingSignalInDb,
  evaluateLiveSignalInDb,
  getTrackedSignalById,
  listTrackedSignals,
  syncPlaybookSignalLifecycle,
} from "./signal-repository";
import { parseSnapshotBundle } from "./signal-snapshot";

const T0 = Date.UTC(2026, 10, 10, 14, 0, 0);
const M15 = 15 * 60 * 1000;

function createMemoryDb(): DatabaseSync {
  const db = new DatabaseSync(":memory:");
  runMigrations(db);
  return db;
}

function makeGradeASignal(confirmedBarTime: number, overrides: Partial<PriceActionSignal> = {}): PriceActionSignal {
  return {
    symbol: "XAUUSD",
    timeframe: "m15",
    htfTimeframe: "h4",
    stance: "buy",
    setup: "smc_a_sequence",
    setupNameVi: "Chuỗi A SMC",
    setupNameEn: "SMC Sequence A",
    executionModel: "limit_ce",
    executionStatus: "pending",
    confirmedBarTime,
    entryPrice: 2000,
    entryMin: 1999,
    entryMax: 2001,
    stopLoss: 1990,
    takeProfit1: 2020,
    takeProfit2: 2040,
    rrRatio: 2.0,
    invalidation: "Close below 1990",
    invalidationVi: "Đóng nến dưới 1990",
    lotSize: 0.05,
    riskUsd: 50,
    riskPercent: 0.5,
    accountBalance: 10_000,
    scorecard: {
      totalScore: 8,
      maxPossibleScore: 9,
      grade: "A",
      executable: true,
      items: [],
    } as unknown as PriceActionSignal["scorecard"],
    executable: true,
    notesVi: ["Setup Hạng A"],
    notesEn: ["Grade A setup"],
    timestamp: confirmedBarTime,
    ...overrides,
  };
}

describe("SQLite trading_signals repository", () => {
  it("records Grade A signal once, enforces 1-open-trade-per-pair, and surfaces SL_HIT with awaitingNewSetup", () => {
    const db = createMemoryDb();

    // 1. First Grade A signal arrives on bar T0 -> stored as PENDING
    const bars0: OhlcBar[] = [{ timestamp: T0, open: 2002, high: 2006, low: 2001, close: 2004 }];
    const sync1 = syncPlaybookSignalLifecycle({
      symbol: "XAUUSD",
      timeframe: "m15",
      signal: makeGradeASignal(T0),
      ltfBars: bars0,
      nowMs: T0,
      db,
    });
    expect(sync1.created).toBe(true);
    expect(sync1.displaySignal?.status).toBe("PENDING");
    expect(sync1.displaySignal?.awaitingNewSetup).toBe(false);

    // 2. Another Grade A signal at T0 + M15 while first is still PENDING -> MUST NOT create second open trade
    const bars1: OhlcBar[] = [
      ...bars0,
      { timestamp: T0 + M15, open: 2004, high: 2006, low: 2003, close: 2005 },
    ];
    const sync2 = syncPlaybookSignalLifecycle({
      symbol: "XAUUSD",
      timeframe: "m15",
      signal: makeGradeASignal(T0 + M15, { entryPrice: 2003 }),
      ltfBars: bars1,
      nowMs: T0 + M15,
      db,
    });
    expect(sync2.created).toBe(false);
    expect(sync2.displaySignal?.entryPrice).toBe(2000);
    expect(listTrackedSignals({ db }).signals).toHaveLength(1);

    // 3. Price pulls into entry (ACTIVE) then hits SL (SL_HIT)
    const barsSl: OhlcBar[] = [
      ...bars1,
      { timestamp: T0 + 2 * M15, open: 2005, high: 2005, low: 1999.5, close: 2001 },
      { timestamp: T0 + 3 * M15, open: 2001, high: 2002, low: 1989, close: 1991 },
    ];
    const syncSl = syncPlaybookSignalLifecycle({
      symbol: "XAUUSD",
      timeframe: "m15",
      signal: makeGradeASignal(T0 + 3 * M15, { executable: false, stance: "wait" }),
      ltfBars: barsSl,
      nowMs: T0 + 3 * M15,
      db,
    });
    expect(syncSl.displaySignal?.status).toBe("SL_HIT");
    expect(syncSl.displaySignal?.isValid).toBe(false);
    expect(syncSl.displaySignal?.awaitingNewSetup).toBe(true);
    expect(syncSl.openSignal).toBeNull();
  });

  it("allows manual cancel ONLY for PENDING signals and blocks cancelling ACTIVE/closed trades", () => {
    const db = createMemoryDb();
    const bars0: OhlcBar[] = [{ timestamp: T0, open: 2002, high: 2006, low: 2001, close: 2004 }];
    const sync1 = syncPlaybookSignalLifecycle({
      symbol: "XAUUSD",
      timeframe: "m15",
      signal: makeGradeASignal(T0),
      ltfBars: bars0,
      nowMs: T0,
      db,
    });
    const pendingId = sync1.displaySignal!.id;

    // Cancel pending -> succeeds
    const cancelRes = cancelPendingSignalInDb(pendingId, db, T0 + 60_000);
    expect(cancelRes.ok).toBe(true);
    if (cancelRes.ok) {
      expect(cancelRes.signal.status).toBe("CANCELLED");
    }

    // Create a confirmation trade (ACTIVE immediately) -> cancel MUST be rejected
    const sync2 = syncPlaybookSignalLifecycle({
      symbol: "EURUSD",
      timeframe: "m15",
      signal: makeGradeASignal(T0 + M15, {
        symbol: "EURUSD",
        executionModel: "confirmation",
        entryPrice: 1.1,
        entryMin: 1.0995,
        entryMax: 1.1005,
        stopLoss: 1.095,
        takeProfit1: 1.11,
        takeProfit2: 1.12,
      }),
      ltfBars: [{ timestamp: T0 + M15, open: 1.099, high: 1.101, low: 1.098, close: 1.1 }],
      nowMs: T0 + M15,
      db,
    });
    expect(sync2.displaySignal?.status).toBe("ACTIVE");
    const rejectCancel = cancelPendingSignalInDb(sync2.displaySignal!.id, db, T0 + 2 * M15);
    expect(rejectCancel.ok).toBe(false);
  });

  it("persists live SSE bar transitions via evaluateLiveSignalInDb and filters stats cleanly", () => {
    const db = createMemoryDb();
    const bars0: OhlcBar[] = [{ timestamp: T0, open: 2002, high: 2006, low: 2001, close: 2004 }];
    const sync1 = syncPlaybookSignalLifecycle({
      symbol: "XAUUSD",
      timeframe: "m15",
      signal: makeGradeASignal(T0),
      ltfBars: bars0,
      nowMs: T0,
      db,
    });
    const id = sync1.displaySignal!.id;

    // Live tick fills entry
    const filled = evaluateLiveSignalInDb({
      id,
      liveBar: { timestamp: T0 + M15, open: 2003, high: 2004, low: 1999.5, close: 2003 },
      nowMs: T0 + M15,
      db,
    });
    expect(filled?.status).toBe("ACTIVE");

    // Live tick hits TP1
    const tp1 = evaluateLiveSignalInDb({
      id,
      liveBar: { timestamp: T0 + 2 * M15, open: 2003, high: 2021, low: 2002, close: 2020 },
      nowMs: T0 + 2 * M15,
      db,
    });
    expect(tp1?.status).toBe("TP1_HIT");
    expect(tp1?.activeStopLoss).toBe(2000);

    const listed = listTrackedSignals({ symbol: "XAUUSD", statusGroup: "open", db });
    expect(listed.signals).toHaveLength(1);
    expect(listed.stats.runningTp2Count).toBe(1);
    expect(listed.stats.tp1HitRatePct).toBe(100);
  });

  it("rejects cross-symbol evaluateLiveSignalInDb ticks without mutating the tracked signal", () => {
    const db = createMemoryDb();
    const bars0: OhlcBar[] = [{ timestamp: T0, open: 2002, high: 2006, low: 2001, close: 2004 }];
    const sync1 = syncPlaybookSignalLifecycle({
      symbol: "XAUUSD",
      timeframe: "m15",
      signal: makeGradeASignal(T0),
      ltfBars: bars0,
      nowMs: T0,
      db,
    });
    const id = sync1.displaySignal!.id;

    // Cross-symbol mismatch (EURUSD tick sent while switching pairs)
    const mismatched = evaluateLiveSignalInDb({
      id,
      symbol: "EURUSD",
      timeframe: "m15",
      liveBar: { timestamp: T0 + M15, open: 1.1, high: 1.105, low: 1.095, close: 1.101 },
      nowMs: T0 + M15,
      db,
    });
    expect(mismatched?.status).toBe("PENDING");
    expect(mismatched?.maxFavorablePips).toBe(0);

    // Even if symbol is omitted, off-scale price bar is rejected
    const offScale = evaluateLiveSignalInDb({
      id,
      liveBar: { timestamp: T0 + M15, open: 1.1, high: 1.105, low: 1.095, close: 1.101 },
      nowMs: T0 + M15,
      db,
    });
    expect(offScale?.status).toBe("PENDING");
  });

  it("blocks duplicate re-entry at the exact same exhausted POI after SL_HIT within cooldown", () => {
    const db = createMemoryDb();
    const bars0: OhlcBar[] = [{ timestamp: T0, open: 1.0986, high: 1.0992, low: 1.0985, close: 1.099 }];
    const sync1 = syncPlaybookSignalLifecycle({
      symbol: "EURUSD",
      timeframe: "m5",
      signal: makeGradeASignal(T0, {
        symbol: "EURUSD",
        timeframe: "m5",
        entryPrice: 1.0984,
        entryMin: 1.0983,
        entryMax: 1.0985,
        stopLoss: 1.0972,
        takeProfit1: 1.1008,
        takeProfit2: 1.102,
      }),
      ltfBars: bars0,
      nowMs: T0 + 23_000,
      db,
    });
    expect(sync1.created).toBe(true);
    // createdAt should preserve non-round wall-clock nowMs
    expect(sync1.displaySignal?.createdAt).toBe(new Date(T0 + 23_000).toISOString());

    // Fill and hit SL
    const M5 = 5 * 60 * 1000;
    syncPlaybookSignalLifecycle({
      symbol: "EURUSD",
      timeframe: "m5",
      signal: makeGradeASignal(T0 + 2 * M5, { symbol: "EURUSD", timeframe: "m5", executable: false, stance: "wait" }),
      ltfBars: [
        ...bars0,
        { timestamp: T0 + M5, open: 1.099, high: 1.0992, low: 1.0983, close: 1.0986 },
        { timestamp: T0 + 2 * M5, open: 1.0986, high: 1.0987, low: 1.097, close: 1.0971 },
      ],
      nowMs: T0 + 2 * M5 + 15_000,
      db,
    });

    // Attempt to re-emit at exact same POI price 3 bars later -> must be blocked by cooldown
    const dup = syncPlaybookSignalLifecycle({
      symbol: "EURUSD",
      timeframe: "m5",
      signal: makeGradeASignal(T0 + 3 * M5, {
        symbol: "EURUSD",
        timeframe: "m5",
        entryPrice: 1.0984,
        entryMin: 1.0983,
        entryMax: 1.0985,
        stopLoss: 1.0972,
        takeProfit1: 1.1008,
        takeProfit2: 1.102,
      }),
      ltfBars: [{ timestamp: T0 + 3 * M5, open: 1.099, high: 1.0995, low: 1.0988, close: 1.0992 }],
      nowMs: T0 + 3 * M5 + 12_000,
      db,
    });
    expect(dup.created).toBe(false);
    expect(listTrackedSignals({ symbol: "EURUSD", db }).signals).toHaveLength(1);
  });

  it("captures snapshot on TP1_HIT and updates snapshot with panoramic TF when TP2_HIT occurs later", () => {
    const db = createMemoryDb();
    const M5 = 5 * 60 * 1000;
    const baseBars: OhlcBar[] = [];
    for (let i = -12; i <= 0; i++) {
      baseBars.push({
        timestamp: T0 + i * M5,
        open: 3670,
        high: 3674,
        low: 3668,
        close: 3671,
      });
    }

    const sync1 = syncPlaybookSignalLifecycle({
      symbol: "XAUUSD",
      timeframe: "m5",
      signal: makeGradeASignal(T0, {
        symbol: "XAUUSD",
        timeframe: "m5",
        stance: "sell",
        entryPrice: 3672,
        entryMin: 3671,
        entryMax: 3673,
        stopLoss: 3682,
        takeProfit1: 3652,
        takeProfit2: 3642,
      }),
      ltfBars: baseBars,
      nowMs: T0,
      db,
    });
    const id = sync1.displaySignal!.id;
    expect(sync1.displaySignal?.snapshotSummary).toBeNull();

    // Fill at bar +1, then hit TP1 at bar +20 (~1h40m -> stays M5)
    const tp1Bars: OhlcBar[] = [...baseBars];
    tp1Bars.push({ timestamp: T0 + M5, open: 3671, high: 3673, low: 3668, close: 3669 });
    for (let i = 2; i < 20; i++) {
      tp1Bars.push({
        timestamp: T0 + i * M5,
        open: 3668 - i * 0.5,
        high: 3670 - i * 0.5,
        low: 3664 - i * 0.5,
        close: 3666 - i * 0.5,
      });
    }
    tp1Bars.push({ timestamp: T0 + 20 * M5, open: 3656, high: 3657, low: 3651, close: 3653 });

    const syncTp1 = syncPlaybookSignalLifecycle({
      symbol: "XAUUSD",
      timeframe: "m5",
      signal: makeGradeASignal(T0 + 20 * M5, { symbol: "XAUUSD", timeframe: "m5", executable: false, stance: "wait" }),
      ltfBars: tp1Bars,
      nowMs: T0 + 20 * M5,
      db,
    });
    expect(syncTp1.displaySignal?.status).toBe("TP1_HIT");
    expect(syncTp1.displaySignal?.snapshotSummary?.latestMilestone).toBe("TP1_HIT");
    expect(syncTp1.displaySignal?.snapshotSummary?.timeframe).toBe("m5");
    expect(syncTp1.displaySignal?.snapshotSummary?.autoUpgraded).toBe(false);

    // Continue holding until bar +58 (4h50m > 48 M5 bars -> auto upgrades to M15) and hit TP2
    const tp2Bars: OhlcBar[] = [...tp1Bars];
    for (let i = 21; i < 58; i++) {
      tp2Bars.push({
        timestamp: T0 + i * M5,
        open: 3652,
        high: 3655,
        low: 3648,
        close: 3650,
      });
    }
    tp2Bars.push({ timestamp: T0 + 58 * M5, open: 3649, high: 3650, low: 3641, close: 3642 });

    const syncTp2 = syncPlaybookSignalLifecycle({
      symbol: "XAUUSD",
      timeframe: "m5",
      signal: makeGradeASignal(T0 + 58 * M5, { symbol: "XAUUSD", timeframe: "m5", executable: false, stance: "wait" }),
      ltfBars: tp2Bars,
      nowMs: T0 + 58 * M5,
      db,
    });
    expect(syncTp2.displaySignal?.status).toBe("TP2_HIT");
    expect(syncTp2.displaySignal?.snapshotSummary?.latestMilestone).toBe("TP2_HIT");
    expect(syncTp2.displaySignal?.snapshotSummary?.capturedMilestones).toEqual(["TP1_HIT", "TP2_HIT"]);
    expect(syncTp2.displaySignal?.snapshotSummary?.timeframe).toBe("m15");
    expect(syncTp2.displaySignal?.snapshotSummary?.autoUpgraded).toBe(true);

    // Persisted raw bundle in SQLite preserves BOTH TP1_HIT and TP2_HIT captures
    const rawRec = getTrackedSignalById(id, db);
    const bundle = parseSnapshotBundle(rawRec?.snapshotJson);
    expect(bundle?.latestMilestone).toBe("TP2_HIT");
    expect(bundle?.captures.TP1_HIT?.timeframe).toBe("m5");
    expect(bundle?.captures.TP2_HIT?.timeframe).toBe("m15");
    expect((bundle?.captures.TP2_HIT?.bars.length ?? 0)).toBeGreaterThan(15);

    // List endpoint strips raw snapshotJson but exposes lightweight snapshotSummary
    const listed = listTrackedSignals({ symbol: "XAUUSD", db });
    expect(listed.signals[0]?.snapshotJson).toBeNull();
    expect(listed.signals[0]?.snapshotSummary?.latestMilestone).toBe("TP2_HIT");
  });

  it("filters signals and stats strictly to the requested multi-symbol list", () => {
    const db = createMemoryDb();
    syncPlaybookSignalLifecycle({
      symbol: "XAUUSD",
      timeframe: "m5",
      signal: makeGradeASignal(T0, { symbol: "XAUUSD", timeframe: "m5" }),
      ltfBars: [{ timestamp: T0, open: 2002, high: 2006, low: 2001, close: 2004 }],
      nowMs: T0,
      db,
    });
    syncPlaybookSignalLifecycle({
      symbol: "EURUSD",
      timeframe: "m5",
      signal: makeGradeASignal(T0, {
        symbol: "EURUSD",
        timeframe: "m5",
        entryPrice: 1.1,
        entryMin: 1.0998,
        entryMax: 1.1002,
        stopLoss: 1.098,
        takeProfit1: 1.104,
        takeProfit2: 1.106,
      }),
      ltfBars: [{ timestamp: T0, open: 1.1005, high: 1.101, low: 1.1003, close: 1.1006 }],
      nowMs: T0,
      db,
    });
    syncPlaybookSignalLifecycle({
      symbol: "GBPUSD",
      timeframe: "m5",
      signal: makeGradeASignal(T0, {
        symbol: "GBPUSD",
        timeframe: "m5",
        entryPrice: 1.25,
        entryMin: 1.2498,
        entryMax: 1.2502,
        stopLoss: 1.248,
        takeProfit1: 1.254,
        takeProfit2: 1.256,
      }),
      ltfBars: [{ timestamp: T0, open: 1.2505, high: 1.251, low: 1.2503, close: 1.2506 }],
      nowMs: T0,
      db,
    });

    const filtered = listTrackedSignals({ symbols: ["XAUUSD", "EURUSD"], db });
    expect(filtered.signals.map((s) => s.symbol).sort()).toEqual(["EURUSD", "XAUUSD"]);
    expect(filtered.stats.totalSignals).toBe(2);
    expect(filtered.stats.symbolBreakdown.map((r) => r.symbol).sort()).toEqual(["EURUSD", "XAUUSD"]);
  });

  it("rejects outlier liveBar spikes in evaluateLiveSignalInDb without mutating status or snapshot", () => {
    const db = createMemoryDb();
    const M5 = 5 * 60 * 1000;
    const sync1 = syncPlaybookSignalLifecycle({
      symbol: "XAUUSD",
      timeframe: "m5",
      signal: makeGradeASignal(T0, {
        symbol: "XAUUSD",
        timeframe: "m5",
        stance: "sell",
        executionModel: "confirmation",
        entryPrice: 3678.03,
        entryMin: 3677.0,
        entryMax: 3679.0,
        stopLoss: 3687.82,
        takeProfit1: 3658.45,
        takeProfit2: 3648.65,
      }),
      ltfBars: [{ timestamp: T0, open: 3680, high: 3681, low: 3677, close: 3678.03 }],
      nowMs: T0,
      db,
    });
    const id = sync1.displaySignal!.id;
    expect(sync1.displaySignal?.status).toBe("ACTIVE");

    // Corrupt forming bar dropping ~3% to 3568.24 -> must be rejected cleanly
    const spiked = evaluateLiveSignalInDb({
      id,
      symbol: "XAUUSD",
      timeframe: "m5",
      liveBar: {
        timestamp: T0 + M5,
        open: 3678.56,
        high: 3680.46,
        low: 3568.24,
        close: 3568.24,
      },
      nowMs: T0 + M5 + 56_000,
      db,
    });
    expect(spiked?.status).toBe("ACTIVE");
    expect(spiked?.tp1HitAt).toBeNull();
    expect(spiked?.hitTime).toBeNull();
    expect(spiked?.snapshotSummary).toBeNull();

    const stored = getTrackedSignalById(id, db);
    expect(stored?.status).toBe("ACTIVE");
    expect(stored?.snapshotJson).toBeNull();
  });

  it("blocks duplicate same-POI re-entry within cooldown after TP2_HIT or CHASED and allows once cooldown expires", () => {
    const db = createMemoryDb();
    const M5 = 5 * 60 * 1000;

    // 1. Long-held XAUUSD SELL fills and hits TP2_HIT 20 bars after confirmed_bar_time
    const bars0: OhlcBar[] = [{ timestamp: T0, open: 3675, high: 3677, low: 3674, close: 3676 }];
    syncPlaybookSignalLifecycle({
      symbol: "XAUUSD",
      timeframe: "m5",
      signal: makeGradeASignal(T0, {
        symbol: "XAUUSD",
        timeframe: "m5",
        stance: "sell",
        entryPrice: 3678.03,
        entryMin: 3677,
        entryMax: 3679,
        stopLoss: 3687.82,
        takeProfit1: 3658.45,
        takeProfit2: 3648.65,
      }),
      ltfBars: bars0,
      nowMs: T0,
      db,
    });
    const runBars: OhlcBar[] = [...bars0];
    for (let i = 1; i < 20; i++) {
      runBars.push({
        timestamp: T0 + i * M5,
        open: 3678,
        high: 3680,
        low: 3670,
        close: 3672,
      });
    }
    runBars.push({ timestamp: T0 + 20 * M5, open: 3660, high: 3661, low: 3647, close: 3648 });
    syncPlaybookSignalLifecycle({
      symbol: "XAUUSD",
      timeframe: "m5",
      signal: makeGradeASignal(T0 + 20 * M5, { symbol: "XAUUSD", timeframe: "m5", executable: false, stance: "wait" }),
      ltfBars: runBars,
      nowMs: T0 + 20 * M5,
      db,
    });

    // 3 bars after hit_time (even though 23 bars after confirmed_bar_time), same POI (~3679.01) must be blocked!
    const dupAfterTp2 = syncPlaybookSignalLifecycle({
      symbol: "XAUUSD",
      timeframe: "m5",
      signal: makeGradeASignal(T0 + 23 * M5, {
        symbol: "XAUUSD",
        timeframe: "m5",
        stance: "sell",
        setup: "trend_pullback",
        entryPrice: 3679.01,
        entryMin: 3678,
        entryMax: 3680,
        stopLoss: 3685.85,
        takeProfit1: 3665.33,
        takeProfit2: 3658.49,
      }),
      ltfBars: [{ timestamp: T0 + 23 * M5, open: 3677, high: 3679, low: 3675, close: 3676 }],
      nowMs: T0 + 23 * M5,
      db,
    });
    expect(dupAfterTp2.created).toBe(false);

    // 13 bars after hit_time (>12 bar cooldown) at same POI -> allowed
    const afterCooldown = syncPlaybookSignalLifecycle({
      symbol: "XAUUSD",
      timeframe: "m5",
      signal: makeGradeASignal(T0 + 33 * M5, {
        symbol: "XAUUSD",
        timeframe: "m5",
        stance: "sell",
        setup: "trend_pullback",
        entryPrice: 3679.01,
        entryMin: 3678,
        entryMax: 3680,
        stopLoss: 3685.85,
        takeProfit1: 3665.33,
        takeProfit2: 3658.49,
      }),
      ltfBars: [{ timestamp: T0 + 33 * M5, open: 3677, high: 3679, low: 3675, close: 3676 }],
      nowMs: T0 + 33 * M5,
      db,
    });
    expect(afterCooldown.created).toBe(true);

    // 2. CHASED spam blocking on another symbol
    syncPlaybookSignalLifecycle({
      symbol: "EURUSD",
      timeframe: "m5",
      signal: makeGradeASignal(T0, {
        symbol: "EURUSD",
        timeframe: "m5",
        stance: "buy",
        entryPrice: 1.1,
        entryMin: 1.0998,
        entryMax: 1.1002,
        stopLoss: 1.098,
        takeProfit1: 1.104,
        takeProfit2: 1.106,
      }),
      ltfBars: [{ timestamp: T0, open: 1.1005, high: 1.101, low: 1.1003, close: 1.1006 }],
      nowMs: T0,
      db,
    });
    // Next bar chases >65% toward TP1
    syncPlaybookSignalLifecycle({
      symbol: "EURUSD",
      timeframe: "m5",
      signal: makeGradeASignal(T0 + M5, { symbol: "EURUSD", timeframe: "m5", executable: false, stance: "wait" }),
      ltfBars: [
        { timestamp: T0, open: 1.1005, high: 1.101, low: 1.1003, close: 1.1006 },
        { timestamp: T0 + M5, open: 1.101, high: 1.1032, low: 1.1009, close: 1.103 },
      ],
      nowMs: T0 + M5,
      db,
    });
    const dupAfterChased = syncPlaybookSignalLifecycle({
      symbol: "EURUSD",
      timeframe: "m5",
      signal: makeGradeASignal(T0 + 2 * M5, {
        symbol: "EURUSD",
        timeframe: "m5",
        stance: "buy",
        entryPrice: 1.1,
        entryMin: 1.0998,
        entryMax: 1.1002,
        stopLoss: 1.098,
        takeProfit1: 1.104,
        takeProfit2: 1.106,
      }),
      ltfBars: [{ timestamp: T0 + 2 * M5, open: 1.1005, high: 1.101, low: 1.1003, close: 1.1006 }],
      nowMs: T0 + 2 * M5,
      db,
    });
    expect(dupAfterChased.created).toBe(false);
  });
});
