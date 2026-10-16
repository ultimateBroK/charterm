import type { Mt5AccountSummary, Mt5HistoryTrade, Mt5Position } from "./types";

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
  daily: RiskMetricDetail;
  maxDrawdown: RiskMetricDetail;
  profitTarget: TargetMetricDetail;
  tradingDays: TradingDaysDetail;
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

export const FIRM_BRAND_THEMES: Record<RiskFirmId, FirmBrandTheme> = {
  ftmo: {
    firmId: "ftmo",
    firmName: "FTMO",
    shortName: "FTMO",
    accentColor: "#00d2ff",
    accentColorLight: "#0284c7",
    glowColor: "rgba(0, 210, 255, 0.22)",
    bgAccent: "bg-[#00d2ff]/10",
    borderAccent: "border-[#00d2ff]/40",
    textAccent: "text-[#00d2ff]",
    gradientTop: "from-[#00d2ff]/30 via-[#0066ff]/20 to-transparent",
  },
  goat: {
    firmId: "goat",
    firmName: "Goat Funded Trader",
    shortName: "GFT",
    accentColor: "#00e676",
    accentColorLight: "#059669",
    glowColor: "rgba(0, 230, 118, 0.22)",
    bgAccent: "bg-[#00e676]/10",
    borderAccent: "border-[#00e676]/40",
    textAccent: "text-[#00e676]",
    gradientTop: "from-[#00e676]/30 via-[#8b5cf6]/20 to-transparent",
  },
  the5ers: {
    firmId: "the5ers",
    firmName: "The 5%ers",
    shortName: "The5ers",
    accentColor: "#f59e0b",
    accentColorLight: "#d97706",
    glowColor: "rgba(245, 158, 11, 0.22)",
    bgAccent: "bg-[#f59e0b]/10",
    borderAccent: "border-[#f59e0b]/40",
    textAccent: "text-[#f59e0b]",
    gradientTop: "from-[#f59e0b]/30 via-[#d97706]/20 to-transparent",
  },
  e8: {
    firmId: "e8",
    firmName: "E8 Markets",
    shortName: "E8",
    accentColor: "#a855f7",
    accentColorLight: "#7e22ce",
    glowColor: "rgba(168, 85, 247, 0.22)",
    bgAccent: "bg-[#a855f7]/10",
    borderAccent: "border-[#a855f7]/40",
    textAccent: "text-[#a855f7]",
    gradientTop: "from-[#a855f7]/30 via-[#ec4899]/20 to-transparent",
  },
  custom: {
    firmId: "custom",
    firmName: "Tùy biến (Custom)",
    shortName: "Custom",
    accentColor: "#10b981",
    accentColorLight: "#059669",
    glowColor: "rgba(16, 185, 129, 0.22)",
    bgAccent: "bg-[#10b981]/10",
    borderAccent: "border-[#10b981]/40",
    textAccent: "text-[#10b981]",
    gradientTop: "from-[#10b981]/30 via-primary/20 to-transparent",
  },
};

// ─────────────────────────────────────────────────────────────────────────────
// PRODUCT-SPECIFIC TRADING RULES
// ─────────────────────────────────────────────────────────────────────────────

export const PRODUCT_RISK_RULES: Record<RiskAssetCategory, ProductRiskRule> = {
  forex: {
    id: "forex",
    name: "Forex Major / Minor",
    nameVi: "Ngoại hối (Forex)",
    maxLeverage: "1:100",
    maxRecommendedLots: 15.0,
    recommendedRiskPerTrade: "1.0R ($500)",
    newsRule: "Được phép giữ lệnh tin (trừ tài khoản cấm tin trước/sau 2 phút)",
    newsRuleEn: "News trading allowed (except accounts restricted ±2m around news)",
    weekendRule: "Được giữ qua tuần trên tài khoản Swing",
    weekendRuleEn: "Holding over weekend permitted on Swing accounts",
  },
  metals: {
    id: "metals",
    name: "Metals (XAUUSD Gold)",
    nameVi: "Vàng & Kim loại (XAUUSD)",
    maxLeverage: "1:30 – 1:50",
    maxRecommendedLots: 3.5,
    recommendedRiskPerTrade: "0.8R ($400)",
    newsRule: "Khuyến nghị thoát trước CPI / NFP / FOMC (giãn spread mạnh)",
    newsRuleEn: "Recommended to exit before CPI / NFP / FOMC (spread spikes)",
    weekendRule: "Nên đóng trước 04:00 sáng thứ Bảy",
    weekendRuleEn: "Close before Saturday 04:00 recommended",
  },
  indices: {
    id: "indices",
    name: "Indices (US30 / NAS100)",
    nameVi: "Chỉ số (US30 / NAS100 / SPX500)",
    maxLeverage: "1:20 – 1:50",
    maxRecommendedLots: 8.0,
    recommendedRiskPerTrade: "0.7R ($350)",
    newsRule: "Né phiên mở cửa New York 20:30 & biên bản FOMC",
    newsRuleEn: "Avoid NY open 20:30 & FOMC rate releases",
    weekendRule: "Không khuyến khích giữ lệnh qua kỳ nghỉ cuối tuần",
    weekendRuleEn: "Holding positions over weekend breaks not recommended",
  },
  crypto: {
    id: "crypto",
    name: "Crypto (BTCUSD / ETHUSD)",
    nameVi: "Tiền mã hóa (BTC / ETH)",
    maxLeverage: "1:2 – 1:5",
    maxRecommendedLots: 1.0,
    recommendedRiskPerTrade: "0.5R ($250)",
    newsRule: "Thị trường chạy 24/7 nhưng phí swap qua đêm cao",
    newsRuleEn: "24/7 market, but monitor overnight financing swap fee",
    weekendRule: "Được phép giao dịch xuyên suốt thứ 7 và Chủ Nhật",
    weekendRuleEn: "Trading fully permitted through Saturday and Sunday",
  },
};

// ─────────────────────────────────────────────────────────────────────────────
// OFFICIAL PROP FIRM ACCOUNT MODELS (OCTOBER 2026 PLAYBOOK)
// ─────────────────────────────────────────────────────────────────────────────

