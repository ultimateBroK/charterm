import { tool, zodSchema } from "ai";
import { z } from "zod";

import { fetchForexSeries, type ForexTimeframe } from "@/lib/forex/series-fetcher";
import {
  FOREX_PAIRS,
  resolveForexSymbol,
  supportedPairsHelp,
} from "@/lib/forex/instruments";
import { defaultSwingLength } from "@/lib/forex/indicators";
import { analyzeMtfStructure, analyzeSmc, smcModelBrief } from "@/lib/forex/smc";
import { analysisBarsOf } from "@/lib/forex/series-bars";

const TimeframeSchema = z.enum(["m5", "m15", "m30", "h1", "h2", "h4", "d1"]);

const StructureSchema = z.object({
  type: z.enum(["bos", "choch", "mss"]),
  direction: z.enum(["bull", "bear"]),
  level: z.number(),
  displacement: z.boolean().optional(),
  hasFvg: z.boolean().optional(),
  swingIndex: z.number().optional(),
  brokenIndex: z.number().optional(),
  time: z.string().optional(),
  brokenTime: z.string().optional(),
});

const FvgSchema = z.object({
  direction: z.enum(["bull", "bear"]),
  type: z.enum(["bisi", "sibi"]).optional(),
  top: z.number(),
  bottom: z.number(),
  ce: z.number().optional(),
  index: z.number(),
  mitigated: z.boolean(),
  inversion: z.boolean().optional(),
  mitigatedIndex: z.number().optional(),
  time: z.string().optional(),
});

const ObSchema = z.object({
  direction: z.enum(["bull", "bear"]),
  top: z.number(),
  bottom: z.number(),
  meanThreshold: z.number().optional(),
  index: z.number(),
  status: z.enum(["active", "mitigated", "breaker", "invalidated"]),
  isBreaker: z.boolean().optional(),
  strengthPct: z.number().optional(),
  time: z.string().optional(),
});

const LiqSchema = z.object({
  direction: z.enum(["bull", "bear"]),
  side: z.enum(["buy_side", "sell_side"]),
  pattern: z.enum(["eqh", "eql", "swing_high", "swing_low"]).optional(),
  level: z.number(),
  startIndex: z.number(),
  endIndex: z.number(),
  swept: z.boolean(),
  sweptIndex: z.number().optional(),
  time: z.string().optional(),
  members: z.number(),
});

const DolSchema = z.object({
  side: z.enum(["buy_side", "sell_side"]),
  level: z.number(),
  description: z.string(),
  distancePct: z.number().optional(),
});

const PdSchema = z.object({
  dealingRangeHigh: z.number(),
  dealingRangeLow: z.number(),
  equilibrium: z.number(),
  position: z.number(),
  zone: z.enum(["premium", "discount", "equilibrium"]),
  impulse: z.enum(["up", "down"]).optional(),
  levels: z.object({
    ote618: z.number(),
    ote705: z.number(),
    ote79: z.number(),
    fib382: z.number(),
    fib50: z.number(),
    fib618: z.number(),
  }),
  method: z.string(),
});

const InputSchema = z.object({
  symbol: z.string().describe(`Forex symbol. Supported: ${supportedPairsHelp()}`),
  timeframe: TimeframeSchema.optional().describe(
    "LTF / main TF. Default h1. Use m5 for Silver Bullet intraday.",
  ),
  htfTimeframe: TimeframeSchema.optional().describe(
    "Optional higher TF for multi-timeframe bias (e.g. h4 when LTF=h1, or h1 when LTF=m5).",
  ),
  lookbackDays: z
    .number()
    .int()
    .min(1)
    .max(60)
    .optional()
    .describe("Default 14 h1; m5 default 3 (capped)."),
  fromDate: z.string().optional(),
  toDate: z.string().optional(),
  swingLength: z.number().int().min(2).max(30).optional(),
});

