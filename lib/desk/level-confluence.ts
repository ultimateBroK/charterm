import type { SegmentOverlay } from "@/lib/charts/types";

export interface ConfluenceMergeOptions {
  atrValue?: number;
  decimals?: number;
}

export interface RailBudgetOptions {
  currentPrice?: number;
  maxPerSide?: number;
  activePositionPrices?: number[];
  atrValue?: number;
}

function isMergeableAnalysisRay(seg: SegmentOverlay): boolean {
  if (seg.labelLane !== "analysis") return false;
  if (seg.extend !== "right") return false;
  if (!seg.label) return false;
  if (seg.id.endsWith("-live")) return false;
  if (!Number.isFinite(seg.y1) || !Number.isFinite(seg.y2)) return false;
  return Math.abs(seg.y1 - seg.y2) < 1e-9;
}

export function getSourcePriority(seg: SegmentOverlay): number {
  if (seg.kind === "liquidity" || seg.id.startsWith("liq-")) return 4;
  if (
    seg.id === "htf-pdh" ||
    seg.id === "htf-pdl" ||
    seg.id === "htf-pwh" ||
    seg.id === "htf-pwl"
  ) {
    return 3;
  }
  if (seg.id === "htf-d2High" || seg.id === "htf-d2Low") return 2.4;
  if (seg.id.startsWith("pp-")) {
    if (seg.id.endsWith("-P") || seg.id.endsWith("-R1") || seg.id.endsWith("-S1")) {
      return 2.2;
    }
    return 1;
  }
  return 1.5;
}

export function stripTrailingPrice(label: string): string {
  const trimmed = label.trim();
  const stripped = trimmed
    .replace(/\s+\d+(?:\.\d+)?(?:\s*\([+-]?\d+(?:\.\d+)?%?\))?$/, "")
    .trim();
  return stripped || trimmed;
}

function extractTrailingDelta(label?: string): string | null {
  if (!label) return null;
  const match = label.trim().match(/(\([+-]?\d+(?:\.\d+)?%?\))$/);
  return match ? match[1]! : null;
}

function formatPriceValue(val: number, decimals?: number): string {
  if (typeof decimals === "number") return val.toFixed(decimals);
  if (val >= 1000) return val.toFixed(2);
  if (val >= 10) return val.toFixed(3);
  return val.toFixed(5);
}

/**
 * Merges right-extended analysis rays (Liquidity BSL/SSL, HTF PDH/PDL/2D/PW, Fibonacci Pivots)
 * sitting at the same or near-identical institutional price into one confluent ray.
 */
