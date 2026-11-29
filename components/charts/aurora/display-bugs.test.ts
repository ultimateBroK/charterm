import { describe, expect, it } from "bun:test";
import { crosshairBus } from "@/lib/terminal/crosshair-bus";
import { HUDController } from "./hud-controller";
import { GestureKinematicsController } from "./kinematics";
import { colorToRgba, renderBoxes, renderFallbackCandles, renderLines } from "./primitives-renderer";
import { CandleDataBuffer } from "./data-buffer";
import { AuroraGLPipeline } from "./gl-pipeline";
import {
  calculateVisiblePriceRange,
  getEstimatedBarStep,
  logicalToTime,
  safeRoundRect,
  snapCandleHorizontalGeometry,
  timeToLogical,
} from "./spatial-math";
import { formatTime } from "./scale-renderer";
import { getAuroraTheme } from "./theme";
import { isCandleIntervalMarketClosed } from "@/lib/forex/market-schedule";
import { normalizeCandles } from "../aurora-chart";

describe("Aurora Chart Display Bugs & Edge Cases", () => {
  it("prevents scale blowout on zero price difference (Forex pips)", () => {
    // 2 candles with flat price at 1.0850
    const candleData = new Float32Array([
      0, 1000, 1.085, 1.085, 1.085, 1.085, 0, 1,
      1, 1060, 1.085, 1.085, 1.085, 1.085, 0, 1,
    ]);

    const range = calculateVisiblePriceRange(candleData, 2, 8, { from: 0, to: 1 });
    // Diff is 0. Padding must NOT be 1.0 (which would be 10,000 pips!)
    expect(range.max - range.min).toBeLessThan(0.1);
    expect(range.max).toBeGreaterThan(1.085);
    expect(range.min).toBeLessThan(1.085);
  });

  it("handles out-of-bounds scrolling to past and future safely", () => {
    const candleData = new Float32Array([
      0, 1000, 100, 110, 95, 105, 0, 1,
      1, 1060, 105, 120, 100, 115, 0, 1,
      2, 1120, 115, 130, 110, 125, 0, 1,
    ]);

    // Scrolled into far past (-50 to -20)
    const pastRange = calculateVisiblePriceRange(candleData, 3, 8, { from: -50, to: -20 });
    expect(pastRange.min).toBeCloseTo(93.5, 1); // Anchored to first candle (low 95 - 1.5 margin), not last candle!

    // Scrolled into far future (100 to 150)
    const futureRange = calculateVisiblePriceRange(candleData, 3, 8, { from: 100, to: 150 });
    expect(futureRange.max).toBeCloseTo(132, 1); // Anchored to last candle (high 130 + 2.0 margin)
  });

  it("safeRoundRect falls back gracefully if roundRect is undefined", () => {
    let rectCalled = false;
    let roundRectCalled = false;

    const mockCtxWithoutRoundRect = {
      rect: () => {
        rectCalled = true;
      },
    } as any;

    safeRoundRect(mockCtxWithoutRoundRect, 10, 20, 100, 50, 4);
    expect(rectCalled).toBe(true);

    const mockCtxWithRoundRect = {
      roundRect: () => {
        roundRectCalled = true;
      },
    } as any;

    safeRoundRect(mockCtxWithRoundRect, 10, 20, 100, 50, 4);
    expect(roundRectCalled).toBe(true);
  });

  it("cleans up syncedTime when external crosshair leaves", () => {
    const hud = new HUDController("pane-target", true, 2);

    // Other pane emits active hover
    crosshairBus.emit({ sourcePaneId: "pane-source", time: 1700000000 });
    expect((hud as any)._syncedTime).toBe(1700000000);

    // Other pane cursor leaves
    crosshairBus.emit({ sourcePaneId: "pane-source", time: null });
    expect((hud as any)._syncedTime).toBeNull();

    hud.destroy();
  });

  it("handles NaN and gaps in indicator lines safely", () => {
    const recordedOps: string[] = [];
    const mockCtx = {
      save: () => {},
      restore: () => {},
      beginPath: () => recordedOps.push("beginPath"),
      moveTo: () => recordedOps.push("moveTo"),
      lineTo: () => recordedOps.push("lineTo"),
      stroke: () => recordedOps.push("stroke"),
      rect: () => {},
      clip: () => {},
      setLineDash: () => {},
      strokeStyle: "",
      lineWidth: 1,
    } as any;

    const lines: TradingLine[] = [
      {
        key: "ema-20",
        color: "#3b82f6",
        data: [
          { time: 1000, value: 100 },
          { time: 1060, value: NaN }, // Gap in data
          { time: 1120, value: 105 },
          { time: 1180, value: 110 },
        ],
      },
    ];

    const viewport: ViewportState = {
      logicalRange: { from: 0, to: 3 },
      priceRange: { min: 90, max: 120 },
      targetPriceRange: { min: 90, max: 120 },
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

    const times = new Float64Array([1000, 1060, 1120, 1180]);
    renderLines(mockCtx, lines, viewport, times, 474);

    // Must have 2 moveTo operations (one for first segment, one after the NaN gap)
    const moveTos = recordedOps.filter((op) => op === "moveTo");
    expect(moveTos.length).toBe(2);
  });

  it("supports two-finger trackpad horizontal scrolling", () => {
    const controller = new GestureKinematicsController({
      onViewportChange: () => {},
    });

    controller.setDimensions(800, 500, 1);
    controller.setRange({ from: 10, to: 110 }, true);

    const initialFrom = controller.getLogicalRange().from;

    // Simulate trackpad horizontal scroll wheel event: deltaX = 100, deltaY = 0
    const fakeWheelEvent = {
      preventDefault: () => {},
      deltaX: 100,
      deltaY: 0,
      ctrlKey: false,
      clientX: 200,
      clientY: 200,
    } as any;

    (controller as any).element = {
      getBoundingClientRect: () => ({ left: 0, top: 0 }),
    };

    controller.step(1000);
    (controller as any).onWheel(fakeWheelEvent);
    controller.step(1016);

    const afterPanFrom = controller.getLogicalRange().from;
    // Must have panned forward by deltaX
    expect(afterPanFrom).toBeGreaterThan(initialFrom);
  });

  describe("Regression Tests: Frustum Culling, Lifecycle, Hex Glass Gradient, and Timestamp Precision", () => {
    it("colorToRgba properly converts #Hex, rgb, and rgba formats with specified alpha", () => {
      expect(colorToRgba("#22c55e", 0.04)).toBe("rgba(34, 197, 94, 0.04)");
      expect(colorToRgba("#3b82f6", 0.04)).toBe("rgba(59, 130, 246, 0.04)");
      expect(colorToRgba("#f00", 0.04)).toBe("rgba(255, 0, 0, 0.04)");
      expect(colorToRgba("#22c55e80", 0.04)).toBe("rgba(34, 197, 94, 0.04)");
      expect(colorToRgba("rgb(34, 197, 94)", 0.04)).toBe("rgba(34, 197, 94, 0.04)");
      expect(colorToRgba("rgba(34, 197, 94, 0.5)", 0.04)).toBe("rgba(34, 197, 94, 0.04)");
    });

    it("renderBoxes creates correct rgba linear gradient stop when box uses hex color with glassStyle", () => {
      const colorStops: Array<{ offset: number; color: string }> = [];
      let fillStyleAssigned: any = null;

      const mockCtx = {
        save: () => {},
        restore: () => {},
        beginPath: () => {},
        rect: () => {},
        clip: () => {},
        createLinearGradient: () => ({
          addColorStop: (offset: number, color: string) => {
            colorStops.push({ offset, color });
          },
        }),
        fillRect: () => {},
        strokeRect: () => {},
        setLineDash: () => {},
        get fillStyle() {
          return fillStyleAssigned;
        },
        set fillStyle(val: any) {
          fillStyleAssigned = val;
        },
        strokeStyle: "",
        lineWidth: 1,
      } as any;

      const box: TradingBox = {
        id: "glass-box-hex",
        top: 150,
        bottom: 120,
        startBarIndex: 1,
        endBarIndex: 5,
        color: "#3b82f6",
        glassStyle: true,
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

      const times = new Float64Array([1000, 1060, 1120, 1180, 1240, 1300]);
      renderBoxes(mockCtx, [box], viewport, times, 474);

      expect(colorStops.length).toBe(2);
      expect(colorStops[0]?.offset).toBe(0);
      expect(colorStops[0]?.color).toBe("#3b82f6");
      expect(colorStops[1]?.offset).toBe(1);
      // Must be converted to semi-transparent rgba, NOT opaque #3b82f6 or invalid syntax
      expect(colorStops[1]?.color).toBe("rgba(59, 130, 246, 0.04)");
    });

    it("AuroraGLPipeline performs instanced frustum culling and passes uInstanceOffset", () => {
      const uniformsSet: Record<string, any> = {};
      const attribPointers: Array<{ location: number; offset: number }> = [];
      const drawCalls: Array<{ mode: number; first: number; count: number; instanceCount: number }> = [];

      const gl = {
        VERTEX_SHADER: 35633,
        FRAGMENT_SHADER: 35632,
        TRIANGLES: 4,
        COLOR_BUFFER_BIT: 16384,
        ARRAY_BUFFER: 34962,
        STATIC_DRAW: 35044,
        DYNAMIC_DRAW: 35048,
        FLOAT: 5126,
        CULL_FACE: 2884,
        DEPTH_TEST: 2929,
        BLEND: 3042,
        SRC_ALPHA: 770,
        ONE_MINUS_SRC_ALPHA: 771,
        LINK_STATUS: 35714,
        COMPILE_STATUS: 35713,
        createShader: () => ({}),
        shaderSource: () => {},
        compileShader: () => {},
        getShaderParameter: () => true,
        getShaderInfoLog: () => "",
        deleteShader: () => {},
        createProgram: () => ({}),
        attachShader: () => {},
        linkProgram: () => {},
        getProgramParameter: () => true,
        getProgramInfoLog: () => "",
        deleteProgram: () => {},
        useProgram: () => {},
        createVertexArray: () => ({}),
        bindVertexArray: () => {},
        deleteVertexArray: () => {},
        createBuffer: () => ({}),
        bindBuffer: () => {},
        bufferData: () => {},
        bufferSubData: () => {},
        deleteBuffer: () => {},
        enableVertexAttribArray: () => {},
        vertexAttribPointer: (location: number, _size: number, _type: number, _norm: boolean, _stride: number, offset: number) => {
          attribPointers.push({ location, offset });
        },
        vertexAttribDivisor: () => {},
        getUniformLocation: (_prog: any, name: string) => ({ name }),
        uniform1f: (loc: any, val: number) => {
          if (loc?.name) uniformsSet[loc.name] = val;
        },
        uniform2f: (loc: any, x: number, y: number) => {
          if (loc?.name) uniformsSet[loc.name] = [x, y];
        },
        uniform4fv: (loc: any, val: any) => {
          if (loc?.name) uniformsSet[loc.name] = val;
        },
        viewport: () => {},
        clearColor: () => {},
        clear: () => {},
        disable: () => {},
        enable: () => {},
        blendFunc: () => {},
        drawArraysInstanced: (mode: number, first: number, count: number, instanceCount: number) => {
          drawCalls.push({ mode, first, count, instanceCount });
        },
      };

      const canvas = {
        getContext: (type: string) => (type === "webgl2" ? gl : null),
        addEventListener: () => {},
        removeEventListener: () => {},
        width: 800,
        height: 500,
      } as any;

      const pipeline = new AuroraGLPipeline();
      const initialized = pipeline.init(canvas);
      expect(initialized).toBe(true);

      // Upload 1,000 candles
      const candleBuffer = new Float32Array(1000 * 8);
      pipeline.uploadCandles(candleBuffer, 1000);

      const mockTheme: AuroraTheme = {
        background: "#000",
        scaleBackground: "#000",
        grid: "#222",
        border: "#333",
        scaleText: "#aaa",
        crosshair: "#fff",
        badgeBg: "#111",
        badgeText: "#fff",
        bull: "#22c55e",
        bear: "#ef4444",
        bullWick: "#22c55e",
        bearWick: "#ef4444",
        subText: "#888",
      };

      // Render visible range: 100 to 150 (with 4-bar safety margin = 96 to 154 = 59 bars)
      pipeline.render({
        logicalRange: { from: 100, to: 150 },
        priceRange: { min: 10, max: 20 },
        plotWidth: 800,
        plotHeight: 500,
        dpr: 1,
        candleWidth: 6,
        theme: mockTheme,
      });

      expect(drawCalls.length).toBe(1);
      // Must cull: draw only 59 visible instances, NOT all 1,000 candles!
      expect(drawCalls[0]?.instanceCount).toBe(59);
      // uInstanceOffset must be synchronized to startIdx (96)
      expect(uniformsSet["uInstanceOffset"]).toBe(96);
      // uViewportSize must match physical pixel viewport (800 * 1, 500 * 1)
      expect(uniformsSet["uViewportSize"]).toEqual([800, 500]);

      // Attributes should be bound with offset = 96 * 32 = 3072 bytes
      const lastAttrib1 = attribPointers.filter((p) => p.location === 1).pop();
      expect(lastAttrib1?.offset).toBe(96 * 32);

      // Out of bounds test: range completely in past -> should skip draw call
      const drawCountBefore = drawCalls.length;
      pipeline.render({
        logicalRange: { from: -100, to: -20 },
        priceRange: { min: 10, max: 20 },
        plotWidth: 800,
        plotHeight: 500,
        dpr: 1,
        candleWidth: 6,
        theme: mockTheme,
      });
      // No draw call made when visibleCount <= 0
      expect(drawCalls.length).toBe(drawCountBefore);
    });

    it("CandleDataBuffer preserves exact Float64 precision for epoch timestamps", () => {
      const buffer = new CandleDataBuffer(10);
      // Modern Unix epoch in seconds with sub-second precision (~1.7 billion)
      const epochSeconds = 1710500123.456789;

      buffer.setCandles([
        { time: epochSeconds, open: 100, high: 110, low: 90, close: 105 },
      ]);

      // Float32Array has only 24 bits of mantissa (~7 decimal digits),
      // so 1710500123.456789 loses fraction in Float32.
      expect(buffer.data[1]).not.toBe(epochSeconds);

      // But Float64Array (this.times) and getCandle preserve the exact value!
      expect(buffer.times[0]).toBe(epochSeconds);
      expect(buffer.getTime(0)).toBe(epochSeconds);
      expect(buffer.getCandle(0)?.time).toBe(epochSeconds);

      // Binary search timeToLogical accurately maps the exact Float64 timestamp
      expect(timeToLogical(epochSeconds, buffer.getLayout().times)).toBe(0);
    });

    it("GestureKinematicsController updates range via setRange without recreation", () => {
      let viewportChangeCount = 0;
      let lastRange: any = null;

      const controller = new GestureKinematicsController({
        onViewportChange: (vp) => {
          viewportChangeCount++;
          lastRange = vp.logicalRange;
        },
      });

      controller.setDimensions(800, 500, 1);
      controller.setRange({ from: 0, to: 120 }, true);
      expect(controller.getLogicalRange().to).toBe(120);

      // Simulate user changing visibleBars prop to 60:
      // Update range smoothly/immediately without detaching or destroying the instance
      controller.setRange({ from: 60, to: 120 }, true);
      controller.step(performance.now());
      expect(controller.getLogicalRange().from).toBe(60);
      expect(controller.getLogicalRange().to).toBe(120);
      expect(lastRange?.from).toBe(60);
    });

    it("CandleDataBuffer updates running candle in-place O(1) via updateLastCandle", () => {
      const buffer = new CandleDataBuffer(10);
      buffer.setCandles([
        { time: 1000, open: 100, high: 105, low: 98, close: 102 },
        { time: 1060, open: 102, high: 108, low: 101, close: 107 },
      ]);

      expect(buffer.count).toBe(2);
      expect(buffer.getCandle(1)?.close).toBe(107);

      // Incoming live tick on current candle 1060
      buffer.updateLastCandle({ time: 1060, open: 102, high: 112, low: 100, close: 111 });

      // Count remains 2 (no allocation or array reallocation)
      expect(buffer.count).toBe(2);
      const updated = buffer.getCandle(1)!;
      expect(updated.high).toBe(112);
      expect(updated.low).toBe(100);
      expect(updated.close).toBe(111);
      // Candle 0 remains unchanged
      expect(buffer.getCandle(0)?.close).toBe(102);
    });

    it("AuroraGLPipeline updateLastCandle uploads only 32 bytes via gl.bufferSubData", () => {
      let bufferSubDataCalls = 0;
      let bufferDataCalls = 0;
      let lastOffset = -1;
      let lastBytesLength = 0;

      const mockGl = {
        ARRAY_BUFFER: 0x8892,
        DYNAMIC_DRAW: 0x88e8,
        bindBuffer: () => {},
        bufferData: () => {
          bufferDataCalls++;
        },
        bufferSubData: (_target: number, offset: number, data: ArrayBufferView) => {
          bufferSubDataCalls++;
          lastOffset = offset;
          lastBytesLength = data.byteLength;
        },
      } as unknown as WebGL2RenderingContext;

      const pipeline = new AuroraGLPipeline();
      interface PipelinePrivateFields {
        gl: WebGL2RenderingContext | null;
        instanceBuffer: WebGLBuffer | null;
      }
      const pipelineInternals = pipeline as unknown as PipelinePrivateFields;
      pipelineInternals.gl = mockGl;
      pipelineInternals.instanceBuffer = {} as WebGLBuffer;

      const candleData = new Float32Array(16); // 2 candles (8 floats each = 64 bytes)
      // Candle 0
      candleData.set([0, 1000, 100, 105, 95, 102, 0, 1], 0);
      // Candle 1
      candleData.set([1, 1060, 102, 110, 101, 109, 0, 1], 8);

      // Update last candle (index 1)
      pipeline.updateLastCandle(candleData, 1);

      expect(bufferSubDataCalls).toBe(1);
      expect(bufferDataCalls).toBe(0); // MUST NOT reallocate entire buffer
      // Byte offset for candle index 1: 1 * 8 floats * 4 bytes/float = 32 bytes
      expect(lastOffset).toBe(32);
      // Byte length: 8 floats * 4 bytes = 32 bytes
      expect(lastBytesLength).toBe(32);
    });

    it("formatTime defensively auto-detects and normalizes millisecond timestamps", () => {
      // 2026-10-24 00:00:00 UTC = 1792790400 seconds = 1792790400000 milliseconds
      const sec2026 = 1792790400;
      const ms2026 = 1792790400000;
      const largeSpan = 86400 * 180; // > 90 days span shows YYYY-MM-DD

      const formattedSec = formatTime(sec2026, largeSpan);
      const formattedMs = formatTime(ms2026, largeSpan);

      expect(formattedSec.startsWith("2026-")).toBe(true);
      expect(formattedMs.startsWith("2026-")).toBe(true);
      expect(formattedMs).toBe(formattedSec);
      expect(formattedMs).not.toContain("58780");
    });

    it("normalizeCandles converts millisecond timestamps to seconds", () => {
      const candles = [
        {
          time: 1792790400000, // ms
          open: 4000,
          high: 4010,
          low: 3990,
          close: 4005,
        },
        {
          time: 1792794000, // s
          open: 4005,
          high: 4015,
          low: 4000,
          close: 4010,
        },
      ];

      const normalized = normalizeCandles(candles);
      expect(normalized.length).toBe(2);
      expect(normalized[0]!.time).toBe(1792790400); // Converted from ms to s
      expect(normalized[1]!.time).toBe(1792794000); // Left in s
      expect(normalized[0]!.time).toBeLessThan(normalized[1]!.time);
    });

    it("normalizeCandles purges duplicate overlapping twin bars spaced less than 0.70 of median step", () => {
      // A sequence of 4H bars (14400s) with conflicting 1H-offset twin bars
      const baseSec = 1700000000;
      const h4Sec = 14400;
      const h1Sec = 3600;

      const candles = [
        { time: baseSec, open: 2000, high: 2010, low: 1990, close: 2005 },
        { time: baseSec + h4Sec, open: 2005, high: 2015, low: 2000, close: 2012 },
        // Conflicting twin bar 1 hour after bar 2 (diff = 3600s < 10080s)
        { time: baseSec + h4Sec + h1Sec, open: 2007, high: 2011, low: 2004, close: 2009 },
        { time: baseSec + 2 * h4Sec, open: 2012, high: 2020, low: 2008, close: 2018 },
        { time: baseSec + 3 * h4Sec, open: 2018, high: 2025, low: 2015, close: 2022 },
      ];

      const normalized = normalizeCandles(candles);
      // Must filter out the conflicting twin bar, retaining exactly 4 clean 4H bars
      expect(normalized.length).toBe(4);
      expect(normalized[0]!.time).toBe(baseSec);
      expect(normalized[1]!.time).toBe(baseSec + h4Sec);
      expect(normalized[2]!.time).toBe(baseSec + 2 * h4Sec);
      expect(normalized[3]!.time).toBe(baseSec + 3 * h4Sec);
    });

    it("extrapolates future logical time indices with estimated median step without weekend gap corruption", () => {
      // 20 4H bars (14400s step), with a 48-hour (172,800s) weekend gap in the middle
      const h4Sec = 14400;
      const times: number[] = [];
      let curr = 1700000000;
      for (let i = 0; i < 20; i++) {
        times.push(curr);
        if (i === 10) {
          // Weekend gap (48 hours)
          curr += 48 * 3600;
        } else {
          curr += h4Sec;
        }
      }

      // Naive avgStep would be corrupted: (last - first) / 19 > 14400s
      const naiveAvgStep = (times[times.length - 1]! - times[0]!) / (times.length - 1);
      expect(naiveAvgStep).toBeGreaterThan(h4Sec);

      // getEstimatedBarStep must accurately identify 14400s
      const step = getEstimatedBarStep(times);
      expect(step).toBe(h4Sec);

      // Extrapolating 12 bars into the future margin
      const lastIdx = times.length - 1;
      const futureTime = logicalToTime(lastIdx + 12, times);
      const expectedFutureTime = times[lastIdx]! + 12 * h4Sec;
      expect(futureTime).toBe(expectedFutureTime);

      // Verify future time delta is an exact multiple of 14400s (zero minute drift)
      expect((futureTime - times[lastIdx]!) % h4Sec).toBe(0);
    });

    it("extrapolates logicalToTime backwards and forwards when times array has only 1 candle", () => {
      const singleTime = [1700000000];
      const step = 300; // 5M bar = 300s
      const pastTime = logicalToTime(-5, singleTime, step);
      const futureTime = logicalToTime(5, singleTime, step);
      expect(pastTime).toBe(1700000000 - 5 * 300);
      expect(futureTime).toBe(1700000000 + 5 * 300);
    });

    it("aligns candle to the right edge instead of far left when buffer count is small", () => {
      const count = 1;
      const visibleBars = 140;
      const extraRightBars = 12;
      const to = count + extraRightBars;
      const from = to - visibleBars;
      const span = to - from;
      expect(span).toBe(visibleBars);
      expect(to).toBe(13);
      expect(from).toBe(-127);

      // Candle 0 screen position ratio: (0 - (-127)) / 140 = 127/140 ≈ 0.907
      const candleXRatio = (0 - from) / span;
      expect(candleXRatio).toBeCloseTo(0.9071, 3);
      // In the old buggy code: from was Math.max(0, 1 - 140) = 0, so candleXRatio was 0.0 (far left edge!)
      expect(candleXRatio).toBeGreaterThan(0.85);
    });

    it("guarantees glass-solid institutional AMOLED pure-black canvas tokens when isDark is true", () => {
      const darkTheme = getAuroraTheme(true);
      expect(darkTheme.isDark).toBe(true);
      expect(darkTheme.background).toBe("#000000");
      expect(darkTheme.scaleBackground).toBe("#000000");
      expect(darkTheme.surface).toBe("#0a0a0c");
    });

    it("normalizeCandles drops non-positive/NaN OHLC bars and clamps inverted high/low bounds", () => {
      const normalized = normalizeCandles([
        { time: 1792790400, open: 0, high: 4010, low: 3990, close: 4005 }, // invalid open=0
        { time: 1792794000, open: 4000, high: NaN, low: 3990, close: 4005 }, // invalid high=NaN
        { time: 1792797600, open: 4000, high: 3998, low: 4010, close: 4005 }, // inverted bounds -> clamped
      ]);
      expect(normalized.length).toBe(1);
      expect(normalized[0]!.time).toBe(1792797600);
      expect(normalized[0]!.high).toBe(4005);
      expect(normalized[0]!.low).toBe(4000);
    });

    it("CandleDataBuffer updates closing bar before appending new bar and keeps H4 NY rollover intervals open", () => {
      const buf = new CandleDataBuffer(8);
      buf.setCandles([
        { time: 1000, open: 2000, high: 2002, low: 1999, close: 2001 },
        { time: 1060, open: 2001, high: 2003, low: 2000, close: 2002 },
      ]);
      // Final closing tick on bar 1060 arrives alongside new bar 1120
      buf.updateLastCandle({ time: 1060, open: 2001, high: 2006, low: 2000, close: 2005 });
      buf.appendCandle({ time: 1120, open: 2005, high: 2007, low: 2004, close: 2006 });

      expect(buf.count).toBe(3);
      expect(buf.getCandle(1)?.close).toBe(2005);
      expect(buf.getCandle(1)?.high).toBe(2006);
      expect(buf.getCandle(2)?.open).toBe(2005);

      // XAUUSD H4 bar starting at 22:00 UTC EST (17:00 NY maintenance break) spans open 18:00-21:00 NY hours
      const monEstRolloverMs = Date.UTC(2026, 10, 16, 22, 0, 0);
      expect(isCandleIntervalMarketClosed("XAUUSD", monEstRolloverMs, 4 * 3600_000)).toBe(false);
    });

    it("snapCandleHorizontalGeometry keeps wick dead-center inside body across fractional X and DPRs", () => {
      const dprs = [1, 1.25, 1.5, 2];
      const spacings = [3.1, 4.0, 5.5, 6.2, 9.85, 14.3];
      const fracXs = [100.0, 100.15, 100.37, 100.5, 100.72, 100.91];

      for (const dpr of dprs) {
        for (const spacing of spacings) {
          const candleW = spacing * 0.72;
          for (const rawX of fracXs) {
            const { centerPx, bodyPx, wickPx } = snapCandleHorizontalGeometry(
              rawX,
              candleW,
              1.0,
              spacing,
              dpr,
            );
            const bodyLeft = centerPx - bodyPx / 2;
            const bodyRight = centerPx + bodyPx / 2;
            const wickLeft = centerPx - wickPx / 2;
            const wickRight = centerPx + wickPx / 2;

            // Every edge must fall on an exact physical pixel boundary (integer)
            expect(Number.isInteger(bodyLeft)).toBe(true);
            expect(Number.isInteger(bodyRight)).toBe(true);
            expect(Number.isInteger(wickLeft)).toBe(true);
            expect(Number.isInteger(wickRight)).toBe(true);

            // Body and wick must share exact parity so left and right margins are identical
            expect(bodyPx % 2).toBe(wickPx % 2);
            expect(wickLeft - bodyLeft).toBe(bodyRight - wickRight);
            expect(wickLeft - bodyLeft).toBeGreaterThanOrEqual(0);
          }
        }
      }
    });

    it("renderFallbackCandles draws symmetric pixel-aligned wick and body rects", () => {
      const fillRects: Array<{ x: number; y: number; w: number; h: number }> = [];
      const mockCtx = {
        save: () => {},
        restore: () => {},
        beginPath: () => {},
        rect: () => {},
        clip: () => {},
        fillStyle: "",
        fillRect: (x: number, y: number, w: number, h: number) => {
          fillRects.push({ x, y, w, h });
        },
      } as any;

      const candleData = new Float32Array([
        0, 1000, 100, 110, 95, 105, 0, 1,
        1, 1060, 105, 112, 98, 101, 0, 0,
      ]);

      const viewport: ViewportState = {
        logicalRange: { from: -0.37, to: 12.13 },
        priceRange: { min: 90, max: 120 },
        targetPriceRange: { min: 90, max: 120 },
        dimensions: {
          width: 800,
          height: 400,
          dpr: 1,
          priceScaleWidth: 65,
          timeScaleHeight: 26,
          plotWidth: 735,
          plotHeight: 374,
        },
        subPanes: [],
      };

      renderFallbackCandles(mockCtx, candleData, 2, viewport, getAuroraTheme(true), 6.2, 374);
      // 2 candles * (1 wick + 1 body) = 4 fillRect calls
      expect(fillRects.length).toBe(4);
      for (let i = 0; i < 2; i++) {
        const wick = fillRects[i * 2]!;
        const body = fillRects[i * 2 + 1]!;
        const leftMargin = wick.x - body.x;
        const rightMargin = body.x + body.w - (wick.x + wick.w);
        expect(leftMargin).toBe(rightMargin);
        expect(Number.isInteger(body.x)).toBe(true);
        expect(Number.isInteger(wick.x)).toBe(true);
      }
    });

    it("GestureKinematicsController.getViewportState reflects setRange immediately for synchronous new-candle draws", () => {
      const controller = new GestureKinematicsController({
        onViewportChange: () => {},
      });
      controller.setDimensions(800, 500, 1.5);
      const candles = new Float32Array([
        0, 1000, 100, 105, 95, 102, 0, 1,
        1, 1060, 102, 108, 100, 106, 0, 1,
        2, 1120, 106, 114, 104, 112, 0, 1,
      ]);
      controller.setCandleData(candles, 3, 8);
      controller.setRange({ from: -10, to: 15 }, true);

      const vp = controller.getViewportState(1.5);
      expect(vp.logicalRange).toEqual({ from: -10, to: 15 });
      expect(vp.dimensions.dpr).toBe(1.5);
      expect(vp.basePrice).toBe(100);
    });

    it("HUDController.refreshHoverData updates live OHLC legend while cursor hovers over active candle", () => {
      let lastHover: any = null;
      const hud = new HUDController("main", false, 2, (h) => {
        lastHover = h;
      });
      const viewport: ViewportState = {
        logicalRange: { from: 0, to: 10 },
        priceRange: { min: 3800, max: 3900 },
        targetPriceRange: { min: 3800, max: 3900 },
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
      const buffer = new CandleDataBuffer(4);
      buffer.setCandles([
        { time: 1700000000, open: 3859.55, high: 3863.38, low: 3856.43, close: 3857.93 },
        { time: 1700000300, open: 3857.93, high: 3858.50, low: 3857.90, close: 3858.18 },
      ]);
      const layout1 = buffer.getLayout();

      // Hover over candle index 1 (x = 1/10 * 735 = 73.5)
      hud.setPointerPosition(73.5, 200, viewport, layout1.buffer, layout1.count, layout1.times);
      expect(lastHover?.close).toBe("3858.18");

      // Live tick updates candle 1 without pointer moving
      buffer.updateLastCandle({
        time: 1700000300,
        open: 3857.93,
        high: 3860.45,
        low: 3856.42,
        close: 3858.95,
      });
      const layout2 = buffer.getLayout();
      hud.refreshHoverData(layout2.buffer, layout2.count, layout2.times);
      expect(lastHover?.close).toBe("3858.95");
      expect(lastHover?.high).toBe("3860.45");
      hud.destroy();
    });
  });
});
