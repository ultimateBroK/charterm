import type { TradingCandle, TradingBox, TradingSegment, TradingLevel } from "@/components/charts/trading-chart";

export type DrawingToolType =
  | "cursor"
  | "trendline"
  | "horizontal"
  | "fvg_box"
  | "position_long"
  | "position_short"
  | "measure";

export type MagnetMode = "off" | "weak" | "strong";

export interface UserDrawing {
  id: string;
  type: DrawingToolType;
  t1: number; // Unix seconds
  p1: number;
  t2?: number; // Unix seconds
  p2?: number;
  color?: string;
  lineWidth?: number;
  positionConfig?: {
    entryPrice: number;
    stopLossPrice: number;
    takeProfitPrice: number;
    riskRewardRatio: number;
    pipsGain: number;
    pipsRisk: number;
    lotSize: number;
  };
  measureConfig?: {
    barsCount: number;
    timeDeltaSec: number;
    pipsDelta: number;
    percentChange: number;
  };
}

/**
 * Vela-style Magnet: Snaps coordinate to nearest candle OHLC.
 */
export function snapToCandleOHLC(
  timeSec: number,
  price: number,
  candles: TradingCandle[],
  magnetMode: MagnetMode,
  overrideStrong = false,
): { time: number; price: number } {
  if (magnetMode === "off" && !overrideStrong) {
    return { time: timeSec, price };
  }

  if (candles.length === 0) return { time: timeSec, price };

  // 1. Find nearest candle by timestamp
  let low = 0;
  let high = candles.length - 1;
  while (low <= high) {
    const mid = (low + high) >> 1;
    const cTime = candles[mid]!.time > 1e11 ? Math.floor(candles[mid]!.time / 1000) : candles[mid]!.time;
    if (cTime === timeSec) {
      low = mid;
      high = mid;
      break;
    }
    if (cTime < timeSec) low = mid + 1;
    else high = mid - 1;
  }

  // Pick whichever neighboring index is closest to timeSec
  let idx = Math.max(0, Math.min(candles.length - 1, low));
  let bestDiff = Infinity;
  for (const candidate of [low - 1, low, high, high + 1]) {
    if (candidate >= 0 && candidate < candles.length) {
      const cTime = candles[candidate]!.time > 1e11 ? Math.floor(candles[candidate]!.time / 1000) : candles[candidate]!.time;
      const diff = Math.abs(timeSec - cTime);
      if (diff < bestDiff) {
        bestDiff = diff;
        idx = candidate;
      }
    }
  }

  const candle = candles[idx]!;
  const cTime = candle.time > 1e11 ? Math.floor(candle.time / 1000) : candle.time;

  // 2. Snap to closest of Open, High, Low, Close
  const levels = [candle.open, candle.high, candle.low, candle.close];
  let closestPrice = levels[0]!;
  let minDiff = Math.abs(price - closestPrice);

  for (let i = 1; i < levels.length; i++) {
    const lvl = levels[i]!;
    const diff = Math.abs(price - lvl);
    if (diff < minDiff) {
      minDiff = diff;
      closestPrice = lvl;
    }
  }

  return { time: cTime, price: closestPrice };
}

/**
 * Vela-style Shift-Lock: Constrains angle to nearest 0°, 45°, 90°.
 */
export function applyShiftAngleSnap(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
): { x: number; y: number } {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const dist = Math.hypot(dx, dy);
  if (dist < 1) return { x: x2, y: y2 };

  let angle = Math.atan2(dy, dx); // radians -pi to pi
  const snapStep = Math.PI / 4; // 45 degrees
  angle = Math.round(angle / snapStep) * snapStep;

  return {
    x: x1 + Math.cos(angle) * dist,
    y: y1 + Math.sin(angle) * dist,
  };
}

/**
 * Converts user-created drawings into native Aurora chart primitives.
 */
