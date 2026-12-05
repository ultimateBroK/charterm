import type { TradingCandle } from "@/lib/charts/types";

export type ReachableCorridor = {
  currentPrice: number;
  atrRef: number;
  recentSpan: number;
  reachableDist: number;
  highlightDist: number;
};

export type ZoneReactionTier = "A+" | "A" | "B" | "C";

export type ZoneReactionGrade = {
  score: number;
  tier: ZoneReactionTier;
  isHighReaction: boolean;
  isInstitutional: boolean;
  shouldRender: boolean;
  visualProximity: number;
  reasonsEn: string[];
  reasonsVi: string[];
};

/**
 * Builds a scale-invariant reachable corridor around `currentPrice` so indicators
 * keep every zone price can realistically touch in upcoming sessions while ignoring
 * obsolete historical outliers far outside the active volatility envelope.
 */
export function computeReachableCorridor(
  currentPrice?: number,
  candles?: TradingCandle[],
  atrValue?: number,
): ReachableCorridor | null {
  if (!(typeof currentPrice === "number" && Number.isFinite(currentPrice) && currentPrice > 0)) {
    return null;
  }

  const recent = candles && candles.length > 0 ? candles.slice(-160) : [];
  let recentMin = Infinity;
  let recentMax = -Infinity;
  for (const c of recent) {
    if (c.low < recentMin) recentMin = c.low;
    if (c.high > recentMax) recentMax = c.high;
  }
  const recentSpan = recentMax > recentMin ? recentMax - recentMin : 0;
  const atrRef =
    typeof atrValue === "number" && Number.isFinite(atrValue) && atrValue > 0
      ? atrValue
      : recentSpan > 0
        ? recentSpan / 16
        : currentPrice * 0.002;

  const highlightDist = Math.max(atrRef * 4.5, recentSpan * 0.38, currentPrice * 0.0015);
  const reachableDist = Math.max(atrRef * 14, recentSpan * 1.15, currentPrice * 0.006);

  return {
    currentPrice,
    atrRef,
    recentSpan,
    reachableDist,
    highlightDist,
  };
}

export function distanceToPriceRange(
  low: number,
  high: number,
  currentPrice: number,
): number {
  const lo = Math.min(low, high);
  const hi = Math.max(low, high);
  if (currentPrice >= lo && currentPrice <= hi) return 0;
  return Math.min(Math.abs(currentPrice - hi), Math.abs(currentPrice - lo));
}

/**
 * Checks whether a price zone is realistically reachable and directionally valid
 * (bull demand/support sits at or below price; bear supply/resistance sits at or above price,
 * allowing a +0.65 ATR retest overlap around currentPrice).
 */
export function isZoneReachable(
  bottom: number,
  top: number,
  corridor: ReachableCorridor | null,
  direction?: "bull" | "bear",
): boolean {
  if (!corridor) return true;
  const lo = Math.min(bottom, top);
  const hi = Math.max(bottom, top);
  const dist = distanceToPriceRange(lo, hi, corridor.currentPrice);
  if (dist > corridor.reachableDist) return false;

  const retestPad = corridor.atrRef * 0.65;
  if (direction === "bull" && lo > corridor.currentPrice + retestPad) {
    return false;
  }
  if (direction === "bear" && hi < corridor.currentPrice - retestPad) {
    return false;
  }
  return true;
}

export type ZoneScoringContext = {
  corridor: ReachableCorridor | null;
  confluenceLevels?: number[];
  confluenceBands?: Array<{ bottom: number; top: number }>;
};

function inspectExternalConfluence(
  bottom: number,
  top: number,
  ctx: ZoneScoringContext,
): { hasLevel: boolean; hasBand: boolean } {
  const atr = ctx.corridor?.atrRef ?? Math.max(Math.abs(top - bottom), 1e-6);
  const tol = atr * 0.35;
  const lo = Math.min(bottom, top) - tol;
  const hi = Math.max(bottom, top) + tol;

  let hasLevel = false;
  if (ctx.confluenceLevels) {
    for (const lv of ctx.confluenceLevels) {
      if (Number.isFinite(lv) && lv >= lo && lv <= hi) {
        hasLevel = true;
        break;
      }
    }
  }

  let hasBand = false;
  if (ctx.confluenceBands) {
    for (const band of ctx.confluenceBands) {
      const bLo = Math.min(band.bottom, band.top);
      const bHi = Math.max(band.bottom, band.top);
      if (bLo <= hi && bHi >= lo) {
        hasBand = true;
        break;
      }
    }
  }

  return { hasLevel, hasBand };
}

