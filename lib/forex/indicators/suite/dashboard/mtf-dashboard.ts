import type { SuiteBar } from "../types";
import { getBarTime } from "../types";
import { computeTwinTrendVolatility } from "../volatility/twin-trend";

export type MtfTimeframeStatus = {
  tf: string;
  name: string;
  isBull: boolean;
};

export type MtfDashboardResult = {
  bullCount: number;
  totalCount: number;
  scorePct: number;
  ratingText: string;
  ratingColor: string;
  ratingBg: string;
  isHighConfluence: boolean;
  timeframes: MtfTimeframeStatus[];
  ema89Trend?: {
    emaValue: number;
    lastPrice: number;
    isAbove: boolean;
    diffPct: number;
  };
  hasConflict?: boolean;
  conflictMessage?: string;
  htfBias?: "bull" | "bear" | "neutral";
  suggestedTf?: string;
};

export type MtfDashboardOptions = {
  lookback?: number;
  sensitivity?: number;
  timeframe?: string;
  htfBars?: Array<{
    timestamp?: number;
    time?: number;
    open: number;
    high: number;
    low: number;
    close: number;
    volume?: number;
  }>;
  h4Bars?: Array<{
    timestamp?: number;
    time?: number;
    open: number;
    high: number;
    low: number;
    close: number;
    volume?: number;
  }>;
  h1Bars?: Array<{
    timestamp?: number;
    time?: number;
    open: number;
    high: number;
    low: number;
    close: number;
    volume?: number;
  }>;
  m5Bars?: Array<{
    timestamp?: number;
    time?: number;
    open: number;
    high: number;
    low: number;
    close: number;
    volume?: number;
  }>;
  decimals?: number;
};

function computeEmaSeries(
  values: number[],
  times: number[],
  period: number,
): Array<{ time: number; value: number }> {
  const n = values.length;
  if (n === 0) return [];
  const res: Array<{ time: number; value: number }> = [];
  const k = 2 / (period + 1);
  let prevEma = values[0]!;
  res.push({ time: times[0]!, value: Number(prevEma.toFixed(5)) });

  for (let i = 1; i < n; i++) {
    const curVal = values[i]!;
    const curEma = curVal * k + prevEma * (1 - k);
    prevEma = curEma;
    res.push({ time: times[i]!, value: Number(curEma.toFixed(5)) });
  }
  return res;
}

function aggregateBars(bars: SuiteBar[], periodSec: number): SuiteBar[] {
  if (bars.length === 0 || periodSec <= 0) return [];
  const groups = new Map<number, SuiteBar[]>();

  for (const bar of bars) {
    const t = getBarTime(bar);
    const bucket = Math.floor(t / periodSec) * periodSec;
    const list = groups.get(bucket);
    if (list) list.push(bar);
    else groups.set(bucket, [bar]);
  }

  const out: SuiteBar[] = [];
  const sortedBuckets = [...groups.keys()].sort((a, b) => a - b);
  for (const bucket of sortedBuckets) {
    const group = groups.get(bucket);
    if (!group || group.length === 0) continue;
    const first = group[0]!;
    const last = group[group.length - 1]!;
    let high = first.high;
    let low = first.low;
    let volume = 0;
    for (const g of group) {
      if (g.high > high) high = g.high;
      if (g.low < low) low = g.low;
      if (typeof g.volume === "number") volume += g.volume;
    }
    out.push({
      time: bucket,
      open: first.open,
      high,
      low,
      close: last.close,
      volume,
    });
  }
  return out;
}

/**
 * Port of Multi-Timeframe Dashboard (indicator.pine lines 1713-1893)
 * Scans 10 timeframes: 1m, 3m, 5m, 15m, 30m, 1H, 2H, 4H, 8H, 1D
 */
