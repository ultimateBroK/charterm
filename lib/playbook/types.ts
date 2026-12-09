import type { OhlcBar } from "@/lib/forex/analyze";
import type { PriceActionPattern } from "@/lib/forex/price-action";
import type {
  PriceActionScorecardResult,
  ScorecardItem,
  ZoneFreshness,
} from "@/lib/forex/price-action-scorecard";
import type { NewsEventLite } from "@/lib/signals/news-window";
import type {
  ExecutionModel,
  ExecutionStatus,
  PriceActionSetupType,
  PriceActionSignal,
} from "@/lib/signals/price-action-engine";
import type {
  BacktestTrade,
  PriceActionBacktestResult,
  SetupStat,
} from "@/lib/signals/price-action-backtester";
import type { PlaybookAuditAnalytics } from "@/lib/signals/backtest-analytics";
import type {
  SignalStatsSummary,
  TrackedSignalView,
} from "@/lib/signals/signal-lifecycle";

export type PlaybookStageStatus = "pass" | "warn" | "fail";

export interface PlaybookMetricItem {
  id: string;
  labelVi: string;
  labelEn: string;
  value: string;
  subvalueVi?: string;
  subvalueEn?: string;
  tone?: "positive" | "warning" | "negative" | "neutral";
}

export interface PlaybookStageReport {
  stageNumber: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;
  id:
    | "structure_dealing_range"
    | "poi_liquidity"
    | "candle_anatomy"
    | "session_killzone_news"
    | "core_setups_execution"
    | "patience_scorecard"
    | "sizing_sl_anti_dca"
    | "backtest_mae_mfe";
  playbookSection: string;
  playbookSectionEn?: string;
  titleVi: string;
  titleEn: string;
  questionVi: string;
  questionEn: string;
  verdictVi: string;
  verdictEn: string;
  status: PlaybookStageStatus;
  statusLabelVi: string;
  statusLabelEn: string;
  metrics: PlaybookMetricItem[];
  commonMistakeVi: string;
  commonMistakeEn: string;
  fixAdviceVi: string;
  fixAdviceEn: string;
}

export interface StructureBreakChecklistItem {
  id: string;
  questionVi: string;
  questionEn: string;
  passed: boolean;
  detailVi: string;
  detailEn: string;
}

export interface PlaybookStructureStageDetail {
  htfTimeframe: string;
  ltfTimeframe: string;
  htfBias: "bullish" | "bearish" | "neutral";
  ltfBias: "bullish" | "bearish" | "neutral";
  htfStructureLabelVi: string;
  htfStructureLabelEn: string;
  ltfStructureLabelVi: string;
  ltfStructureLabelEn: string;
  lastBreakType: "BOS" | "CHoCH" | "MSS" | "NONE";
  lastBreakDirection: "bull" | "bear" | "none";
  lastBreakLevel: number | null;
  lastBreakOriginTimestamp?: number | null;
  lastBreakTimestamp?: number | null;
  dealingRangeLow: number;
  dealingRangeHigh: number;
  equilibrium: number;
  currentPrice: number;
  positionInRangePct: number;
  zone: "discount" | "premium" | "equilibrium";
  zoneRecommendationVi: string;
  zoneRecommendationEn: string;
  ote618: number;
  ote705: number;
  ote79: number;
  inOteZone: boolean;
  structureChecklistScore: number;
  structureChecklist: StructureBreakChecklistItem[];
}

export interface PlaybookPoiZoneItem {
  id: string;
  kind: "OB" | "FVG" | "OB_FVG_CONFLUENCE" | "PDH_PDL" | "ROUND_NUMBER" | "LIQUIDITY_POOL";
  direction: "bull" | "bear" | "neutral";
  labelVi: string;
  labelEn: string;
  low: number;
  high: number;
  midpoint: number; // CE (50%) or Mean Threshold (50%) or exact level
  freshness: ZoneFreshness;
  freshnessScore: number; // 2 = untested, 1 = tested_once, 0 = tested_multiple
  freshnessLabelVi: string;
  freshnessLabelEn: string;
  distancePoints: number;
  noteVi: string;
  noteEn: string;
  originTimestamp?: number;
  endTimestamp?: number;
  mitigated?: boolean;
}

export interface PlaybookPoiStageDetail {
  activeZones: PlaybookPoiZoneItem[]; // Capped at max 7 zones per Section 4.2 & 4.5
  totalZonesCount: number;
  pdh: number;
  pdl: number;
  nearestRoundNumbers: number[];
  bslTarget: number;
  sslTarget: number;
  hasLiquiditySweep: boolean;
  sweepType: "sweep_high" | "sweep_low" | "none";
  sweepDetailVi: string;
  sweepDetailEn: string;
  bestZoneFreshness: ZoneFreshness;
}

