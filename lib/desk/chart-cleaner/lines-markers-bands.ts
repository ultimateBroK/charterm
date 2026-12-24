import type {
  BandOverlay,
  LineOverlay,
  MarkerOverlay,
  PolylineOverlay,
} from "@/lib/charts/types";
import type {
  CleanBandsOptions,
  CleanLinesOptions,
  CleanMarkersOptions,
  CleanPolylinesOptions,
} from "./types";

/**
 * Builds indicator suite markers:
 * - Confirmed Liquidity Sweeps (SWEEP BSL / SWEEP SSL, capped to 3 recent)
 * - Live intra-bar liquidity raid warning (⚡ BSL... / ⚡ SSL...)
 */
export function buildCleanMarkers(options: CleanMarkersOptions): MarkerOverlay[] {
  const { indicators, liquiditySweeps } = options;
  const isDark = options.isDark ?? true;
  const markers: MarkerOverlay[] = [];

  if (Object.values(indicators).every((v) => !v)) {
    return [];
  }

  if (indicators.liq && liquiditySweeps) {
    const recentSweeps = liquiditySweeps.recentSweeps.slice(0, 3);
    for (const ev of recentSweeps) {
      if (ev.sweepTime == null) continue;
      const isBsl = ev.side === "buy_side";
      markers.push({
        time: ev.sweepTime,
        position: isBsl ? "aboveBar" : "belowBar",
        color: isDark ? (isBsl ? "#FB7185" : "#34D399") : isBsl ? "#E11D48" : "#059669",
        shape: isBsl ? "arrowDown" : "arrowUp",
        text: isBsl ? "⚡ BSL" : "⚡ SSL",
        price: ev.sweepExtreme ?? ev.level,
        kind: "sweep",
        priority: 80,
      });
    }

    for (const ev of liquiditySweeps.liveSweeps) {
      if (ev.sweepTime == null) continue;
      const isBsl = ev.side === "buy_side";
      markers.push({
        time: ev.sweepTime,
        position: isBsl ? "aboveBar" : "belowBar",
        color: isDark ? "#F59E0B" : "#D97706",
        shape: "circle",
        text: isBsl ? "⚡ BSL..." : "⚡ SSL...",
        price: ev.sweepExtreme ?? ev.level,
        kind: "sweep",
        priority: 95,
      });
    }
  }

  return markers;
}

/**
 * Builds indicator suite continuous and overlay lines:
 * - Trailing Stop Line (active ATR Trailing Stop colored by trend)
 * - Anchored VWAP line (#2962FF) & StdDev Bands
 * - EMA Pack (EMA 21: #ff1100, EMA 34: #00ffbb, EMA 89: #FF0000)
 */
