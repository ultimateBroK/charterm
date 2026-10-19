import { tool, zodSchema } from "ai";
import { z } from "zod";

import { fetchForexSeries, type ForexTimeframe } from "@/lib/forex/series-fetcher";
import { analysisBarsOf } from "@/lib/forex/series-bars";
import {
  computePivotPoints,
  computeSupportResistance,
  defaultSwingLength,
} from "@/lib/forex/indicators";
import { analyzePriceAction } from "@/lib/forex/price-action";
import { analyzeMtfStructure, analyzeSmc, smcModelBrief } from "@/lib/forex/smc";
import {
  FOREX_PAIRS,
  resolveForexSymbol,
  supportedPairsHelp,
} from "@/lib/forex/instruments";
import { analyzeSessions } from "@/lib/forex/sessions";
import { activeSilverBullets } from "@/lib/forex/sessions/silver-bullet";
import {
  confluenceConfidence,
  scoreMarketConfluence,
} from "@/lib/desk/interpret-confluence";
import { resolveSignalTier } from "@/lib/desk/interpret-tiers";
import type { InterpretInput } from "@/lib/desk/interpret-schema";
import type { DeskSmcResponse } from "@/lib/desk/smc";

const TimeframeSchema = z.enum(["m5", "m15", "m30", "h1", "h2", "h4", "d1"]);

const InputSchema = z.object({
  symbol: z
    .string()
    .describe(`Forex symbol. Supported: ${supportedPairsHelp()}`),
  timeframe: TimeframeSchema.optional().describe(
    "LTF for the confluence scan. Default m15. m5 max ~7d lookback.",
  ),
  lookbackDays: z.number().int().min(1).max(60).optional(),
});

const InterpretResultSchema = z.object({
  kind: z.literal("forex_interpret"),
  symbol: z.string(),
  timeframe: z.string(),
  last: z.number(),
  /** 0–100 deterministic confluence score */
  score: z.number(),
  signal: z.enum(["buy", "sell", "wait"]),
  confidence: z.enum(["low", "medium", "high"]),
  tierLabel: z.string(),
  regime: z.enum(["trending", "ranging", "mixed"]),
  familyAlignment: z.object({
    alignedBull: z.number(),
    alignedBear: z.number(),
    nets: z.record(z.string(), z.number()),
  }),
  factors: z.array(
    z.object({
      id: z.string(),
      side: z.enum(["bull", "bear", "neutral"]),
      weight: z.number(),
      family: z.string(),
      detail: z.string(),
    }),
  ),
  poiRejections: z.array(z.string()),
  available: z.array(z.string()),
  missing: z.array(z.string()),
  modelBrief: z.string(),
  disclaimer: z.string(),
});

const OutputSchema = z.union([
  InterpretResultSchema,
  z.object({ error: z.string(), symbol: z.string().optional() }),
]);

/**
 * Deterministic multi-layer confluence verdict — the same engine as the desk
 * signal card (scoreMarketConfluence + resolveSignalTier + POI rejection),
 * exposed to the CHAT model which was previously limited to raw indicator
 * briefs with no regime/family/trigger synthesis.
 */
export const forexInterpretTool = tool({
  description:
    "Deterministic Pure Price Action confluence verdict: 0-100 Desk Score, signal (buy/sell/wait), 9-point A+ Scorecard (Grade A/B/C), market structure regime (trending/ranging via HTF/swings), Price Action family alignment (structure, location, poi_liquidity, candlestick, timing), factor list and POI rejection triggers (OB/FVG/Sweep). " +
    "Use for 'tín hiệu', 'nên mua/bán không', 'đánh giá tổng hợp', or when the user wants the confluence verdict without manually combining indicators. " +
    `Symbols: ${supportedPairsHelp()}. Educational heuristics only.`,
  inputSchema: zodSchema(InputSchema),
  outputSchema: zodSchema(OutputSchema),
  execute: async ({
    symbol,
    timeframe,
    lookbackDays,
  }: z.infer<typeof InputSchema>) => {
    const cleanSym = resolveForexSymbol(symbol) || symbol.toUpperCase();
    const tf = (timeframe ?? "m15") as ForexTimeframe;
    const resolved = resolveForexSymbol(cleanSym);
    const decimals = resolved ? FOREX_PAIRS[resolved].decimals : 5;
    const lb =
      lookbackDays ??
      (tf === "m5" ? 3 : tf === "m15" || tf === "m30" ? 7 : 14);

    try {
      const series = await fetchForexSeries({
        symbol: cleanSym as any,
        timeframe: tf,
        lookbackDays: lb,
      });
      if ("error" in series) return { error: series.error, symbol: cleanSym };

      const bars = analysisBarsOf(series);
      if (bars.length < 15) {
        return {
          error: `Không đủ dữ liệu nến cho ${cleanSym} (${tf.toUpperCase()}).`,
          symbol: cleanSym,
        };
      }

      const pivot = computePivotPoints(bars, {
        method: "fibonacci",
        anchor: "auto",
        chartTimeframe: tf,
        decimals,
      });
      const sr = computeSupportResistance(bars, {
        decimals,
        swingLength: defaultSwingLength(tf),
      });
      const pa = analyzePriceAction(bars, decimals);
      const smcRaw = analyzeSmc(bars, {
        decimals,
        swingLength: defaultSwingLength(tf),
      });

      // MTF layer — same wiring as the desk/forex-smc path.
      const htf: ForexTimeframe =
        tf === "m5" || tf === "m15"
          ? "h1"
          : tf === "m30" || tf === "h1" || tf === "h2"
            ? "h4"
            : "d1";
      let mtf: DeskSmcResponse["mtf"] | undefined;
      if (htf !== tf) {
        const htfSeries = await fetchForexSeries({
          symbol: cleanSym as any,
          timeframe: htf as ForexTimeframe,
          lookbackDays: htf === "d1" ? 60 : htf === "h4" ? 30 : 21,
        });
        if (!("error" in htfSeries)) {
          const m = analyzeMtfStructure({
            htfBars: analysisBarsOf(htfSeries),
            ltfBars: bars,
            htfTimeframe: htf,
            ltfTimeframe: tf,
            htfSwingLength: defaultSwingLength(htf as ForexTimeframe),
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
      }

      // Session context (killzones + Silver Bullet) — gates entry timing.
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
      const briefWithMtf = mtf?.narrative
        ? `${brief} || MTF: ${mtf.narrative}`
        : brief;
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
        poiRejections: pre.poiRejections
          .filter((r) => r.rejected)
          .map((r) => r.detailVi),
        available: pre.available,
        missing: pre.missing,
        modelBrief: `${briefWithMtf} || ${modelBrief}`,
        disclaimer:
          "Heuristic educational confluence — not investment advice, no profit guarantees.",
      };
    } catch (err: any) {
      return {
        error: err?.message || `Lỗi phân tích confluence cho ${cleanSym}`,
        symbol: cleanSym,
      };
    }
  },
  toModelOutput: ({ output }) => {
    if (!output || typeof output !== "object") {
      return { type: "text", value: String(output ?? "No data") };
    }
    if ("error" in output) {
      return {
        type: "text",
        value: `Tool error: ${(output as { error: string }).error || "Unknown error"}`,
      };
    }
    const o = output as { modelBrief?: string };
    return {
      type: "text",
      value: `${o.modelBrief || "Confluence verdict"}. Trả lời dựa CHỈ vào Desk Score/regime/factors — không bịa số; nếu regime=ranging hoặc confidence thấp thì nghiêng về chờ.`,
    };
  },
});
