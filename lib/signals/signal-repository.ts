import crypto from "node:crypto";
import type { DatabaseSync } from "node:sqlite";
import { getCachedStatement, getDb } from "@/lib/db/sqlite";
import type { TradingCandle } from "@/lib/charts/types";
import type { OhlcBar } from "@/lib/forex/analyze";
import { normalizeTimeframe, TIMEFRAME_MS } from "@/lib/forex/candle-aggregator";
import { queryHistoricalCandles } from "@/lib/forex/candle-storage";
import { isCryptoSymbol } from "@/lib/forex/instruments";
import {
  MIN_EXECUTABLE_SCORE,
  SETUP_METADATA,
  type ExecutionModel,
  type PriceActionSetupType,
  type PriceActionSignal,
} from "./price-action-engine";
import {
  advanceSignalLifecycle,
  computeSignalRMultiples,
  computeSignalStats,
  decorateTrackedSignal,
  DEFAULT_MAX_PENDING_BARS,
  isOpenSignalStatus,
  isPlausibleBarForEntry,
  isPlausibleLiveBarForSignal,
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
import {
  buildMilestoneSnapshot,
  getTimeframeMs,
  mergeSnapshotIntoBundle,
  ohlcBarsToTradingCandles,
  parseSnapshotBundle,
  resampleOhlcBars,
  selectPanoramicTimeframe,
  SNAPSHOT_POST_BARS,
  SNAPSHOT_PRE_BARS,
  type SignalSnapshotBundle,
  type SnapshotMilestone,
} from "./signal-snapshot";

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
  snapshot_json?: string | null;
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
    snapshotJson: row.snapshot_json ?? null,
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
         snapshot_json = ?,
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
    rec.snapshotJson ?? null,
    rec.evaluatedAt,
    rec.id,
  );
}

export function updateSignalSnapshotInDb(
  id: string,
  snapshotJson: string,
  db: DatabaseSync = getDb(),
): void {
  getCachedStatement(
    db,
    `UPDATE trading_signals SET snapshot_json = ? WHERE id = ?`,
  ).run(snapshotJson, id);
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
      notes_vi, snapshot_json, created_at, evaluated_at, source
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
      ?, ?, ?, ?, ?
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
    rec.snapshotJson ?? null,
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
    snapshotJson: null,
    createdAt: nowIso,
    evaluatedAt: nowIso,
  };
}

function mergeOhlcSources(
  historical: readonly OhlcBar[],
  extra: readonly OhlcBar[],
  liveBar?: LiveBarLike | null,
  referencePrice?: number | null,
): OhlcBar[] {
  const byTs = new Map<number, OhlcBar>();
  for (const b of historical) {
    const ts = normalizeTimestampMs(b.timestamp);
    if (ts > 0 && isPlausibleBarForEntry(b, referencePrice)) {
      byTs.set(ts, { ...b, timestamp: ts });
    }
  }
  for (const b of extra) {
    const ts = normalizeTimestampMs(b.timestamp);
    if (ts > 0 && isPlausibleBarForEntry(b, referencePrice)) {
      byTs.set(ts, { ...b, timestamp: ts });
    }
  }
  if (liveBar && isPlausibleBarForEntry(liveBar, referencePrice)) {
    const ts = normalizeTimestampMs(liveBar.timestamp ?? liveBar.time ?? Date.now());
    if (ts > 0) {
      const prev = byTs.get(ts);
      byTs.set(ts, {
        timestamp: ts,
        open: prev ? prev.open : liveBar.open,
        high: prev ? Math.max(prev.high, liveBar.high) : liveBar.high,
        low: prev ? Math.min(prev.low, liveBar.low) : liveBar.low,
        close: liveBar.close,
      });
    }
  }
  return Array.from(byTs.values()).sort((a, b) => a.timestamp - b.timestamp);
}

/**
 * Resolves candles for a signal snapshot at `targetTimeframe`, combining SQLite
 * historical_candles, in-memory ltfBars/liveBar, and exact OHLC resampling when
 * upgrading to a higher timeframe.
 */
