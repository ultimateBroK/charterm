import React from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "bun:test";
import { OpenPositionsTable } from "@/components/mt5/open-positions-table";
import { HistoryTradesTable } from "@/components/mt5/history-trades-table";
import { AccountSummaryCards } from "@/components/mt5/account-summary-cards";
import { I18nProvider } from "@/lib/i18n";
import { MOCK_DEMO_ACCOUNT, MOCK_DEMO_HISTORY, MOCK_DEMO_POSITIONS } from "@/lib/mt5/mock-data";
import { OverviewKpiBento } from "@/components/mt5/trading-overview/overview-kpi-bento";
import { DirectionBadge, PnlDisplay, VolumeDisplay, PipDisplay, MetricCell } from "@/components/trading/trading-atoms";
import { TradingTable } from "@/components/trading/trading-table";
import { SvgReplayViewer, isExitLabelOverlapping } from "@/components/trading/dialogs/svg-replay-viewer";
import { MetricBadgeStrip } from "@/components/trading/dialogs/metric-badge-strip";
import { ConfigCard, ConfigStatusBanner } from "@/components/ui/config-card";
import { McpConfigPanel } from "@/components/mt5/mcp-config-panel";
import { TelegramConfigPanel } from "@/components/mt5/telegram-config-panel";
import { TradingOverviewCard } from "@/components/mt5/trading-overview-card";
import { TradingRadarCards } from "@/components/mt5/trading-radar-cards";
import { PnlRiskStrip } from "@/components/mt5/trading-overview/pnl-risk-strip";
import { DirectionAndDurationPanel } from "@/components/mt5/trading-overview/performance-insights-grid";
import { DEFAULT_MOCK_OVERVIEW } from "@/lib/mt5/analytics-mock";
import { calculateCumulativeAnalytics } from "@/lib/mt5/cumulative-analytics";
import { AreaChart } from "@/components/panelui/area-chart";
import { CandlestickChart } from "@/components/charts/candlestick-chart";

