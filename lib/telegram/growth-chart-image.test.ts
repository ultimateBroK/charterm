import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildGrowthChartSvg,
  computeNiceYScale,
  GROWTH_CHART_WIDTH,
  GROWTH_CHART_HEIGHT,
} from "./growth-chart-image";
import type { Mt5AccountSummary } from "@/lib/mt5/types";
import type { TradingOverviewData } from "@/lib/mt5/analytics";

function makeMockAccount(): Mt5AccountSummary {
  return {
    login: 88492015,
    name: "Test Account",
    server: "MetaQuotes-Demo",
    currency: "USD",
    balance: 10171.76,
    equity: 10171.76,
    profit: 0,
    margin: 0,
    freeMargin: 10171.76,
    leverage: 100,
    initialBalance: 10000,
  };
}

function makeMockOverview(): TradingOverviewData {
  return {
    netPnL: 171.76,
    netPnLChangePercent: 1.72,
    sparklineData: [],
    avgRealizedRR: 1.5,
    targetRR: 2.0,
    winRatePercent: 60.0,
    winRateChangePercent: 0,
    winsCount: 6,
    lossesCount: 4,
    beCount: 0,
    profitFactor: 1.85,
    weeklyDistribution: [],
    sessions: {
      london: { name: "London", timeRange: "", flag: "🇬🇧", profitPercent: 1.0, trades: 5, winRate: 60, type: "PROFIT" },
      newYork: { name: "New York", timeRange: "", flag: "🇺🇸", profitPercent: 0.72, trades: 5, winRate: 60, type: "PROFIT" },
      asia: { name: "Asia", timeRange: "", flag: "🇯🇵", profitPercent: 0, trades: 0, winRate: 0, type: "BREAKEVEN" },
      outside: { name: "Outside", timeRange: "", flag: "🌐", profitPercent: 0, trades: 0, winRate: 0, type: "BREAKEVEN" },
    },
    cumulativePnl: {
      current: 171.76,
      period: 171.76,
      peak: 519.7,
      trough: -207.5,
      points: [
        { date: "2026-07-22", pnl: -150.0, cumulativePnl: -150.0 },
        { date: "2026-07-24", pnl: 250.0, cumulativePnl: 100.0, isPeak: false },
        { date: "2026-07-26", pnl: -307.5, cumulativePnl: -207.5, isTrough: true },
        { date: "2026-07-28", pnl: 380.0, cumulativePnl: 172.5 },
        { date: "2026-07-30", pnl: 147.5, cumulativePnl: 320.0 },
        { date: "2026-08-03", pnl: 199.7, cumulativePnl: 519.7, isPeak: true },
        { date: "2026-08-07", pnl: -347.94, cumulativePnl: 171.76 },
      ],
    },
    pnlStats: {
      avgDailyPnL: 24.5,
      avgTradePnL: 17.17,
      avgWinningTrade: 80,
      avgLosingTrade: -50,
      avgWinningDay: 150,
      avgLosingDay: -100,
    },
    tradingActivity: {
      totalTrades: 10,
      winningTrades: 6,
      losingTrades: 4,
      openTrades: 0,
      tradingDays: 7,
      avgDailyVolume: 0.2,
    },
    streaksAndPatterns: {
      maxWinStreak: 3,
      maxLossStreak: 2,
      maxWinningDays: 3,
      maxLosingDays: 2,
    },
    costsAndFees: {
      totalCommissions: -10,
      totalSwap: 0,
    },
    dailyPnl: {
      daysCount: 7,
      points: [],
    },
    performanceOverview: {
      avgTradeWin: 80,
      avgTradeLoss: -50,
      weeklyBest: 380,
      weeklyWorst: -307.5,
      avgStreakWin: 2,
      avgStreakLoss: 1.5,
      bestTrade: 250,
      worstTrade: -150,
      monthlyBest: 519.7,
      monthlyWorst: -207.5,
      maxStreakWin: 3,
      maxStreakLoss: 2,
    },
    longShortStats: {
      totalTrades: 10,
      win: { totalWinners: 6, bestWin: 250, avgWin: 80, avgWinDuration: "2h", avgWinStreak: 2, maxWinStreak: 3 },
      loss: { totalLosers: 4, worstLoss: -150, avgLoss: -50, avgLossDuration: "1h", avgLossStreak: 1.5, maxLossStreak: 2 },
    },
  };
}

describe("computeNiceYScale", () => {
  it("guarantees $0 baseline is included as an explicit round grid tick", () => {
    const scale = computeNiceYScale(-147.84, 0, 6);
    assert.ok(scale.ticks.includes(0), "$0 baseline must be included in ticks");
    // Verify tick step is a nice round number (e.g. 50)
    const step = scale.ticks[0] - scale.ticks[1];
    assert.equal(step % 1, 0, "tick step must be integer");
  });
});

