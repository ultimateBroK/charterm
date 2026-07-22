/**
 * Price Action Pattern & Structure Analysis Engine.
 * Analyzes candlestick patterns (Pinbar, Engulfing, Inside Bar, Rejection)
 * and market structure (Higher Highs/Lows, Swings) from OHLC bars.
 */

export type PriceActionPattern = {
  id:
    | "pinbar_bull"
    | "pinbar_bear"
    | "engulfing_bull"
    | "engulfing_bear"
    | "inside_bar"
    | "doji"
    | "marubozu_bull"
    | "marubozu_bear";
  name: string;
  nameVi: string;
  type: "bullish" | "bearish" | "neutral";
  strength: "strong" | "medium" | "weak";
  detail: string;
  detailVi: string;
};

export type PriceActionStructure = {
  bias: "bullish" | "bearish" | "neutral";
  higherHighs: boolean;
  higherLows: boolean;
  lowerHighs: boolean;
  lowerLows: boolean;
  description: string;
  descriptionVi: string;
};

export type PriceActionAnalysis = {
  patterns: PriceActionPattern[];
  structure: PriceActionStructure;
  lastCandle: {
    open: number;
    high: number;
    low: number;
    close: number;
    range: number;
    body: number;
    upperShadow: number;
    lowerShadow: number;
    isBullish: boolean;
  };
  summary: string;
  summaryVi: string;
};

