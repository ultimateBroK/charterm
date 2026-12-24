import { describe, expect, it } from "bun:test";
import {
  CrosshairBus,
  DrawingSyncBus,
  ViewportSyncBus,
  computeSyncedLogicalRange,
  type DrawingSyncEvent,
  type ViewportSyncEvent,
} from "./adapters";
import { HUDController } from "./hud-controller";
import type { ViewportState } from "./types";

describe("ViewportSyncBus", () => {
  it("delivers emitted events to subscribers and isolates throwing listeners", () => {
    const bus = new ViewportSyncBus();
    const received: ViewportSyncEvent[] = [];

    const unsubBad = bus.subscribe(() => {
      throw new Error("boom");
    });
    const unsubGood = bus.subscribe((evt) => {
      received.push(evt);
    });

    const sample: ViewportSyncEvent = {
      sourcePaneId: "pane-0",
      mode: "range",
      centerTimeSec: 1_700_003_600,
      fromTimeSec: 1_700_000_000,
      toTimeSec: 1_700_007_200,
    };

    const origErr = console.error;
    console.error = () => {};
    try {
      bus.emit(sample);
    } finally {
      console.error = origErr;
    }

    expect(received).toEqual([sample]);
    unsubBad();
    unsubGood();

    bus.emit({ ...sample, centerTimeSec: 1_700_010_000 });
    expect(received).toHaveLength(1);
  });
});

describe("computeSyncedLogicalRange", () => {
  // 20 hourly bars starting at t0 = 1_700_000_000
  const t0 = 1_700_000_000;
  const h1Times = new Float64Array(20);
  for (let i = 0; i < 20; i++) h1Times[i] = t0 + i * 3600;

  // 80 m15 bars covering the exact same 20h window
  const m15Times = new Float64Array(80);
  for (let i = 0; i < 80; i++) m15Times[i] = t0 + i * 900;

  it("maps Date range mode by UTC timestamp across H1 and M15", () => {
    const event: ViewportSyncEvent = {
      sourcePaneId: "pane-0",
      mode: "range",
      fromTimeSec: t0 + 4 * 3600, // H1 bar 4 == M15 bar 16
      toTimeSec: t0 + 10 * 3600, // H1 bar 10 == M15 bar 40
      centerTimeSec: t0 + 7 * 3600,
    };

    const synced = computeSyncedLogicalRange({
      event,
      times: m15Times,
      currentRange: { from: 0, to: 40 },
    });
    expect(synced).not.toBeNull();
    expect(synced!.from).toBeCloseTo(16, 4);
    expect(synced!.to).toBeCloseTo(40, 4);
  });

  it("preserves sibling span in Time mode while centering on event.centerTimeSec", () => {
    const event: ViewportSyncEvent = {
      sourcePaneId: "pane-0",
      mode: "time",
      fromTimeSec: t0 + 2 * 3600,
      toTimeSec: t0 + 12 * 3600,
      centerTimeSec: t0 + 10 * 3600, // H1 bar 10 == M15 bar 40
    };

    const synced = computeSyncedLogicalRange({
      event,
      times: m15Times,
      currentRange: { from: 60, to: 80 }, // span = 20
    });
    expect(synced).not.toBeNull();
    expect(synced!.to - synced!.from).toBeCloseTo(20, 4);
    expect((synced!.from + synced!.to) / 2).toBeCloseTo(40, 4);
  });

  it("clamps degenerate tiny range to at least 5 bars", () => {
    const event: ViewportSyncEvent = {
      sourcePaneId: "pane-0",
      mode: "range",
      fromTimeSec: t0 + 5 * 3600,
      toTimeSec: t0 + 5 * 3600 + 60, // < 1 H1 bar
      centerTimeSec: t0 + 5 * 3600 + 30,
    };

    const synced = computeSyncedLogicalRange({
      event,
      times: h1Times,
      currentRange: { from: 0, to: 15 },
    });
    expect(synced).not.toBeNull();
    expect(synced!.to - synced!.from).toBeGreaterThanOrEqual(5);
  });
});

