import { describe, expect, it } from "bun:test";
import React from "react";
import { renderToString } from "react-dom/server";
import { DeskCard } from "./desk-card";
import { ConfigCard, ConfigStatusBanner } from "@/components/ui/config-card";
import { BentoStatCard } from "@/components/ui/bento-stat-card";
import { ProgressMeter } from "@/components/ui/progress-meter";
import { DollarSign } from "lucide-react";

describe("Core adapters built on PanelUI", () => {
  it("renders DeskCard on PanelUI Frame with zero legacy glass classes", () => {
    const html = renderToString(
      <DeskCard title="Sessions" description="Active killzones" action={<span>UTC</span>}>
        <div>Body</div>
      </DeskCard>,
    );
    expect(html).toContain('data-slot="frame"');
    expect(html).toContain('data-slot="frame-panel"');
    expect(html).toContain("Sessions");
    expect(html).not.toContain("glass-surface");
  });

  it("renders ConfigCard and ConfigStatusBanner using PanelUI Frame, Switch, and Alert", () => {
    const html = renderToString(
      <ConfigCard
        title="MT5 MCP"
        enabled={true}
        onEnabledChange={() => {}}
        status={{ type: "success", message: "Connected", details: "2ms" }}
      >
        <div>Fields</div>
      </ConfigCard>,
    );
    expect(html).toContain('data-slot="frame"');
    expect(html).toContain('role="switch"');
    expect(html).toContain("Connected");
    expect(html).not.toContain("glass-surface");
    expect(html).not.toContain("glass-chip");
    expect(html).not.toContain("glass-hairline");

    const bannerHtml = renderToString(
      <ConfigStatusBanner status={{ type: "error", message: "Auth failed" }} />,
    );
    expect(bannerHtml).toContain("Auth failed");
    expect(bannerHtml).not.toContain("glass-surface");
  });

  it("renders BentoStatCard on PanelUI Card without glass-surface or gradient backgrounds", () => {
    const html = renderToString(
      <BentoStatCard
        title="Net P&L"
        value="+$1,250.00"
        icon={DollarSign}
        delta={{ value: 12.5, isPercent: true, label: "ROI" }}
        tone="bull"
      />,
    );
    expect(html).toContain('data-slot="bento-stat-card"');
    expect(html).not.toContain("glass-surface");
    expect(html).not.toContain("bg-gradient-to-br");
  });

  it("renders ProgressMeter without hardcoded rgba glow shadows", () => {
    const html = renderToString(
      <ProgressMeter value={70} tone="bull" showGlow />,
    );
    expect(html).toContain('role="progressbar"');
    expect(html).not.toContain("rgba(16,185,129");
  });
});
