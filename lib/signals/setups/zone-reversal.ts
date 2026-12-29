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

const MAX_ZONE_AGE_BARS = 20;

/**
 * Picks the freshest qualified imbalance or supply/demand zone (rejects micro-pip noise
 * and stale zones formed > 20 bars ago).
 */
function pickQualifiedZone(
  fvgs: Array<{ top: number; bottom: number; index: number }>,
  obs: Array<{ top: number; bottom: number; index: number }>,
  confirmedBars: OhlcBar[],
  atr: number,
  decimals: number,
): {
  imbalance: { top: number; bottom: number; index: number } | undefined;
  zone: { top: number; bottom: number; index: number } | undefined;
} {
  const lastIdx = confirmedBars.length - 1;
  const tickSize = Math.pow(10, -decimals);
  const minImbalanceWidth = Math.max(atr * 0.25, tickSize * 3);
  const minZoneWidth = Math.max(atr * 0.2, tickSize * 3);

  const qualifiedImbalance = fvgs.findLast((z) => {
    const age = lastIdx - z.index;
    const width = z.top - z.bottom;
    if (age < 0 || age > MAX_ZONE_AGE_BARS || width < minImbalanceWidth) return false;
    const midBar = confirmedBars[z.index];
    if (!midBar) return true;
    return midBar.high - midBar.low >= atr * 0.75;
  });

  const qualifiedZone = obs.findLast((z) => {
    const age = lastIdx - z.index;
    const width = z.top - z.bottom;
    return age >= 0 && age <= MAX_ZONE_AGE_BARS && width >= minZoneWidth;
  });

  return { imbalance: qualifiedImbalance, zone: qualifiedZone };
}

/**
 * Evaluates failed-break/sweep + structure-shift zone entries and classifies them
 * directly into `trend_pullback` (HTF-aligned) or `false_breakout` (counter-HTF reversal).
 */
export class ZoneReversalStrategy implements PriceActionSetupStrategy {
  public readonly setupType = "false_breakout" as const;
  public readonly priority = 5;

