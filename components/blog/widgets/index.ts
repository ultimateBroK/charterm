import type { ComponentType } from "react";
import { AdministrativeSpeedChart } from "../diagrams/charts/administrative-speed-chart";
import { CtqScoreDistributionChart } from "../diagrams/charts/ctq-score-distribution-chart";
import { DeltaAbsorptionVsBreakoutChart } from "../diagrams/charts/delta-absorption-vs-breakout-chart";
import { DemocraticTransitionChart } from "../diagrams/charts/democratic-transition-chart";
import { E8MarketsCostMatrixChart } from "../diagrams/charts/e8-markets-cost-matrix-chart";
import { E8MarketsDrawdownMechanicsChart } from "../diagrams/charts/e8-markets-drawdown-mechanics-chart";
import { E8MarketsPayoutBufferChart } from "../diagrams/charts/e8-markets-payout-buffer-chart";
import { EquityEdgeDrawdownMechanicsChart } from "../diagrams/charts/equity-edge-drawdown-mechanics-chart";
import { ExecutionModelKillzoneChart } from "../diagrams/charts/execution-model-killzone-chart";
import { FibonacciPivotPlaceboAndBacktestChart } from "../diagrams/charts/fibonacci-pivot-placebo-and-backtest-chart";
import { FibonacciPivotRegimeTouchChart } from "../diagrams/charts/fibonacci-pivot-regime-touch-chart";
import { FourEnginesChart } from "../diagrams/charts/four-engines-chart";
import { Futures25kPassTrajectoryChart } from "../diagrams/charts/futures-25k-pass-trajectory-chart";
import { FuturesGoldCostComparisonChart } from "../diagrams/charts/futures-gold-cost-comparison-chart";
import { FuturesRiskUnitComparisonChart } from "../diagrams/charts/futures-risk-unit-comparison-chart";
import { GftTradersyard25kPayoutChart } from "../diagrams/charts/gft-tradersyard-25k-payout-chart";
import { GftTradersyard25kRiskChart } from "../diagrams/charts/gft-tradersyard-25k-risk-chart";
import { HypernovaDrawdownMechanicsChart } from "../diagrams/charts/hypernova-drawdown-mechanics-chart";
import { HypernovaTierPassrateChart } from "../diagrams/charts/hypernova-tier-passrate-chart";
import { IndicatorConfluenceSetupChart } from "../diagrams/charts/indicator-confluence-setup-chart";
import { InteractiveSmcCandlestickChart } from "../diagrams/interactive-smc-candlestick-chart";
import { TradersyardEodDrawdownChart } from "../diagrams/charts/tradersyard-eod-drawdown-chart";
import { TradersyardPayoutCycleChart } from "../diagrams/charts/tradersyard-payout-cycle-chart";
import { IqCapitalEodFreezeChart } from "../diagrams/charts/iq-capital-eod-freeze-chart";
import { IqCapitalPayoutCapsChart } from "../diagrams/charts/iq-capital-payout-caps-chart";
import { PropBudgetDrawdownCostChart } from "../diagrams/charts/prop-budget-drawdown-cost-chart";
import { PropBudgetFirmTierChart } from "../diagrams/charts/prop-budget-firm-tier-chart";
import { PropBudgetPayoutExpectancyChart } from "../diagrams/charts/prop-budget-payout-expectancy-chart";
import { PropFourWayCostAndTrustChart } from "../diagrams/charts/prop-four-way-cost-and-trust-chart";
import { PropFourWayDailyFloorChart } from "../diagrams/charts/prop-four-way-daily-floor-chart";
import { PropFourWayDrawdownFloorChart } from "../diagrams/charts/prop-four-way-drawdown-floor-chart";
import { IndicatorExpectancyCurveChart } from "../diagrams/charts/indicator-expectancy-curve-chart";
import { IndicatorLayerMatrixChart } from "../diagrams/charts/indicator-layer-matrix-chart";
import { Mt5EquityShadowChart } from "../diagrams/charts/mt5-equity-shadow-chart";
import { Mt5OvertradingCliffChart } from "../diagrams/charts/mt5-overtrading-cliff-chart";
import { Mt5SessionPnlChart } from "../diagrams/charts/mt5-session-pnl-chart";
import { OrderBookSrSmcMechanicsChart } from "../diagrams/charts/order-book-sr-smc-mechanics-chart";
import { PersonaMatrixChart } from "../diagrams/charts/persona-matrix-chart";
import { PhoenixPerpsFeeCompareChart } from "../diagrams/charts/phoenix-perps-fee-compare-chart";
import { PhoenixPerpsRiskGeometryChart } from "../diagrams/charts/phoenix-perps-risk-geometry-chart";
import { RegimeCollapseChart } from "../diagrams/charts/regime-collapse-chart";
import { RustMigrationComputeSpeedupChart } from "../diagrams/charts/rust-migration-compute-speedup-chart";
import { RustMigrationServerFootprintChart } from "../diagrams/charts/rust-migration-server-footprint-chart";
import { SessionConditionalPlaybookChart } from "../diagrams/charts/session-conditional-playbook-chart";
import { SessionHourlyVolatilityChart } from "../diagrams/charts/session-hourly-volatility-chart";
import { SessionReturnVsVolatilityChart } from "../diagrams/charts/session-return-vs-volatility-chart";
import { SimplifyIndicatorOverloadChart } from "../diagrams/charts/simplify-indicator-overload-chart";
import { StrategyFamilyExpectancyChart } from "../diagrams/charts/strategy-family-expectancy-chart";
import { ViolenceCostChart } from "../diagrams/charts/violence-cost-chart";
import { VolumeProfileNodeMechanicsChart } from "../diagrams/charts/volume-profile-node-mechanics-chart";
import { XauusdRealPullbackSetupChart } from "../diagrams/charts/xauusd-real-pullback-setup-chart";
import { XauusdRealRangeVwapChart } from "../diagrams/charts/xauusd-real-range-vwap-chart";
import { XauusdRealSweepSetupChart } from "../diagrams/charts/xauusd-real-sweep-setup-chart";
import { XauusdVolatilityRegimeChart } from "../diagrams/charts/xauusd-volatility-regime-chart";
import { BaTangSuspensionTimelineWidget } from "./ba-tang-suspension-timeline";
import { RustBenchTableWidget } from "./charterm-rust-bench-table";
import { GrandInquisitorExplorer, TransitionCaseStudyTabs } from "./con-nguoi-widgets";
import { CtqDefensesTabs } from "./ctq-defenses-tabs";
import { CuocDaiPhauStagesExplorer } from "./cuoc-dai-phau-stages-explorer";
import {
  GftTy25kSimulator,
  GftTyHiddenCostsGrid,
  GftTySummaryCardsGrid,
  GftTyVnLimitsGrid,
} from "./gft-ty-25k-widgets";
import {
  ConfluenceScorecardLab,
  IndicatorFourLayersGrid,
  IndicatorPresetsGrid,
  IndicatorRoutineCard,
} from "./indicator-confluence-widgets";
import {
  Mt5DisciplineCompareGrid,
  Mt5ScenarioSimulator,
  Mt5ThreePhasesGrid,
} from "./mt5-audit-widgets";
import { NyOrb10kCalculator } from "./ny-orb-10k-calculator";
import { Intraday10kSizingCalc } from "./intraday-10k-sizing-calc";
import { PhoenixFeeSimulator } from "./phoenix-fee-simulator";
import { SrSmcDiagnosisLab } from "./sr-smc-diagnosis-lab";
import { VolumeProfileDecisionLab } from "./volume-profile-decision-lab";
import { EquityEdgeSimulator } from "./equity-edge-simulator";
import { FibPivotCalculator } from "./fib-pivot-calculator";
import { SessionPlaybookLab } from "./session-playbook-lab";
import {
  ChonQuyAdvisorSimulator,
  ChonQuyStrategyGrid,
  ChonQuyTiersGrid,
} from "./chon-quy-widgets";
import { E8MarketsChecklistCard, E8MarketsSimulator } from "./e8-markets-widgets";
import {
  IqCapitalChecklistGrid,
  IqCapitalSimulator,
  IqCapitalStrikesGrid,
} from "./iq-capital-widgets";
import {
  ProprChallengeSimulator,
  ProprPassLifespanBars,
  ProprTrailingHwmWidget,
} from "./propr-hyperliquid-widgets";
import {
  TradersyardChecklistCard,
  TradersyardEodExamplesGrid,
  TradersyardSimulator,
  TradersyardSymbolsGrid,
} from "./tradersyard-futures-widgets";
import {
  HypernovaDrawdownCardsGrid,
  HypernovaMarketFeaturesGrid,
  HypernovaOverviewCardsGrid,
  HypernovaPayoutConditionsGrid,
  HypernovaRulesCompareGrid,
  HypernovaSimulator,
  HypernovaStatsCardsGrid,
} from "./hypernova-widgets";
import {
  TemplateAndLotPracticeLab,
  XauusdFiveStepChecklistCard,
  XauusdFourPillarsGrid,
  XauusdSetup1CompareGrid,
  XauusdSetup2StepsGrid,
  XauusdSetup3TradesGrid,
} from "./xauusd-real-chart-widgets";
import {
  FuturesChecklistCard,
  FuturesEodRulesGrid,
  FuturesMgcSizingSimulator,
  FuturesSampleTradeCard,
} from "./futures-cfd-xauusd-widgets";
import { DailyFloorSimulator } from "./prop-firm-4-way-widgets";
import {
  KhiBaoChuaCrisisTimeline,
  KhiBaoChuaEmpireDecayGrid,
  KhiBaoChuaJargonDecoder,
  KhiBaoChuaPlatoExplorer,
  KhiBaoChuaSourceFooter,
  KhiBaoChuaVoterBlocsGrid,
} from "./khi-bao-chua-widgets";
import {
  ChuHeoCuiBonoSimulator,
  ChuHeoJargonDecoder,
  ChuHeoPersonasExplorer,
  ChuHeoPowerCompareCard,
  ChuHeoTakeawaysAndFooter,
} from "./chu-heo-chan-cuu-widgets";
import {
  DigitalPrivacyChecklist,
  SesameCreditSimulator,
  TraiSucVatArchitectureCard,
  TraiSucVatRongchengTiersGrid,
  TraiSucVatThreePillarsGrid,
} from "./trai-suc-vat-widgets";
import {
  ZenClosingCards,
  ZenMindfulJournal,
  ZenPreMarketRitual,
  ZenPrinciplesGrid,
  ZenRainMatrix,
  ZenRatioCards,
  ZenRiskRitualGrid,
  ZenTrapFomoCard,
  ZenTrapFudCard,
  ZenTrapHerdCard,
} from "./zen-psychology-widgets";
import {
  AmdPhaseSwitcher,
  BosChochSweepTabs,
  BreakerMitigationCards,
  EquilibriumCalculator,
  FvgRebalanceSimulator,
  IdmSimulatorCard,
  IpdaDualEngineCards,
  LiquidityBslSslCards,
  MarketStructureTrapsList,
  MtfStructureNavigator,
  ObFourCriteriaGrid,
  SmcPreFlightChecklist,
  SweepReclaimSteps,
} from "./market-structure-widgets";
import { EnergyMixChart } from "../diagrams/charts/energy-mix-chart";
import { TransitInfrastructureChart } from "../diagrams/charts/transit-infrastructure-chart";
import { VinfastDebtTimelineChart } from "../diagrams/charts/vinfast-debt-timeline-chart";
import { VinhomesFinancialChart } from "../diagrams/charts/vinhomes-financial-chart";
import { WallStreetBubbleEvolutionChart } from "../diagrams/charts/wall-street-bubble-evolution-chart";
import { WallStreetLeverageChart } from "../diagrams/charts/wall-street-leverage-chart";
import {
  ThamHoaDigitalResistanceCard,
  ThamHoaFdiRiskCards,
  ThamHoaForecastScenarios,
  ThamHoaGenZCards,
  ThamHoaInjuryCompareGrid,
  ThamHoaInternationalCases,
  ThamHoaInvestigationTabs,
  ThamHoaRuleCompareGrid,
  ThamHoaSceneEvidenceGrid,
} from "./tham-hoa-cong-ly-widgets";
import {
  IndicatorDetoxSimulator,
  TinhGianProfilesGrid,
  TinhGianRulesGrid,
  TinhGianStepsList,
  TinhGianThreeLayersGrid,
} from "./tinh-gian-widgets";

