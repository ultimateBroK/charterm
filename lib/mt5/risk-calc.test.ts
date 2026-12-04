import { describe, it, expect } from "../test-compat";
import {
  calculateRiskGuard,
  autoDetectPropFirm,
  resolveOneRAmount,
  RISK_GUARD_PRESETS,
  FIRM_BRAND_THEMES,
  PROP_FIRM_MODELS,
  getFirmDisplayName,
  getModelDrawdownTypeName,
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

  describe("Prop Firm Daily Reset & Playbook 2026 Engine Rules", () => {
    const baseAcc: Mt5AccountSummary = {
      login: 111222,
      broker: "FTMO",
      server: "FTMO-Demo",
      name: "Playbook Tester",
      currency: "USD",
      balance: 105000,
      equity: 105000,
      margin: 0,
      freeMargin: 105000,
      marginLevel: 0,
      floatingProfit: 0,
      leverage: 100,
      isLive: false,
      initialBalance: 100000,
      lastUpdated: new Date().toISOString(),
    };

    it("calculates FTMO daily loss as fixed dollar amount from initial balance ($5,000)", () => {
      // Account started at 100K, now balance is 105K.
      // For FTMO: 5% of initial 100K = $5,000.
      // Daily breach level = 105,000 - 5,000 = $100,000.
      const res = calculateRiskGuard(baseAcc, [], [], {
        firm: "ftmo",
        modelId: "ftmo_normal",
        maxDailyLossPercent: 5.0,
      });

      expect(res.accountStartingCapital).toBe(100000);
      expect(res.daily.startingCapital).toBe(105000);
      expect(res.daily.limitAmount).toBe(5000);
      expect(res.daily.breachThresholdLevel).toBe(100000);
      expect(res.daily.bufferRemaining).toBe(5000);
      expect(res.resetInfo.firmId).toBe("ftmo");
    });

    it("calculates Goat daily loss from day starting capital (e.g. 5% of $105,000 = $5,250)", () => {
      const goatAcc: Mt5AccountSummary = { ...baseAcc, broker: "Goat Funded Trader" };
      const res = calculateRiskGuard(goatAcc, [], [], {
        firm: "goat",
        modelId: "goat_2step_standard",
        maxDailyLossPercent: 5.0,
      });

      expect(res.daily.startingCapital).toBe(105000);
      expect(res.daily.limitAmount).toBe(5250);
      expect(res.daily.breachThresholdLevel).toBe(99750);
      expect(res.daily.bufferRemaining).toBe(5250);
      expect(res.resetInfo.firmId).toBe("goat");
    });

    it("correctly derives dailyStart and todayPnl when closed trades exist today", () => {
      // Mock now at 2026-10-16 12:00 UTC (during trading day)
      const mockNow = new Date("2026-10-16T12:00:00Z");
      // Last reset for FTMO was 2026-10-15 22:00 UTC (00:00 CEST)
      const history: Mt5HistoryTrade[] = [
        // Yesterday trade (before last reset): should NOT affect today's closed PnL
        {
          ticket: 10,
          symbol: "EURUSD",
          type: "BUY",
          profit: 500,
          closeTime: "2026-10-15T15:00:00.000Z",
        },
        // Today trade 1: -$200
        {
          ticket: 11,
          symbol: "XAUUSD",
          type: "SELL",
          profit: -200,
          swap: 0,
          commission: 0,
          closeTime: "2026-10-16T08:00:00.000Z",
        },
        // Today trade 2: -$100
        {
          ticket: 12,
          symbol: "GBPUSD",
          type: "BUY",
          profit: -100,
          swap: 0,
          commission: 0,
          closeTime: "2026-10-16T10:00:00.000Z",
        },
      ];

      // Current balance has already deducted the -$300 loss: balance = 99,700
      // Open position is currently +$100 floating profit: equity = 99,800
      const activeAcc: Mt5AccountSummary = {
        ...baseAcc,
        balance: 99700,
        equity: 99800,
        floatingProfit: 100,
      };

      const res = calculateRiskGuard(
        activeAcc,
        history,
        [{ ticket: 99, symbol: "XAUUSD", type: "BUY", volume: 0.1, openPrice: 2600, currentPrice: 2610, profit: 100 }],
        { firm: "ftmo", modelId: "ftmo_normal", maxDailyLossPercent: 5.0 },
        "vi",
        mockNow
      );

      // Closed today: -300
      expect(res.daily.closedPnlToday).toBe(-300);
      // Floating today: +100
      expect(res.daily.floatingPnlToday).toBe(100);
      // Derived starting balance: 99,700 - (-300) = 100,000
      expect(res.daily.startingCapital).toBe(100000);
      // Today PnL = currentEquity (99,800) - dailyStart (100,000) = -200
      expect(res.todayPnl).toBe(-200);
      expect(res.daily.todayPnl).toBe(-200);
      // Daily breach level = 100,000 - 5,000 = 95,000
      expect(res.daily.breachThresholdLevel).toBe(95000);
      // Remaining buffer = 99,800 - 95,000 = 4,800
      expect(res.daily.bufferRemaining).toBe(4800);
    });

    it("respects Goat Playbook rule: max(balance, equity) at 17:00 EST reset", () => {
      // At 17:00 EST yesterday, balance was 100,000 but equity was 102,000
      const goatAcc: Mt5AccountSummary = {
        ...baseAcc,
        balance: 100000,
        equity: 101000,
        dailyStartingEquity: 102000, // higher than balance
      };

      const res = calculateRiskGuard(goatAcc, [], [], {
        firm: "goat",
        modelId: "goat_2step_standard",
        maxDailyLossPercent: 5.0,
      });

      // Daily start should take 102,000 (higher of balance and equity)
      expect(res.daily.startingCapital).toBe(102000);
      expect(res.daily.limitAmount).toBe(5100); // 5% of 102,000
      expect(res.daily.breachThresholdLevel).toBe(96900); // 102,000 - 5,100
    });

    it("calculates The5ers daily loss from higher of balance and equity at 00:00 EET reset (positive floating)", () => {
      // Balance 105,000, Equity 110,000 at midnight reset
      const the5ersAcc: Mt5AccountSummary = {
        ...baseAcc,
        broker: "The 5%ers",
        balance: 105000,
        equity: 110000,
        dailyStartingEquity: 110000,
      };

      const res = calculateRiskGuard(the5ersAcc, [], [], {
        firm: "the5ers",
        modelId: "the5ers_high_stakes_classic",
        maxDailyLossPercent: 5.0,
      });

      // dailyStart should be 110,000 (max of balance 105k and equity 110k)
      expect(res.daily.startingCapital).toBe(110000);
      // maxDailyLossAmount should be 5% of 110,000 = 5,500
      expect(res.daily.limitAmount).toBe(5500);
      // dailyBreachLevel should be 110,000 - 5,500 = 104,500
      expect(res.daily.breachThresholdLevel).toBe(104500);
      // dailyBufferRemaining should be 110,000 - 104,500 = 5,500
      expect(res.daily.bufferRemaining).toBe(5500);
    });

    it("calculates The5ers daily loss when holding floating loss overnight (balance higher than equity)", () => {
      // Balance 105,000, Equity 104,000 at midnight reset
      const the5ersAcc: Mt5AccountSummary = {
        ...baseAcc,
        broker: "The 5%ers",
        balance: 105000,
        equity: 104000,
        dailyStartingEquity: 104000,
      };

      const res = calculateRiskGuard(the5ersAcc, [], [], {
        firm: "the5ers",
        modelId: "the5ers_high_stakes_classic",
        maxDailyLossPercent: 5.0,
      });

      // dailyStart should be 105,000 (higher of balance 105k and equity 104k)
      expect(res.daily.startingCapital).toBe(105000);
      // maxDailyLossAmount = 5% of 105,000 = 5,250
      expect(res.daily.limitAmount).toBe(5250);
      // dailyBreachLevel = 105,000 - 5,250 = 99,750
      expect(res.daily.breachThresholdLevel).toBe(99750);
      // dailyBufferRemaining = 104,000 - 99,750 = 4,250
      expect(res.daily.bufferRemaining).toBe(4250);
    });

    it("calculates Goat 1$ Model daily loss as static 3% of initial capital ($30 on $1,000)", () => {
      const goat1DollarAcc: Mt5AccountSummary = {
        ...baseAcc,
        broker: "Goat Funded Trader",
        initialBalance: 1000,
        balance: 1040,
        equity: 1040,
        dailyStartingEquity: 1040,
      };

      const res = calculateRiskGuard(goat1DollarAcc, [], [], {
        firm: "goat",
        modelId: "goat_1dollar",
        maxDailyLossPercent: 3.0,
      });

      // dailyStart is 1,040
      expect(res.daily.startingCapital).toBe(1040);
      // limitAmount is static $30 (3% of initial 1,000, NOT 3% of 1,040 = 31.2)
      expect(res.daily.limitAmount).toBe(30);
      // dailyBreachLevel = 1,040 - 30 = 1,010
      expect(res.daily.breachThresholdLevel).toBe(1010);
      expect(res.daily.bufferRemaining).toBe(30);
    });

    it("calculates E8 daily loss as fixed dollar amount from initial capital (e.g. 4% of $100,000 = $4,000)", () => {
      const e8Acc: Mt5AccountSummary = {
        ...baseAcc,
        broker: "E8 Markets",
        initialBalance: 100000,
        balance: 102500,
        equity: 102500,
      };

      const res = calculateRiskGuard(e8Acc, [], [], {
        firm: "e8",
        modelId: "e8_one",
        maxDailyLossPercent: 4.0,
      });

      // dailyStart is 102,500
      expect(res.daily.startingCapital).toBe(102500);
      // limitAmount is 4% of initial 100,000 = $4,000
      expect(res.daily.limitAmount).toBe(4000);
      // dailyBreachLevel = 102,500 - 4,000 = 98,500
      expect(res.daily.breachThresholdLevel).toBe(98500);
      expect(res.daily.bufferRemaining).toBe(4000);
    });

    it("FTMO rule: overnight floating profit does NOT pull up the daily floor", () => {
      // At 00:00 CE(S)T, balance was 105,000, but open trade had +2,000 floating (equity 107,000)
      const ftmoAcc: Mt5AccountSummary = {
        ...baseAcc,
        broker: "FTMO",
        balance: 105000,
        equity: 107000,
        floatingProfit: 2000,
        dailyStartingEquity: 107000, // starting equity was 107k
      };

      const res = calculateRiskGuard(ftmoAcc, [], [], {
        firm: "ftmo",
        modelId: "ftmo_normal",
        maxDailyLossPercent: 5.0,
      });

      // FTMO daily start MUST be balance (105,000), not equity (107,000)
      expect(res.daily.startingCapital).toBe(105000);
      expect(res.daily.limitAmount).toBe(5000); // 5% of initial 100,000
      expect(res.daily.breachThresholdLevel).toBe(100000); // 105,000 - 5,000 = 100,000 (NOT 102,000)
      // Buffer remaining from equity: 107,000 - 100,000 = 7,000
      expect(res.daily.bufferRemaining).toBe(7000);
    });

    it("The5ers Bootcamp: evaluation has no daily limit, funded has 3% daily limit and 4% max loss", () => {
      const evalRes = calculateRiskGuard(baseAcc, [], [], {
        firm: "the5ers",
        modelId: "the5ers_bootcamp",
        phase: "phase1",
      });
      // Eval phase: no daily loss limit
      expect(evalRes.config.maxDailyLossPercent).toBe(0);
      expect(evalRes.config.maxTotalLossPercent).toBe(5.0);

      const fundedRes = calculateRiskGuard(baseAcc, [], [], {
        firm: "the5ers",
        modelId: "the5ers_bootcamp",
        phase: "funded",
      });
      // Funded phase: 3% daily pause, 4% max loss
      expect(fundedRes.config.maxDailyLossPercent).toBe(3.0);
      expect(fundedRes.config.maxTotalLossPercent).toBe(4.0);
    });

    it("E8 One Dynamic Trailing: floor moves up with closed profits and locks at initial capital", () => {
      // Case 1: Initial state ($100k capital, $100k balance)
      const res1 = calculateRiskGuard(
        { ...baseAcc, balance: 100000, equity: 100000, initialBalance: 100000 },
        [],
        [],
        { firm: "e8", modelId: "e8_one" }
      );
      // 6% max loss on 100k = floor 94,000
      expect(res1.maxDrawdown.breachThresholdLevel).toBe(94000);

      // Case 2: In profit ($103,000 closed balance)
      const res2 = calculateRiskGuard(
        { ...baseAcc, balance: 103000, equity: 103000, initialBalance: 100000 },
        [],
        [],
        { firm: "e8", modelId: "e8_one" }
      );
      // Dynamic floor: 103,000 - 6,000 = 97,000
      expect(res2.maxDrawdown.breachThresholdLevel).toBe(97000);

      // Case 3: High profit ($108,000 closed balance) -> locks at initial capital ($100,000)
      const res3 = calculateRiskGuard(
        { ...baseAcc, balance: 108000, equity: 108000, initialBalance: 100000 },
        [],
        [],
        { firm: "e8", modelId: "e8_one" }
      );
      // Dynamic floor: 108,000 - 6,000 = 102,000, but locked at initialCap (100,000)
      expect(res3.maxDrawdown.breachThresholdLevel).toBe(100000);
    });

    it("FTMO 1-Step: trailing EOD floor moves up with profit and does NOT lock at initial capital", () => {
      const res = calculateRiskGuard(
        { ...baseAcc, balance: 115000, equity: 115000, initialBalance: 100000 },
        [],
        [],
        { firm: "ftmo", modelId: "ftmo_1step" }
      );
      // 10% on 100k = $10,000. Floor at 115,000 EOD balance: 115,000 - 10,000 = 105,000 (no lock)
      expect(res.maxDrawdown.breachThresholdLevel).toBe(105000);
    });

    it("flags Soft Breach / Daily Pause for E8 Signature and The5ers Hyper Growth", () => {
      const e8Sig = calculateRiskGuard(baseAcc, [], [], {
        firm: "e8",
        modelId: "e8_signature",
      });
      expect(e8Sig.daily.isSoftPause).toBe(true);
      expect(e8Sig.daily.softPauseExplanationVi).toContain("Daily Pause");

      const the5ersHG = calculateRiskGuard(baseAcc, [], [], {
        firm: "the5ers",
        modelId: "the5ers_hyper_growth",
      });
      expect(the5ersHG.daily.isSoftPause).toBe(true);

      const ftmoNormal = calculateRiskGuard(baseAcc, [], [], {
        firm: "ftmo",
        modelId: "ftmo_normal",
      });
      expect(ftmoNormal.daily.isSoftPause).toBe(false);
    });
  });

  describe("1R scaling & non-daily-limit status guards", () => {
    const tenKAcc: Mt5AccountSummary = {
      login: 555666,
      broker: "Goat Funded Trader",
      server: "GoatFunded-Server",
      name: "Goat 10K Phase 1",
      currency: "USD",
      balance: 10476.1,
      equity: 10476.1,
      margin: 0,
      freeMargin: 10476.1,
      marginLevel: 0,
      floatingProfit: 0,
      leverage: 100,
      isLive: false,
      initialBalance: 10000,
      lastUpdated: "2026-12-01T21:10:00.000Z",
    };

    it("scales 1R to 0.5% of account capital and overrides legacy $100k defaults (400/500) on non-$100k accounts", () => {
      expect(resolveOneRAmount(10000, { preset: "goat_p1", oneRAmount: 0 })).toBe(50);
      expect(resolveOneRAmount(10000, { preset: "goat_p1", oneRAmount: 400 })).toBe(50);
      expect(resolveOneRAmount(100000, { preset: "goat_p1", oneRAmount: 0 })).toBe(500);
      expect(resolveOneRAmount(1000, { preset: "goat_p1", oneRAmount: 0 })).toBe(5);

      // Explicit custom 1R is preserved verbatim
      expect(resolveOneRAmount(10000, { preset: "custom", oneRAmount: 100 })).toBe(100);
      expect(resolveOneRAmount(10000, { preset: "custom", oneRAmount: 400 })).toBe(400);
    });

    it("computes accurate R-multiples and warning status for 10K Goat Phase 1 mid-day drawdown", () => {
      const now = new Date("2026-12-01T21:10:00.000Z"); // 16:10 EST (50m before 17:00 EST reset)
      const history: Mt5HistoryTrade[] = [
        {
          ticket: 101,
          symbol: "XAUUSD",
          type: "BUY",
          volume: 0.1,
          openPrice: 2600,
          closePrice: 2650,
          profit: 721.86,
          openTime: "2026-10-15T10:00:00.000Z",
          closeTime: "2026-10-15T12:00:00.000Z",
        },
        {
          ticket: 102,
          symbol: "XAUUSD",
          type: "SELL",
          volume: 0.1,
          openPrice: 2650,
          closePrice: 2675,
          profit: -245.76,
          swap: 0,
          commission: 0,
          openTime: "2026-12-01T14:00:00.000Z",
          closeTime: "2026-12-01T15:00:00.000Z",
        },
      ];

      // Simulate persisted legacy preset config still having oneRAmount: 400
      const res = calculateRiskGuard(
        tenKAcc,
        history,
        [],
        { ...RISK_GUARD_PRESETS.goat_p1, oneRAmount: 400 },
        "en",
        now
      );

      expect(res.config.oneRAmount).toBe(50);
      expect(res.daily.closedPnlToday).toBe(-245.76);
      expect(res.daily.limitAmount).toBeCloseTo(428.87, 2);
      expect(res.daily.bufferRemaining).toBeCloseTo(183.11, 2);
      expect(res.daily.bufferPercent).toBeCloseTo(42.7, 1);
      expect(res.daily.status).toBe("warning");
      expect(res.overallStatus).toBe("warning");
      expect(res.daily.remainingInR).toBeCloseTo(3.66, 2);
      expect(res.maxDrawdown.remainingInR).toBeCloseTo(29.52, 2);
      expect(res.accountAgeDays).toBe(47);
    });

    it("scales Goat 1$ model ($1,000) 1R to $5", () => {
      const goat1DollarAcc: Mt5AccountSummary = {
        ...tenKAcc,
        initialBalance: 1000,
        balance: 1000,
        equity: 1000,
      };
      const res = calculateRiskGuard(goat1DollarAcc, [], [], {
        firm: "goat",
        modelId: "goat_1dollar",
        maxDailyLossPercent: 3.0,
      });

      expect(res.config.oneRAmount).toBe(5);
      expect(res.daily.limitAmount).toBe(30);
      expect(res.daily.remainingInR).toBe(6);
    });

    it("never marks daily status as breached when maxDailyLossPercent is 0 (The5ers Bootcamp evaluation)", () => {
      const res = calculateRiskGuard(
        { ...tenKAcc, balance: 10000, equity: 10000, floatingProfit: 0 },
        [],
        [],
        {
          firm: "the5ers",
          modelId: "the5ers_bootcamp",
          phase: "phase1",
        }
      );

      expect(res.daily.limitAmount).toBe(0);
      expect(res.daily.status).toBe("safe");
      expect(res.overallStatus).toBe("safe");
    });
  });

  describe("Propr.xyz Rules & Bilingual Labels", () => {
    const proprAcc: Mt5AccountSummary = {
      login: 39050860,
      broker: "Propr (Hyperliquid)",
      server: "Propr-Challenge-Live",
      name: "Fighting · Phase 1",
      currency: "USDC",
      balance: 5000,
      equity: 5000,
      margin: 0,
      freeMargin: 5000,
      marginLevel: 0,
      floatingProfit: 0,
      leverage: 10,
      isLive: true,
      initialBalance: 5000,
      dailyStartingEquity: 5000,
      lastUpdated: "2026-12-04T20:21:00.000Z",
    };

    it("auto-detects Propr accounts and maps official Propr models", () => {
      const det = autoDetectPropFirm(proprAcc);
      expect(det.isAutoDetected).toBe(true);
      expect(det.firm).toBe("propr");
      expect(det.phase).toBe("phase1");
      expect(det.presetId).toBe("propr_p1");
      expect(det.suggestedModelId).toBe("propr_classic_1step");

      const turbo = calculateRiskGuard(proprAcc, [], [], {
        firm: "propr",
        modelId: "propr_turbo_1step",
        phase: "phase1",
      }, "en");
      expect(turbo.daily.limitPercent).toBe(3.0);
      expect(turbo.maxDrawdown.limitPercent).toBe(3.0);
      expect(turbo.profitTarget.targetPercent).toBe(9.0);
      expect(turbo.resetInfo.resetTimeFormatted).toBe("00:00 UTC (07:00 VN)");
    });

    it("preserves live Propr custom target & caps Propr Classic 2-Step trailing floor at initial balance", () => {
      const customPropr = calculateRiskGuard(proprAcc, [], [], {
        preset: "propr_p1",
        firm: "propr",
        phase: "phase1",
        modelId: "propr_classic_1step",
        presetName: "Propr Fighting · Phase 1",
        initialBalance: 5000,
        maxDailyLossPercent: 3,
        maxTotalLossPercent: 6,
        profitTargetPercent: 8,
        drawdownType: "static",
      }, "en");
      expect(customPropr.profitTarget.targetPercent).toBe(8);
      expect(customPropr.profitTarget.targetAmount).toBe(400);
      expect(customPropr.config.presetName).toBe("Propr Fighting · Phase 1");

      const twoStepHigh = calculateRiskGuard(
        { ...proprAcc, balance: 5500, equity: 5500 },
        [],
        [],
        { firm: "propr", modelId: "propr_classic_2step", phase: "phase1" },
        "en"
      );
      // 8% of 5000 = 400. At 5500 HWM, dynamic floor = 5100, capped at initial balance 5000
      expect(twoStepHigh.maxDrawdown.breachThresholdLevel).toBe(5000);
    });

    it("localizes firm brand name and drawdown labels consistently in EN and VI", () => {
      expect(getFirmDisplayName(FIRM_BRAND_THEMES.custom, "en")).toBe("Custom");
      expect(getFirmDisplayName(FIRM_BRAND_THEMES.custom, "vi")).toBe("Tùy biến (Custom)");
      expect(getFirmDisplayName(FIRM_BRAND_THEMES.propr, "en")).toBe("Propr");
      expect(
        getModelDrawdownTypeName(PROP_FIRM_MODELS.propr_classic_1step, "en", 8, "static")
      ).toBe("Static (8%)");
      expect(
        getModelDrawdownTypeName(PROP_FIRM_MODELS.propr_classic_1step, "vi", 8, "static")
      ).toBe("Sàn tĩnh (Static 8%)");
    });
  });
});
