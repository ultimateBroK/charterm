/**
 * Comprehensive XAUUSD Strategy Benchmark (Playbook vs Algo Lab vs Quant Strategies).
 *
 * Evaluates all strategies on identical real historical candles from `data/market-history.sqlite`
 * under strict causal rules:
 * - Zero lookahead bias, conservative intrabar SL-before-TP execution
 * - Chronological 70% In-Sample (IS) / 30% Out-of-Sample (OOS) Walk-Forward split
 * - 500-path deterministic Monte Carlo bootstrap (seed=42, ±0.04R jitter, 0.5% risk/trade)
 * - Friction stress test: Base ($0.25 spread + $0.05 slippage) vs 2x Stress ($0.50 + $0.10)
 *
 * Usage: bun run scripts/benchmark-xauusd-strategies.ts
 */

import { Database } from "bun:sqlite";
import type { OhlcBar } from "@/lib/forex/analyze";
import {
  runAlgoBacktest,
  runMonteCarloSimulation,
  runWalkForwardValidation,
} from "@/lib/algo/backtester";
import { precomputeAlgoFeatures, type AlgoFeatureCache } from "@/lib/algo/features";
import { createDefaultStrategySpec, type AlgoBacktestTrade, type AlgoStrategySpec } from "@/lib/algo/types";
import { runPriceActionBacktest, type BacktestTrade } from "@/lib/signals/price-action-backtester";

interface FrictionProfile {
  label: string;
  spread: number;
  slippage: number;
}

const BASE_FRICTION: FrictionProfile = { label: "Base ($0.25+$0.05)", spread: 0.25, slippage: 0.05 };
const STRESS_FRICTION: FrictionProfile = { label: "2x Stress ($0.50+$0.10)", spread: 0.5, slippage: 0.1 };
const INITIAL_BALANCE = 10_000;
const RISK_PERCENT = 0.5;

interface TradeObs {
  entryIndex: number;
  entryTimestamp: number;
  exitTimestamp: number;
  pnlR: number;
  isStopLoss: boolean;
  barsHeld: number;
}

interface UnifiedMetrics {
  n: number;
  slCount: number;
  slRatePct: number;
  winRatePct: number;
  expectancyR: number;
  profitFactor: number;
  totalPnlR: number;
  maxDdPct: number;
  maxLossStreak: number;
  sqn: number;
  avgHoldBars: number;
}

interface BenchmarkRow {
  group: "Playbook" | "Algo Lab" | "Quant";
  name: string;
  tf: string;
  full: UnifiedMetrics;
  isExpR: number;
  oosN: number;
  oosWrPct: number;
  oosExpR: number;
  oosPf: number;
  mcProfitProbPct: number;
  mcP95DdPct: number;
  stressExpR: number;
  stressPf: number;
  stressSlRatePct: number;
}

function round(val: number, digits = 2): number {
  const f = 10 ** digits;
  return Math.round(val * f) / f;
}

function computeUnifiedMetrics(trades: TradeObs[]): UnifiedMetrics {
  const n = trades.length;
  if (n === 0) {
    return {
      n: 0,
      slCount: 0,
      slRatePct: 0,
      winRatePct: 0,
      expectancyR: 0,
      profitFactor: 0,
      totalPnlR: 0,
      maxDdPct: 0,
      maxLossStreak: 0,
      sqn: 0,
      avgHoldBars: 0,
    };
  }

  let bal = INITIAL_BALANCE;
  let peak = INITIAL_BALANCE;
  let maxDdPct = 0;
  let curLossStreak = 0;
  let maxLossStreak = 0;
  let wins = 0;
  let slCount = 0;
  let gpR = 0;
  let glR = 0;
  let totalR = 0;
  let totalHold = 0;

  for (const t of trades) {
    totalR += t.pnlR;
    totalHold += t.barsHeld;
    if (t.isStopLoss) slCount++;
    if (t.pnlR > 0) {
      wins++;
      gpR += t.pnlR;
      curLossStreak = 0;
    } else {
      glR += Math.abs(t.pnlR);
      if (t.pnlR < 0) {
        curLossStreak++;
        if (curLossStreak > maxLossStreak) maxLossStreak = curLossStreak;
      }
    }

    const riskUsd = bal * (RISK_PERCENT / 100);
    bal = Math.max(1, bal + t.pnlR * riskUsd);
    if (bal > peak) peak = bal;
    const dd = peak > 0 ? ((peak - bal) / peak) * 100 : 0;
    if (dd > maxDdPct) maxDdPct = dd;
  }

  const meanR = totalR / n;
  const variance =
    n >= 2 ? trades.reduce((s, t) => s + (t.pnlR - meanR) ** 2, 0) / (n - 1) : 0;
  const stdR = Math.sqrt(variance);
  const sqn = stdR > 0 && n >= 2 ? Math.sqrt(Math.min(n, 100)) * (meanR / stdR) : 0;

  return {
    n,
    slCount,
    slRatePct: round((slCount / n) * 100, 1),
    winRatePct: round((wins / n) * 100, 1),
    expectancyR: round(meanR, 3),
    profitFactor: glR > 0 ? round(gpR / glR, 2) : gpR > 0 ? 9.99 : 0,
    totalPnlR: round(totalR, 2),
    maxDdPct: round(maxDdPct, 2),
    maxLossStreak,
    sqn: round(sqn, 2),
    avgHoldBars: round(totalHold / n, 1),
  };
}