describe("HUDController crosshair sync", () => {
  const t0 = 1_700_000_000;
  // 10 M15 bars covering 150 minutes
  const m15Times = new Float64Array(10);
  const m15Data = new Float32Array(10 * 8);
  for (let i = 0; i < 10; i++) {
    m15Times[i] = t0 + i * 900;
    const o = i * 8;
    m15Data[o + 2] = 3640;
    m15Data[o + 3] = 3650;
    m15Data[o + 4] = 3630;
    m15Data[o + 5] = 3645;
  }

  const vp: ViewportState = {
    logicalRange: { from: 0, to: 10 },
    priceRange: { min: 3620, max: 3660 },
    targetPriceRange: { min: 3620, max: 3660 },
    subPanes: [],
    dimensions: {
      width: 600,
      height: 400,
      plotWidth: 500,
      plotHeight: 360,
      priceScaleWidth: 100,
      timeScaleHeight: 40,
      dpr: 1,
    },
  };

  const noopCtx = {
    save() {},
    restore() {},
    beginPath() {},
    moveTo() {},
    lineTo() {},
    stroke() {},
    setLineDash() {},
    arc() {},
  } as unknown as CanvasRenderingContext2D;

  const theme = {
    crosshair: "#888",
    isDark: false,
  } as unknown as Parameters<HUDController["render"]>[2];

  it("mirrors price, intersection Y, and snaps intra-bar M5 time onto M15 candle for same symbol", () => {
    const bus = new CrosshairBus();
    const hud = new HUDController("pane-1", true, 2, undefined, undefined, bus, "XAUUSD");

    // Emit M5 timestamp at t0 + 900 + 300 (5 min inside M15 bar #1)
    bus.emit({
      sourcePaneId: "pane-0",
      time: t0 + 1200,
      price: 3640,
      symbol: "xauusd",
    });

    hud.render(noopCtx, vp, theme, m15Times, m15Data, 10);
    expect(hud.getHoverLogical()).toBe(1);
    expect(hud.getHoverPrice()).toBe(3640);
    expect(hud.getCrosshairY()).toBeCloseTo(180, 1);

    // Clear on pointer leave
    bus.emit({ sourcePaneId: "pane-0", time: null, symbol: "XAUUSD" });
    expect(hud.getHoverLogical()).toBeNull();
    expect(hud.getHoverPrice()).toBeNull();
    expect(hud.getCrosshairY()).toBeNull();
    hud.destroy();
  });

  it("omits horizontal price sync when symbols differ", () => {
    const bus = new CrosshairBus();
    const hud = new HUDController("pane-1", true, 2, undefined, undefined, bus, "EURUSD");

    bus.emit({
      sourcePaneId: "pane-0",
      time: t0 + 900,
      price: 3640,
      symbol: "XAUUSD",
    });

    hud.render(noopCtx, vp, theme, m15Times, m15Data, 10);
    expect(hud.getHoverLogical()).toBe(1);
    expect(hud.getHoverPrice()).toBeNull();
    expect(hud.getCrosshairY()).toBeNull();
    hud.destroy();
  });
});

describe("DrawingSyncBus", () => {
  it("broadcasts live drawing commits and isolates listener errors", () => {
    const bus = new DrawingSyncBus();
    const received: DrawingSyncEvent[] = [];

    const unsubBad = bus.subscribe(() => {
      throw new Error("boom");
    });
    const unsubGood = bus.subscribe((evt) => {
      received.push(evt);
    });

    const event: DrawingSyncEvent = {
      sourcePaneId: "terminal-pane-0",
      storageKey: "aurora:drawings:XAUUSD",
      drawings: [],
    };

    const origErr = console.error;
    console.error = () => {};
    try {
      bus.emit(event);
    } finally {
      console.error = origErr;
    }

    expect(received).toEqual([event]);
    unsubBad();
    unsubGood();
    bus.emit({ ...event, sourcePaneId: "terminal-pane-1" });
    expect(received).toHaveLength(1);
  });
});