export const BLOG_WIDGET_REGISTRY: Record<string, ComponentType> = {
  // Pilot: ba-tang-mien-tru-bo-luat-hinh-su-2026
  "ba-tang-suspension-timeline": BaTangSuspensionTimelineWidget,

  // Batch 1: charterm-rust-migration-benchmark-2026
  "rust-bench-table": RustBenchTableWidget,
  RustMigrationComputeSpeedupChart,
  RustMigrationServerFootprintChart,

  // Batch 1: tinh-gian-chi-bao-don-gian-hoa-doc-thi-truong-2026
  SimplifyIndicatorOverloadChart,
  IndicatorDetoxSimulator,
  TinhGianThreeLayersGrid,
  TinhGianProfilesGrid,
  TinhGianStepsList,
  TinhGianRulesGrid,

  // Batch 1: mt5-prop-journey-audit
  Mt5EquityShadowChart,
  Mt5OvertradingCliffChart,
  Mt5SessionPnlChart,
  Mt5ScenarioSimulator,
  Mt5ThreePhasesGrid,
  Mt5DisciplineCompareGrid,

  // Batch 1: indicator-confluence-guide
  IndicatorConfluenceSetupChart,
  IndicatorExpectancyCurveChart,
  IndicatorLayerMatrixChart,
  ConfluenceScorecardLab,
  IndicatorFourLayersGrid,
  IndicatorPresetsGrid,
  IndicatorRoutineCard,

  // Batch 1: gft-vs-tradersyard-25k
  GftTradersyard25kPayoutChart,
  GftTradersyard25kRiskChart,
  GftTy25kSimulator,
  GftTySummaryCardsGrid,
  GftTyHiddenCostsGrid,
  GftTyVnLimitsGrid,

  // Batch 2 (lightest first): ny-orb-fvg-orderflow-2026
  NyOrb10kCalculator,

  // Batch 3: con-nguoi, ctq, cuoc-dai-phau
  GrandInquisitorExplorer,
  TransitionCaseStudyTabs,
  RegimeCollapseChart,
  DemocraticTransitionChart,
  CtqScoreDistributionChart,
  CtqDefensesTabs,
  CuocDaiPhauStagesExplorer,
  FourEnginesChart,
  AdministrativeSpeedChart,

  // Batch 4: phoenix, sr-smc, volume-profile, intraday-10k
  PhoenixFeeSimulator,
  PhoenixPerpsFeeCompareChart,
  PhoenixPerpsRiskGeometryChart,
  SrSmcDiagnosisLab,
  ExecutionModelKillzoneChart,
  OrderBookSrSmcMechanicsChart,
  StrategyFamilyExpectancyChart,
  VolumeProfileDecisionLab,
  VolumeProfileNodeMechanicsChart,
  DeltaAbsorptionVsBreakoutChart,
  Intraday10kSizingCalc,

  // Batch 5: indicator-free, fib-pivot, equity-edge
  SessionPlaybookLab,
  SessionConditionalPlaybookChart,
  SessionHourlyVolatilityChart,
  SessionReturnVsVolatilityChart,
  FibPivotCalculator,
  FibonacciPivotRegimeTouchChart,
  FibonacciPivotPlaceboAndBacktestChart,
  EquityEdgeSimulator,
  EquityEdgeDrawdownMechanicsChart,

  // Batch 6: e8-markets, iq-capital, chon-quy
  E8MarketsSimulator,
  E8MarketsChecklistCard,
  E8MarketsCostMatrixChart,
  E8MarketsDrawdownMechanicsChart,
  E8MarketsPayoutBufferChart,
  IqCapitalSimulator,
  IqCapitalStrikesGrid,
  IqCapitalChecklistGrid,
  IqCapitalEodFreezeChart,
  IqCapitalPayoutCapsChart,
  ChonQuyAdvisorSimulator,
  ChonQuyTiersGrid,
  ChonQuyStrategyGrid,
  PropBudgetDrawdownCostChart,
  PropBudgetFirmTierChart,
  PropBudgetPayoutExpectancyChart,

  // Batch 7: propr-hyperliquid, tradersyard-futures, hypernova
  ProprChallengeSimulator,
  ProprTrailingHwmWidget,
  ProprPassLifespanBars,
  TradersyardSimulator,
  TradersyardEodDrawdownChart,
  TradersyardPayoutCycleChart,
  TradersyardEodExamplesGrid,
  TradersyardSymbolsGrid,
  TradersyardChecklistCard,
  HypernovaOverviewCardsGrid,
  HypernovaStatsCardsGrid,
  HypernovaTierPassrateChart,
  HypernovaSimulator,
  HypernovaDrawdownCardsGrid,
  HypernovaDrawdownMechanicsChart,
  HypernovaPayoutConditionsGrid,
  HypernovaMarketFeaturesGrid,
  HypernovaRulesCompareGrid,

  // Batch 8: xauusd-real-chart, futures-cfd-xauusd, prop-firm-4-way
  XauusdVolatilityRegimeChart,
  XauusdFourPillarsGrid,
  XauusdRealPullbackSetupChart,
  XauusdSetup1CompareGrid,
  XauusdRealSweepSetupChart,
  XauusdSetup2StepsGrid,
  XauusdRealRangeVwapChart,
  XauusdSetup3TradesGrid,
  TemplateAndLotPracticeLab,
  XauusdFiveStepChecklistCard,
  FuturesRiskUnitComparisonChart,
  FuturesMgcSizingSimulator,
  FuturesGoldCostComparisonChart,
  FuturesEodRulesGrid,
  Futures25kPassTrajectoryChart,
  FuturesSampleTradeCard,
  FuturesChecklistCard,
  PropFourWayDrawdownFloorChart,
  PropFourWayDailyFloorChart,
  DailyFloorSimulator,
  PropFourWayCostAndTrustChart,

  // Batch 9: khi-bao-chua, chu-heo-chan-cuu, trai-suc-vat
  KhiBaoChuaJargonDecoder,
  KhiBaoChuaPlatoExplorer,
  KhiBaoChuaCrisisTimeline,
  KhiBaoChuaEmpireDecayGrid,
  KhiBaoChuaVoterBlocsGrid,
  KhiBaoChuaSourceFooter,
  ViolenceCostChart,
  PersonaMatrixChart,
  ChuHeoJargonDecoder,
  ChuHeoPowerCompareCard,
  ChuHeoCuiBonoSimulator,
  ChuHeoPersonasExplorer,
  ChuHeoTakeawaysAndFooter,
  TraiSucVatThreePillarsGrid,
  SesameCreditSimulator,
  TraiSucVatRongchengTiersGrid,
  TraiSucVatArchitectureCard,
  DigitalPrivacyChecklist,

  // Last 2 single-file articles: zen-psychology, market-structure
  ZenRatioCards,
  ZenTrapFomoCard,
  ZenTrapHerdCard,
  ZenTrapFudCard,
  ZenPrinciplesGrid,
  ZenRainMatrix,
  ZenRiskRitualGrid,
  ZenPreMarketRitual,
  ZenMindfulJournal,
  ZenClosingCards,
  InteractiveSmcCandlestickChart,
  IpdaDualEngineCards,
  MtfStructureNavigator,
  BosChochSweepTabs,
  LiquidityBslSslCards,
  IdmSimulatorCard,
  ObFourCriteriaGrid,
  FvgRebalanceSimulator,
  BreakerMitigationCards,
  AmdPhaseSwitcher,
  SweepReclaimSteps,
  EquilibriumCalculator,
  MarketStructureTrapsList,
  SmcPreFlightChecklist,

  // Mega-article 1: tham-hoa-cong-ly-vu-an-nguyen-sy
  ThamHoaRuleCompareGrid,
  ThamHoaInternationalCases,
  ThamHoaInjuryCompareGrid,
  ThamHoaSceneEvidenceGrid,
  ThamHoaInvestigationTabs,
  ThamHoaGenZCards,
  ThamHoaDigitalResistanceCard,
  ThamHoaFdiRiskCards,
  ThamHoaForecastScenarios,

  // Mega-article 2: man-kich-bat-coc-thu-o-e-cuu-mot
  EnergyMixChart,
  TransitInfrastructureChart,
  VinfastDebtTimelineChart,
  VinhomesFinancialChart,

  // Mega-article 3: wall-street-co-may-san-xuat-khung
  WallStreetLeverageChart,
  WallStreetBubbleEvolutionChart,
};
