import { fetchForexSeries, type ForexTimeframe } from "@/lib/forex/series-fetcher";
import { cacheGet, cacheSet, ttlForTimeframe } from "@/lib/forex/cache";
import {
  FOREX_PAIRS,
  resolveForexSymbol,
  type ForexSymbol,
} from "@/lib/forex/instruments";
import { defaultSwingLength } from "@/lib/forex/indicators";
import { analyzeMtfStructure, analyzeSmc, smcModelBrief } from "@/lib/forex/smc";
import { analysisBarsOf } from "@/lib/forex/series-bars";

import type { ForexDataSource } from "@/lib/forex/data-source";
import { DESK_ANALYZE_LOOKBACK } from "./defaults";
import { parseAnalyzeSymbol } from "./series";
import { parseTimeframe } from "./watchlist";

export type DeskSmcResponse = {
  kind: "forex_smc";
  symbol: string;
  label: string;
  timeframe: string;
  from: string;
  to: string;
  last: number;
  decimals: number;
  swingLength: number;
  bars: number;
  swings?: Array<{
    index: number;
    type: "high" | "low";
    level: number;
    time?: string;
  }>;
  structure: Array<{
    type: "bos" | "choch" | "mss";
    direction: "bull" | "bear";
    level: number;
    displacement?: boolean;
    hasFvg?: boolean;
    time?: string;
    brokenTime?: string;
    brokenIndex?: number;
    swingIndex?: number;
  }>;
  fvg: Array<{
    direction: "bull" | "bear";
    type?: "bisi" | "sibi";
    top: number;
    bottom: number;
    ce?: number;
    mitigated: boolean;
    inversion?: boolean;
    qualified?: boolean;
    gapAtr?: number;
    impulseAtr?: number;
    index?: number;
    time?: string;
    timestamp?: number;
    mitigatedTime?: string;
    mitigatedTimestamp?: number;
  }>;
  orderBlocks: Array<{
    direction: "bull" | "bear";
    top: number;
    bottom: number;
    meanThreshold?: number;
    status: "active" | "mitigated" | "breaker" | "invalidated";
    isBreaker?: boolean;
    index?: number;
    time?: string;
    timestamp?: number;
    mitigatedTime?: string;
    mitigatedTimestamp?: number;
  }>;
  liquidity: Array<{
    side: "buy_side" | "sell_side";
    pattern?: "eqh" | "eql" | "swing_high" | "swing_low";
    level: number;
    swept: boolean;
    members: number;
    startIndex?: number;
    endIndex?: number;
    time?: string;
    timestamp?: number;
    endTime?: string;
    endTimestamp?: number;
    sweptTime?: string;
    sweptTimestamp?: number;
  }>;
  drawOnLiquidity?: {
    bsl?: { side?: "buy_side" | "sell_side"; level: number; description: string; distancePct?: number };
    ssl?: { side?: "buy_side" | "sell_side"; level: number; description: string; distancePct?: number };
  };
  premiumDiscount: {
    zone: "premium" | "discount" | "equilibrium";
    position: number;
    equilibrium: number;
    dealingRangeHigh: number;
    dealingRangeLow: number;
    impulse?: "up" | "down";
    levels: {
      ote618: number;
      ote705: number;
      fib50: number;
    };
  } | null;
  nearestLevels: { support?: number; resistance?: number };
  mtf?: {
    htfTimeframe: string;
    htfBias: string;
    ltfBias: string;
    confluence: string;
    /** Machine brief for tools/AI — do not render raw in desk UI */
    narrative?: string;
    htfLastStructure?: {
      type: "bos" | "choch" | "mss";
      direction: "bull" | "bear";
      level: number;
    };
    ltfLastStructure?: {
      type: "bos" | "choch" | "mss";
      direction: "bull" | "bear";
      level: number;
    };
    htfZone?: "premium" | "discount" | "equilibrium";
    htfPosition?: number;
  };
  modelBrief: string;
  fetchedAt: string;
};

const HTF_DEFAULT: Partial<Record<ForexTimeframe, ForexTimeframe>> = {
  m1: "m15",
  m2: "m15",
  m3: "m15",
  m5: "h1",
  m10: "h1",
  m15: "h1",
  m30: "h4",
  m45: "h4",
  h1: "h4",
  h2: "h4",
  h3: "h12",
  h4: "d1",
  h8: "d1",
  h12: "d1",
  d1: "w1",
  w1: "mn",
  mn: "mn",
};

