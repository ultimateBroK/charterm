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

    function createMockElement(): HTMLElement {
      const listeners = new Map<string, EventListenerOrEventListenerObject>();
      return {
        addEventListener: (name: string, fn: EventListenerOrEventListenerObject) => {
          listeners.set(name, fn);
        },
        removeEventListener: (name: string) => {
          listeners.delete(name);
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
      } as unknown as HTMLElement;
    }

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
  });
});