describe("Trading UI Smoke Test", () => {
  it("renders all trading atoms cleanly", () => {
    const html = renderToString(
      <div>
        <DirectionBadge type="BUY" variant="solid" />
        <DirectionBadge type="SELL" variant="outline" dot />
        <PnlDisplay value={542.25} percent={4.2} showIcon size="lg" />
        <PnlDisplay value={-120.5} showIcon size="sm" />
        <VolumeDisplay volume={1.25} unit="Lot" size="sm" />
        <PipDisplay pips={45.2} size="md" />
        <MetricCell label="Target SL" value="2635.50" subValue="-12.5 p" tone="bear" />
      </div>,
    );

    expect(html).toContain("BUY");
    expect(html).toContain("SELL");
    expect(html).toContain("+$542.25");
    expect(html).toContain("-$120.50");
    expect(html).toContain("1.25");
    expect(html).toContain("+45.2");
    expect(html).toContain("Target SL");
  });

  it("renders SvgReplayViewer and MetricBadgeStrip", () => {
    const html = renderToString(
      <div>
        <SvgReplayViewer
          title="XAUUSD M30 Review"
          svgContent="<svg viewBox='0 0 100 100'><circle cx='50' cy='50' r='40'/></svg>"
          loading={false}
          ticket={12345}
          symbol="XAUUSD"
        />
        <MetricBadgeStrip
          columns={4}
          metrics={[
            { id: "1", label: "Entry", value: "2640.50" },
            { id: "2", label: "Exit", value: "2645.00", tone: "bull" },
          ]}
        />
      </div>,
    );

    expect(html).toContain("XAUUSD");
    expect(html).toContain("<circle");
    expect(html).toContain("Entry");
    expect(html).toContain("2645.00");
  });

  it("renders ConfigCard and ConfigStatusBanner", () => {
    const html = renderToString(
      <ConfigCard
        title="Institutional Gateway"
        enabled={true}
        status={{ type: "success", message: "Gateway Connected", details: "Latency: 2ms" }}
      >
        <div>Settings Content</div>
      </ConfigCard>,
    );

    expect(html).toContain("Institutional Gateway");
    expect(html).toContain("Gateway Connected");
    expect(html).toContain("Latency: 2ms");
    expect(html).toContain("Settings Content");
  });

  it("renders McpConfigPanel and TelegramConfigPanel without crashing", () => {
    expect(() => {
      renderToString(<McpConfigPanel />);
    }).not.toThrow();

    expect(() => {
      renderToString(<TelegramConfigPanel />);
    }).not.toThrow();
  });

  it("renders AccountSummaryCards without colored border highlights on Floating P/L and Margin Level", () => {
    const html = renderToString(
      <I18nProvider locale="en">
        <AccountSummaryCards
          account={MOCK_DEMO_ACCOUNT}
          history={MOCK_DEMO_HISTORY}
          positions={MOCK_DEMO_POSITIONS}
        />
      </I18nProvider>,
    );

    expect(html).toContain("Floating Profit");
    expect(html).toContain("Margin Level");
    expect(html).not.toContain("border-bull/40");
    expect(html).not.toContain("border-bear/40");
    expect(html).not.toContain("border-warn/40");
  });

  it("renders HistoryTradesTable workbench with Growth Curve, Outcome Summary, and PanelUI pagination", () => {
    const manyTrades = Array.from({ length: 15 }, (_, idx) => ({
      ...MOCK_DEMO_HISTORY[idx % MOCK_DEMO_HISTORY.length],
      ticket: 900000 + idx,
    }));
    const html = renderToString(
      <I18nProvider locale="en">
        <HistoryTradesTable history={manyTrades} account={MOCK_DEMO_ACCOUNT} />
      </I18nProvider>,
    );

    expect(html).toContain("Growth Curve");
    expect(html).toContain("Outcome Summary");
    expect(html).not.toContain("lg:grid-rows-[minmax(0,1fr)]");
    expect(html).toContain("lg:grid-cols-6");
    expect(html).toContain('role="region"');
    expect(html).toContain('data-slot="pagination"');
    expect(html).toContain("lg:overflow-hidden");
    expect(html).not.toContain("lg:overflow-y-auto");
    expect(html).toContain('data-sticky=""');
    expect(html).toContain("max-height:100%");
    expect(html).toContain('aria-label="Rows per page"');
    expect(html).toContain("900000");
    expect(html).toContain("900009");
    expect(html).toContain("wins");
    expect(html).toContain("losses");
  });

  it("formats high-balance HistoryTradesTable and AccountGrowthChart with grouping and clean scale bounds", () => {
    const highBalanceAccount = {
      ...MOCK_DEMO_ACCOUNT,
      balance: 10_122_983.75,
      equity: 10_122_983.75,
      initialBalance: 10_000_000,
    };
    const highTrades = [
      { ...MOCK_DEMO_HISTORY[0]!, ticket: 27, profit: 68_100, swap: 0, commission: -120 },
      { ...MOCK_DEMO_HISTORY[0]!, ticket: 28, profit: 39_150, swap: 0, commission: -67.5 },
      { ...MOCK_DEMO_HISTORY[0]!, ticket: 29, profit: 6_858.75, swap: 0, commission: -22.5 },
      { ...MOCK_DEMO_HISTORY[0]!, ticket: 30, profit: 9_115, swap: 0, commission: -30 },
    ];
    const html = renderToString(
      <I18nProvider locale="en">
        <HistoryTradesTable history={highTrades} account={highBalanceAccount} />
      </I18nProvider>,
    );

    expect(html).toContain("+$122,983.75");
    expect(html).toContain("+$30,745.94");
    expect(html).toContain("+$67,980.00");
    expect(html).toContain("+$6,836.25");
    expect(html).not.toContain("+$122983.75");
    expect(html).not.toContain("-$0.00");
  });

  it("omits pagination and page-size selector when history has 10 or fewer trades", () => {
    const html = renderToString(
      <I18nProvider locale="en">
        <HistoryTradesTable history={MOCK_DEMO_HISTORY.slice(0, 4)} account={MOCK_DEMO_ACCOUNT} />
      </I18nProvider>,
    );
    expect(html).not.toContain('data-slot="pagination"');
    expect(html).not.toContain('aria-label="Rows per page"');
  });

  it("formats verbose Propr exit reasons cleanly in card table mode", () => {
    const proprTrade = {
      ...MOCK_DEMO_HISTORY[0],
      comment: "Propr ISOLATED 8x · xyz:GOLD (user_requested)",
    };
    const html = renderToString(
      <I18nProvider locale="en">
        <HistoryTradesTable history={[proprTrade]} account={MOCK_DEMO_ACCOUNT} />
      </I18nProvider>,
    );
    expect(html).toContain("Manual");
    expect(html).toContain("ISOLATED 8x · xyz:GOLD");
  });

  it("renders HistoryTradesTable cleanly with empty history without clipped or bloated layout", () => {
    const html = renderToString(
      <I18nProvider locale="vi">
        <HistoryTradesTable history={[]} account={MOCK_DEMO_ACCOUNT} />
      </I18nProvider>,
    );

    expect(html).toContain("Đường tăng trưởng");
    expect(html).toContain("Chưa có lệnh đã đóng");
    expect(html).toContain("Thắng");
    expect(html).toContain("Thua");
  });

  it("renders AreaChart with explicit height without aspect-ratio lock", () => {
    const html = renderToString(
      <AreaChart
        data={[
          { label: "Start", equity: 10000 },
          { label: "T1", equity: 10250 },
        ]}
        xDataKey="label"
        yDomain={[9900, 10400]}
        height={360}
      >
        <AreaChart.ReferenceLine y={10000} color="var(--muted-foreground)" />
        <AreaChart.Area dataKey="equity" color="var(--bull)" />
        <AreaChart.Tooltip />
      </AreaChart>,
    );

    expect(html).toContain('data-slot="area-chart-plot"');
    expect(html).toContain("height:360px");
    expect(html).not.toContain("aspect-ratio");
  });

  it("renders TradingOverviewCard with viewport-locked lens bar and OpenPositionsTable with sticky header", () => {
    const overviewHtml = renderToString(
      <I18nProvider locale="en">
        <TradingOverviewCard
          account={MOCK_DEMO_ACCOUNT}
          history={MOCK_DEMO_HISTORY}
          positions={MOCK_DEMO_POSITIONS}
          className="lg:flex-1 lg:min-h-0"
        />
      </I18nProvider>,
    );

    expect(overviewHtml).toContain("Summary");
    expect(overviewHtml).toContain("P&amp;L Charts");
    expect(overviewHtml).toContain("Calendar");
    expect(overviewHtml).toContain("Performance");
    expect(overviewHtml).toContain("Radars");
    expect(overviewHtml).toContain("Max Drawdown");
    expect(overviewHtml).toContain("Expectancy");
    expect(overviewHtml).toContain("Win Rate");
    expect(overviewHtml).toContain("Profit Factor");
    expect(overviewHtml).toContain("grid-cols-1 sm:grid-cols-2 lg:grid-cols-4");
    expect(overviewHtml).toContain("Weekly Trade Distribution");
    expect(overviewHtml).toContain("24h Hourly Edge (UTC+7)");
    expect(overviewHtml).toContain("Session Edge Matrix");
    expect(overviewHtml).toContain("Session P&amp;L share");

    const bentoHtml = renderToString(
      <I18nProvider locale="en">
        <OverviewKpiBento data={DEFAULT_MOCK_OVERVIEW} />
      </I18nProvider>,
    );
    expect(bentoHtml).toContain("Max Drawdown");
    expect(bentoHtml).toContain("SQN");
    expect(bentoHtml).toContain("Sharpe");
    expect(bentoHtml).not.toContain("PROFITABLE");

    const radarHtml = renderToString(
      <TradingRadarCards radars={DEFAULT_MOCK_OVERVIEW.radars} overviewData={DEFAULT_MOCK_OVERVIEW} />,
    );
    expect(radarHtml).toContain("Single-Symbol Deep Dive");
    expect(radarHtml).toContain("Lot Size Breakdown");

    const cumData = calculateCumulativeAnalytics(DEFAULT_MOCK_OVERVIEW.cumulativePnl.points, "trading");
    const riskHtml = renderToString(
      <PnlRiskStrip
        cumulativePoints={cumData.points}
        quantMetrics={DEFAULT_MOCK_OVERVIEW.quantMetrics}
        rDistribution={DEFAULT_MOCK_OVERVIEW.rDistribution}
        isVi={false}
      />,
    );
    expect(riskHtml).toContain("Underwater Drawdown");
    expect(riskHtml).toContain("R-Multiple Distribution");

    const perfHtml = renderToString(
      <DirectionAndDurationPanel
        directionFilter="All"
        onDirectionChange={() => {}}
        computedLongShortStats={DEFAULT_MOCK_OVERVIEW.longShortStats}
        directionComparison={DEFAULT_MOCK_OVERVIEW.directionComparison}
        durationBuckets={DEFAULT_MOCK_OVERVIEW.durationBuckets}
        isVi={false}
        cardClassName=""
      />,
    );
    expect(perfHtml).toContain("P&amp;L by holding time");
    expect(perfHtml).not.toContain("border-l-2");
    expect(perfHtml).not.toContain("animate-pulse");
    expect(perfHtml).toContain("LONG (BUY)");
    expect(perfHtml).toContain("SHORT (SELL)");

    const posHtml = renderToString(
      <I18nProvider locale="en">
        <OpenPositionsTable positions={MOCK_DEMO_POSITIONS} className="lg:flex-1 lg:min-h-0" />
      </I18nProvider>,
    );
    expect(posHtml).toContain("Price Targets and Risk Ladder");
    expect(posHtml).toContain("Exposure and Margin Usage");
  });

  it("renders PanelUI CandlestickChart wrapper and SvgReplayViewer with interactive bars", () => {
    const candleHtml = renderToString(
      <I18nProvider locale="en">
        <CandlestickChart
          id="test-xau"
          title="XAUUSD M15"
          data={[
            { t: "10:00", open: 2640, high: 2645, low: 2638, close: 2643, isUp: true },
            { t: "10:15", open: 2643, high: 2648, low: 2641, close: 2647, isUp: true },
          ]}
          levels={[{ price: 2642, label: "Pivot" }]}
          bands={[{ top: 2644, bottom: 2641, label: "FVG" }]}
          height={260}
        />
      </I18nProvider>,
    );

    expect(candleHtml).toContain('data-slot="candlestick-chart"');
    expect(candleHtml).toContain('data-slot="candlestick-chart-plot"');
    expect(candleHtml).toContain("height:260px");
    expect(candleHtml).toContain("XAUUSD M15");

    const replayHtml = renderToString(
      <SvgReplayViewer
        title="XAUUSD M30 Review"
        svgContent={null}
        bars={[
          { timestamp: 1700000000000, open: 2640, high: 2645, low: 2638, close: 2643 },
          { timestamp: 1700001800000, open: 2643, high: 2648, low: 2641, close: 2647 },
        ]}
        levels={{
          type: "BUY",
          openPrice: 2641,
          sl: 2636,
          tp: 2652,
          currentPrice: 2647,
          isClosed: true,
        }}
        loading={false}
        ticket={12345}
        symbol="XAUUSD"
      />,
    );

    expect(replayHtml).toContain('data-slot="candlestick-chart"');
    expect(replayHtml).toContain("XAUUSD M30 Review");

    // Overlapping TP and EXIT prices suppress duplicate EXIT label so TP stays legible
    expect(
      isExitLabelOverlapping(
        {
          type: "SELL",
          openPrice: 3769.64,
          sl: 3779.64,
          tp: 3739.64,
          currentPrice: 3739.35,
          isClosed: true,
        },
        [
          { timestamp: 1700000000000, open: 3800, high: 3870, low: 3730, close: 3760 },
          { timestamp: 1700001800000, open: 3760, high: 3765, low: 3735, close: 3739.35 },
        ],
      ),
    ).toBe(true);

    // Overlapping SL and EXIT prices suppress duplicate EXIT label so SL stays legible
    expect(
      isExitLabelOverlapping(
        {
          type: "BUY",
          openPrice: 4050.11,
          sl: 4040.11,
          tp: 4080.11,
          currentPrice: 4039.59,
          isClosed: true,
        },
        [
          { timestamp: 1700000000000, open: 4050, high: 4088.68, low: 4019.2, close: 4040.48 },
        ],
      ),
    ).toBe(true);
    expect(
      isExitLabelOverlapping(
        {
          type: "SELL",
          openPrice: 3769.64,
          sl: 3779.64,
          tp: 3739.64,
          currentPrice: 3755.0,
          isClosed: true,
        },
        [
          { timestamp: 1700000000000, open: 3800, high: 3870, low: 3730, close: 3760 },
          { timestamp: 1700001800000, open: 3760, high: 3765, low: 3735, close: 3755.0 },
        ],
      ),
    ).toBe(false);
  });
});
