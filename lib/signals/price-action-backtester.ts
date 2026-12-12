/**
 * Pure Price Action 100-Trade Backtester & Research Tool.
 * Implements Section 12 of docs/trading-guide/price-action-playbook-2026.md.
 *
 * Guarantees:
 * - Strict rolling window simulation (No-lookahead bias).
 * - Exact Section 12.2 quantitative metrics:
 *   - Win Rate (WR)
 *   - Expectancy (E = WR * R_win - LR * 1.0)
 *   - Profit Factor (Gross Profit / Gross Loss)
 *   - Average MAE (Maximum Adverse Excursion) & MFE (Maximum Favorable Excursion)
 *   - Max Drawdown (Static calculation for prop-firm compliance)
 *   - Setup Breakdown across the 6 core setups (6.1 - 6.6)
 *   - Grade Distribution (Grade A executed vs Grade B/C disciplined skips)
 */

import {
  generatePriceActionSignal,
  type ExecutionModel,
  type PriceActionSetupType,
  SETUP_METADATA,
} from "./price-action-engine";
import type { OhlcBar } from "@/lib/forex/analyze";
import { TIMEFRAME_MS } from "@/lib/forex/candle-aggregator";
import { currenciesForPair, type NewsEventLite } from "@/lib/signals/news-window";
import { getAssetContractSpec } from "@/lib/market/contract-spec";
import { FOREX_PAIRS, getPipSize } from "@/lib/forex/instruments";
import { callRustJsonFree, getChartermCore, packBarsToFloat64 } from "@/lib/forex/native-core";
export type BacktestSessionBucket = "asia" | "london" | "ny_am" | "ny_pm";

export function classifyBacktestSession(timestampMs: number): BacktestSessionBucket {
  const hour = new Date(timestampMs).getUTCHours();
  if (hour < 7) return "asia";
  if (hour < 12) return "london";
  if (hour < 17) return "ny_am";
  return "ny_pm";
}

export type BacktestTrade = {
  id: number;
  setup: PriceActionSetupType;
  setupNameVi: string;
  setupNameEn: string;
  direction: "buy" | "sell";
  entryIndex: number;
  entryTimestamp: number;
  entryPrice: number;
  stopLoss: number;
  takeProfit1: number;
  takeProfit2: number;
  plannedRr: number;
  lotSize: number;
  riskUsd: number;
  exitIndex: number;
  exitTimestamp: number;
  exitPrice: number;
  exitReason: "tp2_hit" | "be_after_tp1" | "be_early" | "take_profit" | "stop_loss" | "end_of_data";
  tp1Hit?: boolean;
  pnlR: number;
  pnlUsd: number;
  maePoints: number; // Maximum adverse excursion (clamped at exit)
  mfePoints: number; // Maximum favorable excursion (clamped at exit)
  initialRiskDist?: number;
  maeR?: number;
  mfeR?: number;
  entrySession?: BacktestSessionBucket;
  balanceAfter: number;
  barsHeld: number;
};

export type SetupStat = {
  setup: PriceActionSetupType;
  nameVi: string;
  nameEn: string;
  tradesCount: number;
  winCount: number;
  lossCount: number;
  winRate: number;
  totalPnlR: number;
  totalPnlUsd: number;
  expectancyR: number;
  profitFactor: number;
  avgHoldBars?: number;
  avgMaeR?: number;
  avgMfeR?: number;
};

export type PriceActionBacktestResult = {
  symbol: string;
  totalCandles: number;
  initialBalance: number;
  finalBalance: number;
  totalPnlUsd: number;
  totalPnlR: number;
  returnPct: number;
  totalTrades: number;
  winTrades: number;
  lossTrades: number;
  winRate: number;
  lossRate: number;
  avgWinR: number;
  avgLossR?: number;
  expectancyR: number;
  profitFactor: number;
  maxDrawdownPct: number;
  maxDrawdownUsd: number;
  avgMaePoints: number;
  avgMfePoints: number;
  avgStopDistance?: number;
  avgTp1Distance?: number;
  avgBarsHeld: number;
  gradeDistribution: {
    gradeA: number;
    gradeB: number;
    gradeC: number;
    skippedTrades: number;
  };
  executableGradeACount?: number;
  endOfDataCount?: number;
  setupBreakdown: SetupStat[];
  equityCurve: Array<{
    timestamp: number;
    balance: number;
    drawdownPct: number;
    pnlR: number;
  }>;
  trades: BacktestTrade[];
  pendingOrdersCount?: number;
  filledOrdersCount?: number;
  invalidatedOrdersCount?: number;
  chasedOrdersCount?: number;
  expiredOrdersCount?: number;
  tp1ReachedCount?: number;
  tp2HitCount?: number;
  beHitCount?: number;
  slHitCount?: number;
  tp1HitRatePct?: number;
  tp2HitRatePct?: number;
  beHitRatePct?: number;
  slHitRatePct?: number;
  fillRatePct?: number;
};

export type PriceActionBacktestOptions = {
  symbol: string;
  ltfBars: OhlcBar[];
  htfBars?: OhlcBar[];
  timeframe?: string;
  htfTimeframe?: string;
  initialBalance?: number;
  riskPercent?: number;
  executionModel?: ExecutionModel;
  minWindowSize?: number;
  calendarEvents?: NewsEventLite[];
  requireKillzone?: boolean;
  maxTrades?: number;
  decimals?: number;
  spreadPoints?: number;
  slippagePoints?: number;
  maxPendingBars?: number;
  /** Arm breakeven stop at entry once MFE reaches this R multiple before TP1 (default 1.2R; pass null to disable). */
  earlyBeR?: number | null;
};

