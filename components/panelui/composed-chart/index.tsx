'use client';

/**
 * ComposedChart — layered Area, Bar, Line, and reference overlays backed by
 * `@tanstack/charts` + `d3-shape` inside PanelUI.
 */
import {
  areaY,
  barY,
  d3Curve,
  defineChart,
  dot,
  lineY,
  rect,
  ruleX,
  ruleY,
  text,
  type ChartMark,
  type ChartPoint,
} from '@tanstack/charts';
import { crosshair } from '@tanstack/charts/crosshair';
import { motion } from '@tanstack/charts/motion';
import { Chart } from '@tanstack/charts/react/core';
import { scaleLinear } from '@tanstack/charts/scales/linear';
import { tooltip as chartTooltip, type ChartTooltipRow } from '@tanstack/charts/tooltip';
import { curveLinear, curveMonotoneX, curveStepAfter } from 'd3-shape';
import {
  createContext,
  memo,
  useCallback,
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { FROSTED_TS_CHART_TOOLTIP_VARS } from '@/components/panelui/frosted-surface';
import { cn } from '@/lib/utils';

const MemoChart = memo(Chart) as typeof Chart;

export type ComposedChartDatum = Record<string, string | number | boolean | null | undefined>;
export type ComposedChartCurve = 'monotone' | 'linear' | 'step';

export interface ComposedChartTooltipContext<T extends ComposedChartDatum = ComposedChartDatum> {
  datum: T;
  index: number;
}

export interface ComposedChartTooltipContent {
  title?: string;
  color?: string;
  rows: readonly ChartTooltipRow[];
}

export interface ComposedChartAreaProps {
  dataKey: string;
  label?: string;
  color?: string;
  stroke?: string;
  fill?: string;
  fillOpacity?: number;
  strokeWidth?: number;
  curve?: ComposedChartCurve;
  baseValue?: number;
  dashed?: boolean;
}

export interface ComposedChartBarProps {
  dataKey: string;
  label?: string;
  fill?: string;
  fillOpacity?: number;
  radius?: number;
  maxBarWidth?: number;
  stackId?: string;
}

export interface ComposedChartLineProps {
  dataKey: string;
  label?: string;
  stroke?: string;
  strokeWidth?: number;
  strokeDasharray?: string;
  curve?: ComposedChartCurve;
}

export interface ComposedChartReferenceAreaProps {
  x1?: string;
  x2?: string;
  y1?: number;
  y2?: number;
  fill?: string;
  fillOpacity?: number;
}

export interface ComposedChartReferenceLineProps {
  x?: string;
  y?: number;
  stroke?: string;
  strokeDasharray?: string;
  strokeWidth?: number;
  label?: string;
  labelColor?: string;
  labelPosition?: 'top' | 'insideTopLeft' | 'right';
}

export interface ComposedChartReferenceDotProps {
  x: string;
  y: number;
  r?: number;
  fill?: string;
  stroke?: string;
  strokeWidth?: number;
  label?: string;
  labelColor?: string;
  labelPosition?: 'top' | 'bottom';
  textAnchor?: 'start' | 'middle' | 'end';
}

export interface ComposedChartGridProps {
  opacity?: number;
  dashArray?: string;
}

export interface ComposedChartXAxisProps {
  dataKey?: string;
  tickFormatter?: (value: string) => string;
  hide?: boolean;
}

export interface ComposedChartYAxisProps {
  domain?: [number, number];
  ticks?: number[];
  tickFormatter?: (value: number) => string;
  hide?: boolean;
}

export interface ComposedChartTooltipProps {
  labels?: Record<string, string>;
  formatValue?: (value: number, seriesKey: string) => string;
  formatX?: (datum: ComposedChartDatum, index: number) => string;
  formatContent?: (ctx: ComposedChartTooltipContext) => ComposedChartTooltipContent | null;
  className?: string;
}

export interface ComposedChartLegendProps {
  className?: string;
}

export interface ComposedChartProps<T extends ComposedChartDatum = ComposedChartDatum> {
  data: T[];
  xDataKey: string;
  height?: number;
  className?: string;
  label?: string;
  margin?: { top?: number; right?: number; bottom?: number; left?: number };
  yDomain?: [number, number];
  yTicks?: number[];
  yTickFormatter?: (value: number) => string;
  xTickFormatter?: (value: string) => string;
  children?: ReactNode;
}

interface ComposedRow {
  index: number;
  x: number;
  x1: number;
  x2: number;
  y: number | null;
  y1: number;
  y2: number;
  series: string;
  label: string;
  value: number | null;
}

interface RegisteredEntry<P> {
  id: string;
  props: P;
}

interface Registry {
  grid: ComposedChartGridProps | null;
  xAxis: ComposedChartXAxisProps | null;
  yAxis: ComposedChartYAxisProps | null;
  tooltip: ComposedChartTooltipProps | null;
  areas: Array<RegisteredEntry<ComposedChartAreaProps>>;
  bars: Array<RegisteredEntry<ComposedChartBarProps>>;
  lines: Array<RegisteredEntry<ComposedChartLineProps>>;
  refAreas: Array<RegisteredEntry<ComposedChartReferenceAreaProps>>;
  refLines: Array<RegisteredEntry<ComposedChartReferenceLineProps>>;
  refDots: Array<RegisteredEntry<ComposedChartReferenceDotProps>>;
}

interface ComposedChartContextValue {
  setGrid: (props: ComposedChartGridProps | null) => void;
  setXAxis: (props: ComposedChartXAxisProps | null) => void;
  setYAxis: (props: ComposedChartYAxisProps | null) => void;
  setTooltip: (props: ComposedChartTooltipProps | null) => void;
  upsertArea: (id: string, props: ComposedChartAreaProps) => void;
  removeArea: (id: string) => void;
  upsertBar: (id: string, props: ComposedChartBarProps) => void;
  removeBar: (id: string) => void;
  upsertLine: (id: string, props: ComposedChartLineProps) => void;
  removeLine: (id: string) => void;
  upsertRefArea: (id: string, props: ComposedChartReferenceAreaProps) => void;
  removeRefArea: (id: string) => void;
  upsertRefLine: (id: string, props: ComposedChartReferenceLineProps) => void;
  removeRefLine: (id: string) => void;
  upsertRefDot: (id: string, props: ComposedChartReferenceDotProps) => void;
  removeRefDot: (id: string) => void;
}

const ComposedChartContext = createContext<ComposedChartContextValue | null>(null);

function useComposedChartContext(partName: string): ComposedChartContextValue {
  const ctx = useContext(ComposedChartContext);
  if (!ctx) {
    throw new Error(`${partName} must be rendered inside <ComposedChart>.`);
  }
  return ctx;
}

const THEME = {
  foreground: 'var(--foreground)',
  muted: 'var(--muted-foreground)',
  grid: 'var(--border)',
  background: 'transparent',
};

function curveFactory(curve: ComposedChartCurve | undefined) {
  switch (curve) {
    case 'linear':
      return curveLinear;
    case 'step':
      return curveStepAfter;
    default:
      return curveMonotoneX;
  }
}

function toFiniteNumber(raw: unknown): number | null {
  if (typeof raw === 'number' && Number.isFinite(raw)) return raw;
  return null;
}

function formatCompact(value: number): string {
  if (Math.abs(value) >= 1000) return `${(value / 1000).toFixed(1)}k`;
  if (Number.isInteger(value)) return String(value);
  return value.toFixed(2);
}

function upsertById<P>(
  list: Array<RegisteredEntry<P>>,
  id: string,
  props: P,
): Array<RegisteredEntry<P>> {
  const idx = list.findIndex((item) => item.id === id);
  if (idx >= 0) {
    const next = list.slice();
    next[idx] = { id, props };
    return next;
  }
  return [...list, { id, props }];
}

function removeById<P>(list: Array<RegisteredEntry<P>>, id: string): Array<RegisteredEntry<P>> {
  const idx = list.findIndex((item) => item.id === id);
  if (idx < 0) return list;
  return list.filter((item) => item.id !== id);
}

function computeAutoDomain(
  data: ComposedChartDatum[],
  registry: Registry,
): [number, number] {
  let min = 0;
  let max = 0;
  let hasAny = false;
  const keys = [
    ...registry.areas.map((a) => a.props.dataKey),
    ...registry.bars.map((b) => b.props.dataKey),
    ...registry.lines.map((l) => l.props.dataKey),
  ];
  for (const datum of data) {
    for (const key of keys) {
      const val = toFiniteNumber(datum[key]);
      if (val === null) continue;
      if (!hasAny) {
        min = Math.min(0, val);
        max = Math.max(0, val);
        hasAny = true;
      } else {
        if (val < min) min = val;
        if (val > max) max = val;
      }
    }
  }
  for (const refArea of registry.refAreas) {
    const y1 = toFiniteNumber(refArea.props.y1);
    const y2 = toFiniteNumber(refArea.props.y2);
    if (y1 !== null) {
      min = Math.min(min, y1);
      max = Math.max(max, y1);
    }
    if (y2 !== null) {
      min = Math.min(min, y2);
      max = Math.max(max, y2);
    }
  }
  for (const refLine of registry.refLines) {
    const y = toFiniteNumber(refLine.props.y);
    if (y !== null) {
      min = Math.min(min, y);
      max = Math.max(max, y);
    }
  }
  if (!hasAny || min === max) {
    return [min - 1, max + 1];
  }
  const pad = (max - min) * 0.08;
  return [min - (min < 0 ? pad : 0), max + (max > 0 ? pad : 0)];
}

function ComposedChartRoot<T extends ComposedChartDatum = ComposedChartDatum>({
  data,
  xDataKey,
  height = 300,
  className,
  label,
  margin,
  yDomain,
  yTicks,
  yTickFormatter,
  xTickFormatter,
  children,
}: ComposedChartProps<T>) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [width, setWidth] = useState(0);
  const [registry, setRegistry] = useState<Registry>({
    grid: null,
    xAxis: null,
    yAxis: null,
    tooltip: null,
    areas: [],
    bars: [],
    lines: [],
    refAreas: [],
    refLines: [],
    refDots: [],
  });

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const measure = () => {
      const next = Math.round(el.getBoundingClientRect().width);
      setWidth((prev) => (prev === next ? prev : next));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const tooltipRef = useRef<ComposedChartTooltipProps | null>(null);
  tooltipRef.current = registry.tooltip;

  const setGrid = useCallback((grid: ComposedChartGridProps | null) => {
    setRegistry((prev) => ({ ...prev, grid }));
  }, []);
  const setXAxis = useCallback((xAxis: ComposedChartXAxisProps | null) => {
    setRegistry((prev) => ({ ...prev, xAxis }));
  }, []);
  const setYAxis = useCallback((yAxis: ComposedChartYAxisProps | null) => {
    setRegistry((prev) => ({ ...prev, yAxis }));
  }, []);
  const setTooltip = useCallback((tooltip: ComposedChartTooltipProps | null) => {
    setRegistry((prev) => ({ ...prev, tooltip }));
  }, []);
  const upsertArea = useCallback((id: string, props: ComposedChartAreaProps) => {
    setRegistry((prev) => ({ ...prev, areas: upsertById(prev.areas, id, props) }));
  }, []);
  const removeArea = useCallback((id: string) => {
    setRegistry((prev) => ({ ...prev, areas: removeById(prev.areas, id) }));
  }, []);
  const upsertBar = useCallback((id: string, props: ComposedChartBarProps) => {
    setRegistry((prev) => ({ ...prev, bars: upsertById(prev.bars, id, props) }));
  }, []);
  const removeBar = useCallback((id: string) => {
    setRegistry((prev) => ({ ...prev, bars: removeById(prev.bars, id) }));
  }, []);
  const upsertLine = useCallback((id: string, props: ComposedChartLineProps) => {
    setRegistry((prev) => ({ ...prev, lines: upsertById(prev.lines, id, props) }));
  }, []);
  const removeLine = useCallback((id: string) => {
    setRegistry((prev) => ({ ...prev, lines: removeById(prev.lines, id) }));
  }, []);
  const upsertRefArea = useCallback((id: string, props: ComposedChartReferenceAreaProps) => {
    setRegistry((prev) => ({ ...prev, refAreas: upsertById(prev.refAreas, id, props) }));
  }, []);
  const removeRefArea = useCallback((id: string) => {
    setRegistry((prev) => ({ ...prev, refAreas: removeById(prev.refAreas, id) }));
  }, []);
  const upsertRefLine = useCallback((id: string, props: ComposedChartReferenceLineProps) => {
    setRegistry((prev) => ({ ...prev, refLines: upsertById(prev.refLines, id, props) }));
  }, []);
  const removeRefLine = useCallback((id: string) => {
    setRegistry((prev) => ({ ...prev, refLines: removeById(prev.refLines, id) }));
  }, []);
  const upsertRefDot = useCallback((id: string, props: ComposedChartReferenceDotProps) => {
    setRegistry((prev) => ({ ...prev, refDots: upsertById(prev.refDots, id, props) }));
  }, []);
  const removeRefDot = useCallback((id: string) => {
    setRegistry((prev) => ({ ...prev, refDots: removeById(prev.refDots, id) }));
  }, []);

  const contextValue = useMemo<ComposedChartContextValue>(
    () => ({
      setGrid,
      setXAxis,
      setYAxis,
      setTooltip,
      upsertArea,
      removeArea,
      upsertBar,
      removeBar,
      upsertLine,
      removeLine,
      upsertRefArea,
      removeRefArea,
      upsertRefLine,
      removeRefLine,
      upsertRefDot,
      removeRefDot,
    }),
    [
      setGrid,
      setXAxis,
      setYAxis,
      setTooltip,
      upsertArea,
      removeArea,
      upsertBar,
      removeBar,
      upsertLine,
      removeLine,
      upsertRefArea,
      removeRefArea,
      upsertRefLine,
      removeRefLine,
      upsertRefDot,
      removeRefDot,
    ],
  );

  const effectiveXKey = registry.xAxis?.dataKey ?? xDataKey;
  const effectiveXFormatter = registry.xAxis?.tickFormatter ?? xTickFormatter;
  const effectiveYDomain = yDomain ?? registry.yAxis?.domain;
  const effectiveYTicks = yTicks ?? registry.yAxis?.ticks;
  const effectiveYFormatter = yTickFormatter ?? registry.yAxis?.tickFormatter;

  const definition = useMemo(() => {
    if (data.length === 0) return null;

    const xLabels = data.map((datum) => String(datum[effectiveXKey] ?? ''));
    const xIndexByLabel = new Map<string, number>();
    xLabels.forEach((lbl, idx) => {
      if (!xIndexByLabel.has(lbl)) xIndexByLabel.set(lbl, idx);
    });

    const [yMin, yMax] = effectiveYDomain ?? computeAutoDomain(data, registry);
    const maxIndex = Math.max(data.length - 1, 1);
    const xDomain: [number, number] = [data.length === 1 ? -0.5 : -0.35, data.length === 1 ? 0.5 : data.length - 1 + 0.35];

    const marks: Array<ChartMark<ComposedRow, number, number>> = [];
    const seriesColors = new Map<string, string>();
    const seriesLabels = new Map<string, string>();

    // 1. Reference areas (background bands)
    registry.refAreas.forEach(({ id, props }) => {
      const hasX = props.x1 !== undefined || props.x2 !== undefined;
      let x1 = xDomain[0];
      let x2 = xDomain[1];
      if (hasX) {
        const i1 = props.x1 !== undefined ? xIndexByLabel.get(props.x1) : undefined;
        const i2 = props.x2 !== undefined ? xIndexByLabel.get(props.x2) : undefined;
        if (i1 === undefined || i2 === undefined) return;
        x1 = Math.min(i1, i2);
        x2 = Math.max(i1, i2);
        if (x1 === x2) {
          x1 -= 0.4;
          x2 += 0.4;
        }
      }
      const y1 = toFiniteNumber(props.y1) ?? yMin;
      const y2 = toFiniteNumber(props.y2) ?? yMax;
      const rows: ComposedRow[] = [
        { index: 0, x: x1, x1, x2, y: y2, y1: Math.min(y1, y2), y2: Math.max(y1, y2), series: id, label: '', value: null },
      ];
      marks.push(
        rect(rows, {
          id: `ref-area-${id}`,
          x1: (r) => r.x1,
          x2: (r) => r.x2,
          y1: (r) => r.y1,
          y2: (r) => r.y2,
          fill: props.fill ?? 'var(--muted)',
          fillOpacity: props.fillOpacity ?? 1,
        }),
      );
    });

    // 2. Bars
    registry.bars.forEach(({ id, props }) => {
      const color = props.fill ?? 'var(--chart-1)';
      seriesColors.set(props.dataKey, color);
      seriesLabels.set(props.dataKey, props.label ?? props.dataKey);
      const rows: ComposedRow[] = [];
      data.forEach((datum, idx) => {
        const val = toFiniteNumber(datum[props.dataKey]);
        if (val === null || val === 0) return;
        rows.push({
          index: idx,
          x: idx,
          x1: idx,
          x2: idx,
          y: val,
          y1: Math.min(0, val),
          y2: Math.max(0, val),
          series: props.dataKey,
          label: xLabels[idx] ?? '',
          value: val,
        });
      });
      if (rows.length === 0) return;
      marks.push(
        barY(rows, {
          id: `bar-${id}`,
          x: (r) => r.x,
          y1: (r) => r.y1,
          y2: (r) => r.y2,
          fill: color,
          fillOpacity: props.fillOpacity ?? 1,
          radius: props.radius ?? 3,
          maxThickness: props.maxBarWidth ?? 32,
        }),
      );
    });

    // 3. Areas
    registry.areas.forEach(({ id, props }) => {
      const stroke = props.stroke ?? props.color ?? 'var(--chart-1)';
      const fill = props.fill ?? stroke;
      seriesColors.set(props.dataKey, stroke);
      seriesLabels.set(props.dataKey, props.label ?? props.dataKey);
      const baseline = props.baseValue ?? 0;
      const rows: ComposedRow[] = data.map((datum, idx) => {
        const val = toFiniteNumber(datum[props.dataKey]);
        return {
          index: idx,
          x: idx,
          x1: idx,
          x2: idx,
          y: val,
          y1: val === null ? baseline : Math.min(baseline, val),
          y2: val === null ? baseline : Math.max(baseline, val),
          series: props.dataKey,
          label: xLabels[idx] ?? '',
          value: val,
        };
      });
      const validRows = rows.filter((r) => r.y !== null);
      if (validRows.length === 0) return;
      marks.push(
        areaY(validRows, {
          id: `area-${id}`,
          x: (r) => r.x,
          y1: (r) => r.y1,
          y2: (r) => r.y2,
          fill,
          fillOpacity: props.fillOpacity ?? 0.16,
          curve: d3Curve(curveFactory(props.curve)),
        }),
      );
      marks.push(
        lineY(validRows, {
          id: `area-edge-${id}`,
          x: (r) => r.x,
          y: (r) => r.y,
          stroke,
          strokeWidth: props.strokeWidth ?? 2,
          ...(props.dashed ? { strokeDasharray: '4 4' } : {}),
          curve: d3Curve(curveFactory(props.curve)),
        }),
      );
    });

    // 4. Lines (overlays such as MA7/EMA10/EMA20/MA30/LinReg)
    registry.lines.forEach(({ id, props }) => {
      const stroke = props.stroke ?? 'var(--chart-2)';
      seriesColors.set(props.dataKey, stroke);
      seriesLabels.set(props.dataKey, props.label ?? props.dataKey);
      const rows: ComposedRow[] = [];
      data.forEach((datum, idx) => {
        const val = toFiniteNumber(datum[props.dataKey]);
        if (val === null) return;
        rows.push({
          index: idx,
          x: idx,
          x1: idx,
          x2: idx,
          y: val,
          y1: val,
          y2: val,
          series: props.dataKey,
          label: xLabels[idx] ?? '',
          value: val,
        });
      });
      if (rows.length === 0) return;
      marks.push(
        lineY(rows, {
          id: `line-${id}`,
          x: (r) => r.x,
          y: (r) => r.y,
          stroke,
          strokeWidth: props.strokeWidth ?? 1.5,
          ...(props.strokeDasharray ? { strokeDasharray: props.strokeDasharray } : {}),
          curve: d3Curve(curveFactory(props.curve)),
        }),
      );
    });

    // 5. Reference lines (horizontal y or vertical x)
    registry.refLines.forEach(({ id, props }) => {
      const stroke = props.stroke ?? 'rgba(255,255,255,0.22)';
      const yVal = toFiniteNumber(props.y);
      if (yVal !== null) {
        const rows: ComposedRow[] = [
          { index: 0, x: 0, x1: 0, x2: maxIndex, y: yVal, y1: yVal, y2: yVal, series: `ref-y-${id}`, label: props.label ?? '', value: yVal },
        ];
        marks.push(
          ruleY(rows, {
            id: `ref-line-y-${id}`,
            y: (r) => r.y,
            stroke,
            strokeWidth: props.strokeWidth ?? 1,
            ...(props.strokeDasharray ? { strokeDasharray: props.strokeDasharray } : {}),
          }),
        );
        if (props.label) {
          marks.push(
            text(rows, {
              id: `ref-line-y-lbl-${id}`,
              x: () => 0,
              y: (r) => r.y,
              text: () => props.label ?? '',
              fill: props.labelColor ?? 'var(--muted-foreground)',
              fontSize: 10,
              anchor: 'start',
              dy: -6,
              dx: 4,
            }),
          );
        }
      } else if (props.x !== undefined) {
        const xIdx = xIndexByLabel.get(props.x);
        if (xIdx === undefined) return;
        const rows: ComposedRow[] = [
          { index: xIdx, x: xIdx, x1: xIdx, x2: xIdx, y: yMax, y1: yMin, y2: yMax, series: `ref-x-${id}`, label: props.label ?? '', value: null },
        ];
        marks.push(
          ruleX(rows, {
            id: `ref-line-x-${id}`,
            x: (r) => r.x,
            stroke,
            strokeWidth: props.strokeWidth ?? 1,
            ...(props.strokeDasharray ? { strokeDasharray: props.strokeDasharray } : {}),
          }),
        );
        if (props.label) {
          marks.push(
            text(rows, {
              id: `ref-line-x-lbl-${id}`,
              x: (r) => r.x,
              y: () => yMax,
              text: () => props.label ?? '',
              fill: props.labelColor ?? 'var(--muted-foreground)',
              fontSize: 10,
              anchor: xIdx / maxIndex >= 0.88 ? 'end' : xIdx / maxIndex <= 0.12 ? 'start' : 'middle',
              dy: -6,
            }),
          );
        }
      }
    });

    // 6. Reference dots (Best/Worst Day markers)
    registry.refDots.forEach(({ id, props }) => {
      const xIdx = xIndexByLabel.get(props.x);
      const yVal = toFiniteNumber(props.y);
      if (xIdx === undefined || yVal === null) return;
      const rows: ComposedRow[] = [
        { index: xIdx, x: xIdx, x1: xIdx, x2: xIdx, y: yVal, y1: yVal, y2: yVal, series: `ref-dot-${id}`, label: props.label ?? '', value: yVal },
      ];
      marks.push(
        dot(rows, {
          id: `ref-dot-${id}`,
          x: (r) => r.x,
          y: (r) => r.y,
          r: props.r ?? 4.5,
          fill: props.fill ?? 'var(--primary)',
          stroke: props.stroke ?? 'var(--background)',
          strokeWidth: props.strokeWidth ?? 2,
        }),
      );
      if (props.label) {
        marks.push(
          text(rows, {
            id: `ref-dot-lbl-${id}`,
            x: (r) => r.x,
            y: (r) => r.y,
            text: () => props.label ?? '',
            fill: props.labelColor ?? props.fill ?? 'var(--foreground)',
            fontSize: 10,
            fontWeight: 600,
            anchor: props.textAnchor ?? (xIdx / maxIndex >= 0.85 ? 'end' : xIdx / maxIndex <= 0.15 ? 'start' : 'middle'),
            dy: props.labelPosition === 'bottom' ? 14 : -10,
          }),
        );
      }
    });

    const interactive = Boolean(registry.tooltip);
    const guide = interactive
      ? crosshair<number, number>({
          x: { stroke: 'var(--border-strong)', strokeOpacity: 0.7, strokeDasharray: '3 3' },
          y: false,
          motion: false,
        })
      : null;

    // Anchor invisible hit points so crosshair/tooltip snap cleanly to every row
    const hitRows: ComposedRow[] = data.map((datum, idx) => {
      const firstSeriesKey =
        registry.areas[0]?.props.dataKey ??
        registry.bars[0]?.props.dataKey ??
        registry.lines[0]?.props.dataKey;
      const val = firstSeriesKey ? toFiniteNumber(datum[firstSeriesKey]) : 0;
      return {
        index: idx,
        x: idx,
        x1: idx,
        x2: idx,
        y: val ?? 0,
        y1: 0,
        y2: val ?? 0,
        series: firstSeriesKey ?? 'value',
        label: xLabels[idx] ?? '',
        value: val,
      };
    });
    if (interactive && hitRows.length > 0) {
      marks.push(
        dot(hitRows, {
          id: 'composed-hit',
          x: (r) => r.x,
          y: (r) => r.y,
          r: 0,
          fill: 'transparent',
        }),
      );
    }

    const formatXTick = (val: number) => {
      const idx = Math.round(val);
      if (idx < 0 || idx >= xLabels.length) return '';
      const raw = xLabels[idx] ?? '';
      return effectiveXFormatter ? effectiveXFormatter(raw) : raw;
    };

    const formatYTick = (val: number) =>
      effectiveYFormatter ? effectiveYFormatter(val) : formatCompact(val);

    const xTickCount = Math.min(xLabels.length, 7);

    const readout = interactive
      ? {
          use: chartTooltip,
          motion: false as const,
          className: registry.tooltip?.className,
          anchor: { x: 'value' as const, y: 'plot-top' as const },
          placement: ['bottom-right', 'bottom-left'] as const,
          offset: 12,
          content(points: readonly ChartPoint<ComposedRow, number, number>[]) {
            const first = points[0]?.datum;
            if (!first) return { rows: [] };
            const datum = data[first.index];
            if (!datum) return { rows: [] };
            const cfg = tooltipRef.current;
            if (cfg?.formatContent) {
              const custom = cfg.formatContent({ datum, index: first.index });
              if (custom) return custom;
            }
            const rows: ChartTooltipRow[] = [];
            for (const key of seriesColors.keys()) {
              const v = toFiniteNumber(datum[key]);
              if (v === null) continue;
              rows.push({
                label: cfg?.labels?.[key] ?? seriesLabels.get(key) ?? key,
                value: cfg?.formatValue ? cfg.formatValue(v, key) : formatCompact(v),
                color: seriesColors.get(key),
              });
            }
            return {
              title: cfg?.formatX ? cfg.formatX(datum, first.index) : (xLabels[first.index] ?? ''),
              rows,
            };
          },
        }
      : undefined;

    return defineChart({
      theme: THEME,
      marks: interactive && guide ? [...marks, guide] : marks,
      scales: {
        x: {
          scale: scaleLinear(xDomain, [0, 1]),
          axis:
            registry.xAxis?.hide === true
              ? (false as const)
              : {
                  line: false as const,
                  tickLabels: { opacity: 1 },
                  ticks: { size: 0, padding: 8, count: xTickCount, format: formatXTick },
                },
        },
        y: {
          scale: scaleLinear([yMin, yMax], [0, 1]),
          nice: !effectiveYDomain,
          grid: registry.grid
            ? {
                stroke: 'var(--border)',
                strokeOpacity: registry.grid.opacity ?? 0.6,
                ...(registry.grid.dashArray ? { strokeDasharray: registry.grid.dashArray } : {}),
              }
            : false,
          axis:
            registry.yAxis?.hide === true
              ? (false as const)
              : {
                  line: false as const,
                  tickLabels: { opacity: 1 },
                  ticks: {
                    size: 0,
                    padding: 8,
                    format: formatYTick,
                    ...(effectiveYTicks ? { count: effectiveYTicks.length } : {}),
                  },
                },
        },
      },
      ...(margin ? { margin } : {}),
      focusRing: false,
      keyboard: interactive,
      pointer: interactive,
      ...(interactive && readout
        ? {
            focus: 'group-x' as const,
            maxFocusDistance: Number.POSITIVE_INFINITY,
            tooltip: readout,
          }
        : {}),
    });
  }, [
    data,
    effectiveXKey,
    effectiveXFormatter,
    effectiveYDomain?.[0],
    effectiveYDomain?.[1],
    effectiveYTicks?.length,
    effectiveYFormatter,
    margin,
    registry,
  ]);

  const renderer = useMemo(
    () => motion({ transition: { type: 'tween', duration: 160, easing: 'ease-out' } }),
    [],
  );

  const summary = label ?? `Composed chart, ${data.length} points`;

  return (
    <ComposedChartContext.Provider value={contextValue}>
      <div
        ref={containerRef}
        data-slot="composed-chart"
        role="img"
        aria-label={summary}
        className={cn('relative w-full min-w-0', FROSTED_TS_CHART_TOOLTIP_VARS, className)}
        style={{ height: `${height}px` }}
      >
        {children}
        {definition && width > 0 ? (
          <MemoChart
            definition={definition}
            renderer={renderer}
            ariaLabel={summary}
            height={height}
            initialWidth={width}
            className="h-full w-full"
          />
        ) : null}
      </div>
    </ComposedChartContext.Provider>
  );
}

export function ComposedChartGrid(props: ComposedChartGridProps) {
  const { setGrid } = useComposedChartContext('ComposedChart.Grid');
  useEffect(() => {
    setGrid(props);
    return () => setGrid(null);
  }, [props.opacity, props.dashArray, setGrid]);
  return null;
}
ComposedChartGrid.displayName = 'ComposedChart.Grid';

export function ComposedChartXAxis(props: ComposedChartXAxisProps) {
  const { setXAxis } = useComposedChartContext('ComposedChart.XAxis');
  useEffect(() => {
    setXAxis(props);
    return () => setXAxis(null);
  }, [props.dataKey, props.hide, props.tickFormatter, setXAxis]);
  return null;
}
ComposedChartXAxis.displayName = 'ComposedChart.XAxis';

export function ComposedChartYAxis(props: ComposedChartYAxisProps) {
  const { setYAxis } = useComposedChartContext('ComposedChart.YAxis');
  useEffect(() => {
    setYAxis(props);
    return () => setYAxis(null);
  }, [props.domain?.[0], props.domain?.[1], props.ticks?.length, props.hide, props.tickFormatter, setYAxis]);
  return null;
}
ComposedChartYAxis.displayName = 'ComposedChart.YAxis';

export function ComposedChartArea(props: ComposedChartAreaProps) {
  const id = useId();
  const { upsertArea, removeArea } = useComposedChartContext('ComposedChart.Area');
  useEffect(() => {
    upsertArea(id, props);
    return () => removeArea(id);
  }, [
    id,
    props.dataKey,
    props.label,
    props.color,
    props.stroke,
    props.fill,
    props.fillOpacity,
    props.strokeWidth,
    props.curve,
    props.baseValue,
    props.dashed,
    upsertArea,
    removeArea,
  ]);
  return null;
}
ComposedChartArea.displayName = 'ComposedChart.Area';

export function ComposedChartBar(props: ComposedChartBarProps) {
  const id = useId();
  const { upsertBar, removeBar } = useComposedChartContext('ComposedChart.Bar');
  useEffect(() => {
    upsertBar(id, props);
    return () => removeBar(id);
  }, [
    id,
    props.dataKey,
    props.label,
    props.fill,
    props.fillOpacity,
    props.radius,
    props.maxBarWidth,
    props.stackId,
    upsertBar,
    removeBar,
  ]);
  return null;
}
ComposedChartBar.displayName = 'ComposedChart.Bar';

export function ComposedChartLine(props: ComposedChartLineProps) {
  const id = useId();
  const { upsertLine, removeLine } = useComposedChartContext('ComposedChart.Line');
  useEffect(() => {
    upsertLine(id, props);
    return () => removeLine(id);
  }, [
    id,
    props.dataKey,
    props.label,
    props.stroke,
    props.strokeWidth,
    props.strokeDasharray,
    props.curve,
    upsertLine,
    removeLine,
  ]);
  return null;
}
ComposedChartLine.displayName = 'ComposedChart.Line';

export function ComposedChartReferenceArea(props: ComposedChartReferenceAreaProps) {
  const id = useId();
  const { upsertRefArea, removeRefArea } = useComposedChartContext('ComposedChart.ReferenceArea');
  useEffect(() => {
    upsertRefArea(id, props);
    return () => removeRefArea(id);
  }, [id, props.x1, props.x2, props.y1, props.y2, props.fill, props.fillOpacity, upsertRefArea, removeRefArea]);
  return null;
}
ComposedChartReferenceArea.displayName = 'ComposedChart.ReferenceArea';

export function ComposedChartReferenceLine(props: ComposedChartReferenceLineProps) {
  const id = useId();
  const { upsertRefLine, removeRefLine } = useComposedChartContext('ComposedChart.ReferenceLine');
  useEffect(() => {
    upsertRefLine(id, props);
    return () => removeRefLine(id);
  }, [
    id,
    props.x,
    props.y,
    props.stroke,
    props.strokeDasharray,
    props.strokeWidth,
    props.label,
    props.labelColor,
    props.labelPosition,
    upsertRefLine,
    removeRefLine,
  ]);
  return null;
}
ComposedChartReferenceLine.displayName = 'ComposedChart.ReferenceLine';

export function ComposedChartReferenceDot(props: ComposedChartReferenceDotProps) {
  const id = useId();
  const { upsertRefDot, removeRefDot } = useComposedChartContext('ComposedChart.ReferenceDot');
  useEffect(() => {
    upsertRefDot(id, props);
    return () => removeRefDot(id);
  }, [
    id,
    props.x,
    props.y,
    props.r,
    props.fill,
    props.stroke,
    props.strokeWidth,
    props.label,
    props.labelColor,
    props.labelPosition,
    props.textAnchor,
    upsertRefDot,
    removeRefDot,
  ]);
  return null;
}
ComposedChartReferenceDot.displayName = 'ComposedChart.ReferenceDot';

export function ComposedChartTooltip(props: ComposedChartTooltipProps) {
  const { setTooltip } = useComposedChartContext('ComposedChart.Tooltip');
  useEffect(() => {
    setTooltip(props);
    return () => setTooltip(null);
  }, [props.className, props.labels, props.formatValue, props.formatX, props.formatContent, setTooltip]);
  return null;
}
ComposedChartTooltip.displayName = 'ComposedChart.Tooltip';

export function ComposedChartLegend({ className }: ComposedChartLegendProps) {
  return <div data-slot="composed-chart-legend" className={cn('flex flex-wrap items-center gap-3 text-xs', className)} />;
}
ComposedChartLegend.displayName = 'ComposedChart.Legend';

export const ComposedChart = Object.assign(ComposedChartRoot, {
  Grid: ComposedChartGrid,
  XAxis: ComposedChartXAxis,
  YAxis: ComposedChartYAxis,
  Area: ComposedChartArea,
  Bar: ComposedChartBar,
  Line: ComposedChartLine,
  ReferenceArea: ComposedChartReferenceArea,
  ReferenceLine: ComposedChartReferenceLine,
  ReferenceDot: ComposedChartReferenceDot,
  Tooltip: ComposedChartTooltip,
  Legend: ComposedChartLegend,
});
