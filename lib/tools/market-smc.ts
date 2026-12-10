import { tool, zodSchema } from "ai";
import { z } from "zod";

import { confluenceConfidence, scoreMarketConfluence } from "@/lib/desk/interpret-confluence";
import type { InterpretInput } from "@/lib/desk/interpret-schema";
import { resolveSignalTier } from "@/lib/desk/interpret-tiers";
import type { DeskSmcResponse } from "@/lib/desk/smc";
import { getMarketStatusInfo } from "@/lib/forex/holiday-utils";
import {
  computePivotPoints,
  computeSupportResistance,
  defaultSwingLength,
} from "@/lib/forex/indicators";
import { computeLocalAtr } from "@/lib/forex/indicators/support-resistance";
import {
  computeHtfLevels,
  computeLiquiditySweeps,
} from "@/lib/forex/indicators/suite-engine";
import { computeAtrPack } from "@/lib/forex/indicators/atr";
import { resolveForexSymbol } from "@/lib/forex/instruments";
import { detectPoiRejections, type PoiZone } from "@/lib/forex/poi-rejection";
import { evaluatePosition } from "@/lib/forex/position-evaluator";
import { analyzePriceAction } from "@/lib/forex/price-action";
import { analysisBarsOf } from "@/lib/forex/series-bars";
import { fetchForexSeries, type ForexSeriesResult, type ForexTimeframe } from "@/lib/forex/series-fetcher";
import { analyzeSessions } from "@/lib/forex/sessions";
import { activeSilverBullets } from "@/lib/forex/sessions/silver-bullet";
import { analyzeMtfStructure, analyzeSmc, smcModelBrief } from "@/lib/forex/smc";
import { runMarketCalendar } from "./market-calendar";
import { runMarketSession } from "./market-session";
import { ForexSymbolSchema, TimeframeSchema, type Timeframe } from "./schemas";
import { formatToolModelOutput, getSymbolDecimals, withTimeout } from "./shared";

const SUB_TOOL_TIMEOUT_MS = 25_000;

const MarketSmcInputSchema = z.object({
  symbol: ForexSymbolSchema,
  mode: z
    .enum(["structure", "full", "score"])
    .optional()
    .default("structure")
    .describe(
      "structure (SMC 1-2 TF: FVG/OB/BOS/Liquidity/P-D) | full (Top-Down H4+H1+M30+M15+M5 + Sessions + Calendar) | score (0-100 Desk Score & 9-pt A+ Scorecard).",
    ),
  timeframe: TimeframeSchema.optional().describe(
    "Main/LTF timeframe. Default h1 (structure) or m15 (full/score). Use m5 for Silver Bullet.",
  ),
  htfTimeframe: TimeframeSchema.optional().describe(
    "Optional higher TF for MTF bias (e.g. h4 when LTF=h1).",
  ),
  includeM5: z.boolean().optional().describe("In full mode: include M5 trigger (default true)."),
  calendarScope: z
    .enum(["week", "today", "tomorrow", "next_24h", "upcoming_high"])
    .optional()
    .describe("In full mode: calendar scope (default today)."),
  includeSilverBullet: z.boolean().optional().describe("Default true."),
  lookbackDays: z.number().int().min(1).max(60).optional(),
  fromDate: z.string().optional(),
  toDate: z.string().optional(),
  swingLength: z.number().int().min(2).max(30).optional(),
  position: z
    .object({
      type: z.enum(["buy", "sell"]),
      entryPrice: z.number().optional(),
      tp: z.number().optional(),
      sl: z.number().optional(),
      entryTime: z.string().optional(),
    })
    .optional()
    .describe("Optional position check in full mode."),
});

export type MarketSmcInput = z.infer<typeof MarketSmcInputSchema>;

function defaultHtf(ltf: Timeframe): Timeframe {
  switch (ltf) {
    case "m5":
      return "m30";
    case "m15":
      return "h1";
    case "m30":
    case "h1":
    case "h2":
      return "h4";
    case "h4":
    case "d1":
      return "d1";
    default:
      return "h4";
  }
}

