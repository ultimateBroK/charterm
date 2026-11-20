import type {
  CandidateSetup,
  PriceActionSetupContext,
  PriceActionSetupStrategy,
} from "./types";

export class FalseBreakoutStrategy implements PriceActionSetupStrategy {
  public readonly setupType = "false_breakout" as const;
  public readonly priority = 3;

  public evaluate(context: PriceActionSetupContext): CandidateSetup[] {
    const {
      signalCandle,
      prevBar,
      recentHigh,
      recentLow,
      executionModel,
      atrBuffer,
      decimals,
    } = context;

    const candidates: CandidateSetup[] = [];

    const isFailedBreakLow =
      prevBar.low < recentLow &&
      signalCandle.close > recentLow &&
      signalCandle.close > signalCandle.open;
    const isFailedBreakHigh =
      prevBar.high > recentHigh &&
      signalCandle.close < recentHigh &&
      signalCandle.close < signalCandle.open;

    // Bear Trap (Buy)
    if (isFailedBreakLow) {
      const trapLow = prevBar.low;
      let entry = signalCandle.close;
      if (executionModel === "retest") entry = recentLow;
      else if (executionModel === "limit_ce") entry = (recentLow + trapLow) / 2;
      const sl = Number((trapLow - atrBuffer).toFixed(decimals));
      const riskDist = Math.abs(entry - sl);
      const eq = (recentHigh + recentLow) / 2;
      const tp1 = Number(
        Math.max(eq, entry + riskDist * 2.0).toFixed(decimals),
      );
      const tp1Dist = Math.abs(tp1 - entry);
      const tp2 = Number(
        Math.max(recentHigh, tp1 + Math.max(riskDist * 1.5, tp1Dist * 0.5)).toFixed(decimals),
      );

      candidates.push({
        setup: "false_breakout",
        direction: "buy",
        entryPrice: Number(entry.toFixed(decimals)),
        entryMin: Number(Math.min(entry, recentLow).toFixed(decimals)),
        entryMax: Number(
          Math.max(entry, signalCandle.close + atrBuffer * 0.3).toFixed(decimals),
        ),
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

    // Bull Trap (Sell)
    if (isFailedBreakHigh) {
      const trapHigh = prevBar.high;
      let entry = signalCandle.close;
      if (executionModel === "retest") entry = recentHigh;
      else if (executionModel === "limit_ce") entry = (recentHigh + trapHigh) / 2;
      const sl = Number((trapHigh + atrBuffer).toFixed(decimals));
      const riskDist = Math.abs(sl - entry);
      const eq = (recentHigh + recentLow) / 2;
      const tp1 = Number(
        Math.min(eq, entry - riskDist * 2.0).toFixed(decimals),
      );
      const tp1Dist = Math.abs(entry - tp1);
      const tp2 = Number(
        Math.min(recentLow, tp1 - Math.max(riskDist * 1.5, tp1Dist * 0.5)).toFixed(decimals),
      );

      candidates.push({
        setup: "false_breakout",
        direction: "sell",
        entryPrice: Number(entry.toFixed(decimals)),
        entryMin: Number(
          Math.min(entry, signalCandle.close - atrBuffer * 0.3).toFixed(decimals),
        ),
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

    return candidates;
  }
}
