import type { TradingCandle, TradingMarker } from "@/lib/charts/types";
import { toUnixSeconds } from "@/lib/forex/candle";

export type PaLocationAnchor = {
  low: number;
  high: number;
  source: "sr" | "ob" | "fvg" | "htf" | "liq" | "swing";
  direction?: "bull" | "bear" | "neutral";
};

export type PaTriggerKind =
  | "pin_bull"
  | "pin_bear"
  | "eng_bull"
  | "eng_bear"
  | "ib_bull"
  | "ib_bear";

export type DetectPaTriggersOptions = {
  candles: TradingCandle[];
  anchors?: PaLocationAnchor[];
  isLiveBarUnclosed?: boolean;
  isDark?: boolean;
  maxMarkers?: number;
};

function computeRollingAtr14(candles: TradingCandle[]): number[] {
  const n = candles.length;
  const out = new Array<number>(n).fill(0);
  if (n === 0) return out;
  let rolling = Math.max(0, candles[0]!.high - candles[0]!.low);
  out[0] = rolling;
  for (let i = 1; i < n; i++) {
    const c = candles[i]!;
    const prevClose = candles[i - 1]!.close;
    const tr = Math.max(
      c.high - c.low,
      Math.abs(c.high - prevClose),
      Math.abs(c.low - prevClose),
    );
    if (i < 14) {
      rolling = (rolling * i + tr) / (i + 1);
    } else {
      rolling = (rolling * 13 + tr) / 14;
    }
    out[i] = rolling;
  }
  return out;
}

function buildCausalSwingAnchors(
  candles: TradingCandle[],
  atrSeries: number[],
  swingLen = 3,
): Array<PaLocationAnchor & { barIndex: number }> {
  const anchors: Array<PaLocationAnchor & { barIndex: number }> = [];
  const n = candles.length;
  if (n < swingLen * 2 + 1) return anchors;

  for (let i = swingLen; i < n - swingLen; i++) {
    const bar = candles[i]!;
    const atr = Math.max(atrSeries[i] ?? 0, (bar.high - bar.low) * 0.5, 1e-9);
    const pad = atr * 0.25;
    let isHigh = true;
    let isLow = true;
    for (let j = i - swingLen; j <= i + swingLen; j++) {
      if (j === i) continue;
      if (candles[j]!.high >= bar.high) isHigh = false;
      if (candles[j]!.low <= bar.low) isLow = false;
    }
    if (isHigh) {
      anchors.push({
        low: bar.high - pad,
        high: bar.high + pad,
        source: "swing",
        direction: "bear",
        barIndex: i + swingLen,
      });
    } else if (isLow) {
      anchors.push({
        low: bar.low - pad,
        high: bar.low + pad,
        source: "swing",
        direction: "bull",
        barIndex: i + swingLen,
      });
    }
  }
  return anchors;
}

function matchesLocationAnchor(
  zoneLow: number,
  zoneHigh: number,
  dir: "bull" | "bear",
  barAtr: number,
  anchors: PaLocationAnchor[],
): boolean {
  const tol = barAtr * 0.25;
  for (const a of anchors) {
    if (a.direction && a.direction !== "neutral" && a.direction !== dir) {
      continue;
    }
    const lo = Math.min(a.low, a.high) - tol;
    const hi = Math.max(a.low, a.high) + tol;
    if (zoneLow <= hi && zoneHigh >= lo) {
      return true;
    }
  }
  return false;
}

/**
 * Detects high-conviction Price Action candle triggers (Pinbar, Engulfing, Inside Bar Breakout)
 * strictly gated by contextual location anchors (S/R zones, SMC OB/FVG, HTF levels, Liquidity pools,
 * or causal swing levels) to prevent mid-range signal spam.
 */
