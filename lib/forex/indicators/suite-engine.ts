/**
 * Key Levels & Order Flow + Trend Signals Pro [Indicator Suite Engine]
 * Pure TypeScript port of indicator.pine
 *
 * Re-exports submodules from lib/forex/indicators/suite/ for clean code separation.
 */

export {
  type SuiteBar,
  getBarTime,
  getVnDayKey,
  getVnWeekKey,
} from "./suite/types";

export {
  f_supersmoother,
  computeAtr,
  computeHighest,
  computeLowest,
} from "./suite/filters/supersmoother";

export {
  type TwinTrendOptions,
  type TwinTrendResult,
  computeTwinTrendVolatility,
} from "./suite/volatility/twin-trend";

export {
  type TrendSignalEngine,
  type TrendSignalSource,
  type TrendSlCalcMode,
  type TrendSlTrailMode,
  type TrendSlExitMode,
  type TrendExecMode,
  type TrendTp3Action,
  type TrendCredibilityTier,
  type TrendSignalsOptions,
  type TrendSignalMarkerKind,
  type TrendSignalEvent,
  type TrendSignalTrade,
  type TrendSignalCredibilityStats,
  type TrendSignalsProResult,
  DEFAULT_TREND_SIGNALS_OPTIONS,
  computeTrendSignalsPro,
} from "./suite/signals/trend-signals-pro";

export {
  type VwapResult,
  type EmaPackResult,
  computeAnchoredVwap,
  computeEmaPack,
} from "./suite/volume/anchored-vwap";

export {
  type OrderFlowSession,
  type VirginPoc,
  type OrderFlowResult,
  computeOrderFlowSession,
} from "./suite/volume/order-flow-session";

export {
  type SmcBlock,
  type SmcOrderBlocksResult,
  computeSmcOrderBlocks,
} from "./suite/smc/order-blocks";

export {
  type LiquidityPoolSource,
  type LiquiditySweepStatus,
  type LiquiditySweepEvent,
  type LiquiditySweepResult,
  type SlExposureWarning,
  type ComputeLiquiditySweepsOptions,
  computeLiquiditySweeps,
  checkPositionSlExposure,
} from "./suite/smc/liquidity-sweeps";

export {
  type HtfLevels,
  computeHtfLevels,
} from "./suite/levels/htf-levels";

export {
  type AsiaRangeQuantile,
  type IctKillzone,
  computeIctKillzones,
} from "./suite/sessions/ict-killzones";

export {
  type MtfTimeframeStatus,
  type MtfDashboardResult,
  type MtfDashboardOptions,
  computeMtfDashboard,
} from "./suite/dashboard/mtf-dashboard";
