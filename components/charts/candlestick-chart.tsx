"use client";

import { memo, useCallback, useMemo, useState } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/panelui/card";
import {
  CandlestickChart as PanelCandlestickChart,
  type CandlestickChartDatum,
} from "@/components/panelui/candlestick-chart";
import { formatCompactAxisLabel } from "@/components/panelui/candlestick-chart/candles";
import { RollingNumber } from "@/components/panelui/rolling-number";
import { type CandleDatum } from "@/lib/forex/candle";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export type { CandleDatum };

export type ChartLevel = {
  price: number;
  label?: string;
  color?: string;
  /** dashed default for reference lines */
  dashed?: boolean;
  /** line width in pixels */
  strokeWidth?: number;
  /** show label on right edge */
  showLabel?: boolean;
};

export type ChartBand = {
  top: number;
  bottom: number;
  color?: string;
  opacity?: number;
  label?: string;
};

export type ChartMarker = {
  index: number;
  label?: string;
  color?: string;
  dashed?: boolean;
};

export type CandlestickChartProps = {
  id: string;
  title?: string;
  description?: string;
  data: CandleDatum[];
  className?: string;
  upColor?: string;
  downColor?: string;
  height?: number;
  /**
   * `card`: standalone chrome (chat tools).
   * `bare`: plot only, for embedding inside DeskCard (no double borders).
   */
  variant?: "card" | "bare";
  /** Horizontal reference lines (pivot, S/R, liquidity…) */
  levels?: ChartLevel[];
  /** Filled price zones (FVG, order blocks, dealing range) */
  bands?: ChartBand[];
  /** Vertical reaction markers placed on specific bars */
  markers?: ChartMarker[];
  /** Override Y-axis domain for zoomed/focused scaling */
  yDomain?: [number, number];
  /** Override decimal precision for price readout and axis ticks */
  decimals?: number;
  /** Expand Y domain to include level/band extremes */
  fitOverlays?: boolean;
  /** Show last OHLC read-out and direction legend */
  showLegend?: boolean;
  /** `minimal` hides duplicate headline price/% and Up/Down dots inside embedded tool cards */
  headerMode?: "full" | "minimal";
  /** Max bars to plot visually on screen for clear candle body width (default 90) */
  maxDisplayBars?: number;
  /** Optional callback fired when the hovered/active candle index changes (-1 when cleared) */
  onActiveIndexChange?: (index: number) => void;
  /** Placement of the price axis (`right` matches trading terminals and clears left X ticks) */
  yAxisSide?: "left" | "right";
  /** Approximate number of price-axis ticks (default 4) */
  yAxisTicks?: number;
};

function tickDecimals(v: number, explicitDecimals?: number) {
  if (typeof explicitDecimals === "number" && Number.isFinite(explicitDecimals)) {
    return explicitDecimals;
  }
  if (Math.abs(v) >= 1000) return Math.abs(v - Math.round(v)) > 1e-6 ? 2 : 0;
  if (Math.abs(v) >= 100) return 2;
  return 4;
}

function formatTick(v: number, explicitDecimals?: number) {
  return v.toFixed(tickDecimals(v, explicitDecimals));
}

/**
 * Sleek PanelUI CandlestickChart wrapper with OHLC RollingNumber readout,
 * reference levels, and zone bands.
 */
