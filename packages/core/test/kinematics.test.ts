import { describe, expect, it } from "bun:test";
import { GestureKinematicsController, normalizeWheelDeltaPx } from "../src/kinematics";
import type { ViewportState } from "../src/types";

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

    // Advance 50ms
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

    it("wakes RAF loop for edge auto-pan and cursor-locked wheel zoom, then sleeps when settled", () => {
      const raf = setupMockRaf();
      try {
        const events: Record<string, (e: any) => void> = {};
        const mockEl = {
          addEventListener: (type: string, fn: any) => {
            events[type] = fn;
          },
          removeEventListener: () => {},
          getBoundingClientRect: () => ({ left: 0, top: 0, width: 800, height: 500 }),
        } as unknown as HTMLElement;

        const controller = new GestureKinematicsController(
          { onViewportChange: () => {} },
          { zoomEasing: true, zoomEaseRate: 18.5, autoScaleEasing: false },
        );
        controller.setDimensions(800, 500, 1, 60, 26);
        controller.setRange({ from: 20, to: 120 }, true);
        controller.attach(mockEl);
        expect(controller.isLoopActive()).toBe(false);

        // Edge auto-pan wakes loop and keeps it active across steps until cleared
        controller.setEdgePanVelocity(370);
        expect(controller.isLoopActive()).toBe(true);
        controller.step(1016);
        expect(controller.isLoopActive()).toBe(true);
        controller.setEdgePanVelocity(0);
        controller.step(1032);
        expect(controller.isLoopActive()).toBe(false);

        // Cursor-locked wheel zoom wakes loop and sleeps after convergence
        events.wheel?.({
          preventDefault: () => {},
          clientX: 222,
          clientY: 200,
          deltaX: 0,
          deltaY: -120,
          deltaMode: 0,
          ctrlKey: false,
        });
        expect(controller.isLoopActive()).toBe(true);
        let t = 1032;
        for (let i = 0; i < 60; i++) {
          t += 16.67;
          controller.step(t);
        }
        expect(controller.isLoopActive()).toBe(false);

        controller.detach();
      } finally {
        raf.cleanup();
      }
    });

    it("tracks isInteracting() during wheel zoom easing and clears it on final settle step", () => {
      const raf = setupMockRaf();
      const origWindow = (globalThis as unknown as { window: unknown }).window;
      const origPerfNow = performance.now;
      let nowMs = 1000;
      performance.now = () => nowMs;
      (globalThis as unknown as { window: unknown }).window = {
        addEventListener: () => {},
        removeEventListener: () => {},
      };
      try {
        const mockEl = createMockElement();
        const interactingHistory: boolean[] = [];
        const controller = new GestureKinematicsController(
          {
            onViewportChange: () => {
              interactingHistory.push(controller.isInteracting());
            },
          },
          { zoomEasing: true, zoomEaseRate: 18.5, autoScaleEasing: false },
        );
        controller.setDimensions(800, 500, 1, 60, 26);
        controller.setRange({ from: 0, to: 100 }, true);
        controller.attach(mockEl);
        interactingHistory.length = 0;

        expect(controller.isInteracting()).toBe(false);
        mockEl.emit("wheel", {
          preventDefault: () => {},
          clientX: 400,
          clientY: 250,
          deltaX: 0,
          deltaY: -200,
          deltaMode: 0,
          ctrlKey: false,
        });
        expect(controller.isInteracting()).toBe(true);

        // Step mid-zoom: should still be interacting (fastPass active)
        nowMs += 16;
        controller.step(nowMs);
        expect(controller.isInteracting()).toBe(true);
        expect(interactingHistory[0]).toBe(true);

        // Step until zoom settles: final settle callback sees isInteracting() === false
        for (let i = 0; i < 60 && controller.isInteracting(); i++) {
          nowMs += 30;
          controller.step(nowMs);
        }
        expect(controller.isInteracting()).toBe(false);
        expect(interactingHistory[interactingHistory.length - 1]).toBe(false);

        controller.detach();
      } finally {
        (globalThis as unknown as { window: unknown }).window = origWindow;
        performance.now = origPerfNow;
        raf.cleanup();
      }
    });

    it("shiftRange shifts logicalRange and targetLogicalRange while preserving active zoom anchor", () => {
      const raf = setupMockRaf();
      const origWindow = (globalThis as unknown as { window: unknown }).window;
      (globalThis as unknown as { window: unknown }).window = {
        addEventListener: () => {},
        removeEventListener: () => {},
      };
      try {
        const mockEl = createMockElement();
        const controller = new GestureKinematicsController(
          { onViewportChange: () => {} },
          { zoomEasing: true, zoomEaseRate: 18.5, autoScaleEasing: false },
        );
        controller.setDimensions(800, 500, 1, 60, 26);
        controller.setRange({ from: 10, to: 110 }, true);
        controller.attach(mockEl);

        // Start a wheel zoom anchored at 50% (logical 60)
        mockEl.emit("wheel", {
          preventDefault: () => {},
          clientX: 370,
          clientY: 250,
          deltaX: 0,
          deltaY: -180,
          deltaMode: 0,
          ctrlKey: false,
        });
        controller.step(1016);
        const beforeShift = controller.getLogicalRange();

        // Prepend 50 older bars via shiftRange(50)
        controller.shiftRange(50);
        const afterShift = controller.getLogicalRange();
        expect(afterShift.from).toBeCloseTo(beforeShift.from + 50, 6);
        expect(afterShift.to).toBeCloseTo(beforeShift.to + 50, 6);

        // Finish zoom easing: anchor must remain shifted +50 rather than snapping back to old indices
        for (let i = 0; i < 60 && controller.isInteracting(); i++) {
          controller.step(1040 + i * 30);
        }
        const settled = controller.getLogicalRange();
        expect(settled.from).toBeGreaterThan(60);
        expect(settled.to).toBeGreaterThan(110);

        controller.detach();
      } finally {
        (globalThis as unknown as { window: unknown }).window = origWindow;
        raf.cleanup();
      }
    });
  });

  it("normalizes wheel deltaMode (pixel, line, page) consistently", () => {
    expect(normalizeWheelDeltaPx(100, 0)).toBe(100);
    expect(normalizeWheelDeltaPx(3, 1)).toBe(48);
    expect(normalizeWheelDeltaPx(1, 2)).toBe(400);
  });

  it("keeps cursor anchor logical bar pinned (< 0.01 bar drift) on every frame during rapid eased wheel zoom", () => {
    const events: Record<string, (e: any) => void> = {};
    const controller = new GestureKinematicsController(
      { onViewportChange: () => {} },
      { zoomEasing: true, zoomEaseRate: 18.5, autoScaleEasing: false },
    );
    const el = {
      addEventListener: (type: string, fn: any) => {
        events[type] = fn;
      },
      removeEventListener: () => {},
      getBoundingClientRect: () => ({ left: 0, top: 0, width: 800, height: 500 }),
    } as unknown as HTMLElement;

    controller.setDimensions(800, 500, 1, 60, 26); // plotWidth = 740
    controller.setRange({ from: 0, to: 100 }, true);
    controller.attach(el);
    controller.stopLoop();

    // Anchor at 30% of plotWidth -> logical bar 30.0
    const mouseX = 0.3 * 740;
    const expectedAnchor = 30.0;

    let now = 1000;
    for (let notch = 0; notch < 3; notch++) {
      events.wheel?.({
        preventDefault: () => {},
        clientX: mouseX,
        clientY: 200,
        deltaX: 0,
        deltaY: -120,
        deltaMode: 0,
        ctrlKey: false,
      });
      for (let f = 0; f < 4; f++) {
        now += 8.33;
        controller.step(now);
        const r = controller.getLogicalRange();
        const currentAtCursor = r.from + 0.3 * (r.to - r.from);
        expect(Math.abs(currentAtCursor - expectedAnchor)).toBeLessThan(0.01);
      }
    }
    controller.detach();
  });

  it("produces consistent fling glide across 60Hz, 120Hz, and 240Hz pointer streams and resists sub-1.5ms spikes", () => {
    const measureFlingDistance = (intervalMs: number, injectMicroSpike = false) => {
      const events: Record<string, (e: any) => void> = {};
      const winEvents: Record<string, (e: any) => void> = {};
      const origWindow = globalThis.window;
      const origPerfNow = performance.now;
      let nowMs = 1000;
      performance.now = () => nowMs;
      (globalThis as unknown as { window: Record<string, unknown> }).window = {
        addEventListener: (type: string, fn: any) => {
          winEvents[type] = fn;
        },
        removeEventListener: () => {},
      };

      const controller = new GestureKinematicsController({
        onViewportChange: (vp) => {
          latestFrom = vp.logicalRange.from;
        },
      });
      let latestFrom = 0;
      try {
        const el = {
          addEventListener: (type: string, fn: any) => {
            events[type] = fn;
          },
          removeEventListener: () => {},
          getBoundingClientRect: () => ({ left: 0, top: 0, width: 800, height: 500 }),
        } as unknown as HTMLElement;

        const candles = new Float32Array(200 * 8);
        for (let i = 0; i < 200; i++) {
          candles[i * 8 + 0] = i;
          candles[i * 8 + 2] = 100;
          candles[i * 8 + 3] = 105;
          candles[i * 8 + 4] = 95;
          candles[i * 8 + 5] = 101;
        }
        controller.setDimensions(800, 500, 1);
        controller.setCandleData(candles, 200, 8);
        controller.setRange({ from: 50, to: 150 }, true);
        controller.attach(el);
        controller.stopLoop();

        let clientX = 400;
        events.pointerdown?.({ button: 0, pointerId: 1, pointerType: "mouse", clientX, clientY: 200 });
        const steps = Math.round(96 / intervalMs);
        for (let i = 0; i < steps; i++) {
          nowMs += intervalMs;
          clientX += 0.6 * intervalMs;
          winEvents.pointermove?.({ pointerId: 1, pointerType: "mouse", clientX, clientY: 200 });
          controller.step(nowMs);
        }
        if (injectMicroSpike) {
          nowMs += 0.2;
          clientX += 4;
          winEvents.pointermove?.({ pointerId: 1, pointerType: "mouse", clientX, clientY: 200 });
        }
        const beforeRelease = latestFrom;
        winEvents.pointerup?.({ pointerId: 1, pointerType: "mouse", clientX, clientY: 200 });

        for (let i = 0; i < 48; i++) {
          nowMs += 8.33;
          controller.step(nowMs);
        }

        controller.detach();
        return Math.abs(latestFrom - beforeRelease);
      } finally {
        controller.detach();
        (globalThis as unknown as { window: unknown }).window = origWindow;
        performance.now = origPerfNow;
      }
    };

    const dist60 = measureFlingDistance(16.67);
    const dist120 = measureFlingDistance(8.33);
    const dist240 = measureFlingDistance(4.17);
    const distSpiked = measureFlingDistance(8.33, true);

    expect(dist60).toBeGreaterThan(4);
    expect(Math.abs(dist120 - dist60) / dist60).toBeLessThan(0.15);
    expect(Math.abs(dist240 - dist120) / dist120).toBeLessThan(0.15);
    expect(distSpiked).toBeLessThan(dist120 * 1.45);
  });

  it("smoothly auto-pans viewport when setEdgePanVelocity is active and sleeps once cleared", () => {
    const controller = new GestureKinematicsController({ onViewportChange: () => {} });
    controller.setDimensions(800, 500, 1, 60, 26);
    controller.setRange({ from: 20, to: 120 }, true);
    controller.step(1000);

    controller.setEdgePanVelocity(370);
    controller.step(1050);
    expect(controller.getLogicalRange().from).toBeGreaterThan(22);
    expect(controller.getLogicalRange().from).toBeLessThan(23.5);

    controller.setEdgePanVelocity(0);
    const settledFrom = controller.getLogicalRange().from;
    controller.step(1100);
    expect(controller.getLogicalRange().from).toBe(settledFrom);
  });

  describe("Zoom & resize stability", () => {
    function makeTrendCandles(count: number): Float32Array {
      const data = new Float32Array(count * 8);
      for (let i = 0; i < count; i++) {
        // First half low ~3635, second half high ~3805 so bottom candles would clip if range lags
        const base = i < count / 2 ? 3650 + (i % 7) : 3790 + (i % 5);
        data[i * 8 + 0] = i;
        data[i * 8 + 1] = 1700000000 + i * 3600;
        data[i * 8 + 2] = base;
        data[i * 8 + 3] = base + 15;
        data[i * 8 + 4] = base - 15;
        data[i * 8 + 5] = base + 5;
        data[i * 8 + 6] = 100;
        data[i * 8 + 7] = 1;
      }
      return data;
    }

    it("keeps visible candles unclipped on mobile vertical fullscreen open/close shrink", () => {
      const controller = new GestureKinematicsController(
        { onViewportChange: () => {} },
        { autoScaleEasing: true, zoomEasing: true },
      );
      const candles = makeTrendCandles(80);
      controller.setCandleData(candles, 80, 8);
      controller.setDimensions(390, 520, 2, 60, 26);
      controller.setRange({ from: 0, to: 80 }, true);
      controller.step(1000);

      // Expand to mobile full-viewport height
      controller.setDimensions(390, 820, 2, 60, 26, 0, {
        silent: true,
        preserveBarSpacing: true,
      });
      if (!controller.isManualScaled()) {
        controller.syncPriceRangeForHeight(controller.getViewportState(2).targetPriceRange, false);
      }

      // Shrink back to inline height (width unchanged): must immediately refit full candle range (3635..3809)
      controller.setDimensions(390, 520, 2, 60, 26, 0, {
        silent: true,
        preserveBarSpacing: true,
      });
      if (!controller.isManualScaled()) {
        controller.syncPriceRangeForHeight(controller.getViewportState(2).targetPriceRange, false);
      }

      const vp = controller.getViewportState(2);
      expect(vp.logicalRange.to - vp.logicalRange.from).toBeCloseTo(80, 6);
      expect(vp.priceRange.min).toBeLessThanOrEqual(3635);
      expect(vp.priceRange.max).toBeGreaterThanOrEqual(3809);
      expect(Number.isFinite(vp.priceRange.min)).toBe(true);
      expect(Number.isFinite(vp.priceRange.max)).toBe(true);
    });

    it("preserves right-anchored bar spacing across desktop 2D fullscreen round-trips without drift", () => {
      const controller = new GestureKinematicsController({ onViewportChange: () => {} });
      const candles = makeTrendCandles(120);
      controller.setCandleData(candles, 120, 8);
      controller.setDimensions(960, 480, 1, 60, 26); // plotWidth = 900
      controller.setRange({ from: 30, to: 120 }, true); // span = 90 -> 10 px/bar
      controller.step(1000);

      const initialPxPerBar = 900 / (controller.getLogicalRange().to - controller.getLogicalRange().from);

      for (let i = 0; i < 4; i++) {
        // Enter fullscreen (1440x860 -> plotWidth = 1380)
        controller.setDimensions(1440, 860, 1, 60, 26, 0, {
          silent: true,
          preserveBarSpacing: true,
        });
        const fullRange = controller.getLogicalRange();
        expect(fullRange.to).toBeCloseTo(120, 6);
        expect(1380 / (fullRange.to - fullRange.from)).toBeCloseTo(initialPxPerBar, 4);

        // Exit fullscreen (960x480 -> plotWidth = 900)
        controller.setDimensions(960, 480, 1, 60, 26, 0, {
          silent: true,
          preserveBarSpacing: true,
        });
        const inlineRange = controller.getLogicalRange();
        expect(inlineRange.to).toBeCloseTo(120, 6);
        expect(900 / (inlineRange.to - inlineRange.from)).toBeCloseTo(initialPxPerBar, 4);
      }
    });

    it("maintains finite state and zero drift across rapid dock collapse/expand height oscillations", () => {
      const controller = new GestureKinematicsController(
        { onViewportChange: () => {} },
        { autoScaleEasing: true },
      );
      const candles = makeTrendCandles(100);
      controller.setCandleData(candles, 100, 8);
      controller.setDimensions(1200, 560, 1, 60, 26);
      controller.setRange({ from: 20, to: 100 }, true);
      controller.step(1000);

      const baselinePrice = { ...controller.getPriceRange() };

      for (let i = 0; i < 6; i++) {
        controller.setDimensions(1200, 740, 1, 60, 26, 0, {
          silent: true,
          preserveBarSpacing: true,
        });
        controller.syncPriceRangeForHeight(controller.getViewportState(1).targetPriceRange, false);

        controller.setDimensions(1200, 560, 1, 60, 26, 0, {
          silent: true,
          preserveBarSpacing: true,
        });
        controller.syncPriceRangeForHeight(controller.getViewportState(1).targetPriceRange, false);
      }

      const finalRange = controller.getLogicalRange();
      const finalPrice = controller.getPriceRange();
      expect(finalRange.from).toBeCloseTo(20, 6);
      expect(finalRange.to).toBeCloseTo(100, 6);
      expect(finalPrice.min).toBeCloseTo(baselinePrice.min, 5);
      expect(finalPrice.max).toBeCloseTo(baselinePrice.max, 5);
    });

    it("preserves manual Y-scale when chart resizes and settles cleanly after mid-zoom resize", () => {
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

      const listeners = new Map<string, Array<EventListenerOrEventListenerObject>>();
      const mockEl = {
        addEventListener: (name: string, fn: EventListenerOrEventListenerObject) => {
          const list = listeners.get(name) ?? [];
          list.push(fn);
          listeners.set(name, list);
        },
        removeEventListener: () => {
          listeners.clear();
        },
        getBoundingClientRect: () => ({ left: 0, top: 0, width: 800, height: 500 }),
        emit: (name: string, event: Record<string, unknown>) => {
          for (const fn of listeners.get(name) ?? []) {
            if (typeof fn === "function") fn(event as unknown as Event);
            else fn.handleEvent(event as unknown as Event);
          }
        },
      } as unknown as HTMLElement & { emit: (name: string, event: Record<string, unknown>) => void };

      const controller = new GestureKinematicsController(
        { onViewportChange: () => {} },
        { zoomEasing: true, zoomEaseRate: 18.5, autoScaleEasing: true },
      );

      try {
        const candles = makeTrendCandles(100);
        controller.setCandleData(candles, 100, 8);
        controller.setDimensions(800, 500, 1, 60, 26); // plotWidth = 740
        controller.setRange({ from: 20, to: 100 }, true);
        controller.attach(mockEl);
        controller.stopLoop();

        const autoSpan = controller.getPriceRange().max - controller.getPriceRange().min;

        // Drag price scale manually (x = 760 >= plotWidth 740)
        mockEl.emit("pointerdown", {
          pointerId: 1,
          button: 0,
          pointerType: "mouse",
          clientX: 760,
          clientY: 200,
        });
        emitWin("pointermove", { pointerId: 1, pointerType: "mouse", clientX: 760, clientY: 310 });
        emitWin("pointerup", { pointerId: 1, pointerType: "mouse", clientX: 760, clientY: 310 });
        expect(controller.isManualScaled()).toBe(true);

        // Vertical + horizontal resize must preserve manual scale
        controller.setDimensions(1100, 680, 1, 60, 26, 0, {
          silent: true,
          preserveBarSpacing: true,
        });
        expect(controller.isManualScaled()).toBe(true);
        const manualSpan = controller.getPriceRange().max - controller.getPriceRange().min;
        expect(manualSpan).toBeGreaterThan(autoSpan * 1.3);

        // Reset restores auto scale
        controller.resetPriceScale();
        expect(controller.isManualScaled()).toBe(false);

        // Mid-zoom resize keeps zoom converging smoothly without NaN or stuck loop
        mockEl.emit("wheel", {
          preventDefault: () => {},
          clientX: 370,
          clientY: 250,
          deltaX: 0,
          deltaY: -180,
          deltaMode: 0,
          ctrlKey: false,
        });
        controller.step(1016);
        controller.setDimensions(900, 540, 1, 60, 26, 0, {
          silent: true,
          preserveBarSpacing: true,
        });
        for (let i = 0; i < 60 && controller.isInteracting(); i++) {
          controller.step(1040 + i * 24);
        }
        const finalRange = controller.getLogicalRange();
        expect(Number.isFinite(finalRange.from)).toBe(true);
        expect(Number.isFinite(finalRange.to)).toBe(true);
        expect(finalRange.to - finalRange.from).toBeGreaterThanOrEqual(6);
      } finally {
        controller.detach();
        (globalThis as unknown as { window: unknown }).window = origWindow;
      }
    });

    it("preserves exact priceRange and round-trips logicalRange when preservePriceRange is set on horizontal resize", () => {
      const controller = new GestureKinematicsController(
        { onViewportChange: () => {} },
        { autoScaleEasing: true },
      );

      // 40 candles: older 20 have wide spike [50..300], recent 20 stay tightly in [145..155]
      const count = 40;
      const data = new Float32Array(count * 8);
      for (let i = 0; i < count; i++) {
        const base = i * 8;
        const isOldSpike = i < 20;
        data[base] = i;
        data[base + 1] = 1000 + i * 60;
        data[base + 2] = isOldSpike ? 100 : 148;
        data[base + 3] = isOldSpike ? 300 : 155;
        data[base + 4] = isOldSpike ? 50 : 145;
        data[base + 5] = isOldSpike ? 200 : 152;
        data[base + 6] = 1;
        data[base + 7] = 1;
      }

      controller.setDimensions(940, 500, 1, 65, 26, 0);
      controller.setCandleData(data, count, 8);
      controller.setRange({ from: 25, to: 45 }, true);
      for (let i = 0; i < 60; i++) {
        controller.step(1000 + i * 32);
      }

      const beforePrice = controller.getPriceRange();
      const beforeTargetPrice = controller.getViewportState(1).targetPriceRange;
      const beforeLogical = controller.getLogicalRange();

      // Simulate closing Trading Cockpit (+304px wider, exposing old spike bars on the left)
      controller.setDimensions(1244, 500, 1, 65, 26, 0, {
        silent: true,
        preserveBarSpacing: true,
        preservePriceRange: true,
      });

      const afterClosePrice = controller.getPriceRange();
      expect(afterClosePrice.min).toBe(beforePrice.min);
      expect(afterClosePrice.max).toBe(beforePrice.max);
      expect(controller.getViewportState(1).targetPriceRange.min).toBe(beforeTargetPrice.min);
      expect(controller.getViewportState(1).targetPriceRange.max).toBe(beforeTargetPrice.max);

      // Simulate reopening Trading Cockpit (-304px narrower) -> exact round-trip
      controller.setDimensions(940, 500, 1, 65, 26, 0, {
        silent: true,
        preserveBarSpacing: true,
        preservePriceRange: true,
      });

      const afterReopenPrice = controller.getPriceRange();
      const afterReopenLogical = controller.getLogicalRange();
      expect(afterReopenPrice.min).toBe(beforePrice.min);
      expect(afterReopenPrice.max).toBe(beforePrice.max);
      expect(afterReopenLogical.from).toBeCloseTo(beforeLogical.from, 6);
      expect(afterReopenLogical.to).toBeCloseTo(beforeLogical.to, 6);
    });

    it("matches uncached calculateVisiblePriceRange via 64-bar block cache and tracks live last-bar updates", () => {
      const count = 1500;
      const data = new Float32Array(count * 8);
      for (let i = 0; i < count; i++) {
        const base = i * 8;
        const mid = 2000 + Math.sin(i * 0.04) * 50;
        data[base] = i;
        data[base + 1] = 1700000000 + i * 60;
        data[base + 2] = mid;
        data[base + 3] = mid + 12 + (i % 7);
        data[base + 4] = mid - 11 - (i % 5);
        data[base + 5] = mid + 2;
        data[base + 6] = 100;
        data[base + 7] = 1;
      }

      const controller = new GestureKinematicsController(
        { onViewportChange: () => {} },
        { autoScaleEasing: false },
      );
      controller.setDimensions(1200, 600, 1, 66, 22);
      controller.setCandleData(data, count, 8);

      // Test ranges across partial head, full 64-bar blocks, and partial tail
      for (const [from, to] of [
        [10.2, 420.8],
        [64, 128],
        [63, 129],
        [1000.5, 1499.9],
        [0, 1499],
      ] as const) {
        controller.setRange({ from, to }, true);
        const pr = controller.getPriceRange();
        let expectedLow = Infinity;
        let expectedHigh = -Infinity;
        for (let i = Math.max(0, Math.floor(from)); i <= Math.min(count - 1, Math.ceil(to)); i++) {
          expectedHigh = Math.max(expectedHigh, data[i * 8 + 3]!);
          expectedLow = Math.min(expectedLow, data[i * 8 + 4]!);
        }
        const diff = expectedHigh - expectedLow;
        expect(pr.min).toBeCloseTo(expectedLow - diff * 0.1, 4);
        expect(pr.max).toBeCloseTo(expectedHigh + diff * 0.1, 4);
      }

      // Mutate last candle in-place (same buffer & count) and verify tail block refreshes
      data[(count - 1) * 8 + 3] = 2500;
      controller.setCandleData(data, count, 8);
      controller.setRange({ from: count - 80, to: count - 1 }, true);
      expect(controller.getPriceRange().max).toBeGreaterThan(2500);
    });

    it("short-circuits clamped wheel zoom at min/max span and reports isZoomingActive() cleanly during 240Hz easing", () => {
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
        for (const [, cb] of pending) cb(time);
      };

      const listeners = new Map<string, Array<EventListenerOrEventListenerObject>>();
      const mockEl = {
        addEventListener: (name: string, fn: EventListenerOrEventListenerObject) => {
          const list = listeners.get(name) ?? [];
          list.push(fn);
          listeners.set(name, list);
        },
        removeEventListener: () => {
          listeners.clear();
        },
        getBoundingClientRect: () => ({ left: 0, top: 0, width: 1200, height: 600 }),
        emit: (name: string, event: Record<string, unknown>) => {
          for (const fn of listeners.get(name) ?? []) {
            if (typeof fn === "function") fn(event as unknown as Event);
            else fn.handleEvent(event as unknown as Event);
          }
        },
      } as unknown as HTMLElement & { emit: (name: string, event: Record<string, unknown>) => void };

      try {
        let viewportCount = 0;
        const controller = new GestureKinematicsController(
          {
            onViewportChange: () => {
              viewportCount++;
            },
          },
          { zoomEasing: true, zoomEaseRate: 18.5, autoScaleEasing: false },
        );
        controller.setDimensions(1200, 600, 1, 66, 22);
        controller.setRange({ from: 100, to: 106 }, true); // already at min span = 6
        controller.attach(mockEl);
        viewportCount = 0;

        // Scrolling in further while already at min span should be a no-op
        mockEl.emit("wheel", {
          preventDefault: () => {},
          clientX: 600,
          deltaX: 0,
          deltaY: -120,
          deltaMode: 0,
          ctrlKey: false,
        });
        expect(controller.isZoomingActive()).toBe(false);
        expect(controller.isLoopActive()).toBe(false);
        expect(viewportCount).toBe(0);

        // Zoom out and step at 240Hz (dt = 4.16ms): isZoomingActive stays true while easing, then false on settle
        mockEl.emit("wheel", {
          preventDefault: () => {},
          clientX: 600,
          deltaX: 0,
          deltaY: 200,
          deltaMode: 0,
          ctrlKey: false,
        });
        expect(controller.isZoomingActive()).toBe(true);
        let t = 1000;
        for (let i = 0; i < 200 && controller.isLoopActive(); i++) {
          t += 4.16;
          flushFrame(t);
        }
        expect(controller.isZoomingActive()).toBe(false);
        expect(controller.getLogicalRange().to - controller.getLogicalRange().from).toBeGreaterThan(8);
        controller.detach();
      } finally {
        callbacks.clear();
        globalThis.requestAnimationFrame = origRaf;
        globalThis.cancelAnimationFrame = origCaf;
      }
    });
    it("reserves pixel headroom above visible candle highs when topInsetPx is configured", () => {
      const controller = new GestureKinematicsController(
        { onViewportChange: () => {} },
        { autoScaleEasing: false },
      );
      controller.setDimensions(1000, 400, 1, 65, 26); // plotHeight = 374px
      controller.setPriceScaleConfig({ topInsetPx: 44, scaleMargins: { top: 0.1, bottom: 0.1 } });

      const count = 40;
      const data = new Float32Array(count * 8);
      for (let i = 0; i < count; i++) {
        data[i * 8] = 1700000000 + i * 3600;
        data[i * 8 + 1] = 100;
        data[i * 8 + 2] = 105;
        data[i * 8 + 3] = 120; // maxHigh = 120
        data[i * 8 + 4] = 80;  // minLow = 80
        data[i * 8 + 5] = 1000;
      }
      controller.setCandleData(data, count, 8);
      controller.setRange({ from: 0, to: count - 1 }, true);

      const { min, max } = controller.getPriceRange();
      const plotHeight = controller.getPlotHeight();
      const topWickY = ((max - 120) / (max - min)) * plotHeight;
      // Top clearance = topInsetPx (44) + 28px = 72px
      expect(topWickY).toBeGreaterThanOrEqual(71.5);
    });
  });
});
