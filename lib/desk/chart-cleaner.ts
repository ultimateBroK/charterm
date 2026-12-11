import type {
  TradingBand,
  TradingBox,
  TradingCandle,
  TradingLevel,
  TradingLine,
  TradingMarker,
  TradingPolyline,
  TradingSegment,
} from "@/lib/charts/types";
import type { IndicatorVisibility } from "@/lib/desk/indicator-profiles";
import type { IndicatorParams } from "@/lib/desk/indicator-params";
import { applyAnalysisRailBudget, mergeConfluentAnalysisRays } from "./level-confluence";
import type { DeskIndicatorSuite, DeskSeriesIndicators } from "@/lib/desk/types";
import type { DeskSmcResponse } from "@/lib/desk/smc";
import {
  getSymbolMarketBreakBoxes,
  getSymbolMarketStatus,
  getSymbolProfile,
  isPerp247Source,
  isSymbolMarketClosed,
} from "@/lib/forex/market-schedule";
import { getPipMetrics } from "@/lib/common/formatting";
import { toUnixMillis, toUnixSeconds } from "@/lib/forex/candle";
import { TIMEFRAME_SECONDS, normalizeTimeframe } from "@/lib/forex/candle-aggregator";
import type {
  LiquidityPoolSource,
  LiquiditySweepResult,
} from "@/lib/forex/indicators/suite-engine";
import {
  computeSupportResistance,
  defaultSwingLength,
  evaluateSrZoneReactions,
} from "@/lib/forex/indicators/support-resistance";
import { fitSrReactionModel } from "@/lib/forex/indicators/sr-reaction-ml";
import { detectSwings } from "@/lib/forex/smc/swing";
import { detectBosChoch } from "@/lib/forex/smc/bos-choch";
import { computePremiumDiscount } from "@/lib/forex/smc/premium-discount";
import {
  computeReachableCorridor,
  formatZoneQualityLabels,
  isZoneReachable,
  scoreSmcZoneReaction,
  scoreSrZoneReaction,
} from "@/lib/desk/zone-scoring";

// 1. Clean levels builder

export type CleanLevelsOptions = {
  suite?: DeskIndicatorSuite;
  pivot?: {
    history?: Array<{
      levels: Record<string, number>;
      startTs?: number;
      endTs?: number;
    }>;
    current?: Record<string, number>;
  } | null;
  indicators: IndicatorVisibility;
  currentPrice?: number;
};

/**
 * Builds indicator suite horizontal price levels according to indicator.pine:
 * - HTF Key Levels: PDH/PDL (#D97706), 2D H/L (#7E22CE), PWH/PWL (#2563EB)
 * - Order Flow: Session POC (#EF4444), VAH (#3B82F6), VAL (#10B981), vPOC (#F59E0B)
 * - Multi-Timeframe Pivots: P (#FB8C00), R1-R5 (#0077FF), S1-S5 (#FF1100)
 * - ProTrade Risk/Reward Lines: Entry, SL, TP1, TP2, TP3
 */
export function buildCleanLevels(_options: CleanLevelsOptions): TradingLevel[] {
  // HTF Key Levels are rendered as Right Ray segments in buildCleanSegments (no full-screen horizontal lines)
  return [];
}

// 2. Clean boxes builder

export type CleanPivotData = {
  history?: Array<{
    periodKey: string;
    startTs: number;
    endTs: number;
    levels: {
      pivot: number;
      r1: number;
      r2: number;
      r3: number;
      s1: number;
      s2: number;
      s3: number;
      r4?: number;
      s4?: number;
      r5?: number;
      s5?: number;
    };
  }>;
  current?: Record<string, number>;
  pivot?: number;
  r1?: number;
  s1?: number;
  r2?: number;
  s2?: number;
  r3?: number;
  s3?: number;
  r4?: number;
  s4?: number;
  r5?: number;
  s5?: number;
  basis?: {
    periodKey?: string;
    high?: number;
    low?: number;
    close?: number;
  };
};

export type HistoricalPivotZone = {
  id: string;
  top: number;
  bottom: number;
  center: number;
  startTs: number;
  endTs: number;
  hitCount: number;
  periodCount: number;
  periodKeys: string[];
  levelKeys: string[];
  glowIntensity: number;
  alignsWithCurrent: boolean;
};

export type CleanBoxesSmcData = {
  fvg?: Array<{
    direction: "bull" | "bear";
    top: number;
    bottom: number;
    ce?: number;
    mitigated: boolean;
    qualified?: boolean;
    timestamp?: number;
  }>;
  mtf?: {
    htfBias?: string;
    ltfBias?: string;
    confluence?: string;
  };
};

export type CleanBoxesOptions = {
  suite?: DeskIndicatorSuite;
  smcData?: CleanBoxesSmcData | null;
  srData?: DeskSeriesIndicators["sr"] | null;
  pivot?: CleanPivotData | null;
  indicators: IndicatorVisibility;
  candles?: TradingCandle[];
  currentPrice?: number;
  atrValue?: number;
  symbol?: string;
  dataSource?: string | null;
  locale?: "vi" | "en";
  timeframe?: string;
  decimals?: number;
  nowMs?: number;
  activePositionPrices?: number[];
  isDark?: boolean;
  indicatorParams?: IndicatorParams;
};

/**
 * Resolves high-conviction MTF bias (`v21_mtf_ema89` / `v21_smc_pro_bias` consensus):
 * requires LTF price vs EMA 89 and HTF bias to agree, otherwise returns "neutral".
 */
export function resolveSmcProBias(
  suite?: DeskIndicatorSuite,
  currentPrice?: number,
  smcData?: CleanBoxesSmcData | null,
): "bull" | "bear" | "neutral" {
  const emaArr = suite?.ema?.ema89;
  const lastEma = emaArr && emaArr.length > 0 ? emaArr[emaArr.length - 1]?.value : undefined;
  const ltfEmaBull =
    typeof currentPrice === "number" &&
      Number.isFinite(currentPrice) &&
      currentPrice > 0 &&
      typeof lastEma === "number" &&
      Number.isFinite(lastEma) &&
      lastEma > 0
      ? currentPrice > lastEma
        ? true
        : currentPrice < lastEma
          ? false
          : null
      : null;

  const rawHtf = suite?.mtfDashboard?.htfBias ?? smcData?.mtf?.htfBias;
  const htfDir =
    rawHtf === "bull" || rawHtf === "bullish"
      ? "bull"
      : rawHtf === "bear" || rawHtf === "bearish"
        ? "bear"
        : "neutral";

  if (ltfEmaBull === true && htfDir === "bull") return "bull";
  if (ltfEmaBull === false && htfDir === "bear") return "bear";
  return "neutral";
}

export type ProximityScale = {
  currentPrice: number;
  highlightDist: number;
  fadeDist: number;
};

/**
 * Builds a scale-invariant price proximity metric from ATR and recent 120-bar range
 * so near levels/zones highlight and distant ones dim consistently across all instruments.
 */
export function createProximityScale(
  currentPrice?: number,
  candles?: TradingCandle[],
  atrValue?: number,
): ProximityScale | null {
  if (!(typeof currentPrice === "number" && Number.isFinite(currentPrice) && currentPrice > 0)) {
    return null;
  }
  const recent = candles && candles.length > 0 ? candles.slice(-120) : [];
  let recentMin = Infinity;
  let recentMax = -Infinity;
  for (const c of recent) {
    if (c.low < recentMin) recentMin = c.low;
    if (c.high > recentMax) recentMax = c.high;
  }
  const recentSpan = recentMax > recentMin ? recentMax - recentMin : 0;
  const atrRef =
    atrValue && Number.isFinite(atrValue) && atrValue > 0
      ? atrValue
      : recentSpan > 0
        ? recentSpan / 16
        : currentPrice * 0.0015;
  const highlightDist = Math.max(atrRef * 5.5, recentSpan * 0.42, currentPrice * 0.0015);
  const fadeDist = highlightDist * 2.4;
  return { currentPrice, highlightDist, fadeDist };
}

export function computePriceProximity(
  low: number,
  high: number,
  scale: ProximityScale | null,
): number {
  if (!scale) return 1;
  const lo = Math.min(low, high);
  const hi = Math.max(low, high);
  const dist =
    scale.currentPrice >= lo && scale.currentPrice <= hi
      ? 0
      : Math.min(Math.abs(scale.currentPrice - hi), Math.abs(scale.currentPrice - lo));
  if (dist <= scale.highlightDist) return 1;
  if (dist >= scale.fadeDist) return 0;
  return Number(
    (1 - (dist - scale.highlightDist) / (scale.fadeDist - scale.highlightDist)).toFixed(3),
  );
}

export function formatWeekendGap(
  deltaPrice: number,
  symbol: string,
  locale: "vi" | "en" = "vi",
): {
  gapPips: number;
  gapDirection: "up" | "down" | "flat";
  gapText: string;
} {
  const { pipSize, isGold, unit } = getPipMetrics(symbol);
  const gapPips = Math.round((deltaPrice / pipSize) * 10) / 10;
  const absG = Math.abs(gapPips);

  // Threshold: at least 3 points for Gold, 1.0 pip for Forex, 1.0 for others
  const minThreshold = isGold ? 3.0 : 1.0;
  if (absG < minThreshold) {
    return {
      gapPips: 0,
      gapDirection: "flat",
      gapText: locale === "vi" ? "Tuần Mới" : "New Week",
    };
  }

  const sign = gapPips > 0 ? "+" : "";
  const direction: "up" | "down" = gapPips > 0 ? "up" : "down";
  const gapText = `Gap ${sign}${gapPips} ${unit}`;

  return {
    gapPips,
    gapDirection: direction,
    gapText,
  };
}

function isMacroTimeframe(timeframe?: string): boolean {
  if (!timeframe) return false;
  const tf = timeframe.toLowerCase().trim();
  return (
    tf === "w1" ||
    tf === "1w" ||
    tf === "w" ||
    tf === "mn" ||
    tf === "mn1" ||
    tf === "1mn" ||
    tf === "1month" ||
    tf === "month"
  );
}

function isDailyTimeframe(timeframe?: string): boolean {
  if (!timeframe) return false;
  const tf = timeframe.toLowerCase().trim();
  return tf === "d1" || tf === "1d" || tf === "d" || tf === "day";
}

const MAX_KILLZONE_TIMEFRAME_SEC = 1800; // M30

/**
 * ICT Killzone session boxes are shown on intraday charts up to M30 (<= 1800s) only.
 */
export function isKillzoneVisibleTimeframe(timeframe?: string): boolean {
  if (!timeframe) return true;
  const canon = normalizeTimeframe(timeframe);
  const sec = TIMEFRAME_SECONDS[canon];
  return typeof sec === "number" && sec <= MAX_KILLZONE_TIMEFRAME_SEC;
}

function formatStep(v: number): string {
  const r = Math.round(v * 10) / 10;
  return Number.isInteger(r) ? String(r) : r.toFixed(1);
}

/**
 * Formats a session High–Low price span into a human-readable range string
 * with instrument-appropriate units (pts for Gold/Indices/Crypto, pips for FX).
 */
export function formatKillzoneRange(
  range: number,
  symbol?: string,
  decimals?: number,
): { full: string; compact: string } | null {
  if (!Number.isFinite(range) || range <= 0) return null;

  if (symbol) {
    const { pipSize, isGold } = getPipMetrics(symbol);
    if (isGold) {
      const priceStr = range.toFixed(decimals ?? 2);
      const ptsStr = formatStep(range / pipSize);
      return {
        full: `Δ ${priceStr} (${ptsStr} pts)`,
        compact: `Δ ${priceStr}`,
      };
    }
    if (pipSize >= 1) {
      const ptsStr = formatStep(range / pipSize);
      const text = `Δ ${ptsStr} pts`;
      return { full: text, compact: text };
    }
    const pipsStr = formatStep(range / pipSize);
    const text = `Δ ${pipsStr} pips`;
    return { full: text, compact: text };
  }

  const raw =
    typeof decimals === "number"
      ? range.toFixed(decimals)
      : String(Number(range.toFixed(5)));
  const text = `Δ ${raw}`;
  return { full: text, compact: text };
}

type SmcTaggedBlock = {
  top: number;
  bottom: number;
  startTime: number;
  endTime: number;
  mitigated: boolean;
  isBreaker: boolean;
  qualityScore?: number;
  displacement?: boolean;
  hasFvg?: boolean;
};

function blocksOverlapVertically(
  a: SmcTaggedBlock,
  b: SmcTaggedBlock,
  atrValue?: number,
): boolean {
  const minSpan = Math.min(Math.max(1e-9, a.top - a.bottom), Math.max(1e-9, b.top - b.bottom));
  const overlap = Math.min(a.top, b.top) - Math.max(a.bottom, b.bottom);
  if (overlap > 0 && overlap / minSpan >= 0.15) return true;
  const gap = Math.max(a.bottom, b.bottom) - Math.min(a.top, b.top);
  const safeAtr =
    typeof atrValue === "number" && Number.isFinite(atrValue) && atrValue > 0 ? atrValue : 0;
  const gapTol = Math.max(minSpan * 0.3, safeAtr * 0.35);
  return gap >= 0 && gap <= gapTol;
}

function isBlockInPriceZone(
  bottom: number,
  top: number,
  currentPrice?: number,
  lastCandle?: TradingCandle,
): boolean {
  const lo = Math.min(bottom, top);
  const hi = Math.max(bottom, top);
  if (typeof currentPrice === "number" && Number.isFinite(currentPrice)) {
    if (currentPrice >= lo && currentPrice <= hi) return true;
  }
  if (lastCandle && lastCandle.low <= hi && lastCandle.high >= lo) {
    return true;
  }
  return false;
}

/**
 * Deduplicates same-side OB/BB zones whose price bands overlap or sit nearly flush,
 * prioritizing active unmitigated zones (and zones currently containing price) closest to currentPrice / most recent,
 * and caps visual density per side (<= 3 OBs, <= 2 BBs).
 */
