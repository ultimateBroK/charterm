import { describe, expect, it, mock } from "bun:test";
import { AuroraGLPipeline, parseColorToVec4 } from "../src/gl-pipeline";
import { CANDLE_FRAGMENT_SHADER, CANDLE_VERTEX_SHADER } from "../src/shaders";

describe("parseColorToVec4", () => {
  it("parses 6-digit hex color", () => {
    const [r, g, b, a] = parseColorToVec4("#22c55e");
    expect(r).toBeCloseTo(0.1333, 3);
    expect(g).toBeCloseTo(0.7725, 3);
    expect(b).toBeCloseTo(0.3686, 3);
    expect(a).toBe(1.0);
  });

  it("parses 3-digit hex color", () => {
    const [r, g, b, a] = parseColorToVec4("#fff");
    expect(r).toBe(1.0);
    expect(g).toBe(1.0);
    expect(b).toBe(1.0);
    expect(a).toBe(1.0);
  });

  it("parses rgba string", () => {
    const [r, g, b, a] = parseColorToVec4("rgba(239, 68, 68, 0.75)");
    expect(r).toBeCloseTo(0.9372, 3);
    expect(g).toBeCloseTo(0.2666, 3);
    expect(b).toBeCloseTo(0.2666, 3);
    expect(a).toBeCloseTo(0.75, 2);
  });
});

