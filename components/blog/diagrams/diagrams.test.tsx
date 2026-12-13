import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import React from "react";
import { renderToString } from "react-dom/server";
import { ActivityIcon } from "lucide-react";
import { MermaidDiagram } from "./mermaid-diagram";
import { LatexMath } from "./latex-math";
import { InteractiveSmcCandlestickChart } from "./interactive-smc-candlestick-chart";
import { BlogChartFrame } from "./blog-chart-frame";
import { NguyenSyCuongSlidev } from "../nguyen-sy-cuong-slidev";
import { AdministrativeSpeedChart } from "./charts/administrative-speed-chart";
import { CtqScoreDistributionChart } from "./charts/ctq-score-distribution-chart";
import { DemocraticTransitionChart } from "./charts/democratic-transition-chart";
import { EnergyMixChart } from "./charts/energy-mix-chart";
import { FourEnginesChart } from "./charts/four-engines-chart";
import { PersonaMatrixChart } from "./charts/persona-matrix-chart";
import { RegimeCollapseChart } from "./charts/regime-collapse-chart";
import { TransitInfrastructureChart } from "./charts/transit-infrastructure-chart";
import { VinfastDebtTimelineChart } from "./charts/vinfast-debt-timeline-chart";
import { VinhomesFinancialChart } from "./charts/vinhomes-financial-chart";
import { ViolenceCostChart } from "./charts/violence-cost-chart";
import { WallStreetBubbleEvolutionChart } from "./charts/wall-street-bubble-evolution-chart";
import { WallStreetLeverageChart } from "./charts/wall-street-leverage-chart";
import { IndicatorConfluenceSetupChart } from "./charts/indicator-confluence-setup-chart";
import { IndicatorLayerMatrixChart } from "./charts/indicator-layer-matrix-chart";
import { IndicatorExpectancyCurveChart } from "./charts/indicator-expectancy-curve-chart";
import { IqCapitalEodFreezeChart } from "./charts/iq-capital-eod-freeze-chart";
import { IqCapitalPayoutCapsChart } from "./charts/iq-capital-payout-caps-chart";
import { FuturesRiskUnitComparisonChart } from "./charts/futures-risk-unit-comparison-chart";
import { FuturesGoldCostComparisonChart } from "./charts/futures-gold-cost-comparison-chart";
import { Futures25kPassTrajectoryChart } from "./charts/futures-25k-pass-trajectory-chart";
import { XauusdVolatilityRegimeChart } from "./charts/xauusd-volatility-regime-chart";
import { XauusdRealPullbackSetupChart } from "./charts/xauusd-real-pullback-setup-chart";
import { XauusdRealSweepSetupChart } from "./charts/xauusd-real-sweep-setup-chart";
import { XauusdRealRangeVwapChart } from "./charts/xauusd-real-range-vwap-chart";
import { PropFourWayDrawdownFloorChart } from "./charts/prop-four-way-drawdown-floor-chart";
import { PropFourWayDailyFloorChart } from "./charts/prop-four-way-daily-floor-chart";
import { PropFourWayCostAndTrustChart } from "./charts/prop-four-way-cost-and-trust-chart";
import { E8MarketsDrawdownMechanicsChart } from "./charts/e8-markets-drawdown-mechanics-chart";
import { E8MarketsPayoutBufferChart } from "./charts/e8-markets-payout-buffer-chart";
import { E8MarketsCostMatrixChart } from "./charts/e8-markets-cost-matrix-chart";
import { EquityEdgeDrawdownMechanicsChart } from "./charts/equity-edge-drawdown-mechanics-chart";
import { HypernovaDrawdownMechanicsChart } from "./charts/hypernova-drawdown-mechanics-chart";
import { HypernovaTierPassrateChart } from "./charts/hypernova-tier-passrate-chart";
import { PlaybookExpectancyRrChart } from "./charts/playbook-expectancy-rr-chart";
import { PlaybookDcaHazardChart } from "./charts/playbook-dca-hazard-chart";
import { PlaybookLosingStreakChart } from "./charts/playbook-losing-streak-chart";
import { SimplifyIndicatorOverloadChart } from "./charts/simplify-indicator-overload-chart";
import { StrategyFamilyExpectancyChart } from "./charts/strategy-family-expectancy-chart";
import { ExecutionModelKillzoneChart } from "./charts/execution-model-killzone-chart";
import { OrderBookSrSmcMechanicsChart } from "./charts/order-book-sr-smc-mechanics-chart";
import { VolumeProfileNodeMechanicsChart } from "./charts/volume-profile-node-mechanics-chart";
import { DeltaAbsorptionVsBreakoutChart } from "./charts/delta-absorption-vs-breakout-chart";
import { FibonacciPivotRegimeTouchChart } from "./charts/fibonacci-pivot-regime-touch-chart";
import { FibonacciPivotPlaceboAndBacktestChart } from "./charts/fibonacci-pivot-placebo-and-backtest-chart";
import { RustMigrationComputeSpeedupChart } from "./charts/rust-migration-compute-speedup-chart";
import { RustMigrationServerFootprintChart } from "./charts/rust-migration-server-footprint-chart";

