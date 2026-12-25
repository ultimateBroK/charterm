import type { CandleDataBuffer } from "../data-buffer";
import { toUnixSeconds } from "../utils/time-ohlc";
import { LABEL_FONT, LABEL_FONT_FAMILY, LABEL_RADIUS } from "../label-layer";
import { colorToRgba } from "../primitives-renderer";
import {
  logicalToScreenX,
  logicalToTime,
  priceToScreenY,
  screenXToLogical,
  screenYToPrice,
  timeToLogical,
} from "../spatial-math";
import type {
  BoxOverlay,
  Candle,
  PolylineOverlay,
  PriceLevel,
  SegmentOverlay,
  ViewportState,
} from "../types";
import {
  FIB_RETRACEMENT_RATIOS,
  resolveDrawingDisplayColor,
  type ChartDrawing,
  type DrawingFontSize,
  type DrawingHandleKind,
  type DrawingLineStyle,
  type DrawingTextNote,
  type MagnetMode,
  type MeasureStats,
  type SnapResult,
} from "./types";

export function getDrawingLineDash(style?: DrawingLineStyle): number[] {
  if (style === "dashed") return [6, 4];
  if (style === "dotted") return [2, 3];
  return [];
}

export function resolveSegmentScreenEndpoints(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  plotWidth: number,
  plotHeight: number,
  extendLeft: boolean,
  extendRight: boolean,
): { sx1: number; sy1: number; sx2: number; sy2: number } {
  let sx1 = x1;
  let sy1 = y1;
  let sx2 = x2;
  let sy2 = y2;
  const dx = x2 - x1;
  const dy = y2 - y1;

  if (Math.abs(dx) < 1e-6) {
    if (Math.abs(dy) < 1e-6) return { sx1, sy1, sx2, sy2 };
    if (extendRight) {
      sy2 = dy > 0 ? plotHeight : 0;
    }
    if (extendLeft) {
      sy1 = dy > 0 ? 0 : plotHeight;
    }
    return { sx1, sy1, sx2, sy2 };
  }

  const slope = dy / dx;
  if (extendRight) {
    const targetX = dx > 0 ? plotWidth : 0;
    sx2 = targetX;
    sy2 = y1 + slope * (targetX - x1);
  }
  if (extendLeft) {
    const targetX = dx > 0 ? 0 : plotWidth;
    sx1 = targetX;
    sy1 = y1 + slope * (targetX - x1);
  }
  return { sx1, sy1, sx2, sy2 };
}

export function formatDuration(seconds: number): string {
  const abs = Math.max(0, Math.round(Math.abs(seconds)));
  if (abs < 60) return `${abs}s`;
  const mins = Math.floor(abs / 60);
  if (mins < 60) return `${mins}m`;
  const hours = Math.floor(mins / 60);
  const remMins = mins % 60;
  if (hours < 24) return remMins > 0 ? `${hours}h ${remMins}m` : `${hours}h`;
  const days = Math.floor(hours / 24);
  const remHours = hours % 24;
  return remHours > 0 ? `${days}d ${remHours}h` : `${days}d`;
}

export function computePointsFactor(decimals: number): number {
  if (decimals >= 5) return 10000;
  if (decimals === 3) return 100;
  if (decimals === 2) return 10;
  return 1;
}

export function computeMeasureStats(
  t1: number,
  p1: number,
  t2: number,
  p2: number,
  times: Float64Array | number[],
  decimals: number,
): MeasureStats {
  const priceDelta = p2 - p1;
  const percentDelta = p1 !== 0 ? (priceDelta / p1) * 100 : 0;
  const ptsFactor = computePointsFactor(decimals);
  const pointsDelta = priceDelta * ptsFactor;
  const l1 = timeToLogical(t1, times);
  const l2 = timeToLogical(t2, times);
  const barsCount = Math.abs(Math.round(l2 - l1));
  const timeDeltaSec = Math.abs(t2 - t1);

  return {
    p1,
    p2,
    priceDelta,
    percentDelta,
    pointsDelta,
    barsCount,
    timeDeltaSec,
    durationStr: formatDuration(timeDeltaSec),
  };
}

export function applyAngleLock(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
): { x: number; y: number } {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const dist = Math.hypot(dx, dy);
  if (dist < 2) return { x: x2, y: y2 };
  const step = Math.PI / 4;
  const stepIndex = Math.round(Math.atan2(dy, dx) / step);
  const normalized = ((stepIndex % 8) + 8) % 8;
  if (normalized === 0 || normalized === 4) {
    return { x: x2, y: y1 };
  }
  if (normalized === 2 || normalized === 6) {
    return { x: x1, y: y2 };
  }
  const snappedAngle = stepIndex * step;
  return {
    x: x1 + Math.cos(snappedAngle) * dist,
    y: y1 + Math.sin(snappedAngle) * dist,
  };
}

