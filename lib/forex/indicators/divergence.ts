import type { OhlcBar } from "../analyze";

export type DivergenceType =
  | "bullish_regular"
  | "bearish_regular"
  | "bullish_hidden"
  | "bearish_hidden";

export type IndicatorSource = "rsi" | "macd_hist" | "macd_line";

export type DivergenceItem = {
  type: DivergenceType;
  indicator: IndicatorSource;
  barIndex1: number;
  barIndex2: number;
  price1: number;
  price2: number;
  indicator1: number;
  indicator2: number;
  strength: "strong" | "moderate";
  description: string;
};

export type DivergencePack = {
  items: DivergenceItem[];
  hasBullish: boolean;
  hasBearish: boolean;
  activeSummary: string;
};

/**
 * Finds pivot highs (peaks) in a series.
 */
function findPivotHighs(
  values: number[],
  left = 2,
  right = 2,
): number[] {
  const pivots: number[] = [];
  for (let i = left; i < values.length - right; i++) {
    const val = values[i];
    if (val == null || !Number.isFinite(val)) continue;
    let isHigh = true;
    for (let j = i - left; j <= i + right; j++) {
      if (j === i) continue;
      if (values[j] != null && values[j] > val) {
        isHigh = false;
        break;
      }
    }
    if (isHigh) pivots.push(i);
  }
  return pivots;
}

/**
 * Finds pivot lows (troughs) in a series.
 */
function findPivotLows(
  values: number[],
  left = 2,
  right = 2,
): number[] {
  const pivots: number[] = [];
  for (let i = left; i < values.length - right; i++) {
    const val = values[i];
    if (val == null || !Number.isFinite(val)) continue;
    let isLow = true;
    for (let j = i - left; j <= i + right; j++) {
      if (j === i) continue;
      if (values[j] != null && values[j] < val) {
        isLow = false;
        break;
      }
    }
    if (isLow) pivots.push(i);
  }
  return pivots;
}

/**
 * Computes Divergence between Price & (RSI / MACD)
 */
