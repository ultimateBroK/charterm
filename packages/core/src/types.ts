import type { ChartDrawingTool } from "./drawings";
import type {
  AuroraLocale,
  CountdownProvider,
  CountdownTarget,
  CrosshairSyncAdapter,
  DrawingSyncAdapter,
  StorageAdapter,
  ViewportSyncAdapter,
} from "./adapters";

export type Candle = {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume?: number;
};

export type PriceLevel = {
  id?: string;
  price: number;
  title: string;
  color: string;
  dashed?: boolean;
  lineWidth?: number;
  lineStyle?: "solid" | "dashed" | "dotted";
  textColor?: string;
};

export type LineOverlay = {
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
export type PaneSeries = {
  key: string;
  color: string;
  data: Array<{ time: number; value: number; color?: string }>;
  lineWidth?: number;
  kind?: "line" | "histogram";
  lastValueVisible?: boolean;
};

export type PaneRef = {
  value: number;
  color: string;
  title?: string;
  dashed?: boolean;
};

export type SubPane = {
  id: string;
  label?: string;
  /** Relative stretch vs main pane (default 1; main uses ~3) */
  stretch?: number;
  series: PaneSeries[];
  refs?: PaneRef[];
};

export type MarkerOverlay = {
  time: number;
  position: "aboveBar" | "belowBar" | "inBar";
  color: string;
  shape: "circle" | "square" | "arrowUp" | "arrowDown";
  text?: string;
  price?: number;
  /** Semantic category used for spatial decluttering and visual weight */
  kind?: "sweep" | "position" | "history" | "signal" | "custom";
  /** Visual emphasis style: 'solid' high-contrast pill for primary signals, 'subtle' micro-tag for milestones */
  variant?: "solid" | "subtle";
  /** Higher priority wins when markers collide on the same bar or pixel slot */
  priority?: number;
};

export type BoxOverlay = {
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
  /** Compact rail tag (e.g. "-BB", "+OB") used in the right-margin label rail */
  compactLabel?: string;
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
  /** Killzone display mode: 'ribbon' draws a 3px top timeline ribbon without covering candles */
  displayMode?: "box" | "ribbon";
  /** Controls whether the 50% midline renders statically or only on hover */
  midlineVisibility?: "always" | "hover";
  /** Semantic kind for price action */
  kind?: "fvg" | "ob" | "breaker" | "dealing_range" | "session" | "risk_reward" | "pivot_zone" | "custom";
  /** Proximity to current price (0 = far/dimmed, 1 = near/highlighted) */
  proximity?: number;
  /** Luminous glow intensity (0..1) for confluence / pivot_zone highlights */
  glowIntensity?: number;
  /** Number of historical levels converging inside this zone */
  confluenceCount?: number;
  /** Number of distinct historical periods contributing to this zone */
  periodCount?: number;
  /** Market bias direction for OB/Breaker proximal reaction edge */
  direction?: "bull" | "bear";
  /** Specialized session sub-kind (weekend break separator, live halt projection, killzone, etc.) */
  subKind?: "weekend_separator" | "live_halt" | "daily_break" | "holiday_separator" | "killzone";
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
  /** Formatted High–Low price range label for session/killzone boxes (e.g. "Δ 62.56 (625.6 pts)", "Δ 45 pips") */
  rangeText?: string;
  /** Shorter fallback range label when box width is tight (e.g. "Δ 62.56") */
  compactRangeText?: string;
  /** Optional hover readout label when static label is omitted */
  hoverLabel?: string;
  /** Risk/Reward long/short position tool overlay */
  riskReward?: {
    entry: number;
    target: number;
    stop: number;
    ratio: number;
    pipsGain?: number;
    pipsRisk?: number;
  };
  /** Parallel channel user drawing geometry */
  channel?: {
    t1: number;
    p1: number;
    t2: number;
    p2: number;
    p3: number;
    showMidline?: boolean;
    fillColor?: string;
  };
};

export type SegmentOverlay = {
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
  /** Optional start-point glyph for entry-to-exit connectors */
  endpointStart?: "none" | "hollow_circle";
  /** Optional stroke opacity multiplier (0..1) */
  opacity?: number;
  /** Fade stroke horizontally from subtle start to crisp end */
  fadeStart?: boolean;
  /** Render subtle luminous halo around segment stroke */
  glow?: boolean;
  /** Proximity to current price (0 = far/dimmed, 1 = near/highlighted) */
  proximity?: number;
  /** Number of distinct analysis sources merged into this confluent price level */
  confluenceCount?: number;
  /** Optional clustering priority when multiple right-rail segments overlap */
  priority?: number;
  label?: string;
  /** Optional hover readout label when static label is omitted */
  hoverLabel?: string;
  /** Subtle inline tag rendered near segment start when full right-rail label is omitted */
  inlineTag?: string;
  /** Short right-rail tag without redundant trailing price (hover/full keeps full label) */
  compactLabel?: string;
  labelPosition?: "left" | "center" | "right";
  labelColor?: string;
  labelBgColor?: string;
  labelBorderColor?: string;
  /** Optional hairline border color for Obsidian Glass segment capsules */
  glassBorderColor?: string;
  /** Right-margin label rail lane assignment */
  labelLane?: "position" | "analysis" | "inline";
  /** Controls whether the segment label renders statically or only on hover */
  labelVisibility?: "always" | "hover";
  /** Draws a 6px tick mark at the right edge next to the price scale when demoted to hover-only */
  priceScaleTick?: boolean;
  kind?: "bos" | "choch" | "mss" | "trendline" | "liquidity" | "ray" | "vertical" | "custom";
};

export type PolylineOverlay = {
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
  endpoint?: "none" | "arrow_right";
  smooth?: boolean;
  label?: string;
  kind?: "zigzag" | "channel" | "pattern" | "custom";
};

export type BandOverlay = {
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

export type PriceScaleMode = "normal" | "logarithmic" | "percentage" | "indexedTo100";

export type PriceScaleConfig = {
  /** Autoscaling automatically adjusts price scale to fit visible data. Default: true */
  autoScale?: boolean;
  /** Price scale mode: 'normal' (linear), 'logarithmic', 'percentage', 'indexedTo100'. Default: 'normal' */
  mode?: PriceScaleMode;
  /** Invert price scale so upwards is downwards. Default: false */
  invertScale?: boolean;
  /** Align price scale labels to prevent overlapping. Default: true */
  alignLabels?: boolean;
  /** Price scale top and bottom margins (0 to 1). Default: { top: 0.1, bottom: 0.1 } */
  scaleMargins?: { top: number; bottom: number };
  /** Minimum top pixel inset (e.g. floating header height) reserved above auto-scaled candles & top labels. Default: 0 */
  topInsetPx?: number;
  /** Minimum bottom pixel inset (e.g. mobile floating drawing toolbar height) reserved below auto-scaled candles & scale ticks. Default: 0 */
  bottomInsetPx?: number;
  /** Draw border between price scale and chart area. Default: true */
  borderVisible?: boolean;
  /** Border color. Default: 'rgba(148, 163, 184, 0.12)' */
  borderColor?: string;
  /** Show top and bottom corner labels only if entire text is visible. Default: false */
  entireTextOnly?: boolean;
};

export const DEFAULT_PRICE_SCALE_CONFIG: Required<PriceScaleConfig> = {
  autoScale: true,
  mode: "normal",
  invertScale: false,
  alignLabels: true,
  scaleMargins: { top: 0.1, bottom: 0.1 },
  topInsetPx: 0,
  bottomInsetPx: 0,
  borderVisible: true,
  borderColor: "rgba(148, 163, 184, 0.12)",
  entireTextOnly: false,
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
  priceScale?: PriceScaleConfig;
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

export type SeriesStyle =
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
  candles: Candle[];
  /** Chart series display mode (default: "candles") */
  chartStyle?: SeriesStyle;
  lines?: LineOverlay[];
  levels?: PriceLevel[];
  markers?: MarkerOverlay[];
  boxes?: BoxOverlay[];
  segments?: SegmentOverlay[];
  polylines?: PolylineOverlay[];
  bands?: BandOverlay[];
  /** Vela-style timeline marks lane above time axis (economic news, MT5 trade executions, session resets) */
  marks?: TimelineMark[];
  /** Click handler for timeline marks */
  onMarkClick?: (mark: TimelineMark) => void;
  /** Sub-panes under the main price chart (volatility, e.g. ATR) */
  panes?: SubPane[];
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
  /** Whether to sync horizontal time center across panes (preserves each pane's zoom span) */
  syncTime?: boolean;
  /** Whether to sync visible UTC date range across panes (supersedes center-only syncTime) */
  syncDateRange?: boolean;
  /** Optional viewport sync bus adapter (defaults to built-in auroraViewportBus) */
  viewportSync?: ViewportSyncAdapter;
  /** Multiplier (or live getter) applied to horizontal `aurora:layout-glide` deltas for split panes (default 1) */
  layoutGlideScale?: number | (() => number);
  /** Custom or default price scale configuration */
  priceScale?: PriceScaleConfig;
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
  /** Callback when a left-rail drawing flyout/drawer (tool group, object tree, color picker) opens or closes */
  onDrawingSideDrawerOpenChange?: (open: boolean) => void;
  /** Controlled active drawing/measure tool */
  activeDrawingTool?: ChartDrawingTool;
  onActiveDrawingToolChange?: (tool: ChartDrawingTool) => void;
  /** Callback reporting current persisted drawing count */
  onDrawingCountChange?: (count: number) => void;
  /** Optional storage scope key for user drawings */
  drawingStorageKey?: string;
  /** Live-sync drawings across panes sharing the same storage key (default: true) */
  syncDrawings?: boolean;
  /** Optional drawing sync bus adapter (defaults to built-in auroraDrawingBus) */
  drawingSync?: DrawingSyncAdapter;
  /** Callback when user toggles price scale settings (Auto/Log/%/Invert) from chart UI */
  onPriceScaleChange?: (config: PriceScaleConfig) => void;
  /** Optional callback to open host chart appearance/scale settings dialog */
  onOpenChartSettings?: () => void;
  /** Optional callback to launch Bar Replay starting from a specific candle */
  onReplayFromTime?: (timeSec: number, barIndex: number) => void;
  /** Show latest bar OHLC strip in legend when not hovering (default: true) */
  showLatestOhlcLegend?: boolean;
  /** UI locale ("en" default) */
  locale?: AuroraLocale;
  /** Optional IANA time zone for tooltips & modals */
  timeZone?: string;
  /** Optional storage adapter for drawings and preferences (defaults to browser localStorage) */
  storage?: StorageAdapter;
  /** Optional crosshair sync bus adapter (defaults to built-in auroraCrosshairBus) */
  crosshairSync?: CrosshairSyncAdapter;
  /** Optional live candle countdown provider (defaults to UTC bucket timer) */
  countdownProvider?: CountdownProvider;
  /** Typed countdown target alias */
  countdownTargetResolved?: CountdownTarget;
  /** Optional render layer plugins (e.g. SMC killzone / session layer) */
  layers?: ChartLayerPlugin[];
};

export interface ChartLayerContext {
  ctx: CanvasRenderingContext2D;
  viewport: ViewportState;
  times: Float64Array;
  plotHeight: number;
  plotWidth: number;
  theme: AuroraTheme;
  fastPass: boolean;
  isDark: boolean;
  isZoomedOut: boolean;
  boxes: BoxOverlay[];
}

export interface ChartLayerPlugin {
  readonly id: string;
  /** True when this plugin owns session/killzone boxes (`b.kind === "session"`) */
  readonly handlesSessionBoxes?: boolean;
  renderBackground?(context: ChartLayerContext): void;
  renderOverlay?(context: ChartLayerContext): void;
}