describe("buildGrowthChartSvg", () => {
  it("renders a pure-black background canvas synchronized with Telegram theme", () => {
    const svg = buildGrowthChartSvg({
      account: makeMockAccount(),
      overview: makeMockOverview(),
      language: "vi",
    });

    assert.match(svg, /<svg /);
    assert.match(svg, /fill="#000000"/);
    assert.match(svg, new RegExp(`width="${GROWTH_CHART_WIDTH}" height="${GROWTH_CHART_HEIGHT}"`));
    assert.match(svg, /viewBox="0 0 1600 900"/);
  });

  it("renders header metrics cards and account info correctly", () => {
    const svg = buildGrowthChartSvg({
      account: makeMockAccount(),
      overview: makeMockOverview(),
      language: "vi",
    });

    assert.match(svg, /BÁO CÁO TĂNG TRƯỜNG TÀI KHOẢN/);
    assert.match(svg, /Login #88492015/);
    assert.match(svg, /MetaQuotes-Demo/);
    assert.match(svg, /\+171\.76 USD/);
    assert.match(svg, /SỐ DƯ \(BALANCE\)/);
    assert.match(svg, /TÀI SẢN \(EQUITY\)/);
    assert.match(svg, /TỶ LỆ THẮNG \(WIN RATE\)/);
    assert.match(svg, /SỤT GIẢM TỐI ĐA/);
  });

  it("prepends initial zero baseline and formats Y axis negative prices correctly (no $-7)", () => {
    const svg = buildGrowthChartSvg({
      account: makeMockAccount(),
      overview: makeMockOverview(),
      language: "vi",
    });

    assert.match(svg, />Bắt đầu</);
    assert.match(svg, />22\/07</);
    assert.match(svg, /fill="url\(#areaGrad\)"/);
    assert.doesNotMatch(svg, /\$-/); // Ensure no $-7 format
    assert.match(svg, /-\$/); // Ensure proper -$7 format
  });

  it("removes bottom watermark texts per user request", () => {
    const svg = buildGrowthChartSvg({
      account: makeMockAccount(),
      overview: makeMockOverview(),
      language: "vi",
    });

    assert.doesNotMatch(svg, /Antigravity Trading/);
    assert.doesNotMatch(svg, /Vietnam time/);
    assert.doesNotMatch(svg, /Giờ Việt Nam/);
  });

  it("renders peak and trough markers correctly", () => {
    const svg = buildGrowthChartSvg({
      account: makeMockAccount(),
      overview: makeMockOverview(),
      language: "vi",
    });

    assert.match(svg, /PEAK \+\$520/);
    assert.match(svg, /LOW -\$208/);
  });

  it("handles negative PnL loss account theme and formats percentage accurately", () => {
    const lossOverview = makeMockOverview();
    lossOverview.netPnL = -97.86;
    lossOverview.netPnLChangePercent = -0.98;

    const svg = buildGrowthChartSvg({
      account: makeMockAccount(),
      overview: lossOverview,
      language: "en",
    });

    assert.match(svg, /ACCOUNT GROWTH REPORT/);
    assert.match(svg, /-97\.86 USD/);
    assert.match(svg, /\(-0\.98%\)/);
    assert.doesNotMatch(svg, /\(\+0\.00%\)/); // Verify fixed (+0.00%) bug
    assert.match(svg, /LOSS/);
    assert.match(svg, /#f43f5e/);
  });

  it("safely generates SVG and converts to PNG with sharp for empty or edge-case accounts", async () => {
    const { renderGrowthChartPng } = await import("./growth-chart-renderer");

    // Case 1: Empty cumulative points & 0 trades
    const emptyOverview = makeMockOverview();
    emptyOverview.cumulativePnl.points = [];
    emptyOverview.netPnL = 0;
    emptyOverview.netPnLChangePercent = 0;

    const png1 = await renderGrowthChartPng({
      account: makeMockAccount(),
      overview: emptyOverview,
      language: "vi",
    });
    assert.ok(png1 && png1.length > 1000, "PNG buffer should be valid");

    // Case 2: Degenerate account with 0 balance and NaN inputs
    const png2 = await renderGrowthChartPng({
      account: { ...makeMockAccount(), balance: 0, equity: 0, initialBalance: 0 },
      overview: { ...emptyOverview, netPnL: NaN, winRatePercent: NaN },
      language: "en",
    });
    assert.ok(png2 && png2.length > 1000, "PNG buffer for zero account should be valid");
  });

  it("ensures X-axis ticks are evenly spaced and never collide on multi-trade datasets (e.g. 41 trades)", () => {
    const multiTradeOverview = makeMockOverview();
    const points = [];
    for (let i = 1; i <= 41; i++) {
      points.push({
        date: i === 40 ? "09/09 09:17" : i === 41 ? "09/09 13:24" : `0${Math.min(9, Math.ceil(i / 5))}/09 ${String(10 + (i % 12)).padStart(2, "0")}:00`,
        cumulativePnl: 100 + i * 3,
        pnl: 3,
      });
    }
    multiTradeOverview.cumulativePnl.points = points;

    const svg = buildGrowthChartSvg({
      account: makeMockAccount(),
      overview: multiTradeOverview,
      language: "en",
    });

    // Extract all x positions for x-axis ticks
    // Line elements for x-axis grid have x1="...", y1="275", x2="...", y2="780"
    const gridLineMatches = [...svg.matchAll(/<line x1="([\d.]+)" y1="275" x2="([\d.]+)" y2="780"/g)];
    assert.ok(gridLineMatches.length >= 2, "Must have at least 2 ticks");
    assert.ok(gridLineMatches.length <= 7, "Must have at most 7 ticks");

    const xPositions = gridLineMatches.map((m) => parseFloat(m[1]));
    for (let i = 1; i < xPositions.length; i++) {
      const gap = xPositions[i] - xPositions[i - 1];
      assert.ok(
        gap >= 140,
        `Gap between tick ${i - 1} (${xPositions[i - 1]}) and tick ${i} (${xPositions[i]}) must be >= 140px, was ${gap}`
      );
    }

    // Ensure the latest trade timestamp is rendered as the final tick
    assert.match(svg, />09\/09 13:24</);
  });
});
