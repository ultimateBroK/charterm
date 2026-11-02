import React from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "bun:test";
import { OpenPositionsTable } from "@/components/mt5/open-positions-table";
import { HistoryTradesTable } from "@/components/mt5/history-trades-table";
import { OverviewKpiBento } from "@/components/mt5/trading-overview/overview-kpi-bento";
import { BentoStatCard } from "@/components/ui/bento-stat-card";
import { ProgressMeter } from "@/components/ui/progress-meter";
import { DirectionBadge, PnlDisplay, VolumeDisplay, PipDisplay, MetricCell } from "@/components/trading/trading-atoms";
import { TradingTable } from "@/components/trading/trading-table";
import { SvgReplayViewer } from "@/components/trading/dialogs/svg-replay-viewer";
import { MetricBadgeStrip } from "@/components/trading/dialogs/metric-badge-strip";
import { ConfigCard, ConfigStatusBanner } from "@/components/ui/config-card";
import { McpConfigPanel } from "@/components/mt5/mcp-config-panel";
import { TelegramConfigPanel } from "@/components/mt5/telegram-config-panel";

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
});