function toMonteCarloProxy(trades: TradeObs[]): AlgoBacktestTrade[] {
  return trades.map((t, idx) => ({
    id: idx + 1,
    direction: "buy",
    trigger: "bos_pullback",
    reason: "",
    entryIndex: t.entryIndex,
    entryTimestamp: t.entryTimestamp,
    entryPrice: 0,
    stopLoss: 0,
    takeProfit1: null,
    takeProfit2: 0,
    exitIndex: t.entryIndex + t.barsHeld,
    exitTimestamp: t.exitTimestamp,
    exitPrice: 0,
    exitReason: t.isStopLoss ? "stop_loss" : "tp2_hit",
    tp1Hit: !t.isStopLoss,
    pnlR: t.pnlR,
    pnlUsd: t.pnlR * INITIAL_BALANCE * (RISK_PERCENT / 100),
    maeR: 0,
    mfeR: 0,
    barsHeld: t.barsHeld,
    session: "london",
    balanceAfter: INITIAL_BALANCE,
  }));
}

function evaluateRow(
  group: BenchmarkRow["group"],
  name: string,
  tf: string,
  splitIdx: number,
  runBase: () => TradeObs[],
  runStress: () => TradeObs[],
): BenchmarkRow {
  const baseTrades = runBase();
  const stressTrades = runStress();
  const full = computeUnifiedMetrics(baseTrades);
  const isMetrics = computeUnifiedMetrics(baseTrades.filter((t) => t.entryIndex < splitIdx));
  const oosMetrics = computeUnifiedMetrics(baseTrades.filter((t) => t.entryIndex >= splitIdx));
  const stressMetrics = computeUnifiedMetrics(stressTrades);
  const mc = runMonteCarloSimulation(
    toMonteCarloProxy(baseTrades),
    INITIAL_BALANCE,
    RISK_PERCENT,
    500,
    42,
  );

  return {
    group,
    name,
    tf,
    full,
    isExpR: isMetrics.expectancyR,
    oosN: oosMetrics.n,
    oosWrPct: oosMetrics.winRatePct,
    oosExpR: oosMetrics.expectancyR,
    oosPf: oosMetrics.profitFactor,
    mcProfitProbPct: round(mc.profitProbPct, 1),
    mcP95DdPct: round(mc.p95MaxDdPct, 2),
    stressExpR: stressMetrics.expectancyR,
    stressPf: stressMetrics.profitFactor,
    stressSlRatePct: stressMetrics.slRatePct,
  };
}

function mapPlaybookTrades(trades: BacktestTrade[]): TradeObs[] {
  return trades.map((t) => ({
    entryIndex: t.entryIndex,
    entryTimestamp: t.entryTimestamp,
    exitTimestamp: t.exitTimestamp,
    pnlR: t.pnlR,
    isStopLoss: t.exitReason === "stop_loss",
    barsHeld: t.barsHeld,
  }));
}

function mapAlgoTrades(trades: AlgoBacktestTrade[]): TradeObs[] {
  return trades.map((t) => ({
    entryIndex: t.entryIndex,
    entryTimestamp: t.entryTimestamp,
    exitTimestamp: t.exitTimestamp,
    pnlR: t.pnlR,
    isStopLoss: t.exitReason === "stop_loss",
    barsHeld: t.barsHeld,
  }));
}

function computeAtr(bars: OhlcBar[], period = 14): number[] {
  const atr = new Array<number>(bars.length).fill(0);
  let trSum = 0;
  for (let i = 1; i < bars.length; i++) {
    const b = bars[i]!;
    const prev = bars[i - 1]!;
    const tr = Math.max(
      b.high - b.low,
      Math.abs(b.high - prev.close),
      Math.abs(b.low - prev.close),
    );
    if (i <= period) {
      trSum += tr;
      if (i === period) atr[i] = trSum / period;
    } else {
      atr[i] = (atr[i - 1]! * (period - 1) + tr) / period;
    }
  }
  return atr;
}

function computeEma(bars: OhlcBar[], period: number): number[] {
  const ema = new Array<number>(bars.length).fill(0);
  if (bars.length === 0) return ema;
  const k = 2 / (period + 1);
  ema[0] = bars[0]!.close;
  for (let i = 1; i < bars.length; i++) {
    ema[i] = bars[i]!.close * k + ema[i - 1]! * (1 - k);
  }
  return ema;
}

interface QuantPos {
  dir: "buy" | "sell";
  entryIdx: number;
  entryTs: number;
  entryPx: number;
  sl: number;
  activeSl: number;
  tp1: number | null;
  tp2: number;
  rDist: number;
  tp1Hit: boolean;
  tp1Bar: number;
  lockedR: number;
}

