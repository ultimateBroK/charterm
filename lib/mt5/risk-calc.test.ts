import { describe, it, expect } from "../test-compat";
import {
  calculateRiskGuard,
  autoDetectPropFirm,
  RISK_GUARD_PRESETS,
  FIRM_BRAND_THEMES,
  snapToPropFirmTier,
} from "./risk-calc";
import type { Mt5AccountSummary, Mt5HistoryTrade, Mt5Position } from "./types";

describe("autoDetectPropFirm", () => {
  it("detects FTMO Phase 1 correctly from server and broker string", () => {
    const acc: Mt5AccountSummary = {
      login: 123456,
      broker: "FTMO",
      server: "FTMO-Demo",
      name: "Challenge Phase 1",
      currency: "USD",
      balance: 100000,
      equity: 100000,
      margin: 0,
      freeMargin: 100000,
      marginLevel: 0,
      floatingProfit: 0,
      leverage: 100,
      isLive: false,
      lastUpdated: new Date().toISOString(),
    };
    const detected = autoDetectPropFirm(acc);
    expect(detected.isAutoDetected).toBe(true);
    expect(detected.firm).toBe("ftmo");
    expect(detected.phase).toBe("phase1");
    expect(detected.presetId).toBe("ftmo_p1");
  });

  it("detects Goat Funded Trader Phase 2 correctly", () => {
    const acc: Mt5AccountSummary = {
      login: 987654,
      broker: "Goat Funded Trader",
      server: "GFT-Server-02",
      name: "Verification Step 2",
      currency: "USD",
      balance: 50000,
      equity: 51200,
      margin: 0,
      freeMargin: 51200,
      marginLevel: 0,
      floatingProfit: 0,
      leverage: 100,
      isLive: false,
      lastUpdated: new Date().toISOString(),
    };
    const detected = autoDetectPropFirm(acc);
    expect(detected.isAutoDetected).toBe(true);
    expect(detected.firm).toBe("goat");
    expect(detected.phase).toBe("phase2");
    expect(detected.presetId).toBe("goat_p2");
  });

  it("detects exact user account Hieu_Nguyen-Phase_2 under Goat Funded Ltd as Phase 2", () => {
    const acc: Mt5AccountSummary = {
      login: 315247013,
      name: "Hieu_Nguyen-Phase_2",
      broker: "Goat Funded Ltd.",
      server: "GoatFunded-Server",
      currency: "USD",
      balance: 9220.42,
      equity: 9220.42,
      margin: 0,
      freeMargin: 9220.42,
      marginLevel: 9999,
      floatingProfit: 0,
      leverage: 100,
      isLive: true,
      lastUpdated: new Date().toISOString(),
      initialBalance: 10000,
    };
    const detected = autoDetectPropFirm(acc);
    expect(detected.isAutoDetected).toBe(true);
    expect(detected.firm).toBe("goat");
    expect(detected.phase).toBe("phase2");
    expect(detected.presetId).toBe("goat_p2");

    // Also calculate risk guard with 2-Step GOAT model and verify 6% target
    const resultGoat = calculateRiskGuard(acc, [], [], { modelId: "goat_2step_goat" });
    expect(resultGoat.config.profitTargetPercent).toBe(6.0);
    expect(resultGoat.profitTarget.targetAmount).toBe(600); // 6% of 10,000
    expect(resultGoat.daily.limitPercent).toBe(4.0);
    expect(resultGoat.maxDrawdown.limitPercent).toBe(10.0);
    expect(resultGoat.config.drawdownType).toBe("static");

    // Compare with 2-Step Standard model (5% target in Phase 2, 5% daily loss)
    const resultStd = calculateRiskGuard(acc, [], [], { modelId: "goat_2step_standard" });
    expect(resultStd.config.profitTargetPercent).toBe(5.0);
    expect(resultStd.profitTarget.targetAmount).toBe(500); // 5% of 10,000
    expect(resultStd.daily.limitPercent).toBe(5.0);
    expect(resultStd.maxDrawdown.limitPercent).toBe(10.0);
  });

  it("detects The 5%ers Funded Live account correctly", () => {
    const acc: Mt5AccountSummary = {
      login: 445566,
      broker: "The5ers",
      server: "FivePercent-Live",
      name: "Master Funded Account",
      currency: "USD",
      balance: 100000,
      equity: 104500,
      margin: 0,
      freeMargin: 104500,
      marginLevel: 0,
      floatingProfit: 0,
      leverage: 100,
      isLive: true,
      lastUpdated: new Date().toISOString(),
    };
    const detected = autoDetectPropFirm(acc);
    expect(detected.isAutoDetected).toBe(true);
    expect(detected.firm).toBe("the5ers");
    expect(detected.phase).toBe("funded");
    expect(detected.presetId).toBe("the5ers_funded");
  });

  it("detects E8 Markets Phase 1 correctly", () => {
    const acc: Mt5AccountSummary = {
      login: 778899,
      broker: "E8 Markets",
      server: "E8Funding-Demo",
      name: "E8 Track Evaluation",
      currency: "USD",
      balance: 100000,
      equity: 100000,
      margin: 0,
      freeMargin: 100000,
      marginLevel: 0,
      floatingProfit: 0,
      leverage: 100,
      isLive: false,
      lastUpdated: new Date().toISOString(),
    };
    const detected = autoDetectPropFirm(acc);
    expect(detected.isAutoDetected).toBe(true);
    expect(detected.firm).toBe("e8");
    expect(detected.phase).toBe("phase1");
    expect(detected.presetId).toBe("e8_p1");
  });
});

