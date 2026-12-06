import { describe, expect, it } from "bun:test";
import React from "react";
import { renderToString } from "react-dom/server";
import { LiveAccountOverview } from "./live-account-overview";
import { DEFAULT_MOCK_OVERVIEW } from "@/lib/mt5/analytics-mock";
import { calculateRiskGuard } from "@/lib/mt5/risk-calc";
import { analyzeBehavioralBiases } from "@/lib/desk/behavioral-bias-engine";
import { MOCK_DEMO_ACCOUNT, MOCK_DEMO_HISTORY, MOCK_DEMO_POSITIONS } from "@/lib/mt5/mock-data";
import { I18nProvider } from "@/lib/i18n";

describe("LiveAccountOverview (PanelUI redesign)", () => {
  it("renders unified AccountPulseBand, PrimaryStage, and TacticalRail in EN without duplicate win/loss strings", () => {
    const risk = calculateRiskGuard(MOCK_DEMO_ACCOUNT, MOCK_DEMO_HISTORY, [], undefined, "en");
    const biasReport = analyzeBehavioralBiases(MOCK_DEMO_HISTORY, {});

    const html = renderToString(
      <I18nProvider locale="en">
        <LiveAccountOverview
          account={MOCK_DEMO_ACCOUNT}
          positions={[]}
          history={MOCK_DEMO_HISTORY}
          risk={risk}
          biasReport={biasReport}
          source="demo"
          isLiveConnected={false}
          isVi={false}
        />
      </I18nProvider>,
    ).replace(/<!--.*?-->/g, "");

    // Single unified 4-cell KPI band
    expect(html).toContain("Equity");
    expect(html).toContain("Realized P&amp;L");
    expect(html).toContain("Prop Runway");
    expect(html).toContain("System Edge");
    expect(html).toContain("Flat");

    // Primary Stage (Equity & DD default + segmented tabs)
    expect(html).toContain("Equity &amp; DD");
    expect(html).toContain("Weekly &amp; Hourly");
    expect(html).toContain("Activity");
    expect(html).toContain("Peak P&amp;L");
    expect(html).toContain("Max Drawdown");
    expect(html).toContain("Payoff Ratio");
    expect(html).toContain("System Quality");

    // Tactical Rail: 4 Session Edge rows + 4 Live Guard & Form rows
    expect(html).toContain("Session Edge");
    expect(html).toContain("London");
    expect(html).toContain("New York");
    expect(html).toContain("Asia");
    expect(html).toContain("Outside");

    expect(html).toContain("Live Guard &amp; Form");
    expect(html).toContain("Open Positions");
    expect(html).toContain("Recent Form");
    expect(html).toContain("Prop Consistency");
    expect(html).toContain("Behavioral Discipline");

    // Win/Loss breakdown appears once in System Edge footer (not repeated 3x)
    const wrMatches = html.match(/\d+W\/\d+L/g) ?? [];
    expect(wrMatches.length).toBe(1);
  });

  it("renders open floating P&L state and Vietnamese localization cleanly", () => {
    const risk = calculateRiskGuard(
      MOCK_DEMO_ACCOUNT,
      MOCK_DEMO_HISTORY,
      MOCK_DEMO_POSITIONS,
      undefined,
      "vi",
    );
    const biasReport = analyzeBehavioralBiases(MOCK_DEMO_HISTORY, {});

    const html = renderToString(
      <I18nProvider locale="vi">
        <LiveAccountOverview
          account={{ ...MOCK_DEMO_ACCOUNT, isLive: true }}
          positions={MOCK_DEMO_POSITIONS}
          history={MOCK_DEMO_HISTORY}
          risk={risk}
          biasReport={biasReport}
          source="mt5-mcp"
          isLiveConnected={true}
          isVi={true}
        />
      </I18nProvider>,
    ).replace(/<!--.*?-->/g, "");

    expect(html).toContain("Vốn (Equity)");
    expect(html).toContain("Vị thế đang mở");
    expect(html).toContain("Hạn mức Quỹ");
    expect(html).toContain("Lợi thế Hệ thống");
    expect(html).toContain("Đường Vốn &amp; DD");
    expect(html).toContain("Hiệu suất theo phiên");
    expect(html).toContain("Giám sát &amp; Kỷ luật");
    expect(DEFAULT_MOCK_OVERVIEW.sessions.london.name).toBe("London");
  });

  it("handles multi-year long trading history cleanly without crashing", () => {
    const longHistory = Array.from({ length: 180 }, (_, idx) => {
      const d = new Date(Date.UTC(2025, 0, 6 + idx * 3, 14, 0, 0));
      const iso = d.toISOString();
      return {
        ...MOCK_DEMO_HISTORY[0]!,
        ticket: 9000 + idx,
        openTime: iso,
        closeTime: iso,
        profit: idx % 3 === 0 ? -45.5 : 82.25,
      };
    });
    const risk = calculateRiskGuard(MOCK_DEMO_ACCOUNT, longHistory, [], undefined, "en");
    const biasReport = analyzeBehavioralBiases(longHistory, {});

    const html = renderToString(
      <I18nProvider locale="en">
        <LiveAccountOverview
          account={MOCK_DEMO_ACCOUNT}
          positions={[]}
          history={longHistory}
          risk={risk}
          biasReport={biasReport}
          source="mt5-mcp"
          isLiveConnected={true}
          isVi={false}
        />
      </I18nProvider>,
    ).replace(/<!--.*?-->/g, "");

    expect(html).toContain("Equity &amp; DD");
    expect(html).toContain("Activity");
    expect(html).toContain("180 closed");
  });
});
