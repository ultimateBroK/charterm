import type {
  CandidateSetup,
  PriceActionSetupContext,
  PriceActionSetupStrategy,
} from "./types";

export class BreakoutRetestStrategy implements PriceActionSetupStrategy {
  public readonly setupType = "breakout_retest" as const;
  public readonly priority = 2;

  public evaluate(context: PriceActionSetupContext): CandidateSetup[] {
    const {
      ltfPa,
      signalCandle,
      recentHigh,
      recentLow,
      priorRangeHigh,
      priorRangeLow,
      executionModel,
      atr,
      decimals,
    } = context;

    const candidates: CandidateSetup[] = [];
    const rangeHigh = priorRangeHigh ?? recentHigh;
    const rangeLow = priorRangeLow ?? recentLow;

    const isDisplacementBar =
      ltfPa.lastCandle.isDisplacement ||
      signalCandle.high - signalCandle.low > atr * 1.2;

    // Bullish Breakout
    if (isDisplacementBar && signalCandle.close > rangeHigh) {
      const brokenLevel = rangeHigh;
      let entry = signalCandle.close;
      if (executionModel === "retest") entry = brokenLevel;
      else if (executionModel === "limit_ce")
        entry = (signalCandle.close + brokenLevel) / 2;
      const sl = Number((brokenLevel - atr * 1.1).toFixed(decimals));
      const riskDist = Math.abs(entry - sl);
      const rangeHeight = Math.abs(rangeHigh - rangeLow);
      const tp1 = Number(
        (entry + Math.max(rangeHeight, riskDist * 2.1)).toFixed(decimals),
      );
      const tp1Dist = Math.abs(tp1 - entry);
      const tp2 = Number(
        (tp1 + Math.max(riskDist * 1.5, tp1Dist * 0.5)).toFixed(decimals),
      );

      candidates.push({
        setup: "breakout_retest",
        direction: "buy",
        entryPrice: Number(entry.toFixed(decimals)),
        entryMin: Number(brokenLevel.toFixed(decimals)),
        entryMax: Number(Math.max(entry, signalCandle.high).toFixed(decimals)),
        stopLoss: sl,
        takeProfit1: tp1,
        takeProfit2: tp2,
        zoneFreshness: "untested",
        hasLiquiditySweepOrDol: true,
        invalidationEn: `Price closes back inside the broken range below ${brokenLevel.toFixed(decimals)}`,
        invalidationVi: `Giá đóng cửa trở lại bên trong biên range dưới ${brokenLevel.toFixed(decimals)}`,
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
      });
    }

    // Bearish Breakdown
    if (isDisplacementBar && signalCandle.close < rangeLow) {
      const brokenLevel = rangeLow;
      let entry = signalCandle.close;
      if (executionModel === "retest") entry = brokenLevel;
      else if (executionModel === "limit_ce")
        entry = (signalCandle.close + brokenLevel) / 2;
      const sl = Number((brokenLevel + atr * 1.1).toFixed(decimals));
      const riskDist = Math.abs(sl - entry);
      const rangeHeight = Math.abs(rangeHigh - rangeLow);
      const tp1 = Number(
        (entry - Math.max(rangeHeight, riskDist * 2.1)).toFixed(decimals),
      );
      const tp1Dist = Math.abs(entry - tp1);
      const tp2 = Number(
        (tp1 - Math.max(riskDist * 1.5, tp1Dist * 0.5)).toFixed(decimals),
      );

      candidates.push({
        setup: "breakout_retest",
        direction: "sell",
        entryPrice: Number(entry.toFixed(decimals)),
        entryMin: Number(Math.min(entry, signalCandle.low).toFixed(decimals)),
        entryMax: Number(brokenLevel.toFixed(decimals)),
        stopLoss: sl,
        takeProfit1: tp1,
        takeProfit2: tp2,
        zoneFreshness: "untested",
        hasLiquiditySweepOrDol: true,
        invalidationEn: `Price closes back inside the broken range above ${brokenLevel.toFixed(decimals)}`,
        invalidationVi: `Giá đóng cửa trở lại bên trong biên range trên ${brokenLevel.toFixed(decimals)}`,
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
      });
    }

    return candidates;
  }
}
