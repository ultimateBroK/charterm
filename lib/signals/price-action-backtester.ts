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
import type { NewsEventLite } from "@/lib/signals/news-window";
import { getAssetContractSpec } from "@/lib/quant/timeframe-scale";
import { getPipSize } from "@/lib/forex/instruments";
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
  exitReason: "take_profit" | "stop_loss" | "end_of_data";
  pnlR: number;
  pnlUsd: number;
  maePoints: number; // Maximum adverse excursion
  mfePoints: number; // Maximum favorable excursion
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
  expectancyR: number;
  profitFactor: number;
  maxDrawdownPct: number;
  maxDrawdownUsd: number;
  avgMaePoints: number;
  avgMfePoints: number;
  avgBarsHeld: number;
  gradeDistribution: {
    gradeA: number;
    gradeB: number;
    gradeC: number;
    skippedTrades: number;
  };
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
  expiredOrdersCount?: number;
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
};

function getPointInTimeHtfBars(
  htfBars: OhlcBar[] | undefined,
  timestamp: number,
  maxCount = 60
): OhlcBar[] | undefined {
  if (!htfBars || htfBars.length === 0) return undefined;
  let low = 0;
  let high = htfBars.length - 1;
  let idx = -1;
  while (low <= high) {
    const mid = (low + high) >> 1;
    if (htfBars[mid]!.timestamp <= timestamp) {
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

export function runPriceActionBacktest(options: PriceActionBacktestOptions): PriceActionBacktestResult {
  const symbol = options.symbol.toUpperCase();
  const initialBalance = options.initialBalance ?? 10_000;
  const riskPercent = options.riskPercent ?? 0.5;
  const executionModel = options.executionModel ?? "confirmation";
  const minWindowSize = Math.max(15, options.minWindowSize ?? 20);
  const maxTrades = typeof options.maxTrades === "number" && options.maxTrades > 0 ? options.maxTrades : Infinity;
  const ltfBars = options.ltfBars;
  const maxPendingBars = typeof options.maxPendingBars === "number" ? options.maxPendingBars : 10;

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
  let gradeBCount = 0;
  let gradeCCount = 0;
  let skippedTradesCount = 0;

  let pendingOrdersCount = 0;
  let filledOrdersCount = 0;
  let invalidatedOrdersCount = 0;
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
    takeProfit1: number;
    takeProfit2: number;
    plannedRr: number;
    lotSize: number;
    riskUsd: number;
    maxAdverse: number;
    maxFavorable: number;
    initialRiskDist: number;
  };

  let activePosition: ActivePosition | null = null;
  let pendingOrder: PendingLimitOrder | null = null;

  for (let i = minWindowSize; i < ltfBars.length; i++) {
    const currBar = ltfBars[i]!;

    // 1. Manage Pending Limit Order if waiting to be filled
    if (pendingOrder) {
      const p = pendingOrder;
      if (i - p.createdIndex > p.maxPendingBars) {
        pendingOrder = null;
        expiredOrdersCount++;
      } else if (p.direction === "buy") {
        // BUY limit:
        // If gap down or flash past SL without fill: invalidate
        if (currBar.open <= p.stopLoss || (currBar.high < p.limitPrice && currBar.low <= p.stopLoss)) {
          pendingOrder = null;
          invalidatedOrdersCount++;
        }
        // If target reached before pullback: invalidate
        else if (currBar.low > p.limitPrice && currBar.high >= p.takeProfit1) {
          pendingOrder = null;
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
            takeProfit1: p.takeProfit1,
            takeProfit2: p.takeProfit2,
            plannedRr: p.plannedRr,
            lotSize: p.lotSize,
            riskUsd: p.riskUsd,
            maxAdverse: Math.max(0, entryPrice - currBar.low),
            maxFavorable: Math.max(0, currBar.high - entryPrice),
            initialRiskDist,
          };
          pendingOrder = null;
        }
      } else {
        // SELL limit:
        // If gap up or flash past SL without fill: invalidate
        if (currBar.open >= p.stopLoss || (currBar.low > p.limitPrice && currBar.high >= p.stopLoss)) {
          pendingOrder = null;
          invalidatedOrdersCount++;
        }
        // If target reached before retracement: invalidate
        else if (currBar.high < p.limitPrice && currBar.low <= p.takeProfit1) {
          pendingOrder = null;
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
            takeProfit1: p.takeProfit1,
            takeProfit2: p.takeProfit2,
            plannedRr: p.plannedRr,
            lotSize: p.lotSize,
            riskUsd: p.riskUsd,
            maxAdverse: Math.max(0, currBar.high - entryPrice),
            maxFavorable: Math.max(0, entryPrice - currBar.low),
            initialRiskDist,
          };
          pendingOrder = null;
        }
      }
    }

    // 2. Manage Active Position if one exists
    if (activePosition) {
      const pos = activePosition;
      if (pos.direction === "buy") {
        const adverse = Math.max(0, pos.entryPrice - currBar.low);
        const favorable = Math.max(0, currBar.high - pos.entryPrice);
        pos.maxAdverse = Math.max(pos.maxAdverse, adverse);
        pos.maxFavorable = Math.max(pos.maxFavorable, favorable);

        // Check SL hit first (worst-case intrabar assumption)
        if (currBar.low <= pos.stopLoss) {
          const exitPrice = pos.stopLoss - slippage;
          const lossDist = pos.entryPrice - exitPrice;
          const pnlR = -Number((lossDist / pos.initialRiskDist).toFixed(3));
          const pnlUsd = pnlR * pos.riskUsd;
          currentBalance += pnlUsd;
          const ddUsd = peakBalance - currentBalance;
          const ddPct = peakBalance > 0 ? (ddUsd / peakBalance) * 100 : 0;
          if (ddUsd > maxDrawdownUsd) maxDrawdownUsd = ddUsd;
          if (ddPct > maxDrawdownPct) maxDrawdownPct = ddPct;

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
            exitIndex: i,
            exitTimestamp: currBar.timestamp,
            exitPrice,
            exitReason: "stop_loss",
            pnlR,
            pnlUsd,
            maePoints: Number(pos.maxAdverse.toFixed(4)),
            mfePoints: Number(pos.maxFavorable.toFixed(4)),
            balanceAfter: Number(currentBalance.toFixed(2)),
            barsHeld: i - pos.entryIndex,
          });

          equityCurve.push({
            timestamp: currBar.timestamp,
            balance: Number(currentBalance.toFixed(2)),
            drawdownPct: Number(ddPct.toFixed(2)),
            pnlR,
          });

          activePosition = null;
        } else if (currBar.high >= pos.takeProfit1) {
          // Take Profit 1 Hit
          const exitPrice = pos.takeProfit1 - halfSpread;
          const gainDist = exitPrice - pos.entryPrice;
          const pnlR = Number((gainDist / pos.initialRiskDist).toFixed(3));
          const pnlUsd = pnlR * pos.riskUsd;
          currentBalance += pnlUsd;
          if (currentBalance > peakBalance) peakBalance = currentBalance;
          const ddUsd = peakBalance - currentBalance;
          const ddPct = peakBalance > 0 ? (ddUsd / peakBalance) * 100 : 0;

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
            exitIndex: i,
            exitTimestamp: currBar.timestamp,
            exitPrice,
            exitReason: "take_profit",
            pnlR,
            pnlUsd,
            maePoints: Number(pos.maxAdverse.toFixed(4)),
            mfePoints: Number(pos.maxFavorable.toFixed(4)),
            balanceAfter: Number(currentBalance.toFixed(2)),
            barsHeld: i - pos.entryIndex,
          });

          equityCurve.push({
            timestamp: currBar.timestamp,
            balance: Number(currentBalance.toFixed(2)),
            drawdownPct: Number(ddPct.toFixed(2)),
            pnlR,
          });

          activePosition = null;
        }
      } else {
        // SELL position
        const adverse = Math.max(0, currBar.high - pos.entryPrice);
        const favorable = Math.max(0, pos.entryPrice - currBar.low);
        pos.maxAdverse = Math.max(pos.maxAdverse, adverse);
        pos.maxFavorable = Math.max(pos.maxFavorable, favorable);

        // Check SL hit
        if (currBar.high >= pos.stopLoss) {
          const exitPrice = pos.stopLoss + halfSpread + slippage;
          const lossDist = exitPrice - pos.entryPrice;
          const pnlR = -Number((lossDist / pos.initialRiskDist).toFixed(3));
          const pnlUsd = pnlR * pos.riskUsd;
          currentBalance += pnlUsd;
          const ddUsd = peakBalance - currentBalance;
          const ddPct = peakBalance > 0 ? (ddUsd / peakBalance) * 100 : 0;
          if (ddUsd > maxDrawdownUsd) maxDrawdownUsd = ddUsd;
          if (ddPct > maxDrawdownPct) maxDrawdownPct = ddPct;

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
            exitIndex: i,
            exitTimestamp: currBar.timestamp,
            exitPrice,
            exitReason: "stop_loss",
            pnlR,
            pnlUsd,
            maePoints: Number(pos.maxAdverse.toFixed(4)),
            mfePoints: Number(pos.maxFavorable.toFixed(4)),
            balanceAfter: Number(currentBalance.toFixed(2)),
            barsHeld: i - pos.entryIndex,
          });

          equityCurve.push({
            timestamp: currBar.timestamp,
            balance: Number(currentBalance.toFixed(2)),
            drawdownPct: Number(ddPct.toFixed(2)),
            pnlR,
          });

          activePosition = null;
        } else if (currBar.low <= pos.takeProfit1) {
          // Take Profit 1 Hit
          const exitPrice = pos.takeProfit1 + halfSpread;
          const gainDist = pos.entryPrice - exitPrice;
          const pnlR = Number((gainDist / pos.initialRiskDist).toFixed(3));
          const pnlUsd = pnlR * pos.riskUsd;
          currentBalance += pnlUsd;
          if (currentBalance > peakBalance) peakBalance = currentBalance;
          const ddUsd = peakBalance - currentBalance;
          const ddPct = peakBalance > 0 ? (ddUsd / peakBalance) * 100 : 0;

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
            exitIndex: i,
            exitTimestamp: currBar.timestamp,
            exitPrice,
            exitReason: "take_profit",
            pnlR,
            pnlUsd,
            maePoints: Number(pos.maxAdverse.toFixed(4)),
            mfePoints: Number(pos.maxFavorable.toFixed(4)),
            balanceAfter: Number(currentBalance.toFixed(2)),
            barsHeld: i - pos.entryIndex,
          });

          equityCurve.push({
            timestamp: currBar.timestamp,
            balance: Number(currentBalance.toFixed(2)),
            drawdownPct: Number(ddPct.toFixed(2)),
            pnlR,
          });

          activePosition = null;
        }
      }
    }

    // Stop if trade quota reached
    if (trades.length >= maxTrades) break;

    // 3. If NO active position AND NO pending order, evaluate bar for new signals (Rolling window slice 0..i+1)
    if (!activePosition && !pendingOrder) {
      const windowStart = Math.max(0, i - 150);
      const windowBars = ltfBars.slice(windowStart, i + 1);
      const currentHtfBars = getPointInTimeHtfBars(options.htfBars, currBar.timestamp, 60);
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
        if (executionModel === "confirmation") {
          const nominalEntry = signal.entryPrice;
          const isBuy = signal.stance === "buy";
          const entryPrice = isBuy ? nominalEntry + halfSpread : nominalEntry - halfSpread;
          const initialRiskDist = Math.max(0.00001, Math.abs(nominalEntry - signal.stopLoss));
          activePosition = {
            tradeId: trades.length + 1,
            setup: signal.setup,
            direction: signal.stance,
            entryIndex: i,
            entryTimestamp: currBar.timestamp,
            nominalEntryPrice: nominalEntry,
            entryPrice,
            stopLoss: signal.stopLoss,
            takeProfit1: signal.takeProfit1,
            takeProfit2: signal.takeProfit2,
            plannedRr: signal.rrRatio,
            lotSize: signal.lotSize,
            riskUsd: signal.riskUsd,
            maxAdverse: 0,
            maxFavorable: 0,
            initialRiskDist,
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
    const pnlR =
      pos.direction === "buy"
        ? (exitPrice - pos.entryPrice) / pos.initialRiskDist
        : (pos.entryPrice - exitPrice) / pos.initialRiskDist;
    const pnlUsd = Number((pos.riskUsd * pnlR).toFixed(2));
    currentBalance += pnlUsd;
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
      exitIndex: ltfBars.length - 1,
      exitTimestamp: lastBar.timestamp,
      exitPrice,
      exitReason: "end_of_data",
      pnlR,
      pnlUsd,
      maePoints: Number(pos.maxAdverse.toFixed(4)),
      mfePoints: Number(pos.maxFavorable.toFixed(4)),
      balanceAfter: Number(currentBalance.toFixed(2)),
      barsHeld: (ltfBars.length - 1) - pos.entryIndex,
    });

    equityCurve.push({
      timestamp: lastBar.timestamp,
      balance: Number(currentBalance.toFixed(2)),
      drawdownPct: Number(maxDrawdownPct.toFixed(2)),
      pnlR,
    });
  }

  // 3. Compute Aggregate Statistics (Playbook Section 12.2)
  const totalTrades = trades.length;
  const winTrades = trades.filter((t) => t.pnlR > 0).length;
  const lossTrades = trades.filter((t) => t.pnlR <= 0).length;
  const winRate = totalTrades > 0 ? Number(((winTrades / totalTrades) * 100).toFixed(2)) : 0;
  const lossRate = totalTrades > 0 ? Number(((lossTrades / totalTrades) * 100).toFixed(2)) : 0;

  const winTradesList = trades.filter((t) => t.pnlR > 0);
  const avgWinR =
    winTradesList.length > 0
      ? Number((winTradesList.reduce((acc, t) => acc + t.pnlR, 0) / winTradesList.length).toFixed(2))
      : 0;

  // Expectancy E = (WR * R_win) - (LR * 1.0)
  const wrDec = winRate / 100;
  const lrDec = lossRate / 100;
  const expectancyR = Number((wrDec * avgWinR - lrDec * 1.0).toFixed(2));

  const grossProfitUsd = trades.filter((t) => t.pnlUsd > 0).reduce((acc, t) => acc + t.pnlUsd, 0);
  const grossLossUsd = Math.abs(trades.filter((t) => t.pnlUsd < 0).reduce((acc, t) => acc + t.pnlUsd, 0));
  const profitFactor =
    grossLossUsd > 0
      ? Number((grossProfitUsd / grossLossUsd).toFixed(2))
      : grossProfitUsd > 0
        ? 999.0
        : 0;

  const totalPnlUsd = Number((currentBalance - initialBalance).toFixed(2));
  const totalPnlR = Number(trades.reduce((acc, t) => acc + t.pnlR, 0).toFixed(2));
  const returnPct = Number(((totalPnlUsd / initialBalance) * 100).toFixed(2));

  const avgMaePoints =
    totalTrades > 0
      ? Number((trades.reduce((acc, t) => acc + t.maePoints, 0) / totalTrades).toFixed(4))
      : 0;
  const avgMfePoints =
    totalTrades > 0
      ? Number((trades.reduce((acc, t) => acc + t.mfePoints, 0) / totalTrades).toFixed(4))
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
    const losses = sTrades.filter((t) => t.pnlR <= 0).length;
    const wr = count > 0 ? Number(((wins / count) * 100).toFixed(2)) : 0;
    const pnlR = Number(sTrades.reduce((acc, t) => acc + t.pnlR, 0).toFixed(2));
    const pnlUsd = Number(sTrades.reduce((acc, t) => acc + t.pnlUsd, 0).toFixed(2));

    const sWins = sTrades.filter((t) => t.pnlR > 0);
    const sAvgWin = sWins.length > 0 ? sWins.reduce((acc, t) => acc + t.pnlR, 0) / sWins.length : 0;
    const sExp = Number(((wr / 100) * sAvgWin - ((100 - wr) / 100) * 1.0).toFixed(2));

    const sGrossProfit = sTrades.filter((t) => t.pnlUsd > 0).reduce((acc, t) => acc + t.pnlUsd, 0);
    const sGrossLoss = Math.abs(sTrades.filter((t) => t.pnlUsd < 0).reduce((acc, t) => acc + t.pnlUsd, 0));
    const sPf = sGrossLoss > 0 ? Number((sGrossProfit / sGrossLoss).toFixed(2)) : sGrossProfit > 0 ? 999.0 : 0;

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
    };
  });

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
    expectancyR,
    profitFactor,
    maxDrawdownPct: Number(maxDrawdownPct.toFixed(2)),
    maxDrawdownUsd: Number(maxDrawdownUsd.toFixed(2)),
    avgMaePoints,
    avgMfePoints,
    avgBarsHeld,
    gradeDistribution: {
      gradeA: gradeACount,
      gradeB: gradeBCount,
      gradeC: gradeCCount,
      skippedTrades: skippedTradesCount,
    },
    setupBreakdown,
    equityCurve,
    trades,
    pendingOrdersCount,
    filledOrdersCount,
    invalidatedOrdersCount,
    expiredOrdersCount,
  };
}
