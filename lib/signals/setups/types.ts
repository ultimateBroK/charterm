import type { OhlcBar } from "@/lib/forex/analyze";
import type { PriceActionAnalysis } from "@/lib/forex/price-action";
import type { FvgZone, OrderBlockZone, SmcAnalysisExtended } from "@/lib/forex/smc";

export type PriceActionSetupType =
  | "trend_pullback"
  | "breakout_retest"
  | "liquidity_sweep_reversal"
  | "range_fade"
  | "false_breakout"
  | "smc_a_sequence"
  | "none";

export type ExecutionModel = "market_close" | "confirmation" | "limit_ce" | "retest";
export type ZoneFreshness = "untested" | "tested_once" | "tested_multiple";

export type CandidateSetup = {
  setup: PriceActionSetupType;
  direction: "buy" | "sell";
  entryPrice: number;
  entryMin: number;
  entryMax: number;
  stopLoss: number;
  takeProfit1: number;
  takeProfit2: number;
  zoneFreshness: ZoneFreshness;
  hasLiquiditySweepOrDol: boolean;
  invalidationEn: string;
  invalidationVi: string;
  notesVi: string[];
  notesEn: string[];
};

export type PriceActionSetupContext = {
  signalCandle: OhlcBar;
  prevBar: OhlcBar;
  confirmedBars: OhlcBar[];
  atr: number;
  atrBuffer: number;
  decimals: number;
  executionModel: ExecutionModel;
  htfBias: "bullish" | "bearish" | "neutral";
  recentHigh: number;
  recentLow: number;
  priorRangeHigh?: number;
  priorRangeLow?: number;
  priorTrapHigh?: number;
  priorTrapLow?: number;
  bslTarget: number;
  sslTarget: number;
  activeBullFvgs: FvgZone[];
  activeBearFvgs: FvgZone[];
  activeBullObs: OrderBlockZone[];
  activeBearObs: OrderBlockZone[];
  hasLowSweep: boolean;
  hasHighSweep: boolean;
  recentLowSweepLevel?: number;
  recentHighSweepLevel?: number;
  hasBullMss: boolean;
  hasBearMss: boolean;
  ltfPa: PriceActionAnalysis;
  ltfSmc: SmcAnalysisExtended;
};

export interface PriceActionSetupStrategy {
  readonly setupType: PriceActionSetupType;
  readonly priority: number;
  evaluate(context: PriceActionSetupContext): CandidateSetup[];
}
