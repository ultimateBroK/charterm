import type {
  CandidateSetup,
  PriceActionSetupContext,
  PriceActionSetupStrategy,
} from "./types";

export class TrendPullbackStrategy implements PriceActionSetupStrategy {
  public readonly setupType = "trend_pullback" as const;
  public readonly priority = 4;

  public evaluate(context: PriceActionSetupContext): CandidateSetup[] {
    const {
      htfBias,
      ltfSmc,
      ltfPa,
      signalCandle,
      prevBar,
      recentHigh,
      recentLow,
      activeBullFvgs,
      activeBullObs,
      activeBearFvgs,
      activeBearObs,
      executionModel,
      atrBuffer,
      decimals,
    } = context;

    const candidates: CandidateSetup[] = [];

    const isDiscount = ltfSmc.premiumDiscount
      ? ltfSmc.premiumDiscount.zone === "discount"
      : signalCandle.close < (recentHigh + recentLow) / 2;
    const isPremium = ltfSmc.premiumDiscount
      ? ltfSmc.premiumDiscount.zone === "premium"
      : signalCandle.close > (recentHigh + recentLow) / 2;
    const isBullCandle =
      signalCandle.close > signalCandle.open &&
      (ltfPa.lastCandle.closeThird === "top_third" ||
        ltfPa.lastCandle.relativeAtr >= 0.8);
    const isBearCandle =
      signalCandle.close < signalCandle.open &&
      (ltfPa.lastCandle.closeThird === "bottom_third" ||
        ltfPa.lastCandle.relativeAtr >= 0.8);
    const isPinbarBull = ltfPa.patterns.some((p) => p.id === "pinbar_bull");
    const isPinbarBear = ltfPa.patterns.some((p) => p.id === "pinbar_bear");

    // Buy Pullback: require actual bullish reaction candle (not mere FVG presence)
    if (
      htfBias === "bullish" &&
      isDiscount &&
      (isBullCandle || isPinbarBull)
    ) {
      const sl = Number(
        (Math.min(signalCandle.low, prevBar.low) - atrBuffer).toFixed(decimals),
      );
      const fvg = activeBullFvgs[0];
      const ob = activeBullObs[0];
      const poiTop = fvg ? fvg.top : ob ? ob.top : signalCandle.high;
      const poiBottom = fvg ? fvg.bottom : ob ? ob.bottom : signalCandle.low;
      let entry = signalCandle.close;
      if (executionModel === "limit_ce") entry = (poiTop + poiBottom) / 2;
      else if (executionModel === "retest") entry = poiTop;
      else entry = signalCandle.close;

      const riskDist = Math.abs(entry - sl);
      const tp1 = Number(
        Math.max(recentHigh, entry + riskDist * 2.1).toFixed(decimals),
      );
      const tp1Dist = Math.abs(tp1 - entry);
      const tp2 = Number(
        (tp1 + Math.max(riskDist * 1.5, tp1Dist * 0.5)).toFixed(decimals),
      );

      candidates.push({
        setup: "trend_pullback",
        direction: "buy",
        entryPrice: Number(entry.toFixed(decimals)),
        entryMin: Number(Math.min(entry, poiBottom).toFixed(decimals)),
        entryMax: Number(Math.max(entry, poiTop).toFixed(decimals)),
        stopLoss: sl,
        takeProfit1: tp1,
        takeProfit2: tp2,
        zoneFreshness: activeBullFvgs.length > 0 ? "untested" : "tested_once",
        hasLiquiditySweepOrDol: true,
        invalidationEn: `Price breaks below pullback low ${sl.toFixed(decimals)}`,
        invalidationVi: `Giá phá vỡ đáy nhịp hồi ${sl.toFixed(decimals)}`,
        notesVi: [
          "Thuận chiều xu hướng tăng HTF (HH-HL cấu trúc lớn).",
          "Giá đã hồi sâu về vùng Discount (< 50% Dealing Range).",
          "Nến tín hiệu phản ứng tại hỗ trợ đạt chuẩn biên độ và đóng cửa.",
        ],
        notesEn: [
          "Aligned with HTF bullish trend (HH-HL structure).",
          "Price retraced into Discount zone (< 50% Dealing Range).",
          "Signal candle shows valid reaction at support.",
        ],
      });
    }

    // Sell Pullback: require actual bearish reaction candle (not mere FVG presence)
    if (
      htfBias === "bearish" &&
      isPremium &&
      (isBearCandle || isPinbarBear)
    ) {
      const sl = Number(
        (Math.max(signalCandle.high, prevBar.high) + atrBuffer).toFixed(decimals),
      );
      const fvg = activeBearFvgs[0];
      const ob = activeBearObs[0];
      const poiTop = fvg ? fvg.top : ob ? ob.top : signalCandle.high;
      const poiBottom = fvg ? fvg.bottom : ob ? ob.bottom : signalCandle.low;
      let entry = signalCandle.close;
      if (executionModel === "limit_ce") entry = (poiTop + poiBottom) / 2;
      else if (executionModel === "retest") entry = poiBottom;
      else entry = signalCandle.close;

      const riskDist = Math.abs(sl - entry);
      const tp1 = Number(
        Math.min(recentLow, entry - riskDist * 2.1).toFixed(decimals),
      );
      const tp1Dist = Math.abs(entry - tp1);
      const tp2 = Number(
        (tp1 - Math.max(riskDist * 1.5, tp1Dist * 0.5)).toFixed(decimals),
      );

      candidates.push({
        setup: "trend_pullback",
        direction: "sell",
        entryPrice: Number(entry.toFixed(decimals)),
        entryMin: Number(Math.min(entry, poiBottom).toFixed(decimals)),
        entryMax: Number(Math.max(entry, poiTop).toFixed(decimals)),
        stopLoss: sl,
        takeProfit1: tp1,
        takeProfit2: tp2,
        zoneFreshness: activeBearFvgs.length > 0 ? "untested" : "tested_once",
        hasLiquiditySweepOrDol: true,
        invalidationEn: `Price breaks above pullback high ${sl.toFixed(decimals)}`,
        invalidationVi: `Giá phá vỡ đỉnh nhịp hồi ${sl.toFixed(decimals)}`,
        notesVi: [
          "Thuận chiều xu hướng giảm HTF (LH-LL cấu trúc lớn).",
          "Giá đã hồi về vùng Premium (> 50% Dealing Range).",
          "Nến tín hiệu phản ứng tại kháng cự đạt chuẩn biên độ và đóng cửa.",
        ],
        notesEn: [
          "Aligned with HTF bearish trend (LH-LL structure).",
          "Price retraced into Premium zone (> 50% Dealing Range).",
          "Signal candle shows valid reaction at resistance.",
        ],
      });
    }

    return candidates;
  }
}
