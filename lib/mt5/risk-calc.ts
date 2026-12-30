import type { Mt5AccountSummary, Mt5Position, Mt5HistoryTrade } from "./types";
import {
  calculateRisk,
  type RiskStatusLevel,
  type DrawdownType,
  type RiskGuardConfig,
  type FirmBrandTheme,
  type ProductRiskRule,
  type PropFirmAccountModel,
  type RiskGuardCalculation,
  FIRM_BRAND_THEMES,
  PRODUCT_RISK_RULES,
} from "./risk-calc-constants";

export * from "./risk-calc-constants";

export function getFirmDisplayName(theme?: FirmBrandTheme, locale: "vi" | "en" = "vi"): string {
  if (!theme) return locale === "vi" ? "Tùy biến (Custom)" : "Custom";
  return locale === "vi" ? (theme.firmNameVi || theme.firmName) : (theme.firmNameEn || theme.firmName);
}

export function getFirmShortName(theme?: FirmBrandTheme, locale: "vi" | "en" = "vi"): string {
  if (!theme) return locale === "vi" ? "Tùy biến" : "Custom";
  return locale === "vi" ? (theme.shortNameVi || theme.shortName) : (theme.shortNameEn || theme.shortName);
}

export function getPresetDisplayName(
  risk: Pick<RiskGuardCalculation, "config" | "brandTheme">,
  locale: "vi" | "en" = "vi"
): string {
  const raw = (risk.config.presetName || "").trim();
  if (!raw || raw === "Tùy biến (Custom)" || raw === "Tùy biến" || raw === "Custom") {
    return getFirmDisplayName(risk.brandTheme, locale);
  }
  return raw;
}

function formatDrawdownTypeLabel(
  drawdownType: DrawdownType,
  limitPercent: number | undefined,
  locale: "vi" | "en"
): string {
  const pct = limitPercent != null && Number.isFinite(limitPercent) ? ` (${limitPercent}%)` : "";
  switch (drawdownType) {
    case "static":
      return locale === "vi" ? `Sàn tĩnh${pct ? ` (Static ${limitPercent}%)` : ""}` : `Static${pct}`;
    case "trailing_closed_balance":
      return locale === "vi" ? `Trailing Balance${pct}` : `Trailing Closed Balance${pct}`;
    case "trailing_eod":
      return locale === "vi" ? `Trailing EOD${pct}` : `Trailing End-of-Day${pct}`;
    case "trailing_equity":
      return locale === "vi" ? `Trailing Equity${pct}` : `Trailing Equity${pct}`;
    case "daily_pause":
      return locale === "vi" ? `Daily Pause (Soft${limitPercent != null ? ` ${limitPercent}%` : ""})` : `Daily Pause Soft Breach${pct}`;
    default:
      return locale === "vi" ? "Sàn tĩnh" : "Static Drawdown";
  }
}

export function getModelDrawdownTypeName(
  model?: PropFirmAccountModel,
  locale: "vi" | "en" = "vi",
  overrideLimitPercent?: number,
  overrideDrawdownType?: DrawdownType
): string {
  if (!model) {
    if (overrideDrawdownType || overrideLimitPercent !== undefined) {
      return formatDrawdownTypeLabel(overrideDrawdownType ?? "static", overrideLimitPercent, locale);
    }
    return locale === "vi" ? "Sàn tĩnh" : "Static Drawdown";
  }
  const hasOverride =
    (overrideDrawdownType !== undefined && overrideDrawdownType !== model.drawdownType) ||
    (overrideLimitPercent !== undefined && overrideLimitPercent !== model.maxTotalLossPercent);
  if (hasOverride) {
    return formatDrawdownTypeLabel(
      overrideDrawdownType ?? model.drawdownType,
      overrideLimitPercent ?? model.maxTotalLossPercent,
      locale
    );
  }
  if (locale === "vi") return model.drawdownTypeNameVi;
  if (model.drawdownTypeNameEn) return model.drawdownTypeNameEn;
  return formatDrawdownTypeLabel(model.drawdownType, model.maxTotalLossPercent, "en");
}

export function getModelNewsRule(model?: PropFirmAccountModel, locale: "vi" | "en" = "vi"): string {
  if (!model) return locale === "vi" ? "Được trade tin" : "News trading allowed";
  if (locale === "vi") return model.newsRuleVi;
  if (model.newsRuleEn) return model.newsRuleEn;
  if (model.firmId === "propr") {
    return "News trading freely permitted";
  }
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
  if (model.firmId === "propr") {
    return "No restriction; 24/7 overnight & weekend holding";
  }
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
    .replace("(04:00 VN)", "(21:00 UTC)")
    .replace("(07:00 VN)", "(07:00 ICT)");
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
  locale: "vi" | "en" = "vi",
  now: Date = new Date()
): RiskGuardCalculation {
  const result = calculateRisk({ account, history, positions, rules: customConfig, now });
  const { config, overallStatus } = result;
  const statusMessageEn =
    overallStatus === "breached"
      ? "Account has breached prop firm drawdown limits!"
      : overallStatus === "danger"
      ? "WARNING: Near breach threshold, reduce volume or pause trading"
      : overallStatus === "warning"
      ? "Caution: Drawdown buffer dropped below 60%, manage risk strictly"
      : "All risk metrics are within safe limits";

  return {
    ...result,
    brandTheme: FIRM_BRAND_THEMES[config.firm] || FIRM_BRAND_THEMES.custom,
    daily: {
      ...result.daily,
      label: locale === "en" ? "Daily Drawdown Buffer (Daily DD)" : "Khoảng đệm lỗ ngày (Daily DD)",
      softPauseExplanationVi: result.daily.isSoftPause
        ? "Chạm Daily Pause: Chỉ tạm dừng giao dịch đến 00:00 giờ server, không mất tài khoản."
        : undefined,
      softPauseExplanationEn: result.daily.isSoftPause
        ? "Daily Pause: Trading paused until 00:00 server time; account remains active."
        : undefined,
    },
    maxDrawdown: {
      ...result.maxDrawdown,
      label: locale === "en" ? "Max Drawdown Buffer (Max DD)" : "Khoảng đệm lỗ tối đa (Max DD)",
    },
    profitTarget: {
      ...result.profitTarget,
      label: locale === "en" ? "Profit Target Progress" : "Tiến độ mục tiêu (Profit Target)",
    },
    statusMessage: locale === "en" ? statusMessageEn : getRiskStatusMessage(overallStatus, "vi"),
    statusMessageEn,
    productRules: PRODUCT_RISK_RULES,
    activeProductRule: PRODUCT_RISK_RULES[config.activeAssetClass || "forex"] || PRODUCT_RISK_RULES.forex,
  };
}
