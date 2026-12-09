import { getPipMetrics } from "@/lib/common/formatting";
import type { OhlcBar } from "@/lib/forex/analyze";
import { TIMEFRAME_MS } from "@/lib/forex/candle-aggregator";
import { isCryptoSymbol } from "@/lib/forex/instruments";
import {
  SETUP_METADATA,
  type ExecutionModel,
  type PriceActionSetupType,
} from "./price-action-engine";
import { summarizeSnapshotBundle, type SignalSnapshotSummary } from "./signal-snapshot";

export type TrackedSignalStatus =
  | "PENDING"
  | "ACTIVE"
  | "TP1_HIT"
  | "TP2_HIT"
  | "BE_HIT"
  | "SL_HIT"
  | "INVALIDATED"
  | "CHASED"
  | "EXPIRED"
  | "CANCELLED";

export type SignalSource = "live" | "shadow";

export interface TrackedSignalRecord {
  id: string;
  source?: SignalSource;
  symbol: string;
  timeframe: string;
  htfTimeframe: string;
  stance: "buy" | "sell";
  setup: Exclude<PriceActionSetupType, "none">;
  setupNameVi: string;
  setupNameEn: string;
  executionModel: ExecutionModel;
  confirmedBarTime: number; // ms epoch
  entryPrice: number;
  entryMin: number;
  entryMax: number;
  stopLoss: number;
  activeStopLoss: number; // Initially stopLoss; moves to entryPrice after TP1_HIT
  takeProfit1: number;
  takeProfit2: number;
  rrRatio: number;
  lotSize: number;
  riskUsd: number;
  riskPercent: number;
  accountBalance: number;
  scoreTotal: number;
  scoreGrade: "A" | "B" | "C";
  scorecardJson: string;
  status: TrackedSignalStatus;
  entryFilledAt: number | null;
  entryFilledPrice: number | null;
  tp1HitAt: number | null;
  invalidationReason: string | null;
  barsElapsed: number;
  maxPendingBars: number;
  currentPrice: number | null;
  hitPrice: number | null;
  hitTime: string | null;
  pnlPips: number | null;
  realizedRr: number | null;
  maxFavorablePips: number | null;
  maxAdversePips: number | null;
  dispatchedToTelegram: boolean;
  dispatchedToMt5: boolean;
  mt5Ticket: number | null;
  notesVi: string[];
  snapshotJson?: string | null;
  createdAt: string;
  evaluatedAt: string | null;
}

export interface TrackedSignalView extends TrackedSignalRecord {
  snapshotSummary?: SignalSnapshotSummary | null;
  isValid: boolean;
  isFilled: boolean;
  isTerminal: boolean;
  awaitingNewSetup: boolean;
  floatingRr: number;
  floatingPips: number;
  rrTp1: number;
  rrTp2: number;
  progress: {
    currentPct: number;
    entryPct: number;
    tp1Pct: number;
    beActive: boolean;
  };
  statusLabelVi: string;
  statusLabelEn: string;
  validitySummaryVi: string;
  validitySummaryEn: string;
}

export interface SignalSetupStatsRow {
  setup: Exclude<PriceActionSetupType, "none">;
  section: string;
  nameVi: string;
  nameEn: string;
  totalSignals: number;
  filledCount: number;
  closedCount: number;
  winCount: number;
  tp2Count: number;
  beCount: number;
  slCount: number;
  winRatePct: number;
  tp1HitRatePct: number;
  slHitRatePct: number;
  expectancyR: number;
  totalPnlR: number;
}

export interface SignalSymbolStatsRow {
  symbol: string;
  totalSignals: number;
  openCount: number;
  closedCount: number;
  winRatePct: number;
  tp1HitRatePct: number;
  slHitRatePct: number;
  totalPnlR: number;
}

export interface SignalStatsSummary {
  totalSignals: number;
  openCount: number;
  pendingCount: number;
  activeCount: number;
  runningTp2Count: number;
  filledCount: number;
  closedTradesCount: number;
  winTrades: number;
  lossTrades: number;
  tp1ReachedCount: number;
  tp2HitCount: number;
  beHitCount: number;
  slHitCount: number;
  invalidatedCount: number;
  chasedCount: number;
  expiredCount: number;
  cancelledCount: number;
  winRatePct: number;
  tp1HitRatePct: number;
  tp2HitRatePct: number;
  beHitRatePct: number;
  slHitRatePct: number;
  fillRatePct: number;
  expectancyR: number;
  profitFactor: number;
  totalPnlR: number;
  avgWinR: number;
  avgLossR: number;
  avgMaePips: number;
  avgMfePips: number;
  setupBreakdown: SignalSetupStatsRow[];
  symbolBreakdown: SignalSymbolStatsRow[];
}

export interface LiveBarLike {
  timestamp?: number;
  time?: number;
  open: number;
  high: number;
  low: number;
  close: number;
}

const CORE_SETUPS: Array<Exclude<PriceActionSetupType, "none">> = [
  "trend_pullback",
  "breakout_retest",
  "liquidity_sweep_reversal",
  "range_fade",
  "false_breakout",
  "smc_a_sequence",
];

export const DEFAULT_MAX_PENDING_BARS = 10;
export const CHASE_THRESHOLD_RATIO = 0.65;
export const EARLY_BE_R = 1.2;
export const TERMINAL_DISPLAY_WINDOW_MS = 24 * 60 * 60 * 1000;

export function normalizeTimestampMs(ts: number): number {
  if (!Number.isFinite(ts) || ts <= 0) return 0;
  return ts < 1e11 ? Math.round(ts * 1000) : Math.round(ts);
}

export function isOpenSignalStatus(status: TrackedSignalStatus): boolean {
  return status === "PENDING" || status === "ACTIVE" || status === "TP1_HIT";
}

export function isFilledSignalStatus(status: TrackedSignalStatus): boolean {
  return (
    status === "ACTIVE" ||
    status === "TP1_HIT" ||
    status === "TP2_HIT" ||
    status === "BE_HIT" ||
    status === "SL_HIT"
  );
}

export function isTerminalSignalStatus(status: TrackedSignalStatus): boolean {
  return !isOpenSignalStatus(status);
}

export function isClosedTradeStatus(status: TrackedSignalStatus): boolean {
  return status === "TP2_HIT" || status === "BE_HIT" || status === "SL_HIT";
}

