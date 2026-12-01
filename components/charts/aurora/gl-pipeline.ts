import { CANDLE_FRAGMENT_SHADER, CANDLE_VERTEX_SHADER } from "./shaders";
import type { AuroraTheme, LogicalRange, PriceRange } from "./types";

export interface RenderParams {
  logicalRange: LogicalRange;
  priceRange: PriceRange;
  plotWidth: number;
  plotHeight: number;
  dpr: number;
  candleWidth: number;
  wickWidth?: number;
  cornerRadius?: number;
  borderWidth?: number;
  theme: AuroraTheme;
}

export function parseColorToVec4(color?: string): [number, number, number, number] {
  if (!color || typeof color !== "string") {
    return [1.0, 1.0, 1.0, 1.0];
  }

  if (color.startsWith("#")) {
    let hex = color.slice(1);
    if (hex.length === 3) {
      hex = hex
        .split("")
        .map((c) => c + c)
        .join("");
    }
    if (hex.length === 6) {
      const r = parseInt(hex.slice(0, 2), 16) / 255;
      const g = parseInt(hex.slice(2, 4), 16) / 255;
      const b = parseInt(hex.slice(4, 6), 16) / 255;
      return [r, g, b, 1.0];
    }
    if (hex.length === 8) {
      const r = parseInt(hex.slice(0, 2), 16) / 255;
      const g = parseInt(hex.slice(2, 4), 16) / 255;
      const b = parseInt(hex.slice(4, 6), 16) / 255;
      const a = parseInt(hex.slice(6, 8), 16) / 255;
      return [r, g, b, a];
    }
  }

  const rgbaMatch = color.match(
    /rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/i,
  );
  if (rgbaMatch) {
    const r = parseInt(rgbaMatch[1]!, 10) / 255;
    const g = parseInt(rgbaMatch[2]!, 10) / 255;
    const b = parseInt(rgbaMatch[3]!, 10) / 255;
    const a = rgbaMatch[4] != null ? parseFloat(rgbaMatch[4]) : 1.0;
    return [r, g, b, a];
  }

  // Fallback white
  return [1.0, 1.0, 1.0, 1.0];
}

export class AuroraGLPipeline {
  private canvas: HTMLCanvasElement | null = null;
  private gl: WebGL2RenderingContext | null = null;
  private program: WebGLProgram | null = null;
  private vao: WebGLVertexArrayObject | null = null;
  private quadBuffer: WebGLBuffer | null = null;
  private instanceBuffer: WebGLBuffer | null = null;

  // Uniform locations cache
  private uniforms: Record<string, WebGLUniformLocation | null> = {};
  private cachedThemeKey = "";
  private cachedThemeVecs: {
    bull: Float32Array;
    bear: Float32Array;
    bullWick: Float32Array;
    bearWick: Float32Array;
    border: Float32Array;
    bullBorder: Float32Array;
    bearBorder: Float32Array;
  } | null = null;
  private lastUploadedThemeKey = "";
  private lastBoundStartIdx = -1;
  private lastBorderWidth = Number.NaN;
  private lastIsDark = Number.NaN;
  private lastWickAlpha = Number.NaN;
  private lastUploadedTotalCandles = -1;

  private totalCandles: number = 0;
  private isContextLost: boolean = false;

  public onContextLost?: () => void;
  public onContextRestored?: () => void;

  public hasLostContext(): boolean {
    return this.isContextLost;
  }

