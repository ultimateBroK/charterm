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
import { getSymbolMarketBreakBoxes, isSymbolMarketClosed } from "@/lib/forex/market-schedule";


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
export function buildCleanLevels(options: CleanLevelsOptions): TradingLevel[] {
  const { adhd, pivot, indicators } = options;
  const levels: TradingLevel[] = [];

  if (Object.values(indicators).every((v) => !v)) {
    return [];
  }

  // 1. HTF Key Levels (PDH/PDL, 2D H/L, PWH/PWL)
  if (indicators.htf && adhd?.htf) {
    const { pdh, pdl, d2High, d2Low, pwh, pwl } = adhd.htf;
    if (pdh != null && Number.isFinite(pdh)) {
      levels.push({ price: pdh, title: `PDH ${pdh}`, color: "#D97706", dashed: true });
    }
    if (pdl != null && Number.isFinite(pdl)) {
      levels.push({ price: pdl, title: `PDL ${pdl}`, color: "#D97706", dashed: true });
    }
    if (d2High != null && Number.isFinite(d2High)) {
      levels.push({ price: d2High, title: `2D High ${d2High}`, color: "#7E22CE", dashed: true });
    }
    if (d2Low != null && Number.isFinite(d2Low)) {
      levels.push({ price: d2Low, title: `2D Low ${d2Low}`, color: "#7E22CE", dashed: true });
    }
    if (pwh != null && Number.isFinite(pwh)) {
      levels.push({ price: pwh, title: `PWH ${pwh}`, color: "#2563EB", dashed: true });
    }
    if (pwl != null && Number.isFinite(pwl)) {
      levels.push({ price: pwl, title: `PWL ${pwl}`, color: "#2563EB", dashed: true });
    }
  }

  // Order Flow & Pivot Points removed
  return levels;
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
};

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

      const breakBoxes = getSymbolMarketBreakBoxes({
        symbol: options.symbol,
        startTimeSec: firstCandle.time,
        endTimeSec: effectiveEndSec,
        minPrice,
        maxPrice,
        locale: options.locale ?? "vi",
      });
      for (const b of breakBoxes) {
        boxes.push(b as TradingBox);
      }

      // Live Active Market Closure (if closed right now)
      const liveStatus = isSymbolMarketClosed(options.symbol, Date.now());
      if (liveStatus.isClosed) {
        const isHoliday = liveStatus.status === "holiday_closed";
        const isDaily = liveStatus.status === "daily_break";
        const tag = isHoliday ? "Holiday Break" : isDaily ? "Daily Break" : "Weekend Break";
        const label =
          options.locale === "en"
            ? isHoliday
              ? "Market Closed (Holiday Halt)"
              : isDaily
                ? "Market Closed (Daily Maintenance)"
                : "Market Closed (Weekend Break)"
            : isHoliday
              ? "Thị Trường Đóng Cửa (Nghỉ Lễ Sàn)"
              : isDaily
                ? "Thị Trường Đóng Cửa (Bảo Trì Giữa Ngày)"
                : "Thị Trường Đóng Cửa (Nghỉ Cuối Tuần)";

        boxes.push({
          id: `market-break-live-${lastCandle.time}`,
          startTime: lastCandle.time,
          endTime: effectiveEndSec + 7200,
          extendRight: true,
          top: maxPrice > minPrice ? maxPrice * 1.05 : 1000000,
          bottom: maxPrice > minPrice ? Math.max(0.0001, minPrice * 0.95) : 0.0001,
          color: isHoliday
            ? "rgba(168, 85, 247, 0.12)"
            : isDaily
              ? "rgba(245, 158, 11, 0.12)"
              : "rgba(244, 63, 94, 0.12)",
          borderColor: isHoliday
            ? "rgba(168, 85, 247, 0.6)"
            : isDaily
              ? "rgba(245, 158, 11, 0.6)"
              : "rgba(244, 63, 94, 0.6)",
          borderWidth: 1.5,
          borderStyle: "dashed",
          dashed: true,
          kind: "session",
          sessionTag: tag,
          label,
          labelColor: isHoliday ? "#A855F7" : isDaily ? "#F59E0B" : "#F43F5E",
          labelAlign: "top-center",
        });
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
  } | null;
  indicators?: IndicatorVisibility;
  candles?: TradingCandle[];
  structureEvents?: unknown;
  liquidity?: unknown;
};

export function buildCleanSegments(options?: CleanSegmentsOptions): TradingSegment[] {
  if (!options || !options.indicators) return [];
  const { adhd, pivot, indicators, candles } = options;
  const segments: TradingSegment[] = [];

  if (Object.values(indicators).every((v) => !v)) {
    return [];
  }

  const lastCandle = candles && candles.length > 0 ? candles[candles.length - 1] : undefined;
  const currentChartTime = lastCandle ? lastCandle.time : Math.floor(Date.now() / 1000);

  // Order Flow & Pivot Point segments removed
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
