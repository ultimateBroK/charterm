import type { SerializableChart } from "@/components/tool-ui/chart/schema";

import { barsToCandleData, type CandleDatum } from "./candle";
import type { ForexSeriesResult } from "./dukascopy";
import { formatBarLabel } from "./dukascopy";
import { FOREX_PAIRS } from "./instruments";

const EMERALD_PALETTE = [
  "#34d399",
  "#6ee7b7",
  "#10b981",
  "#a7f3d0",
  "#059669",
  "#2dd4bf",
  "#5eead4",
];

/** Auto Y domain for line charts — avoid flattening around 0 */
export function computeLineDomain(
  data: Array<Record<string, unknown>>,
  keys: string[],
  paddingRatio = 0.08,
): [number, number] | ["auto", "auto"] {
  let min = Infinity;
  let max = -Infinity;
  for (const row of data) {
    for (const k of keys) {
      const v = row[k];
      if (typeof v === "number" && Number.isFinite(v)) {
        if (v < min) min = v;
        if (v > max) max = v;
      }
    }
  }
  if (!Number.isFinite(min) || !Number.isFinite(max)) return ["auto", "auto"];
  if (min === max) {
    const pad = Math.abs(min) * 0.01 || 1;
    return [min - pad, max + pad];
  }
  const pad = (max - min) * paddingRatio;
  return [min - pad, max + pad];
}

export type CandleChartPayload = {
  kind: "candle";
  id: string;
  title: string;
  description: string;
  data: CandleDatum[];
};

export function seriesToCandleChart(
  series: ForexSeriesResult,
  options?: { id?: string },
): CandleChartPayload {
  const data = barsToCandleData(series.bars, (ts) =>
    formatBarLabel(ts, series.timeframe),
  );
  return {
    kind: "candle",
    id:
      options?.id ??
      `candle-${series.symbol}-${series.timeframe}-${Date.now()}`,
    title: `${series.symbol} · ${series.label}`,
    description: `${series.timeframe.toUpperCase()} candles · ${series.from.slice(0, 10)} → ${series.to.slice(0, 10)} · Dukascopy${series.cached ? " · cached" : ""}`,
    data,
  };
}

export function seriesToCloseChart(
  series: ForexSeriesResult,
  options?: { id?: string },
): SerializableChart & { yDomain?: [number, number] } {
  const data = series.bars.map((b) => ({
    t: formatBarLabel(b.timestamp, series.timeframe),
    close: b.close,
  }));
  const yDomain = computeLineDomain(data, ["close"]);

  return {
    id: options?.id ?? `chart-${series.symbol}-${series.timeframe}-${Date.now()}`,
    role: "information",
    type: "line",
    title: `${series.symbol} · ${series.label}`,
    description: `${series.timeframe.toUpperCase()} close · ${series.from.slice(0, 10)} → ${series.to.slice(0, 10)} · Dukascopy${series.cached ? " · cached" : ""}`,
    data,
    xKey: "t",
    series: [{ key: "close", label: "Close", color: EMERALD_PALETTE[0] }],
    colors: EMERALD_PALETTE,
    showLegend: true,
    showGrid: true,
    ...(Array.isArray(yDomain) && typeof yDomain[0] === "number"
      ? { yDomain: yDomain as [number, number] }
      : {}),
  };
}

export function seriesToOhlcRangeChart(
  series: ForexSeriesResult,
  options?: { id?: string },
): SerializableChart & { yDomain?: [number, number] } {
  const data = series.bars.map((b) => ({
    t: formatBarLabel(b.timestamp, series.timeframe),
    high: b.high,
    low: b.low,
    close: b.close,
  }));
  const yDomain = computeLineDomain(data, ["high", "low", "close"]);

  return {
    id:
      options?.id ??
      `chart-range-${series.symbol}-${series.timeframe}-${Date.now()}`,
    role: "information",
    type: "line",
    title: `${series.symbol} high / low / close`,
    description: `${series.timeframe.toUpperCase()} range · Dukascopy`,
    data,
    xKey: "t",
    series: [
      { key: "high", label: "High", color: EMERALD_PALETTE[2] },
      { key: "close", label: "Close", color: EMERALD_PALETTE[0] },
      { key: "low", label: "Low", color: EMERALD_PALETTE[3] },
    ],
    colors: EMERALD_PALETTE,
    showLegend: true,
    showGrid: true,
    ...(Array.isArray(yDomain) && typeof yDomain[0] === "number"
      ? { yDomain: yDomain as [number, number] }
      : {}),
  };
}

/**
 * Align multiple series by shared timestamps, then normalize each to base 100
 * at the first common bar (not by index slice — avoids holiday/gap skew).
 */
export function multiSeriesNormalizedChart(
  seriesList: ForexSeriesResult[],
  options?: { id?: string },
): SerializableChart | { error: string } {
  if (seriesList.length === 0) {
    return { error: "Cần ít nhất 1 series để vẽ chart." };
  }

  const maps = seriesList.map((s) => {
    const m = new Map<number, number>();
    for (const b of s.bars) m.set(b.timestamp, b.close);
    return m;
  });

  const base = seriesList[0]!;
  const commonTs: number[] = [];
  for (const b of base.bars) {
    const ts = b.timestamp;
    if (maps.every((m) => m.has(ts))) commonTs.push(ts);
  }

  if (commonTs.length < 2) {
    return {
      error:
        "Không đủ nến timestamp chung để so sánh (các series lệch lịch/gap).",
    };
  }

  // First close per symbol on common timeline (for base-100)
  const firstClose = seriesList.map((s, i) => maps[i]!.get(commonTs[0]!)!);

  const data = commonTs.map((ts) => {
    const row: Record<string, string | number> = {
      t: formatBarLabel(ts, base.timeframe),
    };
    for (let i = 0; i < seriesList.length; i++) {
      const s = seriesList[i]!;
      const close = maps[i]!.get(ts)!;
      const first = firstClose[i]!;
      row[s.symbol] =
        first === 0 ? 100 : Number(((close / first) * 100).toFixed(3));
    }
    return row;
  });

  return {
    id: options?.id ?? `chart-compare-${Date.now()}`,
    role: "information",
    type: "line",
    title: `So sánh ${seriesList.map((s) => s.symbol).join(" · ")}`,
    description: `Chuẩn hoá 100 tại điểm đầu · ${commonTs.length} bars timestamp-aligned · Dukascopy`,
    data,
    xKey: "t",
    series: seriesList.map((s, i) => ({
      key: s.symbol,
      label: `${s.symbol} (${FOREX_PAIRS[s.symbol as keyof typeof FOREX_PAIRS]?.label ?? s.symbol})`,
      color: EMERALD_PALETTE[i % EMERALD_PALETTE.length],
    })),
    colors: EMERALD_PALETTE,
    showLegend: true,
    showGrid: true,
  };
}
