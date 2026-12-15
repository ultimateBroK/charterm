import type {
  TradingBand,
  TradingBox,
  TradingCandle,
  TradingLevel,
  TradingLine,
  TradingMarker,
  TradingPane,
  TradingPolyline,
  TradingPriceScaleConfig,
  TradingPriceScaleMode,
  TradingSegment,
  TimelineMark,
} from "@/lib/charts/types";
import type { ChartDrawingTool } from "./drawings";

export type {
  TradingBand,
  TradingBox,
  TradingCandle,
  TradingLevel,
  TradingLine,
  TradingMarker,
  TradingPane,
  TradingPolyline,
  TradingPriceScaleConfig,
  TradingPriceScaleMode,
  TradingSegment,
  TimelineMark,
};

export interface LogicalRange {
  from: number;
  to: number;
}

export interface PriceRange {
  min: number;
  max: number;
  inverted?: boolean;
  isLog?: boolean;
}

export interface ScreenPoint {
  x: number;
  y: number;
}

export interface WorldPoint {
  time: number;
  price: number;
}

export interface ChartDimensions {
  width: number;
  height: number;
  dpr: number;
  priceScaleWidth: number;
  timeScaleHeight: number;
  plotWidth: number;
  plotHeight: number;
}

export interface PaneLayout {
  id: string;
  top: number;
  height: number;
  plotHeight: number;
  isMain: boolean;
}

export interface ViewportState {
  logicalRange: LogicalRange;
  priceRange: PriceRange;
  targetPriceRange: PriceRange;
  dimensions: ChartDimensions;
  subPanes: PaneLayout[];
  priceScale?: TradingPriceScaleConfig;
  basePrice?: number;
}

export interface AuroraTheme {
  isDark: boolean;
  background: string;
  surface: string;
  grid: string;
  border: string;
  text: string;
  textMuted: string;
  bull: string;
  bear: string;
  bullWick: string;
  bearWick: string;
  bullBorder?: string;
  bearBorder?: string;
  borderWidth?: number;
  showGrid?: boolean;
  livePriceBull?: string;
  livePriceBear?: string;
  crosshair: string;
  scaleBackground: string;
  scaleText: string;
  badgeBg: string;
  badgeText: string;
  gridCross?: string;
  spotlight?: string;
  hudSurface?: string;
  hudBorder?: string;
  wickAlpha?: number;
  /** Chart label & axis font multiplier (default 1; 1.09 for standard, 1.18 for large) */
  textScale?: number;
}

export interface KinematicsConfig {
  panMomentum: boolean;
  panFriction: number;
  panMinFlingVelocity: number;
  panMaxFlingVelocity: number;
  zoomEasing: boolean;
  zoomEaseRate: number;
  autoScaleEasing: boolean;
  autoScaleEaseRate: number;
  autoScaleEaseDeadband: number;
  dprCapHeld: number;
  idleAnimFrameIntervalMs?: number;
}

export const DEFAULT_KINEMATICS: KinematicsConfig = {
  panMomentum: true,
  panFriction: 7.2,
  panMinFlingVelocity: 32.0,
  panMaxFlingVelocity: 3600.0,
  zoomEasing: true,
  zoomEaseRate: 18.5,
  autoScaleEasing: true,
  autoScaleEaseRate: 20.0,
  autoScaleEaseDeadband: 0.0005, // 0.05% change deadband
  dprCapHeld: 2.0,
  idleAnimFrameIntervalMs: 0,
};

export interface CandleBufferLayout {
  // Candle count
  count: number;
  // Raw packed float32 buffer:
  // Each candle: [index, time, open, high, low, close, volume, isUp] (8 floats = 32 bytes)
  buffer: Float32Array;
  // Lookups
  timeToIndexMap?: Map<number, number>;
  times: Float64Array;
}

export { CandleAnimator } from "./candle-animator";
export type {
  CandleTickDirection,
  CandlePulseState,
  CandleAnimatorOptions,
} from "./candle-animator";

export type ChartSeriesStyle =
  | "bars"
  | "candles"
  | "hollow_candles"
  | "hlc_bars"
  | "line"
  | "line_markers"
  | "step_line"
  | "area"
  | "hlc_area"
  | "baseline"
  | "columns"
  | "high_low"
  | "heikin_ashi";

export type AuroraChartProps = {
  candles: TradingCandle[];
  /** Chart series display mode (default: "candles") */
  chartStyle?: ChartSeriesStyle;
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
  /** Optional target to tick countdown internally without re-rendering parent components */
  countdownTarget?: {
    timeframe: string;
    symbol?: string;
    disabled?: boolean;
    ignoreHolidayClosed?: boolean;
    source?: string | null;
  };
  /** Callback fired when user scrolls near the earliest candle history (prepend trigger) */
  onLoadOlderCandles?: (earliestTimeSec: number) => Promise<void> | void;
  /** Whether chart is currently loading older historical candles */
  isLoadingOlder?: boolean;
  /** Explicitly enforce dark/light mode for the institutional chart engine */
  isDark?: boolean;
  /** Optional custom AuroraTheme override */
  theme?: AuroraTheme;
  /** Toggle background horizontal/vertical gridlines (default: true) */
  showGrid?: boolean;
  /** Instrument symbol (used for OHLC legend, snapshot name, and per-symbol drawing persistence) */
  symbol?: string;
  /** Active timeframe (used for snapshot name & legend context) */
  timeframe?: string;
  /** Enable interactive drawing & measurement toolbar (default: true) */
  enableDrawingTools?: boolean;
  /** Hide in-canvas floating Measure/Draw trigger pills when host toolbar renders them */
  hideFloatingDrawingTriggers?: boolean;
  /** Controlled drawing toolbar open state */
  drawingToolbarOpen?: boolean;
  onDrawingToolbarOpenChange?: (open: boolean) => void;
  /** Controlled active drawing/measure tool */
  activeDrawingTool?: ChartDrawingTool;
  onActiveDrawingToolChange?: (tool: ChartDrawingTool) => void;
  /** Callback reporting current persisted drawing count */
  onDrawingCountChange?: (count: number) => void;
  /** Optional storage scope key for user drawings */
  drawingStorageKey?: string;
  /** Callback when user toggles price scale settings (Auto/Log/%/Invert) from chart UI */
  onPriceScaleChange?: (config: TradingPriceScaleConfig) => void;
  /** Optional callback to open host chart appearance/scale settings dialog */
  onOpenChartSettings?: () => void;
  /** Optional callback to launch Bar Replay starting from a specific candle */
  onReplayFromTime?: (timeSec: number, barIndex: number) => void;
  /** Show latest bar OHLC strip in legend when not hovering (default: true) */
  showLatestOhlcLegend?: boolean;
};

export type TradingChartProps = AuroraChartProps;
