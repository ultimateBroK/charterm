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
import { analyzeSmc, type SmcAnalysisExtended } from "@/lib/forex/smc/run";
import {
  scorePriceActionSetup,
  type PriceActionScorecardResult,
  type ZoneFreshness,
} from "@/lib/forex/price-action-scorecard";
import { calculateLossPerLot, FOREX_PAIRS, getPipSize } from "@/lib/forex/instruments";
import { getPipMetrics } from "@/lib/common/formatting";
import { isNewsSuppressed, currenciesForPair, type NewsEventLite } from "@/lib/signals/news-window";
import { ICT_KILLZONES, isInSessionWindow } from "@/lib/forex/sessions";
import type { OhlcBar } from "@/lib/forex/analyze";
import { TIMEFRAME_MS } from "@/lib/forex/candle-aggregator";
import { callRustJsonFree, getChartermCore, packBarsToFloat64 } from "@/lib/forex/native-core";
import {
  computeHtfLevels,
  computeIctKillzones,
  computeLiquiditySweeps,
  type SuiteBar,
} from "@/lib/forex/indicators/suite-engine";

import {
  DEFAULT_PRICE_ACTION_STRATEGIES,
  type CandidateSetup,
  type PriceActionSetupContext,
} from "./setups";
export const FIXED_A_PLUS_SL_PIPS = 100;  // Default Gold (XAUUSD = 10.00 / 10 giá)
export const FIXED_A_PLUS_TP1_PIPS = 200; // 2.0R
export const FIXED_A_PLUS_TP2_PIPS = 300; // 3.0R
export const FIXED_LOT_PER_10K = 0.05;    // 10k -> 0.05, 25k -> 0.125, 50k -> 0.25, 100k -> 0.50
export const MIN_EXECUTABLE_SCORE = 8;    // Strict A+ execution gate (>= 8/9)

export interface APlusRiskProfile {
  slPips: number;
  tp1Pips: number;
  tp2Pips: number;
  displaySl: number;
  displayTp1: number;
  displayTp2: number;
  unitVi: string;
  unitEn: string;
}

/**
 * Per-instrument A+ SL/TP profile calibrated to real H1 -> M5 intraday volatility,
 * preserving the strict 1R : 2R (TP1 50% + BE) : 3R (TP2 50%) structure on every pair.
 */
export function getAPlusRiskProfile(symbol: string): APlusRiskProfile {
  const sym = symbol.toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (sym.includes("XAU")) {
    return {
      slPips: 100,
      tp1Pips: 200,
      tp2Pips: 300,
      displaySl: 10,
      displayTp1: 20,
      displayTp2: 30,
      unitVi: "giá",
      unitEn: "pts",
    };
  }
  if (sym.includes("XAG")) {
    return {
      slPips: 25,
      tp1Pips: 50,
      tp2Pips: 75,
      displaySl: 25,
      displayTp1: 50,
      displayTp2: 75,
      unitVi: "pip",
      unitEn: "p",
    };
  }
  if (sym.includes("BTC")) {
    return {
      slPips: 250,
      tp1Pips: 500,
      tp2Pips: 750,
      displaySl: 250,
      displayTp1: 500,
      displayTp2: 750,
      unitVi: "USD",
      unitEn: "USD",
    };
  }
  if (sym.includes("ETH")) {
    return {
      slPips: 18,
      tp1Pips: 36,
      tp2Pips: 54,
      displaySl: 18,
      displayTp1: 36,
      displayTp2: 54,
      unitVi: "USD",
      unitEn: "USD",
    };
  }
  if (sym.endsWith("JPY")) {
    return {
      slPips: 18,
      tp1Pips: 36,
      tp2Pips: 54,
      displaySl: 18,
      displayTp1: 36,
      displayTp2: 54,
      unitVi: "pip",
      unitEn: "p",
    };
  }
  if (sym.startsWith("GBP")) {
    return {
      slPips: 15,
      tp1Pips: 30,
      tp2Pips: 45,
      displaySl: 15,
      displayTp1: 30,
      displayTp2: 45,
      unitVi: "pip",
      unitEn: "p",
    };
  }
  // Standard FX majors (EURUSD, AUDUSD, USDCAD, USDCHF, NZDUSD)
  return {
    slPips: 12,
    tp1Pips: 24,
    tp2Pips: 36,
    displaySl: 12,
    displayTp1: 24,
    displayTp2: 36,
    unitVi: "pip",
    unitEn: "p",
  };
}

export function computeFixedAPlusLevels(
  symbol: string,
  direction: "buy" | "sell",
  entryPrice: number,
  decimals: number,
): {
  stopLoss: number;
  takeProfit1: number;
  takeProfit2: number;
  slDist: number;
  tp1Dist: number;
  tp2Dist: number;
} {
  const pipSize = getPipSize(symbol);
  const profile = getAPlusRiskProfile(symbol);
  const slDist = profile.slPips * pipSize;
  const tp1Dist = profile.tp1Pips * pipSize;
  const tp2Dist = profile.tp2Pips * pipSize;
  const isBuy = direction === "buy";
  return {
    stopLoss: Number((isBuy ? entryPrice - slDist : entryPrice + slDist).toFixed(decimals)),
    takeProfit1: Number((isBuy ? entryPrice + tp1Dist : entryPrice - tp1Dist).toFixed(decimals)),
    takeProfit2: Number((isBuy ? entryPrice + tp2Dist : entryPrice - tp2Dist).toFixed(decimals)),
    slDist,
    tp1Dist,
    tp2Dist,
  };
}

/**
 * Structural / ATR-Adaptive 1R : 2R : 3R Risk/Target Profile.
 * Anchors stop loss to the setup's structural invalidation level (POI/sweep extreme),
 * clamped to [1.8x ATR, 3.0x ATR] for the active timeframe so stops neither get whipsawed
 * by 1-bar noise (e.g. XAUUSD M5) nor demand unreachable 6-8x ATR targets (e.g. EURUSD/GBPUSD M5).
 */
