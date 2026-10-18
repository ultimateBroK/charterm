/**
 * Price Action Pattern & Structure Analysis Engine.
 * Analyzes candlestick patterns (Pinbar, Engulfing, Inside Bar, Marubozu, Morning/Evening Star, Rejection, Sweeps)
 * and market structure (Higher Highs/Lows, Swings, ATR-based displacement & compression) from OHLC bars.
 * Pure Price Action according to price-action-playbook-2026.
 */

export type PriceActionPatternId =
  | "pinbar_bull"
  | "pinbar_bear"
  | "engulfing_bull"
  | "engulfing_bear"
  | "inside_bar"
  | "doji"
  | "marubozu_bull"
  | "marubozu_bear"
  | "morning_star"
  | "evening_star"
  | "sweep_high"
  | "sweep_low";

export type PriceActionPattern = {
  id: PriceActionPatternId;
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

export type PriceActionSweep = {
  type: "sweep_high" | "sweep_low";
  level: number;
  wick: number;
  barIndex: number;
  detail: string;
  detailVi: string;
};

export type PriceActionAnalysis = {
  patterns: PriceActionPattern[];
  structure: PriceActionStructure;
  sweeps: PriceActionSweep[];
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
    closeThird: "top_third" | "bottom_third" | "middle_third";
    atr: number;
    relativeAtr: number;
    isDisplacement: boolean;
    isCompression: boolean;
  };
  summary: string;
  summaryVi: string;
};

function computeAtr14(bars: Array<{ high: number; low: number; close: number }>): number {
  if (bars.length < 2) {
    return bars.length ? bars[0]!.high - bars[0]!.low : 0;
  }
  const trs: number[] = [];
  for (let i = 1; i < bars.length; i++) {
    const curr = bars[i]!;
    const prev = bars[i - 1]!;
    const tr = Math.max(
      curr.high - curr.low,
      Math.abs(curr.high - prev.close),
      Math.abs(curr.low - prev.close),
    );
    trs.push(tr);
  }
  const slice = trs.slice(-14);
  return slice.length > 0 ? slice.reduce((a, b) => a + b, 0) / slice.length : 0;
}