export interface PlaybookCandleStageDetail {
  open: number;
  high: number;
  low: number;
  close: number;
  range: number;
  atr14: number;
  rangeToAtr: number;
  regime: "compression" | "normal" | "displacement";
  regimeLabelVi: string;
  regimeLabelEn: string;
  closeThird: "top_third" | "bottom_third" | "middle_third";
  closeThirdLabelVi: string;
  closeThirdLabelEn: string;
  upperWickPct: number;
  lowerWickPct: number;
  maxWickPct: number;
  isPinbarRejection: boolean;
  leavesFvgImbalance: boolean;
  patterns: PriceActionPattern[];
}

export interface PlaybookKillzoneWindowStatus {
  id: string;
  label: string;
  nyHours: string;
  vnHours: string;
  vnStartMin?: number;
  vnEndMin?: number;
  active: boolean;
  noteVi: string;
  noteEn: string;
}

export interface PlaybookSilverBulletStatus {
  id: string;
  label: string;
  nyHours: string;
  vnHours: string;
  active: boolean;
}

export interface PlaybookTimingStageDetail {
  timestamp: number;
  vnTimeFormatted: string;
  nyTimeFormatted: string;
  nyDstAbbr?: "EST" | "EDT";
  isNyDst?: boolean;
  isInKillzone: boolean;
  activeKillzoneLabel: string | null;
  killzones: PlaybookKillzoneWindowStatus[];
  isInSilverBullet: boolean;
  activeSilverBulletLabel: string | null;
  silverBullets: PlaybookSilverBulletStatus[];
  hasHighImpactNewsSoon: boolean;
  upcomingNewsEvent?: NewsEventLite;
  minutesToNews?: number;
  atr14: number;
  slSpreadBuffer: number; // 0.15 * ATR(14) per Section 5.2 & 7.1
  estimatedSpreadPoints: number;
}

export interface PlaybookSetupEvaluationRow {
  setup: Exclude<PriceActionSetupType, "none">;
  section: string;
  nameVi: string;
  nameEn: string;
  matched: boolean;
  direction: "buy" | "sell" | "wait";
  entryPrice: number;
  stopLoss: number;
  takeProfit1: number;
  takeProfit2: number;
  rrRatio: number;
  zoneFreshness: ZoneFreshness;
  score: number;
  grade: "A" | "B" | "C";
  reasonVi: string;
  reasonEn: string;
}

export interface PlaybookExecutionModelComparison {
  model: ExecutionModel;
  nameVi: string;
  nameEn: string;
  entryPrice: number;
  stopLoss: number;
  takeProfit1: number;
  rrRatio: number;
  prosVi: string;
  prosEn: string;
  consVi: string;
  consEn: string;
  recommended: boolean;
}

export interface PlaybookSetupStageDetail {
  primarySetup: PriceActionSetupType;
  primarySetupSection: string;
  primarySetupNameVi: string;
  primarySetupNameEn: string;
  executionModel: ExecutionModel;
  executionStatus: ExecutionStatus;
  isChased: boolean;
  chasedProgressPct: number;
  setups: PlaybookSetupEvaluationRow[];
  executionModels: PlaybookExecutionModelComparison[];
}

export interface SopChecklistQuestion {
  index: number;
  questionVi: string;
  questionEn: string;
  passed: boolean;
  ifNoActionVi: string;
  ifNoActionEn: string;
}

export interface PlaybookScorecardStageDetail {
  scorecard: PriceActionScorecardResult;
  sopChecklist: SopChecklistQuestion[];
  sopPassedCount: number;
  screenRules: Array<{
    index: number;
    ruleVi: string;
    ruleEn: string;
  }>;
}

export interface StopPlacementOption {
  id: "structure" | "atr" | "wick" | "poi";
  nameVi: string;
  nameEn: string;
  formulaVi: string;
  formulaEn: string;
  stopPrice: number;
  stopDistance: number;
  lotSize: number;
  rrToTp1: number;
}

export interface LotQuickLookupRow {
  accountBalance: number;
  riskPercent: number;
  riskUsd: number;
  lotsByStopDistance: Array<{
    stopDistance: number;
    stopLabel: string;
    lotSize: number;
  }>;
}

export interface DcaHazardRow {
  entryCount: number;
  labelVi: string;
  labelEn: string;
  latestEntryPrice: number;
  totalLots: number;
  averageEntryPrice: number;
  stopPrice: number;
  lossAtStopUsd: number;
  accountLossPct: number;
  exceedsDailyGuard: boolean;
}

export interface DcaTailScenarioRow {
  entryCount: number;
  scenarioVi: string;
  scenarioEn: string;
  adversePrice: number;
  lossUsd: number;
  accountLossPct: number;
}

export interface DcaHazardTableResult {
  symbol: string;
  direction: "buy" | "sell";
  accountBalance: number;
  plannedRiskPercent: number;
  plannedRiskUsd: number;
  initialEntryPrice: number;
  initialStopPrice: number;
  stopDistance: number;
  dcaStepDistance: number;
  lotPerEntry: number;
  rows: DcaHazardRow[];
  tailScenarios: DcaTailScenarioRow[];
}