export function mergeConfluentAnalysisRays(
  segments: SegmentOverlay[],
  options: ConfluenceMergeOptions = {},
): SegmentOverlay[] {
  if (segments.length <= 1) {
    return segments;
  }

  const candidates: Array<{ seg: SegmentOverlay; index: number }> = [];
  const passthrough: Array<{ seg: SegmentOverlay; index: number }> = [];

  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i]!;
    if (isMergeableAnalysisRay(seg)) {
      candidates.push({ seg, index: i });
    } else {
      passthrough.push({ seg, index: i });
    }
  }

  if (candidates.length <= 1) return segments;

  candidates.sort((a, b) => a.seg.y1 - b.seg.y1);
  const midPrice = candidates[Math.floor(candidates.length / 2)]!.seg.y1;
  const safeAtr =
    typeof options.atrValue === "number" &&
    Number.isFinite(options.atrValue) &&
    options.atrValue > 0
      ? options.atrValue
      : 0;
  const tol = Math.max(safeAtr * 0.14, Math.abs(midPrice) * 0.00045);
  const maxSpan = tol * 1.6;

  const clusters: Array<typeof candidates> = [];
  let current: typeof candidates = [candidates[0]!];
  for (let i = 1; i < candidates.length; i++) {
    const item = candidates[i]!;
    const prev = current[current.length - 1]!;
    if (
      item.seg.y1 - prev.seg.y1 <= tol &&
      item.seg.y1 - current[0]!.seg.y1 <= maxSpan
    ) {
      current.push(item);
    } else {
      clusters.push(current);
      current = [item];
    }
  }
  clusters.push(current);

  const mergedEntries: Array<{ seg: SegmentOverlay; index: number }> = [];
  for (const cluster of clusters) {
    if (cluster.length === 1) {
      const entry = cluster[0]!;
      if (!entry.seg.compactLabel && entry.seg.label) {
        mergedEntries.push({
          index: entry.index,
          seg: {
            ...entry.seg,
            compactLabel: stripTrailingPrice(entry.seg.label),
          },
        });
      } else {
        mergedEntries.push(entry);
      }
      continue;
    }

    const ranked = [...cluster].sort((a, b) => {
      const priDiff = getSourcePriority(b.seg) - getSourcePriority(a.seg);
      if (priDiff !== 0) return priDiff;
      const proxDiff = (b.seg.proximity ?? 0) - (a.seg.proximity ?? 0);
      if (Math.abs(proxDiff) > 1e-6) return proxDiff;
      return a.index - b.index;
    });

    const primary = ranked[0]!;
    const tags: string[] = [];
    const tagTokenSets: Array<Set<string>> = [];
    for (const entry of ranked) {
      const tag = stripTrailingPrice(entry.seg.label ?? "");
      if (!tag) continue;
      const candidateTokens = new Set(tag.toUpperCase().split(/\s+/).filter(Boolean));
      const alreadyCovered = tagTokenSets.some((exTokens) => {
        const candidateInExisting = [...candidateTokens].every((tok) => exTokens.has(tok));
        const existingInCandidate = [...exTokens].every((tok) => candidateTokens.has(tok));
        return candidateInExisting || existingInCandidate;
      });
      if (!alreadyCovered) {
        tags.push(tag);
        tagTokenSets.push(candidateTokens);
      }
    }

    const visibleTags = tags.slice(0, 2);
    const hasExtraOverflow = tags.length > 2 || (visibleTags.length === 2 && cluster.length > 2);
    const suffixCount = hasExtraOverflow ? ` +${cluster.length - 2}` : "";
    const tagStr = visibleTags.join(" · ") + suffixCount;
    const priceStr = formatPriceValue(primary.seg.y1, options.decimals);

    const bestProximity = Math.max(...cluster.map((c) => c.seg.proximity ?? 0));
    const baseOpacity = primary.seg.opacity ?? 0.78;
    const primaryDelta = extractTrailingDelta(primary.seg.label);
    const compactWithDelta = primaryDelta ? `${tagStr} ${primaryDelta}` : tagStr;

    mergedEntries.push({
      index: primary.index,
      seg: {
        ...primary.seg,
        label: `${tagStr} ${priceStr}`,
        compactLabel: compactWithDelta,
        confluenceCount: cluster.length,
        proximity: primary.seg.proximity !== undefined ? bestProximity : undefined,
        opacity: Number(Math.min(1, baseOpacity + 0.12).toFixed(2)),
        glow: primary.seg.glow || bestProximity >= 0.72,
      },
    });
  }

  return [...passthrough, ...mergedEntries]
    .sort((a, b) => a.index - b.index)
    .map((entry) => entry.seg);
}

/**
 * Keeps all merged analysis rays visible so no critical HTF / Liquidity / EQ level is ever dropped.
 * Boosts confluent rays (confluenceCount >= 2) and, when active position prices exist,
 * softens non-SL/TP-adjacent rays so active trade management stays effortless without hiding levels.
 */
export function applyAnalysisRailBudget(
  segments: SegmentOverlay[],
  options: RailBudgetOptions = {},
): SegmentOverlay[] {
  const { currentPrice } = options;
  const validPosPrices = (options.activePositionPrices ?? []).filter(
    (p) => typeof p === "number" && Number.isFinite(p) && p > 0,
  );
  const hasActivePos = validPosPrices.length > 0;

  if (!(typeof currentPrice === "number" && Number.isFinite(currentPrice) && currentPrice > 0)) {
    return segments;
  }

  const safeAtr =
    typeof options.atrValue === "number" && Number.isFinite(options.atrValue) && options.atrValue > 0
      ? options.atrValue
      : 0;
  const posTol = Math.max(safeAtr * 0.8, currentPrice * 0.002);

  return segments.map((seg) => {
    if (!isMergeableAnalysisRay(seg)) return seg;
    if (hasActivePos) {
      const nearPos = validPosPrices.some((p) => Math.abs(seg.y1 - p) <= posTol);
      if (!nearPos) {
        return {
          ...seg,
          opacity: Number(Math.max(0.24, (seg.opacity ?? 0.78) * 0.58).toFixed(2)),
          glow: false,
        };
      }
    }
    return seg;
  });
}