function getPointInTimeHtfBars(
  htfBars: OhlcBar[] | undefined,
  timestamp: number,
  htfTimeframe?: string,
  maxCount = 60
): OhlcBar[] | undefined {
  if (!htfBars || htfBars.length === 0) return undefined;
  const htfMs = TIMEFRAME_MS[(htfTimeframe ?? "h1").toLowerCase()] ?? 60 * 60 * 1000;
  let low = 0;
  let high = htfBars.length - 1;
  let idx = -1;
  while (low <= high) {
    const mid = (low + high) >> 1;
    if (htfBars[mid]!.timestamp + htfMs <= timestamp) {
      idx = mid;
      low = mid + 1;
    } else {
      high = mid - 1;
    }
  }
  if (idx < 0) return undefined;
  const start = Math.max(0, idx - maxCount + 1);
  return htfBars.slice(start, idx + 1);
}

const DUMMY_F64 = new Float64Array(1);

function resolvePaDecimalsAndClass(symbol: string, userDecimals?: number): {
  decimals: number;
  symbolClass: number;
} {
  const clean = symbol.toUpperCase().replace(/[^A-Z0-9]/g, "");
  let decimals = userDecimals;
  if (typeof decimals !== "number") {
    const pairInfo = (FOREX_PAIRS as Record<string, { decimals?: number }>)[clean];
    if (pairInfo?.decimals !== undefined) decimals = pairInfo.decimals;
    else if (clean.includes("XAU") || clean.includes("GOLD") || clean.includes("BTC") || clean.includes("ETH")) decimals = 2;
    else if (clean.includes("JPY")) decimals = 3;
    else decimals = 5;
  }
  const symbolClass =
    clean.includes("XAU") || clean.includes("GOLD")
      ? 1
      : clean.includes("BTC") || clean.includes("ETH")
      ? 3
      : clean.includes("JPY")
      ? 2
      : 0;
  return { decimals, symbolClass };
}

interface RustPaBacktestRaw {
  error?: string;
  totalCandles: number;
  initialBalance: number;
  finalBalance: number;
  totalPnlUsd: number;
  totalPnlR: number;
  returnPct: number;
  totalTrades: number;
  winTrades: number;
  lossTrades: number;
  winRate: number;
  lossRate: number;
  avgWinR: number;
  avgLossR: number;
  expectancyR: number;
  profitFactor: number;
  maxDrawdownPct: number;
  maxDrawdownUsd: number;
  avgMaePoints: number;
  avgMfePoints: number;
  avgStopDistance: number;
  avgTp1Distance: number;
  avgBarsHeld: number;
  gradeDistribution: PriceActionBacktestResult["gradeDistribution"];
  executableGradeACount: number;
  endOfDataCount: number;
  setupBreakdown: Array<{
    setup: PriceActionSetupType;
    tradesCount: number;
    winCount: number;
    lossCount: number;
    winRate: number;
    totalPnlR: number;
    totalPnlUsd: number;
    expectancyR: number;
    profitFactor: number;
    avgHoldBars: number;
    avgMaeR: number;
    avgMfeR: number;
  }>;
  equityCurve: PriceActionBacktestResult["equityCurve"];
  trades: Array<Omit<BacktestTrade, "setupNameVi" | "setupNameEn">>;
  pendingOrdersCount: number;
  filledOrdersCount: number;
  invalidatedOrdersCount: number;
  chasedOrdersCount: number;
  expiredOrdersCount: number;
  tp1ReachedCount: number;
  tp2HitCount: number;
  beHitCount: number;
  slHitCount: number;
  tp1HitRatePct: number;
  tp2HitRatePct: number;
  beHitRatePct: number;
  slHitRatePct: number;
  fillRatePct: number;
}

