import type { DatabaseSync } from "node:sqlite";
import { getCachedStatement, getDb } from "@/lib/db/sqlite";
import type { GateAccountSnapshot, GateEquityPoint, GateEquityRange } from "./types";

const BUCKET_WINDOW_MS = 300_000; // 5 minutes

export function toFiveMinuteBucket(timestampMs: number): number {
  return Math.floor(timestampMs / BUCKET_WINDOW_MS);
}

export function recordGateEquitySnapshot(
  snapshot: GateAccountSnapshot,
  dbOverride?: DatabaseSync,
): void {
  if (snapshot.stale) return;
  const db = dbOverride ?? getDb();
  const recordedAt = Number.isFinite(snapshot.fetchedAt) ? snapshot.fetchedAt : Date.now();
  const bucketMinute = toFiveMinuteBucket(recordedAt);
  const m = snapshot.metrics;

  getCachedStatement(
    db,
    `INSERT INTO gate_equity_snapshots (
      account_uid, recorded_at, bucket_minute, total_usdt, total_btc,
      unrealized_pnl_usdt, stocks_equity_usdt, earn_usdt, spot_usdt,
      futures_usdt, today_pnl_usdt, cumulative_dividends_usdt
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(account_uid, bucket_minute) DO UPDATE SET
      recorded_at = excluded.recorded_at,
      total_usdt = excluded.total_usdt,
      total_btc = excluded.total_btc,
      unrealized_pnl_usdt = excluded.unrealized_pnl_usdt,
      stocks_equity_usdt = excluded.stocks_equity_usdt,
      earn_usdt = excluded.earn_usdt,
      spot_usdt = excluded.spot_usdt,
      futures_usdt = excluded.futures_usdt,
      today_pnl_usdt = excluded.today_pnl_usdt,
      cumulative_dividends_usdt = excluded.cumulative_dividends_usdt`,
  ).run(
    snapshot.accountUid || 0,
    recordedAt,
    bucketMinute,
    m.totalNavUsdt,
    m.totalNavBtc,
    m.unrealizedPnlUsdt,
    m.stocksEquityUsdt,
    m.earnTotalUsdt,
    m.spotTotalUsdt,
    m.futuresTotalUsdt,
    m.todayPnlUsdt,
    m.totalDividendsUsdt,
  );
}

function cutoffForRange(range: GateEquityRange, nowMs: number): number {
  switch (range) {
    case "24h":
      return nowMs - 24 * 3600_000;
    case "7d":
      return nowMs - 7 * 24 * 3600_000;
    case "30d":
      return nowMs - 30 * 24 * 3600_000;
    case "all":
    default:
      return 0;
  }
}

export function listGateEquitySnapshots(
  accountUid: number,
  range: GateEquityRange = "30d",
  dbOverride?: DatabaseSync,
): GateEquityPoint[] {
  const db = dbOverride ?? getDb();
  const sinceMs = cutoffForRange(range, Date.now());
  const uid = accountUid || 0;

  const rows =
    uid > 0
      ? (getCachedStatement(
          db,
          `SELECT recorded_at, total_usdt, total_btc, unrealized_pnl_usdt,
                  stocks_equity_usdt, earn_usdt, spot_usdt, futures_usdt,
                  today_pnl_usdt, cumulative_dividends_usdt
           FROM gate_equity_snapshots
           WHERE account_uid = ? AND recorded_at >= ?
           ORDER BY recorded_at ASC
           LIMIT 2000`,
        ).all(uid, sinceMs) as Array<Record<string, number>>)
      : (getCachedStatement(
          db,
          `SELECT recorded_at, total_usdt, total_btc, unrealized_pnl_usdt,
                  stocks_equity_usdt, earn_usdt, spot_usdt, futures_usdt,
                  today_pnl_usdt, cumulative_dividends_usdt
           FROM gate_equity_snapshots
           WHERE recorded_at >= ?
           ORDER BY recorded_at ASC
           LIMIT 2000`,
        ).all(sinceMs) as Array<Record<string, number>>);

  return rows.map((r) => ({
    recordedAt: Number(r.recorded_at),
    totalUsdt: Number(r.total_usdt),
    totalBtc: Number(r.total_btc),
    unrealizedPnlUsdt: Number(r.unrealized_pnl_usdt),
    stocksEquityUsdt: Number(r.stocks_equity_usdt),
    earnUsdt: Number(r.earn_usdt),
    spotUsdt: Number(r.spot_usdt),
    futuresUsdt: Number(r.futures_usdt),
    todayPnlUsdt: Number(r.today_pnl_usdt),
    cumulativeDividendsUsdt: Number(r.cumulative_dividends_usdt),
  }));
}