export function resolveAngleLockedCoords(
  anchorTime: number,
  anchorPrice: number,
  cursorScreenX: number,
  cursorScreenY: number,
  viewport: ViewportState,
  times: Float64Array,
  plotHeight: number,
): { time: number; price: number } {
  const { plotWidth } = viewport.dimensions;
  const ax = logicalToScreenX(timeToLogical(anchorTime, times), viewport.logicalRange, plotWidth);
  const ay = priceToScreenY(anchorPrice, viewport.priceRange, plotHeight);
  if (!Number.isFinite(ax) || !Number.isFinite(ay)) {
    return screenPointToChartCoords(cursorScreenX, cursorScreenY, viewport, times, plotHeight);
  }
  const dx = cursorScreenX - ax;
  const dy = cursorScreenY - ay;
  const dist = Math.hypot(dx, dy);
  if (dist < 2) {
    return { time: anchorTime, price: anchorPrice };
  }
  const step = Math.PI / 4;
  const stepIndex = Math.round(Math.atan2(dy, dx) / step);
  const normalized = ((stepIndex % 8) + 8) % 8;

  // Exact horizontal lock: keep exact anchorPrice with zero float roundtrip drift
  if (normalized === 0 || normalized === 4) {
    const coords = screenPointToChartCoords(cursorScreenX, ay, viewport, times, plotHeight);
    return { time: coords.time, price: anchorPrice };
  }

  // Exact vertical lock: keep exact anchorTime
  if (normalized === 2 || normalized === 6) {
    const coords = screenPointToChartCoords(ax, cursorScreenY, viewport, times, plotHeight);
    return { time: anchorTime, price: coords.price };
  }

  const locked = applyAngleLock(ax, ay, cursorScreenX, cursorScreenY);
  const coords = screenPointToChartCoords(locked.x, locked.y, viewport, times, plotHeight);
  return { time: coords.time, price: coords.price };
}

export function snapToCandleBuffer(
  timeSec: number,
  price: number,
  screenY: number,
  buffer: CandleDataBuffer,
  viewport: ViewportState,
  plotHeight: number,
  magnetMode: MagnetMode,
  forceStrong = false,
  rawCandles?: ReadonlyArray<Candle>,
): SnapResult {
  const activeMode: MagnetMode = forceStrong ? "strong" : magnetMode;
  if (activeMode === "off" || buffer.count === 0) {
    return { time: timeSec, price, snapped: false };
  }

  const layout = buffer.getLayout();
  const times = layout.times;
  const logical = timeToLogical(timeSec, times);
  const idx = Math.max(0, Math.min(layout.count - 1, Math.round(logical)));
  const bufCandle = buffer.getCandle(idx);
  if (!bufCandle) {
    return { time: timeSec, price, snapped: false };
  }

  let candle = bufCandle;
  if (rawCandles && rawCandles.length > 0) {
    let rawMatch: Candle | undefined;
    if (rawCandles.length === layout.count) {
      rawMatch = rawCandles[idx];
    } else {
      let lo = 0;
      let hi = rawCandles.length - 1;
      while (lo <= hi) {
        const mid = (lo + hi) >> 1;
        const c = rawCandles[mid]!;
        const t = toUnixSeconds(c.time);
        if (t === bufCandle.time) {
          rawMatch = c;
          break;
        }
        if (t < bufCandle.time) lo = mid + 1;
        else hi = mid - 1;
      }
    }
    if (
      rawMatch &&
      Number.isFinite(rawMatch.open) &&
      Number.isFinite(rawMatch.high) &&
      Number.isFinite(rawMatch.low) &&
      Number.isFinite(rawMatch.close)
    ) {
      candle = {
        time: bufCandle.time,
        open: rawMatch.open,
        high: rawMatch.high,
        low: rawMatch.low,
        close: rawMatch.close,
      };
    }
  }

  const ohlc = [candle.open, candle.high, candle.low, candle.close];
  let bestPrice = ohlc[0]!;
  let bestDistPx = Infinity;

  for (let i = 0; i < ohlc.length; i++) {
    const lvl = ohlc[i]!;
    const lvlY = priceToScreenY(lvl, viewport.priceRange, plotHeight);
    const distPx = Math.abs(screenY - lvlY);
    if (distPx < bestDistPx) {
      bestDistPx = distPx;
      bestPrice = lvl;
    }
  }

  const thresholdPx = activeMode === "weak" ? 16 : Infinity;
  if (bestDistPx > thresholdPx) {
    return { time: timeSec, price, snapped: false };
  }

  const snapX = logicalToScreenX(idx, viewport.logicalRange, viewport.dimensions.plotWidth);
  const snapY = priceToScreenY(bestPrice, viewport.priceRange, plotHeight);

  return {
    time: candle.time,
    price: bestPrice,
    snapped: true,
    snapX,
    snapY,
  };
}