export const PROP_FIRM_MODELS: Record<string, PropFirmAccountModel> = {
  // ── GOAT FUNDED TRADER ──
  goat_2step_goat: {
    id: "goat_2step_goat",
    firmId: "goat",
    name: "2-Step GOAT",
    nameVi: "2-Step GOAT (8% / 6%)",
    totalSteps: 2,
    maxDailyLossPercent: 4.0,
    maxTotalLossPercent: 10.0,
    profitTargetPhase1Percent: 8.0,
    profitTargetPhase2Percent: 6.0,
    drawdownType: "static",
    drawdownTypeNameVi: "Sàn tĩnh (Static 10%)",
    minTradingDays: 3,
    minTradingDaysType: "profitable_days",
    minDailyProfitPercent: 0.5,
    resetTimeGmt: "17:00 EST (05:00 VN)",
    newsRuleVi: "Được trade tin; cap lãi 1%/lệnh quanh tin đỏ ±5p",
    minHoldingTimeVi: "Tối thiểu 1 phút (funded)",
    consistencyRuleVi: "Không áp dụng",
    descriptionVi: "Model 2 bước chủ lực GFT: Daily 4%, Max 10% static, Target P1 8%, P2 6%",
  },
  goat_2step_standard: {
    id: "goat_2step_standard",
    firmId: "goat",
    name: "2-Step Standard",
    nameVi: "2-Step Standard (10% / 5%)",
    totalSteps: 2,
    maxDailyLossPercent: 5.0,
    maxTotalLossPercent: 10.0,
    profitTargetPhase1Percent: 10.0,
    profitTargetPhase2Percent: 5.0,
    drawdownType: "static",
    drawdownTypeNameVi: "Sàn tĩnh (Static 10%)",
    minTradingDays: 3,
    minTradingDaysType: "profitable_days",
    minDailyProfitPercent: 0.5,
    resetTimeGmt: "17:00 EST (05:00 VN)",
    newsRuleVi: "Được trade tin; cap lãi 1%/lệnh quanh tin đỏ ±5p",
    minHoldingTimeVi: "Tối thiểu 1 phút (funded)",
    consistencyRuleVi: "Không áp dụng",
    descriptionVi: "Model 2 bước tiêu chuẩn: Daily 5%, Max 10% static, Target P1 10%, P2 5%",
  },
  goat_1step: {
    id: "goat_1step",
    firmId: "goat",
    name: "1-Step",
    nameVi: "1-Step (10% Target)",
    totalSteps: 1,
    maxDailyLossPercent: 3.0,
    maxTotalLossPercent: 6.0,
    profitTargetPhase1Percent: 10.0,
    drawdownType: "static",
    drawdownTypeNameVi: "Sàn tĩnh (Static 6%)",
    minTradingDays: 3,
    minTradingDaysType: "profitable_days",
    minDailyProfitPercent: 0.5,
    resetTimeGmt: "17:00 EST (05:00 VN)",
    newsRuleVi: "Cap lãi 1%/lệnh quanh tin đỏ ±5p",
    minHoldingTimeVi: "Tối thiểu 1 phút",
    consistencyRuleVi: "Không áp dụng",
    descriptionVi: "Model 1 bước GFT: Daily 3% (mua từ 01/08/2026), Max 6% static, Target 10%",
  },
  goat_blitz: {
    id: "goat_blitz",
    firmId: "goat",
    name: "GOAT BLITZ",
    nameVi: "GOAT BLITZ (3% Target)",
    totalSteps: 1,
    maxDailyLossPercent: 3.0,
    maxTotalLossPercent: 5.0,
    profitTargetPhase1Percent: 3.0,
    drawdownType: "trailing_equity",
    drawdownTypeNameVi: "Sụt giảm động (Trailing 5%)",
    minTradingDays: 5,
    minTradingDaysType: "profitable_days",
    minDailyProfitPercent: 0.5,
    resetTimeGmt: "17:00 EST (05:00 VN)",
    newsRuleVi: "Cap lãi 1%/lệnh quanh tin đỏ ±5p",
    minHoldingTimeVi: "Lỗ thả nổi chạm 2% = vi phạm vĩnh viễn",
    consistencyRuleVi: "Consistency 15%",
    descriptionVi: "Target 3%, Max loss 5% trailing, lỗ thả nổi 2% là vi phạm",
  },
  goat_instant: {
    id: "goat_instant",
    firmId: "goat",
    name: "Instant GOAT",
    nameVi: "Instant GOAT (Vào thẳng)",
    totalSteps: 0,
    maxDailyLossPercent: 3.0,
    maxTotalLossPercent: 6.0,
    profitTargetPhase1Percent: 0,
    drawdownType: "trailing_equity",
    drawdownTypeNameVi: "Trailing theo equity (6%)",
    minTradingDays: 5,
    minTradingDaysType: "profitable_days",
    minDailyProfitPercent: 0.5,
    resetTimeGmt: "17:00 EST (05:00 VN)",
    newsRuleVi: "Cap lãi 1%/lệnh quanh tin đỏ ±5p",
    minHoldingTimeVi: "Tối thiểu 1 phút",
    consistencyRuleVi: "Không áp dụng",
    descriptionVi: "Vào thẳng tài khoản chia lợi nhuận, không target, Max loss 6% trailing",
  },

  // ── FTMO ──
  ftmo_normal: {
    id: "ftmo_normal",
    firmId: "ftmo",
    name: "FTMO Normal (2-Step)",
    nameVi: "FTMO 2-Step Normal (10% / 5%)",
    totalSteps: 2,
    maxDailyLossPercent: 5.0,
    maxTotalLossPercent: 10.0,
    profitTargetPhase1Percent: 10.0,
    profitTargetPhase2Percent: 5.0,
    drawdownType: "static",
    drawdownTypeNameVi: "Sàn tĩnh (Static 10%)",
    minTradingDays: 4,
    minTradingDaysType: "trading_days",
    resetTimeGmt: "00:00 CE(S)T (05:00 - 06:00 VN)",
    newsRuleVi: "Standard cấm ±2p tin đỏ; Swing được miễn",
    minHoldingTimeVi: "Cấm giữ qua kỳ nghỉ thị trường dài hơn 2h",
    consistencyRuleVi: "Không áp dụng",
    descriptionVi: "Chuẩn FTMO: Daily 5% tính từ balance 00:00 CE(S)T, Max 10% static",
  },
  ftmo_aggressive: {
    id: "ftmo_aggressive",
    firmId: "ftmo",
    name: "FTMO Aggressive (2-Step)",
    nameVi: "FTMO 2-Step Aggressive (20% / 10%)",
    totalSteps: 2,
    maxDailyLossPercent: 10.0,
    maxTotalLossPercent: 20.0,
    profitTargetPhase1Percent: 20.0,
    profitTargetPhase2Percent: 10.0,
    drawdownType: "static",
    drawdownTypeNameVi: "Sàn tĩnh (Static 20%)",
    minTradingDays: 4,
    minTradingDaysType: "trading_days",
    resetTimeGmt: "00:00 CE(S)T (05:00 - 06:00 VN)",
    newsRuleVi: "Standard cấm ±2p tin đỏ; Swing được miễn",
    minHoldingTimeVi: "Cấm giữ qua kỳ nghỉ thị trường dài hơn 2h",
    consistencyRuleVi: "Không áp dụng",
    descriptionVi: "FTMO Aggressive: Nhân đôi giới hạn (Daily 10%, Max 20%, Target 20%/10%)",
  },
  ftmo_1step: {
    id: "ftmo_1step",
    firmId: "ftmo",
    name: "FTMO 1-Step",
    nameVi: "FTMO 1-Step (10% Target)",
    totalSteps: 1,
    maxDailyLossPercent: 3.0,
    maxTotalLossPercent: 10.0,
    profitTargetPhase1Percent: 10.0,
    drawdownType: "trailing_eod",
    drawdownTypeNameVi: "Trailing cuối ngày (EOD 10%)",
    minTradingDays: 0,
    minTradingDaysType: "none",
    resetTimeGmt: "00:00 CE(S)T (05:00 - 06:00 VN)",
    newsRuleVi: "Eval tự do",
    minHoldingTimeVi: "Không giới hạn",
    consistencyRuleVi: "Consistency 50% (Best day ≤50% tổng lãi)",
    descriptionVi: "FTMO 1 pha: Daily 3%, Max loss 10% trailing theo balance lúc 00:00 CE(S)T",
  },
  ftmo_instant: {
    id: "ftmo_instant",
    firmId: "ftmo",
    name: "FTMO Instant",
    nameVi: "FTMO Instant Account",
    totalSteps: 0,
    maxDailyLossPercent: 3.0,
    maxTotalLossPercent: 10.0,
    profitTargetPhase1Percent: 0,
    drawdownType: "trailing_equity",
    drawdownTypeNameVi: "Trailing trong ngày (Intraday 10%)",
    minTradingDays: 0,
    minTradingDaysType: "none",
    resetTimeGmt: "00:00 CE(S)T (05:00 - 06:00 VN)",
    newsRuleVi: "Cấm ±2p quanh tin đỏ",
    minHoldingTimeVi: "Trailing không reset khi rút tiền",
    consistencyRuleVi: "Consistency 30%",
    descriptionVi: "Vào thẳng tài khoản chia lãi 90%, Max loss 10% trailing realtime khi chốt lệnh",
  },

  // ── THE 5%ERS ──
  the5ers_high_stakes: {
    id: "the5ers_high_stakes",
    firmId: "the5ers",
    name: "High Stakes (New)",
    nameVi: "High Stakes New (10% / 5%)",
    totalSteps: 2,
    maxDailyLossPercent: 5.0,
    maxTotalLossPercent: 10.0,
    profitTargetPhase1Percent: 10.0,
    profitTargetPhase2Percent: 5.0,
    drawdownType: "static",
    drawdownTypeNameVi: "Sàn tĩnh (Static 10%)",
    minTradingDays: 3,
    minTradingDaysType: "profitable_days",
    minDailyProfitPercent: 0.5,
    resetTimeGmt: "00:00 server EET (04:00 - 05:00 VN)",
    newsRuleVi: "Cấm đặt/khớp lệnh trong ±2p quanh tin đỏ",
    minHoldingTimeVi: "Cấm bulk trading & one-sided bets",
    consistencyRuleVi: "Không áp dụng",
    descriptionVi: "Model 2 bước The5ers: Daily 5%, Max 10% static, Target P1 10%, P2 5%",
  },
  the5ers_high_stakes_classic: {
    id: "the5ers_high_stakes_classic",
    firmId: "the5ers",
    name: "High Stakes (Classic)",
    nameVi: "High Stakes Classic (8% / 5%)",
    totalSteps: 2,
    maxDailyLossPercent: 5.0,
    maxTotalLossPercent: 10.0,
    profitTargetPhase1Percent: 8.0,
    profitTargetPhase2Percent: 5.0,
    drawdownType: "static",
    drawdownTypeNameVi: "Sàn tĩnh (Static 10%)",
    minTradingDays: 3,
    minTradingDaysType: "profitable_days",
    minDailyProfitPercent: 0.5,
    resetTimeGmt: "00:00 server EET (04:00 - 05:00 VN)",
    newsRuleVi: "Cấm đặt/khớp lệnh trong ±2p quanh tin đỏ",
    minHoldingTimeVi: "Cấm bulk trading & one-sided bets",
    consistencyRuleVi: "Không áp dụng",
    descriptionVi: "Model Classic: Daily 5%, Max 10% static, Target P1 8%, P2 5%",
  },
  the5ers_hyper_growth: {
    id: "the5ers_hyper_growth",
    firmId: "the5ers",
    name: "Hyper Growth",
    nameVi: "Hyper Growth (1-Step · Daily Pause)",
    totalSteps: 1,
    maxDailyLossPercent: 3.0,
    maxTotalLossPercent: 6.0,
    profitTargetPhase1Percent: 10.0,
    drawdownType: "daily_pause",
    drawdownTypeNameVi: "Daily Pause 3% (Soft) · Max 6% static",
    minTradingDays: 0,
    minTradingDaysType: "none",
    resetTimeGmt: "00:00 server EET (04:00 - 05:00 VN)",
    newsRuleVi: "Cấm đặt/khớp lệnh trong ±2p quanh tin đỏ",
    minHoldingTimeVi: "Chạm 3% daily chỉ tạm dừng trong ngày, không mất tài khoản",
    consistencyRuleVi: "Không áp dụng",
    descriptionVi: "1-Step: Daily 3% (Soft pause), Max 6% static, Target 10%",
  },
  the5ers_bootcamp: {
    id: "the5ers_bootcamp",
    firmId: "the5ers",
    name: "Bootcamp (3-Step)",
    nameVi: "Bootcamp (3 Bước · 6% Target)",
    totalSteps: 3,
    maxDailyLossPercent: 3.0,
    maxTotalLossPercent: 5.0,
    profitTargetPhase1Percent: 6.0,
    profitTargetPhase2Percent: 6.0,
    profitTargetPhase3Percent: 6.0,
    drawdownType: "static",
    drawdownTypeNameVi: "Sàn tĩnh (5% eval / 4% funded)",
    minTradingDays: 0,
    minTradingDaysType: "none",
    resetTimeGmt: "00:00 server EET (04:00 - 05:00 VN)",
    newsRuleVi: "Bắt buộc có Stop Loss cho mọi vị thế",
    minHoldingTimeVi: "Eval không có daily limit; Funded có daily 3% pause",
    consistencyRuleVi: "Không áp dụng",
    descriptionVi: "Chương trình 3 bước: 6% mỗi bước, Max loss 5% static",
  },

  // ── E8 MARKETS (SimFi 2026) ──
  e8_one: {
    id: "e8_one",
    firmId: "e8",
    name: "E8 One",
    nameVi: "E8 One (1-Phase · Dynamic DD)",
    totalSteps: 1,
    maxDailyLossPercent: 4.0,
    maxTotalLossPercent: 6.0,
    profitTargetPhase1Percent: 9.0,
    drawdownType: "trailing_closed_balance",
    drawdownTypeNameVi: "Dynamic Trailing (Khoá ở vốn gốc)",
    minTradingDays: 0,
    minTradingDaysType: "none",
    resetTimeGmt: "00:00 server UTC+3 (04:00 VN)",
    newsRuleVi: "Performance cấm ±5p quanh tin đỏ",
    minHoldingTimeVi: ">50% số lệnh phải giữ trên 1 phút",
    consistencyRuleVi: "Performance: Best day ≤40% tổng lãi",
    descriptionVi: "E8 One: Target 9%, Daily 4% hard, Max loss 6% dynamic trailing theo lệnh lãi",
  },
  e8_pro: {
    id: "e8_pro",
    firmId: "e8",
    name: "E8 Pro",
    nameVi: "E8 Pro (1-Phase · Static DD)",
    totalSteps: 1,
    maxDailyLossPercent: 2.5,
    maxTotalLossPercent: 8.0,
    profitTargetPhase1Percent: 8.0,
    drawdownType: "static",
    drawdownTypeNameVi: "Sàn tĩnh (Static 8%)",
    minTradingDays: 0,
    minTradingDaysType: "none",
    resetTimeGmt: "00:00 server UTC+3 (04:00 VN)",
    newsRuleVi: "Tự do trade tin; Cap lãi 2%/ngày",
    minHoldingTimeVi: "Phần lãi vượt 2%/ngày bị hệ thống tự động xoá",
    consistencyRuleVi: "Không áp dụng consistency (Payout hằng ngày)",
    descriptionVi: "E8 Pro: Daily 2.5%, Max 8% static, Target 8%, Payout hằng ngày",
  },
  e8_signature: {
    id: "e8_signature",
    firmId: "e8",
    name: "E8 Signature",
    nameVi: "E8 Signature (1-Phase · Daily Pause)",
    totalSteps: 1,
    maxDailyLossPercent: 2.0,
    maxTotalLossPercent: 4.0,
    profitTargetPhase1Percent: 6.0,
    drawdownType: "daily_pause",
    drawdownTypeNameVi: "EOD Dynamic 4% · Daily Pause 2% (Soft)",
    minTradingDays: 0,
    minTradingDaysType: "none",
    resetTimeGmt: "00:00 server UTC+3 (04:00 VN)",
    newsRuleVi: "Tự do trade tin; Cấm giữ lệnh qua đêm/cuối tuần (tự đóng 23:00)",
    minHoldingTimeVi: "Daily Pause 2% chỉ tạm dừng đến 00:00 server",
    consistencyRuleVi: "Performance: Best day ≤35% tổng lãi",
    descriptionVi: "E8 Signature: Target 6%, Daily Pause 2% (Soft), Max loss 4% EOD dynamic",
  },
  e8_classic_legacy: {
    id: "e8_classic_legacy",
    firmId: "e8",
    name: "E8 Classic (Legacy)",
    nameVi: "E8 Classic 2-Step (Legacy 8% / 4%)",
    totalSteps: 2,
    maxDailyLossPercent: 4.0,
    maxTotalLossPercent: 8.0,
    profitTargetPhase1Percent: 8.0,
    profitTargetPhase2Percent: 4.0,
    drawdownType: "static",
    drawdownTypeNameVi: "Sàn tĩnh (Static 8%)",
    minTradingDays: 0,
    minTradingDaysType: "none",
    resetTimeGmt: "00:00 server UTC+3 (04:00 VN)",
    newsRuleVi: "Cho phép trade tin và giữ qua đêm",
    minHoldingTimeVi: "Không yêu cầu",
    consistencyRuleVi: "Không áp dụng",
    descriptionVi: "Gói 2 bước cũ của E8: Daily 4%, Max 8% static, Target P1 8%, P2 4%",
  },
};