export function detectLocationGatedPaTriggers(
  options: DetectPaTriggersOptions,
): TradingMarker[] {
  const {
    candles,
    isLiveBarUnclosed = false,
    isDark = true,
  } = options;

  const closedCount = isLiveBarUnclosed ? candles.length - 1 : candles.length;
  if (closedCount < 6) return [];

  const closed = candles.slice(0, closedCount);
  const atrSeries = computeRollingAtr14(closed);
  const externalAnchors = options.anchors ?? [];
  const useSwingFallback = externalAnchors.length === 0;
  const causalSwings = useSwingFallback ? buildCausalSwingAnchors(closed, atrSeries, 3) : [];

  const scanBars = 96;
  const startIdx = Math.max(2, closed.length - scanBars);
  const maxMarkers = options.maxMarkers;
  const cooldownBars = 3;

  const rawHits: Array<{
    barIdx: number;
    kind: PaTriggerKind;
    dir: "bull" | "bear";
    score: number;
    marker: TradingMarker;
  }> = [];

  for (let i = startIdx; i < closed.length; i++) {
    const bar = closed[i]!;
    const prev = closed[i - 1]!;
    const mother = closed[i - 2]!;
    const barAtr = atrSeries[i] ?? 0;
    const range = bar.high - bar.low;
    if (!(barAtr > 0) || !(range > 0)) continue;

    const body = Math.abs(bar.close - bar.open);
    const upperWick = bar.high - Math.max(bar.open, bar.close);
    const lowerWick = Math.min(bar.open, bar.close) - bar.low;
    const isBull = bar.close >= bar.open;

    const activeAnchors: PaLocationAnchor[] = useSwingFallback
      ? causalSwings.filter((s) => s.barIndex <= i).slice(-8)
      : externalAnchors;

    if (activeAnchors.length === 0) continue;

    let detected: { kind: PaTriggerKind; dir: "bull" | "bear"; label: string; score: number } | null = null;

    // 1. Bullish / Bearish Pinbar (strict rejection wick + close third + ATR floor)
    if (range >= barAtr * 0.55) {
      const bullPin =
        lowerWick >= Math.max(body * 1.8, range * 0.5) &&
        upperWick <= range * 0.25 &&
        bar.close >= bar.low + range * 0.6 &&
        matchesLocationAnchor(bar.low, bar.high, "bull", barAtr, activeAnchors);
      const bearPin =
        upperWick >= Math.max(body * 1.8, range * 0.5) &&
        lowerWick <= range * 0.25 &&
        bar.close <= bar.low + range * 0.4 &&
        matchesLocationAnchor(bar.low, bar.high, "bear", barAtr, activeAnchors);

      if (bullPin) {
        detected = {
          kind: "pin_bull",
          dir: "bull",
          label: "Pin ↑",
          score: 2 + lowerWick / range,
        };
      } else if (bearPin) {
        detected = {
          kind: "pin_bear",
          dir: "bear",
          label: "Pin ↓",
          score: 2 + upperWick / range,
        };
      }
    }

    // 2. Bullish / Bearish Engulfing Displacement
    if (!detected && range >= barAtr * 0.9 && body >= range * 0.5) {
      const prevBody = Math.abs(prev.close - prev.open);
      const prevBear = prev.close < prev.open;
      const prevBull = prev.close > prev.open;
      const clusterLow = Math.min(bar.low, prev.low);
      const clusterHigh = Math.max(bar.high, prev.high);

      if (
        isBull &&
        prevBear &&
        bar.close > prev.open &&
        bar.open <= prev.close + barAtr * 0.08 &&
        body >= prevBody * 1.05 &&
        matchesLocationAnchor(clusterLow, clusterHigh, "bull", barAtr, activeAnchors)
      ) {
        detected = {
          kind: "eng_bull",
          dir: "bull",
          label: "Eng ↑",
          score: 2.3 + range / barAtr,
        };
      } else if (
        !isBull &&
        prevBull &&
        bar.close < prev.open &&
        bar.open >= prev.close - barAtr * 0.08 &&
        body >= prevBody * 1.05 &&
        matchesLocationAnchor(clusterLow, clusterHigh, "bear", barAtr, activeAnchors)
      ) {
        detected = {
          kind: "eng_bear",
          dir: "bear",
          label: "Eng ↓",
          score: 2.3 + range / barAtr,
        };
      }
    }

    // 3. Inside Bar Breakout at Key Zone
    if (!detected && range >= barAtr * 0.7) {
      const prevIsInside = prev.high <= mother.high && prev.low >= mother.low;
      if (prevIsInside) {
        const clusterLow = Math.min(mother.low, prev.low, bar.low);
        const clusterHigh = Math.max(mother.high, prev.high, bar.high);
        if (
          bar.close > mother.high &&
          isBull &&
          matchesLocationAnchor(clusterLow, clusterHigh, "bull", barAtr, activeAnchors)
        ) {
          detected = {
            kind: "ib_bull",
            dir: "bull",
            label: "IB ↑",
            score: 1.9 + range / barAtr,
          };
        } else if (
          bar.close < mother.low &&
          !isBull &&
          matchesLocationAnchor(clusterLow, clusterHigh, "bear", barAtr, activeAnchors)
        ) {
          detected = {
            kind: "ib_bear",
            dir: "bear",
            label: "IB ↓",
            score: 1.9 + range / barAtr,
          };
        }
      }
    }

    if (!detected) continue;

    const isBuy = detected.dir === "bull";
    const bullColor = isDark ? "#34D399" : "#059669";
    const bearColor = isDark ? "#FB7185" : "#E11D48";

    rawHits.push({
      barIdx: i,
      kind: detected.kind,
      dir: detected.dir,
      score: detected.score,
      marker: {
        time: toUnixSeconds(bar.time),
        position: isBuy ? "belowBar" : "aboveBar",
        color: isBuy ? bullColor : bearColor,
        shape: isBuy ? "arrowUp" : "arrowDown",
        text: detected.label,
        price: isBuy ? bar.low : bar.high,
        kind: "playbook",
        priority: 72,
      },
    });
  }

  // Enforce same-direction cooldown chronologically, then keep latest/highest-budget markers
  const spaced: typeof rawHits = [];
  let lastBullIdx = -Infinity;
  let lastBearIdx = -Infinity;
  for (const hit of rawHits) {
    if (hit.dir === "bull") {
      if (hit.barIdx - lastBullIdx < cooldownBars) continue;
      lastBullIdx = hit.barIdx;
    } else {
      if (hit.barIdx - lastBearIdx < cooldownBars) continue;
      lastBearIdx = hit.barIdx;
    }
    spaced.push(hit);
  }

  const out = typeof maxMarkers === "number" ? spaced.slice(-maxMarkers) : spaced;
  return out.map((h) => h.marker);
}
