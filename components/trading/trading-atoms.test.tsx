import React from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "bun:test";
import {
  DirectionBadge,
  PnlDisplay,
  VolumeDisplay,
  PipDisplay,
  MetricCell,
} from "./trading-atoms";

describe("Trading Atoms", () => {
  describe("DirectionBadge", () => {
    it("renders BUY badge with bull classes", () => {
      const html = renderToString(<DirectionBadge type="BUY" />);
      expect(html).toContain("BUY");
      expect(html).toContain("text-bull");
      expect(html).toContain("bg-bull/15");
    });

    it("renders LONG badge with bull classes", () => {
      const html = renderToString(<DirectionBadge type="LONG" />);
      expect(html).toContain("LONG");
      expect(html).toContain("text-bull");
    });

    it("renders SELL badge with bear classes", () => {
      const html = renderToString(<DirectionBadge type="SELL" />);
      expect(html).toContain("SELL");
      expect(html).toContain("text-bear");
      expect(html).toContain("bg-bear/15");
    });

    it("renders SHORT badge with bear classes", () => {
      const html = renderToString(<DirectionBadge type="SHORT" />);
      expect(html).toContain("SHORT");
      expect(html).toContain("text-bear");
    });

    it("supports solid and outline variants", () => {
      const solidHtml = renderToString(<DirectionBadge type="BUY" variant="solid" />);
      expect(solidHtml).toContain("bg-bull");
      expect(solidHtml).toContain("text-bull-foreground");

      const outlineHtml = renderToString(<DirectionBadge type="SELL" variant="outline" />);
      expect(outlineHtml).toContain("border-bear/40");
      expect(outlineHtml).toContain("bg-transparent");
    });

    it("renders dot indicator when dot is true", () => {
      const html = renderToString(<DirectionBadge type="BUY" dot />);
      expect(html).toContain("rounded-full");
      expect(html).toContain("bg-bull");
    });
  });

  describe("PnlDisplay", () => {
    it("formats positive value with text-bull and + sign", () => {
      const html = renderToString(<PnlDisplay value={124.5} />);
      expect(html).toContain("+$124.50");
      expect(html).toContain("text-bull");
    });

    it("formats negative value with text-bear and - sign", () => {
      const html = renderToString(<PnlDisplay value={-50.0} />);
      expect(html).toContain("-$50.00");
      expect(html).toContain("text-bear");
    });

    it("formats zero value with text-muted-foreground", () => {
      const html = renderToString(<PnlDisplay value={0} />);
      expect(html).toContain("$0.00");
      expect(html).toContain("text-muted-foreground");
    });

    it("includes percentage when percent is passed", () => {
      const html = renderToString(<PnlDisplay value={250} percent={2.5} />);
      expect(html).toContain("+$250.00");
      expect(html).toContain("(+2.50%)");
    });

    it("supports showIcon option", () => {
      const html = renderToString(<PnlDisplay value={100} showIcon />);
      expect(html).toContain("<svg");
    });

    it("supports animated RollingNumber mode preserving accessible text", () => {
      const html = renderToString(<PnlDisplay value={124.5} animated />);
      expect(html).toContain("+$124.50");
      expect(html).toContain("sr-only");
      expect(html).toContain('data-digit="2"');
      expect(html).toContain("transform:translateY(0%)");
    });
  });

  describe("VolumeDisplay", () => {
    it("formats volume with L suffix by default", () => {
      const html = renderToString(<VolumeDisplay volume={0.1} />);
      expect(html).toContain("0.10");
      expect(html).toContain("L");
    });

    it("supports custom unit", () => {
      const html = renderToString(<VolumeDisplay volume={1.5} unit="Lot" />);
      expect(html).toContain("1.50");
      expect(html).toContain("Lot");
    });
  });

  describe("PipDisplay", () => {
    it("formats positive pips with + and text-bull by default", () => {
      const html = renderToString(<PipDisplay pips={24.5} />);
      expect(html).toContain("+24.5");
      expect(html).toContain("pips");
      expect(html).toContain("text-bull");
    });

    it("formats negative pips with text-bear", () => {
      const html = renderToString(<PipDisplay pips={-12.0} />);
      expect(html).toContain("-12.0");
      expect(html).toContain("text-bear");
    });
  });

  describe("MetricCell", () => {
    it("renders label, value, and subValue", () => {
      const html = renderToString(
        <MetricCell
          label="Entry Price"
          value="2640.50"
          subValue="+15.2 pips"
          tone="bull"
        />,
      );
      expect(html).toContain("Entry Price");
      expect(html).not.toContain("uppercase");
      expect(html).toContain("2640.50");
      expect(html).toContain("+15.2 pips");
      expect(html).toContain("text-bull");
    });
  });
});
