import { describe, expect, it } from "bun:test";
import React from "react";
import { renderToString } from "react-dom/server";
import { createMemoryHistory, createRootRoute, createRouter, RouterProvider } from "@tanstack/react-router";
import { I18nProvider } from "@/lib/i18n";
import { PlaybookPage } from "@/components/desk/playbook-page";
import {
  buildBacktestTradeChartOverlays,
  buildPlaybookChartOverlays,
  buildTrackedSignalChartOverlays,
} from "@/components/desk/playbook/playbook-chart-overlays";
import { toPlaybookTradingCandles } from "@/components/desk/playbook/format";
import { GET } from "@/app/api/desk/playbook/route";
import type { OhlcBar } from "@/lib/forex/analyze";
import { buildDcaHazardTable, runPlaybookPipeline, type PlaybookTelemetryReport } from "./index";
import { decorateTrackedSignal, type TrackedSignalRecord } from "@/lib/signals/signal-lifecycle";

function barsEndingNear(low: number, high: number, close: number): OhlcBar[] {
  const start = Date.UTC(2026, 9, 1);
  const bars: OhlcBar[] = [];
  const swingLowAt = 12;
  const swingHighAt = 28;
  for (let i = 0; i < 60; i++) {
    const base = i < 30 ? low + ((high - low) * i) / 30 : high - ((high - low) * (i - 30)) / 30;
    const isLow = i === swingLowAt;
    const isHigh = i === swingHighAt;
    const barLow = isLow ? low : base - 1;
    const barHigh = isHigh ? high : base + 1;
    const open = i === 59 ? close + 0.4 : base;
    const barClose = i === 59 ? close : base + 0.2;
    bars.push({
      timestamp: start + i * 15 * 60 * 1000,
      open,
      high: Math.max(barHigh, open, barClose),
      low: Math.min(barLow, open, barClose),
      close: barClose,
    });
  }
  return bars;
}

function zoneFromPosition(positionPct: number): "discount" | "premium" | "equilibrium" {
  if (positionPct < 48) return "discount";
  if (positionPct > 52) return "premium";
  return "equilibrium";
}

