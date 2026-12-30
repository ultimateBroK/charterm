import { calendarDays, SHORT_MONTHS, formatIsoUtcDate, parseCalendarDateMs } from "./calendar";

export interface CumulativePoint {
  date: string;
  fullDate?: string;
  ts?: number;
  pnl?: number;
  cumulativePnl: number;
  isPeak?: boolean;
  isTrough?: boolean;
  [key: string]: unknown;
}
export interface EnrichedCumulativePoint extends CumulativePoint {
  ma7: number;
  ema10: number;
  ema20: number;
  ma30: number;
  bollingerUpper: number;
  bollingerLower: number;
  linReg: number;
  stdDevUpper: number;
  stdDevLower: number;
  stdDevPlus2: number;
  stdDevPlus1: number;
  stdDevMean: number;
  stdDevMinus1: number;
  stdDevMinus2: number;
  drawdown: number;
  rollingSharpe: number;
  pnlPos: number;
  pnlNeg: number;
  dayPnlPos: number;
  dayPnlNeg: number;
}

export interface MonthDivider {
  date: string;
  label: string;
}

export interface RegimeSegment {
  startDate: string;
  endDate: string;
  regime: "Uptrend" | "Downtrend" | "Sideways";
}

export interface StdDevBands {
  plus2: number;
  plus1: number;
  mean: number;
  minus1: number;
  minus2: number;
}

export interface CumulativeAnalyticsResult {
  points: EnrichedCumulativePoint[];
  monthDividers: MonthDivider[];
  regimeSegments: RegimeSegment[];
  stdDevBands: StdDevBands;
  regime: "Bullish" | "Bearish" | "Neutral";
  avgSharpe: number;
  latestSharpe: number;
  currentDrawdown: number;
}

