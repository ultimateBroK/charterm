import type { OhlcBar } from "@/lib/forex/analyze";
import { getPipSize } from "@/lib/forex/instruments";
import { getAssetContractSpec } from "@/lib/market/contract-spec";
import { computeWilsonInterval } from "@/lib/signals/backtest-analytics";
import {
  getPriorWindowExtrema,
  precomputeAlgoFeatures,
  type AlgoFeatureCache,
} from "./features";
import type {
  AlgoBacktestMetrics,
  AlgoBacktestResult,
  AlgoBacktestTrade,
  AlgoEquityPoint,
  AlgoMonteCarloPoint,
  AlgoMonteCarloResult,
  AlgoSessionBucket,
  AlgoSessionStat,
  AlgoStrategySpec,
  AlgoWalkForwardSummary,
} from "./types";

export interface EvaluatedAlgoSignal {
  direction: "buy" | "sell";
  slPrice: number;
  zoneTop?: number;
  zoneBottom?: number;
  reason: string;
}

const SESSION_ORDER: AlgoSessionBucket[] = ["asia", "london", "ny_am", "ny_pm"];

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function round3(n: number): number {
  return Math.round(n * 1000) / 1000;
}

/**
 * Resolves Stop Loss level according to strategy exit configuration.
 */
function resolveStopLoss(
  direction: "buy" | "sell",
  entryPrice: number,
  atr: number,
  swingHigh: number,
  swingLow: number,
  zoneTop: number | undefined,
  zoneBottom: number | undefined,
  spec: AlgoStrategySpec,
): number {
  const buffer = atr * spec.exit.slBufferAtr;
  const fallbackDist = Math.max(atr * spec.exit.slAtrMult, atr * 0.5);

  let rawSl: number;
  if (spec.exit.slMode === "atr") {
    rawSl = direction === "buy" ? entryPrice - fallbackDist : entryPrice + fallbackDist;
  } else if (spec.exit.slMode === "zone_edge") {
    if (direction === "buy" && zoneBottom !== undefined && zoneBottom < entryPrice) {
      rawSl = zoneBottom - buffer;
    } else if (direction === "sell" && zoneTop !== undefined && zoneTop > entryPrice) {
      rawSl = zoneTop + buffer;
    } else if (direction === "buy" && swingLow < entryPrice) {
      rawSl = swingLow - buffer;
    } else if (direction === "sell" && swingHigh > entryPrice) {
      rawSl = swingHigh + buffer;
    } else {
      rawSl = direction === "buy" ? entryPrice - fallbackDist : entryPrice + fallbackDist;
    }
  } else {
    // "swing"
    if (direction === "buy" && swingLow < entryPrice) {
      rawSl = swingLow - buffer;
    } else if (direction === "sell" && swingHigh > entryPrice) {
      rawSl = swingHigh + buffer;
    } else {
      rawSl = direction === "buy" ? entryPrice - fallbackDist : entryPrice + fallbackDist;
    }
  }

  // Guard against ultra-tight or ultra-wide structural stops
  const dist = Math.abs(entryPrice - rawSl);
  const minDist = atr * 0.4;
  const maxDist = atr * Math.max(4.5, spec.exit.slAtrMult * 2.5);
  const clampedDist = Math.max(minDist, Math.min(maxDist, dist));

  return direction === "buy" ? entryPrice - clampedDist : entryPrice + clampedDist;
}

/**
 * Evaluates all entry filters + trigger rules at bar index `i` (strictly causal).
 * Shared by the Backtester, Walk-Forward Discovery engine, and Terminal Pinned Overlay.
 */
