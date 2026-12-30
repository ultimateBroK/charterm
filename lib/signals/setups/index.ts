import type { PriceActionSetupStrategy } from "./types";
import { ZoneReversalStrategy } from "./zone-reversal";
import { LiquiditySweepStrategy } from "./liquidity-sweep";
import { TrendPullbackStrategy } from "./trend-pullback";
import { FalseBreakoutStrategy } from "./false-breakout";
import { BreakoutRetestStrategy } from "./breakout-retest";
import { RangeFadeStrategy } from "./range-fade";

export * from "./types";
export * from "./zone-reversal";
export * from "./liquidity-sweep";
export * from "./trend-pullback";
export * from "./false-breakout";
export * from "./breakout-retest";
export * from "./range-fade";

/**
 * Standard registry of price action strategies ordered by priority (descending).
 */
export const DEFAULT_PRICE_ACTION_STRATEGIES: PriceActionSetupStrategy[] = [
  new ZoneReversalStrategy(),
  new LiquiditySweepStrategy(),
  new TrendPullbackStrategy(),
  new FalseBreakoutStrategy(),
  new BreakoutRetestStrategy(),
  new RangeFadeStrategy(),
];
