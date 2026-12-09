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
import { PlaybookFunnelView } from "@/components/desk/playbook/playbook-funnel-view";
import { PlaybookStageQuickStrip, PlaybookStageVisual } from "@/components/desk/playbook/playbook-stage-visuals";
import { applyLivePlaybookState, mergePlaybookLiveCandles, toPlaybookTradingCandles } from "@/components/desk/playbook/format";
import { GET } from "@/app/api/desk/playbook/route";
import type { OhlcBar } from "@/lib/forex/analyze";
import { buildDcaHazardTable, runPlaybookPipeline, type PlaybookTelemetryReport } from "./index";
import { DEFAULT_PLAYBOOK_SYMBOLS, sanitizePlaybookSymbols } from "@/lib/lab-settings";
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
    expect(report.stage4Timing.nyDstAbbr).toBe("EDT");
    expect(report.stage4Timing.killzones.map((kz) => kz.vnHours)).toEqual(
      expect.arrayContaining(["07:00-11:00", "13:00-16:00", "19:30-22:00", "21:00-23:00", "00:30-03:00"]),
    );
  });

  it("shifts Stage 4 killzone clock and Vietnam windows +1h during Winter EST (2026-11-26 13:42 VN)", () => {
    const ltfBars = barsEndingNear(4000, 4200, 4060);
    const winterNow = Date.UTC(2026, 10, 26, 6, 42, 0); // 13:42 VN / 01:42 NY EST
    const report = runPlaybookPipeline({
      symbol: "XAUUSD",
      timeframe: "m15",
      htfTimeframe: "h4",
      ltfBars,
      htfBars: ltfBars.filter((_, index) => index % 4 === 0),
      executionModel: "limit_ce",
      accountBalance: 10_000,
      riskPercent: 0.5,
      now: winterNow,
    });

    expect(report.stage4Timing.nyDstAbbr).toBe("EST");
    expect(report.stage4Timing.isNyDst).toBe(false);
    expect(report.stage4Timing.isInKillzone).toBe(false);
    expect(report.stage4Timing.killzones.map((kz) => kz.vnHours)).toEqual(
      expect.arrayContaining(["08:00-12:00", "14:00-17:00", "20:30-23:00", "22:00-00:00", "01:30-04:00"]),
    );
    expect(report.stage4Timing.silverBullets.map((sb) => sb.vnHours)).toEqual([
      "15:00-16:00",
      "22:00-23:00",
      "02:00-03:00",
    ]);

    const html = renderToString(
      <PlaybookStageVisual report={report} stageNumber={4} isVi={false} isLive={true} />,
    );
    expect(html).toContain("EST +12h");
    expect(html).toContain("OUTSIDE");
  });
});