export function analyzePriceAction(
  bars: Array<{
    open: number;
    high: number;
    low: number;
    close: number;
    timestamp?: number;
  }>,
  decimals = 5,
): PriceActionAnalysis | null {
  if (!Array.isArray(bars) || bars.length < 5) return null;

  // Clean valid bars
  const cleanBars = bars.filter(
    (b) =>
      b &&
      typeof b.open === "number" &&
      Number.isFinite(b.open) &&
      typeof b.high === "number" &&
      Number.isFinite(b.high) &&
      typeof b.low === "number" &&
      Number.isFinite(b.low) &&
      typeof b.close === "number" &&
      Number.isFinite(b.close) &&
      b.high >= b.low,
  );

  if (cleanBars.length < 5) return null;

  const lastBar = cleanBars[cleanBars.length - 1]!;
  const prevBar = cleanBars[cleanBars.length - 2]!;

  const range = lastBar.high - lastBar.low;
  const body = Math.abs(lastBar.close - lastBar.open);
  const upperShadow = lastBar.high - Math.max(lastBar.open, lastBar.close);
  const lowerShadow = Math.min(lastBar.open, lastBar.close) - lastBar.low;
  const isBullish = lastBar.close >= lastBar.open;

  const patterns: PriceActionPattern[] = [];

  if (range > 0) {
    const bodyPct = body / range;
    const lowerPct = lowerShadow / range;
    const upperPct = upperShadow / range;

    // 1. Bullish Pinbar / Hammer / Lower Rejection
    if (lowerShadow >= body * 1.6 && upperPct <= 0.25) {
      patterns.push({
        id: "pinbar_bull",
        name: "Bullish Pinbar (Hammer)",
        nameVi: "Nến Rút Chân Tăng (Bullish Pinbar)",
        type: "bullish",
        strength: lowerShadow >= body * 2.5 ? "strong" : "medium",
        detail: `Bullish rejection pinbar with ${Math.round(lowerPct * 100)}% lower shadow`,
        detailVi: `Nến Pinbar rút chân dưới (${Math.round(lowerPct * 100)}% nến) — lực mua từ chối giá thấp`,
      });
    }

    // 2. Bearish Pinbar / Shooting Star / Upper Rejection
    if (upperShadow >= body * 1.6 && lowerPct <= 0.25) {
      patterns.push({
        id: "pinbar_bear",
        name: "Bearish Pinbar (Shooting Star)",
        nameVi: "Nến Rút Chân Giảm (Bearish Pinbar)",
        type: "bearish",
        strength: upperShadow >= body * 2.5 ? "strong" : "medium",
        detail: `Bearish rejection pinbar with ${Math.round(upperPct * 100)}% upper shadow`,
        detailVi: `Nến Pinbar rút chân trên (${Math.round(upperPct * 100)}% nến) — lực bán từ chối giá cao`,
      });
    }

    // 3. Bullish Engulfing (Nến nhấn chìm tăng)
    const prevBody = Math.abs(prevBar.close - prevBar.open);
    const prevIsBearish = prevBar.close < prevBar.open;
    if (
      isBullish &&
      prevIsBearish &&
      lastBar.close > prevBar.open &&
      lastBar.open <= prevBar.close &&
      body >= prevBody * 1.05
    ) {
      patterns.push({
        id: "engulfing_bull",
        name: "Bullish Engulfing",
        nameVi: "Nến Nhấn Chìm Tăng (Bullish Engulfing)",
        type: "bullish",
        strength: "strong",
        detail: "Bullish engulfing candle covering previous bearish body",
        detailVi: "Nến tăng lớn nhấn chìm hoàn toàn nến giảm trước — bên Mua chiếm ưu thế",
      });
    }

    // 4. Bearish Engulfing (Nến nhấn chìm giảm)
    const prevIsBullish = prevBar.close > prevBar.open;
    if (
      !isBullish &&
      prevIsBullish &&
      lastBar.close < prevBar.open &&
      lastBar.open >= prevBar.close &&
      body >= prevBody * 1.05
    ) {
      patterns.push({
        id: "engulfing_bear",
        name: "Bearish Engulfing",
        nameVi: "Nến Nhấn Chìm Giảm (Bearish Engulfing)",
        type: "bearish",
        strength: "strong",
        detail: "Bearish engulfing candle covering previous bullish body",
        detailVi: "Nến giảm lớn nhấn chìm hoàn toàn nến tăng trước — bên Bán chiếm ưu thế",
      });
    }

    // 5. Inside Bar (Nến trong mẹ — Tích luỹ/Nén lực)
    if (lastBar.high <= prevBar.high && lastBar.low >= prevBar.low) {
      patterns.push({
        id: "inside_bar",
        name: "Inside Bar",
        nameVi: "Nến Inside Bar (Tích luỹ)",
        type: "neutral",
        strength: "medium",
        detail: "Inside bar pattern — range contained within previous bar",
        detailVi: "Nến biến động hẹp nằm gọn trong nến trước — thị trường tích luỹ nén lực",
      });
    }

    // 6. Doji (Phân vân)
    if (bodyPct <= 0.12 && range > 0) {
      patterns.push({
        id: "doji",
        name: "Doji / Indecision",
        nameVi: "Nến Doji Phân Vân",
        type: "neutral",
        strength: "weak",
        detail: "Doji candle showing balance and hesitation",
        detailVi: "Thân nến mỏng Doji cho thấy hai bên Mua/Bán giằng co phân vân",
      });
    }
  }

  // Analyze Price Action structure over recent 25 bars
  const recentBars = cleanBars.slice(-25);
  let higherHighs = false;
  let higherLows = false;
  let lowerHighs = false;
  let lowerLows = false;

  const swingHighs: number[] = [];
  const swingLows: number[] = [];

  for (let i = 2; i < recentBars.length - 2; i++) {
    const b = recentBars[i]!;
    if (
      b.high > recentBars[i - 1]!.high &&
      b.high > recentBars[i - 2]!.high &&
      b.high > recentBars[i + 1]!.high &&
      b.high > recentBars[i + 2]!.high
    ) {
      swingHighs.push(b.high);
    }
    if (
      b.low < recentBars[i - 1]!.low &&
      b.low < recentBars[i - 2]!.low &&
      b.low < recentBars[i + 1]!.low &&
      b.low < recentBars[i + 2]!.low
    ) {
      swingLows.push(b.low);
    }
  }

  if (swingHighs.length >= 2) {
    const lastH = swingHighs[swingHighs.length - 1]!;
    const prevH = swingHighs[swingHighs.length - 2]!;
    if (lastH > prevH) higherHighs = true;
    if (lastH < prevH) lowerHighs = true;
  }

  if (swingLows.length >= 2) {
    const lastL = swingLows[swingLows.length - 1]!;
    const prevL = swingLows[swingLows.length - 2]!;
    if (lastL > prevL) higherLows = true;
    if (lastL < prevL) lowerLows = true;
  }

  let structureBias: "bullish" | "bearish" | "neutral" = "neutral";
  if (higherHighs || higherLows) structureBias = "bullish";
  if (lowerHighs || lowerLows) {
    structureBias = structureBias === "bullish" ? "neutral" : "bearish";
  }

  const descEn =
    structureBias === "bullish"
      ? "Price action making Higher Highs / Higher Lows (Uptrend structure)"
      : structureBias === "bearish"
        ? "Price action making Lower Highs / Lower Lows (Downtrend structure)"
        : "Price action in range-bound / sideways structure";

  const descVi =
    structureBias === "bullish"
      ? "Cấu trúc Price Action tạo Đỉnh/Đáy sau cao hơn (HH/HL — Tăng giá)"
      : structureBias === "bearish"
        ? "Cấu trúc Price Action tạo Đỉnh/Đáy sau thấp hơn (LH/LL — Giảm giá)"
        : "Cấu trúc Price Action đi ngang / tích luỹ trong biên độ";

  const summaryVi = patterns.length
    ? `Price Action phát hiện: ${patterns.map((p) => p.nameVi).join(", ")}. ${descVi}`
    : descVi;

  const summary = patterns.length
    ? `Price Action detected: ${patterns.map((p) => p.name).join(", ")}. ${descEn}`
    : descEn;

  return {
    patterns,
    structure: {
      bias: structureBias,
      higherHighs,
      higherLows,
      lowerHighs,
      lowerLows,
      description: descEn,
      descriptionVi: descVi,
    },
    lastCandle: {
      open: lastBar.open,
      high: lastBar.high,
      low: lastBar.low,
      close: lastBar.close,
      range,
      body,
      upperShadow,
      lowerShadow,
      isBullish,
    },
    summary,
    summaryVi,
  };
}