function deduplicateSameSideSmc<T extends SmcTaggedBlock>(
  obs: T[],
  bbs: T[],
  proxScale?: ProximityScale | null,
  lastCandle?: TradingCandle,
  maxObs = Infinity,
  maxBbs = Infinity,
  atrValue?: number,
  pruneFarMitigated = false,
): { obs: T[]; bbs: T[] } {
  const distanceToPrice = (block: T) => {
    if (!proxScale) return 0;
    const lo = Math.min(block.bottom, block.top);
    const hi = Math.max(block.bottom, block.top);
    if (proxScale.currentPrice >= lo && proxScale.currentPrice <= hi) return 0;
    return Math.min(Math.abs(proxScale.currentPrice - hi), Math.abs(proxScale.currentPrice - lo));
  };

  const isEffectiveMitigated = (block: T) =>
    Boolean(block.mitigated) &&
    !isBlockInPriceZone(block.bottom, block.top, proxScale?.currentPrice, lastCandle);

  const entries = [
    ...obs.map((block, index) => ({ block, isBreaker: false, index })),
    ...bbs.map((block, index) => ({ block, isBreaker: true, index })),
  ].sort((a, b) => {
    const aMit = isEffectiveMitigated(a.block);
    const bMit = isEffectiveMitigated(b.block);
    if (aMit !== bMit) {
      return aMit ? 1 : -1;
    }
    if (a.isBreaker !== b.isBreaker) {
      return a.isBreaker ? 1 : -1;
    }
    if (
      typeof a.block.qualityScore === "number" &&
      typeof b.block.qualityScore === "number" &&
      Math.abs(a.block.qualityScore - b.block.qualityScore) >= 25
    ) {
      return b.block.qualityScore - a.block.qualityScore;
    }
    if (proxScale) {
      const distDiff = distanceToPrice(a.block) - distanceToPrice(b.block);
      if (Math.abs(distDiff) > proxScale.highlightDist * 0.25) return distDiff;
    }
    if (b.block.startTime !== a.block.startTime) {
      return b.block.startTime - a.block.startTime;
    }
    return b.block.endTime - a.block.endTime;
  });

  const kept: typeof entries = [];
  let obCount = 0;
  let bbCount = 0;
  for (const candidate of entries) {
    if (!candidate.isBreaker && obCount >= maxObs) continue;
    if (candidate.isBreaker && bbCount >= maxBbs) continue;
    if (
      pruneFarMitigated &&
      proxScale &&
      isEffectiveMitigated(candidate.block) &&
      computePriceProximity(candidate.block.bottom, candidate.block.top, proxScale) < 0.35
    ) {
      continue;
    }
    if (kept.some((existing) => blocksOverlapVertically(existing.block, candidate.block, atrValue))) {
      continue;
    }
    kept.push(candidate);
    if (candidate.isBreaker) bbCount += 1;
    else obCount += 1;
  }

  return {
    obs: kept
      .filter((item) => !item.isBreaker)
      .sort((a, b) => a.index - b.index)
      .map((item) => item.block),
    bbs: kept
      .filter((item) => item.isBreaker)
      .sort((a, b) => a.index - b.index)
      .map((item) => item.block),
  };
}

const PIVOT_LEVELS_SPEC: Array<{
  key: string;
  name: string;
  color: string;
  getter: (lv: {
    pivot?: number;
    r1?: number;
    s1?: number;
    r2?: number;
    s2?: number;
    r3?: number;
    s3?: number;
    r4?: number;
    s4?: number;
    r5?: number;
    s5?: number;
  }) => number | undefined;
}> = [
    { key: "P", name: "P", color: "#E5A44D", getter: (l) => l.pivot },
    { key: "R1", name: "R1", color: "#60A5FA", getter: (l) => l.r1 },
    { key: "S1", name: "S1", color: "#F87171", getter: (l) => l.s1 },
    { key: "R2", name: "R2", color: "#60A5FA", getter: (l) => l.r2 },
    { key: "S2", name: "S2", color: "#F87171", getter: (l) => l.s2 },
    { key: "R3", name: "R3", color: "#60A5FA", getter: (l) => l.r3 },
    { key: "S3", name: "S3", color: "#F87171", getter: (l) => l.s3 },
    { key: "R4", name: "R4", color: "#60A5FA", getter: (l) => l.r4 },
    { key: "S4", name: "S4", color: "#F87171", getter: (l) => l.s4 },
    { key: "R5", name: "R5", color: "#60A5FA", getter: (l) => l.r5 },
    { key: "S5", name: "S5", color: "#F87171", getter: (l) => l.s5 },
  ];

function formatPivotPrice(val: number, forcedDecimals?: number): string {
  if (typeof forcedDecimals === "number") {
    return val.toFixed(forcedDecimals);
  }
  if (val >= 1000) return val.toFixed(2);
  if (val >= 10) return val.toFixed(3);
  return val.toFixed(5);
}

const PIVOT_CORE_KEYS = new Set(["P", "R1", "S1", "R2", "S2", "R3", "S3"]);
const MAX_HISTORICAL_PIVOT_ZONES = 3;

function medianNumber(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1
    ? sorted[mid]!
    : (sorted[mid - 1]! + sorted[mid]!) / 2;
}

/**
 * Detects historical multi-period Pivot Point confluence zones (where 2+ distinct past
 * days/periods produced core pivot levels within a scale-invariant price tolerance).
 */
export function detectHistoricalPivotZones(
  pivot?: CleanPivotData | null,
  candles?: TradingCandle[],
): HistoricalPivotZone[] {
  if (!pivot?.history || pivot.history.length < 2) return [];

  const historicalPeriods = pivot.history.slice(0, -1);
  const currentPeriod = pivot.history[pivot.history.length - 1];
  if (historicalPeriods.length < 2) return [];

  const points: Array<{
    price: number;
    periodKey: string;
    startTs: number;
    endTs: number;
    key: string;
  }> = [];
  const periodSpans: number[] = [];

  for (const h of historicalPeriods) {
    const startTs = toUnixSeconds(h.startTs);
    const endTs = toUnixSeconds(h.endTs);
    const span = h.levels.r1 - h.levels.s1;
    if (Number.isFinite(span) && span > 0) {
      periodSpans.push(span);
    }
    for (const spec of PIVOT_LEVELS_SPEC) {
      if (!PIVOT_CORE_KEYS.has(spec.key)) continue;
      const val = spec.getter(h.levels);
      if (typeof val === "number" && Number.isFinite(val) && val > 0) {
        points.push({ price: val, periodKey: h.periodKey, startTs, endTs, key: spec.key });
      }
    }
  }

  if (points.length < 2) return [];
  points.sort((a, b) => a.price - b.price);

  const refPrice = medianNumber(points.map((p) => p.price));
  if (!(refPrice > 0)) return [];

  const medianSpan = medianNumber(periodSpans);
  let rawTol = medianSpan > 0 ? medianSpan * 0.11 : 0;
  if (!(rawTol > 0) && candles && candles.length > 0) {
    const barRanges = candles
      .slice(-60)
      .map((c) => c.high - c.low)
      .filter((r) => Number.isFinite(r) && r > 0);
    const medBar = medianNumber(barRanges);
    if (medBar > 0) rawTol = medBar * 6;
  }
  if (!(rawTol > 0)) rawTol = refPrice * 0.0012;

  const tol = Math.max(refPrice * 0.00035, Math.min(refPrice * 0.0035, rawTol));
  const maxClusterSpan = tol * 2.0;

  const clusters: Array<typeof points> = [];
  let cur: typeof points = [points[0]!];
  for (let i = 1; i < points.length; i++) {
    const pt = points[i]!;
    const prev = cur[cur.length - 1]!;
    if (pt.price - prev.price <= tol && pt.price - cur[0]!.price <= maxClusterSpan) {
      cur.push(pt);
    } else {
      clusters.push(cur);
      cur = [pt];
    }
  }
  clusters.push(cur);

  const currentCoreLevels: number[] = [];
  if (currentPeriod) {
    for (const spec of PIVOT_LEVELS_SPEC) {
      if (!PIVOT_CORE_KEYS.has(spec.key)) continue;
      const val = spec.getter(currentPeriod.levels);
      if (typeof val === "number" && Number.isFinite(val)) {
        currentCoreLevels.push(val);
      }
    }
  }

  const zones: HistoricalPivotZone[] = [];
  for (let i = 0; i < clusters.length; i++) {
    const cluster = clusters[i]!;
    const periodKeys = [...new Set(cluster.map((c) => c.periodKey))];
    if (periodKeys.length < 2) continue;

    const rawMin = cluster[0]!.price;
    const rawMax = cluster[cluster.length - 1]!.price;
    const rawSpan = rawMax - rawMin;
    const pad = Math.max(tol * 0.12, rawSpan * 0.08);
    const bottom = rawMin - pad;
    const top = rawMax + pad;
    const center = cluster.reduce((sum, c) => sum + c.price, 0) / cluster.length;
    const startTs = Math.min(...cluster.map((c) => c.startTs));
    const endTs = Math.max(...cluster.map((c) => c.endTs));
    const alignsWithCurrent = currentCoreLevels.some(
      (lv) => lv >= bottom - tol * 0.35 && lv <= top + tol * 0.35,
    );
    const glowIntensity = Math.min(
      1,
      0.38 +
      (periodKeys.length - 2) * 0.18 +
      (cluster.length - 2) * 0.07 +
      (alignsWithCurrent ? 0.12 : 0),
    );

    zones.push({
      id: `pp-zone-${i}-${Math.round(center * 100)}`,
      top,
      bottom,
      center,
      startTs,
      endTs,
      hitCount: cluster.length,
      periodCount: periodKeys.length,
      periodKeys,
      levelKeys: [...new Set(cluster.map((c) => c.key))],
      glowIntensity,
      alignsWithCurrent,
    });
  }

  return zones
    .sort((a, b) => {
      const scoreA = a.periodCount * 3 + a.hitCount + (a.alignsWithCurrent ? 1.5 : 0);
      const scoreB = b.periodCount * 3 + b.hitCount + (b.alignsWithCurrent ? 1.5 : 0);
      if (scoreB !== scoreA) return scoreB - scoreA;
      return b.endTs - a.endTs;
    })
    .slice(0, MAX_HISTORICAL_PIVOT_ZONES);
}

/**
 * Builds indicator suite boxes according to indicator.pine:
 * - ProTrade Risk/Reward box: Profit zone (green) & Risk zone (red)
 * - SMC Order Blocks (+OB/-OB) & Breaker Blocks (+BB/-BB) with 50% Mean Threshold
 * - ICT Killzone Sessions: Asia, London, NY AM, NY PM
 */
