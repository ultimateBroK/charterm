import type { DatabaseSync } from "node:sqlite";
import { getCachedStatement, getDb } from "@/lib/db/sqlite";
import type { OhlcBar } from "@/lib/forex/analyze";
import {
  advanceOrbSignal,
  computeOrbPortfolioStats,
  isOpenOrbStatus,
  normalizeOrbSymbol,
  ORB_SYMBOL_CONFIG,
  scanOrbHistoricalSignals,
  type OrbPortfolioStats,
  type OrbSignalRecord,
  type OrbSignalStatus,
  type OrbSymbol,
} from "./orb-engine";

type RawOrbRow = {
  id: string;
  symbol: string;
  timeframe: string;
  session_date: string;
  or_high: number;
  or_low: number;
  fvg_top: number;
  fvg_bottom: number;
  confirmed_bar_time: number;
  stance: string;
  entry_price: number;
  stop_loss: number;
  take_profit: number;
  rr_ratio: number;
  risk_percent: number;
  risk_usd: number;
  lot_size: number;
  account_balance: number;
  status: string;
  bars_elapsed: number;
  max_pending_bars: number;
  entry_filled_at: number | null;
  entry_filled_price: number | null;
  current_price: number | null;
  exit_at: number | null;
  exit_price: number | null;
  realized_rr: number | null;
  pnl_usd: number | null;
  invalidation_reason: string | null;
  created_at: string;
  updated_at: string;
};

const initializedDbs = new WeakSet<DatabaseSync>();

export function ensureOrbSignalsTable(db: DatabaseSync = getDb()): void {
  if (initializedDbs.has(db)) return;
  db.exec(`
    CREATE TABLE IF NOT EXISTS orb_fvg_signals (
      id TEXT PRIMARY KEY,
      symbol TEXT NOT NULL,
      timeframe TEXT NOT NULL,
      session_date TEXT NOT NULL,
      or_high REAL NOT NULL,
      or_low REAL NOT NULL,
      fvg_top REAL NOT NULL,
      fvg_bottom REAL NOT NULL,
      confirmed_bar_time INTEGER NOT NULL,
      stance TEXT NOT NULL,
      entry_price REAL NOT NULL,
      stop_loss REAL NOT NULL,
      take_profit REAL NOT NULL,
      rr_ratio REAL NOT NULL,
      risk_percent REAL NOT NULL,
      risk_usd REAL NOT NULL,
      lot_size REAL NOT NULL,
      account_balance REAL NOT NULL DEFAULT 10000,
      status TEXT NOT NULL DEFAULT 'PENDING',
      bars_elapsed INTEGER NOT NULL DEFAULT 0,
      max_pending_bars INTEGER NOT NULL DEFAULT 10,
      entry_filled_at INTEGER,
      entry_filled_price REAL,
      current_price REAL,
      exit_at INTEGER,
      exit_price REAL,
      realized_rr REAL,
      pnl_usd REAL,
      invalidation_reason TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE UNIQUE INDEX IF NOT EXISTS orb_fvg_symbol_tf_bar_idx
      ON orb_fvg_signals (symbol, timeframe, confirmed_bar_time);
    CREATE INDEX IF NOT EXISTS orb_fvg_status_idx
      ON orb_fvg_signals (status, session_date);
  `);
  initializedDbs.add(db);
}