export function evaluateEntrySignalAtBar(
  spec: AlgoStrategySpec,
  cache: AlgoFeatureCache,
  i: number,
): EvaluatedAlgoSignal | null {
  if (i < 20 || i >= cache.length) return null;

  const bar = cache.bars[i]!;
  const prev = cache.bars[i - 1]!;
  const atr = cache.atr14[i]!;
  if (!Number.isFinite(atr) || atr <= 0) return null;

  // 1. Session filter
  const session = cache.sessions[i]!;
  if (spec.filters.sessions.length > 0 && !spec.filters.sessions.includes(session)) {
    return null;
  }

  // 2. Volatility regime filter (ATR relative to rolling 50-bar median)
  const atrRel = cache.atrRatio[i]!;
  if (atrRel < spec.filters.minAtrRatio || atrRel > spec.filters.maxAtrRatio) {
    return null;
  }

  // 3. Displacement filter
  if (spec.filters.requireDisplacement && cache.bodyAtrRatio[i]! < spec.filters.displacementAtr) {
    return null;
  }

  const htfBias = cache.htfBias[i]!;
  const ltfBias = cache.ltfBias[i]!;
  const rangePos = cache.dealingRangePos[i]!;
  const swHigh = cache.lastSwingHigh[i]!;
  const swLow = cache.lastSwingLow[i]!;

  const allowsDirection = (dir: "buy" | "sell"): boolean => {
    if (spec.directionMode === "long_only" && dir === "sell") return false;
    if (spec.directionMode === "short_only" && dir === "buy") return false;

    if (spec.filters.htfBiasAlignment && spec.htfTimeframe !== "none") {
      if (dir === "buy" && htfBias !== 1) return false;
      if (dir === "sell" && htfBias !== -1) return false;
    }

    if (spec.filters.requireStructureConfirm) {
      const lookback = spec.filters.structureLookback;
      const recentBull =
        (cache.lastBosDir[i] === 1 && cache.barsSinceBos[i]! <= lookback) ||
        (cache.lastChochDir[i] === 1 && cache.barsSinceChoch[i]! <= lookback);
      const recentBear =
        (cache.lastBosDir[i] === -1 && cache.barsSinceBos[i]! <= lookback) ||
        (cache.lastChochDir[i] === -1 && cache.barsSinceChoch[i]! <= lookback);
      if (dir === "buy" && !recentBull) return false;
      if (dir === "sell" && !recentBear) return false;
    }

    if (spec.filters.discountPremiumZone) {
      if (dir === "buy" && rangePos > 0.5) return false;
      if (dir === "sell" && rangePos < 0.5) return false;
    }

    return true;
  };

  const trigger = spec.entry.trigger;
  let candidate: {
    direction: "buy" | "sell";
    zoneTop?: number;
    zoneBottom?: number;
    reason: string;
  } | null = null;

  switch (trigger) {
    case "bos_pullback": {
      const recentBullBos =
        cache.lastBosDir[i] === 1 &&
        cache.barsSinceBos[i]! >= 1 &&
        cache.barsSinceBos[i]! <= spec.entry.swingLookback;
      const recentBearBos =
        cache.lastBosDir[i] === -1 &&
        cache.barsSinceBos[i]! >= 1 &&
        cache.barsSinceBos[i]! <= spec.entry.swingLookback;

      if (
        recentBullBos &&
        allowsDirection("buy") &&
        bar.close > bar.open &&
        bar.low <= prev.low + atr * 0.25 &&
        rangePos <= 0.65
      ) {
        candidate = { direction: "buy", reason: "BOS Bull Pullback" };
      } else if (
        recentBearBos &&
        allowsDirection("sell") &&
        bar.close < bar.open &&
        bar.high >= prev.high - atr * 0.25 &&
        rangePos >= 0.35
      ) {
        candidate = { direction: "sell", reason: "BOS Bear Pullback" };
      }
      break;
    }

    case "choch_reversal": {
      if (
        cache.lastChochDir[i] === 1 &&
        cache.barsSinceChoch[i] === 0 &&
        allowsDirection("buy")
      ) {
        candidate = { direction: "buy", reason: "Bullish CHoCH Shift" };
      } else if (
        cache.lastChochDir[i] === -1 &&
        cache.barsSinceChoch[i] === 0 &&
        allowsDirection("sell")
      ) {
        candidate = { direction: "sell", reason: "Bearish CHoCH Shift" };
      }
      break;
    }

    case "fvg_retest": {
      const bullFvg = cache.bullFvgAtBar[i];
      const bearFvg = cache.bearFvgAtBar[i];

      if (bullFvg && bullFvg.heightAtr >= spec.entry.fvgMinAtr && allowsDirection("buy")) {
        const entryLevel = spec.entry.fvgEntryMode === "ce50" ? bullFvg.mid : bullFvg.top;
        if (bar.low <= entryLevel && bar.close >= bullFvg.bottom && bar.close > bar.open) {
          candidate = {
            direction: "buy",
            zoneTop: bullFvg.top,
            zoneBottom: bullFvg.bottom,
            reason: spec.entry.fvgEntryMode === "ce50" ? "Bull FVG CE50 Retest" : "Bull FVG Edge Retest",
          };
        }
      }
      if (!candidate && bearFvg && bearFvg.heightAtr >= spec.entry.fvgMinAtr && allowsDirection("sell")) {
        const entryLevel = spec.entry.fvgEntryMode === "ce50" ? bearFvg.mid : bearFvg.bottom;
        if (bar.high >= entryLevel && bar.close <= bearFvg.top && bar.close < bar.open) {
          candidate = {
            direction: "sell",
            zoneTop: bearFvg.top,
            zoneBottom: bearFvg.bottom,
            reason: spec.entry.fvgEntryMode === "ce50" ? "Bear FVG CE50 Retest" : "Bear FVG Edge Retest",
          };
        }
      }
      break;
    }

    case "ob_retest": {
      const bullOb = cache.bullObAtBar[i];
      const bearOb = cache.bearObAtBar[i];

      if (bullOb && allowsDirection("buy")) {
        if (bar.low <= bullOb.top && bar.close >= bullOb.bottom && bar.close > bar.open) {
          candidate = {
            direction: "buy",
            zoneTop: bullOb.top,
            zoneBottom: bullOb.bottom,
            reason: "Bullish Order Block Mitigation",
          };
        }
      }
      if (!candidate && bearOb && allowsDirection("sell")) {
        if (bar.high >= bearOb.bottom && bar.close <= bearOb.top && bar.close < bar.open) {
          candidate = {
            direction: "sell",
            zoneTop: bearOb.top,
            zoneBottom: bearOb.bottom,
            reason: "Bearish Order Block Mitigation",
          };
        }
      }
      break;
    }

    case "liquidity_sweep_reversal": {
      const { priorHigh, priorLow } = getPriorWindowExtrema(cache, spec.entry.sweepLookback);
      const sweptLow = priorLow[i]!;
      const sweptHigh = priorHigh[i]!;

      if (
        bar.low < sweptLow &&
        bar.close > sweptLow &&
        bar.close > bar.open &&
        allowsDirection("buy")
      ) {
        candidate = {
          direction: "buy",
          zoneTop: sweptLow,
          zoneBottom: bar.low,
          reason: `SSL Sweep (${spec.entry.sweepLookback}b)`,
        };
      } else if (
        bar.high > sweptHigh &&
        bar.close < sweptHigh &&
        bar.close < bar.open &&
        allowsDirection("sell")
      ) {
        candidate = {
          direction: "sell",
          zoneTop: bar.high,
          zoneBottom: sweptHigh,
          reason: `BSL Sweep (${spec.entry.sweepLookback}b)`,
        };
      }
      break;
    }

    case "engulfing_at_structure": {
      if (cache.bullEngulf[i] === 1 && ltfBias >= 0 && allowsDirection("buy")) {
        candidate = {
          direction: "buy",
          zoneTop: bar.high,
          zoneBottom: Math.min(bar.low, prev.low),
          reason: "Bullish Engulfing at Structure",
        };
      } else if (cache.bearEngulf[i] === 1 && ltfBias <= 0 && allowsDirection("sell")) {
        candidate = {
          direction: "sell",
          zoneTop: Math.max(bar.high, prev.high),
          zoneBottom: bar.low,
          reason: "Bearish Engulfing at Structure",
        };
      }
      break;
    }

    case "pinbar_rejection": {
      const ratio = spec.entry.pinbarWickRatio;
      if (cache.pinbarBullRatio[i]! >= ratio && allowsDirection("buy")) {
        candidate = {
          direction: "buy",
          zoneTop: Math.max(bar.open, bar.close),
          zoneBottom: bar.low,
          reason: `Bull Pinbar (${cache.pinbarBullRatio[i]!.toFixed(1)}x)`,
        };
      } else if (cache.pinbarBearRatio[i]! >= ratio && allowsDirection("sell")) {
        candidate = {
          direction: "sell",
          zoneTop: bar.high,
          zoneBottom: Math.min(bar.open, bar.close),
          reason: `Bear Pinbar (${cache.pinbarBearRatio[i]!.toFixed(1)}x)`,
        };
      }
      break;
    }

    case "range_breakout_retest": {
      const { priorHigh, priorLow } = getPriorWindowExtrema(cache, spec.entry.rangeLookback);
      const boxHigh = priorHigh[i - 1] ?? priorHigh[i]!;
      const boxLow = priorLow[i - 1] ?? priorLow[i]!;
      if (
        prev.close > boxHigh &&
        bar.low <= boxHigh + atr * 0.2 &&
        bar.close > boxHigh &&
        bar.close > bar.open &&
        allowsDirection("buy")
      ) {
        candidate = {
          direction: "buy",
          zoneTop: boxHigh,
          zoneBottom: boxLow,
          reason: `Range High Breakout Retest (${spec.entry.rangeLookback}b)`,
        };
      } else if (
        prev.close < boxLow &&
        bar.high >= boxLow - atr * 0.2 &&
        bar.close < boxLow &&
        bar.close < bar.open &&
        allowsDirection("sell")
      ) {
        candidate = {
          direction: "sell",
          zoneTop: boxHigh,
          zoneBottom: boxLow,
          reason: `Range Low Breakout Retest (${spec.entry.rangeLookback}b)`,
        };
      }
      break;
    }
  }

  if (!candidate) return null;

  const slPrice = resolveStopLoss(
    candidate.direction,
    bar.close,
    atr,
    swHigh,
    swLow,
    candidate.zoneTop,
    candidate.zoneBottom,
    spec,
  );

  return {
    direction: candidate.direction,
    slPrice,
    zoneTop: candidate.zoneTop,
    zoneBottom: candidate.zoneBottom,
    reason: candidate.reason,
  };
}

