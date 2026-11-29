import { describe, expect, it } from "bun:test";
import { GestureKinematicsController } from "./kinematics";
import type { ViewportState } from "./types";

describe("GestureKinematicsController", () => {
  it("initializes viewport and handles range change", () => {
    let lastViewport: ViewportState | null = null;
    const controller = new GestureKinematicsController({
      onViewportChange: (vp) => {
        lastViewport = vp;
      },
    });

    controller.setDimensions(1000, 600, 2, 70, 30);
    expect(controller.getPlotWidth()).toBe(930);
    expect(controller.getPlotHeight()).toBe(570);

    controller.setRange({ from: 10, to: 110 }, true);
    controller.step(1000);

    expect(lastViewport).not.toBeNull();
    expect(lastViewport!.logicalRange.from).toBe(10);
    expect(lastViewport!.logicalRange.to).toBe(110);
    expect(lastViewport!.dimensions.plotWidth).toBe(930);
  });

  it("converges zoom easing smoothly towards target range", () => {
    const controller = new GestureKinematicsController(
      {
        onViewportChange: () => {},
      },
      { zoomEasing: true, zoomEaseRate: 20 },
    );

    controller.setDimensions(800, 500, 1);
    controller.setRange({ from: 0, to: 100 }, true);

    // Target zoom in: from 20 to 80
    controller.setRange({ from: 20, to: 80 }, false);

    // Initial state before step
    expect(controller.getLogicalRange().from).toBe(0);

    // Step 50ms
    controller.step(1050);
    const rangeStep1 = controller.getLogicalRange();
    expect(rangeStep1.from).toBeGreaterThan(0);
    expect(rangeStep1.from).toBeLessThan(20);

    // Simulate 20 steps (approx 1 second)
    let time = 1050;
    for (let i = 0; i < 20; i++) {
      time += 50;
      controller.step(time);
    }

    const rangeFinal = controller.getLogicalRange();
    expect(rangeFinal.from).toBeCloseTo(20, 1);
    expect(rangeFinal.to).toBeCloseTo(80, 1);
  });

  it("respects auto-scale Y deadband", () => {
    let vpState: ViewportState | null = null;
    const controller = new GestureKinematicsController(
      {
        onViewportChange: (vp) => {
          vpState = vp;
        },
      },
      { autoScaleEasing: true, autoScaleEaseDeadband: 0.05 }, // 5% deadband
    );

    controller.setDimensions(800, 500, 1);
    // Dummy candle data: 2 candles with low 100, high 200
    // Stride = 8: [idx, time, open, high, low, close, vol, isUp]
    const data = new Float32Array([
      0, 100, 150, 200, 100, 160, 0, 1,
      1, 160, 160, 200, 100, 150, 0, 0,
    ]);

    controller.setCandleData(data, 2, 8);
    controller.setRange({ from: 0, to: 1 }, true);
    controller.step(1000);

    const initialMin = controller.getPriceRange().min;
    const initialMax = controller.getPriceRange().max;

    // Small micro change within 0.1% should stay inside deadband
    controller.step(1050);
    expect(controller.getPriceRange().min).toBe(initialMin);
    expect(controller.getPriceRange().max).toBe(initialMax);
  });

  describe("Sleeping / On-Demand RAF loop", () => {
    function setupMockRaf() {
      let nextId = 1;
      const callbacks = new Map<number, (time: number) => void>();
      const origRaf = globalThis.requestAnimationFrame;
      const origCaf = globalThis.cancelAnimationFrame;

      globalThis.requestAnimationFrame = (cb: FrameRequestCallback) => {
        const id = nextId++;
        callbacks.set(id, cb);
        return id;
      };

      globalThis.cancelAnimationFrame = (id: number) => {
        callbacks.delete(id);
      };

      const flushFrame = (time: number) => {
        const pending = Array.from(callbacks.entries());
        callbacks.clear();
        for (const [, cb] of pending) {
          cb(time);
        }
      };

      const cleanup = () => {
        callbacks.clear();
        globalThis.requestAnimationFrame = origRaf;
        globalThis.cancelAnimationFrame = origCaf;
      };

      return { flushFrame, cleanup, getPendingCount: () => callbacks.size };
    }

    function createMockElement() {
      const listeners = new Map<string, Array<EventListenerOrEventListenerObject>>();
      const emit = (name: string, event: Record<string, unknown>) => {
        const list = listeners.get(name) ?? [];
        for (const fn of list) {
          if (typeof fn === "function") fn(event as unknown as Event);
          else fn.handleEvent(event as unknown as Event);
        }
      };
      const el = {
        addEventListener: (name: string, fn: EventListenerOrEventListenerObject) => {
          const list = listeners.get(name) ?? [];
          list.push(fn);
          listeners.set(name, list);
        },
        removeEventListener: (name: string, fn?: EventListenerOrEventListenerObject) => {
          if (!fn) {
            listeners.delete(name);
            return;
          }
          const list = (listeners.get(name) ?? []).filter((item) => item !== fn);
          listeners.set(name, list);
        },
        getBoundingClientRect: () => ({
          left: 0,
          top: 0,
          right: 800,
          bottom: 500,
          width: 800,
          height: 500,
          x: 0,
          y: 0,
          toJSON: () => {},
        }),
        emit,
      };
      return el as unknown as HTMLElement & { emit: typeof emit };
    }

    it("applies two-finger pinch zoom immediately around midpoint and transitions cleanly to one-finger pan", () => {
      const raf = setupMockRaf();
      const origWindow = globalThis.window;
      const winListeners = new Map<string, Array<EventListenerOrEventListenerObject>>();
      (globalThis as unknown as { window: Record<string, unknown> }).window = {
        addEventListener: (name: string, fn: EventListenerOrEventListenerObject) => {
          const list = winListeners.get(name) ?? [];
          list.push(fn);
          winListeners.set(name, list);
        },
        removeEventListener: (name: string, fn: EventListenerOrEventListenerObject) => {
          const list = (winListeners.get(name) ?? []).filter((item) => item !== fn);
          winListeners.set(name, list);
        },
      };
      const emitWin = (name: string, event: Record<string, unknown>) => {
        for (const fn of winListeners.get(name) ?? []) {
          if (typeof fn === "function") fn(event as unknown as Event);
          else fn.handleEvent(event as unknown as Event);
        }
      };

      try {
        const mockEl = createMockElement();
        let crosshairCalls: Array<{ x: number | null; y: number | null }> = [];
        const controller = new GestureKinematicsController({
          onViewportChange: () => {},
          onCrosshairMove: (x, y) => {
            crosshairCalls.push({ x, y });
          },
        });
        controller.setDimensions(800, 500, 1, 60, 26); // plotWidth = 740
        controller.setRange({ from: 0, to: 100 }, true);
        controller.attach(mockEl);

        // Two fingers touch at x=270 and x=470 (midpoint = 370 = 0.5 of plotWidth=740, dist = 200)
        mockEl.emit("pointerdown", { pointerId: 1, button: 0, pointerType: "touch", clientX: 270, clientY: 200 });
        mockEl.emit("pointerdown", { pointerId: 2, button: 0, pointerType: "touch", clientX: 470, clientY: 200 });

        // Spread fingers to dist = 400 (2x zoom in -> span halves from 100 to 50)
        emitWin("pointermove", { pointerId: 1, pointerType: "touch", clientX: 170, clientY: 200 });
        emitWin("pointermove", { pointerId: 2, pointerType: "touch", clientX: 570, clientY: 200 });

        const zoomedRange = controller.getLogicalRange();
        expect(zoomedRange.to - zoomedRange.from).toBeCloseTo(50, 1);
        expect((zoomedRange.from + zoomedRange.to) / 2).toBeCloseTo(50, 1);

        // Lift finger 2, then lift finger 1 -> crosshair cleared cleanly, no wild jump
        emitWin("pointerup", { pointerId: 2, pointerType: "touch", clientX: 570, clientY: 200 });
        emitWin("pointerup", { pointerId: 1, pointerType: "touch", clientX: 170, clientY: 200 });
        expect(crosshairCalls[crosshairCalls.length - 1]).toEqual({ x: null, y: null });

        controller.detach();
      } finally {
        (globalThis as unknown as { window: unknown }).window = origWindow;
        raf.cleanup();
      }
    });

    it("scales price axis vertically when dragging on right price scale and resets cleanly", () => {
      const raf = setupMockRaf();
      const origWindow = globalThis.window;
      const winListeners = new Map<string, Array<EventListenerOrEventListenerObject>>();
      (globalThis as unknown as { window: Record<string, unknown> }).window = {
        addEventListener: (name: string, fn: EventListenerOrEventListenerObject) => {
          const list = winListeners.get(name) ?? [];
          list.push(fn);
          winListeners.set(name, list);
        },
        removeEventListener: (name: string, fn: EventListenerOrEventListenerObject) => {
          const list = (winListeners.get(name) ?? []).filter((item) => item !== fn);
          winListeners.set(name, list);
        },
      };
      const emitWin = (name: string, event: Record<string, unknown>) => {
        for (const fn of winListeners.get(name) ?? []) {
          if (typeof fn === "function") fn(event as unknown as Event);
          else fn.handleEvent(event as unknown as Event);
        }
      };

      try {
        const mockEl = createMockElement();
        const controller = new GestureKinematicsController(
          { onViewportChange: () => {} },
          { autoScaleEasing: false },
        );
        controller.setDimensions(800, 500, 1, 60, 26); // plotWidth = 740
        const data = new Float32Array([
          0, 100, 150, 200, 100, 160, 0, 1,
          1, 160, 160, 200, 100, 150, 0, 0,
        ]);
        controller.setCandleData(data, 2, 8);
        controller.setRange({ from: 0, to: 1 }, true);
        controller.attach(mockEl);

        const autoSpan = controller.getPriceRange().max - controller.getPriceRange().min;

        // Pointer down inside right price scale column (x = 760 >= plotWidth 740)
        mockEl.emit("pointerdown", { pointerId: 1, button: 0, pointerType: "mouse", clientX: 760, clientY: 200 });
        emitWin("pointermove", { pointerId: 1, pointerType: "mouse", clientX: 760, clientY: 300 });
        emitWin("pointerup", { pointerId: 1, pointerType: "mouse", clientX: 760, clientY: 300 });

        const scaledSpan = controller.getPriceRange().max - controller.getPriceRange().min;
        expect(scaledSpan).toBeGreaterThan(autoSpan * 1.3);

        controller.resetPriceScale();
        const resetSpan = controller.getPriceRange().max - controller.getPriceRange().min;
        expect(resetSpan).toBeCloseTo(autoSpan, 5);

        controller.detach();
      } finally {
        (globalThis as unknown as { window: unknown }).window = origWindow;
        raf.cleanup();
      }
    });

    it("sleeps RAF loop when chart is idle and wakes up on demand", () => {
      const raf = setupMockRaf();
      try {
        const mockEl = createMockElement();
        const controller = new GestureKinematicsController(
          { onViewportChange: () => {} },
          { zoomEasing: true, zoomEaseRate: 20 },
        );

        controller.attach(mockEl);
        // attach renders initial frame via step and immediately sleeps if static
        expect(controller.isLoopActive()).toBe(false);

        // Target zoom in triggers wakeUp
        controller.setRange({ from: 20, to: 80 }, false);
        expect(controller.isLoopActive()).toBe(true);

        // Run frames until zoom converges
        let time = 1000;
        for (let i = 0; i < 25; i++) {
          time += 50;
          controller.step(time);
        }

        // After convergence, loop enters sleep mode (0% GPU/CPU)
        expect(controller.isLoopActive()).toBe(false);

        // Calling requestFrame wakes it up again
        controller.requestFrame();
        expect(controller.isLoopActive()).toBe(true);

        // Calling stopLoop stops it immediately
        controller.stopLoop();
        expect(controller.isLoopActive()).toBe(false);

        controller.detach();
      } finally {
        raf.cleanup();
      }
    });

    it("preserves right-anchored bar spacing on horizontal resize and skips RAF when silent", () => {
      const raf = setupMockRaf();
      try {
        const controller = new GestureKinematicsController({ onViewportChange: () => {} });
        controller.setDimensions(1000, 500, 1, 60, 26); // plotWidth = 940
        controller.setRange({ from: 100, to: 200 }, true); // span = 100 -> 9.4 px/bar
        controller.step(1000);

        controller.setDimensions(700, 500, 1, 60, 26, 0, {
          silent: true,
          preserveBarSpacing: true,
        }); // plotWidth = 640

        const nextRange = controller.getLogicalRange();
        expect(nextRange.to).toBe(200);
        expect(nextRange.to - nextRange.from).toBeCloseTo((100 * 640) / 940, 2);
        expect(raf.getPendingCount()).toBe(0);
      } finally {
        raf.cleanup();
      }
    });

    it("suppresses crosshair/layout churn during mouse drag and skips static pan redraws", () => {
      const raf = setupMockRaf();
      const origWindow = globalThis.window;
      const winListeners = new Map<string, Array<EventListenerOrEventListenerObject>>();
      (globalThis as unknown as { window: Record<string, unknown> }).window = {
        addEventListener: (name: string, fn: EventListenerOrEventListenerObject) => {
          const list = winListeners.get(name) ?? [];
          list.push(fn);
          winListeners.set(name, list);
        },
        removeEventListener: (name: string, fn: EventListenerOrEventListenerObject) => {
          const list = (winListeners.get(name) ?? []).filter((item) => item !== fn);
          winListeners.set(name, list);
        },
      };
      const emitWin = (name: string, event: Record<string, unknown>) => {
        for (const fn of winListeners.get(name) ?? []) {
          if (typeof fn === "function") fn(event as unknown as Event);
          else fn.handleEvent(event as unknown as Event);
        }
      };

      try {
        let rectCalls = 0;
        const listeners = new Map<string, Array<EventListenerOrEventListenerObject>>();
        const mockEl = {
          addEventListener: (name: string, fn: EventListenerOrEventListenerObject) => {
            const list = listeners.get(name) ?? [];
            list.push(fn);
            listeners.set(name, list);
          },
          removeEventListener: (name: string, fn?: EventListenerOrEventListenerObject) => {
            if (!fn) {
              listeners.delete(name);
              return;
            }
            const list = (listeners.get(name) ?? []).filter((item) => item !== fn);
            listeners.set(name, list);
          },
          getBoundingClientRect: () => {
            rectCalls++;
            return {
              left: 0,
              top: 0,
              right: 800,
              bottom: 500,
              width: 800,
              height: 500,
              x: 0,
              y: 0,
              toJSON: () => {},
            };
          },
          emit: (name: string, event: Record<string, unknown>) => {
            for (const fn of listeners.get(name) ?? []) {
              if (typeof fn === "function") fn(event as unknown as Event);
              else fn.handleEvent(event as unknown as Event);
            }
          },
        } as unknown as HTMLElement & { emit: (name: string, event: Record<string, unknown>) => void };

        let viewportCalls = 0;
        const crosshairCalls: Array<{ x: number | null; y: number | null }> = [];
        const controller = new GestureKinematicsController({
          onViewportChange: () => {
            viewportCalls++;
          },
          onCrosshairMove: (x, y) => {
            crosshairCalls.push({ x, y });
          },
        });
        controller.setDimensions(800, 500, 1, 60, 26);
        controller.setRange({ from: 0, to: 100 }, true);
        controller.attach(mockEl);
        viewportCalls = 0;

        // Pointer down on plot clears crosshair once and caches rect once
        mockEl.emit("pointerdown", { pointerId: 1, button: 0, pointerType: "mouse", clientX: 200, clientY: 200 });
        expect(rectCalls).toBe(1);
        expect(crosshairCalls).toEqual([{ x: null, y: null }]);
        expect(controller.isActivelyDragging()).toBe(true);
        expect(controller.isInteracting()).toBe(true);

        // 20 rapid pointermove events during drag: zero crosshair calls & zero extra getBoundingClientRect calls
        for (let i = 1; i <= 20; i++) {
          emitWin("pointermove", { pointerId: 1, pointerType: "mouse", clientX: 200 + i, clientY: 200 });
        }
        expect(rectCalls).toBe(1);
        expect(crosshairCalls.length).toBe(1);

        // Step once to apply coalesced dragDeltaBars
        controller.step(performance.now() + 16);
        expect(viewportCalls).toBe(1);

        // Step again while holding mouse stationary: zero redundant redraws
        viewportCalls = 0;
        controller.step(performance.now() + 32);
        expect(viewportCalls).toBe(0);

        // Release pointer: restores crosshair once from cached rect and ends drag
        emitWin("pointerup", { pointerId: 1, pointerType: "mouse", clientX: 220, clientY: 210 });
        expect(rectCalls).toBe(1);
        expect(controller.isActivelyDragging()).toBe(false);
        expect(crosshairCalls[crosshairCalls.length - 1]).toEqual({ x: 220, y: 210 });

        controller.detach();
      } finally {
        (globalThis as unknown as { window: unknown }).window = origWindow;
        raf.cleanup();
      }
    });

    it("syncs price range after height glide without snapping and eases to updated target", () => {
      const raf = setupMockRaf();
      try {
        const mockEl = createMockElement();
        const controller = new GestureKinematicsController(
          { onViewportChange: () => {} },
          { autoScaleEasing: true },
        );
        const candleData = new Float32Array([
          0, 0, 100, 110, 95, 105, 1, 1,
          1, 1, 105, 112, 98, 108, 1, 1,
        ]);
        controller.setDimensions(800, 600, 1, 60, 26);
        controller.setCandleData(candleData, 2, 8);
        controller.setRange({ from: 0, to: 2 }, true);
        controller.attach(mockEl);
        controller.step(1000);

        const projected = { min: 80, max: 120, isLog: false, inverted: false };
        controller.syncPriceRangeForHeight(projected, false);
        expect(controller.getPriceRange().min).toBeCloseTo(80, 6);
        expect(controller.getPriceRange().max).toBeCloseTo(120, 6);
        expect(controller.getViewportState(1).targetPriceRange.min).toBeCloseTo(80, 6);
        expect(controller.getViewportState(1).targetPriceRange.max).toBeCloseTo(120, 6);

        controller.syncPriceRangeForHeight(projected, true);
        expect(controller.getPriceRange().min).toBeCloseTo(80, 6);
        expect(controller.getViewportState(1).targetPriceRange.min).toBeGreaterThan(80);
        expect(controller.isLoopActive()).toBe(true);

        controller.detach();
      } finally {
        raf.cleanup();
      }
    });
  });
});
