import { describe, expect, it } from "bun:test";
import React from "react";
import { renderToString } from "react-dom/server";
import {
  computeEstimatedSlTpPnl,
  computePositionCorridor,
  PositionRangeCorridor,
} from "./position-range-corridor";
import { computeElapsedParts, TradeChronometer } from "./trade-chronometer";
import { TerminalBottomDock } from "@/components/panels/terminal-canvas/terminal-bottom-dock";
import { HistoryTradesTable } from "@/components/mt5/history-trades-table";
import { DEFAULT_TRADE_OVERLAY_CONFIG } from "@/lib/desk/trade-overlays";
import { MOCK_DEMO_ACCOUNT, MOCK_DEMO_HISTORY, MOCK_DEMO_POSITIONS } from "@/lib/mt5/mock-data";
import type { Mt5Position } from "@/lib/mt5/types";

describe("computePositionCorridor", () => {
  it("normalizes SELL position so moving lower advances toward TP (right)", () => {
    const m = computePositionCorridor({
      type: "SELL",
      openPrice: 3562.95,
      currentPrice: 3523.3,
      sl: 3572.95,
      tp: 3522.95,
    });

    expect(m.hasSl).toBe(true);
    expect(m.hasTp).toBe(true);
    expect(m.isFavorable).toBe(true);
    expect(m.rMultiple).not.toBeNull();
    expect(m.rMultiple!).toBeCloseTo(3.965, 2);
    expect(m.tpProgressPct!).toBeCloseTo(99.125, 1);
    expect(m.plannedRr!).toBeCloseTo(4.0, 2);
    expect(m.currentRatio!).toBeGreaterThan(m.entryRatio!);
    expect(m.currentRatio!).toBeGreaterThan(0.95);
  });

  it("handles BUY position in drawdown (negative R-multiple)", () => {
    const m = computePositionCorridor({
      type: "BUY",
      openPrice: 1.1,
      currentPrice: 1.095,
      sl: 1.09,
      tp: 1.12,
    });

    expect(m.isFavorable).toBe(false);
    expect(m.rMultiple!).toBeCloseTo(-0.5, 2);
    expect(m.tpProgressPct!).toBeCloseTo(-25, 1);
    expect(m.currentRatio!).toBeLessThan(m.entryRatio!);
  });

  it("handles missing SL or TP honestly without fabricating metrics", () => {
    const noSl = computePositionCorridor({
      type: "BUY",
      openPrice: 100,
      currentPrice: 105,
      sl: 0,
      tp: 110,
    });
    expect(noSl.hasSl).toBe(false);
    expect(noSl.rMultiple).toBeNull();
    expect(noSl.tpProgressPct!).toBeCloseTo(50, 1);
    expect(noSl.entryRatio).not.toBeNull();

    const unbracketed = computePositionCorridor({
      type: "SELL",
      openPrice: 100,
      currentPrice: 98,
      sl: 0,
      tp: 0,
    });
    expect(unbracketed.hasSl).toBe(false);
    expect(unbracketed.slState).toBe("none");
    expect(unbracketed.hasTp).toBe(false);
    expect(unbracketed.rMultiple).toBeNull();
    expect(unbracketed.entryRatio).toBeNull();
  });

  it("reports BE and BE+ (profit-locked SL) honestly instead of No SL", () => {
    const be = computePositionCorridor({
      type: "BUY",
      openPrice: 3565.9,
      currentPrice: 3580.0,
      sl: 3565.9,
      tp: 3600.0,
    });
    expect(be.hasSl).toBe(true);
    expect(be.slState).toBe("be");
    expect(be.rMultiple).toBeNull();
    expect(be.plannedRr).toBeNull();

    const beEst = computeEstimatedSlTpPnl({
      type: "BUY",
      volume: 2,
      openPrice: 3565.9,
      sl: 3565.9,
      tp: 3600.0,
    });
    expect(beEst.estSlPnl).toBe(0);

    const profitLock = computePositionCorridor({
      type: "SELL",
      openPrice: 3565.9,
      currentPrice: 3542.85,
      sl: 3564.63,
      tp: 3530.24,
    });
    expect(profitLock.hasSl).toBe(true);
    expect(profitLock.slState).toBe("profit_lock");
    expect(profitLock.rMultiple).toBeNull();
    expect(profitLock.tpProgressPct!).toBeCloseTo(64.6, 1);

    const lockHtml = renderToString(
      <PositionRangeCorridor
        position={{
          ticket: 10,
          symbol: "XAUUSD",
          type: "SELL",
          volume: 2,
          openPrice: 3565.9,
          currentPrice: 3542.85,
          sl: 3564.63,
          tp: 3530.24,
          profit: 46.1,
          swap: 0,
          commission: -1.1,
          openTime: "2026-12-30T07:09:00.000Z",
        }}
        decimals={2}
        locale="en"
        showEstimatedPnl
        layout="pro"
      />,
    ).replace(/<!--.*?-->/g, "");
    expect(lockHtml).toContain("BE+");
    expect(lockHtml).not.toContain("No SL");
    expect(lockHtml).not.toContain("bg-bear/[0.12]");

    const beHtml = renderToString(
      <PositionRangeCorridor
        position={{
          ticket: 11,
          symbol: "XAUUSD",
          type: "BUY",
          volume: 2,
          openPrice: 3565.9,
          currentPrice: 3580.0,
          sl: 3565.9,
          tp: 3600.0,
          profit: 28.2,
          swap: 0,
          commission: -1.1,
          openTime: "2026-12-30T07:09:00.000Z",
        }}
        decimals={2}
        locale="vi"
        showEstimatedPnl
        layout="pro"
      />,
    ).replace(/<!--.*?-->/g, "");
    expect(beHtml).toContain(">BE<");
    expect(beHtml).not.toContain("Không SL");
    expect(beHtml).not.toContain("bg-bear/[0.12]");
  });

  it("renders PositionRangeCorridor cleanly for full and unbracketed states", () => {
    const fullHtml = renderToString(
      <PositionRangeCorridor
        position={{
          ticket: 1,
          symbol: "XAUUSD",
          type: "SELL",
          volume: 0.04,
          openPrice: 3562.95,
          currentPrice: 3523.3,
          sl: 3572.95,
          tp: 3522.95,
          profit: 118.6,
          swap: 0,
          commission: 0,
          openTime: "2026-11-25T02:36:39.000Z",
        }}
        decimals={2}
        locale="en"
      />,
    );
    expect(fullHtml).toContain("+4.0R");
    expect(fullHtml).toContain("99% → TP");
    expect(fullHtml).toContain("3572.95");
    expect(fullHtml).toContain("3522.95");

    const unbracketedHtml = renderToString(
      <PositionRangeCorridor
        position={{
          ticket: 2,
          symbol: "EURUSD",
          type: "BUY",
          volume: 0.1,
          openPrice: 1.085,
          currentPrice: 1.086,
          sl: 0,
          tp: 0,
          profit: 10,
          swap: 0,
          commission: 0,
          openTime: "2026-11-25T02:36:39.000Z",
        }}
        decimals={5}
        locale="en"
      />,
    );
    expect(unbracketedHtml).toContain("No SL");
    expect(unbracketedHtml).toContain("Open TP");
    expect(unbracketedHtml).toContain("Unbracketed");

    const est = computeEstimatedSlTpPnl({
      type: "SELL",
      volume: 1.5,
      openPrice: 3778.5,
      sl: 3786.9,
      tp: 3752.77,
    });
    expect(est.estSlPnl).toBeCloseTo(-12.6, 2);
    expect(est.estTpPnl).toBeCloseTo(38.595, 2);

    const estHtml = renderToString(
      <PositionRangeCorridor
        position={{
          ticket: 3,
          symbol: "XAUUSD",
          type: "SELL",
          volume: 1.5,
          openPrice: 3778.5,
          currentPrice: 3769.05,
          sl: 3786.9,
          tp: 3752.77,
          profit: 14.17,
          swap: 0,
          commission: -0.24,
          openTime: "2026-12-10T07:27:05.000Z",
        }}
        decimals={2}
        locale="en"
        showEstimatedPnl
      />,
    ).replace(/<!--.*?-->/g, "");
    expect(estHtml).toContain("-$12.60");
    expect(estHtml).toContain("+$38.60");

    const fullLabelHtml = renderToString(
      <PositionRangeCorridor
        position={{
          ticket: 4,
          symbol: "XAUUSD",
          type: "SELL",
          volume: 1.5,
          openPrice: 3778.5,
          currentPrice: 3766.15,
          sl: 3786.9,
          tp: 3752.77,
          profit: 18.52,
          swap: 0,
          commission: -0.24,
          openTime: "2026-12-10T07:27:05.000Z",
        }}
        decimals={2}
        locale="vi"
        showEstimatedPnl
        fullLabels
      />,
    ).replace(/<!--.*?-->/g, "");
    expect(fullLabelHtml).toContain("Cắt lỗ");
    expect(fullLabelHtml).toContain("Chốt lời");
    expect(fullLabelHtml).toContain("Tỷ lệ");
    expect(fullLabelHtml).toContain("tới Chốt lời");
  });
});

