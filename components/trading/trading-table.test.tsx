import React from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "bun:test";
import { TradingTable, type ColumnDef } from "./trading-table";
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

  it("renders empty text when data is empty", () => {
    const html = renderToString(
      <TradingTable
        data={[]}
        columns={columns}
        rowKey={(row) => row.id}
        emptyText="No active positions found"
      />,
    );

    expect(html).toContain("No active positions found");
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

    expect(html).toContain("bg-background");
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
});