export function computeMtfDashboard(
  candles: SuiteBar[],
  options?: MtfDashboardOptions,
): MtfDashboardResult {
  const n = candles.length;
  if (n === 0) {
    return {
      bullCount: 5,
      totalCount: 10,
      scorePct: 50,
      ratingText: "PHÂN KỲ / SIDEWAY",
      ratingColor: "#00E5FF",
      ratingBg: "#162E35",
      isHighConfluence: false,
      timeframes: [],
    };
  }

  const closes = candles.map((c) => c.close);
  const lastClose = closes[n - 1]!;

  const TF_SECONDS: Record<string, number> = {
    m1: 60,
    "1m": 60,
    "1": 60,
    m3: 180,
    "3m": 180,
    "3": 180,
    m5: 300,
    "5m": 300,
    "5": 300,
    m15: 900,
    "15m": 900,
    "15": 900,
    m30: 1800,
    "30m": 1800,
    "30": 1800,
    h1: 3600,
    "1h": 3600,
    "60": 3600,
    h2: 7200,
    "2h": 7200,
    "120": 7200,
    h4: 14400,
    "4h": 14400,
    "240": 14400,
    h8: 28800,
    "8h": 28800,
    "480": 28800,
    d1: 86400,
    "1d": 86400,
    d: 86400,
    w1: 604800,
    "1w": 604800,
    w: 604800,
  };

  let barSec = options?.timeframe
    ? TF_SECONDS[options.timeframe.toLowerCase()]
    : undefined;
  if (!barSec && n > 1) {
    const t0 = getBarTime(candles[0]!);
    const tn = getBarTime(candles[n - 1]!);
    if (tn > t0) {
      barSec = Math.max(60, Math.round((tn - t0) / (n - 1)));
    }
  }
  barSec = barSec || 900;

  const ema89Series = computeEmaSeries(
    closes,
    candles.map((c) => getBarTime(c)),
    89,
  );
  const lastEma89 =
    ema89Series.length > 0
      ? ema89Series[ema89Series.length - 1]!.value
      : lastClose;
  const isAboveEma89 = lastClose >= lastEma89;
  const ema89DiffPct =
    lastEma89 > 0
      ? Number((((lastClose - lastEma89) / lastEma89) * 100).toFixed(2))
      : 0;

  const chartTwinTrend = computeTwinTrendVolatility(candles);
  const chartTwinDir =
    chartTwinTrend.signalDirs[chartTwinTrend.signalDirs.length - 1] ??
    (isAboveEma89 ? 1 : -1);

  const SCALES = [
    { tf: "1", name: "1m", sec: 60 },
    { tf: "3", name: "3m", sec: 180 },
    { tf: "5", name: "5m", sec: 300 },
    { tf: "15", name: "15m", sec: 900 },
    { tf: "30", name: "30m", sec: 1800 },
    { tf: "60", name: "1H", sec: 3600 },
    { tf: "120", name: "2H", sec: 7200 },
    { tf: "240", name: "4H", sec: 14400 },
    { tf: "480", name: "8H", sec: 28800 },
    { tf: "D", name: "1D", sec: 86400 },
  ];
  const mapToSuiteBars = (
    raw?: Array<{
      timestamp?: number;
      time?: number;
      open: number;
      high: number;
      low: number;
      close: number;
      volume?: number;
    }>,
  ): SuiteBar[] => {
    if (!raw || raw.length === 0) return [];
    return raw.map((b) => ({
      time: getBarTime(b),
      open: b.open,
      high: b.high,
      low: b.low,
      close: b.close,
      volume: b.volume,
    }));
  };

  const m5B = options?.m5Bars?.length
    ? mapToSuiteBars(options.m5Bars)
    : barSec === 300
      ? candles
      : undefined;
  const h1B = options?.h1Bars?.length
    ? mapToSuiteBars(options.h1Bars)
    : barSec === 3600
      ? candles
      : undefined;
  const h4B = options?.h4Bars?.length
    ? mapToSuiteBars(options.h4Bars)
    : barSec === 14400
      ? candles
      : undefined;
  const d1B = options?.htfBars?.length
    ? mapToSuiteBars(options.htfBars)
    : barSec >= 86400
      ? candles
      : undefined;

  const getTwinTrendDir = (bars?: SuiteBar[]): number => {
    if (!bars || bars.length < 5) return 0;
    if (bars.length < 15) {
      const last = bars[bars.length - 1]!;
      const first = bars[0]!;
      return last.close >= first.open ? 1 : -1;
    }
    const tt = computeTwinTrendVolatility(bars);
    return (
      tt.signalDirs[tt.signalDirs.length - 1] ??
      (bars[bars.length - 1]!.close >= bars[0]!.open ? 1 : -1)
    );
  };

  const timeframes: MtfTimeframeStatus[] = [];
  let bullCount = 0;

  for (const s of SCALES) {
    let isBull = false;

    if (s.sec <= 300) {
      if (Math.abs(s.sec - barSec) < barSec * 0.25) {
        isBull = chartTwinDir === 1;
      } else {
        const baseBars =
          m5B && m5B.length >= 5
            ? m5B
            : candles && barSec <= 300
              ? candles
              : null;
        if (baseBars) {
          isBull = getTwinTrendDir(baseBars) === 1;
        } else {
          isBull = candles[n - 1]!.close >= candles[0]!.close;
        }
      }
    } else if (s.sec <= 1800) {
      const baseBars =
        m5B && m5B.length >= 10
          ? m5B
          : candles && barSec <= 1800 && barSec >= 300
            ? candles
            : null;
      if (baseBars) {
        const agg = aggregateBars(baseBars, s.sec);
        isBull =
          agg.length >= 5
            ? getTwinTrendDir(agg) === 1
            : h1B && h1B.length >= 5
              ? getTwinTrendDir(h1B) === 1
              : getTwinTrendDir(baseBars) === 1;
      } else if (h1B && h1B.length >= 5) {
        isBull = getTwinTrendDir(h1B) === 1;
      } else {
        isBull = candles[n - 1]!.close >= candles[0]!.close;
      }
    } else if (s.sec === 3600) {
      const baseBars =
        h1B && h1B.length >= 5
          ? h1B
          : candles && barSec === 3600
            ? candles
            : null;
      if (baseBars) {
        isBull = getTwinTrendDir(baseBars) === 1;
      } else if (candles && barSec < 3600) {
        const aggH1 = aggregateBars(candles, 3600);
        isBull =
          aggH1.length >= 5
            ? getTwinTrendDir(aggH1) === 1
            : candles[n - 1]!.close >= candles[0]!.close;
      } else {
        isBull = candles[n - 1]!.close >= candles[0]!.close;
      }
    } else if (s.sec === 7200) {
      if (barSec === 7200) {
        isBull = chartTwinDir === 1;
      } else if (h1B && h1B.length >= 10) {
        const agg2h = aggregateBars(h1B, 7200);
        isBull =
          agg2h.length >= 5
            ? getTwinTrendDir(agg2h) === 1
            : getTwinTrendDir(h1B) === 1;
      } else if (h4B && h4B.length >= 5) {
        isBull = getTwinTrendDir(h4B) === 1;
      } else {
        isBull = candles[n - 1]!.close >= candles[0]!.close;
      }
    } else if (s.sec === 14400) {
      if (barSec === 14400) {
        isBull = chartTwinDir === 1;
      } else if (h4B && h4B.length >= 5) {
        isBull = getTwinTrendDir(h4B) === 1;
      } else if (h1B && h1B.length >= 20) {
        const aggH4 = aggregateBars(h1B, 14400);
        isBull =
          aggH4.length >= 5
            ? getTwinTrendDir(aggH4) === 1
            : candles[n - 1]!.close >= candles[0]!.close;
      } else {
        isBull = candles[n - 1]!.close >= candles[0]!.close;
      }
    } else if (s.sec === 28800) {
      if (barSec === 28800) {
        isBull = chartTwinDir === 1;
      } else if (h4B && h4B.length >= 10) {
        const agg8h = aggregateBars(h4B, 28800);
        isBull =
          agg8h.length >= 5
            ? getTwinTrendDir(agg8h) === 1
            : getTwinTrendDir(h4B) === 1;
      } else if (d1B && d1B.length >= 5) {
        isBull = getTwinTrendDir(d1B) === 1;
      } else {
        isBull = candles[n - 1]!.close >= candles[0]!.close;
      }
    } else if (s.sec === 86400) {
      if (barSec >= 86400) {
        isBull = chartTwinDir === 1;
      } else if (d1B && d1B.length >= 5) {
        isBull = getTwinTrendDir(d1B) === 1;
      } else {
        isBull = candles[n - 1]!.close >= candles[0]!.close;
      }
    }

    if (isBull) bullCount += 1;
    timeframes.push({
      tf: s.tf,
      name: s.name,
      isBull,
    });
  }

  const scorePct = bullCount * 10;
  let ratingText = "";
  let ratingColor = "";
  let ratingBg = "";

  if (bullCount >= 8) {
    ratingText = `SIÊU TĂNG (${scorePct}%)`;
    ratingBg = "#133816";
    ratingColor = "#00E676";
  } else if (bullCount >= 6) {
    ratingText = `TĂNG (${scorePct}%)`;
    ratingBg = "#065F46";
    ratingColor = "#34D399";
  } else if (bullCount <= 2) {
    ratingText = `SIÊU GIẢM (${100 - scorePct}%)`;
    ratingBg = "#4A0E0E";
    ratingColor = "#FF5252";
  } else if (bullCount <= 4) {
    ratingText = `GIẢM (${100 - scorePct}%)`;
    ratingBg = "#7F1D1D";
    ratingColor = "#F87171";
  } else {
    ratingText = "PHÂN KỲ / SIDEWAY";
    ratingBg = "#162E35";
    ratingColor = "#00E5FF";
  }

  const HTF_NAMES: Record<string, true> = {
    "1H": true,
    "2H": true,
    "4H": true,
    "8H": true,
    "1D": true,
  };
  let htfBullCount = 0;
  for (const t of timeframes) {
    if (HTF_NAMES[t.name] && t.isBull) htfBullCount++;
  }
  const htfBias: "bull" | "bear" | "neutral" =
    htfBullCount >= 3 ? "bull" : htfBullCount <= 2 ? "bear" : "neutral";
  const currentBadge = timeframes.find((t) => {
    const scaleSec =
      TF_SECONDS[t.name.toLowerCase()] ?? TF_SECONDS[t.tf.toLowerCase()];
    return scaleSec && Math.abs(scaleSec - barSec) < barSec * 0.25;
  });

  let hasConflict = false;
  let conflictMessage: string | undefined = undefined;
  let suggestedTf: string | undefined = undefined;

  if (currentBadge && htfBias !== "neutral") {
    if (htfBias === "bear" && currentBadge.isBull) {
      hasConflict = true;
      conflictMessage = `Khung ${currentBadge.name} (Tăng) lệch pha HTF (Giảm)`;
      suggestedTf = "4H";
    } else if (htfBias === "bull" && !currentBadge.isBull) {
      hasConflict = true;
      conflictMessage = `Khung ${currentBadge.name} (Giảm) lệch pha HTF (Tăng)`;
      suggestedTf = "4H";
    }
  }

  const isHighConfluence = (scorePct >= 75 || scorePct <= 25) && !hasConflict;
  const decimals = options?.decimals ?? 2;
  return {
    bullCount,
    totalCount: 10,
    scorePct,
    ratingText,
    ratingColor,
    ratingBg,
    isHighConfluence,
    timeframes,
    ema89Trend: {
      emaValue: Number(lastEma89.toFixed(decimals)),
      lastPrice: Number(lastClose.toFixed(decimals)),
      isAbove: isAboveEma89,
      diffPct: ema89DiffPct,
    },
    hasConflict,
    conflictMessage,
    htfBias,
    suggestedTf,
  };
}
