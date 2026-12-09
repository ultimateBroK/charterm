import type { OhlcBar } from "@/lib/forex/analyze";
import type {
  CandidateSetup,
  ZoneFreshness,
  PriceActionSetupContext,
  PriceActionSetupStrategy,
} from "./types";

/** Counts confirmed bars after the zone formed (excluding the signal bar) whose range overlapped it. */
export function measureZoneFreshness(
  zone: { top: number; bottom: number; index: number } | undefined,
  bars: OhlcBar[],
): ZoneFreshness {
  if (!zone) return "tested_once";
  let touches = 0;
  for (let i = zone.index + 2; i < bars.length - 1; i++) {
    const b = bars[i]!;
    if (b.low <= zone.top && b.high >= zone.bottom) touches++;
  }
  return touches === 0 ? "untested" : touches === 1 ? "tested_once" : "tested_multiple";
}

const MAX_SMC_POI_AGE_BARS = 20;

/**
 * Picks the freshest institutional-grade FVG or OB (rejects micro-pip noise gaps
 * and ancient zones formed > 20 bars ago).
 */
function pickQualifiedPoi(
  fvgs: Array<{ top: number; bottom: number; index: number }>,
  obs: Array<{ top: number; bottom: number; index: number }>,
  confirmedBars: OhlcBar[],
  atr: number,
  decimals: number,
): {
  fvg: { top: number; bottom: number; index: number } | undefined;
  ob: { top: number; bottom: number; index: number } | undefined;
} {
  const lastIdx = confirmedBars.length - 1;
  const tickSize = Math.pow(10, -decimals);
  const minFvgWidth = Math.max(atr * 0.25, tickSize * 3);
  const minObWidth = Math.max(atr * 0.2, tickSize * 3);

  const qualifiedFvg = fvgs.findLast((z) => {
    const age = lastIdx - z.index;
    const width = z.top - z.bottom;
    if (age < 0 || age > MAX_SMC_POI_AGE_BARS || width < minFvgWidth) return false;
    const midBar = confirmedBars[z.index];
    if (!midBar) return true;
    const midRange = midBar.high - midBar.low;
    return midRange >= atr * 0.75;
  });

  const qualifiedOb = obs.findLast((z) => {
    const age = lastIdx - z.index;
    const width = z.top - z.bottom;
    return age >= 0 && age <= MAX_SMC_POI_AGE_BARS && width >= minObWidth;
  });

  return { fvg: qualifiedFvg, ob: qualifiedOb };
}

export class SmcSequenceStrategy implements PriceActionSetupStrategy {
  public readonly setupType = "smc_a_sequence" as const;
  public readonly priority = 6;

