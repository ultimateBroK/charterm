import type { SerializableChart } from "@/components/tool-ui/chart/schema";

import type { ForexSeriesResult } from "./dukascopy";
import { formatBarLabel } from "./dukascopy";
import { FOREX_PAIRS } from "./instruments";

const EMERALD_PALETTE = [
  "#34d399",
  "#6ee7b7",
  "#10b981",
  "#a7f3d0",
  "#059669",
];

export function seriesToCloseChart(
  series: ForexSeriesResult,
  options?: { id?: string },
): SerializableChart {
  const data = series.bars.map((b) => ({
    t: formatBarLabel(b.timestamp, series.timeframe),
    close: b.close,
    high: b.high,
    low: b.low,
  }));

  return {
    id: options?.id ?? `chart-${series.symbol}-${series.timeframe}-${Date.now()}`,
    role: "information",
    type: "line",
    title: `${series.symbol} · ${series.label}`,
    description: `${series.timeframe.toUpperCase()} close · ${series.from.slice(0, 10)} → ${series.to.slice(0, 10)} · via Dukascopy`,
    data,
    xKey: "t",
    series: [
      { key: "close", label: "Close", color: EMERALD_PALETTE[0] },
    ],
    colors: EMERALD_PALETTE,
    showLegend: true,
    showGrid: true,
  };
}

export function seriesToOhlcRangeChart(
  series: ForexSeriesResult,
  options?: { id?: string },
): SerializableChart {
  // Represent high/low as two lines for tool-ui line chart (no native candle type)
  const data = series.bars.map((b) => ({
    t: formatBarLabel(b.timestamp, series.timeframe),
    high: b.high,
    low: b.low,
    close: b.close,
  }));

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
  };
}

/** Normalize each series to 100 at first bar for multi-pair comparison. */
export function multiSeriesNormalizedChart(
  seriesList: ForexSeriesResult[],
  options?: { id?: string },
): SerializableChart | { error: string } {
  if (seriesList.length === 0) {
    return { error: "Cần ít nhất 1 series để vẽ chart." };
  }

  // Align by index after resampling to the shortest length
  const minLen = Math.min(...seriesList.map((s) => s.bars.length));
  if (minLen < 2) {
    return { error: "Không đủ điểm dữ liệu để so sánh." };
  }

  const trimmed = seriesList.map((s) => ({
    ...s,
    bars: s.bars.slice(-minLen),
  }));

  const base = trimmed[0]!;
  const data = base.bars.map((b, i) => {
    const row: Record<string, string | number> = {
      t: formatBarLabel(b.timestamp, base.timeframe),
    };
    for (const s of trimmed) {
      const bar = s.bars[i]!;
      const first = s.bars[0]!.close;
      row[s.symbol] =
        first === 0 ? 100 : Number(((bar.close / first) * 100).toFixed(3));
    }
    return row;
  });

  return {
    id: options?.id ?? `chart-compare-${Date.now()}`,
    role: "information",
    type: "line",
    title: `So sánh ${trimmed.map((s) => s.symbol).join(" · ")}`,
    description: "Chuẩn hoá 100 tại điểm đầu · Dukascopy",
    data,
    xKey: "t",
    series: trimmed.map((s, i) => ({
      key: s.symbol,
      label: `${s.symbol} (${FOREX_PAIRS[s.symbol].label})`,
      color: EMERALD_PALETTE[i % EMERALD_PALETTE.length],
    })),
    colors: EMERALD_PALETTE,
    showLegend: true,
    showGrid: true,
  };
}
