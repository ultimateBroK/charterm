"use client";

import { useMemo, useCallback, memo } from "react";
import {
  cn,
  BarChart,
  LineChart,
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  type BarChartColor,
  type BarChartDatum,
  type LineChartDatum,
} from "./_adapter";
import type { ChartProps } from "./schema";

const ROLE_PALETTE: readonly BarChartColor[] = [
  "chart-1",
  "chart-2",
  "chart-3",
  "chart-4",
  "chart-5",
];

function resolveBarColor(rawColor: string | undefined, index: number): BarChartColor {
  if (!rawColor) return ROLE_PALETTE[index % ROLE_PALETTE.length]!;
  const matched = ROLE_PALETTE.find(
    (role) => rawColor === role || rawColor.includes(`--${role}`),
  );
  if (matched) return matched;
  if (
    rawColor === "primary" ||
    rawColor === "info" ||
    rawColor === "success" ||
    rawColor === "warning" ||
    rawColor === "destructive"
  ) {
    return rawColor;
  }
  return ROLE_PALETTE[index % ROLE_PALETTE.length]!;
}

export const Chart = memo(function Chart({
  id,
  type,
  title,
  description,
  data,
  xKey,
  series,
  colors,
  showLegend = false,
  showGrid = true,
  className,
  onDataPointClick,
}: ChartProps) {
  const palette = colors?.length ? colors : ROLE_PALETTE;

  const seriesColors = useMemo(
    () =>
      series.map(
        (seriesItem, index) =>
          seriesItem.color ?? palette[index % palette.length]!,
      ),
    [series, palette],
  );

  const seriesLabels = useMemo(
    () => Object.fromEntries(series.map((s) => [s.key, s.label])),
    [series],
  );

  const chartData = useMemo(() => {
    return data.map((row) => {
      const normalized: Record<string, string | number | null | undefined> = {};
      const xVal = row[xKey];
      normalized[xKey] =
        typeof xVal === "string" || typeof xVal === "number" ? xVal : String(xVal ?? "");
      for (const s of series) {
        const yVal = row[s.key];
        normalized[s.key] =
          typeof yVal === "number" && Number.isFinite(yVal) ? yVal : null;
      }
      return normalized;
    });
  }, [data, xKey, series]);

  /** Auto domain for numeric series — prevents flat charts (e.g. XAUUSD ~4000 with Y from 0). */
  const yDomain = useMemo((): [number, number] | undefined => {
    let min = Infinity;
    let max = -Infinity;
    for (const row of data) {
      for (const s of series) {
        const v = row[s.key];
        if (typeof v === "number" && Number.isFinite(v)) {
          if (v < min) min = v;
          if (v > max) max = v;
        }
      }
    }
    if (!Number.isFinite(min) || !Number.isFinite(max)) return undefined;
    if (min === max) {
      const pad = Math.abs(min) * 0.01 || 1;
      return [min - pad, max + pad];
    }
    const pad = (max - min) * 0.1;
    return [min - pad, max + pad];
  }, [data, series]);

  const handleActiveChange = useCallback(
    (index: number) => {
      if (!onDataPointClick || index < 0) return;
      const row = data[index];
      const firstSeries = series[0];
      if (!row || !firstSeries) return;
      onDataPointClick({
        seriesKey: firstSeries.key,
        seriesLabel: firstSeries.label,
        xValue: row[xKey],
        yValue: row[firstSeries.key],
        index,
        payload: row,
      });
    },
    [data, onDataPointClick, series, xKey],
  );

  const formatY = useCallback(
    (v: number) => (Math.abs(v) >= 1000 ? String(Math.round(v)) : String(v)),
    [],
  );

  const chartContent =
    type === "bar" ? (
      <BarChart
        data={chartData as BarChartDatum[]}
        xDataKey={xKey}
        height={220}
        yDomain={yDomain}
        onActiveIndexChange={onDataPointClick ? handleActiveChange : undefined}
        className="w-full"
        label={title ?? "Bar chart"}
        data-tool-ui-id={id}
      >
        {showGrid && <BarChart.Grid />}
        <BarChart.XAxis />
        <BarChart.YAxis format={formatY} />
        {series.map((s, i) => (
          <BarChart.Bar
            key={s.key}
            dataKey={s.key}
            color={resolveBarColor(seriesColors[i], i)}
          />
        ))}
        <BarChart.Tooltip labels={seriesLabels} />
        {showLegend && <BarChart.Legend labels={seriesLabels} />}
      </BarChart>
    ) : (
      <LineChart
        data={chartData as LineChartDatum[]}
        xDataKey={xKey}
        height={220}
        yDomain={yDomain}
        onActiveIndexChange={onDataPointClick ? handleActiveChange : undefined}
        className="w-full"
        label={title ?? "Line chart"}
        data-tool-ui-id={id}
      >
        {showGrid && <LineChart.Grid />}
        <LineChart.XAxis />
        <LineChart.YAxis format={formatY} />
        {series.map((s, i) => (
          <LineChart.Line
            key={s.key}
            dataKey={s.key}
            color={seriesColors[i] ?? ROLE_PALETTE[i % ROLE_PALETTE.length]!}
          />
        ))}
        <LineChart.Tooltip labels={seriesLabels} />
        {showLegend && <LineChart.Legend labels={seriesLabels} />}
      </LineChart>
    );

  return (
    <Card
      className={cn("w-full min-w-80", className)}
      data-tool-ui-id={id}
      data-slot="chart"
    >
      {(title || description) && (
        <CardHeader>
          {title && <CardTitle className="text-pretty">{title}</CardTitle>}
          {description && (
            <CardDescription className="text-pretty">
              {description}
            </CardDescription>
          )}
        </CardHeader>
      )}
      <CardContent>{chartContent}</CardContent>
    </Card>
  );
});