function mapRow(row: RawOrbRow): OrbSignalRecord {
  const symbol = normalizeOrbSymbol(row.symbol);
  return {
    id: row.id,
    symbol,
    timeframe: row.timeframe === "m15" ? "m15" : "m5",
    sessionDate: row.session_date,
    orHigh: row.or_high,
    orLow: row.or_low,
    fvgTop: row.fvg_top,
    fvgBottom: row.fvg_bottom,
    confirmedBarTime: row.confirmed_bar_time,
    stance: row.stance === "sell" ? "sell" : "buy",
    entryPrice: row.entry_price,
    stopLoss: row.stop_loss,
    takeProfit: row.take_profit,
    rrRatio: row.rr_ratio,
    riskPercent: row.risk_percent,
    riskUsd: row.risk_usd,
    lotSize: row.lot_size,
    accountBalance: row.account_balance,
    status: row.status as OrbSignalStatus,
    barsElapsed: row.bars_elapsed,
    maxPendingBars: row.max_pending_bars,
    entryFilledAt: row.entry_filled_at ?? null,
    entryFilledPrice: row.entry_filled_price ?? null,
    currentPrice: row.current_price ?? null,
    exitAt: row.exit_at ?? null,
    exitPrice: row.exit_price ?? null,
    realizedRr: row.realized_rr ?? null,
    pnlUsd: row.pnl_usd ?? null,
    invalidationReason: row.invalidation_reason ?? null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function upsertOrbSignalInsertIgnore(db: DatabaseSync, rec: OrbSignalRecord): void {
  ensureOrbSignalsTable(db);
  getCachedStatement(
    db,
    `INSERT OR IGNORE INTO orb_fvg_signals (
      id, symbol, timeframe, session_date, or_high, or_low, fvg_top, fvg_bottom,
      confirmed_bar_time, stance, entry_price, stop_loss, take_profit, rr_ratio,
      risk_percent, risk_usd, lot_size, account_balance, status, bars_elapsed,
      max_pending_bars, entry_filled_at, entry_filled_price, current_price,
      exit_at, exit_price, realized_rr, pnl_usd, invalidation_reason, created_at, updated_at
    ) VALUES (
      ?, ?, ?, ?, ?, ?, ?, ?,
      ?, ?, ?, ?, ?, ?,
      ?, ?, ?, ?, ?, ?,
      ?, ?, ?, ?,
      ?, ?, ?, ?, ?, ?, ?
    )`,
  ).run(
    rec.id,
    rec.symbol,
    rec.timeframe,
    rec.sessionDate,
    rec.orHigh,
    rec.orLow,
    rec.fvgTop,
    rec.fvgBottom,
    rec.confirmedBarTime,
    rec.stance,
    rec.entryPrice,
    rec.stopLoss,
    rec.takeProfit,
    rec.rrRatio,
    rec.riskPercent,
    rec.riskUsd,
    rec.lotSize,
    rec.accountBalance,
    rec.status,
    rec.barsElapsed,
    rec.maxPendingBars,
    rec.entryFilledAt,
    rec.entryFilledPrice,
    rec.currentPrice,
    rec.exitAt,
    rec.exitPrice,
    rec.realizedRr,
    rec.pnlUsd,
    rec.invalidationReason,
    rec.createdAt,
    rec.updatedAt,
  );
}

function persistOrbUpdate(db: DatabaseSync, rec: OrbSignalRecord): void {
  ensureOrbSignalsTable(db);
  getCachedStatement(
    db,
    `UPDATE orb_fvg_signals
     SET status = ?,
         bars_elapsed = ?,
         entry_filled_at = ?,
         entry_filled_price = ?,
         current_price = ?,
         exit_at = ?,
         exit_price = ?,
         realized_rr = ?,
         pnl_usd = ?,
         invalidation_reason = ?,
         updated_at = ?
     WHERE id = ?`,
  ).run(
    rec.status,
    rec.barsElapsed,
    rec.entryFilledAt,
    rec.entryFilledPrice,
    rec.currentPrice,
    rec.exitAt,
    rec.exitPrice,
    rec.realizedRr,
    rec.pnlUsd,
    rec.invalidationReason,
    rec.updatedAt,
    rec.id,
  );
}

export function listOrbSignalsInDb(opts?: {
  symbol?: OrbSymbol | "ALL";
  limit?: number;
  db?: DatabaseSync;
}): OrbSignalRecord[] {
  const db = opts?.db ?? getDb();
  ensureOrbSignalsTable(db);
  const limit = Math.max(1, Math.min(500, opts?.limit ?? 300));
  if (opts?.symbol && opts.symbol !== "ALL") {
    const rows = getCachedStatement(
      db,
      `SELECT * FROM orb_fvg_signals WHERE symbol = ? ORDER BY confirmed_bar_time DESC LIMIT ?`,
    ).all(opts.symbol, limit) as RawOrbRow[];
    return rows.map(mapRow);
  }
  const rows = getCachedStatement(
    db,
    `SELECT * FROM orb_fvg_signals ORDER BY confirmed_bar_time DESC LIMIT ?`,
  ).all(limit) as RawOrbRow[];
  return rows.map(mapRow);
}

export function syncOrbSignalsForSymbol(params: {
  symbol: OrbSymbol;
  bars: OhlcBar[];
  livePrice?: number | null;
  accountBalance?: number;
  riskPercent?: number;
  db?: DatabaseSync;
}): {
  openSignal: OrbSignalRecord | null;
  signals: OrbSignalRecord[];
} {
  const db = params.db ?? getDb();
  ensureOrbSignalsTable(db);
  const symbol = params.symbol;
  const cfg = ORB_SYMBOL_CONFIG[symbol];

  // 1. Advance existing PENDING / ACTIVE signals in SQLite against latest bars
  const openRows = getCachedStatement(
    db,
    `SELECT * FROM orb_fvg_signals
     WHERE symbol = ? AND timeframe = ? AND status IN ('PENDING', 'ACTIVE')
     ORDER BY confirmed_bar_time DESC`,
  ).all(symbol, cfg.timeframe) as RawOrbRow[];

  for (const row of openRows) {
    const rec = mapRow(row);
    const updated = advanceOrbSignal(rec, params.bars, params.livePrice);
    persistOrbUpdate(db, updated);
  }

  // 2. Scan bars causally and insert any historical/new closed-bar signals idempotently
  const scanned = scanOrbHistoricalSignals(params.bars, symbol, {
    accountBalance: params.accountBalance ?? 10_000,
    riskPercent: params.riskPercent ?? 0.5,
  });

  if (scanned.length > 0) {
    db.exec("BEGIN TRANSACTION;");
    try {
      for (const s of scanned) {
        upsertOrbSignalInsertIgnore(db, s);
      }
      db.exec("COMMIT;");
    } catch (err) {
      db.exec("ROLLBACK;");
      throw err;
    }
  }

  const allForSymbol = listOrbSignalsInDb({ symbol, limit: 200, db });
  const openSignal = allForSymbol.find((s) => isOpenOrbStatus(s.status)) ?? null;
  return { openSignal, signals: allForSymbol };
}

export function cancelOrbPendingSignalInDb(id: string, db: DatabaseSync = getDb()): OrbSignalRecord | null {
  ensureOrbSignalsTable(db);
  const row = getCachedStatement(db, `SELECT * FROM orb_fvg_signals WHERE id = ?`).get(id) as
    | RawOrbRow
    | undefined;
  if (!row) return null;
  const rec = mapRow(row);
  if (rec.status !== "PENDING") return rec;
  const nowIso = new Date().toISOString();
  const updated: OrbSignalRecord = {
    ...rec,
    status: "CANCELLED",
    exitAt: Date.now(),
    realizedRr: 0,
    pnlUsd: 0,
    invalidationReason: "Hủy thủ công bởi trader",
    updatedAt: nowIso,
  };
  persistOrbUpdate(db, updated);
  return updated;
}

export function getOrbPortfolioSnapshot(opts?: {
  symbol?: OrbSymbol | "ALL";
  initialBalance?: number;
  db?: DatabaseSync;
}): {
  signals: OrbSignalRecord[];
  stats: OrbPortfolioStats;
} {
  const db = opts?.db ?? getDb();
  const allSignals = listOrbSignalsInDb({ symbol: "ALL", limit: 500, db });
  const filtered =
    opts?.symbol && opts.symbol !== "ALL"
      ? allSignals.filter((s) => s.symbol === opts.symbol)
      : allSignals;
  return {
    signals: filtered,
    stats: computeOrbPortfolioStats(allSignals, opts?.initialBalance ?? 10_000),
  };
}
