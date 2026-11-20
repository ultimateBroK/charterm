import crypto from "node:crypto";
import type { DatabaseSync } from "node:sqlite";
import { getCachedStatement, getDb } from "@/lib/db/sqlite";
import type { OhlcBar } from "@/lib/forex/analyze";
import {
  SETUP_METADATA,
  type ExecutionModel,
  type PriceActionSetupType,
  type PriceActionSignal,
} from "./price-action-engine";
import {
  advanceSignalLifecycle,
  computeSignalStats,
  decorateTrackedSignal,
  DEFAULT_MAX_PENDING_BARS,
  isOpenSignalStatus,
  isPlausibleBarForEntry,
  isTerminalSignalStatus,
  normalizeTimestampMs,
  TERMINAL_DISPLAY_WINDOW_MS,
  type LiveBarLike,
  type SignalSource,
  type SignalStatsSummary,
  type TrackedSignalRecord,
  type TrackedSignalStatus,
  type TrackedSignalView,
} from "./signal-lifecycle";

type RawSignalRow = {
  id: string;
  source?: string;
  symbol: string;
  timeframe: string;
  htf_timeframe: string;
  stance: string;
  setup: string;
  setup_name_vi: string;
  setup_name_en: string;
  execution_model: string;
  confirmed_bar_time: number;
  entry_price: number;
  entry_min: number;
  entry_max: number;
  stop_loss: number;
  active_stop_loss: number | null;
  take_profit_1: number;
  take_profit_2: number;
  rr_ratio: number;
  lot_size: number;
  risk_usd: number;
  risk_percent: number;
  account_balance: number;
  score_total: number;
  score_grade: string;
  scorecard_json: string;
  status: string;
  entry_filled_at: number | null;
  entry_filled_price: number | null;
  tp1_hit_at: number | null;
  invalidation_reason: string | null;
  bars_elapsed: number;
  max_pending_bars: number;
  current_price: number | null;
  hit_price: number | null;
  hit_time: string | null;
  pnl_pips: number | null;
  realized_rr: number | null;
  max_favorable_pips: number | null;
  max_adverse_pips: number | null;
  dispatched_to_telegram: number;
  dispatched_to_mt5: number;
  mt5_ticket: number | null;
  notes_vi: string | null;
  created_at: string;
  evaluated_at: string | null;
};

function mapRow(row: RawSignalRow): TrackedSignalRecord {
  const setup = (
    row.setup in SETUP_METADATA && row.setup !== "none" ? row.setup : "trend_pullback"
  ) as Exclude<PriceActionSetupType, "none">;
  const meta = SETUP_METADATA[setup];
  let notesVi: string[] = [];
  if (row.notes_vi) {
    try {
      const parsed = JSON.parse(row.notes_vi);
      if (Array.isArray(parsed)) notesVi = parsed.map(String);
    } catch {
      notesVi = [];
    }
  }
  return {
    id: row.id,
    source: row.source === "shadow" ? "shadow" : "live",
    symbol: row.symbol,
    timeframe: row.timeframe,
    htfTimeframe: row.htf_timeframe,
    stance: row.stance === "sell" ? "sell" : "buy",
    setup,
    setupNameVi: meta.vi,
    setupNameEn: meta.en,
    executionModel: (
      row.execution_model === "confirmation" ||
      row.execution_model === "retest" ||
      row.execution_model === "limit_ce"
        ? row.execution_model
        : "limit_ce"
    ) as ExecutionModel,
    confirmedBarTime: row.confirmed_bar_time,
    entryPrice: row.entry_price,
    entryMin: row.entry_min,
    entryMax: row.entry_max,
    stopLoss: row.stop_loss,
    activeStopLoss: row.active_stop_loss ?? row.stop_loss,
    takeProfit1: row.take_profit_1,
    takeProfit2: row.take_profit_2,
    rrRatio: row.rr_ratio,
    lotSize: row.lot_size,
    riskUsd: row.risk_usd,
    riskPercent: row.risk_percent,
    accountBalance: row.account_balance ?? 10_000,
    scoreTotal: row.score_total,
    scoreGrade: (row.score_grade === "A" || row.score_grade === "B" ? row.score_grade : "C") as
      | "A"
      | "B"
      | "C",
    scorecardJson: row.scorecard_json,
    status: row.status as TrackedSignalStatus,
    entryFilledAt: row.entry_filled_at ?? null,
    entryFilledPrice: row.entry_filled_price ?? null,
    tp1HitAt: row.tp1_hit_at ?? null,
    invalidationReason: row.invalidation_reason ?? null,
    barsElapsed: row.bars_elapsed ?? 0,
    maxPendingBars: row.max_pending_bars ?? DEFAULT_MAX_PENDING_BARS,
    currentPrice: row.current_price ?? null,
    hitPrice: row.hit_price ?? null,
    hitTime: row.hit_time ?? null,
    pnlPips: row.pnl_pips ?? null,
    realizedRr: row.realized_rr ?? null,
    maxFavorablePips: row.max_favorable_pips ?? null,
    maxAdversePips: row.max_adverse_pips ?? null,
    dispatchedToTelegram: Boolean(row.dispatched_to_telegram),
    dispatchedToMt5: Boolean(row.dispatched_to_mt5),
    mt5Ticket: row.mt5_ticket ?? null,
    notesVi,
    createdAt: row.created_at,
    evaluatedAt: row.evaluated_at ?? null,
  };
}

