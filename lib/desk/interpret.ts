import { generateObject, zodSchema } from "ai";
import { z } from "zod";

import {
  getChatModel,
  getDeepSeekProviderOptions,
} from "@/lib/ai/model";
import {
  analyzePriceAction,
  type PriceActionAnalysis,
} from "@/lib/forex/price-action";
import {
  computeGarchVolatility,
  computeKalmanFilter,
} from "@/lib/forex/indicators";
import {
  detectPoiRejections,
  type PoiRejection,
  type PoiZone,
} from "@/lib/forex/poi-rejection";
import { evaluateShortTermTrend } from "@/lib/signals/short-term";
import type { Locale } from "@/lib/i18n/locale";

import type { DeskSeriesIndicators } from "./types";
import type { DeskSmcResponse } from "./smc";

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

export type SignalTierId =
  | "strong_buy"
  | "buy"
  | "weak_buy"
  | "neutral"
  | "weak_sell"
  | "sell"
  | "strong_sell";

export type SignalTierInfo = {
  tier: SignalTierId;
  signal: "buy" | "sell" | "wait";
  confidence: "low" | "medium" | "high";
  labelEn: string;
  labelVi: string;
  badgeEn: string;
  badgeVi: string;
  scoreRange: string;
  descVi: string;
  descEn: string;
};