export function computeAdaptiveAPlusLevels(params: {
  symbol: string;
  direction: "buy" | "sell";
  entryPrice: number;
  structuralStopLoss: number;
  atr: number;
  decimals: number;
}): {
  stopLoss: number;
  takeProfit1: number;
  takeProfit2: number;
  slDist: number;
  tp1Dist: number;
  tp2Dist: number;
} {
  const pipSize = getPipSize(params.symbol);
  const safeAtr = Number.isFinite(params.atr) && params.atr > 0 ? params.atr : 5 * pipSize;
  const rawStructuralDist =
    params.direction === "buy"
      ? params.entryPrice - params.structuralStopLoss
      : params.structuralStopLoss - params.entryPrice;
  const minSlDist = Math.max(safeAtr * 1.8, 4 * pipSize);
  const maxSlDist = Math.max(safeAtr * 3.0, minSlDist);
  const slDist =
    Number.isFinite(rawStructuralDist) && rawStructuralDist > 0
      ? Math.min(maxSlDist, Math.max(minSlDist, rawStructuralDist))
      : Math.max(safeAtr * 2.0, 5 * pipSize);
  const tp1Dist = slDist * 2.0;
  const tp2Dist = slDist * 3.0;
  const isBuy = params.direction === "buy";
  return {
    stopLoss: Number((isBuy ? params.entryPrice - slDist : params.entryPrice + slDist).toFixed(params.decimals)),
    takeProfit1: Number((isBuy ? params.entryPrice + tp1Dist : params.entryPrice - tp1Dist).toFixed(params.decimals)),
    takeProfit2: Number((isBuy ? params.entryPrice + tp2Dist : params.entryPrice - tp2Dist).toFixed(params.decimals)),
    slDist,
    tp1Dist,
    tp2Dist,
  };
}

export function computeFixedLotForBalance(accountBalance: number): number {
  const safeBalance = Number.isFinite(accountBalance) && accountBalance > 0 ? accountBalance : 10_000;
  return Number(Math.max(0.01, Math.round((safeBalance / 10_000) * FIXED_LOT_PER_10K * 1000) / 1000).toFixed(3));
}

/**
 * Section 8.5 risk-based lot sizing: derives position size from exact stop distance
 * and floors down to MT5 0.01 lot increments so actual risk never exceeds `riskUsd`.
 * Returns 0 when the stop is too wide for a 0.01 lot within the risk budget.
 */
export function computeRiskBasedLotSize(
  symbol: string,
  entryPrice: number,
  stopLoss: number,
  riskUsd: number,
): number {
  if (
    !Number.isFinite(entryPrice) ||
    !Number.isFinite(stopLoss) ||
    !Number.isFinite(riskUsd) ||
    entryPrice <= 0 ||
    stopLoss <= 0 ||
    riskUsd <= 0 ||
    entryPrice === stopLoss
  ) {
    return 0;
  }
  const { lossPerLot } = calculateLossPerLot(symbol, entryPrice, stopLoss);
  if (!Number.isFinite(lossPerLot) || lossPerLot <= 0) return 0;
  const rawLot = riskUsd / lossPerLot;
  const floored = Math.floor((rawLot + 1e-9) * 100) / 100;
  return floored >= 0.01 ? Number(floored.toFixed(2)) : 0;
}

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

export type SignalOutcomeStatus =
  | "TP1_HIT"
  | "TP2_HIT"
  | "SL_HIT"
  | "ACTIVE"
  | "PENDING"
  | "CHASED"
  | "EXPIRED";

export type SignalOutcome = {
  status: SignalOutcomeStatus;
  direction?: "buy" | "sell";
  hitPrice?: number;
  hitTime?: number;
  pnlR?: number;
  pips?: number;
  exitBarIndex?: number;
};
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
  outcome?: SignalOutcome;
  /** Grade A executable candidates from setups that lost the priority ranking (tracked as shadow signals). */
  alternatives?: PriceActionSignal[];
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
  /** Evaluate only this setup (used to score ranking losers without bias). */
  onlySetup?: PriceActionSetupType;
};

export const SETUP_METADATA: Record<
  PriceActionSetupType,
  { vi: string; en: string; section: string }
