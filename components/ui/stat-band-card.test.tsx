import { describe, expect, it } from "bun:test";
import React from "react";
import { renderToString } from "react-dom/server";
import { Kpi } from "@/components/panelui/kpi";
import { StatBandCard } from "./stat-band-card";

describe("StatBandCard", () => {
  it("renders Frame band shell, Stat reading, badge, and RangeMeter with target marker", () => {
    const html = renderToString(
      <StatBandCard
        title="Checkout page"
        action="Budget 300 ms"
        label="Response time"
        value={220}
        unit="ms"
        badge="80 ms inside budget"
        meter={{
          min: 80,
          max: 600,
          value: 220,
          marker: 300,
          color: "success",
          label: "Response time",
          valueText: "220 milliseconds",
          scaleStart: "80 ms",
          scaleEnd: "600 ms",
        }}
      />,
    );

    expect(html).toContain('data-variant="band"');
    expect(html).toContain('data-slot="frame-panel"');
    expect(html).toContain('data-slot="stat"');
    expect(html).toContain('role="meter"');
    expect(html).toContain("Checkout page");
    expect(html).toContain("Budget 300 ms");
    expect(html).toContain("Response time");
    expect(html).toContain("220");
    expect(html).toContain("80 ms inside budget");
    expect(html).toContain("80 ms");
    expect(html).toContain("600 ms");
  });

  it("supports Kpi + Kpi.Chart bodies inside Frame band without forcing a RangeMeter", () => {
    const html = renderToString(
      <StatBandCard compact title="Net P&L" action="Peak +$1.2k">
        <Kpi>
          <Kpi.Content layout="inline">
            <Kpi.Stat>
              <Kpi.Value>+$1,050.00</Kpi.Value>
              <Kpi.Trend value={10.5} variant="badge" caption="ROI" />
            </Kpi.Stat>
            <Kpi.Chart data={[100, 250, 420, 800, 1050]} color="success" filled inline />
          </Kpi.Content>
        </Kpi>
      </StatBandCard>,
    );

    expect(html).toContain('data-variant="band"');
    expect(html).toContain("+$1,050.00");
    expect(html).toContain("+10.5%");
    expect(html).not.toContain('role="meter"');
  });

  it("supports compact density and safely normalizes degenerate meter ranges", () => {
    const html = renderToString(
      <StatBandCard
        compact
        title="Win Rate"
        label="Hit ratio"
        value="50.0"
        unit="%"
        meter={{
          min: 100,
          max: 100,
          value: Number.NaN,
          scaleStart: "0%",
          scaleEnd: "100%",
        }}
      />,
    );

    expect(html).toContain('role="meter"');
    expect(html).not.toContain("NaN");
  });
});
