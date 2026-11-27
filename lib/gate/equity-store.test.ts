import { afterEach, beforeEach, describe, expect, it } from "bun:test";
import { DatabaseSync } from "node:sqlite";
import { runMigrations } from "@/lib/db/migrate";
import { listGateEquitySnapshots, recordGateEquitySnapshot } from "./equity-store";
import type { GateAccountSnapshot } from "./types";

function makeSnapshot(overrides: {
  accountUid?: number;
  fetchedAt: number;
  totalNavUsdt: number;
  cumulativeDividendsUsdt?: number;
}): GateAccountSnapshot {
  return {
    accountUid: overrides.accountUid ?? 17776706,
    fetchedAt: overrides.fetchedAt,
    stale: false,
    unifiedMode: "classic",
    totalBalanceUsdt: null,
    totalBalanceBtc: null,
    feeInfo: null,
    stockAssets: null,
    stockPositions: [],
    stockOpenOrders: [],
    stockOrderHistory: [],
    stockTransactions: [],
    earnLends: [],
    earnInterestRecords: [],
    earnLendRecords: [],
    spotBalances: [],
    spotOpenOrdersCount: 0,
    smallBalances: [],
    deposits: [],
    withdrawals: [],
    futures: null,
    unified: null,
    tradfiAssets: null,
    metrics: {
      totalNavUsdt: overrides.totalNavUsdt,
      totalNavBtc: overrides.totalNavUsdt / 60000,
      unrealizedPnlUsdt: -7.83,
      todayPnlUsdt: 2.5,
      stocksEquityUsdt: 144.88,
      stocksCashUsdt: 0.46,
      stocksMarketValueUsdt: 144.42,
      stocksCostBasisUsdt: 152.27,
      stocksRoiPct: -5.15,
      totalDividendsUsdt: overrides.cumulativeDividendsUsdt ?? 0.08735364,
      totalStockFeesUsdt: 0.15,
      totalStockDepositedUsdt: 150,
      earnTotalUsdt: 0.93,
      spotTotalUsdt: 0.31,
      futuresTotalUsdt: 0,
      walletAllocations: [],
      holdingAllocations: [],
      dividendCurve: [],
    },
    modules: {},
  };
}

describe("Gate SQLite equity snapshot store", () => {
  let db: DatabaseSync;

  beforeEach(() => {
    db = new DatabaseSync(":memory:");
    runMigrations(db);
  });

  afterEach(() => {
    db.close();
  });

  it("deduplicates snapshots within the same 5-minute bucket via upsert", () => {
    const baseBucketStart = 1795800000000; // divisible by 300_000
    recordGateEquitySnapshot(
      makeSnapshot({ fetchedAt: baseBucketStart + 10_000, totalNavUsdt: 145.5 }),
      db,
    );
    recordGateEquitySnapshot(
      makeSnapshot({ fetchedAt: baseBucketStart + 120_000, totalNavUsdt: 146.12 }),
      db,
    );

    const all = listGateEquitySnapshots(17776706, "all", db);
    expect(all.length).toBe(1);
    expect(all[0]!.totalUsdt).toBeCloseTo(146.12, 4);
    expect(all[0]!.recordedAt).toBe(baseBucketStart + 120_000);
  });

  it("filters ranges (24h, 7d, 30d, all) in chronological order", () => {
    const now = Date.now();
    const hour = 3600_000;
    const day = 24 * hour;

    recordGateEquitySnapshot(
      makeSnapshot({ fetchedAt: now - 40 * day, totalNavUsdt: 120 }),
      db,
    );
    recordGateEquitySnapshot(
      makeSnapshot({ fetchedAt: now - 10 * day, totalNavUsdt: 135 }),
      db,
    );
    recordGateEquitySnapshot(
      makeSnapshot({ fetchedAt: now - 3 * day, totalNavUsdt: 142 }),
      db,
    );
    recordGateEquitySnapshot(
      makeSnapshot({ fetchedAt: now - 2 * hour, totalNavUsdt: 146.12 }),
      db,
    );

    const r24h = listGateEquitySnapshots(17776706, "24h", db);
    const r7d = listGateEquitySnapshots(17776706, "7d", db);
    const r30d = listGateEquitySnapshots(17776706, "30d", db);
    const rAll = listGateEquitySnapshots(17776706, "all", db);

    expect(r24h.map((p) => p.totalUsdt)).toEqual([146.12]);
    expect(r7d.map((p) => p.totalUsdt)).toEqual([142, 146.12]);
    expect(r30d.map((p) => p.totalUsdt)).toEqual([135, 142, 146.12]);
    expect(rAll.map((p) => p.totalUsdt)).toEqual([120, 135, 142, 146.12]);
  });
});