export function calculateCumulativeAnalytics(
  rawPoints: CumulativePoint[] = [],
  cumXAxisDays: "trades" | "trading" | "weekdays" | "calendar" = "trades",
): CumulativeAnalyticsResult {
  if (!rawPoints || rawPoints.length === 0) {
    return {
      points: [],
      monthDividers: [],
      regimeSegments: [],
      stdDevBands: { plus2: 0, plus1: 0, mean: 0, minus1: 0, minus2: 0 },
      regime: "Neutral",
      avgSharpe: 0,
      latestSharpe: 0,
      currentDrawdown: 0,
    };
  }

  let points = rawPoints.map((p) => ({ ...p }));

  // Expand points for Weekdays / Calendar if selected
  if (cumXAxisDays === "weekdays" || cumXAxisDays === "calendar") {
    const dayMap = new Map<string, CumulativePoint>();
    let firstMidnightMs: number | null = null;
    let lastMidnightMs: number | null = null;

    for (const p of rawPoints) {
      const dayMs = parseCalendarDateMs(p);
      if (dayMs === null) continue;
      const iso = formatIsoUtcDate(dayMs);
      if (firstMidnightMs === null || dayMs < firstMidnightMs) firstMidnightMs = dayMs;
      if (lastMidnightMs === null || dayMs > lastMidnightMs) lastMidnightMs = dayMs;

      const existing = dayMap.get(iso);
      if (existing) {
        existing.pnl = parseFloat(((existing.pnl || 0) + (p.pnl || 0)).toFixed(2));
        existing.cumulativePnl = p.cumulativePnl;
        existing.isPeak = !!(existing.isPeak || p.isPeak);
        existing.isTrough = !!(existing.isTrough || p.isTrough);
      } else {
        dayMap.set(iso, {
          ...p,
          fullDate: iso,
          ts: dayMs,
          pnl: parseFloat((p.pnl || 0).toFixed(2)),
          isPeak: !!p.isPeak,
          isTrough: !!p.isTrough,
        });
      }
    }

    if (firstMidnightMs !== null && lastMidnightMs !== null) {
      const spansMultipleYears =
        new Date(firstMidnightMs).getUTCFullYear() !== new Date(lastMidnightMs).getUTCFullYear();
      const formatAxisDay = (utcMs: number) => {
        const d = new Date(utcMs);
        const day = String(d.getUTCDate()).padStart(2, "0");
        const month = String(d.getUTCMonth() + 1).padStart(2, "0");
        if (spansMultipleYears) {
          const yr = String(d.getUTCFullYear()).slice(-2);
          return `${day}/${month}/${yr}`;
        }
        return `${day}/${month}`;
      };

      const filledPoints: CumulativePoint[] = [];
      let lastCumulative = 0;

      for (const { curMs, iso, isWeekend } of calendarDays(firstMidnightMs, lastMidnightMs)) {
        const shouldInclude = cumXAxisDays === "calendar" || !isWeekend;
        const existing = dayMap.get(iso);

        if (existing) {
          lastCumulative = existing.cumulativePnl;
        }

        if (shouldInclude) {
          if (existing) {
            filledPoints.push({
              ...existing,
              date: formatAxisDay(curMs),
            });
          } else {
            filledPoints.push({
              date: formatAxisDay(curMs),
              fullDate: iso,
              ts: curMs,
              pnl: 0,
              cumulativePnl: lastCumulative,
              isPeak: false,
              isTrough: false,
            });
          }
        }
      }
      if (filledPoints.length > 0) {
        points = filledPoints;
      }
    }
  }

  const n = points.length;
  const cumulVals = points.map((p) => p.cumulativePnl);
  const pnlVals = points.map((p) => p.pnl || 0);

  // Linear Regression fit
  let sumX = 0,
    sumY = 0,
    sumXY = 0,
    sumX2 = 0;
  for (let i = 0; i < n; i++) {
    sumX += i;
    sumY += cumulVals[i];
    sumXY += i * cumulVals[i];
    sumX2 += i * i;
  }
  const denom = n * sumX2 - sumX * sumX;
  const slope = denom !== 0 ? (n * sumXY - sumX * sumY) / denom : 0;
  const intercept = n > 0 ? (sumY - slope * sumX) / n : 0;

  const cumulativeValsForScale = points.map((p) => p.cumulativePnl);
  const totalCumRange =
    cumulativeValsForScale.length > 0
      ? Math.max(...cumulativeValsForScale) - Math.min(...cumulativeValsForScale)
      : 0;
  const regimeMinDiff = Math.max(50, totalCumRange * 0.06);
  const regimeMinRange = Math.max(60, totalCumRange * 0.08);

  // Standard Deviation of Cumulative P&L
  const meanY = n > 0 ? sumY / n : 0;
  const varianceY =
    n > 0
      ? cumulVals.reduce((acc, v) => acc + Math.pow(v - meanY, 2), 0) / n
      : 0;
  const stdDevY = Math.sqrt(varianceY);

  // Exponential Moving Average multipliers
  const k10 = 2 / (10 + 1);
  const k20 = 2 / (20 + 1);
  let prevEma10 = cumulVals[0] || 0;
  let prevEma20 = cumulVals[0] || 0;

  // Rolling Sharpe Ratio (30d lookback, annualized)
  const rawSharpes: number[] = points.map((_, idx) => {
    const sharpeLookback = Math.max(0, idx - 29);
    const pnlSlice = pnlVals.slice(sharpeLookback, idx + 1);
    const avgPnl = pnlSlice.reduce((a, b) => a + b, 0) / pnlSlice.length;
    const sampleDivisor = pnlSlice.length > 1 ? pnlSlice.length - 1 : 1;
    const pnlVar =
      pnlSlice.reduce((acc, v) => acc + Math.pow(v - avgPnl, 2), 0) /
      sampleDivisor;
    const pnlStd = Math.sqrt(pnlVar);

    const s =
      pnlStd > 0.01
        ? (avgPnl / pnlStd) * Math.sqrt(252)
        : avgPnl >= 0
          ? 1.0
          : -1.0;
    return Math.max(-3.5, Math.min(3.5, s));
  });

  const smoothedSharpes = rawSharpes.map((_, idx) => {
    const start = Math.max(0, idx - 1);
    const end = Math.min(rawSharpes.length - 1, idx + 1);
    const slice = rawSharpes.slice(start, end + 1);
    return slice.reduce((a, b) => a + b, 0) / slice.length;
  });

  let runningPeak = -Infinity;
  const monthDividers: MonthDivider[] = [];
  let prevMonthKey = "";

  const getMonthInfo = (p: CumulativePoint): { monthKey: string; label: string } | null => {
    const dayMs = parseCalendarDateMs(p);
    if (dayMs !== null) {
      const iso = formatIsoUtcDate(dayMs);
      const monthIdx = Number(iso.slice(5, 7)) - 1;
      return {
        monthKey: iso.slice(0, 7),
        label: SHORT_MONTHS[monthIdx] ?? iso.slice(5, 7),
      };
    }
    const ddmmyyMatch = p.date.match(/^(\d{2})\/(\d{2})(?:\/(\d{2}))?/);
    if (ddmmyyMatch) {
      const monthIdx = Number(ddmmyyMatch[2]) - 1;
      const yearPart = ddmmyyMatch[3] ?? "";
      if (monthIdx >= 0 && monthIdx < 12) {
        return {
          monthKey: `${yearPart}-${ddmmyyMatch[2]}`,
          label: SHORT_MONTHS[monthIdx],
        };
      }
    }
    return null;
  };

  const enrichedPoints: EnrichedCumulativePoint[] = points.map((p, idx) => {
    const val = p.cumulativePnl;

    // MA 7
    const ma7Slice = cumulVals.slice(Math.max(0, idx - 6), idx + 1);
    const ma7 = ma7Slice.reduce((a, b) => a + b, 0) / ma7Slice.length;

    // EMA 10 & 20
    const ema10 = idx === 0 ? val : val * k10 + prevEma10 * (1 - k10);
    prevEma10 = ema10;

    const ema20 = idx === 0 ? val : val * k20 + prevEma20 * (1 - k20);
    prevEma20 = ema20;

    // MA 30
    const ma30Slice = cumulVals.slice(Math.max(0, idx - 29), idx + 1);
    const ma30 = ma30Slice.reduce((a, b) => a + b, 0) / ma30Slice.length;

    // Bollinger Bands (20 period)
    const bbSlice = cumulVals.slice(Math.max(0, idx - 19), idx + 1);
    const bbSma = bbSlice.reduce((a, b) => a + b, 0) / bbSlice.length;
    const bbVar =
      bbSlice.reduce((acc, v) => acc + Math.pow(v - bbSma, 2), 0) /
      bbSlice.length;
    const bbStd = Math.sqrt(bbVar);
    const bollingerUpper = bbSma + 2 * bbStd;
    const bollingerLower = bbSma - 2 * bbStd;

    // Linear Regression line
    const linReg = slope * idx + intercept;

    // Std-Dev Bands
    const stdDevUpper = meanY + 1 * stdDevY;
    const stdDevLower = meanY - 1 * stdDevY;
    const stdDevPlus2 = meanY + 2 * stdDevY;
    const stdDevPlus1 = meanY + 1 * stdDevY;
    const stdDevMean = meanY;
    const stdDevMinus1 = meanY - 1 * stdDevY;
    const stdDevMinus2 = meanY - 2 * stdDevY;

    // Drawdown
    if (val > runningPeak) runningPeak = val;
    const drawdown = val - runningPeak;

    // Rolling Sharpe
    const rollingSharpe = smoothedSharpes[idx];

    // Month dividers
    const monthInfo = getMonthInfo(p);
    if (monthInfo) {
      if (prevMonthKey && prevMonthKey !== monthInfo.monthKey) {
        monthDividers.push({ date: p.date, label: monthInfo.label });
      }
      prevMonthKey = monthInfo.monthKey;
    }

    const dayPnl = p.pnl || 0;
    const dayPnlPos = dayPnl > 0 ? Number(dayPnl.toFixed(2)) : 0;
    const dayPnlNeg = dayPnl < 0 ? Number(dayPnl.toFixed(2)) : 0;

    return {
      ...p,
      ma7,
      ema10,
      ema20,
      ma30,
      bollingerUpper,
      bollingerLower,
      linReg,
      stdDevUpper,
      stdDevLower,
      stdDevPlus2,
      stdDevPlus1,
      stdDevMean,
      stdDevMinus1,
      stdDevMinus2,
      drawdown,
      rollingSharpe,
      pnlPos: val >= 0 ? val : 0,
      pnlNeg: val < 0 ? val : 0,
      dayPnlPos,
      dayPnlNeg,
    };
  });

  // Regime segments
  const window = Math.min(5, Math.max(2, Math.floor(enrichedPoints.length / 5)));
  const pointRegimes: { date: string; regime: "Uptrend" | "Downtrend" | "Sideways" }[] = [];

  for (let i = 0; i < enrichedPoints.length; i++) {
    const startIdx = Math.max(0, i - window + 1);
    const pnlStart = enrichedPoints[startIdx].cumulativePnl;
    const pnlEnd = enrichedPoints[i].cumulativePnl;
    const diff = pnlEnd - pnlStart;

    const windowSlice = enrichedPoints
      .slice(startIdx, i + 1)
      .map((p) => p.cumulativePnl);
    const minVal = Math.min(...windowSlice);
    const maxVal = Math.max(...windowSlice);
    const range = maxVal - minVal;

    let r: "Uptrend" | "Downtrend" | "Sideways" = "Sideways";
    if (diff > regimeMinDiff && range > regimeMinRange) {
      r = "Uptrend";
    } else if (diff < -regimeMinDiff && range > regimeMinRange) {
      r = "Downtrend";
    } else {
      r = "Sideways";
    }
    pointRegimes.push({ date: enrichedPoints[i].date, regime: r });
  }

  const regimeSegments: RegimeSegment[] = [];
  let currentSeg: RegimeSegment | null = null;

  for (const item of pointRegimes) {
    if (!currentSeg) {
      currentSeg = {
        startDate: item.date,
        endDate: item.date,
        regime: item.regime,
      };
    } else if (currentSeg.regime === item.regime) {
      currentSeg.endDate = item.date;
    } else {
      regimeSegments.push(currentSeg);
      currentSeg = {
        startDate: item.date,
        endDate: item.date,
        regime: item.regime,
      };
    }
  }
  if (currentSeg) {
    regimeSegments.push(currentSeg);
  }

  const lastPoint = enrichedPoints[enrichedPoints.length - 1];
  const regime = lastPoint
    ? lastPoint.ma7 >= lastPoint.ma30
      ? "Bullish"
      : "Bearish"
    : "Neutral";

  const avgSharpe =
    enrichedPoints.length > 0
      ? enrichedPoints.reduce((acc, p) => acc + p.rollingSharpe, 0) /
        enrichedPoints.length
      : 0;

  const currentDrawdown = lastPoint ? lastPoint.drawdown : 0;
  const stdDevBands: StdDevBands = {
    plus2: meanY + 2 * stdDevY,
    plus1: meanY + 1 * stdDevY,
    mean: meanY,
    minus1: meanY - 1 * stdDevY,
    minus2: meanY - 2 * stdDevY,
  };

  const latestSharpe =
    enrichedPoints.length > 0
      ? enrichedPoints[enrichedPoints.length - 1].rollingSharpe
      : 0;

  return {
    points: enrichedPoints,
    monthDividers,
    regimeSegments,
    stdDevBands,
    regime,
    avgSharpe,
    latestSharpe,
    currentDrawdown,
  };
}