function gradeFromScore(
  score: number,
  bottom: number,
  top: number,
  corridor: ReachableCorridor | null,
  priceInside: boolean,
  reasonsEn: string[],
  reasonsVi: string[],
): ZoneReactionGrade {
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  const tier: ZoneReactionTier =
    clamped >= 80 ? "A+" : clamped >= 65 ? "A" : clamped >= 48 ? "B" : "C";

  // Keep institutional A+/A and credible B zones; prune noisy Tier C unless price is actively inside
  const shouldRender = tier !== "C" || priceInside;

  let baseProx =
    tier === "A+" ? 0.96 : tier === "A" ? 0.87 : tier === "B" ? 0.56 : 0.34;
  if (corridor) {
    const dist = distanceToPriceRange(bottom, top, corridor.currentPrice);
    if (dist === 0) {
      baseProx = 1.0;
    } else if (dist <= corridor.highlightDist) {
      baseProx = Math.min(1, baseProx + 0.05);
    } else if (dist > corridor.reachableDist * 0.72) {
      baseProx = Math.max(0.28, baseProx - 0.1);
    }
  }

  return {
    score: clamped,
    tier,
    isHighReaction: tier === "A+" || tier === "A",
    isInstitutional: tier === "A+",
    shouldRender,
    visualProximity: Number(baseProx.toFixed(3)),
    reasonsEn,
    reasonsVi,
  };
}

/**
 * Formats unmistakable grade/score/reason labels for chart boxes and hover readouts.
 */
export function formatZoneQualityLabels(params: {
  title: string;
  shortTag: string;
  grade: ZoneReactionGrade;
  isEn: boolean;
  priceInside?: boolean;
  midlineSummary?: string;
}): {
  label: string;
  compactLabel: string;
  hoverLabel: string;
} {
  const { title, shortTag, grade, isEn, priceInside, midlineSummary } = params;
  const reasons = isEn ? grade.reasonsEn : grade.reasonsVi;
  const reasonText = reasons.length > 0 ? reasons.join(" + ") : isEn ? "Active" : "Hoạt động";

  let label: string;
  let compactLabel: string;
  if (grade.tier === "A+" || grade.tier === "A") {
    label = `${title} ★ ${grade.tier} (${grade.score})`;
    compactLabel = `${shortTag} ★${grade.score}`;
  } else if (grade.tier === "B") {
    label = `${title} · B (${grade.score})`;
    compactLabel = `${shortTag} B${grade.score}`;
  } else if (priceInside) {
    label = `${title} · ${isEn ? "Retest" : "Đang test"}`;
    compactLabel = `${shortTag} ${grade.score}`;
  } else {
    label = `${title} (${grade.score})`;
    compactLabel = `${shortTag} ${grade.score}`;
  }

  const hoverParts = [`${title} · ${grade.tier} ${grade.score}/100`, reasonText];
  if (midlineSummary) hoverParts.push(midlineSummary);

  return {
    label,
    compactLabel,
    hoverLabel: hoverParts.join(" · "),
  };
}

/**
 * Scores SMC zones (OB / Breaker / FVG) by real reaction probability:
 * freshness, displacement, FVG imbalance, cross-school confluence, and touch proximity.
 */