> = {
  trend_pullback: {
    vi: "Hồi quy thuận xu hướng",
    en: "Trend Pullback",
    section: "6.1",
  },
  breakout_retest: {
    vi: "Phá vỡ & Retest",
    en: "Breakout Retest",
    section: "6.2",
  },
  liquidity_sweep_reversal: {
    vi: "Quét thanh khoản đảo chiều",
    en: "Liquidity Sweep Reversal",
    section: "6.3",
  },
  range_fade: {
    vi: "Đánh biên đi ngang",
    en: "Range Fade",
    section: "6.4",
  },
  false_breakout: {
    vi: "Bẫy phá vỡ giả",
    en: "False Breakout Trap",
    section: "6.5",
  },
  smc_a_sequence: {
    vi: "Chuỗi SMC (Sweep → MSS → FVG)",
    en: "SMC Sweep–MSS–FVG",
    section: "6.6",
  },
  none: {
    vi: "Chưa có setup đạt chuẩn",
    en: "No Qualified Setup",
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

const DUMMY_PA_F64 = new Float64Array(1);

const SETUP_CODE_MAP: Record<PriceActionSetupType, number> = {
  trend_pullback: 0,
  breakout_retest: 1,
  liquidity_sweep_reversal: 2,
  range_fade: 3,
  false_breakout: 4,
  smc_a_sequence: 5,
  none: -1,
};

interface RustPaCandidateRaw {
  setup: PriceActionSetupType;
  direction: "buy" | "sell";
  entryPrice: number;
  entryMin: number;
  entryMax: number;
  stopLoss: number;
  takeProfit1: number;
  takeProfit2: number;
  structuralSl: number;
  rrRatio: number;
  lotSize: number;
  riskUsd: number;
  zoneFreshness: ZoneFreshness;
  hasLiqOrDol: boolean;
  totalScore: number;
  htfScore: number;
  grade: "A" | "B" | "C";
  refA: number;
  refB: number;
}

interface RustPaSignalRaw {
  error?: string;
  ok: boolean;
  htfBias: "bullish" | "bearish" | "neutral";
  relativeAtr: number;
  closeThird: "top_third" | "bottom_third" | "middle_third";
  isDisplacement: boolean;
  isInKz: boolean;
  hasNews: boolean;
  winner: RustPaCandidateRaw | null;
  alternatives: RustPaCandidateRaw[];
}

function buildLocalizedCandidateCopy(
  c: RustPaCandidateRaw,
  executionModel: ExecutionModel,
  decimals: number,
): { invalidationEn: string; invalidationVi: string; notesVi: string[]; notesEn: string[] } {
  const refAStr = c.refA.toFixed(decimals);
  const refBStr = c.refB.toFixed(decimals);
  const isBuy = c.direction === "buy";

  switch (c.setup) {
    case "smc_a_sequence":
      return isBuy
        ? {
            invalidationEn: `LTF candle closes below root POI low ${refAStr}`,
            invalidationVi: `Nến LTF đóng cửa phá vỡ dưới đáy vùng POI ${refAStr}`,
            notesVi: [
              "Quét thanh khoản Sell-Side (SSL) rõ rệt trước nhịp đảo chiều.",
              "Xung lực Displacement tạo cấu trúc MSS kèm FVG/OB tươi đạt chuẩn biên độ.",
              `Vào lệnh theo mô hình ${executionModel} tại vùng POI [${refAStr} - ${refBStr}].`,
            ],
            notesEn: [
              "Clear Sell-Side Liquidity (SSL) raid prior to reversal.",
              "Displacement impulse generated MSS leaving a qualified fresh FVG/OB.",
              `Executed via ${executionModel} model inside POI [${refAStr} - ${refBStr}].`,
            ],
          }
        : {
            invalidationEn: `LTF candle closes above root POI high ${refBStr}`,
            invalidationVi: `Nến LTF đóng cửa phá vỡ trên đỉnh vùng POI ${refBStr}`,
            notesVi: [
              "Quét thanh khoản Buy-Side (BSL) rõ rệt trước nhịp đảo chiều.",
              "Xung lực Displacement tạo cấu trúc MSS kèm FVG/OB giảm tươi đạt chuẩn biên độ.",
              `Vào lệnh theo mô hình ${executionModel} tại vùng POI [${refAStr} - ${refBStr}].`,
            ],
            notesEn: [
              "Clear Buy-Side Liquidity (BSL) raid prior to reversal.",
              "Displacement impulse generated MSS leaving a qualified bearish FVG/OB.",
              `Executed via ${executionModel} model inside POI [${refAStr} - ${refBStr}].`,
            ],
          };
    case "liquidity_sweep_reversal":
      return isBuy
        ? {
            invalidationEn: `Price breaks below sweep wick low ${refAStr}`,
            invalidationVi: `Giá phá thủng râu quét thanh khoản ${refAStr}`,
            notesVi: [
              "Quét sạch thanh khoản đáy (Sweep SSL) và đóng cửa rút chân vào trong.",
              "Nến tín hiệu từ chối mạnh mẽ với bóng nến dưới dài.",
              "Mục tiêu hướng tới vùng thanh khoản đối ứng (BSL).",
            ],
            notesEn: [
              "Swept sell-side liquidity with a clean rejection wick.",
              "Signal candle closed strongly back inside the level.",
              "Targeting opposing buy-side liquidity (BSL).",
            ],
          }
        : {
            invalidationEn: `Price breaks above sweep wick high ${refAStr}`,
            invalidationVi: `Giá phá đỉnh râu quét thanh khoản ${refAStr}`,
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
          };
    case "trend_pullback":
      return isBuy
        ? {
            invalidationEn: `Price breaks below pullback low ${refAStr}`,
            invalidationVi: `Giá phá vỡ đáy nhịp hồi ${refAStr}`,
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
          }
        : {
            invalidationEn: `Price breaks above pullback high ${refAStr}`,
            invalidationVi: `Giá phá vỡ đỉnh nhịp hồi ${refAStr}`,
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
          };
    case "false_breakout":
      return isBuy
        ? {
            invalidationEn: `Price breaks below false break trap low ${refAStr}`,
            invalidationVi: `Giá xuyên thủng đáy bẫy phá vỡ giả ${refAStr}`,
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
          }
        : {
            invalidationEn: `Price breaks above false break trap high ${refAStr}`,
            invalidationVi: `Giá xuyên thủng đỉnh bẫy phá vỡ giả ${refAStr}`,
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
          };
    case "breakout_retest":
      return isBuy
        ? {
            invalidationEn: `Price closes back inside the broken range below ${refAStr}`,
            invalidationVi: `Giá đóng cửa trở lại bên trong biên range dưới ${refAStr}`,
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
          }
        : {
            invalidationEn: `Price closes back inside the broken range above ${refAStr}`,
            invalidationVi: `Giá đóng cửa trở lại bên trong biên range trên ${refAStr}`,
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
          };
    default:
      return isBuy
        ? {
            invalidationEn: `Price closes below range low ${refAStr}`,
            invalidationVi: `Giá đóng cửa thủng biên dưới của range ${refAStr}`,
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
          }
        : {
            invalidationEn: `Price closes above range high ${refAStr}`,
            invalidationVi: `Giá đóng cửa vượt biên trên của range ${refAStr}`,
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
          };
  }
}

function finalizeRustSignalCandidate(
  c: RustPaCandidateRaw,
  rawMeta: RustPaSignalRaw,
  ctx: {
    symbol: string;
    timeframe: string;
    htfTimeframe: string;
    executionModel: ExecutionModel;
    accountBalance: number;
    riskPercent: number;
    decimals: number;
    confirmedBarTime: number;
    currentPrice: number;
    now: number;
    rawLastBarTs: number;
    exitBarIndex: number;
    barsSinceConfirmation?: number;
    maxBarsValid?: number;
  },
): PriceActionSignal {
  const { symbol, timeframe, htfTimeframe, executionModel, accountBalance, riskPercent, decimals, currentPrice, now } = ctx;
  const copy = buildLocalizedCandidateCopy(c, executionModel, decimals);
  const scorecard = scorePriceActionSetup({
    direction: c.direction,
    htfBias: rawMeta.htfBias,
    zoneFreshness: c.zoneFreshness,
    candle: {
      relativeAtr: rawMeta.relativeAtr,
      closeThird: rawMeta.closeThird,
      isDisplacement: rawMeta.isDisplacement,
    },
    hasLiquiditySweepOrDol: c.hasLiqOrDol,
    isInKillzone: rawMeta.isInKz,
    hasHighImpactNewsSoon: rawMeta.hasNews,
    riskRewardRatio: c.rrRatio,
  });
  const htfScore = scorecard.items.find((i) => i.id === "htf_structure")?.score ?? 0;

  const direction = c.direction;
  const entryPrice = c.entryPrice;
  const stopLoss = c.stopLoss;
  const tp1 = c.takeProfit1;
  const tp2 = c.takeProfit2;
  const entryMin = c.entryMin;
  const entryMax = c.entryMax;
  const slDist = Math.abs(entryPrice - stopLoss);
  const tpDist = Math.abs(tp1 - entryPrice);
  const actualRr = slDist > 0 ? Number((tpDist / slDist).toFixed(2)) : 0;
  const riskUsd = (accountBalance * riskPercent) / 100;
  const lotSize = computeRiskBasedLotSize(symbol, entryPrice, stopLoss, riskUsd);

  const isAQualified =
    scorecard.grade === "A" &&
    scorecard.totalScore >= MIN_EXECUTABLE_SCORE &&
    htfScore >= 1 &&
    actualRr >= 1.95 &&
    !rawMeta.hasNews;

  let executionStatus: ExecutionStatus = "none";
  let statusReasonVi = "";
  let statusReasonEn = "";
  const maxBars = ctx.maxBarsValid ?? 4;
  const isExpired = typeof ctx.barsSinceConfirmation === "number" && ctx.barsSinceConfirmation > maxBars;

  if (isAQualified) {
    if (isExpired) {
      executionStatus = "expired";
      statusReasonVi = `Setup đã hết hạn (${ctx.barsSinceConfirmation}/${maxBars} nến sau khi đóng)`;
      statusReasonEn = `Setup expired (${ctx.barsSinceConfirmation}/${maxBars} bars since confirmation)`;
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
      } else if (executionModel !== "confirmation" && currentPrice > entryMax) {
        executionStatus = "pending";
        statusReasonVi = "Đang chờ giá hồi về vùng Limit/Retest";
        statusReasonEn = "Pending price pullback to Limit/Retest zone";
      } else {
        executionStatus = "in_zone";
        statusReasonVi = "Giá hiện tại đang nằm trong vùng vào lệnh";
        statusReasonEn = "Current price is inside valid entry zone";
      }
    } else {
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
      } else if (executionModel !== "confirmation" && currentPrice < entryMin) {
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
  const notesVi = [...copy.notesVi];
  const notesEn = [...copy.notesEn];

  if (isAQualified) {
    if (executionStatus === "in_zone" || executionStatus === "pending") {
      isExecutable = true;
      stance = direction;
    }
    if (statusReasonVi) {
      notesVi.unshift(statusReasonVi);
      notesEn.unshift(statusReasonEn);
    }
  }

  const { pipMultiplier } = getPipMetrics(symbol);
  let outcome: SignalOutcome | undefined = undefined;
  if (isAQualified) {
    const hitTime = ctx.rawLastBarTs;
    const exitBarIndex = ctx.exitBarIndex;
    if (executionStatus === "in_profit") {
      const pips = direction === "buy"
        ? Number(((tp1 - entryPrice) * pipMultiplier).toFixed(1))
        : Number(((entryPrice - tp1) * pipMultiplier).toFixed(1));
      outcome = { status: "TP1_HIT", direction, hitPrice: tp1, hitTime, pnlR: actualRr, pips, exitBarIndex };
    } else if (executionStatus === "invalidated") {
      const pips = direction === "buy"
        ? Number(((stopLoss - entryPrice) * pipMultiplier).toFixed(1))
        : Number(((entryPrice - stopLoss) * pipMultiplier).toFixed(1));
      outcome = { status: "SL_HIT", direction, hitPrice: stopLoss, pnlR: -1.0, pips, exitBarIndex };
    } else if (executionStatus === "chased") {
      outcome = { status: "CHASED", direction, hitTime, exitBarIndex };
    } else if (executionStatus === "expired") {
      outcome = { status: "EXPIRED", direction, hitTime, pnlR: 0, exitBarIndex };
    } else if (executionStatus === "in_zone") {
      const currentDeltaPips = direction === "buy"
        ? Number(((currentPrice - entryPrice) * pipMultiplier).toFixed(1))
        : Number(((entryPrice - currentPrice) * pipMultiplier).toFixed(1));
      outcome = {
        status: "ACTIVE",
        direction,
        hitPrice: currentPrice,
        pnlR: slDist > 0 ? Number((((currentPrice - entryPrice) / slDist) * (direction === "buy" ? 1 : -1)).toFixed(2)) : 0,
        pips: currentDeltaPips,
        exitBarIndex,
      };
    } else if (executionStatus === "pending") {
      outcome = { status: "PENDING", direction, pnlR: 0 };
    }
  }

  const setupMeta = SETUP_METADATA[c.setup];
  return {
    symbol,
    timeframe,
    htfTimeframe,
    stance,
    setup: c.setup,
    setupNameVi: setupMeta.vi,
    setupNameEn: setupMeta.en,
    executionModel,
    executionStatus,
    confirmedBarTime: ctx.confirmedBarTime,
    entryPrice,
    entryMin,
    entryMax,
    stopLoss,
    takeProfit1: tp1,
    takeProfit2: tp2,
    rrRatio: actualRr,
    invalidation: executionStatus === "invalidated" && statusReasonEn ? statusReasonEn : copy.invalidationEn,
    invalidationVi: executionStatus === "invalidated" && statusReasonVi ? statusReasonVi : copy.invalidationVi,
    lotSize,
    riskUsd,
    riskPercent,
    accountBalance,
    scorecard: {
      ...scorecard,
      setupName: setupMeta.en,
      entryPrice,
      stopLoss,
      takeProfit: tp1,
      riskRewardRatio: actualRr,
      htfTimeframe,
      htfBias: rawMeta.htfBias,
      executable: isExecutable,
    },
    executable: isExecutable,
    notesVi,
    notesEn,
    timestamp: now,
    outcome,
  };
}

function tryNativePriceActionSignal(params: {
  symbol: string;
  timeframe: string;
  htfTimeframe: string;
  executionModel: ExecutionModel;
  accountBalance: number;
  riskPercent: number;
  decimals: number;
  now: number;
  confirmedBars: OhlcBar[];
  htfBars?: OhlcBar[];
  confirmedBarTime: number;
  currentPrice: number;
  rawLastBarTs: number;
  exitBarIndex: number;
  isInKz: boolean;
  hasHighImpactNewsSoon: boolean;
  onlySetup?: PriceActionSetupType;
  barsSinceConfirmation?: number;
  maxBarsValid?: number;
}): PriceActionSignal | null {
  if (typeof process !== "undefined" && process.env?.CHARTERM_FORCE_TS === "1") {
    return null;
  }
  const core = getChartermCore();
  if (!core?.symbols.charterm_pa_signal_binary) return null;

  try {
    const clean = params.symbol.toUpperCase().replace(/[^A-Z0-9]/g, "");
    const symbolClass =
      clean.includes("XAU") || clean.includes("GOLD")
        ? 1
        : clean.includes("BTC") || clean.includes("ETH")
        ? 3
        : clean.includes("JPY")
        ? 2
        : 0;
    const pipSize = getPipSize(params.symbol);
    const execCode = params.executionModel === "retest" ? 1 : params.executionModel === "limit_ce" ? 2 : 0;
    const ltfSwingLen =
      params.timeframe === "m1" ||
      params.timeframe === "m2" ||
      params.timeframe === "m3" ||
      params.timeframe === "m5" ||
      params.timeframe === "m10" ||
      params.timeframe === "m15" ||
      params.timeframe === "m30" ||
      params.timeframe === "m45" ||
      params.timeframe === "h1"
        ? 5
        : 6;
    const isIntradayTf = params.timeframe.startsWith("m") || params.timeframe === "h1" || params.timeframe === "h2" || params.timeframe === "h4";
    const onlyCode = params.onlySetup ? (SETUP_CODE_MAP[params.onlySetup] ?? -1) : -1;

    const ltfPacked = packBarsToFloat64(params.confirmedBars);
    const htfList = params.htfBars ?? [];
    const htfPacked = htfList.length > 0 ? packBarsToFloat64(htfList) : DUMMY_PA_F64;
    const optsBuf = new Float64Array([
      symbolClass,
      params.decimals,
      pipSize,
      params.accountBalance,
      params.riskPercent,
      execCode,
      ltfSwingLen,
      isIntradayTf ? 1 : 0,
      params.isInKz ? 1 : 0,
      params.hasHighImpactNewsSoon ? 1 : 0,
      onlyCode,
    ]);

    const raw = callRustJsonFree<RustPaSignalRaw>(
      core.ffi,
      core.symbols.charterm_free_string,
      () =>
        core.symbols.charterm_pa_signal_binary(
          core.ffi.ptr(ltfPacked),
          BigInt(params.confirmedBars.length),
          core.ffi.ptr(htfPacked),
          BigInt(htfList.length),
          core.ffi.ptr(optsBuf),
          BigInt(optsBuf.length),
        ),
    );

    if (!raw.ok) return null;

    if (!raw.winner) {
      const reasonVi = "Không phát hiện mẫu hình đạt chuẩn trong 6 setup cốt lõi (Mục 6 Playbook) — Kiên nhẫn chờ";
      const reasonEn = "No qualified setup detected from the 6 core playbook setups — Waiting patiently per SOP";
      const baseScorecard = scorePriceActionSetup({
        direction: "wait",
        htfBias: raw.htfBias,
        hasHighImpactNewsSoon: false,
        riskRewardRatio: 0,
      });
      return {
        symbol: params.symbol,
        timeframe: params.timeframe,
        htfTimeframe: params.htfTimeframe,
        stance: "wait",
        setup: "none",
        setupNameVi: SETUP_METADATA.none.vi,
        setupNameEn: SETUP_METADATA.none.en,
        executionModel: params.executionModel,
        executionStatus: "none",
        confirmedBarTime: params.confirmedBarTime,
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
        riskUsd: (params.accountBalance * params.riskPercent) / 100,
        riskPercent: params.riskPercent,
        accountBalance: params.accountBalance,
        scorecard: baseScorecard,
        executable: false,
        notesVi: [reasonVi],
        notesEn: [reasonEn],
        timestamp: params.now,
      };
    }

    const finCtx = {
      symbol: params.symbol,
      timeframe: params.timeframe,
      htfTimeframe: params.htfTimeframe,
      executionModel: params.executionModel,
      accountBalance: params.accountBalance,
      riskPercent: params.riskPercent,
      decimals: params.decimals,
      confirmedBarTime: params.confirmedBarTime,
      currentPrice: params.currentPrice,
      now: params.now,
      rawLastBarTs: params.rawLastBarTs,
      exitBarIndex: params.exitBarIndex,
      barsSinceConfirmation: params.barsSinceConfirmation,
      maxBarsValid: params.maxBarsValid,
    };

    const result = finalizeRustSignalCandidate(raw.winner, raw, finCtx);
    if (!params.onlySetup && raw.alternatives.length > 0) {
      const alternatives = raw.alternatives
        .map((alt) => finalizeRustSignalCandidate(alt, raw, finCtx))
        .filter(
          (a) =>
            a.executable &&
            a.scorecard.grade === "A" &&
            a.scorecard.totalScore >= MIN_EXECUTABLE_SCORE &&
            a.setup !== "none",
        );
      if (alternatives.length > 0) result.alternatives = alternatives;
    }
    return result;
  } catch {
    return null;
  }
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

  // 1. Analyze Price Action & SMC on confirmed LTF bars (Rust fast path or TS fallback)
  const earlyIsInKz =
    input.isKillzone !== undefined
      ? input.isKillzone
      : ICT_KILLZONES.some((kz) => isInSessionWindow(now, kz));
  const earlyNewsCheck = isNewsSuppressed(input.calendarEvents ?? [], currenciesForPair(symbol), now, 30);

  const nativeSignal = tryNativePriceActionSignal({
    symbol,
    timeframe,
    htfTimeframe,
    executionModel,
    accountBalance,
    riskPercent,
    decimals,
    now,
    confirmedBars,
    htfBars: input.htfBars,
    confirmedBarTime,
    currentPrice,
    rawLastBarTs: rawLastBar ? rawLastBar.timestamp : now,
    exitBarIndex: rawBars.length - 1,
    isInKz: earlyIsInKz,
    hasHighImpactNewsSoon: earlyNewsCheck.suppressed,
    onlySetup: input.onlySetup,
    barsSinceConfirmation: input.barsSinceConfirmation,
    maxBarsValid: input.maxBarsValid,
  });
  if (nativeSignal) return nativeSignal;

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
  type Candidate = CandidateSetup;
  const candidates: Candidate[] = [];

  // Helper: recent swing high / low from swings or last N bars
  const recentBars = confirmedBars.slice(-20);
  const recentHigh = Math.max(...recentBars.map((b) => b.high));
  const recentLow = Math.min(...recentBars.map((b) => b.low));
  const priorRangeBars = confirmedBars.length > 1 ? confirmedBars.slice(-21, -1) : recentBars;
  const priorRangeHigh = Math.max(...priorRangeBars.map((b) => b.high));
  const priorRangeLow = Math.min(...priorRangeBars.map((b) => b.low));
  const priorTrapBars = confirmedBars.length > 2 ? confirmedBars.slice(-22, -2) : priorRangeBars;
  const priorTrapHigh = Math.max(...priorTrapBars.map((b) => b.high));
  const priorTrapLow = Math.min(...priorTrapBars.map((b) => b.low));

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

  // Multi-bar sweep detection across recent 15 bars + Suite Liquidity Sweeps (Asia H/L, PDH/PDL, EQH/EQL, 2-bar Reclaim)
  const suiteConfirmedBars: SuiteBar[] = confirmedBars.map((b) => ({
    time: Math.floor(b.timestamp / 1000),
    open: b.open,
    high: b.high,
    low: b.low,
    close: b.close,
    volume: b.volume,
  }));
  const suiteKillzones = computeIctKillzones(suiteConfirmedBars, { maxSessions: 12 });
  const suiteHtf = computeHtfLevels(suiteConfirmedBars);
  const suiteSweeps = computeLiquiditySweeps(suiteConfirmedBars, {
    timeframe,
    decimals,
    atrValue: atr,
    killzones: suiteKillzones,
    htf: suiteHtf,
    isLiveBarUnclosed: false,
  });

  let hasLowSweep =
    ltfPa.sweeps.some((s) => s.type === "sweep_low") ||
    ltfSmc.liquidity.some((l) => l.side === "sell_side" && l.swept) ||
    suiteSweeps.hasRecentLowSweep;
  let hasHighSweep =
    ltfPa.sweeps.some((s) => s.type === "sweep_high") ||
    ltfSmc.liquidity.some((l) => l.side === "buy_side" && l.swept) ||
    suiteSweeps.hasRecentHighSweep;

  const sweepWindow = confirmedBars.slice(-15);
  const minSweepDepth = atr * 0.15;
  const recentSweepStart = Math.max(1, sweepWindow.length - 5);
  for (let i = 2; i < sweepWindow.length - 1; i++) {
    const b = sweepWindow[i]!;
    const isPivotLow =
      b.low <= sweepWindow[i - 1]!.low &&
      b.low <= sweepWindow[i - 2]!.low &&
      b.low <= sweepWindow[i + 1]!.low;
    if (isPivotLow) {
      const scanFrom = Math.max(i + 1, recentSweepStart);
      for (let j = scanFrom; j < sweepWindow.length; j++) {
        const sw = sweepWindow[j]!;
        const nextBar = sweepWindow[j + 1];
        if (
          sw.low <= b.low - minSweepDepth &&
          (sw.close > b.low || (nextBar != null && nextBar.close > b.low))
        ) {
          hasLowSweep = true;
        }
      }
    }
    const isPivotHigh =
      b.high >= sweepWindow[i - 1]!.high &&
      b.high >= sweepWindow[i - 2]!.high &&
      b.high >= sweepWindow[i + 1]!.high;
    if (isPivotHigh) {
      const scanFrom = Math.max(i + 1, recentSweepStart);
      for (let j = scanFrom; j < sweepWindow.length; j++) {
        const sw = sweepWindow[j]!;
        const nextBar = sweepWindow[j + 1];
        if (
          sw.high >= b.high + minSweepDepth &&
          (sw.close < b.high || (nextBar != null && nextBar.close < b.high))
        ) {
          hasHighSweep = true;
        }
      }
    }
  }

  // Recent MSS/CHoCH in SMC structure (within last 10 bars) or genuine swing-breaking displacement
  const recentBarFloor = Math.max(0, confirmedBars.length - 10);
  const recentStructures = ltfSmc.structure
    .slice(-4)
    .filter((s) => s.brokenIndex >= recentBarFloor);
  let hasBullDispBreak = false;
  let hasBearDispBreak = false;
  if (hasLowSweep || hasHighSweep) {
    const startIdx = Math.max(3, sweepWindow.length - 4);
    for (let k = startIdx; k < sweepWindow.length; k++) {
      const b = sweepWindow[k]!;
      const prevSlice = sweepWindow.slice(Math.max(0, k - 4), k);
      const prevHigh = Math.max(...prevSlice.map((p) => p.high));
      const prevLow = Math.min(...prevSlice.map((p) => p.low));
      if (hasLowSweep && b.close - b.open >= atr * 0.9 && b.close > prevHigh) {
        hasBullDispBreak = true;
      }
      if (hasHighSweep && b.open - b.close >= atr * 0.9 && b.close < prevLow) {
        hasBearDispBreak = true;
      }
    }
  }
  const hasBullMss =
    recentStructures.some(
      (s) => s.direction === "bull" && (s.type === "choch" || s.type === "mss" || s.type === "bos"),
    ) || hasBullDispBreak;
  const hasBearMss =
    recentStructures.some(
      (s) => s.direction === "bear" && (s.type === "choch" || s.type === "mss" || s.type === "bos"),
    ) || hasBearDispBreak;

  const setupContext: PriceActionSetupContext = {
    signalCandle,
    prevBar,
    confirmedBars,
    atr,
    atrBuffer,
    decimals,
    executionModel,
    htfBias,
    recentHigh,
    recentLow,
    priorRangeHigh,
    priorRangeLow,
    priorTrapHigh,
    priorTrapLow,
    bslTarget,
    sslTarget,
    activeBullFvgs,
    activeBearFvgs,
    activeBullObs,
    activeBearObs,
    hasLowSweep,
    hasHighSweep,
    recentLowSweepLevel: suiteSweeps.latestLowSweepExtreme,
    recentHighSweepLevel: suiteSweeps.latestHighSweepExtreme,
    hasBullMss,
    hasBearMss,
    ltfPa,
    ltfSmc,
  };

  for (const strategy of DEFAULT_PRICE_ACTION_STRATEGIES) {
    const strategyCandidates = strategy.evaluate(setupContext);
    candidates.push(...strategyCandidates);
  }

  if (input.onlySetup) {
    const kept = candidates.filter((c) => c.setup === input.onlySetup);
    candidates.length = 0;
    candidates.push(...kept);
  }

  // 6. Candidate evaluation through 9-point scorecard (Section 9.2 Gatekeeper)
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

  // Evaluate all candidates using actual ATR-adaptive 1R:2R:3R levels BEFORE scoring
  // Rank order: (1) HTF-aligned Grade A -> (2) Total Score -> (3) HTF Alignment -> (4) R:R -> (5) Setup Priority tiebreaker
  let bestCandidate: Candidate | null = null;
  let bestScorecard: PriceActionScorecardResult | null = null;
  let bestLevels: ReturnType<typeof computeAdaptiveAPlusLevels> | null = null;
  let bestRr = 0;
  let bestHtfScore = 0;

  for (const c of candidates) {
    const levels = computeAdaptiveAPlusLevels({
      symbol,
      direction: c.direction,
      entryPrice: c.entryPrice,
      structuralStopLoss: c.stopLoss,
      atr,
      decimals,
    });
    const slDist = Math.abs(c.entryPrice - levels.stopLoss);
    const tpDist = Math.abs(levels.takeProfit1 - c.entryPrice);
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
    const htfScore = scorecard.items.find((item) => item.id === "htf_structure")?.score ?? 0;

    if (!bestCandidate || !bestScorecard || !bestLevels) {
      bestCandidate = c;
      bestScorecard = scorecard;
      bestLevels = levels;
      bestRr = rr;
      bestHtfScore = htfScore;
      continue;
    }

    // 1. Qualified Grade A+ (requires score >= 8/9 and HTF aligned or neutral — blocks strictly counter-trend)
    const isCurrentA =
      scorecard.grade === "A" &&
      scorecard.totalScore >= MIN_EXECUTABLE_SCORE &&
      rr >= 1.95 &&
      htfScore >= 1;
    const isBestA =
      bestScorecard.grade === "A" &&
      bestScorecard.totalScore >= MIN_EXECUTABLE_SCORE &&
      bestRr >= 1.95 &&
      bestHtfScore >= 1;
    if (isCurrentA && !isBestA) {
      bestCandidate = c;
      bestScorecard = scorecard;
      bestLevels = levels;
      bestRr = rr;
      bestHtfScore = htfScore;
      continue;
    }
    if (!isCurrentA && isBestA) {
      continue;
    }

    // 2. Scorecard total score (quality wins over arbitrary setup priority)
    if (scorecard.totalScore > bestScorecard.totalScore) {
      bestCandidate = c;
      bestScorecard = scorecard;
      bestLevels = levels;
      bestRr = rr;
      bestHtfScore = htfScore;
      continue;
    }
    if (scorecard.totalScore < bestScorecard.totalScore) {
      continue;
    }

    // 3. HTF Alignment (aligned 2 > neutral 1 > counter 0)
    if (htfScore > bestHtfScore) {
      bestCandidate = c;
      bestScorecard = scorecard;
      bestLevels = levels;
      bestRr = rr;
      bestHtfScore = htfScore;
      continue;
    }
    if (htfScore < bestHtfScore) {
      continue;
    }

    // 4. R:R ratio
    if (rr > bestRr) {
      bestCandidate = c;
      bestScorecard = scorecard;
      bestLevels = levels;
      bestRr = rr;
      bestHtfScore = htfScore;
      continue;
    }
    if (rr < bestRr) {
      continue;
    }

    // 5. Setup Priority tiebreaker (6.6 > 6.3 > 6.1 > 6.5 > 6.2 > 6.4)
    const currentPrio = SETUP_PRIORITY[c.setup] ?? 0;
    const bestPrio = SETUP_PRIORITY[bestCandidate.setup] ?? 0;
    if (currentPrio > bestPrio) {
      bestCandidate = c;
      bestScorecard = scorecard;
      bestLevels = levels;
      bestRr = rr;
      bestHtfScore = htfScore;
    }
  }

  if (!bestCandidate || !bestScorecard || !bestLevels) {
    return emptySignal("Không chọn được setup phù hợp", "Unable to select a valid setup", htfBias);
  }

  // 7. Apply verified structural/ATR-adaptive 1R : 2R : 3R levels and balance-scaled volume
  const direction = bestCandidate.direction;
  const entryPrice = bestCandidate.entryPrice;
  const stopLoss = bestLevels.stopLoss;
  const tp1 = bestLevels.takeProfit1;
  const tp2 = bestLevels.takeProfit2;
  const entryMin =
    direction === "buy"
      ? Number(Math.max(stopLoss, Math.min(bestCandidate.entryMin, entryPrice)).toFixed(decimals))
      : Number(Math.min(bestCandidate.entryMin, entryPrice).toFixed(decimals));
  const entryMax =
    direction === "sell"
      ? Number(Math.min(stopLoss, Math.max(bestCandidate.entryMax, entryPrice)).toFixed(decimals))
      : Number(Math.max(bestCandidate.entryMax, entryPrice).toFixed(decimals));

  const slDist = Math.abs(entryPrice - stopLoss);
  const tpDist = Math.abs(tp1 - entryPrice);
  const actualRr = slDist > 0 ? Number((tpDist / slDist).toFixed(2)) : 0;

  const riskUsd = (accountBalance * riskPercent) / 100;
  const lotSize = computeRiskBasedLotSize(symbol, entryPrice, stopLoss, riskUsd);

  // 8. Gatekeeper & real-time execution status evaluation (Section 7.1, 8.2, 9.2)
  // Blocks strictly counter-trend signals (htfScore === 0) and sub-8/9 setups from becoming executable
  const isAQualified =
    bestScorecard.grade === "A" &&
    bestScorecard.totalScore >= MIN_EXECUTABLE_SCORE &&
    bestHtfScore >= 1 &&
    actualRr >= 1.95 &&
    !hasHighImpactNewsSoon;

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
      } else if (executionModel !== "confirmation" && currentPrice > entryMax) {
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
      } else if (executionModel !== "confirmation" && currentPrice < entryMin) {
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

  const { pipMultiplier } = getPipMetrics(symbol);
  let outcome: SignalOutcome | undefined = undefined;

  if (isAQualified) {
    const hitTime = rawLastBar ? rawLastBar.timestamp : now;
    const exitBarIndex = rawBars.length - 1;

    if (executionStatus === "in_profit") {
      const pips = direction === "buy"
        ? Number(((tp1 - entryPrice) * pipMultiplier).toFixed(1))
        : Number(((entryPrice - tp1) * pipMultiplier).toFixed(1));
      outcome = {
        status: "TP1_HIT",
        direction,
        hitPrice: tp1,
        hitTime,
        pnlR: actualRr,
        pips,
        exitBarIndex,
      };
    } else if (executionStatus === "invalidated") {
      const pips = direction === "buy"
        ? Number(((stopLoss - entryPrice) * pipMultiplier).toFixed(1))
        : Number(((entryPrice - stopLoss) * pipMultiplier).toFixed(1));
      outcome = {
        status: "SL_HIT",
        direction,
        hitPrice: stopLoss,
        pnlR: -1.0,
        pips,
        exitBarIndex,
      };
    } else if (executionStatus === "chased") {
      outcome = {
        status: "CHASED",
        direction,
        hitTime,
        exitBarIndex,
      };
    } else if (executionStatus === "expired") {
      outcome = {
        status: "EXPIRED",
        direction,
        hitTime,
        pnlR: 0,
        exitBarIndex,
      };
    } else if (executionStatus === "in_zone") {
      const currentDeltaPips = direction === "buy"
        ? Number(((currentPrice - entryPrice) * pipMultiplier).toFixed(1))
        : Number(((entryPrice - currentPrice) * pipMultiplier).toFixed(1));
      outcome = {
        status: "ACTIVE",
        direction,
        hitPrice: currentPrice,
        pnlR: slDist > 0 ? Number((((currentPrice - entryPrice) / slDist) * (direction === "buy" ? 1 : -1)).toFixed(2)) : 0,
        pips: currentDeltaPips,
        exitBarIndex,
      };
    } else if (executionStatus === "pending") {
      outcome = {
        status: "PENDING",
        direction,
        pnlR: 0,
      };
    }
  }

  const setupMeta = SETUP_METADATA[bestCandidate.setup];

  const winnerSetup = bestCandidate.setup;
  const result: PriceActionSignal = {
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
    entryPrice,
    entryMin,
    entryMax,
    stopLoss,
    takeProfit1: tp1,
    takeProfit2: tp2,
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
      entryPrice,
      stopLoss,
      takeProfit: tp1,
      riskRewardRatio: actualRr,
      htfTimeframe,
      htfBias,
      executable: isExecutable,
    },
    executable: isExecutable,
    notesVi: bestCandidate.notesVi,
    notesEn: bestCandidate.notesEn,
    timestamp: now,
    outcome,
  };

  if (!input.onlySetup) {
    const losers = [...new Set(candidates.map((c) => c.setup))].filter((x) => x !== winnerSetup);
    const alternatives = losers
      .map((setup) => generatePriceActionSignal({ ...input, onlySetup: setup }))
      .filter(
        (a) =>
          a.executable &&
          a.scorecard.grade === "A" &&
          a.scorecard.totalScore >= MIN_EXECUTABLE_SCORE &&
          a.setup !== "none",
      );
    if (alternatives.length > 0) result.alternatives = alternatives;
  }
  return result;
}