describe("calculateRiskGuard with Prop Firm Presets & Product Rules", () => {
  const mockAccount: Mt5AccountSummary = {
    login: 88492015,
    name: "Prop Firm Demo Account",
    broker: "FTMO",
    server: "FTMO-Demo",
    currency: "USD",
    balance: 100000.0,
    equity: 102450.8,
    margin: 1850.0,
    freeMargin: 100600.8,
    marginLevel: 553.78,
    floatingProfit: 2450.8,
    leverage: 100,
    isLive: false,
    initialBalance: 100000.0,
    dailyStartingEquity: 100000.0,
    lastUpdated: new Date().toISOString(),
  };

  it("calculates Goat Funded Trader Phase 1 limits (4% daily, 10% max loss, 8% target)", () => {
    const result = calculateRiskGuard(mockAccount, [], [], RISK_GUARD_PRESETS.goat_p1);

    expect(result.config.firm).toBe("goat");
    expect(result.brandTheme.accentColor).toBe("#00e676");
    expect(result.daily.limitPercent).toBe(4.0);
    expect(result.daily.limitAmount).toBe(4000);
    expect(result.daily.breachThresholdLevel).toBe(96000);
    expect(result.maxDrawdown.limitPercent).toBe(10.0);
    expect(result.maxDrawdown.limitAmount).toBe(10000);
    expect(result.profitTarget.targetPercent).toBe(8.0);
    expect(result.profitTarget.targetAmount).toBe(8000);
    expect(result.config.drawdownType).toBe("static");
  });

  it("calculates E8 Markets Phase 2 limits (4% daily, 8% max loss, 4% target)", () => {
    const result = calculateRiskGuard(mockAccount, [], [], RISK_GUARD_PRESETS.e8_p2);

    expect(result.config.firm).toBe("e8");
    expect(result.brandTheme.accentColor).toBe("#a855f7");
    expect(result.profitTarget.targetPercent).toBe(4.0);
    expect(result.profitTarget.targetAmount).toBe(4000);
    expect(result.profitTarget.progressPercent).toBeCloseTo(61.27, 1);
  });

  it("attaches product rules for active asset class (e.g. metals)", () => {
    const result = calculateRiskGuard(mockAccount, [], [], {
      ...RISK_GUARD_PRESETS.goat_p1,
      activeAssetClass: "metals",
    });

    expect(result.activeProductRule.id).toBe("metals");
    expect(result.activeProductRule.maxLeverage).toBe("1:30 – 1:50");
    expect(result.activeProductRule.maxRecommendedLots).toBe(3.5);
  });

  it("allows user-set custom profit target amount and percent", () => {
    const result = calculateRiskGuard(mockAccount, [], [], {
      ...RISK_GUARD_PRESETS.goat_p2,
      customProfitTargetAmount: 800,
    });

    expect(result.profitTarget.targetAmount).toBe(800);
    expect(result.profitTarget.targetPercent).toBe(0.8); // 800 on 100k
  });

  it("derives exact rules for Goat 2-Step GOAT (8% P1, 6% P2) vs 2-Step Standard (10% P1, 5% P2)", () => {
    // 2-Step GOAT in Phase 1
    const goatP1 = calculateRiskGuard(mockAccount, [], [], {
      firm: "goat",
      phase: "phase1",
      modelId: "goat_2step_goat",
    });
    expect(goatP1.config.profitTargetPercent).toBe(8.0);
    expect(goatP1.config.maxDailyLossPercent).toBe(4.0);
    expect(goatP1.config.maxTotalLossPercent).toBe(10.0);
    expect(goatP1.config.drawdownType).toBe("static");

    // 2-Step GOAT in Phase 2
    const goatP2 = calculateRiskGuard(mockAccount, [], [], {
      firm: "goat",
      phase: "phase2",
      modelId: "goat_2step_goat",
    });
    expect(goatP2.config.profitTargetPercent).toBe(6.0);
    expect(goatP2.config.maxDailyLossPercent).toBe(4.0);
    expect(goatP2.config.maxTotalLossPercent).toBe(10.0);

    // 2-Step Standard in Phase 1
    const stdP1 = calculateRiskGuard(mockAccount, [], [], {
      firm: "goat",
      phase: "phase1",
      modelId: "goat_2step_standard",
    });
    expect(stdP1.config.profitTargetPercent).toBe(10.0);
    expect(stdP1.config.maxDailyLossPercent).toBe(5.0);

    // 2-Step Standard in Phase 2
    const stdP2 = calculateRiskGuard(mockAccount, [], [], {
      firm: "goat",
      phase: "phase2",
      modelId: "goat_2step_standard",
    });
    expect(stdP2.config.profitTargetPercent).toBe(5.0);
    expect(stdP2.config.maxDailyLossPercent).toBe(5.0);
  });

  it("derives FTMO Aggressive vs Normal parameters correctly", () => {
    const ftmoAgg = calculateRiskGuard(mockAccount, [], [], {
      firm: "ftmo",
      phase: "phase1",
      modelId: "ftmo_aggressive",
    });
    expect(ftmoAgg.config.profitTargetPercent).toBe(20.0);
    expect(ftmoAgg.config.maxDailyLossPercent).toBe(10.0);
    expect(ftmoAgg.config.maxTotalLossPercent).toBe(20.0);

    const ftmoNorm = calculateRiskGuard(mockAccount, [], [], {
      firm: "ftmo",
      phase: "phase1",
      modelId: "ftmo_normal",
    });
    expect(ftmoNorm.config.profitTargetPercent).toBe(10.0);
    expect(ftmoNorm.config.maxDailyLossPercent).toBe(5.0);
  });

  it("derives E8 One dynamic trailing drawdown and The5ers Hyper Growth daily pause", () => {
    const e8One = calculateRiskGuard(mockAccount, [], [], {
      firm: "e8",
      phase: "phase1",
      modelId: "e8_one",
    });
    expect(e8One.config.profitTargetPercent).toBe(9.0);
    expect(e8One.config.maxDailyLossPercent).toBe(4.0);
    expect(e8One.config.drawdownType).toBe("trailing_closed_balance");

    const the5ersHG = calculateRiskGuard(mockAccount, [], [], {
      firm: "the5ers",
      phase: "phase1",
      modelId: "the5ers_hyper_growth",
    });
    expect(the5ersHG.config.drawdownType).toBe("daily_pause");
    expect(the5ersHG.config.maxDailyLossPercent).toBe(3.0);
    expect(the5ersHG.config.maxTotalLossPercent).toBe(6.0);
  });

  it("snaps float account balance to clean prop firm tier (e.g. 9999.75 -> 10000)", () => {
    expect(snapToPropFirmTier(9999.75)).toBe(10000);
    expect(snapToPropFirmTier(4999.50)).toBe(5000);
    expect(snapToPropFirmTier(24998.00)).toBe(25000);
    expect(snapToPropFirmTier(99990.00)).toBe(100000);
    expect(snapToPropFirmTier(12345)).toBe(12345); // Non-tier remains intact

    // Calculate with 9999.75 float account
    const floatAccount: Mt5AccountSummary = {
      ...mockAccount,
      balance: 9959.11,
      equity: 9907.83,
      initialBalance: 9999.75,
    };
    const res = calculateRiskGuard(floatAccount, [], [], {
      firm: "goat",
      phase: "phase2",
      modelId: "goat_2step_goat",
    });

    expect(res.accountStartingCapital).toBe(10000);
    expect(res.maxDrawdown.limitAmount).toBe(1000); // exactly 10% of 10000
    expect(res.maxDrawdown.breachThresholdLevel).toBe(9000); // exactly 10000 - 1000
    expect(res.profitTarget.targetAmount).toBe(600); // exactly 6% of 10000
    expect(res.profitTarget.isCustom).toBe(false); // not custom when using model defaults
  });

  it("calculates Minimum Profitable Days for Goat: only days with net profit >= 0.5% qualify", () => {
    const acc: Mt5AccountSummary = {
      ...mockAccount,
      initialBalance: 10000,
      balance: 9906.33,
      equity: 9906.33,
    };

    // User's two actual trade days (both negative)
    const losingHistory: Mt5HistoryTrade[] = [
      {
        ticket: 1,
        symbol: "EURUSD",
        type: "BUY",
        volume: 0.1,
        openPrice: 1.08,
        closePrice: 1.076,
        profit: -40.44,
        swap: 0,
        commission: 0,
        closeTime: "2026-10-14 15:30:00",
      },
      {
        ticket: 2,
        symbol: "GBPUSD",
        type: "SELL",
        volume: 0.1,
        openPrice: 1.25,
        closePrice: 1.255,
        profit: -53.23,
        swap: 0,
        commission: 0,
        closeTime: "2026-10-15 16:00:00",
      },
    ];

    const goatRes = calculateRiskGuard(acc, losingHistory, [], {
      firm: "goat",
      phase: "phase2",
      modelId: "goat_2step_goat",
    });

    expect(goatRes.tradingDays.type).toBe("profitable_days");
    expect(goatRes.tradingDays.minRequiredDays).toBe(3);
    expect(goatRes.tradingDays.minDailyProfitPercent).toBe(0.5);
    expect(goatRes.tradingDays.minDailyProfitAmount).toBe(50); // 0.5% of 10,000 = $50
    // Neither negative day qualifies!
    expect(goatRes.tradingDays.currentDays).toBe(0);
    expect(goatRes.tradingDays.daysRemaining).toBe(3);
    expect(goatRes.tradingDays.isRequirementMet).toBe(false);

    // Now add a qualifying profitable day (+$75.00 net on 2026-10-16)
    const historyWithWin: Mt5HistoryTrade[] = [
      ...losingHistory,
      {
        ticket: 3,
        symbol: "XAUUSD",
        type: "BUY",
        volume: 0.2,
        openPrice: 2600,
        closePrice: 2608,
        profit: 80.0,
        swap: -2.0,
        commission: -3.0,
        closeTime: "2026-10-16 10:00:00",
      },
    ];

    const goatWinRes = calculateRiskGuard(acc, historyWithWin, [], {
      firm: "goat",
      phase: "phase2",
      modelId: "goat_2step_goat",
    });

    expect(goatWinRes.tradingDays.currentDays).toBe(1);
    expect(goatWinRes.tradingDays.daysRemaining).toBe(2);
    expect(goatWinRes.tradingDays.qualifyingDates).toEqual(["2026-10-16"]);

    // Compare with FTMO 2-Step (where ANY trading day counts, even losing days)
    const ftmoRes = calculateRiskGuard(acc, losingHistory, [], {
      firm: "ftmo",
      phase: "phase1",
      modelId: "ftmo_normal",
    });

    expect(ftmoRes.tradingDays.type).toBe("trading_days");
    expect(ftmoRes.tradingDays.minRequiredDays).toBe(4);
    expect(ftmoRes.tradingDays.currentDays).toBe(2); // 2 trading days regardless of profit
    expect(ftmoRes.tradingDays.daysRemaining).toBe(2);
  });
});