/**
 * Shared conservative bar-by-bar position stepper for quant strategies:
 * SL/BE always checked before TP on the same bar; partial TP1 (50% + BE) optional.
 */
function stepQuantPos(
  pos: QuantPos,
  bar: OhlcBar,
  i: number,
  friction: FrictionProfile,
  maxHoldBars: number,
  trailingStopOverride?: number | null,
): { closed: TradeObs | null } {
  const halfSpread = friction.spread / 2;
  const isBuy = pos.dir === "buy";

  if (trailingStopOverride != null) {
    if (isBuy && trailingStopOverride > pos.activeSl) pos.activeSl = trailingStopOverride;
    if (!isBuy && trailingStopOverride < pos.activeSl) pos.activeSl = trailingStopOverride;
  }

  if (!pos.tp1Hit) {
    const hitSl = isBuy ? bar.low <= pos.activeSl : bar.high >= pos.activeSl;
    if (hitSl) {
      const exitPx = isBuy
        ? pos.activeSl - halfSpread - friction.slippage
        : pos.activeSl + halfSpread + friction.slippage;
      const lossR = -Math.abs(pos.entryPx - exitPx) / pos.rDist;
      return {
        closed: {
          entryIndex: pos.entryIdx,
          entryTimestamp: pos.entryTs,
          exitTimestamp: bar.timestamp,
          pnlR: round(lossR, 3),
          isStopLoss: true,
          barsHeld: i - pos.entryIdx,
        },
      };
    }

    if (pos.tp1 != null) {
      const hitTp1 = isBuy ? bar.high >= pos.tp1 : bar.low <= pos.tp1;
      if (hitTp1) {
        const tp1Exit = isBuy ? pos.tp1 - halfSpread : pos.tp1 + halfSpread;
        const r1 = (isBuy ? tp1Exit - pos.entryPx : pos.entryPx - tp1Exit) / pos.rDist;
        pos.tp1Hit = true;
        pos.tp1Bar = i;
        pos.lockedR = 0.5 * r1;
        pos.activeSl = pos.entryPx;
      }
    }

    if (!pos.tp1Hit) {
      const hitTp2 = isBuy ? bar.high >= pos.tp2 : bar.low <= pos.tp2;
      if (hitTp2) {
        const tp2Exit = isBuy ? pos.tp2 - halfSpread : pos.tp2 + halfSpread;
        const r2 = (isBuy ? tp2Exit - pos.entryPx : pos.entryPx - tp2Exit) / pos.rDist;
        return {
          closed: {
            entryIndex: pos.entryIdx,
            entryTimestamp: pos.entryTs,
            exitTimestamp: bar.timestamp,
            pnlR: round(r2, 3),
            isStopLoss: false,
            barsHeld: i - pos.entryIdx,
          },
        };
      }
    }
  } else if (i > pos.tp1Bar) {
    const hitBe = isBuy ? bar.low <= pos.activeSl : bar.high >= pos.activeSl;
    if (hitBe) {
      return {
        closed: {
          entryIndex: pos.entryIdx,
          entryTimestamp: pos.entryTs,
          exitTimestamp: bar.timestamp,
          pnlR: round(pos.lockedR, 3),
          isStopLoss: false,
          barsHeld: i - pos.entryIdx,
        },
      };
    }
    const hitTp2 = isBuy ? bar.high >= pos.tp2 : bar.low <= pos.tp2;
    if (hitTp2) {
      const tp2Exit = isBuy ? pos.tp2 - halfSpread : pos.tp2 + halfSpread;
      const r2 = (isBuy ? tp2Exit - pos.entryPx : pos.entryPx - tp2Exit) / pos.rDist;
      return {
        closed: {
          entryIndex: pos.entryIdx,
          entryTimestamp: pos.entryTs,
          exitTimestamp: bar.timestamp,
          pnlR: round(pos.lockedR + 0.5 * r2, 3),
          isStopLoss: false,
          barsHeld: i - pos.entryIdx,
        },
      };
    }
  }

  if (maxHoldBars > 0 && i - pos.entryIdx >= maxHoldBars) {
    const exitPx = isBuy ? bar.close - halfSpread : bar.close + halfSpread;
    const rawR = (isBuy ? exitPx - pos.entryPx : pos.entryPx - exitPx) / pos.rDist;
    const pnlR = pos.tp1Hit ? pos.lockedR + 0.5 * rawR : rawR;
    return {
      closed: {
        entryIndex: pos.entryIdx,
        entryTimestamp: pos.entryTs,
        exitTimestamp: bar.timestamp,
        pnlR: round(pnlR, 3),
        isStopLoss: pnlR <= -0.5,
        barsHeld: i - pos.entryIdx,
      },
    };
  }

  return { closed: null };
}

