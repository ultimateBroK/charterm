import { generateObject, zodSchema } from "ai";
import { z } from "zod";

import {
  getChatModel,
  getDeepSeekProviderOptions,
} from "@/lib/ai/model";
import type { Locale } from "@/lib/i18n/locale";

import type { DeskSeriesIndicators } from "./types";
import type { DeskSmcResponse } from "./smc";

export const InterpretSignalSchema = z.object({
  signal: z
    .enum(["buy", "sell", "wait"])
    .describe("Heuristic educational stance: buy=long bias, sell=short bias, wait=no clear edge"),
  confidence: z.enum(["low", "medium", "high"]),
  headline: z
    .string()
    .describe("One short headline in the user language, max ~12 words"),
  summary: z
    .string()
    .describe("2–4 plain sentences a non-trader can understand"),
  reasons: z
    .array(z.string())
    .min(2)
    .max(5)
    .describe("Bullet reasons in plain language, no jargon dumps"),
  risks: z
    .array(z.string())
    .min(1)
    .max(3)
    .describe("What could invalidate this view"),
  watchLevels: z
    .object({
      support: z.string().optional(),
      resistance: z.string().optional(),
      note: z.string().optional(),
    })
    .optional(),
});

export type InterpretSignalResult = z.infer<typeof InterpretSignalSchema> & {
  symbol: string;
  timeframe: string;
  last: number;
  locale: Locale;
  fetchedAt: string;
  model: string;
};

export type InterpretInput = {
  symbol: string;
  timeframe: string;
  last: number;
  decimals: number;
  changePct?: number;
  trend?: string;
  locale?: Locale;
  indicators: Pick<
    DeskSeriesIndicators,
    "ema" | "pivot" | "sr"
  >;
  smc: Pick<
    DeskSmcResponse,
    | "structure"
    | "fvg"
    | "orderBlocks"
    | "liquidity"
    | "premiumDiscount"
    | "nearestLevels"
    | "mtf"
    | "modelBrief"
  >;
};

function compactContext(input: InterpretInput) {
  const { indicators: ind, smc, decimals } = input;
  const fmt = (n: number) => n.toFixed(decimals);

  const activeFvg = smc.fvg.filter((f) => !f.mitigated).slice(0, 4);
  const activeOb = smc.orderBlocks
    .filter((o) => o.status === "active" || o.status === "breaker")
    .slice(0, 4);
  const liq = smc.liquidity.filter((l) => !l.swept).slice(0, 4);
  const struct = smc.structure.slice(0, 6);
  const pd = smc.premiumDiscount;

  return {
    symbol: input.symbol,
    timeframe: input.timeframe,
    last: fmt(input.last),
    changePct: input.changePct,
    trend: input.trend,
    ema: {
      ema21: ind.ema.ema21 != null ? fmt(ind.ema.ema21) : null,
      ema34: ind.ema.ema34 != null ? fmt(ind.ema.ema34) : null,
      ema89: ind.ema.ema89 != null ? fmt(ind.ema.ema89) : null,
      alignment: ind.ema.alignment,
      priceAbove21: ind.ema.priceVsEma.above21,
      priceAbove89: ind.ema.priceVsEma.above89,
    },
    pivot: ind.pivot
      ? {
          P: fmt(ind.pivot.pivot),
          R1: fmt(ind.pivot.r1),
          S1: fmt(ind.pivot.s1),
          period: ind.pivot.basis.period,
        }
      : null,
    swingSR: {
      supports: ind.sr.supports.slice(0, 3).map(fmt),
      resistances: ind.sr.resistances.slice(0, 3).map(fmt),
    },
    mtf: smc.mtf
      ? {
          htf: smc.mtf.htfTimeframe,
          htfBias: smc.mtf.htfBias,
          ltfBias: smc.mtf.ltfBias,
          confluence: smc.mtf.confluence,
        }
      : null,
    premiumDiscount: pd
      ? {
          zone: pd.zone,
          positionPct: Math.round(pd.position * 100),
          impulse: pd.impulse,
          eq: fmt(pd.equilibrium),
          high: fmt(pd.dealingRangeHigh),
          low: fmt(pd.dealingRangeLow),
          ote618: fmt(pd.levels.ote618),
        }
      : null,
    nearest: {
      support:
        smc.nearestLevels.support != null
          ? fmt(smc.nearestLevels.support)
          : null,
      resistance:
        smc.nearestLevels.resistance != null
          ? fmt(smc.nearestLevels.resistance)
          : null,
    },
    structure: struct.map((s) => `${s.type} ${s.direction} @${fmt(s.level)}`),
    fvg: activeFvg.map(
      (f) => `${f.direction} ${fmt(f.bottom)}–${fmt(f.top)}`,
    ),
    orderBlocks: activeOb.map(
      (o) => `${o.direction} ${o.status} ${fmt(o.bottom)}–${fmt(o.top)}`,
    ),
    liquidity: liq.map(
      (l) =>
        `${l.side === "buy_side" ? "BSL" : "SSL"} @${fmt(l.level)} x${l.members}`,
    ),
  };
}

export async function interpretDeskAnalysis(
  input: InterpretInput,
): Promise<InterpretSignalResult> {
  const locale: Locale = input.locale === "en" ? "en" : "vi";
  const ctx = compactContext(input);
  const lang =
    locale === "vi"
      ? "Tiếng Việt, dễ hiểu, tránh jargon; nếu cần thuật ngữ thì giải thích ngắn trong ngoặc."
      : "Clear plain English; avoid jargon or briefly explain it.";

  const system = `You are a forex education desk assistant. Interpret the provided market STRUCTURE snapshot for a non-expert user.

Rules:
- Educational / heuristic ONLY — not investment advice, no profit guarantees.
- Use ONLY facts in the JSON context. Do not invent prices or levels.
- signal:
  - buy = lean long / bullish setup more favorable than short
  - sell = lean short / bearish setup more favorable than long
  - wait = mixed, extended, or no clean edge (prefer wait when confluence is mixed/conflicted or price is over-extended)
- Write ALL user-facing text in: ${lang}
- Be concrete: mention key levels with numbers from context.
- Keep summary friendly (2–4 sentences). reasons/risks short bullets.`;

  const model = getChatModel();
  const { object } = await generateObject({
    model,
    schema: zodSchema(InterpretSignalSchema),
    system,
    prompt: `Interpret this market snapshot and produce a plain-language signal card.\n\n${JSON.stringify(ctx, null, 2)}`,
    providerOptions: getDeepSeekProviderOptions(false),
    temperature: 0.3,
  });

  return {
    ...object,
    symbol: input.symbol,
    timeframe: input.timeframe,
    last: input.last,
    locale,
    fetchedAt: new Date().toISOString(),
    model: process.env.DEEPSEEK_MODEL ?? "deepseek-v4-flash",
  };
}
