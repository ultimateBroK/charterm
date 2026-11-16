import React from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "bun:test";
import { Progress } from "./progress";
import { Kpi } from "./kpi";
import { AccountSummaryCards } from "@/components/mt5/account-summary-cards";
import { I18nProvider } from "@/lib/i18n";
import { MOCK_DEMO_ACCOUNT, MOCK_DEMO_HISTORY, MOCK_DEMO_POSITIONS } from "@/lib/mt5/mock-data";

describe("PanelUI Progress", () => {
  it("renders determinate progress with PanelUI track/indicator classes", () => {
    const html = renderToString(
      <Progress value={70} color="success" size="lg" />,
    );

    expect(html).toContain('role="progressbar"');
    expect(html).toContain('aria-valuenow="70"');
    expect(html).toContain('aria-valuemin="0"');
    expect(html).toContain('aria-valuemax="100"');
    expect(html).toContain("width:70%");
    expect(html).toContain("bg-success/16");
    expect(html).toContain("bg-success");
    expect(html).toContain("h-3");
  });

  it("supports custom range, label, and Intl value formatting", () => {
    const html = renderToString(
      <Progress
        value={1250}
        maxValue={2000}
        label="Uploaded"
        showValueLabel
        formatOptions={{ style: "currency", currency: "USD" }}
      />,
    );

    expect(html).toContain("Uploaded");
    expect(html).toContain("$1,250.00");
    expect(html).toContain('aria-valuenow="1250"');
    expect(html).toContain('aria-valuemax="2000"');
    expect(html).toContain("width:62.5%");
  });

  it("renders indeterminate state cleanly and hides numeric value", () => {
    const html = renderToString(
      <Progress
        value={50}
        indeterminate
        label="Syncing trades"
        showValueLabel
      />,
    );

    expect(html).toContain("Syncing trades");
    expect(html).toContain('aria-busy="true"');
    expect(html).not.toContain('aria-valuenow=');
    expect(html).not.toContain("50%");
  });

  it("delegates Kpi.Progress directly to PanelUI Progress", () => {
    const html = renderToString(
      <Kpi.Progress value={8} maxValue={9} color="success" label="Grade A" showValueLabel />,
    );

    expect(html).toContain("Grade A");
    expect(html).toContain("89%");
    expect(html).toContain('role="progressbar"');
    expect(html).toContain("bg-success/16");
  });

  it("balances all 4 AccountSummaryCards with aligned footers and PanelUI Progress bars", () => {
    const html = renderToString(
      <I18nProvider locale="en">
        <AccountSummaryCards
          account={MOCK_DEMO_ACCOUNT}
          history={MOCK_DEMO_HISTORY}
          positions={MOCK_DEMO_POSITIONS}
          compact
        />
      </I18nProvider>,
    );

    const progressBars = html.match(/role="progressbar"/g) ?? [];
    expect(progressBars.length).toBe(4);
    expect(html).toContain("mt-auto flex flex-col gap-1.5");
    expect(html).toContain("h-full rounded-xl");
    expect(html).toContain("Safe ≥ 500%");
  });
});