function runSessionBoxBreakout(
  bars: OhlcBar[],
  friction: FrictionProfile,
  opts: {
    boxStartHour: number;
    boxEndHour: number;
    tradeEndHour: number;
    tp1Rr: number | null;
    tp2Rr: number;
    maxHoldBars: number;
    minBoxAtr: number;
    maxBoxAtr: number;
  },
): TradeObs[] {
  const atr = computeAtr(bars, 14);
  const halfSpread = friction.spread / 2;
  const trades: TradeObs[] = [];
  let curDay = "";
  let boxHi = -Infinity;
  let boxLo = Infinity;
  let tradedToday = false;
  let pos: QuantPos | null = null;

  for (let i = 20; i < bars.length; i++) {
    const b = bars[i]!;
    const d = new Date(b.timestamp);
    const day = d.toISOString().slice(0, 10);
    const h = d.getUTCHours();

    if (day !== curDay) {
      curDay = day;
      boxHi = -Infinity;
      boxLo = Infinity;
      tradedToday = false;
    }

    if (pos) {
      const { closed } = stepQuantPos(pos, b, i, friction, opts.maxHoldBars);
      if (closed) {
        trades.push(closed);
        pos = null;
      }
      continue;
    }

    if (h >= opts.boxStartHour && h < opts.boxEndHour) {
      boxHi = Math.max(boxHi, b.high);
      boxLo = Math.min(boxLo, b.low);
      continue;
    }

    if (h >= opts.boxEndHour && h < opts.tradeEndHour && !tradedToday && boxHi > boxLo && atr[i]! > 0) {
      const boxHeight = boxHi - boxLo;
      if (boxHeight < atr[i]! * opts.minBoxAtr || boxHeight > atr[i]! * opts.maxBoxAtr) continue;

      if (b.close > boxHi) {
        const entry = b.close + halfSpread;
        const sl = Math.max(boxLo - atr[i]! * 0.2, entry - atr[i]! * 2.5);
        const rDist = entry - sl;
        if (rDist > 0) {
          pos = {
            dir: "buy",
            entryIdx: i,
            entryTs: b.timestamp,
            entryPx: entry,
            sl,
            activeSl: sl,
            tp1: opts.tp1Rr ? entry + rDist * opts.tp1Rr : null,
            tp2: entry + rDist * opts.tp2Rr,
            rDist,
            tp1Hit: false,
            tp1Bar: -1,
            lockedR: 0,
          };
          tradedToday = true;
        }
      } else if (b.close < boxLo) {
        const entry = b.close - halfSpread;
        const sl = Math.min(boxHi + atr[i]! * 0.2, entry + atr[i]! * 2.5);
        const rDist = sl - entry;
        if (rDist > 0) {
          pos = {
            dir: "sell",
            entryIdx: i,
            entryTs: b.timestamp,
            entryPx: entry,
            sl,
            activeSl: sl,
            tp1: opts.tp1Rr ? entry - rDist * opts.tp1Rr : null,
            tp2: entry - rDist * opts.tp2Rr,
            rDist,
            tp1Hit: false,
            tp1Bar: -1,
            lockedR: 0,
          };
          tradedToday = true;
        }
      }
    }
  }
  return trades;
}

function runEmaTrendPullback(
  bars: OhlcBar[],
  friction: FrictionProfile,
  opts: { tp1Rr: number | null; tp2Rr: number; slAtrMult: number },
): TradeObs[] {
  const e20 = computeEma(bars, 20);
  const e50 = computeEma(bars, 50);
  const atr = computeAtr(bars, 14);
  const halfSpread = friction.spread / 2;
  const trades: TradeObs[] = [];
  let pos: QuantPos | null = null;

  for (let i = 55; i < bars.length; i++) {
    const b = bars[i]!;
    const prev = bars[i - 1]!;
    if (pos) {
      const { closed } = stepQuantPos(pos, b, i, friction, 96);
      if (closed) {
        trades.push(closed);
        pos = null;
      }
      continue;
    }

    const h = new Date(b.timestamp).getUTCHours();
    if (h < 7 || h >= 17 || atr[i]! <= 0) continue;
    const rDist = atr[i]! * opts.slAtrMult;

    if (e20[i]! > e50[i]! && prev.low <= e20[i - 1]! && b.close > b.open && b.close > e20[i]!) {
      const entry = b.close + halfSpread;
      pos = {
        dir: "buy",
        entryIdx: i,
        entryTs: b.timestamp,
        entryPx: entry,
        sl: entry - rDist,
        activeSl: entry - rDist,
        tp1: opts.tp1Rr ? entry + rDist * opts.tp1Rr : null,
        tp2: entry + rDist * opts.tp2Rr,
        rDist,
        tp1Hit: false,
        tp1Bar: -1,
        lockedR: 0,
      };
    } else if (e20[i]! < e50[i]! && prev.high >= e20[i - 1]! && b.close < b.open && b.close < e20[i]!) {
      const entry = b.close - halfSpread;
      pos = {
        dir: "sell",
        entryIdx: i,
        entryTs: b.timestamp,
        entryPx: entry,
        sl: entry + rDist,
        activeSl: entry + rDist,
        tp1: opts.tp1Rr ? entry - rDist * opts.tp1Rr : null,
        tp2: entry - rDist * opts.tp2Rr,
        rDist,
        tp1Hit: false,
        tp1Bar: -1,
        lockedR: 0,
      };
    }
  }
  return trades;
}