function buildSmcFromSeries(
  series: ForexSeriesResult,
  decimals: number,
  swingLength?: number,
  htf?: { series: ForexSeriesResult; timeframe: ForexTimeframe },
) {
  const tf = series.timeframe as ForexTimeframe;
  const bars = analysisBarsOf(series);
  const L = swingLength ?? defaultSwingLength(tf);
  const smc = analyzeSmc(bars, { swingLength: L, decimals });

  let mtf:
    | {
        htfTimeframe: string;
        htfBias: "bullish" | "bearish" | "neutral";
        ltfBias: "bullish" | "bearish" | "neutral";
        confluence: "aligned_bull" | "aligned_bear" | "mixed" | "neutral";
        narrative: string;
        htfPremiumDiscount?: typeof smc.premiumDiscount;
      }
    | undefined;

  if (htf && htf.timeframe !== tf) {
    const m = analyzeMtfStructure({
      htfBars: analysisBarsOf(htf.series),
      ltfBars: bars,
      htfTimeframe: htf.timeframe,
      ltfTimeframe: tf,
      htfSwingLength: defaultSwingLength(htf.timeframe),
      ltfSwingLength: L,
      decimals,
    });
    mtf = {
      htfTimeframe: htf.timeframe,
      htfBias: m.htf.bias,
      ltfBias: m.ltf.bias,
      confluence: m.confluence,
      narrative: m.narrative,
      htfPremiumDiscount: m.htf.premiumDiscount ?? null,
    };
  }

  let modelBrief = smcModelBrief(smc, series.symbol, series.timeframe, {
    last: series.analysis.last,
  });
  if (mtf) modelBrief = `${modelBrief} || MTF: ${mtf.narrative}`;

  const htfLevels = computeHtfLevels(bars);
  const localAtr = computeLocalAtr(bars);
  const sweeps = computeLiquiditySweeps(bars, {
    timeframe: tf,
    decimals,
    atrValue: localAtr > 0 ? localAtr : undefined,
    htf: htfLevels,
  });

  const poiZones: PoiZone[] = [];
  for (const ob of smc.orderBlocks) {
    if (ob.status === "active" || ob.status === "breaker") {
      poiZones.push({
        id: `ob-${ob.index}`,
        type: "ob",
        direction: ob.direction,
        top: ob.top,
        bottom: ob.bottom,
      });
    }
  }
  for (const f of smc.fvg) {
    if (!f.mitigated) {
      poiZones.push({
        id: `fvg-${f.index}`,
        type: "fvg",
        direction: f.direction,
        top: f.top,
        bottom: f.bottom,
      });
    }
  }
  if (smc.premiumDiscount?.levels && smc.premiumDiscount.impulse) {
    const oteDir = smc.premiumDiscount.impulse === "up" ? "bull" : "bear";
    const lo = Math.min(smc.premiumDiscount.levels.ote618, smc.premiumDiscount.levels.ote79);
    const hi = Math.max(smc.premiumDiscount.levels.ote618, smc.premiumDiscount.levels.ote79);
    if (hi > lo) {
      poiZones.push({
        id: "ote-zone",
        type: "ote",
        direction: oteDir,
        top: hi,
        bottom: lo,
      });
    }
  }

  const poiRejections =
    localAtr > 0 && poiZones.length > 0
      ? detectPoiRejections(bars, poiZones, localAtr, {
          decimals,
          maxDistanceAtr: 2.0,
          lookbackBars: 3,
        }).slice(0, 5)
      : [];

  const liquiditySweeps = {
    hasRecentLowSweep: sweeps.hasRecentLowSweep,
    hasRecentHighSweep: sweeps.hasRecentHighSweep,
    latestLowSweepExtreme: sweeps.latestLowSweepExtreme ?? null,
    latestHighSweepExtreme: sweeps.latestHighSweepExtreme ?? null,
    liveSweeps: sweeps.liveSweeps.slice(0, 3).map((s) => ({
      side: s.side,
      source: s.source,
      level: s.level,
      status: s.status,
      sweepExtreme: s.sweepExtreme,
    })),
    recentSweeps: sweeps.recentSweeps.slice(0, 4).map((s) => ({
      side: s.side,
      source: s.source,
      level: s.level,
      sweepMode: s.sweepMode,
      sweepExtreme: s.sweepExtreme,
      pierceAtrRatio: s.pierceAtrRatio,
    })),
    unsweptBsl: sweeps.unsweptBsl.slice(0, 4).map((p) => ({ source: p.source, level: p.level })),
    unsweptSsl: sweeps.unsweptSsl.slice(0, 4).map((p) => ({ source: p.source, level: p.level })),
  };

  const sweepParts: string[] = [];
  if (htfLevels.pdh != null || htfLevels.pdl != null) {
    sweepParts.push(`HTF_LV[PDH=${htfLevels.pdh ?? "-"},PDL=${htfLevels.pdl ?? "-"},PWH=${htfLevels.pwh ?? "-"},PWL=${htfLevels.pwl ?? "-"}]`);
  }
  if (
    sweeps.hasRecentLowSweep ||
    sweeps.hasRecentHighSweep ||
    sweeps.liveSweeps.length > 0 ||
    sweeps.unsweptBsl.length > 0 ||
    sweeps.unsweptSsl.length > 0
  ) {
    const bslStr = liquiditySweeps.unsweptBsl.map((p) => `${p.source}@${p.level}`).join(",");
    const sslStr = liquiditySweeps.unsweptSsl.map((p) => `${p.source}@${p.level}`).join(",");
    sweepParts.push(
      `SWEEPS[lowSweep=${sweeps.hasRecentLowSweep},highSweep=${sweeps.hasRecentHighSweep},live=${sweeps.liveSweeps.length},BSL=${bslStr || "-"},SSL=${sslStr || "-"}]`,
    );
  }
  const activeRej = poiRejections.filter((r) => r.rejected);
  if (activeRej.length > 0) {
    sweepParts.push(`POI_REJ=[${activeRej.slice(0, 3).map((r) => r.detailVi).join("; ")}]`);
  } else if (poiRejections.length > 0) {
    sweepParts.push(`NEAREST_POI=[${poiRejections.slice(0, 2).map((r) => r.detailVi).join("; ")}]`);
  }
  if (sweepParts.length > 0) {
    modelBrief = `${modelBrief} || ${sweepParts.join(" | ")}`;
  }

  return {
    kind: "forex_smc" as const,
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
    structure: smc.structure,
    fvg: smc.fvg,
    orderBlocks: smc.orderBlocks,
    liquidity: smc.liquidity,
    drawOnLiquidity: smc.drawOnLiquidity,
    premiumDiscount: smc.premiumDiscount,
    nearestLevels: smc.nearestLevels,
    htfLevels,
    liquiditySweeps,
    poiRejections: poiRejections.map((r) => ({
      id: r.zone.id,
      type: r.zone.type,
      direction: r.zone.direction,
      top: r.zone.top,
      bottom: r.zone.bottom,
      distanceAtr: r.distanceAtr,
      rejected: r.rejected,
      strength: r.strength,
      detailVi: r.detailVi,
    })),
    mtf,
    modelBrief,
    disclaimer: "Heuristic educational SMC — not trade signals. Confirm on your platform.",
  };
}