export function isWinningTradeStatus(status: TrackedSignalStatus): boolean {
  return status === "TP2_HIT" || status === "BE_HIT";
}

export function computeSignalRMultiples(signal: Pick<TrackedSignalRecord, "stance" | "entryPrice" | "stopLoss" | "takeProfit1" | "takeProfit2">): {
  riskDist: number;
  rrTp1: number;
  rrTp2: number;
} {
  const riskDist = Math.abs(signal.entryPrice - signal.stopLoss);
  if (!(riskDist > 0)) {
    return { riskDist: 0, rrTp1: 0, rrTp2: 0 };
  }
  const tp1Dist =
    signal.stance === "buy"
      ? Math.max(0, signal.takeProfit1 - signal.entryPrice)
      : Math.max(0, signal.entryPrice - signal.takeProfit1);
  const tp2Dist =
    signal.stance === "buy"
      ? Math.max(tp1Dist, signal.takeProfit2 - signal.entryPrice)
      : Math.max(tp1Dist, signal.entryPrice - signal.takeProfit2);
  return {
    riskDist,
    rrTp1: Number((tp1Dist / riskDist).toFixed(2)),
    rrTp2: Number((tp2Dist / riskDist).toFixed(2)),
  };
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

/**
 * Rejects non-finite, non-positive, inverted, or wildly off-scale bars
 * (e.g. a cross-symbol SSE tick like EURUSD 1.10 arriving for XAUUSD 3592).
 */
export function isPlausibleBarForEntry(
  bar: Pick<LiveBarLike, "open" | "high" | "low" | "close">,
  referencePrice?: number | null,
): boolean {
  if (
    !Number.isFinite(bar.open) ||
    !Number.isFinite(bar.high) ||
    !Number.isFinite(bar.low) ||
    !Number.isFinite(bar.close)
  ) {
    return false;
  }
  if (bar.open <= 0 || bar.high <= 0 || bar.low <= 0 || bar.close <= 0) {
    return false;
  }
  if (bar.high < bar.low) {
    return false;
  }
  if (referencePrice != null && Number.isFinite(referencePrice) && referencePrice > 0) {
    const minPlausible = referencePrice * 0.25;
    const maxPlausible = referencePrice * 4;
    if (bar.low < minPlausible || bar.high > maxPlausible) {
      return false;
    }
  }
  return true;
}

/**
 * Stricter forming-bar guard for live SSE / ticker evaluation: rejects abnormal
 * intrabar spikes (e.g. corrupt/cross-feed quotes) relative to bar.open or recent price.
 */
export function isPlausibleLiveBarForSignal(
  bar: Pick<LiveBarLike, "open" | "high" | "low" | "close" | "timestamp" | "time">,
  record: Pick<
    TrackedSignalRecord,
    | "symbol"
    | "timeframe"
    | "entryPrice"
    | "entryFilledPrice"
    | "currentPrice"
    | "evaluatedAt"
    | "confirmedBarTime"
  >,
): boolean {
  const refEntry = record.entryFilledPrice ?? record.entryPrice;
  if (!isPlausibleBarForEntry(bar, refEntry)) {
    return false;
  }
  const isCrypto = isCryptoSymbol(record.symbol);
  const maxBarRangePct = isCrypto ? 0.18 : 0.025;
  if ((bar.high - bar.low) / bar.open > maxBarRangePct) {
    return false;
  }
  if (Math.abs(bar.close - bar.open) / bar.open > maxBarRangePct) {
    return false;
  }
  if (
    record.currentPrice != null &&
    Number.isFinite(record.currentPrice) &&
    record.currentPrice > 0
  ) {
    const tfMs = TIMEFRAME_MS[record.timeframe.toLowerCase()] ?? 15 * 60 * 1000;
    const barTs = normalizeTimestampMs(bar.timestamp ?? bar.time ?? 0);
    const evalTs = record.evaluatedAt ? Date.parse(record.evaluatedAt) : record.confirmedBarTime;
    if (barTs > 0 && Number.isFinite(evalTs) && Math.abs(barTs - evalTs) <= tfMs * 3) {
      for (const px of [bar.open, bar.high, bar.low, bar.close]) {
        if (Math.abs(px - record.currentPrice) / record.currentPrice > maxBarRangePct) {
          return false;
        }
      }
    }
  }
  return true;
}

function toNormalizedBars(
  bars: OhlcBar[],
  liveBar?: LiveBarLike | null,
  referencePrice?: number | null,
): OhlcBar[] {
  const map = new Map<number, OhlcBar>();
  for (const b of bars) {
    const ts = normalizeTimestampMs(b.timestamp);
    if (ts <= 0 || !isPlausibleBarForEntry(b, referencePrice)) continue;
    map.set(ts, {
      timestamp: ts,
      open: b.open,
      high: b.high,
      low: b.low,
      close: b.close,
    });
  }
  if (liveBar && isPlausibleBarForEntry(liveBar, referencePrice)) {
    const rawTs = liveBar.timestamp ?? liveBar.time ?? Date.now();
    const ts = normalizeTimestampMs(rawTs);
    if (ts > 0) {
      const prev = map.get(ts);
      map.set(ts, {
        timestamp: ts,
        open: prev ? prev.open : liveBar.open,
        high: prev ? Math.max(prev.high, liveBar.high) : liveBar.high,
        low: prev ? Math.min(prev.low, liveBar.low) : liveBar.low,
        close: liveBar.close,
      });
    }
  }
  return Array.from(map.values()).sort((a, b) => a.timestamp - b.timestamp);
}

/**
 * Pure chronological state machine for a tracked Playbook signal.
 *
 * Rules:
 * 1. PENDING (limit_ce / retest):
 *    - Exceeds maxPendingBars without fill -> EXPIRED.
 *    - Touches SL before entry fill -> INVALIDATED.
 *    - Moves >= 65% of distance to TP1 before pulling back to entry -> CHASED.
 *    - Touches entry zone / entryPrice -> ACTIVE (and conservatively checks SL on same bar).
 * 2. ACTIVE:
 *    - Conservative intrabar rule: checks SL before TP1.
 *    - Hits SL -> SL_HIT (-1.0R, terminal & permanently invalid).
 *    - Hits TP1 -> locks 50% profit at TP1, moves activeStopLoss to entryPrice (BE), transitions to TP1_HIT.
 *      If TP2 is also reached on that same non-SL bar -> TP2_HIT.
 * 3. TP1_HIT (50% locked, runner SL at BE):
 *    - Conservative intrabar rule: checks BE before TP2 on subsequent bars.
 *    - Hits BE -> BE_HIT (+0.5 * rrTp1).
 *    - Hits TP2 -> TP2_HIT (0.5 * rrTp1 + 0.5 * rrTp2).
 */
export function advanceSignalLifecycle(
  record: TrackedSignalRecord,
  bars: OhlcBar[],
  liveBar?: LiveBarLike | null,
  nowMs?: number,
): TrackedSignalRecord {
  const safeLiveBar =
    liveBar && isPlausibleLiveBarForSignal(liveBar, record) ? liveBar : null;
  const normalizedBars = toNormalizedBars(bars, safeLiveBar, record.entryPrice);
  const confirmedTs = normalizeTimestampMs(record.confirmedBarTime);
  const latestBar = normalizedBars[normalizedBars.length - 1];
  const latestClose = latestBar?.close ?? record.currentPrice ?? record.entryPrice;
  const evaluatedMs = nowMs ?? latestBar?.timestamp ?? Date.now();
  const evaluatedIso = new Date(evaluatedMs).toISOString();

  // Terminal signals never reactivate — only keep snapshot intact.
  if (isTerminalSignalStatus(record.status)) {
    return {
      ...record,
      currentPrice: latestClose,
    };
  }

  const { pipMultiplier } = getPipMetrics(record.symbol);
  const { riskDist, rrTp1, rrTp2 } = computeSignalRMultiples(record);
  const isBuy = record.stance === "buy";
  const maxPending = record.maxPendingBars > 0 ? record.maxPendingBars : DEFAULT_MAX_PENDING_BARS;
  const tfMs = TIMEFRAME_MS[record.timeframe.toLowerCase()] ?? 15 * 60 * 1000;
  const liveBarTs = safeLiveBar
    ? normalizeTimestampMs(safeLiveBar.timestamp ?? safeLiveBar.time ?? evaluatedMs)
    : null;

  /**
   * When an event triggers on the actively forming liveBar during SSE evaluation,
   * stamp exact wall-clock time (e.g. 21:57:14) rather than truncating to the round
   * candle open (21:55:00). Historical closed-bar replays keep bar.timestamp.
   */
  const eventTsFor = (bar: OhlcBar): number => {
    if (
      liveBarTs != null &&
      bar.timestamp === liveBarTs &&
      nowMs != null &&
      Number.isFinite(nowMs) &&
      nowMs >= bar.timestamp &&
      nowMs < bar.timestamp + tfMs
    ) {
      return Math.round(nowMs);
    }
    return bar.timestamp;
  };

  let status: TrackedSignalStatus = record.status;
  let entryFilledAt = record.entryFilledAt;
  let entryFilledPrice = record.entryFilledPrice;
  let tp1HitAt = record.tp1HitAt;
  let activeStopLoss = Number.isFinite(record.activeStopLoss) ? record.activeStopLoss : record.stopLoss;
  let invalidationReason = record.invalidationReason;
  let hitPrice = record.hitPrice;
  let hitTime = record.hitTime;
  let realizedRr = record.realizedRr;
  let pnlPips = record.pnlPips;
  let mfePips = record.maxFavorablePips ?? 0;
  let maePips = record.maxAdversePips ?? 0;

  // Confirmation model fills on confirmation bar close if still marked PENDING
  if (status === "PENDING" && record.executionModel === "confirmation") {
    status = "ACTIVE";
    entryFilledAt = confirmedTs;
    entryFilledPrice = record.entryPrice;
    activeStopLoss = record.stopLoss;
  }

  // Only examine bars strictly AFTER confirmation bar (or after fill/tp1 timestamps where appropriate)
  const relevantBars = normalizedBars.filter((b) => b.timestamp > confirmedTs);
  let barsElapsed = Math.max(record.barsElapsed, relevantBars.length);

  if (relevantBars.length === 0 && latestBar && latestBar.timestamp > confirmedTs) {
    barsElapsed = Math.max(barsElapsed, Math.floor((latestBar.timestamp - confirmedTs) / tfMs));
  }

  const updateExcursions = (bar: OhlcBar, refEntry: number) => {
    const favDiff = isBuy ? bar.high - refEntry : refEntry - bar.low;
    const advDiff = isBuy ? refEntry - bar.low : bar.high - refEntry;
    mfePips = Math.max(mfePips, Math.max(0, round1(favDiff * pipMultiplier)));
    maePips = Math.max(maePips, Math.max(0, round1(advDiff * pipMultiplier)));
  };

  const tp1Dist = Math.abs(record.takeProfit1 - record.entryPrice);
  const chaseLevel = isBuy
    ? record.entryPrice + tp1Dist * CHASE_THRESHOLD_RATIO
    : record.entryPrice - tp1Dist * CHASE_THRESHOLD_RATIO;

  const maxPendingWallMs = maxPending * tfMs * 2;

  for (let i = 0; i < relevantBars.length; i++) {
    const bar = relevantBars[i]!;
    const barNumberAfterConfirm = i + 1;
    const eventTs = eventTsFor(bar);

    // Skip bars already accounted for before current milestone if signal was loaded mid-flight
    if (status === "PENDING") {
      const wallElapsedMs = bar.timestamp - confirmedTs;
      if (barNumberAfterConfirm > maxPending || wallElapsedMs > maxPendingWallMs) {
        status = "EXPIRED";
        hitTime = new Date(eventTs).toISOString();
        realizedRr = 0;
        pnlPips = 0;
        invalidationReason =
          wallElapsedMs > maxPendingWallMs
            ? "Quá thời gian chờ hiệu lực (gap phiên/cuối tuần) — hủy lệnh chờ"
            : `Quá ${maxPending} nến (${record.timeframe.toUpperCase()}) không hồi về khớp Entry`;
        break;
      }

      if (isBuy) {
        // 1. Gap / flash through SL or >50% past entry toward SL before clean fill
        if (
          bar.open <= record.stopLoss ||
          (bar.high < record.entryPrice && bar.low <= record.stopLoss) ||
          (bar.open < record.entryPrice && riskDist > 0 && record.entryPrice - bar.open > riskDist * 0.5)
        ) {
          status = "INVALIDATED";
          hitPrice = bar.open < record.entryPrice ? bar.open : record.stopLoss;
          hitTime = new Date(eventTs).toISOString();
          realizedRr = 0;
          pnlPips = 0;
          invalidationReason =
            bar.open < record.entryPrice && bar.open > record.stopLoss
              ? "Giá mở cửa gap xuyên quá 50% quãng SL trước khi khớp lệnh chờ"
              : "Giá phá xuống chạm SL trước khi khớp lệnh chờ";
          break;
        }
        // 2. Price ran >= 65% to TP1 without ever pulling back to exact entryPrice
        if (bar.low > record.entryPrice && bar.high >= chaseLevel) {
          status = "CHASED";
          hitPrice = bar.high;
          hitTime = new Date(eventTs).toISOString();
          realizedRr = 0;
          pnlPips = 0;
          invalidationReason = "Giá chạy quá 65% quãng đường tới TP1 trước khi hồi đón — bỏ kèo";
          break;
        }
        // 3. Strict limit fill: price must actually touch or cross entryPrice (no phantom fills)
        const filled = bar.low <= record.entryPrice && bar.high >= record.stopLoss;
        if (filled) {
          status = "ACTIVE";
          entryFilledAt = eventTs;
          entryFilledPrice = Math.min(bar.open, record.entryPrice);
          activeStopLoss = record.stopLoss;
          updateExcursions(bar, entryFilledPrice);

          // Conservative check on fill bar: SL checked before TP
          if (bar.low <= record.stopLoss) {
            status = "SL_HIT";
            hitPrice = record.stopLoss;
            hitTime = new Date(eventTs).toISOString();
            realizedRr = -1.0;
            pnlPips = round1((record.stopLoss - entryFilledPrice) * pipMultiplier);
            invalidationReason = "Đã dính Stop Loss — kèo kết thúc vĩnh viễn";
            break;
          }
          // On the limit fill bar, TP1/TP2 are only credited if the bar closed at/beyond target
          if (bar.close >= record.takeProfit1) {
            tp1HitAt = eventTs;
            activeStopLoss = entryFilledPrice;
            if (bar.close >= record.takeProfit2) {
              status = "TP2_HIT";
              hitPrice = record.takeProfit2;
              hitTime = new Date(eventTs).toISOString();
              realizedRr = round2(0.5 * rrTp1 + 0.5 * rrTp2);
              pnlPips = round1(
                (0.5 * (record.takeProfit1 - entryFilledPrice) +
                  0.5 * (record.takeProfit2 - entryFilledPrice)) *
                  pipMultiplier,
              );
              break;
            }
            status = "TP1_HIT";
          }
        }
      } else {
        // SELL pending
        if (
          bar.open >= record.stopLoss ||
          (bar.low > record.entryPrice && bar.high >= record.stopLoss) ||
          (bar.open > record.entryPrice && riskDist > 0 && bar.open - record.entryPrice > riskDist * 0.5)
        ) {
          status = "INVALIDATED";
          hitPrice = bar.open > record.entryPrice ? bar.open : record.stopLoss;
          hitTime = new Date(eventTs).toISOString();
          realizedRr = 0;
          pnlPips = 0;
          invalidationReason =
            bar.open > record.entryPrice && bar.open < record.stopLoss
              ? "Giá mở cửa gap xuyên quá 50% quãng SL trước khi khớp lệnh chờ"
              : "Giá phá lên chạm SL trước khi khớp lệnh chờ";
          break;
        }
        if (bar.high < record.entryPrice && bar.low <= chaseLevel) {
          status = "CHASED";
          hitPrice = bar.low;
          hitTime = new Date(eventTs).toISOString();
          realizedRr = 0;
          pnlPips = 0;
          invalidationReason = "Giá chạy quá 65% quãng đường tới TP1 trước khi hồi đón — bỏ kèo";
          break;
        }
        // Strict limit fill: candle high must actually reach entryPrice
        const filled = bar.high >= record.entryPrice && bar.low <= record.stopLoss;
        if (filled) {
          status = "ACTIVE";
          entryFilledAt = eventTs;
          entryFilledPrice = Math.max(bar.open, record.entryPrice);
          activeStopLoss = record.stopLoss;
          updateExcursions(bar, entryFilledPrice);

          if (bar.high >= record.stopLoss) {
            status = "SL_HIT";
            hitPrice = record.stopLoss;
            hitTime = new Date(eventTs).toISOString();
            realizedRr = -1.0;
            pnlPips = round1((entryFilledPrice - record.stopLoss) * pipMultiplier);
            invalidationReason = "Đã dính Stop Loss — kèo kết thúc vĩnh viễn";
            break;
          }
          // On the limit fill bar, TP1/TP2 are only credited if the bar closed at/beyond target
          if (bar.close <= record.takeProfit1) {
            tp1HitAt = eventTs;
            activeStopLoss = entryFilledPrice;
            if (bar.close <= record.takeProfit2) {
              status = "TP2_HIT";
              hitPrice = record.takeProfit2;
              hitTime = new Date(eventTs).toISOString();
              realizedRr = round2(0.5 * rrTp1 + 0.5 * rrTp2);
              pnlPips = round1(
                (0.5 * (entryFilledPrice - record.takeProfit1) +
                  0.5 * (entryFilledPrice - record.takeProfit2)) *
                  pipMultiplier,
              );
              break;
            }
            status = "TP1_HIT";
          }
        }
      }
      continue;
    }

    // Ignore historical bars strictly completed before entryFilledAt (supports live mid-bar timestamps)
    if (entryFilledAt != null && bar.timestamp + tfMs <= entryFilledAt) {
      continue;
    }

    const refEntry = entryFilledPrice ?? record.entryPrice;

    if (status === "ACTIVE") {
      // On the limit-fill bar itself, bar.high/bar.low may contain pre-fill wicks from before entry triggered.
      // Check SL conservatively via wick, but only credit TP1/TP2 on the fill bar if bar.close reaches target.
      const isFillBar =
        record.executionModel !== "confirmation" &&
        entryFilledAt != null &&
        bar.timestamp <= entryFilledAt &&
        entryFilledAt < bar.timestamp + tfMs;

      if (isFillBar) {
        const favDiff = isBuy ? bar.close - refEntry : refEntry - bar.close;
        const advDiff = isBuy ? refEntry - bar.low : bar.high - refEntry;
        mfePips = Math.max(mfePips, Math.max(0, round1(favDiff * pipMultiplier)));
        maePips = Math.max(maePips, Math.max(0, round1(advDiff * pipMultiplier)));
      } else {
        updateExcursions(bar, refEntry);
      }

      const tpProbeLow = isFillBar ? bar.close : bar.low;
      const tpProbeHigh = isFillBar ? bar.close : bar.high;

      if (isBuy) {
        if (bar.low <= activeStopLoss) {
          const isEarlyBe =
            riskDist > 0 && Math.abs(activeStopLoss - refEntry) < Math.max(1e-8, riskDist * 0.05);
          if (isEarlyBe) {
            status = "BE_HIT";
            hitPrice = activeStopLoss;
            hitTime = new Date(eventTs).toISOString();
            realizedRr = 0;
            pnlPips = 0;
            invalidationReason = "Đã đạt +1.2R, dời SL hòa vốn — đóng tại Entry (0R)";
            break;
          }
          status = "SL_HIT";
          hitPrice = record.stopLoss;
          hitTime = new Date(eventTs).toISOString();
          realizedRr = -1.0;
          pnlPips = round1((record.stopLoss - refEntry) * pipMultiplier);
          invalidationReason = "Đã dính Stop Loss — kèo kết thúc vĩnh viễn";
          break;
        }
        if (riskDist > 0 && Math.abs(activeStopLoss - refEntry) >= Math.max(1e-8, riskDist * 0.05)) {
          const earlyBeTrigger = refEntry + riskDist * EARLY_BE_R;
          if (tpProbeHigh >= earlyBeTrigger) {
            activeStopLoss = refEntry;
          }
        }
        if (tpProbeHigh >= record.takeProfit1) {
          tp1HitAt = eventTs;
          activeStopLoss = refEntry;
          if (tpProbeHigh >= record.takeProfit2) {
            status = "TP2_HIT";
            hitPrice = record.takeProfit2;
            hitTime = new Date(eventTs).toISOString();
            realizedRr = round2(0.5 * rrTp1 + 0.5 * rrTp2);
            pnlPips = round1(
              (0.5 * (record.takeProfit1 - refEntry) + 0.5 * (record.takeProfit2 - refEntry)) *
                pipMultiplier,
            );
            break;
          }
          status = "TP1_HIT";
        }
      } else {
        if (bar.high >= activeStopLoss) {
          const isEarlyBe =
            riskDist > 0 && Math.abs(activeStopLoss - refEntry) < Math.max(1e-8, riskDist * 0.05);
          if (isEarlyBe) {
            status = "BE_HIT";
            hitPrice = activeStopLoss;
            hitTime = new Date(eventTs).toISOString();
            realizedRr = 0;
            pnlPips = 0;
            invalidationReason = "Đã đạt +1.2R, dời SL hòa vốn — đóng tại Entry (0R)";
            break;
          }
          status = "SL_HIT";
          hitPrice = record.stopLoss;
          hitTime = new Date(eventTs).toISOString();
          realizedRr = -1.0;
          pnlPips = round1((refEntry - record.stopLoss) * pipMultiplier);
          invalidationReason = "Đã dính Stop Loss — kèo kết thúc vĩnh viễn";
          break;
        }
        if (riskDist > 0 && Math.abs(activeStopLoss - refEntry) >= Math.max(1e-8, riskDist * 0.05)) {
          const earlyBeTrigger = refEntry - riskDist * EARLY_BE_R;
          if (tpProbeLow <= earlyBeTrigger) {
            activeStopLoss = refEntry;
          }
        }
        if (tpProbeLow <= record.takeProfit1) {
          tp1HitAt = eventTs;
          activeStopLoss = refEntry;
          if (tpProbeLow <= record.takeProfit2) {
            status = "TP2_HIT";
            hitPrice = record.takeProfit2;
            hitTime = new Date(eventTs).toISOString();
            realizedRr = round2(0.5 * rrTp1 + 0.5 * rrTp2);
            pnlPips = round1(
              (0.5 * (refEntry - record.takeProfit1) + 0.5 * (refEntry - record.takeProfit2)) *
                pipMultiplier,
            );
            break;
          }
          status = "TP1_HIT";
        }
      }
      continue;
    }

    if (status === "TP1_HIT") {
      // Only enforce BE on bars strictly after the bar that first tagged TP1
      if (tp1HitAt != null && bar.timestamp <= tp1HitAt) {
        continue;
      }
      updateExcursions(bar, refEntry);
      const beLevel = Number.isFinite(activeStopLoss) ? activeStopLoss : refEntry;

      if (isBuy) {
        // Conservative: check BE stop before TP2 on same bar
        if (bar.low <= beLevel) {
          status = "BE_HIT";
          hitPrice = beLevel;
          hitTime = new Date(eventTs).toISOString();
          realizedRr = round2(0.5 * rrTp1);
          pnlPips = round1(0.5 * (record.takeProfit1 - refEntry) * pipMultiplier);
          break;
        }
        if (bar.high >= record.takeProfit2) {
          status = "TP2_HIT";
          hitPrice = record.takeProfit2;
          hitTime = new Date(eventTs).toISOString();
          realizedRr = round2(0.5 * rrTp1 + 0.5 * rrTp2);
          pnlPips = round1(
            (0.5 * (record.takeProfit1 - refEntry) + 0.5 * (record.takeProfit2 - refEntry)) *
              pipMultiplier,
          );
          break;
        }
      } else {
        if (bar.high >= beLevel) {
          status = "BE_HIT";
          hitPrice = beLevel;
          hitTime = new Date(eventTs).toISOString();
          realizedRr = round2(0.5 * rrTp1);
          pnlPips = round1(0.5 * (refEntry - record.takeProfit1) * pipMultiplier);
          break;
        }
        if (bar.low <= record.takeProfit2) {
          status = "TP2_HIT";
          hitPrice = record.takeProfit2;
          hitTime = new Date(eventTs).toISOString();
          realizedRr = round2(0.5 * rrTp1 + 0.5 * rrTp2);
          pnlPips = round1(
            (0.5 * (refEntry - record.takeProfit1) + 0.5 * (refEntry - record.takeProfit2)) *
              pipMultiplier,
          );
          break;
        }
      }
    }
  }

  // Update floating P&L snapshot when still running
  if (status === "ACTIVE" || status === "TP1_HIT") {
    const refEntry = entryFilledPrice ?? record.entryPrice;
    const rawMove = isBuy ? latestClose - refEntry : refEntry - latestClose;
    if (status === "ACTIVE") {
      pnlPips = round1(rawMove * pipMultiplier);
      realizedRr = riskDist > 0 ? round2(rawMove / riskDist) : 0;
    } else {
      const tp1Move = isBuy ? record.takeProfit1 - refEntry : refEntry - record.takeProfit1;
      pnlPips = round1((0.5 * tp1Move + 0.5 * rawMove) * pipMultiplier);
      realizedRr = riskDist > 0 ? round2(0.5 * rrTp1 + 0.5 * (rawMove / riskDist)) : round2(0.5 * rrTp1);
    }
  }

  return {
    ...record,
    status,
    entryFilledAt,
    entryFilledPrice,
    tp1HitAt,
    activeStopLoss,
    invalidationReason,
    barsElapsed,
    currentPrice: latestClose,
    hitPrice,
    hitTime,
    pnlPips,
    realizedRr,
    maxFavorablePips: mfePips,
    maxAdversePips: maePips,
    evaluatedAt: evaluatedIso,
  };
}

export function decorateTrackedSignal(
  record: TrackedSignalRecord,
  options?: { awaitingNewSetup?: boolean },
): TrackedSignalView {
  const { riskDist, rrTp1, rrTp2 } = computeSignalRMultiples(record);
  const { pipMultiplier } = getPipMetrics(record.symbol);
  const isBuy = record.stance === "buy";
  const refEntry = record.entryFilledPrice ?? record.entryPrice;
  const price = record.currentPrice ?? record.hitPrice ?? refEntry;

  const isValid = isOpenSignalStatus(record.status);
  const isFilled = isFilledSignalStatus(record.status);
  const isTerminal = isTerminalSignalStatus(record.status);

  let floatingRr = record.realizedRr ?? 0;
  let floatingPips = record.pnlPips ?? 0;

  if (record.status === "ACTIVE" && riskDist > 0) {
    const diff = isBuy ? price - refEntry : refEntry - price;
    floatingRr = round2(diff / riskDist);
    floatingPips = round1(diff * pipMultiplier);
  } else if (record.status === "TP1_HIT" && riskDist > 0) {
    const diff = isBuy ? price - refEntry : refEntry - price;
    const tp1Diff = isBuy ? record.takeProfit1 - refEntry : refEntry - record.takeProfit1;
    floatingRr = round2(0.5 * rrTp1 + 0.5 * (diff / riskDist));
    floatingPips = round1((0.5 * tp1Diff + 0.5 * diff) * pipMultiplier);
  } else if (record.status === "PENDING") {
    floatingRr = 0;
    floatingPips = 0;
  }

  // Price progress rail: 0% = stopLoss, 100% = takeProfit2
  const totalSpan = Math.abs(record.takeProfit2 - record.stopLoss);
  const clampPct = (v: number) => Math.max(0, Math.min(100, round1(v)));
  const posFor = (p: number) => {
    if (!(totalSpan > 0)) return 50;
    const ratio = isBuy
      ? (p - record.stopLoss) / totalSpan
      : (record.stopLoss - p) / totalSpan;
    return clampPct(ratio * 100);
  };

  const markerPrice =
    record.status === "SL_HIT"
      ? record.stopLoss
      : record.status === "TP2_HIT"
        ? record.takeProfit2
        : record.status === "BE_HIT"
          ? refEntry
          : price;

  const labels = describeSignalStatus(record, floatingRr);

  return {
    ...record,
    snapshotSummary: summarizeSnapshotBundle(record.snapshotJson),
    isValid,
    isFilled,
    isTerminal,
    awaitingNewSetup: options?.awaitingNewSetup ?? isTerminal,
    floatingRr,
    floatingPips,
    rrTp1,
    rrTp2,
    progress: {
      currentPct: posFor(markerPrice),
      entryPct: posFor(record.entryPrice),
      tp1Pct: posFor(record.takeProfit1),
      beActive:
        record.status === "TP1_HIT" ||
        record.status === "BE_HIT" ||
        (record.status === "ACTIVE" &&
          riskDist > 0 &&
          Math.abs((Number.isFinite(record.activeStopLoss) ? record.activeStopLoss : record.stopLoss) - refEntry) <
            Math.max(1e-8, riskDist * 0.05)),
    },
    statusLabelVi: labels.labelVi,
    statusLabelEn: labels.labelEn,
    validitySummaryVi: labels.summaryVi,
    validitySummaryEn: labels.summaryEn,
  };
}

function describeSignalStatus(
  record: TrackedSignalRecord,
  rr: number,
): { labelVi: string; labelEn: string; summaryVi: string; summaryEn: string } {
  const rrText = `${rr >= 0 ? "+" : ""}${rr.toFixed(2)}R`;
  switch (record.status) {
    case "PENDING":
      return {
        labelVi: `CHỜ KHỚP (${record.barsElapsed}/${record.maxPendingBars} nến)`,
        labelEn: `PENDING (${record.barsElapsed}/${record.maxPendingBars} bars)`,
        summaryVi: "Lệnh chờ đang còn hiệu lực. Chưa chạm vùng Entry.",
        summaryEn: "Pending order is still valid. Price has not filled entry yet.",
      };
    case "ACTIVE":
      return {
        labelVi: `ĐÃ KHỚP · ${rrText}`,
        labelEn: `FILLED · ${rrText}`,
        summaryVi: "Lệnh đã khớp Entry và đang chạy tới TP1 (50%) / TP2.",
        summaryEn: "Entry filled and live toward TP1 (50%) / TP2.",
      };
    case "TP1_HIT":
      return {
        labelVi: `CẮN TP1 · GỒNG TP2 (SL=BE · ${rrText})`,
        labelEn: `TP1 HIT · RUNNER (SL=BE · ${rrText})`,
        summaryVi: "Đã chốt 50% tại TP1 và dời SL về hòa vốn BE. Phần còn lại đang chạy tới TP2.",
        summaryEn: "50% booked at TP1, stop moved to breakeven. Runner targeting TP2.",
      };
    case "TP2_HIT":
      return {
        labelVi: `CẮN TP2 · ĐÃ ĐÓNG (${rrText})`,
        labelEn: `TP2 HIT · CLOSED (${rrText})`,
        summaryVi: "Kèo đã hoàn tất trọn vẹn TP1 (50%) + TP2 (50%). Đang chờ setup mới.",
        summaryEn: "Full target completed: TP1 (50%) + TP2 (50%). Awaiting next setup.",
      };
    case "BE_HIT":
      return rr <= 0
        ? {
            labelVi: `HÒA VỐN BE (+1.2R) · ĐÃ ĐÓNG (0.00R)`,
            labelEn: `EARLY BE (+1.2R) · CLOSED (0.00R)`,
            summaryVi: "Giá đã chạy >= +1.2R nên SL được dời về Entry và đóng hòa vốn 0R.",
            summaryEn: "Price reached +1.2R, SL moved to Entry and closed at breakeven (0R).",
          }
        : {
            labelVi: `TP1 + HÒA VỐN BE · ĐÃ ĐÓNG (${rrText})`,
            labelEn: `TP1 + BE · CLOSED (${rrText})`,
            summaryVi: "Đã chốt lãi 50% tại TP1, phần còn lại đóng hòa vốn tại Entry.",
            summaryEn: "Booked 50% profit at TP1; remaining 50% closed at breakeven.",
          };
    case "SL_HIT":
      return {
        labelVi: `DÍNH SL · HẾT HIỆU LỰC (-1.00R)`,
        labelEn: `SL HIT · INVALIDATED (-1.00R)`,
        summaryVi:
          record.invalidationReason ??
          "Lệnh đã dính Stop Loss. Kèo chấm dứt vĩnh viễn và không tái kích hoạt.",
        summaryEn: "Stop loss hit. Setup is permanently closed and invalidated.",
      };
    case "INVALIDATED":
      return {
        labelVi: "VÔ HIỆU TRƯỚC KHỚP",
        labelEn: "INVALIDATED PRE-FILL",
        summaryVi: record.invalidationReason ?? "Giá phá cấu trúc chạm SL trước khi kịp khớp lệnh chờ.",
        summaryEn: "Structure/SL was breached before the pending entry filled.",
      };
    case "CHASED":
      return {
        labelVi: "QUÁ 65% TỚI TP1 · BỎ KÈO",
        labelEn: "CHASED (>65% TP1) · SKIPPED",
        summaryVi: record.invalidationReason ?? "Giá chạy quá 65% tới TP1 trước khi hồi đón — bỏ theo Playbook 7.1.",
        summaryEn: "Price traveled >65% to TP1 before pulling back — skipped per Playbook 7.1.",
      };
    case "EXPIRED":
      return {
        labelVi: "HẾT HẠN CHỜ KHỚP",
        labelEn: "EXPIRED",
        summaryVi: record.invalidationReason ?? `Quá ${record.maxPendingBars} nến không khớp Entry.`,
        summaryEn: `Pending limit expired after ${record.maxPendingBars} bars without fill.`,
      };
    case "CANCELLED":
      return {
        labelVi: "ĐÃ HỦY THỦ CÔNG",
        labelEn: "CANCELLED",
        summaryVi: record.invalidationReason ?? "Lệnh chờ đã được hủy thủ công.",
        summaryEn: "Pending order was cancelled manually.",
      };
  }
}

export function computeSignalStats(records: TrackedSignalRecord[]): SignalStatsSummary {
  let pendingCount = 0;
  let activeCount = 0;
  let runningTp2Count = 0;
  let tp2HitCount = 0;
  let beHitCount = 0;
  let slHitCount = 0;
  let invalidatedCount = 0;
  let chasedCount = 0;
  let expiredCount = 0;
  let cancelledCount = 0;

  let grossWinR = 0;
  let grossLossR = 0;
  let totalPnlR = 0;
  let totalMaePips = 0;
  let totalMfePips = 0;
  let excursionCount = 0;

  const setupMap = new Map<
    Exclude<PriceActionSetupType, "none">,
    {
      totalSignals: number;
      filledCount: number;
      closedCount: number;
      runningTp2Count: number;
      winCount: number;
      tp1Reached: number;
      tp2Count: number;
      beCount: number;
      slCount: number;
      totalPnlR: number;
    }
  >();

  for (const setup of CORE_SETUPS) {
    setupMap.set(setup, {
      totalSignals: 0,
      filledCount: 0,
      closedCount: 0,
      runningTp2Count: 0,
      winCount: 0,
      tp1Reached: 0,
      tp2Count: 0,
      beCount: 0,
      slCount: 0,
      totalPnlR: 0,
    });
  }

  const symbolMap = new Map<
    string,
    {
      totalSignals: number;
      openCount: number;
      closedCount: number;
      runningTp2Count: number;
      winCount: number;
      tp1Reached: number;
      slCount: number;
      totalPnlR: number;
    }
  >();

  let winTrades = 0;
  let tp1ReachedCount = 0;

  for (const r of records) {
    const st = r.status;
    if (st === "PENDING") pendingCount++;
    else if (st === "ACTIVE") activeCount++;
    else if (st === "TP1_HIT") runningTp2Count++;
    else if (st === "TP2_HIT") tp2HitCount++;
    else if (st === "BE_HIT") beHitCount++;
    else if (st === "SL_HIT") slHitCount++;
    else if (st === "INVALIDATED") invalidatedCount++;
    else if (st === "CHASED") chasedCount++;
    else if (st === "EXPIRED") expiredCount++;
    else if (st === "CANCELLED") cancelledCount++;

    const setupAgg = setupMap.get(r.setup);
    if (setupAgg) setupAgg.totalSignals++;

    let symAgg = symbolMap.get(r.symbol);
    if (!symAgg) {
      symAgg = {
        totalSignals: 0,
        openCount: 0,
        closedCount: 0,
        runningTp2Count: 0,
        winCount: 0,
        tp1Reached: 0,
        slCount: 0,
        totalPnlR: 0,
      };
      symbolMap.set(r.symbol, symAgg);
    }
    symAgg.totalSignals++;
    if (isOpenSignalStatus(st)) symAgg.openCount++;

    if (isFilledSignalStatus(st)) {
      if (setupAgg) setupAgg.filledCount++;
      if (r.maxAdversePips != null && r.maxFavorablePips != null) {
        totalMaePips += r.maxAdversePips;
        totalMfePips += r.maxFavorablePips;
        excursionCount++;
      }
    }

    if (st === "TP1_HIT") {
      if (setupAgg) setupAgg.runningTp2Count++;
      symAgg.runningTp2Count++;
    }
    const reachedTp1 =
      st === "TP1_HIT" ||
      st === "TP2_HIT" ||
      (st === "BE_HIT" && (r.tp1HitAt != null || (r.realizedRr ?? 0) > 0));
    if (reachedTp1) {
      tp1ReachedCount++;
      if (setupAgg) setupAgg.tp1Reached++;
      symAgg.tp1Reached++;
    }

    if (isClosedTradeStatus(st)) {
      const pnlR = r.realizedRr ?? (st === "SL_HIT" ? -1 : 0);
      totalPnlR += pnlR;
      if (setupAgg) {
        setupAgg.closedCount++;
        setupAgg.totalPnlR += pnlR;
      }
      symAgg.closedCount++;
      symAgg.totalPnlR += pnlR;

      if (st === "TP2_HIT" || (st === "BE_HIT" && pnlR > 0)) {
        winTrades++;
        grossWinR += Math.max(0, pnlR);
        if (setupAgg) {
          setupAgg.winCount++;
          if (st === "TP2_HIT") setupAgg.tp2Count++;
          if (st === "BE_HIT") setupAgg.beCount++;
        }
        symAgg.winCount++;
      } else if (st === "SL_HIT" || pnlR < 0) {
        grossLossR += Math.abs(pnlR);
        if (setupAgg) setupAgg.slCount++;
        symAgg.slCount++;
      }
    }
  }

  const openCount = pendingCount + activeCount + runningTp2Count;
  const filledCount = activeCount + runningTp2Count + tp2HitCount + beHitCount + slHitCount;
  const closedTradesCount = tp2HitCount + beHitCount + slHitCount;
  const lossTrades = slHitCount;
  const resolvedOutcomesForTp1 = closedTradesCount + runningTp2Count;

  const fillDenominator = filledCount + invalidatedCount + chasedCount + expiredCount;
  const fillRatePct = fillDenominator > 0 ? round1((filledCount / fillDenominator) * 100) : 0;

  const winRatePct = closedTradesCount > 0 ? round1((winTrades / closedTradesCount) * 100) : 0;
  const tp1HitRatePct =
    resolvedOutcomesForTp1 > 0 ? round1((tp1ReachedCount / resolvedOutcomesForTp1) * 100) : 0;
  const tp2HitRatePct = closedTradesCount > 0 ? round1((tp2HitCount / closedTradesCount) * 100) : 0;
  const beHitRatePct = closedTradesCount > 0 ? round1((beHitCount / closedTradesCount) * 100) : 0;
  const slHitRatePct = closedTradesCount > 0 ? round1((slHitCount / closedTradesCount) * 100) : 0;

  const expectancyR = closedTradesCount > 0 ? round2(totalPnlR / closedTradesCount) : 0;
  const profitFactor =
    grossLossR > 0 ? round2(grossWinR / grossLossR) : grossWinR > 0 ? 99 : 0;
  const avgWinR = winTrades > 0 ? round2(grossWinR / winTrades) : 0;
  const avgLossR = lossTrades > 0 ? round2(grossLossR / lossTrades) : 0;

  const setupBreakdown: SignalSetupStatsRow[] = CORE_SETUPS.map((setup) => {
    const agg = setupMap.get(setup)!;
    const meta = SETUP_METADATA[setup];
    const tp1Denom = agg.closedCount + agg.runningTp2Count;
    return {
      setup,
      section: meta.section,
      nameVi: meta.vi,
      nameEn: meta.en,
      totalSignals: agg.totalSignals,
      filledCount: agg.filledCount,
      closedCount: agg.closedCount,
      winCount: agg.winCount,
      tp2Count: agg.tp2Count,
      beCount: agg.beCount,
      slCount: agg.slCount,
      winRatePct: agg.closedCount > 0 ? round1((agg.winCount / agg.closedCount) * 100) : 0,
      tp1HitRatePct: tp1Denom > 0 ? round1((agg.tp1Reached / tp1Denom) * 100) : 0,
      slHitRatePct: agg.closedCount > 0 ? round1((agg.slCount / agg.closedCount) * 100) : 0,
      expectancyR: agg.closedCount > 0 ? round2(agg.totalPnlR / agg.closedCount) : 0,
      totalPnlR: round2(agg.totalPnlR),
    };
  });

  const symbolBreakdown: SignalSymbolStatsRow[] = Array.from(symbolMap.entries()).map(
    ([symbol, agg]) => {
      const tp1Denom = agg.closedCount + agg.runningTp2Count;
      return {
        symbol,
        totalSignals: agg.totalSignals,
        openCount: agg.openCount,
        closedCount: agg.closedCount,
        winRatePct: agg.closedCount > 0 ? round1((agg.winCount / agg.closedCount) * 100) : 0,
        tp1HitRatePct: tp1Denom > 0 ? round1((agg.tp1Reached / tp1Denom) * 100) : 0,
        slHitRatePct: agg.closedCount > 0 ? round1((agg.slCount / agg.closedCount) * 100) : 0,
        totalPnlR: round2(agg.totalPnlR),
      };
    },
  );

  return {
    totalSignals: records.length,
    openCount,
    pendingCount,
    activeCount,
    runningTp2Count,
    filledCount,
    closedTradesCount,
    winTrades,
    lossTrades,
    tp1ReachedCount,
    tp2HitCount,
    beHitCount,
    slHitCount,
    invalidatedCount,
    chasedCount,
    expiredCount,
    cancelledCount,
    winRatePct,
    tp1HitRatePct,
    tp2HitRatePct,
    beHitRatePct,
    slHitRatePct,
    fillRatePct,
    expectancyR,
    profitFactor,
    totalPnlR: round2(totalPnlR),
    avgWinR,
    avgLossR,
    avgMaePips: excursionCount > 0 ? round1(totalMaePips / excursionCount) : 0,
    avgMfePips: excursionCount > 0 ? round1(totalMfePips / excursionCount) : 0,
    setupBreakdown,
    symbolBreakdown,
  };
}
