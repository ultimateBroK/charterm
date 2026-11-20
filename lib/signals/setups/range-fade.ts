import type {
  CandidateSetup,
  PriceActionSetupContext,
  PriceActionSetupStrategy,
} from "./types";

export class RangeFadeStrategy implements PriceActionSetupStrategy {
  public readonly setupType = "range_fade" as const;
  public readonly priority = 1;

  public evaluate(context: PriceActionSetupContext): CandidateSetup[] {
    const {
      htfBias,
      ltfPa,
      signalCandle,
      recentHigh,
      recentLow,
      executionModel,
      atrBuffer,
      decimals,
    } = context;

    const candidates: CandidateSetup[] = [];

    if (htfBias === "neutral") {
      const rangeHeight = Math.abs(recentHigh - recentLow);
      const nearLow =
        Math.abs(signalCandle.close - recentLow) < rangeHeight * 0.15;
      const nearHigh =
        Math.abs(recentHigh - signalCandle.close) < rangeHeight * 0.15;
      const eq = (recentHigh + recentLow) / 2;
      const isPinbarBull = ltfPa.patterns.some((p) => p.id === "pinbar_bull");
      const isPinbarBear = ltfPa.patterns.some((p) => p.id === "pinbar_bear");

      // Buy Range Low
      if (nearLow && (signalCandle.close > signalCandle.open || isPinbarBull)) {
        let entry = signalCandle.close;
        if (executionModel === "retest") entry = recentLow;
        else if (executionModel === "limit_ce")
          entry = recentLow + atrBuffer * 0.5;
        const sl = Number((recentLow - atrBuffer).toFixed(decimals));
        const riskDist = Math.abs(entry - sl);
        const tp1 = Number(
          Math.max(eq, entry + riskDist * 2.0).toFixed(decimals),
        );
        const tp1Dist = Math.abs(tp1 - entry);
        const tp2 = Number(
          Math.max(recentHigh, tp1 + Math.max(riskDist * 1.5, tp1Dist * 0.5)).toFixed(decimals),
        );

        candidates.push({
          setup: "range_fade",
          direction: "buy",
          entryPrice: Number(entry.toFixed(decimals)),
          entryMin: Number(recentLow.toFixed(decimals)),
          entryMax: Number(
            Math.max(entry, recentLow + atrBuffer * 0.5).toFixed(decimals),
          ),
          stopLoss: sl,
          takeProfit1: tp1,
          takeProfit2: tp2,
          zoneFreshness: "tested_once",
          hasLiquiditySweepOrDol: false,
          invalidationEn: `Price closes below range low ${recentLow.toFixed(decimals)}`,
          invalidationVi: `Giá đóng cửa thủng biên dưới của range ${recentLow.toFixed(decimals)}`,
          notesVi: [
            "Cấu trúc HTF đi ngang trong biên độ (Sideways / Neutral).",
            "Giá chạm biên dưới range xuất hiện nến từ chối.",
            "Mục tiêu chốt lời tại Equilibrium (50%) và biên trên của range.",
          ],
          notesEn: [
            "HTF structure is ranging / sideways.",
            "Price reached range low with rejection candle.",
            "Targeting Equilibrium (50%) and opposite range high.",
          ],
        });
      }

      // Sell Range High
      if (
        nearHigh &&
        (signalCandle.close < signalCandle.open || isPinbarBear)
      ) {
        let entry = signalCandle.close;
        if (executionModel === "retest") entry = recentHigh;
        else if (executionModel === "limit_ce")
          entry = recentHigh - atrBuffer * 0.5;
        const sl = Number((recentHigh + atrBuffer).toFixed(decimals));
        const riskDist = Math.abs(sl - entry);
        const tp1 = Number(
          Math.min(eq, entry - riskDist * 2.0).toFixed(decimals),
        );
        const tp1Dist = Math.abs(entry - tp1);
        const tp2 = Number(
          Math.min(recentLow, tp1 - Math.max(riskDist * 1.5, tp1Dist * 0.5)).toFixed(decimals),
        );

        candidates.push({
          setup: "range_fade",
          direction: "sell",
          entryPrice: Number(entry.toFixed(decimals)),
          entryMin: Number(
            Math.min(entry, recentHigh - atrBuffer * 0.5).toFixed(decimals),
          ),
          entryMax: Number(recentHigh.toFixed(decimals)),
          stopLoss: sl,
          takeProfit1: tp1,
          takeProfit2: tp2,
          zoneFreshness: "tested_once",
          hasLiquiditySweepOrDol: false,
          invalidationEn: `Price closes above range high ${recentHigh.toFixed(decimals)}`,
          invalidationVi: `Giá đóng cửa vượt biên trên của range ${recentHigh.toFixed(decimals)}`,
          notesVi: [
            "Cấu trúc HTF đi ngang trong biên độ (Sideways / Neutral).",
            "Giá chạm biên trên range xuất hiện nến từ chối.",
            "Mục tiêu chốt lời tại Equilibrium (50%) và biên dưới của range.",
          ],
          notesEn: [
            "HTF structure is ranging / sideways.",
            "Price reached range high with rejection candle.",
            "Targeting Equilibrium (50%) and opposite range low.",
          ],
        });
      }
    }

    return candidates;
  }
}
