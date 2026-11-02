import React from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "bun:test";
import { BentoStatCard } from "./bento-stat-card";
import { ProgressMeter } from "./progress-meter";
import { DollarSign } from "lucide-react";

describe("BentoStatCard & ProgressMeter", () => {
  describe("BentoStatCard", () => {
    it("renders title, value, and delta badge", () => {
      const html = renderToString(
        <BentoStatCard
          title="Net P&L"
          value="+$1,250.00"
          icon={DollarSign}
          delta={{ value: 12.5, isPercent: true, label: "ROI" }}
          tone="bull"
        />,
      );

      expect(html).toContain("Net P&amp;L");
      expect(html).toContain("+$1,250.00");
      expect(html).toContain("+12.5% ROI");
      expect(html).toContain("border-bull/40");
    });

    it("renders footer correctly", () => {
      const html = renderToString(
        <BentoStatCard
          title="Win Rate"
          value="68.5%"
          footer={<span>120 trades</span>}
        />,
      );

      expect(html).toContain("120 trades");
    });
  });

  describe("ProgressMeter", () => {
    it("renders single progress bar", () => {
      const html = renderToString(
        <ProgressMeter value={65} max={100} tone="bull" />,
      );

      expect(html).toContain('role="progressbar"');
      expect(html).toContain("width:65%");
      expect(html).toContain("bg-bull");
    });

    it("renders segmented progress bar", () => {
      const html = renderToString(
        <ProgressMeter
          segments={[
            { value: 60, tone: "bull", label: "Wins" },
            { value: 40, tone: "bear", label: "Losses" },
          ]}
        />,
      );

      expect(html).toContain("width:60%");
      expect(html).toContain("width:40%");
      expect(html).toContain("bg-bull");
      expect(html).toContain("bg-bear");
    });
  });
});