describe("TradeChronometer", () => {
  it("classifies scalp, intraday, and swing phases accurately", () => {
    const start = "2026-11-25T08:00:00.000Z";
    const scalp = computeElapsedParts(start, Date.parse("2026-11-25T08:12:05.000Z"));
    expect(scalp?.phase).toBe("scalp");
    expect(scalp?.formatted).toBe("00:12:05");

    const intra = computeElapsedParts(start, Date.parse("2026-11-25T11:49:06.000Z"));
    expect(intra?.phase).toBe("intraday");
    expect(intra?.formatted).toBe("03:49:06");

    const swing = computeElapsedParts(start, Date.parse("2026-11-26T10:05:09.000Z"));
    expect(swing?.phase).toBe("swing");
    expect(swing?.days).toBe(1);
    expect(swing?.formatted).toBe("1d 02:05:09");
  });

  it("aligns winter MT5 broker time (UTC+2) and explicit serverOffsetHours without +1h drift", () => {
    // 2026-11-25 is winter time (EET = UTC+2): broker 14:51:11 == 12:51:11 UTC == 19:51:11 VN (UTC+7)
    const nowMs = Date.parse("2026-11-25T12:52:46.000Z"); // 19:52:46 VN (+00:01:35 elapsed)
    const winterAuto = computeElapsedParts("2026.11.25 14:51:11", nowMs);
    expect(winterAuto?.formatted).toBe("00:01:35");
    expect(winterAuto?.phase).toBe("scalp");

    const explicitOffset = computeElapsedParts("2026.11.25 14:51:11", nowMs, 2);
    expect(explicitOffset?.formatted).toBe("00:01:35");

    const html = renderToString(
      <TradeChronometer
        openTime="2026.11.25 14:51:11"
        endTime={nowMs}
        serverOffsetHours={2}
        mode="live"
        showOpenTime
      />,
    );
    expect(html).toContain("25/11/2026 19:51:11");
    expect(html).toContain("00:01:35");
    expect(html).toContain("Scalp");
  });

  it("renders live and closed modes without emojis", () => {
    const liveHtml = renderToString(
      <TradeChronometer
        openTime="2026-11-25T08:00:00.000Z"
        endTime={Date.parse("2026-11-25T11:49:06.000Z")}
        mode="live"
        showOpenTime
      />,
    );
    expect(liveHtml).toContain('data-slot="trade-chronometer"');
    expect(liveHtml).toContain('data-phase="intraday"');
    expect(liveHtml).toContain("03:49:06");
    expect(liveHtml).toContain("Intraday");
    expect(liveHtml).toContain("<svg");
    expect(liveHtml).not.toContain("⏱");

    const closedHtml = renderToString(
      <TradeChronometer
        openTime="2026-11-25T08:00:00.000Z"
        endTime="2026-11-25T08:45:12.000Z"
        mode="closed"
        compact
      />,
    );
    expect(closedHtml).toContain('data-mode="closed"');
    expect(closedHtml).toContain("00:45:12");
    expect(closedHtml).not.toContain("⏱");
  });
});