function runDonchianBreakout(bars: OhlcBar[], friction: FrictionProfile): TradeObs[] {
  const atr = computeAtr(bars, 14);
  const halfSpread = friction.spread / 2;
  const trades: TradeObs[] = [];
  let pos: QuantPos | null = null;

  for (let i = 25; i < bars.length; i++) {
    const b = bars[i]!;
    let hi20 = -Infinity;
    let lo20 = Infinity;
    for (let k = i - 20; k < i; k++) {
      hi20 = Math.max(hi20, bars[k]!.high);
      lo20 = Math.min(lo20, bars[k]!.low);
    }
    let hi10 = -Infinity;
    let lo10 = Infinity;
    for (let k = i - 10; k < i; k++) {
      hi10 = Math.max(hi10, bars[k]!.high);
      lo10 = Math.min(lo10, bars[k]!.low);
    }

    if (pos) {
      const hitSl = pos.dir === "buy" ? b.low <= pos.activeSl : b.high >= pos.activeSl;
      const hitTrail = pos.dir === "buy" ? b.close < lo10 : b.close > hi10;
      if (hitSl) {
        const exitPx =
          pos.dir === "buy"
            ? pos.activeSl - halfSpread - friction.slippage
            : pos.activeSl + halfSpread + friction.slippage;
        trades.push({
          entryIndex: pos.entryIdx,
          entryTimestamp: pos.entryTs,
          exitTimestamp: b.timestamp,
          pnlR: round(-Math.abs(pos.entryPx - exitPx) / pos.rDist, 3),
          isStopLoss: true,
          barsHeld: i - pos.entryIdx,
        });
        pos = null;
      } else if (hitTrail) {
        const exitPx = pos.dir === "buy" ? b.close - halfSpread : b.close + halfSpread;
        const r = (pos.dir === "buy" ? exitPx - pos.entryPx : pos.entryPx - exitPx) / pos.rDist;
        trades.push({
          entryIndex: pos.entryIdx,
          entryTimestamp: pos.entryTs,
          exitTimestamp: b.timestamp,
          pnlR: round(r, 3),
          isStopLoss: r < 0,
          barsHeld: i - pos.entryIdx,
        });
        pos = null;
      }
      continue;
    }

    if (atr[i]! <= 0) continue;
    const rDist = atr[i]! * 2.0;
    if (b.close > hi20) {
      const entry = b.close + halfSpread;
      pos = {
        dir: "buy",
        entryIdx: i,
        entryTs: b.timestamp,
        entryPx: entry,
        sl: entry - rDist,
        activeSl: entry - rDist,
        tp1: null,
        tp2: entry + rDist * 10,
        rDist,
        tp1Hit: false,
        tp1Bar: -1,
        lockedR: 0,
      };
    } else if (b.close < lo20) {
      const entry = b.close - halfSpread;
      pos = {
        dir: "sell",
        entryIdx: i,
        entryTs: b.timestamp,
        entryPx: entry,
        sl: entry + rDist,
        activeSl: entry + rDist,
        tp1: null,
        tp2: entry - rDist * 10,
        rDist,
        tp1Hit: false,
        tp1Bar: -1,
        lockedR: 0,
      };
    }
  }
  return trades;
}

function buildAlgoSpec(params: {
  name: string;
  tf: "m5" | "m15";
  htf: "h4";
  trigger: AlgoStrategySpec["entry"]["trigger"];
  sessions: AlgoStrategySpec["filters"]["sessions"];
  slMode: AlgoStrategySpec["exit"]["slMode"];
  tpRr: number;
  beAt1R: boolean;
  discountPremiumZone?: boolean;
}): AlgoStrategySpec {
  const base = createDefaultStrategySpec("XAUUSD", params.tf, params.htf);
  return {
    ...base,
    name: params.name,
    entry: { ...base.entry, trigger: params.trigger },
    filters: {
      ...base.filters,
      htfBiasAlignment: true,
      discountPremiumZone: params.discountPremiumZone ?? false,
      sessions: params.sessions,
    },
    exit: {
      ...base.exit,
      slMode: params.slMode,
      tpRr: params.tpRr,
      tp1Rr: params.beAt1R ? 1.0 : null,
      tp1ClosePct: params.beAt1R ? 50 : 0,
      moveToBeAtTp1: params.beAt1R,
      riskPercent: RISK_PERCENT,
    },
  };
}

function padRight(s: string, len: number): string {
  return s.length >= len ? s.slice(0, len) : s + " ".repeat(len - s.length);
}
function padLeft(s: string, len: number): string {
  return s.length >= len ? s.slice(0, len) : " ".repeat(len - s.length) + s;
}

