import {
  calculateBarSpacing,
  logicalToScreenX,
  logicalToTime,
  priceToScreenY,
  safeRoundRect,
  snap,
  snapCandleHorizontalGeometry,
  timeToLogical,
} from "./spatial-math";
import { toUnixSeconds } from "./utils/time-ohlc";
import type { CandleDataBuffer } from "./data-buffer";
import type {
  AuroraTheme,
  CandlePulseState,
  TimelineMark,
  ViewportState,
} from "./types";
import {
  getScaledFont,
  LABEL_FONT_FAMILY,
  measureTextWidthCached,
} from "./label-layer";
import { colorToRgba } from "./primitives-utils";

/**
 * Zoomed-out LOD price line + subtle area gradient when candlesticks become < 2.6px wide.
 * Preserves local close extrema per pixel column when thousands of bars are in view.
 */
export function renderZoomedOutLineChart(
  ctx: CanvasRenderingContext2D,
  candleData: Float32Array,
  candleCount: number,
  viewport: ViewportState,
  theme: AuroraTheme,
  mainPlotHeight: number,
  options?: { fastPass?: boolean },
): void {
  if (candleCount === 0) return;
  const { plotWidth } = viewport.dimensions;
  const { logicalRange, priceRange } = viewport;
  const startIdx = Math.max(0, Math.floor(logicalRange.from) - 2);
  const endIdx = Math.min(candleCount - 1, Math.ceil(logicalRange.to) + 2);
  if (startIdx > endIdx) return;

  const visibleCount = endIdx - startIdx + 1;
  const maxVertices = Math.max(200, Math.ceil(plotWidth * 2));
  const points: Array<{ x: number; y: number; close: number; open: number }> = [];

  if (visibleCount <= maxVertices) {
    for (let i = startIdx; i <= endIdx; i++) {
      const offset = i * 8;
      const open = candleData[offset + 2]!;
      const close = candleData[offset + 5]!;
      if (!Number.isFinite(close) || close <= 0) continue;
      const x = logicalToScreenX(i, logicalRange, plotWidth);
      const y = priceToScreenY(close, priceRange, mainPlotHeight);
      if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
      points.push({ x, y, close, open });
    }
  } else {
    // Downsample per half-pixel column keeping min & max y to preserve price spikes
    const bucketPx = 0.5;
    let curBucket = -Infinity;
    let minPt: { x: number; y: number; close: number; open: number; i: number } | null = null;
    let maxPt: { x: number; y: number; close: number; open: number; i: number } | null = null;

    const flushBucket = () => {
      if (!minPt || !maxPt) return;
      if (minPt === maxPt) {
        points.push(minPt);
      } else if (minPt.i <= maxPt.i) {
        points.push(minPt, maxPt);
      } else {
        points.push(maxPt, minPt);
      }
      minPt = null;
      maxPt = null;
    };

    for (let i = startIdx; i <= endIdx; i++) {
      const offset = i * 8;
      const open = candleData[offset + 2]!;
      const close = candleData[offset + 5]!;
      if (!Number.isFinite(close) || close <= 0) continue;
      const x = logicalToScreenX(i, logicalRange, plotWidth);
      const y = priceToScreenY(close, priceRange, mainPlotHeight);
      if (!Number.isFinite(x) || !Number.isFinite(y)) continue;

      const bucket = Math.floor(x / bucketPx);
      if (bucket !== curBucket) {
        flushBucket();
        curBucket = bucket;
      }
      const pt = { x, y, close, open, i };
      if (!minPt || y < minPt.y) minPt = pt;
      if (!maxPt || y > maxPt.y) maxPt = pt;
    }
    flushBucket();
  }

  if (points.length === 0) return;

  const isDark = theme ? theme.isDark !== false : true;
  const strokeColor = theme?.text || (isDark ? "#f8fafc" : "#0f172a");

  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, plotWidth, mainPlotHeight);
  ctx.clip();

  // Subtle area gradient beneath the price line
  if (!options?.fastPass && points.length >= 2 && typeof ctx.createLinearGradient === "function") {
    let minY = Infinity;
    for (const p of points) {
      if (p.y < minY) minY = p.y;
    }
    const topY = Math.max(0, minY);
    const areaGrad = ctx.createLinearGradient(0, topY, 0, mainPlotHeight);
    areaGrad.addColorStop(0, colorToRgba(strokeColor, isDark ? 0.1 : 0.08));
    areaGrad.addColorStop(1, colorToRgba(strokeColor, 0));

    ctx.beginPath();
    ctx.moveTo(points[0]!.x, mainPlotHeight);
    for (const p of points) {
      ctx.lineTo(p.x, p.y);
    }
    ctx.lineTo(points[points.length - 1]!.x, mainPlotHeight);
    ctx.closePath();
    ctx.fillStyle = areaGrad;
    ctx.fill();
  }

  // Crisp 1.5px price line
  ctx.beginPath();
  ctx.moveTo(points[0]!.x, points[0]!.y);
  for (let i = 1; i < points.length; i++) {
    ctx.lineTo(points[i]!.x, points[i]!.y);
  }
  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = 1.5;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.stroke();

  // Subtle endpoint dot on the final visible bar
  const lastPt = points[points.length - 1]!;
  if (lastPt.x >= 0 && lastPt.x <= plotWidth) {
    const dotColor = lastPt.close >= lastPt.open ? (theme?.bull || "#00d67d") : (theme?.bear || "#ff4660");
    ctx.fillStyle = dotColor;
    ctx.beginPath();
    ctx.arc(lastPt.x, lastPt.y, 2.75, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

/**
 * Canvas 2D fallback renderer for candles when WebGL2 context is unavailable.
 */
export function renderFallbackCandles(
  ctx: CanvasRenderingContext2D,
  candleData: Float32Array,
  candleCount: number,
  viewport: ViewportState,
  theme: AuroraTheme,
  candleWidth: number,
  mainPlotHeight: number,
): void {
  if (candleCount === 0) return;
  const { plotWidth } = viewport.dimensions;
  const { logicalRange, priceRange } = viewport;

  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, plotWidth, mainPlotHeight);
  ctx.clip();

  const startIdx = Math.max(0, Math.floor(logicalRange.from) - 2);
  const endIdx = Math.min(candleCount - 1, Math.ceil(logicalRange.to) + 2);
  const effDpr = Math.max(1, viewport.dimensions.dpr || 1);
  const barSpacing = calculateBarSpacing(logicalRange, plotWidth);
  const minBodyPx = Math.max(1, Math.round(effDpr));

  for (let i = startIdx; i <= endIdx; i++) {
    const offset = i * 8;
    const open = candleData[offset + 2]!;
    const high = candleData[offset + 3]!;
    const low = candleData[offset + 4]!;
    const close = candleData[offset + 5]!;
    if (
      !Number.isFinite(open) ||
      !Number.isFinite(high) ||
      !Number.isFinite(low) ||
      !Number.isFinite(close) ||
      open <= 0 ||
      high <= 0 ||
      low <= 0 ||
      close <= 0
    ) {
      continue;
    }
    const isUp = close >= open;

    const x = logicalToScreenX(i, logicalRange, plotWidth);
    const { centerPx, bodyPx, wickPx } = snapCandleHorizontalGeometry(
      x,
      candleWidth,
      1.0,
      barSpacing,
      effDpr,
    );

    const rawYHigh = priceToScreenY(high, priceRange, mainPlotHeight) * effDpr;
    const rawYLow = priceToScreenY(low, priceRange, mainPlotHeight) * effDpr;
    const rawYOpen = priceToScreenY(open, priceRange, mainPlotHeight) * effDpr;
    const rawYClose = priceToScreenY(close, priceRange, mainPlotHeight) * effDpr;

    const rawBodyTop = Math.min(rawYOpen, rawYClose);
    const rawBodyBottom = Math.max(rawYOpen, rawYClose);
    let bodyTopPx = Math.floor(rawBodyTop + 0.5);
    let bodyBottomPx = Math.floor(rawBodyBottom + 0.5);

    if (bodyBottomPx - bodyTopPx < minBodyPx) {
      const midPx = (rawBodyTop + rawBodyBottom) * 0.5;
      if (minBodyPx % 2 === 1) {
        bodyTopPx = Math.floor(midPx);
        bodyBottomPx = bodyTopPx + minBodyPx;
      } else {
        const edgePx = Math.floor(midPx + 0.5);
        bodyTopPx = edgePx - minBodyPx * 0.5;
        bodyBottomPx = edgePx + minBodyPx * 0.5;
      }
    }

    const topWickRaw = Math.min(rawYHigh, rawYLow);
    const botWickRaw = Math.max(rawYHigh, rawYLow);
    let yHighPx = topWickRaw >= rawBodyTop - 1e-3 ? bodyTopPx : Math.floor(topWickRaw + 0.5);
    let yLowPx = botWickRaw <= rawBodyBottom + 1e-3 ? bodyBottomPx : Math.floor(botWickRaw + 0.5);
    if (yLowPx - yHighPx < 1) {
      yLowPx = yHighPx + 1;
    }

    const color = isUp ? theme.bull : theme.bear;
    const wickColor = isUp ? theme.bullWick : theme.bearWick;

    // Wick (fillRect at exact snapped physical pixels so it is always dead-center inside body)
    ctx.fillStyle = wickColor;
    ctx.fillRect(
      (centerPx - wickPx * 0.5) / effDpr,
      yHighPx / effDpr,
      wickPx / effDpr,
      (yLowPx - yHighPx) / effDpr,
    );

    // Body
    const bodyX = (centerPx - bodyPx * 0.5) / effDpr;
    const bodyY = bodyTopPx / effDpr;
    const bodyW = bodyPx / effDpr;
    const bodyH = (bodyBottomPx - bodyTopPx) / effDpr;
    ctx.fillStyle = color;
    ctx.fillRect(bodyX, bodyY, bodyW, bodyH);

    // Optional outline border (e.g. hollow white bull candle with crisp dark outline)
    if ((theme.borderWidth ?? 0) > 0) {
      const borderColor = isUp ? theme.bullBorder : theme.bearBorder;
      if (borderColor) {
        const strokeW = Math.max(1 / effDpr, theme.borderWidth ?? 1);
        const inset = strokeW * 0.5;
        ctx.strokeStyle = borderColor;
        ctx.lineWidth = strokeW;
        ctx.strokeRect(
          bodyX + inset,
          bodyY + inset,
          Math.max(0.5 / effDpr, bodyW - strokeW),
          Math.max(0.5 / effDpr, bodyH - strokeW),
        );
      }
    }
  }

  ctx.restore();
}

export interface RenderedTimelineMarkHit {
  x: number;
  y: number;
  radius: number;
  marks: TimelineMark[];
}

const TIMELINE_GROUP_ORDER: Record<string, number> = {
  news: 0,
  trade: 1,
  prop_reset: 2,
  killzone: 3,
  custom: 4,
};

function resolveTimelineMarkColor(mark: TimelineMark, theme: AuroraTheme): string {
  const isDark = theme ? theme.isDark !== false : true;
  if (mark.group === "news") {
    const impact = String(mark.data?.impact ?? "").toLowerCase();
    if (impact === "high") return theme?.bear || (isDark ? "#ff4660" : "#dc2626");
    if (impact === "medium") return isDark ? "#f59e0b" : "#d97706";
    if (impact === "low") return isDark ? "#38bdf8" : "#0284c7";
    return mark.glyph?.color || theme?.bear || (isDark ? "#ff4660" : "#dc2626");
  }
  if (mark.group === "trade") {
    const profitStr = String(mark.data?.profit ?? "");
    if (profitStr.startsWith("-")) return theme?.bear || (isDark ? "#ff4660" : "#dc2626");
    if (profitStr.startsWith("+")) return theme?.bull || (isDark ? "#00d67d" : "#16a34a");
    return mark.glyph?.color || theme?.bull || (isDark ? "#00d67d" : "#16a34a");
  }
  if (mark.group === "prop_reset") {
    return isDark ? "#a855f7" : "#7c3aed";
  }
  return mark.glyph?.color || (isDark ? "#38bdf8" : "#0284c7");
}

/**
 * Vela-style Obsidian Glass Timeline Marks Rail renderer.
 * Draws pinned glyphs (Economic News first, then MT5 executions, then prop resets)
 * on a dedicated telemetry rail above the time axis, with smart auto-clustering.
 */
export function renderTimelineMarks(
  ctx: CanvasRenderingContext2D,
  marks: TimelineMark[],
  viewport: ViewportState,
  times: Float64Array,
  mainPlotHeight: number,
  theme: AuroraTheme,
  options?: { fastPass?: boolean },
): RenderedTimelineMarkHit[] {
  if (!marks || marks.length === 0) return [];
  const fastPass = Boolean(options?.fastPass);
  const { plotWidth } = viewport.dimensions;
  const isDark = theme ? theme.isDark !== false : true;
  const railBg = theme?.background
    ? colorToRgba(theme.background, isDark ? 0.88 : 0.94)
    : isDark
      ? "rgba(0, 0, 0, 0.88)"
      : "rgba(255, 255, 255, 0.94)";
  const pillSurface = theme?.surface
    ? colorToRgba(theme.surface, isDark ? 0.94 : 0.96)
    : isDark
      ? "rgba(10, 10, 12, 0.94)"
      : "rgba(248, 250, 252, 0.96)";
  const railBorder = theme?.border || (isDark ? "rgba(255, 255, 255, 0.08)" : "rgba(203, 213, 225, 0.8)");

  const laneH = 24;
  const laneY = mainPlotHeight - laneH;
  const markY = laneY + laneH / 2;

  ctx.save();
  // 1. Theme-synced telemetry rail backdrop
  ctx.fillStyle = railBg;
  ctx.fillRect(0, laneY, plotWidth, laneH);

  if (viewport.priceScale?.borderVisible !== false) {
    ctx.strokeStyle = railBorder;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, snap(laneY));
    ctx.lineTo(plotWidth, snap(laneY));
    ctx.stroke();
  }

  // 2. Map marks to screen X and filter visible
  type PositionedMark = { mark: TimelineMark; x: number };
  const visible: PositionedMark[] = [];
  const hasTimes = times.length > 0;
  const minVisTime = hasTimes ? logicalToTime(viewport.logicalRange.from - 4, times) : -Infinity;
  const maxVisTime = hasTimes ? logicalToTime(viewport.logicalRange.to + 4, times) : Infinity;
  for (const m of marks) {
    const timeSec = toUnixSeconds(m.time);
    if (hasTimes && (timeSec < minVisTime || timeSec > maxVisTime)) continue;
    const logical = timeToLogical(timeSec, times);
    const x = logicalToScreenX(logical, viewport.logicalRange, plotWidth);
    if (x >= -24 && x <= plotWidth + 24) {
      visible.push({ mark: m, x });
    }
  }

  if (visible.length === 0) {
    ctx.restore();
    return [];
  }

  visible.sort((a, b) => {
    if (Math.abs(a.x - b.x) > 0.5) return a.x - b.x;
    const ga = TIMELINE_GROUP_ORDER[a.mark.group ?? "custom"] ?? 4;
    const gb = TIMELINE_GROUP_ORDER[b.mark.group ?? "custom"] ?? 4;
    return ga - gb;
  });

  // 3. Cluster marks that are within 20px
  type Cluster = { x: number; marks: TimelineMark[] };
  const clusters: Cluster[] = [];
  let curCluster: Cluster | null = null;
  const clusterDist = 20;

  for (const item of visible) {
    if (!curCluster) {
      curCluster = { x: item.x, marks: [item.mark] };
    } else if (Math.abs(item.x - curCluster.x) < clusterDist) {
      curCluster.marks.push(item.mark);
      curCluster.x = (curCluster.x + item.x) / 2;
    } else {
      clusters.push(curCluster);
      curCluster = { x: item.x, marks: [item.mark] };
    }
  }
  if (curCluster) clusters.push(curCluster);

  const hitAreas: RenderedTimelineMarkHit[] = [];

  // 4. Render glyphs / badges (News ordered before Trades inside each cluster)
  for (const cl of clusters) {
    cl.marks.sort((a, b) => {
      const ga = TIMELINE_GROUP_ORDER[a.group ?? "custom"] ?? 4;
      const gb = TIMELINE_GROUP_ORDER[b.group ?? "custom"] ?? 4;
      return ga - gb;
    });

    const x = snap(cl.x);
    const count = cl.marks.length;
    const hasNews = cl.marks.some((m) => m.group === "news");
    const leadColor = resolveTimelineMarkColor(cl.marks[0]!, theme);

    // Subtle upward hairline ray from the rail into the candle plot
    ctx.strokeStyle = colorToRgba(leadColor, hasNews ? 0.32 : 0.2);
    ctx.lineWidth = 1;
    ctx.setLineDash([2, 3]);
    ctx.beginPath();
    ctx.moveTo(x, laneY);
    ctx.lineTo(x, Math.max(0, laneY - 14));
    ctx.stroke();
    ctx.setLineDash([]);

    if (count > 1) {
      const hasTrade = cl.marks.some((m) => m.group === "trade");
      const firstTrade = cl.marks.find((m) => m.group === "trade");
      const tradeColor = firstTrade ? resolveTimelineMarkColor(firstTrade, theme) : (theme?.bull || "#00d67d");
      const pillW = 24;
      const pillH = 16;
      const radius = 10;

      if (!fastPass && hasNews && typeof ctx.createRadialGradient === "function") {
        const halo = ctx.createRadialGradient(x, markY, 2, x, markY, 13);
        halo.addColorStop(0, colorToRgba(leadColor, isDark ? 0.24 : 0.18));
        halo.addColorStop(1, colorToRgba(leadColor, 0));
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(x, markY, 13, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = pillSurface;
      ctx.strokeStyle = colorToRgba(hasNews ? leadColor : hasTrade ? tradeColor : (isDark ? "#38bdf8" : "#0284c7"), 0.78);
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      safeRoundRect(ctx, x - pillW / 2, markY - pillH / 2, pillW, pillH, 5);
      ctx.fill();
      ctx.stroke();

      // Micro indicator dots inside cluster pill if both news & trade exist
      if (hasNews && hasTrade) {
        ctx.fillStyle = leadColor;
        ctx.beginPath();
        ctx.arc(x - 6, markY, 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = tradeColor;
        ctx.beginPath();
        ctx.arc(x + 6, markY, 2, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = theme?.text || (isDark ? "#f8fafc" : "#0f172a");
      ctx.font = `700 11px ${LABEL_FONT_FAMILY}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(String(count), Math.round(x), Math.round(markY));

      hitAreas.push({ x, y: markY, radius, marks: cl.marks });
    } else {
      const m = cl.marks[0]!;
      const glyph = m.glyph || { shape: "circle", color: "#3b82f6" };
      const color = resolveTimelineMarkColor(m, theme);
      const shape = glyph.shape || "circle";
      const label = glyph.label || (
        m.group === "news" ? "N" :
        m.group === "trade" ? "T" :
        m.group === "prop_reset" ? "R" :
        m.group === "killzone" ? "K" : "•"
      );

      const radius = 8.5;

      // Subtle glow halo for Economic News markers
      if (!fastPass && m.group === "news" && typeof ctx.createRadialGradient === "function") {
        const halo = ctx.createRadialGradient(x, markY, 2, x, markY, 13);
        halo.addColorStop(0, colorToRgba(color, isDark ? 0.28 : 0.18));
        halo.addColorStop(1, colorToRgba(color, 0));
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(x, markY, 13, 0, Math.PI * 2);
        ctx.fill();
      }

      // Unified theme-synced capsule style for Trades, News, and Prop Resets
      const pw = 16;
      const ph = 15;
      ctx.fillStyle = pillSurface;
      ctx.strokeStyle = colorToRgba(color, isDark ? 0.88 : 0.85);
      ctx.lineWidth = 1.25;

      ctx.beginPath();
      if (m.group === "trade" || shape === "square" || shape === "pin") {
        safeRoundRect(ctx, x - pw / 2, markY - ph / 2, pw, ph, 4);
      } else if (shape === "diamond" || m.group === "prop_reset") {
        ctx.moveTo(x, markY - radius);
        ctx.lineTo(x + radius, markY);
        ctx.lineTo(x, markY + radius);
        ctx.lineTo(x - radius, markY);
        ctx.closePath();
      } else {
        ctx.arc(x, markY, radius - 0.5, 0, Math.PI * 2);
      }
      ctx.fill();

      // Subtle semantic inner tint so News & Trades share unified glass depth
      ctx.save();
      ctx.fillStyle = colorToRgba(color, isDark ? 0.14 : 0.1);
      ctx.fill();
      ctx.restore();

      ctx.stroke();

      ctx.fillStyle = color;
      ctx.font = `700 10.5px ${LABEL_FONT_FAMILY}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(label, Math.round(x), Math.round(markY));

      hitAreas.push({ x, y: markY, radius, marks: [m] });
    }
  }

  ctx.restore();
  return hitAreas;
}