function persistSignalUpdate(db: DatabaseSync, rec: TrackedSignalRecord): void {
  getCachedStatement(
    db,
    `UPDATE trading_signals
     SET status = ?,
         active_stop_loss = ?,
         entry_filled_at = ?,
         entry_filled_price = ?,
         tp1_hit_at = ?,
         invalidation_reason = ?,
         bars_elapsed = ?,
         current_price = ?,
         hit_price = ?,
         hit_time = ?,
         pnl_pips = ?,
         realized_rr = ?,
         max_favorable_pips = ?,
         max_adverse_pips = ?,
         evaluated_at = ?
     WHERE id = ?`,
  ).run(
    rec.status,
    rec.activeStopLoss,
    rec.entryFilledAt,
    rec.entryFilledPrice,
    rec.tp1HitAt,
    rec.invalidationReason,
    rec.barsElapsed,
    rec.currentPrice,
    rec.hitPrice,
    rec.hitTime,
    rec.pnlPips,
    rec.realizedRr,
    rec.maxFavorablePips,
    rec.maxAdversePips,
    rec.evaluatedAt,
    rec.id,
  );
}

function insertSignalIfAbsent(db: DatabaseSync, rec: TrackedSignalRecord): boolean {
  const result = getCachedStatement(
    db,
    `INSERT OR IGNORE INTO trading_signals (
      id, symbol, timeframe, htf_timeframe, stance, setup,
      setup_name_vi, setup_name_en, execution_model, confirmed_bar_time,
      entry_price, entry_min, entry_max, stop_loss, active_stop_loss,
      take_profit_1, take_profit_2, rr_ratio, lot_size, risk_usd,
      risk_percent, account_balance, score_total, score_grade, scorecard_json,
      status, entry_filled_at, entry_filled_price, tp1_hit_at,
      invalidation_reason, bars_elapsed, max_pending_bars,
      current_price, hit_price, hit_time, pnl_pips, realized_rr,
      max_favorable_pips, max_adverse_pips,
      dispatched_to_telegram, dispatched_to_mt5, mt5_ticket,
      notes_vi, created_at, evaluated_at, source
    ) VALUES (
      ?, ?, ?, ?, ?, ?,
      ?, ?, ?, ?,
      ?, ?, ?, ?, ?,
      ?, ?, ?, ?, ?,
      ?, ?, ?, ?, ?,
      ?, ?, ?, ?,
      ?, ?, ?,
      ?, ?, ?, ?, ?,
      ?, ?,
      ?, ?, ?,
      ?, ?, ?, ?
    )`,
  ).run(
    rec.id,
    rec.symbol,
    rec.timeframe,
    rec.htfTimeframe,
    rec.stance,
    rec.setup,
    rec.setupNameVi,
    rec.setupNameEn,
    rec.executionModel,
    rec.confirmedBarTime,
    rec.entryPrice,
    rec.entryMin,
    rec.entryMax,
    rec.stopLoss,
    rec.activeStopLoss,
    rec.takeProfit1,
    rec.takeProfit2,
    rec.rrRatio,
    rec.lotSize,
    rec.riskUsd,
    rec.riskPercent,
    rec.accountBalance,
    rec.scoreTotal,
    rec.scoreGrade,
    rec.scorecardJson,
    rec.status,
    rec.entryFilledAt,
    rec.entryFilledPrice,
    rec.tp1HitAt,
    rec.invalidationReason,
    rec.barsElapsed,
    rec.maxPendingBars,
    rec.currentPrice,
    rec.hitPrice,
    rec.hitTime,
    rec.pnlPips,
    rec.realizedRr,
    rec.maxFavorablePips,
    rec.maxAdversePips,
    rec.dispatchedToTelegram ? 1 : 0,
    rec.dispatchedToMt5 ? 1 : 0,
    rec.mt5Ticket,
    JSON.stringify(rec.notesVi),
    rec.createdAt,
    rec.evaluatedAt,
    rec.source ?? "live",
  );
  return Number(result.changes ?? 0) > 0;
}

