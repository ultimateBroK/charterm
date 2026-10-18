import { z } from "zod";
import type { PriceActionAnalysis } from "@/lib/forex/price-action";
import type { PriceActionScorecardResult } from "@/lib/forex/price-action-scorecard";
import type { Locale } from "@/lib/i18n/locale";
import type { DeskSeriesIndicators } from "./types";
import type { DeskSmcResponse } from "./smc";
import type { SignalTierInfo } from "./interpret-tiers";

/** Structured educational trade signal from multi-layer desk data */
export const InterpretSignalSchema = z.object({
  signal: z
    .enum(["buy", "sell", "wait"])
    .describe(
      "Trading stance: buy=long bias favored, sell=short bias favored, wait=no clean edge / mixed / extended",
    ),
  confidence: z
    .enum(["low", "medium", "high"])
    .describe(
      "high only when ≥3 independent FAMILIES align (trend/momentum/location/timing — not 3 trend indicators) and ADX/MTF not fighting; medium if 2 families align; low if thin or mixed",
    ),
  headline: z
    .string()
    .describe("Punchy trade-desk headline in user language, max ~12 words"),
  summary: z
    .string()
    .describe(
      "2–4 sentences: what the multi-layer confluence says and why this signal (not a list of indicators)",
    ),
  /** How layers agree — each item must cite a real layer from context */
  confluence: z
    .array(
      z.object({
        layer: z
          .string()
          .describe(
            "Short layer id, e.g. MTF, EMA, RSI, MACD, ADX, ATR, BB, Pivot, S/R, Structure, FVG, OB, Liquidity, Premium/Discount, Regime, Kalman, VWAP, Divergence, Sessions, POI Rejection",
          ),
        stance: z.enum(["bullish", "bearish", "neutral", "mixed"]),
        note: z
          .string()
          .describe("One short clause linking this layer to the call"),
      }),
    )
    .min(2)
    .max(16)
    .describe("Cross-check across available layers only — omit missing data"),
  reasons: z
    .array(z.string())
    .min(2)
    .max(5)
    .describe(
      "Why the signal — each bullet should CONNECT at least 2 ideas (e.g. HTF bias + discount + RSI), not name a single indicator alone",
    ),
  risks: z
    .array(z.string())
    .min(1)
    .max(3)
    .describe("What invalidates the view or fights the setup"),
  /** Concrete levels the user should watch — numbers only from context */
  watchLevels: z
    .object({
      support: z.string().optional(),
      resistance: z.string().optional(),
      note: z.string().optional(),
    })
    .optional(),
  /** Educational trade plan scaffold (not orders) */
  tradePlan: z
    .object({
      bias: z
        .string()
        .describe("One line: long / short / stay flat and why in plain words"),
      entryZone: z
        .string()
        .optional()
        .describe("Where a patient trader would look for entry (zone, not a single tick)"),
      invalidation: z
        .string()
        .optional()
        .describe("Level or structure break that cancels the idea"),
      targets: z
        .array(z.string())
        .max(3)
        .optional()
        .describe("1–3 logical targets from context levels (liquidity, R1, range high…)"),
      management: z
        .string()
        .optional()
        .describe("Optional: size/ATR or wait-for-retest note"),
      entryStatus: z
        .enum(["in_zone", "pending", "extended", "invalidated"])
        .optional()
        .describe("AI assessment of current price vs entry zone"),
      executionAdvice: z
        .string()
        .optional()
        .describe("Actionable 1-sentence recommendation on whether to enter now, set limit order, or wait due to extended price / FOMO"),
    })
    .describe("Actionable educational plan derived only from provided levels"),
  /** Echo which data families actually informed the call */
  dataUsed: z
    .array(z.string())
    .min(1)
    .max(20)
    .describe("Layer names that had real data and were used"),
});

export type InterpretSignalResult = z.infer<typeof InterpretSignalSchema> & {
  symbol: string;
  timeframe: string;
  last: number;
  locale: Locale;
  fetchedAt: string;
  model: string;
  tierInfo?: SignalTierInfo;
  /** Server-side pre-score for UI (not model text) */
  preScore?: {
    score: number;
    bull: number;
    bear: number;
    neutral?: number;
    net: number;
    bullPct?: number;
    bearPct?: number;
    scorePct?: number;
    regime?: "trending" | "ranging" | "mixed";
    familyAlignment?: {
      alignedBull: number;
      alignedBear: number;
      nets: Record<string, number>;
    };
    factors: Array<{
      id: string;
      side: "bull" | "bear" | "neutral";
      weight: number;
      detail: string;
      family: string;
    }>;
    available: string[];
    missing: string[];
  };
  jev?: {
    available: boolean;
    decision: boolean | null;
    winProbability: number | null;
    regime: string | null;
    regimeConfidence: number | null;
    qualityScore: number | null;
    model?: string;
    reason?: string;
  };
  priceActionScorecard?: PriceActionScorecardResult;
};

export type InterpretInput = {
  symbol: string;
  timeframe: string;
  last: number;
  decimals: number;
  changePct?: number;
  trend?: string;
  locale?: Locale;
  bars?: Array<{ open: number; high: number; low: number; close: number }>;
  priceAction?: PriceActionAnalysis | null;
  indicators?: {
    ema?: DeskSeriesIndicators["ema"];
    pivot?: DeskSeriesIndicators["pivot"];
    sr?: DeskSeriesIndicators["sr"];
    classic?: DeskSeriesIndicators["classic"];
  };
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
  > & {
    bars?: number;
  };
  sessions?: {
    activeKillzones?: string[];
    asianRange?: { high: number; low: number } | null;
    silverBulletActive?: boolean;
  } | null;
  calendar?: {
    upcomingHighImpact?: Array<{ title: string; currency: string; time: string }>;
  } | null;
  correlations?: Array<{ pair: string; correlation: number }> | null;
};

export const FACTOR_FAMILIES = [
  "structure",
  "location",
  "poi_liquidity",
  "candlestick",
  "timing",
] as const;

export type FactorFamily = (typeof FACTOR_FAMILIES)[number];

export const FAMILY_BY_ID: Record<string, FactorFamily> = {
  // Structure (HTF & LTF Swings, BOS, CHoCH, MSS)
  Structure: "structure",
  "Price Action Structure": "structure",
  MTF: "structure",
  Trend: "structure",

  // Location (Dealing Range, Equilibrium, Premium/Discount, OTE)
  "Premium/Discount": "location",
  "Dealing Range": "location",
  OTE: "location",

  // POI & Liquidity (Order Blocks, FVGs, Key S/R, Sweeps)
  OB: "poi_liquidity",
  FVG: "poi_liquidity",
  Liquidity: "poi_liquidity",
  "S/R": "poi_liquidity",
  Pivot: "poi_liquidity",
  "POI Rejection": "poi_liquidity",

  // Candlestick (Pin bar, Engulfing, Marubozu, Rejection wicks, Close in 1/3)
  "Price Action": "candlestick",
  Candlestick: "candlestick",

  // Timing (Killzones, Silver Bullet, News stand-down)
  Sessions: "timing",
  Killzone: "timing",
  "Silver Bullet": "timing",
  News: "timing",
};

export type Factor = {
  id: string;
  side: "bull" | "bear" | "neutral";
  weight: number;
  detail: string;
  family: FactorFamily;
};
