import { describe, expect, it } from "bun:test";
import { computeTopHudReservedRects, findHoveredBox, findHoveredSegment, HUDController } from "@auroragl/core";
import { renderBoxes, renderSegments } from "@auroragl/core";
import { renderSessionBox } from "@auroragl/smc";
import { generatePriceTicks, generateTimeTicks, snap, ScaleRenderer } from "@auroragl/core";
import type { AuroraTheme, BoxOverlay, SubPane, SegmentOverlay, ViewportState } from "@auroragl/core";
describe("ScaleRenderer & HUDController", () => {
  it("snaps pixel values to 0.5 boundary", () => {
    expect(snap(10.1)).toBe(10.5);
    expect(snap(10.9)).toBe(10.5);
    expect(snap(0)).toBe(0.5);
  });

  it("generates price ticks with proper formatting", () => {
    const ticks = generatePriceTicks({ min: 100, max: 200 }, 500, 2, 5);
    expect(ticks.length).toBeGreaterThanOrEqual(3);
    for (const t of ticks) {
      expect(t.price).toBeGreaterThanOrEqual(100);
      expect(t.price).toBeLessThanOrEqual(200);
      expect(t.text).toMatch(/^\d+\.\d{2}$/);
    }
  });

  it("generates time ticks for visible range", () => {
    const times = new Float64Array([1000, 1060, 1120, 1180, 1240]);
    const ticks = generateTimeTicks({ from: 0, to: 4 }, times, 800, 100);
    expect(ticks.length).toBeGreaterThan(0);
    expect(ticks[0]!.text).toBeDefined();
  });

  it("HUDController calculates OHLC and change % on pointer move", () => {
    let capturedHover: any = null;
    const hud = new HUDController("test-pane", false, 2, (h) => {
      capturedHover = h;
    });

    const viewport: ViewportState = {
      logicalRange: { from: 0, to: 1 },
      priceRange: { min: 10, max: 20 },
      targetPriceRange: { min: 10, max: 20 },
      dimensions: {
        width: 800,
        height: 500,
        dpr: 1,
        priceScaleWidth: 65,
        timeScaleHeight: 26,
        plotWidth: 735,
        plotHeight: 474,
      },
      subPanes: [],
    };

    // 2 candles: [idx, time, open, high, low, close, vol, isUp]
    const candleData = new Float32Array([
      0, 1700000000, 10.0, 15.0, 9.5, 12.0, 5.7729, 1,
      1, 1700000060, 12.0, 18.0, 11.5, 16.5, 0, 1,
    ]);
    const times = new Float64Array([1700000000, 1700000060]);

    // Move pointer to screenX = 10, screenY = 20
    hud.setPointerPosition(10, 20, viewport, candleData, 2, times);

    expect(capturedHover).not.toBeNull();
    expect(capturedHover.open).toBe("10.00");
    expect(capturedHover.volume).toBeCloseTo(5.7729, 4);
    expect(capturedHover.close).toBe("12.00");
    expect(capturedHover.isUp).toBe(true);
    expect(capturedHover.changeStr).toContain("+2.00");

    hud.destroy();
  });

  it("ScaleRenderer renders countdown pill when countdown is provided", () => {
    const renderer = new ScaleRenderer();
    const texts: Array<{ text: string; x: number; y: number }> = [];
    const ctx = {
      save: () => {},
      restore: () => {},
      beginPath: () => {},
      moveTo: () => {},
      lineTo: () => {},
      stroke: () => {},
      strokeRect: () => {},
      fill: () => {},
      fillRect: () => {},
      rect: () => {},
      roundRect: () => {},
      fillText: (text: string, x: number, y: number) => {
        texts.push({ text, x, y });
      },
      measureText: (text: string) => ({ width: text.length * 6 }),
      font: "",
      fillStyle: "",
      strokeStyle: "",
      lineWidth: 1,
      textAlign: "left",
      textBaseline: "alphabetic",
    } as unknown as CanvasRenderingContext2D;

    const mockTheme: AuroraTheme = {
      background: "#0b0e14",
      scaleBackground: "#0d1117",
      grid: "rgba(255, 255, 255, 0.05)",
      border: "rgba(255, 255, 255, 0.1)",
      scaleText: "#94a3b8",
      crosshair: "#64748b",
      badgeBg: "#1e293b",
      badgeText: "#f8fafc",
      bull: "#10b981",
      bear: "#ef4444",
      text: "#f8fafc",
      subText: "#64748b",
    };

    const viewport: ViewportState = {
      logicalRange: { from: 0, to: 10 },
      priceRange: { min: 100, max: 200 },
      targetPriceRange: { min: 100, max: 200 },
      dimensions: {
        width: 800,
        height: 500,
        dpr: 1,
        priceScaleWidth: 65,
        timeScaleHeight: 26,
        plotWidth: 735,
        plotHeight: 474,
      },
      subPanes: [],
    };

    renderer.renderPriceScale(
      ctx,
      viewport,
      mockTheme,
      2,
      150,
      true,
      140,
      [],
      "02:45",
    );

    expect(texts.some((t) => t.text === "02:45")).toBe(true);
    expect(texts.some((t) => t.text === "150.00")).toBe(true);
    expect(texts.some((t) => t.text === "140.00")).toBe(true);
  });

  it("ScaleRenderer does not render countdown pill when countdown is empty string or undefined", () => {
    const renderer = new ScaleRenderer();
    const texts: Array<{ text: string; x: number; y: number }> = [];
    const ctx = {
      save: () => {},
      restore: () => {},
      beginPath: () => {},
      moveTo: () => {},
      lineTo: () => {},
      stroke: () => {},
      strokeRect: () => {},
      fill: () => {},
      fillRect: () => {},
      rect: () => {},
      roundRect: () => {},
      fillText: (text: string, x: number, y: number) => {
        texts.push({ text, x, y });
      },
      measureText: (text: string) => ({ width: text.length * 6 }),
      font: "",
      fillStyle: "",
      strokeStyle: "",
      lineWidth: 1,
      textAlign: "left",
      textBaseline: "alphabetic",
    } as unknown as CanvasRenderingContext2D;

    const mockTheme: AuroraTheme = {
      background: "#0b0e14",
      scaleBackground: "#0d1117",
      grid: "rgba(255, 255, 255, 0.05)",
      border: "rgba(255, 255, 255, 0.1)",
      scaleText: "#94a3b8",
      crosshair: "#64748b",
      badgeBg: "#1e293b",
      badgeText: "#f8fafc",
      bull: "#10b981",
      bear: "#ef4444",
      text: "#f8fafc",
      subText: "#64748b",
    };

    const viewport: ViewportState = {
      logicalRange: { from: 0, to: 10 },
      priceRange: { min: 100, max: 200 },
      targetPriceRange: { min: 100, max: 200 },
      dimensions: {
        width: 800,
        height: 500,
        dpr: 1,
        priceScaleWidth: 65,
        timeScaleHeight: 26,
        plotWidth: 735,
        plotHeight: 474,
      },
      subPanes: [],
    };

    // Test with empty string "" (market closed state)
    renderer.renderPriceScale(
      ctx,
      viewport,
      mockTheme,
      2,
      150,
      true,
      140,
      [],
      "",
    );

    expect(texts.some((t) => t.text === "150.00")).toBe(true);
    expect(texts.some((t) => t.text === "140.00")).toBe(true);
    expect(texts.some((t) => t.text === "")).toBe(false);

    // Test with undefined countdown
    texts.length = 0;
    renderer.renderPriceScale(
      ctx,
      viewport,
      mockTheme,
      2,
      150,
      true,
      140,
      [],
      undefined,
    );
    expect(texts.some((t) => t.text === "150.00")).toBe(true);
  });

  it("HUDController allows free cursor movement into future blank space and displays latest candle OHLC", () => {
    let capturedHover: any = null;
    const hud = new HUDController("test-pane", true, 2, (h) => {
      capturedHover = h;
    });

    const viewport: ViewportState = {
      logicalRange: { from: 0, to: 10 },
      priceRange: { min: 10, max: 20 },
      targetPriceRange: { min: 10, max: 20 },
      dimensions: {
        width: 800,
        height: 500,
        dpr: 1,
        priceScaleWidth: 65,
        timeScaleHeight: 26,
        plotWidth: 700,
        plotHeight: 474,
      },
      subPanes: [],
    };

    // 2 candles at logical 0 and 1
    const candleData = new Float32Array([
      0, 1700000000, 10.0, 15.0, 9.5, 12.0, 0, 1,
      1, 1700000060, 12.0, 18.0, 11.5, 16.5, 0, 1,
    ]);
    const times = new Float64Array([1700000000, 1700000060]);

    // Hover at screenX = 350 (logical 5, far beyond candle index 1 into future space)
    hud.setPointerPosition(350, 200, viewport, candleData, 2, times);

    // Crosshair follows mouse freely without snapping or clamping to candle 1
    expect(hud.getCrosshairX()).toBe(350);
    expect(hud.getCrosshairY()).toBe(200);
    expect(hud.getHoverLogical()).toBe(5);

    // OHLC legend remains informative, showing the latest live candle (index 1)
    expect(capturedHover).not.toBeNull();
    expect(capturedHover.close).toBe("16.50");

    hud.destroy();
  });

  it("ScaleRenderer.renderTimeScale aligns time badge with crosshairX in future space", () => {
    const renderer = new ScaleRenderer();
    const texts: Array<{ text: string; x: number; y: number }> = [];
    const ctx = {
      save: () => {},
      restore: () => {},
      beginPath: () => {},
      moveTo: () => {},
      lineTo: () => {},
      stroke: () => {},
      strokeRect: () => {},
      fill: () => {},
      fillRect: () => {},
      rect: () => {},
      roundRect: () => {},
      fillText: (text: string, x: number, y: number) => {
        texts.push({ text, x, y });
      },
      measureText: (text: string) => ({ width: text.length * 6 }),
      font: "",
      fillStyle: "",
      strokeStyle: "",
      lineWidth: 1,
      textAlign: "center",
      textBaseline: "alphabetic",
    } as unknown as CanvasRenderingContext2D;

    const mockTheme: AuroraTheme = {
      background: "#0b0e14",
      scaleBackground: "#0d1117",
      grid: "rgba(255, 255, 255, 0.05)",
      border: "rgba(255, 255, 255, 0.1)",
      scaleText: "#94a3b8",
      crosshair: "#64748b",
      badgeBg: "#1e293b",
      badgeText: "#f8fafc",
      bull: "#10b981",
      bear: "#ef4444",
      text: "#f8fafc",
      subText: "#64748b",
    };

    const viewport: ViewportState = {
      logicalRange: { from: 0, to: 10 },
      priceRange: { min: 100, max: 200 },
      targetPriceRange: { min: 100, max: 200 },
      dimensions: {
        width: 800,
        height: 500,
        dpr: 1,
        priceScaleWidth: 65,
        timeScaleHeight: 26,
        plotWidth: 700,
        plotHeight: 474,
      },
      subPanes: [],
    };

    const times = new Float64Array([1700000000, 1700000060]);

    // Render time scale with free crosshair cursor at screenX = 350 (logical 5)
    renderer.renderTimeScale(ctx, viewport, times, mockTheme, 5, 350);

    // Verify badge text was rendered for future projected time
    expect(texts.length).toBeGreaterThan(0);
    // Find crosshair badge text (at plotHeight + 15 = 489)
    const badgeText = texts.find((t) => t.y === 489);
    expect(badgeText).toBeDefined();
    // Badge is centered around crosshairX (350)
    expect(Math.abs(badgeText!.x - 350)).toBeLessThan(1);
  });

  it("ScaleRenderer skips live price, countdown, and crosshair canvas badges when DOM rolling overlay owns them", () => {
    const renderer = new ScaleRenderer();
    const texts: string[] = [];
    const ctx = {
      save: () => {},
      restore: () => {},
      beginPath: () => {},
      moveTo: () => {},
      lineTo: () => {},
      stroke: () => {},
      strokeRect: () => {},
      fill: () => {},
      fillRect: () => {},
      rect: () => {},
      roundRect: () => {},
      fillText: (text: string) => {
        texts.push(text);
      },
      measureText: (text: string) => ({ width: text.length * 6 }),
      font: "",
      fillStyle: "",
      strokeStyle: "",
      lineWidth: 1,
      textAlign: "left",
      textBaseline: "alphabetic",
    } as unknown as CanvasRenderingContext2D;

    const mockTheme: AuroraTheme = {
      background: "#0b0e14",
      scaleBackground: "#0d1117",
      grid: "rgba(255, 255, 255, 0.05)",
      border: "rgba(255, 255, 255, 0.1)",
      scaleText: "#94a3b8",
      crosshair: "#64748b",
      badgeBg: "#1e293b",
      badgeText: "#f8fafc",
      bull: "#10b981",
      bear: "#ef4444",
      text: "#f8fafc",
      subText: "#64748b",
    };

    const viewport: ViewportState = {
      logicalRange: { from: 0, to: 10 },
      priceRange: { min: 100, max: 200 },
      targetPriceRange: { min: 100, max: 200 },
      dimensions: {
        width: 800,
        height: 500,
        dpr: 1,
        priceScaleWidth: 65,
        timeScaleHeight: 26,
        plotWidth: 735,
        plotHeight: 474,
      },
      subPanes: [],
    };

    renderer.renderPriceScale(
      ctx,
      viewport,
      mockTheme,
      2,
      150.25,
      true,
      142.1,
      undefined,
      "04:12",
      undefined,
      { skipLivePriceBadge: true, skipCrosshairBadge: true },
    );

    expect(texts).not.toContain("150.25");
    expect(texts).not.toContain("04:12");
    expect(texts).not.toContain("142.10");
  });

  it("findHoveredBox prioritizes OB/Breaker zones over enclosing Killzones", () => {
    const boxes = [
      {
        id: "kz-ny",
        kind: "session" as const,
        subKind: "killzone" as const,
        top: 200,
        bottom: 100,
        startTime: 1000,
        endTime: 2000,
        color: "rgba(16,185,129,0.12)",
      },
      {
        id: "ob-bear",
        kind: "ob" as const,
        top: 160,
        bottom: 140,
        startTime: 1100,
        endTime: 1900,
        color: "rgba(244,63,94,0.18)",
      },
    ];

    expect(findHoveredBox(boxes, 1500, 150)?.id).toBe("ob-bear");
    expect(findHoveredBox(boxes, 1500, 180)?.id).toBe("kz-ny");
    expect(findHoveredBox(boxes, 2500, 150)).toBeNull();
  });

  it("generateTimeTicks aligns intraday ticks to clean hours with day boundaries (TradingView style)", () => {
    // 140 M15 bars (~35 hours across two local days)
    const startSec = Math.floor(new Date(2026, 10, 18, 8, 0, 0).getTime() / 1000);
    const times = new Float64Array(140);
    for (let i = 0; i < 140; i++) {
      times[i] = startSec + i * 900;
    }

    const ticks = generateTimeTicks({ from: 0, to: 139 }, times, 1200, 80);
    expect(ticks.length).toBeGreaterThanOrEqual(4);

    // Must contain a day boundary separator for Nov 19 ("19/11")
    const dayTick = ticks.find((t) => t.isDayBoundary && t.weight === "day");
    expect(dayTick).toBeDefined();
    expect(dayTick!.text).toBe("19/11");

    // Intra-day ticks must be clean round HH:00 (no MM-DD prefix, no odd :15/:45 drift)
    const intraTicks = ticks.filter((t) => !t.isDayBoundary);
    expect(intraTicks.length).toBeGreaterThan(0);
    for (const t of intraTicks) {
      expect(t.text).toMatch(/^\d{2}:00$/);
    }
  });

  it("generateTimeTicks formats large timeframes (D1 across months) compactly without HH:MM clutter", () => {
    // 90 daily bars starting Oct 15, 2026 -> crosses Nov ("Th11") and Dec ("Th12")
    const startSec = Math.floor(new Date(2026, 9, 15, 0, 0, 0).getTime() / 1000);
    const times = new Float64Array(90);
    for (let i = 0; i < 90; i++) {
      times[i] = startSec + i * 86400;
    }

    const ticks = generateTimeTicks({ from: 0, to: 89 }, times, 1000, 80);
    expect(ticks.length).toBeGreaterThanOrEqual(4);

    // Month boundaries show compact Th11 / Th12
    expect(ticks.some((t) => t.weight === "month" && t.text === "Th11")).toBe(true);
    // No tick should contain HH:MM clutter
    for (const t of ticks) {
      expect(t.text.includes(":")).toBe(false);
    }
  });

  it("findHoveredSegment detects hover-only closed history segments near cursor", () => {
    const viewport: ViewportState = {
      logicalRange: { from: 0, to: 10 },
      priceRange: { min: 100, max: 200 },
      targetPriceRange: { min: 100, max: 200 },
      dimensions: {
        width: 800,
        height: 500,
        dpr: 1,
        priceScaleWidth: 65,
        timeScaleHeight: 26,
        plotWidth: 700,
        plotHeight: 474,
      },
      subPanes: [],
    };
    const times = new Float64Array([1000, 1060, 1120, 1180, 1240]);
    const segments: SegmentOverlay[] = [
      {
        id: "hist-1",
        x1: 2,
        y1: 150,
        x2: 6,
        y2: 150,
        color: "#f43f5e",
        label: "-$42.56",
        labelVisibility: "hover",
        kind: "custom",
      },
    ];
    // logical 4 => x = 280, price 150 => y = 237
    expect(findHoveredSegment(segments, viewport, times, 474, 280, 240)?.id).toBe("hist-1");
    expect(findHoveredSegment(segments, viewport, times, 474, 280, 100)).toBeNull();
  });

  it("HUDController.render shows Killzone High-Low rangeText and 50% midpoint in hover pill", () => {
    const texts: string[] = [];
    let strokeRectCalls = 0;
    const ctx = {
      save: () => {},
      restore: () => {},
      beginPath: () => {},
      moveTo: () => {},
      lineTo: () => {},
      stroke: () => {},
      strokeRect: () => {
        strokeRectCalls++;
      },
      fill: () => {},
      fillRect: () => {},
      rect: () => {},
      roundRect: () => {},
      fillText: (text: string) => {
        texts.push(text);
      },
      measureText: (text: string) => ({ width: text.length * 6 }),
      setLineDash: () => {},
      font: "",
      fillStyle: "",
      strokeStyle: "",
      lineWidth: 1,
      textAlign: "left",
      textBaseline: "alphabetic",
    } as unknown as CanvasRenderingContext2D;

    const mockTheme: AuroraTheme = {
      background: "#0b0e14",
      scaleBackground: "#0d1117",
      grid: "rgba(255, 255, 255, 0.05)",
      border: "rgba(255, 255, 255, 0.1)",
      scaleText: "#94a3b8",
      crosshair: "#64748b",
      badgeBg: "#1e293b",
      badgeText: "#f8fafc",
      bull: "#10b981",
      bear: "#ef4444",
      text: "#f8fafc",
      subText: "#64748b",
    };

    const viewport: ViewportState = {
      logicalRange: { from: 0, to: 10 },
      priceRange: { min: 3500, max: 3600 },
      targetPriceRange: { min: 3500, max: 3600 },
      dimensions: {
        width: 800,
        height: 500,
        dpr: 1,
        priceScaleWidth: 65,
        timeScaleHeight: 26,
        plotWidth: 735,
        plotHeight: 474,
      },
      subPanes: [],
    };

    const times = new Float64Array([1000, 1060, 1120, 1180, 1240, 1300, 1360]);
    const hud = new HUDController("kz-pane", false, 2);

    // Move pointer to logical 3 (x = 3/10 * 735 = 220.5) and price ~3550 (y = 237)
    hud.setPointerPosition(220.5, 237, viewport, new Float32Array(0), 0, times);

    const kzWithRange = {
      id: "kz-nypm",
      kind: "session" as const,
      subKind: "killzone" as const,
      sessionTag: "NY PM",
      top: 3588.14,
      bottom: 3525.58,
      startTime: 1060,
      endTime: 1300,
      color: "rgba(168,85,247,0.035)",
      midline: true,
      rangeText: "Δ 62.56 (625.6 pts)",
    };

    hud.render(ctx, viewport, mockTheme, times, undefined, 0, [kzWithRange], 474);
    expect(texts).toContain("NY PM · Δ 62.56 (625.6 pts) · 50% 3556.86");
    expect(strokeRectCalls).toBe(0);

    texts.length = 0;
    const kzFallback = {
      ...kzWithRange,
      rangeText: undefined,
    };
    hud.render(ctx, viewport, mockTheme, times, undefined, 0, [kzFallback], 474);
    expect(texts).toContain("NY PM · Δ 62.56 · 50% 3556.86");

    hud.destroy();
  });

  it("findHoveredSegment detects budget-hidden right-extended analysis rays across the right margin", () => {
    const viewport: ViewportState = {
      logicalRange: { from: 0, to: 15 },
      priceRange: { min: 100, max: 200 },
      targetPriceRange: { min: 100, max: 200 },
      dimensions: {
        width: 800,
        height: 500,
        dpr: 1,
        priceScaleWidth: 65,
        timeScaleHeight: 26,
        plotWidth: 750,
        plotHeight: 474,
      },
      subPanes: [],
    };
    const times = new Float64Array([1000, 1060, 1120, 1180, 1240]);
    const segments: SegmentOverlay[] = [
      {
        id: "htf-pwh",
        x1: 4, // x = 200
        y1: 180, // y = 94.8
        x2: 6, // raw x2 = 300, extended right to plotWidth = 750
        y2: 180,
        color: "#2563EB",
        extend: "right",
        label: "PWH 180.00",
        labelLane: "analysis",
        labelVisibility: "hover",
        kind: "ray",
      },
    ];

    // Hovering far into the right margin at x = 680, y = 95 must hit the extended ray
    expect(findHoveredSegment(segments, viewport, times, 474, 680, 95)?.id).toBe("htf-pwh");
    // Far vertically should miss
    expect(findHoveredSegment(segments, viewport, times, 474, 680, 220)).toBeNull();
  });

  it("ScaleRenderer.renderSubPanePriceScales memoizes sub-pane bounds across frames and invalidates on series/refs replacement", () => {
    const renderer = new ScaleRenderer();
    const texts: string[] = [];
    const ctx = {
      save: () => {},
      restore: () => {},
      beginPath: () => {},
      moveTo: () => {},
      lineTo: () => {},
      stroke: () => {},
      fillText: (text: string) => {
        texts.push(text);
      },
      font: "",
      fillStyle: "",
      strokeStyle: "",
      lineWidth: 1,
      textAlign: "left",
    } as unknown as CanvasRenderingContext2D;

    const theme: AuroraTheme = {
      isDark: true,
      background: "#000000",
      surface: "#000000",
      grid: "#111111",
      border: "#222222",
      text: "#ffffff",
      textMuted: "#888888",
      bull: "#00ff00",
      bear: "#ff0000",
      bullWick: "#00ff00",
      bearWick: "#ff0000",
      crosshair: "#ffffff",
      scaleBackground: "#000000",
      scaleText: "#ffffff",
      badgeBg: "#000000",
      badgeText: "#ffffff",
    };

    const viewport: ViewportState = {
      logicalRange: { from: 0, to: 10 },
      priceRange: { min: 100, max: 200 },
      targetPriceRange: { min: 100, max: 200 },
      dimensions: {
        width: 800,
        height: 500,
        dpr: 1,
        priceScaleWidth: 65,
        timeScaleHeight: 26,
        plotWidth: 735,
        plotHeight: 350,
      },
      subPanes: [{ id: "rsi", top: 360, height: 114, plotHeight: 114, isMain: false }],
    };

    let valueReads = 0;
    const pane: SubPane = {
      id: "rsi",
      label: "RSI",
      series: [
        {
          key: "rsi",
          color: "#38bdf8",
          data: [
            {
              time: 1000,
              get value() {
                valueReads++;
                return 25;
              },
            },
            {
              time: 1060,
              get value() {
                valueReads++;
                return 75;
              },
            },
          ],
        },
      ],
    };

    renderer.renderSubPanePriceScales(ctx, viewport, [pane], viewport.subPanes, theme);
    const readsAfterFirst = valueReads;
    expect(readsAfterFirst).toBeGreaterThan(0);
    expect(texts.length).toBeGreaterThan(0);

    // Second frame with identical pane.series and pane.refs must reuse cached bounds
    renderer.renderSubPanePriceScales(ctx, viewport, [pane], viewport.subPanes, theme);
    expect(valueReads).toBe(readsAfterFirst);

    // Replacing series reference invalidates cache and picks up new bounds
    texts.length = 0;
    pane.series = [
      {
        key: "rsi",
        color: "#38bdf8",
        data: [
          { time: 1000, value: 1200 },
          { time: 1060, value: 1800 },
        ],
      },
    ];
    renderer.renderSubPanePriceScales(ctx, viewport, [pane], viewport.subPanes, theme);
    expect(texts.some((t) => Number(t) >= 1200 && Number(t) <= 1800)).toBe(true);
  });

  it("HUDController deduplicates onHoverChange when pointer moves within the same candle bar", () => {
    let hoverCalls = 0;
    const hud = new HUDController("dedup-pane", false, 2, () => {
      hoverCalls++;
    });

    const viewport: ViewportState = {
      logicalRange: { from: 0, to: 10 },
      priceRange: { min: 10, max: 20 },
      targetPriceRange: { min: 10, max: 20 },
      dimensions: {
        width: 800,
        height: 500,
        dpr: 1,
        priceScaleWidth: 65,
        timeScaleHeight: 26,
        plotWidth: 735,
        plotHeight: 474,
      },
      subPanes: [],
    };
    const candleData = new Float32Array([
      0, 1700000000, 10, 15, 9, 12, 0, 1,
      1, 1700000060, 12, 18, 11, 16, 0, 1,
    ]);
    const times = new Float64Array([1700000000, 1700000060]);

    for (let y = 50; y < 150; y += 10) {
      hud.setPointerPosition(10, y, viewport, candleData, 2, times);
    }
    expect(hoverCalls).toBe(1);

    hud.setPointerPosition(80, 100, viewport, candleData, 2, times);
    expect(hoverCalls).toBe(2);

    hud.setPointerPosition(null, null, viewport, candleData, 2, times);
    hud.setPointerPosition(null, null, viewport, candleData, 2, times);
    expect(hoverCalls).toBe(3);

    hud.destroy();
  });

  it("HUDController caches spotlight gradient across 120Hz renders on same height and theme", () => {
    const hud = new HUDController("spot-pane", false, 2);
    const viewport: ViewportState = {
      logicalRange: { from: 0, to: 10 },
      priceRange: { min: 10, max: 20 },
      targetPriceRange: { min: 10, max: 20 },
      dimensions: {
        width: 800,
        height: 500,
        dpr: 1,
        priceScaleWidth: 65,
        timeScaleHeight: 26,
        plotWidth: 735,
        plotHeight: 474,
      },
      subPanes: [],
    };
    const candleData = new Float32Array([
      0, 1700000000, 10, 15, 9, 12, 0, 1,
      1, 1700000060, 12, 18, 11, 16, 0, 1,
    ]);
    const times = new Float64Array([1700000000, 1700000060]);
    const theme: AuroraTheme = {
      background: "#000000",
      scaleBackground: "#000000",
      grid: "rgba(255,255,255,0.05)",
      border: "rgba(255,255,255,0.1)",
      scaleText: "#94a3b8",
      crosshair: "#64748b",
      badgeBg: "#1e293b",
      badgeText: "#f8fafc",
      bull: "#10b981",
      bear: "#ef4444",
      text: "#f8fafc",
      subText: "#64748b",
    };

    let gradCalls = 0;
    const mockCtx = {
      save: () => {},
      restore: () => {},
      beginPath: () => {},
      moveTo: () => {},
      lineTo: () => {},
      stroke: () => {},
      setLineDash: () => {},
      fillRect: () => {},
      arc: () => {},
      createLinearGradient: () => {
        gradCalls++;
        return { addColorStop: () => {} };
      },
      fillStyle: "",
      strokeStyle: "",
      lineWidth: 1,
    } as unknown as CanvasRenderingContext2D;

    hud.setPointerPosition(10, 50, viewport, candleData, 2, times);
    hud.render(mockCtx, viewport, theme, times, candleData, 2);
    hud.render(mockCtx, viewport, theme, times, candleData, 2);
    expect(gradCalls).toBe(1);

    hud.destroy();
  });

  it("renderSegments skips createLinearGradient allocation during fastPass interaction frames", () => {
    let gradientCalls = 0;
    const mockCtx = {
      save: () => {},
      restore: () => {},
      beginPath: () => {},
      rect: () => {},
      clip: () => {},
      moveTo: () => {},
      lineTo: () => {},
      stroke: () => {},
      setLineDash: () => {},
      createLinearGradient: () => {
        gradientCalls++;
        return { addColorStop: () => {} };
      },
      strokeStyle: "",
      fillStyle: "",
      lineWidth: 1,
      globalAlpha: 1,
    } as unknown as CanvasRenderingContext2D;

    const viewport: ViewportState = {
      logicalRange: { from: 0, to: 20 },
      priceRange: { min: 100, max: 200 },
      targetPriceRange: { min: 100, max: 200 },
      dimensions: {
        width: 800,
        height: 500,
        dpr: 1,
        priceScaleWidth: 65,
        timeScaleHeight: 26,
        plotWidth: 735,
        plotHeight: 474,
      },
      subPanes: [],
    };
    const times = new Float64Array(20);
    for (let i = 0; i < 20; i++) times[i] = 1700000000 + i * 60;
    const seg: SegmentOverlay = {
      id: "ray-1",
      x1: 2,
      y1: 150,
      x2: 18,
      y2: 150,
      color: "#38bdf8",
      fadeStart: true,
    };

    renderSegments(mockCtx, [seg], viewport, times, 474, undefined, { fastPass: true });
    expect(gradientCalls).toBe(0);

    renderSegments(mockCtx, [seg], viewport, times, 474, undefined, { fastPass: false });
    expect(gradientCalls).toBe(1);
  });

  it("renderBoxes skips linear gradient allocation during fastPass for glassStyle killzone, OB, and pivot_zone boxes", () => {
    let gradientCalls = 0;
    const mockCtx = {
      save: () => {},
      restore: () => {},
      beginPath: () => {},
      rect: () => {},
      clip: () => {},
      moveTo: () => {},
      lineTo: () => {},
      stroke: () => {},
      strokeRect: () => {},
      fillRect: () => {},
      setLineDash: () => {},
      createLinearGradient: () => {
        gradientCalls++;
        return { addColorStop: () => {} };
      },
      measureText: (t: string) => ({ width: t.length * 6 }),
      fillText: () => {},
      strokeStyle: "",
      fillStyle: "",
      lineWidth: 1,
      globalAlpha: 1,
      font: "",
    } as unknown as CanvasRenderingContext2D;

    const viewport: ViewportState = {
      logicalRange: { from: 0, to: 20 },
      priceRange: { min: 100, max: 200 },
      targetPriceRange: { min: 100, max: 200 },
      dimensions: {
        width: 800,
        height: 500,
        dpr: 1,
        priceScaleWidth: 65,
        timeScaleHeight: 26,
        plotWidth: 735,
        plotHeight: 474,
      },
      subPanes: [],
    };
    const times = new Float64Array(20);
    for (let i = 0; i < 20; i++) times[i] = 1700000000 + i * 900;

    const boxes: BoxOverlay[] = [
      {
        id: "kz-1",
        kind: "session",
        subKind: "killzone",
        startTime: times[2],
        endTime: times[8],
        top: 180,
        bottom: 120,
        color: "rgba(56, 189, 248, 0.12)",
        glassStyle: true,
      },
      {
        id: "ob-1",
        kind: "ob",
        startTime: times[3],
        endTime: times[15],
        top: 165,
        bottom: 145,
        color: "rgba(16, 185, 129, 0.18)",
        glassStyle: true,
      },
      {
        id: "pv-1",
        kind: "pivot_zone",
        startTime: times[1],
        endTime: times[18],
        top: 155,
        bottom: 150,
        color: "#fbbf24",
        glassStyle: true,
      },
    ];

    renderBoxes(mockCtx, boxes, viewport, times, 474, "fill", { fastPass: true, sessionRenderer: renderSessionBox });
    expect(gradientCalls).toBe(0);

    renderBoxes(mockCtx, boxes, viewport, times, 474, "fill", { fastPass: false, sessionRenderer: renderSessionBox });
    expect(gradientCalls).toBe(3);
  });

  it("renderSegments batches plain segments sharing style into a single stroke() call", () => {
    let strokeCalls = 0;
    const mockCtx = {
      save: () => {},
      restore: () => {},
      beginPath: () => {},
      rect: () => {},
      clip: () => {},
      moveTo: () => {},
      lineTo: () => {},
      stroke: () => {
        strokeCalls++;
      },
      setLineDash: () => {},
      strokeStyle: "",
      fillStyle: "",
      lineWidth: 1,
      globalAlpha: 1,
    } as unknown as CanvasRenderingContext2D;

    const viewport: ViewportState = {
      logicalRange: { from: 0, to: 100 },
      priceRange: { min: 100, max: 200 },
      targetPriceRange: { min: 100, max: 200 },
      dimensions: {
        width: 800,
        height: 500,
        dpr: 1,
        priceScaleWidth: 65,
        timeScaleHeight: 26,
        plotWidth: 735,
        plotHeight: 474,
      },
      subPanes: [],
    };
    const times = new Float64Array(100);
    for (let i = 0; i < 100; i++) times[i] = 1700000000 + i * 900;

    const segs: SegmentOverlay[] = Array.from({ length: 50 }, (_, i) => ({
      id: `pp-s-${i}`,
      x1: 10 + i,
      y1: 120 + (i % 50),
      x2: 20 + i,
      y2: 120 + (i % 50),
      color: "#fb8c00",
      lineWidth: 1,
      lineStyle: "dashed",
    }));

    renderSegments(mockCtx, segs, viewport, times, 474);
    expect(strokeCalls).toBe(1);
  });

  it("HUDController reveals Killzone ribbon range + 50% on top-ribbon hover and full price on compact analysis ray hover", () => {
    const texts: string[] = [];
    const strokes: Array<{ x1?: number; y1?: number }> = [];
    const ctx = {
      save: () => {},
      restore: () => {},
      beginPath: () => {},
      moveTo: (x: number, y: number) => {
        strokes.push({ x1: x, y1: y });
      },
      lineTo: () => {},
      stroke: () => {},
      fill: () => {},
      fillRect: () => {},
      strokeRect: () => {},
      roundRect: () => {},
      arc: () => {},
      setLineDash: () => {},
      measureText: (t: string) => ({ width: t.length * 6 }),
      fillText: (t: string) => {
        texts.push(t);
      },
      createLinearGradient: () => ({ addColorStop: () => {} }),
      fillStyle: "",
      strokeStyle: "",
      lineWidth: 1,
      font: "",
      textBaseline: "middle",
      globalAlpha: 1,
    } as unknown as CanvasRenderingContext2D;

    const theme: AuroraTheme = {
      isDark: true,
      background: "#000000",
      surface: "#0a0c10",
      grid: "#111",
      border: "#222",
      text: "#fff",
      textMuted: "#64748b",
      bull: "#10b981",
      bear: "#ef4444",
      bullWick: "#10b981",
      bearWick: "#ef4444",
      crosshair: "#64748b",
      scaleBackground: "#000",
      scaleText: "#94a3b8",
      badgeBg: "#111",
      badgeText: "#fff",
    };

    const viewport: ViewportState = {
      logicalRange: { from: 0, to: 10 },
      priceRange: { min: 3500, max: 3600 },
      targetPriceRange: { min: 3500, max: 3600 },
      dimensions: {
        width: 800,
        height: 500,
        dpr: 1,
        priceScaleWidth: 65,
        timeScaleHeight: 26,
        plotWidth: 735,
        plotHeight: 474,
      },
      subPanes: [],
    };

    const times = new Float64Array(10);
    const buf = new Float32Array(10 * 8);
    for (let i = 0; i < 10; i++) {
      times[i] = 1710000000 + i * 900;
      const off = i * 8;
      buf[off] = i;
      buf[off + 1] = times[i]!;
      buf[off + 2] = 3540;
      buf[off + 3] = 3560;
      buf[off + 4] = 3520;
      buf[off + 5] = 3550;
      buf[off + 6] = 100;
      buf[off + 7] = 1;
    }

    const ribbonKz: BoxOverlay = {
      id: "kz-ny-am",
      top: 3580,
      bottom: 3520,
      startTime: times[2]!,
      endTime: times[6]!,
      color: "rgba(16, 185, 129, 0.035)",
      borderColor: "rgba(52, 211, 153, 0.42)",
      label: "NY AM",
      sessionTag: "NY AM",
      rangeText: "Δ 60.00",
      midline: true,
      midlineLabel: "50%",
      kind: "session",
      subKind: "killzone",
      displayMode: "ribbon",
    };

    const compactRay: SegmentOverlay = {
      id: "htf-pdh",
      t1: times[2]!,
      t2: times[8]!,
      y1: 3550,
      y2: 3550,
      color: "#D99B38",
      extend: "right",
      label: "PDH 3550.00",
      compactLabel: "PDH",
      labelLane: "analysis",
      kind: "ray",
    };

    const hud = new HUDController("ribbon-test", false, 2);
    // Hover over top ribbon (pointerY = 10 -> price ~ 3597.8, above ribbonKz.top=3580)
    const logical4X = (4 / 10) * 735;
    hud.setPointerPosition(logical4X, 10, viewport, buf, 10, times);
    hud.render(ctx, viewport, theme, times, buf, 10, [ribbonKz], 474, [compactRay]);
    expect(texts).toContain("NY AM · Δ 60.00 · 50% 3550.00");

    // Hover near compact analysis ray at price 3550 (y = 237) -> reveals full price label "PDH 3550.00"
    texts.length = 0;
    hud.setPointerPosition(logical4X, 237, viewport, buf, 10, times);
    hud.render(ctx, viewport, theme, times, buf, 10, [ribbonKz], 474, [compactRay]);
    expect(texts).toContain("PDH 3550.00");
  });

  it("HUDController.render repositions hovered box pill to avoid occupied primitive labels", () => {
    const placedPillCoords: Array<{ x: number; y: number }> = [];
    const ctx = {
      save: () => {},
      restore: () => {},
      beginPath: () => {},
      moveTo: () => {},
      lineTo: () => {},
      strokeRect: () => {},
      fillRect: () => {},
      arc: () => {},
      stroke: () => {},
      fill: () => {},
      roundRect: () => {},
      setLineDash: () => {},
      measureText: (t: string) => ({ width: t.length * 6.5 }),
      fillText: (_t: string, x: number, y: number) => {
        placedPillCoords.push({ x, y });
      },
      font: "",
      textAlign: "left",
      textBaseline: "middle",
      fillStyle: "",
      strokeStyle: "",
      lineWidth: 1,
    } as unknown as CanvasRenderingContext2D;

    const times = new Float64Array(10);
    const buf = new Float32Array(10 * 8);
    for (let i = 0; i < 10; i++) {
      times[i] = 1710000000 + i * 900;
      const off = i * 8;
      buf[off] = i;
      buf[off + 1] = times[i]!;
      buf[off + 2] = 3745;
      buf[off + 3] = 3760;
      buf[off + 4] = 3735;
      buf[off + 5] = 3750;
      buf[off + 6] = 100;
      buf[off + 7] = 1;
    }

    const bbBox: BoxOverlay = {
      id: "bb-1",
      top: 3765,
      bottom: 3735,
      startTime: times[5]!,
      endTime: times[9]!,
      color: "rgba(16, 185, 129, 0.12)",
      borderColor: "#16a34a",
      label: "+BB (Support)",
      midline: true,
      kind: "ob",
    };

    const viewport: ViewportState = {
      logicalRange: { from: 0, to: 10 },
      priceRange: { min: 3700, max: 3800 },
      targetLogicalRange: { from: 0, to: 10 },
      targetPriceRange: { min: 3700, max: 3800 },
      dimensions: { width: 800, height: 500, dpr: 1, priceScaleWidth: 65, plotWidth: 735, plotHeight: 474, timeScaleHeight: 26 },
    };

    const theme = {
      background: "#ffffff",
      surface: "#f8fafc",
      grid: "rgba(148,163,184,0.18)",
      border: "rgba(203,213,225,0.8)",
      text: "#0f172a",
      textMuted: "#64748b",
      bull: "#16a34a",
      bear: "#dc2626",
      bullWick: "#16a34a",
      bearWick: "#dc2626",
      crosshair: "rgba(100,116,139,0.45)",
      scaleBackground: "#ffffff",
      scaleText: "#64748b",
      badgeBg: "#e2e8f0",
      badgeText: "#0f172a",
      isDark: false,
    };

    // bbBox minY = priceToScreenY(3765, 3700..3800, 474) ~= 165.9, default pill py ~= 145.9, xLeft ~= 367.5 -> px=374
    // Block the default slot (374, 145.9) with a simulated SL execution label
    const occupiedSlRect = { x: 360, y: 142, w: 120, h: 18 };
    const hud = new HUDController("collision-test", false, 2);
    hud.setPointerPosition((7 / 10) * 735, 220, viewport, buf, 10, times);
    hud.render(ctx, viewport, theme, times, buf, 10, [bbBox], 474, [], [occupiedSlRect]);

    expect(placedPillCoords.length).toBeGreaterThan(0);
    const pill = placedPillCoords[0]!;
    // Must not sit at the colliding y=145.9 band
    expect(Math.abs(pill.y - 154) > 10 || pill.x < 350).toBe(true);
  });
});