export async function buildDeskSmc(options?: {
  symbol?: string;
  timeframe?: string;
  htfTimeframe?: string | null;
  lookbackDays?: number;
  bypassCache?: boolean;
  source?: ForexDataSource;
}): Promise<DeskSmcResponse> {
  const symbol = parseAnalyzeSymbol(options?.symbol);
  const timeframe = parseTimeframe(options?.timeframe, "h1");
  const htfRaw = options?.htfTimeframe;
  const htfTimeframe =
    htfRaw === "none" || htfRaw === ""
      ? null
      : htfRaw
        ? parseTimeframe(htfRaw, HTF_DEFAULT[timeframe] ?? "h4")
        : (HTF_DEFAULT[timeframe] ?? null);

  const defaultLb =
    options?.lookbackDays ?? DESK_ANALYZE_LOOKBACK[timeframe] ?? 70;

  const cKey = `desk_smc:${symbol}:${timeframe}:${htfTimeframe ?? "none"}:${defaultLb}:${options?.source ?? "default"}`;
  if (!options?.bypassCache) {
    const cachedResp = cacheGet<DeskSmcResponse>(cKey);
    if (cachedResp) return cachedResp;
  }

  const needHtf = Boolean(htfTimeframe && htfTimeframe !== timeframe);
  const htfLb = needHtf ? (htfTimeframe === "d1" ? 60 : htfTimeframe === "h4" ? 30 : 21) : 0;

  const [series, htfSeries] = await Promise.all([
    fetchForexSeries({
      symbol,
      timeframe,
      source: options?.source,
      lookbackDays: defaultLb,
      bypassCache: options?.bypassCache,
      maxChartBars: 1000,
    }),
    needHtf
      ? fetchForexSeries({
          symbol,
          timeframe: htfTimeframe!,
          source: options?.source,
          lookbackDays: htfLb,
          bypassCache: options?.bypassCache,
        })
      : Promise.resolve(null),
  ]);

  if ("error" in series) throw new Error(series.error);

  const resolved = resolveForexSymbol(symbol) as ForexSymbol;
  const decimals = FOREX_PAIRS[resolved].decimals;
  const bars = analysisBarsOf(series);
  const L = defaultSwingLength(timeframe);
  const smc = analyzeSmc(bars, { swingLength: L, decimals });

  let mtf: DeskSmcResponse["mtf"];
  if (htfSeries && !("error" in htfSeries) && htfTimeframe) {
    const m = analyzeMtfStructure({
      htfBars: analysisBarsOf(htfSeries),
      ltfBars: bars,
      htfTimeframe,
      ltfTimeframe: timeframe,
      htfSwingLength: defaultSwingLength(htfTimeframe),
      ltfSwingLength: L,
      decimals,
    });
    mtf = {
      htfTimeframe,
      htfBias: m.htf.bias,
      ltfBias: m.ltf.bias,
      confluence: m.confluence,
      narrative: m.narrative,
      htfLastStructure: m.htf.lastStructure
        ? {
            type: m.htf.lastStructure.type,
            direction: m.htf.lastStructure.direction,
            level: m.htf.lastStructure.level,
          }
        : undefined,
      ltfLastStructure: m.ltf.lastStructure
        ? {
            type: m.ltf.lastStructure.type,
            direction: m.ltf.lastStructure.direction,
            level: m.ltf.lastStructure.level,
          }
        : undefined,
      htfZone: m.htf.premiumDiscount?.zone,
      htfPosition: m.htf.premiumDiscount?.position,
    };
  }

  let modelBrief = smcModelBrief(smc, series.symbol, series.timeframe, {
    last: series.analysis.last,
  });
  if (mtf?.narrative) modelBrief = `${modelBrief} || MTF: ${mtf.narrative}`;

  const pd = smc.premiumDiscount;

  const res: DeskSmcResponse = {
    kind: "forex_smc",
    symbol: series.symbol,
    label: series.label,
    timeframe: series.timeframe,
    from: series.from,
    to: series.to,
    last: series.analysis.last,
    decimals,
    swingLength: smc.swingLength,
    bars: smc.bars,
    swings: smc.swings,
    structure: smc.structure.map((s) => ({
      type: s.type,
      direction: s.direction,
      level: s.level,
      displacement: s.displacement,
      hasFvg: s.hasFvg,
      time: s.time,
      brokenTime: s.brokenTime,
      brokenIndex: s.brokenIndex,
      swingIndex: s.swingIndex,
    })),
    fvg: smc.fvg.map((f) => ({
      direction: f.direction,
      type: f.type,
      top: f.top,
      bottom: f.bottom,
      ce: f.ce,
      mitigated: f.mitigated,
      inversion: f.inversion,
      qualified: f.qualified,
      gapAtr: f.gapAtr,
      impulseAtr: f.impulseAtr,
      index: f.index,
      time: f.time,
      timestamp: f.timestamp,
      mitigatedTime: f.mitigatedTime,
      mitigatedTimestamp: f.mitigatedTimestamp,
    })),
    orderBlocks: smc.orderBlocks.map((o) => ({
      direction: o.direction,
      top: o.top,
      bottom: o.bottom,
      meanThreshold: o.meanThreshold,
      status: o.status,
      isBreaker: o.isBreaker,
      index: o.index,
      time: o.time,
      timestamp: o.timestamp,
      mitigatedTime: o.mitigatedTime,
      mitigatedTimestamp: o.mitigatedTimestamp,
    })),
    liquidity: smc.liquidity.map((l) => ({
      side: l.side,
      pattern: l.pattern,
      level: l.level,
      swept: l.swept,
      members: l.members,
      startIndex: l.startIndex,
      endIndex: l.endIndex,
      time: l.time,
      timestamp: l.timestamp,
      endTime: l.endTime,
      endTimestamp: l.endTimestamp,
      sweptTime: l.sweptTime,
      sweptTimestamp: l.sweptTimestamp,
    })),
    drawOnLiquidity: smc.drawOnLiquidity,
    premiumDiscount: pd
      ? {
          zone: pd.zone,
          position: pd.position,
          equilibrium: pd.equilibrium,
          dealingRangeHigh: pd.dealingRangeHigh,
          dealingRangeLow: pd.dealingRangeLow,
          impulse: pd.impulse,
          levels: {
            ote618: pd.levels.ote618,
            ote705: pd.levels.ote705,
            fib50: pd.levels.fib50,
          },
        }
      : null,
    nearestLevels: smc.nearestLevels,
    mtf,
    modelBrief,
    fetchedAt: new Date().toISOString(),
  };

  cacheSet(cKey, res, ttlForTimeframe(timeframe));
  return res;
}