function buildTaFromSeries(
  series: ForexSeriesResult,
  decimals: number,
  d1Bars?: ReturnType<typeof analysisBarsOf>,
  position?: MarketSmcInput["position"],
) {
  const tf = series.timeframe as ForexTimeframe;
  const full = analysisBarsOf(series);
  const a = series.analysis;
  const atrPack = computeAtrPack(full, { decimals });
  const pivot =
    computePivotPoints(full, {
      method: "fibonacci",
      anchor: "auto",
      chartTimeframe: tf,
      decimals,
      htfBars: d1Bars,
    }) ?? undefined;
  const sr = computeSupportResistance(full, {
    decimals,
    swingLength: defaultSwingLength(tf),
    method: "aio_pattern",
  });
  const posEval = position ? evaluatePosition(full, position, decimals) : null;

  const modelBrief = [
    `${series.symbol} ${tf.toUpperCase()}`,
    `range ${series.from.slice(0, 10)} → ${series.to.slice(0, 10)}`,
    `bars=${series.analysisBars}`,
    `last=${a.last}`,
    `open=${a.open} high=${a.high} low=${a.low}`,
    `EXTREMES[Low=${a.low},High=${a.high}]`,
    posEval ? `POS_EVAL=${posEval.summaryVi} (status=${posEval.status})` : null,
    `change=${a.changePct}%`,
    `range%=${a.rangePct}`,
    `volσ=${a.volatilityPct}%`,
    `trend=${a.trend}`,
    `intent=strategy`,
    `modules=atr+pivot_fib+sr`,
    atrPack ? `ATR14=${atrPack.value}(${atrPack.pct}% of price)` : null,
    pivot
      ? `Pivot(${pivot.method})=${pivot.pivot} R1=${pivot.r1} R2=${pivot.r2} R3=${pivot.r3} S1=${pivot.s1} S2=${pivot.s2} S3=${pivot.s3} pivotPeriod=${pivot.basis?.period ?? "n/a"}`
      : null,
    sr ? `S=[${sr.supports.join(",")}] R=[${sr.resistances.join(",")}]` : null,
  ]
    .filter(Boolean)
    .join(" | ");

  return {
    symbol: series.symbol,
    label: series.label,
    timeframe: series.timeframe,
    from: series.from,
    to: series.to,
    analysis: { ...a, bars: series.analysisBars },
    snapshot: {
      kind: "forex_snapshot" as const,
      symbol: series.symbol,
      label: series.label,
      timeframe: series.timeframe,
      from: series.from,
      to: series.to,
      bars: series.analysisBars,
      last: a.last,
      changePct: a.changePct,
      rangePct: a.rangePct,
      volatilityPct: a.volatilityPct,
      trend: a.trend,
      decimals,
      cached: series.cached ?? false,
    },
    levels:
      pivot || sr
        ? {
            kind: "forex_levels" as const,
            pivot: pivot ?? null,
            supports: sr?.supports,
            resistances: sr?.resistances,
            srMethod: sr?.method,
          }
        : undefined,
    atr: atrPack ? { value: atrPack.value, pct: atrPack.pct } : undefined,
    intent: "strategy",
    modules: ["atr", "pivot_fib", "sr"],
    source: series.source ?? "gate",
    cached: series.cached ?? false,
    modelBrief,
  };
}

