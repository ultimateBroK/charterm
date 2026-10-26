import type { PriceActionSetupStrategy } from "./types";
import { SmcSequenceStrategy } from "./smc-sequence";
import { LiquiditySweepStrategy } from "./liquidity-sweep";
import { TrendPullbackStrategy } from "./trend-pullback";
import { FalseBreakoutStrategy } from "./false-breakout";
import { BreakoutRetestStrategy } from "./breakout-retest";
import { RangeFadeStrategy } from "./range-fade";

export * from "./types";
export * from "./smc-sequence";
export * from "./liquidity-sweep";
export * from "./trend-pullback";
export * from "./false-breakout";
export * from "./breakout-retest";
export * from "./range-fade";

/**
 * Standard registry of price action strategies ordered by priority (descending).
 */
export const DEFAULT_PRICE_ACTION_STRATEGIES: PriceActionSetupStrategy[] = [
  new SmcSequenceStrategy(), // 6.6 (Priority 6)
  new LiquiditySweepStrategy(), // 6.3 (Priority 5)
  new TrendPullbackStrategy(), // 6.1 (Priority 4)
  new FalseBreakoutStrategy(), // 6.5 (Priority 3)
  new BreakoutRetestStrategy(), // 6.2 (Priority 2)
  new RangeFadeStrategy(), // 6.4 (Priority 1)
];
