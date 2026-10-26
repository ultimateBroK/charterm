/**
 * Key Levels & Order Flow + Trend Signals Pro [ADHD Pro Engine]
 * Pure TypeScript port of indicator.pine
 * 
 * Re-exports submodules from lib/forex/indicators/adhd/ for clean code separation.
 */

export {
  type AdhdBar,
  getBarTime,
  getVnDayKey,
  getVnWeekKey,
} from "./adhd/types";

export {
  f_supersmoother,
  computeAtr,
  computeHighest,
  computeLowest,
} from "./adhd/filters/supersmoother";

export {
  type TwinTrendOptions,
  type TwinTrendResult,
  computeTwinTrendVolatility,
} from "./adhd/volatility/twin-trend";

export {
  type ProTradeOptions,
  type ActiveTrade,
  type SignalPerformance,
  type SignalMarker,
  type TargetHitMarker,
  type ProTradeSimulationResult,
  simulateProTradePlan,
} from "./adhd/simulation/pro-trade-plan";

export {
  type VwapResult,
  type EmaPackResult,
  computeAnchoredVwap,
  computeEmaPack,
} from "./adhd/volume/anchored-vwap";

export {
  type OrderFlowSession,
  type VirginPoc,
  type OrderFlowResult,
  computeOrderFlowSession,
} from "./adhd/volume/order-flow-session";

export {
  type SmcBlock,
  type SmcOrderBlocksResult,
  computeSmcOrderBlocks,
} from "./adhd/smc/order-blocks";

export {
  type HtfLevels,
  computeHtfLevels,
} from "./adhd/levels/htf-levels";

export {
  type IctKillzone,
  computeIctKillzones,
} from "./adhd/sessions/ict-killzones";

export {
  type MtfTimeframeStatus,
  type MtfDashboardResult,
  type MtfDashboardOptions,
  computeMtfDashboard,
} from "./adhd/dashboard/mtf-dashboard";