export function getOpenSignalForPair(
  symbol: string,
  timeframe: string,
  db: DatabaseSync = getDb(),
): TrackedSignalRecord | null {
  const row = getCachedStatement(
    db,
    `SELECT * FROM trading_signals
     WHERE symbol = ? AND timeframe = ? AND source = 'live' AND status IN ('PENDING', 'ACTIVE', 'TP1_HIT')
     ORDER BY confirmed_bar_time DESC
     LIMIT 1`,
  ).get(symbol.toUpperCase(), timeframe.toLowerCase()) as RawSignalRow | undefined;
  return row ? mapRow(row) : null;
}

export function getLatestSignalForPair(
  symbol: string,
  timeframe: string,
  db: DatabaseSync = getDb(),
): TrackedSignalRecord | null {
  const row = getCachedStatement(
    db,
    `SELECT * FROM trading_signals
     WHERE symbol = ? AND timeframe = ? AND source = 'live'
     ORDER BY confirmed_bar_time DESC
     LIMIT 1`,
  ).get(symbol.toUpperCase(), timeframe.toLowerCase()) as RawSignalRow | undefined;
  return row ? mapRow(row) : null;
}

export function getTrackedSignalById(
  id: string,
  db: DatabaseSync = getDb(),
): TrackedSignalRecord | null {
  const row = getCachedStatement(
    db,
    `SELECT * FROM trading_signals WHERE id = ? LIMIT 1`,
  ).get(id) as RawSignalRow | undefined;
  return row ? mapRow(row) : null;
}

function buildRecordFromSignal(
  signal: PriceActionSignal,
  currentPrice: number,
  nowMs: number,
  source: SignalSource = "live",
): TrackedSignalRecord {
  const confirmedMs = normalizeTimestampMs(signal.confirmedBarTime ?? signal.timestamp ?? nowMs);
  const setup = (signal.setup !== "none" ? signal.setup : "trend_pullback") as Exclude<
    PriceActionSetupType,
    "none"
  >;
  const isConfirmation = signal.executionModel === "confirmation";
  const initialStatus: TrackedSignalStatus = isConfirmation ? "ACTIVE" : "PENDING";
  const nowIso = new Date(nowMs).toISOString();

  return {
    id: `${source === "shadow" ? "shd" : "sig"}_${confirmedMs}_${crypto.randomBytes(3).toString("hex")}`,
    source,
    symbol: signal.symbol.toUpperCase(),
    timeframe: signal.timeframe.toLowerCase(),
    htfTimeframe: signal.htfTimeframe.toLowerCase(),
    stance: signal.stance === "sell" ? "sell" : "buy",
    setup,
    setupNameVi: signal.setupNameVi,
    setupNameEn: signal.setupNameEn,
    executionModel: signal.executionModel,
    confirmedBarTime: confirmedMs,
    entryPrice: signal.entryPrice,
    entryMin: signal.entryMin,
    entryMax: signal.entryMax,
    stopLoss: signal.stopLoss,
    activeStopLoss: signal.stopLoss,
    takeProfit1: signal.takeProfit1,
    takeProfit2: signal.takeProfit2,
    rrRatio: signal.rrRatio,
    lotSize: signal.lotSize,
    riskUsd: signal.riskUsd,
    riskPercent: signal.riskPercent,
    accountBalance: signal.accountBalance,
    scoreTotal: signal.scorecard.totalScore,
    scoreGrade: signal.scorecard.grade,
    scorecardJson: JSON.stringify(signal.scorecard),
    status: initialStatus,
    entryFilledAt: isConfirmation ? confirmedMs : null,
    entryFilledPrice: isConfirmation ? signal.entryPrice : null,
    tp1HitAt: null,
    invalidationReason: null,
    barsElapsed: 0,
    maxPendingBars: DEFAULT_MAX_PENDING_BARS,
    currentPrice,
    hitPrice: null,
    hitTime: null,
    pnlPips: 0,
    realizedRr: 0,
    maxFavorablePips: 0,
    maxAdversePips: 0,
    dispatchedToTelegram: false,
    dispatchedToMt5: false,
    mt5Ticket: null,
    notesVi: signal.notesVi ?? [],
    createdAt: nowIso,
    evaluatedAt: nowIso,
  };
}

