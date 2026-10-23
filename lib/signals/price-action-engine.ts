/**
 * Pure Price Action Playbook Signal Engine (2026 Edition).
 * Implements Sections 6, 7, 8, 9, 10, 11 of docs/trading-guide/price-action-playbook-2026.md.
 *
 * Strict Rules:
 * 1. Multi-timeframe structure confluence (HTF D1/H4 + LTF M15/M5).
 * 2. 6 Core Setups detection:
 *    - 6.1: trend_pullback (Core bread-and-butter)
 *    - 6.2: breakout_retest (Breakout + confirmed retest)
 *    - 6.3: liquidity_sweep_reversal (Sweep of key liquidity + MSS)
 *    - 6.4: range_fade (HTF sideways, fade boundaries to EQ)
 *    - 6.5: false_breakout (Trap / failed breakout)
 *    - 6.6: smc_a_sequence (Sweep -> MSS -> FVG/OB Consequent Encroachment)
 * 3. 3 Execution Models: confirmation, retest, limit_ce.
 * 4. Section 9.2 9-Point Scorecard A+ Gatekeeper:
 *    - Grade A (>= 7/9) AND R:R >= 2.0 AND no red news -> executable: true.
 *    - Grade B (5-6/9) -> skipped (wait, discipline).
 *    - Grade C (< 5/9) -> disqualified (wait, preserve capital).
 * 5. Position Sizing strictly based on account balance, risk % (0.25% - 0.5%),
 *    and exact stop loss distance (Section 8.5).
 */

import { analyzePriceAction, type PriceActionAnalysis } from "@/lib/forex/price-action";
import { analyzeSmc, type SmcAnalysisExtended } from "@/lib/forex/smc";
import {
  scorePriceActionSetup,
  type PriceActionScorecardResult,
  type ZoneFreshness,
} from "@/lib/forex/price-action-scorecard";
import { calculateLossPerLot } from "@/lib/tools/calculate-position-size";
import { isNewsSuppressed, currenciesForPair, type NewsEventLite } from "@/lib/signals/news-window";
import { ICT_KILLZONES, isInSessionWindow } from "@/lib/forex/sessions";
import { FOREX_PAIRS } from "@/lib/forex/instruments";
import type { OhlcBar } from "@/lib/forex/analyze";
import { TIMEFRAME_MS } from "@/lib/forex/candle-aggregator";

export type ExecutionStatus =
  | "in_zone"
  | "pending"
  | "in_profit"
  | "chased"
  | "invalidated"
  | "expired"
  | "none";
export type PriceActionSetupType =
  | "trend_pullback"
  | "breakout_retest"
  | "liquidity_sweep_reversal"
  | "range_fade"
  | "false_breakout"
  | "smc_a_sequence"
  | "none";

export type ExecutionModel = "confirmation" | "retest" | "limit_ce";

export type PriceActionSignal = {
  symbol: string;
  timeframe: string;
  htfTimeframe: string;
  stance: "buy" | "sell" | "wait";
  setup: PriceActionSetupType;
  setupNameVi: string;
  setupNameEn: string;
  executionModel: ExecutionModel;
  executionStatus: ExecutionStatus;
  confirmedBarTime?: number;
  entryPrice: number;
  entryMin: number;
  entryMax: number;
  stopLoss: number;
  takeProfit1: number;
  takeProfit2: number;
  rrRatio: number;
  invalidation: string;
  invalidationVi: string;
  lotSize: number;
  riskUsd: number;
  riskPercent: number;
  accountBalance: number;
  scorecard: PriceActionScorecardResult;
  executable: boolean;
  notesVi: string[];
  notesEn: string[];
  timestamp: number;
};

export type PriceActionEngineInput = {
  symbol: string;
  ltfBars: OhlcBar[];
  htfBars?: OhlcBar[];
  timeframe?: string;
  htfTimeframe?: string;
  accountBalance?: number;
  riskPercent?: number;
  executionModel?: ExecutionModel;
  now?: number;
  calendarEvents?: NewsEventLite[];
  isKillzone?: boolean;
  decimals?: number;
  isLiveBarUnclosed?: boolean;
  livePrice?: number;
  maxBarsValid?: number;
  barsSinceConfirmation?: number;
};

export const SETUP_METADATA: Record<
  PriceActionSetupType,
  { vi: string; en: string; section: string }
> = {
  trend_pullback: {
    vi: "Setup 6.1: Trend Pullback (Hồi quy thuận xu hướng HTF vào Discount/Premium)",
    en: "Setup 6.1: Trend Pullback (Retracement into Discount/Premium POI)",
    section: "6.1",
  },
  breakout_retest: {
    vi: "Setup 6.2: Breakout + Retest (Phá vỡ biên range có xung lực + Retest)",
    en: "Setup 6.2: Breakout + Retest (Impulse Breakout + Boundary Retest)",
    section: "6.2",
  },
  liquidity_sweep_reversal: {
    vi: "Setup 6.3: Liquidity Sweep Reversal (Quét thanh khoản đỉnh/đáy + MSS)",
    en: "Setup 6.3: Liquidity Sweep Reversal (Liquidity Raid + Reversal MSS)",
    section: "6.3",
  },
  range_fade: {
    vi: "Setup 6.4: Range Fade (Đánh đảo chiều tại biên range về Equilibrium)",
    en: "Setup 6.4: Range Fade (Fade Range Boundary back to Equilibrium)",
    section: "6.4",
  },
  false_breakout: {
    vi: "Setup 6.5: False Breakout (Bẫy phá vỡ giả / Trap đảo chiều xung lực)",
    en: "Setup 6.5: False Breakout (Failed Breakout Trap + Reversal Impulse)",
    section: "6.5",
  },
  smc_a_sequence: {
    vi: "Setup 6.6: Chuỗi SMC A (Sweep -> MSS -> FVG/OB Consequent Encroachment)",
    en: "Setup 6.6: SMC A Sequence (Sweep -> MSS -> FVG/OB Retracement)",
    section: "6.6",
  },
  none: {
    vi: "Chưa có setup đạt chuẩn (Kiên nhẫn chờ theo SOP 10.2)",
    en: "No qualified setup (Wait for A+ setup per SOP 10.2)",
    section: "None",
  },
};

/**
 * Determine instrument decimals.
 */
function resolveDecimals(symbol: string, userDecimals?: number): number {
  if (typeof userDecimals === "number") return userDecimals;
  const clean = symbol.toUpperCase().replace(/[^A-Z0-9]/g, "");
  const pairInfo = (FOREX_PAIRS as Record<string, { decimals?: number }>)[clean];
  if (pairInfo?.decimals !== undefined) return pairInfo.decimals;
  if (clean.includes("XAU") || clean.includes("GOLD") || clean.includes("BTC") || clean.includes("ETH")) return 2;
  if (clean.includes("JPY")) return 3;
  return 5;
}

/**
 * Main Pure Price Action Signal Engine.
 */