describe("AuroraGLPipeline lifecycle and leak prevention", () => {
  function createMockCanvas() {
    const detachedShaders: Array<{ p: unknown; s: unknown }> = [];
    const deletedShaders: unknown[] = [];
    const deletedBuffers: unknown[] = [];
    const deletedVertexArrays: unknown[] = [];
    const deletedPrograms: unknown[] = [];
    let loseContextCalled = false;
    let contextOptionsPassed: WebGLContextAttributes | null = null;
    const listeners = new Map<string, (event: Event) => void>();

    const mockLoseExt = {
      loseContext: mock(() => {
        loseContextCalled = true;
      }),
    };

    const mockGl = {
      VERTEX_SHADER: 35633,
      FRAGMENT_SHADER: 35632,
      ARRAY_BUFFER: 34962,
      STATIC_DRAW: 35044,
      DYNAMIC_DRAW: 35048,
      FLOAT: 5126,
      TRIANGLES: 4,
      CULL_FACE: 2884,
      DEPTH_TEST: 2929,
      BLEND: 3042,
      SRC_ALPHA: 770,
      ONE_MINUS_SRC_ALPHA: 771,
      LINK_STATUS: 35714,
      COMPILE_STATUS: 35713,
      createShader: mock((type: number) => ({ id: `shader_${type}` })),
      shaderSource: mock(() => {}),
      compileShader: mock(() => {}),
      getShaderParameter: mock(() => true),
      getShaderInfoLog: mock(() => ""),
      deleteShader: mock((s: unknown) => {
        deletedShaders.push(s);
      }),
      createProgram: mock(() => ({ id: "program_1" })),
      attachShader: mock(() => {}),
      linkProgram: mock(() => {}),
      getProgramParameter: mock(() => true),
      getProgramInfoLog: mock(() => ""),
      detachShader: mock((p: unknown, s: unknown) => {
        detachedShaders.push({ p, s });
      }),
      deleteProgram: mock((p: unknown) => {
        deletedPrograms.push(p);
      }),
      getUniformLocation: mock((_p: unknown, name: string) => ({ name })),
      createVertexArray: mock(() => ({ id: "vao_1" })),
      bindVertexArray: mock(() => {}),
      createBuffer: mock(() => ({ id: `buf_${Math.random()}` })),
      bindBuffer: mock(() => {}),
      bufferData: mock(() => {}),
      bufferSubData: mock(() => {}),
      enableVertexAttribArray: mock(() => {}),
      vertexAttribPointer: mock(() => {}),
      vertexAttribDivisor: mock(() => {}),
      disable: mock(() => {}),
      enable: mock(() => {}),
      blendFunc: mock(() => {}),
      deleteBuffer: mock((b: unknown) => {
        deletedBuffers.push(b);
      }),
      deleteVertexArray: mock((v: unknown) => {
        deletedVertexArrays.push(v);
      }),
      getExtension: mock((name: string) => {
        if (name === "WEBGL_lose_context") return mockLoseExt;
        return null;
      }),
    };

    const canvas = {
      width: 800,
      height: 600,
      getContext: mock((type: string, options?: WebGLContextAttributes) => {
        if (type === "webgl2") {
          contextOptionsPassed = options ?? null;
          return mockGl as unknown as WebGL2RenderingContext;
        }
        return null;
      }),
      addEventListener: mock((evt: string, fn: (event: Event) => void) => {
        listeners.set(evt, fn);
      }),
      removeEventListener: mock((evt: string) => {
        listeners.delete(evt);
      }),
    } as unknown as HTMLCanvasElement;

    return {
      canvas,
      mockGl,
      mockLoseExt,
      detachedShaders,
      deletedShaders,
      deletedBuffers,
      deletedVertexArrays,
      deletedPrograms,
      getContextOptions: () => contextOptionsPassed,
      isLoseContextCalled: () => loseContextCalled,
      getListenersCount: () => listeners.size,
    };
  }

  it("initializes WebGL2 with powerPreference: low-power", () => {
    const fixture = createMockCanvas();
    const pipeline = new AuroraGLPipeline();
    const ok = pipeline.init(fixture.canvas);

    expect(ok).toBe(true);
    const opts = fixture.getContextOptions();
    expect(opts.powerPreference).toBe("low-power");
    expect(opts.alpha).toBe(true);
    expect(opts.antialias).toBe(false);
  });

  it("detaches and deletes vertex and fragment shaders after linking program", () => {
    const fixture = createMockCanvas();
    const pipeline = new AuroraGLPipeline();
    pipeline.init(fixture.canvas);

    // Shaders must be detached and deleted to free driver memory
    expect(fixture.detachedShaders.length).toBe(2);
    expect(fixture.deletedShaders.length).toBe(2);
  });

  it("thoroughly cleans up GPU resources, triggers loseContext, and resets canvas dimensions on destroy", () => {
    const fixture = createMockCanvas();
    const pipeline = new AuroraGLPipeline();
    pipeline.init(fixture.canvas);

    expect(fixture.getListenersCount()).toBe(2);
    pipeline.destroy();

    // Buffers, VAO, and Program must be deleted
    expect(fixture.deletedBuffers.length).toBe(2); // quadBuffer and instanceBuffer
    expect(fixture.deletedVertexArrays.length).toBe(1); // vao
    expect(fixture.deletedPrograms.length).toBe(1); // program

    // WEBGL_lose_context must be triggered
    expect(fixture.isLoseContextCalled()).toBe(true);

    // Canvas backing framebuffer must be reclaimed
    expect(fixture.canvas.width).toBe(0);
    expect(fixture.canvas.height).toBe(0);

    // Context lost/restored listeners must be removed
    expect(fixture.getListenersCount()).toBe(0);
  });

  it("passes all 5 arguments to every mapPriceToY call in CANDLE_VERTEX_SHADER", () => {
    const calls = CANDLE_VERTEX_SHADER.match(/mapPriceToY\([^;]+/g) ?? [];
    // 1 definition + 4 call sites (yHigh, yLow, yOpen, yClose)
    expect(calls.length).toBe(5);
    for (const call of calls) {
      expect(call.split(",").length).toBe(5);
    }
  });

  it("snaps candle body and wick to physical pixel grid with matched parity in shaders", () => {
    expect(CANDLE_VERTEX_SHADER).toContain("uniform vec2 uViewportSize;");
    expect(CANDLE_VERTEX_SHADER).toContain("wickParity");
    expect(CANDLE_FRAGMENT_SHADER).toContain("float aa = 0.5;");
  });

  it("detects pre-lost WebGL2 context on init without throwing shader errors", () => {
    const lostGl = {
      isContextLost: () => true,
      createShader: mock(() => null),
    };
    const canvas = {
      width: 0,
      height: 0,
      getContext: mock(() => lostGl),
      addEventListener: mock(() => {}),
      removeEventListener: mock(() => {}),
    } as unknown as HTMLCanvasElement;

    const pipeline = new AuroraGLPipeline();
    const ok = pipeline.init(canvas);

    expect(ok).toBe(false);
    expect(pipeline.hasLostContext()).toBe(true);
    expect(lostGl.createShader).not.toHaveBeenCalled();
  });

  it("retains over-allocated backing buffer without shrinking during smooth resize and offsets gl.viewport from top", () => {
    const viewportMock = mock(() => {});
    const gl = {
      VERTEX_SHADER: 35633,
      FRAGMENT_SHADER: 35632,
      ARRAY_BUFFER: 34962,
      STATIC_DRAW: 35044,
      DYNAMIC_DRAW: 35048,
      FLOAT: 5126,
      TRIANGLES: 4,
      CULL_FACE: 2884,
      DEPTH_TEST: 2929,
      BLEND: 3042,
      SRC_ALPHA: 770,
      ONE_MINUS_SRC_ALPHA: 771,
      LINK_STATUS: 35714,
      COMPILE_STATUS: 35713,
      COLOR_BUFFER_BIT: 16384,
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
      getUniformLocation: (_p: unknown, name: string) => ({ name }),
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
      viewport: viewportMock,
      clearColor: () => {},
      clear: () => {},
      useProgram: () => {},
      uniform2f: () => {},
      uniform1f: () => {},
      uniform4fv: () => {},
      drawArraysInstanced: () => {},
    };
    const canvas = {
      width: 1200,
      height: 800,
      getContext: () => gl,
      addEventListener: () => {},
      removeEventListener: () => {},
    } as unknown as HTMLCanvasElement;

    const pipeline = new AuroraGLPipeline();
    expect(pipeline.init(canvas)).toBe(true);
    pipeline.uploadCandles(new Float32Array(16), 2);

    pipeline.render({
      logicalRange: { from: 0, to: 10 },
      priceRange: { min: 100, max: 200 },
      plotWidth: 500,
      plotHeight: 300,
      dpr: 2,
      candleWidth: 8,
      theme: {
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
      },
    });

    // Backing store (1200x800) must not shrink to (1000x600); viewport anchors to top-left (y = 800 - 600 = 200)
    expect(canvas.width).toBe(1200);
    expect(canvas.height).toBe(800);
    expect(viewportMock).toHaveBeenCalledWith(0, 200, 1000, 600);
  });

  it("keeps canvas CSS width and height strictly 1:1 with physical backing pixels when render() grows the backing store", () => {
    const gl = {
      VERTEX_SHADER: 1,
      FRAGMENT_SHADER: 2,
      COMPILE_STATUS: 3,
      LINK_STATUS: 4,
      ARRAY_BUFFER: 5,
      STATIC_DRAW: 6,
      DYNAMIC_DRAW: 7,
      FLOAT: 8,
      TRIANGLES: 9,
      COLOR_BUFFER_BIT: 10,
      CULL_FACE: 11,
      DEPTH_TEST: 12,
      BLEND: 13,
      SRC_ALPHA: 14,
      ONE_MINUS_SRC_ALPHA: 15,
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
      viewport: () => {},
      clearColor: () => {},
      clear: () => {},
      useProgram: () => {},
      uniform2f: () => {},
      uniform1f: () => {},
      uniform4fv: () => {},
      drawArraysInstanced: () => {},
    };
    const theme = {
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

    for (const dpr of [1, 2]) {
      const canvas = {
        width: 1000 * dpr,
        height: 600 * dpr,
        style: { width: "1000px", height: "600px" },
        getContext: () => gl,
        addEventListener: () => {},
        removeEventListener: () => {},
      } as unknown as HTMLCanvasElement;

      const pipeline = new AuroraGLPipeline();
      expect(pipeline.init(canvas)).toBe(true);
      pipeline.uploadCandles(new Float32Array(16), 2);

      pipeline.render({
        logicalRange: { from: 0, to: 10 },
        priceRange: { min: 100, max: 200 },
        plotWidth: 1400,
        plotHeight: 700,
        dpr,
        candleWidth: 8,
        theme,
      });

      expect(canvas.width).toBe(1400 * dpr);
      expect(canvas.height).toBe(700 * dpr);
      expect(parseFloat(canvas.style.width)).toBe(canvas.width / dpr);
      expect(parseFloat(canvas.style.height)).toBe(canvas.height / dpr);
    }
  });

  it("skips redundant vertexAttribPointer and theme uniform uploads across steady-state frames, and rebinds after context restore", () => {
    let attribCalls = 0;
    let uniform4fvCalls = 0;
    const listeners = new Map<string, (e: Event) => void>();

    const gl = {
      VERTEX_SHADER: 1,
      FRAGMENT_SHADER: 2,
      COMPILE_STATUS: 3,
      LINK_STATUS: 4,
      ARRAY_BUFFER: 5,
      STATIC_DRAW: 6,
      DYNAMIC_DRAW: 7,
      FLOAT: 8,
      TRIANGLES: 9,
      COLOR_BUFFER_BIT: 10,
      CULL_FACE: 11,
      DEPTH_TEST: 12,
      BLEND: 13,
      SRC_ALPHA: 14,
      ONE_MINUS_SRC_ALPHA: 15,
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
      getUniformLocation: (_p: unknown, name: string) => ({ name }),
      createVertexArray: () => ({}),
      bindVertexArray: () => {},
      createBuffer: () => ({}),
      bindBuffer: () => {},
      bufferData: () => {},
      enableVertexAttribArray: () => {},
      vertexAttribPointer: () => {
        attribCalls++;
      },
      vertexAttribDivisor: () => {},
      disable: () => {},
      enable: () => {},
      blendFunc: () => {},
      deleteBuffer: () => {},
      deleteVertexArray: () => {},
      viewport: () => {},
      clearColor: () => {},
      clear: () => {},
      useProgram: () => {},
      uniform2f: () => {},
      uniform1f: () => {},
      uniform4fv: () => {
        uniform4fvCalls++;
      },
      drawArraysInstanced: () => {},
    };

    const canvas = {
      width: 1000,
      height: 600,
      style: { width: "1000px", height: "600px" },
      getContext: () => gl,
      addEventListener: (ev: string, fn: (e: Event) => void) => listeners.set(ev, fn),
      removeEventListener: () => {},
    } as unknown as HTMLCanvasElement;

    const theme = {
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

    const pipeline = new AuroraGLPipeline();
    expect(pipeline.init(canvas)).toBe(true);
    pipeline.uploadCandles(new Float32Array(800), 100);

    attribCalls = 0;
    uniform4fvCalls = 0;
    const params = {
      logicalRange: { from: 20, to: 80 },
      priceRange: { min: 100, max: 200 },
      plotWidth: 1000,
      plotHeight: 600,
      dpr: 1,
      candleWidth: 8,
      theme,
    };

    pipeline.render(params);
    expect(attribCalls).toBe(8);
    expect(uniform4fvCalls).toBe(7);

    pipeline.render(params);
    expect(attribCalls).toBe(8);
    expect(uniform4fvCalls).toBe(7);

    listeners.get("webglcontextlost")?.({ preventDefault: () => {} } as Event);
    listeners.get("webglcontextrestored")?.({} as Event);
    attribCalls = 0;
    uniform4fvCalls = 0;
    pipeline.render(params);
    expect(attribCalls).toBe(8);
    expect(uniform4fvCalls).toBe(7);
  });

  it("includes per-side candle border uniforms in fragment shader and skips renderGrid when showGrid is false", async () => {
    expect(CANDLE_FRAGMENT_SHADER).toContain("uBullBorderColor");
    expect(CANDLE_FRAGMENT_SHADER).toContain("uBearBorderColor");
    expect(CANDLE_FRAGMENT_SHADER).toContain("uBorderWidth");

    const { renderGrid } = await import("../src/primitives-renderer");
    let strokeCalled = false;
    const mockCtx = {
      save: () => {},
      restore: () => {},
      beginPath: () => {},
      moveTo: () => {},
      lineTo: () => {},
      setLineDash: () => {},
      stroke: () => {
        strokeCalled = true;
      },
      strokeStyle: "",
      lineWidth: 1,
    } as unknown as CanvasRenderingContext2D;

    renderGrid(
      mockCtx,
      {
        logicalRange: { from: 0, to: 10 },
        priceRange: { min: 100, max: 200 },
        targetPriceRange: { min: 100, max: 200 },
        dimensions: {
          width: 800,
          height: 500,
          dpr: 1,
          priceScaleWidth: 60,
          timeScaleHeight: 24,
          plotWidth: 740,
          plotHeight: 476,
        },
        subPanes: [],
      },
      {
        isDark: false,
        background: "#ffffff",
        surface: "#f8fafc",
        grid: "rgba(15, 23, 42, 0.055)",
        border: "rgba(15, 23, 42, 0.12)",
        text: "#131722",
        textMuted: "#64748b",
        bull: "#ffffff",
        bear: "#111111",
        bullWick: "#111111",
        bearWick: "#111111",
        bullBorder: "#111111",
        bearBorder: "#111111",
        borderWidth: 1,
        showGrid: false,
        crosshair: "rgba(15, 23, 42, 0.35)",
        scaleBackground: "#ffffff",
        scaleText: "#131722",
        badgeBg: "#e2e8f0",
        badgeText: "#131722",
      },
      [120, 150, 180],
      [{ logical: 2, text: "10:00" }],
      476,
    );

    expect(strokeCalled).toBe(false);
  });
});