describe("GET /api/desk/playbook", () => {
  it("returns eight stages with fixed H4->M5 and 10k/0.5% defaults for XAUUSD and EURUSD", async () => {
    for (const symbol of ["XAUUSD", "EURUSD"]) {
      const res = await GET(new Request(`http://localhost:3000/api/desk/playbook?symbol=${symbol}&bypassCache=true`));
      expect(res.status).toBe(200);
      const json = await res.json();
      expect(json.success).toBe(true);
      expect(json.data.symbol).toBe(symbol);
      expect(json.data.timeframe).toBe("m5");
      expect(json.data.htfTimeframe).toBe("h4");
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

  it("renders the funnel, pretrade (plus scorecard/sizing aliases), live, and backtest tabs in Vietnamese and English", async () => {
    const cases = [
      { tab: "funnel", entry: "/playbook", vi: "Thị trường đang đi hướng nào?", en: "Which way is the market going?" },
      { tab: "pretrade", entry: "/playbook?tab=pretrade", vi: "Chín câu hỏi trước khi bóp cò", en: "Nine questions before the trigger" },
      { tab: "pretrade", entry: "/playbook?tab=scorecard", vi: "Chín câu hỏi trước khi bóp cò", en: "Nine questions before the trigger" },
      { tab: "pretrade", entry: "/playbook?tab=sizing", vi: "Bốn cách đặt stop", en: "Four stop placements" },
      { tab: "live", entry: "/playbook?tab=live", vi: "Sổ lệnh", en: "Ledger" },
      { tab: "backtest", entry: "/playbook?tab=backtest", vi: "Xác suất chuỗi thua trong 100 lệnh", en: "Losing-streak probability in 100 trades" },
      { tab: "backtest", entry: "/playbook?tab=audit", vi: "Xác suất chuỗi thua trong 100 lệnh", en: "Losing-streak probability in 100 trades" },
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
    expect(funnelVi).toContain('data-testid="playbook-chart-toolbar"');
    expect(funnelVi).not.toContain("sm:absolute");
    expect(funnelVi).toContain("Mở rộng biểu đồ");
    expect(funnelEn).toContain("Expand chart");
    expect(funnelVi).toContain("H4 → M5");
    expect(funnelEn).toContain("H4 → M5");
    expect(funnelVi).not.toContain("D1 → H1");
    expect(funnelVi).not.toContain("H4 → M15");
    expect(funnelVi).not.toContain("Account balance");
    expect(funnelVi).not.toContain("Risk per trade");
  });

  it("builds Playbook AuroraChart overlays with Terminal Right Rays and layer filtering", () => {
    const candles = toPlaybookTradingCandles(fixture.recentCandles);
    expect(candles.length).toBeGreaterThan(0);

    const allOverlays = buildPlaybookChartOverlays(fixture, candles, true, "all");
    expect(allOverlays.levels).toHaveLength(0);
    expect(allOverlays.boxes.some((b) => b.id === "playbook-dealing-range")).toBe(true);
    expect(allOverlays.boxes.some((b) => b.id === "playbook-ote-zone")).toBe(true);
    expect(
      allOverlays.segments.some(
        (s) => s.labelLane === "analysis" && s.extend === "right" && s.labelPosition === "right",
      ),
    ).toBe(true);

    const structOnly = buildPlaybookChartOverlays(fixture, candles, false, "structure");
    expect(structOnly.levels).toHaveLength(0);
    expect(structOnly.boxes.every((b) => !b.id.startsWith("playbook-poi-"))).toBe(true);
    expect(structOnly.boxes.some((b) => b.id === "playbook-dealing-range")).toBe(true);
    expect(structOnly.segments.every((s) => s.id === "playbook-struct-break")).toBe(true);
  });

  it("anchors POI boxes to originTimestamp, caps density, and drops overlapping/mitigated clutter", () => {
    const candles = toPlaybookTradingCandles(fixture.recentCandles);
    expect(candles.length).toBeGreaterThanOrEqual(35);
    const mid = (candles[candles.length - 1]!.low + candles[candles.length - 1]!.high) / 2;
    const recentCandleBar = fixture.recentCandles![fixture.recentCandles!.length - 4]!;
    const earlierCandleBar = fixture.recentCandles![fixture.recentCandles!.length - 8]!;
    const recentCandleSec = candles[candles.length - 4]!.time;
    const arbitraryIdx28Sec = candles[candles.length - 28]!.time;

    const syntheticReport: PlaybookTelemetryReport = {
      ...fixture,
      stage2Poi: {
        ...fixture.stage2Poi,
        activeZones: [
          {
            id: "fvg-stack-1",
            kind: "FVG",
            direction: "bull",
            labelVi: "FVG tăng, CE 50%",
            labelEn: "Bullish FVG, 50% CE",
            low: mid - 4,
            high: mid - 1,
            midpoint: mid - 2.5,
            freshness: "untested",
            freshnessScore: 2,
            freshnessLabelVi: "Chưa chạm",
            freshnessLabelEn: "Untested",
            distancePoints: 2.5,
            noteVi: "",
            noteEn: "",
            originTimestamp: recentCandleBar.timestamp,
            mitigated: false,
          },
          {
            id: "fvg-stack-2",
            kind: "FVG",
            direction: "bull",
            labelVi: "FVG tăng, CE 50%",
            labelEn: "Bullish FVG, 50% CE",
            low: mid - 3.5,
            high: mid - 0.5,
            midpoint: mid - 2,
            freshness: "untested",
            freshnessScore: 2,
            freshnessLabelVi: "Chưa chạm",
            freshnessLabelEn: "Untested",
            distancePoints: 2,
            noteVi: "",
            noteEn: "",
            originTimestamp: earlierCandleBar.timestamp,
            mitigated: false,
          },
          {
            id: "ob-confluence",
            kind: "OB_FVG_CONFLUENCE",
            direction: "bull",
            labelVi: "Hợp lưu OB + FVG",
            labelEn: "OB + FVG confluence",
            low: mid - 5,
            high: mid - 1.5,
            midpoint: mid - 3.25,
            freshness: "untested",
            freshnessScore: 2,
            freshnessLabelVi: "Chưa chạm",
            freshnessLabelEn: "Untested",
            distancePoints: 3.25,
            noteVi: "",
            noteEn: "",
            originTimestamp: recentCandleBar.timestamp,
            mitigated: false,
          },
          {
            id: "ob-mitigated",
            kind: "OB",
            direction: "bear",
            labelVi: "Order Block cung",
            labelEn: "Supply order block",
            low: mid + 2,
            high: mid + 5,
            midpoint: mid + 3.5,
            freshness: "tested_once",
            freshnessScore: 1,
            freshnessLabelVi: "1 lần",
            freshnessLabelEn: "Tested once",
            distancePoints: 3.5,
            noteVi: "",
            noteEn: "",
            originTimestamp: earlierCandleBar.timestamp,
            mitigated: true,
          },
          {
            id: "fvg-stale",
            kind: "FVG",
            direction: "bear",
            labelVi: "FVG giảm, CE 50%",
            labelEn: "Bearish FVG, 50% CE",
            low: mid + 4,
            high: mid + 7,
            midpoint: mid + 5.5,
            freshness: "tested_multiple",
            freshnessScore: 0,
            freshnessLabelVi: "Nhiều lần",
            freshnessLabelEn: "Tested multiple",
            distancePoints: 5.5,
            noteVi: "",
            noteEn: "",
            originTimestamp: earlierCandleBar.timestamp,
            mitigated: false,
          },
        ],
      },
    };

    const allOverlays = buildPlaybookChartOverlays(syntheticReport, candles, false, "all");
    const poiBoxes = allOverlays.boxes.filter((b) => b.id.startsWith("playbook-poi-"));
    expect(poiBoxes.length).toBe(1);
    expect(poiBoxes[0]!.id).toBe("playbook-poi-ob-confluence");
    expect(poiBoxes[0]!.compactLabel).toBe("OB+FVG");
    expect(poiBoxes[0]!.startTime).toBe(recentCandleSec);
    expect(poiBoxes[0]!.startTime).not.toBe(arbitraryIdx28Sec);
    expect(poiBoxes[0]!.extendRight).toBe(false);
    expect(poiBoxes[0]!.endTime).toBeGreaterThan(candles[candles.length - 1]!.time);

    const poiOnlyOverlays = buildPlaybookChartOverlays(syntheticReport, candles, false, "poi");
    const poiLayerBoxes = poiOnlyOverlays.boxes.filter((b) => b.id.startsWith("playbook-poi-"));
    expect(poiLayerBoxes.length).toBeLessThanOrEqual(3);
    expect(poiLayerBoxes.some((b) => b.id === "playbook-poi-ob-mitigated")).toBe(false);
    expect(poiLayerBoxes.some((b) => b.id === "playbook-poi-fvg-stale")).toBe(true);

    // POI layer emits PDH/PDL and BSL/SSL Right Rays into analysis lane, deduping overlapping targets
    const dedupReport: PlaybookTelemetryReport = {
      ...syntheticReport,
      stage2Poi: {
        ...syntheticReport.stage2Poi,
        pdh: mid + 8,
        pdl: mid - 8,
        bslTarget: mid + 8.01,
        sslTarget: mid - 12,
      },
    };
    const dedupPoi = buildPlaybookChartOverlays(dedupReport, candles, false, "poi");
    expect(dedupPoi.levels).toHaveLength(0);
    expect(dedupPoi.segments.some((s) => s.id === "playbook-htf-pdh" && s.labelLane === "analysis")).toBe(true);
    expect(dedupPoi.segments.some((s) => s.id === "playbook-htf-pdl" && s.labelLane === "analysis")).toBe(true);
    expect(dedupPoi.segments.some((s) => s.id === "playbook-liq-bsl")).toBe(false);
    const sslSeg = dedupPoi.segments.find((s) => s.id === "playbook-liq-ssl");
    expect(sslSeg).toBeDefined();
    expect(sslSeg!.labelLane).toBe("analysis");
    expect(sslSeg!.proximity).toBeGreaterThanOrEqual(0);
    expect(sslSeg!.proximity).toBeLessThanOrEqual(1);
  });

  it("deduplicates same-impulse stacked POIs in runPlaybookPipeline and records originTimestamp", () => {
    const start = Date.UTC(2026, 9, 10, 8, 0);
    const impulseBars: OhlcBar[] = [];
    for (let i = 0; i < 45; i++) {
      const base = i < 36 ? 3550 - (i % 4) : 3542 + (i - 35) * 4.5;
      const isImpulse = i >= 36 && i <= 40;
      impulseBars.push({
        timestamp: start + i * 5 * 60 * 1000,
        open: isImpulse ? base - 2 : base + 0.5,
        high: isImpulse ? base + 3.2 : base + 1.2,
        low: isImpulse ? base - 2.4 : base - 1.2,
        close: isImpulse ? base + 2.8 : base - 0.3,
      });
    }
    const report = runPlaybookPipeline({
      symbol: "XAUUSD",
      timeframe: "m5",
      htfTimeframe: "h1",
      ltfBars: impulseBars,
      now: impulseBars[impulseBars.length - 1]!.timestamp,
    });
    const areaPois = report.stage2Poi.activeZones.filter(
      (z) => z.kind === "OB" || z.kind === "FVG" || z.kind === "OB_FVG_CONFLUENCE",
    );
    for (const z of areaPois) {
      expect(typeof z.originTimestamp).toBe("number");
      expect(z.mitigated).toBe(false);
    }
    const bullZones = areaPois.filter((z) => z.direction === "bull");
    for (let i = 0; i < bullZones.length; i++) {
      for (let j = i + 1; j < bullZones.length; j++) {
        const a = bullZones[i]!;
        const b = bullZones[j]!;
        const overlap = Math.max(a.low, b.low) <= Math.min(a.high, b.high);
        expect(overlap).toBe(false);
      }
    }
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
    expect(overlays.levels).toHaveLength(0);
    expect(overlays.markers.length).toBeGreaterThanOrEqual(2);
    expect(overlays.segments.some((s) => s.labelLane === "position" && s.label?.includes("ĐÃ DÍNH"))).toBe(true);

    const directLiveOverlays = buildTrackedSignalChartOverlays(
      trackedFixture.trackedSignal!,
      candles,
      2,
      true,
      { showTerminalBox: true },
    );
    expect(directLiveOverlays.boxes).toHaveLength(1);
    expect(directLiveOverlays.levels).toHaveLength(0);
    expect(directLiveOverlays.segments.length).toBeGreaterThanOrEqual(4);
    expect(directLiveOverlays.segments.every((s) => s.labelLane === "position")).toBe(true);
    expect(directLiveOverlays.segments.every((s) => s.extend === "right")).toBe(true);
    expect(directLiveOverlays.segments.find((s) => s.id === "playbook-exec-entry")?.endpoint).toBe("circle");
    expect(directLiveOverlays.markers.length).toBeGreaterThanOrEqual(2);

    const sameBarSlOverlays = buildTrackedSignalChartOverlays(
      {
        ...trackedFixture.trackedSignal!,
        entryFilledAt: lastBar.timestamp,
        confirmedBarTime: lastBar.timestamp,
        hitTime: new Date(lastBar.timestamp).toISOString(),
      },
      candles,
      2,
      true,
    );
    expect(sameBarSlOverlays.segments.length).toBe(4);
    expect(sameBarSlOverlays.segments.every((s) => s.extend === "right" && s.labelLane === "position")).toBe(true);

    const lightTrackedOverlays = buildTrackedSignalChartOverlays(
      trackedFixture.trackedSignal!,
      candles,
      2,
      true,
      { isDark: false },
    );
    const darkTrackedBg = directLiveOverlays.segments.find((s) => s.id === "playbook-exec-sl")?.labelBgColor;
    const lightTrackedBg = lightTrackedOverlays.segments.find((s) => s.id === "playbook-exec-sl")?.labelBgColor;
    expect(lightTrackedBg).toBeDefined();
    expect(lightTrackedBg).not.toBe(darkTrackedBg);
    expect(lightTrackedOverlays.segments.find((s) => s.id === "playbook-exec-entry")?.labelBgColor).toContain("248, 250, 252");
    expect(lightTrackedOverlays.markers.every((m) => !["#06b6d4", "#3b82f6", "#10b981", "#22c55e", "#f43f5e", "#f59e0b"].includes(m.color))).toBe(true);

    const lightReportOverlays = buildPlaybookChartOverlays(trackedFixture, candles, false, "all", { isDark: false });
    const drBox = lightReportOverlays.boxes.find((b) => b.id === "playbook-dealing-range");
    expect(drBox?.labelColor).toBe("#1e293b");
    expect(drBox?.internalLevels?.some((lvl) => lvl.label === "0.618 OTE" && lvl.color === "#92400e")).toBe(true);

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
    expect(btOverlays.levels).toHaveLength(0);
    expect(btOverlays.segments).toHaveLength(4);
    expect(btOverlays.segments.every((s) => s.labelLane === "position")).toBe(true);
    expect(btOverlays.markers).toHaveLength(2);
  });

  it("preserves intermediate streamed bars and flags gaps instead of gluing discontinuous candles", () => {
    const stepMs = 5 * 60 * 1000;
    const t0 = Date.UTC(2026, 10, 20, 14, 10, 0);
    const base: OhlcBar[] = [
      { timestamp: t0, open: 3570, high: 3580, low: 3568, close: 3579 },
      { timestamp: t0 + stepMs, open: 3579, high: 3581, low: 3575, close: 3581 },
    ];
    const buffer = new Map<number, OhlcBar>();

    // Bar +2 arrives while report.recentCandles is still at bar +1
    const first = mergePlaybookLiveCandles({
      baseCandles: base,
      incoming: [
        {
          symbol: "XAUUSD",
          timeframe: "m5",
          source: "mt5",
          time: (t0 + 2 * stepMs) / 1000,
          timestamp: t0 + 2 * stepMs,
          open: 3581,
          high: 3581.5,
          low: 3575,
          close: 3576,
          volume: 100,
          isClosed: true,
        },
      ],
      buffer,
      symbol: "XAUUSD",
      stepMs,
    });
    expect(first.hasGap).toBe(false);
    expect(first.candles).toHaveLength(3);

    // Bar +3 arrives before server reload finishes: bar +2 must remain intact
    const second = mergePlaybookLiveCandles({
      baseCandles: base,
      incoming: [
        {
          symbol: "XAUUSD",
          timeframe: "m5",
          source: "mt5",
          time: (t0 + 3 * stepMs) / 1000,
          timestamp: t0 + 3 * stepMs,
          open: 3576,
          high: 3577,
          low: 3568,
          close: 3571,
          volume: 50,
          isClosed: false,
        },
      ],
      buffer,
      symbol: "XAUUSD",
      stepMs,
    });
    expect(second.hasGap).toBe(false);
    expect(second.candles).toHaveLength(4);
    expect(second.candles.map((c) => c.timestamp)).toEqual([
      t0,
      t0 + stepMs,
      t0 + 2 * stepMs,
      t0 + 3 * stepMs,
    ]);

    // Missing intermediate bar (jump from +1 to +3 on fresh buffer) flags gap instead of gluing
    const freshBuffer = new Map<number, OhlcBar>();
    const gapped = mergePlaybookLiveCandles({
      baseCandles: base,
      incoming: [
        {
          symbol: "XAUUSD",
          timeframe: "m5",
          source: "mt5",
          time: (t0 + 3 * stepMs) / 1000,
          timestamp: t0 + 3 * stepMs,
          open: 3576,
          high: 3577,
          low: 3568,
          close: 3571,
          volume: 50,
          isClosed: false,
        },
      ],
      buffer: freshBuffer,
      symbol: "XAUUSD",
      stepMs,
    });
    expect(gapped.hasGap).toBe(true);
    expect(gapped.candles).toHaveLength(2);
  });

  it("renders Stage 2 POI schematic with non-overlapping stacked cards and unobstructed sweep arrow", () => {
    const synthetic: PlaybookTelemetryReport = {
      ...fixture,
      currentPrice: 3610.9,
      stage2Poi: {
        ...fixture.stage2Poi,
        bslTarget: 3611.85,
        sslTarget: 3502.84,
        hasLiquiditySweep: true,
        sweepType: "sweep_low",
        activeZones: [
          {
            id: "z1",
            kind: "LIQUIDITY_POOL",
            direction: "bear",
            labelVi: "Liquidity Pool",
            labelEn: "Liquidity Pool",
            low: 3610.57,
            high: 3610.57,
            midpoint: 3610.57,
            freshness: "tested_once",
            freshnessScore: 1,
            freshnessLabelVi: "Đã test",
            freshnessLabelEn: "Tested",
            distancePoints: 0.3,
            noteVi: "",
            noteEn: "",
          },
          {
            id: "z2",
            kind: "FVG",
            direction: "bull",
            labelVi: "FVG",
            labelEn: "FVG",
            low: 3599.5,
            high: 3600.6,
            midpoint: 3600.07,
            freshness: "tested_once",
            freshnessScore: 1,
            freshnessLabelVi: "Đã test",
            freshnessLabelEn: "Tested",
            distancePoints: 10.8,
            noteVi: "",
            noteEn: "",
          },
          {
            id: "z3",
            kind: "ROUND_NUMBER",
            direction: "bear",
            labelVi: "Round Number",
            labelEn: "Round Number",
            low: 3600.0,
            high: 3600.0,
            midpoint: 3600.0,
            freshness: "tested_once",
            freshnessScore: 1,
            freshnessLabelVi: "Đã test",
            freshnessLabelEn: "Tested",
            distancePoints: 10.9,
            noteVi: "",
            noteEn: "",
          },
          {
            id: "z4",
            kind: "LIQUIDITY_POOL",
            direction: "bear",
            labelVi: "Liquidity Pool",
            labelEn: "Liquidity Pool",
            low: 3590.47,
            high: 3590.47,
            midpoint: 3590.47,
            freshness: "tested_once",
            freshnessScore: 1,
            freshnessLabelVi: "Đã test",
            freshnessLabelEn: "Tested",
            distancePoints: 20.4,
            noteVi: "",
            noteEn: "",
          },
        ],
      },
    };

    const html = renderToString(<PlaybookStageVisual report={synthetic} stageNumber={2} isVi={false} />);
    expect(html).toContain("LIQ POOL");
    expect(html).toContain("ROUND");
    expect(html).toContain("FVG");
    expect(html).toContain("SWEEP LOW");
    expect(html).toContain("NOW");

    // Verify all 4 POI backdrop rects have distinct Y positions spaced >= 23px apart (18px height + 5px gap)
    const ys = Array.from(html.matchAll(/<rect x="6" y="([\d.]+)" width="194" height="18"/g))
      .map((m) => Number(m[1]))
      .filter((v, idx, arr) => arr.indexOf(v) === idx);
    expect(ys).toHaveLength(4);
    for (let i = 1; i < ys.length; i++) {
      expect(ys[i]! - ys[i - 1]!).toBeGreaterThanOrEqual(23 - 1e-6);
    }
  });

  it("updates stages 1-4 live via applyLivePlaybookState without mutating closed-bar signal anchors", () => {
    const baseBsl = fixture.stage2Poi.bslTarget;
    const baseSsl = fixture.stage2Poi.sslTarget;
    const atr = Math.max(fixture.stage3Candle.atr14, 1);
    const liveCandle = {
      symbol: fixture.symbol,
      timeframe: fixture.timeframe,
      source: "mt5" as const,
      time: Math.floor(Date.UTC(2026, 10, 23, 7, 30) / 1000), // 14:30 VN (London Killzone)
      timestamp: Date.UTC(2026, 10, 23, 7, 30),
      open: baseSsl + 0.5,
      high: baseSsl + 0.5 + atr * 1.5,
      low: baseSsl - 1.2, // pierces SSL
      close: baseSsl + atr * 1.4, // closes back above SSL in top third
      volume: 120,
      isClosed: false,
    };

    const updated = applyLivePlaybookState({
      report: {
        ...fixture,
        stage2Poi: {
          ...fixture.stage2Poi,
          hasLiquiditySweep: false,
          sweepType: "none",
        },
      },
      liveCandle,
      nowMs: Date.UTC(2026, 10, 23, 7, 30),
    });

    // Closed-bar signal anchors must remain untouched
    expect(updated.confirmedBarTime).toBe(fixture.confirmedBarTime);
    expect(updated.signal).toBe(fixture.signal);

    // Live price & candle anatomy updated
    expect(updated.currentPrice).toBe(liveCandle.close);
    expect(updated.stage2Poi.hasLiquiditySweep).toBe(true);
    expect(updated.stage2Poi.sweepType).toBe("sweep_low");
    expect(updated.stage3Candle.regime).toBe("displacement");
    expect(updated.stage3Candle.closeThird).toBe("top_third");
    expect(updated.stage4Timing.vnTimeFormatted).toBe("14:30");
    expect(updated.stage4Timing.isInKillzone).toBe(true);
  });

  it("renders all 8 stages with completion pills and untruncated Stage 6 scorecard rows", () => {
    for (let stage = 1; stage <= 8; stage++) {
      const visualHtml = renderToString(
        <PlaybookStageVisual report={fixture} stageNumber={stage} isVi={false} isLive={true} />,
      );
      expect(visualHtml.length).toBeGreaterThan(100);
    }

    const stage6Strip = renderToString(
      <PlaybookStageQuickStrip report={fixture} stageNumber={6} isVi={false} />,
    );
    expect(stage6Strip).not.toContain("grid-cols-2");
    expect(stage6Strip).not.toContain("truncate");
  });

  it("syncs Stage 7 R:R ladder and metrics to active trackedSignal SELL trade geometry", () => {
    const confirmedTs = fixture.recentCandles![fixture.recentCandles!.length - 2]!.timestamp;
    const sellRecord: TrackedSignalRecord = {
      id: "sig-sell-stage7",
      symbol: fixture.symbol,
      timeframe: fixture.timeframe,
      htfTimeframe: fixture.htfTimeframe,
      executionModel: "limit_ce",
      setup: "smc_a_sequence",
      setupNameVi: "SMC-A",
      setupNameEn: "SMC-A",
      stance: "sell",
      confirmedBarTime: confirmedTs,
      entryPrice: 3609.18,
      entryMin: 3608.5,
      entryMax: 3609.8,
      stopLoss: 3619.18,
      activeStopLoss: 3619.18,
      takeProfit1: 3589.18,
      takeProfit2: 3579.18,
      rrRatio: 2.0,
      lotSize: 0.05,
      riskUsd: 50,
      riskPercent: 0.5,
      accountBalance: 10_000,
      scoreTotal: 8,
      scoreGrade: "A",
      scorecardJson: "{}",
      status: "ACTIVE",
      entryFilledAt: confirmedTs + 5 * 60 * 1000,
      entryFilledPrice: 3609.18,
      tp1HitAt: null,
      invalidationReason: null,
      barsElapsed: 1,
      maxPendingBars: 10,
      currentPrice: 3606.18,
      hitPrice: null,
      hitTime: null,
      pnlPips: null,
      realizedRr: null,
      maxFavorablePips: null,
      maxAdversePips: null,
      dispatchedToTelegram: false,
      dispatchedToMt5: false,
      mt5Ticket: null,
      notesVi: [],
      createdAt: new Date(confirmedTs).toISOString(),
      evaluatedAt: null,
    };
    const trackedSell = decorateTrackedSignal(sellRecord);
    const withTracked: PlaybookTelemetryReport = {
      ...fixture,
      currentPrice: 3606.18,
      trackedSignal: trackedSell,
    };

    const updated = applyLivePlaybookState({ report: withTracked });
    expect(updated.stage7Sizing.direction).toBe("sell");
    expect(updated.stage7Sizing.entryPrice).toBe(3609.18);
    expect(updated.stage7Sizing.stopLoss).toBe(3619.18);
    expect(updated.stage7Sizing.takeProfit1).toBe(3589.18);
    expect(updated.stage7Sizing.takeProfit2).toBe(3579.18);
    expect(updated.stage7Sizing.recommendedLotSize).toBe(0.05);

    const stage7Html = renderToString(
      <PlaybookStageVisual report={updated} stageNumber={7} isVi={false} isLive={true} />,
    );
    expect(stage7Html).toContain("SELL");
    expect(stage7Html).toContain("3609.18");
    expect(stage7Html).toContain("3619.18");
    expect(stage7Html).toContain("3589.18");
    expect(stage7Html).toContain("3579.18");
    expect(stage7Html).toContain("0.05 lot");
  });

  it("formats live-tick vs bar-replay timestamps, durations, and scorecard summaries for the Signal Ledger", async () => {
    const {
      formatSignalDuration,
      formatSignalTimestampDetailed,
      parseScorecardSummary,
    } = await import("@/components/desk/playbook/signal-status");

    const barOpenMs = Date.UTC(2026, 10, 23, 14, 55, 0);
    const liveTickMs = Date.UTC(2026, 10, 23, 14, 57, 14);

    const barFmt = formatSignalTimestampDetailed(barOpenMs, { timeframe: "m5" });
    expect(barFmt.isLiveTick).toBe(false);
    expect(barFmt.text.startsWith("~")).toBe(true);
    expect(barFmt.text).toContain("2026-11-23 · ");
    expect(barFmt.date).toBe("2026-11-23");
    expect(barFmt.time).toBe("~21:55");

    const liveFmt = formatSignalTimestampDetailed(liveTickMs, { timeframe: "m5" });
    expect(liveFmt.isLiveTick).toBe(true);
    expect(liveFmt.text).toContain("2026-11-23 · ");
    expect(liveFmt.text).toContain(":14");
    expect(liveFmt.text.startsWith("~")).toBe(false);
    expect(liveFmt.date).toBe("2026-11-23");
    expect(liveFmt.time).toBe("21:57:14");

    expect(formatSignalDuration(barOpenMs, barOpenMs + 45 * 60_000)).toBe("45m");
    expect(formatSignalDuration(barOpenMs, barOpenMs + 100 * 60_000)).toBe("1h40m");

    const parsed = parseScorecardSummary(
      JSON.stringify({
        htfBias: "bearish",
        items: [
          { id: "htf_structure", name: "HTF", nameVi: "HTF", maxScore: 2, score: 0, reason: "Counter", reasonVi: "Ngược" },
        ],
      }),
    );
    expect(parsed.htfBias).toBe("bearish");
    expect(parsed.htfScore).toBe(0);
    expect(parsed.items).toHaveLength(1);
  });

  it("renders the responsive Avionics PlaybookCommandDeck with all 5 levels visible across breakpoints and no duplicate visible R", async () => {
    const confirmedTs = fixture.recentCandles![fixture.recentCandles!.length - 2]!.timestamp;
    const activeRecord: TrackedSignalRecord = {
      id: "sig-active-deck",
      symbol: "XAUUSD",
      timeframe: "m5",
      htfTimeframe: "h1",
      executionModel: "limit_ce",
      setup: "smc_a_sequence",
      setupNameVi: "Chuỗi A SMC",
      setupNameEn: "SMC Sequence A",
      stance: "sell",
      confirmedBarTime: confirmedTs,
      entryPrice: 3524.64,
      entryMin: 3524.0,
      entryMax: 3525.2,
      stopLoss: 3541.52,
      activeStopLoss: 3541.52,
      takeProfit1: 3490.88,
      takeProfit2: 3474.0,
      rrRatio: 2.0,
      lotSize: 0.05,
      riskUsd: 50,
      riskPercent: 0.5,
      accountBalance: 10_000,
      scoreTotal: 6,
      scoreGrade: "B",
      scorecardJson: "{}",
      status: "ACTIVE",
      entryFilledAt: confirmedTs + 5 * 60 * 1000,
      entryFilledPrice: 3524.64,
      tp1HitAt: null,
      invalidationReason: null,
      barsElapsed: 1,
      maxPendingBars: 10,
      currentPrice: 3510.0,
      hitPrice: null,
      hitTime: null,
      pnlPips: null,
      realizedRr: null,
      maxFavorablePips: null,
      maxAdversePips: null,
      dispatchedToTelegram: false,
      dispatchedToMt5: false,
      mt5Ticket: null,
      notesVi: [],
      createdAt: new Date(confirmedTs).toISOString(),
      evaluatedAt: null,
    };
    const activeFixture: PlaybookTelemetryReport = {
      ...fixture,
      currentPrice: 3510.0,
      trackedSignal: decorateTrackedSignal(activeRecord),
    };

    const htmlEn = await (async () => {
      const root = createRootRoute({
        component: () => (
          <I18nProvider locale="en">
            <PlaybookPage initialReport={activeFixture} />
          </I18nProvider>
        ),
      });
      const router = createRouter({
        routeTree: root,
        history: createMemoryHistory({ initialEntries: ["/playbook"] }),
      });
      await router.load();
      return renderToString(<RouterProvider router={router} />).replace(/<!--.*?-->/g, "");
    })();

    expect(htmlEn).toContain("@container/deck");
    expect(htmlEn).toContain('data-testid="playbook-verdict"');
    expect(htmlEn).toContain('data-testid="playbook-lifecycle-strip"');
    expect(htmlEn).toContain('data-testid="playbook-entry-timestamp"');
    expect(htmlEn).toContain('data-testid="playbook-live-r"');
    expect(htmlEn).not.toContain("hidden md:flex");
    expect(htmlEn).not.toContain("hidden 2xl:inline-flex");
    expect(htmlEn).not.toContain("sm:absolute");
    expect(htmlEn).toContain(">E<");
    expect(htmlEn).toContain(">SL<");
    expect(htmlEn).toContain(">TP1<");
    expect(htmlEn).toContain(">TP2<");
    expect(htmlEn).toContain(">LOT<");

    // Visible badge shows FILLED without duplicating +0.87R; +0.87R appears visibly once in playbook-live-r
    expect(htmlEn).toContain('<span aria-hidden="true">FILLED</span>');
    const headerSlice = htmlEn.slice(
      htmlEn.indexOf('data-testid="playbook-verdict"'),
      htmlEn.indexOf('data-testid="playbook-tab"'),
    );
    const visibleText = headerSlice
      .replace(/<span class="sr-only">[^<]*<\/span>/g, "")
      .replace(/<[^>]+>/g, " ");
    expect(visibleText.match(/\+0\.87R/g) ?? []).toHaveLength(1);
    expect(headerSlice).not.toMatch(/aria-hidden="true">[^<]*\+0\.87R/);
    expect(headerSlice).toContain("@[1180px]/deck:flex-row");

    // Pending signal stays streamlined: no idle FlightVectorTrack or multi-pair badge on single-pair CommandDeck
    const pendingFixture: PlaybookTelemetryReport = {
      ...fixture,
      trackedSignal: decorateTrackedSignal({
        ...activeRecord,
        status: "PENDING",
        entryFilledAt: null,
        entryFilledPrice: null,
      }),
    };
    const pendingRoot = createRootRoute({
      component: () => (
        <I18nProvider locale="en">
          <PlaybookPage initialReport={pendingFixture} />
        </I18nProvider>
      ),
    });
    const pendingRouter = createRouter({
      routeTree: pendingRoot,
      history: createMemoryHistory({ initialEntries: ["/playbook"] }),
    });
    await pendingRouter.load();
    const pendingHtml = renderToString(<RouterProvider router={pendingRouter} />).replace(/<!--.*?-->/g, "");
    const pendingHeader = pendingHtml.slice(0, pendingHtml.indexOf('data-testid="playbook-tab"'));
    expect(pendingHeader).toContain("CE 50%");
    expect(pendingHeader).not.toContain('data-testid="playbook-live-r"');
    expect(pendingHeader).not.toContain('data-testid="playbook-multi-symbol-count"');
    expect(pendingHeader).not.toContain("rotate-45");
  });

  it("renders the Forensic Audit UI with @container/audit, semantic tokens, and bilingual Live cards", async () => {
    const { readFileSync } = await import("node:fs");
    const { join } = await import("node:path");
    const { PlaybookBacktestView } = await import("@/components/desk/playbook/playbook-backtest-view");
    const { AuditLiveHeroTelemetry, LiveSignalMobileCard } = await import(
      "@/components/desk/playbook/audit-live-deck"
    );

    const auditViewEn = renderToString(<PlaybookBacktestView report={fixture} isVi={false} />).replace(
      /<!--.*?-->/g,
      "",
    );
    expect(auditViewEn).toContain("@container/audit");
    expect(auditViewEn).toContain('data-testid="audit-command-bar"');
    expect(auditViewEn).toContain('data-testid="audit-subpage-overview"');
    expect(auditViewEn).toContain("Losing-streak probability in 100 trades");

    const auditViewVi = renderToString(<PlaybookBacktestView report={fixture} isVi={true} />).replace(
      /<!--.*?-->/g,
      "",
    );
    expect(auditViewVi).toContain("Xác suất chuỗi thua trong 100 lệnh");

    const confirmedTs = fixture.recentCandles![fixture.recentCandles!.length - 4]!.timestamp;
    const filledClosedSignal = decorateTrackedSignal({
      id: "sig-audit-card",
      symbol: "XAUUSD",
      timeframe: "m5",
      htfTimeframe: "h1",
      executionModel: "limit_ce",
      setup: "trend_pullback",
      setupNameVi: "Trend Pullback",
      setupNameEn: "Trend Pullback",
      stance: "sell",
      confirmedBarTime: confirmedTs,
      entryPrice: 3524.64,
      entryMin: 3524.0,
      entryMax: 3525.2,
      stopLoss: 3541.52,
      activeStopLoss: 3541.52,
      takeProfit1: 3490.88,
      takeProfit2: 3474.0,
      rrRatio: 2.0,
      lotSize: 0.05,
      riskUsd: 50,
      riskPercent: 0.5,
      accountBalance: 10_000,
      scoreTotal: 7,
      scoreGrade: "A",
      scorecardJson: JSON.stringify({
        htfBias: "bearish",
        items: [{ id: "htf_structure", name: "HTF", nameVi: "HTF", maxScore: 2, score: 0, reason: "Counter", reasonVi: "Ngược" }],
      }),
      status: "TP2_HIT",
      entryFilledAt: confirmedTs + 12 * 60 * 1000,
      entryFilledPrice: 3524.64,
      tp1HitAt: confirmedTs + 30 * 60 * 1000,
      invalidationReason: null,
      barsElapsed: 3,
      maxPendingBars: 10,
      currentPrice: 3474.0,
      hitPrice: 3474.0,
      hitTime: new Date(confirmedTs + 85 * 60 * 1000).toISOString(),
      pnlPips: 422.0,
      realizedRr: 2.5,
      maxFavorablePips: 507,
      maxAdversePips: 53,
      dispatchedToTelegram: false,
      dispatchedToMt5: false,
      mt5Ticket: null,
      notesVi: [],
      createdAt: new Date(confirmedTs).toISOString(),
      evaluatedAt: new Date(confirmedTs + 85 * 60 * 1000).toISOString(),
    });

    const heroHtml = renderToString(
      <AuditLiveHeroTelemetry
        stats={{
          totalSignals: 59,
          openCount: 4,
          pendingCount: 2,
          activeCount: 1,
          runningTp2Count: 1,
          closedTradesCount: 38,
          filledCount: 40,
          invalidatedCount: 5,
          chasedCount: 4,
          expiredCount: 6,
          cancelledCount: 4,
          winTrades: 17,
          lossTrades: 21,
          tp1ReachedCount: 18,
          tp2HitCount: 12,
          beHitCount: 5,
          slHitCount: 21,
          winRatePct: 44.7,
          tp1HitRatePct: 46.2,
          tp2HitRatePct: 31.6,
          beHitRatePct: 13.2,
          slHitRatePct: 55.3,
          fillRatePct: 67.8,
          totalPnlR: 13.99,
          expectancyR: 0.37,
          profitFactor: 1.67,
          avgWinR: 1.9,
          avgLossR: 1.0,
          avgMfePips: 165.4,
          avgMaePips: 63.7,
          symbolBreakdown: [],
          setupBreakdown: [],
        }}
        isVi={false}
      />,
    );
    expect(heroHtml).toContain('data-testid="audit-live-hero-kpi"');
    expect(heroHtml).toContain("+0.37R");
    expect(heroHtml).toContain("+13.99R");

    const cardEn = renderToString(
      <LiveSignalMobileCard
        signal={filledClosedSignal}
        isVi={false}
        cancellingId={null}
        onCancelPending={() => {}}
        onSelect={() => {}}
      />,
    );
    expect(cardEn).toContain("wait 12m");
    expect(cardEn).toContain("hold 1h13m");
    expect(cardEn).not.toContain("chờ");

    const cardVi = renderToString(
      <LiveSignalMobileCard
        signal={filledClosedSignal}
        isVi={true}
        cancellingId={null}
        onCancelPending={() => {}}
        onSelect={() => {}}
      />,
    );
    expect(cardVi).toContain("chờ 12m");
    expect(cardVi).toContain("giữ 1h13m");

    for (const rel of [
      "components/desk/playbook/playbook-live-view.tsx",
      "components/desk/playbook/playbook-backtest-view.tsx",
      "components/desk/playbook/audit-live-deck.tsx",
    ]) {
      const src = readFileSync(join(process.cwd(), rel), "utf8");
      expect(src).not.toMatch(/text-amber-[0-9]+/);
      expect(src).not.toContain("sm:absolute");
    }
  });

  it("renders Playbook Funnel Inspector with @container/inspector, inspector-fit no-scroll shell, responsive rail, and flex-adaptive SVGs across all 8 stages", () => {
    const funnelHtml = renderToString(
      <PlaybookFunnelView report={fixture} isVi={false} isLive={true} />,
    ).replace(/<!--.*?-->/g, "");

    expect(funnelHtml).toContain('data-testid="playbook-funnel-dock"');
    expect(funnelHtml).toContain("@container/inspector");
    expect(funnelHtml).toContain('data-slot="inspector-fit"');
    expect(funnelHtml).toContain("w-full flex-col items-stretch");
    expect(funnelHtml).toContain("w-full flex-row justify-between");
    expect(funnelHtml).not.toContain("h-[216px]");

    for (let stage = 1; stage <= 8; stage++) {
      const visualHtml = renderToString(
        <PlaybookStageVisual report={fixture} stageNumber={stage} isVi={false} isLive={true} />,
      );
      expect(visualHtml).not.toContain("h-[216px]");
    }
  });

  it("defaults Playbook pair selection to XAUUSD only and separates Live vs Backtest actions", async () => {
    expect(DEFAULT_PLAYBOOK_SYMBOLS).toEqual(["XAUUSD"]);
    expect(sanitizePlaybookSymbols(undefined)).toEqual(["XAUUSD"]);
    expect(sanitizePlaybookSymbols(["xauusd", "eurusd", "XAUUSD", "  "])).toEqual(["XAUUSD", "EURUSD"]);

    const liveVi = await renderAt("/playbook?tab=live", "vi");
    const liveEn = await renderAt("/playbook?tab=live", "en");
    expect(liveVi).toContain("Quét XAUUSD Live");
    expect(liveEn).toContain("Scan XAUUSD Live");
    expect(liveVi).not.toContain("Quét 5 cặp Live");
    expect(liveEn).not.toContain("Scan 5 Live Pairs");

    // Live tab collapses single-pair CommandDeck ticker and removes redundant buttons / Hide Void
    expect(liveEn).toContain('data-testid="audit-command-bar"');
    expect(liveEn).toContain('data-testid="playbook-symbol-picker-trigger"');
    expect(liveEn).not.toContain('data-testid="playbook-verdict"');
    expect(liveEn).toContain("Executed");
    expect(liveVi).toContain("Kèo thực");
    expect(liveEn).not.toContain("Hide Void");
    expect(liveVi).not.toContain("Ẩn Void");
    expect(liveEn).not.toContain("<span>Live SQLite</span>");
    expect(liveEn).not.toContain("Trang Backtest");

    const btVi = await renderAt("/playbook?tab=backtest", "vi");
    expect(btVi).not.toContain("Quét XAUUSD Live");
    expect(btVi).toContain("Backtest 100 Lệnh");
    expect(btVi).toContain('data-testid="audit-command-bar"');
    expect(btVi).not.toContain('data-testid="playbook-verdict"');

    const funnelCheck = await renderAt("/playbook", "vi");
    expect(funnelCheck).toContain('data-testid="playbook-verdict"');
  });

  it("renders unified multi-pair pills in PlaybookLiveView and localizes CHASED mobile card without 51/10 bars", async () => {
    const { PlaybookLiveView } = await import("@/components/desk/playbook/playbook-live-view");
    const { LiveSignalMobileCard } = await import("@/components/desk/playbook/audit-live-deck");

    const multiLiveHtml = renderToString(
      <PlaybookLiveView
        report={fixture}
        isVi={false}
        selectedSymbols={["XAUUSD", "EURUSD", "GBPUSD"]}
      />,
    ).replace(/<!--.*?-->/g, "");
    expect(multiLiveHtml).toContain("All (3)");
    expect(multiLiveHtml).toContain("XAUUSD 0");
    expect(multiLiveHtml).toContain("EURUSD 0");
    expect(multiLiveHtml).toContain("GBPUSD 0");
    // No glowing active-filter badge on Filters button by default
    const filtersTriggerMatch = multiLiveHtml.match(/aria-label="Live audit filters"[^>]*>.*?<\/button>/);
    expect(filtersTriggerMatch?.[0] ?? "").not.toContain('data-slot="badge"');

    const confirmedTs = fixture.recentCandles![fixture.recentCandles!.length - 4]!.timestamp;
    const chasedSignal = decorateTrackedSignal({
      id: "sig-chased-card",
      symbol: "XAUUSD",
      timeframe: "m5",
      htfTimeframe: "h1",
      executionModel: "limit_ce",
      setup: "smc_a_sequence",
      setupNameVi: "Chuỗi A SMC",
      setupNameEn: "SMC Sequence A",
      stance: "buy",
      confirmedBarTime: confirmedTs,
      entryPrice: 3561.65,
      entryMin: 3560.0,
      entryMax: 3562.0,
      stopLoss: 3554.54,
      activeStopLoss: 3554.54,
      takeProfit1: 3575.87,
      takeProfit2: 3583.0,
      rrRatio: 2.0,
      lotSize: 0.05,
      riskUsd: 50,
      riskPercent: 0.5,
      accountBalance: 10_000,
      scoreTotal: 8,
      scoreGrade: "A",
      scorecardJson: "{}",
      status: "CHASED",
      entryFilledAt: null,
      entryFilledPrice: null,
      tp1HitAt: null,
      invalidationReason: "Giá chạy quá 65% quãng đường tới TP1 trước khi hồi đón — bỏ kèo",
      barsElapsed: 51,
      maxPendingBars: 10,
      currentPrice: 3574.0,
      hitPrice: null,
      hitTime: new Date(confirmedTs + 20 * 60 * 1000).toISOString(),
      pnlPips: 0,
      realizedRr: 0,
      maxFavorablePips: 0,
      maxAdversePips: 0,
      dispatchedToTelegram: false,
      dispatchedToMt5: false,
      mt5Ticket: null,
      notesVi: [],
      createdAt: new Date(confirmedTs).toISOString(),
      evaluatedAt: new Date(confirmedTs + 20 * 60 * 1000).toISOString(),
    });

    const chasedEn = renderToString(
      <LiveSignalMobileCard
        signal={chasedSignal}
        isVi={false}
        cancellingId={null}
        onCancelPending={() => {}}
        onSelect={() => {}}
      />,
    ).replace(/<!--.*?-->/g, "");
    expect(chasedEn).toContain("Ran &gt;65% to TP1");
    expect(chasedEn).not.toContain("Giá chạy quá");
    expect(chasedEn).not.toContain("51/10");
  });

  it("skips 100-trade backtest calculation when includeBacktest is false while preserving stages 1-7 and signal", () => {
    const ltfBars = barsEndingNear(4000, 4200, 4060);
    const htfBars = ltfBars.filter((_, index) => index % 4 === 0);
    const now = ltfBars[ltfBars.length - 1]!.timestamp;

    const fullReport = runPlaybookPipeline({
      symbol: "XAUUSD",
      timeframe: "m5",
      htfTimeframe: "h1",
      ltfBars,
      htfBars,
      executionModel: "limit_ce",
      accountBalance: 10_000,
      riskPercent: 0.5,
      now,
    });

    const compactReport = runPlaybookPipeline({
      symbol: "XAUUSD",
      timeframe: "m5",
      htfTimeframe: "h1",
      ltfBars,
      htfBars,
      executionModel: "limit_ce",
      accountBalance: 10_000,
      riskPercent: 0.5,
      includeBacktest: false,
      now,
    });

    expect(compactReport.backtest.totalTrades).toBe(0);
    expect(compactReport.stage8Audit.totalTrades).toBe(0);
    expect(compactReport.topVerdict).toEqual(fullReport.topVerdict);
    expect(compactReport.signal).toEqual(fullReport.signal);
    expect(compactReport.stages.slice(0, 7)).toEqual(fullReport.stages.slice(0, 7));
  });

  it("renders AntiDcaSheet with recovery math and separated slippage vs news-gap cards", async () => {
    const { AntiDcaSheet } = await import("@/components/desk/playbook/anti-dca-sheet");
    const viHtml = renderToString(
      <AntiDcaSheet
        report={fixture}
        selectedStopDistance={fixture.stage7Sizing.stopDistance}
        selectedLotSize={fixture.stage7Sizing.recommendedLotSize}
        accountBalance={10_000}
        riskPercent={0.5}
        isVi={true}
      />,
    ).replace(/<!--.*?-->/g, "");
    const enHtml = renderToString(
      <AntiDcaSheet
        report={fixture}
        selectedStopDistance={fixture.stage7Sizing.stopDistance}
        selectedLotSize={fixture.stage7Sizing.recommendedLotSize}
        accountBalance={10_000}
        riskPercent={0.5}
        isVi={false}
      />,
    ).replace(/<!--.*?-->/g, "");

    expect(viHtml).toContain("Mô phỏng bẫy Anti-DCA");
    expect(enHtml).toContain("Anti-DCA hazard simulator");
    expect(viHtml).not.toContain("Anti-DCA hazard simulator");
    expect(enHtml).not.toContain("Mô phỏng bẫy Anti-DCA");
  });

  it("renders unified PlaybookPreTradeView with grader, interactive sizing, SOP 10.2, and bilingual parity", async () => {
    const { PlaybookPreTradeView } = await import("@/components/desk/playbook/playbook-pretrade-view");
    const viHtml = renderToString(<PlaybookPreTradeView report={fixture} isVi={true} />).replace(/<!--.*?-->/g, "");
    const enHtml = renderToString(<PlaybookPreTradeView report={fixture} isVi={false} />).replace(/<!--.*?-->/g, "");

    expect(viHtml).toContain("Scorecard A+ 9 điểm");
    expect(viHtml).toContain("Bốn cách đặt stop");
    expect(viHtml).toContain("Chín câu hỏi trước khi bóp cò");
    expect(viHtml).toContain("Mô phỏng bẫy Anti-DCA");
    expect(viHtml).not.toContain("Nine questions before the trigger");

    expect(enHtml).toContain("9-point A+ scorecard");
    expect(enHtml).toContain("Four stop placements");
    expect(enHtml).toContain("Nine questions before the trigger");
    expect(enHtml).toContain("Anti-DCA hazard simulator");
    expect(enHtml).not.toContain("Chín câu hỏi trước khi bóp cò");
  });

  it("pins Playbook ledger headers with stickyHeader, single scrollport, and table-fixed columns", async () => {
    const { readFileSync } = await import("node:fs");
    const { join } = await import("node:path");
    const { Table, TableHeader, TableRow, TableHead, TableBody, TableCell } = await import(
      "@/components/panelui/table"
    );

    const html = renderToString(
      <Table stickyHeader containerClassName="flex-1 min-h-0 h-full" className="table-fixed">
        <TableHeader className="bg-card">
          <TableRow>
            <TableHead className="w-[20%] whitespace-nowrap">Pair</TableHead>
            <TableHead className="w-[80%] whitespace-nowrap">Setup</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          <TableRow>
            <TableCell>XAUUSD</TableCell>
            <TableCell>Trend Pullback</TableCell>
          </TableRow>
        </TableBody>
      </Table>,
    );

    expect(html).toContain('data-slot="table-container"');
    expect(html).toContain('data-sticky=""');
    expect(html).toContain("in-data-[sticky]:sticky");
    expect(html).toContain("in-data-[sticky]:top-0");
    expect(html).toContain("bg-card");
    expect(html).toContain("table-fixed");

    const liveSrc = readFileSync(
      join(process.cwd(), "components/desk/playbook/playbook-live-view.tsx"),
      "utf8",
    );
    const backtestSrc = readFileSync(
      join(process.cwd(), "components/desk/playbook/playbook-backtest-view.tsx"),
      "utf8",
    );
    expect(liveSrc.match(/stickyHeader/g) ?? []).toHaveLength(1);
    expect(backtestSrc.match(/stickyHeader/g) ?? []).toHaveLength(1);
    expect(liveSrc.match(/table-fixed/g) ?? []).toHaveLength(1);
    expect(backtestSrc.match(/table-fixed/g) ?? []).toHaveLength(1);
    expect(liveSrc.match(/<TableHeader className="bg-card">/g) ?? []).toHaveLength(1);
    expect(backtestSrc.match(/<TableHeader className="bg-card">/g) ?? []).toHaveLength(1);
    expect(liveSrc).not.toContain("BacktestAuditSection");
    expect(backtestSrc).not.toContain("LiveTrackerSection");
    expect(liveSrc).not.toContain("rounded-xl border border-border/65 bg-background/35 overflow-auto");
    expect(backtestSrc).not.toContain("rounded-xl border border-border/65 bg-background/35 overflow-auto");
  });

  it("scopes PlaybookFunnelView strictly to 5 live market gates (01-05) with Pre-Trade Gate handoff (Review Focus #3)", () => {
    const htmlVi = renderToString(
      <PlaybookFunnelView
        report={fixture}
        isVi={true}
        isLive={true}
        onOpenPreTrade={() => {}}
      />,
    ).replace(/<!--.*?-->/g, "");

    const htmlEn = renderToString(
      <PlaybookFunnelView
        report={fixture}
        isVi={false}
        isLive={true}
        onOpenPreTrade={() => {}}
      />,
    ).replace(/<!--.*?-->/g, "");

    expect(htmlVi).toContain("01 · Cấu trúc");
    expect(htmlVi).toContain("05 · Setup");
    expect(htmlVi).not.toContain("06 · Điểm A+");
    expect(htmlVi).not.toContain("07 · Rủi ro");
    expect(htmlVi).not.toContain("08 · Audit");
    expect(htmlVi).toContain("Cổng Vào Lệnh");

    expect(htmlEn).toContain("01 · Struct");
    expect(htmlEn).toContain("05 · Setups");
    expect(htmlEn).not.toContain("06 · Score");
    expect(htmlEn).not.toContain("07 · Sizing");
    expect(htmlEn).not.toContain("08 · Audit");
    expect(htmlEn).toContain("Pre-Trade Gate");
  });

  it("renders PlaybookPreTradeView cleanly on includeBacktest=false without zeroed 100T placeholder (Review Focus #4)", async () => {
    const ltfBars = barsEndingNear(4000, 4200, 4060);
    const htfBars = ltfBars.filter((_, index) => index % 4 === 0);
    const compactFixture = runPlaybookPipeline({
      symbol: "XAUUSD",
      timeframe: "m5",
      htfTimeframe: "h4",
      ltfBars,
      htfBars,
      includeBacktest: false,
      executionModel: "limit_ce",
      accountBalance: 10_000,
      riskPercent: 0.5,
      now: ltfBars[ltfBars.length - 1]!.timestamp,
    });
    expect(compactFixture.stage8Audit.totalTrades).toBe(0);

    const { PlaybookPreTradeView } = await import("@/components/desk/playbook/playbook-pretrade-view");
    const viHtml = renderToString(
      <PlaybookPreTradeView report={compactFixture} isVi={true} onOpenBacktest={() => {}} />,
    ).replace(/<!--.*?-->/g, "");
    const enHtml = renderToString(
      <PlaybookPreTradeView report={compactFixture} isVi={false} onOpenBacktest={() => {}} />,
    ).replace(/<!--.*?-->/g, "");

    expect(viHtml).not.toContain("100T: A 0 · B 0 · Skip 0");
    expect(viHtml).toContain("Kiểm chứng 100T");
    expect(enHtml).not.toContain("100T: A 0 · B 0 · Skip 0");
    expect(enHtml).toContain("100T Backtest");
  });

  it("renders PlaybookBacktestView loading and error retry states cleanly before lazy backtest resolves (Review Focus #5)", async () => {
    const { PlaybookBacktestView } = await import("@/components/desk/playbook/playbook-backtest-view");
    const loadingEn = renderToString(
      <PlaybookBacktestView
        report={null}
        symbol="XAUUSD"
        executionModel="limit_ce"
        loading={true}
        isVi={false}
      />,
    ).replace(/<!--.*?-->/g, "");
    expect(loadingEn).toContain("100-Trade Backtest");
    expect(loadingEn).toContain("XAUUSD");

    const errorVi = renderToString(
      <PlaybookBacktestView
        report={null}
        symbol="EURUSD"
        executionModel="retest"
        error="Timeout"
        onReload={() => {}}
        isVi={true}
      />,
    ).replace(/<!--.*?-->/g, "");
    expect(errorVi).toContain("Timeout");
    expect(errorVi).toContain("Thử lại");

    // Critical #1: same-symbol reload error must still render alert banner even when cached report exists
    const reloadErrorEn = renderToString(
      <PlaybookBacktestView
        report={fixture}
        symbol="XAUUSD"
        executionModel="limit_ce"
        error="Reload failed"
        onReload={() => {}}
        isVi={false}
      />,
    ).replace(/<!--.*?-->/g, "");
    expect(reloadErrorEn).toContain("Reload failed");
    expect(reloadErrorEn).toContain('role="alert"');

    // Important #3: updated 5-gate rail & Market Read copy (zero stale "8 tầng" / "8 Bước" back-nav)
    const { readFileSync } = await import("node:fs");
    const { join } = await import("node:path");
    const funnelSrc = readFileSync(
      join(process.cwd(), "components/desk/playbook/playbook-funnel-view.tsx"),
      "utf8",
    );
    expect(funnelSrc).toContain("Hiện bảng 5 tầng");
    expect(funnelSrc).toContain("Show 5-gate rail");
    expect(funnelSrc).not.toContain("8-gate rail");
    expect(funnelSrc).not.toContain("bảng 8 tầng");

    const { PlaybookPreTradeView } = await import("@/components/desk/playbook/playbook-pretrade-view");
    const preTradeBackEn = renderToString(
      <PlaybookPreTradeView report={fixture} isVi={false} onOpenFunnel={() => {}} />,
    ).replace(/<!--.*?-->/g, "");
    const preTradeBackVi = renderToString(
      <PlaybookPreTradeView report={fixture} isVi={true} onOpenFunnel={() => {}} />,
    ).replace(/<!--.*?-->/g, "");
    expect(preTradeBackEn).toContain("Market Read");
    expect(preTradeBackVi).toContain("Đọc Thị Trường");
    expect(preTradeBackVi).not.toContain(">8 Bước<");

    // Important #1 & #2: verify guarded backtest seq in PlaybookPage & selectedTrade reset in PlaybookBacktestView
    const pageSrc = readFileSync(
      join(process.cwd(), "components/desk/playbook-page.tsx"),
      "utf8",
    );
    expect(pageSrc).toContain("selectMatchingBacktestReport");
    expect(pageSrc).toContain("activeBacktestSeqRef");

    const btSrc = readFileSync(
      join(process.cwd(), "components/desk/playbook/playbook-backtest-view.tsx"),
      "utf8",
    );
    expect(btSrc).toContain("setSelectedTrade(null)");
    expect(btSrc).toContain("setTradePage(1)");
  });

  it("applies 9-tier ghost collapsing, antislop copy, and mobile safe-area layout on /playbook", async () => {
    const lastBar = fixture.recentCandles![fixture.recentCandles!.length - 1]!;
    const prevBar = fixture.recentCandles![fixture.recentCandles!.length - 2]!;
    const slHitSignal = decorateTrackedSignal({
      id: "sig-sl-hit-9tier",
      symbol: "XAUUSD",
      timeframe: "m5",
      htfTimeframe: "h4",
      executionModel: "limit_ce",
      setup: "smc_a_sequence",
      setupNameVi: "Chuỗi A SMC",
      setupNameEn: "SMC Sequence A",
      stance: "sell",
      confirmedBarTime: prevBar.timestamp,
      entryPrice: 4065,
      entryMin: 4064,
      entryMax: 4066,
      stopLoss: 4082,
      activeStopLoss: 4082,
      takeProfit1: 4031,
      takeProfit2: 4014,
      rrRatio: 2.0,
      lotSize: 0.03,
      riskUsd: 50,
      riskPercent: 0.5,
      accountBalance: 10_000,
      scoreTotal: 6,
      scoreGrade: "B",
      scorecardJson: "{}",
      status: "SL_HIT",
      entryFilledAt: prevBar.timestamp,
      entryFilledPrice: 4065,
      tp1HitAt: null,
      invalidationReason: "SL hit",
      barsElapsed: 2,
      maxPendingBars: 10,
      currentPrice: 4085,
      hitPrice: 4082,
      hitTime: new Date(lastBar.timestamp).toISOString(),
      pnlPips: -170,
      realizedRr: -1.0,
      maxFavorablePips: 20,
      maxAdversePips: 170,
      dispatchedToTelegram: false,
      dispatchedToMt5: false,
      mt5Ticket: null,
      notesVi: [],
      createdAt: new Date(prevBar.timestamp).toISOString(),
      evaluatedAt: new Date(lastBar.timestamp).toISOString(),
    });
    const slReport: PlaybookTelemetryReport = { ...fixture, trackedSignal: slHitSignal };
    const candles = toPlaybookTradingCandles(slReport.recentCandles);

    // Tier 4 ghost mode hides stale rays by default while preserving a single outcome marker
    const ghostOverlays = buildPlaybookChartOverlays(slReport, candles, true, "all", {
      showTerminalHistory: false,
    });
    expect(ghostOverlays.segments.some((s) => s.id.startsWith("playbook-exec-"))).toBe(false);
    expect(ghostOverlays.markers.some((m) => m.text?.includes("SL -1.0R"))).toBe(true);

    // Toggling history reveals full dimmed terminal rays
    const fullHistOverlays = buildPlaybookChartOverlays(slReport, candles, true, "all", {
      showTerminalHistory: true,
    });
    expect(fullHistOverlays.segments.some((s) => s.id === "playbook-exec-sl")).toBe(true);

    const root = createRootRoute({
      component: () => (
        <I18nProvider locale="en">
          <PlaybookPage initialReport={slReport} />
        </I18nProvider>
      ),
    });
    const router = createRouter({
      routeTree: root,
      history: createMemoryHistory({ initialEntries: ["/playbook"] }),
    });
    await router.load();
    const htmlEn = renderToString(<RouterProvider router={router} />).replace(/<!--.*?-->/g, "");

    // Collapsed terminal Command Deck + antislop copy + clear Gate vs Pass separation + mobile safe bottom padding
    expect(htmlEn).not.toContain('data-testid="playbook-live-r"');
    expect(htmlEn).toContain("Last");
    expect(htmlEn).toContain("Range Map");
    expect(htmlEn).toContain("Key Levels");
    expect(htmlEn).toContain("Rule Checks");
    expect(htmlEn).toContain("Common Miss");
    expect(htmlEn).toContain("01");
    expect(htmlEn).toContain("Struct");
    expect(htmlEn).toContain("Pass ");
    expect(htmlEn).toContain("Sec 3");
    expect(htmlEn).not.toContain("Mục 3");
    const inspectorFitSlice = htmlEn.slice(htmlEn.indexOf('data-slot="inspector-fit"'));
    expect(inspectorFitSlice).toContain("lg:overflow-y-auto");
    expect(inspectorFitSlice.slice(0, 260)).not.toContain("lg:overflow-hidden");
    expect(htmlEn).not.toContain("CLOSED BAR");
    expect(htmlEn).not.toContain("Visual Schematic");
    expect(htmlEn).not.toContain("Gate Telemetry");
    expect(htmlEn).not.toContain("Sec 13");
    expect(htmlEn).toContain("pb-[calc(4.5rem+env(safe-area-inset-bottom))]");
    expect(htmlEn).toContain('viewBox="0 0 320 156"');
    expect(htmlEn).toContain("w-full h-auto block");
    expect(htmlEn).not.toContain("aspect-[3/2] max-h-");
  });
});