export function calculateCumulativeYAxis(
  points: Array<{ cumulativePnl: number }> = [],
): {
  cumYDomain: [number, number];
  cumYTicks?: number[];
  zeroOffsetPercent: number;
} {
  if (!points || points.length === 0) {
    return {
      cumYDomain: [-400, 600],
      cumYTicks: undefined,
      zeroOffsetPercent: 60,
    };
  }

  const vals = points.map((p) => p.cumulativePnl);
  let minVal = Math.min(...vals);
  let maxVal = Math.max(...vals);

  if (minVal === maxVal) {
    minVal -= 100;
    maxVal += 100;
  }

  const diff = maxVal - minVal;
  const targetTicks = 6;
  const rawStep = Math.max(1, diff / Math.max(1, targetTicks - 1));
  const magnitude = Math.pow(10, Math.floor(Math.log10(rawStep)));
  const residual = rawStep / magnitude;
  const niceFactor = residual <= 1.5 ? 1 : residual <= 3 ? 2 : residual <= 7 ? 5 : 10;
  const step = Math.max(1, niceFactor * magnitude);

  const rawFloor = Math.floor((minVal - step * 0.35) / step) * step;
  const floorMin = minVal >= 0 ? Math.max(0, rawFloor) : rawFloor;
  const rawCeil = Math.ceil((maxVal + step * 0.35) / step) * step;
  const ceilMax = maxVal <= 0 ? Math.min(0, rawCeil) : rawCeil;

  const ticks: number[] = [];
  for (let v = floorMin; v <= ceilMax + step * 0.001 && ticks.length < 16; v += step) {
    ticks.push(Math.round(v * 100) / 100);
  }

  let zeroPerc = 50;
  if (ceilMax <= 0) {
    zeroPerc = 0;
  } else if (floorMin >= 0) {
    zeroPerc = 100;
  } else {
    zeroPerc = ((ceilMax - 0) / (ceilMax - floorMin)) * 100;
  }

  return {
    cumYDomain: [floorMin, ceilMax],
    cumYTicks: ticks,
    zeroOffsetPercent: zeroPerc,
  };
}