  public evaluate(context: PriceActionSetupContext): CandidateSetup[] {
    const {
      hasLowSweep,
      hasHighSweep,
      hasBullMss,
      hasBearMss,
      ltfPa,
      htfBias,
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

    // Buy: failed low break -> bullish shift/displacement -> qualified fresh zone
    if (hasLowSweep && (hasBullMss || ltfPa.lastCandle.isDisplacement)) {
      const { imbalance, zone } = pickQualifiedZone(
        activeBullFvgs,
        activeBullObs,
        confirmedBars,
        atr,
        decimals,
      );
      if (imbalance || zone) {
        const poiBottom = imbalance ? imbalance.bottom : zone ? zone.bottom : recentLow;
        const poiTop = imbalance
          ? imbalance.top
          : zone
            ? zone.top
            : Math.max(signalCandle.open, signalCandle.close);
        const midpoint = (poiTop + poiBottom) / 2;

        let entry = signalCandle.close;
        if (executionModel === "limit_ce") entry = midpoint;
        else if (executionModel === "retest") entry = poiTop;

        const limitGeoValid =
          executionModel === "confirmation" || entry <= signalCandle.close + atr * 0.35;

        if (limitGeoValid) {
          const sl = Number((poiBottom - atrBuffer).toFixed(decimals));
          const riskDist = Math.abs(entry - sl);
          const tp1 = Number(Math.max(bslTarget, entry + riskDist * 2.1).toFixed(decimals));
          const tp1Dist = Math.abs(tp1 - entry);
          const tp2 = Number((tp1 + Math.max(riskDist * 1.5, tp1Dist * 0.5)).toFixed(decimals));
          const setup = htfBias === "bullish" ? "trend_pullback" : "false_breakout";

          candidates.push({
            setup,
            direction: "buy",
            entryPrice: Number(entry.toFixed(decimals)),
            entryMin: Number(Math.min(entry, poiBottom).toFixed(decimals)),
            entryMax: Number(Math.max(entry, poiTop).toFixed(decimals)),
            stopLoss: sl,
            takeProfit1: tp1,
            takeProfit2: tp2,
            zoneFreshness: measureZoneFreshness(imbalance ?? zone, confirmedBars),
            hasLiquiditySweepOrDol: true,
            invalidationEn:
              setup === "trend_pullback"
                ? `Price breaks below pullback zone ${poiBottom.toFixed(decimals)}`
                : `Price breaks below false break trap low ${poiBottom.toFixed(decimals)}`,
            invalidationVi:
              setup === "trend_pullback"
                ? `Giá phá thủng xuống dưới vùng hồi quy ${poiBottom.toFixed(decimals)}`
                : `Giá xuyên thủng đáy bẫy phá vỡ giả ${poiBottom.toFixed(decimals)}`,
            notesVi:
              setup === "trend_pullback"
                ? [
                    "Xu hướng khung lớn HTF ủng hộ đà tăng bền vững.",
                    `Giá hồi về vùng giá chiết khấu/POI [${poiBottom.toFixed(decimals)} - ${poiTop.toFixed(decimals)}].`,
                    "Nến phản ứng xác nhận lực cầu quay trở lại theo xu hướng chính.",
                  ]
                : [
                    "Bẫy phá vỡ giả đáy (Bear Trap): giá quét thủng hỗ trợ nhưng đóng nến rút chân vào trong.",
                    "Nến tiếp theo xác nhận đà tăng quay trở lại.",
                    "Mục tiêu chốt lời hướng về Equilibrium và biên trên range.",
                  ],
            notesEn:
              setup === "trend_pullback"
                ? [
                    "HTF trend structure supports bullish continuation.",
                    `Price pulled back into discount/POI zone [${poiBottom.toFixed(decimals)} - ${poiTop.toFixed(decimals)}].`,
                    "Reaction candle confirmed buyers resuming the main trend.",
                  ]
                : [
                    "Bear Trap / False Breakdown: price breached support but closed back inside range.",
                    "Subsequent candle delivered bullish momentum.",
                    "Targeting Equilibrium and upper range boundary.",
                  ],
          });
        }
      }
    }

    // Sell: failed high break -> bearish shift/displacement -> qualified fresh zone
    if (hasHighSweep && (hasBearMss || ltfPa.lastCandle.isDisplacement)) {
      const { imbalance, zone } = pickQualifiedZone(
        activeBearFvgs,
        activeBearObs,
        confirmedBars,
        atr,
        decimals,
      );
      if (imbalance || zone) {
        const poiTop = imbalance
          ? imbalance.top
          : zone
            ? zone.top
            : Math.max(signalCandle.open, signalCandle.close);
        const poiBottom = imbalance ? imbalance.bottom : zone ? zone.bottom : recentHigh;
        const midpoint = (poiTop + poiBottom) / 2;

        let entry = signalCandle.close;
        if (executionModel === "limit_ce") entry = midpoint;
        else if (executionModel === "retest") entry = poiBottom;

        const limitGeoValid =
          executionModel === "confirmation" || entry >= signalCandle.close - atr * 0.35;

        if (limitGeoValid) {
          const sl = Number((poiTop + atrBuffer).toFixed(decimals));
          const riskDist = Math.abs(sl - entry);
          const tp1 = Number(Math.min(sslTarget, entry - riskDist * 2.1).toFixed(decimals));
          const tp1Dist = Math.abs(entry - tp1);
          const tp2 = Number((tp1 - Math.max(riskDist * 1.5, tp1Dist * 0.5)).toFixed(decimals));
          const setup = htfBias === "bearish" ? "trend_pullback" : "false_breakout";

          candidates.push({
            setup,
            direction: "sell",
            entryPrice: Number(entry.toFixed(decimals)),
            entryMin: Number(Math.min(entry, poiBottom).toFixed(decimals)),
            entryMax: Number(Math.max(entry, poiTop).toFixed(decimals)),
            stopLoss: sl,
            takeProfit1: tp1,
            takeProfit2: tp2,
            zoneFreshness: measureZoneFreshness(imbalance ?? zone, confirmedBars),
            hasLiquiditySweepOrDol: true,
            invalidationEn:
              setup === "trend_pullback"
                ? `Price breaks above pullback zone ${poiTop.toFixed(decimals)}`
                : `Price breaks above false break trap high ${poiBottom.toFixed(decimals)}`,
            invalidationVi:
              setup === "trend_pullback"
                ? `Giá phá thủng lên trên vùng hồi quy ${poiTop.toFixed(decimals)}`
                : `Giá xuyên thủng đỉnh bẫy phá vỡ giả ${poiBottom.toFixed(decimals)}`,
            notesVi:
              setup === "trend_pullback"
                ? [
                    "Xu hướng khung lớn HTF ủng hộ đà giảm bền vững.",
                    `Giá hồi về vùng giá cao/POI [${poiBottom.toFixed(decimals)} - ${poiTop.toFixed(decimals)}].`,
                    "Nến phản ứng xác nhận lực cung quay trở lại theo xu hướng chính.",
                  ]
                : [
                    "Bẫy phá vỡ giả đỉnh (Bull Trap): giá vượt đỉnh nhưng bị từ chối đóng nến dưới biên.",
                    "Nến tiếp theo phản công giảm giá dứt khoát.",
                    "Mục tiêu chốt lời tại Equilibrium và biên dưới của range.",
                  ],
            notesEn:
              setup === "trend_pullback"
                ? [
                    "HTF trend structure supports bearish continuation.",
                    `Price pulled back into premium/POI zone [${poiBottom.toFixed(decimals)} - ${poiTop.toFixed(decimals)}].`,
                    "Reaction candle confirmed sellers resuming the main trend.",
                  ]
                : [
                    "Bull Trap / False Breakout: price breached resistance but closed back inside range.",
                    "Subsequent candle delivered bearish momentum.",
                    "Targeting Equilibrium and lower range boundary.",
                  ],
          });
        }
      }
    }

    return candidates;
  }
}