export const forexSmcTool = tool({
  description:
    "ICT/SMC structure: swings, FVG (CE 50%), BoS/CHoCH/MSS, Order/Breaker Blocks (Mean Threshold 50%), " +
    "Liquidity pools (BSL above highs / SSL below lows), Draw on Liquidity (DOL), Premium/Discount + OTE (0.705 sweet spot). " +
    "Set htfTimeframe for HTF bias + LTF confluence. m5 supported for Silver Bullet work. " +
    `Symbols: ${supportedPairsHelp()}. Educational heuristics only.`,
  inputSchema: zodSchema(InputSchema),
  outputSchema: zodSchema(
    z.union([
      z.object({
        kind: z.literal("forex_smc"),
        symbol: z.string(),
        label: z.string(),
        timeframe: z.string(),
        from: z.string(),
        to: z.string(),
        last: z.number(),
        decimals: z.number(),
        swingLength: z.number(),
        bars: z.number(),
        swings: z.array(
          z.object({
            index: z.number(),
            type: z.enum(["high", "low"]),
            level: z.number(),
            time: z.string().optional(),
          }),
        ),
        structure: z.array(StructureSchema),
        fvg: z.array(FvgSchema),
        orderBlocks: z.array(ObSchema),
        liquidity: z.array(LiqSchema),
        drawOnLiquidity: z
          .object({
            bsl: DolSchema.optional(),
            ssl: DolSchema.optional(),
          })
          .optional(),
        premiumDiscount: PdSchema.nullable(),
        nearestLevels: z.object({
          support: z.number().optional(),
          resistance: z.number().optional(),
        }),
        mtf: z
          .object({
            htfTimeframe: z.string(),
            htfBias: z.enum(["bullish", "bearish", "neutral"]),
            ltfBias: z.enum(["bullish", "bearish", "neutral"]),
            confluence: z.enum([
              "aligned_bull",
              "aligned_bear",
              "mixed",
              "neutral",
            ]),
            narrative: z.string(),
            htfPremiumDiscount: PdSchema.nullable().optional(),
          })
          .optional(),
        modelBrief: z.string(),
        disclaimer: z.string(),
      }),
      z.object({ error: z.string(), symbol: z.string().optional() }),
    ]),
  ),
  execute: async ({
    symbol,
    timeframe,
    htfTimeframe,
    lookbackDays,
    fromDate,
    toDate,
    swingLength,
  }) => {
    const tf = (timeframe ?? "h1") as ForexTimeframe;
    const defaultLb = tf === "m5" ? 3 : 14;
    const series = await fetchForexSeries({
      symbol,
      timeframe: tf,
      fromDate,
      toDate,
      lookbackDays: fromDate ? undefined : (lookbackDays ?? defaultLb),
    });
    if ("error" in series) return { error: series.error, symbol };

    const resolved = resolveForexSymbol(symbol);
    const decimals = resolved ? FOREX_PAIRS[resolved].decimals : 5;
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

    if (htfTimeframe && htfTimeframe !== tf) {
      const htf = htfTimeframe as ForexTimeframe;
      const htfLb = htf === "d1" ? 60 : htf === "h4" ? 30 : 21;
      const htfSeries = await fetchForexSeries({
        symbol,
        timeframe: htf,
        fromDate,
        toDate,
        lookbackDays: fromDate ? undefined : (lookbackDays ?? htfLb),
      });
      if (!("error" in htfSeries)) {
        const m = analyzeMtfStructure({
          htfBars: analysisBarsOf(htfSeries),
          ltfBars: bars,
          htfTimeframe: htf,
          ltfTimeframe: tf,
          htfSwingLength: defaultSwingLength(htf),
          ltfSwingLength: L,
          decimals,
        });
        mtf = {
          htfTimeframe: htf,
          htfBias: m.htf.bias,
          ltfBias: m.ltf.bias,
          confluence: m.confluence,
          narrative: m.narrative,
          htfPremiumDiscount: m.htf.premiumDiscount ?? null,
        };
      }
    }

    let modelBrief = smcModelBrief(smc, series.symbol, series.timeframe, {
      last: series.analysis.last,
    });
    if (mtf) modelBrief = `${modelBrief} || MTF: ${mtf.narrative}`;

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
      mtf,
      modelBrief,
      disclaimer:
        "Heuristic educational SMC — not trade signals. Confirm on your platform.",
    };
  },
  toModelOutput: ({ output }) => {
    if (!output || typeof output !== "object") {
      return { type: "text", value: String(output ?? "No SMC data") };
    }
    if ("error" in output) {
      return {
        type: "text",
        value: `Tool error: ${(output as { error: string }).error || "Unknown error"}`,
      };
    }
    const o = output as { modelBrief?: string; disclaimer?: string };
    const brief = o.modelBrief ?? JSON.stringify(output);
    return {
      type: "text",
      value: `${brief || "SMC analyzed"}. ${o.disclaimer ?? ""} Chỉ dùng levels/zones từ tool; không bịa FVG/OB/liquidity.`,
    };
  },
});
