import { describe, expect, it } from "bun:test";
import fs from "node:fs";
import path from "node:path";
import React from "react";
import { renderToString } from "react-dom/server";
import { ComposedChart, type ComposedChartDatum } from "./index";

describe("PanelUI ComposedChart", () => {
  it("renders composed Area + Bar + Line + ReferenceArea + ReferenceLine + ReferenceDot under SSR without throwing", () => {
    const data: ComposedChartDatum[] = [
      { date: "2026-12-01", cumulativePnl: 100, dayPnlPos: 100, dayPnlNeg: 0, ma7: null },
      { date: "2026-12-02", cumulativePnl: 250, dayPnlPos: 150, dayPnlNeg: 0, ma7: 175 },
      { date: "2026-12-03", cumulativePnl: 190, dayPnlPos: 0, dayPnlNeg: -60, ma7: 180 },
    ];

    const html = renderToString(
      <ComposedChart
        data={data}
        xDataKey="date"
        height={300}
        yDomain={[-100, 320]}
        yTicks={[-100, 0, 150, 300]}
        yTickFormatter={(v) => `$${v}`}
      >
        <ComposedChart.Grid />
        <ComposedChart.ReferenceArea x1="2026-12-01" x2="2026-12-02" fill="rgba(16,185,129,0.08)" />
        <ComposedChart.ReferenceArea y1={100} y2={260} fill="rgba(168,85,247,0.10)" />
        <ComposedChart.Bar dataKey="dayPnlPos" fill="rgba(16,185,129,0.45)" maxBarWidth={28} />
        <ComposedChart.Bar dataKey="dayPnlNeg" fill="rgba(244,63,94,0.45)" maxBarWidth={28} />
        <ComposedChart.Area dataKey="cumulativePnl" stroke="#00df81" fill="#00df81" fillOpacity={0.18} />
        <ComposedChart.Line dataKey="ma7" stroke="#a855f7" strokeDasharray="4 4" />
        <ComposedChart.ReferenceLine y={0} stroke="rgba(255,255,255,0.2)" label="Breakeven" />
        <ComposedChart.ReferenceLine x="2026-12-02" stroke="rgba(255,255,255,0.25)" label="Dec" />
        <ComposedChart.ReferenceDot x="2026-12-02" y={250} fill="#00df81" label="Best Day" />
        <ComposedChart.XAxis dataKey="date" />
        <ComposedChart.YAxis />
        <ComposedChart.Tooltip />
      </ComposedChart>,
    );

    expect(html).toContain('data-slot="composed-chart"');
    expect(html).toContain("height:300px");
  });

  it("handles empty data array cleanly without throwing", () => {
    const html = renderToString(
      <ComposedChart data={[]} xDataKey="date" height={240}>
        <ComposedChart.Area dataKey="value" stroke="#00df81" />
        <ComposedChart.Tooltip />
      </ComposedChart>,
    );
    expect(html).toContain('data-slot="composed-chart"');
    expect(html).toContain("height:240px");
  });

  it("ignores ReferenceArea/ReferenceLine/ReferenceDot targeting x values missing from the dataset", () => {
    const data: ComposedChartDatum[] = [
      { date: "2026-12-01", value: 50 },
      { date: "2026-12-02", value: 120 },
    ];
    const html = renderToString(
      <ComposedChart data={data} xDataKey="date" height={220}>
        <ComposedChart.ReferenceArea x1="2025-01-01" x2="2025-01-05" fill="rgba(244,63,94,0.1)" />
        <ComposedChart.ReferenceLine x="2025-02-01" stroke="#fff" label="Ghost" />
        <ComposedChart.ReferenceDot x="2025-03-01" y={999} fill="#f43f5e" label="Ghost Dot" />
        <ComposedChart.Line dataKey="value" stroke="#00df81" />
      </ComposedChart>,
    );
    expect(html).toContain('data-slot="composed-chart"');
    expect(html).not.toContain("Ghost Dot");
  });

  it("contains zero imports from recharts or evilcharts", () => {
    const src = fs.readFileSync(path.join(process.cwd(), "components/panelui/composed-chart/index.tsx"), "utf8");
    expect(src).not.toMatch(/from\s+["']recharts["']/);
    expect(src).not.toContain("evilcharts");
  });
});