export function resolveCandlesForSignalSnapshot(params: {
  symbol: string;
  baseTimeframe: string;
  targetTimeframe: string;
  anchorStartMs: number;
  anchorEndMs: number;
  referenceEntryPrice?: number | null;
  ltfBars?: readonly OhlcBar[];
  liveBar?: LiveBarLike | null;
  candleDb?: DatabaseSync;
}): TradingCandle[] {
  const symbol = params.symbol.toUpperCase();
  const baseTf = normalizeTimeframe(params.baseTimeframe);
  const targetTf = normalizeTimeframe(params.targetTimeframe);
  const targetMs = getTimeframeMs(targetTf);
  const fromTs = Math.max(0, params.anchorStartMs - (SNAPSHOT_PRE_BARS + 8) * targetMs);
  const toTs = params.anchorEndMs + (SNAPSHOT_POST_BARS + 6) * targetMs;

  let historicalBase: OhlcBar[] = [];
  let historicalTarget: OhlcBar[] = [];
  try {
    historicalBase = queryHistoricalCandles(
      { symbol, timeframe: baseTf, fromTs, toTs },
      params.candleDb,
    );
    if (targetTf !== baseTf) {
      historicalTarget = queryHistoricalCandles(
        { symbol, timeframe: targetTf, fromTs, toTs },
        params.candleDb,
      );
    }
  } catch {
    /* candle DB unavailable — rely on in-memory bars */
  }

  const combinedBase = mergeOhlcSources(
    historicalBase,
    params.ltfBars ?? [],
    params.liveBar,
    params.referenceEntryPrice,
  );

  if (targetTf === baseTf) {
    return ohlcBarsToTradingCandles(combinedBase, params.referenceEntryPrice);
  }

  const resampled = resampleOhlcBars(combinedBase, targetTf, symbol);
  // Overlay resampled bars onto native higher-TF historical bars so older context
  // is preserved while the triggering/live bars maintain exact LTF price fidelity.
  const mergedHigher = mergeOhlcSources(
    historicalTarget,
    resampled,
    null,
    params.referenceEntryPrice,
  );
  return ohlcBarsToTradingCandles(mergedHigher, params.referenceEntryPrice);
}

/**
 * Captures a frozen panoramic snapshot at TP1_HIT and updates the snapshot bundle
 * when subsequent milestones (TP2_HIT, BE_HIT, SL_HIT) are reached.
 */
function captureMilestoneSnapshotsIfNeeded(
  prev: TrackedSignalRecord | null,
  next: TrackedSignalRecord,
  context: {
    ltfBars?: readonly OhlcBar[];
    liveBar?: LiveBarLike | null;
    nowMs: number;
    candleDb?: DatabaseSync;
  },
): TrackedSignalRecord {
  if (next.source === "shadow") return next;

  let bundle: SignalSnapshotBundle | null = parseSnapshotBundle(
    next.snapshotJson ?? prev?.snapshotJson,
  );
  let changed = false;

  const refEntry = next.entryFilledPrice ?? next.entryPrice;
  const holdStartMs = next.entryFilledAt ?? next.confirmedBarTime;
  const { rrTp1 } = computeSignalRMultiples(next);

  const milestonesToCapture: Array<{
    milestone: SnapshotMilestone;
    capturedAt: number;
    milestonePrice: number;
    realizedRr: number;
    postBars: number;
  }> = [];

  if (next.tp1HitAt != null && !bundle?.captures.TP1_HIT) {
    milestonesToCapture.push({
      milestone: "TP1_HIT",
      capturedAt: next.tp1HitAt,
      milestonePrice: next.takeProfit1,
      realizedRr: rrTp1,
      postBars: next.status === "TP1_HIT" ? 0 : 2,
    });
  }

  if (
    (next.status === "TP2_HIT" || next.status === "BE_HIT" || next.status === "SL_HIT") &&
    !bundle?.captures[next.status]
  ) {
    const parsedHit = next.hitTime ? Date.parse(next.hitTime) : NaN;
    const hitMs = Number.isFinite(parsedHit) && parsedHit > 0 ? parsedHit : context.nowMs;
    const fallbackPrice =
      next.status === "TP2_HIT"
        ? next.takeProfit2
        : next.status === "BE_HIT"
          ? refEntry
          : next.stopLoss;
    milestonesToCapture.push({
      milestone: next.status,
      capturedAt: hitMs,
      milestonePrice: next.hitPrice ?? fallbackPrice,
      realizedRr: next.realizedRr ?? (next.status === "SL_HIT" ? -1 : 0),
      postBars: SNAPSHOT_POST_BARS,
    });
  }

  for (const target of milestonesToCapture) {
    try {
      const panoramic = selectPanoramicTimeframe(
        next.timeframe,
        next.confirmedBarTime,
        target.capturedAt,
      );
      const candles = resolveCandlesForSignalSnapshot({
        symbol: next.symbol,
        baseTimeframe: next.timeframe,
        targetTimeframe: panoramic.timeframe,
        anchorStartMs: next.confirmedBarTime,
        anchorEndMs: target.capturedAt,
        referenceEntryPrice: refEntry,
        ltfBars: context.ltfBars,
        liveBar: context.liveBar,
        candleDb: context.candleDb,
      });
      if (candles.length === 0) continue;

      const capture = buildMilestoneSnapshot({
        milestone: target.milestone,
        capturedAt: target.capturedAt,
        baseTimeframe: next.timeframe,
        timeframe: panoramic.timeframe,
        autoUpgraded: panoramic.autoUpgraded,
        anchorStartMs: next.confirmedBarTime,
        holdStartMs,
        milestonePrice: target.milestonePrice,
        realizedRr: target.realizedRr,
        candles,
        postBars: target.postBars,
      });
      if (capture) {
        bundle = mergeSnapshotIntoBundle(bundle, capture);
        changed = true;
      }
    } catch {
      /* snapshot capture must never block signal lifecycle persistence */
    }
  }

  if (!changed || !bundle) return next;
  return {
    ...next,
    snapshotJson: JSON.stringify(bundle),
  };
}