export function buildCleanLines(options: CleanLinesOptions): LineOverlay[] {
  const { suite, indicators, candles } = options;
  const isDark = options.isDark ?? true;
  const lines: LineOverlay[] = [];

  if (Object.values(indicators).every((v) => !v)) {
    return [];
  }

  // Trailing Stop line removed

  // 2. Anchored VWAP & StdDev Bands
  if (indicators.vwap && suite?.vwap) {
    const vwapParam = options.indicatorParams?.vwap;
    const vwapColor = vwapParam?.color?.trim() || "";
    const showVwapLine = vwapParam?.showVwapLine !== false;
    const showVwapBands = vwapParam?.showBands !== false;
    const showBand2 = Boolean(vwapParam?.showBand2) && showVwapBands;
    const stdevMult1 = vwapParam?.stdevMult ?? 1.5;
    const stdevMult2 = vwapParam?.stdevMult2 ?? 2.5;
    const vwapLineWidth = vwapParam?.lineWidth ?? 2;

    if (showVwapLine && suite.vwap.vwap.length > 0) {
      lines.push({
        key: "vwap",
        color: vwapColor || (isDark ? "#2962FF" : "#1D4ED8"),
        data: suite.vwap.vwap,
        lineWidth: vwapLineWidth,
        lineStyle: 0,
        priceLineVisible: false,
        lastValueVisible: true,
      });
    }
    if (showVwapBands && suite.vwap.upperBand.length > 0) {
      lines.push({
        key: "vwap-upper",
        color: vwapColor ? `${vwapColor}a6` : (isDark ? "rgba(41, 98, 255, 0.65)" : "rgba(37, 99, 235, 0.58)"),
        data: suite.vwap.upperBand,
        lineWidth: 1,
        lineStyle: 2, // Dashed
        priceLineVisible: false,
        lastValueVisible: false,
      });
    }
    if (showVwapBands && suite.vwap.lowerBand.length > 0) {
      lines.push({
        key: "vwap-lower",
        color: vwapColor ? `${vwapColor}a6` : (isDark ? "rgba(41, 98, 255, 0.65)" : "rgba(37, 99, 235, 0.58)"),
        data: suite.vwap.lowerBand,
        lineWidth: 1,
        lineStyle: 2, // Dashed
        priceLineVisible: false,
        lastValueVisible: false,
      });
    }
    if (
      showBand2 &&
      stdevMult1 > 0 &&
      suite.vwap.vwap.length > 0 &&
      suite.vwap.upperBand.length === suite.vwap.vwap.length &&
      suite.vwap.lowerBand.length === suite.vwap.vwap.length
    ) {
      const ratio = stdevMult2 / stdevMult1;
      lines.push({
        key: "vwap-upper-2",
        color: vwapColor ? `${vwapColor}66` : (isDark ? "rgba(41, 98, 255, 0.38)" : "rgba(37, 99, 235, 0.36)"),
        data: suite.vwap.vwap.map((pt, i) => ({
          time: pt.time,
          value: pt.value + (suite.vwap.upperBand[i]!.value - pt.value) * ratio,
        })),
        lineWidth: 1,
        lineStyle: 1, // Dotted
        priceLineVisible: false,
        lastValueVisible: false,
      });
      lines.push({
        key: "vwap-lower-2",
        color: vwapColor ? `${vwapColor}66` : (isDark ? "rgba(41, 98, 255, 0.38)" : "rgba(37, 99, 235, 0.36)"),
        data: suite.vwap.vwap.map((pt, i) => ({
          time: pt.time,
          value: pt.value - (pt.value - suite.vwap.lowerBand[i]!.value) * ratio,
        })),
        lineWidth: 1,
        lineStyle: 1, // Dotted
        priceLineVisible: false,
        lastValueVisible: false,
      });
    }
  }

  // 2. EMA (Xu Hướng Dài Hạn)
  if (indicators.ema && suite?.ema) {
    if (suite.ema.ema89 && suite.ema.ema89.length > 0) {
      const emaParam = options.indicatorParams?.ema;
      const emaPeriod = emaParam?.period ?? 89;
      const emaColor = emaParam?.color?.trim() || "";
      const emaLineWidth = emaParam?.lineWidth;
      const emaLineStyleNum =
        emaParam?.lineStyle === "dashed"
          ? 2
          : emaParam?.lineStyle === "dotted"
            ? 1
            : 0;
      const emaCalmMono = Boolean(options.calmMode?.monochromeLevels);
      lines.push({
        key: `ema-${emaPeriod}`,
        color:
          emaColor ||
          (emaCalmMono
            ? isDark
              ? "rgba(203, 213, 225, 0.62)"
              : "rgba(71, 85, 105, 0.72)"
            : isDark
              ? "rgba(203, 213, 225, 0.58)"
              : "#EF4444"),
        data: suite.ema.ema89,
        lineWidth: emaLineWidth && emaLineWidth > 0 ? emaLineWidth : emaCalmMono ? 1.25 : isDark ? 1 : 1.5,
        lineStyle: emaLineStyleNum,
        priceLineVisible: false,
        lastValueVisible: emaParam?.showPriceLine !== false,
      });
    }
  }
  return lines;
}

export function buildCleanPolylines(_options?: CleanPolylinesOptions): PolylineOverlay[] {
  return [];
}

export function buildCleanBands(options: CleanBandsOptions): BandOverlay[] {
  const { lines } = options;
  const isDark = options.isDark ?? true;
  if (!lines || lines.length === 0) return [];
  if (options.indicatorParams?.vwap?.showCloud === false) return [];

  const upper = lines.find((l) => l.key === "vwap-upper");
  const lower = lines.find((l) => l.key === "vwap-lower");

  if (upper?.data && lower?.data && upper.data.length >= 2 && lower.data.length >= 2) {
    return [
      {
        id: "vwap-cloud",
        upperKey: upper.key,
        lowerKey: lower.key,
        upperData: upper.data,
        lowerData: lower.data,
        color: isDark ? "rgba(41, 98, 255, 0.06)" : "rgba(37, 99, 235, 0.08)",
        kind: "bb",
      },
    ];
  }

  return [];
}