export function computeAtrSeries(
  bars: Array<{ high: number; low: number; close: number }>,
  period = 14,
  decimals = 5,
): Array<{ index: number; value: number }> {
  if (!bars || bars.length === 0) return [];
  const result: Array<{ index: number; value: number }> = [];
  let atr = 0;
  for (let i = 0; i < bars.length; i++) {
    const curr = bars[i]!;
    const tr =
      i === 0
        ? curr.high - curr.low
        : Math.max(
            curr.high - curr.low,
            Math.abs(curr.high - bars[i - 1]!.close),
            Math.abs(curr.low - bars[i - 1]!.close),
          );
    if (i < period) {
      atr += tr;
      if (i === period - 1) {
        atr /= period;
        result.push({ index: i, value: Number(atr.toFixed(decimals)) });
      }
    } else {
      atr = (atr * (period - 1) + tr) / period;
      result.push({ index: i, value: Number(atr.toFixed(decimals)) });
    }
  }
  return result;
}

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

  const range = Number((lastBar.high - lastBar.low).toFixed(decimals));
  const body = Number(Math.abs(lastBar.close - lastBar.open).toFixed(decimals));
  const upperShadow = Number((lastBar.high - Math.max(lastBar.open, lastBar.close)).toFixed(decimals));
  const lowerShadow = Number((Math.min(lastBar.open, lastBar.close) - lastBar.low).toFixed(decimals));
  const isBullish = lastBar.close >= lastBar.open;

  // Determine closeThird according to Playbook
  let closeThird: "top_third" | "bottom_third" | "middle_third" = "middle_third";
  if (range > 0) {
    if (lastBar.close >= lastBar.low + (range * 2) / 3) {
      closeThird = "top_third";
    } else if (lastBar.close <= lastBar.low + range / 3) {
      closeThird = "bottom_third";
    } else {
      closeThird = "middle_third";
    }
  }

  // ATR(14) benchmark for displacement / compression
  const priorBars = cleanBars.slice(0, -1);
  const rawAtr = priorBars.length >= 2 ? computeAtr14(priorBars) : computeAtr14(cleanBars);
  const atr = Number(rawAtr.toFixed(decimals));
  const relativeAtr = atr > 0 ? Number((range / atr).toFixed(2)) : 1;
  const isDisplacement = relativeAtr >= 1.2;
  const isCompression = relativeAtr < 0.5;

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
        strength: closeThird === "top_third" || lowerShadow >= body * 2.5 ? "strong" : "medium",
        detail: `Bullish rejection pinbar with ${Math.round(lowerPct * 100)}% lower shadow (closed ${closeThird})`,
        detailVi: `Nến Pinbar rút chân dưới (${Math.round(lowerPct * 100)}% nến) — đóng cửa ở ${closeThird === "top_third" ? "1/3 trên cùng" : "vùng an toàn"}`,
      });
    }

    // 2. Bearish Pinbar / Shooting Star / Upper Rejection
    if (upperShadow >= body * 1.6 && lowerPct <= 0.25) {
      patterns.push({
        id: "pinbar_bear",
        name: "Bearish Pinbar (Shooting Star)",
        nameVi: "Nến Rút Chân Giảm (Bearish Pinbar)",
        type: "bearish",
        strength: closeThird === "bottom_third" || upperShadow >= body * 2.5 ? "strong" : "medium",
        detail: `Bearish rejection pinbar with ${Math.round(upperPct * 100)}% upper shadow (closed ${closeThird})`,
        detailVi: `Nến Pinbar rút chân trên (${Math.round(upperPct * 100)}% nến) — đóng cửa ở ${closeThird === "bottom_third" ? "1/3 đáy nến" : "vùng an toàn"}`,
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
        strength: isDisplacement ? "strong" : "medium",
        detail: `Bullish engulfing candle covering previous bearish body${isDisplacement ? " with displacement" : ""}`,
        detailVi: `Nến tăng lớn nhấn chìm hoàn toàn nến giảm trước${isDisplacement ? " kèm xung lực mạnh (>1.2 ATR)" : ""} — bên Mua kiểm soát hoàn toàn`,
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
        strength: isDisplacement ? "strong" : "medium",
        detail: `Bearish engulfing candle covering previous bullish body${isDisplacement ? " with displacement" : ""}`,
        detailVi: `Nến giảm lớn nhấn chìm hoàn toàn nến tăng trước${isDisplacement ? " kèm xung lực mạnh (>1.2 ATR)" : ""} — bên Bán kiểm soát hoàn toàn`,
      });
    }

    // 5. Inside Bar (Nến trong mẹ — Tích luỹ/Nén lực)
    if (lastBar.high <= prevBar.high && lastBar.low >= prevBar.low) {
      patterns.push({
        id: "inside_bar",
        name: "Inside Bar",
        nameVi: "Nến Inside Bar (Tích luỹ)",
        type: "neutral",
        strength: isCompression ? "strong" : "medium",
        detail: `Inside bar pattern — range contained within previous bar${isCompression ? " (compression < 0.5 ATR)" : ""}`,
        detailVi: `Nến biến động hẹp nằm gọn trong nến trước${isCompression ? " — độ nén cực đại (< 0.5 ATR)" : " — thị trường tích luỹ nén lực"}`,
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

    // 7. Marubozu Bullish / Bearish
    if (isBullish && bodyPct >= 0.85 && upperPct <= 0.08 && lowerPct <= 0.08) {
      patterns.push({
        id: "marubozu_bull",
        name: "Bullish Marubozu",
        nameVi: "Nến Cường Lực Tăng (Marubozu)",
        type: "bullish",
        strength: "strong",
        detail: "Strong bullish marubozu indicating complete buyer dominance",
        detailVi: "Nến Marubozu tăng mạnh, thân nến dài hầu như không có bóng — bên Mua hoàn toàn áp đảo",
      });
    } else if (!isBullish && bodyPct >= 0.85 && upperPct <= 0.08 && lowerPct <= 0.08) {
      patterns.push({
        id: "marubozu_bear",
        name: "Bearish Marubozu",
        nameVi: "Nến Cường Lực Giảm (Marubozu)",
        type: "bearish",
        strength: "strong",
        detail: "Strong bearish marubozu indicating complete seller dominance",
        detailVi: "Nến Marubozu giảm mạnh, thân nến dài hầu như không có bóng — bên Bán hoàn toàn áp đảo",
      });
    }

    // 8. Morning Star / Evening Star (3-candle reversals)
    if (cleanBars.length >= 3) {
      const b1 = cleanBars[cleanBars.length - 3]!;
      const b2 = prevBar;
      const b3 = lastBar;
      const b1Range = b1.high - b1.low;
      const b1Body = Math.abs(b1.close - b1.open);
      const b1IsBear = b1.close < b1.open;
      const b1IsBull = b1.close > b1.open;

      const b2Range = b2.high - b2.low;
      const b2Body = Math.abs(b2.close - b2.open);
      const b2IsSmall = b2Range > 0 && b2Body / b2Range <= 0.45;

      const b3IsBull = b3.close > b3.open;
      const b3IsBear = b3.close < b3.open;

      // Morning Star
      if (
        b1IsBear &&
        b1Range > 0 &&
        b1Body / b1Range >= 0.5 &&
        b2IsSmall &&
        b3IsBull &&
        b3.close >= b1.close + b1Body * 0.5
      ) {
        patterns.push({
          id: "morning_star",
          name: "Morning Star",
          nameVi: "Mẫu Hình Sao Mai (Morning Star)",
          type: "bullish",
          strength: "strong",
          detail: "Three-candle bullish reversal pattern (Morning Star)",
          detailVi: "Cụm 3 nến Sao Mai đảo chiều tăng tại vùng hỗ trợ",
        });
      }

      // Evening Star
      if (
        b1IsBull &&
        b1Range > 0 &&
        b1Body / b1Range >= 0.5 &&
        b2IsSmall &&
        b3IsBear &&
        b3.close <= b1.close - b1Body * 0.5
      ) {
        patterns.push({
          id: "evening_star",
          name: "Evening Star",
          nameVi: "Mẫu Hình Sao Hôm (Evening Star)",
          type: "bearish",
          strength: "strong",
          detail: "Three-candle bearish reversal pattern (Evening Star)",
          detailVi: "Cụm 3 nến Sao Hôm đảo chiều giảm tại vùng kháng cự",
        });
      }
    }
  }

  // Analyze Price Action structure over recent 25 bars
  const recentBars = cleanBars.slice(-25);
  let higherHighs = false;
  let higherLows = false;
  let lowerHighs = false;
  let lowerLows = false;

  const swingHighs: Array<{ high: number; index: number }> = [];
  const swingLows: Array<{ low: number; index: number }> = [];

  for (let i = 2; i < recentBars.length - 2; i++) {
    const b = recentBars[i]!;
    if (
      b.high > recentBars[i - 1]!.high &&
      b.high > recentBars[i - 2]!.high &&
      b.high > recentBars[i + 1]!.high &&
      b.high > recentBars[i + 2]!.high
    ) {
      swingHighs.push({ high: b.high, index: i });
    }
    if (
      b.low < recentBars[i - 1]!.low &&
      b.low < recentBars[i - 2]!.low &&
      b.low < recentBars[i + 1]!.low &&
      b.low < recentBars[i + 2]!.low
    ) {
      swingLows.push({ low: b.low, index: i });
    }
  }

  if (swingHighs.length >= 2) {
    const lastH = swingHighs[swingHighs.length - 1]!.high;
    const prevH = swingHighs[swingHighs.length - 2]!.high;
    if (lastH > prevH) higherHighs = true;
    if (lastH < prevH) lowerHighs = true;
  }

  if (swingLows.length >= 2) {
    const lastL = swingLows[swingLows.length - 1]!.low;
    const prevL = swingLows[swingLows.length - 2]!.low;
    if (lastL > prevL) higherLows = true;
    if (lastL < prevL) lowerLows = true;
  }

  // Detect Liquidity Sweeps / Fake Breakouts against swing highs/lows
  const sweeps: PriceActionSweep[] = [];
  for (const sh of swingHighs) {
    if (lastBar.high > sh.high && lastBar.close < sh.high) {
      sweeps.push({
        type: "sweep_high",
        level: sh.high,
        wick: Number((lastBar.high - sh.high).toFixed(decimals)),
        barIndex: cleanBars.length - 1,
        detail: `Liquidity sweep above previous swing high ${sh.high}`,
        detailVi: `Quét thanh khoản (Sweep/Fake breakout) qua đỉnh ${sh.high}`,
      });
      patterns.push({
        id: "sweep_high",
        name: "Liquidity Sweep High",
        nameVi: "Quét Thanh Khoản Đỉnh (Sweep High)",
        type: "bearish",
        strength: "strong",
        detail: `Price swept swing high (${sh.high}) but closed back below it`,
        detailVi: `Nến quét qua đỉnh cũ (${sh.high}) rồi rút râu đóng cửa bên dưới — bẫy thanh khoản BSL`,
      });
      break;
    }
  }

  for (const sl of swingLows) {
    if (lastBar.low < sl.low && lastBar.close > sl.low) {
      sweeps.push({
        type: "sweep_low",
        level: sl.low,
        wick: Number((sl.low - lastBar.low).toFixed(decimals)),
        barIndex: cleanBars.length - 1,
        detail: `Liquidity sweep below previous swing low ${sl.low}`,
        detailVi: `Quét thanh khoản (Sweep/Fake breakout) qua đáy ${sl.low}`,
      });
      patterns.push({
        id: "sweep_low",
        name: "Liquidity Sweep Low",
        nameVi: "Quét Thanh Khoản Đáy (Sweep Low)",
        type: "bullish",
        strength: "strong",
        detail: `Price swept swing low (${sl.low}) but closed back above it`,
        detailVi: `Nến quét qua đáy cũ (${sl.low}) rồi rút râu đóng cửa bên trên — bẫy thanh khoản SSL`,
      });
      break;
    }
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
    sweeps,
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
      closeThird,
      atr,
      relativeAtr,
      isDisplacement,
      isCompression,
    },
    summary,
    summaryVi,
  };
}