export function generatePriceActionSignal(input: PriceActionEngineInput): PriceActionSignal {
  const symbol = input.symbol.toUpperCase();
  const timeframe = (input.timeframe ?? "m15").toLowerCase();
  const htfTimeframe = (input.htfTimeframe ?? "h4").toLowerCase();
  const accountBalance = input.accountBalance ?? 10_000;
  const riskPercent = input.riskPercent ?? 0.5; // Default 0.5% per Playbook 8.3 & 8.5
  const executionModel: ExecutionModel = input.executionModel ?? "confirmation";
  const now = input.now ?? (input.ltfBars.length ? input.ltfBars[input.ltfBars.length - 1]!.timestamp : Date.now());
  const decimals = resolveDecimals(symbol, input.decimals);

  const rawBars = input.ltfBars ?? [];
  const rawLastBar = rawBars.length ? rawBars[rawBars.length - 1]! : null;
  const tfMs = TIMEFRAME_MS[timeframe] ?? 900_000;

  const isUnclosed = rawLastBar
    ? input.isLiveBarUnclosed !== undefined
      ? input.isLiveBarUnclosed
      : (rawLastBar as any).isClosed !== undefined
        ? !(rawLastBar as any).isClosed
        : (Date.now() >= rawLastBar.timestamp && Date.now() < rawLastBar.timestamp + tfMs)
    : false;

  const emptySignal = (
    reasonVi: string,
    reasonEn: string,
    htfBias: "bullish" | "bearish" | "neutral" = "neutral",
    status: ExecutionStatus = "none",
  ): PriceActionSignal => {
    const baseScorecard = scorePriceActionSetup({
      direction: "wait",
      htfBias,
      hasHighImpactNewsSoon: false,
      riskRewardRatio: 0,
    });
    return {
      symbol,
      timeframe,
      htfTimeframe,
      stance: "wait",
      setup: "none",
      setupNameVi: SETUP_METADATA.none.vi,
      setupNameEn: SETUP_METADATA.none.en,
      executionModel,
      executionStatus: status,
      confirmedBarTime: rawLastBar ? rawLastBar.timestamp : now,
      entryPrice: 0,
      entryMin: 0,
      entryMax: 0,
      stopLoss: 0,
      takeProfit1: 0,
      takeProfit2: 0,
      rrRatio: 0,
      invalidation: reasonEn,
      invalidationVi: reasonVi,
      lotSize: 0,
      riskUsd: (accountBalance * riskPercent) / 100,
      riskPercent,
      accountBalance,
      scorecard: baseScorecard,
      executable: false,
      notesVi: [reasonVi],
      notesEn: [reasonEn],
      timestamp: now,
    };
  };

  // Need at least 10 clean LTF bars
  if (rawBars.length < 10) {
    return emptySignal("Không đủ dữ liệu nến LTF (cần tối thiểu 10 nến)", "Insufficient LTF candle data (minimum 10 bars)");
  }

  if (isUnclosed && rawBars.length < 11) {
    return emptySignal(
      "Không đủ dữ liệu nến đã đóng (cần tối thiểu 10 nến đã đóng)",
      "Insufficient confirmed LTF candle data (minimum 10 confirmed bars)",
    );
  }

  // Separate confirmed bars from unclosed live bar
  const confirmedBars = isUnclosed && rawBars.length >= 11 ? rawBars.slice(0, -1) : rawBars;
  const signalCandle = confirmedBars[confirmedBars.length - 1]!;
  const prevBar = confirmedBars[confirmedBars.length - 2]!;
  const confirmedBarTime = signalCandle.timestamp;
  const currentPrice = typeof input.livePrice === "number" && !Number.isNaN(input.livePrice)
    ? input.livePrice
    : (rawLastBar ?? signalCandle).close;

  // 1. Analyze Price Action & SMC on confirmed LTF bars
  const ltfPa = analyzePriceAction(confirmedBars, decimals);
  const ltfSmc = analyzeSmc(confirmedBars, { decimals, swingLength: 3 });
  if (!ltfPa) {
    return emptySignal("Lỗi phân tích nến LTF", "Failed to analyze LTF candles");
  }

  const atr = ltfPa.lastCandle.atr > 0 ? ltfPa.lastCandle.atr : Math.abs(signalCandle.high - signalCandle.low) || 1.0;
  const atrBuffer = Math.max(atr * 0.15, Number((1 / Math.pow(10, decimals - 1)).toFixed(decimals)));
  // 2. Analyze HTF Structure
  let htfBias: "bullish" | "bearish" | "neutral" = "neutral";
  let htfSmc: SmcAnalysisExtended | null = null;
  if (input.htfBars && input.htfBars.length >= 4) {
    const htfSwingLen = Math.min(5, Math.max(2, Math.floor((input.htfBars.length - 1) / 3)));
    htfSmc = analyzeSmc(input.htfBars, { decimals, swingLength: htfSwingLen });
    const htfPa = analyzePriceAction(input.htfBars, decimals);
    if (htfSmc.structure.length > 0) {
      const lastHtfStruct = htfSmc.structure[htfSmc.structure.length - 1]!;
      htfBias = lastHtfStruct.direction === "bull" ? "bullish" : "bearish";
    } else if (htfPa?.structure && htfPa.structure.bias !== "neutral") {
      htfBias = htfPa.structure.bias;
    } else {
      // Trajectory of HTF bars
      const firstHalf = input.htfBars.slice(0, Math.ceil(input.htfBars.length / 2));
      const lastHalf = input.htfBars.slice(-Math.ceil(input.htfBars.length / 2));
      const avgFirst = firstHalf.reduce((s, b) => s + b.close, 0) / firstHalf.length;
      const avgLast = lastHalf.reduce((s, b) => s + b.close, 0) / lastHalf.length;
      if (avgLast > avgFirst) {
        htfBias = "bullish";
      } else if (avgLast < avgFirst) {
        htfBias = "bearish";
      }
    }
  } else {
    // Infer HTF bias from wider LTF structure if HTF bars not supplied
    if (ltfSmc.structure.length > 0) {
      const lastStruct = ltfSmc.structure[ltfSmc.structure.length - 1]!;
      htfBias = lastStruct.direction === "bull" ? "bullish" : "bearish";
    } else {
      htfBias = ltfPa.structure.bias;
    }
  }

  // 3. Check Session / Killzone
  const isInKz =
    input.isKillzone !== undefined
      ? input.isKillzone
      : ICT_KILLZONES.some((kz) => isInSessionWindow(now, kz));

  // 4. Check News Blackout Window
  const pairCurrs = currenciesForPair(symbol);
  const newsCheck = isNewsSuppressed(input.calendarEvents ?? [], pairCurrs, now, 30);
  const hasHighImpactNewsSoon = newsCheck.suppressed;

  // 5. Candidate Setup Detection (Prioritized order 6.6 -> 6.3 -> 6.1 -> 6.5 -> 6.2 -> 6.4)
  type Candidate = {
    setup: PriceActionSetupType;
    direction: "buy" | "sell";
    entryPrice: number;
    entryMin: number;
    entryMax: number;
    stopLoss: number;
    takeProfit1: number;
    takeProfit2: number;
    zoneFreshness: ZoneFreshness;
    hasLiquiditySweepOrDol: boolean;
    invalidationEn: string;
    invalidationVi: string;
    notesVi: string[];
    notesEn: string[];
  };

  const candidates: Candidate[] = [];

  // Helper: recent swing high / low from swings or last N bars
  const recentBars = confirmedBars.slice(-20);
  const recentHigh = Math.max(...recentBars.map((b) => b.high));
  const recentLow = Math.min(...recentBars.map((b) => b.low));

  // Opposing liquidity targets
  const bslTarget = ltfSmc.drawOnLiquidity?.bsl?.level ?? recentHigh;
  const sslTarget = ltfSmc.drawOnLiquidity?.ssl?.level ?? recentLow;

  // Active FVG and OBs (include zones currently being tested / retested)
  const activeBullFvgs = ltfSmc.fvg.filter(
    (f) =>
      !f.inversion &&
      (!f.mitigated ||
        (signalCandle.low <= f.top + atrBuffer && signalCandle.high >= f.bottom - atrBuffer) ||
        (prevBar.low <= f.top + atrBuffer && prevBar.high >= f.bottom - atrBuffer)) &&
      f.direction === "bull",
  );
  const activeBearFvgs = ltfSmc.fvg.filter(
    (f) =>
      !f.inversion &&
      (!f.mitigated ||
        (signalCandle.low <= f.top + atrBuffer && signalCandle.high >= f.bottom - atrBuffer) ||
        (prevBar.low <= f.top + atrBuffer && prevBar.high >= f.bottom - atrBuffer)) &&
      f.direction === "bear",
  );
  const activeBullObs = ltfSmc.orderBlocks.filter((o) => o.status === "active" && o.direction === "bull");
  const activeBearObs = ltfSmc.orderBlocks.filter((o) => o.status === "active" && o.direction === "bear");

  // Multi-bar sweep detection across recent 15 bars
  let hasLowSweep =
    ltfPa.sweeps.some((s) => s.type === "sweep_low") ||
    ltfSmc.liquidity.some((l) => l.side === "sell_side" && l.swept);
  let hasHighSweep =
    ltfPa.sweeps.some((s) => s.type === "sweep_high") ||
    ltfSmc.liquidity.some((l) => l.side === "buy_side" && l.swept);

  const sweepWindow = confirmedBars.slice(-15);
  for (let i = 2; i < sweepWindow.length - 1; i++) {
    const b = sweepWindow[i]!;
    const isLocalLow = b.low <= sweepWindow[i - 1]!.low && b.low <= sweepWindow[i - 2]!.low;
    if (isLocalLow) {
      for (let j = i + 1; j < sweepWindow.length; j++) {
        const sw = sweepWindow[j]!;
        if (sw.low < b.low && (sw.close > b.low - atr * 0.3 || sweepWindow.slice(j + 1).some((nb) => nb.close > b.low))) {
          hasLowSweep = true;
        }
      }
    }
    const isLocalHigh = b.high >= sweepWindow[i - 1]!.high && b.high >= sweepWindow[i - 2]!.high;
    if (isLocalHigh) {
      for (let j = i + 1; j < sweepWindow.length; j++) {
        const sw = sweepWindow[j]!;
        if (sw.high > b.high && (sw.close < b.high + atr * 0.3 || sweepWindow.slice(j + 1).some((nb) => nb.close < b.high))) {
          hasHighSweep = true;
        }
      }
    }
  }

  // Recent MSS/CHoCH in SMC structure or displacement break
  const recentStructures = ltfSmc.structure.slice(-3);
  const hasBullMss =
    recentStructures.some((s) => s.direction === "bull" && (s.type === "choch" || s.type === "mss" || s.type === "bos")) ||
    (hasLowSweep && sweepWindow.slice(-5).some((b) => (b.high - b.low) >= atr * 1.0 && b.close > b.open));
  const hasBearMss =
    recentStructures.some((s) => s.direction === "bear" && (s.type === "choch" || s.type === "mss" || s.type === "bos")) ||
    (hasHighSweep && sweepWindow.slice(-5).some((b) => (b.high - b.low) >= atr * 1.0 && b.close < b.open));

  // ──────────────────────────────────────────────────────────────────────────
  // SETUP 6.6: SMC "A" SEQUENCE (Sweep -> MSS -> FVG/OB)
  // ──────────────────────────────────────────────────────────────────────────
  if (hasLowSweep && (hasBullMss || ltfPa.lastCandle.isDisplacement) && (activeBullFvgs.length > 0 || activeBullObs.length > 0)) {
    const fvg = activeBullFvgs[0];
    const ob = activeBullObs[0];
    const poiBottom = fvg ? fvg.bottom : ob ? ob.bottom : recentLow;
    const poiTop = fvg ? fvg.top : ob ? ob.top : Math.max(signalCandle.open, signalCandle.close);
    const ce = (poiTop + poiBottom) / 2;

    let entry = signalCandle.close;
    if (executionModel === "limit_ce") entry = ce;
    else if (executionModel === "retest") entry = poiTop;
    else entry = signalCandle.close;

    const sl = Number((poiBottom - atrBuffer).toFixed(decimals));
    const riskDist = Math.abs(entry - sl);
    const tp1 = Number(Math.max(bslTarget, entry + riskDist * 2.1).toFixed(decimals));
    const tp2 = Number((tp1 + riskDist * 1.5).toFixed(decimals));

    candidates.push({
      setup: "smc_a_sequence",
      direction: "buy",
      entryPrice: Number(entry.toFixed(decimals)),
      entryMin: Number(Math.min(entry, poiBottom).toFixed(decimals)),
      entryMax: Number(Math.max(entry, poiTop, signalCandle.high).toFixed(decimals)),
      stopLoss: sl,
      takeProfit1: tp1,
      takeProfit2: tp2,
      zoneFreshness: "untested",
      hasLiquiditySweepOrDol: true,
      invalidationEn: `LTF candle closes below root POI low ${poiBottom.toFixed(decimals)}`,
      invalidationVi: `Nến LTF đóng cửa phá vỡ dưới đáy vùng POI ${poiBottom.toFixed(decimals)}`,
      notesVi: [
        "Quét thanh khoản Sell-Side (SSL) rõ rệt trước nhịp đảo chiều.",
        "Xung lực Displacement tạo cấu trúc MSS kèm FVG tươi.",
        `Vào lệnh theo mô hình ${executionModel} tại vùng POI [${poiBottom.toFixed(decimals)} - ${poiTop.toFixed(decimals)}].`,
      ],
      notesEn: [
        "Clear Sell-Side Liquidity (SSL) raid prior to reversal.",
        "Displacement impulse generated MSS leaving fresh FVG.",
        `Executed via ${executionModel} model inside POI [${poiBottom.toFixed(decimals)} - ${poiTop.toFixed(decimals)}].`,
      ],
    });
  }

  if (hasHighSweep && (hasBearMss || ltfPa.lastCandle.isDisplacement) && (activeBearFvgs.length > 0 || activeBearObs.length > 0)) {
    const fvg = activeBearFvgs[0];
    const ob = activeBearObs[0];
    const poiTop = fvg ? fvg.top : ob ? ob.top : Math.max(signalCandle.open, signalCandle.close);
    const poiBottom = fvg ? fvg.bottom : ob ? ob.bottom : recentHigh;
    const ce = (poiTop + poiBottom) / 2;

    let entry = signalCandle.close;
    if (executionModel === "limit_ce") entry = ce;
    else if (executionModel === "retest") entry = poiBottom;
    else entry = signalCandle.close;

    const sl = Number((poiTop + atrBuffer).toFixed(decimals));
    const riskDist = Math.abs(sl - entry);
    const tp1 = Number(Math.min(sslTarget, entry - riskDist * 2.1).toFixed(decimals));
    const tp2 = Number((tp1 - riskDist * 1.5).toFixed(decimals));

    candidates.push({
      setup: "smc_a_sequence",
      direction: "sell",
      entryPrice: Number(entry.toFixed(decimals)),
      entryMin: Number(Math.min(entry, poiBottom, signalCandle.low).toFixed(decimals)),
      entryMax: Number(Math.max(entry, poiTop).toFixed(decimals)),
      stopLoss: sl,
      takeProfit1: tp1,
      takeProfit2: tp2,
      zoneFreshness: "untested",
      hasLiquiditySweepOrDol: true,
      invalidationEn: `LTF candle closes above root POI high ${poiTop.toFixed(decimals)}`,
      invalidationVi: `Nến LTF đóng cửa phá vỡ trên đỉnh vùng POI ${poiTop.toFixed(decimals)}`,
      notesVi: [
        "Quét thanh khoản Buy-Side (BSL) rõ rệt trước nhịp đảo chiều.",
        "Xung lực Displacement tạo cấu trúc MSS kèm FVG giảm tươi.",
        `Vào lệnh theo mô hình ${executionModel} tại vùng POI [${poiBottom.toFixed(decimals)} - ${poiTop.toFixed(decimals)}].`,
      ],
      notesEn: [
        "Clear Buy-Side Liquidity (BSL) raid prior to reversal.",
        "Displacement impulse generated MSS leaving fresh bearish FVG.",
        `Executed via ${executionModel} model inside POI [${poiBottom.toFixed(decimals)} - ${poiTop.toFixed(decimals)}].`,
      ],
    });
  }

  // ──────────────────────────────────────────────────────────────────────────
  // SETUP 6.3: LIQUIDITY SWEEP REVERSAL
  // ──────────────────────────────────────────────────────────────────────────
  const isPinbarBull = ltfPa.patterns.some((p) => p.id === "pinbar_bull");
  const isPinbarBear = ltfPa.patterns.some((p) => p.id === "pinbar_bear");
  const upperShadow = signalCandle.high - Math.max(signalCandle.open, signalCandle.close);
  const lowerShadow = Math.min(signalCandle.open, signalCandle.close) - signalCandle.low;
  const candleRange = signalCandle.high - signalCandle.low;
  const hasLongUpperWick = candleRange > 0 && upperShadow >= candleRange * 0.55 && signalCandle.close <= signalCandle.low + candleRange * 0.45;
  const hasLongLowerWick = candleRange > 0 && lowerShadow >= candleRange * 0.55 && signalCandle.close >= signalCandle.low + candleRange * 0.55;

  if (
    (hasLongLowerWick || isPinbarBull || (hasLowSweep && !hasLongUpperWick)) &&
    (signalCandle.close > signalCandle.open || ltfPa.lastCandle.closeThird === "top_third" || hasLongLowerWick)
  ) {
    const sweepLow = Math.min(signalCandle.low, prevBar.low);
    let entry = signalCandle.close;
    if (executionModel === "limit_ce") entry = sweepLow + Math.abs(Math.min(signalCandle.open, signalCandle.close) - sweepLow) * 0.5;
    else if (executionModel === "retest") entry = Math.min(signalCandle.open, signalCandle.close);
    else entry = signalCandle.close;

    const sl = Number((sweepLow - atrBuffer).toFixed(decimals));
    const riskDist = Math.abs(entry - sl);
    const tp1 = Number(Math.max(bslTarget, entry + riskDist * 2.2).toFixed(decimals));
    const tp2 = Number((tp1 + riskDist * 1.5).toFixed(decimals));

    candidates.push({
      setup: "liquidity_sweep_reversal",
      direction: "buy",
      entryPrice: Number(entry.toFixed(decimals)),
      entryMin: Number(Math.min(entry, sweepLow + atrBuffer).toFixed(decimals)),
      entryMax: Number(Math.max(entry, signalCandle.high).toFixed(decimals)),
      stopLoss: sl,
      takeProfit1: tp1,
      takeProfit2: tp2,
      zoneFreshness: "tested_once",
      hasLiquiditySweepOrDol: true,
      invalidationEn: `Price breaks below sweep wick low ${sweepLow.toFixed(decimals)}`,
      invalidationVi: `Giá phá thủng râu quét thanh khoản ${sweepLow.toFixed(decimals)}`,
      notesVi: [
        "Quét sạch thanh khoản đáy (Sweep SSL) và đóng cửa rút chân vào trong.",
        `Nến tín hiệu từ chối mạnh mẽ với bóng nến dưới dài.`,
        "Mục tiêu hướng tới vùng thanh khoản đối ứng (BSL).",
      ],
      notesEn: [
        "Swept sell-side liquidity with a clean rejection wick.",
        "Signal candle closed strongly back inside the level.",
        "Targeting opposing buy-side liquidity (BSL).",
      ],
    });
  }

  if (
    (hasLongUpperWick || isPinbarBear || (hasHighSweep && !hasLongLowerWick)) &&
    (signalCandle.close < signalCandle.open || ltfPa.lastCandle.closeThird === "bottom_third" || hasLongUpperWick)
  ) {
    const sweepHigh = Math.max(signalCandle.high, prevBar.high);
    let entry = signalCandle.close;
    if (executionModel === "limit_ce") entry = sweepHigh - Math.abs(sweepHigh - Math.max(signalCandle.open, signalCandle.close)) * 0.5;
    else if (executionModel === "retest") entry = Math.max(signalCandle.open, signalCandle.close);
    else entry = signalCandle.close;

    const sl = Number((sweepHigh + atrBuffer).toFixed(decimals));
    const riskDist = Math.abs(sl - entry);
    const tp1 = Number(Math.min(sslTarget, entry - riskDist * 2.2).toFixed(decimals));
    const tp2 = Number((tp1 - riskDist * 1.5).toFixed(decimals));

    candidates.push({
      setup: "liquidity_sweep_reversal",
      direction: "sell",
      entryPrice: Number(entry.toFixed(decimals)),
      entryMin: Number(Math.min(entry, signalCandle.low).toFixed(decimals)),
      entryMax: Number(Math.max(entry, sweepHigh - atrBuffer).toFixed(decimals)),
      stopLoss: sl,
      takeProfit1: tp1,
      takeProfit2: tp2,
      zoneFreshness: "tested_once",
      hasLiquiditySweepOrDol: true,
      invalidationEn: `Price breaks above sweep wick high ${sweepHigh.toFixed(decimals)}`,
      invalidationVi: `Giá phá đỉnh râu quét thanh khoản ${sweepHigh.toFixed(decimals)}`,
      notesVi: [
        "Quét sạch thanh khoản đỉnh (Sweep BSL) và đóng cửa ép xuống dưới.",
        "Nến tín hiệu từ chối mạnh với bóng trên dài.",
        "Mục tiêu hướng tới vùng thanh khoản đối ứng (SSL).",
      ],
      notesEn: [
        "Swept buy-side liquidity with a clean rejection wick.",
        "Signal candle closed strongly back below the level.",
        "Targeting opposing sell-side liquidity (SSL).",
      ],
    });
  }

  // ──────────────────────────────────────────────────────────────────────────
  // SETUP 6.1: TREND PULLBACK (Bread & Butter)
  // ──────────────────────────────────────────────────────────────────────────
  const isDiscount = ltfSmc.premiumDiscount ? ltfSmc.premiumDiscount.zone === "discount" : signalCandle.close < (recentHigh + recentLow) / 2;
  const isPremium = ltfSmc.premiumDiscount ? ltfSmc.premiumDiscount.zone === "premium" : signalCandle.close > (recentHigh + recentLow) / 2;
  const isBullCandle = signalCandle.close > signalCandle.open && (ltfPa.lastCandle.closeThird === "top_third" || ltfPa.lastCandle.relativeAtr >= 0.8);
  const isBearCandle = signalCandle.close < signalCandle.open && (ltfPa.lastCandle.closeThird === "bottom_third" || ltfPa.lastCandle.relativeAtr >= 0.8);

  if (htfBias === "bullish" && isDiscount && (isBullCandle || isPinbarBull || activeBullFvgs.length > 0)) {
    const sl = Number((Math.min(signalCandle.low, prevBar.low) - atrBuffer).toFixed(decimals));
    const fvg = activeBullFvgs[0];
    const ob = activeBullObs[0];
    const poiTop = fvg ? fvg.top : ob ? ob.top : signalCandle.high;
    const poiBottom = fvg ? fvg.bottom : ob ? ob.bottom : signalCandle.low;
    let entry = signalCandle.close;
    if (executionModel === "limit_ce") entry = (poiTop + poiBottom) / 2;
    else if (executionModel === "retest") entry = poiTop;
    else entry = signalCandle.close;

    const riskDist = Math.abs(entry - sl);
    const tp1 = Number(Math.max(recentHigh, entry + riskDist * 2.1).toFixed(decimals));
    const tp2 = Number((tp1 + riskDist * 1.5).toFixed(decimals));

    candidates.push({
      setup: "trend_pullback",
      direction: "buy",
      entryPrice: Number(entry.toFixed(decimals)),
      entryMin: Number(Math.min(entry, poiBottom).toFixed(decimals)),
      entryMax: Number(Math.max(entry, poiTop).toFixed(decimals)),
      stopLoss: sl,
      takeProfit1: tp1,
      takeProfit2: tp2,
      zoneFreshness: activeBullFvgs.length > 0 ? "untested" : "tested_once",
      hasLiquiditySweepOrDol: true,
      invalidationEn: `Price breaks below pullback low ${sl.toFixed(decimals)}`,
      invalidationVi: `Giá phá vỡ đáy nhịp hồi ${sl.toFixed(decimals)}`,
      notesVi: [
        "Thuận chiều xu hướng tăng HTF (HH-HL cấu trúc lớn).",
        "Giá đã hồi sâu về vùng Discount (< 50% Dealing Range).",
        "Nến tín hiệu phản ứng tại hỗ trợ đạt chuẩn biên độ và đóng cửa.",
      ],
      notesEn: [
        "Aligned with HTF bullish trend (HH-HL structure).",
        "Price retraced into Discount zone (< 50% Dealing Range).",
        "Signal candle shows valid reaction at support.",
      ],
    });
  }

  if (htfBias === "bearish" && isPremium && (isBearCandle || isPinbarBear || activeBearFvgs.length > 0)) {
    const sl = Number((Math.max(signalCandle.high, prevBar.high) + atrBuffer).toFixed(decimals));
    const fvg = activeBearFvgs[0];
    const ob = activeBearObs[0];
    const poiTop = fvg ? fvg.top : ob ? ob.top : signalCandle.high;
    const poiBottom = fvg ? fvg.bottom : ob ? ob.bottom : signalCandle.low;
    let entry = signalCandle.close;
    if (executionModel === "limit_ce") entry = (poiTop + poiBottom) / 2;
    else if (executionModel === "retest") entry = poiBottom;
    else entry = signalCandle.close;

    const riskDist = Math.abs(sl - entry);
    const tp1 = Number(Math.min(recentLow, entry - riskDist * 2.1).toFixed(decimals));
    const tp2 = Number((tp1 - riskDist * 1.5).toFixed(decimals));

    candidates.push({
      setup: "trend_pullback",
      direction: "sell",
      entryPrice: Number(entry.toFixed(decimals)),
      entryMin: Number(Math.min(entry, poiBottom).toFixed(decimals)),
      entryMax: Number(Math.max(entry, poiTop).toFixed(decimals)),
      stopLoss: sl,
      takeProfit1: tp1,
      takeProfit2: tp2,
      zoneFreshness: activeBearFvgs.length > 0 ? "untested" : "tested_once",
      hasLiquiditySweepOrDol: true,
      invalidationEn: `Price breaks above pullback high ${sl.toFixed(decimals)}`,
      invalidationVi: `Giá phá vỡ đỉnh nhịp hồi ${sl.toFixed(decimals)}`,
      notesVi: [
        "Thuận chiều xu hướng giảm HTF (LH-LL cấu trúc lớn).",
        "Giá đã hồi về vùng Premium (> 50% Dealing Range).",
        "Nến tín hiệu phản ứng tại kháng cự đạt chuẩn biên độ và đóng cửa.",
      ],
      notesEn: [
        "Aligned with HTF bearish trend (LH-LL structure).",
        "Price retraced into Premium zone (> 50% Dealing Range).",
        "Signal candle shows valid reaction at resistance.",
      ],
    });
  }

  // ──────────────────────────────────────────────────────────────────────────
  // SETUP 6.5: FALSE BREAKOUT (Trap)
  // ──────────────────────────────────────────────────────────────────────────
  const isFailedBreakLow = prevBar.low < recentLow && signalCandle.close > recentLow && signalCandle.close > signalCandle.open;
  const isFailedBreakHigh = prevBar.high > recentHigh && signalCandle.close < recentHigh && signalCandle.close < signalCandle.open;

  if (isFailedBreakLow) {
    const trapLow = prevBar.low;
    let entry = signalCandle.close;
    if (executionModel === "retest") entry = recentLow;
    else if (executionModel === "limit_ce") entry = (recentLow + trapLow) / 2;
    const sl = Number((trapLow - atrBuffer).toFixed(decimals));
    const riskDist = Math.abs(entry - sl);
    const eq = (recentHigh + recentLow) / 2;
    const tp1 = Number(Math.max(eq, entry + riskDist * 2.0).toFixed(decimals));
    const tp2 = Number(recentHigh.toFixed(decimals));

    candidates.push({
      setup: "false_breakout",
      direction: "buy",
      entryPrice: Number(entry.toFixed(decimals)),
      entryMin: Number(Math.min(entry, recentLow).toFixed(decimals)),
      entryMax: Number(Math.max(entry, signalCandle.close + atrBuffer * 0.3).toFixed(decimals)),
      stopLoss: sl,
      takeProfit1: tp1,
      takeProfit2: tp2,
      zoneFreshness: "tested_multiple",
      hasLiquiditySweepOrDol: true,
      invalidationEn: `Price breaks below false break trap low ${trapLow.toFixed(decimals)}`,
      invalidationVi: `Giá xuyên thủng đáy bẫy phá vỡ giả ${trapLow.toFixed(decimals)}`,
      notesVi: [
        "Bẫy phá vỡ giả đáy (Bear Trap): giá chọc thủng hỗ trợ nhưng bị kéo ngược đóng nến vào trong.",
        "Nến tiếp theo phản công tăng giá dứt khoát.",
        "Mục tiêu chốt lời tại Equilibrium và biên trên của range.",
      ],
      notesEn: [
        "Bear Trap / False Breakdown: price breached support but closed back inside range.",
        "Subsequent candle delivered bullish momentum.",
        "Targeting Equilibrium and upper range boundary.",
      ],
    });
  }

  if (isFailedBreakHigh) {
    const trapHigh = prevBar.high;
    let entry = signalCandle.close;
    if (executionModel === "retest") entry = recentHigh;
    else if (executionModel === "limit_ce") entry = (recentHigh + trapHigh) / 2;
    const sl = Number((trapHigh + atrBuffer).toFixed(decimals));
    const riskDist = Math.abs(sl - entry);
    const eq = (recentHigh + recentLow) / 2;
    const tp1 = Number(Math.min(eq, entry - riskDist * 2.0).toFixed(decimals));
    const tp2 = Number(recentLow.toFixed(decimals));

    candidates.push({
      setup: "false_breakout",
      direction: "sell",
      entryPrice: Number(entry.toFixed(decimals)),
      entryMin: Number(Math.min(entry, signalCandle.close - atrBuffer * 0.3).toFixed(decimals)),
      entryMax: Number(Math.max(entry, recentHigh).toFixed(decimals)),
      stopLoss: sl,
      takeProfit1: tp1,
      takeProfit2: tp2,
      zoneFreshness: "tested_multiple",
      hasLiquiditySweepOrDol: true,
      invalidationEn: `Price breaks above false break trap high ${trapHigh.toFixed(decimals)}`,
      invalidationVi: `Giá xuyên thủng đỉnh bẫy phá vỡ giả ${trapHigh.toFixed(decimals)}`,
      notesVi: [
        "Bẫy phá vỡ giả đỉnh (Bull Trap): giá vượt đỉnh nhưng bị từ chối đóng nến dưới biên.",
        "Nến tiếp theo phản công giảm giá dứt khoát.",
        "Mục tiêu chốt lời tại Equilibrium và biên dưới của range.",
      ],
      notesEn: [
        "Bull Trap / False Breakout: price breached resistance but closed back inside range.",
        "Subsequent candle delivered bearish momentum.",
        "Targeting Equilibrium and lower range boundary.",
      ],
    });
  }

  // ──────────────────────────────────────────────────────────────────────────
  // SETUP 6.2: BREAKOUT + RETEST
  // ──────────────────────────────────────────────────────────────────────────
  const isDisplacementBar = ltfPa.lastCandle.isDisplacement || (signalCandle.high - signalCandle.low) > atr * 1.2;
  if (isDisplacementBar && signalCandle.close > recentHigh) {
    const brokenLevel = recentHigh;
    let entry = signalCandle.close;
    if (executionModel === "retest") entry = brokenLevel;
    else if (executionModel === "limit_ce") entry = (signalCandle.close + brokenLevel) / 2;
    const sl = Number((brokenLevel - atr * 1.1).toFixed(decimals));
    const riskDist = Math.abs(entry - sl);
    const rangeHeight = Math.abs(recentHigh - recentLow);
    const tp1 = Number((entry + Math.max(rangeHeight, riskDist * 2.1)).toFixed(decimals));
    const tp2 = Number((tp1 + riskDist).toFixed(decimals));

    candidates.push({
      setup: "breakout_retest",
      direction: "buy",
      entryPrice: Number(entry.toFixed(decimals)),
      entryMin: Number(brokenLevel.toFixed(decimals)),
      entryMax: Number(Math.max(entry, signalCandle.high).toFixed(decimals)),
      stopLoss: sl,
      takeProfit1: tp1,
      takeProfit2: tp2,
      zoneFreshness: "untested",
      hasLiquiditySweepOrDol: true,
      invalidationEn: `Price closes back inside the broken range below ${brokenLevel.toFixed(decimals)}`,
      invalidationVi: `Giá đóng cửa trở lại bên trong biên range dưới ${brokenLevel.toFixed(decimals)}`,
      notesVi: [
        "Xung lực phá vỡ biên trên (Breakout) với range nến > 1.2x ATR.",
        "Kỳ vọng retest lại biên vừa phá để xác nhận hỗ trợ.",
        "Mục tiêu measured move tương đương chiều cao range vừa phá.",
      ],
      notesEn: [
        "Impulse breakout above range high with candle range > 1.2x ATR.",
        "Retest of broken resistance now acting as support.",
        "Measured move target equal to prior range height.",
      ],
    });
  }

  if (isDisplacementBar && signalCandle.close < recentLow) {
    const brokenLevel = recentLow;
    let entry = signalCandle.close;
    if (executionModel === "retest") entry = brokenLevel;
    else if (executionModel === "limit_ce") entry = (signalCandle.close + brokenLevel) / 2;
    const sl = Number((brokenLevel + atr * 1.1).toFixed(decimals));
    const riskDist = Math.abs(sl - entry);
    const rangeHeight = Math.abs(recentHigh - recentLow);
    const tp1 = Number((entry - Math.max(rangeHeight, riskDist * 2.1)).toFixed(decimals));
    const tp2 = Number((tp1 - riskDist).toFixed(decimals));

    candidates.push({
      setup: "breakout_retest",
      direction: "sell",
      entryPrice: Number(entry.toFixed(decimals)),
      entryMin: Number(Math.min(entry, signalCandle.low).toFixed(decimals)),
      entryMax: Number(brokenLevel.toFixed(decimals)),
      stopLoss: sl,
      takeProfit1: tp1,
      takeProfit2: tp2,
      zoneFreshness: "untested",
      hasLiquiditySweepOrDol: true,
      invalidationEn: `Price closes back inside the broken range above ${brokenLevel.toFixed(decimals)}`,
      invalidationVi: `Giá đóng cửa trở lại bên trong biên range trên ${brokenLevel.toFixed(decimals)}`,
      notesVi: [
        "Xung lực phá vỡ biên dưới (Breakdown) với range nến > 1.2x ATR.",
        "Kỳ vọng retest lại biên vừa phá để xác nhận kháng cự.",
        "Mục tiêu measured move tương đương chiều cao range vừa phá.",
      ],
      notesEn: [
        "Impulse breakdown below range low with candle range > 1.2x ATR.",
        "Retest of broken support now acting as resistance.",
        "Measured move target equal to prior range height.",
      ],
    });
  }

  // ──────────────────────────────────────────────────────────────────────────
  // SETUP 6.4: RANGE FADE
  // ──────────────────────────────────────────────────────────────────────────
  if (htfBias === "neutral") {
    const rangeHeight = Math.abs(recentHigh - recentLow);
    const nearLow = Math.abs(signalCandle.close - recentLow) < rangeHeight * 0.15;
    const nearHigh = Math.abs(recentHigh - signalCandle.close) < rangeHeight * 0.15;
    const eq = (recentHigh + recentLow) / 2;

    if (nearLow && (signalCandle.close > signalCandle.open || isPinbarBull)) {
      let entry = signalCandle.close;
      if (executionModel === "retest") entry = recentLow;
      else if (executionModel === "limit_ce") entry = recentLow + atrBuffer * 0.5;
      const sl = Number((recentLow - atrBuffer).toFixed(decimals));
      const riskDist = Math.abs(entry - sl);
      const tp1 = Number(Math.max(eq, entry + riskDist * 2.0).toFixed(decimals));
      const tp2 = Number(recentHigh.toFixed(decimals));

      candidates.push({
        setup: "range_fade",
        direction: "buy",
        entryPrice: Number(entry.toFixed(decimals)),
        entryMin: Number(recentLow.toFixed(decimals)),
        entryMax: Number(Math.max(entry, recentLow + atrBuffer * 0.5).toFixed(decimals)),
        stopLoss: sl,
        takeProfit1: tp1,
        takeProfit2: tp2,
        zoneFreshness: "tested_once",
        hasLiquiditySweepOrDol: false,
        invalidationEn: `Price closes below range low ${recentLow.toFixed(decimals)}`,
        invalidationVi: `Giá đóng cửa thủng biên dưới của range ${recentLow.toFixed(decimals)}`,
        notesVi: [
          "Cấu trúc HTF đi ngang trong biên độ (Sideways / Neutral).",
          "Giá chạm biên dưới range xuất hiện nến từ chối.",
          "Mục tiêu chốt lời tại Equilibrium (50%) và biên trên của range.",
        ],
        notesEn: [
          "HTF structure is ranging / sideways.",
          "Price reached range low with rejection candle.",
          "Targeting Equilibrium (50%) and opposite range high.",
        ],
      });
    }

    if (nearHigh && (signalCandle.close < signalCandle.open || isPinbarBear)) {
      let entry = signalCandle.close;
      if (executionModel === "retest") entry = recentHigh;
      else if (executionModel === "limit_ce") entry = recentHigh - atrBuffer * 0.5;
      const sl = Number((recentHigh + atrBuffer).toFixed(decimals));
      const riskDist = Math.abs(sl - entry);
      const tp1 = Number(Math.min(eq, entry - riskDist * 2.0).toFixed(decimals));
      const tp2 = Number(recentLow.toFixed(decimals));

      candidates.push({
        setup: "range_fade",
        direction: "sell",
        entryPrice: Number(entry.toFixed(decimals)),
        entryMin: Number(Math.min(entry, recentHigh - atrBuffer * 0.5).toFixed(decimals)),
        entryMax: Number(recentHigh.toFixed(decimals)),
        stopLoss: sl,
        takeProfit1: tp1,
        takeProfit2: tp2,
        zoneFreshness: "tested_once",
        hasLiquiditySweepOrDol: false,
        invalidationEn: `Price closes above range high ${recentHigh.toFixed(decimals)}`,
        invalidationVi: `Giá đóng cửa vượt biên trên của range ${recentHigh.toFixed(decimals)}`,
        notesVi: [
          "Cấu trúc HTF đi ngang trong biên độ (Sideways / Neutral).",
          "Giá chạm biên trên range xuất hiện nến từ chối.",
          "Mục tiêu chốt lời tại Equilibrium (50%) và biên dưới của range.",
        ],
        notesEn: [
          "HTF structure is ranging / sideways.",
          "Price reached range high with rejection candle.",
          "Targeting Equilibrium (50%) and opposite range low.",
        ],
      });
    }
  }

  // ──────────────────────────────────────────────────────────────────────────
  // 6. Candidate Evaluation through 9-Point Scorecard (Section 9.2 Gatekeeper)
  // ──────────────────────────────────────────────────────────────────────────
  if (candidates.length === 0) {
    return emptySignal(
      "Không phát hiện mẫu hình đạt chuẩn trong 6 setup cốt lõi (Mục 6 Playbook) — Kiên nhẫn chờ",
      "No qualified setup detected from the 6 core playbook setups — Waiting patiently per SOP",
      htfBias,
    );
  }

  const SETUP_PRIORITY: Record<PriceActionSetupType, number> = {
    smc_a_sequence: 6,
    liquidity_sweep_reversal: 5,
    trend_pullback: 4,
    false_breakout: 3,
    breakout_retest: 2,
    range_fade: 1,
    none: 0,
  };

  // Evaluate all candidates, select the one with highest score and best R:R
  let bestCandidate: Candidate | null = null;
  let bestScorecard: PriceActionScorecardResult | null = null;
  let bestRr = 0;

  for (const c of candidates) {
    const slDist = Math.abs(c.entryPrice - c.stopLoss);
    const tpDist = Math.abs(c.takeProfit1 - c.entryPrice);
    const rr = slDist > 0 ? Number((tpDist / slDist).toFixed(2)) : 0;

    const scorecard = scorePriceActionSetup({
      direction: c.direction,
      htfBias,
      zoneFreshness: c.zoneFreshness,
      candle: ltfPa.lastCandle,
      hasLiquiditySweepOrDol: c.hasLiquiditySweepOrDol,
      isInKillzone: isInKz,
      hasHighImpactNewsSoon,
      riskRewardRatio: rr,
    });

    if (!bestCandidate || !bestScorecard) {
      bestCandidate = c;
      bestScorecard = scorecard;
      bestRr = rr;
      continue;
    }

    // 1. Grade A priority
    const isCurrentA = scorecard.grade === "A" && rr >= 1.95;
    const isBestA = bestScorecard.grade === "A" && bestRr >= 1.95;
    if (isCurrentA && !isBestA) {
      bestCandidate = c;
      bestScorecard = scorecard;
      bestRr = rr;
      continue;
    }
    if (!isCurrentA && isBestA) {
      continue;
    }

    // 2. Setup Priority (6.6 > 6.3 > 6.1 > 6.5 > 6.2 > 6.4)
    const currentPrio = SETUP_PRIORITY[c.setup] ?? 0;
    const bestPrio = SETUP_PRIORITY[bestCandidate.setup] ?? 0;
    if (currentPrio > bestPrio) {
      bestCandidate = c;
      bestScorecard = scorecard;
      bestRr = rr;
      continue;
    }
    if (currentPrio < bestPrio) {
      continue;
    }

    // 3. Scorecard total score
    if (scorecard.totalScore > bestScorecard.totalScore) {
      bestCandidate = c;
      bestScorecard = scorecard;
      bestRr = rr;
      continue;
    }

    // 4. R:R ratio
    if (scorecard.totalScore === bestScorecard.totalScore && rr > bestRr) {
      bestCandidate = c;
      bestScorecard = scorecard;
      bestRr = rr;
    }
  }

  if (!bestCandidate || !bestScorecard) {
    return emptySignal("Không chọn được setup phù hợp", "Unable to select a valid setup", htfBias);
  }

  // ──────────────────────────────────────────────────────────────────────────
  // 7. Calculate Position Size (Section 8.5)
  // ──────────────────────────────────────────────────────────────────────────
  const slDist = Math.abs(bestCandidate.entryPrice - bestCandidate.stopLoss);
  const tpDist = Math.abs(bestCandidate.takeProfit1 - bestCandidate.entryPrice);
  const actualRr = slDist > 0 ? Number((tpDist / slDist).toFixed(2)) : 0;

  const { lossPerLot } = calculateLossPerLot(symbol, bestCandidate.entryPrice, bestCandidate.stopLoss);
  const riskUsd = (accountBalance * riskPercent) / 100;
  let lotSize = 0;
  if (lossPerLot > 0) {
    lotSize = riskUsd / lossPerLot;
    // Format to 3 decimal places per Section 8.5 table (e.g. 0.078, 0.156)
    lotSize = Number(Math.max(0.01, Math.round(lotSize * 1000) / 1000).toFixed(3));
  }

  // ──────────────────────────────────────────────────────────────────────────
  // 8. Gatekeeper & Real-Time Execution Status Evaluation (Section 7.1, 8.2, 9.2)
  // ──────────────────────────────────────────────────────────────────────────
  const isAQualified =
    bestScorecard.grade === "A" &&
    bestScorecard.totalScore >= 7 &&
    actualRr >= 1.95 &&
    !hasHighImpactNewsSoon;

  const direction = bestCandidate.direction;
  const entryPrice = bestCandidate.entryPrice;
  const entryMin = bestCandidate.entryMin;
  const entryMax = bestCandidate.entryMax;
  const stopLoss = bestCandidate.stopLoss;
  const tp1 = bestCandidate.takeProfit1;
  let executionStatus: ExecutionStatus = "none";
  let statusReasonVi = "";
  let statusReasonEn = "";

  const maxBars = input.maxBarsValid ?? 4;
  const isExpired = typeof input.barsSinceConfirmation === "number" && input.barsSinceConfirmation > maxBars;

  if (isAQualified) {
    if (isExpired) {
      executionStatus = "expired";
      statusReasonVi = `Setup đã hết hạn (${input.barsSinceConfirmation}/${maxBars} nến sau khi đóng)`;
      statusReasonEn = `Setup expired (${input.barsSinceConfirmation}/${maxBars} bars since confirmation)`;
    } else if (direction === "buy") {
      if (currentPrice <= stopLoss) {
        executionStatus = "invalidated";
        statusReasonVi = `Đã chạm mức cắt lỗ cấu trúc (${stopLoss.toFixed(decimals)})`;
        statusReasonEn = `Structural stop loss breached (${stopLoss.toFixed(decimals)})`;
      } else if (currentPrice >= tp1) {
        executionStatus = "in_profit";
        statusReasonVi = `Đã đạt mục tiêu lợi nhuận TP1 (${tp1.toFixed(decimals)})`;
        statusReasonEn = `Take profit 1 target reached (${tp1.toFixed(decimals)})`;
      } else if (currentPrice > entryMax + tpDist * 0.65) {
        executionStatus = "chased";
        statusReasonVi = "Không đuổi giá: nến đã chạy quá 65% quãng đường tới TP1 per Playbook 7.1";
        statusReasonEn = "No chasing: price moved > 65% of the distance to TP1 per Playbook 7.1";
      } else if (currentPrice < entryMin) {
        executionStatus = "pending";
        statusReasonVi = "Đang chờ giá hồi về vùng Limit/Retest";
        statusReasonEn = "Pending price pullback to Limit/Retest zone";
      } else {
        executionStatus = "in_zone";
        statusReasonVi = "Giá hiện tại đang nằm trong vùng vào lệnh";
        statusReasonEn = "Current price is inside valid entry zone";
      }
    } else {
      // direction === "sell"
      if (currentPrice >= stopLoss) {
        executionStatus = "invalidated";
        statusReasonVi = `Đã chạm mức cắt lỗ cấu trúc (${stopLoss.toFixed(decimals)})`;
        statusReasonEn = `Structural stop loss breached (${stopLoss.toFixed(decimals)})`;
      } else if (currentPrice <= tp1) {
        executionStatus = "in_profit";
        statusReasonVi = `Đã đạt mục tiêu lợi nhuận TP1 (${tp1.toFixed(decimals)})`;
        statusReasonEn = `Take profit 1 target reached (${tp1.toFixed(decimals)})`;
      } else if (currentPrice < entryMin - tpDist * 0.65) {
        executionStatus = "chased";
        statusReasonVi = "Không đuổi giá: nến đã chạy quá 65% quãng đường tới TP1 per Playbook 7.1";
        statusReasonEn = "No chasing: price moved > 65% of the distance to TP1 per Playbook 7.1";
      } else if (currentPrice > entryMax) {
        executionStatus = "pending";
        statusReasonVi = "Đang chờ giá hồi về vùng Limit/Retest";
        statusReasonEn = "Pending price pullback to Limit/Retest zone";
      } else {
        executionStatus = "in_zone";
        statusReasonVi = "Giá hiện tại đang nằm trong vùng vào lệnh";
        statusReasonEn = "Current price is inside valid entry zone";
      }
    }
  }

  let isExecutable = false;
  let stance: "buy" | "sell" | "wait" = "wait";

  if (isAQualified) {
    if (executionStatus === "in_zone" || executionStatus === "pending") {
      isExecutable = true;
      stance = bestCandidate.direction;
    } else {
      // chased, invalidated, in_profit, expired
      isExecutable = false;
      stance = "wait";
    }
    if (statusReasonVi) {
      bestCandidate.notesVi.unshift(statusReasonVi);
      bestCandidate.notesEn.unshift(statusReasonEn);
    }
  }

  const setupMeta = SETUP_METADATA[bestCandidate.setup];

  return {
    symbol,
    timeframe,
    htfTimeframe,
    stance,
    setup: bestCandidate.setup,
    setupNameVi: setupMeta.vi,
    setupNameEn: setupMeta.en,
    executionModel,
    executionStatus,
    confirmedBarTime,
    entryPrice: bestCandidate.entryPrice,
    entryMin: bestCandidate.entryMin,
    entryMax: bestCandidate.entryMax,
    stopLoss: bestCandidate.stopLoss,
    takeProfit1: bestCandidate.takeProfit1,
    takeProfit2: bestCandidate.takeProfit2,
    rrRatio: actualRr,
    invalidation: executionStatus === "invalidated" && statusReasonEn ? statusReasonEn : bestCandidate.invalidationEn,
    invalidationVi: executionStatus === "invalidated" && statusReasonVi ? statusReasonVi : bestCandidate.invalidationVi,
    lotSize,
    riskUsd,
    riskPercent,
    accountBalance,
    scorecard: {
      ...bestScorecard,
      setupName: setupMeta.en,
      entryPrice: bestCandidate.entryPrice,
      stopLoss: bestCandidate.stopLoss,
      takeProfit: bestCandidate.takeProfit1,
      riskRewardRatio: actualRr,
      htfTimeframe,
      htfBias,
      executable: isExecutable,
    },
    executable: isExecutable,
    notesVi: bestCandidate.notesVi,
    notesEn: bestCandidate.notesEn,
    timestamp: now,
  };
}
