import { describe, expect, it } from "bun:test";
import React from "react";
import { renderToString } from "react-dom/server";
import { createMemoryHistory, createRootRoute, createRouter, RouterProvider } from "@tanstack/react-router";
import { I18nProvider } from "@/lib/i18n";
import { PlaybookPage } from "@/components/desk/playbook-page";
import { buildPlaybookChartOverlays } from "@/components/desk/playbook/playbook-chart-overlays";
import { toPlaybookTradingCandles } from "@/components/desk/playbook/format";
import { GET } from "@/app/api/desk/playbook/route";
import type { OhlcBar } from "@/lib/forex/analyze";
import { buildDcaHazardTable, runPlaybookPipeline, type PlaybookTelemetryReport } from "./index";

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
  it("returns eight stages for XAUUSD and EURUSD", async () => {
    for (const symbol of ["XAUUSD", "EURUSD"]) {
      const res = await GET(new Request(`http://localhost:3000/api/desk/playbook?symbol=${symbol}&timeframe=m15&htf=h4&bypassCache=true`));
      expect(res.status).toBe(200);
      const json = await res.json();
      expect(json.success).toBe(true);
      expect(json.data.symbol).toBe(symbol);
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
    timeframe: "m15",
    htfTimeframe: "h4",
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
      { tab: "funnel", entry: "/model-lab", vi: "Thị trường đang đi hướng nào?", en: "Which way is the market going?" },
      { tab: "scorecard", entry: "/model-lab?tab=scorecard", vi: "Chín câu hỏi trước khi bóp cò", en: "Nine questions before the trigger" },
      { tab: "sizing", entry: "/model-lab?tab=sizing", vi: "Mô phỏng nhồi lệnh ngược chiều", en: "Averaging-down hazard" },
      { tab: "audit", entry: "/model-lab?tab=audit", vi: "Xác suất chuỗi thua trong 100 lệnh", en: "Losing-streak probability in 100 trades" },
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

    const funnelVi = await renderAt("/model-lab", "vi");
    const funnelEn = await renderAt("/model-lab", "en");
    expect(funnelVi).toContain('data-testid="playbook-chart-panel"');
    expect(funnelVi).toContain("Mở rộng biểu đồ");
    expect(funnelEn).toContain("Expand chart");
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
});