function listOpenShadowSignals(
  db: DatabaseSync,
  symbol: string,
  timeframe: string,
): TrackedSignalRecord[] {
  const rows = getCachedStatement(
    db,
    `SELECT * FROM trading_signals
     WHERE symbol = ? AND timeframe = ? AND source = 'shadow' AND status IN ('PENDING', 'ACTIVE', 'TP1_HIT')`,
  ).all(symbol, timeframe) as RawSignalRow[];
  return rows.map(mapRow);
}

/**
 * Tracks Grade A setups that lost the priority ranking so per-setup stats are not
 * survivorship-biased. Shadow signals never reach the display, Telegram or MT5.
 */
function syncShadowSignals(
  db: DatabaseSync,
  input: SyncPlaybookSignalInput,
  symbol: string,
  timeframe: string,
  nowMs: number,
  latestPrice: number,
): void {
  const openBySetup = new Set<string>();
  for (const open of listOpenShadowSignals(db, symbol, timeframe)) {
    const advanced = advanceSignalLifecycle(open, input.ltfBars, input.liveBar, nowMs);
    persistSignalUpdate(db, advanced);
    if (isOpenSignalStatus(advanced.status)) openBySetup.add(advanced.setup);
  }
  for (const alt of input.signal.alternatives ?? []) {
    if (alt.setup === "none" || openBySetup.has(alt.setup)) continue;
    if (alt.scorecard.totalScore < 7 || alt.rrRatio < 1.95) continue;
    if (alt.stance !== "buy" && alt.stance !== "sell") continue;
    const rec = buildRecordFromSignal(alt, latestPrice, nowMs, "shadow");
    if (insertSignalIfAbsent(db, rec)) {
      const advanced = advanceSignalLifecycle(rec, input.ltfBars, input.liveBar, nowMs);
      persistSignalUpdate(db, advanced);
      openBySetup.add(rec.setup);
    }
  }
}

export interface SyncPlaybookSignalInput {
  symbol: string;
  timeframe: string;
  signal: PriceActionSignal;
  ltfBars: OhlcBar[];
  liveBar?: LiveBarLike | null;
  nowMs?: number;
  db?: DatabaseSync;
}

export interface SyncPlaybookSignalResult {
  displaySignal: TrackedSignalView | null;
  openSignal: TrackedSignalRecord | null;
  created: boolean;
}

/**
 * Synchronizes SQLite `trading_signals` with the latest closed-bar Playbook evaluation:
 * 1. Advances any open signal (PENDING / ACTIVE / TP1_HIT) for (symbol, timeframe) against ltfBars + liveBar.
 * 2. Enforces 1-open-signal-per-(symbol, timeframe). Only records a new Grade A executable signal
 *    anchored on confirmedBarTime when no open signal exists.
 * 3. Returns the open signal if alive; otherwise returns the most recent terminal signal closed
 *    within 24h (marked `awaitingNewSetup: true`) so the UI never hides SL/TP/Invalidated outcomes.
 */