export interface ChartDotLabelConfig {
  value: string;
  position: "top" | "bottom";
  textAnchor: "start" | "middle" | "end";
  dx: number;
  dy: number;
  fill: string;
  fontSize: number;
  fontWeight: string;
}

/**
 * Computes edge-aware SVG label placement for ReferenceDot markers so labels never
 * clip past chart frame edges or X/Y axes when switching timeframes.
 */
export function resolveChartDotLabelProps({
  value,
  index,
  total,
  y,
  yMin,
  yMax,
  preferredPosition,
  fill,
  fontSize = 10,
}: {
  value: string;
  index: number;
  total: number;
  y: number;
  yMin: number;
  yMax: number;
  preferredPosition: "top" | "bottom";
  fill: string;
  fontSize?: number;
}): ChartDotLabelConfig {
  let textAnchor: "start" | "middle" | "end" = "middle";
  let dx = 0;

  if (total > 1 && index >= 0) {
    const xRatio = index / (total - 1);
    if (xRatio >= 0.8) {
      textAnchor = "end";
      dx = -6;
    } else if (xRatio <= 0.2) {
      textAnchor = "start";
      dx = 6;
    }
  }

  const position: "top" | "bottom" = preferredPosition;
  const dy = preferredPosition === "top" ? -10 : 12;

  return {
    value,
    position,
    textAnchor,
    dx,
    dy,
    fill,
    fontSize,
    fontWeight: "bold",
  };
}