describe("Blog diagram components (SSR safety & PanelUI compliance)", () => {
  it("renders MermaidDiagram SSR placeholder without touching window/document", () => {
    const html = renderToString(
      <MermaidDiagram
        title="Order Flow"
        chart="graph TD; A[Sweep]-->B[CHoCH];"
        description="SMC sequence"
      />,
    );
    expect(html).toContain("Order Flow");
    expect(html).toContain("SMC sequence");
  });

  it("MermaidDiagram adapts to active theme (light/dark) instead of hardcoding dark text on light card", () => {
    const src = readFileSync(
      join(process.cwd(), "components/blog/diagrams/mermaid-diagram.tsx"),
      "utf8",
    );
    expect(src).toContain("useTheme");
    expect(src).toContain("resolvedTheme");
  });

  it("renders LatexMath SSR fallback cleanly without crashing", () => {
    const html = renderToString(
      <LatexMath
        title="Equilibrium"
        math="CE = \frac{H + L}{2}"
        description="50% midpoint"
      />,
    );
    expect(html).toContain("Equilibrium");
    expect(html).toContain("50% midpoint");
  });

  it("renders InteractiveSmcCandlestickChart using valid CandlestickChart colors and 4-decimal formatting", () => {
    const html = renderToString(<InteractiveSmcCandlestickChart />);
    expect(html).toContain("EUR/USD");
    expect(html).toContain("BSL/SSL");
    expect(html).toContain("FVG CE");
    expect(html).not.toContain("Lightweight Charts");
    expect(html).not.toContain('stroke="bear"');
    expect(html).not.toContain('stroke="warn"');

    const src = readFileSync(
      join(process.cwd(), "components/blog/diagrams/interactive-smc-candlestick-chart.tsx"),
      "utf8",
    );
    expect(src).toContain('color="destructive"');
    expect(src).toContain('color="warning"');
    expect(src).toContain(".toFixed(4)");
    expect(src).not.toContain('color="bear"');
    expect(src).not.toContain('color="warn"');
  });

  it("renders BlogChartFrame with PanelUI Frame and semantic tone", () => {
    const html = renderToString(
      <BlogChartFrame
        title="Khung biểu đồ"
        description="Mô tả ngắn"
        icon={ActivityIcon}
        badge="PANELUI"
        tone="info"
      >
        <div>Nội dung</div>
      </BlogChartFrame>,
    );
    expect(html).toContain('data-slot="frame"');
    expect(html).toContain("Khung biểu đồ");
    expect(html).toContain("PANELUI");
  });

  it("renders NguyenSyCuongSlidev with PanelUI Frame, Toolbar, and Progress", () => {
    const html = renderToString(<NguyenSyCuongSlidev />);
    expect(html).toContain('data-slot="frame"');
    expect(html).toContain('data-slot="toolbar"');
    expect(html).toContain('role="progressbar"');
    expect(html).toContain('data-slot="button-group"');
    expect(html).toContain("Slidev Deck");
    expect(html).not.toContain("bg-slate-950");
  });

  it("renders all 13 blog charts with PanelUI Frame under SSR without crashing", () => {
    const tabbedCharts = [
      { name: "CtqScoreDistributionChart", el: <CtqScoreDistributionChart /> },
      { name: "RegimeCollapseChart", el: <RegimeCollapseChart /> },
      { name: "ViolenceCostChart", el: <ViolenceCostChart /> },
      { name: "AdministrativeSpeedChart", el: <AdministrativeSpeedChart /> },
      { name: "DemocraticTransitionChart", el: <DemocraticTransitionChart /> },
      { name: "FourEnginesChart", el: <FourEnginesChart /> },
      { name: "PersonaMatrixChart", el: <PersonaMatrixChart /> },
    ];
    for (const item of tabbedCharts) {
      const html = renderToString(item.el);
      expect(html).toContain('data-slot="frame"');
      expect(html).toContain('data-slot="tabs"');
    }

    const staticCharts = [
      <EnergyMixChart key="energy" />,
      <TransitInfrastructureChart key="transit" />,
      <VinfastDebtTimelineChart key="vinfast" />,
      <VinhomesFinancialChart key="vinhomes" />,
      <WallStreetBubbleEvolutionChart key="bubble" />,
      <WallStreetLeverageChart key="leverage" />,
    ];
    for (const el of staticCharts) {
      const html = renderToString(el);
      expect(html).toContain('data-slot="frame"');
    }
  });

  it("renders indicator confluence blog charts with PanelUI Frame and CandlestickChart under SSR", () => {
    const setupHtml = renderToString(<IndicatorConfluenceSetupChart />);
    expect(setupHtml).toContain('data-slot="frame"');
    expect(setupHtml).toContain("XAU/USD");
    expect(setupHtml).toContain("2638.50");

    const matrixHtml = renderToString(<IndicatorLayerMatrixChart />);
    expect(matrixHtml).toContain('data-slot="frame"');
    expect(matrixHtml).toContain("CONFLUENCE");

    const expectancyHtml = renderToString(<IndicatorExpectancyCurveChart />);
    expect(expectancyHtml).toContain('data-slot="frame"');
    expect(expectancyHtml).toContain("EXPECTANCY");
  });

  it("renders IQ Capital blog charts with PanelUI Frame under SSR", () => {
    const eodHtml = renderToString(<IqCapitalEodFreezeChart />);
    expect(eodHtml).toContain('data-slot="frame"');
    expect(eodHtml).toContain("EOD TRAILING");
    expect(eodHtml).toContain("$100.000");

    const capsHtml = renderToString(<IqCapitalPayoutCapsChart />);
    expect(capsHtml).toContain('data-slot="frame"');
    expect(capsHtml).toContain("TRẦN PAYOUT 5 CHU KỲ");
    expect(capsHtml).toContain("$8.550");
  });

  it("renders Futures CFD XAUUSD transition guide charts with PanelUI Frame under SSR", () => {
    const riskHtml = renderToString(<FuturesRiskUnitComparisonChart />);
    expect(riskHtml).toContain('data-slot="frame"');
    expect(riskHtml).toContain("VỐN RỦI RO THỰC · $25K");
    expect(riskHtml).toContain("$65,3 ($49)");

    const costHtml = renderToString(<FuturesGoldCostComparisonChart />);
    expect(costHtml).toContain('data-slot="frame"');
    expect(costHtml).toContain("CHI PHÍ MA SÁT · 0,10 LOT VS 1 MGC");
    expect(costHtml).toContain("$200 / 100 lệnh");

    const passHtml = renderToString(<Futures25kPassTrajectoryChart />);
    expect(passHtml).toContain('data-slot="frame"');
    expect(passHtml).toContain("LỘ TRÌNH PASS $25K STANDARD");
    expect(passHtml).toContain("$26.875");
  });

  it("renders XAUUSD fundamentals real-chart guide charts with PanelUI Frame and CandlestickChart under SSR", () => {
    const volHtml = renderToString(<XauusdVolatilityRegimeChart />);
    expect(volHtml).toContain('data-slot="frame"');
    expect(volHtml).toContain("$107,99");
    expect(volHtml).toContain("$163,05");

    const pullbackHtml = renderToString(<XauusdRealPullbackSetupChart />);
    expect(pullbackHtml).toContain('data-slot="frame"');
    expect(pullbackHtml).toContain("3658.55");
    expect(pullbackHtml).toContain("Combo 1");

    const sweepHtml = renderToString(<XauusdRealSweepSetupChart />);
    expect(sweepHtml).toContain('data-slot="frame"');
    expect(sweepHtml).toContain("3570.78");
    expect(sweepHtml).toContain("Combo 2");

    const rangeHtml = renderToString(<XauusdRealRangeVwapChart />);
    expect(rangeHtml).toContain('data-slot="frame"');
    expect(rangeHtml).toContain("3566.59");
    expect(rangeHtml).toContain("Combo 3");
  });

  it("renders 4-way prop firm playbook charts with PanelUI Frame under SSR", () => {
    const floorHtml = renderToString(<PropFourWayDrawdownFloorChart />);
    expect(floorHtml).toContain('data-slot="frame"');
    expect(floorHtml).toContain("4 KIỂU SÀN TỔNG");
    expect(floorHtml).toContain("$90.000");

    const dailyHtml = renderToString(<PropFourWayDailyFloorChart />);
    expect(dailyHtml).toContain('data-slot="frame"');
    expect(dailyHtml).toContain("2 HỌ CÔNG THỨC SÀN NGÀY");
    expect(dailyHtml).toContain("$3.350");

    const costHtml = renderToString(<PropFourWayCostAndTrustChart />);
    expect(costHtml).toContain('data-slot="frame"');
    expect(costHtml).toContain("PHÍ TRÊN MỖI $1.000 VỐN CHỊU LỖ");
    expect(costHtml).toContain("$26,3");
  });

  it("renders E8 Markets research charts with PanelUI Frame under SSR", () => {
    const ddHtml = renderToString(<E8MarketsDrawdownMechanicsChart />);
    expect(ddHtml).toContain('data-slot="frame"');
    expect(ddHtml).toContain("LOSS LEVEL");
    expect(ddHtml).toContain("$100K");

    const bufferHtml = renderToString(<E8MarketsPayoutBufferChart />);
    expect(bufferHtml).toContain('data-slot="frame"');
    expect(bufferHtml).toContain("50/50 BUFFER");
    expect(bufferHtml).toContain("$5.750");

    const costHtml = renderToString(<E8MarketsCostMatrixChart />);
    expect(costHtml).toContain('data-slot="frame"');
    expect(costHtml).toContain("USD / $1K VỐN");
    expect(costHtml).toContain("$4,88/$1K");
  });

  it("renders Equity Edge research chart with PanelUI Frame under SSR", () => {
    const ddHtml = renderToString(<EquityEdgeDrawdownMechanicsChart />);
    expect(ddHtml).toContain('data-slot="frame"');
    expect(ddHtml).toContain("EQUITY HIGH-WATER MARK");
    expect(ddHtml).toContain("$103.550");
    expect(ddHtml).toContain("$102.460");
  });

  it("renders Hypernova research charts with PanelUI Frame under SSR", () => {
    const ddHtml = renderToString(<HypernovaDrawdownMechanicsChart />);
    expect(ddHtml).toContain('data-slot="frame"');
    expect(ddHtml).toContain("RULEBOOK v1.6");
    expect(ddHtml).toContain("$47.000");

    const passHtml = renderToString(<HypernovaTierPassrateChart />);
    expect(passHtml).toContain('data-slot="frame"');
    expect(passHtml).toContain("ON-CHAIN STATS");
    expect(passHtml).toContain("30,7%");
  });

  it("renders Price Action Playbook 2026 charts with PanelUI Frame under SSR", () => {
    const expHtml = renderToString(<PlaybookExpectancyRrChart />);
    expect(expHtml).toContain('data-slot="frame"');
    expect(expHtml).toContain("MỤC 8.2");
    expect(expHtml).toContain("+0,35R");

    const dcaHtml = renderToString(<PlaybookDcaHazardChart />);
    expect(dcaHtml).toContain('data-slot="frame"');
    expect(dcaHtml).toContain("MỤC 8.7");
    expect(dcaHtml).toContain("10,75%");

    const streakHtml = renderToString(<PlaybookLosingStreakChart />);
    expect(streakHtml).toContain('data-slot="frame"');
    expect(streakHtml).toContain("MỤC 8.4");
    expect(streakHtml).toContain("92,0%");
  });

  it("renders SimplifyIndicatorOverloadChart with PanelUI Frame under SSR", () => {
    const html = renderToString(<SimplifyIndicatorOverloadChart />);
    expect(html).toContain('data-slot="frame"');
    expect(html).toContain("COGNITIVE LOAD");
    expect(html).toContain("Cowan");
  });

  it("renders S/R, Price Action & SMC research charts with PanelUI Frame under SSR", () => {
    const familyHtml = renderToString(<StrategyFamilyExpectancyChart />);
    expect(familyHtml).toContain('data-slot="frame"');
    expect(familyHtml).toContain("4 TÀI SẢN");
    expect(familyHtml).toContain("+0,28R");

    const execHtml = renderToString(<ExecutionModelKillzoneChart />);
    expect(execHtml).toContain('data-slot="frame"');
    expect(execHtml).toContain("XAUUSD EXECUTION");
    expect(execHtml).toContain("5,58%");

    const microHtml = renderToString(<OrderBookSrSmcMechanicsChart />);
    expect(microHtml).toContain('data-slot="frame"');
    expect(microHtml).toContain("SỔ LỆNH");
    expect(microHtml).toContain("+0,25 ATR");
  });

  it("renders Volume Profile and Delta orderflow charts with PanelUI Frame under SSR", () => {
    const vpHtml = renderToString(<VolumeProfileNodeMechanicsChart />);
    expect(vpHtml).toContain('data-slot="frame"');
    expect(vpHtml).toContain("VOLUME PROFILE");
    expect(vpHtml).toContain("HVN / VPOC");

    const deltaHtml = renderToString(<DeltaAbsorptionVsBreakoutChart />);
    expect(deltaHtml).toContain('data-slot="frame"');
    expect(deltaHtml).toContain("DELTA &amp; CVD");
    expect(deltaHtml).toContain("Absorption");
  });

  it("renders Fibonacci Pivot Point empirical charts with PanelUI Frame under SSR", () => {
    const regimeHtml = renderToString(<FibonacciPivotRegimeTouchChart />);
    expect(regimeHtml).toContain('data-slot="frame"');
    expect(regimeHtml).toContain("3.106 NGÀY XAUUSD");
    expect(regimeHtml).toContain("90,9%");

    const backtestHtml = renderToString(<FibonacciPivotPlaceboAndBacktestChart />);
    expect(backtestHtml).toContain('data-slot="frame"');
    expect(backtestHtml).toContain("46.239 NẾN XAUUSD");
    expect(backtestHtml).toContain("PF 1,24");
  });

  it("renders Rust migration benchmark charts with PanelUI Frame under SSR", () => {
    const computeHtml = renderToString(<RustMigrationComputeSpeedupChart />);
    expect(computeHtml).toContain('data-slot="frame"');
    expect(computeHtml).toContain("FFI &amp; CLI");
    expect(computeHtml).toContain("1.580×");

    const serverHtml = renderToString(<RustMigrationServerFootprintChart />);
    expect(serverHtml).toContain('data-slot="frame"');
    expect(serverHtml).toContain("50 REQUEST WARM");
    expect(serverHtml).toContain("570×");
  });
});
