import type {
  TradingBand,
  TradingBox,
  TradingCandle,
  TradingLevel,
  TradingLine,
  TradingMarker,
  TradingPolyline,
  TradingSegment,
} from "@/components/charts/trading-chart";
import type { IndicatorVisibility } from "@/lib/desk/indicator-profiles";
import type { DeskAdhdIndicators } from "@/lib/desk/types";
import {
  getSymbolMarketBreakBoxes,
  getSymbolMarketStatus,
  getSymbolProfile,
  isSymbolMarketClosed,
} from "@/lib/forex/market-schedule";
import { getPipSize } from "@/lib/forex/instruments";
import { toUnixSeconds } from "@/lib/forex/candle";

// =============================================================================
// 1. CLEAN LEVELS BUILDER
// =============================================================================

export type CleanLevelsOptions = {
  adhd?: DeskAdhdIndicators;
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
 * Builds ADHD Pro horizontal price levels according to indicator.pine:
 * - HTF Key Levels: PDH/PDL (#D97706), 2D H/L (#7E22CE), PWH/PWL (#2563EB)
 * - Order Flow: Session POC (#EF4444), VAH (#3B82F6), VAL (#10B981), vPOC (#F59E0B)
 * - Multi-Timeframe Pivots: P (#FB8C00), R1-R5 (#0077FF), S1-S5 (#FF1100)
 * - ProTrade Risk/Reward Lines: Entry, SL, TP1, TP2, TP3
 */
export function buildCleanLevels(_options: CleanLevelsOptions): TradingLevel[] {
  // HTF Key Levels are rendered as Right Ray segments in buildCleanSegments (no full-screen horizontal lines)
  return [];
}

// =============================================================================
// 2. CLEAN BOXES BUILDER
// =============================================================================

export type CleanBoxesOptions = {
  adhd?: DeskAdhdIndicators;
  indicators: IndicatorVisibility;
  candles?: TradingCandle[];
  currentPrice?: number;
  symbol?: string;
  locale?: "vi" | "en";
  timeframe?: string;
};

export function formatWeekendGap(
  deltaPrice: number,
  symbol: string,
  locale: "vi" | "en" = "vi",
): {
  gapPips: number;
  gapDirection: "up" | "down" | "flat";
  gapText: string;
} {
  const pipSize = getPipSize(symbol);
  const gapPips = Math.round((deltaPrice / pipSize) * 10) / 10;
  const isGold = symbol.toUpperCase().includes("XAU") || symbol.toUpperCase().includes("GOLD");
  const unit = isGold ? "pts" : "pips";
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

/**
 * Builds ADHD Pro boxes according to indicator.pine:
 * - ProTrade Risk/Reward box: Profit zone (green) & Risk zone (red)
 * - SMC Order Blocks (+OB/-OB) & Breaker Blocks (+BB/-BB) with 50% Mean Threshold
 * - ICT Killzone Sessions: Asia, London, NY AM, NY PM
 */
export function buildCleanBoxes(options: CleanBoxesOptions): TradingBox[] {
  const { adhd, indicators, candles } = options;
  const boxes: TradingBox[] = [];

  if (Object.values(indicators).every((v) => !v)) {
    return [];
  }

  const lastCandle = candles && candles.length > 0 ? candles[candles.length - 1] : undefined;
  const currentChartTime = lastCandle ? lastCandle.time : Math.floor(Date.now() / 1000);

  // Order Flow Value Area boxes removed

  // 2. SMC Order Blocks (+OB/-OB) & Breaker Blocks (+BB/-BB)
  if (indicators.ob && adhd?.smc) {
    const { bullObs, bearObs, bullBbs, bearBbs } = adhd.smc;

    // Bullish OB (+OB Cầu)
    bullObs.forEach((ob, idx) => {
      boxes.push({
        id: `smc-bull-ob-${idx}`,
        top: ob.top,
        bottom: ob.bottom,
        startTime: ob.startTime,
        endTime: ob.endTime,
        color: "rgba(5, 150, 105, 0.2)",
        borderColor: "rgba(5, 150, 105, 0.6)",
        borderWidth: 1,
        label: "+OB (Cầu)",
        labelColor: "#059669",
        labelAlign: "bottom-left",
        midline: true,
        midlineLabel: "50% MT",
        midlineColor: "rgba(5, 150, 105, 0.7)",
        extendRight: !ob.mitigated,
        kind: "ob",
      });
    });

    // Bearish OB (-OB Cung)
    bearObs.forEach((ob, idx) => {
      boxes.push({
        id: `smc-bear-ob-${idx}`,
        top: ob.top,
        bottom: ob.bottom,
        startTime: ob.startTime,
        endTime: ob.endTime,
        color: "rgba(225, 29, 72, 0.2)",
        borderColor: "rgba(225, 29, 72, 0.6)",
        borderWidth: 1,
        label: "-OB (Cung)",
        labelColor: "#E11D48",
        labelAlign: "top-left",
        midline: true,
        midlineLabel: "50% MT",
        midlineColor: "rgba(225, 29, 72, 0.7)",
        extendRight: !ob.mitigated,
        kind: "ob",
      });
    });

    // Bullish Breakers (+BB Đỡ)
    bullBbs.forEach((bb, idx) => {
      boxes.push({
        id: `smc-bull-bb-${idx}`,
        top: bb.top,
        bottom: bb.bottom,
        startTime: bb.startTime,
        endTime: bb.endTime,
        color: "rgba(37, 99, 235, 0.2)",
        borderColor: "rgba(37, 99, 235, 0.6)",
        borderWidth: 1,
        dashed: true,
        label: "+BB (Đỡ)",
        labelColor: "#2563EB",
        labelAlign: "top-left",
        midline: true,
        midlineLabel: "50% MT",
        midlineColor: "rgba(37, 99, 235, 0.7)",
        extendRight: true,
        kind: "breaker",
      });
    });

    // Bearish Breakers (-BB Cản)
    bearBbs.forEach((bb, idx) => {
      boxes.push({
        id: `smc-bear-bb-${idx}`,
        top: bb.top,
        bottom: bb.bottom,
        startTime: bb.startTime,
        endTime: bb.endTime,
        color: "rgba(217, 119, 6, 0.2)",
        borderColor: "rgba(217, 119, 6, 0.6)",
        borderWidth: 1,
        dashed: true,
        label: "-BB (Cản)",
        labelColor: "#D97706",
        labelAlign: "bottom-left",
        midline: true,
        midlineLabel: "50% MT",
        midlineColor: "rgba(217, 119, 6, 0.7)",
        extendRight: true,
        kind: "breaker",
      });
    });
  }

  // 3. ICT Killzones
  if (indicators.kz && adhd?.killzones) {
    for (const kz of adhd.killzones) {
      let col = "rgba(37, 99, 235, 0.1)";
      let borderCol = "rgba(37, 99, 235, 0.4)";
      let txtCol = "#2563EB";

      if (kz.name === "London") {
        col = "rgba(220, 38, 38, 0.1)";
        borderCol = "rgba(220, 38, 38, 0.4)";
        txtCol = "#DC2626";
      } else if (kz.name === "NY AM") {
        col = "rgba(5, 150, 105, 0.1)";
        borderCol = "rgba(5, 150, 105, 0.4)";
        txtCol = "#059669";
      } else if (kz.name === "NY PM") {
        col = "rgba(126, 34, 206, 0.1)";
        borderCol = "rgba(126, 34, 206, 0.4)";
        txtCol = "#7E22CE";
      }

      boxes.push({
        id: `kz-${kz.name}-${kz.startTime}`,
        top: kz.high,
        bottom: kz.low,
        startTime: kz.startTime,
        endTime: kz.endTime,
        color: col,
        borderColor: borderCol,
        borderWidth: 1,
        label: `${kz.name} (${kz.range})`,
        labelColor: txtCol,
        labelAlign: "top-center",
        kind: "session",
        sessionTag: kz.name,
      });
    }
  }

  // 4. Market Weekend & Holiday Break Overlays
  if (indicators.breaks && options.symbol && candles && candles.length > 0) {
    const profile = getSymbolProfile(options.symbol);
    const isCrypto = profile.assetClass === "crypto";
    const isMacro = isMacroTimeframe(options.timeframe);
    const isDaily = isDailyTimeframe(options.timeframe);

    if (!isCrypto && !isMacro) {
      const firstCandle = candles[0];
      const lastCandle = candles[candles.length - 1];
      if (firstCandle && lastCandle) {
        let minPrice = Infinity;
        let maxPrice = -Infinity;
        for (const c of candles) {
          if (c.high > maxPrice) maxPrice = c.high;
          if (c.low < minPrice) minPrice = c.low;
        }

        const nowSec = Math.floor(Date.now() / 1000);
        const effectiveEndSec = Math.max(lastCandle.time, nowSec);

        // A. Historical Weekend / Holiday Breaks between adjacent candles
        for (let i = 0; i < candles.length - 1; i++) {
          const cPrev = candles[i]!;
          const cNext = candles[i + 1]!;
          // Midpoint sampling between consecutive candles
          const midSec = Math.floor((cPrev.time + cNext.time) / 2);
          const closedStatus = isSymbolMarketClosed(options.symbol, midSec * 1000);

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
              color: isHoliday ? "rgba(168, 85, 247, 0.04)" : "rgba(244, 63, 94, 0.04)",
              borderColor: isHoliday ? "rgba(168, 85, 247, 0.35)" : "rgba(244, 63, 94, 0.35)",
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
              labelColor: isHoliday ? "#A855F7" : "#F43F5E",
              labelAlign: "top-center",
              locale: options.locale ?? "vi",
            });
          }
        }

        // B. Live Active Market Closure (if closed right now)
        const marketStatus = getSymbolMarketStatus(
          options.symbol,
          Date.now(),
          options.locale ?? "vi",
        );
        if (marketStatus.isClosed) {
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
            labelColor: isHoliday ? "#A855F7" : isDailyHalt ? "#F59E0B" : "#F43F5E",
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

// =============================================================================
// 3. CLEAN MARKERS BUILDER
// =============================================================================

export type CleanMarkersOptions = {
  adhd?: DeskAdhdIndicators;
  indicators: IndicatorVisibility;
  candleData?: TradingCandle[];
};

/**
 * Builds ADHD Pro markers according to indicator.pine:
 * - Buy labels (#00BCD4, arrowUp, belowBar)
 * - Sell labels (#E91E63, arrowDown, aboveBar)
 * - Target hit markers (TP1, TP2, TP3 in #00E676, BE in #00BCD4, SL in #EF4444, Rev Exit in #FFA726)
 */
export function buildCleanMarkers(options: CleanMarkersOptions): TradingMarker[] {
  const { adhd, indicators } = options;
  const markers: TradingMarker[] = [];

  if (Object.values(indicators).every((v) => !v)) {
    return [];
  }

  // Signals & Target Hit Markers removed
  return markers;
}

// =============================================================================
// 4. CLEAN LINES BUILDER
// =============================================================================

export type CleanLinesOptions = {
  adhd?: DeskAdhdIndicators;
  indicators: IndicatorVisibility;
  candles?: TradingCandle[];
};

/**
 * Builds ADHD Pro continuous and overlay lines:
 * - Trailing Stop Line (active ATR Trailing Stop colored by trend)
 * - Anchored VWAP line (#2962FF) & StdDev Bands
 * - EMA Pack (EMA 21: #ff1100, EMA 34: #00ffbb, EMA 89: #FF0000)
 */
export function buildCleanLines(options: CleanLinesOptions): TradingLine[] {
  const { adhd, indicators, candles } = options;
  const lines: TradingLine[] = [];

  if (Object.values(indicators).every((v) => !v)) {
    return [];
  }

  // Trailing Stop line removed

  // 2. Anchored VWAP & StdDev Bands
  if (indicators.vwap && adhd?.vwap) {
    if (adhd.vwap.vwap.length > 0) {
      lines.push({
        key: "adhd-vwap",
        color: "#2962FF",
        data: adhd.vwap.vwap,
        lineWidth: 2,
        lineStyle: 0,
        priceLineVisible: false,
        lastValueVisible: true,
      });
    }
    if (adhd.vwap.upperBand.length > 0) {
      lines.push({
        key: "adhd-vwap-upper",
        color: "rgba(41, 98, 255, 0.65)",
        data: adhd.vwap.upperBand,
        lineWidth: 1,
        lineStyle: 2, // Dashed
        priceLineVisible: false,
        lastValueVisible: false,
      });
    }
    if (adhd.vwap.lowerBand.length > 0) {
      lines.push({
        key: "adhd-vwap-lower",
        color: "rgba(41, 98, 255, 0.65)",
        data: adhd.vwap.lowerBand,
        lineWidth: 1,
        lineStyle: 2, // Dashed
        priceLineVisible: false,
        lastValueVisible: false,
      });
    }
  }

  // 2. EMA 89 (Xu Hướng Dài Hạn)
  if (indicators.ema && adhd?.ema) {
    if (adhd.ema.ema89 && adhd.ema.ema89.length > 0) {
      lines.push({
        key: "adhd-ema-89",
        color: "#FF0000",
        data: adhd.ema.ema89,
        lineWidth: 2,
        lineStyle: 0,
        priceLineVisible: false,
        lastValueVisible: true,
      });
    }
  }
  return lines;
}

export type CleanSegmentsOptions = {
  adhd?: DeskAdhdIndicators;
  pivot?: {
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
  } | null;
  indicators?: IndicatorVisibility;
  candles?: TradingCandle[];
  decimals?: number;
  symbol?: string;
  timeframe?: string;
  structureEvents?: unknown;
  liquidity?: unknown;
};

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
  { key: "P", name: "P", color: "#FB8C00", getter: (l) => l.pivot },
  { key: "R1", name: "R1", color: "#0077FF", getter: (l) => l.r1 },
  { key: "S1", name: "S1", color: "#FF1100", getter: (l) => l.s1 },
  { key: "R2", name: "R2", color: "#0077FF", getter: (l) => l.r2 },
  { key: "S2", name: "S2", color: "#FF1100", getter: (l) => l.s2 },
  { key: "R3", name: "R3", color: "#0077FF", getter: (l) => l.r3 },
  { key: "S3", name: "S3", color: "#FF1100", getter: (l) => l.s3 },
  { key: "R4", name: "R4", color: "#0077FF", getter: (l) => l.r4 },
  { key: "S4", name: "S4", color: "#FF1100", getter: (l) => l.s4 },
  { key: "R5", name: "R5", color: "#0077FF", getter: (l) => l.r5 },
  { key: "S5", name: "S5", color: "#FF1100", getter: (l) => l.s5 },
];

function formatPivotPrice(val: number, forcedDecimals?: number): string {
  if (typeof forcedDecimals === "number") {
    return val.toFixed(forcedDecimals);
  }
  if (val >= 1000) return val.toFixed(2);
  if (val >= 10) return val.toFixed(3);
  return val.toFixed(5);
}

export function buildCleanSegments(options?: CleanSegmentsOptions): TradingSegment[] {
  if (!options || !options.indicators) return [];
  const { adhd, pivot, indicators, candles } = options;
  const segments: TradingSegment[] = [];

  if (Object.values(indicators).every((v) => !v)) {
    return [];
  }

  // Pivot Points MTF Fibonacci Segments (Pine Script ADHD Pro Section 7)
  if (indicators.pp && pivot) {
    const lastCandle = candles && candles.length > 0 ? candles[candles.length - 1] : undefined;
    const firstCandle = candles && candles.length > 0 ? candles[0] : undefined;
    const candleStep =
      candles && candles.length >= 2
        ? Math.max(60, candles[candles.length - 1]!.time - candles[candles.length - 2]!.time)
        : 300;

    // Use pivot history (capped at max 3 periods as in Pine Script maxPivotsHistory = 3)
    if (pivot.history && pivot.history.length > 0) {
      const historyToRender = pivot.history.slice(-3);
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

        for (const spec of PIVOT_LEVELS_SPEC) {
          const val = spec.getter(h.levels);
          if (typeof val === "number" && !isNaN(val)) {
            segments.push({
              id: `pp-${h.periodKey}-${spec.key}`,
              t1,
              t2,
              y1: val,
              y2: val,
              color: spec.color,
              lineWidth: 1,
              lineStyle: "solid",
              label: `${spec.name} ${formatPivotPrice(val, options.decimals)}`,
              labelPosition: "right",
              labelColor: spec.color,
              labelBgColor: "rgba(19, 23, 34, 0.88)",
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

      for (const spec of PIVOT_LEVELS_SPEC) {
        const val = spec.getter(pivot);
        if (typeof val === "number" && !isNaN(val)) {
          segments.push({
            id: `pp-${periodKey}-${spec.key}`,
            t1,
            t2,
            y1: val,
            y2: val,
            color: spec.color,
            lineWidth: 1,
            lineStyle: "solid",
            label: `${spec.name} ${formatPivotPrice(val, options.decimals)}`,
            labelPosition: "right",
            labelColor: spec.color,
            labelBgColor: "rgba(19, 23, 34, 0.88)",
            kind: "custom",
          });
        }
      }
    }
  }
  // HTF Key Levels (PDH/PDL, 2D H/L, PWH/PWL) as Right Rays
  if (indicators.htf && adhd?.htf) {
    const { pdh, pdl, d2High, d2Low, pwh, pwl } = adhd.htf;
    const lastCandle = candles && candles.length > 0 ? candles[candles.length - 1] : undefined;
    const candleStep =
      candles && candles.length >= 2
        ? Math.max(60, candles[candles.length - 1]!.time - candles[candles.length - 2]!.time)
        : 300;

    const startTs = lastCandle ? lastCandle.time : Math.floor(Date.now() / 1000);
    const endTs = startTs + candleStep * 6;

    const htfItems: Array<{ key: string; name: string; val: number | undefined; color: string }> = [
      { key: "pdh", name: "PDH", val: pdh, color: "#D97706" },
      { key: "pdl", name: "PDL", val: pdl, color: "#D97706" },
      { key: "d2High", name: "2D High", val: d2High, color: "#7E22CE" },
      { key: "d2Low", name: "2D Low", val: d2Low, color: "#7E22CE" },
      { key: "pwh", name: "PWH", val: pwh, color: "#2563EB" },
      { key: "pwl", name: "PWL", val: pwl, color: "#2563EB" },
    ];

    for (const item of htfItems) {
      if (item.val != null && Number.isFinite(item.val)) {
        segments.push({
          id: `htf-${item.key}`,
          t1: startTs,
          t2: endTs,
          y1: item.val,
          y2: item.val,
          color: item.color,
          lineWidth: 1,
          lineStyle: "dashed",
          extend: "right",
          label: `${item.name} ${formatPivotPrice(item.val, options.decimals)}`,
          labelPosition: "right",
          labelColor: item.color,
          labelBgColor: "rgba(19, 23, 34, 0.88)",
          kind: "ray",
        });
      }
    }
  }

  return segments;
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
};

export function buildCleanBands(options: CleanBandsOptions): TradingBand[] {
  const { lines } = options;
  if (!lines || lines.length === 0) return [];

  const upper = lines.find((l) => l.key.includes("vwap-upper"));
  const lower = lines.find((l) => l.key.includes("vwap-lower"));

  if (upper?.data && lower?.data && upper.data.length >= 2 && lower.data.length >= 2) {
    return [
      {
        id: "adhd-vwap-cloud",
        upperKey: upper.key,
        lowerKey: lower.key,
        upperData: upper.data,
        lowerData: lower.data,
        color: "rgba(41, 98, 255, 0.05)",
        kind: "bb",
      },
    ];
  }

  return [];
}
