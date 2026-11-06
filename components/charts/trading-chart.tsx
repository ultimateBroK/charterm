"use client";

import { AuroraChart } from "./aurora-chart";
import type { AuroraTheme } from "./aurora/types";

export { AuroraChart };
export const TradingChart = AuroraChart;

export type TradingCandle = {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume?: number;
};

export type TradingLevel = {
  price: number;
  title: string;
  color: string;
  dashed?: boolean;
  textColor?: string;
};

export type TradingLine = {
  key: string;
  color: string;
  data: Array<{ time: number; value: number }>;
  lineWidth?: number;
  lineStyle?: number;
  priceLineVisible?: boolean;
  lastValueVisible?: boolean;
  autoscale?: boolean;
};

/** Sub-pane series (volatility, e.g. ATR) */
export type TradingPaneSeries = {
  key: string;
  color: string;
  data: Array<{ time: number; value: number; color?: string }>;
  lineWidth?: number;
  kind?: "line" | "histogram";
  lastValueVisible?: boolean;
};

export type TradingPaneRef = {
  value: number;
  color: string;
  title?: string;
  dashed?: boolean;
};

export type TradingPane = {
  id: string;
  label?: string;
  /** Relative stretch vs main pane (default 1; main uses ~3) */
  stretch?: number;
  series: TradingPaneSeries[];
  refs?: TradingPaneRef[];
};

export type TradingMarker = {
  time: number;
  position: "aboveBar" | "belowBar" | "inBar";
  color: string;
  shape: "circle" | "square" | "arrowUp" | "arrowDown";
  text?: string;
  price?: number;
};

export type TradingBox = {
  id: string;
  top: number;
  bottom: number;
  startBarIndex?: number;
  endBarIndex?: number;
  startTime?: number;
  endTime?: number;
  color: string;
  borderColor?: string;
  borderStyle?: "solid" | "dashed" | "dotted";
  borderWidth?: number;
  label?: string;
  labelAlign?:
    | "top-left"
    | "top-center"
    | "top-right"
    | "bottom-left"
    | "bottom-center"
    | "bottom-right"
    | "center";
  labelColor?: string;
  labelBgColor?: string;
  extendRight?: boolean;
  extendLeft?: boolean;
  /** Dashed border (breaker / swept states) */
  dashed?: boolean;
  /** Dashed midline across the box, e.g. FVG Consequent Encroachment (50%) */
  midline?: boolean;
  /** Label for the midline (e.g. "CE 50%", "50% MT", "50% EQ") */
  midlineLabel?: string;
  /** Custom midline color override */
  midlineColor?: string;
  /** Internal Fibonacci / OTE / dealing range levels within the box */
  internalLevels?: Array<{
    ratio: number;
    label?: string;
    color?: string;
    dashed?: boolean;
  }>;
  /** Optical glass rendering with top specular highlight and gradient */
  glassStyle?: boolean;
  /** Semantic kind for price action */
  kind?: "fvg" | "ob" | "breaker" | "dealing_range" | "session" | "risk_reward" | "custom";
  /** Specialized session sub-kind (weekend break separator, live halt projection, etc.) */
  subKind?: "weekend_separator" | "live_halt" | "daily_break" | "holiday_separator";
  /** True if this is a vertical period separator rather than a filled wide box */
  isSeparator?: boolean;
  /** True if this is a live weekend/holiday halt projection extending into future space */
  isLiveHalt?: boolean;
  /** Calculated price gap between Friday close and Monday open (in points/pips) */
  gapPips?: number;
  /** Gap direction */
  gapDirection?: "up" | "down" | "flat";
  /** Formatted gap text (e.g. "+12.4 pips", "-35.0 pts") */
  gapText?: string;
  /** Next reopen time string for HUD card (e.g. "05:00 Thứ Hai") */
  reopenTimeStr?: string;
  /** Language setting for HUD card formatting */
  locale?: "vi" | "en";
  /** Session/Killzone label tag (for kind === 'session') */
  sessionTag?: string;
  /** Risk/Reward long/short position tool overlay */
  riskReward?: {
    entry: number;
    target: number;
    stop: number;
    ratio: number;
    pipsGain?: number;
    pipsRisk?: number;
  };
};

export type TradingSegment = {
  id: string;
  /** Start point (bar index or Unix timestamp seconds) */
  x1?: number;
  t1?: number;
  y1: number;
  /** End point */
  x2?: number;
  t2?: number;
  y2: number;
  color: string;
  lineWidth?: number;
  lineStyle?: "solid" | "dashed" | "dotted";
  extend?: "none" | "right" | "left" | "both";
  endpoint?: "none" | "arrow_right" | "arrow_left" | "arrow_both" | "circle";
  label?: string;
  labelPosition?: "left" | "center" | "right";
  labelColor?: string;
  labelBgColor?: string;
  labelBorderColor?: string;
  kind?: "bos" | "choch" | "mss" | "trendline" | "liquidity" | "ray" | "vertical" | "custom";
};

