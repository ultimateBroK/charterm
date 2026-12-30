import { netTradePnl, type RiskAccount, type RiskTrade, type RiskPosition } from "./account";
import {
  type RiskResult,
  type RiskFirmId,
  type RiskPhaseId,
  type RiskPresetId,
  type MinTradingDaysType,
  type RiskStatusLevel,
  type RiskGuardConfig,
  type AutoDetectionResult,
  PROP_FIRM_MODELS,
  RISK_GUARD_PRESETS,
  type PropFirmAccountModel,
  getDefaultModelIdForFirm,
} from "./rules";
import {
  parseTradeDate,
  getPropFirmResetTimes,
  getTradingDayKey,
  calculateClosedPnlSinceReset,
} from "./prop-firm-reset";

export function calculateAccountAgeFromTrades(
  history: readonly RiskTrade[] = [],
  positions: readonly RiskPosition[] = [],
  now: Date = new Date()
): {
  accountAgeDays: number;
  firstTradeDate: string | null;
  firstTradeTime: string | null;
} {
  let earliestMs: number | null = null;
  let firstTradeTime: string | null = null;

  const consider = (timeStr?: string) => {
    if (!timeStr) return;
    const rawStr = String(timeStr).trim();
    let d = new Date(rawStr);
    if (isNaN(d.getTime())) {
      d = new Date(rawStr.replace(/\./g, "-"));
    }
    const ms = d.getTime();
    if (!isNaN(ms) && ms > 0) {
      if (earliestMs === null || ms < earliestMs) {
        earliestMs = ms;
        firstTradeTime = d.toISOString();
      }
    }
  };

  for (const t of history) {
    consider(t.openTime);
    consider(t.closeTime);
  }
  for (const p of positions) {
    consider(p.openTime);
  }

  if (earliestMs === null) {
    return {
      accountAgeDays: 0,
      firstTradeDate: null,
      firstTradeTime: null,
    };
  }

  const firstD = new Date(earliestMs);
  const dd = String(firstD.getDate()).padStart(2, "0");
  const mm = String(firstD.getMonth() + 1).padStart(2, "0");
  const yyyy = firstD.getFullYear();
  const firstTradeDate = `${dd}/${mm}/${yyyy}`;

  const firstMidnight = new Date(firstD.getFullYear(), firstD.getMonth(), firstD.getDate()).getTime();
  const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const calendarDays = Math.max(0, Math.round((todayMidnight - firstMidnight) / 86400000));
  const accountAgeDays = calendarDays === 0 ? 1 : calendarDays;

  return {
    accountAgeDays,
    firstTradeDate,
    firstTradeTime,
  };
}


