import type { TradingCandle } from "@/lib/charts/types";
import type { DeskIndicatorSuite } from "@/lib/desk/types";
import { getPipMetrics } from "@/lib/common/formatting";
import { toUnixSeconds } from "@/lib/forex/candle";
import { TIMEFRAME_SECONDS, normalizeTimeframe } from "@/lib/forex/candle-aggregator";
import type {
  CleanBoxesSmcData,
  CleanPivotData,
  HistoricalPivotZone,
  ProximityScale,
  SmcTaggedBlock,
} from "./types";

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

export function isMacroTimeframe(timeframe?: string): boolean {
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

export function isDailyTimeframe(timeframe?: string): boolean {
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


export function blocksOverlapVertically(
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

export function isBlockInPriceZone(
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
export function deduplicateSameSideSmc<T extends SmcTaggedBlock>(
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

export const PIVOT_LEVELS_SPEC: Array<{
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

export function formatPivotPrice(val: number, forcedDecimals?: number): string {
  if (typeof forcedDecimals === "number") {
    return val.toFixed(forcedDecimals);
  }
  if (val >= 1000) return val.toFixed(2);
  if (val >= 10) return val.toFixed(3);
  return val.toFixed(5);
}

export const PIVOT_CORE_KEYS = new Set(["P", "R1", "S1", "R2", "S2", "R3", "S3"]);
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


export function resolvePivotColor(spec: { key: string; color: string }, isDark: boolean): string {
  if (isDark) return spec.color;
  if (spec.key === "P") return "#EA580C";
  if (spec.key === "R1") return "#2563EB";
  if (spec.key === "R2") return "#0284C7";
  if (spec.key.startsWith("R")) return "#4F46E5";
  if (spec.key === "S1") return "#DC2626";
  if (spec.key === "S2") return "#E11D48";
  return "#9333EA";
}
