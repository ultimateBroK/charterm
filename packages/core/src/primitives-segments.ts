import {
  logicalToScreenX,
  logicalToTime,
  priceToScreenY,
  safeRoundRect,
  snap,
  timeToLogical,
} from "./spatial-math";

function getSegmentClusterPriority(seg: SegmentOverlay): number {
  if (typeof seg.priority === "number" && Number.isFinite(seg.priority)) {
    return seg.priority;
  }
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
    return seg.id.endsWith("-P") || seg.id.endsWith("-R1") || seg.id.endsWith("-S1") ? 2.2 : 1;
  }
  return 1.5;
}

function stripTrailingPrice(label: string): string {
  const trimmed = label.trim();
  const stripped = trimmed.replace(/\s+\d+(?:\.\d+)?$/, "").trim();
  return stripped || trimmed;
}
import type {
  AuroraTheme,
  BandOverlay,
  PolylineOverlay,
  SegmentOverlay,
  ViewportState,
} from "./types";
import {
  DASH_DASHED,
  DASH_DOTTED,
  getScaledFont,
  LABEL_FONT,
  LABEL_HEIGHT,
  LABEL_PRIORITY,
  LABEL_RADIUS,
  measureFlatLabel,
  measureTextWidthCached,
  submitFlatLabel,
  submitLabel,
} from "./label-layer";
import {
  colorToRgba,
  computeRightMarginBounds,
  drawArrowhead,
  findTimeBounds,
  isDarkSurfaceColor,
  POS_LANE_RESERVE_PX,
  RIGHT_RAIL_MIN_PX,
  shouldRenderZoomedOutLineChart,
} from "./primitives-utils";

/**
 * Renders Bands / Cloud fills between two data series (e.g. Bollinger Bands).
 */