export async function runMarketSmc(args: MarketSmcInput) {
  const mode = args.mode ?? "structure";
  const decimals = getSymbolDecimals(args.symbol);

  if (mode === "score") {
    const cleanSym = resolveForexSymbol(args.symbol) || args.symbol.toUpperCase();
    const tf = (args.timeframe ?? "m15") as ForexTimeframe;
    const lb = args.lookbackDays ?? (tf === "m5" ? 3 : tf === "m15" || tf === "m30" ? 7 : 14);

    try {
      const htf: ForexTimeframe =
        tf === "m5" || tf === "m15" ? "h1" : tf === "m30" || tf === "h1" || tf === "h2" ? "h4" : "d1";

      const [series, htfSeries] = await Promise.all([
        fetchForexSeries({ symbol: cleanSym, timeframe: tf, lookbackDays: lb }),
        htf !== tf
          ? fetchForexSeries({
              symbol: cleanSym,
              timeframe: htf,
              lookbackDays: htf === "d1" ? 60 : htf === "h4" ? 30 : 21,
            })
          : Promise.resolve(null),
      ]);

      if ("error" in series) return { error: series.error, symbol: cleanSym };

      const bars = analysisBarsOf(series);
      if (bars.length < 15) {
        return { error: `Không đủ dữ liệu nến cho ${cleanSym} (${tf.toUpperCase()}).`, symbol: cleanSym };
      }

      const pivot = computePivotPoints(bars, {
        method: "fibonacci",
        anchor: "auto",
        chartTimeframe: tf,
        decimals,
      });
      const sr = computeSupportResistance(bars, { decimals, swingLength: defaultSwingLength(tf) });
      const pa = analyzePriceAction(bars, decimals);
      const smcRaw = analyzeSmc(bars, { decimals, swingLength: defaultSwingLength(tf) });

      let mtf: DeskSmcResponse["mtf"] | undefined;
      if (htfSeries && !("error" in htfSeries)) {
        const m = analyzeMtfStructure({
          htfBars: analysisBarsOf(htfSeries),
          ltfBars: bars,
          htfTimeframe: htf,
          ltfTimeframe: tf,
          htfSwingLength: defaultSwingLength(htf),
          ltfSwingLength: defaultSwingLength(tf),
          decimals,
        });
        mtf = {
          htfTimeframe: htf,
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

      let sessions: InterpretInput["sessions"] = null;
      try {
        const sess = analyzeSessions(bars, { decimals, lastDayOnly: true });
        sessions = {
          activeKillzones: sess.activeKillzones,
          silverBulletActive: activeSilverBullets().length > 0,
        };
      } catch {
        sessions = null;
      }

      const lastPrice = bars[bars.length - 1]!.close;
      const input: InterpretInput = {
        symbol: cleanSym,
        timeframe: tf,
        last: lastPrice,
        decimals,
        changePct: series.analysis.changePct,
        trend: series.analysis.trend,
        locale: "vi",
        bars,
        priceAction: pa,
        indicators: {
          atr: {
            value: pa?.lastCandle?.atr ?? null,
            pct:
              pa?.lastCandle?.atr != null && lastPrice !== 0
                ? Number(((pa.lastCandle.atr / lastPrice) * 100).toFixed(3))
                : null,
            overlay: [],
          },
          pivot,
          sr,
        },
        smc: { ...smcRaw, mtf, modelBrief: "" },
        sessions,
      };

      const pre = scoreMarketConfluence(input);
      const tier = resolveSignalTier(pre.score);
      const confidence = confluenceConfidence(pre);
      const brief = smcModelBrief(smcRaw, cleanSym, tf, { last: lastPrice });
      const briefWithMtf = mtf?.narrative ? `${brief} || MTF: ${mtf.narrative}` : brief;
      const factorBrief = pre.factors
        .slice(0, 12)
        .map((f) => `${f.id}=${f.side}(${f.weight})`)
        .join(" ");
      const poiBrief = pre.poiRejections
        .filter((r) => r.rejected)
        .slice(0, 2)
        .map((r) => r.detailVi)
        .join("; ");

      const modelBrief = [
        `${cleanSym} ${tf.toUpperCase()} | Desk Score: ${pre.score}/100 → ${tier.labelVi} (${confidence.toUpperCase()})`,
        `regime=${pre.regime} | families: alignedBull=${pre.familyAlignment.alignedBull} alignedBear=${pre.familyAlignment.alignedBear} nets=${JSON.stringify(pre.familyAlignment.nets)}`,
        poiBrief ? `POI_REJECT: ${poiBrief}` : null,
        `factors: ${factorBrief}`,
        `available=${pre.available.join(",")}`,
        pre.missing.length ? `missing=${pre.missing.join(",")}` : null,
      ]
        .filter(Boolean)
        .join(" | ");

      return {
        kind: "forex_interpret" as const,
        symbol: cleanSym,
        timeframe: tf,
        last: lastPrice,
        score: pre.score,
        signal: tier.signal,
        confidence,
        tierLabel: tier.labelVi,
        regime: pre.regime,
        familyAlignment: pre.familyAlignment,
        factors: pre.factors.map((f) => ({
          id: f.id,
          side: f.side,
          weight: f.weight,
          family: f.family,
          detail: f.detail,
        })),
        poiRejections: pre.poiRejections.filter((r) => r.rejected).map((r) => r.detailVi),
        available: pre.available,
        missing: pre.missing,
        modelBrief: `${briefWithMtf} || ${modelBrief}`,
        disclaimer: "Heuristic educational confluence — not investment advice, no profit guarantees.",
      };
    } catch (err) {
      return {
        error: err instanceof Error ? err.message : `Lỗi phân tích confluence cho ${cleanSym}`,
        symbol: cleanSym,
      };
    }
  }

  if (mode === "full") {
    const ltf = (args.timeframe ?? "m15") as Timeframe;
    const htf = (args.htfTimeframe ?? defaultHtf(ltf)) as Timeframe;
    const scope = args.calendarScope ?? "today";
    const shouldFetchM5 = args.includeM5 !== false;
    const ltfLb = args.lookbackDays ?? (ltf === "m5" ? 3 : ltf === "m15" || ltf === "m30" ? 7 : 14);
    const sessLb = args.lookbackDays ?? (ltf === "m5" ? 2 : 3);

    const neededTfs: Array<{ tf: Timeframe; lb: number }> = [
      { tf: "d1", lb: 60 },
      { tf: "h4", lb: 30 },
      { tf: "h1", lb: 14 },
      { tf: "m30", lb: 7 },
      { tf: "m15", lb: 7 },
    ];
    if (shouldFetchM5) neededTfs.push({ tf: "m5", lb: 2 });
    if (!neededTfs.some((x) => x.tf === ltf)) neededTfs.push({ tf: ltf, lb: ltfLb });
    if (!neededTfs.some((x) => x.tf === htf)) neededTfs.push({ tf: htf, lb: htf === "h2" ? 14 : 21 });

    const [seriesSettled, sessionRaw, calRaw] = await Promise.all([
      Promise.allSettled(
        neededTfs.map(({ tf, lb }) =>
          withTimeout(
            fetchForexSeries({
              symbol: args.symbol,
              timeframe: tf,
              fromDate: args.fromDate,
              toDate: args.toDate,
              lookbackDays: args.fromDate ? undefined : lb,
            }),
            SUB_TOOL_TIMEOUT_MS,
            `SERIES_${tf.toUpperCase()}`,
          ),
        ),
      ),
      withTimeout(
        runMarketSession({
          symbol: args.symbol,
          timeframe: ltf,
          lookbackDays: args.fromDate ? undefined : sessLb,
          fromDate: args.fromDate,
          toDate: args.toDate,
          includeSilverBullet: args.includeSilverBullet !== false,
        }),
        SUB_TOOL_TIMEOUT_MS,
        "SESSION",
      ).catch((e) => ({ error: String(e) })),
      withTimeout(
        runMarketCalendar({
          symbol: args.symbol,
          scope,
          minImpact: "medium",
          limit: 30,
        }),
        SUB_TOOL_TIMEOUT_MS,
        "CALENDAR",
      ).catch((e) => ({ error: String(e) })),
    ]);

    const seriesMap = new Map<Timeframe, ForexSeriesResult | { error: string }>();
    neededTfs.forEach(({ tf }, idx) => {
      const settled = seriesSettled[idx]!;
      seriesMap.set(
        tf,
        settled.status === "fulfilled" ? settled.value : { error: String(settled.reason) },
      );
    });

    const d1Entry = seriesMap.get("d1");
    const d1Bars = d1Entry && !("error" in d1Entry) ? analysisBarsOf(d1Entry) : undefined;
    const htfEntry = seriesMap.get(htf);
    const validHtf = htfEntry && !("error" in htfEntry) ? { series: htfEntry, timeframe: htf } : undefined;

    const getSmc = (tf: Timeframe, withHtf = false) => {
      const s = seriesMap.get(tf);
      if (!s) return { error: `Missing ${tf}` };
      if ("error" in s) return { error: s.error, symbol: args.symbol };
      return buildSmcFromSeries(s, decimals, args.swingLength, withHtf ? validHtf : undefined);
    };
    const getTa = (tf: Timeframe, pos?: MarketSmcInput["position"]) => {
      const s = seriesMap.get(tf);
      if (!s) return { error: `Missing ${tf}` };
      if ("error" in s) return { error: s.error, symbol: args.symbol };
      return buildTaFromSeries(s, decimals, d1Bars, pos);
    };

    const smcH4Res = getSmc("h4");
    const taH4Res = getTa("h4");
    const smcH1Res = getSmc("h1");
    const taH1Res = getTa("h1");
    const smcM30Res = getSmc("m30");
    const taM30Res = getTa("m30");
    const smcRes = getSmc(ltf, true);
    const taM15Res = getTa("m15");
    const smcM5Res = shouldFetchM5 ? getSmc("m5") : undefined;
    const taM5Res = shouldFetchM5 ? getTa("m5", args.position) : undefined;

    const errors: string[] = [];
    const briefOf = (out: unknown, label: string): string => {
      if (!out || typeof out !== "object") return `${label}=empty`;
      if ("error" in out) {
        errors.push(`${label}: ${(out as { error: string }).error}`);
        return `${label}=ERROR`;
      }
      return (out as { modelBrief?: string }).modelBrief ?? `${label}=ok`;
    };

    const briefs = [
      briefOf(smcH4Res, "SMC_H4"),
      briefOf(taH4Res, "TA_H4"),
      briefOf(smcH1Res, "SMC_H1"),
      briefOf(taH1Res, "TA_H1"),
      briefOf(smcM30Res, "SMC_M30"),
      briefOf(taM30Res, "TA_M30"),
      briefOf(smcRes, `SMC_${ltf.toUpperCase()}`),
      briefOf(taM15Res, "TA_M15"),
      smcM5Res ? briefOf(smcM5Res, "SMC_M5") : "",
      taM5Res ? briefOf(taM5Res, "TA_M5") : "",
      briefOf(sessionRaw, "SESSION"),
      briefOf(calRaw, "CAL"),
    ].filter(Boolean);

    if ("error" in smcRes && "error" in sessionRaw) {
      return { error: errors.join(" · ") || "market_smc full failed", symbol: args.symbol };
    }

    const mStatus = getMarketStatusInfo();
    const marketTag = mStatus.isMarketClosed
      ? `MARKET_CLOSED (${mStatus.reason || "Weekend/Holiday"})`
      : `MARKET_OPEN (${mStatus.dayOfWeekVN})`;

    return {
      kind: "forex_full" as const,
      symbol: String(args.symbol).toUpperCase(),
      timeframe: ltf,
      htfTimeframe: htf === ltf ? undefined : htf,
      smcH4: smcH4Res,
      taH4: taH4Res,
      smcH1: smcH1Res,
      taH1: taH1Res,
      smcM30: smcM30Res,
      taM30: taM30Res,
      smc: smcRes,
      taM15: taM15Res,
      smcM5: smcM5Res,
      taM5: taM5Res,
      session: sessionRaw,
      calendar: calRaw,
      modelBrief: [`FULL ${String(args.symbol).toUpperCase()} Multi-TF H4+H1+M30+M15+M5 [${marketTag}]`, ...briefs].join(" || "),
      disclaimer: "Heuristic educational full ICT pack — not trade signals. Confirm on your platform.",
      errors: errors.length ? errors : undefined,
    };
  }

  // Default: mode === "structure"
  const tf = (args.timeframe ?? "h1") as ForexTimeframe;
  const defaultLb = tf === "m5" ? 3 : 14;
  const [series, htfSeries] = await Promise.all([
    fetchForexSeries({
      symbol: args.symbol,
      timeframe: tf,
      fromDate: args.fromDate,
      toDate: args.toDate,
      lookbackDays: args.fromDate ? undefined : (args.lookbackDays ?? defaultLb),
    }),
    args.htfTimeframe && args.htfTimeframe !== tf
      ? fetchForexSeries({
          symbol: args.symbol,
          timeframe: args.htfTimeframe as ForexTimeframe,
          fromDate: args.fromDate,
          toDate: args.toDate,
          lookbackDays: args.fromDate
            ? undefined
            : (args.lookbackDays ??
              (args.htfTimeframe === "d1" ? 60 : args.htfTimeframe === "h4" ? 30 : 21)),
        })
      : Promise.resolve(null),
  ]);

  if ("error" in series) return { error: series.error, symbol: args.symbol };

  const validHtf =
    htfSeries && !("error" in htfSeries) && args.htfTimeframe
      ? { series: htfSeries, timeframe: args.htfTimeframe as ForexTimeframe }
      : undefined;

  return buildSmcFromSeries(series, decimals, args.swingLength, validHtf);
}

export const marketSmcTool = tool({
  description:
    "Unified SMC/Price-Action analysis: mode='structure' (swings/FVG/OB/BOS/Liquidity/P-D), mode='full' (1-shot Top-Down H4+H1+M30+M15+M5 + Sessions + Calendar), or mode='score' (0-100 Desk Score + 9-pt A+ Scorecard + regime + POI rejections).",
  inputSchema: zodSchema(MarketSmcInputSchema),
  execute: async (args: MarketSmcInput) => runMarketSmc(args),
  toModelOutput: ({ output }) =>
    formatToolModelOutput(output, (rec) => {
      const brief = typeof rec.modelBrief === "string" ? rec.modelBrief : JSON.stringify(rec);
      const disc = typeof rec.disclaimer === "string" ? ` ${rec.disclaimer}` : "";
      const errs = Array.isArray(rec.errors) && rec.errors.length > 0 ? ` Partial errors: ${rec.errors.join("; ")}.` : "";
      return `${brief}.${disc}${errs} Chỉ dùng levels/events từ tool; không bịa số.`;
    }),
});
