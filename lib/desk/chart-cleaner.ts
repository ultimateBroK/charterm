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
import type { IndicatorClarityMode, IndicatorVisibility } from "@/lib/desk/indicator-profiles";
import { applyAnalysisRailBudget, mergeConfluentAnalysisRays } from "./level-confluence";
import type { DeskIndicatorSuite } from "@/lib/desk/types";
import {
  getSymbolMarketBreakBoxes,
  getSymbolMarketStatus,
  getSymbolProfile,
  isPerp247Source,
  isSymbolMarketClosed,
} from "@/lib/forex/market-schedule";
import { getPipMetrics } from "@/lib/common/formatting";
import { toUnixSeconds } from "@/lib/forex/candle";
import { TIMEFRAME_SECONDS, normalizeTimeframe } from "@/lib/forex/candle-aggregator";
import type {
  LiquidityPoolSource,
  LiquiditySweepResult,
} from "@/lib/forex/indicators/suite-engine";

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
  clarityMode?: IndicatorClarityMode;
  activePositionPrices?: number[];
  isDark?: boolean;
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
  maxObs = 3,
  maxBbs = 2,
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
  const currentChartTime = lastCandle ? lastCandle.time : Math.floor(Date.now() / 1000);
  const proxScale = createProximityScale(options.currentPrice, candles, options.atrValue);

  // Order Flow Value Area boxes removed

  // 2. SMC Order Blocks (+OB/-OB) & Breaker Blocks (+BB/-BB)
  if (indicators.ob && suite?.smc) {
    const prevCandle = candles && candles.length >= 2 ? candles[candles.length - 2] : undefined;
    const barStepSec =
      lastCandle && prevCandle ? Math.max(60, lastCandle.time - prevCandle.time) : 0;
    const resolveSmcEndTime = (block: SmcTaggedBlock) => {
      if (barStepSec > 0 && block.endTime >= currentChartTime - barStepSec) {
        return currentChartTime + barStepSec * 12;
      }
      return block.endTime;
    };

    const isFocusCoexistence =
      (options.clarityMode ?? "focus") !== "full" &&
      Boolean(indicators.pp || indicators.htf);
    const maxObs = isFocusCoexistence ? 2 : 3;
    const maxBbs = isFocusCoexistence ? 1 : 2;
    const bullDedup = deduplicateSameSideSmc(
      suite.smc.bullObs,
      suite.smc.bullBbs,
      proxScale,
      lastCandle,
      maxObs,
      maxBbs,
      options.atrValue,
      isFocusCoexistence,
    );
    const bearDedup = deduplicateSameSideSmc(
      suite.smc.bearObs,
      suite.smc.bearBbs,
      proxScale,
      lastCandle,
      maxObs,
      maxBbs,
      options.atrValue,
      isFocusCoexistence,
    );
    const bullObs = bullDedup.obs;
    const bullBbs = bullDedup.bbs;
    const bearObs = bearDedup.obs;
    const bearBbs = bearDedup.bbs;
    const isDimmedSmc = (block: SmcTaggedBlock) =>
      Boolean(block.mitigated) &&
      !isBlockInPriceZone(block.bottom, block.top, options.currentPrice, lastCandle);

    const isEn = options.locale === "en";
    const validPosPrices = (options.activePositionPrices ?? []).filter(
      (p) => typeof p === "number" && Number.isFinite(p) && p > 0,
    );
    const posTol =
      typeof options.atrValue === "number" && Number.isFinite(options.atrValue) && options.atrValue > 0
        ? options.atrValue * 0.5
        : 0;
    const resolveSmcZoneMeta = (block: SmcTaggedBlock) => {
      const priceInZone = isBlockInPriceZone(
        block.bottom,
        block.top,
        options.currentPrice,
        lastCandle,
      );
      const midlineVisibility: "always" | "hover" =
        options.clarityMode === "full" || priceInZone ? "always" : "hover";
      let proximity = proxScale
        ? computePriceProximity(block.bottom, block.top, proxScale)
        : undefined;
      if (
        proximity !== undefined &&
        options.clarityMode !== "full" &&
        validPosPrices.length > 0 &&
        !priceInZone
      ) {
        const lo = Math.min(block.bottom, block.top) - posTol;
        const hi = Math.max(block.bottom, block.top) + posTol;
        const nearActivePos = validPosPrices.some((p) => p >= lo && p <= hi);
        if (!nearActivePos) {
          proximity = Number((proximity * 0.62).toFixed(3));
        }
      }
      return { midlineVisibility, proximity };
    };

    // Bullish OB (+OB Demand / Cầu)
    bullObs.forEach((ob, idx) => {
      const isMit = isDimmedSmc(ob);
      const { midlineVisibility, proximity } = resolveSmcZoneMeta(ob);
      boxes.push({
        id: `smc-bull-ob-${idx}`,
        top: ob.top,
        bottom: ob.bottom,
        startTime: ob.startTime,
        endTime: resolveSmcEndTime(ob),
        color: isDark
          ? isMit
            ? "rgba(16, 185, 129, 0.03)"
            : "rgba(16, 185, 129, 0.065)"
          : isMit
            ? "rgba(13, 148, 136, 0.08)"
            : "rgba(13, 148, 136, 0.22)",
        borderColor: isDark
          ? isMit
            ? "rgba(52, 211, 153, 0.32)"
            : "rgba(52, 211, 153, 0.68)"
          : isMit
            ? "rgba(15, 118, 110, 0.42)"
            : "rgba(15, 118, 110, 0.85)",
        ...(isMit ? { borderStyle: "dotted" as const } : {}),
        borderWidth: isMit ? 1 : 1.25,
        label: isEn ? "+OB (Demand)" : "+OB (Cầu)",
        compactLabel: "+OB",
        labelColor: isDark ? "#6EE7B7" : "#065F46",
        ...(isDark ? {} : { labelBgColor: "rgba(255, 255, 255, 0.82)" }),
        labelAlign: "bottom-left",
        midline: true,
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
        ...(proximity !== undefined ? { proximity } : {}),
      });
    });

    // Bearish OB (-OB Supply / Cung)
    bearObs.forEach((ob, idx) => {
      const isMit = isDimmedSmc(ob);
      const { midlineVisibility, proximity } = resolveSmcZoneMeta(ob);
      boxes.push({
        id: `smc-bear-ob-${idx}`,
        top: ob.top,
        bottom: ob.bottom,
        startTime: ob.startTime,
        endTime: resolveSmcEndTime(ob),
        color: isDark
          ? isMit
            ? "rgba(244, 63, 94, 0.03)"
            : "rgba(244, 63, 94, 0.065)"
          : isMit
            ? "rgba(225, 29, 72, 0.08)"
            : "rgba(225, 29, 72, 0.22)",
        borderColor: isDark
          ? isMit
            ? "rgba(251, 113, 133, 0.32)"
            : "rgba(251, 113, 133, 0.68)"
          : isMit
            ? "rgba(190, 18, 60, 0.42)"
            : "rgba(190, 18, 60, 0.85)",
        ...(isMit ? { borderStyle: "dotted" as const } : {}),
        borderWidth: isMit ? 1 : 1.25,
        label: isEn ? "-OB (Supply)" : "-OB (Cung)",
        compactLabel: "-OB",
        labelColor: isDark ? "#FDA4AF" : "#881337",
        ...(isDark ? {} : { labelBgColor: "rgba(255, 255, 255, 0.82)" }),
        labelAlign: "top-left",
        midline: true,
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
        ...(proximity !== undefined ? { proximity } : {}),
      });
    });

    // Bullish Breakers (+BB Support / Đỡ)
    bullBbs.forEach((bb, idx) => {
      const isMit = isDimmedSmc(bb);
      const { midlineVisibility, proximity } = resolveSmcZoneMeta(bb);
      boxes.push({
        id: `smc-bull-bb-${idx}`,
        top: bb.top,
        bottom: bb.bottom,
        startTime: bb.startTime,
        endTime: resolveSmcEndTime(bb),
        color: isDark
          ? isMit
            ? "rgba(56, 189, 248, 0.03)"
            : "rgba(56, 189, 248, 0.06)"
          : isMit
            ? "rgba(59, 130, 246, 0.07)"
            : "rgba(59, 130, 246, 0.18)",
        borderColor: isDark
          ? isMit
            ? "rgba(56, 189, 248, 0.32)"
            : "rgba(56, 189, 248, 0.68)"
          : isMit
            ? "rgba(37, 99, 235, 0.38)"
            : "rgba(37, 99, 235, 0.80)",
        borderStyle: "dashed",
        borderWidth: isMit ? 1 : 1.25,
        label: isEn ? "+BB (Support)" : "+BB (Đỡ)",
        compactLabel: "+BB",
        labelColor: isDark ? "#7DD3FC" : "#1E40AF",
        ...(isDark ? {} : { labelBgColor: "rgba(255, 255, 255, 0.84)" }),
        labelAlign: "top-left",
        midline: true,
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
        ...(proximity !== undefined ? { proximity } : {}),
      });
    });

    // Bearish Breakers (-BB Resist / Cản)
    bearBbs.forEach((bb, idx) => {
      const isMit = isDimmedSmc(bb);
      const { midlineVisibility, proximity } = resolveSmcZoneMeta(bb);
      boxes.push({
        id: `smc-bear-bb-${idx}`,
        top: bb.top,
        bottom: bb.bottom,
        startTime: bb.startTime,
        endTime: resolveSmcEndTime(bb),
        color: isDark
          ? isMit
            ? "rgba(245, 158, 11, 0.03)"
            : "rgba(245, 158, 11, 0.06)"
          : isMit
            ? "rgba(217, 119, 6, 0.08)"
            : "rgba(217, 119, 6, 0.20)",
        borderColor: isDark
          ? isMit
            ? "rgba(251, 191, 36, 0.32)"
            : "rgba(251, 191, 36, 0.68)"
          : isMit
            ? "rgba(217, 119, 6, 0.42)"
            : "rgba(217, 119, 6, 0.85)",
        borderStyle: "dashed",
        borderWidth: isMit ? 1 : 1.25,
        label: isEn ? "-BB (Resist)" : "-BB (Cản)",
        compactLabel: "-BB",
        labelColor: isDark ? "#FCD34D" : "#92400E",
        ...(isDark ? {} : { labelBgColor: "rgba(255, 255, 255, 0.84)" }),
        labelAlign: "bottom-left",
        midline: true,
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
        ...(proximity !== undefined ? { proximity } : {}),
      });
    });

    // Qualified Fair Value Gaps (+FVG / -FVG with 50% Consequent Encroachment)
    if (options.smcData?.fvg && options.smcData.fvg.length > 0) {
      const smcProBias = resolveSmcProBias(suite, options.currentPrice, options.smcData);
      const maxFvgPerSide = (options.clarityMode ?? "focus") === "full" ? 2 : 1;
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
            Number.isFinite(f.timestamp),
        )
        .map((f) => ({
          ...f,
          startTime: toUnixSeconds(f.timestamp!),
        }));

      const rankAndPickFvg = (
        list: typeof fvgCandidates,
        existingSameSide: SmcTaggedBlock[],
      ) => {
        const nonOverlapping = list.filter((f) => {
          const asBlock: SmcTaggedBlock = {
            top: f.top,
            bottom: f.bottom,
            startTime: f.startTime,
            endTime: f.startTime,
            mitigated: false,
            isBreaker: false,
          };
          return !existingSameSide.some((ex) =>
            blocksOverlapVertically(ex, asBlock, options.atrValue),
          );
        });

        const distToPrice = (f: { top: number; bottom: number }) => {
          if (!(typeof options.currentPrice === "number" && Number.isFinite(options.currentPrice))) {
            return 0;
          }
          const p = options.currentPrice;
          if (p >= f.bottom && p <= f.top) return 0;
          return Math.min(Math.abs(p - f.top), Math.abs(p - f.bottom));
        };

        return nonOverlapping
          .sort((a, b) => {
            if (typeof options.currentPrice === "number" && Number.isFinite(options.currentPrice)) {
              const dDiff = distToPrice(a) - distToPrice(b);
              if (Math.abs(dDiff) > 1e-9) return dDiff;
            }
            return b.startTime - a.startTime;
          })
          .slice(0, maxFvgPerSide);
      };

      const bullFvgs = rankAndPickFvg(
        fvgCandidates.filter((f) => f.direction === "bull"),
        existingBullBlocks,
      );
      const bearFvgs = rankAndPickFvg(
        fvgCandidates.filter((f) => f.direction === "bear"),
        existingBearBlocks,
      );

      for (const [side, items] of [
        ["bull", bullFvgs],
        ["bear", bearFvgs],
      ] as const) {
        const isBull = side === "bull";
        items.forEach((f, idx) => {
          const priceInZone = isBlockInPriceZone(
            f.bottom,
            f.top,
            options.currentPrice,
            lastCandle,
          );
          const midlineVisibility: "always" | "hover" =
            options.clarityMode === "full" || priceInZone ? "always" : "hover";
          let proximity = proxScale
            ? computePriceProximity(f.bottom, f.top, proxScale)
            : undefined;
          if (proximity !== undefined && smcProBias !== "neutral") {
            if (f.direction === smcProBias) {
              proximity = Number(Math.min(1, proximity + 0.12).toFixed(3));
            } else if ((options.clarityMode ?? "focus") !== "full" && !priceInZone) {
              proximity = Number((proximity * 0.68).toFixed(3));
            }
          }

          boxes.push({
            id: `smc-fvg-${side}-${idx}`,
            top: f.top,
            bottom: f.bottom,
            startTime: f.startTime,
            endTime:
              barStepSec > 0 ? currentChartTime + barStepSec * 12 : f.startTime + 3600,
            color: isDark
              ? isBull
                ? "rgba(16, 185, 129, 0.045)"
                : "rgba(244, 63, 94, 0.045)"
              : isBull
                ? "rgba(13, 148, 136, 0.14)"
                : "rgba(225, 29, 72, 0.14)",
            borderColor: isDark
              ? isBull
                ? "rgba(52, 211, 153, 0.55)"
                : "rgba(251, 113, 133, 0.55)"
              : isBull
                ? "rgba(15, 118, 110, 0.68)"
                : "rgba(190, 18, 60, 0.68)",
            borderStyle: "dashed",
            borderWidth: 1,
            label: isBull
              ? isEn
                ? "+FVG (Imbalance)"
                : "+FVG (Mất Cân Bằng)"
              : isEn
                ? "-FVG (Imbalance)"
                : "-FVG (Mất Cân Bằng)",
            compactLabel: isBull ? "+FVG" : "-FVG",
            labelColor: isDark
              ? isBull
                ? "#6EE7B7"
                : "#FDA4AF"
              : isBull
                ? "#065F46"
                : "#881337",
            ...(isDark ? {} : { labelBgColor: "rgba(255, 255, 255, 0.82)" }),
            labelAlign: isBull ? "bottom-left" : "top-left",
            midline: true,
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
            ...(proximity !== undefined ? { proximity } : {}),
          });
        });
      }
    }
  }

  // 3. ICT Killzones (bounded by highest high / lowest low within each killzone window, max M30)
  if (indicators.kz && suite?.killzones && isKillzoneVisibleTimeframe(options.timeframe)) {
    for (const kz of suite.killzones) {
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

      boxes.push({
        id: `kz-${kz.name}-${kz.startTime}`,
        top: kz.high,
        bottom: kz.low,
        startTime: kz.startTime,
        endTime: kz.endTime,
        color: col,
        borderColor: borderCol,
        borderWidth: 1.25,
        label: formattedRange ? `${kz.name} · ${formattedRange.full}` : kz.name,
        labelColor: txtCol,
        ...(isDark ? {} : { labelBgColor: "rgba(255, 255, 255, 0.84)" }),
        labelAlign: "top-center",
        midline: true,
        midlineLabel: "50%",
        midlineColor: txtCol,
        glassStyle: true,
        displayMode: "box",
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

        // A. Historical Weekend / Holiday Breaks between adjacent candles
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
              label,
              labelColor: isHoliday
                ? (isDark ? "#C084FC" : "#7E22CE")
                : (isDark ? "#94A3B8" : "#475569"),
              ...(isDark ? {} : { labelBgColor: "rgba(255, 255, 255, 0.88)" }),
              labelAlign: "top-center",
              locale: options.locale ?? "vi",
            });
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
        if (marketStatus.isClosed && !isHolidayFeedVisiblyLive) {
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
            label,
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

  // 5. Glowing Historical Pivot Confluence Zones (extend across to current candles for reference)
  if (indicators.pp && options.pivot) {
    const zones = detectHistoricalPivotZones(options.pivot, candles);
    if (zones.length > 0) {
      const candleStep =
        candles && candles.length >= 2
          ? Math.max(60, candles[candles.length - 1]!.time - candles[candles.length - 2]!.time)
          : 300;
      const projectionEnd = lastCandle
        ? lastCandle.time + candleStep * 10
        : Math.floor(Date.now() / 1000) + 7200;

      for (const zone of zones) {
        boxes.push({
          id: zone.id,
          top: zone.top,
          bottom: zone.bottom,
          startTime: zone.startTs,
          endTime: Math.max(zone.endTs, projectionEnd),
          color: isDark ? "rgba(251, 191, 36, 0.08)" : "rgba(217, 119, 6, 0.11)",
          borderColor: isDark ? "rgba(251, 191, 36, 0.45)" : "rgba(217, 119, 6, 0.58)",
          borderWidth: 1,
          midline: true,
          midlineColor: isDark ? "rgba(251, 191, 36, 0.35)" : "rgba(180, 83, 9, 0.45)",
          extendRight: !lastCandle,
          glassStyle: true,
          kind: "pivot_zone",
          hoverLabel: `Pivot Confluence (${zone.periodCount}d · ${zone.levelKeys.join("/")})`,
          glowIntensity: zone.glowIntensity,
          confluenceCount: zone.hitCount,
          periodCount: zone.periodCount,
          ...(proxScale ? { proximity: computePriceProximity(zone.bottom, zone.top, proxScale) } : {}),
        });
      }
    }
  }

  return boxes;
}

// 3. Clean markers builder

export type CleanMarkersOptions = {
  suite?: DeskIndicatorSuite;
  indicators: IndicatorVisibility;
  candleData?: TradingCandle[];
  liquiditySweeps?: LiquiditySweepResult | null;
  locale?: "vi" | "en";
  clarityMode?: IndicatorClarityMode;
  activePositionPrices?: number[];
  isDark?: boolean;
};

/**
 * Builds indicator suite markers:
 * - Confirmed Liquidity Sweeps (SWEEP BSL / SWEEP SSL)
 * - Live intra-bar liquidity raid warning (⚡ QUÉT LIVE)
 */
export function buildCleanMarkers(options: CleanMarkersOptions): TradingMarker[] {
  const { indicators, liquiditySweeps, locale = "vi" } = options;
  const isDark = options.isDark ?? true;
  const markers: TradingMarker[] = [];

  if (Object.values(indicators).every((v) => !v)) {
    return [];
  }

  if (indicators.liq && liquiditySweeps) {
    const recentSweeps =
      options.clarityMode === "full"
        ? liquiditySweeps.recentSweeps
        : liquiditySweeps.recentSweeps.slice(0, 3);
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
    if (suite.vwap.vwap.length > 0) {
      lines.push({
        key: "vwap",
        color: isDark ? "#2962FF" : "#1D4ED8",
        data: suite.vwap.vwap,
        lineWidth: 2,
        lineStyle: 0,
        priceLineVisible: false,
        lastValueVisible: true,
      });
    }
    if (suite.vwap.upperBand.length > 0) {
      lines.push({
        key: "vwap-upper",
        color: isDark ? "rgba(41, 98, 255, 0.65)" : "rgba(37, 99, 235, 0.58)",
        data: suite.vwap.upperBand,
        lineWidth: 1,
        lineStyle: 2, // Dashed
        priceLineVisible: false,
        lastValueVisible: false,
      });
    }
    if (suite.vwap.lowerBand.length > 0) {
      lines.push({
        key: "vwap-lower",
        color: isDark ? "rgba(41, 98, 255, 0.65)" : "rgba(37, 99, 235, 0.58)",
        data: suite.vwap.lowerBand,
        lineWidth: 1,
        lineStyle: 2, // Dashed
        priceLineVisible: false,
        lastValueVisible: false,
      });
    }
  }

  // 2. EMA 89 (Xu Hướng Dài Hạn)
  if (indicators.ema && suite?.ema) {
    if (suite.ema.ema89 && suite.ema.ema89.length > 0) {
      lines.push({
        key: "ema-89",
        color: isDark ? "rgba(203, 213, 225, 0.58)" : "#EF4444",
        data: suite.ema.ema89,
        lineWidth: isDark ? 1 : 1.5,
        lineStyle: 0,
        priceLineVisible: false,
        lastValueVisible: true,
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
  structureEvents?: unknown;
  liquidity?: unknown;
  liquiditySweeps?: LiquiditySweepResult | null;
  locale?: "vi" | "en";
  clarityMode?: IndicatorClarityMode;
  activePositionPrices?: number[];
  isDark?: boolean;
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
  const clarityMode = options.clarityMode ?? "focus";

  // Pivot Points MTF Fibonacci Segments (Pine Script Pro Section 7)
  if (indicators.pp && pivot) {
    const lastCandle = candles && candles.length > 0 ? candles[candles.length - 1] : undefined;
    const firstCandle = candles && candles.length > 0 ? candles[0] : undefined;
    const candleStep =
      candles && candles.length >= 2
        ? Math.max(60, candles[candles.length - 1]!.time - candles[candles.length - 2]!.time)
        : 300;

    // Render full pivot history so scrolling into past candles keeps all pivot periods visible
    if (pivot.history && pivot.history.length > 0) {
      const glowZones = detectHistoricalPivotZones(pivot, candles);
      const historyToRender = pivot.history;
      for (let i = 0; i < historyToRender.length; i++) {
        const h = historyToRender[i]!;
        const isCurrent = i === historyToRender.length - 1;
        const t1 = toUnixSeconds(h.startTs);
        let t2 = isCurrent && lastCandle
          ? Math.max(lastCandle.time + candleStep * 6, toUnixSeconds(h.endTs))
          : toUnixSeconds(h.endTs);

        if (t2 <= t1) {
          t2 = t1 + (candleStep * 6 || 3600);
        }

        const activeEntries: Array<{ key: string; val: number; prox?: number }> = [];
        for (const spec of PIVOT_LEVELS_SPEC) {
          const val = spec.getter(h.levels);
          if (typeof val === "number" && !isNaN(val)) {
            activeEntries.push({
              key: spec.key,
              val,
              prox: isCurrent && proxScale ? computePriceProximity(val, val, proxScale) : undefined,
            });
          }
        }
        const hasCurrentPrice =
          typeof options.currentPrice === "number" &&
          Number.isFinite(options.currentPrice) &&
          options.currentPrice > 0;
        let nearestPivotKeys: Set<string> | null = null;
        if (isCurrent && hasCurrentPrice) {
          const refPrice = options.currentPrice!;
          const above = activeEntries
            .filter((e) => e.val > refPrice)
            .sort((a, b) => a.val - b.val)
            .slice(0, 2);
          const below = activeEntries
            .filter((e) => e.val <= refPrice)
            .sort((a, b) => b.val - a.val)
            .slice(0, 2);
          nearestPivotKeys = new Set([
            ...above.map((e) => e.key),
            ...below.map((e) => e.key),
            ...activeEntries.filter((e) => (e.prox ?? 0) >= 0.72).map((e) => e.key),
          ]);
        }

        for (const spec of PIVOT_LEVELS_SPEC) {
          const val = spec.getter(h.levels);
          if (typeof val === "number" && !isNaN(val)) {
            const inGlowZone =
              !isCurrent &&
              PIVOT_CORE_KEYS.has(spec.key) &&
              glowZones.some((z) => val >= z.bottom && val <= z.top);
            const tierOpacity =
              spec.key === "P" || spec.key === "R1" || spec.key === "S1"
                ? 0.82
                : spec.key === "R2" || spec.key === "S2"
                  ? 0.58
                  : spec.key === "R3" || spec.key === "S3"
                    ? 0.42
                    : 0.26;
            const curProx =
              isCurrent && proxScale ? computePriceProximity(val, val, proxScale) : undefined;
            const curOpacity =
              curProx !== undefined
                ? curProx >= 0.65
                  ? Math.max(tierOpacity, 0.85 + 0.15 * curProx)
                  : Math.min(tierOpacity, 0.16 + 0.42 * curProx)
                : tierOpacity;
            const keepActiveLabel = isCurrent && (!nearestPivotKeys || nearestPivotKeys.has(spec.key));
            const finalOpacity = isCurrent
              ? keepActiveLabel
                ? curOpacity
                : Math.min(curOpacity, 0.16)
              : inGlowZone
                ? 0.62
                : spec.key === "P"
                  ? 0.31
                  : 0.24;
            const pivotColor = resolvePivotColor(spec, isDark);
            const priceText = formatPivotPrice(val, options.decimals);
            const isCoreHistoricalTag =
              !isCurrent &&
              (spec.key === "P" ||
                spec.key === "R1" ||
                spec.key === "S1" ||
                spec.key === "R2" ||
                spec.key === "S2" ||
                inGlowZone);
            segments.push({
              id: `pp-${h.periodKey}-${spec.key}`,
              t1,
              t2,
              y1: val,
              y2: val,
              color: pivotColor,
              lineWidth:
                curProx !== undefined
                  ? curProx >= 0.85
                    ? 1.5
                    : 1.1
                  : inGlowZone
                    ? 1.35
                    : spec.key === "P"
                      ? 1.2
                      : 1,
              lineStyle: isCurrent ? "solid" : inGlowZone ? "dashed" : "dotted",
              opacity: finalOpacity,
              fadeStart: isCurrent,
              glow: isCurrent ? (curProx !== undefined && curProx >= 0.85) : inGlowZone,
              ...(curProx !== undefined ? { proximity: curProx } : {}),
              ...(isCurrent ? { extend: "right" as const, labelLane: "analysis" as const } : {}),
              label: keepActiveLabel ? `${spec.name} ${priceText}` : undefined,
              ...(!isCurrent
                ? {
                    hoverLabel: `${spec.name} · ${h.periodKey} · ${priceText}`,
                    ...(isCoreHistoricalTag ? { inlineTag: spec.name } : {}),
                  }
                : {}),
              ...(keepActiveLabel && clarityMode !== "full" ? { compactLabel: spec.name } : {}),
              labelPosition: "right",
              labelColor: pivotColor,
              labelBgColor: isDark ? "rgba(19, 23, 34, 0.88)" : "rgba(255, 255, 255, 0.88)",
              glassBorderColor: isDark && isCurrent ? "rgba(255, 255, 255, 0.12)" : undefined,
              kind: "custom",
            });
          }
        }
      }
    } else if (typeof pivot.pivot === "number") {
      // Fallback single period
      const periodKey = pivot.basis?.periodKey ?? "current";
      const t1 = firstCandle ? firstCandle.time : Math.floor(Date.now() / 1000) - 86400;
      let t2 = lastCandle
        ? Math.max(lastCandle.time + candleStep * 6, t1 + 86400)
        : Math.floor(Date.now() / 1000) + 7200;

      if (t2 <= t1) {
        t2 = t1 + (candleStep * 6 || 3600);
      }

      const fallbackEntries: Array<{ key: string; val: number }> = [];
      for (const spec of PIVOT_LEVELS_SPEC) {
        const val = spec.getter(pivot);
        if (typeof val === "number" && !isNaN(val)) {
          fallbackEntries.push({ key: spec.key, val });
        }
      }
      const hasCurrentPrice =
        typeof options.currentPrice === "number" &&
        Number.isFinite(options.currentPrice) &&
        options.currentPrice > 0;
      let nearestPivotKeys: Set<string> | null = null;
      if (hasCurrentPrice) {
        const refPrice = options.currentPrice!;
        const above = fallbackEntries
          .filter((e) => e.val > refPrice)
          .sort((a, b) => a.val - b.val)
          .slice(0, 2);
        const below = fallbackEntries
          .filter((e) => e.val <= refPrice)
          .sort((a, b) => b.val - a.val)
          .slice(0, 2);
        nearestPivotKeys = new Set([...above.map((e) => e.key), ...below.map((e) => e.key)]);
      }

      for (const spec of PIVOT_LEVELS_SPEC) {
        const val = spec.getter(pivot);
        if (typeof val === "number" && !isNaN(val)) {
          const tierOpacity =
            spec.key === "P" || spec.key === "R1" || spec.key === "S1"
              ? 0.82
              : spec.key === "R2" || spec.key === "S2"
                ? 0.58
                : spec.key === "R3" || spec.key === "S3"
                  ? 0.42
                  : 0.26;
          const keepLabel = !nearestPivotKeys || nearestPivotKeys.has(spec.key);
          const pivotColor = resolvePivotColor(spec, isDark);
          segments.push({
            id: `pp-${periodKey}-${spec.key}`,
            t1,
            t2,
            y1: val,
            y2: val,
            color: pivotColor,
            lineWidth: 1,
            lineStyle: "solid",
            opacity: keepLabel ? tierOpacity : Math.min(tierOpacity, 0.16),
            fadeStart: true,
            extend: "right",
            labelLane: "analysis",
            label: keepLabel ? `${spec.name} ${formatPivotPrice(val, options.decimals)}` : undefined,
            ...(keepLabel && clarityMode !== "full" ? { compactLabel: spec.name } : {}),
            labelPosition: "right",
            labelColor: pivotColor,
            labelBgColor: isDark ? "rgba(19, 23, 34, 0.88)" : "rgba(255, 255, 255, 0.88)",
            glassBorderColor: isDark ? "rgba(255, 255, 255, 0.12)" : "rgba(15, 23, 42, 0.13)",
            kind: "custom",
          });
        }
      }
    }
  }
  // HTF Key Levels (PDH/PDL, 2D H/L, PWH/PWL) as Right Rays
  if (indicators.htf && suite?.htf) {
    const { pdh, pdl, d2High, d2Low, pwh, pwl } = suite.htf;
    const lastCandle = candles && candles.length > 0 ? candles[candles.length - 1] : undefined;
    const candleStep =
      candles && candles.length >= 2
        ? Math.max(60, candles[candles.length - 1]!.time - candles[candles.length - 2]!.time)
        : 300;

    const startTs = lastCandle ? lastCandle.time : Math.floor(Date.now() / 1000);
    const endTs = startTs + candleStep * 6;

    const htfItems: Array<{ key: string; name: string; val: number | undefined; color: string }> = [
      { key: "pdh", name: "PDH", val: pdh, color: isDark ? "#D99B38" : "#D97706" },
      { key: "pdl", name: "PDL", val: pdl, color: isDark ? "#D99B38" : "#D97706" },
      { key: "d2High", name: "2D High", val: d2High, color: isDark ? "#A78BFA" : "#9333EA" },
      { key: "d2Low", name: "2D Low", val: d2Low, color: isDark ? "#A78BFA" : "#9333EA" },
      { key: "pwh", name: "PWH", val: pwh, color: isDark ? "#60A5FA" : "#2563EB" },
      { key: "pwl", name: "PWL", val: pwl, color: isDark ? "#60A5FA" : "#2563EB" },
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
          lineStyle: "dashed",
          opacity: htfOpacity,
          fadeStart: true,
          glow: htfProx !== undefined && htfProx >= 0.85,
          ...(htfProx !== undefined ? { proximity: htfProx } : {}),
          extend: "right",
          labelLane: "analysis",
          label: `${item.name} ${formatPivotPrice(item.val, options.decimals)}`,
          ...(clarityMode !== "full" ? { compactLabel: item.name } : {}),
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
    const { unsweptBsl, unsweptSsl, liveSweeps, recentSweeps } = options.liquiditySweeps;
    const isEn = options.locale === "en";
    const lastCandle = candles && candles.length > 0 ? candles[candles.length - 1] : undefined;
    const candleStep =
      candles && candles.length >= 2
        ? Math.max(60, candles[candles.length - 1]!.time - candles[candles.length - 2]!.time)
        : 300;
    const rayStartFloor = lastCandle ? lastCandle.time - candleStep * 48 : 0;
    const rayEndTs = (lastCandle ? lastCandle.time : Math.floor(Date.now() / 1000)) + candleStep * 6;

    for (const pool of [...unsweptBsl, ...unsweptSsl]) {
      const isBsl = pool.side === "buy_side";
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
        ...(clarityMode !== "full" ? { compactLabel: compactTag } : {}),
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

    for (const live of liveSweeps) {
      const isBsl = live.side === "buy_side";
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

    const sweptTrails =
      options.clarityMode === "full"
        ? recentSweeps.slice(0, 6)
        : recentSweeps.slice(0, 3);
    for (const swept of sweptTrails) {
      if (swept.sweepTime == null) continue;
      const isBsl = swept.side === "buy_side";
      segments.push({
        id: `${swept.id}-swept`,
        t1: swept.originTime,
        t2: swept.sweepTime,
        y1: swept.level,
        y2: swept.level,
        color: isDark ? (isBsl ? "#FB7185" : "#10B981") : (isBsl ? "#E11D48" : "#0D9488"),
        lineWidth: 1,
        lineStyle: "dotted",
        opacity: isDark ? 0.32 : 0.48,
        endpoint: "circle",
        kind: "liquidity",
      });
    }
  }

  const merged = mergeConfluentAnalysisRays(segments, {
    atrValue: options.atrValue,
    decimals: options.decimals,
    clarityMode,
  });
  const hasActivePos = Boolean(
    options.activePositionPrices && options.activePositionPrices.some((p) => Number.isFinite(p) && p > 0),
  );
  return applyAnalysisRailBudget(merged, {
    currentPrice: options.currentPrice,
    maxPerSide: hasActivePos ? 2 : 3,
    clarityMode,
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
};

export function buildCleanBands(options: CleanBandsOptions): TradingBand[] {
  const { lines } = options;
  const isDark = options.isDark ?? true;
  if (!lines || lines.length === 0) return [];

  const upper = lines.find((l) => l.key.includes("vwap-upper"));
  const lower = lines.find((l) => l.key.includes("vwap-lower"));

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
