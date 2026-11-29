import { describe, expect, it } from "bun:test";
import {
  analyzeBehavioralBiases,
  getTradeDurationMinutes,
  parseDateMs,
  getNetTradePnl,
  SAMPLE_BEHAVIORAL_TRADES,
  SAMPLE_BEHAVIORAL_JOURNAL,
} from "./behavioral-bias-engine";
import type { Mt5HistoryTrade } from "@/lib/mt5/types";

describe("behavioral-bias-engine", () => {
  describe("time & pnl helpers", () => {
    it("parses ISO and timestamp formats reliably", () => {
      const ms = parseDateMs("2026-10-15T14:00:00.000Z");
      expect(ms).toBe(new Date("2026-10-15T14:00:00.000Z").getTime());
      expect(parseDateMs(1728998400000)).toBe(1728998400000);
      expect(parseDateMs(undefined)).toBe(0);
    });

    it("calculates correct duration in minutes", () => {
      const t: Mt5HistoryTrade = {
        ticket: 1,
        symbol: "XAUUSD",
        type: "BUY",
        volume: 0.1,
        openPrice: 2600,
        closePrice: 2610,
        profit: 100,
        swap: 0,
        commission: 0,
        openTime: "2026-10-15T10:00:00.000Z",
        closeTime: "2026-10-15T10:45:00.000Z",
      };
      expect(getTradeDurationMinutes(t)).toBe(45);
    });

    it("calculates net PnL including swap and commission", () => {
      const t: Mt5HistoryTrade = {
        ticket: 1,
        symbol: "EURUSD",
        type: "BUY",
        volume: 0.5,
        openPrice: 1.08,
        closePrice: 1.082,
        profit: 100,
        swap: -2.5,
        commission: -5.0,
        closeTime: "2026-10-15T10:00:00.000Z",
      };
      expect(getNetTradePnl(t)).toBe(92.5);
    });
  });

  describe("Disposition Effect Ratio", () => {
    it("flags severe warning when loss holding time is more than double win holding time", () => {
      const trades: Mt5HistoryTrade[] = [
        // 1 Win held for 20 minutes (+$100)
        {
          ticket: 101,
          symbol: "XAUUSD",
          type: "BUY",
          volume: 0.2,
          openPrice: 2600,
          closePrice: 2605,
          profit: 100,
          swap: 0,
          commission: 0,
          openTime: "2026-10-15T10:00:00.000Z",
          closeTime: "2026-10-15T10:20:00.000Z",
        },
        // 1 Loss held for 120 minutes (-$200)
        {
          ticket: 102,
          symbol: "XAUUSD",
          type: "BUY",
          volume: 0.2,
          openPrice: 2610,
          closePrice: 2600,
          profit: -200,
          swap: 0,
          commission: 0,
          openTime: "2026-10-15T11:00:00.000Z",
          closeTime: "2026-10-15T13:00:00.000Z",
        },
      ];

      const report = analyzeBehavioralBiases(trades, {});
      expect(report.biasMetrics.disposition.avgWinDurationMin).toBe(20);
      expect(report.biasMetrics.disposition.avgLossDurationMin).toBe(120);
      expect(report.biasMetrics.disposition.ratio).toBe(6.0);
      expect(report.biasMetrics.disposition.severity).toBe("severe");
      expect(report.biasMetrics.overallDisciplineScore).toBeLessThan(70);
    });

    it("evaluates as healthy low severity when holding winners longer than losers", () => {
      const trades: Mt5HistoryTrade[] = [
        // Win held 90 minutes
        {
          ticket: 201,
          symbol: "EURUSD",
          type: "BUY",
          volume: 0.5,
          openPrice: 1.08,
          closePrice: 1.09,
          profit: 500,
          swap: 0,
          commission: 0,
          openTime: "2026-10-15T08:00:00.000Z",
          closeTime: "2026-10-15T09:30:00.000Z",
        },
        // Loss cut quick in 15 minutes
        {
          ticket: 202,
          symbol: "EURUSD",
          type: "SELL",
          volume: 0.5,
          openPrice: 1.09,
          closePrice: 1.092,
          profit: -100,
          swap: 0,
          commission: 0,
          openTime: "2026-10-15T10:00:00.000Z",
          closeTime: "2026-10-15T10:15:00.000Z",
        },
      ];

      const report = analyzeBehavioralBiases(trades, {});
      expect(report.biasMetrics.disposition.ratio).toBeLessThanOrEqual(1.0);
      expect(report.biasMetrics.disposition.severity).toBe("low");
    });
  });

  describe("Revenge Trading & Lot Escalation", () => {
    it("detects trade opened within 15 minutes of a loss with lot scaling", () => {
      const trades: Mt5HistoryTrade[] = [
        // Losing trade closing at 14:00
        {
          ticket: 301,
          symbol: "XAUUSD",
          type: "BUY",
          volume: 0.5,
          openPrice: 2650,
          closePrice: 2640,
          profit: -500,
          swap: 0,
          commission: 0,
          openTime: "2026-10-15T13:30:00.000Z",
          closeTime: "2026-10-15T14:00:00.000Z",
        },
        // Revenge trade opened at 14:05 (5 mins later) with lot size 1.0 (2x scaling)
        {
          ticket: 302,
          symbol: "XAUUSD",
          type: "SELL",
          volume: 1.0,
          openPrice: 2640,
          closePrice: 2635,
          profit: -500,
          swap: 0,
          commission: 0,
          openTime: "2026-10-15T14:05:00.000Z",
          closeTime: "2026-10-15T14:20:00.000Z",
        },
      ];

      const report = analyzeBehavioralBiases(trades, {});
      expect(report.biasMetrics.revenge.incidentCount).toBe(1);
      expect(report.biasMetrics.revenge.lotEscalationCount).toBe(1);
      expect(report.biasMetrics.revenge.severity).not.toBe("low");

      // Shadow account should have prevented/skipped ticket 302, saving $500!
      const shadow302 = report.comparisons.find((c) => c.ticket === 302);
      expect(shadow302).toBeDefined();
      expect(shadow302?.ruleViolated).toBe("Revenge");
      expect(shadow302?.shadowPnl).toBe(0);
      expect(shadow302?.deltaPnl).toBe(500); // Saved +$500
    });
  });

  describe("Shadow Account Simulation with Sample Data", () => {
    it("computes positive Delta-PnL reflecting emotional leaks on SAMPLE_BEHAVIORAL_TRADES", () => {
      const report = analyzeBehavioralBiases(SAMPLE_BEHAVIORAL_TRADES, SAMPLE_BEHAVIORAL_JOURNAL);

      expect(report.summary.totalTrades).toBe(4);
      expect(report.summary.violationCount).toBeGreaterThanOrEqual(2);
      // Actual Total PnL = (200 - 4.5) + (-600 - 4.5) + (-400 - 9) + (480 - 7) = -345
      expect(report.summary.actualTotalPnl).toBeLessThan(0);
      // Shadow Total PnL should be substantially higher because revenge trade is skipped and early exit captured target
      expect(report.summary.shadowTotalPnl).toBeGreaterThan(report.summary.actualTotalPnl);
      expect(report.summary.deltaTotalPnl).toBeGreaterThan(0);

      // Recommendations should provide actionable insights
      expect(report.recommendations.length).toBeGreaterThan(0);
      expect(report.recommendations.some((r) => r.id === "rec-revenge-cooldown")).toBe(true);
    });

    it("handles empty trade list gracefully", () => {
      const report = analyzeBehavioralBiases([], {});
      expect(report.summary.totalTrades).toBe(0);
      expect(report.summary.deltaTotalPnl).toBe(0);
      expect(report.biasMetrics.overallDisciplineScore).toBe(100);
      expect(report.recommendations.length).toBe(1);
    });

    it("respects market counterfactual ground truth for ProtectiveExit", () => {
      const trade: Mt5HistoryTrade = {
        ticket: 44610738,
        symbol: "XAUUSD.x",
        type: "BUY",
        volume: 0.04,
        openPrice: 4179.51,
        closePrice: 4182.42,
        sl: 4169.51,
        tp: 4209.51,
        profit: 11.64,
        openTime: "2026-10-16T10:01:03",
        closeTime: "2026-10-16T12:31:30",
      };

      const report = analyzeBehavioralBiases([trade], {}, {
        44610738: {
          outcome: "HIT_SL_FIRST",
          shadowExitPrice: 4169.51,
          shadowPnl: -40.00,
          deltaPnl: 51.64,
          verdict: "ProtectiveExit",
          verdictLabelVi: "Chốt Bảo Toàn Vốn (Tránh Dính SL)",
          verdictLabelEn: "Protective Exit (Saved From SL)",
          explanationVi: "Thực tế sau khi đóng lệnh thị trường đã sập dính SL.",
          explanationEn: "Price reversed and hit SL.",
          maxFavorablePrice: 4185.22,
          maxAdversePrice: 4163.14,
          pipsDifference: 129.1,
        },
      });

      const comp = report.comparisons[0];
      expect(comp.ruleViolated).toBe("ProtectiveExit");
      expect(comp.shadowPnl).toBe(-40.00);
      expect(comp.deltaPnl).toBe(-51.64);
      // Protective exit is not penalized as an emotional indiscipline leak
      expect(report.summary.violationCount).toBe(0);
      expect(report.biasMetrics.overallDisciplineScore).toBeGreaterThanOrEqual(95);
    });

    it("ensures Revenge entry violation takes precedence over market counterfactual and is not overwritten", () => {
      const losingTrade: Mt5HistoryTrade = {
        ticket: 881002,
        symbol: "XAUUSD",
        type: "BUY",
        volume: 0.5,
        openPrice: 2650.0,
        closePrice: 2638.0,
        profit: -600.0,
        swap: 0,
        commission: -4.5,
        openTime: "2026-10-15T14:10:00.000Z",
        closeTime: "2026-10-15T16:20:00.000Z",
      };

      const revengeTrade: Mt5HistoryTrade = {
        ticket: 881003,
        symbol: "XAUUSD",
        type: "SELL",
        volume: 1.0,
        openPrice: 2636.0,
        closePrice: 2632.0,
        profit: -400.0,
        swap: 0,
        commission: -9.0,
        openTime: "2026-10-15T16:24:00.000Z", // 4 mins after losingTrade closed
        closeTime: "2026-10-15T16:35:00.000Z",
      };

      // Even if a counterfactual claim exists saying ticket 881003 was ProtectiveExit:
      const report = analyzeBehavioralBiases(
        [losingTrade, revengeTrade],
        {},
        {
          881003: {
            outcome: "HIT_SL_FIRST",
            shadowExitPrice: 2642.0,
            shadowPnl: -600.0,
            deltaPnl: 191.0,
            verdict: "ProtectiveExit",
            verdictLabelVi: "Chốt Bảo Toàn Vốn",
            verdictLabelEn: "Protective Exit",
            explanationVi: "Thị trường đảo chiều dính SL.",
            explanationEn: "Price reversed.",
          },
        }
      );

      const revengeComp = report.comparisons.find((c) => c.ticket === 881003)!;
      expect(revengeComp).toBeDefined();
      // Must remain Revenge because entry was an emotional discipline breach
      expect(revengeComp.ruleViolated).toBe("Revenge");
      expect(revengeComp.shadowPnl).toBe(0);
      expect(revengeComp.shadowDurationMin).toBe(0);
      // Actual PnL is -409.0 (-400 profit - 9 commission) -> deltaPnl = 0 - (-409.0) = +409.0
      expect(revengeComp.actualPnl).toBe(-409.0);
      expect(revengeComp.deltaPnl).toBe(409.0);
      expect(report.biasMetrics.revenge.incidentCount).toBe(1);
      expect(report.biasMetrics.revenge.lotEscalationCount).toBe(1);
    });

    it("handles Revenge trade with profit correctly by setting shadowPnl to 0 and deltaPnl to -actualPnl", () => {
      const losingTrade: Mt5HistoryTrade = {
        ticket: 1001,
        symbol: "EURUSD",
        type: "BUY",
        volume: 0.5,
        openPrice: 1.0850,
        closePrice: 1.0820,
        profit: -150.0,
        openTime: "2026-10-15T10:00:00.000Z",
        closeTime: "2026-10-15T10:20:00.000Z",
      };

      const luckyRevengeTrade: Mt5HistoryTrade = {
        ticket: 1002,
        symbol: "EURUSD",
        type: "SELL",
        volume: 1.0,
        openPrice: 1.0820,
        closePrice: 1.0790,
        profit: 291.0, // Lucky win
        openTime: "2026-10-15T10:25:00.000Z", // 5 mins after loss
        closeTime: "2026-10-15T10:45:00.000Z",
      };

      const report = analyzeBehavioralBiases([losingTrade, luckyRevengeTrade], {});
      const luckyComp = report.comparisons.find((c) => c.ticket === 1002)!;
      expect(luckyComp.ruleViolated).toBe("Revenge");
      expect(luckyComp.actualPnl).toBe(291.0);
      expect(luckyComp.shadowPnl).toBe(0);
      expect(luckyComp.deltaPnl).toBe(-291.0);
    });

    it("detects Revenge trading even with overlapping trades (most recent closed loss search)", () => {
      const trades: Mt5HistoryTrade[] = [
        // Trade 1: Open 10:00, Close 10:20 (Loss -$200, volume 0.4)
        {
          ticket: 701,
          symbol: "XAUUSD",
          type: "BUY",
          volume: 0.4,
          openPrice: 2650,
          closePrice: 2645,
          profit: -200,
          openTime: "2026-10-15T10:00:00.000Z",
          closeTime: "2026-10-15T10:20:00.000Z",
        },
        // Trade 2 (Overlapping): Open 10:05, Close 10:25 (Profit +$10, volume 0.2)
        {
          ticket: 702,
          symbol: "EURUSD",
          type: "BUY",
          volume: 0.2,
          openPrice: 1.08,
          closePrice: 1.0805,
          profit: 10,
          openTime: "2026-10-15T10:05:00.000Z",
          closeTime: "2026-10-15T10:25:00.000Z",
        },
        // Trade 3: Open 10:28 (8 mins after Trade 1's loss closed, volume 0.8)
        {
          ticket: 703,
          symbol: "XAUUSD",
          type: "SELL",
          volume: 0.8, // 0.8 >= 0.4 * 1.25 -> lot scaled!
          openPrice: 2645,
          closePrice: 2640,
          profit: -400,
          openTime: "2026-10-15T10:28:00.000Z",
          closeTime: "2026-10-15T10:40:00.000Z",
        },
      ];

      const report = analyzeBehavioralBiases(trades, {});
      expect(report.biasMetrics.revenge.incidentCount).toBe(1);
      expect(report.biasMetrics.revenge.lotEscalationCount).toBe(1);
      const comp3 = report.comparisons.find((c) => c.ticket === 703)!;
      expect(comp3.ruleViolated).toBe("Revenge");
    });

    it("handles EarlyExit with conservative 1.05x heuristic buffer and isHypothetical flag when replay absent", () => {
      // Case A: SELL order with TP (closed at 20 pips gain before 100 pips TP target)
      const sellWithTp: Mt5HistoryTrade = {
        ticket: 801,
        symbol: "EURUSD",
        type: "SELL",
        volume: 1.0,
        openPrice: 1.1000,
        closePrice: 1.0980, // +20 pips gain
        tp: 1.0900,         // 100 pips target (20/100 = 0.2 < 0.65 threshold)
        profit: 200.0,
        openTime: "2026-10-15T10:00:00.000Z",
        closeTime: "2026-10-15T10:25:00.000Z",
      };

      const reportA = analyzeBehavioralBiases([sellWithTp], {});
      const compA = reportA.comparisons[0];
      expect(compA.ruleViolated).toBe("EarlyExit");
      // Conservative 1.05x heuristic buffer: 200 * 1.05 = 210.00
      expect(compA.shadowPnl).toBe(210.0);
      expect(compA.deltaPnl).toBe(10.0);
      expect(compA.isHypothetical).toBe(true);
      expect(compA.isReplayVerified).toBe(false);

      // Case B: SELL order without TP, but journal tag EarlyExit
      const sellNoTp: Mt5HistoryTrade = {
        ticket: 802,
        symbol: "EURUSD",
        type: "SELL",
        volume: 1.0,
        openPrice: 1.1000,
        closePrice: 1.0980,
        profit: 200.0,
        openTime: "2026-10-15T10:00:00.000Z",
        closeTime: "2026-10-15T10:25:00.000Z",
      };

      const reportB = analyzeBehavioralBiases([sellNoTp], {
        802: {
          ticket: 802,
          emotion: "EarlyExit",
          tags: [],
          grade: "B",
          updatedAt: "2026-10-15T11:00:00.000Z",
        },
      });
      const compB = reportB.comparisons[0];
      expect(compB.ruleViolated).toBe("EarlyExit");
      // Conservative 1.05x fallback: 200 * 1.05 = 210.00
      expect(compB.shadowPnl).toBe(210.0);
      expect(compB.deltaPnl).toBe(10.0);
      expect(compB.isHypothetical).toBe(true);
      expect(compB.isReplayVerified).toBe(false);
    });

    it("replaces heuristic EarlyExit with exact counterfactual ground truth when available (ticket 881001)", () => {
      const sampleTrade = SAMPLE_BEHAVIORAL_TRADES.find((t) => t.ticket === 881001)!;
      // 1. Without counterfactual (heuristic)
      const reportHeuristic = analyzeBehavioralBiases([sampleTrade], SAMPLE_BEHAVIORAL_JOURNAL);
      const compHeuristic = reportHeuristic.comparisons[0];
      expect(compHeuristic.actualPnl).toBe(195.5);
      // Conservative 1.05x buffer: 195.5 * 1.05 = 205.28
      expect(compHeuristic.shadowPnl).toBe(205.28);
      expect(compHeuristic.deltaPnl).toBe(9.78);
      expect(compHeuristic.isHypothetical).toBe(true);
      expect(compHeuristic.isReplayVerified).toBe(false);
      expect(reportHeuristic.summary.heuristicCount).toBeGreaterThan(0);
      // 2. With counterfactual where price hit full TP at 2658 (shadowPnl = 875.00)
      const reportWithCf = analyzeBehavioralBiases(
        [sampleTrade],
        SAMPLE_BEHAVIORAL_JOURNAL,
        {
          881001: {
            outcome: "HIT_TP_FIRST",
            shadowExitPrice: 2658.0,
            shadowPnl: 875.0,
            deltaPnl: -679.5, // 195.5 - 875.0
            verdict: "EarlyExit",
            verdictLabelVi: "Chốt Non (Bỏ Lỡ TP)",
            verdictLabelEn: "Early Exit (Missed TP)",
            explanationVi: "Thực tế sau khi đóng lệnh giá đã tiếp tục tăng chạm TP.",
            explanationEn: "Price reached full TP.",
          },
        }
      );
      const compCf = reportWithCf.comparisons[0];
      expect(compCf.actualPnl).toBe(195.5);
      expect(compCf.shadowPnl).toBe(875.0);
      expect(compCf.deltaPnl).toBe(679.5); // 875.0 - 195.5
      expect(compCf.ruleViolated).toBe("EarlyExit");
    });

    it("records Revenge cooldownMinutes/triggerTicket, avoids fake 1.05x duration, and penalizes EarlyExit in overallDisciplineScore", () => {
      const trades: Mt5HistoryTrade[] = [
        {
          ticket: 9001,
          symbol: "XAUUSD",
          type: "BUY",
          volume: 0.1,
          openPrice: 2650,
          closePrice: 2640,
          sl: 2640,
          tp: 2670,
          profit: -100,
          openTime: "2026-10-15T10:00:00.000Z",
          closeTime: "2026-10-15T10:20:00.000Z",
        },
        {
          ticket: 9002,
          symbol: "XAUUSD",
          type: "BUY",
          volume: 0.1,
          openPrice: 2641,
          closePrice: 2648,
          profit: 70,
          openTime: "2026-10-15T10:23:00.000Z", // 3 mins after 9001 closed
          closeTime: "2026-10-15T12:23:00.000Z", // 120m hold
        },
        {
          ticket: 9003,
          symbol: "EURUSD",
          type: "BUY",
          volume: 0.1,
          openPrice: 1.08,
          closePrice: 1.082,
          tp: 1.09,
          profit: 20,
          openTime: "2026-10-15T13:00:00.000Z",
          closeTime: "2026-10-15T14:00:00.000Z", // 60m hold, closed at 20% of TP
        },
      ];

      const report = analyzeBehavioralBiases(trades, {});
      const revComp = report.comparisons.find((c) => c.ticket === 9002)!;
      expect(revComp.ruleViolated).toBe("Revenge");
      expect(revComp.cooldownMinutes).toBe(3);
      expect(revComp.triggerTicket).toBe(9001);
      expect(revComp.reasonEn).toContain("3m after loss #9001");

      const earlyComp = report.comparisons.find((c) => c.ticket === 9003)!;
      expect(earlyComp.ruleViolated).toBe("EarlyExit");
      expect(earlyComp.actualDurationMin).toBe(60);
      expect(earlyComp.shadowDurationMin).toBe(60);

      // Score should reflect both Revenge and EarlyExit (not stay ~90+)
      expect(report.biasMetrics.overallDisciplineScore).toBeLessThan(80);
    });

    it("preserves Anchoring and Disposition violations on losing trades when replay counterfactual verdict is Disciplined", () => {
      const trades: Mt5HistoryTrade[] = [
        {
          ticket: 9101,
          symbol: "XAUUSD",
          type: "BUY",
          volume: 0.1,
          openPrice: 2650,
          closePrice: 2655,
          profit: 50,
          openTime: "2026-10-15T10:00:00.000Z",
          closeTime: "2026-10-15T10:20:00.000Z", // 20m win
        },
        {
          ticket: 9102,
          symbol: "XAUUSD",
          type: "BUY",
          volume: 0.1,
          openPrice: 2650,
          closePrice: 2635,
          sl: 2640,
          tp: 2670,
          profit: -150,
          openTime: "2026-10-15T11:00:00.000Z",
          closeTime: "2026-10-15T13:00:00.000Z", // 120m hold -> Anchoring (> 60m & > 2.5x avgWin)
        },
        {
          ticket: 9103,
          symbol: "XAUUSD",
          type: "BUY",
          volume: 0.1,
          openPrice: 2640,
          closePrice: 2635,
          sl: 2635,
          tp: 2660,
          profit: -5,
          openTime: "2026-10-15T14:00:00.000Z",
          closeTime: "2026-10-15T14:45:00.000Z", // 45m hold -> Disposition (> 2x ratio & > 1.8x avgWin)
        },
      ];

      const report = analyzeBehavioralBiases(trades, {}, {
        9102: {
          outcome: "NEITHER_HIT",
          shadowExitPrice: 2635,
          shadowPnl: -150,
          deltaPnl: 0,
          verdict: "Disciplined",
          verdictLabelVi: "Tuân thủ",
          verdictLabelEn: "Disciplined",
          explanationVi: "Khớp SL",
          explanationEn: "Closed at SL",
          maxFavorablePrice: 2635,
          maxAdversePrice: 2635,
          pipsDifference: 0,
        },
        9103: {
          outcome: "NEITHER_HIT",
          shadowExitPrice: 2635,
          shadowPnl: -5,
          deltaPnl: 0,
          verdict: "Disciplined",
          verdictLabelVi: "Tuân thủ",
          verdictLabelEn: "Disciplined",
          explanationVi: "Khớp SL",
          explanationEn: "Closed at SL",
          maxFavorablePrice: 2635,
          maxAdversePrice: 2635,
          pipsDifference: 0,
        },
      });

      const comp9102 = report.comparisons.find((c) => c.ticket === 9102)!;
      expect(comp9102.ruleViolated).toBe("Anchoring");
      expect(comp9102.isReplayVerified).toBe(true);
      expect(comp9102.deltaPnl).toBeGreaterThan(0);

      const comp9103 = report.comparisons.find((c) => c.ticket === 9103)!;
      expect(comp9103.ruleViolated).toBe("Disposition");
      expect(comp9103.isReplayVerified).toBe(true);
    });
  });
});
