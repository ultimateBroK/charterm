import { getDb } from "@/lib/db/sqlite";
import { fetchForexSeries, type ForexTimeframe } from "@/lib/forex/series-fetcher";
import { analysisBarsOf } from "@/lib/forex/series-bars";
import { resolveForexSymbol, getPipSize } from "@/lib/forex/instruments";
import {
  evaluateTradeAgainstCandles,
  type TradeCandleBar,
} from "@/lib/trading/execution/candle-trade-evaluator";
import type { OhlcBar } from "@/lib/forex/analyze";

export interface TradingSignalRecord {
  id: string;
  symbol: string;
  timeframe: string;
  htfTimeframe: string;
  stance: "buy" | "sell" | string;
  setup: string;
  setupNameVi: string;
  executionModel: string;
  confirmedBarTime: number;
  entryPrice: number;
  entryMin: number;
  entryMax: number;
  stopLoss: number;
  takeProfit1: number;
  takeProfit2: number;
  rrRatio: number;
  lotSize: number;
  riskUsd: number;
  riskPercent: number;
  scoreTotal: number;
  scoreGrade: string;
  scorecardJson: string;
  status: "PENDING" | "ACTIVE" | "TP1_HIT" | "TP2_HIT" | "SL_HIT" | "EXPIRED" | "CANCELLED" | string;
  currentPrice: number | null;
  hitPrice: number | null;
  hitTime: string | null;
  pnlPips: number | null;
  realizedRr: number | null;
  maxFavorablePips: number | null;
  maxAdversePips: number | null;
  dispatchedToTelegram?: boolean | number;
  dispatchedToMt5?: boolean | number;
  mt5Ticket?: number | null;
  notesVi?: string | null;
  createdAt: string;
  evaluatedAt: string | null;
}

export interface ReconcileOutcome {
  id: string;
  symbol: string;
  timeframe: string;
  previousStatus: string;
  newStatus: string;
  currentPrice: number;
  hitPrice?: number;
  hitTime?: string;
  pnlPips?: number;
  realizedRr?: number;
  maxFavorablePips?: number;
  maxAdversePips?: number;
  evaluatedAt: string;
  changed: boolean;
}

/**
 * Pure closed-bar no-repaint trade evaluator.
 * Evaluates whether PENDING setups get filled and whether ACTIVE positions hit SL/TP1/TP2.
 * Crucial invariant: Original entryPrice, stopLoss, takeProfit1, confirmedBarTime NEVER change.
 */
