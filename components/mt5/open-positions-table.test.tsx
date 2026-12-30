import { describe, expect, it } from "bun:test";
import React from "react";
import { renderToString } from "react-dom/server";
import { OpenPositionsTable, resolveDeckStepScrollTop } from "./open-positions-table";
import type { Mt5AccountSummary, Mt5Position } from "@/lib/mt5/types";

const mockAccount: Mt5AccountSummary = {
  login: 999999,
  broker: "Demo",
  server: "Demo-Live",
  currency: "USD",
  balance: 10_000,
  equity: 10_550,
  margin: 500,
  freeMargin: 10_050,
  marginLevel: 2110,
  floatingProfit: 550,
  leverage: 100,
  isLive: false,
  lastUpdated: "2026-10-23T14:00:00.000Z",
};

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
  it("renders empty state without clipping inside horizontal scroll table", () => {
    const rawHtml = renderToString(<OpenPositionsTable positions={[]} />);
    const html = rawHtml.replace(/<!--.*?-->/g, "");

    expect(html).toContain("chưa có vị thế đang mở");
    // The empty status is a sibling of the horizontal scroller.
    expect(html).toMatch(/<\/table><\/div><div role="status"[^>]*><span[^>]*whitespace-normal[^>]*>[^<]*chưa có vị thế đang mở/);
  });

  it("renders Execution Deck by default in terminal variant with SL-TP corridor and TradeChronometer (no emoji)", () => {
    const rawHtml = renderToString(
      <OpenPositionsTable
        positions={mockPositions}
        account={mockAccount}
        variant="terminal"
      />,
    );
    const html = rawHtml.replace(/<!--.*?-->/g, "");

    expect(html).toContain('data-slot="positions-execution-deck"');
    expect(html).toContain('data-slot="position-corridor"');
    expect(html).toContain('data-slot="trade-chronometer"');
    expect(html).toContain("Thời Gian Mở");
    expect(html).toContain("EURUSD");
    expect(html).toContain("XAUUSD");
    expect(html).toContain("#101");
    expect(html).toContain("#102");
    expect(html).toContain("23/10/2026");
    // R-multiple (+0.7R for EURUSD, +0.5R for XAUUSD)
    expect(html).toContain("+0.7R");
    expect(html).toContain("+0.5R");
    // Emoji stopwatch must be gone
    expect(html).not.toContain("⏱️");
    expect(html).not.toContain("⏱");
  });

  it("renders Compact Table view in terminal variant with TradeChronometer", () => {
    const rawHtml = renderToString(
      <OpenPositionsTable
        positions={mockPositions}
        account={mockAccount}
        variant="terminal"
        viewMode="table"
      />,
    );
    const html = rawHtml.replace(/<!--.*?-->/g, "");

    expect(html).toContain("Thời Gian Mở");
    expect(html).toContain("EURUSD");
    expect(html).toContain("XAUUSD");
    expect(html).toContain("23/10/2026");
    expect(html).toContain('data-slot="trade-chronometer"');
    expect(html).toContain('data-slot="position-corridor"');
    expect(html).not.toContain("⏱️");
  });

  it("renders Open Time column in card variant with TradeChronometer", () => {
    const rawHtml = renderToString(
      <OpenPositionsTable positions={mockPositions} variant="card" />,
    );
    const html = rawHtml.replace(/<!--.*?-->/g, "");

    expect(html).toContain("Thời Gian Mở");
    expect(html).toContain("EURUSD");
    expect(html).toContain("XAUUSD");
    expect(html).toContain("23/10/2026");
    expect(html).toContain('data-slot="trade-chronometer"');
    expect(html).not.toContain("⏱️");
  });

  it("renders Propr Position Value in deck, table, and card variants", () => {
    const proprAccount: Mt5AccountSummary = {
      ...mockAccount,
      broker: "Propr (Hyperliquid)",
      server: "Propr-Challenge-Live",
      currency: "USDC",
    };
    const proprPositions: Mt5Position[] = [
      {
        ticket: 202,
        symbol: "XAUUSD",
        type: "BUY",
        volume: 1.5,
        openPrice: 3700,
        currentPrice: 3720,
        sl: 3680,
        tp: 3760,
        profit: 30,
        swap: 0,
        commission: -1.5,
        openTime: "2026-10-23T12:30:00.000Z",
      },
    ];
    // 1.5 * 3720 = $5,580.00; SL 3680 => -$30.00; TP 3760 => +$90.00
    const deckHtml = renderToString(
      <OpenPositionsTable
        positions={proprPositions}
        account={proprAccount}
        variant="terminal"
        viewMode="deck"
        locale="en"
      />,
    ).replace(/<!--.*?-->/g, "");
    expect(deckHtml).toContain("<article");
    expect(deckHtml).toContain('data-slot="position-deck-row"');
    expect(deckHtml).toContain('data-layout="two-tier"');
    expect(deckHtml).toContain('data-slot="position-tier-header"');
    expect(deckHtml).toContain('data-slot="position-exposure-matrix"');
    expect(deckHtml).toContain("md:grid-cols-12");
    expect(deckHtml).toContain("Risk at SL");
    expect(deckHtml).toContain("(0.28%)");
    expect(deckHtml).not.toContain("SL ↔ TP Corridor");
    expect(deckHtml).toContain('data-slot="propr-position-value"');
    expect(deckHtml).toContain("Position Value");
    expect(deckHtml).toContain('data-layout="pro"');
    expect(deckHtml).toContain("Entry");
    expect(deckHtml).toContain("(+20.00 pts)");
    expect(deckHtml).toContain("SL 3680.00");
    expect(deckHtml).toContain("TP 3760.00");
    expect(deckHtml).toContain("40.00 pts");
    expect(deckHtml).toContain("% eq");
    expect(deckHtml).toContain("Opened");
    expect(deckHtml).toContain("23/10 ");
    expect(deckHtml).toContain("Net ");
    expect(deckHtml).toContain("$5,580.00");
    expect(deckHtml).toContain("-$30.00");
    expect(deckHtml).toContain("+$90.00");

    const tableHtml = renderToString(
      <OpenPositionsTable
        positions={proprPositions}
        account={proprAccount}
        variant="terminal"
        viewMode="table"
        locale="en"
      />,
    ).replace(/<!--.*?-->/g, "");
    expect(tableHtml).toContain("Position Value");
    expect(tableHtml).toContain("$5,580.00");
    expect(tableHtml).toContain("-$30.00");
    expect(tableHtml).toContain("+$90.00");

    const cardHtml = renderToString(
      <OpenPositionsTable
        positions={proprPositions}
        account={proprAccount}
        variant="card"
        locale="vi"
      />,
    ).replace(/<!--.*?-->/g, "");
    expect(cardHtml).toContain("Giá trị vị thế");
    expect(cardHtml).toContain("$5,580.00");
    expect(cardHtml).toContain("-$30.00");
    expect(cardHtml).toContain("+$90.00");
  });

  it("locks vertical scrolling for a single position and enables snap step scrolling for 2+ positions", () => {
    const singleHtml = renderToString(
      <OpenPositionsTable
        positions={[mockPositions[0]]}
        account={mockAccount}
        variant="terminal"
        viewMode="deck"
        locale="en"
      />,
    ).replace(/<!--.*?-->/g, "");

    expect(singleHtml).toContain("overflow-y-hidden");
    expect(singleHtml).not.toContain("overflow-y-auto");
    expect(singleHtml).not.toContain("snap-mandatory");

    const multiHtml = renderToString(
      <OpenPositionsTable
        positions={mockPositions}
        account={mockAccount}
        variant="terminal"
        viewMode="deck"
        locale="en"
      />,
    ).replace(/<!--.*?-->/g, "");

    expect(multiHtml).toContain("overflow-y-auto");
    expect(multiHtml).toContain("snap-y");
    expect(multiHtml).toContain("snap-mandatory");
    expect(multiHtml).toContain("scroll-pt-1.5");
    expect(multiHtml).toContain("snap-start");
    expect(multiHtml).toContain("snap-always");
  });

  it("computes discrete card step scroll targets cleanly", () => {
    expect(
      resolveDeckStepScrollTop({ snapTops: [0, 144, 288], currentTop: 0, maxScroll: 288, direction: 1 }),
    ).toBe(144);
    expect(
      resolveDeckStepScrollTop({ snapTops: [0, 144, 288], currentTop: 144, maxScroll: 288, direction: 1 }),
    ).toBe(288);
    expect(
      resolveDeckStepScrollTop({ snapTops: [0, 144, 288], currentTop: 288, maxScroll: 288, direction: 1 }),
    ).toBe(288);
    expect(
      resolveDeckStepScrollTop({ snapTops: [0, 144, 288], currentTop: 144, maxScroll: 288, direction: -1 }),
    ).toBe(0);
    expect(
      resolveDeckStepScrollTop({ snapTops: [0, 144, 288], currentTop: 150, maxScroll: 288, direction: -1 }),
    ).toBe(144);
    expect(
      resolveDeckStepScrollTop({ snapTops: [0, 144], currentTop: 0, maxScroll: 0, direction: 1 }),
    ).toBeNull();
    expect(
      resolveDeckStepScrollTop({ snapTops: [0], currentTop: 0, maxScroll: 20, direction: 1 }),
    ).toBeNull();
  });

  it("renders balanced proportional columns and flush right-aligned actions without cramped target width", () => {
    const proprAccount: Mt5AccountSummary = {
      ...mockAccount,
      broker: "Propr (Hyperliquid)",
      server: "Propr-Challenge-Live",
      currency: "USDC",
    };
    const cardHtml = renderToString(
      <OpenPositionsTable
        positions={[mockPositions[0]]}
        account={proprAccount}
        variant="card"
        locale="en"
      />,
    ).replace(/<!--.*?-->/g, "");
    expect(cardHtml).toContain("<colgroup>");
    expect(cardHtml).not.toContain("max-w-[192px]");
    expect(cardHtml).toContain('data-flush=""');
    expect(cardHtml).not.toContain("first:ps-4");

    const terminalHtml = renderToString(
      <OpenPositionsTable
        positions={[mockPositions[0]]}
        account={proprAccount}
        variant="terminal"
        viewMode="table"
        locale="en"
      />,
    ).replace(/<!--.*?-->/g, "");
    expect(terminalHtml).toContain("<colgroup>");
    expect(terminalHtml).toContain('data-flush=""');
    expect(terminalHtml).not.toContain("max-w-[192px]");
  });
});