function summarizeMetrics(
  trades: AlgoBacktestTrade[],
  initialBalance: number,
  finalBalance: number,
  maxDrawdownUsd: number,
  maxDrawdownPct: number,
): AlgoBacktestMetrics {
  const n = trades.length;
  const wins = trades.filter((t) => t.pnlR > 0);
  const losses = trades.filter((t) => t.pnlR <= 0);
  const winRatePct = n > 0 ? round2((wins.length / n) * 100) : 0;

  const totalPnlR = round2(trades.reduce((s, t) => s + t.pnlR, 0));
  const totalPnlUsd = round2(finalBalance - initialBalance);
  const returnPct = initialBalance > 0 ? round2((totalPnlUsd / initialBalance) * 100) : 0;

  const grossProfit = wins.reduce((s, t) => s + t.pnlUsd, 0);
  const grossLoss = losses.reduce((s, t) => s + Math.abs(t.pnlUsd), 0);
  const profitFactor =
    grossLoss > 0 ? round2(grossProfit / grossLoss) : grossProfit > 0 ? 9.99 : 0;

  const avgWinR =
    wins.length > 0 ? round2(wins.reduce((s, t) => s + t.pnlR, 0) / wins.length) : 0;
  const avgLossR =
    losses.length > 0
      ? round2(losses.reduce((s, t) => s + Math.abs(t.pnlR), 0) / losses.length)
      : 0;
  const expectancyR = n > 0 ? round3(totalPnlR / n) : 0;

  const rValues = trades.map((t) => t.pnlR);
  const meanR = n > 0 ? totalPnlR / n : 0;
  const varianceR =
    n >= 2 ? rValues.reduce((s, r) => s + (r - meanR) * (r - meanR), 0) / (n - 1) : 0;
  const stdR = Math.sqrt(varianceR);
  const downsideSq = rValues.reduce((s, r) => s + (r < 0 ? r * r : 0), 0);
  const downsideStdR = n > 0 ? Math.sqrt(downsideSq / n) : 0;

  const sqn = stdR > 0 && n >= 2 ? round2(Math.sqrt(Math.min(n, 100)) * (meanR / stdR)) : 0;
  const sharpeR = stdR > 0 && n >= 2 ? round2(meanR / stdR) : 0;
  const sortinoR =
    downsideStdR > 0 && n >= 2 ? round2(meanR / downsideStdR) : meanR > 0 && n >= 2 ? 9.99 : 0;
  const recoveryFactor =
    maxDrawdownUsd > 0
      ? round2(totalPnlUsd / maxDrawdownUsd)
      : totalPnlUsd > 0
        ? 9.99
        : 0;

  const avgMaeR = n > 0 ? round2(trades.reduce((s, t) => s + t.maeR, 0) / n) : 0;
  const avgMfeR = n > 0 ? round2(trades.reduce((s, t) => s + t.mfeR, 0) / n) : 0;
  const avgHoldBars = n > 0 ? round2(trades.reduce((s, t) => s + t.barsHeld, 0) / n) : 0;

  const wilson = computeWilsonInterval(wins.length, n);

  let maxWinStreak = 0;
  let maxLossStreak = 0;
  let curW = 0;
  let curL = 0;
  for (const t of trades) {
    if (t.pnlR > 0) {
      curW++;
      curL = 0;
      if (curW > maxWinStreak) maxWinStreak = curW;
    } else {
      curL++;
      curW = 0;
      if (curL > maxLossStreak) maxLossStreak = curL;
    }
  }

  return {
    totalTrades: n,
    winTrades: wins.length,
    lossTrades: losses.length,
    winRatePct,
    expectancyR,
    profitFactor,
    totalPnlR,
    totalPnlUsd,
    returnPct,
    initialBalance,
    finalBalance: round2(finalBalance),
    maxDrawdownPct: round2(maxDrawdownPct),
    maxDrawdownUsd: round2(maxDrawdownUsd),
    sqn,
    sharpeR,
    sortinoR,
    recoveryFactor,
    avgWinR,
    avgLossR,
    avgMaeR,
    avgMfeR,
    avgHoldBars,
    wilsonLowerPct: wilson.lowerPct,
    wilsonUpperPct: wilson.upperPct,
    maxWinStreak,
    maxLossStreak,
  };
}

