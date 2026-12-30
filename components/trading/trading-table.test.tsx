import React from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "bun:test";
import {
  mergeLockedColumnWidths,
  TRADING_TABLE_VIRTUALIZE_THRESHOLD,
  TradingTable,
  type ColumnDef,
} from "./trading-table";
import { PnlDisplay } from "./trading-atoms";

interface TestRow {
  id: string;
  symbol: string;
  pnl: number;
}

describe("TradingTable", () => {
  const columns: ColumnDef<TestRow>[] = [
    {
      id: "symbol",
      header: "Symbol",
      accessorKey: "symbol",
      sortable: true,
      cell: (row) => row.symbol,
    },
    {
      id: "pnl",
      header: "PnL",
      accessorKey: "pnl",
      sortable: true,
      align: "right",
      cell: (row) => <PnlDisplay value={row.pnl} />,
    },
  ];

  const data: TestRow[] = [
    { id: "1", symbol: "XAUUSD", pnl: 250 },
    { id: "2", symbol: "EURUSD", pnl: -120 },
  ];

  it("renders table with rows and headers", () => {
    const html = renderToString(
      <TradingTable
        data={data}
        columns={columns}
        rowKey={(row) => row.id}
      />,
    );

    expect(html).toContain("Symbol");
    expect(html).toContain("PnL");
    expect(html).toContain("XAUUSD");
    expect(html).toContain("$250.00");
    expect(html).toContain("EURUSD");
    expect(html).toContain("-$120.00");
  });

  it("renders empty text centered below the header without a table row divider", () => {
    const html = renderToString(
      <TradingTable
        data={[]}
        columns={columns}
        rowKey={(row) => row.id}
        emptyText="No active positions found"
      />,
    );

    expect(html).toContain("No active positions found");
    expect(html).toContain('role="status"');
    expect(html).not.toContain('colSpan="2"');
  });

  it("supports terminal variant", () => {
    const html = renderToString(
      <TradingTable
        data={data}
        columns={columns}
        rowKey={(row) => row.id}
        variant="terminal"
      />,
    );

    expect(html).toContain("bg-card");
  });

  it("uses PanelUI Table with accessible sortable buttons, aria-sort, and compact density", () => {
    const html = renderToString(
      <TradingTable
        data={data}
        columns={columns}
        rowKey={(row) => row.id}
        defaultSort={{ field: "pnl", direction: "desc" }}
        scrollLabel="Positions"
      />,
    );

    expect(html).toContain('data-slot="table"');
    expect(html).toContain('data-density="compact"');
    expect(html).toContain('aria-sort="descending"');
    expect(html).toContain("<button type=\"button\"");
    expect(html).toContain("tabular-nums");
    expect(html).toContain('role="region"');
    expect(html).toContain('aria-label="Positions"');
    expect(html).toContain('data-framed=""');
  });

  it("renders PanelUI pinned-header (data-sticky + maxHeight) when maxHeight or stickyHeader is set", () => {
    const html = renderToString(
      <TradingTable
        data={data}
        columns={columns}
        rowKey={(row) => row.id}
        maxHeight="260px"
        stickyHeader
      />,
    );

    expect(html).toContain('data-sticky=""');
    expect(html).toContain("max-height:260px");
    expect(html).toContain("in-data-[sticky]:sticky");
  });

  it("renders all rows natively below the virtualization threshold and locks column widths monotonically", () => {
    expect(TRADING_TABLE_VIRTUALIZE_THRESHOLD).toBeGreaterThanOrEqual(150);

    const rows: TestRow[] = Array.from({ length: 40 }, (_, i) => ({
      id: String(i + 1),
      symbol: i < 20 ? "XAUUSD" : "EURUSD",
      pnl: i < 20 ? 100 : 1234.56,
    }));
    const html = renderToString(
      <TradingTable
        data={rows}
        columns={columns}
        rowKey={(row) => row.id}
        maxHeight="200px"
        stickyHeader
      />,
    );
    expect(html).toContain("tabular-nums");
    expect(html).not.toContain("data-virtual-spacer");

    const first = mergeLockedColumnWidths(null, [80.2, 120.4, 95.8]);
    expect(first.changed).toBe(true);
    expect(first.next).toEqual([81, 121, 96]);

    // Scrolling to narrower rows must never shrink previously locked widths
    const narrower = mergeLockedColumnWidths(first.next, [70, 108, 90]);
    expect(narrower.changed).toBe(false);
    expect(narrower.next).toEqual([81, 121, 96]);

    // Wider content expands only the affected column
    const wider = mergeLockedColumnWidths(first.next, [81, 134.1, 96]);
    expect(wider.changed).toBe(true);
    expect(wider.next).toEqual([81, 135, 96]);
  });
});