export function renderBands(
  ctx: CanvasRenderingContext2D,
  bands: BandOverlay[] | undefined,
  viewport: ViewportState,
  times: Float64Array,
  mainPlotHeight: number,
  options?: { fastPass?: boolean; isDark?: boolean },
): void {
  if (!bands || bands.length === 0) return;
  const { plotWidth } = viewport.dimensions;

  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, plotWidth, mainPlotHeight);
  ctx.clip();

  const fromTime = logicalToTime(viewport.logicalRange.from - 2, times);
  const toTime = logicalToTime(viewport.logicalRange.to + 2, times);

  for (const band of bands) {
    if (!band.upperData?.length || !band.lowerData?.length) continue;

    const [upperStart, upperEnd] = findTimeBounds(band.upperData, fromTime, toTime);
    const [lowerStart, lowerEnd] = findTimeBounds(band.lowerData, fromTime, toTime);

    const maxVertices = Math.max(200, Math.ceil(plotWidth * 2));
    const sampleSide = (
      data: Array<{ time: number; value: number }>,
      sIdx: number,
      eIdx: number,
    ): { xs: number[]; ys: number[]; minY: number; maxY: number } => {
      const xs: number[] = [];
      const ys: number[] = [];
      let minYBound = Infinity;
      let maxYBound = -Infinity;
      if (sIdx > eIdx) return { xs, ys, minY: minYBound, maxY: maxYBound };

      let idxOffset = 0;
      const firstPt = data[sIdx];
      if (firstPt && Number.isFinite(firstPt.time)) {
        idxOffset = Math.round(timeToLogical(firstPt.time, times)) - sIdx;
      }

      const count = eIdx - sIdx + 1;
      if (count <= maxVertices) {
        for (let i = sIdx; i <= eIdx; i++) {
          const pt = data[i];
          if (!pt) continue;
          const hintIdx = i + idxOffset;
          const logical =
            hintIdx >= 0 && hintIdx < times.length && times[hintIdx] === pt.time
              ? hintIdx
              : timeToLogical(pt.time, times);
          const x = logicalToScreenX(logical, viewport.logicalRange, plotWidth);
          const y = priceToScreenY(pt.value, viewport.priceRange, mainPlotHeight);
          if (Number.isFinite(x) && Number.isFinite(y)) {
            xs.push(x);
            ys.push(y);
            if (y < minYBound) minYBound = y;
            if (y > maxYBound) maxYBound = y;
          }
        }
        return { xs, ys, minY: minYBound, maxY: maxYBound };
      }

      const bucketPx = 0.5;
      let curBucket = -Infinity;
      let bMinX = 0;
      let bMinY = 0;
      let bMinI = -1;
      let bMaxX = 0;
      let bMaxY = 0;
      let bMaxI = -1;

      const flush = () => {
        if (bMinI === -1) return;
        if (bMinI === bMaxI) {
          xs.push(bMinX);
          ys.push(bMinY);
        } else if (bMinI < bMaxI) {
          xs.push(bMinX, bMaxX);
          ys.push(bMinY, bMaxY);
        } else {
          xs.push(bMaxX, bMinX);
          ys.push(bMaxY, bMinY);
        }
        bMinI = -1;
        bMaxI = -1;
      };

      for (let i = sIdx; i <= eIdx; i++) {
        const pt = data[i];
        if (!pt) continue;
        const hintIdx = i + idxOffset;
        const logical =
          hintIdx >= 0 && hintIdx < times.length && times[hintIdx] === pt.time
            ? hintIdx
            : timeToLogical(pt.time, times);
        const x = logicalToScreenX(logical, viewport.logicalRange, plotWidth);
        const y = priceToScreenY(pt.value, viewport.priceRange, mainPlotHeight);
        if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
        if (y < minYBound) minYBound = y;
        if (y > maxYBound) maxYBound = y;

        const bucket = Math.floor(x / bucketPx);
        if (bucket !== curBucket) {
          flush();
          curBucket = bucket;
        }
        if (bMinI === -1 || y < bMinY) {
          bMinX = x;
          bMinY = y;
          bMinI = i;
        }
        if (bMaxI === -1 || y > bMaxY) {
          bMaxX = x;
          bMaxY = y;
          bMaxI = i;
        }
      }
      flush();
      return { xs, ys, minY: minYBound, maxY: maxYBound };
    };

    const upper = sampleSide(band.upperData, upperStart, upperEnd);
    const lower = sampleSide(band.lowerData, lowerStart, lowerEnd);

    if (upper.xs.length >= 2 && lower.xs.length >= 2) {
      ctx.save();
      let fillStyle: string | CanvasGradient = band.color;
      if (!options?.fastPass && typeof ctx.createLinearGradient === "function") {
        const bandMinY = Math.min(upper.minY, lower.minY);
        const bandMaxY = Math.max(upper.maxY, lower.maxY);
        if (Number.isFinite(bandMinY) && Number.isFinite(bandMaxY) && bandMaxY - bandMinY > 2) {
          const grad = ctx.createLinearGradient(0, bandMinY, 0, bandMaxY);
          if (grad && typeof grad.addColorStop === "function") {
            const outerA = options?.isDark === false ? 0.095 : 0.085;
            const innerA = options?.isDark === false ? 0.018 : 0.015;
            grad.addColorStop(0, colorToRgba(band.color, outerA));
            grad.addColorStop(0.5, colorToRgba(band.color, innerA));
            grad.addColorStop(1, colorToRgba(band.color, outerA));
            fillStyle = grad;
          }
        }
      }
      ctx.fillStyle = fillStyle;
      ctx.beginPath();
      ctx.moveTo(upper.xs[0]!, upper.ys[0]!);
      for (let i = 1; i < upper.xs.length; i++) {
        ctx.lineTo(upper.xs[i]!, upper.ys[i]!);
      }
      for (let i = lower.xs.length - 1; i >= 0; i--) {
        ctx.lineTo(lower.xs[i]!, lower.ys[i]!);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  ctx.restore();
}

/**
 * Renders Polylines (Zigzag swings, Market Structure steps).
 */
export function renderPolylines(
  ctx: CanvasRenderingContext2D,
  polylines: PolylineOverlay[] | undefined,
  viewport: ViewportState,
  times: Float64Array,
  mainPlotHeight: number,
): void {
  if (!polylines || polylines.length === 0) return;
  const { plotWidth } = viewport.dimensions;

  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, plotWidth, mainPlotHeight);
  ctx.clip();

  for (const poly of polylines) {
    if (!poly.points || poly.points.length < 2) continue;

    const screenPts: Array<{
      x: number;
      y: number;
      label?: string;
      labelPosition?: "above" | "below";
    }> = [];

    for (const pt of poly.points) {
      let logical: number | null = null;
      if (pt.x != null) logical = pt.x;
      else if (pt.time != null) logical = timeToLogical(pt.time, times);

      if (logical == null) continue;
      const x = logicalToScreenX(logical, viewport.logicalRange, plotWidth);
      const y = priceToScreenY(pt.price, viewport.priceRange, mainPlotHeight);
      if (Number.isFinite(x) && Number.isFinite(y)) {
        screenPts.push({
          x,
          y,
          label: pt.label,
          labelPosition: pt.labelPosition,
        });
      }
    }

    if (screenPts.length < 2) continue;

    ctx.save();
    if (poly.fillColor) {
      ctx.fillStyle = poly.fillColor;
      ctx.beginPath();
      ctx.moveTo(screenPts[0]!.x, screenPts[0]!.y);
      for (let i = 1; i < screenPts.length; i++) {
        ctx.lineTo(screenPts[i]!.x, screenPts[i]!.y);
      }
      ctx.closePath();
      ctx.fill();
    }

    ctx.strokeStyle = poly.color;
    ctx.lineWidth = poly.lineWidth || 1.5;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    const dash = poly.lineStyle === "dashed" ? [4, 3] : poly.lineStyle === "dotted" ? [2, 2] : [];
    ctx.setLineDash(dash);

    ctx.beginPath();
    ctx.moveTo(screenPts[0]!.x, screenPts[0]!.y);
    if (poly.smooth && screenPts.length >= 3) {
      for (let i = 1; i < screenPts.length - 1; i++) {
        const midX = (screenPts[i]!.x + screenPts[i + 1]!.x) / 2;
        const midY = (screenPts[i]!.y + screenPts[i + 1]!.y) / 2;
        ctx.quadraticCurveTo(screenPts[i]!.x, screenPts[i]!.y, midX, midY);
      }
      const last = screenPts[screenPts.length - 1]!;
      ctx.lineTo(last.x, last.y);
    } else {
      for (let i = 1; i < screenPts.length; i++) {
        ctx.lineTo(screenPts[i]!.x, screenPts[i]!.y);
      }
    }
    ctx.stroke();
    ctx.setLineDash([]);

    if (poly.endpoint === "arrow_right" && screenPts.length >= 2) {
      const a = screenPts[screenPts.length - 2]!;
      const b = screenPts[screenPts.length - 1]!;
      ctx.fillStyle = poly.color;
      drawArrowhead(ctx, a.x, a.y, b.x, b.y, 8);
    }

    if (poly.label && screenPts.length > 0) {
      const anchor = screenPts[0]!;
      if (anchor.x >= -40 && anchor.x <= plotWidth + 40 && anchor.y >= 0 && anchor.y <= mainPlotHeight) {
        submitFlatLabel(ctx, poly.label, Math.max(4, anchor.x + 6), Math.max(4, anchor.y - LABEL_HEIGHT - 4), LABEL_PRIORITY.ote, {
          color: poly.color,
          background: "rgba(10, 12, 16, 0.78)",
          border: colorToRgba(poly.color, 0.35),
        });
      }
    }

    // Draw swing labels ("HH", "HL", "LH", "LL")
    for (const sp of screenPts) {
      if (!sp.label) continue;
      if (sp.x < -20 || sp.x > plotWidth + 20) continue;
      if (sp.y < 0 || sp.y > mainPlotHeight) continue;

      const { w: bw } = measureFlatLabel(ctx, sp.label, {});
      const bh = LABEL_HEIGHT;
      const bx = sp.x - bw / 2;
      const by = sp.labelPosition === "below" ? sp.y + 4 : sp.y - bh - 4;
      submitFlatLabel(ctx, sp.label, bx, by, LABEL_PRIORITY.swing, {
        color: poly.color,
        background: null,
      });
    }
    ctx.restore();
  }

  ctx.restore();
}

export interface RailClusterCandidate {
  index: number;
  y: number;
  seg: SegmentOverlay;
}

export interface RailClusterResolution {
  labelOverrides: Map<number, string>;
  suppressedIndices: Set<number>;
}

const segTagTokenCache = new WeakMap<
  SegmentOverlay,
  { tag: string; tokens: Set<string> }
>();

function getSegmentTagTokens(seg: SegmentOverlay, tag: string): Set<string> {
  const cached = segTagTokenCache.get(seg);
  if (cached && cached.tag === tag) return cached.tokens;
  const tokens = new Set(tag.toUpperCase().split(/\s+/).filter(Boolean));
  segTagTokenCache.set(seg, { tag, tokens });
  return tokens;
}

/**
 * Clusters right-extended analysis rail segments that sit within `minGapPx`
 * vertically on screen so overlapping pills collapse into one combined badge.
 */
export function clusterRightRailAnalysisSegments(
  candidates: RailClusterCandidate[],
  minGapPx = 24,
): RailClusterResolution {
  const labelOverrides = new Map<number, string>();
  const suppressedIndices = new Set<number>();
  if (candidates.length <= 1) return { labelOverrides, suppressedIndices };

  const sorted = [...candidates].sort((a, b) => a.y - b.y);
  const maxSpan = Math.round(minGapPx * 1.45);
  const clusters: RailClusterCandidate[][] = [];
  let current: RailClusterCandidate[] = [sorted[0]!];

  for (let i = 1; i < sorted.length; i++) {
    const item = sorted[i]!;
    const prev = current[current.length - 1]!;
    if (item.y - prev.y < minGapPx && item.y - current[0]!.y <= maxSpan) {
      current.push(item);
    } else {
      clusters.push(current);
      current = [item];
    }
  }
  clusters.push(current);

  for (const cluster of clusters) {
    if (cluster.length < 2) continue;

    const ranked = [...cluster].sort((a, b) => {
      const priDiff = getSegmentClusterPriority(b.seg) - getSegmentClusterPriority(a.seg);
      if (priDiff !== 0) return priDiff;
      const proxDiff = (b.seg.proximity ?? 0) - (a.seg.proximity ?? 0);
      if (Math.abs(proxDiff) > 1e-6) return proxDiff;
      const confDiff = (b.seg.confluenceCount ?? 1) - (a.seg.confluenceCount ?? 1);
      if (confDiff !== 0) return confDiff;
      return a.index - b.index;
    });

    const primary = ranked[0]!;
    const tags: string[] = [];
    const tagTokenSets: Array<Set<string>> = [];
    for (const entry of ranked) {
      const rawTag = entry.seg.compactLabel || stripTrailingPrice(entry.seg.label ?? "");
      const tag = rawTag.trim();
      if (!tag) continue;
      const candidateTokens = getSegmentTagTokens(entry.seg, tag);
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
    const combinedTag = visibleTags.join(" · ") + suffixCount;
    if (combinedTag) {
      labelOverrides.set(primary.index, combinedTag);
    }

    for (let i = 1; i < ranked.length; i++) {
      suppressedIndices.add(ranked[i]!.index);
    }
  }

  return { labelOverrides, suppressedIndices };
}

function isAnalysisRailSegment(seg: SegmentOverlay): boolean {
  if (seg.labelLane === "inline") return false;
  const isPosSeg = seg.labelLane === "position" || Boolean(seg.id?.startsWith("pos-"));
  if (isPosSeg) return false;
  return (
    seg.labelLane === "analysis" ||
    seg.kind === "liquidity" ||
    Boolean(seg.id?.startsWith("htf-")) ||
    Boolean(seg.id?.startsWith("pp-"))
  );
}

/**
 * Renders Segments, Rays, and Arrows (BOS, CHoCH, MSS, Liquidity Pools).
 */
export function renderSegments(
  ctx: CanvasRenderingContext2D,
  segments: SegmentOverlay[] | undefined,
  viewport: ViewportState,
  times: Float64Array,
  mainPlotHeight: number,
  theme?: AuroraTheme,
  options?: { fastPass?: boolean; leftInset?: number },
): void {
  if (!segments || segments.length === 0) return;
  const segLabelFont =
    theme?.textScale && theme.textScale !== 1
      ? getScaledFont(11, 500, theme.textScale)
      : LABEL_FONT;
  const { plotWidth } = viewport.dimensions;
  const fastPass = Boolean(options?.fastPass);
  const minLeftX = 4 + Math.max(0, Math.round(options?.leftInset ?? 0));
  const barSpacing =
    plotWidth / Math.max(1, viewport.logicalRange.to - viewport.logicalRange.from);
  const isZoomedOut = shouldRenderZoomedOutLineChart(barSpacing);
  const { lastCandleX, marginLeftX, rightMarginPx } = computeRightMarginBounds(times, viewport);
  const useTwoColRail = rightMarginPx >= RIGHT_RAIL_MIN_PX;
  const hasPosLane = segments.some(
    (s) => s.labelLane === "position" || Boolean(s.id?.startsWith("pos-")),
  );

  // Pixel-space confluence clustering for right-extended analysis rays
  const railCandidates: RailClusterCandidate[] = [];
  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i]!;
    if (
      isAnalysisRailSegment(seg) &&
      seg.extend === "right" &&
      Math.abs(seg.y2 - seg.y1) < 1e-9 &&
      seg.label &&
      seg.labelVisibility !== "hover" &&
      !seg.id?.endsWith("-live")
    ) {
      const y = priceToScreenY(seg.y1, viewport.priceRange, mainPlotHeight);
      if (Number.isFinite(y) && y >= 0 && y <= mainPlotHeight) {
        railCandidates.push({ index: i, y, seg });
      }
    }
  }
  const { labelOverrides, suppressedIndices } = clusterRightRailAnalysisSegments(railCandidates, 24);

  type SegmentBatch = {
    strokeStyle: string;
    lineWidth: number;
    dash: number[];
    alpha: number;
    coords: number[];
  };
  const batchedStrokes = new Map<string, SegmentBatch>();

  const hasTimes = times.length > 0;
  const minVisTime = hasTimes ? logicalToTime(viewport.logicalRange.from - 4, times) : -Infinity;
  const maxVisTime = hasTimes ? logicalToTime(viewport.logicalRange.to + 4, times) : Infinity;

  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, plotWidth, mainPlotHeight);
  ctx.clip();

  for (let segIdx = 0; segIdx < segments.length; segIdx++) {
    const seg = segments[segIdx]!;
    if (hasTimes && seg.x1 == null && seg.x2 == null && seg.t1 != null && seg.t2 != null) {
      const tMin = Math.min(seg.t1, seg.t2);
      const tMax = Math.max(seg.t1, seg.t2);
      if (seg.extend !== "left" && seg.extend !== "both" && tMax < minVisTime) {
        if (seg.extend !== "right") continue;
      }
      if (seg.extend !== "right" && seg.extend !== "both" && tMin > maxVisTime) {
        continue;
      }
      if (seg.extend === "right" && tMin > maxVisTime) {
        continue;
      }
    }
    let l1: number | null = null;
    if (seg.x1 != null) l1 = seg.x1;
    else if (seg.t1 != null) l1 = timeToLogical(seg.t1, times);

    let l2: number | null = null;
    if (seg.x2 != null) l2 = seg.x2;
    else if (seg.t2 != null) l2 = timeToLogical(seg.t2, times);

    if (l1 == null || l2 == null) continue;

    const isVerticalSeg = seg.kind === "vertical";
    let x1 = logicalToScreenX(l1, viewport.logicalRange, plotWidth);
    let y1 = isVerticalSeg ? 0 : priceToScreenY(seg.y1, viewport.priceRange, mainPlotHeight);
    let x2 = isVerticalSeg ? x1 : logicalToScreenX(l2, viewport.logicalRange, plotWidth);
    let y2 = isVerticalSeg ? mainPlotHeight : priceToScreenY(seg.y2, viewport.priceRange, mainPlotHeight);
    if (isVerticalSeg) {
      x1 = snap(x1);
      x2 = x1;
    }
    const origX2 = x2;

    if (!Number.isFinite(x1) || !Number.isFinite(y1) || !Number.isFinite(x2) || !Number.isFinite(y2)) continue;

    const isPosSeg = seg.labelLane === "position" || Boolean(seg.id?.startsWith("pos-"));
    const isAnalysisRail = isAnalysisRailSegment(seg);
    const isClusterSuppressed = suppressedIndices.has(segIdx);

    // Handle extensions
    if (seg.extend === "right" || seg.extend === "both") {
      if (Math.abs(y2 - y1) < 0.001) {
        x2 = plotWidth + 20;
        if (useTwoColRail && isAnalysisRail && hasPosLane && rightMarginPx >= 215) {
          x2 = Math.min(x2, plotWidth - POS_LANE_RESERVE_PX + 2);
        }
      } else {
        const slope = (y2 - y1) / (x2 - x1 || 1);
        const targetX = plotWidth + 20;
        y2 = y1 + slope * (targetX - x1);
        x2 = targetX;
      }
    }
    if (seg.extend === "left" || seg.extend === "both") {
      if (Math.abs(y2 - y1) < 0.001) {
        x1 = -20;
      } else {
        const slope = (y2 - y1) / (x2 - x1 || 1);
        const targetX = -20;
        y1 = y2 + slope * (targetX - x2);
        x1 = targetX;
      }
    }

    // Frustum culling: skip segments entirely outside horizontal viewport
    if (seg.extend !== "left" && seg.extend !== "both" && Math.max(x1, x2) < -30) continue;
    if (seg.extend !== "right" && seg.extend !== "both" && Math.min(x1, x2) > plotWidth + 30) continue;

    // Vertical frustum culling: never render or clamp horizontal segments/rays off-screen
    const isHorizontalSeg = Math.abs(y2 - y1) < 0.5;
    if (isHorizontalSeg && (y1 < -16 || y1 > mainPlotHeight + 16)) continue;

    // Zoomed-out LOD: skip tiny bounded historical segments that collapse below 6px
    if (
      isZoomedOut &&
      !isPosSeg &&
      seg.extend !== "right" &&
      seg.extend !== "left" &&
      seg.extend !== "both" &&
      Math.abs(x2 - x1) < 6 &&
      Math.abs(y2 - y1) < 6
    ) {
      continue;
    }

    // Distant right-extended analysis rays stay quietly inside the right margin instead of cutting across candles
    const segProx = seg.proximity ?? 1;
    if (
      isAnalysisRail &&
      isHorizontalSeg &&
      seg.extend === "right" &&
      segProx < 0.38 &&
      rightMarginPx >= 60
    ) {
      x1 = Math.max(x1, lastCandleX + 6);
    }

    const rawBaseOpacity = seg.opacity != null ? Math.max(0.05, Math.min(1, seg.opacity)) : 1;
    const baseOpacity = isClusterSuppressed ? Math.min(rawBaseOpacity, 0.14) : rawBaseOpacity;
    const allowGlow = Boolean(seg.glow) && !isClusterSuppressed;
    const mainLineW = seg.lineWidth || 1.5;
    const dash = seg.lineStyle === "dashed" ? [4, 3] : seg.lineStyle === "dotted" ? [2, 2] : [];
    const usesGradient = Boolean(
      seg.fadeStart &&
      !fastPass &&
      typeof ctx.createLinearGradient === "function" &&
      Math.abs(x2 - x1) > 6,
    );
    const hasEndpoints =
      seg.endpointStart === "hollow_circle" ||
      seg.endpoint === "arrow_right" ||
      seg.endpoint === "arrow_left" ||
      seg.endpoint === "arrow_both" ||
      seg.endpoint === "circle";

    if (!usesGradient && !allowGlow) {
      const strokeStyle = seg.fadeStart ? colorToRgba(seg.color, 0.72) : seg.color;
      const dashKey = seg.lineStyle === "dashed" ? "d" : seg.lineStyle === "dotted" ? "t" : "s";
      const batchKey = `${strokeStyle}\0${mainLineW}\0${dashKey}\0${baseOpacity}`;
      let batch = batchedStrokes.get(batchKey);
      if (!batch) {
        batch = {
          strokeStyle,
          lineWidth: mainLineW,
          dash,
          alpha: baseOpacity,
          coords: [],
        };
        batchedStrokes.set(batchKey, batch);
      }
      batch.coords.push(x1, y1, x2, y2);

      if (hasEndpoints) {
        ctx.save();
        ctx.globalAlpha = baseOpacity;
        if (seg.endpointStart === "hollow_circle" && typeof ctx.arc === "function") {
          ctx.save();
          if (x1 >= -4 && x1 <= plotWidth + 4) {
            ctx.fillStyle = theme?.background ?? "#000000";
            ctx.strokeStyle = seg.color;
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.arc(x1, y1, 3, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          }
          if (x2 >= -4 && x2 <= plotWidth + 4) {
            ctx.fillStyle = seg.color;
            ctx.beginPath();
            ctx.arc(x2, y2, 2.5, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }
        ctx.fillStyle = seg.color;
        if (seg.endpoint === "arrow_right" || seg.endpoint === "arrow_both") {
          drawArrowhead(ctx, x1, y1, x2, y2, 8);
        }
        if (seg.endpoint === "arrow_left" || seg.endpoint === "arrow_both") {
          drawArrowhead(ctx, x2, y2, x1, y1, 8);
        }
        if (seg.endpoint === "circle") {
          const circleX =
            (seg.id?.startsWith("pos-ray-") || (isPosSeg && seg.kind === "ray")) &&
            (seg.extend === "right" || seg.extend === "both")
              ? origX2
              : x2;
          ctx.beginPath();
          ctx.arc(circleX, y2, 3, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    } else {
      ctx.save();
      ctx.globalAlpha = baseOpacity;
      if (usesGradient) {
        const grad = ctx.createLinearGradient(x1, y1, x2, y2);
        if (Math.abs(y2 - y1) < 0.5 && x1 < lastCandleX && x2 > lastCandleX + 8) {
          const tLast = Math.max(0.05, Math.min(0.92, (lastCandleX - x1) / (x2 - x1)));
          grad.addColorStop(0, colorToRgba(seg.color, 0.08));
          grad.addColorStop(tLast, colorToRgba(seg.color, 0.18));
          grad.addColorStop(Math.min(1, tLast + 0.08), colorToRgba(seg.color, 0.78));
          grad.addColorStop(1, colorToRgba(seg.color, 0.92));
        } else {
          grad.addColorStop(0, colorToRgba(seg.color, 0.14));
          grad.addColorStop(0.55, colorToRgba(seg.color, 0.45));
          grad.addColorStop(1, colorToRgba(seg.color, 0.92));
        }
        ctx.strokeStyle = grad;
      } else {
        ctx.strokeStyle = seg.fadeStart ? colorToRgba(seg.color, 0.72) : seg.color;
      }
      ctx.setLineDash(dash);
      if (allowGlow) {
        // Soft wide underlay avoids CPU shadowBlur per segment on every frame
        ctx.lineWidth = mainLineW + 2.5;
        ctx.globalAlpha = baseOpacity * 0.22;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
        ctx.globalAlpha = baseOpacity;
      }

      ctx.lineWidth = mainLineW;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Start/end connector glyphs for entry-to-exit history trades
      if (seg.endpointStart === "hollow_circle" && typeof ctx.arc === "function") {
        ctx.save();
        if (x1 >= -4 && x1 <= plotWidth + 4) {
          ctx.fillStyle = theme?.background ?? "#000000";
          ctx.strokeStyle = seg.color;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(x1, y1, 3, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        if (x2 >= -4 && x2 <= plotWidth + 4) {
          ctx.fillStyle = seg.color;
          ctx.beginPath();
          ctx.arc(x2, y2, 2.5, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // Endpoints
      if (hasEndpoints) {
        ctx.fillStyle = seg.color;
        if (seg.endpoint === "arrow_right" || seg.endpoint === "arrow_both") {
          drawArrowhead(ctx, x1, y1, x2, y2, 8);
        }
        if (seg.endpoint === "arrow_left" || seg.endpoint === "arrow_both") {
          drawArrowhead(ctx, x2, y2, x1, y1, 8);
        }
        if (seg.endpoint === "circle") {
          const circleX =
            (seg.id?.startsWith("pos-ray-") || (isPosSeg && seg.kind === "ray")) &&
            (seg.extend === "right" || seg.extend === "both")
              ? origX2
              : x2;
          ctx.beginPath();
          ctx.arc(circleX, y2, 3, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }

    // Overflow right-edge price-scale tick for demoted hover-only rays
    if (
      seg.priceScaleTick &&
      seg.labelVisibility === "hover" &&
      isHorizontalSeg &&
      seg.extend === "right" &&
      y2 >= 4 &&
      y2 <= mainPlotHeight - 4
    ) {
      ctx.save();
      ctx.strokeStyle = seg.labelColor || seg.color;
      ctx.globalAlpha = 0.55;
      ctx.lineWidth = 1.5;
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.moveTo(plotWidth - 6, snap(y2));
      ctx.lineTo(plotWidth, snap(y2));
      ctx.stroke();
      ctx.restore();
    }

    // Label badge (skip cluster-suppressed & non-extended historical labels mid-zoom; restored on hover/settle)
    const isInlineRightTip =
      seg.labelLane === "inline" &&
      seg.labelPosition === "right" &&
      seg.extend !== "right" &&
      seg.extend !== "both";
    let displayLabel =
      labelOverrides.get(segIdx) ??
      (isAnalysisRail && seg.compactLabel ? seg.compactLabel : seg.label);
    if (
      isInlineRightTip &&
      displayLabel &&
      seg.compactLabel &&
      displayLabel !== seg.compactLabel
    ) {
      const fullBw = measureTextWidthCached(ctx, displayLabel, segLabelFont) + 10;
      if (x2 + 6 + fullBw > plotWidth - 4) {
        displayLabel = seg.compactLabel;
      }
    }
    if (
      displayLabel &&
      !isClusterSuppressed &&
      seg.labelVisibility !== "hover" &&
      !(fastPass && !isPosSeg && !isInlineRightTip && seg.extend !== "right" && seg.extend !== "both")
    ) {
      let prefix = "";
      let sep = "";
      let suffix = "";
      const bulletIdx = displayLabel.indexOf(" • ");
      const parenMatch = bulletIdx === -1 ? displayLabel.match(/^(.*)\s(\([+-]?\$\d+(?:\.\d+)?\))$/) : null;

      if (bulletIdx !== -1) {
        prefix = displayLabel.slice(0, bulletIdx);
        sep = " • ";
        suffix = displayLabel.slice(bulletIdx + 3);
      } else if (parenMatch && parenMatch[1] && parenMatch[2]) {
        prefix = parenMatch[1];
        sep = " ";
        suffix = parenMatch[2];
      }

      let tw = 0;
      let wPrefix = 0;
      let wSep = 0;
      let wSuffix = 0;

      if (prefix && suffix) {
        wPrefix = measureTextWidthCached(ctx, prefix, segLabelFont);
        wSep = measureTextWidthCached(ctx, sep, segLabelFont);
        wSuffix = measureTextWidthCached(ctx, suffix, segLabelFont);
        tw = wPrefix + wSep + wSuffix;
      } else {
        tw = measureTextWidthCached(ctx, displayLabel, segLabelFont);
      }

      const bw = tw + 10;
      const bh = 16;

      let lx = (x1 + x2) / 2;
      let ly = isVerticalSeg
        ? seg.labelPosition === "right"
          ? mainPlotHeight - 18
          : seg.labelPosition === "center"
            ? mainPlotHeight / 2
            : 18
        : (y1 + y2) / 2;
      if (!isVerticalSeg) {
        if (seg.labelPosition === "left") {
          lx = x1 + bw / 2 + 4;
          ly = y1;
        } else if (seg.labelPosition === "right") {
          lx = isInlineRightTip ? x2 + bw / 2 + 6 : x2 - bw / 2 - 4;
          ly = y2;
        }
      }

      // Frustum culling & boundary checks for segment badges
      let shouldDrawLabel = true;
      if (ly < -bh || ly > mainPlotHeight + bh) {
        shouldDrawLabel = false;
      } else if (seg.kind !== "ray") {
        if (seg.labelPosition === "right" && (x2 < 0 || x2 > plotWidth + 20)) {
          shouldDrawLabel = false;
        } else if (seg.labelPosition === "left" && (x1 < -20 || x1 > plotWidth)) {
          shouldDrawLabel = false;
        } else if ((seg.labelPosition === "center" || !seg.labelPosition) && (lx < -bw / 2 || lx > plotWidth + bw / 2)) {
          shouldDrawLabel = false;
        }
      } else {
        // Open position / HTF ray: keep badge pinned at right edge if ray crosses viewport
        if (x1 >= plotWidth || x2 < 0) {
          shouldDrawLabel = false;
        }
      }

      if (shouldDrawLabel) {
        const effectiveMinLeftX = x2 >= minLeftX + bw ? minLeftX : 4;
        let bx = Math.round(Math.min(plotWidth - bw - 4, Math.max(effectiveMinLeftX, lx - bw / 2)));
        let placementOpts: { nudge?: boolean; maxNudgePx?: number; gap?: number } | undefined;
        if (isInlineRightTip) {
          bx =
            x2 + 6 + bw <= plotWidth - 4
              ? Math.round(Math.max(4, x2 + 6))
              : Math.round(Math.max(4, Math.min(plotWidth - bw - 4, x2 - bw - 4)));
          placementOpts = { nudge: true, maxNudgePx: 14, gap: 4 };
        } else if (useTwoColRail && isAnalysisRail) {
          if (hasPosLane && rightMarginPx >= 215) {
            bx = Math.round(
              Math.min(
                plotWidth - bw - 4,
                Math.max(4, Math.max(marginLeftX, plotWidth - POS_LANE_RESERVE_PX - bw)),
              ),
            );
          } else {
            bx = Math.round(Math.min(plotWidth - bw - 4, Math.max(4, Math.max(marginLeftX, plotWidth - bw - 6))));
          }
          placementOpts = { nudge: true, maxNudgePx: 18, gap: 4 };
        } else if (
          useTwoColRail &&
          isPosSeg &&
          (seg.extend === "right" || seg.extend === "both" || x2 >= marginLeftX)
        ) {
          bx = Math.round(Math.min(plotWidth - bw - 4, Math.max(marginLeftX, lx - bw / 2)));
          placementOpts = { nudge: true, maxNudgePx: 44, gap: 4 };
        } else if (isPosSeg && seg.labelPosition === "right") {
          placementOpts = { nudge: true, maxNudgePx: 36, gap: 4 };
        }
        const by = Math.round(Math.min(mainPlotHeight - bh - 4, Math.max(4, ly - bh / 2)));
        const isDark = theme ? theme.isDark !== false : true;
        const accent = seg.labelColor || seg.color;
        const labelRect = { x: bx, y: by, w: Math.ceil(bw), h: bh };
        const segPrefix = prefix;
        const segSep = sep;
        const segSuffix = suffix;
        const segText = displayLabel;
        const mutedColor = theme?.textMuted ?? "#64748b";
        const borderColor = seg.glassBorderColor;
        const bg =
          isDark && borderColor
            ? "rgba(10, 12, 16, 0.76)"
            : seg.labelBgColor ||
              (isDark ? "rgba(10, 12, 16, 0.74)" : "rgba(255, 255, 255, 0.78)");
        const pillIsDark = isDarkSurfaceColor(bg, isDark);
        const prefixFill = pillIsDark ? "#e2e8f0" : "#1e293b";
        const sepFill = pillIsDark
          ? isDark
            ? mutedColor
            : "#94a3b8"
          : isDark
            ? "#64748b"
            : mutedColor;
        const confluenceBoost = (seg.confluenceCount ?? 1) > 1 ? 4 : 0;
        const baseSegPriority =
          seg.kind === "liquidity" ? LABEL_PRIORITY.liquidity : LABEL_PRIORITY.structure;
        const labelPriority = isPosSeg
          ? LABEL_PRIORITY.execution
          : isAnalysisRail
            ? Math.round(baseSegPriority - 8 + segProx * 8 + confluenceBoost)
            : baseSegPriority;
        const isDimAnalysisLabel = isAnalysisRail && segProx < 0.45;
        const badgeAlpha = segProx < 0.7
          ? (isDark ? 0.35 + 0.65 * (segProx / 0.7) : 0.82 + 0.18 * (segProx / 0.7))
          : 1;
        submitLabel(ctx, labelRect, labelPriority, (c) => {
          c.save();
          if (badgeAlpha < 0.99) {
            c.globalAlpha = badgeAlpha;
          }
          if (!isDimAnalysisLabel || !isDark) {
            c.fillStyle = bg;
            c.beginPath();
            safeRoundRect(c, bx, by, Math.ceil(bw), bh, LABEL_RADIUS);
            c.fill();
            if (!fastPass && typeof c.createLinearGradient === "function") {
              const sheenGrad = c.createLinearGradient(bx, by, bx, by + bh);
              if (sheenGrad && typeof sheenGrad.addColorStop === "function") {
                sheenGrad.addColorStop(
                  0,
                  pillIsDark ? "rgba(255, 255, 255, 0.08)" : "rgba(255, 255, 255, 0.24)",
                );
                sheenGrad.addColorStop(1, "rgba(255, 255, 255, 0)");
                c.fillStyle = sheenGrad;
                c.fill();
              }
            }
            if (borderColor) {
              c.strokeStyle = borderColor;
              c.lineWidth = 1;
              c.stroke();
            }
          }
          c.font = segLabelFont;
          c.textBaseline = "middle";
          const textY = Math.round(by + bh / 2);
          if (segPrefix && segSuffix) {
            c.fillStyle = prefixFill;
            c.fillText(segPrefix, bx + 5, textY);
            c.fillStyle = sepFill;
            c.fillText(segSep, Math.round(bx + 5 + wPrefix), textY);
            c.fillStyle = accent;
            c.fillText(segSuffix, Math.round(bx + 5 + wPrefix + wSep), textY);
          } else {
            c.fillStyle = accent;
            c.fillText(segText, bx + 5, textY);
          }
          c.restore();
        }, placementOpts);
      }
    } else if (
      seg.inlineTag &&
      !isClusterSuppressed &&
      !fastPass &&
      isHorizontalSeg &&
      x2 - x1 >= 36 &&
      x1 < plotWidth - 28 &&
      x2 > 28 &&
      y1 >= 10 &&
      y1 <= mainPlotHeight - 10
    ) {
      const tagText = seg.inlineTag;
      const tagW = Math.ceil(measureTextWidthCached(ctx, tagText, segLabelFont)) + 6;
      const tagH = 13;
      const visLeft = Math.max(Math.max(0, Math.round(options?.leftInset ?? 0)), x1);
      const visRight = Math.min(plotWidth, x2);
      if (visRight - visLeft >= Math.max(36, tagW + 8)) {
        const tagX = Math.round(Math.min(plotWidth - tagW - 4, visLeft + 4));
        const tagY = y1 - tagH - 1 >= 2 ? Math.round(y1 - tagH - 1) : Math.round(y1 + 2);
        const isDark = theme ? theme.isDark !== false : true;
        const tagColor = seg.labelColor || seg.color;
        const tagBg = isDark ? "rgba(10, 12, 16, 0.72)" : "rgba(255, 255, 255, 0.78)";
        const tagAlpha = Math.max(0.75, Math.min(0.96, baseOpacity + 0.35));

        submitLabel(
          ctx,
          { x: tagX, y: tagY, w: tagW, h: tagH },
          LABEL_PRIORITY.session,
          (c) => {
            c.save();
            c.globalAlpha = tagAlpha;
            c.fillStyle = tagBg;
            c.beginPath();
            safeRoundRect(c, tagX, tagY, tagW, tagH, 3);
            c.fill();
            c.font = segLabelFont;
            c.textBaseline = "middle";
            c.fillStyle = tagColor;
            c.fillText(tagText, tagX + 3, Math.round(tagY + tagH / 2));
            c.restore();
          },
        );
      }
    }
  }

  for (const batch of batchedStrokes.values()) {
    ctx.save();
    ctx.globalAlpha = batch.alpha;
    ctx.strokeStyle = batch.strokeStyle;
    ctx.lineWidth = batch.lineWidth;
    ctx.setLineDash(batch.dash);
    ctx.beginPath();
    const coords = batch.coords;
    for (let i = 0; i < coords.length; i += 4) {
      ctx.moveTo(coords[i]!, coords[i + 1]!);
      ctx.lineTo(coords[i + 2]!, coords[i + 3]!);
    }
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}