export function evaluateSignalAgainstCandles(
  signal: TradingSignalRecord,
  candles: OhlcBar[],
  maxBarsPending = 32,
): ReconcileOutcome {
  const evaluatedAt = new Date().toISOString();
  const pip = getPipSize(signal.symbol) || 0.0001;

  // Filter candles that occurred AT or AFTER confirmedBarTime
  const relevantBars = candles.filter((b) => b.timestamp >= signal.confirmedBarTime);
  if (relevantBars.length === 0) {
    return {
      id: signal.id,
      symbol: signal.symbol,
      timeframe: signal.timeframe,
      previousStatus: signal.status,
      newStatus: signal.status,
      currentPrice: signal.currentPrice ?? signal.entryPrice,
      hitPrice: signal.hitPrice ?? undefined,
      hitTime: signal.hitTime ?? undefined,
      pnlPips: signal.pnlPips ?? undefined,
      realizedRr: signal.realizedRr ?? undefined,
      maxFavorablePips: signal.maxFavorablePips ?? undefined,
      maxAdversePips: signal.maxAdversePips ?? undefined,
      evaluatedAt,
      changed: false,
    };
  }

  const lastBar = relevantBars[relevantBars.length - 1]!;
  const currentPrice = lastBar.close;
  const isBuy = signal.stance.toLowerCase() === "buy";

  let status = signal.status;
  let activeBarsStartIndex = -1;

  // 1. If currently PENDING, check if entry zone is touched
  if (status === "PENDING") {
    const entryMin = Math.min(signal.entryPrice, signal.entryMin, signal.entryMax);
    const entryMax = Math.max(signal.entryPrice, signal.entryMin, signal.entryMax);

    for (let i = 0; i < relevantBars.length; i++) {
      const b = relevantBars[i]!;
      // Trigger if candle low touches or goes below entryMax AND candle high touches or goes above entryMin
      if (b.low <= entryMax && b.high >= entryMin) {
        status = "ACTIVE";
        activeBarsStartIndex = i;
        break;
      }
    }

    if (status === "PENDING") {
      // Not yet filled. Check if expired
      if (relevantBars.length >= maxBarsPending) {
        return {
          id: signal.id,
          symbol: signal.symbol,
          timeframe: signal.timeframe,
          previousStatus: signal.status,
          newStatus: "EXPIRED",
          currentPrice,
          pnlPips: 0,
          realizedRr: 0,
          maxFavorablePips: 0,
          maxAdversePips: 0,
          evaluatedAt,
          changed: true,
        };
      }

      // Still pending
      const changed = signal.currentPrice !== currentPrice;
      return {
        id: signal.id,
        symbol: signal.symbol,
        timeframe: signal.timeframe,
        previousStatus: signal.status,
        newStatus: "PENDING",
        currentPrice,
        evaluatedAt,
        changed,
      };
    }
  }

  // 2. If ACTIVE (or just became active): evaluate outcome against SL, TP1, and TP2
  const evalBars: TradeCandleBar[] = (
    activeBarsStartIndex >= 0
      ? relevantBars.slice(activeBarsStartIndex)
      : relevantBars
  ).map((b) => ({
    timestamp: b.timestamp,
    open: b.open,
    high: b.high,
    low: b.low,
    close: b.close,
  }));

  const riskDistance = Math.abs(signal.entryPrice - signal.stopLoss);
  const riskPips = riskDistance > 0 ? Math.round((riskDistance / pip) * 10) / 10 : 1;
  const tp1Distance = Math.abs(signal.takeProfit1 - signal.entryPrice);
  const tp1Pips = Math.round((tp1Distance / pip) * 10) / 10;
  const tp2Distance = Math.abs(signal.takeProfit2 - signal.entryPrice);
  const tp2Pips = Math.round((tp2Distance / pip) * 10) / 10;

  // Run evaluation with TP1
  const tp1Eval = evaluateTradeAgainstCandles({
    type: isBuy ? "buy" : "sell",
    entryPrice: signal.entryPrice,
    sl: signal.stopLoss,
    tp: signal.takeProfit1,
    bars: evalBars,
    symbol: signal.symbol,
    exactHitPrice: true,
    resolveAmbiguityByCloser: true,
  });

  if (!tp1Eval) {
    return {
      id: signal.id,
      symbol: signal.symbol,
      timeframe: signal.timeframe,
      previousStatus: signal.status,
      newStatus: status,
      currentPrice,
      evaluatedAt,
      changed: status !== signal.status,
    };
  }

  if (tp1Eval.status === "SL_HIT") {
    return {
      id: signal.id,
      symbol: signal.symbol,
      timeframe: signal.timeframe,
      previousStatus: signal.status,
      newStatus: "SL_HIT",
      currentPrice,
      hitPrice: tp1Eval.hitPrice ?? signal.stopLoss,
      hitTime: tp1Eval.hitTime,
      pnlPips: -riskPips,
      realizedRr: -1.0,
      maxFavorablePips: tp1Eval.maxFavorableExcursionPips ?? 0,
      maxAdversePips: tp1Eval.maxAdverseExcursionPips ?? riskPips,
      evaluatedAt,
      changed: true,
    };
  }

  if (tp1Eval.status === "TP_HIT") {
    // Check if TP2 was also reached
    const tp2Eval = evaluateTradeAgainstCandles({
      type: isBuy ? "buy" : "sell",
      entryPrice: signal.entryPrice,
      sl: signal.stopLoss,
      tp: signal.takeProfit2,
      bars: evalBars,
      symbol: signal.symbol,
      exactHitPrice: true,
      resolveAmbiguityByCloser: true,
    });

    if (tp2Eval && tp2Eval.status === "TP_HIT") {
      const rr2 = riskPips > 0 ? Number((tp2Pips / riskPips).toFixed(2)) : signal.rrRatio;
      return {
        id: signal.id,
        symbol: signal.symbol,
        timeframe: signal.timeframe,
        previousStatus: signal.status,
        newStatus: "TP2_HIT",
        currentPrice,
        hitPrice: tp2Eval.hitPrice ?? signal.takeProfit2,
        hitTime: tp2Eval.hitTime ?? tp1Eval.hitTime,
        pnlPips: tp2Pips,
        realizedRr: rr2,
        maxFavorablePips: tp2Eval.maxFavorableExcursionPips ?? tp2Pips,
        maxAdversePips: tp2Eval.maxAdverseExcursionPips ?? 0,
        evaluatedAt,
        changed: true,
      };
    }

    const rr1 = riskPips > 0 ? Number((tp1Pips / riskPips).toFixed(2)) : 1.0;
    return {
      id: signal.id,
      symbol: signal.symbol,
      timeframe: signal.timeframe,
      previousStatus: signal.status,
      newStatus: "TP1_HIT",
      currentPrice,
      hitPrice: tp1Eval.hitPrice ?? signal.takeProfit1,
      hitTime: tp1Eval.hitTime,
      pnlPips: tp1Pips,
      realizedRr: rr1,
      maxFavorablePips: tp1Eval.maxFavorableExcursionPips ?? tp1Pips,
      maxAdversePips: tp1Eval.maxAdverseExcursionPips ?? 0,
      evaluatedAt,
      changed: true,
    };
  }

  // Still active (open)
  const pDiff = isBuy ? currentPrice - signal.entryPrice : signal.entryPrice - currentPrice;
  const floatingPips = Math.round((pDiff / pip) * 10) / 10;
  const floatingRr = riskPips > 0 ? Number((floatingPips / riskPips).toFixed(2)) : 0;

  const changed =
    status !== signal.status ||
    signal.currentPrice !== currentPrice ||
    signal.pnlPips !== floatingPips ||
    signal.realizedRr !== floatingRr;

  return {
    id: signal.id,
    symbol: signal.symbol,
    timeframe: signal.timeframe,
    previousStatus: signal.status,
    newStatus: "ACTIVE",
    currentPrice,
    pnlPips: floatingPips,
    realizedRr: floatingRr,
    maxFavorablePips: tp1Eval.maxFavorableExcursionPips ?? Math.max(0, floatingPips),
    maxAdversePips: tp1Eval.maxAdverseExcursionPips ?? Math.max(0, -floatingPips),
    evaluatedAt,
    changed,
  };
}

