"use client";

import { useMemo, useCallback, memo, useId } from "react";
import { motion } from "motion/react";
import {
  BarChart,
  LineChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
} from "recharts";

import {
  cn,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  ChartLegend,
  ChartLegendContent,
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  type ChartConfig,
} from "./_adapter";
import type { ChartProps } from "./schema";

const DEFAULT_COLORS = [
  "var(--chart-1)",
  "var(--chart-2)",
  "var(--chart-3)",
  "var(--chart-4)",
  "var(--chart-5)",
];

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
  const rawId = useId();
  const clipId = `tool-chart-wipe-${(id || rawId).replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const palette = colors?.length ? colors : DEFAULT_COLORS;

  const seriesColors = useMemo(
    () =>
      series.map(
        (seriesItem, index) =>
          seriesItem.color ?? palette[index % palette.length],
      ),
    [series, palette],
  );

  const chartConfig: ChartConfig = useMemo(
    () =>
      Object.fromEntries(
        series.map((seriesItem, index) => [
          seriesItem.key,
          {
            label: seriesItem.label,
            color: seriesColors[index],
          },
        ]),
      ),
    [series, seriesColors],
  );

  const handleDataPointClick = useCallback(
    (
      seriesKey: string,
      seriesLabel: string,
      payload: Record<string, unknown>,
      index: number,
    ) => {
      onDataPointClick?.({
        seriesKey,
        seriesLabel,
        xValue: payload[xKey],
        yValue: payload[seriesKey],
        index,
        payload,
      });
    },
    [onDataPointClick, xKey],
  );

  const ChartComponent = type === "bar" ? BarChart : LineChart;

  /** Auto domain for numeric series — prevents flat charts (e.g. XAUUSD ~4000 with Y from 0). */
  const yDomain = useMemo((): [number, number] | ["auto", "auto"] => {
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
    if (!Number.isFinite(min) || !Number.isFinite(max)) return ["auto", "auto"];
    if (min === max) {
      const pad = Math.abs(min) * 0.01 || 1;
      return [min - pad, max + pad];
    }
    // If range is small relative to absolute level, pad 8%; never force 0 baseline for prices
    const pad = (max - min) * 0.1;
    return [min - pad, max + pad];
  }, [data, series]);

  const sparseDots = data.length > 40;

  const chartContent = (
    <ChartContainer
      config={chartConfig}
      className="min-h-[200px] w-full"
      data-tool-ui-id={id}
    >
      <ChartComponent data={data} accessibilityLayer>
        {type === "line" && (
          <defs>
            <clipPath id={clipId} clipPathUnits="objectBoundingBox">
              <motion.rect
                x="0"
                y="0"
                height="1"
                initial={{ width: 0 }}
                animate={{ width: 1 }}
                transition={{ duration: 1.0, ease: [0, 0.7, 0.5, 1] }}
              />
            </clipPath>
          </defs>
        )}
        {showGrid && <CartesianGrid vertical={false} />}
        <XAxis
          dataKey={xKey}
          tickLine={false}
          tickMargin={10}
          axisLine={false}
          minTickGap={28}
        />
        <YAxis
          domain={yDomain}
          tickLine={false}
          axisLine={false}
          tickMargin={10}
          width={56}
          tickFormatter={(v: number) =>
            Math.abs(v) >= 1000 ? String(Math.round(v)) : String(v)
          }
        />
        <ChartTooltip content={<ChartTooltipContent />} />
        {showLegend && <ChartLegend content={<ChartLegendContent />} />}

        {type === "bar" &&
          series.map((s, i) => (
            <Bar
              key={s.key}
              dataKey={s.key}
              fill={seriesColors[i]}
              radius={4}
              isAnimationActive={true}
              animationDuration={800}
              animationEasing="ease-out"
              animationBegin={i * 80}
              onClick={(data, index) =>
                handleDataPointClick(s.key, s.label, data.payload, index)
              }
              cursor={onDataPointClick ? "pointer" : undefined}
            />
          ))}

        {type === "line" &&
          series.map((s, i) => (
            <Line
              key={s.key}
              dataKey={s.key}
              type="monotone"
              stroke={seriesColors[i]}
              strokeWidth={2}
              isAnimationActive={false}
              style={{ clipPath: `url(#${clipId})` }}
              dot={sparseDots ? false : { r: 3, cursor: onDataPointClick ? "pointer" : undefined }}
              activeDot={{
                r: 5,
                cursor: onDataPointClick ? "pointer" : undefined,
                // Recharts v3: onClick receives (dotProps, event) — payload/index
                // are attached to the dot props at runtime
                onClick: ((
                  dotData: { payload: Record<string, unknown>; index: number },
                  _event: unknown,
                ) => {
                  handleDataPointClick(
                    s.key,
                    s.label,
                    dotData.payload,
                    dotData.index,
                  );
                }) as unknown as (props: unknown, event: unknown) => void,
              }}
            />
          ))}
      </ChartComponent>
    </ChartContainer>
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