export interface RunAlgoBacktestOptions {
  featureCache?: AlgoFeatureCache;
  initialBalance?: number;
  spreadPoints?: number;
  slippagePoints?: number;
  startIndex?: number;
  endIndex?: number;
  splitIndex?: number;
}

/**
 * Executes a strict causal simulation of `spec` over `ltfBars` (or a slice `[startIndex, endIndex)`).
 * Conservative intrabar execution: Stop Loss is evaluated before Take Profit on the same bar.
 */
export function runAlgoBacktest(
  spec: AlgoStrategySpec,
  ltfBars: OhlcBar[],
  htfBars?: OhlcBar[],
  options: RunAlgoBacktestOptions = {},
): AlgoBacktestResult {
  const symbol = spec.symbol.toUpperCase();
  const initialBalance = options.initialBalance ?? 10_000;
  const assetSpec = getAssetContractSpec(symbol);
  const spreadPoints =
    typeof options.spreadPoints === "number" ? options.spreadPoints : assetSpec.defaultSpread;
  const slippagePoints =
    typeof options.slippagePoints === "number" ? options.slippagePoints : 0.5 * getPipSize(symbol);
  const halfSpread = spreadPoints / 2;

  const cache =
    options.featureCache ?? precomputeAlgoFeatures(ltfBars, htfBars, spec.htfTimeframe);

  const startIndex = Math.max(20, options.startIndex ?? 20);
  const endIndex = Math.min(ltfBars.length, options.endIndex ?? ltfBars.length);

  let balance = initialBalance;
  let peakBalance = initialBalance;
  let maxDrawdownUsd = 0;
  let maxDrawdownPct = 0;

  const trades: AlgoBacktestTrade[] = [];
  const equityCurve: AlgoEquityPoint[] = [];
  if (ltfBars.length > 0) {
    const firstIdx = Math.min(startIndex, ltfBars.length - 1);
    equityCurve.push({
      timestamp: ltfBars[firstIdx]!.timestamp,
      balance: initialBalance,
      drawdownPct: 0,
      pnlR: 0,
      split:
        options.splitIndex !== undefined
          ? firstIdx < options.splitIndex
            ? "is"
            : "oos"
          : undefined,
    });
  }

  let cooldownUntil = startIndex;

  interface OpenPos {
    direction: "buy" | "sell";
    trigger: AlgoStrategySpec["entry"]["trigger"];
    reason: string;
    entryIndex: number;
    entryTimestamp: number;
    entryPrice: number;
    initialSl: number;
    activeSl: number;
    takeProfit1: number | null;
    takeProfit2: number;
    riskDist: number;
    riskUsd: number;
    tp1Hit: boolean;
    realizedPartialR: number;
    remainingFrac: number;
    maxAdverseDist: number;
    maxFavorableDist: number;
    session: AlgoSessionBucket;
  }

  let activePos: OpenPos | null = null;

  const recordClosedTrade = (
    pos: OpenPos,
    exitIndex: number,
    exitTimestamp: number,
    exitPrice: number,
    exitReason: AlgoBacktestTrade["exitReason"],
    remainingR: number,
  ) => {
    const totalR = round3(pos.realizedPartialR + remainingR * pos.remainingFrac);
    const pnlUsd = round2(totalR * pos.riskUsd);
    balance = Math.max(1, balance + pnlUsd);

    if (balance > peakBalance) {
      peakBalance = balance;
    }
    const ddUsd = peakBalance - balance;
    const ddPct = peakBalance > 0 ? (ddUsd / peakBalance) * 100 : 0;
    if (ddUsd > maxDrawdownUsd) maxDrawdownUsd = ddUsd;
    if (ddPct > maxDrawdownPct) maxDrawdownPct = ddPct;

    trades.push({
      id: trades.length + 1,
      direction: pos.direction,
      trigger: pos.trigger,
      reason: pos.reason,
      entryIndex: pos.entryIndex,
      entryTimestamp: pos.entryTimestamp,
      entryPrice: pos.entryPrice,
      stopLoss: pos.initialSl,
      takeProfit1: pos.takeProfit1,
      takeProfit2: pos.takeProfit2,
      exitIndex,
      exitTimestamp,
      exitPrice,
      exitReason,
      tp1Hit: pos.tp1Hit,
      pnlR: totalR,
      pnlUsd,
      maeR: round2(pos.maxAdverseDist / pos.riskDist),
      mfeR: round2(pos.maxFavorableDist / pos.riskDist),
      barsHeld: Math.max(1, exitIndex - pos.entryIndex),
      session: pos.session,
      balanceAfter: round2(balance),
    });

    equityCurve.push({
      timestamp: exitTimestamp,
      balance: round2(balance),
      drawdownPct: round2(ddPct),
      pnlR: totalR,
      split:
        options.splitIndex !== undefined
          ? exitIndex < options.splitIndex
            ? "is"
            : "oos"
          : undefined,
    });
  };

  for (let i = startIndex; i < endIndex; i++) {
    const bar = ltfBars[i]!;

    // 1. Manage open position on bar `i`
    if (activePos) {
      const isBuy = activePos.direction === "buy";

      if (isBuy) {
        activePos.maxAdverseDist = Math.max(
          activePos.maxAdverseDist,
          activePos.entryPrice - bar.low,
        );
        activePos.maxFavorableDist = Math.max(
          activePos.maxFavorableDist,
          bar.high - activePos.entryPrice,
        );

        // Conservative: SL checked first
        const bidLow = bar.low - halfSpread;
        if (bidLow <= activePos.activeSl) {
          const exitPx = activePos.activeSl - slippagePoints;
          const remR = activePos.tp1Hit
            ? 0
            : (exitPx - activePos.entryPrice) / activePos.riskDist;
          recordClosedTrade(
            activePos,
            i,
            bar.timestamp,
            exitPx,
            activePos.tp1Hit ? "tp1_be_hit" : "stop_loss",
            Math.max(-1.25, remR),
          );
          activePos = null;
          cooldownUntil = i + spec.exit.cooldownBars;
          continue;
        }

        // Check TP1 partial + BE
        if (
          !activePos.tp1Hit &&
          activePos.takeProfit1 !== null &&
          bar.high - halfSpread >= activePos.takeProfit1
        ) {
          const tp1R =
            (activePos.takeProfit1 - activePos.entryPrice) / activePos.riskDist;
          const closeFrac = Math.max(0, Math.min(0.9, spec.exit.tp1ClosePct / 100));
          activePos.tp1Hit = true;
          activePos.realizedPartialR += tp1R * closeFrac;
          activePos.remainingFrac = 1 - closeFrac;
          if (spec.exit.moveToBeAtTp1) {
            activePos.activeSl = activePos.entryPrice;
          }
        }

        // Check TP2 full target
        if (bar.high - halfSpread >= activePos.takeProfit2) {
          const tp2R =
            (activePos.takeProfit2 - activePos.entryPrice) / activePos.riskDist;
          recordClosedTrade(
            activePos,
            i,
            bar.timestamp,
            activePos.takeProfit2,
            "tp2_hit",
            tp2R,
          );
          activePos = null;
          cooldownUntil = i + spec.exit.cooldownBars;
          continue;
        }
      } else {
        // SELL
        activePos.maxAdverseDist = Math.max(
          activePos.maxAdverseDist,
          bar.high - activePos.entryPrice,
        );
        activePos.maxFavorableDist = Math.max(
          activePos.maxFavorableDist,
          activePos.entryPrice - bar.low,
        );

        const askHigh = bar.high + halfSpread;
        if (askHigh >= activePos.activeSl) {
          const exitPx = activePos.activeSl + slippagePoints;
          const remR = activePos.tp1Hit
            ? 0
            : (activePos.entryPrice - exitPx) / activePos.riskDist;
          recordClosedTrade(
            activePos,
            i,
            bar.timestamp,
            exitPx,
            activePos.tp1Hit ? "tp1_be_hit" : "stop_loss",
            Math.max(-1.25, remR),
          );
          activePos = null;
          cooldownUntil = i + spec.exit.cooldownBars;
          continue;
        }

        if (
          !activePos.tp1Hit &&
          activePos.takeProfit1 !== null &&
          bar.low + halfSpread <= activePos.takeProfit1
        ) {
          const tp1R =
            (activePos.entryPrice - activePos.takeProfit1) / activePos.riskDist;
          const closeFrac = Math.max(0, Math.min(0.9, spec.exit.tp1ClosePct / 100));
          activePos.tp1Hit = true;
          activePos.realizedPartialR += tp1R * closeFrac;
          activePos.remainingFrac = 1 - closeFrac;
          if (spec.exit.moveToBeAtTp1) {
            activePos.activeSl = activePos.entryPrice;
          }
        }

        if (bar.low + halfSpread <= activePos.takeProfit2) {
          const tp2R =
            (activePos.entryPrice - activePos.takeProfit2) / activePos.riskDist;
          recordClosedTrade(
            activePos,
            i,
            bar.timestamp,
            activePos.takeProfit2,
            "tp2_hit",
            tp2R,
          );
          activePos = null;
          cooldownUntil = i + spec.exit.cooldownBars;
          continue;
        }
      }

      // Time stop / End of window
      const barsHeld = i - activePos.entryIndex;
      const isLastBar = i === endIndex - 1;
      if (barsHeld >= spec.exit.maxHoldBars || isLastBar) {
        const exitPx = isBuy ? bar.close - halfSpread : bar.close + halfSpread;
        const remR = isBuy
          ? (exitPx - activePos.entryPrice) / activePos.riskDist
          : (activePos.entryPrice - exitPx) / activePos.riskDist;
        recordClosedTrade(
          activePos,
          i,
          bar.timestamp,
          exitPx,
          isLastBar ? "end_of_data" : "time_stop",
          remR,
        );
        activePos = null;
        cooldownUntil = i + spec.exit.cooldownBars;
      }
      continue;
    }

    // 2. Evaluate new entry at bar close (leave >= 1 bar for exit)
    if (i < cooldownUntil || i >= endIndex - 2) continue;

    const signal = evaluateEntrySignalAtBar(spec, cache, i);
    if (!signal) continue;

    const entryPrice =
      signal.direction === "buy"
        ? bar.close + halfSpread + slippagePoints
        : bar.close - halfSpread - slippagePoints;

    const rawRiskDist =
      signal.direction === "buy"
        ? entryPrice - signal.slPrice
        : signal.slPrice - entryPrice;

    const atr = cache.atr14[i]!;
    if (!Number.isFinite(rawRiskDist) || rawRiskDist <= atr * 0.15) continue;

    const takeProfit1 =
      spec.exit.tp1Rr !== null && spec.exit.tp1Rr > 0 && spec.exit.tp1Rr < spec.exit.tpRr
        ? signal.direction === "buy"
          ? entryPrice + rawRiskDist * spec.exit.tp1Rr
          : entryPrice - rawRiskDist * spec.exit.tp1Rr
        : null;

    const takeProfit2 =
      signal.direction === "buy"
        ? entryPrice + rawRiskDist * spec.exit.tpRr
        : entryPrice - rawRiskDist * spec.exit.tpRr;

    const riskUsd = Math.max(1, balance * (spec.exit.riskPercent / 100));

    activePos = {
      direction: signal.direction,
      trigger: spec.entry.trigger,
      reason: signal.reason,
      entryIndex: i,
      entryTimestamp: bar.timestamp,
      entryPrice,
      initialSl: signal.slPrice,
      activeSl: signal.slPrice,
      takeProfit1,
      takeProfit2,
      riskDist: rawRiskDist,
      riskUsd,
      tp1Hit: false,
      realizedPartialR: 0,
      remainingFrac: 1,
      maxAdverseDist: 0,
      maxFavorableDist: 0,
      session: cache.sessions[i]!,
    };
  }

  const metrics = summarizeMetrics(
    trades,
    initialBalance,
    balance,
    maxDrawdownUsd,
    maxDrawdownPct,
  );

  const sessionBreakdown: AlgoSessionStat[] = SESSION_ORDER.map((sess) => {
    const subset = trades.filter((t) => t.session === sess);
    const w = subset.filter((t) => t.pnlR > 0).length;
    const pnlR = round2(subset.reduce((s, t) => s + t.pnlR, 0));
    return {
      session: sess,
      tradesCount: subset.length,
      winCount: w,
      winRatePct: subset.length > 0 ? round2((w / subset.length) * 100) : 0,
      totalPnlR: pnlR,
      expectancyR: subset.length > 0 ? round3(pnlR / subset.length) : 0,
    };
  });

  const directionBreakdown = (["buy", "sell"] as const).map((dir) => {
    const subset = trades.filter((t) => t.direction === dir);
    const w = subset.filter((t) => t.pnlR > 0).length;
    const pnlR = round2(subset.reduce((s, t) => s + t.pnlR, 0));
    return {
      direction: dir,
      tradesCount: subset.length,
      winRatePct: subset.length > 0 ? round2((w / subset.length) * 100) : 0,
      expectancyR: subset.length > 0 ? round3(pnlR / subset.length) : 0,
      totalPnlR: pnlR,
    };
  });

  return {
    symbol,
    timeframe: spec.timeframe,
    htfTimeframe: spec.htfTimeframe,
    totalCandles: endIndex - startIndex,
    spreadPoints,
    slippagePoints,
    metrics,
    trades,
    equityCurve,
    sessionBreakdown,
    directionBreakdown,
  };
}