  public evaluate(context: PriceActionSetupContext): CandidateSetup[] {
    const {
      hasLowSweep,
      hasHighSweep,
      hasBullMss,
      hasBearMss,
      ltfPa,
      activeBullFvgs,
      activeBullObs,
      activeBearFvgs,
      activeBearObs,
      recentLow,
      recentHigh,
      signalCandle,
      confirmedBars,
      executionModel,
      atr,
      atrBuffer,
      decimals,
      bslTarget,
      sslTarget,
    } = context;

    const candidates: CandidateSetup[] = [];

    // Buy: Sweep -> Bull MSS -> Qualified fresh FVG/OB
    if (hasLowSweep && (hasBullMss || ltfPa.lastCandle.isDisplacement)) {
      const { fvg, ob } = pickQualifiedPoi(activeBullFvgs, activeBullObs, confirmedBars, atr, decimals);
      if (fvg || ob) {
        const poiBottom = fvg ? fvg.bottom : ob ? ob.bottom : recentLow;
        const poiTop = fvg
          ? fvg.top
          : ob
            ? ob.top
            : Math.max(signalCandle.open, signalCandle.close);
        const ce = (poiTop + poiBottom) / 2;

        let entry = signalCandle.close;
        if (executionModel === "limit_ce") entry = ce;
        else if (executionModel === "retest") entry = poiTop;
        else entry = signalCandle.close;

        // Limit buy must sit at or below current close (within small tolerance) so it isn't already breached
        const limitGeoValid =
          executionModel === "confirmation" || entry <= signalCandle.close + atr * 0.35;

        if (limitGeoValid) {
          const sl = Number((poiBottom - atrBuffer).toFixed(decimals));
          const riskDist = Math.abs(entry - sl);
          const tp1 = Number(
            Math.max(bslTarget, entry + riskDist * 2.1).toFixed(decimals),
          );
          const tp1Dist = Math.abs(tp1 - entry);
          const tp2 = Number(
            (tp1 + Math.max(riskDist * 1.5, tp1Dist * 0.5)).toFixed(decimals),
          );

          candidates.push({
            setup: "smc_a_sequence",
            direction: "buy",
            entryPrice: Number(entry.toFixed(decimals)),
            entryMin: Number(Math.min(entry, poiBottom).toFixed(decimals)),
            entryMax: Number(Math.max(entry, poiTop).toFixed(decimals)),
            stopLoss: sl,
            takeProfit1: tp1,
            takeProfit2: tp2,
            zoneFreshness: measureZoneFreshness(fvg ?? ob, confirmedBars),
            hasLiquiditySweepOrDol: true,
            invalidationEn: `LTF candle closes below root POI low ${poiBottom.toFixed(decimals)}`,
            invalidationVi: `Nến LTF đóng cửa phá vỡ dưới đáy vùng POI ${poiBottom.toFixed(decimals)}`,
            notesVi: [
              "Quét thanh khoản Sell-Side (SSL) rõ rệt trước nhịp đảo chiều.",
              "Xung lực Displacement tạo cấu trúc MSS kèm FVG/OB tươi đạt chuẩn biên độ.",
              `Vào lệnh theo mô hình ${executionModel} tại vùng POI [${poiBottom.toFixed(decimals)} - ${poiTop.toFixed(decimals)}].`,
            ],
            notesEn: [
              "Clear Sell-Side Liquidity (SSL) raid prior to reversal.",
              "Displacement impulse generated MSS leaving a qualified fresh FVG/OB.",
              `Executed via ${executionModel} model inside POI [${poiBottom.toFixed(decimals)} - ${poiTop.toFixed(decimals)}].`,
            ],
          });
        }
      }
    }

    // Sell: Sweep -> Bear MSS -> Qualified fresh FVG/OB
    if (hasHighSweep && (hasBearMss || ltfPa.lastCandle.isDisplacement)) {
      const { fvg, ob } = pickQualifiedPoi(activeBearFvgs, activeBearObs, confirmedBars, atr, decimals);
      if (fvg || ob) {
        const poiTop = fvg
          ? fvg.top
          : ob
            ? ob.top
            : Math.max(signalCandle.open, signalCandle.close);
        const poiBottom = fvg ? fvg.bottom : ob ? ob.bottom : recentHigh;
        const ce = (poiTop + poiBottom) / 2;

        let entry = signalCandle.close;
        if (executionModel === "limit_ce") entry = ce;
        else if (executionModel === "retest") entry = poiBottom;
        else entry = signalCandle.close;

        // Limit sell must sit at or above current close (within small tolerance) so it isn't already breached
        const limitGeoValid =
          executionModel === "confirmation" || entry >= signalCandle.close - atr * 0.35;

        if (limitGeoValid) {
          const sl = Number((poiTop + atrBuffer).toFixed(decimals));
          const riskDist = Math.abs(sl - entry);
          const tp1 = Number(
            Math.min(sslTarget, entry - riskDist * 2.1).toFixed(decimals),
          );
          const tp1Dist = Math.abs(entry - tp1);
          const tp2 = Number(
            (tp1 - Math.max(riskDist * 1.5, tp1Dist * 0.5)).toFixed(decimals),
          );

          candidates.push({
            setup: "smc_a_sequence",
            direction: "sell",
            entryPrice: Number(entry.toFixed(decimals)),
            entryMin: Number(Math.min(entry, poiBottom).toFixed(decimals)),
            entryMax: Number(Math.max(entry, poiTop).toFixed(decimals)),
            stopLoss: sl,
            takeProfit1: tp1,
            takeProfit2: tp2,
            zoneFreshness: measureZoneFreshness(fvg ?? ob, confirmedBars),
            hasLiquiditySweepOrDol: true,
            invalidationEn: `LTF candle closes above root POI high ${poiTop.toFixed(decimals)}`,
            invalidationVi: `Nến LTF đóng cửa phá vỡ trên đỉnh vùng POI ${poiTop.toFixed(decimals)}`,
            notesVi: [
              "Quét thanh khoản Buy-Side (BSL) rõ rệt trước nhịp đảo chiều.",
              "Xung lực Displacement tạo cấu trúc MSS kèm FVG/OB giảm tươi đạt chuẩn biên độ.",
              `Vào lệnh theo mô hình ${executionModel} tại vùng POI [${poiBottom.toFixed(decimals)} - ${poiTop.toFixed(decimals)}].`,
            ],
            notesEn: [
              "Clear Buy-Side Liquidity (BSL) raid prior to reversal.",
              "Displacement impulse generated MSS leaving a qualified bearish FVG/OB.",
              `Executed via ${executionModel} model inside POI [${poiBottom.toFixed(decimals)} - ${poiTop.toFixed(decimals)}].`,
            ],
          });
        }
      }
    }

    return candidates;
  }
}