function tryNativePriceActionBacktest(
  options: PriceActionBacktestOptions,
): PriceActionBacktestResult | null {
  if (typeof process !== "undefined" && process.env?.CHARTERM_FORCE_TS === "1") {
    return null;
  }
  const core = getChartermCore();
  if (!core?.symbols.charterm_pa_backtest_binary || options.ltfBars.length === 0) {
    return null;
  }

  const symbol = options.symbol.toUpperCase();
  const initialBalance = options.initialBalance ?? 10_000;
  const riskPercent = options.riskPercent ?? 0.5;
  const executionModel = options.executionModel ?? "confirmation";
  const minWindowSize = Math.max(15, options.minWindowSize ?? 20);
  const maxTrades = typeof options.maxTrades === "number" && options.maxTrades > 0 ? options.maxTrades : 0;
  const maxPendingBars = typeof options.maxPendingBars === "number" ? options.maxPendingBars : 10;
  const earlyBeR = options.earlyBeR === undefined ? 1.2 : options.earlyBeR === null ? 0 : options.earlyBeR;

  const assetSpec = getAssetContractSpec(symbol);
  const spreadPoints = typeof options.spreadPoints === "number" ? options.spreadPoints : assetSpec.defaultSpread;
  const pipSize = getPipSize(symbol);
  const slippagePoints = typeof options.slippagePoints === "number" ? options.slippagePoints : 0.5 * pipSize;
  const { decimals, symbolClass } = resolvePaDecimalsAndClass(symbol, options.decimals);

  const tf = (options.timeframe ?? "m15").toLowerCase().trim();
  const ltfSwingLen =
    tf === "m1" || tf === "m2" || tf === "m3" || tf === "m5" || tf === "m10" || tf === "m15" || tf === "m30" || tf === "m45" || tf === "h1"
      ? 5
      : 6;
  const isIntradayTf = tf.startsWith("m") || tf === "h1" || tf === "h2" || tf === "h4";
  const htfTfMs = TIMEFRAME_MS[(options.htfTimeframe ?? "h1").toLowerCase()] ?? 60 * 60 * 1000;
  const execCode = executionModel === "retest" ? 1 : executionModel === "limit_ce" ? 2 : 0;

  const ltfPacked = packBarsToFloat64(options.ltfBars);
  const htfBars = options.htfBars ?? [];
  const htfPacked = htfBars.length > 0 ? packBarsToFloat64(htfBars) : DUMMY_F64;

  const pairCurrs = new Set(currenciesForPair(symbol));
  const blockedTimes: number[] = [];
  if (options.calendarEvents?.length) {
    for (const ev of options.calendarEvents) {
      if (ev.impact === "high" && pairCurrs.has(ev.currency)) {
        const ms = Date.parse(ev.at);
        if (Number.isFinite(ms)) blockedTimes.push(ms);
      }
    }
  }
  const newsPacked = blockedTimes.length > 0 ? Float64Array.from(blockedTimes) : DUMMY_F64;

  const scalarOpts = new Float64Array([
    symbolClass,
    decimals,
    pipSize,
    spreadPoints,
    slippagePoints,
    initialBalance,
    riskPercent,
    execCode,
    minWindowSize,
    maxTrades,
    maxPendingBars,
    earlyBeR,
    options.requireKillzone ? 1 : 0,
    ltfSwingLen,
    isIntradayTf ? 1 : 0,
    htfTfMs,
  ]);

  let raw: RustPaBacktestRaw;
  try {
    raw = callRustJsonFree<RustPaBacktestRaw>(
      core.ffi,
      core.symbols.charterm_free_string,
      () =>
        core.symbols.charterm_pa_backtest_binary(
          core.ffi.ptr(ltfPacked),
          BigInt(options.ltfBars.length),
          core.ffi.ptr(htfPacked),
          BigInt(htfBars.length),
          core.ffi.ptr(newsPacked),
          BigInt(blockedTimes.length),
          core.ffi.ptr(scalarOpts),
          BigInt(scalarOpts.length),
        ),
    );
  } catch (err) {
    console.warn("[PaBacktest] Native Rust fallback:", err);
    return null;
  }

  return {
    symbol,
    ...raw,
    trades: raw.trades.map((t) => ({
      ...t,
      setupNameVi: SETUP_METADATA[t.setup].vi,
      setupNameEn: SETUP_METADATA[t.setup].en,
    })),
    setupBreakdown: raw.setupBreakdown.map((s) => ({
      ...s,
      nameVi: SETUP_METADATA[s.setup].vi,
      nameEn: SETUP_METADATA[s.setup].en,
    })),
  };
}