describe("Price Action Playbook engine", () => {
  it("reproduces the section 8.7 equal-lot hazard table", () => {
    const table = buildDcaHazardTable({
      symbol: "XAUUSD",
      direction: "buy",
      accountBalance: 50_000,
      riskPercent: 0.5,
      entryPrice: 4160,
      stopDistance: 16,
      dcaStep: 10,
      lotPerEntry: 0.125,
      maxAdds: 5,
    });

    expect(table.rows).toHaveLength(5);
    expect(table.rows.map((row) => row.lossAtStopUsd)).toEqual([200, 525, 975, 1550, 2250]);
    expect(table.rows.map((row) => row.accountLossPct)).toEqual([0.4, 1.05, 1.95, 3.1, 4.5]);
    expect(table.rows[0]?.exceedsDailyGuard).toBe(false);
    expect(table.rows[4]?.exceedsDailyGuard).toBe(true);
    expect(table.tailScenarios.find((row) => row.entryCount === 5 && row.adversePrice === 4054)?.accountLossPct).toBe(10.75);
    expect(table.tailScenarios.find((row) => row.entryCount === 3 && row.adversePrice === 4074)?.lossUsd).toBe(2850);
  });

  it("returns eight stages, a 9-point scorecard, dealing range, and MAE/MFE", () => {
    const ltfBars = barsEndingNear(4000, 4200, 4060);
    const report = runPlaybookPipeline({
      symbol: "XAUUSD",
      timeframe: "m15",
      htfTimeframe: "h4",
      ltfBars,
      htfBars: ltfBars.filter((_, index) => index % 4 === 0),
      executionModel: "limit_ce",
      accountBalance: 10_000,
      riskPercent: 0.5,
      now: ltfBars[ltfBars.length - 1]!.timestamp,
    });

    expect(report.stages).toHaveLength(8);
    expect(report.stages.map((stage) => stage.stageNumber)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(report.stage6Scorecard.scorecard.maxPossibleScore).toBe(9);
    expect(report.stage6Scorecard.scorecard.items).toHaveLength(7);
    expect(report.stage6Scorecard.scorecard.items.reduce((sum, item) => sum + item.maxScore, 0)).toBe(9);
    expect(report.stage6Scorecard.sopChecklist).toHaveLength(9);
    expect(report.stage6Scorecard.screenRules).toHaveLength(10);

    const structure = report.stage1Structure;
    expect(structure.dealingRangeHigh).toBeGreaterThan(structure.dealingRangeLow);
    expect(structure.equilibrium).toBeCloseTo((structure.dealingRangeHigh + structure.dealingRangeLow) / 2, 1);
    expect(structure.zone).toBe(zoneFromPosition(structure.positionInRangePct));
    expect(structure.ote618).toBeGreaterThanOrEqual(Math.min(structure.dealingRangeLow, structure.ote79));
    expect(structure.ote79).toBeLessThanOrEqual(Math.max(structure.dealingRangeHigh, structure.ote618));
    const oteLow = Math.min(structure.ote618, structure.ote79);
    const oteHigh = Math.max(structure.ote618, structure.ote79);
    expect(structure.inOteZone).toBe(structure.currentPrice >= oteLow && structure.currentPrice <= oteHigh && oteHigh > oteLow);

    expect(report.stage2Poi.activeZones.length).toBeLessThanOrEqual(7);
    expect(report.stage7Sizing.dcaHazard.rows).toHaveLength(5);
    expect(report.stage7Sizing.dcaHazard.rows[4]!.accountLossPct).toBeGreaterThan(report.stage7Sizing.riskPercent);
    expect(report.stage8Audit.losingStreakTable).toHaveLength(3);
    expect(report.stage8Audit.losingStreakTable[1]).toMatchObject({
      winRatePct: 45,
      streak5Pct: 92,
      streak10Pct: 10.1,
    });
    expect(Number.isFinite(report.stage8Audit.avgMaePoints)).toBe(true);
    expect(Number.isFinite(report.stage8Audit.avgMfePoints)).toBe(true);
    expect(report.stage4Timing.killzones.map((kz) => kz.vnHours)).toEqual(
      expect.arrayContaining(["07:00-11:00", "13:00-16:00", "19:00-22:00", "21:00-23:00", "00:30-03:00"]),
    );
  });
});

describe("GET /api/desk/playbook", () => {
  it("returns eight stages with fixed H1->M5 and 10k/0.5% defaults for XAUUSD and EURUSD", async () => {
    for (const symbol of ["XAUUSD", "EURUSD"]) {
      const res = await GET(new Request(`http://localhost:3000/api/desk/playbook?symbol=${symbol}&bypassCache=true`));
      expect(res.status).toBe(200);
      const json = await res.json();
      expect(json.success).toBe(true);
      expect(json.data.symbol).toBe(symbol);
      expect(json.data.timeframe).toBe("m5");
      expect(json.data.htfTimeframe).toBe("h1");
      expect(json.data.accountBalance).toBe(10_000);
      expect(json.data.riskPercent).toBe(0.5);
      expect(json.data.stages).toHaveLength(8);
      expect(json.data.stage6Scorecard.scorecard.maxPossibleScore).toBe(9);
      expect(json.data.stage7Sizing.dcaHazard.rows).toHaveLength(5);
      expect(json.data.stage8Audit.avgMaePoints).toEqual(expect.any(Number));
      expect(json.data.stage8Audit.avgMfePoints).toEqual(expect.any(Number));
    }
  }, 90_000);
});

describe("Playbook page SSR", () => {
  const fixture: PlaybookTelemetryReport = runPlaybookPipeline({
    symbol: "XAUUSD",
    timeframe: "m5",
    htfTimeframe: "h1",
    ltfBars: barsEndingNear(4000, 4200, 4050),
    executionModel: "limit_ce",
    accountBalance: 10_000,
    riskPercent: 0.5,
  });

  async function renderAt(entry: string, locale: "vi" | "en") {
    const root = createRootRoute({
      component: () => (
        <I18nProvider locale={locale}>
          <PlaybookPage initialReport={fixture} />
        </I18nProvider>
      ),
    });
    const router = createRouter({
      routeTree: root,
      history: createMemoryHistory({ initialEntries: [entry] }),
    });
    await router.load();
    return renderToString(<RouterProvider router={router} />).replace(/<!--.*?-->/g, "");
  }

  it("renders the funnel, scorecard, sizing, and audit tabs in Vietnamese and English", async () => {
    const cases = [
      { tab: "funnel", entry: "/playbook", vi: "Thị trường đang đi hướng nào?", en: "Which way is the market going?" },
      { tab: "scorecard", entry: "/playbook?tab=scorecard", vi: "Chín câu hỏi trước khi bóp cò", en: "Nine questions before the trigger" },
      { tab: "sizing", entry: "/playbook?tab=sizing", vi: "Mô phỏng nhồi lệnh ngược chiều", en: "Averaging-down hazard" },
      { tab: "audit", entry: "/playbook?tab=audit", vi: "Xác suất chuỗi thua trong 100 lệnh", en: "Losing-streak probability in 100 trades" },
    ] as const;

    for (const item of cases) {
      const viHtml = await renderAt(item.entry, "vi");
      const enHtml = await renderAt(item.entry, "en");
      expect(viHtml).toContain('data-tab="' + item.tab + '"');
      expect(enHtml).toContain('data-tab="' + item.tab + '"');
      expect(viHtml).toContain("Playbook Price Action 2026");
      expect(enHtml).toContain("Price Action Playbook 2026");
      expect(viHtml).toContain(item.vi);
      expect(enHtml).toContain(item.en);
      expect(viHtml).not.toContain(item.en);
      expect(enHtml).not.toContain(item.vi);
    }

    const funnelVi = await renderAt("/playbook", "vi");
    const funnelEn = await renderAt("/playbook", "en");
    expect(funnelVi).toContain('data-testid="playbook-chart-panel"');
    expect(funnelVi).toContain("Mở rộng biểu đồ");
    expect(funnelEn).toContain("Expand chart");
    expect(funnelVi).toContain("H1 → M5");
    expect(funnelEn).toContain("H1 → M5");
    expect(funnelVi).not.toContain("D1 → H1");
    expect(funnelVi).not.toContain("H4 → M15");
    expect(funnelVi).not.toContain("Account balance");
    expect(funnelVi).not.toContain("Risk per trade");
  });

  it("builds Playbook AuroraChart overlays with layer filtering", () => {
    const candles = toPlaybookTradingCandles(fixture.recentCandles);
    expect(candles.length).toBeGreaterThan(0);

    const allOverlays = buildPlaybookChartOverlays(fixture, candles, true, "all");
    expect(allOverlays.boxes.some((b) => b.id === "playbook-dealing-range")).toBe(true);
    expect(allOverlays.boxes.some((b) => b.id === "playbook-ote-zone")).toBe(true);

    const structOnly = buildPlaybookChartOverlays(fixture, candles, false, "structure");
    expect(structOnly.boxes.every((b) => !b.id.startsWith("playbook-poi-"))).toBe(true);
    expect(structOnly.boxes.some((b) => b.id === "playbook-dealing-range")).toBe(true);
  });

  it("renders lifecycle badge, invalidation clarity, and chart markers when trackedSignal is present", async () => {
    const lastBar = fixture.recentCandles![fixture.recentCandles!.length - 1]!;
    const prevBar = fixture.recentCandles![fixture.recentCandles!.length - 3]!;
    const slRecord: TrackedSignalRecord = {
      id: "sig_ssr_sl",
      symbol: "XAUUSD",
      timeframe: "m15",
      htfTimeframe: "h4",
      stance: "buy",
      setup: "smc_a_sequence",
      setupNameVi: "Chuỗi A SMC",
      setupNameEn: "SMC Sequence A",
      executionModel: "limit_ce",
      confirmedBarTime: prevBar.timestamp,
      entryPrice: 4060,
      entryMin: 4058,
      entryMax: 4062,
      stopLoss: 4040,
      activeStopLoss: 4040,
      takeProfit1: 4100,
      takeProfit2: 4140,
      rrRatio: 2.0,
      lotSize: 0.05,
      riskUsd: 50,
      riskPercent: 0.5,
      accountBalance: 10_000,
      scoreTotal: 8,
      scoreGrade: "A",
      scorecardJson: "{}",
      status: "SL_HIT",
      entryFilledAt: prevBar.timestamp + 15 * 60 * 1000,
      entryFilledPrice: 4060,
      tp1HitAt: null,
      invalidationReason: "Đã dính Stop Loss — kèo kết thúc vĩnh viễn",
      barsElapsed: 2,
      maxPendingBars: 10,
      currentPrice: 4038,
      hitPrice: 4040,
      hitTime: new Date(lastBar.timestamp).toISOString(),
      pnlPips: -200,
      realizedRr: -1.0,
      maxFavorablePips: 50,
      maxAdversePips: 210,
      dispatchedToTelegram: false,
      dispatchedToMt5: false,
      mt5Ticket: null,
      notesVi: [],
      createdAt: new Date(prevBar.timestamp).toISOString(),
      evaluatedAt: new Date(lastBar.timestamp).toISOString(),
    };
    const trackedFixture: PlaybookTelemetryReport = {
      ...fixture,
      trackedSignal: decorateTrackedSignal(slRecord, { awaitingNewSetup: true }),
    };

    const root = createRootRoute({
      component: () => (
        <I18nProvider locale="vi">
          <PlaybookPage initialReport={trackedFixture} />
        </I18nProvider>
      ),
    });
    const router = createRouter({
      routeTree: root,
      history: createMemoryHistory({ initialEntries: ["/playbook"] }),
    });
    await router.load();
    const html = renderToString(<RouterProvider router={router} />).replace(/<!--.*?-->/g, "");
    expect(html).toContain('data-testid="playbook-lifecycle-strip"');
    expect(html).toContain('data-testid="playbook-entry-timestamp"');
    expect(html).toContain("Vào lệnh");
    expect(html).toContain("DÍNH SL · HẾT HIỆU LỰC");
    expect(html).toContain("Đang chờ setup mới");

    const candles = toPlaybookTradingCandles(trackedFixture.recentCandles);
    const overlays = buildPlaybookChartOverlays(trackedFixture, candles, true, "all");
    expect(overlays.markers.length).toBeGreaterThanOrEqual(2);
    expect(overlays.levels.some((lvl) => lvl.title.includes("ĐÃ DÍNH"))).toBe(true);

    const directLiveOverlays = buildTrackedSignalChartOverlays(
      trackedFixture.trackedSignal!,
      candles,
      2,
      true,
      { showTerminalBox: true },
    );
    expect(directLiveOverlays.boxes).toHaveLength(1);
    expect(directLiveOverlays.levels.length).toBeGreaterThanOrEqual(4);
    expect(directLiveOverlays.markers.length).toBeGreaterThanOrEqual(2);

    const btOverlays = buildBacktestTradeChartOverlays(
      {
        id: 1,
        setup: "smc_a_sequence",
        setupNameVi: "Chuỗi A SMC",
        setupNameEn: "SMC Sequence A",
        direction: "buy",
        entryIndex: candles.length - 4,
        entryTimestamp: prevBar.timestamp,
        entryPrice: 4060,
        stopLoss: 4040,
        takeProfit1: 4100,
        takeProfit2: 4140,
        plannedRr: 2,
        lotSize: 0.05,
        riskUsd: 50,
        exitIndex: candles.length - 1,
        exitTimestamp: lastBar.timestamp,
        exitPrice: 4140,
        exitReason: "tp2_hit",
        tp1Hit: true,
        pnlR: 3,
        pnlUsd: 150,
        maePoints: 5,
        mfePoints: 80,
        balanceAfter: 10150,
        barsHeld: 3,
      },
      candles,
      2,
      true,
    );
    expect(btOverlays.boxes).toHaveLength(1);
    expect(btOverlays.levels).toHaveLength(4);
    expect(btOverlays.markers).toHaveLength(2);
  });
});