export function autoDetectPropFirm(account: RiskAccount): AutoDetectionResult {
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
  if (combined.includes("propr")) {
    firm = "propr";
    confidence = "high";
    matchedSnippet = "Propr";
  } else if (combined.includes("goat") || combined.includes("gft")) {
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
      detectedFrom: "No matching prop firm detected",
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
  let suggestedModelId = getDefaultModelIdForFirm(firm);
  if (firm === "propr") {
    if (cleanName.includes("turbo")) suggestedModelId = "propr_turbo_1step";
    else if (/\bpro\b/i.test(cleanName)) suggestedModelId = "propr_pro_1step";
    else if (cleanName.includes("2 step") || cleanName.includes("2step") || phase === "phase2") {
      suggestedModelId = "propr_classic_2step";
    }
  }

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

const DEFAULT_ONE_R_PERCENT = 0.005;

/**
 * Resolves the dollar value of 1R for the account.
 * Uses 0.5% of initial capital when auto-scaled or when a legacy $100k preset default (400/500)
 * was persisted for a non-$100k account. Preserves explicit custom 1R values.
 */
export function resolveOneRAmount(
  initialCap: number,
  config?: Partial<RiskGuardConfig>
): number {
  const autoOneR = Math.max(1, Math.round(initialCap * DEFAULT_ONE_R_PERCENT * 100) / 100);
  const raw = Number(config?.oneRAmount);
  if (!Number.isFinite(raw) || raw <= 0) {
    return autoOneR;
  }
  if (config?.preset !== "custom" && initialCap !== 100000 && (raw === 400 || raw === 500)) {
    return autoOneR;
  }
  return raw;
}

function getStatusLevel(bufferRemaining: number, maxAllowedLimit: number): RiskStatusLevel {
  if (maxAllowedLimit <= 0) return "safe";
  if (bufferRemaining <= 0) return "breached";
  const ratio = bufferRemaining / maxAllowedLimit;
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

export interface RiskInput {
  account: RiskAccount;
  history?: readonly RiskTrade[];
  positions?: readonly RiskPosition[];
  rules?: Partial<RiskGuardConfig>;
  now?: Date;
}

export function calculateRisk({
  account, history = [], positions = [], rules: customConfig, now = new Date(),
}: RiskInput): RiskResult {
  const autoDet = autoDetectPropFirm(account);

  const preset = customConfig?.preset && RISK_GUARD_PRESETS[customConfig.preset];
  const model = customConfig?.modelId ? PROP_FIRM_MODELS[customConfig.modelId] : undefined;
  const activeFirm = customConfig?.firm ?? preset?.firm ?? model?.firmId ??
    (autoDet.isAutoDetected ? autoDet.firm : "goat");
  const phase = customConfig?.phase;
  const suffix = phase === "funded" ? "funded" : phase === "phase2" ? "p2" : "p1";
  const fallback: RiskPresetId = activeFirm === "custom" ? "custom"
    : !phase && autoDet.isAutoDetected && autoDet.firm === activeFirm ? autoDet.presetId
    : !phase && !customConfig?.firm && !model ? "goat_p2"
    : `${activeFirm}_${suffix}`;
  const presetBaseline = preset?.firm === activeFirm ? preset : RISK_GUARD_PRESETS[fallback];
  const selectedModel: PropFirmAccountModel | undefined = activeFirm === "custom" ? undefined
    : model?.firmId === activeFirm ? model
    : PROP_FIRM_MODELS[presetBaseline.modelId ?? getDefaultModelIdForFirm(activeFirm)];
  const selectedModelId = selectedModel?.id;

  const baseConfig: RiskGuardConfig = {
    ...presetBaseline,
    ...customConfig,
    preset: presetBaseline.preset,
    firm: activeFirm,
    modelId: selectedModel?.id ?? selectedModelId,
  };

  // Derive model rules from selected prop firm model
  if (selectedModel) {
    if (customConfig?.maxDailyLossPercent === undefined) {
      if (selectedModelId === "the5ers_bootcamp" && baseConfig.phase !== "funded") {
        baseConfig.maxDailyLossPercent = 0; // Bootcamp evaluation has no daily loss limit
      } else {
        baseConfig.maxDailyLossPercent = selectedModel.maxDailyLossPercent;
      }
    }
    if (customConfig?.maxTotalLossPercent === undefined) {
      if (selectedModelId === "the5ers_bootcamp" && baseConfig.phase === "funded") {
        baseConfig.maxTotalLossPercent = 4.0; // Bootcamp funded max loss is 4%
      } else {
        baseConfig.maxTotalLossPercent = selectedModel.maxTotalLossPercent;
      }
    }
    if (customConfig?.drawdownType === undefined) {
      baseConfig.drawdownType = selectedModel.drawdownType;
    }
    if (customConfig?.minTradingDays === undefined) {
      baseConfig.minTradingDays = selectedModel.minTradingDays;
    }

    // Profit target derived according to detected/selected phase
    const preserveExplicitTarget =
      customConfig?.profitTargetPercent !== undefined &&
      (activeFirm === "propr" || activeFirm === "custom" || customConfig.preset === "custom");

    if (
      customConfig?.customProfitTargetPercent === undefined &&
      customConfig?.customProfitTargetAmount === undefined &&
      !preserveExplicitTarget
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
    if (!(activeFirm === "propr" && customConfig?.presetName)) {
      baseConfig.presetName = `${selectedModel.name} · ${phaseLabel}`;
    }
  }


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

  // 1. Calculate prop firm reset times & closed PnL since last reset
  const resetInfo = getPropFirmResetTimes(baseConfig.firm, selectedModel, now);
  const lastResetMs = new Date(resetInfo.lastResetTime).getTime();

  const closedToday = calculateClosedPnlSinceReset(history, lastResetMs);
  const closedPnlToday = closedToday.closedPnl;
  const floatingPnlToday = Number(account.floatingProfit) || (currentEquity - currentBalance);

  // Derived starting balance: current balance minus closed profits/losses since reset
  const derivedStartingBalance = currentBalance - closedPnlToday;

  // Starting equity/balance for current trading day
  let dailyStart: number;
  if (baseConfig.firm === "goat" || baseConfig.firm === "the5ers") {
    // Goat (17:00 New York) & The5ers (00:00 EET): higher of balance and equity at reset
    const candidateEquity =
      account.dailyStartingEquity && account.dailyStartingEquity > 0
        ? account.dailyStartingEquity
        : derivedStartingBalance;
    dailyStart = Math.max(derivedStartingBalance, candidateEquity);
  } else if (baseConfig.firm === "ftmo" || baseConfig.firm === "e8") {
    // FTMO (00:00 CE(S)T) & E8 (00:00 server): starting balance at midnight reset (floating profit cannot raise floor)
    dailyStart = derivedStartingBalance;
  } else if (baseConfig.firm === "propr") {
    // Propr (00:00 UTC): starting balance + starting isolated position margin at 00:00 UTC
    dailyStart =
      account.dailyStartingEquity && account.dailyStartingEquity > 0
        ? account.dailyStartingEquity
        : derivedStartingBalance;
  } else {
    dailyStart =
      account.dailyStartingEquity && account.dailyStartingEquity > 0
        ? account.dailyStartingEquity
        : derivedStartingBalance;
  }

  // 2. Today's total P&L (Floating + Closed today)
  const todayPnl = currentEquity - dailyStart;

  // 3. Daily Drawdown calculations
  // Fixed Dollar Cap from Initial Capital: FTMO, E8, Goat 1$ Model (initialCap * %)
  // Relative Day-Start Capital: Goat (standard), The5ers, Custom (dailyStart * %)
  let maxDailyLossAmount: number;
  if (
    baseConfig.firm === "ftmo" ||
    baseConfig.firm === "e8" ||
    selectedModelId === "goat_1dollar"
  ) {
    maxDailyLossAmount = initialCap * (baseConfig.maxDailyLossPercent / 100);
  } else {
    maxDailyLossAmount = dailyStart * (baseConfig.maxDailyLossPercent / 100);
  }
  const dailyBreachLevel = dailyStart - maxDailyLossAmount;
  const dailyBufferRemaining = Math.max(0, currentEquity - dailyBreachLevel);
  const dailyBufferPercent =
    maxDailyLossAmount > 0
      ? Math.max(0, Math.min(100, (dailyBufferRemaining / maxDailyLossAmount) * 100))
      : 100;
  const oneR = resolveOneRAmount(initialCap, baseConfig);
  baseConfig.oneRAmount = oneR;
  const remainingDailyR = dailyBufferRemaining / oneR;
  const dailyStatus = getStatusLevel(currentEquity - dailyBreachLevel, maxDailyLossAmount);

  // Soft Breach / Daily Pause detection (E8 Signature 2% or The5ers Hyper Growth 3%)
  const isSoftPause =
    selectedModel?.drawdownType === "daily_pause" ||
    selectedModelId === "e8_signature" ||
    selectedModelId === "the5ers_hyper_growth";

  // 4. Max Drawdown calculations (from Initial Balance or Dynamic Trailing)
  const maxTotalLossAmount = initialCap * (baseConfig.maxTotalLossPercent / 100);
  let maxBreachLevel: number;

  const drawdownType = baseConfig.drawdownType || selectedModel?.drawdownType || "static";

  const dailyNetPnlByDate = new Map<string, { netPnl: number; count: number }>();
  for (const t of history) {
    if (t.closeTime) {
      const dateStr = getTradingDayKey(t.closeTime, baseConfig.firm, selectedModel);
      if (dateStr) {
        const net = netTradePnl(t);
        const existing = dailyNetPnlByDate.get(dateStr) || { netPnl: 0, count: 0 };
        dailyNetPnlByDate.set(dateStr, {
          netPnl: existing.netPnl + net,
          count: existing.count + 1,
        });
      }
    }
  }

  if (drawdownType === "trailing_eod") {
    const today = getTradingDayKey(now, activeFirm, selectedModel);
    let balance = initialCap;
    let peak = Math.max(initialCap, derivedStartingBalance);
    for (const day of [...dailyNetPnlByDate.keys()].sort()) {
      if (day >= today) break;
      balance += dailyNetPnlByDate.get(day)!.netPnl;
      peak = Math.max(peak, balance);
    }
    const floor = peak - maxTotalLossAmount;
    maxBreachLevel = activeFirm === "e8" ? Math.min(initialCap, floor) : floor;
  } else if (drawdownType === "trailing_closed_balance" || drawdownType === "trailing_equity") {
    const closedOnly = drawdownType === "trailing_closed_balance";
    let peak = Math.max(initialCap, currentBalance, closedOnly ? initialCap : currentEquity);
    let balance = initialCap;
    const ordered = history.map(trade => ({
      time: parseTradeDate(trade.closeTime)?.getTime(),
      pnl: netTradePnl(trade),
    })).filter(row => row.time != null).sort((a, b) => a.time! - b.time!);
    for (const row of ordered) {
      balance += row.pnl;
      peak = Math.max(peak, balance);
    }
    const floor = peak - maxTotalLossAmount;
    const capped = closedOnly || selectedModelId === "goat_instant_hero" || activeFirm === "propr";
    maxBreachLevel = capped ? Math.min(initialCap, floor) : floor;
  } else {
    // "static" (Goat 2-Step, FTMO 2-Step, The5ers High Stakes, E8 Pro)
    maxBreachLevel = initialCap - maxTotalLossAmount;
  }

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
      const todayStr = getTradingDayKey(now, baseConfig.firm, selectedModel);
      if (todayStr && !qualifyingDates.includes(todayStr)) {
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
  const { accountAgeDays, firstTradeDate, firstTradeTime } = calculateAccountAgeFromTrades(
    history,
    positions,
    now
  );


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

  return {
    config: baseConfig,
    autoDetection: autoDet,
    selectedModel,
    accountStartingCapital: initialCap,
    currentEquity,
    currentBalance,
    todayPnl,
    daily: {
      limitPercent: baseConfig.maxDailyLossPercent,
      limitAmount: maxDailyLossAmount,
      breachThresholdLevel: dailyBreachLevel,
      bufferRemaining: dailyBufferRemaining,
      bufferPercent: dailyBufferPercent,
      remainingInR: remainingDailyR,
      status: dailyStatus,
      startingCapital: dailyStart,
      closedPnlToday,
      floatingPnlToday,
      todayPnl,
      resetInfo,
      isSoftPause,
    },
    resetInfo,
    maxDrawdown: {
      limitPercent: baseConfig.maxTotalLossPercent,
      limitAmount: maxTotalLossAmount,
      breachThresholdLevel: maxBreachLevel,
      bufferRemaining: maxBufferRemaining,
      bufferPercent: maxBufferPercent,
      remainingInR: remainingTotalR,
      status: totalStatus,
    },
    profitTarget: {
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
      firstTradeDate,
      firstTradeTime,
      accountAgeDays,
    },
    accountAgeDays,
    firstTradeDate,
    overallStatus,
    safetyScore,
  };
}