export const CandlestickChart = memo(function CandlestickChart({
  id,
  title,
  description,
  data,
  className,
  upColor,
  downColor,
  height = 280,
  variant = "card",
  levels,
  bands,
  markers,
  yDomain,
  decimals,
  fitOverlays = true,
  showLegend = true,
  headerMode = "full",
  maxDisplayBars = 90,
  onActiveIndexChange,
  yAxisSide = "left",
  yAxisTicks = 4,
}: CandlestickChartProps) {
  const { t } = useI18n();
  const [activeIndex, setActiveIndex] = useState(-1);

  const displayData = useMemo<CandlestickChartDatum[]>(() => {
    const sliced = data.length <= maxDisplayBars ? data : data.slice(data.length - maxDisplayBars);
    return sliced.map((d) => ({
      t: d.t,
      open: d.open,
      high: d.high,
      low: d.low,
      close: d.close,
    }));
  }, [data, maxDisplayBars]);

  const handleActiveIndexChange = useCallback(
    (index: number) => {
      setActiveIndex(index);
      onActiveIndexChange?.(index);
    },
    [onActiveIndexChange],
  );

  const lastBar = displayData.length > 0 ? displayData[displayData.length - 1] : null;
  const activeBar =
    activeIndex >= 0 && activeIndex < displayData.length ? displayData[activeIndex]! : lastBar;

  const activeClose = typeof activeBar?.close === "number" ? activeBar.close : null;
  const activeOpen = typeof activeBar?.open === "number" ? activeBar.open : null;
  const activeHigh = typeof activeBar?.high === "number" ? activeBar.high : null;
  const activeLow = typeof activeBar?.low === "number" ? activeBar.low : null;
  const activeChange = activeClose !== null && activeOpen !== null ? activeClose - activeOpen : 0;
  const activePct =
    activeOpen !== null && activeOpen !== 0 ? (activeChange / activeOpen) * 100 : 0;

  const formatPrice = useCallback((value: number) => formatTick(value, decimals), [decimals]);
  const formatTooltipPrice = useCallback((value: number) => formatTick(value, decimals), [decimals]);
  const formatTooltipX = useCallback((datum: CandlestickChartDatum) => String(datum.t ?? ""), []);
  const allXLabels = useMemo(() => displayData.map((d) => String(d.t ?? "")), [displayData]);
  const formatXAxis = useCallback(
    (datum: CandlestickChartDatum) => formatCompactAxisLabel(String(datum.t ?? ""), allXLabels),
    [allXLabels],
  );

  const plot = (
    <PanelCandlestickChart
      data={displayData}
      xDataKey="t"
      height={height}
      yDomain={yDomain}
      fitOverlays={fitOverlays}
      onActiveIndexChange={handleActiveIndexChange}
      label={title ?? "Candlestick chart"}
    >
      {showLegend && headerMode === "minimal" ? (
        <div className="mb-1 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 font-mono text-micro text-muted-foreground tabular-nums">
          <span>{activeBar ? String(activeBar.t ?? "") : ""}</span>
          {activeOpen !== null && activeHigh !== null && activeLow !== null && activeClose !== null ? (
            <span className="inline-flex flex-wrap items-baseline gap-x-2">
              <span>O {formatTick(activeOpen, decimals)}</span>
              <span>H {formatTick(activeHigh, decimals)}</span>
              <span>L {formatTick(activeLow, decimals)}</span>
              <span className={cn("font-semibold", activeChange >= 0 ? "text-bull" : "text-bear")}>
                C {formatTick(activeClose, decimals)}
              </span>
            </span>
          ) : null}
        </div>
      ) : showLegend ? (
        <PanelCandlestickChart.Header
          className="pb-2"
          title={activeBar ? String(activeBar.t ?? "") : undefined}
          value={
            activeClose !== null ? (
              <span className="inline-flex items-baseline gap-2 font-mono text-base font-bold tabular-nums">
                <RollingNumber
                  value={activeClose}
                  format={{
                    minimumFractionDigits: tickDecimals(activeClose, decimals),
                    maximumFractionDigits: tickDecimals(activeClose, decimals),
                    useGrouping: false,
                  }}
                  duration={180}
                />
                <span
                  className={cn(
                    "text-xs font-medium",
                    activeChange >= 0 ? "text-bull" : "text-bear",
                  )}
                >
                  {activeChange >= 0 ? "+" : ""}
                  {activePct.toFixed(2)}%
                </span>
              </span>
            ) : undefined
          }
          caption={
            activeOpen !== null && activeHigh !== null && activeLow !== null && activeClose !== null ? (
              <span className="inline-flex flex-wrap items-baseline gap-x-2 font-mono text-micro tabular-nums">
                <span>O {formatTick(activeOpen, decimals)}</span>
                <span>H {formatTick(activeHigh, decimals)}</span>
                <span>L {formatTick(activeLow, decimals)}</span>
                <span>C {formatTick(activeClose, decimals)}</span>
              </span>
            ) : undefined
          }
          legend
          risingLabel={t.chart.up}
          fallingLabel={t.chart.down}
        />
      ) : null}

      <PanelCandlestickChart.Grid rows={4} opacity={0.55} />

      {(bands ?? []).map((band, index) => (
        <PanelCandlestickChart.Band
          key={`band-${index}-${band.top}-${band.bottom}`}
          top={band.top}
          bottom={band.bottom}
          color={band.color ?? "info"}
          opacity={band.opacity ?? 0.12}
          label={band.label}
        />
      ))}

      <PanelCandlestickChart.Candles
        risingColor={upColor ?? "success"}
        fallingColor={downColor ?? "destructive"}
      />

      {(levels ?? []).map((lvl, index) => (
        <PanelCandlestickChart.ReferenceLine
          key={`lvl-${index}-${lvl.price}`}
          y={lvl.price}
          color={lvl.color ?? "var(--muted-foreground)"}
          dashArray={lvl.dashed === false ? undefined : "4 3"}
          strokeWidth={lvl.strokeWidth}
          label={lvl.showLabel === false ? undefined : (lvl.label ?? formatTick(lvl.price, decimals))}
        />
      ))}

      {(markers ?? []).map((m, index) => (
        <PanelCandlestickChart.Marker
          key={`marker-${index}-${m.index}`}
          index={m.index}
          color={m.color ?? "warning"}
          dashArray={m.dashed === false ? undefined : "3 3"}
          label={m.label}
        />
      ))}

      <PanelCandlestickChart.XAxis format={formatXAxis} />
      <PanelCandlestickChart.YAxis ticks={yAxisTicks} format={formatPrice} side={yAxisSide} />
      <PanelCandlestickChart.Tooltip
        formatValue={formatTooltipPrice}
        formatX={formatTooltipX}
        showChange
      />
    </PanelCandlestickChart>
  );

  if (variant === "bare") {
    return (
      <div
        className={cn("w-full", className)}
        data-tool-ui-id={id}
        data-slot="candlestick-chart"
      >
        {plot}
      </div>
    );
  }

  return (
    <Card
      className={cn("w-full min-w-0", className)}
      data-tool-ui-id={id}
      data-slot="candlestick-chart"
    >
      {(title || description) && (
        <CardHeader className="pb-2">
          {title ? <CardTitle className="text-pretty text-base">{title}</CardTitle> : null}
          {description ? (
            <CardDescription className="text-pretty">{description}</CardDescription>
          ) : null}
        </CardHeader>
      )}
      <CardContent className="pt-0">{plot}</CardContent>
    </Card>
  );
});
