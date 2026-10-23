import type { Mt5AccountSummary, Mt5HistoryTrade, Mt5Position } from "./types";
import type { PropFirmResetInfo } from "./prop-firm-reset";
export type { PropFirmResetInfo } from "./prop-firm-reset";

export type RiskFirmId = "goat" | "ftmo" | "the5ers" | "e8" | "custom";
export type RiskPhaseId = "phase1" | "phase2" | "phase3" | "funded";
export type RiskAssetCategory = "forex" | "metals" | "indices" | "crypto";

export type RiskPresetId =
  | "goat_p1"
  | "goat_p2"
  | "goat_funded"
  | "ftmo_p1"
  | "ftmo_p2"
  | "ftmo_funded"
  | "the5ers_p1"
  | "the5ers_p2"
  | "the5ers_funded"
  | "e8_p1"
  | "e8_p2"
  | "e8_funded"
  | "custom";

export type ProductRiskRule = {
  id: RiskAssetCategory;
  name: string;
  nameVi: string;
  maxLeverage: string;
  maxRecommendedLots: number;
  recommendedRiskPerTrade: string;
  newsRule: string;
  newsRuleEn?: string;
  weekendRule: string;
  weekendRuleEn?: string;
};

export type FirmBrandTheme = {
  firmId: RiskFirmId;
  firmName: string;
  shortName: string;
  accentColor: string; // Hex color (dark / AMOLED)
  accentColorLight?: string; // Hex color (light theme high-contrast)
  glowColor: string; // rgba
  bgAccent: string; // Tailwind class
  borderAccent: string; // Tailwind class
  textAccent: string; // Tailwind class
  gradientTop: string; // CSS gradient
};

export type DrawdownType =
  | "static"                  // Sàn cố định từ vốn gốc (Goat 2-Step, FTMO 2-Step, The5ers High Stakes)
  | "trailing_closed_balance" // Dynamic trailing theo lệnh đóng lãi, khoá ở vốn gốc (E8 One)
  | "trailing_eod"            // Trailing cuối ngày EOD (FTMO 1-Step, E8 Signature)
  | "trailing_equity"         // Trailing intraday real-time (Goat Blitz, Goat Instant, FTMO Instant)
  | "daily_pause";            // Soft breach, chỉ tạm dừng giao dịch trong ngày (The5ers Hyper Growth, E8 Signature)

export type MinTradingDaysType = "profitable_days" | "trading_days" | "none";

export interface PropFirmAccountModel {
  id: string;
  firmId: RiskFirmId;
  name: string;
  nameVi: string;
  totalSteps: number; // 0 for Instant, 1 for 1-Step, 2 for 2-Step, 3 for 3-Step
  maxDailyLossPercent: number;
  maxTotalLossPercent: number;
  profitTargetPhase1Percent: number;
  profitTargetPhase2Percent?: number;
  profitTargetPhase3Percent?: number;
  drawdownType: DrawdownType;
  drawdownTypeNameVi: string;
  drawdownTypeNameEn?: string;
  minTradingDays: number;
  minTradingDaysType?: MinTradingDaysType;
  minDailyProfitPercent?: number; // e.g. 0.5% for Goat & The5ers, 0.3% for E8 Signature
  resetTimeGmt: string;       // e.g. "17:00 EST (05:00 VN)"
  resetTimeEn?: string;
  newsRuleVi: string;         // e.g. "Cap lãi 1%/lệnh quanh tin đỏ ±5p"
  newsRuleEn?: string;
  minHoldingTimeVi?: string;  // e.g. "Tối thiểu 1 phút (funded)"
  minHoldingTimeEn?: string;
  consistencyRuleVi?: string; // e.g. "Không yêu cầu"
  consistencyRuleEn?: string;
  descriptionVi: string;
  descriptionEn?: string;
}

export type RiskGuardConfig = {
  preset: RiskPresetId;
  firm: RiskFirmId;
  phase: RiskPhaseId;
  modelId?: string; // ID of the specific account model from PROP_FIRM_MODELS
  presetName: string;
  initialBalance: number;
  maxDailyLossPercent: number; // e.g. 5.0%
  maxTotalLossPercent: number; // e.g. 10.0%
  profitTargetPercent: number; // e.g. 10.0% (0 for funded)
  customProfitTargetAmount?: number | null; // User-configured dollar target, e.g. 500, 800
  customProfitTargetPercent?: number | null; // User-configured percent target, e.g. 5.0, 8.0
  minTradingDays: number; // e.g. 4
  oneRAmount: number; // e.g. 500 ($ risk per trade)
  drawdownType?: DrawdownType;
  useHighWaterMarkForDaily?: boolean;
  activeAssetClass?: RiskAssetCategory;
};

export type RiskStatusLevel = "safe" | "warning" | "danger" | "breached";

export type RiskMetricDetail = {
  label: string;
  limitPercent: number;
  limitAmount: number;
  breachThresholdLevel: number;
  bufferRemaining: number;
  bufferPercent: number; // 0 - 100% of buffer remaining
  remainingInR: number;
  status: RiskStatusLevel;
};

export interface DailyRiskMetricDetail extends RiskMetricDetail {
  startingCapital: number;
  closedPnlToday: number;
  floatingPnlToday: number;
  todayPnl: number;
  resetInfo: PropFirmResetInfo;
  isSoftPause?: boolean;
  softPauseExplanationVi?: string;
  softPauseExplanationEn?: string;
}

export type TargetMetricDetail = {
  label: string;
  targetPercent: number;
  targetAmount: number;
  currentProfit: number;
  progressPercent: number; // 0 - 100%
  remainingAmount: number;
  isAchieved: boolean;
  isCustom?: boolean;
};

export type TradingDaysDetail = {
  currentDays: number;
  minRequiredDays: number;
  daysRemaining: number;
  isRequirementMet: boolean;
  type: MinTradingDaysType;
  minDailyProfitPercent?: number;
  minDailyProfitAmount?: number;
  qualifyingDates: string[];
  firstTradeDate?: string | null;
  firstTradeTime?: string | null;
  accountAgeDays?: number;
};

export type AutoDetectionResult = {
  isAutoDetected: boolean;
  firm: RiskFirmId;
  phase: RiskPhaseId;
  presetId: RiskPresetId;
  suggestedModelId: string;
  confidence: "high" | "medium" | "low" | "none";
  detectedFrom: string;
};

export type RiskGuardCalculation = {
  config: RiskGuardConfig;
  brandTheme: FirmBrandTheme;
  autoDetection: AutoDetectionResult;
  selectedModel?: PropFirmAccountModel;
  accountStartingCapital: number;
  currentEquity: number;
  currentBalance: number;
  todayPnl: number;
  daily: DailyRiskMetricDetail;
  resetInfo: PropFirmResetInfo;
  maxDrawdown: RiskMetricDetail;
  profitTarget: TargetMetricDetail;
  tradingDays: TradingDaysDetail;
  accountAgeDays: number;
  firstTradeDate: string | null;
  overallStatus: RiskStatusLevel;
  safetyScore: number; // 0 - 100%
  statusMessage: string;
  statusMessageEn?: string;
  productRules: Record<RiskAssetCategory, ProductRiskRule>;
  activeProductRule: ProductRiskRule;
};

// ─────────────────────────────────────────────────────────────────────────────
// FIRM BRAND THEMES (AMOLED DEEP BLACK + SIGNATURE NEON ACCENT)
// ─────────────────────────────────────────────────────────────────────────────