export type TradingPolyline = {
  id: string;
  points: Array<{
    x?: number;
    time?: number;
    price: number;
    label?: string; // "HH", "HL", "LH", "LL"
    labelPosition?: "above" | "below";
  }>;
  color: string;
  lineWidth?: number;
  lineStyle?: "solid" | "dashed" | "dotted";
  fillColor?: string;
  kind?: "zigzag" | "channel" | "pattern" | "custom";
};

export type TradingBand = {
  id: string;
  upperKey?: string;
  lowerKey?: string;
  upperData?: Array<{ time: number; value: number }>;
  lowerData?: Array<{ time: number; value: number }>;
  color: string;
  kind?: "bb" | "cloud" | "channel" | "custom";
};

export type TimelineMark = {
  id: string;
  time: number; // Unix timestamp in seconds or ms
  group?: "news" | "trade" | "prop_reset" | "killzone" | "custom";
  glyph?: {
    shape?: "circle" | "square" | "pin" | "diamond";
    color: string;
    textColor?: string;
    label?: string;
  };
  title: string;
  tooltip?: string;
  detail?: string;
  data?: Record<string, unknown>;
};

export type TradingPriceScaleMode = "normal" | "logarithmic" | "percentage" | "indexedTo100";

export type TradingPriceScaleConfig = {
  /** Autoscaling automatically adjusts price scale to fit visible data. Default: true */
  autoScale?: boolean;
  /** Price scale mode: 'normal' (linear), 'logarithmic', 'percentage', 'indexedTo100'. Default: 'normal' */
  mode?: TradingPriceScaleMode;
  /** Invert price scale so upwards is downwards. Default: false */
  invertScale?: boolean;
  /** Align price scale labels to prevent overlapping. Default: true */
  alignLabels?: boolean;
  /** Price scale top and bottom margins (0 to 1). Default: { top: 0.1, bottom: 0.1 } */
  scaleMargins?: { top: number; bottom: number };
  /** Draw border between price scale and chart area. Default: true */
  borderVisible?: boolean;
  /** Border color. Default: 'rgba(148, 163, 184, 0.12)' */
  borderColor?: string;
  /** Show top and bottom corner labels only if entire text is visible. Default: false */
  entireTextOnly?: boolean;
};

export const DEFAULT_PRICE_SCALE_CONFIG: Required<TradingPriceScaleConfig> = {
  autoScale: true,
  mode: "normal",
  invertScale: false,
  alignLabels: true,
  scaleMargins: { top: 0.1, bottom: 0.1 },
  borderVisible: true,
  borderColor: "rgba(148, 163, 184, 0.12)",
  entireTextOnly: false,
};

export type TradingChartProps = {
  candles: TradingCandle[];
  lines?: TradingLine[];
  levels?: TradingLevel[];
  markers?: TradingMarker[];
  boxes?: TradingBox[];
  segments?: TradingSegment[];
  polylines?: TradingPolyline[];
  bands?: TradingBand[];
  /** Vela-style timeline marks lane above time axis (economic news, MT5 trade executions, session resets) */
  marks?: TimelineMark[];
  /** Click handler for timeline marks */
  /** Fired when user clicks inside the chart plot area (used for interactive drawing tools) */
  onPointerClick?: (coords: {
    time: number;
    price: number;
    logical: number;
    screenX: number;
    screenY: number;
    shiftKey: boolean;
    ctrlKey: boolean;
  }) => void;
  onMarkClick?: (mark: TimelineMark) => void;
  /** Sub-panes under the main price chart (volatility, e.g. ATR) */
  panes?: TradingPane[];
  height?: number;
  decimals?: number;
  className?: string;
  /** Initial visible bars from the right (rest via scroll/zoom) */
  visibleBars?: number;
  /** Additional margin bars to extend on the right (right-edge padding) */
  extraRightBars?: number;
  /** Force total chart height (including sub-panes) to fit within specified height without expanding */
  fitContainerHeight?: boolean;
  /** Unique pane ID for crosshair sync in multi-pane layouts */
  paneId?: string;
  /** Whether to sync crosshair across panes */
  syncCrosshair?: boolean;
  /** Custom or default price scale configuration */
  priceScale?: TradingPriceScaleConfig;
  /** Whether to show on-chart reset/default scale button. Default: true */
  showScaleReset?: boolean;
  engine?: "aurora" | "lightweight";
  /** Live candle close countdown string e.g. "00:42" or "03:15" */
  countdown?: string;
  /** Callback fired when user scrolls near the earliest candle history (prepend trigger) */
  onLoadOlderCandles?: (earliestTimeSec: number) => Promise<void> | void;
  /** Whether chart is currently loading older historical candles */
  isLoadingOlder?: boolean;
  /** Explicitly enforce dark/light mode for the institutional chart engine */
  isDark?: boolean;
  /** Optional custom AuroraTheme override */
  theme?: AuroraTheme;
};