function printTable(rows: BenchmarkRow[]): void {
  const headers = [
    padRight("Nhóm", 9),
    padRight("Chiến thuật", 42),
    padRight("Khung", 7),
    padLeft("N", 4),
    padLeft("SL%", 6),
    padLeft("WR%", 6),
    padLeft("ExpR", 7),
    padLeft("PF", 5),
    padLeft("PnL(R)", 8),
    padLeft("MaxDD", 7),
    padLeft("MaxL", 5),
    padLeft("IS_E", 7),
    padLeft("OOS_E", 7),
    padLeft("OOS_PF", 7),
    padLeft("MC_Win", 7),
    padLeft("2xFric_E", 9),
  ].join(" | ");

  const sep = "-".repeat(headers.length);
  console.log("\n" + sep);
  console.log(headers);
  console.log(sep);

  for (const r of rows) {
    const line = [
      padRight(r.group, 9),
      padRight(r.name, 42),
      padRight(r.tf, 7),
      padLeft(String(r.full.n), 4),
      padLeft(r.full.slRatePct.toFixed(1) + "%", 6),
      padLeft(r.full.winRatePct.toFixed(1) + "%", 6),
      padLeft((r.full.expectancyR >= 0 ? "+" : "") + r.full.expectancyR.toFixed(3), 7),
      padLeft(r.full.profitFactor.toFixed(2), 5),
      padLeft((r.full.totalPnlR >= 0 ? "+" : "") + r.full.totalPnlR.toFixed(2), 8),
      padLeft(r.full.maxDdPct.toFixed(2) + "%", 7),
      padLeft(String(r.full.maxLossStreak), 5),
      padLeft((r.isExpR >= 0 ? "+" : "") + r.isExpR.toFixed(3), 7),
      padLeft((r.oosExpR >= 0 ? "+" : "") + r.oosExpR.toFixed(3), 7),
      padLeft(r.oosPf.toFixed(2), 7),
      padLeft(r.mcProfitProbPct.toFixed(1) + "%", 7),
      padLeft((r.stressExpR >= 0 ? "+" : "") + r.stressExpR.toFixed(3), 9),
    ].join(" | ");
    console.log(line);
  }
  console.log(sep);
}

