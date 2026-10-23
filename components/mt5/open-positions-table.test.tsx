import { describe, expect, it } from "bun:test";
import React from "react";
import { renderToString } from "react-dom/server";
import { OpenPositionsTable } from "./open-positions-table";
import type { Mt5Position } from "@/lib/mt5/types";

const mockPositions: Mt5Position[] = [
  {
    ticket: 101,
    symbol: "EURUSD",
    type: "BUY",
    volume: 1.5,
    openPrice: 1.085,
    currentPrice: 1.087,
    sl: 1.082,
    tp: 1.09,
    profit: 300,
    swap: -1.2,
    commission: -7.5,
    openTime: "2026-10-23T10:00:00.000Z",
  },
  {
    ticket: 102,
    symbol: "XAUUSD",
    type: "SELL",
    volume: 0.5,
    openPrice: 2720,
    currentPrice: 2715,
    sl: 2730,
    tp: 2700,
    profit: 250,
    swap: 0,
    commission: -2.5,
    openTime: "2026-10-23T12:30:00.000Z",
  },
];

describe("OpenPositionsTable", () => {
  it("renders empty state with colSpan=10", () => {
    const rawHtml = renderToString(<OpenPositionsTable positions={[]} />);
    const html = rawHtml.replace(/<!--.*?-->/g, "");

    expect(html).toContain('colSpan="10"');
    expect(html).toContain("Không có vị thế nào");
  });

  it("renders Open Time column in terminal variant", () => {
    const rawHtml = renderToString(
      <OpenPositionsTable positions={mockPositions} variant="terminal" />
    );
    const html = rawHtml.replace(/<!--.*?-->/g, "");

    expect(html).toContain("Thời Gian Mở");
    expect(html).toContain("EURUSD");
    expect(html).toContain("XAUUSD");
    expect(html).toContain("#101");
    expect(html).toContain("#102");
    // Formatted time present
    expect(html).toContain("23/10/2026");
    // Duration emoji indicator present
    expect(html).toContain("⏱️");
  });

  it("renders Open Time column in card variant", () => {
    const rawHtml = renderToString(
      <OpenPositionsTable positions={mockPositions} variant="card" />
    );
    const html = rawHtml.replace(/<!--.*?-->/g, "");

    expect(html).toContain("Thời Gian Mở");
    expect(html).toContain("EURUSD");
    expect(html).toContain("XAUUSD");
    expect(html).toContain("23/10/2026");
    expect(html).toContain("⏱️");
  });
});