export function createDefaultRiskRewardLevels(
  type: "position_long" | "position_short",
  entryPrice: number,
  secondPrice: number,
  priceRangeSpan: number,
): { stopPrice: number; targetPrice: number } {
  const isLong = type === "position_long";
  const minRisk = Math.max(Math.abs(entryPrice) * 0.0005, priceRangeSpan * 0.04);
  const rawDiff = Math.abs(secondPrice - entryPrice);

  if (rawDiff < minRisk * 0.35) {
    const risk = Math.max(minRisk, priceRangeSpan * 0.08);
    return isLong
      ? { stopPrice: entryPrice - risk, targetPrice: entryPrice + risk * 2 }
      : { stopPrice: entryPrice + risk, targetPrice: entryPrice - risk * 2 };
  }

  if (isLong) {
    if (secondPrice >= entryPrice) {
      const targetPrice = secondPrice;
      const risk = Math.max(minRisk * 0.5, (targetPrice - entryPrice) / 2);
      return { stopPrice: entryPrice - risk, targetPrice };
    }
    const stopPrice = secondPrice;
    const risk = entryPrice - stopPrice;
    return { stopPrice, targetPrice: entryPrice + risk * 2 };
  }

  if (secondPrice <= entryPrice) {
    const targetPrice = secondPrice;
    const risk = Math.max(minRisk * 0.5, (entryPrice - targetPrice) / 2);
    return { stopPrice: entryPrice + risk, targetPrice };
  }
  const stopPrice = secondPrice;
  const risk = stopPrice - entryPrice;
  return { stopPrice, targetPrice: entryPrice - risk * 2 };
}

function buildFibInternalLevels(
  p1: number,
  p2: number,
  baseColor: string,
  decimals: number,
  isDark: boolean,
): NonNullable<BoxOverlay["internalLevels"]> {
  const bottom = Math.min(p1, p2);
  const span = Math.abs(p1 - p2);
  const oteAccent = isDark ? "#f59e0b" : "#b45309";
  const eqAccent = isDark ? "#38bdf8" : "#0284c7";
  return FIB_RETRACEMENT_RATIOS.map((lvlRatio) => {
    const levelPrice = p2 + lvlRatio * (p1 - p2);
    const ratioInBox = span > 0 ? (levelPrice - bottom) / span : lvlRatio;
    const isEq = lvlRatio === 0.5;
    const isOte = lvlRatio === 0.618 || lvlRatio === 0.705;
    return {
      ratio: ratioInBox,
      label: `${lvlRatio} (${levelPrice.toFixed(decimals)})`,
      color: isEq ? eqAccent : isOte ? oteAccent : baseColor,
      dashed: lvlRatio !== 0 && lvlRatio !== 1 && lvlRatio !== 0.618,
    };
  });
}

export function resolveChannelScreenGeometry(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  y3AtT1: number,
  plotWidth: number,
  plotHeight: number,
  extendLeft: boolean,
  extendRight: boolean,
): {
  sx1: number;
  sy1: number;
  sx2: number;
  sy2: number;
  dy: number;
  p3HandleX: number;
  p3HandleY: number;
} {
  const dy = y3AtT1 - y1;
  const { sx1, sy1, sx2, sy2 } = resolveSegmentScreenEndpoints(
    x1,
    y1,
    x2,
    y2,
    plotWidth,
    plotHeight,
    extendLeft,
    extendRight,
  );
  return {
    sx1,
    sy1,
    sx2,
    sy2,
    dy,
    p3HandleX: (x1 + x2) / 2,
    p3HandleY: (y1 + y2) / 2 + dy,
  };
}

export function getTextNoteLayout(
  text: string,
  fontSize: DrawingFontSize = "md",
  ctx?: CanvasRenderingContext2D,
): {
  fontPx: number;
  font: string;
  lines: string[];
  lineH: number;
  padX: number;
  padY: number;
  w: number;
  h: number;
} {
  const fontPx = fontSize === "sm" ? 11 : fontSize === "lg" ? 15 : 13;
  const font = `600 ${fontPx}px ${LABEL_FONT_FAMILY}`;
  const raw = text.trim() || "Note";
  const lines = raw.split(/\r?\n/).slice(0, 8);
  const lineH = Math.round(fontPx * 1.35);
  const padX = fontSize === "sm" ? 8 : fontSize === "lg" ? 12 : 10;
  const padY = fontSize === "sm" ? 4 : fontSize === "lg" ? 7 : 5;
  let maxW = 0;
  if (ctx) {
    ctx.font = font;
    for (const line of lines) {
      maxW = Math.max(maxW, ctx.measureText(line).width);
    }
  } else {
    for (const line of lines) {
      maxW = Math.max(maxW, line.length * fontPx * 0.62);
    }
  }
  const w = Math.max(36, Math.ceil(maxW + padX * 2));
  const h = Math.max(22, lines.length * lineH + padY * 2);
  return { fontPx, font, lines, lineH, padX, padY, w, h };
}