function main() {
  const mdb = new Database("data/market-history.sqlite", { readonly: true });
  const q = (tf: string) =>
    mdb
      .query(
        "SELECT timestamp, open, high, low, close, volume FROM historical_candles WHERE symbol='XAUUSD' AND timeframe=? ORDER BY timestamp ASC",
      )
      .all(tf) as OhlcBar[];

  const m5 = q("m5");
  const m15 = q("m15");
  const h1 = q("h1");
  const h4 = q("h4");
  const h1Slice = h1.slice(-6000);

  const m5Split = Math.floor(m5.length * 0.7);
  const m15Split = Math.floor(m15.length * 0.7);
  const h1Split = Math.floor(h1Slice.length * 0.7);

  console.log("=== XAUUSD QUANTITATIVE STRATEGY BENCHMARK ===");
  console.log(
    `M5: ${m5.length} nến (${new Date(m5[0]!.timestamp).toISOString().slice(0, 10)} → ${new Date(m5[m5.length - 1]!.timestamp).toISOString().slice(0, 10)})`,
  );
  console.log(
    `M15: ${m15.length} nến (${new Date(m15[0]!.timestamp).toISOString().slice(0, 10)} → ${new Date(m15[m15.length - 1]!.timestamp).toISOString().slice(0, 10)})`,
  );
  console.log(
    `H1: ${h1Slice.length} nến (${new Date(h1Slice[0]!.timestamp).toISOString().slice(0, 10)} → ${new Date(h1Slice[h1Slice.length - 1]!.timestamp).toISOString().slice(0, 10)})`,
  );
  console.log(`Risk: ${RISK_PERCENT}%/trade | Base Friction: ${BASE_FRICTION.label} | Stress: ${STRESS_FRICTION.label}`);

  const cacheM5H4: AlgoFeatureCache = precomputeAlgoFeatures(m5, h4, "h4");
  const cacheM15H4: AlgoFeatureCache = precomputeAlgoFeatures(m15, h4, "h4");

  const rows: BenchmarkRow[] = [];

  // --- Group A: Playbook Baselines ---
  const pbCases: Array<{
    name: string;
    tfLabel: string;
    ltf: OhlcBar[];
    htf: OhlcBar[];
    tf: string;
    htfTf: string;
    model: "limit_ce" | "retest" | "confirmation";
    kz: boolean;
    split: number;
  }> = [
    { name: "Playbook Default (limit_ce, kz=off)", tfLabel: "M5→H1", ltf: m5, htf: h1, tf: "m5", htfTf: "h1", model: "limit_ce", kz: false, split: m5Split },
    { name: "Playbook Fixed (limit_ce, kz=on)", tfLabel: "M5→H4", ltf: m5, htf: h4, tf: "m5", htfTf: "h4", model: "limit_ce", kz: true, split: m5Split },
    { name: "Playbook Retest (retest, kz=on)", tfLabel: "M5→H4", ltf: m5, htf: h4, tf: "m5", htfTf: "h4", model: "retest", kz: true, split: m5Split },
    { name: "Playbook Swing (limit_ce, kz=on)", tfLabel: "M15→H4", ltf: m15, htf: h4, tf: "m15", htfTf: "h4", model: "limit_ce", kz: true, split: m15Split },
    { name: "Playbook Confirm (confirmation, kz=on)", tfLabel: "M15→H4", ltf: m15, htf: h4, tf: "m15", htfTf: "h4", model: "confirmation", kz: true, split: m15Split },
  ];

  for (const c of pbCases) {
    rows.push(
      evaluateRow(
        "Playbook",
        c.name,
        c.tfLabel,
        c.split,
        () =>
          mapPlaybookTrades(
            runPriceActionBacktest({
              symbol: "XAUUSD",
              ltfBars: c.ltf,
              htfBars: c.htf,
              timeframe: c.tf,
              htfTimeframe: c.htfTf,
              executionModel: c.model,
              requireKillzone: c.kz,
              maxTrades: 2000,
              decimals: 2,
              spreadPoints: BASE_FRICTION.spread,
              slippagePoints: BASE_FRICTION.slippage,
            }).trades,
          ),
        () =>
          mapPlaybookTrades(
            runPriceActionBacktest({
              symbol: "XAUUSD",
              ltfBars: c.ltf,
              htfBars: c.htf,
              timeframe: c.tf,
              htfTimeframe: c.htfTf,
              executionModel: c.model,
              requireKillzone: c.kz,
              maxTrades: 2000,
              decimals: 2,
              spreadPoints: STRESS_FRICTION.spread,
              slippagePoints: STRESS_FRICTION.slippage,
            }).trades,
          ),
      ),
    );
  }

  // --- Group B: Algo Lab Strategies ---
  const algoCases: Array<{
    spec: AlgoStrategySpec;
    ltf: OhlcBar[];
    cache: AlgoFeatureCache;
    split: number;
  }> = [
    {
      spec: buildAlgoSpec({ name: "BOS Pullback (LDN+NY, D/P, BE@1R, 2.5R)", tf: "m5", htf: "h4", trigger: "bos_pullback", sessions: ["london", "ny_am"], slMode: "swing", tpRr: 2.5, beAt1R: true, discountPremiumZone: true }),
      ltf: m5,
      cache: cacheM5H4,
      split: m5Split,
    },
    {
      spec: buildAlgoSpec({ name: "BOS Pullback (NY AM, D/P, no BE, 2.5R)", tf: "m5", htf: "h4", trigger: "bos_pullback", sessions: ["ny_am"], slMode: "atr", tpRr: 2.5, beAt1R: false, discountPremiumZone: true }),
      ltf: m5,
      cache: cacheM5H4,
      split: m5Split,
    },
    {
      spec: buildAlgoSpec({ name: "CHoCH Reversal (NY AM, BE@1R, 1.8R)", tf: "m5", htf: "h4", trigger: "choch_reversal", sessions: ["ny_am"], slMode: "atr", tpRr: 1.8, beAt1R: true }),
      ltf: m5,
      cache: cacheM5H4,
      split: m5Split,
    },
    {
      spec: buildAlgoSpec({ name: "FVG Retest (All, no BE, 2.5R)", tf: "m5", htf: "h4", trigger: "fvg_retest", sessions: [], slMode: "swing", tpRr: 2.5, beAt1R: false }),
      ltf: m5,
      cache: cacheM5H4,
      split: m5Split,
    },
    {
      spec: buildAlgoSpec({ name: "FVG Retest (London, no BE, 3.2R)", tf: "m15", htf: "h4", trigger: "fvg_retest", sessions: ["london"], slMode: "zone_edge", tpRr: 3.2, beAt1R: false }),
      ltf: m15,
      cache: cacheM15H4,
      split: m15Split,
    },
    {
      spec: buildAlgoSpec({ name: "Engulfing @ Structure (All, 2.5R)", tf: "m15", htf: "h4", trigger: "engulfing_at_structure", sessions: [], slMode: "swing", tpRr: 2.5, beAt1R: false }),
      ltf: m15,
      cache: cacheM15H4,
      split: m15Split,
    },
    {
      spec: buildAlgoSpec({ name: "Liquidity Sweep (London, 3.2R)", tf: "m5", htf: "h4", trigger: "liquidity_sweep_reversal", sessions: ["london"], slMode: "swing", tpRr: 3.2, beAt1R: false }),
      ltf: m5,
      cache: cacheM5H4,
      split: m5Split,
    },
    {
      spec: buildAlgoSpec({ name: "Range Breakout (NY AM, BE@1R, 3.2R)", tf: "m15", htf: "h4", trigger: "range_breakout_retest", sessions: ["ny_am"], slMode: "atr", tpRr: 3.2, beAt1R: true }),
      ltf: m15,
      cache: cacheM15H4,
      split: m15Split,
    },
  ];

  for (const a of algoCases) {
    const tfLabel = `${a.spec.timeframe.toUpperCase()}→${a.spec.htfTimeframe.toUpperCase()}`;
    rows.push(
      evaluateRow(
        "Algo Lab",
        a.spec.name,
        tfLabel,
        a.split,
        () =>
          mapAlgoTrades(
            runAlgoBacktest(a.spec, a.ltf, h4, {
              featureCache: a.cache,
              initialBalance: INITIAL_BALANCE,
              spreadPoints: BASE_FRICTION.spread,
              slippagePoints: BASE_FRICTION.slippage,
            }).trades,
          ),
        () =>
          mapAlgoTrades(
            runAlgoBacktest(a.spec, a.ltf, h4, {
              featureCache: a.cache,
              initialBalance: INITIAL_BALANCE,
              spreadPoints: STRESS_FRICTION.spread,
              slippagePoints: STRESS_FRICTION.slippage,
            }).trades,
          ),
      ),
    );
  }

  // --- Group C: Non-SMC / Quant Strategies ---
  rows.push(
    evaluateRow(
      "Quant",
      "Asian Range Breakout (00-07→07-16, 1.8R)",
      "M15",
      m15Split,
      () => runSessionBoxBreakout(m15, BASE_FRICTION, { boxStartHour: 0, boxEndHour: 7, tradeEndHour: 16, tp1Rr: null, tp2Rr: 1.8, maxHoldBars: 32, minBoxAtr: 1.0, maxBoxAtr: 8.0 }),
      () => runSessionBoxBreakout(m15, STRESS_FRICTION, { boxStartHour: 0, boxEndHour: 7, tradeEndHour: 16, tp1Rr: null, tp2Rr: 1.8, maxHoldBars: 32, minBoxAtr: 1.0, maxBoxAtr: 8.0 }),
    ),
    evaluateRow(
      "Quant",
      "Asian Breakout + BE@1R (TP2=2.2R)",
      "M15",
      m15Split,
      () => runSessionBoxBreakout(m15, BASE_FRICTION, { boxStartHour: 0, boxEndHour: 7, tradeEndHour: 16, tp1Rr: 1.0, tp2Rr: 2.2, maxHoldBars: 32, minBoxAtr: 1.0, maxBoxAtr: 8.0 }),
      () => runSessionBoxBreakout(m15, STRESS_FRICTION, { boxStartHour: 0, boxEndHour: 7, tradeEndHour: 16, tp1Rr: 1.0, tp2Rr: 2.2, maxHoldBars: 32, minBoxAtr: 1.0, maxBoxAtr: 8.0 }),
    ),
    evaluateRow(
      "Quant",
      "London Open ORB (07-08→08-15, 2.0R)",
      "M15",
      m15Split,
      () => runSessionBoxBreakout(m15, BASE_FRICTION, { boxStartHour: 7, boxEndHour: 8, tradeEndHour: 15, tp1Rr: null, tp2Rr: 2.0, maxHoldBars: 28, minBoxAtr: 0.8, maxBoxAtr: 6.0 }),
      () => runSessionBoxBreakout(m15, STRESS_FRICTION, { boxStartHour: 7, boxEndHour: 8, tradeEndHour: 15, tp1Rr: null, tp2Rr: 2.0, maxHoldBars: 28, minBoxAtr: 0.8, maxBoxAtr: 6.0 }),
    ),
    evaluateRow(
      "Quant",
      "EMA 20/50 Pullback (LDN+NY, TP=2.0R)",
      "M15",
      m15Split,
      () => runEmaTrendPullback(m15, BASE_FRICTION, { tp1Rr: null, tp2Rr: 2.0, slAtrMult: 2.0 }),
      () => runEmaTrendPullback(m15, STRESS_FRICTION, { tp1Rr: null, tp2Rr: 2.0, slAtrMult: 2.0 }),
    ),
    evaluateRow(
      "Quant",
      "EMA 20/50 Pullback + BE@1R (TP2=2.5R)",
      "M15",
      m15Split,
      () => runEmaTrendPullback(m15, BASE_FRICTION, { tp1Rr: 1.0, tp2Rr: 2.5, slAtrMult: 2.0 }),
      () => runEmaTrendPullback(m15, STRESS_FRICTION, { tp1Rr: 1.0, tp2Rr: 2.5, slAtrMult: 2.0 }),
    ),
    evaluateRow(
      "Quant",
      "Donchian (20/10) Trend Follow",
      "H1",
      h1Split,
      () => runDonchianBreakout(h1Slice, BASE_FRICTION),
      () => runDonchianBreakout(h1Slice, STRESS_FRICTION),
    ),
  );

  // Sort within rank by Expectancy (keeping Playbook default visible at top or sorting all by Expectancy)
  const sorted = [...rows].sort((a, b) => b.full.expectancyR - a.full.expectancyR);
  printTable(sorted);

  console.log("\n=== TOP 5 CHỐNG SL TỐT NHẤT (SL% <= 55%, OOS_E > 0, MC_Win >= 90%) ===");
  const lowSl = sorted.filter(
    (r) => r.full.slRatePct <= 55 && r.oosExpR > 0 && r.mcProfitProbPct >= 90,
  );
  printTable(lowSl.sort((a, b) => a.full.slRatePct - b.full.slRatePct));
}

main();
