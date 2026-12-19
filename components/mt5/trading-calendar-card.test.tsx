import { describe, expect, it } from "bun:test";
import React from "react";
import { renderToString } from "react-dom/server";
import type { Mt5AccountSummary, Mt5HistoryTrade } from "@/lib/mt5/types";
import { TradingCalendarCard } from "./trading-calendar-card";

const todayIso = new Date().toISOString();

const ACCOUNT: Mt5AccountSummary = {
  login: 1001,
  name: "Desk",
  broker: "Demo",
  server: "Demo",
  currency: "USD",
  balance: 10000,
  equity: 10450,
  margin: 0,
  freeMargin: 10450,
  marginLevel: 0,
  floatingProfit: 0,
  leverage: 100,
  isLive: false,
  lastUpdated: todayIso,
};

const HISTORY: Mt5HistoryTrade[] = [
  {
    ticket: 101,
    symbol: "XAUUSD",
    type: "BUY",
    volume: 0.2,
    openPrice: 3560,
    closePrice: 3572,
    openTime: todayIso,
    closeTime: todayIso,
    commission: -1.4,
    swap: 0,
    profit: 240,
  },
  {
    ticket: 102,
    symbol: "EURUSD",
    type: "SELL",
    volume: 0.5,
    openPrice: 1.09,
    closePrice: 1.092,
    openTime: todayIso,
    closeTime: todayIso,
    commission: -2,
    swap: 0,
    profit: -100,
  },
];

describe("TradingCalendarCard", () => {
  it("renders 4 consolidated KPI cards and PanelUI HeatmapChart cadence panel without overlapping Distribution", () => {
    const html = renderToString(<TradingCalendarCard account={ACCOUNT} history={HISTORY} />);

    expect(html).toContain("Monthly Range");
    expect(html).toContain("Weekly Range");
    expect(html).toContain("Streak Record");
    expect(html).toContain("Consistency");
    expect(html).toContain("Freq");
    expect(html).toContain("P&amp;L");
    expect(html).toContain("16W");
    expect(html).toContain("20W");
    expect(html).toContain("26W");
    expect(html).toContain('data-slot="heatmap-chart"');
    expect(html).toContain('data-slot="heatmap-chart-header"');
    expect(html).toContain('data-slot="heatmap-chart-x-axis"');
    expect(html).toContain('data-slot="heatmap-chart-y-axis"');
    expect(html).toContain("grow shrink-0 flex flex-col justify-between");
    expect(html).toContain("Day Win");
    expect(html).toContain("Day WR");
    expect(html).toContain("20-week trading cadence");
    expect(html).not.toContain("lucide-shield");
  });

  it("normalizes USDC/USDT account currency to $ and keeps compact mobile cell labels", () => {
    const usdcAccount = { ...ACCOUNT, currency: "USDC" };
    const html = renderToString(<TradingCalendarCard account={usdcAccount} history={HISTORY} />);
    expect(html).not.toContain("USDC ");
    expect(html).toContain("$");
    expect(html).toContain("whitespace-nowrap");
  });
});
