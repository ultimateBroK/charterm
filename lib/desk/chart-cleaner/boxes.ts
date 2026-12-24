import type { BoxOverlay } from "@/lib/charts/types";
import { computeReachableCorridor } from "@/lib/desk/zone-scoring";
import type { BoxBuildContext, CleanBoxesOptions } from "./types";
import { createProximityScale } from "./proximity-and-pivots";
import { appendSrBoxes } from "./boxes-sr";
import { appendSmcBoxes } from "./boxes-smc";
import { appendKillzoneBoxes, appendMarketBreakBoxes } from "./boxes-overlays";

/**
 * Builds indicator suite boxes according to indicator.pine:
 * - ProTrade Risk/Reward box: Profit zone (green) & Risk zone (red)
 * - SMC Order Blocks (+OB/-OB) & Breaker Blocks (+BB/-BB) with 50% Mean Threshold
 * - ICT Killzone Sessions: Asia, London, NY AM, NY PM
 */
export function buildCleanBoxes(options: CleanBoxesOptions): BoxOverlay[] {
  const { suite, indicators, candles } = options;
  const isDark = options.isDark ?? true;
  const boxes: BoxOverlay[] = [];

  if (!options.showMarketBreaks && Object.values(indicators).every((v) => !v)) {
    return [];
  }

  const lastCandle = candles && candles.length > 0 ? candles[candles.length - 1] : undefined;
  const prevCandle = candles && candles.length >= 2 ? candles[candles.length - 2] : undefined;
  const barStepSec =
    lastCandle && prevCandle ? Math.max(60, lastCandle.time - prevCandle.time) : 300;
  const currentChartTime = lastCandle ? lastCandle.time : Math.floor(Date.now() / 1000);
  const proxScale = createProximityScale(options.currentPrice, candles, options.atrValue);
  const corridor = computeReachableCorridor(options.currentPrice, candles, options.atrValue);
  const isEn = options.locale === "en";

  const confluenceLevels: number[] = [];
  if (suite?.htf) {
    for (const lv of [suite.htf.pdh, suite.htf.pdl, suite.htf.d2High, suite.htf.d2Low, suite.htf.pwh, suite.htf.pwl]) {
      if (typeof lv === "number" && Number.isFinite(lv)) confluenceLevels.push(lv);
    }
  }
  const smcConfluenceBands: Array<{ bottom: number; top: number }> = [];
  if (suite?.smc) {
    for (const b of [...suite.smc.bullObs, ...suite.smc.bearObs, ...suite.smc.bullBbs, ...suite.smc.bearBbs]) {
      if (!b.mitigated) smcConfluenceBands.push({ bottom: b.bottom, top: b.top });
    }
  }
  if (options.smcData?.fvg) {
    for (const f of options.smcData.fvg) {
      if (!f.mitigated && f.qualified) smcConfluenceBands.push({ bottom: f.bottom, top: f.top });
    }
  }

  const ctx: BoxBuildContext = {
    options,
    isDark,
    lastCandle,
    barStepSec,
    currentChartTime,
    proxScale,
    corridor,
    isEn,
    confluenceLevels,
    smcConfluenceBands,
  };
  appendSrBoxes(boxes, ctx);
  appendSmcBoxes(boxes, ctx);
  appendKillzoneBoxes(boxes, ctx);
  appendMarketBreakBoxes(boxes, ctx);

  return boxes;
}