function stripRawSnapshotForView(view: TrackedSignalView): TrackedSignalView {
  return {
    ...view,
    snapshotJson: null,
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
    if (alt.scorecard.totalScore < MIN_EXECUTABLE_SCORE || alt.rrRatio < 1.95) continue;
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

const POI_REENTRY_COOLDOWN_BARS = 12;

/**
 * Prevents spamming duplicate signals at the exact same exhausted POI price
 * within the cooldown window after a recent terminal outcome (measured from
 * the later of `confirmed_bar_time` and `hit_time`).
 */
function hasRecentExhaustedSamePoi(
  db: DatabaseSync,
  symbol: string,
  timeframe: string,
  stance: "buy" | "sell",
  entryPrice: number,
  riskDist: number,
  confirmedBarTime: number,
): boolean {
  const tfMs = TIMEFRAME_MS[timeframe.toLowerCase()] ?? 15 * 60 * 1000;
  const cooldownMs = POI_REENTRY_COOLDOWN_BARS * tfMs;
  const rows = getCachedStatement(
    db,
    `SELECT entry_price, confirmed_bar_time, hit_time FROM trading_signals
     WHERE symbol = ? AND timeframe = ? AND source = 'live' AND stance = ?
       AND status IN ('EXPIRED', 'INVALIDATED', 'SL_HIT', 'CHASED', 'TP2_HIT', 'BE_HIT')
       AND confirmed_bar_time < ?
     ORDER BY confirmed_bar_time DESC
     LIMIT 12`,
  ).all(symbol, timeframe, stance, confirmedBarTime) as Array<{
    entry_price: number;
    confirmed_bar_time: number;
    hit_time: string | null;
  }>;

  const tolerance = Math.max(riskDist * 0.2, entryPrice * 0.0003);
  return rows.some((row) => {
    const parsedHitMs = row.hit_time ? Date.parse(row.hit_time) : 0;
    const lastEventMs =
      Number.isFinite(parsedHitMs) && parsedHitMs > 0
        ? Math.max(row.confirmed_bar_time, parsedHitMs)
        : row.confirmed_bar_time;
    const withinCooldown =
      confirmedBarTime >= lastEventMs - tfMs && confirmedBarTime - lastEventMs <= cooldownMs;
    return withinCooldown && Math.abs(row.entry_price - entryPrice) <= tolerance;
  });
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
  const nowMs = input.nowMs ?? Date.now();
  const latestPrice =
    input.liveBar?.close ??
    (input.ltfBars.length > 0 ? input.ltfBars[input.ltfBars.length - 1]!.close : input.signal.entryPrice);

  // 1. Advance existing open signal if present
  let openSignal = getOpenSignalForPair(symbol, timeframe, db);
  if (openSignal) {
    const advancedRaw = advanceSignalLifecycle(openSignal, input.ltfBars, input.liveBar, nowMs);
    const advanced = captureMilestoneSnapshotsIfNeeded(openSignal, advancedRaw, {
      ltfBars: input.ltfBars,
      liveBar: input.liveBar,
      nowMs,
    });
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
    sig.scorecard.totalScore >= MIN_EXECUTABLE_SCORE &&
    sig.rrRatio >= 1.95 &&
    sig.setup !== "none" &&
    (sig.stance === "buy" || sig.stance === "sell") &&
    Number.isFinite(sig.entryPrice) &&
    Number.isFinite(sig.stopLoss) &&
    sig.entryPrice > 0 &&
    sig.stopLoss > 0;

  if (!openSignal && isGradeAExecutable) {
    const confirmedMs = normalizeTimestampMs(sig.confirmedBarTime ?? sig.timestamp ?? nowMs);
    const riskDist = Math.abs(sig.entryPrice - sig.stopLoss);
    const isDuplicateExhaustedPoi = hasRecentExhaustedSamePoi(
      db,
      symbol,
      timeframe,
      sig.stance as "buy" | "sell",
      sig.entryPrice,
      riskDist,
      confirmedMs,
    );
    if (!isDuplicateExhaustedPoi) {
      const candidate = buildRecordFromSignal(sig, latestPrice, nowMs);
      const inserted = insertSignalIfAbsent(db, candidate);
      if (inserted) {
        created = true;
        const advancedRaw = advanceSignalLifecycle(candidate, input.ltfBars, input.liveBar, nowMs);
        const advanced = captureMilestoneSnapshotsIfNeeded(candidate, advancedRaw, {
          ltfBars: input.ltfBars,
          liveBar: input.liveBar,
          nowMs,
        });
        persistSignalUpdate(db, advanced);
        if (isOpenSignalStatus(advanced.status)) {
          openSignal = advanced;
        }
      }
    }
  }

  syncShadowSignals(db, input, symbol, timeframe, nowMs, latestPrice);

  if (openSignal) {
    return {
      displaySignal: stripRawSnapshotForView(
        decorateTrackedSignal(openSignal, { awaitingNewSetup: false }),
      ),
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
        displaySignal: stripRawSnapshotForView(
          decorateTrackedSignal(updatedSnapshot, { awaitingNewSetup: true }),
        ),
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
  candleDb?: DatabaseSync;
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
  if (
    !isPlausibleBarForEntry(params.liveBar, existing.entryPrice) ||
    !isPlausibleLiveBarForSignal(params.liveBar, existing)
  ) {
    return stripRawSnapshotForView(
      decorateTrackedSignal(existing, {
        awaitingNewSetup: isTerminalSignalStatus(existing.status),
      }),
    );
  }

  if (isTerminalSignalStatus(existing.status)) {
    return decorateTrackedSignal(
      { ...existing, currentPrice: params.liveBar.close },
      { awaitingNewSetup: true },
    );
  }

  const evalNow = params.nowMs ?? Date.now();
  const tfMs = TIMEFRAME_MS[existing.timeframe.toLowerCase()] ?? 15 * 60 * 1000;
  const liveTs = normalizeTimestampMs(params.liveBar.timestamp ?? params.liveBar.time ?? evalNow);
  const maxPct = isCryptoSymbol(existing.symbol) ? 0.15 : 0.025;
  try {
    const recentBars = queryHistoricalCandles(
      {
        symbol: existing.symbol,
        timeframe: existing.timeframe,
        fromTs: Math.max(0, liveTs - tfMs * 3),
        toTs: liveTs + tfMs,
        limit: 2,
      },
      params.candleDb,
    );
    const refBar = recentBars[recentBars.length - 1];
    if (refBar && refBar.close > 0 && Math.abs(liveTs - refBar.timestamp) <= tfMs * 3) {
      const diverges = [
        params.liveBar.open,
        params.liveBar.high,
        params.liveBar.low,
        params.liveBar.close,
      ].some((px) => Math.abs(px - refBar.close) / refBar.close > maxPct);
      if (diverges) {
        return stripRawSnapshotForView(
          decorateTrackedSignal(existing, {
            awaitingNewSetup: isTerminalSignalStatus(existing.status),
          }),
        );
      }
    }
  } catch {
    /* candle DB unavailable in isolated unit tests */
  }

  const advancedRaw = advanceSignalLifecycle(existing, [], params.liveBar, evalNow);
  const advanced = captureMilestoneSnapshotsIfNeeded(existing, advancedRaw, {
    liveBar: params.liveBar,
    nowMs: evalNow,
    candleDb: params.candleDb,
  });
  persistSignalUpdate(db, advanced);
  return stripRawSnapshotForView(
    decorateTrackedSignal(advanced, {
      awaitingNewSetup: isTerminalSignalStatus(advanced.status),
    }),
  );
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
  symbols?: string[]; // Optional multi-symbol filter (overrides `symbol` when non-empty)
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
  const cleanSymbols = Array.isArray(filter.symbols)
    ? Array.from(
        new Set(
          filter.symbols
            .map((s) => s.trim().toUpperCase())
            .filter((s) => s.length > 0 && s !== "ALL"),
        ),
      )
    : [];
  if (cleanSymbols.length > 0) {
    clauses.push(`symbol IN (${cleanSymbols.map(() => "?").join(", ")})`);
    args.push(...cleanSymbols);
  } else if (filter.symbol && filter.symbol.toUpperCase() !== "ALL") {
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
    stripRawSnapshotForView(
      decorateTrackedSignal(rec, { awaitingNewSetup: isTerminalSignalStatus(rec.status) }),
    ),
  );

  return { signals: views, stats };
}