export function computeDivergences(
  bars: OhlcBar[],
  rsiSeries: Array<{ index: number; value: number }>,
  macdSeries: Array<{
    index: number;
    macd?: number;
    signal?: number;
    histogram?: number;
  }>,
  lookback = 60,
): DivergencePack {
  const items: DivergenceItem[] = [];
  const n = bars.length;
  if (n < 15) {
    return {
      items: [],
      hasBullish: false,
      hasBearish: false,
      activeSummary: "Cần thêm dữ liệu nến",
    };
  }

  const startIdx = Math.max(0, n - lookback);

  // Map index -> RSI value
  const rsiMap = new Map<number, number>();
  for (const item of rsiSeries) {
    rsiMap.set(item.index, item.value);
  }

  // Map index -> MACD Hist value
  const macdHistMap = new Map<number, number>();
  const macdLineMap = new Map<number, number>();
  for (const item of macdSeries) {
    if (item.histogram != null) macdHistMap.set(item.index, item.histogram);
    if (item.macd != null) macdLineMap.set(item.index, item.macd);
  }

  const highs = bars.map((b) => b.high);
  const lows = bars.map((b) => b.low);

  const priceHighPivots = findPivotHighs(highs, 2, 2).filter((i) => i >= startIdx);
  const priceLowPivots = findPivotLows(lows, 2, 2).filter((i) => i >= startIdx);

  const checkIndicatorDivergence = (
    indSource: IndicatorSource,
    indMap: Map<number, number>,
  ) => {
    if (indMap.size === 0) return;

    // 1. Check Bullish Divergences (Swing Lows)
    for (let a = 0; a < priceLowPivots.length - 1; a++) {
      const idx1 = priceLowPivots[a];
      const idx2 = priceLowPivots[a + 1];
      if (idx2 - idx1 < 3 || idx2 - idx1 > 35) continue;

      const price1 = lows[idx1];
      const price2 = lows[idx2];
      const ind1 = indMap.get(idx1);
      const ind2 = indMap.get(idx2);

      if (ind1 == null || ind2 == null) continue;

      // Bullish Regular Divergence: Price LL & Indicator HL
      if (price2 < price1 && ind2 > ind1) {
        const indName = indSource === "rsi" ? "RSI" : "MACD Hist";
        items.push({
          type: "bullish_regular",
          indicator: indSource,
          barIndex1: idx1,
          barIndex2: idx2,
          price1,
          price2,
          indicator1: ind1,
          indicator2: ind2,
          strength: Math.abs(price1 - price2) / price1 > 0.002 ? "strong" : "moderate",
          description: `${indName} Phân kỳ tăng (Bullish Regular): Giá tạo đáy thấp hơn nhưng ${indName} tạo đáy cao hơn.`,
        });
      }

      // Bullish Hidden Divergence: Price HL & Indicator LL
      if (price2 > price1 && ind2 < ind1) {
        const indName = indSource === "rsi" ? "RSI" : "MACD Hist";
        items.push({
          type: "bullish_hidden",
          indicator: indSource,
          barIndex1: idx1,
          barIndex2: idx2,
          price1,
          price2,
          indicator1: ind1,
          indicator2: ind2,
          strength: "moderate",
          description: `${indName} Phân kỳ ẩn tăng (Bullish Hidden): Giá tạo đáy cao hơn nhưng ${indName} tạo đáy thấp hơn.`,
        });
      }
    }

    // 2. Check Bearish Divergences (Swing Highs)
    for (let a = 0; a < priceHighPivots.length - 1; a++) {
      const idx1 = priceHighPivots[a];
      const idx2 = priceHighPivots[a + 1];
      if (idx2 - idx1 < 3 || idx2 - idx1 > 35) continue;

      const price1 = highs[idx1];
      const price2 = highs[idx2];
      const ind1 = indMap.get(idx1);
      const ind2 = indMap.get(idx2);

      if (ind1 == null || ind2 == null) continue;

      // Bearish Regular Divergence: Price HH & Indicator LH
      if (price2 > price1 && ind2 < ind1) {
        const indName = indSource === "rsi" ? "RSI" : "MACD Hist";
        items.push({
          type: "bearish_regular",
          indicator: indSource,
          barIndex1: idx1,
          barIndex2: idx2,
          price1,
          price2,
          indicator1: ind1,
          indicator2: ind2,
          strength: Math.abs(price2 - price1) / price1 > 0.002 ? "strong" : "moderate",
          description: `${indName} Phân kỳ giảm (Bearish Regular): Giá tạo đỉnh cao hơn nhưng ${indName} tạo đỉnh thấp hơn.`,
        });
      }

      // Bearish Hidden Divergence: Price LH & Indicator HH
      if (price2 < price1 && ind2 > ind1) {
        const indName = indSource === "rsi" ? "RSI" : "MACD Hist";
        items.push({
          type: "bearish_hidden",
          indicator: indSource,
          barIndex1: idx1,
          barIndex2: idx2,
          price1,
          price2,
          indicator1: ind1,
          indicator2: ind2,
          strength: "moderate",
          description: `${indName} Phân kỳ ẩn giảm (Bearish Hidden): Giá tạo đỉnh thấp hơn nhưng ${indName} tạo đỉnh cao hơn.`,
        });
      }
    }
  };

  checkIndicatorDivergence("rsi", rsiMap);
  checkIndicatorDivergence("macd_hist", macdHistMap);

  // Keep only recent active divergences (barIndex2 close to current bar)
  const recentItems = items.filter((it) => n - 1 - it.barIndex2 <= 25);

  const hasBullish = recentItems.some(
    (it) => it.type === "bullish_regular" || it.type === "bullish_hidden",
  );
  const hasBearish = recentItems.some(
    (it) => it.type === "bearish_regular" || it.type === "bearish_hidden",
  );

  let activeSummary = "Không phát hiện phân kỳ";
  if (recentItems.length > 0) {
    activeSummary = recentItems.map((it) => `${it.indicator.toUpperCase()} ${it.type}`).join(", ");
  }

  return {
    items: recentItems,
    hasBullish,
    hasBearish,
    activeSummary,
  };
}