export function resolveSignalTier(score: number): SignalTierInfo {
  // Single 0–100 Desk Score scale only. Caller must pass score, not net.
  // (0-100 score in 0-15 is strong_sell, not a net score.)
  const s = Math.max(0, Math.min(100, Math.round(score)));

  if (s >= 80) {
    return {
      tier: "strong_buy",
      signal: "buy",
      confidence: "high",
      labelEn: "STRONG BUY",
      labelVi: "MUA MẠNH",
      badgeEn: "Strong Buy (High Conviction)",
      badgeVi: "Mua Mạnh (Đồng Thuận Cao)",
      scoreRange: "80 → 100",
      descVi: "Đồng thuận tăng giá rất mạnh giữa nhiều lớp chỉ báo & Price Action.",
      descEn: "Very strong multi-layer bullish confluence across indicators & Price Action.",
    };
  }
  if (s >= 65) {
    return {
      tier: "buy",
      signal: "buy",
      confidence: "medium",
      labelEn: "BUY",
      labelVi: "MUA",
      badgeEn: "Moderate Buy",
      badgeVi: "Mua Vừa",
      scoreRange: "65 → 79",
      descVi: "Đồng thuận tăng khá, xu hướng mua chiếm ưu thế.",
      descEn: "Moderate bullish confluence, buy bias prevailing.",
    };
  }
  if (s >= 55) {
    return {
      tier: "weak_buy",
      signal: "wait",
      confidence: "low",
      labelEn: "WEAK BUY (WAIT)",
      labelVi: "MUA YẾU (NÊN CHỜ)",
      badgeEn: "Weak Buy (Wait for Pullback)",
      badgeVi: "Mua Yếu (Nên Chờ Pullback)",
      scoreRange: "55 → 64",
      descVi: "Thiên hướng tăng nhẹ nhưng chưa đủ lực đồng thuận để mở vị thế.",
      descEn: "Mild bullish bias, insufficient confluence for safe entry.",
    };
  }
  if (s <= 20) {
    return {
      tier: "strong_sell",
      signal: "sell",
      confidence: "high",
      labelEn: "STRONG SELL",
      labelVi: "BÁN MẠNH",
      badgeEn: "Strong Sell (High Conviction)",
      badgeVi: "Bán Mạnh (Đồng Thuận Cao)",
      scoreRange: "0 → 20",
      descVi: "Đồng thuận giảm giá rất mạnh giữa nhiều lớp chỉ báo & Price Action.",
      descEn: "Very strong multi-layer bearish confluence across indicators & Price Action.",
    };
  }
  if (s <= 35) {
    return {
      tier: "sell",
      signal: "sell",
      confidence: "medium",
      labelEn: "SELL",
      labelVi: "BÁN",
      badgeEn: "Moderate Sell",
      badgeVi: "Bán Vừa",
      scoreRange: "21 → 35",
      descVi: "Đồng thuận giảm khá, xu hướng bán chiếm ưu thế.",
      descEn: "Moderate bearish confluence, sell bias prevailing.",
    };
  }
  if (s <= 44) {
    return {
      tier: "weak_sell",
      signal: "wait",
      confidence: "low",
      labelEn: "WEAK SELL (WAIT)",
      labelVi: "BÁN YẾU (NÊN CHỜ)",
      badgeEn: "Weak Sell (Wait for Rally)",
      badgeVi: "Bán Yếu (Nên Chờ Hồi)",
      scoreRange: "36 → 44",
      descVi: "Thiên hướng giảm nhẹ nhưng chưa đủ lực đồng thuận để mở vị thế.",
      descEn: "Mild bearish bias, insufficient confluence for safe entry.",
    };
  }
  return {
    tier: "neutral",
    signal: "wait",
    confidence: "low",
    labelEn: "NEUTRAL / CHOP",
    labelVi: "CHỜ (TRUNG TÍNH)",
    badgeEn: "Neutral / Range Chop",
    badgeVi: "Trung Tính / Giằng Co",
    scoreRange: "45 → 54",
    descVi: "Thị trường đi ngang hoặc các lớp dữ liệu mâu thuẫn triệt tiêu lẫn nhau.",
    descEn: "Market in range/chop or opposing layers cancelling out.",
  };
}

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
  indicators: Pick<DeskSeriesIndicators, "ema" | "pivot" | "sr"> & {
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

export type FactorFamily =
  | "trend"
  | "momentum"
  | "location"
  | "timing"
  | "volatility";

/**
 * Orthogonal analysis families. Factors in the SAME family measure the same
 * underlying thing (trend, momentum, location, timing, volatility) — counting
 * EMA + ADX + MTF as "3 independent layers" was wrong: they all measure trend.
 * Confidence now counts ALIGNED FAMILIES, not raw factor count.
 */
export const FAMILY_BY_ID: Record<string, FactorFamily> = {
  Trend: "trend",
  EMA: "trend",
  ADX: "trend",
  Structure: "trend",
  "Price Action Structure": "trend",
  MTF: "trend",
  Kalman: "trend",
  RSI: "momentum",
  MACD: "momentum",
  Divergence: "momentum",
  VWAP: "momentum",
  BB: "momentum",
  Pivot: "location",
  "S/R": "location",
  "Premium/Discount": "location",
  FVG: "location",
  OB: "location",
  Liquidity: "location",
  "Price Action": "timing",
  Sessions: "timing",
  "POI Rejection": "timing",
  ATR: "volatility",
  Regime: "volatility",
  GARCH: "volatility",
};

type Factor = {
  id: string;
  side: "bull" | "bear" | "neutral";
  weight: number;
  detail: string;
  family: FactorFamily;
};

function fmt(n: number, decimals: number) {
  return n.toFixed(decimals);
}

function distPct(from: number, to: number): number | null {
  if (!Number.isFinite(from) || !Number.isFinite(to) || from === 0) return null;
  return Number((((to - from) / from) * 100).toFixed(3));
}

/**
 * Deterministic multi-layer score — same inputs a discretionary trader
 * would cross-check. Weights are educational heuristics, not a black-box.
 */
export function scoreMarketConfluence(input: InterpretInput): {
  score: number;
  bull: number;
  bear: number;
  neutral: number;
  net: number;
  bullPct: number;
  bearPct: number;
  scorePct: number;
  factors: Factor[];
  available: string[];
  missing: string[];
  regime: "trending" | "ranging" | "mixed";
  familyAlignment: {
    alignedBull: number;
    alignedBear: number;
    nets: Record<string, number>;
  };
  poiRejections: PoiRejection[];
} {
  const isVi = input.locale !== "en";
  const { indicators: ind, smc, last, decimals } = input;
  const factors: Factor[] = [];
  const available: string[] = [];
  const missing: string[] = [];

  const push = (f: Omit<Factor, "family">) => {
    const factor: Factor = {
      ...f,
      family: FAMILY_BY_ID[f.id] ?? "momentum",
    };
    factors.push(factor);
    if (!available.includes(factor.id)) available.push(factor.id);
  };

  // --- Price Action ---
  const pa =
    input.priceAction ??
    (input.bars ? analyzePriceAction(input.bars, decimals) : null);
  if (pa) {
    if (pa.patterns.length > 0) {
      for (const pattern of pa.patterns) {
        push({
          id: "Price Action",
          side:
            pattern.type === "bullish"
              ? "bull"
              : pattern.type === "bearish"
                ? "bear"
                : "neutral",
          weight: pattern.strength === "strong" ? 1.6 : 1.2,
          detail: isVi ? pattern.detailVi : pattern.detail,
        });
      }
    } else {
      push({
        id: "Price Action",
        side: pa.lastCandle.isBullish ? "bull" : "bear",
        weight: 0.4,
        detail: isVi
          ? `Nến gần nhất ${pa.lastCandle.isBullish ? "Tăng" : "Giảm"} (thân ${Math.round((pa.lastCandle.body / (pa.lastCandle.range || 1)) * 100)}%)`
          : `Last bar ${pa.lastCandle.isBullish ? "bullish" : "bearish"} (body ${Math.round((pa.lastCandle.body / (pa.lastCandle.range || 1)) * 100)}%)`,
      });
    }

    if (pa.structure.bias !== "neutral") {
      push({
        id: "Price Action Structure",
        side: pa.structure.bias === "bullish" ? "bull" : "bear",
        weight: 1.4,
        detail: isVi ? pa.structure.descriptionVi : pa.structure.description,
      });
    } else {
      push({
        id: "Price Action Structure",
        side: "neutral",
        weight: 0.5,
        detail: isVi ? pa.structure.descriptionVi : pa.structure.description,
      });
    }
  } else missing.push("Price Action");

  // --- Price trend ---
  if (input.trend) {
    available.push("Trend");
    if (input.trend === "up") {
      push({
        id: "Trend",
        side: "bull",
        weight: 1,
        detail: isVi ? `Xu hướng giá tăng (${input.trend})` : `Price trend=${input.trend}`,
      });
    } else if (input.trend === "down") {
      push({
        id: "Trend",
        side: "bear",
        weight: 1,
        detail: isVi ? `Xu hướng giá giảm (${input.trend})` : `Price trend=${input.trend}`,
      });
    } else {
      push({
        id: "Trend",
        side: "neutral",
        weight: 0.5,
        detail: isVi ? "Giá đi ngang" : "Sideways price trend",
      });
    }
  } else missing.push("Trend");

  // --- EMA stack ---
  if (ind.ema.alignment && ind.ema.alignment !== "insufficient") {
    if (ind.ema.alignment === "bullish_stack") {
      push({
        id: "EMA",
        side: "bull",
        weight: 1.5,
        detail: isVi
          ? `Xếp chồng EMA tăng · trên EMA21=${ind.ema.priceVsEma.above21} EMA89=${ind.ema.priceVsEma.above89}`
          : `Stack bullish · price above21=${ind.ema.priceVsEma.above21} above89=${ind.ema.priceVsEma.above89}`,
      });
    } else if (ind.ema.alignment === "bearish_stack") {
      push({
        id: "EMA",
        side: "bear",
        weight: 1.5,
        detail: isVi
          ? `Xếp chồng EMA giảm · trên EMA21=${ind.ema.priceVsEma.above21} EMA89=${ind.ema.priceVsEma.above89}`
          : `Stack bearish · price above21=${ind.ema.priceVsEma.above21} above89=${ind.ema.priceVsEma.above89}`,
      });
    } else {
      push({
        id: "EMA",
        side: "neutral",
        weight: 0.8,
        detail: isVi ? "Xếp chồng EMA đan xen — xu hướng chưa sạch" : "EMA stack mixed — trend not clean",
      });
    }
  } else missing.push("EMA");

  // --- Classic oscillators ---
  const c = ind.classic;
  if (c?.rsi.value != null) {
    if (c.rsi.zone === "oversold") {
      push({
        id: "RSI",
        side: "bull",
        weight: 1,
        detail: isVi
          ? `RSI ${c.rsi.value} quá bán — ưu tiên hồi Long khi có vị trí`
          : `RSI ${c.rsi.value} oversold — mean-revert long bias only with location`,
      });
    } else if (c.rsi.zone === "overbought") {
      push({
        id: "RSI",
        side: "bear",
        weight: 1,
        detail: isVi
          ? `RSI ${c.rsi.value} quá mua — cẩn trọng khi Mua đuổi`
          : `RSI ${c.rsi.value} overbought — caution on late longs`,
      });
    } else {
      push({
        id: "RSI",
        side: "neutral",
        weight: 0.4,
        detail: isVi ? `RSI ${c.rsi.value} trung tính` : `RSI ${c.rsi.value} mid-range`,
      });
    }
  } else missing.push("RSI");

  if (c?.macd.macd != null) {
    if (c.macd.cross === "bullish" || (c.macd.histogram != null && c.macd.histogram > 0 && c.macd.cross !== "bearish")) {
      push({
        id: "MACD",
        side: "bull",
        weight: c.macd.cross === "bullish" ? 1.2 : 0.8,
        detail: isVi
          ? `MACD hist=${c.macd.histogram} cắt=${c.macd.cross}`
          : `MACD hist=${c.macd.histogram} cross=${c.macd.cross}`,
      });
    } else if (c.macd.cross === "bearish" || (c.macd.histogram != null && c.macd.histogram < 0)) {
      push({
        id: "MACD",
        side: "bear",
        weight: c.macd.cross === "bearish" ? 1.2 : 0.8,
        detail: isVi
          ? `MACD hist=${c.macd.histogram} cắt=${c.macd.cross}`
          : `MACD hist=${c.macd.histogram} cross=${c.macd.cross}`,
      });
    } else {
      push({
        id: "MACD",
        side: "neutral",
        weight: 0.4,
        detail: isVi
          ? `MACD đi ngang cắt=${c.macd.cross}`
          : `MACD flat cross=${c.macd.cross}`,
      });
    }
  } else missing.push("MACD");

  if (c?.adx.adx != null) {
    const strong =
      c.adx.strength === "strong" || c.adx.strength === "very_strong";
    if (c.adx.strength === "weak") {
      push({
        id: "ADX",
        side: "neutral",
        weight: 1.2,
        detail: isVi
          ? `ADX ${c.adx.adx} yếu — thị trường sideway / ưu tiên chờ`
          : `ADX ${c.adx.adx} weak — fade breakouts / prefer mean-revert or wait`,
      });
    } else if (c.adx.bias === "bullish") {
      push({
        id: "ADX",
        side: "bull",
        weight: strong ? 1.5 : 1,
        detail: isVi
          ? `ADX ${c.adx.adx} ${c.adx.strength === "strong" ? "mạnh" : c.adx.strength === "very_strong" ? "rất mạnh" : "vừa"} · +DI>${c.adx.plusDi} −DI=${c.adx.minusDi}`
          : `ADX ${c.adx.adx} ${c.adx.strength} · +DI>${c.adx.plusDi} −DI=${c.adx.minusDi}`,
      });
    } else if (c.adx.bias === "bearish") {
      push({
        id: "ADX",
        side: "bear",
        weight: strong ? 1.5 : 1,
        detail: isVi
          ? `ADX ${c.adx.adx} ${c.adx.strength === "strong" ? "mạnh" : c.adx.strength === "very_strong" ? "rất mạnh" : "vừa"} · +DI=${c.adx.plusDi} −DI=${c.adx.minusDi}`
          : `ADX ${c.adx.adx} ${c.adx.strength} · +DI=${c.adx.plusDi} −DI=${c.adx.minusDi}`,
      });
    } else {
      push({
        id: "ADX",
        side: "neutral",
        weight: 0.6,
        detail: isVi
          ? `ADX ${c.adx.adx} chưa rõ vị thế DI`
          : `ADX ${c.adx.adx} no clear DI bias`,
      });
    }
  } else missing.push("ADX");

  if (c?.atr.value != null) {
    available.push("ATR");
    // ATR is regime, not direction — record for plan sizing context only
    push({
      id: "ATR",
      side: "neutral",
      weight: 0.2,
      detail: isVi
        ? `ATR ${fmt(c.atr.value, decimals)}${c.atr.pct != null ? ` (${c.atr.pct}%)` : ""} — dùng tính khoảng cắt lỗ / biến động`
        : `ATR ${fmt(c.atr.value, decimals)}${c.atr.pct != null ? ` (${c.atr.pct}%)` : ""} — use for stop distance / volatility regime`,
    });
  } else missing.push("ATR");

  if (c?.bollinger.position && c.bollinger.position !== "insufficient") {
    if (c.bollinger.position === "below_lower") {
      push({
        id: "BB",
        side: "bull",
        weight: 0.7,
        detail: isVi
          ? `Giá dưới BB dưới · %B=${c.bollinger.percentB}`
          : `Price below lower BB · %B=${c.bollinger.percentB}`,
      });
    } else if (c.bollinger.position === "above_upper") {
      push({
        id: "BB",
        side: "bear",
        weight: 0.7,
        detail: isVi
          ? `Giá trên BB trên · %B=${c.bollinger.percentB}`
          : `Price above upper BB · %B=${c.bollinger.percentB}`,
      });
    } else {
      push({
        id: "BB",
        side: "neutral",
        weight: 0.3,
        detail: isVi
          ? `Trong dải BB · %B=${c.bollinger.percentB}`
          : `Inside BB · %B=${c.bollinger.percentB}`,
      });
    }
  } else missing.push("BB");

  // --- Divergence (RSI/MACD) — computed by the classic pack but never scored ---
  const div = c?.divergence;
  if (div && div.items.length > 0) {
    const bullItems = div.items.filter((i) =>
      i.type.startsWith("bullish"),
    );
    const bearItems = div.items.filter((i) =>
      i.type.startsWith("bearish"),
    );
    const regBull = bullItems.some((i) => i.type === "bullish_regular");
    const regBear = bearItems.some((i) => i.type === "bearish_regular");
    const hasStrong = (list: typeof div.items) =>
      list.some((i) => i.strength === "strong");
    const summary = div.activeSummary.slice(0, 90);
    if (bullItems.length > bearItems.length) {
      push({
        id: "Divergence",
        side: "bull",
        weight: regBull ? (hasStrong(bullItems) ? 1.2 : 0.9) : 0.6,
        detail: isVi
          ? `${bullItems.length} phân kỳ tăng (${summary}) — xác nhận đảo chiều/tiếp diễn`
          : `${bullItems.length} bullish divergences (${summary}) — reversal/continuation confirmation`,
      });
    } else if (bearItems.length > bullItems.length) {
      push({
        id: "Divergence",
        side: "bear",
        weight: regBear ? (hasStrong(bearItems) ? 1.2 : 0.9) : 0.6,
        detail: isVi
          ? `${bearItems.length} phân kỳ giảm (${summary}) — xác nhận đảo chiều/tiếp diễn`
          : `${bearItems.length} bearish divergences (${summary}) — reversal/continuation confirmation`,
      });
    } else {
      push({
        id: "Divergence",
        side: "neutral",
        weight: 0.4,
        detail: isVi
          ? `Phân kỳ hai chiều đan xen (${summary})`
          : `Mixed-direction divergences (${summary})`,
      });
    }
  }

  // --- VWAP — momentum/location anchor (only surfaced by short-term evaluator) ---
  const vw = c?.vwap;
  if (vw && vw.bias !== "insufficient") {
    if (vw.bias === "bullish") {
      push({
        id: "VWAP",
        side: "bull",
        weight: 0.7,
        detail: isVi
          ? `Giá trên VWAP — momentum nghiêng mua`
          : `Price above VWAP — bullish momentum`,
      });
    } else if (vw.bias === "bearish") {
      push({
        id: "VWAP",
        side: "bear",
        weight: 0.7,
        detail: isVi
          ? `Giá dưới VWAP — momentum nghiêng bán`
          : `Price below VWAP — bearish momentum`,
      });
    } else {
      push({
        id: "VWAP",
        side: "neutral",
        weight: 0.3,
        detail: isVi ? "Giá quanh VWAP" : "Price at VWAP",
      });
    }
  }

  // --- Pivot / S/R location ---
  if (ind.pivot) {
    const p = ind.pivot.pivot;
    if (last > p) {
      push({
        id: "Pivot",
        side: "bull",
        weight: 0.6,
        detail: isVi ? `Giá trên Pivot ${fmt(p, decimals)}` : `Price above pivot ${fmt(p, decimals)}`,
      });
    } else if (last < p) {
      push({
        id: "Pivot",
        side: "bear",
        weight: 0.6,
        detail: isVi ? `Giá dưới Pivot ${fmt(p, decimals)}` : `Price below pivot ${fmt(p, decimals)}`,
      });
    } else {
      push({ id: "Pivot", side: "neutral", weight: 0.3, detail: isVi ? "Tại vị trí Pivot" : "At pivot" });
    }
  } else missing.push("Pivot");

  if (ind.sr.supports.length || ind.sr.resistances.length) {
    available.push("S/R");
    const nearS = ind.sr.supports[0];
    const nearR = ind.sr.resistances[0];
    const dS = nearS != null ? distPct(last, nearS) : null;
    const dR = nearR != null ? distPct(last, nearR) : null;
    push({
      id: "S/R",
      side: "neutral",
      weight: 0.4,
      detail: isVi
        ? `Hỗ trợ gần S=${nearS != null ? fmt(nearS, decimals) : "—"} (${dS ?? "—"}%) R=${nearR != null ? fmt(nearR, decimals) : "—"} (${dR ?? "—"}%)`
        : `Nearest S=${nearS != null ? fmt(nearS, decimals) : "—"} (${dS ?? "—"}%) R=${nearR != null ? fmt(nearR, decimals) : "—"} (${dR ?? "—"}%)`,
    });
  } else missing.push("S/R");


  const lastStruct = smc.structure[0];
  if (lastStruct) {
    push({
      id: "Structure",
      side: lastStruct.direction === "bull" ? "bull" : "bear",
      weight: lastStruct.type === "choch" ? 1.4 : 1.1,
      detail: isVi
        ? `Cấu trúc gần nhất ${lastStruct.type.toUpperCase()} ${lastStruct.direction === "bull" ? "Tăng" : "Giảm"} @${fmt(lastStruct.level, decimals)}`
        : `Last ${lastStruct.type.toUpperCase()} ${lastStruct.direction} @${fmt(lastStruct.level, decimals)}`,
    });
  } else missing.push("Structure");

  const activeFvg = smc.fvg.filter((f) => !f.mitigated);
  if (activeFvg.length) {
    const bull = activeFvg.filter((f) => f.direction === "bull").length;
    const bear = activeFvg.filter((f) => f.direction === "bear").length;
    if (bull > bear) {
      push({
        id: "FVG",
        side: "bull",
        weight: 0.9,
        detail: isVi
          ? `${bull} FVG tăng vs ${bear} FVG giảm chưa lấp`
          : `${bull} bull vs ${bear} bear unfilled FVG`,
      });
    } else if (bear > bull) {
      push({
        id: "FVG",
        side: "bear",
        weight: 0.9,
        detail: isVi
          ? `${bear} FVG giảm vs ${bull} FVG tăng chưa lấp`
          : `${bear} bear vs ${bull} bull unfilled FVG`,
      });
    } else {
      push({
        id: "FVG",
        side: "neutral",
        weight: 0.4,
        detail: isVi ? "Các vùng FVG đan xen chưa lấp" : "Mixed unfilled FVGs",
      });
    }
  } else missing.push("FVG");

  const activeOb = smc.orderBlocks.filter(
    (o) => o.status === "active" || o.status === "breaker",
  );
  if (activeOb.length) {
    const bull = activeOb.filter((o) => o.direction === "bull" && o.status === "active").length;
    const bear = activeOb.filter((o) => o.direction === "bear" && o.status === "active").length;
    if (bull > bear) {
      push({
        id: "OB",
        side: "bull",
        weight: 1,
        detail: isVi ? `${bull} OB tăng hoạt động / ${bear} OB giảm` : `${bull} active bull OB / ${bear} bear`,
      });
    } else if (bear > bull) {
      push({
        id: "OB",
        side: "bear",
        weight: 1,
        detail: isVi ? `${bear} OB giảm hoạt động / ${bull} OB tăng` : `${bear} active bear OB / ${bull} bull`,
      });
    } else {
      push({
        id: "OB",
        side: "neutral",
        weight: 0.4,
        detail: isVi ? "Vùng OB cân bằng / Breaker OB" : "Balanced / breaker OBs",
      });
    }
  } else missing.push("OB");

  const liq = smc.liquidity.filter((l) => !l.swept);
  if (liq.length) {
    available.push("Liquidity");
    const bsl = liq.filter((l) => l.side === "buy_side").length;
    const ssl = liq.filter((l) => l.side === "sell_side").length;
    push({
      id: "Liquidity",
      side: "neutral",
      weight: 0.5,
      detail: isVi
        ? `Thanh khoản mở BSL×${bsl} SSL×${ssl} — vùng hút giá`
        : `Open pools BSL×${bsl} SSL×${ssl} — magnets / stop runs`,
    });
  } else missing.push("Liquidity");

  const pd = smc.premiumDiscount;
  if (pd) {
    if (pd.zone === "discount") {
      push({
        id: "Premium/Discount",
        side: "bull",
        weight: 1.3,
        detail: isVi
          ? `Vùng Giá rẻ Discount (${Math.round(pd.position * 100)}%) impulse=${pd.impulse ?? "—"} — ưu tiên Long`
          : `Discount zone (${Math.round(pd.position * 100)}%) impulse=${pd.impulse ?? "—"} — longs preferred if HTF allows`,
      });
    } else if (pd.zone === "premium") {
      push({
        id: "Premium/Discount",
        side: "bear",
        weight: 1.3,
        detail: isVi
          ? `Vùng Giá cao Premium (${Math.round(pd.position * 100)}%) impulse=${pd.impulse ?? "—"} — ưu tiên Short`
          : `Premium zone (${Math.round(pd.position * 100)}%) impulse=${pd.impulse ?? "—"} — shorts preferred if HTF allows`,
      });
    } else {
      push({
        id: "Premium/Discount",
        side: "neutral",
        weight: 0.5,
        detail: isVi
          ? `Gần vùng cân bằng Equilibrium (${Math.round(pd.position * 100)}%)`
          : `Near equilibrium (${Math.round(pd.position * 100)}%)`,
      });
    }
  } else missing.push("Premium/Discount");

  if (smc.mtf) {
    const conf = smc.mtf.confluence?.toLowerCase() ?? "";
    if (conf.includes("aligned") || conf.includes("bull") || conf.includes("bear")) {
      // use biases
    }
    const htf = smc.mtf.htfBias?.toLowerCase() ?? "";
    const ltf = smc.mtf.ltfBias?.toLowerCase() ?? "";
    const htfBull = htf.includes("bull");
    const htfBear = htf.includes("bear");
    const ltfBull = ltf.includes("bull");
    const ltfBear = ltf.includes("bear");
    if (htfBull && ltfBull) {
      push({
        id: "MTF",
        side: "bull",
        weight: 2,
        detail: isVi
          ? `HTF ${smc.mtf.htfTimeframe} + LTF cùng xu hướng Tăng · đồng thuận=${smc.mtf.confluence}`
          : `HTF ${smc.mtf.htfTimeframe} + LTF aligned bull · confluence=${smc.mtf.confluence}`,
      });
    } else if (htfBear && ltfBear) {
      push({
        id: "MTF",
        side: "bear",
        weight: 2,
        detail: isVi
          ? `HTF ${smc.mtf.htfTimeframe} + LTF cùng xu hướng Giảm · đồng thuận=${smc.mtf.confluence}`
          : `HTF ${smc.mtf.htfTimeframe} + LTF aligned bear · confluence=${smc.mtf.confluence}`,
      });
    } else if (htfBull || htfBear) {
      push({
        id: "MTF",
        side: htfBull ? "bull" : "bear",
        weight: 1.2,
        detail: isVi
          ? `HTF ${htf} vs LTF ${ltf} — xung đột → ưu tiên chờ hoặc theo HTF`
          : `HTF ${htf} vs LTF ${ltf} — conflict → prefer wait or HTF-only pullback`,
      });
      if ((htfBull && ltfBear) || (htfBear && ltfBull)) {
        // extra neutral friction
        push({
          id: "MTF",
          side: "neutral",
          weight: 0.8,
          detail: isVi
            ? "Xung đột MTF — giảm độ tin cậy / chờ LTF đồng thuận lại"
            : "MTF conflict — lower confidence / wait for LTF realign",
        });
      }
    } else {
      push({
        id: "MTF",
        side: "neutral",
        weight: 0.6,
        detail: isVi
          ? `MTF chưa rõ htf=${smc.mtf.htfBias} ltf=${smc.mtf.ltfBias}`
          : `MTF unclear htf=${smc.mtf.htfBias} ltf=${smc.mtf.ltfBias}`,
      });
    }
  } else missing.push("MTF");

  // --- Session / killzone timing — never flips direction, it gates timing ---
  if (input.sessions) {
    const kz = input.sessions.activeKillzones ?? [];
    if (kz.length > 0) {
      push({
        id: "Sessions",
        side: "neutral",
        weight: 0.6,
        detail: isVi
          ? `Killzone hoạt động: ${kz.join(", ")} — thời điểm thanh khoản cao`
          : `Active killzones: ${kz.join(", ")} — high-liquidity timing`,
      });
    } else if (input.sessions.silverBulletActive) {
      push({
        id: "Sessions",
        side: "neutral",
        weight: 0.8,
        detail: isVi
          ? "Silver Bullet đang hoạt động — cửa sổ vào lệnh ưu tiên"
          : "Silver Bullet active — priority entry window",
      });
    } else {
      push({
        id: "Sessions",
        side: "neutral",
        weight: 0.3,
        detail: isVi
          ? "Ngoài killzone — thanh khoản mỏng, tín hiệu kém tin cậy"
          : "Outside killzones — thin liquidity, less reliable signals",
      });
    }
  }

  // --- POI rejection trigger: price JUST rejected at OB / FVG / OTE ---
  // A POI is only an ENTRY when a candle entered it and rejected back out.
  let poiRejections: PoiRejection[] = [];
  const atrVal = c?.atr?.value;
  if (input.bars && atrVal != null && atrVal > 0) {
    const zones: PoiZone[] = [
      ...smc.orderBlocks
        .filter((o) => o.status === "active" || o.status === "breaker")
        .map((o) => ({
          id: `ob-${o.direction}-${o.bottom}`,
          type: "ob" as const,
          direction: o.direction,
          top: o.top,
          bottom: o.bottom,
        })),
      ...smc.fvg
        .filter((f) => !f.mitigated)
        .map((f) => ({
          id: `fvg-${f.direction}-${f.bottom}`,
          type: "fvg" as const,
          direction: f.direction,
          top: f.top,
          bottom: f.bottom,
        })),
    ];
    const pdZones = smc.premiumDiscount;
    if (pdZones && pdZones.levels?.ote618 != null && pdZones.levels?.ote705 != null) {
      zones.push({
        id: "ote",
        type: "ote",
        direction: pdZones.impulse === "down" ? "bear" : "bull",
        top: Math.max(pdZones.levels.ote618, pdZones.levels.ote705),
        bottom: Math.min(pdZones.levels.ote618, pdZones.levels.ote705),
      });
    }
    poiRejections = detectPoiRejections(input.bars, zones, atrVal, {
      decimals,
    });
    const trigger =
      poiRejections.find((r) => r.rejected && r.strength === "strong") ??
      poiRejections.find((r) => r.rejected);
    if (trigger) {
      push({
        id: "POI Rejection",
        side: trigger.zone.direction === "bull" ? "bull" : "bear",
        weight: trigger.strength === "strong" ? 1.2 : 0.8,
        detail: isVi ? trigger.detailVi : trigger.detailEn,
      });
    }
  }

  // --- Kalman filtered trend (zero-lag smoothing of the close series) ---
  if (input.bars && input.bars.length >= 20) {
    const kal = computeKalmanFilter(input.bars.map((b) => b.close));
    const slope = kal.currentSlope.toExponential(1);
    if (kal.direction === "up") {
      push({
        id: "Kalman",
        side: "bull",
        weight: 0.7,
        detail: isVi
          ? `Kalman lọc xu hướng TĂNG (slope ${slope})`
          : `Kalman trend UP (slope ${slope})`,
      });
    } else if (kal.direction === "down") {
      push({
        id: "Kalman",
        side: "bear",
        weight: 0.7,
        detail: isVi
          ? `Kalman lọc xu hướng GIẢM (slope ${slope})`
          : `Kalman trend DOWN (slope ${slope})`,
      });
    } else {
      push({
        id: "Kalman",
        side: "neutral",
        weight: 0.4,
        detail: isVi
          ? "Kalman phẳng — chưa có đà rõ"
          : "Kalman flat — no clear momentum",
      });
    }
  }

  // --- Volatility regime (GARCH(1,1)) — computed from the same close series ---
  const garch =
    input.bars && input.bars.length >= 30
      ? computeGarchVolatility(input.bars.map((b) => b.close))
      : null;
  if (garch) {
    if (garch.regime === "low") {
      push({
        id: "GARCH",
        side: "neutral",
        weight: 1,
        detail: isVi
          ? `GARCH vol thấp (ratio ${garch.volatilityRatio.toFixed(2)}) — nén biên độ, chờ breakout`
          : `GARCH low vol (ratio ${garch.volatilityRatio.toFixed(2)}) — squeeze, wait for breakout`,
      });
    } else if (garch.regime === "high") {
      push({
        id: "GARCH",
        side: "neutral",
        weight: 0.6,
        detail: isVi
          ? `GARCH vol cao (ratio ${garch.volatilityRatio.toFixed(2)}) — SL rộng hơn / chờ pullback`
          : `GARCH high vol (ratio ${garch.volatilityRatio.toFixed(2)}) — wider stops / wait for pullback`,
      });
    }
  }

  // --- Regime gate (ADX + GARCH) & orthogonal family nets ---
  const adxStrength = c?.adx?.strength;
  const adxVal = c?.adx?.adx;
  let regime: "trending" | "ranging" | "mixed" = "mixed";
  if (adxStrength === "weak" || garch?.regime === "low") regime = "ranging";
  else if (adxStrength === "strong" || adxStrength === "very_strong") {
    regime = "trending";
  }

  const familyNet = (): Map<FactorFamily, number> => {
    const m = new Map<FactorFamily, number>();
    for (const f of factors) {
      const delta =
        f.side === "bull" ? f.weight : f.side === "bear" ? -f.weight : 0;
      m.set(f.family, (m.get(f.family) ?? 0) + delta);
    }
    return m;
  };

  // Counter-trend penalty: mean-revert oscillators (RSI/BB) AGAINST a strong
  // trend family are traps, not confirmation. "RSI oversold" in a strong
  // downtrend is a warning, so downgrade it to neutral instead of counting it.
  const trendNet = familyNet().get("trend") ?? 0;
  if (Math.abs(trendNet) >= 2.5) {
    for (const f of factors) {
      if ((f.id === "RSI" || f.id === "BB") && f.side !== "neutral") {
        const opposing = trendNet > 0 ? f.side === "bear" : f.side === "bull";
        if (opposing) {
          f.side = "neutral";
          f.weight = Math.min(f.weight, 0.4);
          f.detail += isVi
            ? " — ngược xu hướng mạnh, hạ cấp"
            : " — against strong trend, downgraded";
        }
      }
    }
  }

  // Ranging regime gate: halve every directional weight so the score drifts
  // toward 50 (wait) in chop instead of emitting noisy directional signals.
  if (regime === "ranging") {
    for (const f of factors) {
      if (f.side !== "neutral") {
        f.weight = Number((f.weight * 0.5).toFixed(2));
      }
    }
    push({
      id: "Regime",
      side: "neutral",
      weight: 1.2,
      detail: isVi
        ? `Thị trường sideway (ADX ${adxVal ?? "—"} yếu${garch?.regime === "low" ? " / GARCH nén biên độ" : ""}) — ưu tiên chờ breakout hoặc mean-revert tại vùng cực trị`
        : `Ranging regime (ADX ${adxVal ?? "—"} weak${garch?.regime === "low" ? " / GARCH squeeze" : ""}) — prefer waiting or mean-revert at extremes`,
    });
  }

  const famNets = familyNet();
  const alignedBull = [...famNets.values()].filter((n) => n >= 0.8).length;
  const alignedBear = [...famNets.values()].filter((n) => n <= -0.8).length;

  let bull = 0;
  let bear = 0;
  let neutral = 0;
  for (const f of factors) {
    if (f.side === "bull") bull += f.weight;
    else if (f.side === "bear") bear += f.weight;
    else neutral += f.weight;
  }

  const totalDir = bull + bear;
  const ratio = totalDir > 0 ? (bull - bear) / (totalDir + 0.5 * neutral) : 0;
  const clampedRatio = Math.max(-1, Math.min(1, ratio));
  const score = Math.round(50 + 50 * clampedRatio);

  const bullPct = totalDir > 0 ? Math.round((bull / totalDir) * 100) : 50;
  const bearPct = totalDir > 0 ? Math.round((bear / totalDir) * 100) : 50;
  const netNum = Number((bull - bear).toFixed(2));
  const scorePct = netNum >= 0 ? bullPct : bearPct;

  // Dedupe available labels
  const avail = [...new Set(available)];
  const miss = [...new Set(missing)].filter((m) => !avail.includes(m));

  return {
    score,
    bull: Number(bull.toFixed(2)),
    bear: Number(bear.toFixed(2)),
    neutral: Number(neutral.toFixed(2)),
    net: netNum,
    bullPct,
    bearPct,
    scorePct,
    factors,
    available: avail,
    missing: miss,
    regime,
    familyAlignment: {
      alignedBull,
      alignedBear,
      nets: Object.fromEntries(famNets),
    },
    poiRejections,
  };
}

export type ConfluenceConfidence = "low" | "medium" | "high";

/**
 * Family-based confidence: how many ORTHOGONAL families side with the call.
 * A single strong family (e.g. MTF 2.0 alone) no longer grants "high" — the
 * old "≥3 independent layers" counted EMA/ADX/MTF as independent when they
 * all measure trend. high = ≥3 aligned families, ≤1 opposed, trending regime;
 * medium = ≥2 aligned; otherwise low. Ranging regime caps at medium.
 */
export function confluenceConfidence(pre: {
  regime: "trending" | "ranging" | "mixed";
  familyAlignment: { alignedBull: number; alignedBear: number };
}): ConfluenceConfidence {
  const aligned = Math.max(
    pre.familyAlignment.alignedBull,
    pre.familyAlignment.alignedBear,
  );
  const opposed = Math.min(
    pre.familyAlignment.alignedBull,
    pre.familyAlignment.alignedBear,
  );
  if (aligned >= 3 && opposed <= 1 && pre.regime !== "ranging") return "high";
  if (aligned >= 2) return "medium";
  return "low";
}

function compactContext(input: InterpretInput, pre: ReturnType<typeof scoreMarketConfluence>) {
  const isVi = input.locale !== "en";
  const pa =
    input.priceAction ??
    (input.bars ? analyzePriceAction(input.bars, input.decimals) : null);
  const { indicators: ind, smc, decimals, last } = input;
  const f = (n: number) => fmt(n, decimals);

  const activeFvg = smc.fvg.filter((x) => !x.mitigated).slice(0, 5);
  const activeOb = smc.orderBlocks
    .filter((o) => o.status === "active" || o.status === "breaker")
    .slice(0, 5);
  const liq = smc.liquidity.filter((l) => !l.swept).slice(0, 5);
  const struct = smc.structure.slice(0, 6);
  const pd = smc.premiumDiscount;
  const c = ind.classic;

  const atr = c?.atr.value ?? null;
  const levelDist = (price: number | null | undefined) => {
    if (price == null) return null;
    const pct = distPct(last, price);
    const atrMult =
      atr != null && atr > 0
        ? Number((Math.abs(price - last) / atr).toFixed(2))
        : null;
    return {
      price: f(price),
      distPct: pct,
      atrAway: atrMult,
    };
  };

  return {
    meta: {
      symbol: input.symbol,
      timeframe: input.timeframe,
      last: f(last),
      changePct: input.changePct,
      trend: input.trend,
      bars: smc.bars ?? null,
    },
    macroAndMarketState: {
      sessions: input.sessions ?? null,
      calendar: input.calendar ?? null,
      correlations: input.correlations ?? null,
    },
    /** What the desk actually has — only reason from available layers */
    dataInventory: {
      available: pre.available,
      missing: pre.missing,
      factorCount: pre.factors.length,
    },
    /**
     * Pre-scored confluence (deterministic). Use as a scaffold:
     * net>1.5 lean long, net<-1.5 lean short, |net|<0.8 prefer wait —
     * but OVERRIDE if structure/MTF conflict or ADX weak with extended RSI.
     */
    preScore: {
      bull: pre.bull,
      bear: pre.bear,
      net: pre.net,
      regime: pre.regime,
      familyAlignment: pre.familyAlignment,
      hint:
        pre.net >= 1.5
          ? "scaffold_lean_long"
          : pre.net <= -1.5
            ? "scaffold_lean_short"
            : "scaffold_wait_or_low_edge",
      factors: pre.factors.map((x) => ({
        layer: x.id,
        side: x.side,
        weight: x.weight,
        detail: x.detail,
      })),
    },
    layers: {
      ema: {
        ema21: ind.ema.ema21 != null ? f(ind.ema.ema21) : null,
        ema34: ind.ema.ema34 != null ? f(ind.ema.ema34) : null,
        ema89: ind.ema.ema89 != null ? f(ind.ema.ema89) : null,
        alignment: ind.ema.alignment,
        priceAbove21: ind.ema.priceVsEma.above21,
        priceAbove34: ind.ema.priceVsEma.above34,
        priceAbove89: ind.ema.priceVsEma.above89,
      },
      classic: c
        ? {
            rsi: { value: c.rsi.value, zone: c.rsi.zone },
            macd: {
              macd: c.macd.macd,
              signal: c.macd.signal,
              histogram: c.macd.histogram,
              cross: c.macd.cross,
            },
            adx: {
              adx: c.adx.adx,
              plusDi: c.adx.plusDi,
              minusDi: c.adx.minusDi,
              strength: c.adx.strength,
              bias: c.adx.bias,
            },
            atr: { value: c.atr.value, pct: c.atr.pct },
            bollinger: {
              upper: c.bollinger.upper != null ? f(c.bollinger.upper) : null,
              middle: c.bollinger.middle != null ? f(c.bollinger.middle) : null,
              lower: c.bollinger.lower != null ? f(c.bollinger.lower) : null,
              percentB: c.bollinger.percentB,
              bandwidth: c.bollinger.bandwidth,
              position: c.bollinger.position,
            },
            vwap: c.vwap
              ? {
                  vwap: c.vwap.vwap != null ? f(c.vwap.vwap) : null,
                  bias: c.vwap.bias,
                  position: c.vwap.position,
                }
              : null,
            divergence: c.divergence
              ? {
                  activeSummary: c.divergence.activeSummary,
                  items: c.divergence.items
                    .slice(0, 4)
                    .map((d) => `${d.indicator} ${d.type}(${d.strength})`),
                }
              : null,
          }
        : null,
      pivot: ind.pivot
        ? {
            method: ind.pivot.method,
            anchor: ind.pivot.anchor,
            P: f(ind.pivot.pivot),
            R1: f(ind.pivot.r1),
            R2: f(ind.pivot.r2),
            R3: f(ind.pivot.r3),
            S1: f(ind.pivot.s1),
            S2: f(ind.pivot.s2),
            S3: f(ind.pivot.s3),
            distToP: levelDist(ind.pivot.pivot),
            distToR1: levelDist(ind.pivot.r1),
            distToS1: levelDist(ind.pivot.s1),
          }
        : null,
      swingSR: {
        supports: ind.sr.supports.slice(0, 3).map((x) => levelDist(x)),
        resistances: ind.sr.resistances.slice(0, 3).map((x) => levelDist(x)),
      },
      mtf: smc.mtf
        ? {
            htf: smc.mtf.htfTimeframe,
            htfBias: smc.mtf.htfBias,
            ltfBias: smc.mtf.ltfBias,
            confluence: smc.mtf.confluence,
            htfZone: smc.mtf.htfZone,
            htfLastStructure: smc.mtf.htfLastStructure
              ? `${smc.mtf.htfLastStructure.type} ${smc.mtf.htfLastStructure.direction} @${f(smc.mtf.htfLastStructure.level)}`
              : null,
            ltfLastStructure: smc.mtf.ltfLastStructure
              ? `${smc.mtf.ltfLastStructure.type} ${smc.mtf.ltfLastStructure.direction} @${f(smc.mtf.ltfLastStructure.level)}`
              : null,
          }
        : null,
      premiumDiscount: pd
        ? {
            zone: pd.zone,
            positionPct: Math.round(pd.position * 100),
            impulse: pd.impulse,
            eq: f(pd.equilibrium),
            high: f(pd.dealingRangeHigh),
            low: f(pd.dealingRangeLow),
            ote618: f(pd.levels.ote618),
            ote705: f(pd.levels.ote705),
            fib50: f(pd.levels.fib50),
            distToEq: levelDist(pd.equilibrium),
            distToOte: levelDist(pd.levels.ote618),
          }
        : null,
      nearest: {
        support: levelDist(smc.nearestLevels.support),
        resistance: levelDist(smc.nearestLevels.resistance),
      },
      structure: struct.map(
        (s) => `${s.type} ${s.direction} @${f(s.level)}`,
      ),
      fvg: activeFvg.map(
        (z) =>
          `${z.direction} ${f(z.bottom)}–${f(z.top)} mid=${f((z.top + z.bottom) / 2)}`,
      ),
      orderBlocks: activeOb.map(
        (o) =>
          `${o.direction} ${o.status} ${f(o.bottom)}–${f(o.top)}`,
      ),
      liquidity: liq.map(
        (l) =>
          `${l.side === "buy_side" ? "BSL" : "SSL"} @${f(l.level)} x${l.members} distPct=${distPct(last, l.level)}`,
      ),
      poiRejections: pre.poiRejections
        .filter((r) => r.rejected)
        .slice(0, 3)
        .map((r) => (isVi ? r.detailVi : r.detailEn)),
      priceAction: pa
        ? {
            patterns: pa.patterns.map((p) => ({
              name: isVi ? p.nameVi : p.name,
              type: p.type,
              detail: isVi ? p.detailVi : p.detail,
            })),
            structure: {
              bias: pa.structure.bias,
              detail: isVi ? pa.structure.descriptionVi : pa.structure.description,
            },
            summary: isVi ? pa.summaryVi : pa.summary,
          }
        : null,
    },
    smcModelBrief: smc.modelBrief?.slice(0, 1200) ?? null,
  };
}

const TRADER_PLAYBOOK = `
You think like a discretionary institutional multi-timeframe trader desk — not a checklist robot.

TOP-DOWN MULTI-TIMEFRAME ANALYSIS FLOW (H1 ➔ M15 ➔ M5):
1) High Timeframe H1 [H1]: Establish primary trend/bias, H1 EMA alignment, major H1 S/R, HTF FVG/OB [H1], and HTF liquidity pools (BSL/SSL [H1]).
2) Medium Timeframe M15 [M15]: Identify structural POI [M15], internal BOS/ChoCH [M15], session Killzone / Silver Bullet context, and M15 FVG/OB.
3) Lower Timeframe M5 [M5]: Look for entry triggers (M5 CHOCH/MSS, M5 FVG), precise limit entry zone [M5], structural SL [M5], multi-target TP [M15/H1], and R:R ratio (≥1:2).

CRITICAL RULE FOR TIMEFRAME TAGGING:
- Explicitly tag every level, zone, and trend statement with its timeframe (e.g., "[H1] Trend", "[M15] POI Zone", "[M5] Entry").

HOW TO LINK LAYERS (mandatory reasoning style):
1) Price Action & Structure first: Candlestick patterns (Pinbar rejection, Engulfing) + Market Structure (HH/HL vs LH/LL).
2) Regime second: ADX + GARCH (see preScore.regime) + MTF + EMA stack → is this trend or range?
   - ADX weak / GARCH low-vol (regime=ranging) → prefer wait or mean-revert ONLY at clear S/R or discount/premium extremes. Cap confidence at medium.
   - ADX strong + MTF aligned (regime=trending) → trade WITH the bias; pullbacks > breakouts into thin air. Mean-revert RSI/BB against this trend is a TRAP — the deterministic score already downgrades it.
3) Location third: Premium/Discount + Pivot + S/R + nearest levels + liquidity magnets.
   - Long ideas need discount / support / bullish OB or FVG confluence — not "RSI oversold" alone mid-premium.
   - Short ideas need premium / resistance / bearish structure — not "RSI overbought" alone in strong trend.
4) Timing fourth: Structure (BOS/CHOCH), MACD cross/hist, RSI zone, BB stretch, Kalman slope, POI Rejection (price JUST rejected at OB/FVG/OTE — the entry trigger).
   - CHOCH against HTF = warning / wait, not automatic reverse.
   - Fresh MACD bull cross in discount + HTF bull = stronger than MACD alone.
   - A POI Rejection factor means price already swept the zone and reclaimed — prefer limit entries at the rejected zone, not market chases.
5) Risk last: ATR distance to invalidation; open BSL/SSL as stop-run targets or traps.
6) Conflicts → wait: HTF vs LTF fight, strong ADX vs mean-revert RSI, price extended above upper BB into premium with no liquidity above → wait or scale confidence down.

SIGNAL RULES:
- buy only if location + direction layers mostly agree for long (use preScore as scaffold, not gospel).
- sell only if location + direction agree for short.
- wait when edge is thin, data sparse (many missing layers), or layers fight.
- Count CONFIDENCE by ORTHOGONAL FAMILIES (trend / momentum / location / timing / volatility), not by indicator count — EMA + ADX + MTF aligned is ONE trend family, not three.
- confidence high: ≥3 independent families align AND no major conflict AND regime is not ranging.
- confidence medium: 2 families align, or mild conflict managed by clear invalidation, or ranging regime.
- confidence low: sparse data, weak ADX chop, or single-family story.

TARGET & ENTRY VALIDITY RULES (CRITICAL):
- Current market price is \`last\`. Signals must be FUTURE-LOOKING for the current timeframe, NOT already triggered or passed.
- ENTRY ZONE:
  * Do NOT lazily use spot price \`last\` as the entry boundary. Calculate a precise Limit Entry Zone based on high-confluence SMC & Price Action structures (e.g., Bullish/Bearish Order Block range [bottom – top], Fair Value Gap FVG [bottom – top], OTE Fib 0.618–0.705 zone, or Key S/R pullback).
- STOP LOSS / INVALIDATION:
  * MUST specify an explicit Stop Loss price level strictly placed beyond the entry structure (e.g. below Order Block low / FVG low / Support for BUY, or above Order Block high / FVG high / Resistance for SELL), plus brief structural reasoning.
- TARGETS:
  * Output 2–3 logical targets (T1 conservative target, T2 main swing target, T3 extension/liquidity magnet).
  * For BUY signals: \`targets\` MUST be strictly GREATER than \`last\` and \`entryZone\`.
  * For SELL signals: \`targets\` MUST be strictly LESS than \`last\` and \`entryZone\`.
- AI ENTRY EXECUTION EVALUATION:
  * Evaluate \`last\` vs your planned Limit Entry Zone, Stop Loss, and Targets.
  * Provide \`entryStatus\` ("in_zone" | "pending" | "extended" | "invalidated") and \`executionAdvice\`.
  * \`executionAdvice\`: Provide 1 clear, actionable sentence combining real-time price action & AI judgment (e.g. whether price is in sweet zone to enter now, pending pullback to set Limit order, extended so trader should avoid FOMO, or invalidated).
- Do not use old historical levels that price has already passed as active targets or entry.

OUTPUT RULES:
- Use ONLY numbers/levels present in the JSON. Never invent prices.
- reasons must CONNECT layers ("Bullish Pinbar + HTF bull [H1] + discount [M15] + bull OB [M15]") not dump jargon.
- tradePlan must be educational: zone entry [M5], invalidation level [M5], 1–3 targets [M15/H1] from context.
- dataUsed = subset of dataInventory.available you actually relied on.
- confluence[] only for layers that exist; stance must match the facts.
`.trim();

/**
 * Build the final target list from CONTEXT ONLY — never synthesize prices.
 *
 * Keeps the caller's targets that lie beyond `last` in the signal direction,
 * then adds the nearest real S/R level (resistance for buy / support for sell)
 * if it is not already present. Returns 0–3 targets; an empty list means no
 * real context level existed — that is honest, not a bug. The old version
 * fabricated T2/T3 as `last ± riskStep × 1.2/1.5`, violating the playbook rule
 * "Use ONLY numbers/levels present in the JSON" and polluting backtest TP.
 */
export function ensureThreeTargets(
  existingTargets: string[] | undefined,
  signal: "buy" | "sell" | "wait",
  last: number,
  decimals: number,
  supp?: number,
  res?: number,
): string[] {
  if (signal === "wait") return [];
  const f = (n: number) => n.toFixed(decimals);

  const parsedNums = (existingTargets || [])
    .map((t) => {
      const match = t.match(/\d+(\.\d+)?/);
      return match ? parseFloat(match[0]) : NaN;
    })
    .filter((n) => !isNaN(n));

  const validNums: number[] = [];
  const pushIf = (n: number | undefined, ok: (x: number) => boolean) => {
    if (n == null || !Number.isFinite(n) || !ok(n)) return;
    // De-dupe near-identical levels (relative 0.05%)
    const dup = validNums.some(
      (v) => Math.abs(v - n) / Math.max(Math.abs(n), 1e-9) < 0.0005,
    );
    if (!dup) validNums.push(n);
  };

  if (signal === "buy") {
    parsedNums.forEach((n) => pushIf(n, (x) => x > last));
    pushIf(res, (x) => x > last);
  } else {
    parsedNums.forEach((n) => pushIf(n, (x) => x < last));
    pushIf(supp, (x) => x < last);
  }

  validNums.sort((a, b) => (signal === "buy" ? a - b : b - a));
  return validNums.slice(0, 3).map(f);
}

export function buildFallbackSignal(
  input: InterpretInput,
  pre: ReturnType<typeof scoreMarketConfluence>,
): InterpretSignalResult {
  const isVi = input.locale !== "en";
  const { symbol, timeframe, last, decimals } = input;
  const f = (n: number) => n.toFixed(decimals);

  const signal: "buy" | "sell" | "wait" =
    pre.net >= 1.5 ? "buy" : pre.net <= -1.5 ? "sell" : "wait";

  const confidence: ConfluenceConfidence =
    signal === "wait" ? "low" : confluenceConfidence(pre);

  const headline =
    signal === "buy"
      ? isVi
        ? `Tín hiệu MUA (+${pre.net}): Đồng thuận tăng từ ${pre.available.length} lớp data`
        : `BUY Signal (+${pre.net}): Bullish confluence across ${pre.available.length} layers`
      : signal === "sell"
        ? isVi
          ? `Tín hiệu BÁN (${pre.net}): Đồng thuận giảm từ ${pre.available.length} lớp data`
          : `SELL Signal (${pre.net}): Bearish confluence across ${pre.available.length} layers`
        : isVi
          ? `Tín hiệu CHỜ (${pre.net}): Dữ liệu chọi nhau hoặc biên độ mỏng`
          : `WAIT Signal (${pre.net}): Conflicted layers or low edge`;

  const summary = isVi
    ? `Hệ thống ghi nhận ${pre.available.length} lớp dữ liệu khả dụng (${pre.available.slice(0, 5).join(", ")}...). Điểm Desk Score: Bull ${pre.bull} vs Bear ${pre.bear} (Net ${pre.net > 0 ? "+" : ""}${pre.net}).`
    : `Recorded ${pre.available.length} active data layers (${pre.available.slice(0, 5).join(", ")}...). Desk Score: Bull ${pre.bull} vs Bear ${pre.bear} (Net ${pre.net > 0 ? "+" : ""}${pre.net}).`;

  const confluence = pre.factors.slice(0, 6).map((factor) => ({
    layer: factor.id,
    stance:
      factor.side === "bull"
        ? ("bullish" as const)
        : factor.side === "bear"
          ? ("bearish" as const)
          : ("neutral" as const),
    note: factor.detail,
  }));

  const reasons = pre.factors
    .filter((f) =>
      signal === "buy"
        ? f.side === "bull"
        : signal === "sell"
          ? f.side === "bear"
          : true,
    )
    .slice(0, 4)
    .map((f) => f.detail);

  if (reasons.length < 2) {
    reasons.push(
      isVi
        ? `Đồng thuận giữa các lớp data: ${pre.available.join(", ")}.`
        : `Confluence across available layers: ${pre.available.join(", ")}.`,
    );
  }

  const risks = pre.factors
    .filter((f) =>
      signal === "buy"
        ? f.side === "bear"
        : signal === "sell"
          ? f.side === "bull"
          : f.side === "neutral",
    )
    .slice(0, 2)
    .map((f) => f.detail);

  if (risks.length === 0) {
    risks.push(
      isVi
        ? "Theo dõi biến động tin tức kinh tế vĩ mô đột xuất."
        : "Watch out for high-impact macroeconomic news volatility.",
    );
  }

  const rawSupp =
    input.indicators.sr.supports.find((s) => s < last) ??
    input.smc.nearestLevels.support;
  const rawRes =
    input.indicators.sr.resistances.find((r) => r > last) ??
    input.smc.nearestLevels.resistance;

  const supp = rawSupp && rawSupp < last ? rawSupp : last * 0.996;
  const res = rawRes && rawRes > last ? rawRes : last * 1.004;

  // High-confluence SMC / Price Action Entry Zone & Stop Loss (SL)
  const bullOb = input.smc.orderBlocks?.find(
    (o) => o.direction === "bull" && o.status === "active" && o.top <= last * 1.002,
  );
  const bearOb = input.smc.orderBlocks?.find(
    (o) => o.direction === "bear" && o.status === "active" && o.bottom >= last * 0.998,
  );

  const bullFvg = input.smc.fvg?.find(
    (z) => z.direction === "bull" && z.top <= last * 1.002,
  );
  const bearFvg = input.smc.fvg?.find(
    (z) => z.direction === "bear" && z.bottom >= last * 0.998,
  );

  const ote618 = input.smc.premiumDiscount?.levels?.ote618;
  const ote705 = input.smc.premiumDiscount?.levels?.ote705;

  let entryZone: string | undefined;
  let invalidation: string | undefined;

  if (signal === "buy") {
    if (bullOb) {
      entryZone = `${f(bullOb.bottom)} – ${f(bullOb.top)}`;
      invalidation = `${f(bullOb.bottom * 0.9975)} (below Bullish OB low)`;
    } else if (bullFvg) {
      entryZone = `${f(bullFvg.bottom)} – ${f(bullFvg.top)}`;
      invalidation = `${f(bullFvg.bottom * 0.9975)} (below Bullish FVG gap)`;
    } else if (ote618 && ote705 && ote618 < last) {
      const minOte = Math.min(ote618, ote705);
      const maxOte = Math.max(ote618, ote705);
      entryZone = `${f(minOte)} – ${f(maxOte)}`;
      invalidation = `${f(minOte * 0.9975)} (below OTE 0.705 Fib level)`;
    } else {
      const entryLow = supp;
      const entryHigh = supp + Math.abs(last - supp) * 0.4;
      entryZone = `${f(entryLow)} – ${f(entryHigh)}`;
      invalidation = `${f(supp * 0.997)} (below nearest key support)`;
    }
  } else if (signal === "sell") {
    if (bearOb) {
      entryZone = `${f(bearOb.bottom)} – ${f(bearOb.top)}`;
      invalidation = `${f(bearOb.top * 1.0025)} (above Bearish OB high)`;
    } else if (bearFvg) {
      entryZone = `${f(bearFvg.bottom)} – ${f(bearFvg.top)}`;
      invalidation = `${f(bearFvg.top * 1.0025)} (above Bearish FVG gap)`;
    } else if (ote618 && ote705 && ote618 > last) {
      const minOte = Math.min(ote618, ote705);
      const maxOte = Math.max(ote618, ote705);
      entryZone = `${f(minOte)} – ${f(maxOte)}`;
      invalidation = `${f(maxOte * 1.0025)} (above Bearish OTE Fib level)`;
    } else {
      const entryHigh = res;
      const entryLow = res - Math.abs(res - last) * 0.4;
      entryZone = `${f(entryLow)} – ${f(entryHigh)}`;
      invalidation = `${f(res * 1.003)} (above nearest key resistance)`;
    }
  }

  const targets = ensureThreeTargets([], signal, last, decimals, supp, res);

  let fallbackStatus: "in_zone" | "pending" | "extended" | "invalidated" = "pending";
  let executionAdvice: string | undefined;

  if (entryZone) {
    const matches = entryZone.match(/\d+(\.\d+)?/g);
    if (matches && matches.length >= 2) {
      const eMin = Math.min(Number(matches[0]), Number(matches[1]));
      const eMax = Math.max(Number(matches[0]), Number(matches[1]));
      const t1Num = parseFloat(targets[0]?.match(/\d+(\.\d+)?/)?.[0] || "");
      const slNum = invalidation ? parseFloat(invalidation.match(/\d+(\.\d+)?/)?.[0] || "") : NaN;

      if (!isNaN(slNum) && ((signal === "buy" && last <= slNum) || (signal === "sell" && last >= slNum))) {
        fallbackStatus = "invalidated";
        executionAdvice = isVi
          ? "Tín hiệu đã vi phạm ngưỡng Stop Loss. Không nên mở vị thế này."
          : "Setup hit Stop Loss level. Do not enter this trade.";
      } else if (last >= eMin && last <= eMax) {
        fallbackStatus = "in_zone";
        executionAdvice = isVi
          ? "Giá đang nằm trực tiếp trong Vùng Entry đẹp. Thời điểm lý tưởng để khớp lệnh với R:R tối ưu."
          : "Price is directly in the sweet entry zone. Ideal time to enter now.";
      } else if (signal === "buy" && last > eMax && !isNaN(t1Num) && t1Num > eMax && (last - eMax) / (t1Num - eMax) > 0.3) {
        fallbackStatus = "extended";
        executionAdvice = isVi
          ? "Giá đã tăng mạnh quá xa vùng Mua. Vị thế đẹp đã trôi qua, tuyệt đối không mua đuổi (FOMO)."
          : "Price has surged past the buy entry. Sweet spot passed, avoid FOMO.";
      } else if (signal === "sell" && last < eMin && !isNaN(t1Num) && t1Num < eMin && (eMin - last) / (eMin - t1Num) > 0.3) {
        fallbackStatus = "extended";
        executionAdvice = isVi
          ? "Giá đã giảm sụt quá xa vùng Bán. Vị thế đẹp đã trôi qua, tuyệt đối không bán đuổi (FOMO)."
          : "Price has dropped past the sell entry. Sweet spot passed, avoid FOMO.";
      } else {
        fallbackStatus = "pending";
        executionAdvice = isVi
          ? `Giá chưa hồi về vùng Entry [${entryZone}]. Nên đặt lệnh Limit Chờ, không mở lệnh Market vội.`
          : `Price hasn't retested entry zone [${entryZone}]. Recommended to set Limit Order.`;
      }
    }
  }

  return {
    signal,
    confidence,
    headline,
    summary,
    confluence,
    reasons,
    risks,
    watchLevels: {
      support: supp != null ? f(supp) : undefined,
      resistance: res != null ? f(res) : undefined,
      note: isVi
        ? "Căn cứ theo Pivot & S/R gần nhất"
        : "Based on nearest Pivot & S/R",
    },
    tradePlan: {
      bias:
        signal === "buy"
          ? isVi
            ? `Ưu tiên lệnh Mua (LONG) khi giá pullback về vùng hỗ trợ/Order Block`
            : `Prefer LONG on pullbacks into support or bullish Order Block`
          : signal === "sell"
            ? isVi
              ? `Ưu tiên lệnh Bán (SHORT) khi giá hồi phục lên vùng kháng cự/Order Block`
              : `Prefer SHORT on rallies into resistance or bearish Order Block`
            : isVi
              ? "Tạm thời quan sát, chờ xác nhận xu hướng rõ nét hơn"
              : "Stay flat, wait for clearer structural bias",
      entryZone,
      invalidation,
      targets,
      management: isVi
        ? "Quản lý rủi ro tối đa 1-2% tài khoản cho mỗi vị thế."
        : "Risk max 1-2% per position.",
    },
    dataUsed: pre.available,
    symbol,
    timeframe,
    last,
    locale: input.locale === "en" ? "en" : "vi",
    fetchedAt: new Date().toISOString(),
    model: "heuristic-fallback",
    tierInfo: signal === "wait" ? resolveSignalTier(50) : resolveSignalTier(pre.score),
    preScore: {
      score: pre.score,
      bull: pre.bull,
      bear: pre.bear,
      neutral: pre.neutral,
      net: pre.net,
      bullPct: pre.bullPct,
      bearPct: pre.bearPct,
      scorePct: pre.scorePct,
      factors: pre.factors,
      available: pre.available,
      missing: pre.missing,
    },
  };
}

export async function interpretDeskAnalysis(
  input: InterpretInput,
): Promise<InterpretSignalResult> {
  const locale: Locale = input.locale === "en" ? "en" : "vi";
  const pre = scoreMarketConfluence(input);
  const tierInfo = resolveSignalTier(pre.score);
  const ctx = compactContext(input, pre);
  const lang =
    locale === "vi"
      ? "Tiếng Việt, giọng trader desk rõ ràng; thuật ngữ có thể dùng kèm giải thích ngắn trong ngoặc."
      : "Clear trading-desk English; jargon OK if briefly glossed.";

  const system = `You are a senior forex education desk. Produce a multi-layer TRADE SIGNAL card.

${TRADER_PLAYBOOK}

CRITICAL RULE FOR WAIT SIGNALS: If signal is 'wait', set tradePlan.entryZone to 'N/A' and tradePlan.invalidation to 'N/A' because no active trade order or risk is taken when staying flat.

Language for all user-facing strings: ${lang}
Educational / heuristic ONLY — not investment advice, no profit guarantees.`;

  try {
    const model = getChatModel();
    const { object } = await generateObject({
      model,
      schema: zodSchema(InterpretSignalSchema),
      system,
      prompt: `Build a trader-style signal from this desk snapshot. Link layers; respect dataInventory.missing; use preScore as scaffold then apply playbook overrides.\n\n${JSON.stringify(ctx, null, 2)}`,
      providerOptions: getDeepSeekProviderOptions(false),
      temperature: 0,
    });

    // Stance & Confidence alignment: ensure LLM output stance and confidence reflect deterministic preScore math,
    // UNLESS the LLM identifies mixed/conflicting market conditions and explicitly calls "wait".
    const alignedSignal: "buy" | "sell" | "wait" = tierInfo.signal;

    const finalSignal =
      object.signal === "wait"
        ? "wait"
        : Math.abs(pre.net) >= 1.5
          ? alignedSignal
          : object.signal;

    const finalConfidence =
      finalSignal === "wait"
        ? (object.confidence ?? "low")
        : Math.abs(pre.net) >= 1.5
          ? confluenceConfidence(pre)
          : object.confidence;

    const finalTierInfo =
      finalSignal === "wait"
        ? resolveSignalTier(50)
        : tierInfo;

    const rawSupp = input.indicators.sr.supports.find((s) => s < input.last);
    const rawRes = input.indicators.sr.resistances.find((r) => r > input.last);

    const targets = ensureThreeTargets(
      object.tradePlan?.targets,
      finalSignal,
      input.last,
      input.decimals,
      rawSupp,
      rawRes,
    );

    const tradePlan = object.tradePlan
      ? {
          ...object.tradePlan,
          entryZone: finalSignal === "wait" ? "N/A" : (object.tradePlan.entryZone || "N/A"),
          invalidation: finalSignal === "wait" ? "N/A" : (object.tradePlan.invalidation || "N/A"),
          targets: finalSignal === "wait" ? [] : targets,
        }
      : {
          bias:
            finalSignal === "buy"
              ? "Long bias on support pullback"
              : finalSignal === "sell"
                ? "Short bias on resistance rally"
                : "Stay flat",
          entryZone: "N/A",
          invalidation: "N/A",
          targets: [],
        };

    return {
      ...object,
      signal: finalSignal,
      confidence: finalConfidence,
      tradePlan,
      symbol: input.symbol,
      timeframe: input.timeframe,
      last: input.last,
      locale,
      fetchedAt: new Date().toISOString(),
      model: process.env.DEEPSEEK_MODEL ?? "deepseek-v4-flash",
      tierInfo: finalTierInfo,
      preScore: {
        score: pre.score,
        bull: pre.bull,
        bear: pre.bear,
        neutral: pre.neutral,
        net: pre.net,
        bullPct: pre.bullPct,
        bearPct: pre.bearPct,
        scorePct: pre.scorePct,
        factors: pre.factors,
        available: pre.available,
        missing: pre.missing,
      },
    };
  } catch (err) {
    console.warn("[interpretDeskAnalysis] Upstream model failed, using deterministic fallback:", err);
    return buildFallbackSignal(input, pre);
  }
}