export function drawingsToPrimitives(
  drawings: ChartDrawing[],
  decimals: number,
  isDark = true,
): {
  boxes: BoxOverlay[];
  segments: SegmentOverlay[];
  levels: PriceLevel[];
  polylines: PolylineOverlay[];
  notes: DrawingTextNote[];
} {
  const boxes: BoxOverlay[] = [];
  const segments: SegmentOverlay[] = [];
  const levels: PriceLevel[] = [];
  const polylines: PolylineOverlay[] = [];
  const notes: DrawingTextNote[] = [];
  const ptsFactor = computePointsFactor(decimals);

  for (const d of drawings) {
    if (d.visible === false) continue;

    if (d.type === "horizontal") {
      const style = d.lineStyle ?? "solid";
      levels.push({
        id: `udraw-${d.id}`,
        price: d.p1,
        title: d.label
          ? `${d.label} · ${d.p1.toFixed(decimals)}`
          : `Line ${d.p1.toFixed(decimals)}`,
        color: resolveDrawingDisplayColor(d.color, d.type, isDark),
        dashed: style !== "solid",
        lineWidth: d.lineWidth ?? 1.5,
        lineStyle: style,
      });
    } else if (d.type === "horizontal_ray") {
      const style = d.lineStyle ?? "solid";
      segments.push({
        id: `udraw-${d.id}`,
        t1: d.t1,
        y1: d.p1,
        t2: d.t1 + 3600,
        y2: d.p1,
        color: resolveDrawingDisplayColor(d.color, d.type, isDark),
        lineWidth: d.lineWidth ?? 1.5,
        lineStyle: style,
        extend: "right",
        endpoint: "none",
        endpointStart: "hollow_circle",
        kind: "ray",
        labelPosition: "right",
        label: d.label || `R ${d.p1.toFixed(decimals)}`,
      });
    } else if (d.type === "vertical") {
      const style = d.lineStyle ?? "solid";
      segments.push({
        id: `udraw-${d.id}`,
        t1: d.t1,
        y1: d.p1,
        t2: d.t1,
        y2: d.p1,
        color: resolveDrawingDisplayColor(d.color, d.type, isDark),
        lineWidth: d.lineWidth ?? 1.5,
        lineStyle: style,
        extend: "none",
        endpoint: "none",
        kind: "vertical",
        label: d.label,
        labelPosition: "left",
      });
    } else if (d.type === "crossline") {
      const style = d.lineStyle ?? "solid";
      const color = resolveDrawingDisplayColor(d.color, d.type, isDark);
      const width = d.lineWidth ?? 1.5;
      levels.push({
        id: `udraw-${d.id}`,
        price: d.p1,
        title: d.label
          ? `${d.label} · ${d.p1.toFixed(decimals)}`
          : `Cross ${d.p1.toFixed(decimals)}`,
        color,
        dashed: style !== "solid",
        lineWidth: width,
        lineStyle: style,
      });
      segments.push({
        id: `udraw-${d.id}`,
        t1: d.t1,
        y1: d.p1,
        t2: d.t1,
        y2: d.p1,
        color,
        lineWidth: width,
        lineStyle: style,
        extend: "none",
        endpoint: "none",
        kind: "vertical",
        label: d.label,
        labelPosition: "left",
      });
    } else if (
      (d.type === "trendline" ||
        d.type === "ray" ||
        d.type === "extended_line" ||
        d.type === "arrow") &&
      d.t2 != null &&
      d.p2 != null
    ) {
      const extendRight =
        d.type === "ray" || d.type === "extended_line" || Boolean(d.extendRight);
      const extendLeft = d.type === "extended_line" || Boolean(d.extendLeft);
      const extend =
        extendLeft && extendRight
          ? "both"
          : extendLeft
            ? "left"
            : extendRight
              ? "right"
              : "none";
      segments.push({
        id: `udraw-${d.id}`,
        t1: d.t1,
        y1: d.p1,
        t2: d.t2,
        y2: d.p2,
        color: resolveDrawingDisplayColor(d.color, d.type, isDark),
        lineWidth: d.lineWidth ?? 1.75,
        lineStyle: d.lineStyle ?? "solid",
        extend,
        endpoint:
          d.type === "arrow"
            ? "arrow_right"
            : extend !== "none"
              ? "none"
              : "circle",
        kind: d.type === "ray" ? "ray" : "trendline",
        label: d.label,
      });
    } else if (
      d.type === "channel" &&
      d.t2 != null &&
      d.p2 != null &&
      d.p3 != null
    ) {
      const baseColor = resolveDrawingDisplayColor(d.color, d.type, isDark);
      const fillOpacity = d.fillOpacity ?? (isDark ? 0.1 : 0.08);
      const dp = d.p3 - d.p1;
      const top = Math.max(d.p1, d.p2, d.p1 + dp, d.p2 + dp);
      const bottom = Math.min(d.p1, d.p2, d.p1 + dp, d.p2 + dp);
      boxes.push({
        id: `udraw-${d.id}`,
        top,
        bottom,
        startTime: Math.min(d.t1, d.t2),
        endTime: Math.max(d.t1, d.t2),
        extendLeft: d.extendLeft,
        extendRight: d.extendRight,
        color: colorToRgba(baseColor, fillOpacity),
        borderColor: baseColor,
        borderWidth: d.lineWidth ?? 1.5,
        borderStyle: d.lineStyle ?? "solid",
        label: d.label,
        kind: "custom",
        channel: {
          t1: d.t1,
          p1: d.p1,
          t2: d.t2,
          p2: d.p2,
          p3: d.p3,
          showMidline: d.showMidline !== false,
          fillColor: colorToRgba(baseColor, fillOpacity),
        },
      });
    } else if ((d.type === "fvg_box" || d.type === "rect") && d.t2 != null && d.p2 != null) {
      const top = Math.max(d.p1, d.p2);
      const bottom = Math.min(d.p1, d.p2);
      const tStart = Math.min(d.t1, d.t2);
      const tEnd = Math.max(d.t1, d.t2);
      const baseColor = resolveDrawingDisplayColor(d.color, d.type, isDark);
      const isFvg = d.type === "fvg_box";
      const fillOpacity = d.fillOpacity ?? (isDark ? (isFvg ? 0.14 : 0.12) : (isFvg ? 0.11 : 0.09));
      boxes.push({
        id: `udraw-${d.id}`,
        top,
        bottom,
        startTime: tStart,
        endTime: tEnd,
        extendLeft: d.extendLeft,
        extendRight: d.extendRight,
        color: colorToRgba(baseColor, fillOpacity),
        borderColor: baseColor,
        borderWidth: d.lineWidth ?? 1.25,
        borderStyle: d.lineStyle ?? "solid",
        midline: isFvg ? d.showMidline !== false : Boolean(d.showMidline),
        midlineLabel: isFvg ? "CE 50%" : undefined,
        glassStyle: isFvg,
        label: isFvg ? d.label || `Zone Δ ${(top - bottom).toFixed(decimals)}` : d.label,
        kind: "custom",
      });
    } else if (d.type === "fib_retracement" && d.t2 != null && d.p2 != null) {
      const top = Math.max(d.p1, d.p2);
      const bottom = Math.min(d.p1, d.p2);
      const tStart = Math.min(d.t1, d.t2);
      const tEnd = Math.max(d.t1, d.t2);
      const baseColor = resolveDrawingDisplayColor(d.color, d.type, isDark);
      const fillOpacity = d.fillOpacity ?? (isDark ? 0.08 : 0.06);
      boxes.push({
        id: `udraw-${d.id}`,
        top,
        bottom,
        startTime: tStart,
        endTime: tEnd === tStart ? tStart + 60 : tEnd,
        extendLeft: d.extendLeft,
        extendRight: d.extendRight,
        color: colorToRgba(baseColor, fillOpacity),
        borderColor: baseColor,
        borderWidth: d.lineWidth ?? 1,
        borderStyle: d.lineStyle ?? "dashed",
        dashed: (d.lineStyle ?? "dashed") !== "solid",
        midline: false,
        internalLevels: buildFibInternalLevels(
          d.p1,
          d.p2,
          baseColor,
          decimals,
          isDark,
        ),
        label: d.label,
        kind: "custom",
      });
    } else if (
      (d.type === "path" || d.type === "brush") &&
      d.points &&
      d.points.length >= 2
    ) {
      const baseColor = resolveDrawingDisplayColor(d.color, d.type, isDark);
      polylines.push({
        id: `udraw-${d.id}`,
        points: d.points.map((pt) => ({ time: pt.time, price: pt.price })),
        color: baseColor,
        lineWidth: d.lineWidth ?? (d.type === "brush" ? 2.25 : 1.75),
        lineStyle: d.lineStyle ?? "solid",
        endpoint: d.type === "path" && d.arrowEnd !== false ? "arrow_right" : "none",
        smooth: d.type === "brush",
        label: d.label,
        kind: "custom",
      });
    } else if (d.type === "text") {
      notes.push({
        id: `udraw-${d.id}`,
        time: d.t1,
        price: d.p1,
        text: d.label?.trim() || "Note",
        color: resolveDrawingDisplayColor(d.color, d.type, isDark),
        fontSize: d.fontSize ?? "md",
        showBg: d.showBg !== false,
      });
    } else if (
      (d.type === "position_long" || d.type === "position_short") &&
      d.t2 != null
    ) {
      const entry = d.p1;
      const fallbackStop =
        d.type === "position_long" ? entry * 0.995 : entry * 1.005;
      const fallbackTarget =
        d.type === "position_long" ? entry * 1.01 : entry * 0.99;
      const stop = d.stopPrice ?? fallbackStop;
      const target = d.targetPrice ?? d.p2 ?? fallbackTarget;
      const riskDist = Math.abs(entry - stop);
      const rewardDist = Math.abs(target - entry);
      const ratio = riskDist > 0 ? rewardDist / riskDist : 0;
      const tStart = Math.min(d.t1, d.t2);
      const tEnd = Math.max(d.t1, d.t2);

      boxes.push({
        id: `udraw-${d.id}`,
        top: Math.max(entry, target, stop),
        bottom: Math.min(entry, target, stop),
        startTime: tStart,
        endTime: tEnd === tStart ? tStart + 60 : tEnd,
        extendRight: d.extendRight,
        color: "transparent",
        kind: "risk_reward",
        label: d.label,
        riskReward: {
          entry,
          target,
          stop,
          ratio,
          pipsGain: rewardDist * ptsFactor,
          pipsRisk: riskDist * ptsFactor,
        },
      });
    }
  }

  return { boxes, segments, levels, polylines, notes };
}