describe("TerminalBottomDock", () => {
  it("renders streamlined under-rail tabs, collapsed search/display controls, and zero emojis", () => {
    const html = renderToString(
      <TerminalBottomDock
        activeTab="positions"
        onTabChange={() => {}}
        searchTerm=""
        onSearchTermChange={() => {}}
        isChartMaximized={false}
        onToggleMaximizeChart={() => {}}
        symbol="XAUUSD"
        locale="en"
        positions={MOCK_DEMO_POSITIONS}
        history={MOCK_DEMO_HISTORY}
        account={MOCK_DEMO_ACCOUNT}
        filteredNewsEvents={[]}
        tradeOverlayConfig={DEFAULT_TRADE_OVERLAY_CONFIG}
        onTradeOverlayConfigChange={() => {}}
        onOpenOverlaySettings={() => {}}
        onSelectSymbol={() => {}}
      />,
    );

    expect(html).toContain('data-slot="terminal-bottom-dock"');
    expect(html).toContain('data-slot="positions-execution-deck"');
    expect(html).toContain('data-slot="trade-chronometer"');
    expect(html).toContain('data-slot="dock-search-toggle"');
    expect(html).toContain('data-slot="dock-display-trigger"');
    expect(html).toContain("Open positions");
    expect(html).toContain("Trade history");
    expect(html).toContain("News");
    expect(html).not.toContain("News:");
    expect(html).not.toContain("Filter symbol...");
    expect(html).not.toContain("⏱");
  });

  it("renders actionable empty state buttons on News tab when filtered to high impact", () => {
    const html = renderToString(
      <TerminalBottomDock
        activeTab="news"
        onTabChange={() => {}}
        searchTerm=""
        onSearchTermChange={() => {}}
        isChartMaximized={false}
        onToggleMaximizeChart={() => {}}
        symbol="XAUUSD"
        locale="en"
        positions={[]}
        history={[]}
        filteredNewsEvents={[]}
        tradeOverlayConfig={{ ...DEFAULT_TRADE_OVERLAY_CONFIG, newsPriorityFilter: "high" }}
        onTradeOverlayConfigChange={() => {}}
        onOpenOverlaySettings={() => {}}
        onSelectSymbol={() => {}}
      />,
    );

    expect(html).toContain("Show Med+");
    expect(html).toContain("Show All");
    expect(html).not.toContain('data-slot="scroll-area"');
    expect(html).not.toContain("min-h-[116px]");
    expect(html).toContain("m-auto");
  });

  it("orients dock toggle downward when open, upward when collapsed, and avoids orphan dot on empty positions", () => {
    const baseProps = {
      activeTab: "positions" as const,
      onTabChange: () => {},
      searchTerm: "",
      onSearchTermChange: () => {},
      onToggleMaximizeChart: () => {},
      symbol: "XAUUSD",
      locale: "en" as const,
      positions: [],
      history: [],
      filteredNewsEvents: [],
      tradeOverlayConfig: DEFAULT_TRADE_OVERLAY_CONFIG,
      onTradeOverlayConfigChange: () => {},
      onOpenOverlaySettings: () => {},
      onSelectSymbol: () => {},
    };

    const openHtml = renderToString(
      <TerminalBottomDock {...baseProps} isChartMaximized={false} />,
    );
    expect(openHtml).toContain('data-slot="dock-toggle"');
    expect(openHtml).toContain('data-slot="dock-body"');
    expect(openHtml).toContain('data-dock-state="open"');
    expect(openHtml).toContain('data-phase="open"');
    expect(openHtml).toContain('aria-expanded="true"');
    expect(openHtml).toContain('aria-label="Collapse dock"');
    expect(openHtml).toContain("rotate-180");
    expect(openHtml).not.toContain('border/60">·</span></span><span>Vol');

    const collapsedHtml = renderToString(
      <TerminalBottomDock {...baseProps} isChartMaximized={true} />,
    );
    expect(collapsedHtml).toContain('data-slot="dock-toggle"');
    expect(collapsedHtml).toContain('data-dock-state="collapsed"');
    expect(collapsedHtml).not.toContain('data-slot="dock-body"');
    expect(collapsedHtml).not.toContain('data-slot="dock-search-toggle"');
    expect(collapsedHtml).toContain('aria-expanded="false"');
    expect(collapsedHtml).toContain('aria-label="Expand dock"');
    expect(collapsedHtml).toContain("Expand");
    expect(collapsedHtml).toContain("⌘M");
    expect(collapsedHtml).not.toContain("rotate-180");

    const collapsedWithPositionsHtml = renderToString(
      <TerminalBottomDock
        {...baseProps}
        positions={MOCK_DEMO_POSITIONS}
        account={MOCK_DEMO_ACCOUNT}
        isChartMaximized={true}
      />,
    );
    expect(collapsedWithPositionsHtml).toContain('data-slot="dock-collapsed-pnl"');
  });

  it("renders News events separated by date and grouped by shared date and time without 12h or MM/DD", () => {
    const upcomingAt = new Date(Date.now() + 60 * 60_000).toISOString();
    const html = renderToString(
      <TerminalBottomDock
        activeTab="news"
        onTabChange={() => {}}
        searchTerm=""
        onSearchTermChange={() => {}}
        isChartMaximized={false}
        onToggleMaximizeChart={() => {}}
        symbol="XAUUSD"
        locale="en"
        positions={[]}
        history={[]}
        filteredNewsEvents={[
          {
            title: "CB Consumer Confidence",
            currency: "USD",
            at: "2026-11-24T15:00:00.000Z",
            impact: "medium",
            actual: "103.3",
            forecast: "97.4",
            previous: "91.9",
          },
          {
            title: "Flash Manufacturing PMI",
            currency: "USD",
            at: "2026-11-23T14:45:00.000Z",
            impact: "medium",
            actual: "54.5",
            forecast: "54.5",
            previous: "54.0",
          },
          {
            title: "Flash Services PMI",
            currency: "USD",
            at: "2026-11-23T14:45:00.000Z",
            impact: "medium",
            actual: "54.7",
            forecast: "55.6",
            previous: "56.1",
          },
          {
            title: "FOMC Minutes",
            currency: "USD",
            at: upcomingAt,
            impact: "high",
            forecast: "--",
            previous: "--",
          },
        ]}
        tradeOverlayConfig={{ ...DEFAULT_TRADE_OVERLAY_CONFIG, newsPriorityFilter: "medium_high" }}
        onTradeOverlayConfigChange={() => {}}
        onOpenOverlaySettings={() => {}}
        onSelectSymbol={() => {}}
      />,
    ).replace(/<!--.*?-->/g, "");

    expect(html).toContain("2026-11-24");
    expect(html).toContain("22:00");
    expect(html).not.toContain("2026-11-24 22:00");
    expect(html).not.toContain("11/24");
    expect(html).not.toContain("10:00 PM");

    // Shared date (2026-11-23) and shared time (21:45) each appear only once for both PMI events
    expect(html.split("2026-11-23").length - 1).toBe(1);
    expect(html.split("21:45").length - 1).toBe(1);
    expect(html).toContain("Flash Manufacturing PMI");
    expect(html).toContain("Flash Services PMI");
    expect(html).toContain("in ");
  });

  it("renders Open Orders tab in TerminalBottomDock when Propr openOrders are supplied", () => {
    const html = renderToString(
      <TerminalBottomDock
        activeTab="orders"
        onTabChange={() => {}}
        searchTerm=""
        onSearchTermChange={() => {}}
        isChartMaximized={false}
        onToggleMaximizeChart={() => {}}
        symbol="XAUUSD"
        locale="en"
        positions={[]}
        openOrders={[
          {
            orderId: "urn:prp-order:1",
            intentId: "01TEST",
            accountId: "urn:prp-account:1",
            exchange: "hyperliquid",
            productType: "perp",
            asset: "xyz:GOLD",
            base: "GOLD",
            quote: "USDC",
            type: "take_profit_market",
            side: "sell",
            positionSide: "long",
            timeInForce: "GTC",
            status: "open",
            quantity: "2",
            triggerPrice: "3809.39",
            reduceOnly: true,
            closePosition: false,
            cumulativeQuantity: "0",
            cumulativeQuote: "0",
            createdAt: "2026-12-07T15:37:35.000Z",
            updatedAt: "2026-12-07T15:37:35.000Z",
          },
        ]}
        proprAccountId="urn:prp-account:1"
        history={[]}
        filteredNewsEvents={[]}
        tradeOverlayConfig={DEFAULT_TRADE_OVERLAY_CONFIG}
        onTradeOverlayConfigChange={() => {}}
        onOpenOverlaySettings={() => {}}
        onSelectSymbol={() => {}}
      />,
    ).replace(/<!--.*?-->/g, "");

    expect(html).toContain("Open orders");
    expect(html).toContain('data-slot="open-orders-table"');
    expect(html).toContain('data-slot="orders-execution-deck"');
    expect(html).toContain('data-slot="order-deck-row"');
    expect(html).not.toContain('data-slot="scroll-area"');
    expect(html).toContain("XAUUSD");
    expect(html).toContain("Take Profit Market");
    expect(html).toContain("Reduce Only");
    expect(html).toContain("Good Till Cancel (GTC)");
    expect(html).toContain("Order Value");
    expect(html).toContain("Trigger Price");
    expect(html).toContain("$3809.39");
    expect(html).toContain("Cancel Order");
  });

  it("renders position-linked Stop Loss and Take Profit orders with directional progress and estimated outcome", () => {
    const html = renderToString(
      <TerminalBottomDock
        activeTab="orders"
        onTabChange={() => {}}
        searchTerm=""
        onSearchTermChange={() => {}}
        isChartMaximized={false}
        onToggleMaximizeChart={() => {}}
        symbol="XAUUSD"
        locale="en"
        positions={[
          {
            ticket: 62588420,
            symbol: "XAUUSD",
            type: "SELL",
            volume: 1.5,
            openPrice: 3778.5,
            currentPrice: 3772.75,
            sl: 3786.9,
            tp: 3752.77,
            profit: 8.63,
            swap: 0,
            commission: 0,
            openTime: "2026-12-10T14:26:45.000Z",
          },
        ]}
        openOrders={[
          {
            orderId: "urn:prp-order:sl-1",
            intentId: "01SL",
            accountId: "urn:prp-account:1",
            exchange: "hyperliquid",
            productType: "perp",
            asset: "xyz:GOLD",
            base: "GOLD",
            quote: "USDC",
            type: "stop_market",
            side: "buy",
            positionSide: "short",
            timeInForce: "GTC",
            status: "open",
            quantity: "1.5",
            triggerPrice: "3786.9",
            reduceOnly: true,
            closePosition: false,
            cumulativeQuantity: "0",
            cumulativeQuote: "0",
            createdAt: "2026-12-10T14:26:45.000Z",
            updatedAt: "2026-12-10T14:26:45.000Z",
          },
          {
            orderId: "urn:prp-order:tp-1",
            intentId: "01TP",
            accountId: "urn:prp-account:1",
            exchange: "hyperliquid",
            productType: "perp",
            asset: "xyz:GOLD",
            base: "GOLD",
            quote: "USDC",
            type: "take_profit_market",
            side: "buy",
            positionSide: "short",
            timeInForce: "GTC",
            status: "open",
            quantity: "1.5",
            triggerPrice: "3752.77",
            reduceOnly: true,
            closePosition: false,
            cumulativeQuantity: "0",
            cumulativeQuote: "0",
            createdAt: "2026-12-10T14:26:45.000Z",
            updatedAt: "2026-12-10T14:26:45.000Z",
          },
        ]}
        proprAccountId="urn:prp-account:1"
        history={[]}
        filteredNewsEvents={[]}
        tradeOverlayConfig={DEFAULT_TRADE_OVERLAY_CONFIG}
        onTradeOverlayConfigChange={() => {}}
        onOpenOverlaySettings={() => {}}
        onSelectSymbol={() => {}}
      />,
    ).replace(/<!--.*?-->/g, "");

    expect(html).toContain("$3786.90");
    expect(html).toContain("$3752.77");
    expect(html).toContain("Reduce Only (Close Short)");
    expect(html).toContain("Safe buffer");
    expect(html).toContain("22%");
    expect(html).toContain("to Take Profit");
    expect(html).toContain("Estimated Loss at Stop");
    expect(html).toContain("-$12.60");
    expect(html).toContain("Estimated Profit at Target");
    expect(html).toContain("+$38.60");
    expect(html).toContain("Waiting for trigger");
    expect(html).not.toContain('width:92%');
    expect(html).toContain("snap-y");
    expect(html).toContain("snap-mandatory");
    expect(html).toContain("snap-start");
    expect(html).toContain("h-[var(--dock-card-h,auto)]");
    expect(html).toContain('data-layout="two-tier"');
  });

  it("renders Propr units (GOLD instead of Lots) and TP/SL + Close buttons only for Propr positions", () => {
    const proprPosId = "urn:prp-position:gold-1";
    const { hashProprIdToNumber } = require("@/lib/propr/mt5-adapter") as typeof import("@/lib/propr/mt5-adapter");
    const ticket = hashProprIdToNumber(proprPosId);

    const samplePos: Mt5Position = {
      ticket,
      symbol: "XAUUSD",
      type: "BUY",
      volume: 1,
      openPrice: 3758.3,
      currentPrice: 3762.05,
      sl: 0,
      tp: 0,
      profit: 3.75,
      swap: 0,
      commission: -0.34,
      openTime: "2026-12-07T13:12:50.000Z",
      comment: "ISOLATED 8x · xyz:GOLD",
    };

    const proprHtml = renderToString(
      <TerminalBottomDock
        activeTab="positions"
        onTabChange={() => {}}
        searchTerm=""
        onSearchTermChange={() => {}}
        isChartMaximized={false}
        onToggleMaximizeChart={() => {}}
        symbol="XAUUSD"
        locale="en"
        positions={[samplePos]}
        proprAccountId="urn:prp-account:1"
        proprPositions={[
          {
            positionId: proprPosId,
            accountId: "urn:prp-account:1",
            exchange: "hyperliquid",
            productType: "perp",
            status: "open",
            asset: "xyz:GOLD",
            base: "GOLD",
            quote: "USDC",
            positionSide: "long",
            leverage: "8",
            marginMode: "isolated",
            quantity: "1",
            entryPrice: "3758.3",
            markPrice: "3762.05",
            unrealizedPnl: "3.75",
            realizedPnl: "0",
            marginUsed: "469.78",
            notionalValue: "3762.05",
          },
        ]}
        account={{
          login: 123456,
          name: "Free Trial",
          broker: "Propr (Hyperliquid)",
          server: "Propr-Challenge-Live",
          balance: 5003.2,
          equity: 5006.61,
          margin: 469.78,
          freeMargin: 4536.83,
          marginLevel: 1065,
          floatingProfit: 3.75,
          currency: "USDC",
          leverage: 8,
          isLive: true,
          lastUpdated: new Date().toISOString(),
        }}
        history={[]}
        filteredNewsEvents={[]}
        tradeOverlayConfig={DEFAULT_TRADE_OVERLAY_CONFIG}
        onTradeOverlayConfigChange={() => {}}
        onOpenOverlaySettings={() => {}}
        onSelectSymbol={() => {}}
      />,
    ).replace(/<!--.*?-->/g, "");

    expect(proprHtml).toContain("1 GOLD");
    expect(proprHtml).not.toContain("1.00L");
    expect(proprHtml).not.toContain("Vol 1.00L");
    expect(proprHtml).toContain("Targets");
    expect(proprHtml).toContain("Close");
    expect(proprHtml).toContain("Position Value:");

    const mt5Html = renderToString(
      <TerminalBottomDock
        activeTab="positions"
        onTabChange={() => {}}
        searchTerm=""
        onSearchTermChange={() => {}}
        isChartMaximized={false}
        onToggleMaximizeChart={() => {}}
        symbol="XAUUSD"
        locale="en"
        positions={[samplePos]}
        account={{
          login: 998877,
          name: "MT5 Demo",
          broker: "MetaQuotes Demo",
          server: "MetaQuotes-Demo",
          balance: 10000,
          equity: 10003.75,
          margin: 100,
          freeMargin: 9903.75,
          marginLevel: 10000,
          floatingProfit: 3.75,
          currency: "USD",
          leverage: 100,
          isLive: false,
          lastUpdated: new Date().toISOString(),
        }}
        history={[]}
        filteredNewsEvents={[]}
        tradeOverlayConfig={DEFAULT_TRADE_OVERLAY_CONFIG}
        onTradeOverlayConfigChange={() => {}}
        onOpenOverlaySettings={() => {}}
        onSelectSymbol={() => {}}
      />,
    ).replace(/<!--.*?-->/g, "");

    expect(mt5Html).toContain("1.00L");
    expect(mt5Html).not.toContain("1 GOLD");
    expect(mt5Html).not.toContain("Edit TP/SL");
  });

  it("formats HistoryTradesTable open/close prices without floating point artifacts (2 decimals for XAUUSD)", () => {
    const html = renderToString(
      <HistoryTradesTable
        variant="terminal"
        hideToolbar
        history={[
          {
            ticket: 80398013,
            symbol: "XAUUSD",
            type: "SELL",
            volume: 1.2,
            openPrice: 3781.2,
            closePrice: 3755.6999999999994,
            profit: 30,
            swap: -0.05,
            commission: 0,
            openTime: "2026-12-07T10:08:08.000Z",
            closeTime: "2026-12-07T12:03:59.000Z",
            comment: "",
          },
          {
            ticket: 95086344,
            symbol: "XAUUSD",
            type: "BUY",
            volume: 2,
            openPrice: 3785.2,
            closePrice: 3778.313097,
            profit: -14.64,
            swap: 0.05,
            commission: 0,
            openTime: "2026-12-07T08:37:35.000Z",
            closeTime: "2026-12-07T09:49:06.000Z",
            comment: "",
          },
        ]}
      />,
    ).replace(/<!--.*?-->/g, "");

    expect(html).toContain('data-slot="history-execution-deck"');
    expect(html).toContain('data-slot="history-deck-row"');
    expect(html).toContain("Lệnh Thắng");
    expect(html).toContain("Lệnh Thua");
    expect(html).toContain("Giá vào → Giá đóng:");
    expect(html).toContain("Thời gian giữ:");
    expect(html).toContain("Phí giao dịch:");
    expect(html).toContain("3781.20");
    expect(html).toContain("3755.70");
    expect(html).toContain("3785.20");
    expect(html).toContain("3778.31");
    expect(html).not.toContain("3755.6999999999994");
    expect(html).not.toContain("3778.313097");
    expect(html).toContain("snap-y");
    expect(html).toContain("snap-mandatory");
    expect(html).toContain("snap-start");
    expect(html).toContain("h-[var(--dock-card-h,auto)]");
    expect(html).toContain('data-layout="two-tier"');
    // Win extends right from centered 50% Entry; loss extends left with proportional shorter bar
    expect(html).toContain("left:50%");
    expect(html).toContain("width:48%");
    expect(html).toContain("width:12.9");
  });
});