export function runPriceActionBacktest(options: PriceActionBacktestOptions): PriceActionBacktestResult {
  const nativeRes = tryNativePriceActionBacktest(options);
  if (nativeRes) {
    return nativeRes;
  }
  const symbol = options.symbol.toUpperCase();
  const initialBalance = options.initialBalance ?? 10_000;
  const riskPercent = options.riskPercent ?? 0.5;
  const executionModel = options.executionModel ?? "confirmation";
  const minWindowSize = Math.max(15, options.minWindowSize ?? 20);
  const maxTrades = typeof options.maxTrades === "number" && options.maxTrades > 0 ? options.maxTrades : Infinity;
  const ltfBars = options.ltfBars;
  const maxPendingBars = typeof options.maxPendingBars === "number" ? options.maxPendingBars : 10;
  const earlyBeR =
    options.earlyBeR === undefined ? 1.2 : options.earlyBeR;

  // Friction & Spread setup
  const assetSpec = getAssetContractSpec(symbol);
  const spreadPoints = typeof options.spreadPoints === "number" ? options.spreadPoints : assetSpec.defaultSpread;
  const halfSpread = spreadPoints / 2;
  const slippagePoints =
    typeof options.slippagePoints === "number" ? options.slippagePoints : 0.5 * getPipSize(symbol);
  const slippage = slippagePoints;

  let currentBalance = initialBalance;
  let peakBalance = initialBalance;
  let maxDrawdownUsd = 0;
  let maxDrawdownPct = 0;

  const trades: BacktestTrade[] = [];
  const equityCurve: Array<{ timestamp: number; balance: number; drawdownPct: number; pnlR: number }> = [
    {
      timestamp: ltfBars.length ? ltfBars[0]!.timestamp : Date.now(),
      balance: initialBalance,
      drawdownPct: 0,
      pnlR: 0,
    },
  ];

  let gradeACount = 0;
  let executableGradeACount = 0;
  let gradeBCount = 0;
  let gradeCCount = 0;
  let skippedTradesCount = 0;

  let pendingOrdersCount = 0;
  let filledOrdersCount = 0;
  let invalidatedOrdersCount = 0;
  let chasedOrdersCount = 0;
  let expiredOrdersCount = 0;

  type PendingLimitOrder = {
    limitPrice: number;
    stopLoss: number;
    takeProfit1: number;
    takeProfit2: number;
    plannedRr: number;
    lotSize: number;
    riskUsd: number;
    setup: PriceActionSetupType;
    direction: "buy" | "sell";
    createdIndex: number;
    createdTimestamp: number;
    maxPendingBars: number;
  };

  type ActivePosition = {
    tradeId: number;
    setup: PriceActionSetupType;
    direction: "buy" | "sell";
    entryIndex: number;
    entryTimestamp: number;
    nominalEntryPrice: number;
    entryPrice: number;
    stopLoss: number;
    activeStopLoss: number;
    takeProfit1: number;
    takeProfit2: number;
    plannedRr: number;
    lotSize: number;
    riskUsd: number;
    maxAdverse: number;
    maxFavorable: number;
    initialRiskDist: number;
    tp1Hit: boolean;
    tp1HitBarIndex: number;
    tp1LockedPnlR: number;
    beEarlyMoved: boolean;
  };

  let activePosition: ActivePosition | null = null;
  let pendingOrder: PendingLimitOrder | null = null;

  const finalizeTrade = (
    pos: ActivePosition,
    exitIndex: number,
    exitTimestamp: number,
    exitPrice: number,
    exitReason: BacktestTrade["exitReason"],
    pnlR: number,
  ) => {
    const cleanPnlR = Number(pnlR.toFixed(3));
    const pnlUsd = Number((cleanPnlR * pos.riskUsd).toFixed(2));
    currentBalance += pnlUsd;
    if (currentBalance > peakBalance) peakBalance = currentBalance;
    const ddUsd = peakBalance - currentBalance;
    const ddPct = peakBalance > 0 ? (ddUsd / peakBalance) * 100 : 0;
    if (ddUsd > maxDrawdownUsd) maxDrawdownUsd = ddUsd;
    if (ddPct > maxDrawdownPct) maxDrawdownPct = ddPct;

    const maePoints = Number(pos.maxAdverse.toFixed(4));
    const mfePoints = Number(pos.maxFavorable.toFixed(4));
    const safeRiskDist = Math.max(0.00001, pos.initialRiskDist);

    trades.push({
      id: pos.tradeId,
      setup: pos.setup,
      setupNameVi: SETUP_METADATA[pos.setup].vi,
      setupNameEn: SETUP_METADATA[pos.setup].en,
      direction: pos.direction,
      entryIndex: pos.entryIndex,
      entryTimestamp: pos.entryTimestamp,
      entryPrice: pos.entryPrice,
      stopLoss: pos.stopLoss,
      takeProfit1: pos.takeProfit1,
      takeProfit2: pos.takeProfit2,
      plannedRr: pos.plannedRr,
      lotSize: pos.lotSize,
      riskUsd: pos.riskUsd,
      exitIndex,
      exitTimestamp,
      exitPrice,
      exitReason,
      tp1Hit: pos.tp1Hit || exitReason === "tp2_hit" || exitReason === "be_after_tp1" || exitReason === "take_profit",
      pnlR: cleanPnlR,
      pnlUsd,
      maePoints,
      mfePoints,
      initialRiskDist: Number(pos.initialRiskDist.toFixed(5)),
      maeR: Number((maePoints / safeRiskDist).toFixed(3)),
      mfeR: Number((mfePoints / safeRiskDist).toFixed(3)),
      entrySession: classifyBacktestSession(pos.entryTimestamp),
      balanceAfter: Number(currentBalance.toFixed(2)),
      barsHeld: exitIndex - pos.entryIndex,
    });

    equityCurve.push({
      timestamp: exitTimestamp,
      balance: Number(currentBalance.toFixed(2)),
      drawdownPct: Number(ddPct.toFixed(2)),
      pnlR: cleanPnlR,
    });
  };

  for (let i = minWindowSize; i < ltfBars.length; i++) {
    const currBar = ltfBars[i]!;

    // 1. Manage Pending Limit Order if waiting to be filled
    if (pendingOrder) {
      const p = pendingOrder;
      if (i - p.createdIndex > p.maxPendingBars) {
        pendingOrder = null;
        expiredOrdersCount++;
      } else if (p.direction === "buy") {
        const chaseLevel = p.limitPrice + (p.takeProfit1 - p.limitPrice) * 0.65;
        // If gap down or flash past SL without fill: invalidate
        if (currBar.open <= p.stopLoss || (currBar.high < p.limitPrice && currBar.low <= p.stopLoss)) {
          pendingOrder = null;
          invalidatedOrdersCount++;
        }
        // If price ran >65% toward TP1 before pullback: chased / invalidated
        else if (currBar.low > p.limitPrice && currBar.high >= chaseLevel) {
          pendingOrder = null;
          chasedOrdersCount++;
          invalidatedOrdersCount++;
        }
        // If touched or crossed limit price: FILLED!
        else if (currBar.low <= p.limitPrice) {
          filledOrdersCount++;
          const nominalEntryPrice = p.limitPrice;
          const entryPrice = nominalEntryPrice + halfSpread;
          const initialRiskDist = Math.max(0.00001, nominalEntryPrice - p.stopLoss);
          activePosition = {
            tradeId: trades.length + 1,
            setup: p.setup,
            direction: p.direction,
            entryIndex: i,
            entryTimestamp: currBar.timestamp,
            nominalEntryPrice,
            entryPrice,
            stopLoss: p.stopLoss,
            activeStopLoss: p.stopLoss,
            takeProfit1: p.takeProfit1,
            takeProfit2: p.takeProfit2,
            plannedRr: p.plannedRr,
            lotSize: p.lotSize,
            riskUsd: p.riskUsd,
            maxAdverse: 0,
            maxFavorable: 0,
            initialRiskDist,
            tp1Hit: false,
            tp1HitBarIndex: -1,
            tp1LockedPnlR: 0,
            beEarlyMoved: false,
          };
          pendingOrder = null;
        }
      } else {
        const chaseLevel = p.limitPrice - (p.limitPrice - p.takeProfit1) * 0.65;
        // SELL limit:
        // If gap up or flash past SL without fill: invalidate
        if (currBar.open >= p.stopLoss || (currBar.low > p.limitPrice && currBar.high >= p.stopLoss)) {
          pendingOrder = null;
          invalidatedOrdersCount++;
        }
        // If price ran >65% toward TP1 before retracement: chased / invalidated
        else if (currBar.high < p.limitPrice && currBar.low <= chaseLevel) {
          pendingOrder = null;
          chasedOrdersCount++;
          invalidatedOrdersCount++;
        }
        // If touched or crossed limit price: FILLED!
        else if (currBar.high >= p.limitPrice) {
          filledOrdersCount++;
          const nominalEntryPrice = p.limitPrice;
          const entryPrice = nominalEntryPrice - halfSpread;
          const initialRiskDist = Math.max(0.00001, p.stopLoss - nominalEntryPrice);
          activePosition = {
            tradeId: trades.length + 1,
            setup: p.setup,
            direction: p.direction,
            entryIndex: i,
            entryTimestamp: currBar.timestamp,
            nominalEntryPrice,
            entryPrice,
            stopLoss: p.stopLoss,
            activeStopLoss: p.stopLoss,
            takeProfit1: p.takeProfit1,
            takeProfit2: p.takeProfit2,
            plannedRr: p.plannedRr,
            lotSize: p.lotSize,
            riskUsd: p.riskUsd,
            maxAdverse: 0,
            maxFavorable: 0,
            initialRiskDist,
            tp1Hit: false,
            tp1HitBarIndex: -1,
            tp1LockedPnlR: 0,
            beEarlyMoved: false,
          };
          pendingOrder = null;
        }
      }
    }

    // 2. Manage Active Position (50% TP1 + SL -> BE, runner to TP2)
    // Conservative intrabar rules:
    // - SL is always evaluated before TP1/TP2 on the same bar
    // - Exit-bar MAE/MFE is clamped to the actual exit level (prevents post-stop wick distortion)
    // - On a limit fill bar (i === pos.entryIndex), TP1 is only credited if the bar closed at/past TP1
    if (activePosition) {
      const pos = activePosition;
      const isFillBar = i === pos.entryIndex;
      if (pos.direction === "buy") {
        if (!pos.tp1Hit) {
          // Check SL/early-BE hit first (worst-case intrabar assumption)
          if (currBar.low <= pos.activeStopLoss) {
            if (pos.beEarlyMoved) {
              finalizeTrade(pos, i, currBar.timestamp, pos.activeStopLoss, "be_early", 0);
            } else {
              const exitPrice = pos.stopLoss - halfSpread - slippage;
              const lossDist = pos.entryPrice - exitPrice;
              pos.maxAdverse = Math.max(pos.maxAdverse, Math.max(0, lossDist));
              finalizeTrade(pos, i, currBar.timestamp, exitPrice, "stop_loss", -(lossDist / pos.initialRiskDist));
            }
            activePosition = null;
          } else {
            pos.maxAdverse = Math.max(pos.maxAdverse, Math.max(0, pos.entryPrice - currBar.low));
            if (earlyBeR != null && earlyBeR > 0 && !pos.beEarlyMoved) {
              const beTrigger = pos.entryPrice + pos.initialRiskDist * earlyBeR;
              const beHit = isFillBar ? currBar.close >= beTrigger : currBar.high >= beTrigger;
              if (beHit) {
                pos.beEarlyMoved = true;
                pos.activeStopLoss = pos.entryPrice;
              }
            }
            const tp1Triggered = isFillBar
              ? currBar.close >= pos.takeProfit1
              : currBar.high >= pos.takeProfit1;
            if (tp1Triggered) {
              // Book 50% at TP1 and move SL to BE
              const tp1Exit = pos.takeProfit1 - halfSpread;
              const tp1R = (tp1Exit - pos.entryPrice) / pos.initialRiskDist;
              pos.tp1Hit = true;
              pos.tp1HitBarIndex = i;
              pos.tp1LockedPnlR = 0.5 * tp1R;
              pos.activeStopLoss = pos.entryPrice;

              const tp2Triggered = isFillBar
                ? currBar.close >= pos.takeProfit2
                : currBar.high >= pos.takeProfit2;
              if (tp2Triggered) {
                const tp2Exit = pos.takeProfit2 - halfSpread;
                const tp2R = (tp2Exit - pos.entryPrice) / pos.initialRiskDist;
                pos.maxFavorable = Math.max(pos.maxFavorable, Math.max(0, tp2Exit - pos.entryPrice));
                finalizeTrade(pos, i, currBar.timestamp, tp2Exit, "tp2_hit", pos.tp1LockedPnlR + 0.5 * tp2R);
                activePosition = null;
              } else {
                pos.maxFavorable = Math.max(pos.maxFavorable, Math.max(0, currBar.high - pos.entryPrice));
              }
            } else {
              pos.maxFavorable = Math.max(pos.maxFavorable, Math.max(0, currBar.high - pos.entryPrice));
            }
          }
        } else if (i > pos.tp1HitBarIndex) {
          // Runner leg: conservative BE check before TP2
          if (currBar.low <= pos.activeStopLoss) {
            finalizeTrade(pos, i, currBar.timestamp, pos.activeStopLoss, "be_after_tp1", pos.tp1LockedPnlR);
            activePosition = null;
          } else if (currBar.high >= pos.takeProfit2) {
            const tp2Exit = pos.takeProfit2 - halfSpread;
            const tp2R = (tp2Exit - pos.entryPrice) / pos.initialRiskDist;
            pos.maxFavorable = Math.max(pos.maxFavorable, Math.max(0, tp2Exit - pos.entryPrice));
            finalizeTrade(pos, i, currBar.timestamp, tp2Exit, "tp2_hit", pos.tp1LockedPnlR + 0.5 * tp2R);
            activePosition = null;
          } else {
            pos.maxAdverse = Math.max(pos.maxAdverse, Math.max(0, pos.entryPrice - currBar.low));
            pos.maxFavorable = Math.max(pos.maxFavorable, Math.max(0, currBar.high - pos.entryPrice));
          }
        }
      } else {
        // SELL position
        if (!pos.tp1Hit) {
          if (currBar.high >= pos.activeStopLoss) {
            if (pos.beEarlyMoved) {
              finalizeTrade(pos, i, currBar.timestamp, pos.activeStopLoss, "be_early", 0);
            } else {
              const exitPrice = pos.stopLoss + halfSpread + slippage;
              const lossDist = exitPrice - pos.entryPrice;
              pos.maxAdverse = Math.max(pos.maxAdverse, Math.max(0, lossDist));
              finalizeTrade(pos, i, currBar.timestamp, exitPrice, "stop_loss", -(lossDist / pos.initialRiskDist));
            }
            activePosition = null;
          } else {
            pos.maxAdverse = Math.max(pos.maxAdverse, Math.max(0, currBar.high - pos.entryPrice));
            if (earlyBeR != null && earlyBeR > 0 && !pos.beEarlyMoved) {
              const beTrigger = pos.entryPrice - pos.initialRiskDist * earlyBeR;
              const beHit = isFillBar ? currBar.close <= beTrigger : currBar.low <= beTrigger;
              if (beHit) {
                pos.beEarlyMoved = true;
                pos.activeStopLoss = pos.entryPrice;
              }
            }
            const tp1Triggered = isFillBar
              ? currBar.close <= pos.takeProfit1
              : currBar.low <= pos.takeProfit1;
            if (tp1Triggered) {
              const tp1Exit = pos.takeProfit1 + halfSpread;
              const tp1R = (pos.entryPrice - tp1Exit) / pos.initialRiskDist;
              pos.tp1Hit = true;
              pos.tp1HitBarIndex = i;
              pos.tp1LockedPnlR = 0.5 * tp1R;
              pos.activeStopLoss = pos.entryPrice;

              const tp2Triggered = isFillBar
                ? currBar.close <= pos.takeProfit2
                : currBar.low <= pos.takeProfit2;
              if (tp2Triggered) {
                const tp2Exit = pos.takeProfit2 + halfSpread;
                const tp2R = (pos.entryPrice - tp2Exit) / pos.initialRiskDist;
                pos.maxFavorable = Math.max(pos.maxFavorable, Math.max(0, pos.entryPrice - tp2Exit));
                finalizeTrade(pos, i, currBar.timestamp, tp2Exit, "tp2_hit", pos.tp1LockedPnlR + 0.5 * tp2R);
                activePosition = null;
              } else {
                pos.maxFavorable = Math.max(pos.maxFavorable, Math.max(0, pos.entryPrice - currBar.low));
              }
            } else {
              pos.maxFavorable = Math.max(pos.maxFavorable, Math.max(0, pos.entryPrice - currBar.low));
            }
          }
        } else if (i > pos.tp1HitBarIndex) {
          if (currBar.high >= pos.activeStopLoss) {
            finalizeTrade(pos, i, currBar.timestamp, pos.activeStopLoss, "be_after_tp1", pos.tp1LockedPnlR);
            activePosition = null;
          } else if (currBar.low <= pos.takeProfit2) {
            const tp2Exit = pos.takeProfit2 + halfSpread;
            const tp2R = (pos.entryPrice - tp2Exit) / pos.initialRiskDist;
            pos.maxFavorable = Math.max(pos.maxFavorable, Math.max(0, pos.entryPrice - tp2Exit));
            finalizeTrade(pos, i, currBar.timestamp, tp2Exit, "tp2_hit", pos.tp1LockedPnlR + 0.5 * tp2R);
            activePosition = null;
          } else {
            pos.maxAdverse = Math.max(pos.maxAdverse, Math.max(0, currBar.high - pos.entryPrice));
            pos.maxFavorable = Math.max(pos.maxFavorable, Math.max(0, pos.entryPrice - currBar.low));
          }
        }
      }
    }

    // Stop if trade quota reached
    if (trades.length >= maxTrades) break;

    // 3. If NO active position AND NO pending order, evaluate bar for new signals (Rolling window slice 0..i+1)
    if (!activePosition && !pendingOrder) {
      const windowStart = Math.max(0, i - 150);
      const windowBars = ltfBars.slice(windowStart, i + 1);
      const currentHtfBars = getPointInTimeHtfBars(options.htfBars, currBar.timestamp, options.htfTimeframe, 60);
      const signal = generatePriceActionSignal({
        symbol,
        ltfBars: windowBars,
        htfBars: currentHtfBars,
        timeframe: options.timeframe,
        htfTimeframe: options.htfTimeframe,
        accountBalance: currentBalance,
        riskPercent,
        executionModel,
        now: currBar.timestamp,
        calendarEvents: options.calendarEvents,
        isKillzone: options.requireKillzone ? undefined : true,
        decimals: options.decimals,
        isLiveBarUnclosed: false,
      });

      // Grade tracking
      if (signal.scorecard.grade === "A") gradeACount++;
      else if (signal.scorecard.grade === "B") {
        gradeBCount++;
        skippedTradesCount++;
      } else if (signal.scorecard.grade === "C") {
        gradeCCount++;
        skippedTradesCount++;
      }

      // If signal is executable (Grade A >= 7/9, RR >= 2.0, no news)
      if (signal.executable && (signal.stance === "buy" || signal.stance === "sell")) {
        executableGradeACount++;
        if (executionModel === "confirmation") {
          const nominalEntry = signal.entryPrice;
          const isBuy = signal.stance === "buy";
          const entryPrice = isBuy ? nominalEntry + halfSpread : nominalEntry - halfSpread;
          const initialRiskDist = Math.max(0.00001, Math.abs(nominalEntry - signal.stopLoss));
          filledOrdersCount++;
          activePosition = {
            tradeId: trades.length + 1,
            setup: signal.setup,
            direction: signal.stance,
            entryIndex: i,
            entryTimestamp: currBar.timestamp,
            nominalEntryPrice: nominalEntry,
            entryPrice,
            stopLoss: signal.stopLoss,
            activeStopLoss: signal.stopLoss,
            takeProfit1: signal.takeProfit1,
            takeProfit2: signal.takeProfit2,
            plannedRr: signal.rrRatio,
            lotSize: signal.lotSize,
            riskUsd: signal.riskUsd,
            maxAdverse: 0,
            maxFavorable: 0,
            initialRiskDist,
            tp1Hit: false,
            tp1HitBarIndex: -1,
            tp1LockedPnlR: 0,
            beEarlyMoved: false,
          };
        } else {
          pendingOrdersCount++;
          pendingOrder = {
            limitPrice: signal.entryPrice,
            stopLoss: signal.stopLoss,
            takeProfit1: signal.takeProfit1,
            takeProfit2: signal.takeProfit2,
            plannedRr: signal.rrRatio,
            lotSize: signal.lotSize,
            riskUsd: signal.riskUsd,
            setup: signal.setup,
            direction: signal.stance,
            createdIndex: i,
            createdTimestamp: currBar.timestamp,
            maxPendingBars,
          };
        }
      }
    }
  }

  // Close remaining open position at end of backtest data
  if (activePosition && ltfBars.length > 0) {
    const pos = activePosition;
    const lastBar = ltfBars[ltfBars.length - 1]!;
    const exitPrice = pos.direction === "buy" ? lastBar.close - halfSpread : lastBar.close + halfSpread;
    const rawR =
      pos.direction === "buy"
        ? (exitPrice - pos.entryPrice) / pos.initialRiskDist
        : (pos.entryPrice - exitPrice) / pos.initialRiskDist;
    const pnlR = pos.tp1Hit ? pos.tp1LockedPnlR + 0.5 * rawR : rawR;
    finalizeTrade(pos, ltfBars.length - 1, lastBar.timestamp, exitPrice, "end_of_data", pnlR);
  }

  // 3. Compute Aggregate Statistics (Playbook Section 12.2 — exact realized R math)
  const totalTrades = trades.length;
  const winTradesList = trades.filter((t) => t.pnlR > 0);
  const lossTradesList = trades.filter((t) => t.pnlR < 0);
  const winTrades = winTradesList.length;
  const lossTrades = lossTradesList.length;
  const winRate = totalTrades > 0 ? Number(((winTrades / totalTrades) * 100).toFixed(2)) : 0;
  const lossRate = totalTrades > 0 ? Number(((lossTrades / totalTrades) * 100).toFixed(2)) : 0;

  const avgWinR =
    winTradesList.length > 0
      ? Number((winTradesList.reduce((acc, t) => acc + t.pnlR, 0) / winTradesList.length).toFixed(2))
      : 0;
  const avgLossR =
    lossTradesList.length > 0
      ? Number((lossTradesList.reduce((acc, t) => acc + Math.abs(t.pnlR), 0) / lossTradesList.length).toFixed(2))
      : 0;

  const totalPnlUsd = Number((currentBalance - initialBalance).toFixed(2));
  const rawTotalPnlR = trades.reduce((acc, t) => acc + t.pnlR, 0);
  const totalPnlR = Number(rawTotalPnlR.toFixed(2));
  // Exact realized expectancy: mean(pnlR) === WR * avgWinR - LR * avgLossR
  const expectancyR = totalTrades > 0 ? Number((rawTotalPnlR / totalTrades).toFixed(2)) : 0;

  const grossProfitUsd = trades.filter((t) => t.pnlUsd > 0).reduce((acc, t) => acc + t.pnlUsd, 0);
  const grossLossUsd = Math.abs(trades.filter((t) => t.pnlUsd < 0).reduce((acc, t) => acc + t.pnlUsd, 0));
  const profitFactor =
    grossLossUsd > 0
      ? Number((grossProfitUsd / grossLossUsd).toFixed(2))
      : grossProfitUsd > 0
        ? 999.0
        : 0;

  const returnPct = Number(((totalPnlUsd / initialBalance) * 100).toFixed(2));

  const avgMaePoints =
    totalTrades > 0
      ? Number((trades.reduce((acc, t) => acc + t.maePoints, 0) / totalTrades).toFixed(4))
      : 0;
  const avgMfePoints =
    totalTrades > 0
      ? Number((trades.reduce((acc, t) => acc + t.mfePoints, 0) / totalTrades).toFixed(4))
      : 0;
  const avgStopDistance =
    totalTrades > 0
      ? Number(
          (
            trades.reduce(
              (acc, t) => acc + (t.initialRiskDist ?? Math.abs(t.entryPrice - t.stopLoss)),
              0,
            ) / totalTrades
          ).toFixed(4),
        )
      : 0;
  const avgTp1Distance =
    totalTrades > 0
      ? Number(
          (
            trades.reduce((acc, t) => acc + Math.abs(t.takeProfit1 - t.entryPrice), 0) / totalTrades
          ).toFixed(4),
        )
      : 0;
  const avgBarsHeld =
    totalTrades > 0
      ? Math.round(trades.reduce((acc, t) => acc + t.barsHeld, 0) / totalTrades)
      : 0;

  // Setup Breakdown
  const setups: PriceActionSetupType[] = [
    "smc_a_sequence",
    "liquidity_sweep_reversal",
    "trend_pullback",
    "false_breakout",
    "breakout_retest",
    "range_fade",
  ];

  const setupBreakdown: SetupStat[] = setups.map((st) => {
    const sTrades = trades.filter((t) => t.setup === st);
    const count = sTrades.length;
    const wins = sTrades.filter((t) => t.pnlR > 0).length;
    const losses = sTrades.filter((t) => t.pnlR < 0).length;
    const wr = count > 0 ? Number(((wins / count) * 100).toFixed(2)) : 0;
    const rawSetupPnlR = sTrades.reduce((acc, t) => acc + t.pnlR, 0);
    const pnlR = Number(rawSetupPnlR.toFixed(2));
    const pnlUsd = Number(sTrades.reduce((acc, t) => acc + t.pnlUsd, 0).toFixed(2));

    // Zero-trade setups have 0 expectancy (never -1.00); active setups use exact mean realized R
    const sExp = count > 0 ? Number((rawSetupPnlR / count).toFixed(2)) : 0;

    const sGrossProfit = sTrades.filter((t) => t.pnlUsd > 0).reduce((acc, t) => acc + t.pnlUsd, 0);
    const sGrossLoss = Math.abs(sTrades.filter((t) => t.pnlUsd < 0).reduce((acc, t) => acc + t.pnlUsd, 0));
    const sPf = sGrossLoss > 0 ? Number((sGrossProfit / sGrossLoss).toFixed(2)) : sGrossProfit > 0 ? 999.0 : 0;
    const avgHoldBars = count > 0 ? Math.round(sTrades.reduce((acc, t) => acc + t.barsHeld, 0) / count) : 0;
    const avgMaeR = count > 0 ? Number((sTrades.reduce((acc, t) => acc + (t.maeR ?? 0), 0) / count).toFixed(2)) : 0;
    const avgMfeR = count > 0 ? Number((sTrades.reduce((acc, t) => acc + (t.mfeR ?? 0), 0) / count).toFixed(2)) : 0;

    return {
      setup: st,
      nameVi: SETUP_METADATA[st].vi,
      nameEn: SETUP_METADATA[st].en,
      tradesCount: count,
      winCount: wins,
      lossCount: losses,
      winRate: wr,
      totalPnlR: pnlR,
      totalPnlUsd: pnlUsd,
      expectancyR: sExp,
      profitFactor: sPf,
      avgHoldBars,
      avgMaeR,
      avgMfeR,
    };
  });

  const tp2HitCount = trades.filter((t) => t.exitReason === "tp2_hit" || t.exitReason === "take_profit").length;
  const beHitCount = trades.filter((t) => t.exitReason === "be_after_tp1" || t.exitReason === "be_early").length;
  const slHitCount = trades.filter((t) => t.exitReason === "stop_loss").length;
  const endOfDataCount = trades.filter((t) => t.exitReason === "end_of_data").length;
  const tp1ReachedCount = trades.filter((t) => t.tp1Hit).length;
  const tp1HitRatePct = totalTrades > 0 ? Number(((tp1ReachedCount / totalTrades) * 100).toFixed(1)) : 0;
  const tp2HitRatePct = totalTrades > 0 ? Number(((tp2HitCount / totalTrades) * 100).toFixed(1)) : 0;
  const beHitRatePct = totalTrades > 0 ? Number(((beHitCount / totalTrades) * 100).toFixed(1)) : 0;
  const slHitRatePct = totalTrades > 0 ? Number(((slHitCount / totalTrades) * 100).toFixed(1)) : 0;
  const fillDenom = filledOrdersCount + invalidatedOrdersCount + expiredOrdersCount;
  const fillRatePct = fillDenom > 0 ? Number(((filledOrdersCount / fillDenom) * 100).toFixed(1)) : 0;

  return {
    symbol,
    totalCandles: ltfBars.length,
    initialBalance,
    finalBalance: Number(currentBalance.toFixed(2)),
    totalPnlUsd,
    totalPnlR,
    returnPct,
    totalTrades,
    winTrades,
    lossTrades,
    winRate,
    lossRate,
    avgWinR,
    avgLossR,
    expectancyR,
    profitFactor,
    maxDrawdownPct: Number(maxDrawdownPct.toFixed(2)),
    maxDrawdownUsd: Number(maxDrawdownUsd.toFixed(2)),
    avgMaePoints,
    avgMfePoints,
    avgStopDistance,
    avgTp1Distance,
    avgBarsHeld,
    gradeDistribution: {
      gradeA: gradeACount,
      gradeB: gradeBCount,
      gradeC: gradeCCount,
      skippedTrades: skippedTradesCount,
    },
    executableGradeACount,
    endOfDataCount,
    setupBreakdown,
    equityCurve,
    trades,
    pendingOrdersCount,
    filledOrdersCount,
    invalidatedOrdersCount,
    chasedOrdersCount,
    expiredOrdersCount,
    tp1ReachedCount,
    tp2HitCount,
    beHitCount,
    slHitCount,
    tp1HitRatePct,
    tp2HitRatePct,
    beHitRatePct,
    slHitRatePct,
    fillRatePct,
  };
}