export function syncPlaybookSignalLifecycle(
  input: SyncPlaybookSignalInput,
): SyncPlaybookSignalResult {
  const db = input.db ?? getDb();
  const symbol = input.symbol.toUpperCase();
  const timeframe = input.timeframe.toLowerCase();
  const nowMs =
    input.nowMs ??
    (input.ltfBars.length > 0
      ? normalizeTimestampMs(input.ltfBars[input.ltfBars.length - 1]!.timestamp)
      : Date.now());
  const latestPrice =
    input.liveBar?.close ??
    (input.ltfBars.length > 0 ? input.ltfBars[input.ltfBars.length - 1]!.close : input.signal.entryPrice);

  // 1. Advance existing open signal if present
  let openSignal = getOpenSignalForPair(symbol, timeframe, db);
  if (openSignal) {
    const advanced = advanceSignalLifecycle(openSignal, input.ltfBars, input.liveBar, nowMs);
    persistSignalUpdate(db, advanced);
    openSignal = isOpenSignalStatus(advanced.status) ? advanced : null;
  }

  // 2. If no open signal remains, check whether the latest closed bar produced a Grade A executable signal
  let created = false;
  const sig = input.signal;
  const tp1Dist = Math.abs(sig.takeProfit1 - sig.entryPrice);
  const progressToTp1 =
    tp1Dist > 0
      ? sig.stance === "buy"
        ? (latestPrice - sig.entryPrice) / tp1Dist
        : sig.stance === "sell"
          ? (sig.entryPrice - latestPrice) / tp1Dist
          : 0
      : 0;
  const isAlreadyChased = sig.executionModel !== "confirmation" && progressToTp1 >= 0.65;

  const isGradeAExecutable =
    sig.executable &&
    !isAlreadyChased &&
    sig.scorecard.grade === "A" &&
    sig.scorecard.totalScore >= 7 &&
    sig.rrRatio >= 1.95 &&
    sig.setup !== "none" &&
    (sig.stance === "buy" || sig.stance === "sell") &&
    Number.isFinite(sig.entryPrice) &&
    Number.isFinite(sig.stopLoss) &&
    sig.entryPrice > 0 &&
    sig.stopLoss > 0;

  if (!openSignal && isGradeAExecutable) {
    const candidate = buildRecordFromSignal(sig, latestPrice, nowMs);
    const inserted = insertSignalIfAbsent(db, candidate);
    if (inserted) {
      created = true;
      const advanced = advanceSignalLifecycle(candidate, input.ltfBars, input.liveBar, nowMs);
      persistSignalUpdate(db, advanced);
      if (isOpenSignalStatus(advanced.status)) {
        openSignal = advanced;
      }
    }
  }

  syncShadowSignals(db, input, symbol, timeframe, nowMs, latestPrice);

  if (openSignal) {
    return {
      displaySignal: decorateTrackedSignal(openSignal, { awaitingNewSetup: false }),
      openSignal,
      created,
    };
  }

  // 3. No open signal — show most recent terminal signal within 24h so trader sees SL/TP/Invalidated outcome
  const latest = getLatestSignalForPair(symbol, timeframe, db);
  if (latest && isTerminalSignalStatus(latest.status)) {
    const referenceTime = latest.hitTime
      ? Date.parse(latest.hitTime)
      : latest.evaluatedAt
        ? Date.parse(latest.evaluatedAt)
        : latest.confirmedBarTime;
    const ageMs = nowMs - (Number.isFinite(referenceTime) ? referenceTime : latest.confirmedBarTime);
    if (ageMs <= TERMINAL_DISPLAY_WINDOW_MS) {
      const updatedSnapshot: TrackedSignalRecord = {
        ...latest,
        currentPrice: latestPrice,
      };
      return {
        displaySignal: decorateTrackedSignal(updatedSnapshot, { awaitingNewSetup: true }),
        openSignal: null,
        created,
      };
    }
  }

  return {
    displaySignal: null,
    openSignal: null,
    created,
  };
}

export function evaluateLiveSignalInDb(params: {
  id?: string;
  symbol?: string;
  timeframe?: string;
  liveBar: LiveBarLike;
  nowMs?: number;
  db?: DatabaseSync;
}): TrackedSignalView | null {
  const db = params.db ?? getDb();
  let existing: TrackedSignalRecord | null = null;
  if (params.id) {
    existing = getTrackedSignalById(params.id, db);
  } else if (params.symbol && params.timeframe) {
    existing = getOpenSignalForPair(params.symbol, params.timeframe, db);
  }
  if (!existing) return null;

  // Reject cross-symbol / cross-timeframe mismatches when switching pairs mid-stream
  if (params.symbol && existing.symbol.toUpperCase() !== params.symbol.toUpperCase()) {
    return decorateTrackedSignal(existing, {
      awaitingNewSetup: isTerminalSignalStatus(existing.status),
    });
  }
  if (params.timeframe && existing.timeframe.toLowerCase() !== params.timeframe.toLowerCase()) {
    return decorateTrackedSignal(existing, {
      awaitingNewSetup: isTerminalSignalStatus(existing.status),
    });
  }
  if (!isPlausibleBarForEntry(params.liveBar, existing.entryPrice)) {
    return decorateTrackedSignal(existing, {
      awaitingNewSetup: isTerminalSignalStatus(existing.status),
    });
  }

  if (isTerminalSignalStatus(existing.status)) {
    return decorateTrackedSignal(
      { ...existing, currentPrice: params.liveBar.close },
      { awaitingNewSetup: true },
    );
  }

  const advanced = advanceSignalLifecycle(existing, [], params.liveBar, params.nowMs ?? Date.now());
  persistSignalUpdate(db, advanced);
  return decorateTrackedSignal(advanced, {
    awaitingNewSetup: isTerminalSignalStatus(advanced.status),
  });
}