export function convertDrawingsToPrimitives(
  drawings: UserDrawing[],
  candles: TradingCandle[],
  accountBalance = 10000,
  riskPercent = 1.0,
  decimals = 5,
): {
  boxes: TradingBox[];
  segments: TradingSegment[];
  levels: TradingLevel[];
} {
  const boxes: TradingBox[] = [];
  const segments: TradingSegment[] = [];
  const levels: TradingLevel[] = [];

  const pipMultiplier = decimals === 5 || decimals === 3 ? 10 : 1;
  const pipUnit = Math.pow(10, -(decimals - (decimals === 5 || decimals === 3 ? 1 : 0)));

  for (const d of drawings) {
    if (d.type === "trendline" && d.t2 != null && d.p2 != null) {
      segments.push({
        id: `draw-${d.id}`,
        t1: d.t1,
        y1: d.p1,
        t2: d.t2,
        y2: d.p2,
        color: d.color || "#38bdf8",
        lineWidth: d.lineWidth || 1.5,
        lineStyle: "solid",
        kind: "trendline",
      });
    } else if (d.type === "horizontal") {
      levels.push({
        price: d.p1,
        title: `Level ${d.p1.toFixed(decimals)}`,
        color: d.color || "#fbbf24",
        dashed: true,
      });
    } else if (d.type === "fvg_box" && d.t2 != null && d.p2 != null) {
      const top = Math.max(d.p1, d.p2);
      const bottom = Math.min(d.p1, d.p2);
      boxes.push({
        id: `draw-${d.id}`,
        top,
        bottom,
        startTime: Math.min(d.t1, d.t2),
        endTime: Math.max(d.t1, d.t2),
        color: d.color || "rgba(56, 189, 248, 0.12)",
        borderColor: "#38bdf8",
        borderWidth: 1,
        midline: true,
        midlineLabel: "CE 50%",
        midlineColor: "#38bdf8",
        label: "FVG / OB Zone",
        labelAlign: "top-left",
        glassStyle: true,
      });
    } else if (
      (d.type === "position_long" || d.type === "position_short") &&
      d.t2 != null &&
      d.p2 != null
    ) {
      const isLong = d.type === "position_long";
      const entry = d.p1;
      const target = d.p2;
      // Default stop loss at opposite side
      const pipsGain = Math.abs(target - entry) / (pipUnit || 0.0001);
      const pipsRisk = Math.max(1, pipsGain / 2);
      const stop = isLong ? entry - pipsRisk * pipUnit : entry + pipsRisk * pipUnit;
      const ratio = pipsGain / Math.max(0.1, pipsRisk);

      // Institutional Lot Size Calculator
      const dollarRisk = (accountBalance * riskPercent) / 100;
      const dollarsPerPipOneLot = 10;
      const lotSize = Math.max(0.01, Number((dollarRisk / (pipsRisk * dollarsPerPipOneLot)).toFixed(2)));

      boxes.push({
        id: `draw-${d.id}`,
        top: Math.max(entry, target, stop),
        bottom: Math.min(entry, target, stop),
        startTime: Math.min(d.t1, d.t2),
        endTime: Math.max(d.t1, d.t2) + 3600 * 4,
        color: isLong ? "rgba(16, 185, 129, 0.15)" : "rgba(244, 63, 94, 0.15)",
        borderColor: isLong ? "#10b981" : "#f43f5e",
        label: `${isLong ? "LONG" : "SHORT"} (${lotSize} lot | R:R 1:${ratio.toFixed(2)})`,
        riskReward: {
          entry,
          target,
          stop,
          ratio,
          pipsGain,
          pipsRisk,
        },
      });
    } else if (d.type === "measure" && d.t2 != null && d.p2 != null) {
      const pips = Math.abs(d.p2 - d.p1) / (pipUnit || 0.0001);
      const pct = d.p1 !== 0 ? ((d.p2 - d.p1) / d.p1) * 100 : 0;
      segments.push({
        id: `draw-${d.id}`,
        t1: d.t1,
        y1: d.p1,
        t2: d.t2,
        y2: d.p2,
        color: "#a855f7",
        lineWidth: 1.5,
        lineStyle: "dashed",
        endpoint: "arrow_right",
        label: `${pct >= 0 ? "+" : ""}${pct.toFixed(2)}% (${pips.toFixed(1)} pips)`,
        labelBgColor: "rgba(15, 23, 42, 0.85)",
        labelColor: "#ffffff",
      });
    }
  }

  return { boxes, segments, levels };
}