export function getModelsForFirm(firmId: RiskFirmId): PropFirmAccountModel[] {
  return Object.values(PROP_FIRM_MODELS).filter((m) => m.firmId === firmId);
}

export function getDefaultModelIdForFirm(firmId: RiskFirmId): string {
  switch (firmId) {
    case "goat":
      return "goat_2step_goat";
    case "ftmo":
      return "ftmo_normal";
    case "the5ers":
      return "the5ers_high_stakes";
    case "e8":
      return "e8_one";
    default:
      return "goat_2step_goat";
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// PRESETS FOR GOAT FUNDED TRADER, FTMO, THE5ERS, E8 MARKETS
// ─────────────────────────────────────────────────────────────────────────────

export const RISK_GUARD_PRESETS: Record<RiskPresetId, RiskGuardConfig> = {
  // FTMO
  ftmo_p1: {
    preset: "ftmo_p1",
    firm: "ftmo",
    phase: "phase1",
    modelId: "ftmo_normal",
    presetName: "FTMO · Phase 1",
    initialBalance: 0,
    maxDailyLossPercent: 5.0,
    maxTotalLossPercent: 10.0,
    profitTargetPercent: 10.0,
    minTradingDays: 4,
    oneRAmount: 500,
    activeAssetClass: "forex",
  },
  ftmo_p2: {
    preset: "ftmo_p2",
    firm: "ftmo",
    phase: "phase2",
    modelId: "ftmo_normal",
    presetName: "FTMO · Phase 2",
    initialBalance: 0,
    maxDailyLossPercent: 5.0,
    maxTotalLossPercent: 10.0,
    profitTargetPercent: 5.0,
    minTradingDays: 4,
    oneRAmount: 500,
    activeAssetClass: "forex",
  },
  ftmo_funded: {
    preset: "ftmo_funded",
    firm: "ftmo",
    phase: "funded",
    modelId: "ftmo_normal",
    presetName: "FTMO · Funded (Real)",
    initialBalance: 0,
    maxDailyLossPercent: 5.0,
    maxTotalLossPercent: 10.0,
    profitTargetPercent: 0,
    minTradingDays: 0,
    oneRAmount: 500,
    activeAssetClass: "forex",
  },

  // GOAT FUNDED TRADER
  goat_p1: {
    preset: "goat_p1",
    firm: "goat",
    phase: "phase1",
    modelId: "goat_2step_goat",
    presetName: "Goat Funded · Phase 1",
    initialBalance: 0,
    maxDailyLossPercent: 4.0,
    maxTotalLossPercent: 10.0,
    profitTargetPercent: 8.0,
    minTradingDays: 3,
    oneRAmount: 400,
    activeAssetClass: "metals",
  },
  goat_p2: {
    preset: "goat_p2",
    firm: "goat",
    phase: "phase2",
    modelId: "goat_2step_goat",
    presetName: "Goat Funded · Phase 2",
    initialBalance: 0,
    maxDailyLossPercent: 4.0,
    maxTotalLossPercent: 10.0,
    profitTargetPercent: 6.0,
    minTradingDays: 3,
    oneRAmount: 400,
    activeAssetClass: "metals",
  },
  goat_funded: {
    preset: "goat_funded",
    firm: "goat",
    phase: "funded",
    modelId: "goat_2step_goat",
    presetName: "Goat Funded · Master",
    initialBalance: 0,
    maxDailyLossPercent: 4.0,
    maxTotalLossPercent: 10.0,
    profitTargetPercent: 0,
    minTradingDays: 0,
    oneRAmount: 400,
    activeAssetClass: "metals",
  },

  // THE 5%ERS (High Stakes)
  the5ers_p1: {
    preset: "the5ers_p1",
    firm: "the5ers",
    phase: "phase1",
    modelId: "the5ers_high_stakes_classic",
    presetName: "The5ers · High Stakes P1",
    initialBalance: 0,
    maxDailyLossPercent: 5.0,
    maxTotalLossPercent: 10.0,
    profitTargetPercent: 8.0,
    minTradingDays: 3,
    oneRAmount: 500,
    activeAssetClass: "forex",
  },
  the5ers_p2: {
    preset: "the5ers_p2",
    firm: "the5ers",
    phase: "phase2",
    modelId: "the5ers_high_stakes_classic",
    presetName: "The5ers · High Stakes P2",
    initialBalance: 0,
    maxDailyLossPercent: 5.0,
    maxTotalLossPercent: 10.0,
    profitTargetPercent: 5.0,
    minTradingDays: 3,
    oneRAmount: 500,
    activeAssetClass: "forex",
  },
  the5ers_funded: {
    preset: "the5ers_funded",
    firm: "the5ers",
    phase: "funded",
    modelId: "the5ers_high_stakes_classic",
    presetName: "The5ers · Funded Live",
    initialBalance: 0,
    maxDailyLossPercent: 5.0,
    maxTotalLossPercent: 10.0,
    profitTargetPercent: 0,
    minTradingDays: 0,
    oneRAmount: 500,
    activeAssetClass: "forex",
  },

  // E8 MARKETS
  e8_p1: {
    preset: "e8_p1",
    firm: "e8",
    phase: "phase1",
    modelId: "e8_classic_legacy",
    presetName: "E8 Markets · Phase 1",
    initialBalance: 0,
    maxDailyLossPercent: 4.0,
    maxTotalLossPercent: 8.0,
    profitTargetPercent: 8.0,
    minTradingDays: 0,
    oneRAmount: 400,
    activeAssetClass: "indices",
  },
  e8_p2: {
    preset: "e8_p2",
    firm: "e8",
    phase: "phase2",
    modelId: "e8_classic_legacy",
    presetName: "E8 Markets · Phase 2",
    initialBalance: 0,
    maxDailyLossPercent: 4.0,
    maxTotalLossPercent: 8.0,
    profitTargetPercent: 4.0,
    minTradingDays: 0,
    oneRAmount: 400,
    activeAssetClass: "indices",
  },
  e8_funded: {
    preset: "e8_funded",
    firm: "e8",
    phase: "funded",
    modelId: "e8_classic_legacy",
    presetName: "E8 Markets · Funded",
    initialBalance: 0,
    maxDailyLossPercent: 4.0,
    maxTotalLossPercent: 8.0,
    profitTargetPercent: 0,
    minTradingDays: 0,
    oneRAmount: 400,
    activeAssetClass: "indices",
  },

  // CUSTOM
  custom: {
    preset: "custom",
    firm: "custom",
    phase: "phase1",
    presetName: "Tùy biến (Custom)",
    initialBalance: 0,
    maxDailyLossPercent: 5.0,
    maxTotalLossPercent: 10.0,
    profitTargetPercent: 10.0,
    minTradingDays: 3,
    oneRAmount: 500,
    activeAssetClass: "forex",
  },
};

export const DEFAULT_RISK_GUARD_CONFIG: RiskGuardConfig = RISK_GUARD_PRESETS.ftmo_p1;

// ─────────────────────────────────────────────────────────────────────────────
// AUTOMATIC FIRM & PHASE DETECTION
// ─────────────────────────────────────────────────────────────────────────────

export function autoDetectPropFirm(account: Mt5AccountSummary): AutoDetectionResult {
  const broker = (account.broker || "").toLowerCase();
  const server = (account.server || "").toLowerCase();
  const rawName = (account.name || "").trim();
  const cleanName = rawName.toLowerCase().replace(/[-_./+]/g, " ").replace(/\s+/g, " ").trim();
  const cleanServer = server.replace(/[-_./+]/g, " ").replace(/\s+/g, " ").trim();
  const combined = `${broker} ${server} ${cleanName}`;

  let firm: RiskFirmId = "custom";
  let confidence: "high" | "medium" | "low" | "none" = "none";
  let matchedSnippet = "";

  // 1. Match Firm
  if (combined.includes("goat") || combined.includes("gft")) {
    firm = "goat";
    confidence = "high";
    matchedSnippet = "Goat Funded Trader";
  } else if (
    combined.includes("the5ers") ||
    combined.includes("5ers") ||
    combined.includes("fivepercent") ||
    combined.includes("5%ers")
  ) {
    firm = "the5ers";
    confidence = "high";
    matchedSnippet = "The 5%ers";
  } else if (
    combined.includes("e8") ||
    combined.includes("e8markets") ||
    combined.includes("e8funding") ||
    combined.includes("e8 funding")
  ) {
    firm = "e8";
    confidence = "high";
    matchedSnippet = "E8 Markets";
  } else if (combined.includes("ftmo")) {
    firm = "ftmo";
    confidence = "high";
    matchedSnippet = "FTMO";
  }

  if (firm === "custom") {
    return {
      isAutoDetected: false,
      firm: "custom",
      phase: "phase1",
      presetId: "custom",
      suggestedModelId: "goat_2step_goat",
      confidence: "none",
      detectedFrom: "Không tìm thấy tên quỹ trùng khớp",
    };
  }

  // 2. Match Phase (STRICTLY prioritize account.name, avoiding broker name words like 'funded')
  let phase: RiskPhaseId = "phase1";

  // Check Phase 2 keywords in account.name
  if (
    /\b(phase\s*3|step\s*3|p3|stage\s*3)\b/i.test(cleanName) ||
    cleanName.includes("phase 3") ||
    cleanName.includes("step 3") ||
    cleanName.includes("p3")
  ) {
    phase = "phase3";
  } else if (
    /\b(phase\s*2|step\s*2|p2|verification|stage\s*2)\b/i.test(cleanName) ||
    cleanName.includes("phase 2") ||
    cleanName.includes("step 2") ||
    cleanName.includes("p2") ||
    cleanName.includes("verification")
  ) {
    phase = "phase2";
  }
  // Check Phase 1 keywords in account.name
  else if (
    /\b(phase\s*1|step\s*1|p1|evaluation|eval|challenge|stage\s*1|trial)\b/i.test(cleanName) ||
    cleanName.includes("phase 1") ||
    cleanName.includes("step 1") ||
    cleanName.includes("p1") ||
    cleanName.includes("eval") ||
    cleanName.includes("challenge")
  ) {
    phase = "phase1";
  }
  // Check Funded keywords ONLY in account.name (never on broker name)
  else if (
    /\b(funded|master|simulated\s*funded|live\s*sim)\b/i.test(cleanName) ||
    cleanName.includes("master") ||
    cleanName.includes("funded")
  ) {
    phase = "funded";
  }
  // Fallback: Check server name (excluding the word 'funded' so Goat Funded Ltd. doesn't trigger funded phase)
  else if (
    cleanServer.includes("phase 2") ||
    cleanServer.includes("step 2") ||
    cleanServer.includes("p2") ||
    cleanServer.includes("verification")
  ) {
    phase = "phase2";
  } else if (
    cleanServer.includes("phase 1") ||
    cleanServer.includes("step 1") ||
    cleanServer.includes("p1")
  ) {
    phase = "phase1";
  } else if (
    account.isLive &&
    (cleanServer.includes("real") || cleanServer.includes("live")) &&
    !cleanServer.includes("demo")
  ) {
    phase = "funded";
  } else {
    phase = "phase1";
  }

  const presetKey = `${firm}_${phase === "phase1" ? "p1" : phase === "phase2" ? "p2" : "funded"}` as RiskPresetId;
  const targetPreset = RISK_GUARD_PRESETS[presetKey] ? presetKey : (`${firm}_p1` as RiskPresetId);
  const suggestedModelId = getDefaultModelIdForFirm(firm);

  return {
    isAutoDetected: true,
    firm,
    phase,
    presetId: targetPreset,
    suggestedModelId,
    confidence,
    detectedFrom: rawName ? `${matchedSnippet} · ${rawName}` : `${matchedSnippet} · ${account.server || account.broker}`,
  };
}

function getStatusLevel(bufferRemaining: number, maxAllowedLimit: number): RiskStatusLevel {
  if (bufferRemaining <= 0) return "breached";
  const ratio = maxAllowedLimit > 0 ? bufferRemaining / maxAllowedLimit : 1;
  if (ratio <= 0.25) return "danger";
  if (ratio <= 0.6) return "warning";
  return "safe";
}

export function snapToPropFirmTier(rawBalance: number): number {
  if (rawBalance <= 0) return 10000;
  const STANDARD_TIERS = [
    1000, 2500, 5000, 10000, 20000, 25000, 50000, 100000, 150000, 200000, 300000, 400000, 500000, 1000000,
  ];
  for (const tier of STANDARD_TIERS) {
    const diff = Math.abs(rawBalance - tier);
    if (diff / tier <= 0.015) {
      return tier;
    }
  }
  return rawBalance;
}

export function getModelDrawdownTypeName(model?: PropFirmAccountModel, locale: "vi" | "en" = "vi"): string {
  if (!model) return locale === "vi" ? "Sàn tĩnh" : "Static Drawdown";
  if (locale === "vi") return model.drawdownTypeNameVi;
  if (model.drawdownTypeNameEn) return model.drawdownTypeNameEn;
  switch (model.drawdownType) {
    case "static":
      return `Static (${model.maxTotalLossPercent}%)`;
    case "trailing_closed_balance":
      return `Trailing Closed Balance (${model.maxTotalLossPercent}%)`;
    case "trailing_eod":
      return `Trailing End-of-Day (${model.maxTotalLossPercent}%)`;
    case "trailing_equity":
      return `Trailing Equity (${model.maxTotalLossPercent}%)`;
    case "daily_pause":
      return `Daily Pause Soft Breach (${model.maxDailyLossPercent}%)`;
    default:
      return "Static Drawdown";
  }
}

export function getModelNewsRule(model?: PropFirmAccountModel, locale: "vi" | "en" = "vi"): string {
  if (!model) return locale === "vi" ? "Được trade tin" : "News trading allowed";
  if (locale === "vi") return model.newsRuleVi;
  if (model.newsRuleEn) return model.newsRuleEn;
  if (model.firmId === "goat") {
    return "News allowed; 1% profit cap on red news ±5m";
  }
  if (model.firmId === "ftmo") {
    return model.id.includes("swing") ? "Swing accounts allow news trading" : "Restricted ±2m around high-impact news";
  }
  if (model.firmId === "the5ers") {
    return "News trading permitted across all models";
  }
  if (model.firmId === "e8") {
    return "News trading permitted without restrictions";
  }
  return "News trading allowed";
}

export function getModelHoldingRule(model?: PropFirmAccountModel, locale: "vi" | "en" = "vi"): string {
  if (!model) return locale === "vi" ? "Không giới hạn" : "No restriction";
  if (locale === "vi") return model.minHoldingTimeVi || "Không giới hạn";
  if (model.minHoldingTimeEn) return model.minHoldingTimeEn;
  if (model.firmId === "goat") {
    return model.minHoldingTimeVi?.includes("1 phút") ? "Min 1 min holding (funded)" : "No restriction";
  }
  return "No restriction";
}

export function getModelResetTime(model?: PropFirmAccountModel, locale: "vi" | "en" = "vi"): string {
  if (!model) return "17:00 EST";
  if (locale === "vi") return model.resetTimeGmt;
  if (model.resetTimeEn) return model.resetTimeEn;
  return model.resetTimeGmt
    .replace("(05:00 VN)", "(22:00 UTC)")
    .replace("(06:00 VN)", "(23:00 UTC)")
    .replace("(04:00 VN)", "(21:00 UTC)");
}

export function getRiskStatusMessage(status: RiskStatusLevel, locale: "vi" | "en" = "vi"): string {
  if (locale === "vi") {
    if (status === "breached") return "Tài khoản đã vi phạm ngưỡng Drawdown quỹ!";
    if (status === "danger") return "CẢNH BÁO: Rất sát ngưỡng vi phạm, hãy giảm volume hoặc tạm dừng";
    if (status === "warning") return "Lưu ý: Đệm lỗ đã giảm dưới 60%, hãy kiểm soát rủi ro mỗi lệnh";
    return "Tất cả chỉ số rủi ro đều trong ngưỡng an toàn";
  } else {
    if (status === "breached") return "Account has breached prop firm drawdown limits!";
    if (status === "danger") return "WARNING: Close to breach threshold, reduce risk or pause";
    if (status === "warning") return "Caution: Drawdown buffer below 60%, manage risk strictly";
    return "All risk metrics are within safe limits";
  }
}

export function getProductNewsRule(rule?: ProductRiskRule, locale: "vi" | "en" = "vi"): string {
  if (!rule) return "";
  if (locale === "vi") return rule.newsRule;
  return rule.newsRuleEn || rule.newsRule;
}

export function getProductWeekendRule(rule?: ProductRiskRule, locale: "vi" | "en" = "vi"): string {
  if (!rule) return "";
  if (locale === "vi") return rule.weekendRule;
  return rule.weekendRuleEn || rule.weekendRule;
}

export function calculateRiskGuard(
  account: Mt5AccountSummary,
  history: Mt5HistoryTrade[] = [],
  positions: Mt5Position[] = [],
  customConfig?: Partial<RiskGuardConfig>,
  locale: "vi" | "en" = "vi"
): RiskGuardCalculation {
  const autoDet = autoDetectPropFirm(account);

  // Determine active firm & account model
  const activeFirm = customConfig?.firm || (autoDet.isAutoDetected ? autoDet.firm : "goat");
  const presetKey = customConfig?.preset || (autoDet.isAutoDetected ? autoDet.presetId : "goat_p2");
  const presetBaseline = RISK_GUARD_PRESETS[presetKey] || DEFAULT_RISK_GUARD_CONFIG;

  const selectedModelId =
    customConfig?.modelId ||
    presetBaseline.modelId ||
    (autoDet.isAutoDetected && autoDet.firm === activeFirm
      ? autoDet.suggestedModelId
      : getDefaultModelIdForFirm(activeFirm));
  const selectedModel = PROP_FIRM_MODELS[selectedModelId] || PROP_FIRM_MODELS[getDefaultModelIdForFirm(activeFirm)];

  const baseConfig: RiskGuardConfig = {
    ...presetBaseline,
    ...customConfig,
    firm: activeFirm,
    modelId: selectedModelId,
  };

  // Derive model rules from selected prop firm model
  if (selectedModel) {
    if (customConfig?.maxDailyLossPercent === undefined) {
      baseConfig.maxDailyLossPercent = selectedModel.maxDailyLossPercent;
    }
    if (customConfig?.maxTotalLossPercent === undefined) {
      baseConfig.maxTotalLossPercent = selectedModel.maxTotalLossPercent;
    }
    if (customConfig?.drawdownType === undefined) {
      baseConfig.drawdownType = selectedModel.drawdownType;
    }
    if (customConfig?.minTradingDays === undefined) {
      baseConfig.minTradingDays = selectedModel.minTradingDays;
    }

    // Profit target derived according to detected/selected phase
    if (
      customConfig?.customProfitTargetPercent === undefined &&
      customConfig?.customProfitTargetAmount === undefined
    ) {
      if (baseConfig.phase === "phase1") {
        baseConfig.profitTargetPercent = selectedModel.profitTargetPhase1Percent;
      } else if (baseConfig.phase === "phase2") {
        baseConfig.profitTargetPercent =
          selectedModel.profitTargetPhase2Percent !== undefined
            ? selectedModel.profitTargetPhase2Percent
            : selectedModel.profitTargetPhase1Percent;
      } else if (baseConfig.phase === "phase3") {
        baseConfig.profitTargetPercent =
          selectedModel.profitTargetPhase3Percent !== undefined
            ? selectedModel.profitTargetPhase3Percent
            : selectedModel.profitTargetPhase1Percent;
      } else {
        baseConfig.profitTargetPercent = 0; // Funded accounts don't have evaluation profit targets
      }
    }

    const phaseLabel =
      baseConfig.phase === "phase1"
        ? "Phase 1"
        : baseConfig.phase === "phase2"
        ? "Phase 2"
        : baseConfig.phase === "phase3"
        ? "Phase 3"
        : "Funded";
    baseConfig.presetName = `${selectedModel.name} · ${phaseLabel}`;
  }

  const firmTheme = FIRM_BRAND_THEMES[baseConfig.firm] || FIRM_BRAND_THEMES.custom;

  const rawInitialCap =
    customConfig?.initialBalance && customConfig.initialBalance > 0
      ? customConfig.initialBalance
      : account.initialBalance && account.initialBalance > 0
      ? account.initialBalance
      : account.balance > 0
      ? account.balance
      : baseConfig.initialBalance > 0
      ? baseConfig.initialBalance
      : 100000;

  const initialCap =
    customConfig?.initialBalance && customConfig.initialBalance > 0
      ? customConfig.initialBalance
      : snapToPropFirmTier(rawInitialCap);

  const currentEquity = Number(account.equity) || 0;
  const currentBalance = Number(account.balance) || 0;

  // 1. Starting equity for the current day
  const dailyStart =
    account.dailyStartingEquity && account.dailyStartingEquity > 0
      ? account.dailyStartingEquity
      : currentBalance;

  // 2. Today's P&L (Floating + Closed today)
  const todayPnl = currentEquity - dailyStart;

  // 3. Daily Drawdown calculations
  const maxDailyLossAmount = dailyStart * (baseConfig.maxDailyLossPercent / 100);
  const dailyBreachLevel = dailyStart - maxDailyLossAmount;
  const dailyBufferRemaining = Math.max(0, currentEquity - dailyBreachLevel);
  const dailyBufferPercent =
    maxDailyLossAmount > 0
      ? Math.max(0, Math.min(100, (dailyBufferRemaining / maxDailyLossAmount) * 100))
      : 100;
  const oneR = baseConfig.oneRAmount > 0 ? baseConfig.oneRAmount : 500;
  const remainingDailyR = dailyBufferRemaining / oneR;
  const dailyStatus = getStatusLevel(currentEquity - dailyBreachLevel, maxDailyLossAmount);

  // 4. Max Drawdown calculations (from Initial Balance)
  const maxTotalLossAmount = initialCap * (baseConfig.maxTotalLossPercent / 100);
  const maxBreachLevel = initialCap - maxTotalLossAmount;
  const maxBufferRemaining = Math.max(0, currentEquity - maxBreachLevel);
  const maxBufferPercent =
    maxTotalLossAmount > 0
      ? Math.max(0, Math.min(100, (maxBufferRemaining / maxTotalLossAmount) * 100))
      : 100;
  const remainingTotalR = maxBufferRemaining / oneR;
  const totalStatus = getStatusLevel(currentEquity - maxBreachLevel, maxTotalLossAmount);

  // 5. Profit Target calculations (supports custom dollar amount or percent saved in DB)
  const targetPercent: number =
    baseConfig.customProfitTargetPercent != null && baseConfig.customProfitTargetPercent >= 0
      ? Number(baseConfig.customProfitTargetPercent)
      : Number(baseConfig.profitTargetPercent || 0);

  const profitTargetAmount: number =
    baseConfig.customProfitTargetAmount != null && baseConfig.customProfitTargetAmount > 0
      ? Number(baseConfig.customProfitTargetAmount)
      : initialCap * (targetPercent / 100);

  const effectiveTargetPercent: number =
    initialCap > 0 && profitTargetAmount > 0 ? (profitTargetAmount / initialCap) * 100 : targetPercent;

  const currentProfit = currentEquity - initialCap;
  const progressPercent =
    profitTargetAmount > 0
      ? Math.max(0, Math.min(100, (currentProfit / profitTargetAmount) * 100))
      : targetPercent === 0
      ? 100
      : 0;
  const targetRemainingAmount = Math.max(0, profitTargetAmount - currentProfit);
  const isTargetAchieved = targetPercent === 0 || currentProfit >= profitTargetAmount;

  // 6. Minimum Trading Days / Profitable Trading Days calculation
  const tradingDaysType: MinTradingDaysType =
    selectedModel?.minTradingDaysType ||
    (baseConfig.minTradingDays === 0 ? "none" : "trading_days");
  const minRequiredDays = baseConfig.minTradingDays;
  const minDailyProfitPercent = selectedModel?.minDailyProfitPercent ?? 0.5;
  const minDailyProfitAmount = initialCap * (minDailyProfitPercent / 100);

  const dailyNetPnlByDate = new Map<string, { netPnl: number; count: number }>();
  for (const t of history) {
    if (t.closeTime) {
      const dateStr = t.closeTime.slice(0, 10);
      if (dateStr) {
        const net = (Number(t.profit) || 0) + (Number(t.swap) || 0) + (Number(t.commission) || 0);
        const existing = dailyNetPnlByDate.get(dateStr) || { netPnl: 0, count: 0 };
        dailyNetPnlByDate.set(dateStr, {
          netPnl: existing.netPnl + net,
          count: existing.count + 1,
        });
      }
    }
  }

  const qualifyingDates: string[] = [];
  if (tradingDaysType === "profitable_days") {
    for (const [dateStr, data] of dailyNetPnlByDate.entries()) {
      if (data.count >= 1 && data.netPnl >= minDailyProfitAmount) {
        qualifyingDates.push(dateStr);
      }
    }
  } else if (tradingDaysType === "trading_days") {
    for (const [dateStr, data] of dailyNetPnlByDate.entries()) {
      if (data.count >= 1) {
        qualifyingDates.push(dateStr);
      }
    }
    // Include today if there are open positions and today isn't already counted
    if (positions.length > 0) {
      const todayStr = new Date().toISOString().slice(0, 10);
      if (!qualifyingDates.includes(todayStr)) {
        qualifyingDates.push(todayStr);
      }
    }
  } else {
    // "none" - no minimum required days
    for (const [dateStr] of dailyNetPnlByDate.keys()) {
      qualifyingDates.push(dateStr);
    }
  }

  const currentDays = qualifyingDates.length;
  const isRequirementMet = minRequiredDays === 0 || currentDays >= minRequiredDays;
  const daysRemaining = Math.max(0, minRequiredDays - currentDays);

  // 7. Overall safety status & score
  let overallStatus: RiskStatusLevel = "safe";
  if (dailyStatus === "breached" || totalStatus === "breached") {
    overallStatus = "breached";
  } else if (dailyStatus === "danger" || totalStatus === "danger") {
    overallStatus = "danger";
  } else if (dailyStatus === "warning" || totalStatus === "warning") {
    overallStatus = "warning";
  }

  const safetyScore = Math.round(
    overallStatus === "breached"
      ? 0
      : Math.min(dailyBufferPercent, maxBufferPercent)
  );

  const statusMessageVi =
    overallStatus === "breached"
      ? "Tài khoản đã vi phạm ngưỡng Drawdown quỹ!"
      : overallStatus === "danger"
      ? "CẢNH BÁO: Rất sát ngưỡng vi phạm, hãy giảm volume hoặc tạm dừng"
      : overallStatus === "warning"
      ? "Lưu ý: Đệm lỗ đã giảm dưới 60%, hãy kiểm soát rủi ro mỗi lệnh"
      : "Tất cả chỉ số rủi ro đều trong ngưỡng an toàn";

  const statusMessageEn =
    overallStatus === "breached"
      ? "Account has breached prop firm drawdown limits!"
      : overallStatus === "danger"
      ? "WARNING: Near breach threshold, reduce volume or pause trading"
      : overallStatus === "warning"
      ? "Caution: Drawdown buffer dropped below 60%, manage risk strictly"
      : "All risk metrics are within safe limits";

  const statusMessage = locale === "en" ? statusMessageEn : statusMessageVi;

  const activeCategory: RiskAssetCategory = baseConfig.activeAssetClass || "forex";
  const activeProductRule = PRODUCT_RISK_RULES[activeCategory] || PRODUCT_RISK_RULES.forex;

  return {
    config: baseConfig,
    brandTheme: firmTheme,
    autoDetection: autoDet,
    selectedModel,
    accountStartingCapital: initialCap,
    currentEquity,
    currentBalance,
    todayPnl,
    daily: {
      label: "Khoảng đệm lỗ ngày (Daily DD)",
      limitPercent: baseConfig.maxDailyLossPercent,
      limitAmount: maxDailyLossAmount,
      breachThresholdLevel: dailyBreachLevel,
      bufferRemaining: dailyBufferRemaining,
      bufferPercent: dailyBufferPercent,
      remainingInR: remainingDailyR,
      status: dailyStatus,
    },
    maxDrawdown: {
      label: "Khoảng đệm lỗ tối đa (Max DD)",
      limitPercent: baseConfig.maxTotalLossPercent,
      limitAmount: maxTotalLossAmount,
      breachThresholdLevel: maxBreachLevel,
      bufferRemaining: maxBufferRemaining,
      bufferPercent: maxBufferPercent,
      remainingInR: remainingTotalR,
      status: totalStatus,
    },
    profitTarget: {
      label: "Tiến độ mục tiêu (Profit Target)",
      targetPercent: effectiveTargetPercent,
      targetAmount: profitTargetAmount,
      currentProfit,
      progressPercent,
      remainingAmount: targetRemainingAmount,
      isAchieved: isTargetAchieved,
      isCustom: Boolean(
        (baseConfig.customProfitTargetAmount != null && baseConfig.customProfitTargetAmount > 0) ||
        (baseConfig.customProfitTargetPercent != null && baseConfig.customProfitTargetPercent > 0)
      ),
    },
    tradingDays: {
      currentDays,
      minRequiredDays: baseConfig.minTradingDays,
      daysRemaining,
      isRequirementMet,
      type: tradingDaysType,
      minDailyProfitPercent: tradingDaysType === "profitable_days" ? minDailyProfitPercent : undefined,
      minDailyProfitAmount: tradingDaysType === "profitable_days" ? minDailyProfitAmount : undefined,
      qualifyingDates,
    },
    overallStatus,
    safetyScore,
    statusMessage,
    statusMessageEn,
    productRules: PRODUCT_RISK_RULES,
    activeProductRule,
  };
}