describe("computeTopHudReservedRects", () => {
  it("reserves full plotWidth for the OHLC band on narrow mobile plots (< 480px)", () => {
    const rects = computeTopHudReservedRects(320, 0, 76);
    expect(rects[0]).toEqual({ x: 0, y: 0, w: 320, h: 78 });
    expect(rects[1]).toEqual({ x: 0, y: 80, w: 320, h: 28 });
    expect(rects[2]).toEqual({ x: 4, y: 112, w: 154, h: 28 });
  });

  it("keeps narrower 72% OHLC reservation on wide desktop plots (>= 480px)", () => {
    const rects = computeTopHudReservedRects(900, 46, 48);
    expect(rects[0]).toEqual({ x: 0, y: 0, w: 900, h: 50 });
    expect(rects[1]).toEqual({ x: 50, y: 52, w: 620, h: 28 });
    expect(rects[2]).toEqual({ x: 50, y: 84, w: 320, h: 28 });
  });

  it("handles zero topInset cleanly without emitting header/legend bands", () => {
    const rects = computeTopHudReservedRects(320, 0, 0);
    expect(rects).toHaveLength(1);
    expect(rects[0]).toEqual({ x: 0, y: 4, w: 320, h: 28 });
  });
});

describe("ScaleRenderer topInsetPx & bottomInsetPx clipping", () => {
  it("clips price ticks, badges, and scale border line cleanly outside topInsetPx and bottomInsetPx", () => {
    const filledTexts: Array<{ text: string; y: number }> = [];
    const lines: Array<{ y1: number; y2: number }> = [];
    let lastMoveY = 0;

    const ctx = {
      save() {},
      restore() {},
      fillRect() {},
      beginPath() {},
      moveTo(_x: number, y: number) {
        lastMoveY = y;
      },
      lineTo(_x: number, y: number) {
        lines.push({ y1: lastMoveY, y2: y });
      },
      stroke() {},
      fill() {},
      fillText(text: string, _x: number, y: number) {
        filledTexts.push({ text, y });
      },
      measureText(text: string) {
        return { width: text.length * 6 };
      },
      roundRect() {},
      font: "",
      fillStyle: "",
      strokeStyle: "",
      lineWidth: 1,
      textAlign: "left",
      textBaseline: "alphabetic",
    } as unknown as CanvasRenderingContext2D;

    const vp: ViewportState = {
      logicalRange: { from: 0, to: 10 },
      priceRange: { min: 3600, max: 3700 },
      targetPriceRange: { min: 3600, max: 3700 },
      dimensions: {
        width: 390,
        height: 500,
        dpr: 1,
        priceScaleWidth: 64,
        timeScaleHeight: 26,
        plotWidth: 326,
        plotHeight: 474,
      },
      priceScale: {
        topInsetPx: 76,
        bottomInsetPx: 50,
      },
      subPanes: [],
    };

    const theme: AuroraTheme = {
      background: "#000000",
      grid: "#111111",
      border: "#222222",
      bull: "#10b981",
      bear: "#ef4444",
      text: "#ffffff",
      subText: "#94a3b8",
      scaleBackground: "#000000",
      scaleText: "#94a3b8",
      badgeBg: "#111827",
      badgeText: "#ffffff",
      crosshair: "#64748b",
      isDark: true,
    };

    const renderer = new ScaleRenderer();
    renderer.renderPriceScale(ctx, vp, theme, 2, 3699, true, 3601, [], undefined, undefined, {
      precomputedTicks: [
        { price: 3695, y: 24, text: "3695.00" },
        { price: 3650, y: 237, text: "3650.00" },
        { price: 3605, y: 450, text: "3605.00" },
      ],
    });

    // Vertical divider starts at topInsetPx (76) and stops at plotHeight - bottomInsetPx (424)
    expect(lines[0]).toEqual({ y1: 76, y2: 424 });
    // Only the mid tick survives; top (24 < 82), bottom (450 > 420), live (3699), crosshair (3601) are clipped
    expect(filledTexts.map((t) => t.text)).toEqual(["3650.00"]);

    // When borderVisible is false, zero divider/tick lines are emitted (invisible alignment)
    filledTexts.length = 0;
    lines.length = 0;
    renderer.renderPriceScale(
      ctx,
      { ...vp, priceScale: { ...vp.priceScale, borderVisible: false } },
      theme,
      2,
      3699,
      true,
      3601,
      [],
      undefined,
      undefined,
      {
        precomputedTicks: [
          { price: 3695, y: 24, text: "3695.00" },
          { price: 3650, y: 237, text: "3650.00" },
          { price: 3605, y: 450, text: "3605.00" },
        ],
      },
    );
    expect(lines).toHaveLength(0);
    expect(filledTexts.map((t) => t.text)).toEqual(["3650.00"]);
  });
});