export function buildCleanBoxes(options: CleanBoxesOptions): TradingBox[] {
  const { suite, indicators, candles } = options;
  const isDark = options.isDark ?? true;
  const boxes: TradingBox[] = [];

  if (Object.values(indicators).every((v) => !v)) {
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

  // 1. Support & Resistance Focal Zones (indicators.sr) — key high-reaction zones ranked by reaction probability
  if (indicators.sr) {
    const refPrice =
      typeof options.currentPrice === "number" && Number.isFinite(options.currentPrice) && options.currentPrice > 0
        ? options.currentPrice
        : lastCandle?.close ?? 0;
    const safeAtr =
      typeof options.atrValue === "number" && Number.isFinite(options.atrValue) && options.atrValue > 0
        ? options.atrValue
        : refPrice > 0
          ? refPrice * 0.0025
          : 1;
    const minBandHalf = Math.max(safeAtr * 0.18, refPrice * 0.0005);
    const maxBandWidth = safeAtr * 1.15;

    const srConfluenceLevels = [...confluenceLevels];
    if (options.pivot) {
      for (const lv of [
        options.pivot.pivot,
        options.pivot.r1,
        options.pivot.s1,
        options.pivot.r2,
        options.pivot.s2,
      ]) {
        if (typeof lv === "number" && Number.isFinite(lv)) srConfluenceLevels.push(lv);
      }
    }
    if (suite?.orderFlow?.vpocs) {
      for (const vpoc of suite.orderFlow.vpocs) {
        if (!vpoc.mitigated && Number.isFinite(vpoc.price)) {
          srConfluenceLevels.push(vpoc.price);
        }
      }
    }

    const ohlcForSr =
      candles && candles.length >= 15
        ? candles.map((c) => ({
          timestamp: toUnixMillis(c.time),
          open: c.open,
          high: c.high,
          low: c.low,
          close: c.close,
          volume: c.volume,
        }))
        : null;

    const srParam = options.indicatorParams?.sr;
    const customSrActive = Boolean(
      srParam &&
        (srParam.swingLength > 0 ||
          srParam.method !== "aio_pattern" ||
          srParam.maxLevels !== 20),
    );
    const srMaxLevels = srParam?.maxLevels ?? 20;
    const srMethod = srParam?.method ?? "aio_pattern";
    const swingLen =
      srParam && srParam.swingLength > 0
        ? srParam.swingLength
        : defaultSwingLength(options.timeframe ?? "h1");
    const srMlModel =
      ohlcForSr && ohlcForSr.length >= 28
        ? fitSrReactionModel(ohlcForSr, {
          atrRef: safeAtr,
          swingLength: swingLen,
          confluenceLevels: srConfluenceLevels,
          confluenceBands: smcConfluenceBands,
        })
        : null;

    const combinedRawLevels = customSrActive && ohlcForSr ? [] : [...(options.srData?.levels ?? [])];
    if (ohlcForSr) {
      if (combinedRawLevels.length === 0) {
        const aioSr = computeSupportResistance(ohlcForSr, {
          swingLength: swingLen,
          decimals: options.decimals ?? 5,
          maxLevels: srMaxLevels,
          method: srMethod,
        });
        combinedRawLevels.push(...aioSr.levels);
      }
      if (!customSrActive || srMethod === "aio_pattern") {
        // Supplement with focal swing-cluster + polarity-flip S/R
        const swingSr = computeSupportResistance(ohlcForSr, {
          swingLength: swingLen,
          decimals: options.decimals ?? 5,
          maxLevels: srMaxLevels,
          method: "swing_cluster",
        });
        combinedRawLevels.push(...swingSr.levels);
      }
    }

    type NormalizedSrZone = {
      kind: "support" | "resistance";
      bottom: number;
      top: number;
      center: number;
      startTime: number;
      touches: number;
      hasAioOrigin: boolean;
      isMajorSwing: boolean;
    };

    const clampFocalBand = (
      kind: "support" | "resistance",
      rawLo: number,
      rawHi: number,
    ): { bottom: number; top: number } => {
      const lo = Math.min(rawLo, rawHi);
      const hi = Math.max(rawLo, rawHi);
      const span = hi - lo;
      if (span < minBandHalf * 2) {
        const mid = (lo + hi) / 2;
        return { bottom: mid - minBandHalf, top: mid + minBandHalf };
      }
      if (span > maxBandWidth) {
        return kind === "resistance"
          ? { bottom: hi - maxBandWidth, top: hi }
          : { bottom: lo, top: lo + maxBandWidth };
      }
      return { bottom: lo, top: hi };
    };

    const rawZones: NormalizedSrZone[] = combinedRawLevels
      .filter((lv) => Number.isFinite(lv.price) && lv.price > 0)
      .map((lv) => {
        const rawHi = typeof lv.zoneHigh === "number" && Number.isFinite(lv.zoneHigh) ? lv.zoneHigh : lv.price + minBandHalf;
        const rawLo = typeof lv.zoneLow === "number" && Number.isFinite(lv.zoneLow) ? lv.zoneLow : lv.price - minBandHalf;
        const { bottom, top } = clampFocalBand(lv.kind, rawLo, rawHi);
        const idx = typeof lv.index === "number" && candles && lv.index >= 0 && lv.index < candles.length
          ? lv.index
          : Math.max(0, (candles?.length ?? 1) - 48);
        const startTime =
          candles && candles[idx]
            ? toUnixSeconds(candles[idx]!.time)
            : currentChartTime - barStepSec * 48;
        return {
          kind: lv.kind,
          bottom,
          top,
          center: (bottom + top) / 2,
          startTime,
          touches: lv.touches ?? 1,
          hasAioOrigin: Boolean(lv.pattern),
          isMajorSwing: Boolean(lv.isMajorSwing),
        };
      });

    const srHighReactionOnly = Boolean(srParam?.highReactionOnly);
    const srShowSupport = srParam?.showSupport !== false;
    const srShowResistance = srParam?.showResistance !== false;
    const srShowLabels = srParam?.showLabels !== false;

    const MAX_FOCAL_SR_PER_SIDE = customSrActive
      ? Math.max(1, Math.min(8, Math.round(srMaxLevels / 5)))
      : 4;

    const mergeAndRankSrSide = (kind: "support" | "resistance") => {
      const dir = kind === "support" ? "bull" : "bear";
      const reachable = rawZones.filter(
        (z) => z.kind === kind && isZoneReachable(z.bottom, z.top, corridor, dir),
      );
      // Merge overlapping / flush detections on same side without inflating fake touches
      reachable.sort((a, b) => a.center - b.center);
      const merged: NormalizedSrZone[] = [];
      for (const z of reachable) {
        const existing = merged.find(
          (ex) =>
            Math.abs(ex.center - z.center) <= safeAtr * 0.75 ||
            (z.bottom <= ex.top + safeAtr * 0.15 && z.top >= ex.bottom - safeAtr * 0.15),
        );
        if (existing) {
          const hadAio = existing.hasAioOrigin;
          const hadMajor = existing.isMajorSwing;
          existing.touches = Math.max(existing.touches, z.touches);
          existing.hasAioOrigin = existing.hasAioOrigin || z.hasAioOrigin;
          existing.isMajorSwing = existing.isMajorSwing || z.isMajorSwing;
          existing.startTime = Math.min(existing.startTime, z.startTime);
          if ((z.hasAioOrigin && !hadAio) || (z.isMajorSwing && !hadMajor)) {
            existing.bottom = z.bottom;
            existing.top = z.top;
            existing.center = z.center;
          }
        } else {
          merged.push({ ...z });
        }
      }

      const scored = merged
        .map((z) => {
          const metrics = ohlcForSr
            ? evaluateSrZoneReactions(ohlcForSr, z.bottom, z.top, kind, safeAtr)
            : null;
          const startTime =
            metrics &&
              candles &&
              metrics.firstReactionIndex >= 0 &&
              metrics.firstReactionIndex < candles.length
              ? Math.min(z.startTime, toUnixSeconds(candles[metrics.firstReactionIndex]!.time))
              : z.startTime;
          const zone = { ...z, startTime };
          const grade = scoreSrZoneReaction(
            {
              bottom: zone.bottom,
              top: zone.top,
              touches: zone.touches,
              hasAioOrigin: zone.hasAioOrigin,
              isMajorSwing: zone.isMajorSwing,
              ...(metrics
                ? {
                  reactionCount: metrics.reactionCount,
                  isFlip: metrics.isFlip,
                  hasStrongWick: metrics.hasStrongWick,
                  maxWickRatio: metrics.maxWickRatio,
                  departureAtr: metrics.departureAtr,
                  sliceThroughCount: metrics.sliceThroughCount,
                  chopped: metrics.chopped,
                }
                : {}),
            },
            {
              corridor,
              confluenceLevels: srConfluenceLevels,
              confluenceBands: smcConfluenceBands,
              srMlModel,
            },
          );
          const priceInside =
            refPrice > 0 && refPrice >= zone.bottom && refPrice <= zone.top;
          return { zone, grade, priceInside };
        })
        .filter(({ grade }) => grade.shouldRender && (!srHighReactionOnly || grade.isHighReaction))
        .sort((a, b) => {
          if (b.grade.score !== a.grade.score) return b.grade.score - a.grade.score;
          const distA = refPrice > 0 ? Math.abs(a.zone.center - refPrice) : 0;
          const distB = refPrice > 0 ? Math.abs(b.zone.center - refPrice) : 0;
          return distA - distB;
        });

      // Spatial Non-Maximum Suppression: ensure well-spaced focal zones and suppress weak B-tier clutter
      const minEdgeGap = safeAtr * 0.65;
      const minCenterGap = safeAtr * 1.1;
      const selected: typeof scored = [];
      let highReactionCount = 0;

      for (const candidate of scored) {
        if (selected.length >= MAX_FOCAL_SR_PER_SIDE) break;
        if (
          highReactionCount >= 2 &&
          candidate.grade.tier === "B" &&
          candidate.grade.score < 60 &&
          !candidate.priceInside
        ) {
          continue;
        }
        const tooClose = selected.some((kept) => {
          const centerDist = Math.abs(kept.zone.center - candidate.zone.center);
          const edgeGap =
            Math.max(kept.zone.bottom, candidate.zone.bottom) -
            Math.min(kept.zone.top, candidate.zone.top);
          return centerDist < minCenterGap || edgeGap < minEdgeGap;
        });
        if (tooClose) continue;
        selected.push(candidate);
        if (candidate.grade.isHighReaction) highReactionCount += 1;
      }

      return selected;
    };

    const supports = srShowSupport ? mergeAndRankSrSide("support") : [];
    const resistances = srShowResistance ? mergeAndRankSrSide("resistance") : [];
    const srEndTime = currentChartTime + barStepSec * 10;

    supports.forEach(({ zone: z, grade, priceInside }, idx) => {
      const textMeta = formatZoneQualityLabels({
        title: "",
        shortTag: "",
        grade,
        isEn,
        priceInside,
        omitTitle: true,
        asProbabilityPercent: true,
      });
      boxes.push({
        id: `sr-sup-${idx}`,
        top: z.top,
        bottom: z.bottom,
        startTime: z.startTime,
        endTime: srEndTime,
        color: isDark
          ? grade.isInstitutional
            ? "rgba(20, 184, 166, 0.105)"
            : grade.isHighReaction
              ? "rgba(20, 184, 166, 0.07)"
              : "rgba(20, 184, 166, 0.032)"
          : grade.isInstitutional
            ? "rgba(13, 148, 136, 0.18)"
            : grade.isHighReaction
              ? "rgba(13, 148, 136, 0.13)"
              : "rgba(13, 148, 136, 0.065)",
        borderColor: isDark
          ? grade.isInstitutional
            ? "rgba(45, 212, 191, 0.85)"
            : grade.isHighReaction
              ? "rgba(45, 212, 191, 0.62)"
              : "rgba(45, 212, 191, 0.30)"
          : grade.isInstitutional
            ? "rgba(15, 118, 110, 0.88)"
            : grade.isHighReaction
              ? "rgba(15, 118, 110, 0.68)"
              : "rgba(15, 118, 110, 0.38)",
        borderStyle: grade.isHighReaction ? "solid" : "dashed",
        borderWidth: grade.isInstitutional ? 1.6 : grade.isHighReaction ? 1.3 : 1,
        ...(srShowLabels
          ? {
              label: textMeta.label,
              compactLabel: textMeta.compactLabel,
            }
          : {}),
        hoverLabel: textMeta.hoverLabel,
        labelColor: isDark ? "#5EEAD4" : "#0F766E",
        ...(isDark ? {} : { labelBgColor: "rgba(255, 255, 255, 0.86)" }),
        labelAlign: "bottom-left",
        midline: false,
        glassStyle: true,
        kind: "custom",
        direction: "bull",
        proximity: grade.visualProximity,
        ...(grade.isInstitutional
          ? { glowIntensity: 0.85 }
          : grade.isHighReaction
            ? { glowIntensity: 0.62 }
            : {}),
      });
    });

    resistances.forEach(({ zone: z, grade, priceInside }, idx) => {
      const textMeta = formatZoneQualityLabels({
        title: "",
        shortTag: "",
        grade,
        isEn,
        priceInside,
        omitTitle: true,
        asProbabilityPercent: true,
      });
      boxes.push({
        id: `sr-res-${idx}`,
        top: z.top,
        bottom: z.bottom,
        startTime: z.startTime,
        endTime: srEndTime,
        color: isDark
          ? grade.isInstitutional
            ? "rgba(244, 63, 94, 0.105)"
            : grade.isHighReaction
              ? "rgba(244, 63, 94, 0.07)"
              : "rgba(244, 63, 94, 0.032)"
          : grade.isInstitutional
            ? "rgba(225, 29, 72, 0.18)"
            : grade.isHighReaction
              ? "rgba(225, 29, 72, 0.13)"
              : "rgba(225, 29, 72, 0.065)",
        borderColor: isDark
          ? grade.isInstitutional
            ? "rgba(251, 113, 133, 0.85)"
            : grade.isHighReaction
              ? "rgba(251, 113, 133, 0.62)"
              : "rgba(251, 113, 133, 0.30)"
          : grade.isInstitutional
            ? "rgba(190, 18, 60, 0.88)"
            : grade.isHighReaction
              ? "rgba(190, 18, 60, 0.68)"
              : "rgba(190, 18, 60, 0.38)",
        borderStyle: grade.isHighReaction ? "solid" : "dashed",
        borderWidth: grade.isInstitutional ? 1.6 : grade.isHighReaction ? 1.3 : 1,
        ...(srShowLabels
          ? {
              label: textMeta.label,
              compactLabel: textMeta.compactLabel,
            }
          : {}),
        hoverLabel: textMeta.hoverLabel,
        labelColor: isDark ? "#FDA4AF" : "#9F1239",
        ...(isDark ? {} : { labelBgColor: "rgba(255, 255, 255, 0.86)" }),
        labelAlign: "top-left",
        midline: false,
        glassStyle: true,
        kind: "custom",
        direction: "bear",
        proximity: grade.visualProximity,
        ...(grade.isInstitutional
          ? { glowIntensity: 0.85 }
          : grade.isHighReaction
            ? { glowIntensity: 0.62 }
            : {}),
      });
    });
  }

  // 2. SMC Order Blocks (+OB/-OB) & Breaker Blocks (+BB/-BB) — unlimited reachable zones ranked by reaction probability
  if (indicators.ob && suite?.smc) {
    const resolveSmcEndTime = (block: SmcTaggedBlock) => {
      if (barStepSec > 0 && block.endTime >= currentChartTime - barStepSec) {
        return currentChartTime + barStepSec * 12;
      }
      return block.endTime;
    };

    const validPosPrices = (options.activePositionPrices ?? []).filter(
      (p) => typeof p === "number" && Number.isFinite(p) && p > 0,
    );
    const posTol =
      typeof options.atrValue === "number" && Number.isFinite(options.atrValue) && options.atrValue > 0
        ? options.atrValue * 0.5
        : 0;
    const fvgBands = (options.smcData?.fvg ?? [])
      .filter((f) => !f.mitigated && f.qualified)
      .map((f) => ({ bottom: f.bottom, top: f.top }));
    const srBands = (options.srData?.levels ?? [])
      .filter((lv) => Number.isFinite(lv.price))
      .map((lv) => ({
        bottom: lv.zoneLow ?? lv.price,
        top: lv.zoneHigh ?? lv.price,
      }));
    const smcScoringCtx = {
      corridor,
      confluenceLevels,
      confluenceBands: [...fvgBands, ...srBands],
    };

    const filterReachableQualifiedSmc = <T extends SmcTaggedBlock>(
      items: T[],
      dir: "bull" | "bear",
      kind: "ob" | "breaker",
    ) =>
      items.filter((b) => {
        if (b.mitigated && !isBlockInPriceZone(b.bottom, b.top, options.currentPrice, lastCandle)) {
          return false;
        }
        if (!isZoneReachable(b.bottom, b.top, corridor, dir)) return false;
        const grade = scoreSmcZoneReaction(
          {
            bottom: b.bottom,
            top: b.top,
            mitigated: b.mitigated,
            isBreaker: b.isBreaker,
            displacement: b.displacement,
            hasFvg: b.hasFvg,
            kind,
          },
          smcScoringCtx,
        );
        return grade.shouldRender;
      });

    const bullDedup = deduplicateSameSideSmc(
      filterReachableQualifiedSmc(suite.smc.bullObs, "bull", "ob"),
      filterReachableQualifiedSmc(suite.smc.bullBbs, "bull", "breaker"),
      proxScale,
      lastCandle,
      Infinity,
      Infinity,
      options.atrValue,
      true,
    );
    const bearDedup = deduplicateSameSideSmc(
      filterReachableQualifiedSmc(suite.smc.bearObs, "bear", "ob"),
      filterReachableQualifiedSmc(suite.smc.bearBbs, "bear", "breaker"),
      proxScale,
      lastCandle,
      Infinity,
      Infinity,
      options.atrValue,
      true,
    );
    const bullObs = bullDedup.obs;
    const bullBbs = bullDedup.bbs;
    const bearObs = bearDedup.obs;
    const bearBbs = bearDedup.bbs;
    const isDimmedSmc = (block: SmcTaggedBlock) =>
      Boolean(block.mitigated) &&
      !isBlockInPriceZone(block.bottom, block.top, options.currentPrice, lastCandle);

    const resolveSmcZoneMeta = (block: SmcTaggedBlock, kind: "ob" | "breaker") => {
      const priceInZone = isBlockInPriceZone(
        block.bottom,
        block.top,
        options.currentPrice,
        lastCandle,
      );
      const midlineVisibility = "always" as const;
      const grade = scoreSmcZoneReaction(
        {
          bottom: block.bottom,
          top: block.top,
          mitigated: block.mitigated,
          isBreaker: block.isBreaker,
          displacement: block.displacement,
          hasFvg: block.hasFvg,
          kind,
        },
        smcScoringCtx,
      );
      let proximity = grade.visualProximity;
      if (validPosPrices.length > 0 && !priceInZone) {
        const lo = Math.min(block.bottom, block.top) - posTol;
        const hi = Math.max(block.bottom, block.top) + posTol;
        const nearActivePos = validPosPrices.some((p) => p >= lo && p <= hi);
        if (!nearActivePos) {
          proximity = Number((proximity * 0.65).toFixed(3));
        }
      }
      return { midlineVisibility, proximity, grade, priceInZone };
    };

    const obParam = options.indicatorParams?.ob;
    const showSmcOb = obParam?.showOb !== false;
    const showSmcBreaker = obParam?.showBreaker !== false;
    const showSmcFvg = obParam?.showFvg !== false;
    const showSmcMidline = obParam?.showMidline !== false;

    // Bullish OB (+OB Demand / Cầu)
    (showSmcOb ? bullObs : []).forEach((ob, idx) => {
      const isMit = isDimmedSmc(ob);
      const { midlineVisibility, proximity, grade, priceInZone } = resolveSmcZoneMeta(ob, "ob");
      const midPrice = (ob.top + ob.bottom) / 2;
      const textMeta = formatZoneQualityLabels({
        title: isEn ? "+OB (Demand)" : "+OB (Cầu)",
        shortTag: "+OB",
        grade,
        isEn,
        priceInside: priceInZone,
        midlineSummary: `50% MT ${formatPivotPrice(midPrice, options.decimals)}`,
      });
      boxes.push({
        id: `smc-bull-ob-${idx}`,
        top: ob.top,
        bottom: ob.bottom,
        startTime: ob.startTime,
        endTime: resolveSmcEndTime(ob),
        color: isDark
          ? isMit
            ? "rgba(16, 185, 129, 0.03)"
            : grade.isInstitutional
              ? "rgba(16, 185, 129, 0.10)"
              : grade.isHighReaction
                ? "rgba(16, 185, 129, 0.075)"
                : "rgba(16, 185, 129, 0.045)"
          : isMit
            ? "rgba(13, 148, 136, 0.08)"
            : grade.isInstitutional
              ? "rgba(13, 148, 136, 0.25)"
              : grade.isHighReaction
                ? "rgba(13, 148, 136, 0.20)"
                : "rgba(13, 148, 136, 0.12)",
        borderColor: isDark
          ? isMit
            ? "rgba(52, 211, 153, 0.32)"
            : grade.isInstitutional
              ? "rgba(52, 211, 153, 0.88)"
              : grade.isHighReaction
                ? "rgba(52, 211, 153, 0.72)"
                : "rgba(52, 211, 153, 0.46)"
          : isMit
            ? "rgba(15, 118, 110, 0.42)"
            : grade.isInstitutional
              ? "rgba(15, 118, 110, 0.94)"
              : grade.isHighReaction
                ? "rgba(15, 118, 110, 0.82)"
                : "rgba(15, 118, 110, 0.58)",
        ...(isMit ? { borderStyle: "dotted" as const } : {}),
        borderWidth: isMit ? 1 : grade.isInstitutional ? 1.6 : grade.isHighReaction ? 1.35 : 1.1,
        label: textMeta.label,
        compactLabel: textMeta.compactLabel,
        hoverLabel: textMeta.hoverLabel,
        labelColor: isDark ? "#6EE7B7" : "#065F46",
        ...(isDark ? {} : { labelBgColor: "rgba(255, 255, 255, 0.82)" }),
        labelAlign: "bottom-left",
        midline: showSmcMidline,
        midlineVisibility,
        midlineLabel: "50% MT",
        midlineColor: isDark
          ? isMit
            ? "rgba(110, 231, 183, 0.35)"
            : "rgba(110, 231, 183, 0.65)"
          : isMit
            ? "rgba(15, 118, 110, 0.30)"
            : "rgba(15, 118, 110, 0.58)",
        extendRight: false,
        glassStyle: true,
        kind: "ob",
        direction: "bull",
        proximity,
        ...(grade.isInstitutional
          ? { glowIntensity: 0.85 }
          : grade.isHighReaction
            ? { glowIntensity: 0.65 }
            : {}),
      });
    });

    // Bearish OB (-OB Supply / Cung)
    (showSmcOb ? bearObs : []).forEach((ob, idx) => {
      const isMit = isDimmedSmc(ob);
      const { midlineVisibility, proximity, grade, priceInZone } = resolveSmcZoneMeta(ob, "ob");
      const midPrice = (ob.top + ob.bottom) / 2;
      const textMeta = formatZoneQualityLabels({
        title: isEn ? "-OB (Supply)" : "-OB (Cung)",
        shortTag: "-OB",
        grade,
        isEn,
        priceInside: priceInZone,
        midlineSummary: `50% MT ${formatPivotPrice(midPrice, options.decimals)}`,
      });
      boxes.push({
        id: `smc-bear-ob-${idx}`,
        top: ob.top,
        bottom: ob.bottom,
        startTime: ob.startTime,
        endTime: resolveSmcEndTime(ob),
        color: isDark
          ? isMit
            ? "rgba(244, 63, 94, 0.03)"
            : grade.isInstitutional
              ? "rgba(244, 63, 94, 0.10)"
              : grade.isHighReaction
                ? "rgba(244, 63, 94, 0.075)"
                : "rgba(244, 63, 94, 0.045)"
          : isMit
            ? "rgba(225, 29, 72, 0.08)"
            : grade.isInstitutional
              ? "rgba(225, 29, 72, 0.25)"
              : grade.isHighReaction
                ? "rgba(225, 29, 72, 0.20)"
                : "rgba(225, 29, 72, 0.12)",
        borderColor: isDark
          ? isMit
            ? "rgba(251, 113, 133, 0.32)"
            : grade.isInstitutional
              ? "rgba(251, 113, 133, 0.88)"
              : grade.isHighReaction
                ? "rgba(251, 113, 133, 0.72)"
                : "rgba(251, 113, 133, 0.46)"
          : isMit
            ? "rgba(190, 18, 60, 0.42)"
            : grade.isInstitutional
              ? "rgba(190, 18, 60, 0.94)"
              : grade.isHighReaction
                ? "rgba(190, 18, 60, 0.82)"
                : "rgba(190, 18, 60, 0.58)",
        ...(isMit ? { borderStyle: "dotted" as const } : {}),
        borderWidth: isMit ? 1 : grade.isInstitutional ? 1.6 : grade.isHighReaction ? 1.35 : 1.1,
        label: textMeta.label,
        compactLabel: textMeta.compactLabel,
        hoverLabel: textMeta.hoverLabel,
        labelColor: isDark ? "#FDA4AF" : "#881337",
        ...(isDark ? {} : { labelBgColor: "rgba(255, 255, 255, 0.82)" }),
        labelAlign: "top-left",
        midline: showSmcMidline,
        midlineVisibility,
        midlineLabel: "50% MT",
        midlineColor: isDark
          ? isMit
            ? "rgba(253, 164, 175, 0.35)"
            : "rgba(253, 164, 175, 0.65)"
          : isMit
            ? "rgba(190, 18, 60, 0.30)"
            : "rgba(190, 18, 60, 0.58)",
        extendRight: false,
        glassStyle: true,
        kind: "ob",
        direction: "bear",
        proximity,
        ...(grade.isInstitutional
          ? { glowIntensity: 0.85 }
          : grade.isHighReaction
            ? { glowIntensity: 0.65 }
            : {}),
      });
    });

    // Bullish Breakers (+BB Support / Đỡ)
    (showSmcBreaker ? bullBbs : []).forEach((bb, idx) => {
      const isMit = isDimmedSmc(bb);
      const { midlineVisibility, proximity, grade, priceInZone } = resolveSmcZoneMeta(bb, "breaker");
      const midPrice = (bb.top + bb.bottom) / 2;
      const textMeta = formatZoneQualityLabels({
        title: isEn ? "+BB (Support)" : "+BB (Đỡ)",
        shortTag: "+BB",
        grade,
        isEn,
        priceInside: priceInZone,
        midlineSummary: `50% MT ${formatPivotPrice(midPrice, options.decimals)}`,
      });
      boxes.push({
        id: `smc-bull-bb-${idx}`,
        top: bb.top,
        bottom: bb.bottom,
        startTime: bb.startTime,
        endTime: resolveSmcEndTime(bb),
        color: isDark
          ? isMit
            ? "rgba(56, 189, 248, 0.03)"
            : grade.isHighReaction
              ? "rgba(56, 189, 248, 0.08)"
              : "rgba(56, 189, 248, 0.045)"
          : isMit
            ? "rgba(59, 130, 246, 0.07)"
            : "rgba(59, 130, 246, 0.16)",
        borderColor: isDark
          ? isMit
            ? "rgba(56, 189, 248, 0.32)"
            : grade.isHighReaction
              ? "rgba(56, 189, 248, 0.78)"
              : "rgba(56, 189, 248, 0.52)"
          : isMit
            ? "rgba(37, 99, 235, 0.38)"
            : "rgba(37, 99, 235, 0.78)",
        borderStyle: "dashed",
        borderWidth: isMit ? 1 : grade.isInstitutional ? 1.55 : grade.isHighReaction ? 1.35 : 1.15,
        label: textMeta.label,
        compactLabel: textMeta.compactLabel,
        hoverLabel: textMeta.hoverLabel,
        labelColor: isDark ? "#7DD3FC" : "#1E40AF",
        ...(isDark ? {} : { labelBgColor: "rgba(255, 255, 255, 0.84)" }),
        labelAlign: "top-left",
        midline: showSmcMidline,
        midlineVisibility,
        midlineLabel: "50% MT",
        midlineColor: isDark
          ? isMit
            ? "rgba(125, 211, 252, 0.35)"
            : "rgba(125, 211, 252, 0.65)"
          : isMit
            ? "rgba(37, 99, 235, 0.28)"
            : "rgba(37, 99, 235, 0.52)",
        extendRight: false,
        glassStyle: true,
        kind: "breaker",
        direction: "bull",
        proximity,
        ...(grade.isHighReaction ? { glowIntensity: grade.isInstitutional ? 0.8 : 0.6 } : {}),
      });
    });

    // Bearish Breakers (-BB Resist / Cản)
    (showSmcBreaker ? bearBbs : []).forEach((bb, idx) => {
      const isMit = isDimmedSmc(bb);
      const { midlineVisibility, proximity, grade, priceInZone } = resolveSmcZoneMeta(bb, "breaker");
      const midPrice = (bb.top + bb.bottom) / 2;
      const textMeta = formatZoneQualityLabels({
        title: isEn ? "-BB (Resist)" : "-BB (Cản)",
        shortTag: "-BB",
        grade,
        isEn,
        priceInside: priceInZone,
        midlineSummary: `50% MT ${formatPivotPrice(midPrice, options.decimals)}`,
      });
      boxes.push({
        id: `smc-bear-bb-${idx}`,
        top: bb.top,
        bottom: bb.bottom,
        startTime: bb.startTime,
        endTime: resolveSmcEndTime(bb),
        color: isDark
          ? isMit
            ? "rgba(245, 158, 11, 0.03)"
            : grade.isHighReaction
              ? "rgba(245, 158, 11, 0.08)"
              : "rgba(245, 158, 11, 0.045)"
          : isMit
            ? "rgba(217, 119, 6, 0.08)"
            : "rgba(217, 119, 6, 0.18)",
        borderColor: isDark
          ? isMit
            ? "rgba(251, 191, 36, 0.32)"
            : grade.isHighReaction
              ? "rgba(251, 191, 36, 0.78)"
              : "rgba(251, 191, 36, 0.52)"
          : isMit
            ? "rgba(217, 119, 6, 0.42)"
            : "rgba(217, 119, 6, 0.82)",
        borderStyle: "dashed",
        borderWidth: isMit ? 1 : grade.isInstitutional ? 1.55 : grade.isHighReaction ? 1.35 : 1.15,
        label: textMeta.label,
        compactLabel: textMeta.compactLabel,
        hoverLabel: textMeta.hoverLabel,
        labelColor: isDark ? "#FCD34D" : "#92400E",
        ...(isDark ? {} : { labelBgColor: "rgba(255, 255, 255, 0.84)" }),
        labelAlign: "bottom-left",
        midline: showSmcMidline,
        midlineVisibility,
        midlineLabel: "50% MT",
        midlineColor: isDark
          ? isMit
            ? "rgba(252, 211, 77, 0.35)"
            : "rgba(252, 211, 77, 0.65)"
          : isMit
            ? "rgba(217, 119, 6, 0.30)"
            : "rgba(217, 119, 6, 0.55)",
        extendRight: false,
        glassStyle: true,
        kind: "breaker",
        direction: "bear",
        proximity,
        ...(grade.isHighReaction ? { glowIntensity: grade.isInstitutional ? 0.8 : 0.6 } : {}),
      });
    });

    // Qualified Fair Value Gaps (+FVG / -FVG with 50% Consequent Encroachment) — unlimited reachable FVGs
    if (showSmcFvg && options.smcData?.fvg && options.smcData.fvg.length > 0) {
      const smcProBias = resolveSmcProBias(suite, options.currentPrice, options.smcData);
      const existingBullBlocks: SmcTaggedBlock[] = [...bullObs, ...bullBbs];
      const existingBearBlocks: SmcTaggedBlock[] = [...bearObs, ...bearBbs];

      const fvgCandidates = options.smcData.fvg
        .filter(
          (f) =>
            !f.mitigated &&
            f.qualified === true &&
            Number.isFinite(f.top) &&
            Number.isFinite(f.bottom) &&
            f.top > f.bottom &&
            typeof f.timestamp === "number" &&
            Number.isFinite(f.timestamp) &&
            isZoneReachable(f.bottom, f.top, corridor, f.direction),
        )
        .map((f) => ({
          ...f,
          startTime: toUnixSeconds(f.timestamp!),
        }));

      const rankAndDedupeFvg = (
        list: typeof fvgCandidates,
        existingSameSide: SmcTaggedBlock[],
      ) => {
        const scored = list
          .map((f) => ({
            fvg: f,
            grade: scoreSmcZoneReaction(
              {
                bottom: f.bottom,
                top: f.top,
                mitigated: f.mitigated,
                qualified: f.qualified,
                kind: "fvg",
              },
              {
                corridor,
                confluenceLevels,
                confluenceBands: [
                  ...srBands,
                  ...existingSameSide.map((b) => ({ bottom: b.bottom, top: b.top })),
                ],
              },
            ),
          }))
          .filter((item) => item.grade.shouldRender)
          .sort((a, b) => {
            if (b.grade.score !== a.grade.score) return b.grade.score - a.grade.score;
            return b.fvg.startTime - a.fvg.startTime;
          });

        const kept: typeof scored = [];
        for (const item of scored) {
          const asBlock: SmcTaggedBlock = {
            top: item.fvg.top,
            bottom: item.fvg.bottom,
            startTime: item.fvg.startTime,
            endTime: item.fvg.startTime,
            mitigated: false,
            isBreaker: false,
          };
          const overlapsExisting = existingSameSide.some((ex) =>
            blocksOverlapVertically(ex, asBlock, options.atrValue),
          );
          if (overlapsExisting) continue;
          const overlapsSelf = kept.some((k) =>
            blocksOverlapVertically(
              {
                top: k.fvg.top,
                bottom: k.fvg.bottom,
                startTime: k.fvg.startTime,
                endTime: k.fvg.startTime,
                mitigated: false,
                isBreaker: false,
              },
              asBlock,
              options.atrValue,
            ),
          );
          if (!overlapsSelf) kept.push(item);
        }
        return kept;
      };

      const bullFvgs = rankAndDedupeFvg(
        fvgCandidates.filter((f) => f.direction === "bull"),
        existingBullBlocks,
      );
      const bearFvgs = rankAndDedupeFvg(
        fvgCandidates.filter((f) => f.direction === "bear"),
        existingBearBlocks,
      );

      for (const [side, items] of [
        ["bull", bullFvgs],
        ["bear", bearFvgs],
      ] as const) {
        const isBull = side === "bull";
        items.forEach(({ fvg: f, grade }, idx) => {
          const priceInZone = isBlockInPriceZone(
            f.bottom,
            f.top,
            options.currentPrice,
            lastCandle,
          );
          const midlineVisibility = "always" as const;
          let proximity = grade.visualProximity;
          if (smcProBias !== "neutral") {
            if (f.direction === smcProBias) {
              proximity = Number(Math.min(1, proximity + 0.08).toFixed(3));
            } else if (!priceInZone) {
              proximity = Number((proximity * 0.72).toFixed(3));
            }
          }

          const midPrice = (f.top + f.bottom) / 2;
          const textMeta = formatZoneQualityLabels({
            title: isBull
              ? isEn ? "+FVG (Imbalance)" : "+FVG (Mất Cân Bằng)"
              : isEn ? "-FVG (Imbalance)" : "-FVG (Mất Cân Bằng)",
            shortTag: isBull ? "+FVG" : "-FVG",
            grade,
            isEn,
            priceInside: priceInZone,
            midlineSummary: `CE 50% ${formatPivotPrice(midPrice, options.decimals)}`,
          });

          boxes.push({
            id: `smc-fvg-${side}-${idx}`,
            top: f.top,
            bottom: f.bottom,
            startTime: f.startTime,
            endTime:
              barStepSec > 0 ? currentChartTime + barStepSec * 12 : f.startTime + 3600,
            color: isDark
              ? isBull
                ? grade.isHighReaction ? "rgba(16, 185, 129, 0.065)" : "rgba(16, 185, 129, 0.035)"
                : grade.isHighReaction ? "rgba(244, 63, 94, 0.065)" : "rgba(244, 63, 94, 0.035)"
              : isBull
                ? "rgba(13, 148, 136, 0.14)"
                : "rgba(225, 29, 72, 0.14)",
            borderColor: isDark
              ? isBull
                ? grade.isHighReaction ? "rgba(52, 211, 153, 0.72)" : "rgba(52, 211, 153, 0.42)"
                : grade.isHighReaction ? "rgba(251, 113, 133, 0.72)" : "rgba(251, 113, 133, 0.42)"
              : isBull
                ? "rgba(15, 118, 110, 0.68)"
                : "rgba(190, 18, 60, 0.68)",
            borderStyle: "dashed",
            borderWidth: grade.isInstitutional ? 1.5 : grade.isHighReaction ? 1.3 : 1,
            label: textMeta.label,
            compactLabel: textMeta.compactLabel,
            hoverLabel: textMeta.hoverLabel,
            labelColor: isDark
              ? isBull
                ? "#6EE7B7"
                : "#FDA4AF"
              : isBull
                ? "#065F46"
                : "#881337",
            ...(isDark ? {} : { labelBgColor: "rgba(255, 255, 255, 0.82)" }),
            labelAlign: isBull ? "bottom-left" : "top-left",
            midline: showSmcMidline,
            midlineVisibility,
            midlineLabel: "CE 50%",
            midlineColor: isDark
              ? isBull
                ? "rgba(110, 231, 183, 0.50)"
                : "rgba(253, 164, 175, 0.50)"
              : isBull
                ? "rgba(15, 118, 110, 0.48)"
                : "rgba(190, 18, 60, 0.48)",
            extendRight: false,
            glassStyle: true,
            kind: "fvg",
            direction: side,
            proximity,
            ...(grade.isHighReaction ? { glowIntensity: grade.isInstitutional ? 0.8 : 0.62 } : {}),
          });
        });
      }
    }
  }

  // 3. ICT Killzones (bounded by highest high / lowest low within each killzone window, max M30; auto-hidden on 24/7 Crypto)
  const kzProfile = options.symbol ? getSymbolProfile(options.symbol, options.dataSource) : null;
  const isCrypto247 = Boolean(
    kzProfile && (kzProfile.assetClass === "crypto" || isPerp247Source(options.dataSource)),
  );
  if (
    indicators.kz &&
    suite?.killzones &&
    isKillzoneVisibleTimeframe(options.timeframe) &&
    !isCrypto247
  ) {
    const kzParam = options.indicatorParams?.kz;
    const allowAsia = kzParam?.showAsia !== false;
    const allowLondon = kzParam?.showLondon !== false;
    const allowNy = kzParam?.showNy !== false;
    const kzMidline = kzParam?.showMidline !== false;
    const kzDisplayMode = kzParam?.displayMode ?? "box";

    for (const kz of suite.killzones) {
      if (kz.name === "Asia" && !allowAsia) continue;
      if (kz.name === "London" && !allowLondon) continue;
      if ((kz.name === "NY AM" || kz.name === "NY PM") && !allowNy) continue;
      let col = isDark ? "rgba(59, 130, 246, 0.035)" : "rgba(59, 130, 246, 0.12)";
      let borderCol = isDark ? "rgba(96, 165, 250, 0.42)" : "rgba(37, 99, 235, 0.55)";
      let txtCol = isDark ? "#93C5FD" : "#1D4ED8";

      if (kz.name === "London") {
        col = isDark ? "rgba(239, 68, 68, 0.035)" : "rgba(239, 68, 68, 0.11)";
        borderCol = isDark ? "rgba(248, 113, 113, 0.42)" : "rgba(220, 38, 38, 0.55)";
        txtCol = isDark ? "#FCA5A5" : "#B91C1C";
      } else if (kz.name === "NY AM") {
        col = isDark ? "rgba(16, 185, 129, 0.035)" : "rgba(16, 185, 129, 0.13)";
        borderCol = isDark ? "rgba(52, 211, 153, 0.42)" : "rgba(5, 150, 105, 0.58)";
        txtCol = isDark ? "#6EE7B7" : "#047857";
      } else if (kz.name === "NY PM") {
        col = isDark ? "rgba(168, 85, 247, 0.035)" : "rgba(147, 51, 234, 0.11)";
        borderCol = isDark ? "rgba(192, 132, 252, 0.42)" : "rgba(126, 34, 206, 0.52)";
        txtCol = isDark ? "#D8B4FE" : "#6D28D9";
      }

      let kzProx: number | undefined;
      if (proxScale) {
        const priceProx = computePriceProximity(kz.low, kz.high, proxScale);
        const isRecent = currentChartTime - kz.endTime <= 86400;
        kzProx = isRecent ? Math.max(0.75, priceProx) : Number((priceProx * 0.45).toFixed(3));
      }

      const kzRangeVal =
        Number.isFinite(kz.high) && Number.isFinite(kz.low)
          ? Math.max(0, kz.high - kz.low)
          : kz.range;
      const formattedRange = formatKillzoneRange(kzRangeVal, options.symbol, options.decimals);
      const asiaQuantileTag =
        kz.name === "Asia" && kz.asiaQuantile === "expanded"
          ? "Q75+"
          : kz.name === "Asia" && kz.asiaQuantile === "compressed"
            ? "Q25-"
            : null;
      const baseLabel = formattedRange ? `${kz.name} · ${formattedRange.full}` : kz.name;
      const fullLabel = asiaQuantileTag ? `${baseLabel} · ${asiaQuantileTag}` : baseLabel;
      const quantileHover =
        asiaQuantileTag === "Q75+"
          ? isEn
            ? `${fullLabel} (Expanded Asia — trend continuation edge)`
            : `${fullLabel} (Á mở rộng — ưu thế tiếp diễn)`
          : asiaQuantileTag === "Q25-"
            ? isEn
              ? `${fullLabel} (Compressed Asia — beware fakeouts)`
              : `${fullLabel} (Á nén — cảnh báo nhiễu breakout)`
            : undefined;

      boxes.push({
        id: `kz-${kz.name}-${kz.startTime}`,
        top: kz.high,
        bottom: kz.low,
        startTime: kz.startTime,
        endTime: kz.endTime,
        color: col,
        borderColor: borderCol,
        borderWidth: 1.25,
        label: fullLabel,
        ...(quantileHover ? { hoverLabel: quantileHover } : {}),
        labelColor: txtCol,
        ...(isDark ? {} : { labelBgColor: "rgba(255, 255, 255, 0.84)" }),
        labelAlign: "top-center",
        midline: kzMidline,
        midlineLabel: "50%",
        midlineColor: txtCol,
        glassStyle: true,
        displayMode: kzDisplayMode,
        kind: "session",
        subKind: "killzone",
        sessionTag: kz.name,
        ...(formattedRange
          ? { rangeText: formattedRange.full, compactRangeText: formattedRange.compact }
          : {}),
        ...(kzProx !== undefined ? { proximity: kzProx } : {}),
      });
    }
  }

  // 4. Market Weekend & Holiday Break Overlays
  if (indicators.breaks && options.symbol && candles && candles.length > 0) {
    const profile = getSymbolProfile(options.symbol, options.dataSource);
    const isAlwaysOpen =
      Boolean(profile.isContinuous247) ||
      profile.assetClass === "crypto" ||
      isPerp247Source(options.dataSource);
    const isMacro = isMacroTimeframe(options.timeframe);
    const isDaily = isDailyTimeframe(options.timeframe);

    if (!isAlwaysOpen && !isMacro) {
      const firstCandle = candles[0];
      const lastCandle = candles[candles.length - 1];
      if (firstCandle && lastCandle) {
        let minPrice = Infinity;
        let maxPrice = -Infinity;
        for (const c of candles) {
          if (c.high > maxPrice) maxPrice = c.high;
          if (c.low < minPrice) minPrice = c.low;
        }

        const refNowMs = options.nowMs ?? Date.now();
        const nowSec = Math.floor(refNowMs / 1000);
        const effectiveEndSec = Math.max(lastCandle.time, nowSec);

        const breaksParam = options.indicatorParams?.breaks;
        const breaksShowLabels = breaksParam?.showLabels !== false;
        const breaksShowHist = breaksParam?.showHistoricalGaps !== false;
        const breaksShowLive = breaksParam?.showLiveHalt !== false;

        // A. Historical Weekend / Holiday Breaks between adjacent candles
        if (breaksShowHist) {
        for (let i = 0; i < candles.length - 1; i++) {
          const cPrev = candles[i]!;
          const cNext = candles[i + 1]!;
          // Minimum gap of at least 12 hours required across genuine market session breaks
          const deltaSec = cNext.time - cPrev.time;
          if (deltaSec < 12 * 3600) continue;

          // Midpoint sampling between consecutive candles
          const midSec = Math.floor((cPrev.time + cNext.time) / 2);
          const closedStatus = isSymbolMarketClosed(options.symbol, midSec * 1000, options.dataSource);

          if (
            closedStatus.status === "weekend_closed" ||
            closedStatus.status === "holiday_closed"
          ) {
            const isHoliday = closedStatus.status === "holiday_closed";
            const tag = isHoliday ? "Holiday Break" : "Weekend Break";
            const deltaPrice = cNext.open - cPrev.close;
            const gap = formatWeekendGap(deltaPrice, options.symbol, options.locale);

            const label =
              options.locale === "en"
                ? isHoliday
                  ? "Holiday Break"
                  : gap.gapDirection !== "flat" && !isDaily
                    ? `New Week · ${gap.gapText}`
                    : "New Week"
                : isHoliday
                  ? "Nghỉ Lễ Sàn"
                  : gap.gapDirection !== "flat" && !isDaily
                    ? `Tuần Mới · ${gap.gapText}`
                    : "Tuần Mới";

            boxes.push({
              id: `market-break-${options.symbol}-${cPrev.time}`,
              startBarIndex: i,
              endBarIndex: i + 1,
              startTime: cPrev.time,
              endTime: cNext.time,
              top: maxPrice > minPrice ? maxPrice * 1.05 : 1000000,
              bottom: maxPrice > minPrice ? Math.max(0.0001, minPrice * 0.95) : 0.0001,
              color: isHoliday ? "rgba(168, 85, 247, 0.04)" : "rgba(148, 163, 184, 0.03)",
              borderColor: isHoliday ? "rgba(168, 85, 247, 0.35)" : "rgba(148, 163, 184, 0.28)",
              borderWidth: 1,
              dashed: true,
              kind: "session",
              subKind: isHoliday ? "holiday_separator" : "weekend_separator",
              isSeparator: true,
              sessionTag: tag,
              gapPips: gap.gapPips,
              gapDirection: gap.gapDirection,
              gapText: isDaily ? undefined : gap.gapText,
              ...(breaksShowLabels ? { label } : {}),
              labelColor: isHoliday
                ? (isDark ? "#C084FC" : "#7E22CE")
                : (isDark ? "#94A3B8" : "#475569"),
              ...(isDark ? {} : { labelBgColor: "rgba(255, 255, 255, 0.88)" }),
              labelAlign: "top-center",
              locale: options.locale ?? "vi",
            });
          }
        }
        }

        // B. Live Active Market Closure (if closed right now AND feed isn't visibly printing live candles)
        const marketStatus = getSymbolMarketStatus(
          options.symbol,
          refNowMs,
          options.locale ?? "vi",
          options.dataSource,
        );
        const tfStepSec =
          TIMEFRAME_SECONDS[normalizeTimeframe(options.timeframe || "m15")] ??
          (candles.length >= 2
            ? Math.max(60, candles[candles.length - 1]!.time - candles[candles.length - 2]!.time)
            : 900);
        const isHolidayFeedVisiblyLive =
          marketStatus.status === "holiday_closed" &&
          tfStepSec <= 3600 &&
          nowSec - lastCandle.time < Math.max(tfStepSec * 2, 600);
        if (breaksShowLive && marketStatus.isClosed && !isHolidayFeedVisiblyLive) {
          const isHoliday = marketStatus.status === "holiday_closed";
          const isDailyHalt = marketStatus.status === "daily_break";
          const tag = isHoliday ? "Holiday Break" : isDailyHalt ? "Daily Break" : "Weekend Break";
          const label =
            options.locale === "en"
              ? isHoliday
                ? "Market Closed (Holiday Halt)"
                : isDailyHalt
                  ? "Market Closed (Daily Maintenance)"
                  : "Market Closed (Weekend Break)"
              : isHoliday
                ? "Thị Trường Đóng Cửa (Nghỉ Lễ Sàn)"
                : isDailyHalt
                  ? "Thị Trường Đóng Cửa (Bảo Trì Giữa Ngày)"
                  : "Thị Trường Đóng Cửa (Nghỉ Cuối Tuần)";

          const isEn = options.locale === "en";
          const reopenPrefix = isEn ? "Reopens" : "Mở lại";
          const fallbackReopen = isEn ? "05:00 Monday (UTC+7)" : "05:00 Thứ Hai (VN · UTC+7)";
          const timeTarget = marketStatus.countdown?.timeVN ?? fallbackReopen;
          const reopenTimeStr = `${reopenPrefix}: ${timeTarget}`;
          boxes.push({
            id: `market-break-live-${lastCandle.time}`,
            startTime: lastCandle.time,
            endTime: effectiveEndSec + 7200,
            startBarIndex: candles.length - 1,
            extendRight: true,
            isLiveHalt: true,
            top: maxPrice > minPrice ? maxPrice * 1.05 : 1000000,
            bottom: maxPrice > minPrice ? Math.max(0.0001, minPrice * 0.95) : 0.0001,
            color: isHoliday
              ? "rgba(168, 85, 247, 0.08)"
              : isDailyHalt
                ? "rgba(245, 158, 11, 0.08)"
                : "rgba(244, 63, 94, 0.08)",
            borderColor: isHoliday
              ? "rgba(168, 85, 247, 0.6)"
              : isDailyHalt
                ? "rgba(245, 158, 11, 0.6)"
                : "rgba(244, 63, 94, 0.6)",
            borderWidth: 1.5,
            borderStyle: "dashed",
            dashed: true,
            kind: "session",
            subKind: "live_halt",
            sessionTag: tag,
            ...(breaksShowLabels ? { label, reopenTimeStr } : {}),
            labelColor: isHoliday
              ? (isDark ? "#C084FC" : "#7E22CE")
              : isDailyHalt
                ? (isDark ? "#FBBF24" : "#B45309")
                : (isDark ? "#FB7185" : "#BE123C"),
            labelAlign: "top-center",
            reopenTimeStr,
            locale: options.locale ?? "vi",
          });
        }
      }
    }
  }

  return boxes;
}

// 3. Clean markers builder

export type CleanMarkersOptions = {
  suite?: DeskIndicatorSuite;
  indicators: IndicatorVisibility;
  liquiditySweeps?: LiquiditySweepResult | null;
  isDark?: boolean;
};

/**
 * Builds indicator suite markers:
 * - Confirmed Liquidity Sweeps (SWEEP BSL / SWEEP SSL, capped to 3 recent)
 * - Live intra-bar liquidity raid warning (⚡ BSL... / ⚡ SSL...)
 */
export function buildCleanMarkers(options: CleanMarkersOptions): TradingMarker[] {
  const { indicators, liquiditySweeps } = options;
  const isDark = options.isDark ?? true;
  const markers: TradingMarker[] = [];

  if (Object.values(indicators).every((v) => !v)) {
    return [];
  }

  if (indicators.liq && liquiditySweeps) {
    const recentSweeps = liquiditySweeps.recentSweeps.slice(0, 3);
    for (const ev of recentSweeps) {
      if (ev.sweepTime == null) continue;
      const isBsl = ev.side === "buy_side";
      markers.push({
        time: ev.sweepTime,
        position: isBsl ? "aboveBar" : "belowBar",
        color: isDark ? (isBsl ? "#FB7185" : "#34D399") : isBsl ? "#E11D48" : "#059669",
        shape: isBsl ? "arrowDown" : "arrowUp",
        text: isBsl ? "⚡ BSL" : "⚡ SSL",
        price: ev.sweepExtreme ?? ev.level,
        kind: "sweep",
        priority: 80,
      });
    }

    for (const ev of liquiditySweeps.liveSweeps) {
      if (ev.sweepTime == null) continue;
      const isBsl = ev.side === "buy_side";
      markers.push({
        time: ev.sweepTime,
        position: isBsl ? "aboveBar" : "belowBar",
        color: isDark ? "#F59E0B" : "#D97706",
        shape: "circle",
        text: isBsl ? "⚡ BSL..." : "⚡ SSL...",
        price: ev.sweepExtreme ?? ev.level,
        kind: "sweep",
        priority: 95,
      });
    }
  }

  return markers;
}

// 4. Clean lines builder

export type CleanLinesOptions = {
  suite?: DeskIndicatorSuite;
  indicators: IndicatorVisibility;
  candles?: TradingCandle[];
  isDark?: boolean;
  indicatorParams?: IndicatorParams;
};

/**
 * Builds indicator suite continuous and overlay lines:
 * - Trailing Stop Line (active ATR Trailing Stop colored by trend)
 * - Anchored VWAP line (#2962FF) & StdDev Bands
 * - EMA Pack (EMA 21: #ff1100, EMA 34: #00ffbb, EMA 89: #FF0000)
 */
export function buildCleanLines(options: CleanLinesOptions): TradingLine[] {
  const { suite, indicators, candles } = options;
  const isDark = options.isDark ?? true;
  const lines: TradingLine[] = [];

  if (Object.values(indicators).every((v) => !v)) {
    return [];
  }

  // Trailing Stop line removed

  // 2. Anchored VWAP & StdDev Bands
  if (indicators.vwap && suite?.vwap) {
    const vwapParam = options.indicatorParams?.vwap;
    const vwapColor = vwapParam?.color?.trim() || "";
    const showVwapLine = vwapParam?.showVwapLine !== false;
    const showVwapBands = vwapParam?.showBands !== false;
    const showBand2 = Boolean(vwapParam?.showBand2) && showVwapBands;
    const stdevMult1 = vwapParam?.stdevMult ?? 1.5;
    const stdevMult2 = vwapParam?.stdevMult2 ?? 2.5;
    const vwapLineWidth = vwapParam?.lineWidth ?? 2;

    if (showVwapLine && suite.vwap.vwap.length > 0) {
      lines.push({
        key: "vwap",
        color: vwapColor || (isDark ? "#2962FF" : "#1D4ED8"),
        data: suite.vwap.vwap,
        lineWidth: vwapLineWidth,
        lineStyle: 0,
        priceLineVisible: false,
        lastValueVisible: true,
      });
    }
    if (showVwapBands && suite.vwap.upperBand.length > 0) {
      lines.push({
        key: "vwap-upper",
        color: vwapColor ? `${vwapColor}a6` : (isDark ? "rgba(41, 98, 255, 0.65)" : "rgba(37, 99, 235, 0.58)"),
        data: suite.vwap.upperBand,
        lineWidth: 1,
        lineStyle: 2, // Dashed
        priceLineVisible: false,
        lastValueVisible: false,
      });
    }
    if (showVwapBands && suite.vwap.lowerBand.length > 0) {
      lines.push({
        key: "vwap-lower",
        color: vwapColor ? `${vwapColor}a6` : (isDark ? "rgba(41, 98, 255, 0.65)" : "rgba(37, 99, 235, 0.58)"),
        data: suite.vwap.lowerBand,
        lineWidth: 1,
        lineStyle: 2, // Dashed
        priceLineVisible: false,
        lastValueVisible: false,
      });
    }
    if (
      showBand2 &&
      stdevMult1 > 0 &&
      suite.vwap.vwap.length > 0 &&
      suite.vwap.upperBand.length === suite.vwap.vwap.length &&
      suite.vwap.lowerBand.length === suite.vwap.vwap.length
    ) {
      const ratio = stdevMult2 / stdevMult1;
      lines.push({
        key: "vwap-upper-2",
        color: vwapColor ? `${vwapColor}66` : (isDark ? "rgba(41, 98, 255, 0.38)" : "rgba(37, 99, 235, 0.36)"),
        data: suite.vwap.vwap.map((pt, i) => ({
          time: pt.time,
          value: pt.value + (suite.vwap.upperBand[i]!.value - pt.value) * ratio,
        })),
        lineWidth: 1,
        lineStyle: 1, // Dotted
        priceLineVisible: false,
        lastValueVisible: false,
      });
      lines.push({
        key: "vwap-lower-2",
        color: vwapColor ? `${vwapColor}66` : (isDark ? "rgba(41, 98, 255, 0.38)" : "rgba(37, 99, 235, 0.36)"),
        data: suite.vwap.vwap.map((pt, i) => ({
          time: pt.time,
          value: pt.value - (pt.value - suite.vwap.lowerBand[i]!.value) * ratio,
        })),
        lineWidth: 1,
        lineStyle: 1, // Dotted
        priceLineVisible: false,
        lastValueVisible: false,
      });
    }
  }

  // 2. EMA (Xu Hướng Dài Hạn)
  if (indicators.ema && suite?.ema) {
    if (suite.ema.ema89 && suite.ema.ema89.length > 0) {
      const emaParam = options.indicatorParams?.ema;
      const emaPeriod = emaParam?.period ?? 89;
      const emaColor = emaParam?.color?.trim() || "";
      const emaLineWidth = emaParam?.lineWidth;
      const emaLineStyleNum =
        emaParam?.lineStyle === "dashed"
          ? 2
          : emaParam?.lineStyle === "dotted"
            ? 1
            : 0;
      lines.push({
        key: `ema-${emaPeriod}`,
        color: emaColor || (isDark ? "rgba(203, 213, 225, 0.58)" : "#EF4444"),
        data: suite.ema.ema89,
        lineWidth: emaLineWidth && emaLineWidth > 0 ? emaLineWidth : isDark ? 1 : 1.5,
        lineStyle: emaLineStyleNum,
        priceLineVisible: false,
        lastValueVisible: emaParam?.showPriceLine !== false,
      });
    }
  }
  return lines;
}

function resolvePivotColor(spec: { key: string; color: string }, isDark: boolean): string {
  if (isDark) return spec.color;
  if (spec.key === "P") return "#EA580C";
  if (spec.key === "R1") return "#2563EB";
  if (spec.key === "R2") return "#0284C7";
  if (spec.key.startsWith("R")) return "#4F46E5";
  if (spec.key === "S1") return "#DC2626";
  if (spec.key === "S2") return "#E11D48";
  return "#9333EA";
}

export type CleanSegmentsOptions = {
  suite?: DeskIndicatorSuite;
  pivot?: CleanPivotData | null;
  indicators?: IndicatorVisibility;
  candles?: TradingCandle[];
  currentPrice?: number;
  atrValue?: number;
  decimals?: number;
  symbol?: string;
  timeframe?: string;
  structureEvents?: DeskSmcResponse["structure"] | null;
  swings?: DeskSmcResponse["swings"] | null;
  premiumDiscount?: DeskSmcResponse["premiumDiscount"] | null;
  liquidity?: unknown;
  liquiditySweeps?: LiquiditySweepResult | null;
  locale?: "vi" | "en";
  activePositionPrices?: number[];
  isDark?: boolean;
  indicatorParams?: IndicatorParams;
};

function formatSweepSourceTag(source: LiquidityPoolSource): string {
  switch (source) {
    case "eqh":
      return "EQH";
    case "eql":
      return "EQL";
    case "asia_high":
      return "Asia H";
    case "asia_low":
      return "Asia L";
    case "pdh":
      return "PDH";
    case "pdl":
      return "PDL";
    case "swing_high":
      return "High";
    case "swing_low":
      return "Low";
  }
}

export function buildCleanSegments(options?: CleanSegmentsOptions): TradingSegment[] {
  if (!options || !options.indicators) return [];
  const { suite, pivot, indicators, candles } = options;
  const isDark = options.isDark ?? true;
  const segments: TradingSegment[] = [];

  if (Object.values(indicators).every((v) => !v)) {
    return [];
  }

  const proxScale = createProximityScale(options.currentPrice, candles, options.atrValue);
  const segCorridor = computeReachableCorridor(options.currentPrice, candles, options.atrValue);

  // Pivot Points MTF Fibonacci Segments (TradingView-standard P, R1-R3, S1-S3 + dynamic R4-R5/S4-S5)
  if (indicators.pp && pivot) {
    const ppParam = options.indicatorParams?.pp;
    const ppLevels = ppParam?.levels;
    const ppAutoRevealExtended = ppParam?.autoRevealExtended !== false;
    const ppShowHistory = ppParam?.showHistory !== false;
    const ppMaxHistory = ppParam?.maxHistory ?? 60;
    const ppShowDividers = ppParam?.showDividers !== false;
    const ppShowLabels = ppParam?.showLabels !== false;
    const ppShowPrices = ppParam?.showPrices !== false;
    const ppLineStyle = ppParam?.lineStyle ?? "solid";
    const ppLineWidth = ppParam?.lineWidth ?? 1;

    const formatPpLabel = (name: string, priceText: string) => {
      if (ppShowLabels && ppShowPrices) return `${name} ${priceText}`;
      if (ppShowLabels) return name;
      if (ppShowPrices) return priceText;
      return undefined;
    };
    const lastCandle = candles && candles.length > 0 ? candles[candles.length - 1] : undefined;
    const firstCandle = candles && candles.length > 0 ? candles[0] : undefined;
    const candleStep =
      candles && candles.length >= 2
        ? Math.max(60, candles[candles.length - 1]!.time - candles[candles.length - 2]!.time)
        : 300;
    const sepColor = isDark ? "rgba(148, 163, 184, 0.28)" : "rgba(100, 116, 139, 0.32)";
    const hasCurrentPrice =
      typeof options.currentPrice === "number" &&
      Number.isFinite(options.currentPrice) &&
      options.currentPrice > 0;

    const pivotTierOpacity = (key: string, isCurrent: boolean): number => {
      if (isCurrent) {
        if (key === "P") return 0.86;
        if (key === "R1" || key === "S1") return 0.78;
        if (key === "R2" || key === "S2") return 0.66;
        return 0.56;
      }
      if (key === "P") return 0.52;
      if (key === "R1" || key === "S1") return 0.44;
      if (key === "R2" || key === "S2") return 0.36;
      return 0.28;
    };

    const getPeriodExtrema = (startTs: number, endTs: number, isCurrent: boolean) => {
      let periodHigh = isCurrent && hasCurrentPrice ? options.currentPrice! : -Infinity;
      let periodLow = isCurrent && hasCurrentPrice ? options.currentPrice! : Infinity;
      if (candles && candles.length > 0) {
        let lo = 0;
        let hi = candles.length;
        while (lo < hi) {
          const mid = (lo + hi) >> 1;
          if (toUnixSeconds(candles[mid]!.time) < startTs) lo = mid + 1;
          else hi = mid;
        }
        for (let idx = lo; idx < candles.length; idx++) {
          const c = candles[idx]!;
          const ts = toUnixSeconds(c.time);
          if (isCurrent ? ts > endTs : ts >= endTs) break;
          if (c.high > periodHigh) periodHigh = c.high;
          if (c.low < periodLow) periodLow = c.low;
        }
      }
      return { periodHigh, periodLow };
    };

    const getVisiblePivotSpecs = (
      levels: {
        pivot?: number;
        r1?: number;
        s1?: number;
        r2?: number;
        s2?: number;
        r3?: number;
        s3?: number;
        r4?: number;
        s4?: number;
        r5?: number;
        s5?: number;
      },
      periodHigh: number,
      periodLow: number,
    ) => {
      const showR4 =
        typeof levels.r4 === "number" &&
        typeof levels.r3 === "number" &&
        levels.r4 > levels.r3 &&
        periodHigh >= levels.r3;
      const showR5 =
        showR4 &&
        typeof levels.r5 === "number" &&
        typeof levels.r4 === "number" &&
        levels.r5 > levels.r4 &&
        periodHigh >= levels.r4;
      const showS4 =
        typeof levels.s4 === "number" &&
        typeof levels.s3 === "number" &&
        levels.s4 < levels.s3 &&
        periodLow <= levels.s3;
      const showS5 =
        showS4 &&
        typeof levels.s5 === "number" &&
        typeof levels.s4 === "number" &&
        levels.s5 < levels.s4 &&
        periodLow <= levels.s4;

      return PIVOT_LEVELS_SPEC.filter((spec) => {
        if (ppLevels && ppLevels[spec.key as keyof typeof ppLevels] === false) {
          return false;
        }
        if (PIVOT_CORE_KEYS.has(spec.key)) return true;
        if (!ppAutoRevealExtended) {
          return spec.key === "R4" || spec.key === "R5" || spec.key === "S4" || spec.key === "S5";
        }
        if (spec.key === "R4") return showR4;
        if (spec.key === "R5") return showR5;
        if (spec.key === "S4") return showS4;
        if (spec.key === "S5") return showS5;
        return false;
      });
    };

    // Render full pivot history cleanly: uniform thin solid lines, vertical period dividers, current ends at candle close
    if (pivot.history && pivot.history.length > 0) {
      const historyToRender = ppShowHistory
        ? pivot.history.slice(-Math.max(1, ppMaxHistory))
        : [pivot.history[pivot.history.length - 1]!];
      for (let i = 0; i < historyToRender.length; i++) {
        const h = historyToRender[i]!;
        const nextH = historyToRender[i + 1];
        const isCurrent = i === historyToRender.length - 1;
        const t1 = toUnixSeconds(h.startTs);
        let t2 = isCurrent
          ? lastCandle && lastCandle.time >= t1
            ? lastCandle.time + candleStep
            : toUnixSeconds(h.endTs)
          : nextH
            ? toUnixSeconds(nextH.startTs)
            : toUnixSeconds(h.endTs);

        if (t2 <= t1) {
          t2 = Math.max(toUnixSeconds(h.endTs), t1 + (candleStep || 3600));
        }

        const { periodHigh, periodLow } = getPeriodExtrema(t1, t2, isCurrent);
        const specsToRender = getVisiblePivotSpecs(h.levels, periodHigh, periodLow);

        const periodVals: number[] = [];
        for (const spec of specsToRender) {
          const val = spec.getter(h.levels);
          if (typeof val === "number" && !isNaN(val)) {
            periodVals.push(val);
            const pivotColor = resolvePivotColor(spec, isDark);
            const priceText = formatPivotPrice(val, options.decimals);
            const opacity = pivotTierOpacity(spec.key, isCurrent);
            const currentLabel = formatPpLabel(spec.name, priceText);
            segments.push({
              id: `pp-${h.periodKey}-${spec.key}`,
              t1,
              t2,
              y1: val,
              y2: val,
              color: pivotColor,
              lineWidth: ppLineWidth,
              lineStyle: ppLineStyle,
              opacity,
              fadeStart: false,
              glow: false,
              ...(isCurrent ? { labelLane: "inline" as const } : {}),
              label: isCurrent ? currentLabel : undefined,
              ...(!isCurrent
                ? {
                  hoverLabel: `${spec.name} · ${h.periodKey} · ${priceText}`,
                  ...(ppShowLabels ? { inlineTag: spec.name } : {}),
                }
                : {}),
              ...(isCurrent && ppShowLabels ? { compactLabel: spec.name } : {}),
              labelPosition: "right",
              labelColor: pivotColor,
              labelBgColor: isDark ? "rgba(19, 23, 34, 0.88)" : "rgba(255, 255, 255, 0.88)",
              glassBorderColor: isDark && isCurrent ? "rgba(255, 255, 255, 0.12)" : undefined,
              kind: "custom",
            });
          }
        }

        if (ppShowDividers && periodVals.length >= 2) {
          const minY = Math.min(...periodVals);
          const maxY = Math.max(...periodVals);
          if (maxY > minY) {
            segments.push({
              id: `pp-${h.periodKey}-sep`,
              t1,
              t2: t1,
              y1: minY,
              y2: maxY,
              color: sepColor,
              lineWidth: 1,
              lineStyle: "dashed",
              opacity: isCurrent ? 0.65 : 0.45,
              fadeStart: false,
              glow: false,
              kind: "vertical",
            });
          }
        }
      }
    } else if (typeof pivot.pivot === "number") {
      // Fallback single period
      const periodKey = pivot.basis?.periodKey ?? "current";
      const t1 = firstCandle ? firstCandle.time : Math.floor(Date.now() / 1000) - 86400;
      let t2 = lastCandle && lastCandle.time >= t1
        ? lastCandle.time + candleStep
        : Math.floor(Date.now() / 1000);

      if (t2 <= t1) {
        t2 = t1 + (candleStep || 3600);
      }

      const { periodHigh, periodLow } = getPeriodExtrema(t1, t2, true);
      const specsToRender = getVisiblePivotSpecs(pivot, periodHigh, periodLow);

      const periodVals: number[] = [];
      for (const spec of specsToRender) {
        const val = spec.getter(pivot);
        if (typeof val === "number" && !isNaN(val)) {
          periodVals.push(val);
          const pivotColor = resolvePivotColor(spec, isDark);
          const priceText = formatPivotPrice(val, options.decimals);
          segments.push({
            id: `pp-${periodKey}-${spec.key}`,
            t1,
            t2,
            y1: val,
            y2: val,
            color: pivotColor,
            lineWidth: ppLineWidth,
            lineStyle: ppLineStyle,
            opacity: pivotTierOpacity(spec.key, true),
            fadeStart: false,
            glow: false,
            labelLane: "inline",
            label: formatPpLabel(spec.name, priceText),
            ...(ppShowLabels ? { compactLabel: spec.name } : {}),
            labelPosition: "right",
            labelColor: pivotColor,
            labelBgColor: isDark ? "rgba(19, 23, 34, 0.88)" : "rgba(255, 255, 255, 0.88)",
            glassBorderColor: isDark ? "rgba(255, 255, 255, 0.12)" : "rgba(15, 23, 42, 0.13)",
            kind: "custom",
          });
        }
      }

      if (periodVals.length >= 2) {
        const minY = Math.min(...periodVals);
        const maxY = Math.max(...periodVals);
        if (maxY > minY) {
          segments.push({
            id: `pp-${periodKey}-sep`,
            t1,
            t2: t1,
            y1: minY,
            y2: maxY,
            color: sepColor,
            lineWidth: 1,
            lineStyle: "dashed",
            opacity: 0.65,
            fadeStart: false,
            glow: false,
            kind: "vertical",
          });
        }
      }
    }
  }
  // HTF Key Levels (PDH/PDL, 2D H/L, PWH/PWL) as Right Rays (dedupe PDH/PDL when liq already emits BSL/SSL PDH/PDL)
  if (indicators.htf && suite?.htf) {
    const { pdh, pdl, d2High, d2Low, pwh, pwl } = suite.htf;
    const liqPools =
      indicators.liq && options.liquiditySweeps
        ? [
            ...options.liquiditySweeps.unsweptBsl,
            ...options.liquiditySweeps.unsweptSsl,
            ...options.liquiditySweeps.liveSweeps,
          ]
        : [];
    const skipPdh = liqPools.some((p) => p.source === "pdh");
    const skipPdl = liqPools.some((p) => p.source === "pdl");
    const lastCandle = candles && candles.length > 0 ? candles[candles.length - 1] : undefined;
    const candleStep =
      candles && candles.length >= 2
        ? Math.max(60, candles[candles.length - 1]!.time - candles[candles.length - 2]!.time)
        : 300;

    const startTs = lastCandle ? lastCandle.time : Math.floor(Date.now() / 1000);
    const endTs = startTs + candleStep * 6;

    const htfParam = options.indicatorParams?.htf;
    const allowPd = htfParam?.showPdhPdl !== false;
    const allow2d = htfParam?.show2d !== false;
    const allowPw = htfParam?.showPwhPwl !== false;
    const htfShowLabels = htfParam?.showLabels !== false;
    const htfLineStyle = htfParam?.lineStyle ?? "dashed";

    const htfItems: Array<{ key: string; name: string; val: number | undefined; color: string }> = [
      ...(skipPdh || !allowPd ? [] : [{ key: "pdh", name: "PDH", val: pdh, color: isDark ? "#D99B38" : "#D97706" }]),
      ...(skipPdl || !allowPd ? [] : [{ key: "pdl", name: "PDL", val: pdl, color: isDark ? "#D99B38" : "#D97706" }]),
      ...(allow2d
        ? [
            { key: "d2High", name: "2D High", val: d2High, color: isDark ? "#A78BFA" : "#9333EA" },
            { key: "d2Low", name: "2D Low", val: d2Low, color: isDark ? "#A78BFA" : "#9333EA" },
          ]
        : []),
      ...(allowPw
        ? [
            { key: "pwh", name: "PWH", val: pwh, color: isDark ? "#60A5FA" : "#2563EB" },
            { key: "pwl", name: "PWL", val: pwl, color: isDark ? "#60A5FA" : "#2563EB" },
          ]
        : []),
    ];

    for (const item of htfItems) {
      if (item.val != null && Number.isFinite(item.val)) {
        const htfProx = proxScale ? computePriceProximity(item.val, item.val, proxScale) : undefined;
        const htfOpacity =
          htfProx !== undefined
            ? htfProx >= 0.65
              ? 0.86 + 0.14 * htfProx
              : 0.18 + 0.42 * htfProx
            : 0.78;
        segments.push({
          id: `htf-${item.key}`,
          t1: startTs,
          t2: endTs,
          y1: item.val,
          y2: item.val,
          color: item.color,
          lineWidth: htfProx !== undefined && htfProx >= 0.85 ? 1.5 : 1,
          lineStyle: htfLineStyle,
          opacity: htfOpacity,
          fadeStart: true,
          glow: htfProx !== undefined && htfProx >= 0.85,
          ...(htfProx !== undefined ? { proximity: htfProx } : {}),
          extend: "right",
          labelLane: "analysis",
          ...(htfShowLabels
            ? {
                label: `${item.name} ${formatPivotPrice(item.val, options.decimals)}`,
                compactLabel: item.name,
              }
            : {}),
          labelPosition: "right",
          labelColor: item.color,
          labelBgColor: isDark ? "rgba(19, 23, 34, 0.88)" : "rgba(255, 255, 255, 0.88)",
          glassBorderColor: isDark ? "rgba(255, 255, 255, 0.12)" : "rgba(15, 23, 42, 0.13)",
          kind: "ray",
        });
      }
    }
  }

  // Liquidity Pools (Unswept BSL/SSL SL-Trap rays) & Confirmed/Live Sweeps
  if (indicators.liq && options.liquiditySweeps) {
    const liqParam = options.indicatorParams?.liq;
    const allowBsl = liqParam?.showBsl !== false;
    const allowSsl = liqParam?.showSsl !== false;
    const allowLiveSweeps = liqParam?.showLiveSweeps !== false;
    const allowSweptTrails = liqParam?.showSweptTrails !== false;

    const { unsweptBsl, unsweptSsl, liveSweeps, recentSweeps } = options.liquiditySweeps;
    const isEn = options.locale === "en";
    const lastCandle = candles && candles.length > 0 ? candles[candles.length - 1] : undefined;
    const candleStep =
      candles && candles.length >= 2
        ? Math.max(60, candles[candles.length - 1]!.time - candles[candles.length - 2]!.time)
        : 300;
    const rayStartFloor = lastCandle ? lastCandle.time - candleStep * 48 : 0;
    const rayEndTs = (lastCandle ? lastCandle.time : Math.floor(Date.now() / 1000)) + candleStep * 6;

    for (const pool of [
      ...(allowBsl ? unsweptBsl : []),
      ...(allowSsl ? unsweptSsl : []),
    ]) {
      const isBsl = pool.side === "buy_side";
      if (!isZoneReachable(pool.level, pool.level, segCorridor, isBsl ? "bear" : "bull")) {
        continue;
      }
      const prox = proxScale ? computePriceProximity(pool.level, pool.level, proxScale) : 0.75;
      const isHot = prox >= 0.8;
      const color = isDark
        ? isHot
          ? "#F59E0B"
          : isBsl
            ? "#FB7185"
            : "#2DD4BF"
        : isHot
          ? "#D97706"
          : isBsl
            ? "#E11D48"
            : "#0D9488";
      const sideTag = isBsl ? "BSL" : "SSL";
      const sourceTag = formatSweepSourceTag(pool.source);
      const compactTag =
        pool.source === "swing_high" || pool.source === "swing_low"
          ? sideTag
          : `${sideTag} ${sourceTag}`;

      segments.push({
        id: pool.id,
        t1: rayStartFloor > 0 ? Math.max(pool.originTime, rayStartFloor) : pool.originTime,
        t2: rayEndTs,
        y1: pool.level,
        y2: pool.level,
        color,
        lineWidth: isHot ? 1.25 : 1,
        lineStyle: "dashed",
        opacity: Number((0.24 + 0.56 * prox).toFixed(2)),
        fadeStart: true,
        glow: isHot,
        proximity: prox,
        extend: "right",
        labelLane: "analysis",
        label: `${compactTag} ${formatPivotPrice(pool.level, options.decimals)}`,
        compactLabel: compactTag,
        labelPosition: "right",
        labelColor: color,
        labelBgColor: isDark ? "rgba(19, 23, 34, 0.86)" : "rgba(255, 255, 255, 0.88)",
        glassBorderColor: isDark
          ? isHot
            ? "rgba(245, 158, 11, 0.4)"
            : "rgba(255, 255, 255, 0.10)"
          : isHot
            ? "rgba(217, 119, 6, 0.45)"
            : "rgba(15, 23, 42, 0.12)",
        kind: "liquidity",
      });
    }

    for (const live of (allowLiveSweeps ? liveSweeps : [])) {
      const isBsl = live.side === "buy_side";
      if ((isBsl && !allowBsl) || (!isBsl && !allowSsl)) continue;
      const sideTag = isBsl ? "BSL" : "SSL";
      segments.push({
        id: `${live.id}-live`,
        t1: live.originTime,
        t2: rayEndTs,
        y1: live.level,
        y2: live.level,
        color: isDark ? "#F59E0B" : "#D97706",
        lineWidth: 1.75,
        lineStyle: "solid",
        opacity: 0.95,
        glow: true,
        extend: "right",
        labelLane: "analysis",
        label: isEn
          ? `⚡ SWEEPING ${sideTag} — WAIT CLOSE`
          : `⚡ ĐANG QUÉT ${sideTag} — CHỜ ĐÓNG NẾN`,
        labelPosition: "right",
        labelColor: isDark ? "#FBBF24" : "#B45309",
        labelBgColor: isDark ? "rgba(19, 23, 34, 0.94)" : "rgba(255, 251, 235, 0.94)",
        glassBorderColor: isDark ? "rgba(245, 158, 11, 0.6)" : "rgba(217, 119, 6, 0.55)",
        kind: "liquidity",
      });
    }

    const sweptTrails = allowSweptTrails ? recentSweeps.slice(0, 2) : [];
    for (const swept of sweptTrails) {
      if (swept.sweepTime == null) continue;
      const isBsl = swept.side === "buy_side";
      if ((isBsl && !allowBsl) || (!isBsl && !allowSsl)) continue;
      segments.push({
        id: `${swept.id}-swept`,
        t1: swept.originTime,
        t2: swept.sweepTime,
        y1: swept.level,
        y2: swept.level,
        color: isDark ? (isBsl ? "#FB7185" : "#10B981") : (isBsl ? "#E11D48" : "#0D9488"),
        lineWidth: 1,
        lineStyle: "dotted",
        opacity: isDark ? 0.28 : 0.42,
        endpoint: "circle",
        kind: "liquidity",
      });
    }
  }

  // Market Structure (BOS / CHoCH / MSS) + Dealing Range Equilibrium (EQ 50%)
  if (indicators.structure) {
    const parseIsoSec = (iso?: string): number | null => {
      if (!iso) return null;
      const ms = Date.parse(iso);
      return Number.isFinite(ms) ? Math.floor(ms / 1000) : null;
    };
    const candleStep =
      candles && candles.length >= 2
        ? Math.max(60, candles[candles.length - 1]!.time - candles[candles.length - 2]!.time)
        : 300;
    const lastCandle = candles && candles.length > 0 ? candles[candles.length - 1] : undefined;

    const structParam = options.indicatorParams?.structure;
    const customStructActive = Boolean(
      structParam && (structParam.swingLen > 0 || structParam.maxEvents !== 10),
    );
    let structEvents = customStructActive ? [] : (options.structureEvents ?? []);
    let swings = customStructActive ? [] : (options.swings ?? []);
    let pd = customStructActive ? null : (options.premiumDiscount ?? null);

    if (structEvents.length === 0 && candles && candles.length >= 20) {
      const ohlc = candles.map((c) => ({
        timestamp: toUnixMillis(c.time),
        open: c.open,
        high: c.high,
        low: c.low,
        close: c.close,
        volume: c.volume,
      }));
      const swingLen =
        structParam && structParam.swingLen > 0
          ? structParam.swingLen
          : defaultSwingLength(options.timeframe ?? "h1");
      const computedSwings = detectSwings(ohlc, swingLen);
      swings = computedSwings;
      structEvents = detectBosChoch(ohlc, computedSwings, {
        decimals: options.decimals ?? 5,
        maxEvents: structParam?.maxEvents ?? 10,
      }).map((ev) => ({
        type: ev.type,
        direction: ev.direction,
        level: ev.level,
        displacement: ev.displacement,
        hasFvg: ev.hasFvg,
        time: ev.time,
        brokenTime: ev.brokenTime,
        brokenIndex: ev.brokenIndex,
        swingIndex: ev.swingIndex,
      }));
      if (!pd) {
        const computedPd = computePremiumDiscount(ohlc, computedSwings, {
          decimals: options.decimals ?? 5,
        });
        if (computedPd) {
          pd = {
            zone: computedPd.zone,
            position: computedPd.position,
            equilibrium: computedPd.equilibrium,
            dealingRangeHigh: computedPd.dealingRangeHigh,
            dealingRangeLow: computedPd.dealingRangeLow,
            impulse: computedPd.impulse,
            levels: {
              ote618: computedPd.levels.ote618,
              ote705: computedPd.levels.ote705,
              fib50: computedPd.levels.fib50,
            },
          };
        }
      }
    }

    const refPrice =
      typeof options.currentPrice === "number" && Number.isFinite(options.currentPrice) && options.currentPrice > 0
        ? options.currentPrice
        : lastCandle?.close ?? 0;
    const safeAtr =
      typeof options.atrValue === "number" && Number.isFinite(options.atrValue) && options.atrValue > 0
        ? options.atrValue
        : refPrice > 0
          ? refPrice * 0.002
          : 1;
    const dedupeTol = safeAtr * 0.25;
    const maxStruct = 6;

    const swingTimeByIndex = new Map<number, number>();
    for (const sw of swings) {
      const t =
        parseIsoSec(sw.time) ??
        (candles && sw.index >= 0 && sw.index < candles.length
          ? toUnixSeconds(candles[sw.index]!.time)
          : null);
      if (t !== null) swingTimeByIndex.set(sw.index, t);
    }

    const sortedEvents = [...structEvents]
      .filter((ev) => Number.isFinite(ev.level) && ev.level > 0)
      .sort((a, b) => (b.brokenIndex ?? 0) - (a.brokenIndex ?? 0));

    const keptLevels: number[] = [];
    let emittedStruct = 0;
    for (let i = 0; i < sortedEvents.length && emittedStruct < maxStruct; i++) {
      const ev = sortedEvents[i]!;
      if (keptLevels.some((lv) => Math.abs(lv - ev.level) <= dedupeTol)) {
        continue;
      }
      const t2 =
        parseIsoSec(ev.brokenTime) ??
        (candles && typeof ev.brokenIndex === "number" && ev.brokenIndex >= 0 && ev.brokenIndex < candles.length
          ? toUnixSeconds(candles[ev.brokenIndex]!.time)
          : lastCandle?.time ?? null);
      if (t2 === null) continue;

      const rawT1 =
        (typeof ev.swingIndex === "number" ? swingTimeByIndex.get(ev.swingIndex) : undefined) ??
        parseIsoSec(ev.time) ??
        (candles && typeof ev.swingIndex === "number" && ev.swingIndex >= 0 && ev.swingIndex < candles.length
          ? toUnixSeconds(candles[ev.swingIndex]!.time)
          : undefined) ??
        t2 - candleStep * 8;
      const t1 = rawT1 < t2 ? rawT1 : t2 - candleStep * 4;

      const isBull = ev.direction === "bull";
      const isMss = ev.type === "mss";
      const isChoch = ev.type === "choch";
      if (isMss && structParam?.showMss === false) continue;
      if (isChoch && structParam?.showChoch === false) continue;
      if (!isMss && !isChoch && structParam?.showBos === false) continue;
      const color = isMss
        ? isDark
          ? isBull ? "#22D3EE" : "#F59E0B"
          : isBull ? "#0891B2" : "#D97706"
        : isDark
          ? isBull ? "#34D399" : "#FB7185"
          : isBull ? "#059669" : "#E11D48";

      const tag = isMss ? "MSS ⚡" : isChoch ? "CHoCH" : "BOS";
      keptLevels.push(ev.level);
      emittedStruct += 1;

      segments.push({
        id: `struct-${ev.type}-${ev.direction}-${emittedStruct}-${Math.round(ev.level * 100)}`,
        t1,
        t2,
        y1: ev.level,
        y2: ev.level,
        color,
        lineWidth: isMss ? 1.75 : isChoch ? 1.25 : 1,
        lineStyle: isMss ? "solid" : isChoch ? "dashed" : "dotted",
        opacity: isMss ? 0.92 : isChoch ? 0.78 : 0.62,
        label: tag,
        labelPosition: "center",
        labelLane: "inline",
        labelColor: color,
        labelBgColor: isDark ? "rgba(19, 23, 34, 0.86)" : "rgba(255, 255, 255, 0.88)",
        kind: ev.type,
      });
    }

    if (structParam?.showEq50 !== false && pd && typeof pd.equilibrium === "number" && Number.isFinite(pd.equilibrium) && pd.equilibrium > 0 && lastCandle) {
      const eq = pd.equilibrium;
      const eqColor = isDark ? "#A78BFA" : "#7C3AED";
      const eqProx = proxScale ? computePriceProximity(eq, eq, proxScale) : 0.7;
      segments.push({
        id: "pd-eq-50",
        t1: lastCandle.time - candleStep * 12,
        t2: lastCandle.time + candleStep * 6,
        y1: eq,
        y2: eq,
        color: eqColor,
        lineWidth: 1,
        lineStyle: "dashed",
        opacity: 0.58,
        fadeStart: true,
        proximity: eqProx,
        extend: "right",
        labelLane: "analysis",
        label: `EQ 50% ${formatPivotPrice(eq, options.decimals)}`,
        compactLabel: "EQ 50%",
        labelPosition: "right",
        labelColor: eqColor,
        labelBgColor: isDark ? "rgba(19, 23, 34, 0.86)" : "rgba(255, 255, 255, 0.88)",
        glassBorderColor: isDark ? "rgba(167, 139, 250, 0.25)" : "rgba(124, 58, 237, 0.25)",
        kind: "ray",
      });
    }
  }

  const merged = mergeConfluentAnalysisRays(segments, {
    atrValue: options.atrValue,
    decimals: options.decimals,
  });
  const hasActivePos = Boolean(
    options.activePositionPrices && options.activePositionPrices.some((p) => Number.isFinite(p) && p > 0),
  );
  return applyAnalysisRailBudget(merged, {
    currentPrice: options.currentPrice,
    maxPerSide: hasActivePos ? 2 : 3,
    activePositionPrices: options.activePositionPrices,
    atrValue: options.atrValue,
  });
}

export type CleanPolylinesOptions = {
  swings?: unknown;
  indicators?: IndicatorVisibility;
  candles?: TradingCandle[];
};

export function buildCleanPolylines(_options?: CleanPolylinesOptions): TradingPolyline[] {
  return [];
}

export type CleanBandsOptions = {
  lines?: Array<{
    key: string;
    data: Array<{ time: number; value: number }>;
  }>;
  indicators?: IndicatorVisibility;
  isDark?: boolean;
  indicatorParams?: IndicatorParams;
};

export function buildCleanBands(options: CleanBandsOptions): TradingBand[] {
  const { lines } = options;
  const isDark = options.isDark ?? true;
  if (!lines || lines.length === 0) return [];
  if (options.indicatorParams?.vwap?.showCloud === false) return [];

  const upper = lines.find((l) => l.key === "vwap-upper");
  const lower = lines.find((l) => l.key === "vwap-lower");

  if (upper?.data && lower?.data && upper.data.length >= 2 && lower.data.length >= 2) {
    return [
      {
        id: "vwap-cloud",
        upperKey: upper.key,
        lowerKey: lower.key,
        upperData: upper.data,
        lowerData: lower.data,
        color: isDark ? "rgba(41, 98, 255, 0.06)" : "rgba(37, 99, 235, 0.08)",
        kind: "bb",
      },
    ];
  }

  return [];
}
