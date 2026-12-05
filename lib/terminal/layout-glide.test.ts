import { describe, expect, it } from "bun:test";
import {
  CHART_LAYOUT_GLIDE_END_EVENT,
  CHART_LAYOUT_GLIDE_EVENT,
  CHART_LAYOUT_GLIDE_PLAY_EVENT,
  notifyChartLayoutGlide,
  notifyChartLayoutGlideEnd,
  notifyChartLayoutGlidePlay,
  projectPriceRangeForHeight,
  type ChartLayoutGlideDetail,
} from "./layout-glide";
import { priceToScreenY } from "@/components/charts/aurora/spatial-math";

describe("layout-glide coordinator", () => {
  it("no-ops safely when window is undefined (SSR)", () => {
    const origWindow = globalThis.window;
    (globalThis as unknown as { window: unknown }).window = undefined;
    try {
      expect(() =>
        notifyChartLayoutGlide({ axis: "x", deltaPx: 300, durationMs: 300 }),
      ).not.toThrow();
      expect(() => notifyChartLayoutGlidePlay()).not.toThrow();
      expect(() => notifyChartLayoutGlideEnd()).not.toThrow();
    } finally {
      (globalThis as unknown as { window: unknown }).window = origWindow;
    }
  });

  it("dispatches glide start detail and end event on window", () => {
    const origWindow = globalThis.window;
    const origCustomEvent = globalThis.CustomEvent;
    const dispatched: Array<{ type: string; detail?: ChartLayoutGlideDetail }> = [];
    (globalThis as unknown as { CustomEvent: typeof CustomEvent }).CustomEvent = class MockCustomEvent<T> extends Event {
      detail: T;
      constructor(type: string, init?: CustomEventInit<T>) {
        super(type);
        this.detail = init?.detail as T;
      }
    } as unknown as typeof CustomEvent;
    (globalThis as unknown as { window: Record<string, unknown> }).window = {
      dispatchEvent: (evt: Event) => {
        dispatched.push({
          type: evt.type,
          detail: (evt as CustomEvent<ChartLayoutGlideDetail>).detail,
        });
        return true;
      },
    };

    try {
      notifyChartLayoutGlide({ axis: "x", deltaPx: 304, durationMs: 300, mode: "compositor" });
      notifyChartLayoutGlide({
        axis: "xy",
        deltaPx: 0,
        durationMs: 300,
        mode: "live-resize",
        targetW: 1440,
        targetH: 900,
      });
      notifyChartLayoutGlidePlay();
      notifyChartLayoutGlideEnd();
      expect(dispatched).toEqual([
        {
          type: CHART_LAYOUT_GLIDE_EVENT,
          detail: { axis: "x", deltaPx: 304, durationMs: 300, mode: "compositor" },
        },
        {
          type: CHART_LAYOUT_GLIDE_EVENT,
          detail: {
            axis: "xy",
            deltaPx: 0,
            durationMs: 300,
            mode: "live-resize",
            targetW: 1440,
            targetH: 900,
          },
        },
        {
          type: CHART_LAYOUT_GLIDE_PLAY_EVENT,
          detail: undefined,
        },
        {
          type: CHART_LAYOUT_GLIDE_END_EVENT,
          detail: undefined,
        },
      ]);
    } finally {
      (globalThis as unknown as { window: unknown }).window = origWindow;
      (globalThis as unknown as { CustomEvent: unknown }).CustomEvent = origCustomEvent;
    }
  });

  it("projects price range for height changes with 0px shift on visible prices across linear, inverted, and log modes", () => {
    const samplePrice = 3640;

    const linear = { min: 3500, max: 3700, isLog: false, inverted: false };
    const linearGrown = projectPriceRangeForHeight(linear, 500, 750);
    expect(priceToScreenY(samplePrice, linearGrown, 750)).toBeCloseTo(
      priceToScreenY(samplePrice, linear, 500),
      6,
    );
    const linearShrunk = projectPriceRangeForHeight(linearGrown, 750, 500);
    expect(linearShrunk.min).toBeCloseTo(linear.min, 6);
    expect(linearShrunk.max).toBeCloseTo(linear.max, 6);

    const inverted = { min: 3500, max: 3700, isLog: false, inverted: true };
    const invertedGrown = projectPriceRangeForHeight(inverted, 500, 750);
    expect(priceToScreenY(samplePrice, invertedGrown, 750)).toBeCloseTo(
      priceToScreenY(samplePrice, inverted, 500),
      6,
    );

    const logRange = { min: 3500, max: 3700, isLog: true, inverted: false };
    const logGrown = projectPriceRangeForHeight(logRange, 500, 750);
    expect(priceToScreenY(samplePrice, logGrown, 750)).toBeCloseTo(
      priceToScreenY(samplePrice, logRange, 500),
      6,
    );
  });
});