export function cancelPendingSignalInDb(
  id: string,
  db: DatabaseSync = getDb(),
  nowMs: number = Date.now(),
): { ok: true; signal: TrackedSignalView } | { ok: false; error: string } {
  const existing = getTrackedSignalById(id, db);
  if (!existing) {
    return { ok: false, error: "Signal not found" };
  }
  if (existing.status !== "PENDING") {
    return {
      ok: false,
      error: `Only PENDING signals can be cancelled (current status: ${existing.status})`,
    };
  }

  const updated: TrackedSignalRecord = {
    ...existing,
    status: "CANCELLED",
    hitTime: new Date(nowMs).toISOString(),
    realizedRr: 0,
    pnlPips: 0,
    invalidationReason: "Hủy thủ công bởi trader trước khi khớp Entry",
    evaluatedAt: new Date(nowMs).toISOString(),
  };
  persistSignalUpdate(db, updated);
  return {
    ok: true,
    signal: decorateTrackedSignal(updated, { awaitingNewSetup: true }),
  };
}

export interface ListTrackedSignalsFilter {
  symbol?: string; // Omit or "ALL" for all symbols
  timeframe?: string;
  setup?: string;
  executionModel?: string;
  source?: SignalSource | "all"; // default "live"
  statusGroup?: "all" | "open" | "closed" | "invalidated";
  status?: TrackedSignalStatus | "ALL";
  limit?: number;
  db?: DatabaseSync;
}

export function listTrackedSignals(filter: ListTrackedSignalsFilter = {}): {
  signals: TrackedSignalView[];
  stats: SignalStatsSummary;
} {
  const db = filter.db ?? getDb();
  const clauses: string[] = [];
  const args: Array<string | number> = [];

  if (filter.source !== "all") {
    clauses.push("source = ?");
    args.push(filter.source ?? "live");
  }
  if (filter.symbol && filter.symbol.toUpperCase() !== "ALL") {
    clauses.push("symbol = ?");
    args.push(filter.symbol.toUpperCase());
  }
  if (filter.timeframe && filter.timeframe.toLowerCase() !== "all") {
    clauses.push("timeframe = ?");
    args.push(filter.timeframe.toLowerCase());
  }
  if (filter.setup && filter.setup !== "all") {
    clauses.push("setup = ?");
    args.push(filter.setup);
  }
  if (filter.executionModel && filter.executionModel !== "all") {
    clauses.push("execution_model = ?");
    args.push(filter.executionModel);
  }

  // Stats are computed over the scope/setup/model filter BEFORE status-group narrowing
  const whereStats = clauses.length > 0 ? `WHERE ${clauses.join(" AND ")}` : "";
  const allRows = db
    .prepare(`SELECT * FROM trading_signals ${whereStats} ORDER BY confirmed_bar_time DESC LIMIT 500`)
    .all(...args) as RawSignalRow[];
  const allRecords = allRows.map(mapRow);
  const stats = computeSignalStats(allRecords);

  // Apply status / statusGroup filter to the returned list
  let filtered = allRecords;
  if (filter.status && filter.status !== "ALL") {
    filtered = filtered.filter((r) => r.status === filter.status);
  } else if (filter.statusGroup === "open") {
    filtered = filtered.filter((r) => isOpenSignalStatus(r.status));
  } else if (filter.statusGroup === "closed") {
    filtered = filtered.filter(
      (r) => r.status === "TP2_HIT" || r.status === "BE_HIT" || r.status === "SL_HIT",
    );
  } else if (filter.statusGroup === "invalidated") {
    filtered = filtered.filter(
      (r) =>
        r.status === "INVALIDATED" ||
        r.status === "CHASED" ||
        r.status === "EXPIRED" ||
        r.status === "CANCELLED",
    );
  }

  const limit = Math.min(200, Math.max(1, filter.limit ?? 100));
  const views = filtered.slice(0, limit).map((rec) =>
    decorateTrackedSignal(rec, { awaitingNewSetup: isTerminalSignalStatus(rec.status) }),
  );

  return { signals: views, stats };
}