export function filterActiveDragPrimitives(
  boxes: BoxOverlay[],
  segments: SegmentOverlay[],
  levels: PriceLevel[],
  activeDrag: ChartDrawing | ReadonlyArray<ChartDrawing> | null,
  drawings: ChartDrawing[],
  decimals: number,
  isDark = true,
  polylines: PolylineOverlay[] = [],
  notes: DrawingTextNote[] = [],
): {
  boxes: BoxOverlay[];
  segments: SegmentOverlay[];
  levels: PriceLevel[];
  polylines: PolylineOverlay[];
  notes: DrawingTextNote[];
} {
  const dragList = Array.isArray(activeDrag)
    ? activeDrag
    : activeDrag
      ? [activeDrag]
      : [];
  if (dragList.length === 0) return { boxes, segments, levels, polylines, notes };

  const dragPrimIds = new Set(dragList.map((d) => `udraw-${d.id}`));
  const filteredBoxes = boxes.some((b) => b.id != null && dragPrimIds.has(b.id))
    ? boxes.filter((b) => b.id == null || !dragPrimIds.has(b.id))
    : boxes;
  const filteredSegments = segments.some((s) => s.id != null && dragPrimIds.has(s.id))
    ? segments.filter((s) => s.id == null || !dragPrimIds.has(s.id))
    : segments;
  const filteredPolylines = polylines.some((p) => p.id != null && dragPrimIds.has(p.id))
    ? polylines.filter((p) => p.id == null || !dragPrimIds.has(p.id))
    : polylines;
  const filteredNotes = notes.some((n) => dragPrimIds.has(n.id))
    ? notes.filter((n) => !dragPrimIds.has(n.id))
    : notes;

  let filteredLevels = levels;
  if (levels.some((l) => l.id != null && dragPrimIds.has(l.id))) {
    filteredLevels = levels.filter((l) => l.id == null || !dragPrimIds.has(l.id));
  }
  for (const dragItem of dragList) {
    const dragPrimId = `udraw-${dragItem.id}`;
    if (levels.some((l) => l.id === dragPrimId)) continue;
    const orig = drawings.find((d) => d.id === dragItem.id);
    if (orig?.type === "horizontal") {
      const expectedTitle = orig.label
        ? `${orig.label} · ${orig.p1.toFixed(decimals)}`
        : `Line ${orig.p1.toFixed(decimals)}`;
      const expectedColor = resolveDrawingDisplayColor(orig.color, orig.type, isDark);
      for (let i = filteredLevels.length - 1; i >= 0; i--) {
        const l = filteredLevels[i]!;
        if (
          !l.dashed &&
          l.price === orig.p1 &&
          l.title === expectedTitle &&
          l.color === expectedColor
        ) {
          filteredLevels = [...filteredLevels.slice(0, i), ...filteredLevels.slice(i + 1)];
          break;
        }
      }
    }
  }

  return {
    boxes: filteredBoxes,
    segments: filteredSegments,
    levels: filteredLevels,
    polylines: filteredPolylines,
    notes: filteredNotes,
  };
}