/**
 * Chronological 70% In-Sample / 30% Out-of-Sample Walk-Forward validation.
 */
export function runWalkForwardValidation(
  spec: AlgoStrategySpec,
  ltfBars: OhlcBar[],
  htfBars?: OhlcBar[],
  options: Omit<RunAlgoBacktestOptions, "startIndex" | "endIndex"> = {},
): AlgoWalkForwardSummary {
  const splitIndex = Math.max(40, Math.floor(ltfBars.length * 0.7));
  const splitTimestamp = ltfBars[Math.min(splitIndex, ltfBars.length - 1)]?.timestamp ?? Date.now();
  const cache =
    options.featureCache ?? precomputeAlgoFeatures(ltfBars, htfBars, spec.htfTimeframe);

  const isResult = runAlgoBacktest(spec, ltfBars, htfBars, {
    ...options,
    featureCache: cache,
    startIndex: 20,
    endIndex: splitIndex,
  });

  const oosResult = runAlgoBacktest(spec, ltfBars, htfBars, {
    ...options,
    featureCache: cache,
    startIndex: splitIndex,
    endIndex: ltfBars.length,
  });

  const isExp = isResult.metrics.expectancyR;
  const oosExp = oosResult.metrics.expectancyR;
  let oosRetentionRatio = 0;
  if (isExp > 0) {
    oosRetentionRatio = round2(Math.max(-1, Math.min(2, oosExp / isExp)));
  } else if (oosExp > 0) {
    oosRetentionRatio = 1;
  }

  let overfitRisk: "low" | "medium" | "high" = "high";
  if (
    oosResult.metrics.totalTrades >= 5 &&
    oosExp > 0 &&
    oosResult.metrics.profitFactor >= 1.15 &&
    oosRetentionRatio >= 0.55
  ) {
    overfitRisk = "low";
  } else if (
    oosResult.metrics.totalTrades >= 3 &&
    oosExp > -0.05 &&
    oosResult.metrics.profitFactor >= 0.95
  ) {
    overfitRisk = "medium";
  }

  return {
    splitIndex,
    splitTimestamp,
    isCandles: Math.max(0, splitIndex - 20),
    oosCandles: Math.max(0, ltfBars.length - splitIndex),
    inSample: isResult.metrics,
    outOfSample: oosResult.metrics,
    oosRetentionRatio,
    overfitRisk,
  };
}

