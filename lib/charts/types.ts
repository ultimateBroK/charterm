export type TradingCandle = {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume?: number;
};

export type TradingLevel = {
  id?: string;
  price: number;
  title: string;
  color: string;
  dashed?: boolean;
  lineWidth?: number;
  lineStyle?: "solid" | "dashed" | "dotted";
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
  /** Semantic category used for spatial decluttering and visual weight */
  kind?: "sweep" | "position" | "history" | "signal" | "custom";
  /** Visual emphasis style: 'solid' high-contrast pill for primary signals, 'subtle' micro-tag for milestones */
  variant?: "solid" | "subtle";
  /** Higher priority wins when markers collide on the same bar or pixel slot */
  priority?: number;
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
  endpoint?: "none" | "arrow_right";
  smooth?: boolean;
  label?: string;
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
