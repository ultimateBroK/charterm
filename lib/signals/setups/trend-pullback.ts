import type {
  CandidateSetup,
  PriceActionSetupContext,
  PriceActionSetupStrategy,
} from "./types";

const MAX_PULLBACK_POI_AGE_BARS = 20;

/**
 * Picks the most recent FVG or OB near current price so limit_ce entries never
 * anchor to stale zones from >20 bars ago on the opposite side of the dealing range.
 */
function pickRecentPullbackPoi(
  fvgs: Array<{ top: number; bottom: number; index: number }>,
  obs: Array<{ top: number; bottom: number; index: number }>,
  lastIdx: number,
  close: number,
  atr: number,
  fallbackHigh: number,
  fallbackLow: number,
): { poiTop: number; poiBottom: number; hasFreshFvg: boolean } {
  const maxDist = Math.max(atr * 4, Math.abs(fallbackHigh - fallbackLow) * 2);
  const isRecentAndNear = (z: { top: number; bottom: number; index: number }) =>
    lastIdx - z.index >= 0 &&
    lastIdx - z.index <= MAX_PULLBACK_POI_AGE_BARS &&
    Math.abs(close - (z.top + z.bottom) / 2) <= maxDist;

  const fvg = fvgs.findLast(isRecentAndNear);
  const ob = fvg ? undefined : obs.findLast(isRecentAndNear);
  const poi = fvg ?? ob;
  return {
    poiTop: poi ? poi.top : fallbackHigh,
    poiBottom: poi ? poi.bottom : fallbackLow,
    hasFreshFvg: Boolean(fvg),
  };
}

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
      confirmedBars,
      recentHigh,
      recentLow,
      activeBullFvgs,
      activeBullObs,
      activeBearFvgs,
      activeBearObs,
      executionModel,
      atr,
      atrBuffer,
      decimals,
    } = context;

    const candidates: CandidateSetup[] = [];
    const lastIdx = confirmedBars.length - 1;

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
      const { poiTop, poiBottom, hasFreshFvg } = pickRecentPullbackPoi(
        activeBullFvgs,
        activeBullObs,
        lastIdx,
        signalCandle.close,
        atr,
        signalCandle.high,
        signalCandle.low,
      );
      const sl = Number(
        (Math.min(signalCandle.low, prevBar.low, poiBottom) - atrBuffer).toFixed(decimals),
      );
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
        zoneFreshness: hasFreshFvg ? "untested" : "tested_once",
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
      const { poiTop, poiBottom, hasFreshFvg } = pickRecentPullbackPoi(
        activeBearFvgs,
        activeBearObs,
        lastIdx,
        signalCandle.close,
        atr,
        signalCandle.high,
        signalCandle.low,
      );
      const sl = Number(
        (Math.max(signalCandle.high, prevBar.high, poiTop) + atrBuffer).toFixed(decimals),
      );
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
        zoneFreshness: hasFreshFvg ? "untested" : "tested_once",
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
