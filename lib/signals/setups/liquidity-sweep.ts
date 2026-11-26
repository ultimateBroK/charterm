import type {
  CandidateSetup,
  PriceActionSetupContext,
  PriceActionSetupStrategy,
} from "./types";

export class LiquiditySweepStrategy implements PriceActionSetupStrategy {
  public readonly setupType = "liquidity_sweep_reversal" as const;
  public readonly priority = 5;

  public evaluate(context: PriceActionSetupContext): CandidateSetup[] {
    const {
      hasLowSweep,
      hasHighSweep,
      ltfPa,
      signalCandle,
      prevBar,
      executionModel,
      atrBuffer,
      decimals,
      bslTarget,
      sslTarget,
    } = context;

    const candidates: CandidateSetup[] = [];

    const isPinbarBull = ltfPa.patterns.some((p) => p.id === "pinbar_bull");
    const isPinbarBear = ltfPa.patterns.some((p) => p.id === "pinbar_bear");
    const upperShadow =
      signalCandle.high - Math.max(signalCandle.open, signalCandle.close);
    const lowerShadow =
      Math.min(signalCandle.open, signalCandle.close) - signalCandle.low;
    const candleRange = signalCandle.high - signalCandle.low;
    const hasLongUpperWick =
      candleRange > 0 &&
      upperShadow >= candleRange * 0.55 &&
      signalCandle.close <= signalCandle.low + candleRange * 0.45;
    const hasLongLowerWick =
      candleRange > 0 &&
      lowerShadow >= candleRange * 0.55 &&
      signalCandle.close >= signalCandle.low + candleRange * 0.55;

    // Buy Sweep: require genuine liquidity sweep + rejection wick/pinbar
    if (
      hasLowSweep &&
      (hasLongLowerWick || isPinbarBull) &&
      !hasLongUpperWick &&
      (signalCandle.close > signalCandle.open ||
        ltfPa.lastCandle.closeThird === "top_third" ||
        hasLongLowerWick)
    ) {
      const sweepLow = Math.min(
        signalCandle.low,
        prevBar.low,
        context.recentLowSweepLevel ?? Infinity,
      );
      let entry = signalCandle.close;
      if (executionModel === "limit_ce")
        entry =
          sweepLow +
          Math.abs(Math.min(signalCandle.open, signalCandle.close) - sweepLow) *
            0.5;
      else if (executionModel === "retest")
        entry = Math.min(signalCandle.open, signalCandle.close);
      else entry = signalCandle.close;

      const sl = Number((sweepLow - atrBuffer).toFixed(decimals));
      const riskDist = Math.abs(entry - sl);
      const tp1 = Number(
        Math.max(bslTarget, entry + riskDist * 2.2).toFixed(decimals),
      );
      const tp1Dist = Math.abs(tp1 - entry);
      const tp2 = Number(
        (tp1 + Math.max(riskDist * 1.5, tp1Dist * 0.5)).toFixed(decimals),
      );

      candidates.push({
        setup: "liquidity_sweep_reversal",
        direction: "buy",
        entryPrice: Number(entry.toFixed(decimals)),
        entryMin: Number(Math.min(entry, sweepLow + atrBuffer).toFixed(decimals)),
        entryMax: Number(
          (executionModel === "confirmation" ? Math.max(entry, signalCandle.high) : Math.max(entry, Math.min(signalCandle.open, signalCandle.close))).toFixed(decimals),
        ),
        stopLoss: sl,
        takeProfit1: tp1,
        takeProfit2: tp2,
        zoneFreshness: "tested_once",
        hasLiquiditySweepOrDol: true,
        invalidationEn: `Price breaks below sweep wick low ${sweepLow.toFixed(decimals)}`,
        invalidationVi: `Giá phá thủng râu quét thanh khoản ${sweepLow.toFixed(decimals)}`,
        notesVi: [
          "Quét sạch thanh khoản đáy (Sweep SSL) và đóng cửa rút chân vào trong.",
          "Nến tín hiệu từ chối mạnh mẽ với bóng nến dưới dài.",
          "Mục tiêu hướng tới vùng thanh khoản đối ứng (BSL).",
        ],
        notesEn: [
          "Swept sell-side liquidity with a clean rejection wick.",
          "Signal candle closed strongly back inside the level.",
          "Targeting opposing buy-side liquidity (BSL).",
        ],
      });
    }

    // Sell Sweep: require genuine liquidity sweep + rejection wick/pinbar
    if (
      hasHighSweep &&
      (hasLongUpperWick || isPinbarBear) &&
      !hasLongLowerWick &&
      (signalCandle.close < signalCandle.open ||
        ltfPa.lastCandle.closeThird === "bottom_third" ||
        hasLongUpperWick)
    ) {
      const sweepHigh = Math.max(
        signalCandle.high,
        prevBar.high,
        context.recentHighSweepLevel ?? -Infinity,
      );
      let entry = signalCandle.close;
      if (executionModel === "limit_ce")
        entry =
          sweepHigh -
          Math.abs(
            sweepHigh - Math.max(signalCandle.open, signalCandle.close),
          ) *
            0.5;
      else if (executionModel === "retest")
        entry = Math.max(signalCandle.open, signalCandle.close);
      else entry = signalCandle.close;

      const sl = Number((sweepHigh + atrBuffer).toFixed(decimals));
      const riskDist = Math.abs(sl - entry);
      const tp1 = Number(
        Math.min(sslTarget, entry - riskDist * 2.2).toFixed(decimals),
      );
      const tp1Dist = Math.abs(entry - tp1);
      const tp2 = Number(
        (tp1 - Math.max(riskDist * 1.5, tp1Dist * 0.5)).toFixed(decimals),
      );

      candidates.push({
        setup: "liquidity_sweep_reversal",
        direction: "sell",
        entryPrice: Number(entry.toFixed(decimals)),
        entryMin: Number(
          (executionModel === "confirmation" ? Math.min(entry, signalCandle.low) : Math.min(entry, Math.max(signalCandle.open, signalCandle.close))).toFixed(decimals),
        ),
        entryMax: Number(Math.max(entry, sweepHigh - atrBuffer).toFixed(decimals)),
        stopLoss: sl,
        takeProfit1: tp1,
        takeProfit2: tp2,
        zoneFreshness: "tested_once",
        hasLiquiditySweepOrDol: true,
        invalidationEn: `Price breaks above sweep wick high ${sweepHigh.toFixed(decimals)}`,
        invalidationVi: `Giá phá đỉnh râu quét thanh khoản ${sweepHigh.toFixed(decimals)}`,
        notesVi: [
          "Quét sạch thanh khoản đỉnh (Sweep BSL) và đóng cửa ép xuống dưới.",
          "Nến tín hiệu từ chối mạnh với bóng trên dài.",
          "Mục tiêu hướng tới vùng thanh khoản đối ứng (SSL).",
        ],
        notesEn: [
          "Swept buy-side liquidity with a clean rejection wick.",
          "Signal candle closed strongly back below the level.",
          "Targeting opposing sell-side liquidity (SSL).",
        ],
      });
    }

    return candidates;
  }
}