export function scoreSmcZoneReaction(
  zone: {
    bottom: number;
    top: number;
    mitigated?: boolean;
    isBreaker?: boolean;
    displacement?: boolean;
    hasFvg?: boolean;
    qualified?: boolean;
    gapAtr?: number;
    impulseAtr?: number;
    kind?: "ob" | "breaker" | "fvg";
  },
  ctx: ZoneScoringContext,
): ZoneReactionGrade {
  let score = 0;
  const reasonsEn: string[] = [];
  const reasonsVi: string[] = [];
  const priceInside =
    ctx.corridor != null &&
    ctx.corridor.currentPrice >= Math.min(zone.bottom, zone.top) &&
    ctx.corridor.currentPrice <= Math.max(zone.bottom, zone.top);

  const isStandaloneFvg = zone.kind === "fvg";
  if (!zone.mitigated) {
    score += isStandaloneFvg ? 28 : 30;
    reasonsEn.push("Fresh");
    reasonsVi.push("Chưa chạm");
  } else if (priceInside) {
    score += 22;
    reasonsEn.push("Retest");
    reasonsVi.push("Đang chạm");
  }

  if (zone.displacement || (zone.impulseAtr != null && zone.impulseAtr >= 1.15)) {
    score += 22;
    reasonsEn.push("Impulse");
    reasonsVi.push("Xung lực");
  }
  if (zone.hasFvg || (isStandaloneFvg && zone.qualified)) {
    score += 18;
    reasonsEn.push("FVG");
    reasonsVi.push("FVG");
  }
  if (zone.isBreaker) {
    score += 18;
    reasonsEn.push("Flip");
    reasonsVi.push("Đảo chiều");
  }

  const conf = inspectExternalConfluence(zone.bottom, zone.top, ctx);
  if (conf.hasLevel || conf.hasBand) {
    score += 22;
    if (conf.hasLevel && conf.hasBand) {
      reasonsEn.push("HTF + POI");
      reasonsVi.push("Hợp lưu HTF+POI");
    } else if (conf.hasLevel) {
      reasonsEn.push("HTF");
      reasonsVi.push("Hợp lưu HTF");
    } else {
      reasonsEn.push("S/R Overlap");
      reasonsVi.push("Trùng S/R");
    }
  }

  if (ctx.corridor) {
    const distAtr =
      distanceToPriceRange(zone.bottom, zone.top, ctx.corridor.currentPrice) /
      ctx.corridor.atrRef;
    if (distAtr <= 3) {
      score += 14;
      reasonsEn.push("Near");
      reasonsVi.push("Sát giá");
    } else if (distAtr <= 6) {
      score += 8;
    } else if (distAtr <= 14) {
      score += 3;
    }
  } else {
    score += 8;
  }

  return gradeFromScore(
    score,
    zone.bottom,
    zone.top,
    ctx.corridor,
    priceInside,
    reasonsEn,
    reasonsVi,
  );
}

/**
 * Scores Support / Resistance zones by reaction probability:
 * multi-touch count, AIO institutional breakout origin, cross-school confluence, and touch proximity.
 */
export function scoreSrZoneReaction(
  zone: {
    bottom: number;
    top: number;
    touches?: number;
    hasAioOrigin?: boolean;
  },
  ctx: ZoneScoringContext,
): ZoneReactionGrade {
  let score = 0;
  const reasonsEn: string[] = [];
  const reasonsVi: string[] = [];
  const priceInside =
    ctx.corridor != null &&
    ctx.corridor.currentPrice >= Math.min(zone.bottom, zone.top) &&
    ctx.corridor.currentPrice <= Math.max(zone.bottom, zone.top);

  const touches = zone.touches ?? 1;
  if (touches >= 3) {
    score += 44;
    reasonsEn.push(`${touches} Touches`);
    reasonsVi.push(`${touches} lần chạm`);
  } else if (touches === 2) {
    score += 22;
    reasonsEn.push("2 Touches");
    reasonsVi.push("2 lần chạm");
  } else {
    score += 10;
    reasonsEn.push("1 Touch");
    reasonsVi.push("1 lần chạm");
  }

  if (zone.hasAioOrigin) {
    score += 20;
    reasonsEn.push("AIO Break");
    reasonsVi.push("Phá AIO");
  }

  const conf = inspectExternalConfluence(zone.bottom, zone.top, ctx);
  if (conf.hasLevel || conf.hasBand) {
    score += 27;
    if (conf.hasLevel && conf.hasBand) {
      reasonsEn.push("HTF + SMC");
      reasonsVi.push("Hợp lưu HTF+SMC");
    } else if (conf.hasLevel) {
      reasonsEn.push("HTF");
      reasonsVi.push("Hợp lưu HTF");
    } else {
      reasonsEn.push("SMC POI");
      reasonsVi.push("Trùng OB/FVG");
    }
  }

  if (ctx.corridor) {
    const distAtr =
      distanceToPriceRange(zone.bottom, zone.top, ctx.corridor.currentPrice) /
      ctx.corridor.atrRef;
    if (distAtr <= 3) {
      score += 18;
      reasonsEn.push("Near");
      reasonsVi.push("Sát giá");
    } else if (distAtr <= 6) {
      score += 11;
    } else if (distAtr <= 14) {
      score += 5;
    }
  } else {
    score += 10;
  }

  return gradeFromScore(
    score,
    zone.bottom,
    zone.top,
    ctx.corridor,
    priceInside,
    reasonsEn,
    reasonsVi,
  );
}