export function getDrawingHandlePositions(
  d: ChartDrawing,
  viewport: ViewportState,
  times: Float64Array,
  plotHeight: number,
  isDark = true,
): Array<{ handle: DrawingHandleKind; x: number; y: number; color: string }> {
  if (d.visible === false) return [];
  const { plotWidth } = viewport.dimensions;
  const x1 = logicalToScreenX(timeToLogical(d.t1, times), viewport.logicalRange, plotWidth);
  const y1 = priceToScreenY(d.p1, viewport.priceRange, plotHeight);
  const lockAccent = d.locked ? "#94a3b8" : null;
  const resolvedColor = resolveDrawingDisplayColor(d.color, d.type, isDark);

  if (d.type === "horizontal") {
    return [
      {
        handle: "p1",
        x: Math.min(plotWidth - 24, Math.max(24, x1)),
        y: y1,
        color: lockAccent ?? resolvedColor,
      },
    ];
  }

  if (d.type === "horizontal_ray" || d.type === "crossline") {
    return [
      {
        handle: "p1",
        x: x1,
        y: y1,
        color: lockAccent ?? resolvedColor,
      },
    ];
  }

  if (d.type === "vertical") {
    return [
      {
        handle: "p1",
        x: x1,
        y: plotHeight / 2,
        color: lockAccent ?? resolvedColor,
      },
    ];
  }

  if (d.type === "text") {
    const layout = getTextNoteLayout(d.label || "Note", d.fontSize ?? "md");
    return [
      {
        handle: "p1",
        x: x1 - layout.w / 2,
        y: y1,
        color: lockAccent ?? resolvedColor,
      },
    ];
  }

  if (d.type === "path" && d.points && d.points.length >= 2) {
    const primaryColor = lockAccent ?? resolvedColor;
    const out: Array<{ handle: DrawingHandleKind; x: number; y: number; color: string }> = [];
    for (let i = 0; i < d.points.length; i++) {
      const pt = d.points[i]!;
      out.push({
        handle: `pt:${i}`,
        x: logicalToScreenX(timeToLogical(pt.time, times), viewport.logicalRange, plotWidth),
        y: priceToScreenY(pt.price, viewport.priceRange, plotHeight),
        color: primaryColor,
      });
    }
    return out;
  }

  if (d.type === "brush" && d.points && d.points.length >= 2) {
    const primaryColor = lockAccent ?? resolvedColor;
    const first = d.points[0]!;
    const last = d.points[d.points.length - 1]!;
    return [
      {
        handle: "body",
        x: logicalToScreenX(timeToLogical(first.time, times), viewport.logicalRange, plotWidth),
        y: priceToScreenY(first.price, viewport.priceRange, plotHeight),
        color: primaryColor,
      },
      {
        handle: "body",
        x: logicalToScreenX(timeToLogical(last.time, times), viewport.logicalRange, plotWidth),
        y: priceToScreenY(last.price, viewport.priceRange, plotHeight),
        color: primaryColor,
      },
    ];
  }

  const primaryColor = lockAccent ?? resolvedColor;
  const handles: Array<{ handle: DrawingHandleKind; x: number; y: number; color: string }> = [
    { handle: "p1", x: x1, y: y1, color: primaryColor },
  ];

  if (d.t2 != null) {
    const x2 = logicalToScreenX(timeToLogical(d.t2, times), viewport.logicalRange, plotWidth);
    if (d.type === "position_long" || d.type === "position_short") {
      const stop = d.stopPrice ?? d.p1;
      const target = d.targetPrice ?? d.p2 ?? d.p1;
      const midX = (x1 + x2) / 2;
      handles.push(
        { handle: "p2", x: x2, y: y1, color: "#94a3b8" },
        {
          handle: "target",
          x: midX,
          y: priceToScreenY(target, viewport.priceRange, plotHeight),
          color: lockAccent ?? (isDark ? "#10b981" : "#059669"),
        },
        {
          handle: "stop",
          x: midX,
          y: priceToScreenY(stop, viewport.priceRange, plotHeight),
          color: lockAccent ?? (isDark ? "#f43f5e" : "#e11d48"),
        },
      );
    } else if (d.p2 != null && (d.type === "fvg_box" || d.type === "rect" || d.type === "fib_retracement")) {
      const y2 = priceToScreenY(d.p2, viewport.priceRange, plotHeight);
      const minX = Math.min(x1, x2);
      const maxX = Math.max(x1, x2);
      const minY = Math.min(y1, y2);
      const maxY = Math.max(y1, y2);
      const midX = (minX + maxX) / 2;
      const midY = (minY + maxY) / 2;
      handles.push(
        { handle: "p2", x: x2, y: y2, color: primaryColor },
        { handle: "p1x_p2y", x: x1, y: y2, color: primaryColor },
        { handle: "p2x_p1y", x: x2, y: y1, color: primaryColor },
      );
      if (maxX - minX >= 28) {
        handles.push(
          { handle: "top", x: midX, y: minY, color: primaryColor },
          { handle: "bottom", x: midX, y: maxY, color: primaryColor },
        );
      }
      if (maxY - minY >= 28) {
        handles.push(
          { handle: "left", x: minX, y: midY, color: primaryColor },
          { handle: "right", x: maxX, y: midY, color: primaryColor },
        );
      }
    } else if (d.type === "channel" && d.p2 != null && d.p3 != null) {
      const y2 = priceToScreenY(d.p2, viewport.priceRange, plotHeight);
      const y3AtT1 = priceToScreenY(d.p3, viewport.priceRange, plotHeight);
      const dy = y3AtT1 - y1;
      handles.push(
        { handle: "p2", x: x2, y: y2, color: primaryColor },
        {
          handle: "p3",
          x: (x1 + x2) / 2,
          y: (y1 + y2) / 2 + dy,
          color: primaryColor,
        },
      );
    } else if (d.p2 != null) {
      handles.push({
        handle: "p2",
        x: x2,
        y: priceToScreenY(d.p2, viewport.priceRange, plotHeight),
        color: primaryColor,
      });
    }
  }

  return handles;
}

