import type {
  Candle,
  PriceLevel,
} from "@/lib/charts/types";
import type { IndicatorVisibility } from "@/lib/desk/indicator-profiles";
import type { IndicatorParams } from "@/lib/desk/indicator-params";
import type { ChartCalmMode } from "@/lib/desk/chart-calm-mode";
import type { DeskIndicatorSuite, DeskSeriesIndicators } from "@/lib/desk/types";
import type { DeskSmcResponse } from "@/lib/desk/smc";
import type { LiquiditySweepResult } from "@/lib/forex/indicators/suite-engine";
import type { computeReachableCorridor } from "@/lib/desk/zone-scoring";

// 1. Clean levels builder

export type CleanLevelsOptions = {
  suite?: DeskIndicatorSuite;
  pivot?: {
    history?: Array<{
      levels: Record<string, number>;
      startTs?: number;
      endTs?: number;
    }>;
    current?: Record<string, number>;
  } | null;
  indicators: IndicatorVisibility;
  currentPrice?: number;
};

/**
 * Builds indicator suite horizontal price levels according to indicator.pine:
 * - HTF Key Levels: PDH/PDL (#D97706), 2D H/L (#7E22CE), PWH/PWL (#2563EB)
 * - Order Flow: Session POC (#EF4444), VAH (#3B82F6), VAL (#10B981), vPOC (#F59E0B)
 * - Multi-Timeframe Pivots: P (#FB8C00), R1-R5 (#0077FF), S1-S5 (#FF1100)
 * - ProTrade Risk/Reward Lines: Entry, SL, TP1, TP2, TP3
 */
export function buildCleanLevels(_options: CleanLevelsOptions): PriceLevel[] {
  // HTF Key Levels are rendered as Right Ray segments in buildCleanSegments (no full-screen horizontal lines)
  return [];
}

// 2. Clean boxes builder

export type CleanPivotData = {
  history?: Array<{
    periodKey: string;
    startTs: number;
    endTs: number;
    levels: {
      pivot: number;
      r1: number;
      r2: number;
      r3: number;
      s1: number;
      s2: number;
      s3: number;
      r4?: number;
      s4?: number;
      r5?: number;
      s5?: number;
    };
  }>;
  current?: Record<string, number>;
  pivot?: number;
  r1?: number;
  s1?: number;
  r2?: number;
  s2?: number;
  r3?: number;
  s3?: number;
  r4?: number;
  s4?: number;
  r5?: number;
  s5?: number;
  basis?: {
    periodKey?: string;
    high?: number;
    low?: number;
    close?: number;
  };
};

export type HistoricalPivotZone = {
  id: string;
  top: number;
  bottom: number;
  center: number;
  startTs: number;
  endTs: number;
  hitCount: number;
  periodCount: number;
  periodKeys: string[];
  levelKeys: string[];
  glowIntensity: number;
  alignsWithCurrent: boolean;
};

export type CleanBoxesSmcData = {
  fvg?: Array<{
    direction: "bull" | "bear";
    top: number;
    bottom: number;
    ce?: number;
    mitigated: boolean;
    qualified?: boolean;
    timestamp?: number;
  }>;
  mtf?: {
    htfBias?: string;
    ltfBias?: string;
    confluence?: string;
  };
};

export type CleanBoxesOptions = {
  suite?: DeskIndicatorSuite;
  smcData?: CleanBoxesSmcData | null;
  srData?: DeskSeriesIndicators["sr"] | null;
  pivot?: CleanPivotData | null;
  indicators: IndicatorVisibility;
  candles?: Candle[];
  currentPrice?: number;
  atrValue?: number;
  symbol?: string;
  dataSource?: string | null;
  locale?: "vi" | "en";
  timeframe?: string;
  decimals?: number;
  nowMs?: number;
  activePositionPrices?: number[];
  isDark?: boolean;
  indicatorParams?: IndicatorParams;
  calmMode?: Partial<ChartCalmMode>;
  /** Chart-level Market Breaks toggle (overrides legacy indicators.breaks when set) */
  showMarketBreaks?: boolean;
  showMarketBreakLabels?: boolean;
};

export type ProximityScale = {
  currentPrice: number;
  highlightDist: number;
  fadeDist: number;
};


export type SmcTaggedBlock = {
  top: number;
  bottom: number;
  startTime: number;
  endTime: number;
  mitigated: boolean;
  isBreaker: boolean;
  qualityScore?: number;
  displacement?: boolean;
  hasFvg?: boolean;
};


export type CleanMarkersOptions = {
  suite?: DeskIndicatorSuite;
  indicators: IndicatorVisibility;
  liquiditySweeps?: LiquiditySweepResult | null;
  isDark?: boolean;
};

export type CleanLinesOptions = {
  suite?: DeskIndicatorSuite;
  indicators: IndicatorVisibility;
  candles?: Candle[];
  isDark?: boolean;
  indicatorParams?: IndicatorParams;
  calmMode?: Partial<ChartCalmMode>;
};

export type CleanSegmentsOptions = {
  suite?: DeskIndicatorSuite;
  pivot?: CleanPivotData | null;
  indicators?: IndicatorVisibility;
  candles?: Candle[];
  currentPrice?: number;
  atrValue?: number;
  decimals?: number;
  symbol?: string;
  timeframe?: string;
  structureEvents?: DeskSmcResponse["structure"] | null;
  swings?: DeskSmcResponse["swings"] | null;
  premiumDiscount?: DeskSmcResponse["premiumDiscount"] | null;
  liquidity?: unknown;
  liquiditySweeps?: LiquiditySweepResult | null;
  locale?: "vi" | "en";
  activePositionPrices?: number[];
  isDark?: boolean;
  indicatorParams?: IndicatorParams;
  calmMode?: Partial<ChartCalmMode>;
  /** Chart-level Market Breaks toggle (overrides legacy indicators.breaks when set) */
  showMarketBreaks?: boolean;
  showMarketBreakLabels?: boolean;
};

export type CleanPolylinesOptions = {
  swings?: unknown;
  indicators?: IndicatorVisibility;
  candles?: Candle[];
};


export type CleanBandsOptions = {
  lines?: Array<{
    key: string;
    data: Array<{ time: number; value: number }>;
  }>;
  indicators?: IndicatorVisibility;
  isDark?: boolean;
  indicatorParams?: IndicatorParams;
};


export type BoxBuildContext = {
  options: CleanBoxesOptions;
  isDark: boolean;
  lastCandle: Candle | undefined;
  barStepSec: number;
  currentChartTime: number;
  proxScale: ProximityScale | null;
  corridor: ReturnType<typeof computeReachableCorridor>;
  isEn: boolean;
  confluenceLevels: number[];
  smcConfluenceBands: Array<{ bottom: number; top: number }>;
};