export interface PlaybookSizingStageDetail {
  symbol: string;
  direction: "buy" | "sell";
  accountBalance: number;
  riskPercent: number;
  riskUsd: number;
  entryPrice: number;
  stopLoss: number;
  stopDistance: number;
  takeProfit1: number;
  takeProfit2: number;
  rrRatio: number;
  breakevenWinRatePct: number;
  expectancyAt45WrR: number;
  expectancyAt55WrR: number;
  recommendedLotSize: number;
  lossPerLotAtStop: number;
  unitLabel: string;
  stopPlacementOptions: StopPlacementOption[];
  quickLotTable: LotQuickLookupRow[];
  dcaHazard: DcaHazardTableResult;
}

export interface LosingStreakProbabilityRow {
  winRatePct: number;
  streak5Pct: number;
  streak8Pct: number;
  streak10Pct: number;
  streak12Pct: number;
}

export interface PlaybookOutcomeBreakdown {
  tp1ReachedCount: number;
  tp2HitCount: number;
  beHitCount: number;
  slHitCount: number;
  filledOrdersCount: number;
  invalidatedOrdersCount: number;
  chasedOrdersCount: number;
  expiredOrdersCount: number;
  tp1HitRatePct: number;
  tp2HitRatePct: number;
  beHitRatePct: number;
  slHitRatePct: number;
  fillRatePct: number;
}

export interface PlaybookAuditStageDetail {
  totalTrades: number;
  winTrades: number;
  lossTrades: number;
  winRatePct: number;
  expectancyR: number;
  profitFactor: number;
  maxDrawdownPct: number;
  netPnlUsd: number;
  returnPct: number;
  totalPnlR: number;
  avgBarsHeld: number;
  sampleCandles: number;
  periodStartMs: number | null;
  periodEndMs: number | null;
  avgMaePoints: number;
  avgMfePoints: number;
  maeToStopRatio: number;
  mfeToTpRatio: number;
  maeDiagnosticVi: string;
  maeDiagnosticEn: string;
  mfeDiagnosticVi: string;
  mfeDiagnosticEn: string;
  gradeDistribution: {
    gradeA: number;
    gradeB: number;
    gradeC: number;
    skippedTrades: number;
  };
  executableGradeACount: number;
  outcomeBreakdown: PlaybookOutcomeBreakdown;
  setupBreakdown: SetupStat[];
  losingStreakTable: LosingStreakProbabilityRow[];
  analytics: PlaybookAuditAnalytics;
  recentTrades: BacktestTrade[];
}

export interface PlaybookTopVerdict {
  question1DirectionVi: string;
  question1DirectionEn: string;
  question2ZoneVi: string;
  question2ZoneEn: string;
  question3ActionVi: string;
  question3ActionEn: string;
  grade: "A" | "B" | "C";
  totalScore: number;
  maxScore: number;
  verdictTitleVi: string;
  verdictTitleEn: string;
  verdictSummaryVi: string;
  verdictSummaryEn: string;
  executable: boolean;
  stance: "buy" | "sell" | "wait";
}

export interface PlaybookPipelineInput {
  symbol: string;
  timeframe?: string;
  htfTimeframe?: string;
  ltfBars: OhlcBar[];
  htfBars?: OhlcBar[];
  /** Deeper historical bars for the 100-trade historical proof audit */
  backtestLtfBars?: OhlcBar[];
  backtestHtfBars?: OhlcBar[];
  /** Skip the 100-trade backtest calculation for lightweight Cockpit telemetry */
  includeBacktest?: boolean;
  executionModel?: ExecutionModel;
  accountBalance?: number;
  riskPercent?: number;
  calendarEvents?: NewsEventLite[];
  now?: number;
}

export interface PlaybookTelemetryReport {
  symbol: string;
  timeframe: string;
  htfTimeframe: string;
  executionModel: ExecutionModel;
  accountBalance: number;
  riskPercent: number;
  currentPrice: number;
  decimals: number;
  confirmedBarTime: number;
  recentCandles?: OhlcBar[];
  topVerdict: PlaybookTopVerdict;
  stages: PlaybookStageReport[];
  stage1Structure: PlaybookStructureStageDetail;
  stage2Poi: PlaybookPoiStageDetail;
  stage3Candle: PlaybookCandleStageDetail;
  stage4Timing: PlaybookTimingStageDetail;
  stage5Setups: PlaybookSetupStageDetail;
  stage6Scorecard: PlaybookScorecardStageDetail;
  stage7Sizing: PlaybookSizingStageDetail;
  stage8Audit: PlaybookAuditStageDetail;
  signal: PriceActionSignal;
  backtest: PriceActionBacktestResult;
  trackedSignal?: TrackedSignalView | null;
  liveStats?: SignalStatsSummary;
}