/**
 * Deterministic Mulberry32 PRNG for reproducible Monte Carlo stress testing.
 */
function createMulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function quantile(sorted: number[], q: number): number {
  if (sorted.length === 0) return 0;
  const idx = (sorted.length - 1) * q;
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  if (lo === hi) return sorted[lo]!;
  const frac = idx - lo;
  return sorted[lo]! * (1 - frac) + sorted[hi]! * frac;
}

/**
 * Bootstraps trade sequence `iterations` times with ±0.04R execution jitter
 * to quantify tail drawdown risk (p95/p99 Max DD) and probability of profitability.
 */
export function runMonteCarloSimulation(
  trades: AlgoBacktestTrade[],
  initialBalance = 10_000,
  riskPercent = 0.5,
  iterations = 500,
  seed = 42,
): AlgoMonteCarloResult {
  const n = trades.length;
  if (n === 0) {
    return {
      iterations,
      seed,
      medianReturnPct: 0,
      p5ReturnPct: 0,
      p95ReturnPct: 0,
      medianMaxDdPct: 0,
      p95MaxDdPct: 0,
      p99MaxDdPct: 0,
      profitProbPct: 0,
      ruinProbPct: 0,
      fanCurves: [{ step: 0, p5: initialBalance, p25: initialBalance, p50: initialBalance, p75: initialBalance, p95: initialBalance }],
    };
  }

  const rand = createMulberry32(seed);
  const rPool = trades.map((t) => t.pnlR);
  const steps = Math.min(25, Math.max(5, n));
  const stepBuckets: number[][] = Array.from({ length: steps + 1 }, () => []);
  const finalReturnsPct: number[] = [];
  const maxDdsPct: number[] = [];
  let profitCount = 0;
  let ruinCount = 0;

  for (let iter = 0; iter < iterations; iter++) {
    let bal = initialBalance;
    let peak = initialBalance;
    let maxDd = 0;
    stepBuckets[0]!.push(bal);

    for (let t = 1; t <= n; t++) {
      const sampleR = rPool[Math.floor(rand() * n)]!;
      const jitter = (rand() * 2 - 1) * 0.04;
      const effR = sampleR + jitter;
      const riskUsd = bal * (riskPercent / 100);
      bal = Math.max(1, bal + effR * riskUsd);
      if (bal > peak) peak = bal;
      const ddPct = peak > 0 ? ((peak - bal) / peak) * 100 : 0;
      if (ddPct > maxDd) maxDd = ddPct;

      const bucketIdx = Math.round((t / n) * steps);
      if (stepBuckets[bucketIdx] && stepBuckets[bucketIdx]!.length <= iter) {
        stepBuckets[bucketIdx]!.push(bal);
      }
    }

    // Ensure every bucket has an entry for this iteration
    for (let s = 1; s <= steps; s++) {
      if (stepBuckets[s]!.length <= iter) {
        stepBuckets[s]!.push(stepBuckets[s - 1]![iter] ?? bal);
      }
    }

    const retPct = ((bal - initialBalance) / initialBalance) * 100;
    finalReturnsPct.push(retPct);
    maxDdsPct.push(maxDd);
    if (retPct > 0) profitCount++;
    if (maxDd >= 10) ruinCount++;
  }

  finalReturnsPct.sort((a, b) => a - b);
  maxDdsPct.sort((a, b) => a - b);

  const fanCurves: AlgoMonteCarloPoint[] = stepBuckets.map((vals, step) => {
    const sorted = [...vals].sort((a, b) => a - b);
    return {
      step,
      p5: round2(quantile(sorted, 0.05)),
      p25: round2(quantile(sorted, 0.25)),
      p50: round2(quantile(sorted, 0.5)),
      p75: round2(quantile(sorted, 0.75)),
      p95: round2(quantile(sorted, 0.95)),
    };
  });

  return {
    iterations,
    seed,
    medianReturnPct: round2(quantile(finalReturnsPct, 0.5)),
    p5ReturnPct: round2(quantile(finalReturnsPct, 0.05)),
    p95ReturnPct: round2(quantile(finalReturnsPct, 0.95)),
    medianMaxDdPct: round2(quantile(maxDdsPct, 0.5)),
    p95MaxDdPct: round2(quantile(maxDdsPct, 0.95)),
    p99MaxDdPct: round2(quantile(maxDdsPct, 0.99)),
    profitProbPct: round2((profitCount / iterations) * 100),
    ruinProbPct: round2((ruinCount / iterations) * 100),
    fanCurves,
  };
}
