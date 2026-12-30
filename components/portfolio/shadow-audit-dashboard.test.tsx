import { describe, expect, it } from "bun:test";
import React from "react";
import { renderToString } from "react-dom/server";
import { I18nProvider } from "@/lib/i18n";
import { ShadowAuditDashboard } from "./shadow-audit-dashboard";

describe("ShadowAuditDashboard Component", () => {
  it("renders Sample audit cleanly without 0/5 placeholders, / 0m labels, or invalid chart colors", () => {
    const rawHtml = renderToString(<ShadowAuditDashboard initialSourceMode="demo" />);
    const html = rawHtml.replace(/<!--.*?-->/g, "");

    // Must not contain the misleading hardcoded 0/5 label when trades exist
    expect(html).not.toContain("0/5");
    expect(html).toContain("Không phát hiện");
    expect(html).not.toContain("0 phát hiện");

    // Skipped Revenge/FOMO rows must show Skip rather than / 0m
    expect(html).toContain("/ Skip");
    expect(html).not.toContain("/ 0m");

    // Chart header must label both Actual and Shadow clearly and expose Verify Candles trigger
    expect(html).toContain("Shadow");
    expect(html).toContain("Kiểm chứng nến");

    // Should show open - close time range separator
    expect(html).toMatch(/\d{4}-\d{2}-\d{2} \d{2}:\d{2} - (?:\d{4}-\d{2}-\d{2} )?\d{2}:\d{2}/);

    // Default order must be chronological (newest first: #881004 before #881003 before #881002 before #881001)
    const idx881004 = html.indexOf("#881004");
    const idx881003 = html.indexOf("#881003");
    const idx881002 = html.indexOf("#881002");
    const idx881001 = html.indexOf("#881001");
    expect(idx881004).toBeGreaterThan(-1);
    expect(idx881004).toBeLessThan(idx881003);
    expect(idx881003).toBeLessThan(idx881002);
    expect(idx881002).toBeLessThan(idx881001);
  });

  it("renders helpful empty-state CTA when mounted standalone before MT5 history loads", () => {
    const rawHtml = renderToString(<ShadowAuditDashboard initialSourceMode="live" />);
    const html = rawHtml.replace(/<!--.*?-->/g, "");

    expect(html).toContain("MT5 thực tế");
    expect(html).toContain("Xem dữ liệu mẫu đối soát");
  });

  it("renders redesigned 4-cell ShadowPulseBand, Framed Divergence Ledger, and Tactical Rail in EN", () => {
    const rawHtml = renderToString(
      <I18nProvider locale="en">
        <ShadowAuditDashboard initialSourceMode="demo" />
      </I18nProvider>,
    );
    const html = rawHtml.replace(/<!--.*?-->/g, "");

    expect(html).toContain("Discipline Score");
    expect(html).toContain("Shadow Difference");
    expect(html).toContain("Dominant Bias");
    expect(html).toContain("Replay Coverage");
    expect(html).toContain("Per-Trade Shadow Divergence");
    expect(html).toContain("Actual vs Shadow");
    expect(html).toContain("Biases by Impact");
    expect(html).toContain("Review notes");
  });

  it("uses balanced flush columns and inline diagnosis header in Per-Trade Shadow Divergence", () => {
    const html = renderToString(
      <I18nProvider locale="en">
        <ShadowAuditDashboard initialSourceMode="demo" />
      </I18nProvider>,
    ).replace(/<!--.*?-->/g, "");
    expect(html).not.toContain("grid-cols-[2.35fr_1.15fr_repeat(3,minmax(0,1fr))]");
    expect(html).toContain("Diagnosis");
    expect(html).toContain("@[52rem]:grid-cols-");
    expect(html).not.toContain("px-4 py-3");
  });
});