/**
 * Reconciles open signals (PENDING and ACTIVE) recorded in SQLite with live closed-bar market data.
 */
export async function reconcileOpenSignals(): Promise<{
  totalEvaluated: number;
  updatedCount: number;
  outcomes: ReconcileOutcome[];
}> {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT * FROM trading_signals WHERE status IN ('PENDING', 'ACTIVE') ORDER BY confirmed_bar_time ASC`,
    )
    .all() as any[];

  if (!rows || rows.length === 0) {
    return { totalEvaluated: 0, updatedCount: 0, outcomes: [] };
  }

  const outcomes: ReconcileOutcome[] = [];
  let updatedCount = 0;

  // Group by symbol + timeframe to minimize duplicate series fetches
  const signalsByPair = new Map<string, any[]>();
  for (const row of rows) {
    const key = `${row.symbol}__${row.timeframe}`;
    if (!signalsByPair.has(key)) signalsByPair.set(key, []);
    signalsByPair.get(key)!.push(row);
  }

  const updateStmt = db.prepare(`
    UPDATE trading_signals
    SET status = ?,
        current_price = ?,
        hit_price = COALESCE(?, hit_price),
        hit_time = COALESCE(?, hit_time),
        pnl_pips = ?,
        realized_rr = ?,
        max_favorable_pips = ?,
        max_adverse_pips = ?,
        evaluated_at = ?
    WHERE id = ?
  `);

  for (const [key, pairSignals] of signalsByPair.entries()) {
    const [rawSym, tf] = key.split("__");
    const cleanSym = resolveForexSymbol(rawSym) || rawSym;

    try {
      const series = await fetchForexSeries({
        symbol: cleanSym as any,
        timeframe: tf as ForexTimeframe,
        lookbackDays: tf === "m5" ? 3 : tf === "m15" ? 7 : 14,
      });

      if (!series || "error" in series || !series.bars || series.bars.length === 0) {
        continue;
      }

      const candles = analysisBarsOf(series);
      if (candles.length === 0) continue;

      for (const rawSignal of pairSignals) {
        const signal: TradingSignalRecord = {
          id: rawSignal.id,
          symbol: rawSignal.symbol,
          timeframe: rawSignal.timeframe,
          htfTimeframe: rawSignal.htf_timeframe,
          stance: rawSignal.stance,
          setup: rawSignal.setup,
          setupNameVi: rawSignal.setup_name_vi,
          executionModel: rawSignal.execution_model,
          confirmedBarTime: rawSignal.confirmed_bar_time,
          entryPrice: rawSignal.entry_price,
          entryMin: rawSignal.entry_min,
          entryMax: rawSignal.entry_max,
          stopLoss: rawSignal.stop_loss,
          takeProfit1: rawSignal.take_profit_1,
          takeProfit2: rawSignal.take_profit_2,
          rrRatio: rawSignal.rr_ratio,
          lotSize: rawSignal.lot_size,
          riskUsd: rawSignal.risk_usd,
          riskPercent: rawSignal.risk_percent,
          scoreTotal: rawSignal.score_total,
          scoreGrade: rawSignal.score_grade,
          scorecardJson: rawSignal.scorecard_json,
          status: rawSignal.status,
          currentPrice: rawSignal.current_price,
          hitPrice: rawSignal.hit_price,
          hitTime: rawSignal.hit_time,
          pnlPips: rawSignal.pnl_pips,
          realizedRr: rawSignal.realized_rr,
          maxFavorablePips: rawSignal.max_favorable_pips,
          maxAdversePips: rawSignal.max_adverse_pips,
          createdAt: rawSignal.created_at,
          evaluatedAt: rawSignal.evaluated_at,
        };

        const outcome = evaluateSignalAgainstCandles(signal, candles);
        outcomes.push(outcome);

        if (outcome.changed) {
          updateStmt.run(
            outcome.newStatus,
            outcome.currentPrice,
            outcome.hitPrice ?? null,
            outcome.hitTime ?? null,
            outcome.pnlPips ?? null,
            outcome.realizedRr ?? null,
            outcome.maxFavorablePips ?? null,
            outcome.maxAdversePips ?? null,
            outcome.evaluatedAt,
            signal.id,
          );
          updatedCount++;
        }
      }
    } catch (err) {
      console.error(`[Reconciler] Error processing ${key}:`, err);
    }
  }

  return {
    totalEvaluated: rows.length,
    updatedCount,
    outcomes,
  };
}
