import { describe, expect, it } from "bun:test";
import { createMemoryStorageAdapter } from "../src/adapters";
import { createSessionLayerPlugin } from "../../sessions/src";
import { getAuroraTheme } from "../src/theme";
import type { Candle } from "../src/types";
import { CandleSyncController } from "../src/engine/candle-sync";
import { createChart } from "../src/engine/chart-engine";

function makeCandles(count: number, startSec = 1_700_000_000, stepSec = 3600): Candle[] {
  const out: Candle[] = [];
  let price = 2000;
  for (let i = 0; i < count; i++) {
    const open = price;
    const close = price + (i % 2 === 0 ? 4 : -2.5);
    const high = Math.max(open, close) + 2;
    const low = Math.min(open, close) - 2;
    out.push({
      time: startSec + i * stepSec,
      open,
      high,
      low,
      close,
      volume: 100 + i,
    });
    price = close;
  }
  return out;
}

function createMockDomContainer(): { container: HTMLElement; cleanup: () => void } {
  const prevDoc = (globalThis as Record<string, unknown>).document;
  const noop = () => {};

  const makeMockCtx = () => ({
    save: noop,
    restore: noop,
    scale: noop,
    clearRect: noop,
    fillRect: noop,
    strokeRect: noop,
    beginPath: noop,
    closePath: noop,
    moveTo: noop,
    lineTo: noop,
    arc: noop,
    rect: noop,
    roundRect: noop,
    clip: noop,
    fill: noop,
    stroke: noop,
    setLineDash: noop,
    fillText: noop,
    strokeText: noop,
    measureText: (txt: string) => ({ width: txt.length * 6.5 }),
    createLinearGradient: () => ({ addColorStop: noop }),
    createRadialGradient: () => ({ addColorStop: noop }),
    fillStyle: "",
    strokeStyle: "",
    lineWidth: 1,
    font: "",
    textAlign: "left",
    textBaseline: "top",
    globalAlpha: 1,
  });

  const makeElement = (tag: string): any => {
    const listeners = new Map<string, Set<Function>>();
    const el: any = {
      tagName: tag.toUpperCase(),
      style: {},
      dataset: {},
      children: [] as any[],
      width: 0,
      height: 0,
      append(...nodes: any[]) {
        for (const n of nodes) el.children.push(n);
      },
      appendChild(n: any) {
        el.children.push(n);
        return n;
      },
      remove() {},
      addEventListener(type: string, fn: Function) {
        if (!listeners.has(type)) listeners.set(type, new Set());
        listeners.get(type)!.add(fn);
      },
      removeEventListener(type: string, fn: Function) {
        listeners.get(type)?.delete(fn);
      },
      getBoundingClientRect: () => ({
        left: 0,
        top: 0,
        width: 800,
        height: 460,
        right: 800,
        bottom: 460,
      }),
      getContext(kind: string) {
        if (kind === "2d") return makeMockCtx();
        return null; // force 2D fallback in headless test
      },
    };
    return el;
  };

  (globalThis as Record<string, unknown>).document = {
    createElement: (tag: string) => makeElement(tag),
  };

  return {
    container: makeElement("div") as HTMLElement,
    cleanup: () => {
      if (prevDoc === undefined) {
        delete (globalThis as Record<string, unknown>).document;
      } else {
        (globalThis as Record<string, unknown>).document = prevDoc;
      }
    },
  };
}

describe("CandleSyncController (headless)", () => {
  it("refreshes the previous bar when only its final traded volume changes", () => {
    const sync = new CandleSyncController();
    const ctx = { kinematics: null, glPipeline: null, hud: null, effectiveDpr: 1, visibleBars: 30, extraRightBars: 6 };
    const bars = makeCandles(40);
    sync.sync(bars, "candles", ctx);
    const final = bars.map((bar, i) => i === 38 ? { ...bar, volume: 5.7729 } : bar);
    sync.sync(final, "candles", ctx);
    expect(sync.buffer.getCandle(38)?.volume).toBeCloseTo(5.7729, 4);
    expect(sync.sync(final, "candles", ctx).mode).toBe("same_bar");
  });

  it("distinguishes initial load, O(1) same-bar tick, appended bar, and prepended history", () => {
    const sync = new CandleSyncController();
    const initial = makeCandles(40);

    const res1 = sync.sync(initial, "candles", {
      kinematics: null,
      glPipeline: null,
      hud: null,
      effectiveDpr: 1,
      visibleBars: 30,
      extraRightBars: 6,
    });
    expect(res1.mode).toBe("full");
    expect(sync.buffer.count).toBe(40);

    const updatedSame = initial.slice();
    updatedSame[39] = { ...updatedSame[39]!, close: updatedSame[39]!.close + 3 };
    const res2 = sync.sync(updatedSame, "candles", {
      kinematics: null,
      glPipeline: null,
      hud: null,
      effectiveDpr: 1,
      visibleBars: 30,
      extraRightBars: 6,
    });
    expect(res2.mode).toBe("same_bar");
    expect(sync.buffer.count).toBe(40);

    const appended = [
      ...updatedSame,
      {
        time: updatedSame[39]!.time + 3600,
        open: updatedSame[39]!.close,
        high: updatedSame[39]!.close + 5,
        low: updatedSame[39]!.close - 1,
        close: updatedSame[39]!.close + 3,
        volume: 200,
      },
    ];
    const res3 = sync.sync(appended, "candles", {
      kinematics: null,
      glPipeline: null,
      hud: null,
      effectiveDpr: 1,
      visibleBars: 30,
      extraRightBars: 6,
    });
    expect(res3.mode).toBe("appended");
    expect(sync.buffer.count).toBe(41);

    const prepended = [...makeCandles(10, initial[0]!.time - 10 * 3600), ...appended];
    sync.hasInitializedRange = true;
    const res4 = sync.sync(prepended, "candles", {
      kinematics: null,
      glPipeline: null,
      hud: null,
      effectiveDpr: 1,
      visibleBars: 30,
      extraRightBars: 6,
    });
    expect(res4.mode).toBe("full");
    expect(sync.buffer.count).toBe(51);
  });
});

