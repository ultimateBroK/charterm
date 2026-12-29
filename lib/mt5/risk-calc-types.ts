import type { RiskFirmId, RiskAssetCategory, RiskMetric, DailyRiskMetric, TargetMetric, RiskResult } from "@charterm/risk";
export type {
  RiskFirmId, RiskPhaseId, RiskAssetCategory, RiskPresetId, DrawdownType,
  MinTradingDaysType, PropFirmAccountModel, RiskGuardConfig, RiskStatusLevel,
  TradingDaysDetail, AutoDetectionResult, PropFirmResetInfo,
} from "@charterm/risk";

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
  firmNameVi?: string;
  firmNameEn?: string;
  shortName: string;
  shortNameVi?: string;
  shortNameEn?: string;
  accentColor: string; // Hex color (dark / AMOLED)
  accentColorLight?: string; // Hex color (light theme high-contrast)
  glowColor: string; // rgba
  bgAccent: string; // Tailwind class
  borderAccent: string; // Tailwind class
  textAccent: string; // Tailwind class
  gradientTop: string; // CSS gradient
};

export type RiskMetricDetail = RiskMetric & { label: string };
export type DailyRiskMetricDetail = DailyRiskMetric & {
  label: string;
  softPauseExplanationVi?: string;
  softPauseExplanationEn?: string;
};
export type TargetMetricDetail = TargetMetric & { label: string };

export type RiskGuardCalculation = RiskResult & {
  brandTheme: FirmBrandTheme;
  daily: DailyRiskMetricDetail;
  maxDrawdown: RiskMetricDetail;
  profitTarget: TargetMetricDetail;
  statusMessage: string;
  statusMessageEn?: string;
  productRules: Record<RiskAssetCategory, ProductRiskRule>;
  activeProductRule: ProductRiskRule;
};