  public init(canvas: HTMLCanvasElement): boolean {
    this.canvas = canvas;
    this.isContextLost = false;
    const gl = canvas.getContext("webgl2", {
      alpha: true,
      antialias: false,
      depth: false,
      stencil: false,
      preserveDrawingBuffer: false,
      powerPreference: "low-power",
    });

    if (!gl) {
      console.warn("[AuroraGLPipeline] WebGL2 not supported on this device.");
      return false;
    }

    if (typeof gl.isContextLost === "function" && gl.isContextLost()) {
      this.isContextLost = true;
      this.gl = null;
      return false;
    }

    this.gl = gl;
    this.setupContextListeners();
    return this.buildResources();
  }

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
    this.isContextLost = true;
    console.warn("[AuroraGLPipeline] Context lost.");
    this.onContextLost?.();
  };

  private handleContextRestored = (): void => {
    this.isContextLost = false;
    console.info("[AuroraGLPipeline] Context restored, rebuilding resources.");
    const ok = this.buildResources();
    if (ok) {
      this.onContextRestored?.();
    }
  };

  private setupContextListeners(): void {
    if (!this.canvas) return;
    this.canvas.addEventListener("webglcontextlost", this.handleContextLost);
    this.canvas.addEventListener("webglcontextrestored", this.handleContextRestored);
  }

  private disposeGPUResources(): void {
    const gl = this.gl;
    if (gl) {
      if (this.quadBuffer) gl.deleteBuffer(this.quadBuffer);
      if (this.instanceBuffer) gl.deleteBuffer(this.instanceBuffer);
      if (this.vao) gl.deleteVertexArray(this.vao);
      if (this.program) gl.deleteProgram(this.program);
    }
    this.quadBuffer = null;
    this.instanceBuffer = null;
    this.vao = null;
    this.program = null;
    this.uniforms = {};
    this.lastUploadedThemeKey = "";
    this.lastBoundStartIdx = -1;
    this.lastBorderWidth = Number.NaN;
    this.lastIsDark = Number.NaN;
    this.lastWickAlpha = Number.NaN;
    this.lastUploadedTotalCandles = -1;
  }

  private buildResources(): boolean {
    const gl = this.gl;
    if (!gl) return false;

    this.disposeGPUResources();

    // 1. Shaders
    const vertShader = this.compileShader(gl.VERTEX_SHADER, CANDLE_VERTEX_SHADER);
    const fragShader = this.compileShader(gl.FRAGMENT_SHADER, CANDLE_FRAGMENT_SHADER);
    if (!vertShader || !fragShader) {
      if (vertShader) gl.deleteShader(vertShader);
      if (fragShader) gl.deleteShader(fragShader);
      return false;
    }

    // 2. Program
    const program = gl.createProgram();
    if (!program) {
      gl.deleteShader(vertShader);
      gl.deleteShader(fragShader);
      return false;
    }
    gl.attachShader(program, vertShader);
    gl.attachShader(program, fragShader);
    gl.linkProgram(program);

    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      console.error("[AuroraGLPipeline] Program link error:", gl.getProgramInfoLog(program));
      gl.deleteProgram(program);
      gl.deleteShader(vertShader);
      gl.deleteShader(fragShader);
      return false;
    }

    // Driver retains linked binary in program object; detach and delete intermediate shaders to free driver memory
    if (typeof gl.detachShader === "function") {
      gl.detachShader(program, vertShader);
      gl.detachShader(program, fragShader);
    }
    gl.deleteShader(vertShader);
    gl.deleteShader(fragShader);
    this.program = program;

    // 3. Cache uniform locations
    const uniformNames = [
      "uIndexRange",
      "uPriceRange",
      "uScreenSize",
      "uViewportSize",
      "uCandleWidth",
      "uWickWidth",
      "uCornerRadius",
      "uDpr",
      "uInstanceOffset",
      "uInvertScale",
      "uIsLog",
      "uBullColor",
      "uBearColor",
      "uBullWickColor",
      "uBearWickColor",
      "uBorderColor",
      "uBullBorderColor",
      "uBearBorderColor",
      "uBorderWidth",
      "uLastIndex",
      "uIsDark",
      "uWickAlpha",
    ];
    this.uniforms = {};
    for (const name of uniformNames) {
      this.uniforms[name] = gl.getUniformLocation(program, name);
    }

    // 4. VAO and Quad Buffer
    this.vao = gl.createVertexArray();
    gl.bindVertexArray(this.vao);

    // Quad geometry (2 triangles = 6 vertices: [-1,-1] to [1,1])
    const quadVertices = new Float32Array([
      -1, -1,
       1, -1,
      -1,  1,
      -1,  1,
       1, -1,
       1,  1,
    ]);

    this.quadBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quadBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, quadVertices, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    // 5. Instance Buffer
    this.instanceBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.instanceBuffer);

    const stride = 8 * 4; // 8 floats = 32 bytes

    // aIndex (offset 0)
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 1, gl.FLOAT, false, stride, 0);
    gl.vertexAttribDivisor(1, 1);

    // aTime (offset 4)
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 1, gl.FLOAT, false, stride, 4);
    gl.vertexAttribDivisor(2, 1);

    // aOpen (offset 8)
    gl.enableVertexAttribArray(3);
    gl.vertexAttribPointer(3, 1, gl.FLOAT, false, stride, 8);
    gl.vertexAttribDivisor(3, 1);

    // aHigh (offset 12)
    gl.enableVertexAttribArray(4);
    gl.vertexAttribPointer(4, 1, gl.FLOAT, false, stride, 12);
    gl.vertexAttribDivisor(4, 1);

    // aLow (offset 16)
    gl.enableVertexAttribArray(5);
    gl.vertexAttribPointer(5, 1, gl.FLOAT, false, stride, 16);
    gl.vertexAttribDivisor(5, 1);

    // aClose (offset 20)
    gl.enableVertexAttribArray(6);
    gl.vertexAttribPointer(6, 1, gl.FLOAT, false, stride, 20);
    gl.vertexAttribDivisor(6, 1);

    // aVolume (offset 24)
    gl.enableVertexAttribArray(7);
    gl.vertexAttribPointer(7, 1, gl.FLOAT, false, stride, 24);
    gl.vertexAttribDivisor(7, 1);

    // aIsUp (offset 28)
    gl.enableVertexAttribArray(8);
    gl.vertexAttribPointer(8, 1, gl.FLOAT, false, stride, 28);
    gl.vertexAttribDivisor(8, 1);

    gl.bindVertexArray(null);

    // Blending and 2D rendering config
    gl.disable(gl.CULL_FACE);
    gl.disable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    return true;
  }

  private compileShader(type: number, source: string): WebGLShader | null {
    const gl = this.gl;
    if (!gl) return null;

    const shader = gl.createShader(type);
    if (!shader) return null;

    gl.shaderSource(shader, source);
    gl.compileShader(shader);

    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      console.error(
        `[AuroraGLPipeline] Shader compile error (${type === gl.VERTEX_SHADER ? "VERT" : "FRAG"}):`,
        gl.getShaderInfoLog(shader),
      );
      gl.deleteShader(shader);
      return null;
    }

    return shader;
  }

  public uploadCandles(data: Float32Array, count: number): void {
    const gl = this.gl;
    if (!gl || this.isContextLost || !this.instanceBuffer) return;

    this.totalCandles = count;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.instanceBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
    this.lastBoundStartIdx = -1;
  }

  public updateLastCandle(candleData: Float32Array, lastIndex: number): void {
    const gl = this.gl;
    if (!gl || this.isContextLost || !this.instanceBuffer || lastIndex < 0) return;

    gl.bindBuffer(gl.ARRAY_BUFFER, this.instanceBuffer);
    const offsetBytes = lastIndex * 8 * 4;
    gl.bufferSubData(gl.ARRAY_BUFFER, offsetBytes, candleData.subarray(lastIndex * 8, (lastIndex + 1) * 8));
  }

  private ensureBackingFits(widthPx: number, heightPx: number, dpr: number): void {
    if (!this.canvas) return;
    const safeDpr = dpr > 0 ? dpr : 1;
    if (this.canvas.width < widthPx || this.canvas.height < heightPx) {
      this.canvas.width = Math.max(this.canvas.width, widthPx);
      this.canvas.height = Math.max(this.canvas.height, heightPx);
    }
    if (this.canvas.style) {
      const cssW = `${this.canvas.width / safeDpr}px`;
      const cssH = `${this.canvas.height / safeDpr}px`;
      if (this.canvas.style.width !== cssW) {
        this.canvas.style.width = cssW;
      }
      if (this.canvas.style.height !== cssH) {
        this.canvas.style.height = cssH;
      }
    }
  }

  public clear(plotWidth: number, plotHeight: number, dpr: number): void {
    const gl = this.gl;
    if (!gl || this.isContextLost) return;
    const widthPx = Math.max(1, Math.round(plotWidth * dpr));
    const heightPx = Math.max(1, Math.round(plotHeight * dpr));
    this.ensureBackingFits(widthPx, heightPx, dpr);
    const vpY = this.canvas ? Math.max(0, this.canvas.height - heightPx) : 0;
    gl.viewport(0, vpY, widthPx, heightPx);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
  }

  public render(params: RenderParams): void {
    const gl = this.gl;
    if (!gl || this.isContextLost || !this.program || !this.vao || this.totalCandles === 0) {
      return;
    }

    const {
      logicalRange,
      priceRange,
      plotWidth,
      plotHeight,
      dpr,
      candleWidth,
      wickWidth = 1.0,
      cornerRadius = 1.5,
      borderWidth,
      theme,
    } = params;
    const resolvedBorderWidth = borderWidth ?? theme.borderWidth ?? 0.0;

    // Viewport configuration in physical pixels (never shrink backing store during smooth panel transitions)
    const widthPx = Math.max(1, Math.round(plotWidth * dpr));
    const heightPx = Math.max(1, Math.round(plotHeight * dpr));
    this.ensureBackingFits(widthPx, heightPx, dpr);

    const vpY = this.canvas ? Math.max(0, this.canvas.height - heightPx) : 0;
    gl.viewport(0, vpY, widthPx, heightPx);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);

    gl.useProgram(this.program);
    gl.bindVertexArray(this.vao);

    // Uniforms in CSS pixels and framebuffer physical pixels
    if (this.uniforms.uIndexRange) {
      gl.uniform2f(this.uniforms.uIndexRange, logicalRange.from, logicalRange.to);
    }
    if (this.uniforms.uPriceRange) {
      gl.uniform2f(this.uniforms.uPriceRange, priceRange.min, priceRange.max);
    }
    if (this.uniforms.uScreenSize) {
      gl.uniform2f(this.uniforms.uScreenSize, plotWidth, plotHeight);
    }
    if (this.uniforms.uViewportSize) {
      gl.uniform2f(this.uniforms.uViewportSize, widthPx, heightPx);
    }
    if (this.uniforms.uCandleWidth) {
      gl.uniform1f(this.uniforms.uCandleWidth, candleWidth);
    }
    if (this.uniforms.uWickWidth) {
      gl.uniform1f(this.uniforms.uWickWidth, wickWidth);
    }
    if (this.uniforms.uCornerRadius) {
      gl.uniform1f(this.uniforms.uCornerRadius, cornerRadius);
    }
    if (this.uniforms.uDpr) {
      gl.uniform1f(this.uniforms.uDpr, dpr);
    }
    if (this.uniforms.uInvertScale) {
      gl.uniform1f(this.uniforms.uInvertScale, priceRange.inverted ? 1.0 : 0.0);
    }
    if (this.uniforms.uIsLog) {
      gl.uniform1f(this.uniforms.uIsLog, priceRange.isLog ? 1.0 : 0.0);
    }

    // Theme colors (cached across frames when theme palette is unchanged)
    const themeKey = `${theme.bull}|${theme.bear}|${theme.bullWick}|${theme.bearWick}|${theme.border}|${theme.bullBorder ?? ""}|${theme.bearBorder ?? ""}`;
    if (themeKey !== this.cachedThemeKey || !this.cachedThemeVecs) {
      this.cachedThemeKey = themeKey;
      this.cachedThemeVecs = {
        bull: new Float32Array(parseColorToVec4(theme.bull)),
        bear: new Float32Array(parseColorToVec4(theme.bear)),
        bullWick: new Float32Array(parseColorToVec4(theme.bullWick)),
        bearWick: new Float32Array(parseColorToVec4(theme.bearWick)),
        border: new Float32Array(parseColorToVec4(theme.border)),
        bullBorder: new Float32Array(
          theme.bullBorder ? parseColorToVec4(theme.bullBorder) : [0, 0, 0, 0],
        ),
        bearBorder: new Float32Array(
          theme.bearBorder ? parseColorToVec4(theme.bearBorder) : [0, 0, 0, 0],
        ),
      };
    }

    if (themeKey !== this.lastUploadedThemeKey) {
      this.lastUploadedThemeKey = themeKey;
      const {
        bull: bullVec,
        bear: bearVec,
        bullWick: bullWickVec,
        bearWick: bearWickVec,
        border: borderVec,
        bullBorder: bullBorderVec,
        bearBorder: bearBorderVec,
      } = this.cachedThemeVecs;
      if (this.uniforms.uBullColor) gl.uniform4fv(this.uniforms.uBullColor, bullVec);
      if (this.uniforms.uBearColor) gl.uniform4fv(this.uniforms.uBearColor, bearVec);
      if (this.uniforms.uBullWickColor) gl.uniform4fv(this.uniforms.uBullWickColor, bullWickVec);
      if (this.uniforms.uBearWickColor) gl.uniform4fv(this.uniforms.uBearWickColor, bearWickVec);
      if (this.uniforms.uBorderColor) gl.uniform4fv(this.uniforms.uBorderColor, borderVec);
      if (this.uniforms.uBullBorderColor) gl.uniform4fv(this.uniforms.uBullBorderColor, bullBorderVec);
      if (this.uniforms.uBearBorderColor) gl.uniform4fv(this.uniforms.uBearBorderColor, bearBorderVec);
    }

    if (resolvedBorderWidth !== this.lastBorderWidth) {
      this.lastBorderWidth = resolvedBorderWidth;
      if (this.uniforms.uBorderWidth) gl.uniform1f(this.uniforms.uBorderWidth, resolvedBorderWidth);
    }
    const lastIndexVal = this.totalCandles > 0 ? this.totalCandles - 1 : -1.0;
    if (this.totalCandles !== this.lastUploadedTotalCandles) {
      this.lastUploadedTotalCandles = this.totalCandles;
      if (this.uniforms.uLastIndex) gl.uniform1f(this.uniforms.uLastIndex, lastIndexVal);
    }
    const isDarkVal = theme.isDark !== false ? 1.0 : 0.0;
    if (isDarkVal !== this.lastIsDark) {
      this.lastIsDark = isDarkVal;
      if (this.uniforms.uIsDark) gl.uniform1f(this.uniforms.uIsDark, isDarkVal);
    }
    const wickAlphaVal = theme.wickAlpha ?? 0.78;
    if (wickAlphaVal !== this.lastWickAlpha) {
      this.lastWickAlpha = wickAlphaVal;
      if (this.uniforms.uWickAlpha) gl.uniform1f(this.uniforms.uWickAlpha, wickAlphaVal);
    }

    // Visible instance range with 4-bar safety margin
    const startIdx = Math.max(0, Math.floor(logicalRange.from) - 4);
    const endIdx = Math.min(this.totalCandles - 1, Math.ceil(logicalRange.to) + 4);
    const visibleCount = endIdx - startIdx + 1;

    if (visibleCount > 0 && startIdx < this.totalCandles) {
      if (this.uniforms.uInstanceOffset) {
        gl.uniform1f(this.uniforms.uInstanceOffset, startIdx);
      }

      if (startIdx !== this.lastBoundStartIdx) {
        this.lastBoundStartIdx = startIdx;
        // Rebind instance buffer with offset for frustum culling
        gl.bindBuffer(gl.ARRAY_BUFFER, this.instanceBuffer);
        const stride = 8 * 4; // 8 floats = 32 bytes
        const byteOffset = startIdx * stride;

        gl.vertexAttribPointer(1, 1, gl.FLOAT, false, stride, byteOffset + 0);
        gl.vertexAttribPointer(2, 1, gl.FLOAT, false, stride, byteOffset + 4);
        gl.vertexAttribPointer(3, 1, gl.FLOAT, false, stride, byteOffset + 8);
        gl.vertexAttribPointer(4, 1, gl.FLOAT, false, stride, byteOffset + 12);
        gl.vertexAttribPointer(5, 1, gl.FLOAT, false, stride, byteOffset + 16);
        gl.vertexAttribPointer(6, 1, gl.FLOAT, false, stride, byteOffset + 20);
        gl.vertexAttribPointer(7, 1, gl.FLOAT, false, stride, byteOffset + 24);
        gl.vertexAttribPointer(8, 1, gl.FLOAT, false, stride, byteOffset + 28);
      }

      // Draw only visible quad instances with startIdx offset
      gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, visibleCount);
    }

    gl.bindVertexArray(null);
  }

  public destroy(): void {
    if (this.canvas) {
      this.canvas.removeEventListener("webglcontextlost", this.handleContextLost);
      this.canvas.removeEventListener("webglcontextrestored", this.handleContextRestored);
    }

    const gl = this.gl;
    this.disposeGPUResources();

    if (gl) {
      const loseExt = gl.getExtension("WEBGL_lose_context");
      if (loseExt) {
        loseExt.loseContext();
      }
    }

    if (this.canvas) {
      this.canvas.width = 0;
      this.canvas.height = 0;
    }

    this.gl = null;
    this.canvas = null;
  }
}
