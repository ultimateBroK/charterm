import { afterAll, beforeAll, describe, expect, it, mock } from "bun:test";
import { CandleAnimator } from "../src/candle-animator";
import { CandleDataBuffer } from "../src/data-buffer";
import { AuroraGLPipeline } from "../src/gl-pipeline";
import { GestureKinematicsController } from "../src/kinematics";
import { RollingTextController } from "../src/rolling-dom";

interface MockNode {
  tagName: string;
  className: string;
  textContent: string | null;
  style: Record<string, string>;
  attrs: Record<string, string>;
  children: MockNode[];
  classList: { add: (...cls: string[]) => void };
  setAttribute: (k: string, v: string) => void;
  appendChild: (child: MockNode) => MockNode;
  replaceChildren: (...nodes: MockNode[]) => void;
}

function createMockNode(tagName: string): MockNode {
  const node: MockNode = {
    tagName,
    className: "",
    textContent: null,
    style: {},
    attrs: {},
    children: [],
    classList: {
      add(...cls: string[]) {
        const cur = new Set(node.className ? node.className.split(/\s+/) : []);
        for (const c of cls) cur.add(c);
        node.className = Array.from(cur).join(" ");
      },
    },
    setAttribute(k, v) {
      node.attrs[k] = v;
    },
    appendChild(child) {
      if (child.tagName === "#fragment") {
        node.children.push(...child.children);
        child.children = [];
      } else {
        node.children.push(child);
      }
      return child;
    },
    replaceChildren(...nodes) {
      node.children = [];
      for (const n of nodes) node.appendChild(n);
    },
  };
  return node;
}

describe("GPU-Pressure Regression Suite", () => {
  let prevDoc: unknown;

  beforeAll(() => {
    prevDoc = (globalThis as Record<string, unknown>).document;
    (globalThis as Record<string, unknown>).document = {
      createElement: (tag: string) => createMockNode(tag),
      createDocumentFragment: () => createMockNode("#fragment"),
    };
  });

  afterAll(() => {
    if (prevDoc === undefined) {
      delete (globalThis as Record<string, unknown>).document;
    } else {
      (globalThis as Record<string, unknown>).document = prevDoc;
    }
  });

  it("requests WebGL2 with powerPreference: low-power to avoid discrete GPU wakeups", () => {
    let contextOptions: WebGLContextAttributes | null = null;
    const mockGl = {
      VERTEX_SHADER: 35633,
      FRAGMENT_SHADER: 35632,
      ARRAY_BUFFER: 34962,
      STATIC_DRAW: 35044,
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
      detachShader: () => {},
      deleteProgram: () => {},
      getUniformLocation: () => ({}),
      createVertexArray: () => ({}),
      bindVertexArray: () => {},
      createBuffer: () => ({}),
      bindBuffer: () => {},
      bufferData: () => {},
      enableVertexAttribArray: () => {},
      vertexAttribPointer: () => {},
      vertexAttribDivisor: () => {},
      disable: () => {},
      enable: () => {},
      blendFunc: () => {},
    };
    const canvas = {
      width: 800,
      height: 600,
      getContext: mock((_type: string, opts?: WebGLContextAttributes) => {
        contextOptions = opts ?? null;
        return mockGl;
      }),
      addEventListener: () => {},
      removeEventListener: () => {},
    } as unknown as HTMLCanvasElement;

    const pipeline = new AuroraGLPipeline();
    expect(pipeline.init(canvas)).toBe(true);
    expect(contextOptions?.powerPreference).toBe("low-power");
  });

  it("limits RollingTextController visible/transitioning digit cells at rest and during rolls", async () => {
    const root = document.createElement("span") as unknown as HTMLElement;
    const ctrl = new RollingTextController(root, 60);

    ctrl.setValue("12", "number");
    const mockRoot = root as unknown as MockNode;
    // sr-only + 2 digit columns
    expect(mockRoot.children.length).toBe(3);

    const countVisibleCells = (colNode: MockNode) => {
      const win = colNode.children[1]!;
      return win.children.filter((c) => c.style.visibility === "visible").length;
    };
    const countTransitioningCells = (colNode: MockNode) => {
      const win = colNode.children[1]!;
      return win.children.filter((c) => c.style.transitionDuration !== "0ms").length;
    };

    // At rest: strictly 1 visible cell per digit column (prevents 10x compositor layer promotion)
    expect(countVisibleCells(mockRoot.children[1]!)).toBe(1);
    expect(countVisibleCells(mockRoot.children[2]!)).toBe(1);

    // Roll from "12" -> "15": col 1 unchanged (1 visible), col 2 rolls 2 -> 5 (4 cells in travel)
    ctrl.setValue("15", "number");
    expect(countVisibleCells(mockRoot.children[1]!)).toBe(1);
    expect(countVisibleCells(mockRoot.children[2]!)).toBe(4);
    expect(countTransitioningCells(mockRoot.children[2]!)).toBe(4);

    // After duration + cleanup slack, settles back to 1 visible cell
    await Bun.sleep(120);
    expect(countVisibleCells(mockRoot.children[2]!)).toBe(1);

    ctrl.clear();
  });

  it("paces passive live-tick animations (~30 FPS) while preserving 120Hz for user fling/zoom/drag", () => {
    const animator = new CandleAnimator({ easeRate: 12.0, pulseDecayRate: 2.0 });
    const buffer = new CandleDataBuffer(4);
    const bar = { time: 1000, open: 100, high: 105, low: 95, close: 100 };
    buffer.setCandles([bar]);
    animator.updateTarget(bar);

    let renderCount = 0;
    const controller = new GestureKinematicsController(
      {
        onViewportChange: () => {
          renderCount++;
        },
        onFrameStep: (now) => {
          const updated = animator.step(now);
          if (!updated) return false;
          buffer.updateLastCandle(animator.getCurrent());
          return true;
        },
      },
      {
        panMomentum: true,
        panFriction: 6.0,
        panMinFlingVelocity: 20.0,
        autoScaleEasing: false,
        idleAnimFrameIntervalMs: 32,
      },
    );

    controller.setCandleData(buffer.data, buffer.count, 8);
    controller.setDimensions(1200, 600, 2, 65, 26);
    controller.setRange({ from: 0, to: 10 }, true);
    renderCount = 0;

    // 1. Passive live-tick over 200ms at 120Hz (24 steps x 8.33ms): throttled to ~6-8 renders
    animator.updateTarget({ time: 1000, open: 100, high: 112, low: 95, close: 112 });
    let now = 1000;
    for (let i = 0; i < 24; i++) {
      now += 8.33;
      controller.step(now);
    }
    expect(renderCount).toBeGreaterThanOrEqual(5);
    expect(renderCount).toBeLessThanOrEqual(9);

    // 2. Active user fling at 120Hz (12 steps x 8.33ms): renders every single frame (12/12)
    renderCount = 0;
    (controller as unknown as { isFlinging: boolean; velocityX: number }).isFlinging = true;
    (controller as unknown as { isFlinging: boolean; velocityX: number }).velocityX = 1200;
    for (let i = 0; i < 12; i++) {
      now += 8.33;
      controller.step(now);
    }
    expect(renderCount).toBe(12);
  });
});