describe("createChart headless Vanilla TS engine", () => {
  it("mounts 5 canvas layers, manages candles, overlays, priceScale, and memory-stored drawings without React", () => {
    const { container, cleanup } = createMockDomContainer();
    const storage = createMemoryStorageAdapter();
    try {
      const candles = makeCandles(60);
      const chart = createChart(container, {
        candles,
        height: 460,
        decimals: 2,
        visibleBars: 40,
        extraRightBars: 8,
        enableDrawingTools: true,
        drawingStorageKey: "test:drawings",
        storage,
        theme: getAuroraTheme(true),
      });

      const stage = (container as any).children[0];
      expect(stage.dataset.auroraStage).toBe("true");
      expect(stage.children.length).toBe(5);
      expect(chart.getDimensions()).toEqual({ width: 800, height: 460 });

      const range = chart.getVisibleRange();
      expect(range).not.toBeNull();
      expect(range!.to).toBe(68);
      expect(range!.from).toBe(28);

      // Update last candle O(1) & append new candle
      const last = candles[candles.length - 1]!;
      chart.updateCandle({ ...last, close: last.close + 2, high: last.high + 2 });
      chart.updateCandle({
        time: last.time + 3600,
        open: last.close + 2,
        high: last.close + 6,
        low: last.close,
        close: last.close + 4,
      });

      // Events & state controls
      const events: string[] = [];
      const unsubScale = chart.on("priceScaleChange", () => events.push("scale"));
      const unsubDraw = chart.on("drawingsChange", () => events.push("drawings"));

      chart.setPriceScale({ mode: "percentage", invertScale: true });
      chart.setDrawings([
        {
          id: "tl-1",
          type: "trendline",
          t1: candles[10]!.time,
          p1: candles[10]!.close,
          t2: candles[20]!.time,
          p2: candles[20]!.close,
        },
      ]);
      expect(events).toEqual(["scale", "drawings"]);
      expect(chart.getDrawings().length).toBe(1);
      expect(storage.getItem("test:drawings")).toContain("tl-1");

      chart.setSeriesStyle("heikin_ashi");
      chart.setOverlays({
        levels: [{ price: last.close, title: "Entry", color: "#10b981" }],
      });
      chart.setTheme(getAuroraTheme(false));
      chart.setVisibleRange(10, 50);
      expect(chart.getVisibleRange()).toEqual({ from: 10, to: 50 });

      chart.scrollToLive();
      chart.resetScale();
      unsubScale();
      unsubDraw();
      chart.destroy();
    } finally {
      cleanup();
    }
  });

  it("supports ChartLayerPlugin lifecycle and createSessionLayerPlugin session rendering", () => {
    const { container, cleanup } = createMockDomContainer();
    try {
      const calls: string[] = [];
      const customLayer = {
        id: "custom:overlay",
        renderBackground: () => calls.push("bg"),
        renderOverlay: () => calls.push("ov"),
      };
      const sessionPlugin = createSessionLayerPlugin();
      const candles = makeCandles(30);
      const chart = createChart(container, {
        candles,
        layers: [sessionPlugin, customLayer],
        overlays: {
          boxes: [
            {
              id: "kz-london",
              kind: "session",
              subKind: "killzone",
              top: 2050,
              bottom: 1980,
              startTime: candles[5]!.time,
              endTime: candles[15]!.time,
              color: "rgba(56, 189, 248, 0.12)",
              label: "London KZ",
            },
          ],
        },
      });
      expect(calls).toEqual(["bg", "ov"]);

      calls.length = 0;
      chart.unregisterLayer("custom:overlay");
      expect(calls).toEqual([]);

      chart.registerLayer(customLayer);
      expect(calls).toEqual(["bg", "ov"]);
      chart.destroy();
    } finally {
      cleanup();
    }
  });
});