export function computeEdgeAutoPanVelocity(
  relX: number,
  plotWidth: number,
  marginPx = 36,
  maxPxPerSec = 520,
): number {
  if (plotWidth <= marginPx * 2) return 0;
  if (relX < marginPx) {
    const ratio = Math.min(1, Math.max(0, (marginPx - relX) / marginPx));
    return -maxPxPerSec * ratio * ratio;
  }
  if (relX > plotWidth - marginPx) {
    const ratio = Math.min(1, Math.max(0, (relX - (plotWidth - marginPx)) / marginPx));
    return maxPxPerSec * ratio * ratio;
  }
  return 0;
}

export function applyDrawingHandleDrag(
  drawing: ChartDrawing,
  handle: DrawingHandleKind,
  nextTime: number,
  nextPrice: number,
  anchorStart?: { t: number; p: number; original: ChartDrawing },
): ChartDrawing {
  if (drawing.locked) return drawing;

  if (handle === "body" && anchorStart) {
    const dt = nextTime - anchorStart.t;
    const dp = nextPrice - anchorStart.p;
    const orig = anchorStart.original;
    return {
      ...orig,
      t1: orig.t1 + dt,
      p1: orig.p1 + dp,
      t2: orig.t2 != null ? orig.t2 + dt : undefined,
      p2: orig.p2 != null ? orig.p2 + dp : undefined,
      t3: orig.t3 != null ? orig.t3 + dt : undefined,
      p3: orig.p3 != null ? orig.p3 + dp : undefined,
      points: orig.points
        ? orig.points.map((pt) => ({ time: pt.time + dt, price: pt.price + dp }))
        : undefined,
      stopPrice: orig.stopPrice != null ? orig.stopPrice + dp : undefined,
      targetPrice: orig.targetPrice != null ? orig.targetPrice + dp : undefined,
    };
  }
  if (drawing.type === "horizontal") {
    return { ...drawing, p1: nextPrice };
  }
  if (drawing.type === "horizontal_ray" || drawing.type === "crossline" || drawing.type === "text") {
    return { ...drawing, t1: nextTime, p1: nextPrice };
  }
  if (drawing.type === "vertical") {
    return { ...drawing, t1: nextTime };
  }
  if (drawing.type === "path" && drawing.points && handle.startsWith("pt:")) {
    const idx = Number(handle.slice(3));
    if (Number.isInteger(idx) && idx >= 0 && idx < drawing.points.length) {
      const nextPoints = drawing.points.map((pt, i) =>
        i === idx ? { time: nextTime, price: nextPrice } : pt,
      );
      const first = nextPoints[0]!;
      const last = nextPoints[nextPoints.length - 1]!;
      return {
        ...drawing,
        points: nextPoints,
        t1: first.time,
        p1: first.price,
        t2: last.time,
        p2: last.price,
      };
    }
    return drawing;
  }
  if (drawing.type === "channel" && drawing.t2 != null && drawing.p2 != null) {
    if (handle === "p3") {
      const spanT = drawing.t2 - drawing.t1;
      const ratio = Math.abs(spanT) > 1e-6 ? (nextTime - drawing.t1) / spanT : 0;
      const baseAtTime = drawing.p1 + (drawing.p2 - drawing.p1) * ratio;
      const dp = nextPrice - baseAtTime;
      return { ...drawing, t3: nextTime, p3: drawing.p1 + dp };
    }
    if (handle === "p1") {
      const dp = (drawing.p3 ?? drawing.p1) - drawing.p1;
      return { ...drawing, t1: nextTime, p1: nextPrice, p3: nextPrice + dp };
    }
    if (handle === "p2") {
      return { ...drawing, t2: nextTime, p2: nextPrice };
    }
  }
  if (drawing.type === "position_long" || drawing.type === "position_short") {
    if (handle === "target") {
      return { ...drawing, targetPrice: nextPrice };
    }
    if (handle === "stop") {
      return { ...drawing, stopPrice: nextPrice };
    }
    if (handle === "p2") {
      return { ...drawing, t2: nextTime };
    }
    // Dragging p1 shifts entry price & start time
    return { ...drawing, t1: nextTime, p1: nextPrice };
  }
  if (
    (drawing.type === "fvg_box" || drawing.type === "rect" || drawing.type === "fib_retracement") &&
    drawing.t2 != null &&
    drawing.p2 != null
  ) {
    if (handle === "p1x_p2y") {
      return { ...drawing, t1: nextTime, p2: nextPrice };
    }
    if (handle === "p2x_p1y") {
      return { ...drawing, t2: nextTime, p1: nextPrice };
    }
    if (handle === "top") {
      return drawing.p1 >= drawing.p2
        ? { ...drawing, p1: nextPrice }
        : { ...drawing, p2: nextPrice };
    }
    if (handle === "bottom") {
      return drawing.p1 <= drawing.p2
        ? { ...drawing, p1: nextPrice }
        : { ...drawing, p2: nextPrice };
    }
    if (handle === "left") {
      return drawing.t1 <= drawing.t2
        ? { ...drawing, t1: nextTime }
        : { ...drawing, t2: nextTime };
    }
    if (handle === "right") {
      return drawing.t1 >= drawing.t2
        ? { ...drawing, t1: nextTime }
        : { ...drawing, t2: nextTime };
    }
  }
  if (handle === "p1") {
    return { ...drawing, t1: nextTime, p1: nextPrice };
  }
  if (handle === "p2") {
    return { ...drawing, t2: nextTime, p2: nextPrice };
  }
  return drawing;
}

export function screenPointToChartCoords(
  screenX: number,
  screenY: number,
  viewport: ViewportState,
  times: Float64Array,
  plotHeight: number,
): { time: number; price: number; logical: number } {
  const logical = screenXToLogical(screenX, viewport.logicalRange, viewport.dimensions.plotWidth);
  const clampedY = Math.max(0, Math.min(plotHeight, screenY));
  const price = screenYToPrice(clampedY, viewport.priceRange, plotHeight);
  const time =
    times.length > 0
      ? logicalToTime(logical, times)
      : Math.floor(Date.now() / 1000);
  return { time, price, logical };
}
