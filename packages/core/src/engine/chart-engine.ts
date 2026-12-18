import {
  auroraCrosshairBus,
  defaultBrowserStorage,
  type CrosshairSyncAdapter,
  type StorageAdapter,
} from "../adapters";
import {
  applyDrawingHandleDrag,
  createDefaultRiskRewardLevels,
  drawingsToPrimitives,
  filterActiveDragPrimitives,
  getDrawingHoverCursor,
  getDrawingStorageKey,
  hitTestDrawings,
  loadChartDrawings,
  renderDrawingHud,
  renderTextNotes,
  resolveAngleLockedCoords,
  saveChartDrawings,
  screenPointToChartCoords,
  snapToCandleBuffer,
  type ChartDrawing,
  type ChartDrawingTool,
  type DrawingDraftState,
  type DrawingHandleKind,
  type DrawingHit,
  type MagnetMode,
} from "../drawings";
import { AuroraGLPipeline } from "../gl-pipeline";
import { HUDController, type HoverData } from "../hud-controller";
import { GestureKinematicsController } from "../kinematics";
import {
  beginLabelFrame,
  flushLabels,
  getLastPlacedLabelRects,
  reserveLabelRect,
  type LabelRect,
} from "../label-layer";
import {
  renderBands,
  renderBoxes,
  renderFallbackCandles,
  renderGrid,
  renderLevels,
  renderLines,
  renderLivePriceLine,
  renderMarkers,
  renderPolylines,
  renderSegments,
  renderSeriesByStyle,
  renderSubPanes,
  renderTimelineMarks,
  resolveLiveMarketCandle,
  shouldRenderZoomedOutLineChart,
  type RenderedTimelineMarkHit,
} from "../primitives-renderer";
import {
  generatePriceTicks,
  generateTimeTicks,
  ScaleRenderer,
  type PriceTick,
  type TimeTick,
} from "../scale-renderer";
import {
  logicalToScreenX,
  priceToScreenY,
  screenXToLogical,
  screenYToPrice,
  timeToLogical,
} from "../spatial-math";
import { getAuroraTheme } from "../theme";
import {
  DEFAULT_KINEMATICS,
  type AuroraTheme,
  type BandOverlay,
  type BoxOverlay,
  type Candle,
  type ChartLayerPlugin,
  type LineOverlay,
  type LogicalRange,
  type MarkerOverlay,
  type PaneLayout,
  type PolylineOverlay,
  type PriceLevel,
  type PriceScaleConfig,
  type SegmentOverlay,
  type SeriesStyle,
  type SubPane,
  type TimelineMark,
  type ViewportState,
} from "../types";
import { CandleSyncController } from "./candle-sync";

export interface ChartOverlays {
  lines?: LineOverlay[];
  levels?: PriceLevel[];
  markers?: MarkerOverlay[];
  boxes?: BoxOverlay[];
  segments?: SegmentOverlay[];
  polylines?: PolylineOverlay[];
  bands?: BandOverlay[];
  panes?: SubPane[];
  marks?: TimelineMark[];
}

export interface ChartEngineOptions {
  candles?: Candle[];
  overlays?: ChartOverlays;
  chartStyle?: SeriesStyle;
  theme?: AuroraTheme;
  isDark?: boolean;
  showGrid?: boolean;
  decimals?: number;
  height?: number;
  fitContainerHeight?: boolean;
  visibleBars?: number;
  extraRightBars?: number;
  paneId?: string;
  syncCrosshair?: boolean;
  priceScale?: PriceScaleConfig;
  countdown?: string;
  enableDrawingTools?: boolean;
  drawingStorageKey?: string;
  storage?: StorageAdapter;
  crosshairSync?: CrosshairSyncAdapter;
  layers?: ChartLayerPlugin[];
}

export interface ChartContextMenuEvent {
  x: number;
  y: number;
  clientX: number;
  clientY: number;
  price: number | null;
  timeSec: number | null;
  barIndex: number;
  drawingId: string | null;
}

export type ChartEngineEventMap = {
  viewportChange: (viewport: ViewportState) => void;
  crosshairMove: (hover: HoverData | null) => void;
  loadOlder: (earliestTimeSec: number) => void;
  drawingsChange: (drawings: ChartDrawing[]) => void;
  markClick: (marks: TimelineMark[]) => void;
  contextMenu: (event: ChartContextMenuEvent) => void;
  priceScaleChange: (config: PriceScaleConfig) => void;
};

type ListenerSet<K extends keyof ChartEngineEventMap> = Set<ChartEngineEventMap[K]>;

/**
 * Framework-agnostic Aurora WebGL2 + Canvas2D chart engine.
 * Can be mounted directly into any DOM container via `createChart(el, options)`.
 */
export class ChartEngine {
  private readonly container: HTMLElement;
  private readonly stageEl: HTMLDivElement;
  private readonly bgCanvas: HTMLCanvasElement;
  private readonly glCanvas: HTMLCanvasElement;
  private readonly primCanvas: HTMLCanvasElement;
  private readonly scalesCanvas: HTMLCanvasElement;
  private readonly hudCanvas: HTMLCanvasElement;

  private readonly syncCtrl = new CandleSyncController();
  private readonly scaleRenderer = new ScaleRenderer();
  private readonly hud: HUDController;
  private kinematics: GestureKinematicsController | null = null;
  private glPipeline: AuroraGLPipeline | null = null;
  private resizeObserver: ResizeObserver | null = null;

  private rawCandles: Candle[] = [];
  private chartStyle: SeriesStyle;
  private overlays: Required<ChartOverlays> = {
    lines: [],
    levels: [],
    markers: [],
    boxes: [],
    segments: [],
    polylines: [],
    bands: [],
    panes: [],
    marks: [],
  };
  private theme: AuroraTheme;
  private showGrid: boolean;
  private decimals: number;
  private baseHeight: number;
  private fitContainerHeight: boolean;
  private visibleBars: number;
  private extraRightBars: number;
  private priceScale: PriceScaleConfig;
  private countdown: string | undefined;
  private enableDrawingTools: boolean;
  private readonly storage: StorageAdapter;
  private readonly drawingStorageKey: string | null;

  private isWebGLSupported = true;
  private viewport: ViewportState | null = null;
  private effectiveDpr = 1;
  private backingDpr = 1;
  private dims = { width: 800, height: 460 };
  private placedLabelRects: LabelRect[] = [];
  private timelineMarkHits: RenderedTimelineMarkHit[] = [];

  // Interactive drawing state
  private drawings: ChartDrawing[] = [];
  private activeTool: ChartDrawingTool = "cursor";
  private magnetMode: MagnetMode = "off";
  private selectedDrawingId: string | null = null;
  private hoveredDrawing: DrawingHit | null = null;
  private activeDragDrawing: ChartDrawing | null = null;
  private draft: DrawingDraftState | null = null;
  private measurePreview: { t1: number; p1: number; t2: number; p2: number } | null = null;
  private snapIndicator: { x: number; y: number } | null = null;
  private draggingHandle: {
    drawingId: string;
    handle: DrawingHandleKind;
    anchorStart?: { t: number; p: number; original: ChartDrawing };
    pointerId: number;
  } | null = null;

  private lastLoadOlderAt = 0;
  private hudRafId: number | null = null;
  private pendingCrosshair: { x: number | null; y: number | null } | null = null;
  private destroyed = false;
  private initializing = true;
  private layerPlugins: ChartLayerPlugin[] = [];
  private renderEpoch = 0;

  private readonly listeners: { [K in keyof ChartEngineEventMap]: ListenerSet<K> } = {
    viewportChange: new Set(),
    crosshairMove: new Set(),
    loadOlder: new Set(),
    drawingsChange: new Set(),
    markClick: new Set(),
    contextMenu: new Set(),
    priceScaleChange: new Set(),
  };

  constructor(container: HTMLElement, options: ChartEngineOptions = {}) {
    this.container = container;
    this.chartStyle = options.chartStyle ?? "candles";
    const isDark = options.isDark ?? options.theme?.isDark ?? true;
    this.theme = options.theme ?? getAuroraTheme(isDark);
    this.showGrid = options.showGrid ?? this.theme.showGrid ?? true;
    this.decimals = options.decimals ?? 2;
    this.baseHeight = options.height ?? 460;
    this.fitContainerHeight = options.fitContainerHeight ?? false;
    this.visibleBars = options.visibleBars ?? 120;
    this.extraRightBars =
      options.extraRightBars ?? Math.min(12, Math.max(6, Math.round(this.visibleBars * 0.08)));
    this.priceScale = options.priceScale ?? {};
    this.countdown = options.countdown;
    this.enableDrawingTools = options.enableDrawingTools ?? false;
    this.storage = options.storage ?? defaultBrowserStorage;
    this.drawingStorageKey =
      options.drawingStorageKey ??
      (this.enableDrawingTools ? getDrawingStorageKey(options.paneId ?? "aurora-main") : null);
    if (options.layers && options.layers.length > 0) {
      this.layerPlugins = [...options.layers];
    }

    if (this.drawingStorageKey) {
      this.drawings = loadChartDrawings(this.drawingStorageKey, this.storage);
    }

    if (options.overlays) {
      this.overlays = {
        lines: options.overlays.lines ?? [],
        levels: options.overlays.levels ?? [],
        markers: options.overlays.markers ?? [],
        boxes: options.overlays.boxes ?? [],
        segments: options.overlays.segments ?? [],
        polylines: options.overlays.polylines ?? [],
        bands: options.overlays.bands ?? [],
        panes: options.overlays.panes ?? [],
        marks: options.overlays.marks ?? [],
      };
    }

    // Build 5-layer DOM stage
    this.stageEl = document.createElement("div");
    this.stageEl.dataset.auroraStage = "true";
    this.stageEl.style.position = "relative";
    this.stageEl.style.width = "100%";
    this.stageEl.style.height = this.fitContainerHeight ? "100%" : `${this.getTargetHeight()}px`;
    this.stageEl.style.overflow = "hidden";
    this.stageEl.style.userSelect = "none";
    this.stageEl.style.touchAction = "none";
    this.stageEl.style.backgroundColor = this.theme.background;

    const makeCanvas = (z: number): HTMLCanvasElement => {
      const c = document.createElement("canvas");
      c.style.position = "absolute";
      c.style.top = "0";
      c.style.left = "0";
      c.style.pointerEvents = "none";
      c.style.zIndex = String(z);
      return c;
    };

    this.bgCanvas = makeCanvas(0);
    this.glCanvas = makeCanvas(1);
    this.primCanvas = makeCanvas(2);
    this.scalesCanvas = makeCanvas(3);
    this.hudCanvas = makeCanvas(4);

    this.stageEl.append(
      this.bgCanvas,
      this.glCanvas,
      this.primCanvas,
      this.scalesCanvas,
      this.hudCanvas,
    );
    this.container.appendChild(this.stageEl);

    this.hud = new HUDController(
      options.paneId ?? "aurora-main",
      options.syncCrosshair ?? false,
      this.decimals,
      (hover) => this.emit("crosshairMove", hover),
      () => this.renderHud(),
      options.crosshairSync ?? auroraCrosshairBus,
    );

    this.initPipelines();
    this.bindStageInteractions();
    this.initializing = false;
    if (options.candles && options.candles.length > 0) {
      this.setCandles(options.candles);
    } else {
      this.render();
    }
  }

  public on<K extends keyof ChartEngineEventMap>(
    event: K,
    listener: ChartEngineEventMap[K],
  ): () => void {
    this.listeners[event].add(listener);
    return () => {
      this.listeners[event].delete(listener);
    };
  }

  private emit<K extends keyof ChartEngineEventMap>(
    event: K,
    ...args: Parameters<ChartEngineEventMap[K]>
  ): void {
    for (const fn of this.listeners[event]) {
      (fn as (...a: Parameters<ChartEngineEventMap[K]>) => void)(...args);
    }
  }

  public setCandles(candles: Candle[]): void {
    if (this.destroyed) return;
    this.rawCandles = candles;
    const epochBefore = this.renderEpoch;
    const res = this.syncCtrl.sync(candles, this.chartStyle, {
      kinematics: this.kinematics,
      glPipeline: this.glPipeline,
      hud: this.hud,
      effectiveDpr: this.effectiveDpr,
      visibleBars: this.visibleBars,
      extraRightBars: this.extraRightBars,
    });
    if (res.viewport) {
      this.viewport = res.viewport;
    }
    if (res.needsDraw && this.renderEpoch === epochBefore) {
      this.render();
    }
  }

  public updateCandle(candle: Candle): void {
    if (this.destroyed) return;
    if (this.rawCandles.length === 0) {
      this.setCandles([candle]);
      return;
    }
    const next = this.rawCandles.slice();
    const last = next[next.length - 1]!;
    if (last.time === candle.time) {
      next[next.length - 1] = candle;
    } else {
      next.push(candle);
    }
    this.setCandles(next);
  }

  public setSeriesStyle(style: SeriesStyle): void {
    if (this.chartStyle === style) return;
    this.chartStyle = style;
    this.setCandles(this.rawCandles);
  }

  public setOverlays(overlays: Partial<ChartOverlays>): void {
    this.overlays = {
      ...this.overlays,
      ...overlays,
    };
    this.render();
  }

  public setTheme(theme: AuroraTheme): void {
    this.theme = theme;
    this.stageEl.style.backgroundColor = theme.background;
    if (theme.showGrid !== undefined) {
      this.showGrid = theme.showGrid;
    }
    this.render();
  }

  public setShowGrid(show: boolean): void {
    this.showGrid = show;
    this.render();
  }

  public setDecimals(decimals: number): void {
    this.decimals = decimals;
    this.render();
  }

  public setCountdown(countdown?: string): void {
    this.countdown = countdown;
    this.render();
  }

  public setPriceScale(config: PriceScaleConfig): void {
    this.priceScale = config;
    this.kinematics?.setPriceScaleConfig(config);
    this.emit("priceScaleChange", config);
    this.render();
  }

  public resetScale(): void {
    const count = this.syncCtrl.buffer.count;
    if (count > 0 && this.kinematics) {
      const to = count + this.extraRightBars;
      this.kinematics.setRange({ from: to - this.visibleBars, to }, true);
    }
    this.kinematics?.resetPriceScale();
    this.priceScale = { ...this.priceScale, autoScale: true, invertScale: false, mode: "normal" };
    this.kinematics?.setPriceScaleConfig(this.priceScale);
    if (this.kinematics) {
      this.viewport = this.kinematics.getViewportState(this.effectiveDpr);
    }
    this.emit("priceScaleChange", this.priceScale);
    this.render();
  }

  public resetAutoY(): void {
    this.kinematics?.resetPriceScale();
    this.priceScale = { ...this.priceScale, autoScale: true };
    this.kinematics?.setPriceScaleConfig(this.priceScale);
    if (this.kinematics) {
      this.viewport = this.kinematics.getViewportState(this.effectiveDpr);
    }
    this.emit("priceScaleChange", this.priceScale);
    this.render();
  }

  public scrollToLive(immediate = false): void {
    const count = this.syncCtrl.buffer.count;
    if (count > 0 && this.kinematics) {
      const cur = this.kinematics.getLogicalRange();
      const span = Math.max(10, cur.to - cur.from);
      const to = count + this.extraRightBars;
      this.kinematics.setRange({ from: to - span, to }, immediate);
      this.viewport = this.kinematics.getViewportState(this.effectiveDpr);
      this.render();
    }
  }

  public setVisibleRange(from: number, to: number, immediate = true): void {
    if (!this.kinematics) return;
    this.kinematics.setRange({ from, to }, immediate);
    this.viewport = this.kinematics.getViewportState(this.effectiveDpr);
    this.render();
  }

  public getVisibleRange(): LogicalRange | null {
    return this.kinematics ? this.kinematics.getLogicalRange() : null;
  }

  public getViewport(): ViewportState | null {
    return this.viewport;
  }

  public getDimensions(): { width: number; height: number } {
    return { ...this.dims };
  }

  public setDrawings(drawings: ChartDrawing[], persist = true): void {
    this.drawings = drawings;
    if (persist && this.drawingStorageKey) {
      saveChartDrawings(this.drawingStorageKey, drawings, this.storage);
    }
    this.emit("drawingsChange", drawings);
    this.render();
  }

  public getDrawings(): ChartDrawing[] {
    return this.drawings;
  }

  public setActiveTool(tool: ChartDrawingTool): void {
    this.activeTool = tool;
    this.draft = null;
    this.measurePreview = null;
    this.snapIndicator = null;
    this.renderHud();
  }

  public setMagnetMode(mode: MagnetMode): void {
    this.magnetMode = mode;
  }

  public registerLayer(plugin: ChartLayerPlugin): void {
    const idx = this.layerPlugins.findIndex((p) => p.id === plugin.id);
    if (idx >= 0) {
      this.layerPlugins[idx] = plugin;
    } else {
      this.layerPlugins.push(plugin);
    }
    this.render();
  }

  public unregisterLayer(id: string): void {
    const next = this.layerPlugins.filter((p) => p.id !== id);
    if (next.length !== this.layerPlugins.length) {
      this.layerPlugins = next;
      this.render();
    }
  }

  public resize(width?: number, height?: number): void {
    if (this.destroyed) return;
    const rect = this.stageEl.getBoundingClientRect();
    const w = Math.max(100, Math.floor(width ?? (rect.width || this.dims.width)));
    const h = Math.max(
      100,
      Math.floor(height ?? (this.fitContainerHeight && rect.height > 0 ? rect.height : this.getTargetHeight())),
    );
    const dpr = Math.min(
      Math.max(1, typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1),
      2,
    );
    this.dims = { width: w, height: h };
    this.backingDpr = dpr;
    this.effectiveDpr = dpr;

    const priceScaleW = this.getPriceScaleWidth(w);
    const timeScaleH = this.getTimeScaleHeight();
    const mainPlotH = this.getMainPlotHeight(h);
    const plotW = Math.max(10, w - priceScaleW);
    const panesTotalH = Math.max(0, h - timeScaleH - mainPlotH);

    this.applyCanvasSizes(w, h, plotW, mainPlotH, dpr);
    if (this.kinematics) {
      this.kinematics.setDimensions(w, h, dpr, priceScaleW, timeScaleH, panesTotalH, {
        preserveBarSpacing: true,
      });
      this.viewport = this.kinematics.getViewportState(dpr);
    }
    this.render();
  }

  public render(): void {
    if (this.destroyed || this.initializing || !this.viewport) return;
    this.renderEpoch++;
    const vp = this.viewport;
    const dpr = this.backingDpr;
    const { plotWidth } = vp.dimensions;
    const totalPlotH = this.getMainPlotHeight(this.dims.height);
    const paneLayouts = this.getPaneLayouts(this.dims.height);
    const layout = this.syncCtrl.buffer.getLayout();
    const isFastPass = Boolean(this.kinematics?.isInteracting());

    const userPrimitives = this.enableDrawingTools
      ? drawingsToPrimitives(this.drawings, this.decimals, this.theme.isDark)
      : { boxes: [], segments: [], levels: [], polylines: [], notes: [] };
    const boxes = userPrimitives.boxes.length
      ? [...this.overlays.boxes, ...userPrimitives.boxes]
      : this.overlays.boxes;
    const segments = userPrimitives.segments.length
      ? [...this.overlays.segments, ...userPrimitives.segments]
      : this.overlays.segments;
    const levels = userPrimitives.levels.length
      ? [...this.overlays.levels, ...userPrimitives.levels]
      : this.overlays.levels;
    const polylines = userPrimitives.polylines.length
      ? [...this.overlays.polylines, ...userPrimitives.polylines]
      : this.overlays.polylines;

    const {
      boxes: frameBoxes,
      segments: frameSegments,
      levels: frameLevels,
      polylines: framePolylines,
      notes: frameNotes,
    } = filterActiveDragPrimitives(
      boxes,
      segments,
      levels,
      this.activeDragDrawing,
      this.drawings,
      this.decimals,
      this.theme.isDark,
      polylines,
      userPrimitives.notes,
    );

    const candleSpacing = Math.max(0.5, plotWidth / Math.max(1, vp.logicalRange.to - vp.logicalRange.from));
    const candleWidth = candleSpacing >= 3 ? Math.max(2, candleSpacing * 0.72) : Math.max(1, candleSpacing * 0.78);
    const useWebGLCandles = this.chartStyle === "candles" || this.chartStyle === "heikin_ashi";

    if (this.isWebGLSupported && this.glPipeline) {
      if (useWebGLCandles) {
        this.glPipeline.render({
          logicalRange: vp.logicalRange,
          priceRange: vp.priceRange,
          plotWidth,
          plotHeight: totalPlotH,
          dpr,
          candleWidth,
          wickWidth: 1.0,
          cornerRadius: (this.theme.borderWidth ?? 0) > 0 ? 0.0 : 1.5,
          borderWidth: this.theme.borderWidth ?? 0,
          theme: this.theme,
        });
      } else {
        this.glPipeline.clear(plotWidth, totalPlotH, dpr);
      }
    }

    const priceTicks: PriceTick[] = generatePriceTicks(vp.priceRange, totalPlotH, this.decimals);
    const timeTicks: TimeTick[] = generateTimeTicks(vp.logicalRange, layout.times, plotWidth);
    const isDark = this.theme.isDark !== false;
    const isZoomedOut = shouldRenderZoomedOutLineChart(candleSpacing);
    const hasSessionPlugin = this.layerPlugins.some((p) => p.handlesSessionBoxes);

    const bgCtx = this.bgCanvas.getContext("2d");
    if (bgCtx) {
      bgCtx.save();
      bgCtx.scale(dpr, dpr);
      bgCtx.clearRect(0, 0, this.dims.width, this.dims.height);
      if (this.showGrid) {
        renderGrid(
          bgCtx,
          vp,
          this.theme,
          priceTicks.map((t) => t.price),
          timeTicks,
          totalPlotH,
          { fastPass: isFastPass },
        );
      }
      renderBands(bgCtx, this.overlays.bands, vp, layout.times, totalPlotH, {
        fastPass: isFastPass,
        isDark,
      });
      renderBoxes(bgCtx, frameBoxes, vp, layout.times, totalPlotH, "fill", {
        fastPass: isFastPass,
        isDark,
        skipSessionBoxes: hasSessionPlugin,
      });
      for (const plugin of this.layerPlugins) {
        plugin.renderBackground?.({
          ctx: bgCtx,
          viewport: vp,
          times: layout.times,
          plotHeight: totalPlotH,
          plotWidth,
          theme: this.theme,
          fastPass: isFastPass,
          isDark,
          isZoomedOut,
          boxes: frameBoxes,
        });
      }
      bgCtx.restore();
    }

    const primCtx = this.primCanvas.getContext("2d");
    if (primCtx) {
      primCtx.save();
      primCtx.scale(dpr, dpr);
      primCtx.clearRect(0, 0, this.dims.width, this.dims.height);

      if (!useWebGLCandles) {
        renderSeriesByStyle(
          primCtx,
          this.chartStyle,
          layout.buffer,
          layout.count,
          vp,
          this.theme,
          candleWidth,
          totalPlotH,
          { fastPass: isFastPass },
        );
      } else if (!this.isWebGLSupported || !this.glPipeline) {
        renderFallbackCandles(
          primCtx,
          layout.buffer,
          layout.count,
          vp,
          this.theme,
          candleWidth,
          totalPlotH,
        );
      }

      beginLabelFrame(isFastPass);
      const reservePositionLane = frameSegments.some(
        (s) => s.labelLane === "position" || Boolean(s.id?.startsWith("pos-")),
      );
      renderBoxes(primCtx, frameBoxes, vp, layout.times, totalPlotH, "overlay", {
        reservePositionLane,
        fastPass: isFastPass,
        isDark,
        textScale: this.theme.textScale,
        skipSessionBoxes: hasSessionPlugin,
      });
      for (const plugin of this.layerPlugins) {
        plugin.renderOverlay?.({
          ctx: primCtx,
          viewport: vp,
          times: layout.times,
          plotHeight: totalPlotH,
          plotWidth,
          theme: this.theme,
          fastPass: isFastPass,
          isDark,
          isZoomedOut,
          boxes: frameBoxes,
        });
      }
      renderLines(primCtx, this.overlays.lines, vp, layout.times, totalPlotH, {
        fastPass: isFastPass,
        isDark: this.theme.isDark !== false,
      });
      renderPolylines(primCtx, framePolylines, vp, layout.times, totalPlotH);
      renderTextNotes(primCtx, frameNotes, vp, layout.times, totalPlotH, this.theme);
      renderSegments(primCtx, frameSegments, vp, layout.times, totalPlotH, this.theme, {
        fastPass: isFastPass,
      });

      const lastCandle = resolveLiveMarketCandle(this.syncCtrl.buffer, layout.count, this.rawCandles);
      renderLivePriceLine(
        primCtx,
        vp,
        this.theme,
        lastCandle ? lastCandle.close : null,
        lastCandle ? lastCandle.close >= lastCandle.open : true,
        layout.count - 1,
        totalPlotH,
        this.syncCtrl.animator.getPulse(),
        isFastPass || this.syncCtrl.animator.isCurrentlyAnimating(),
      );
      renderLevels(primCtx, frameLevels, vp, this.theme, totalPlotH);
      renderMarkers(
        primCtx,
        this.overlays.markers,
        vp,
        layout.times,
        totalPlotH,
        this.syncCtrl.buffer,
        this.theme,
      );
      flushLabels(primCtx, plotWidth, totalPlotH);
      this.placedLabelRects = getLastPlacedLabelRects();

      this.timelineMarkHits = renderTimelineMarks(
        primCtx,
        this.overlays.marks,
        vp,
        layout.times,
        totalPlotH,
        this.theme,
        { fastPass: isFastPass },
      );
      renderSubPanes(primCtx, this.overlays.panes, paneLayouts, vp, layout.times, this.theme);
      primCtx.restore();
    }

    this.renderScalesAndHud(frameBoxes, frameSegments, frameLevels, timeTicks, priceTicks, paneLayouts, totalPlotH);
  }

  public renderHud(): void {
    if (this.destroyed || !this.viewport) return;
    const vp = this.viewport;
    const totalPlotH = this.getMainPlotHeight(this.dims.height);
    const paneLayouts = this.getPaneLayouts(this.dims.height);
    const layout = this.syncCtrl.buffer.getLayout();
    const userPrimitives = this.enableDrawingTools
      ? drawingsToPrimitives(this.drawings, this.decimals, this.theme.isDark)
      : { boxes: [], segments: [], levels: [], polylines: [], notes: [] };
    const { boxes, segments, levels } = filterActiveDragPrimitives(
      userPrimitives.boxes.length ? [...this.overlays.boxes, ...userPrimitives.boxes] : this.overlays.boxes,
      userPrimitives.segments.length ? [...this.overlays.segments, ...userPrimitives.segments] : this.overlays.segments,
      userPrimitives.levels.length ? [...this.overlays.levels, ...userPrimitives.levels] : this.overlays.levels,
      this.activeDragDrawing,
      this.drawings,
      this.decimals,
      this.theme.isDark,
    );
    const timeTicks = generateTimeTicks(vp.logicalRange, layout.times, vp.dimensions.plotWidth);
    const priceTicks = generatePriceTicks(vp.priceRange, totalPlotH, this.decimals);
    this.renderScalesAndHud(boxes, segments, levels, timeTicks, priceTicks, paneLayouts, totalPlotH);
  }

  public destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    if (this.hudRafId != null && typeof cancelAnimationFrame !== "undefined") {
      cancelAnimationFrame(this.hudRafId);
      this.hudRafId = null;
    }
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    this.kinematics?.detach();
    this.kinematics = null;
    this.glPipeline?.destroy();
    this.glPipeline = null;
    this.hud.destroy();
    this.stageEl.remove();
  }

  // -------------------------------------------------------------------------
  // Internals
  // -------------------------------------------------------------------------

  private getTargetHeight(): number {
    return this.fitContainerHeight
      ? this.dims.height || this.baseHeight
      : this.baseHeight + this.overlays.panes.length * 96;
  }

  private getPriceScaleWidth(w: number): number {
    const scale = this.theme.textScale && this.theme.textScale > 0 ? this.theme.textScale : 1;
    const lastClose =
      this.rawCandles.length > 0 ? this.rawCandles[this.rawCandles.length - 1]!.close : 0;
    const intDigits =
      Number.isFinite(lastClose) && lastClose > 0
        ? Math.max(1, Math.floor(Math.log10(Math.abs(lastClose))) + 1)
        : 4;
    const charEst = intDigits + (this.decimals > 0 ? 1 + this.decimals : 0);
    const extraPx = Math.max(0, charEst - 7) * 6;
    return Math.round(((w < 640 ? 50 : 58) + extraPx) * Math.max(1, scale));
  }

  private getTimeScaleHeight(): number {
    const scale = this.theme.textScale && this.theme.textScale > 0 ? this.theme.textScale : 1;
    return Math.round(22 * Math.max(1, scale));
  }

  private getMainPlotHeight(h: number): number {
    const timeH = this.getTimeScaleHeight();
    const totalPlotH = Math.max(10, h - timeH);
    const panes = this.overlays.panes;
    if (panes.length === 0) return totalPlotH;
    const totalStretch = 3.2 + panes.reduce((acc, p) => acc + (p.stretch ?? 1), 0);
    return Math.round((totalPlotH * 3.2) / totalStretch);
  }

  private getPaneLayouts(h: number): PaneLayout[] {
    const panes = this.overlays.panes;
    if (panes.length === 0) return [];
    const timeH = this.getTimeScaleHeight();
    const totalPlotH = Math.max(10, h - timeH);
    const totalStretch = 3.2 + panes.reduce((acc, p) => acc + (p.stretch ?? 1), 0);
    const mainPlotH = Math.round((totalPlotH * 3.2) / totalStretch);
    const remPlotH = totalPlotH - mainPlotH;
    const subStretch = totalStretch - 3.2;

    const layouts: PaneLayout[] = [];
    let currentY = mainPlotH;
    for (const p of panes) {
      const stretch = p.stretch ?? 1;
      const pH = Math.round((remPlotH * stretch) / subStretch);
      layouts.push({ id: p.id, top: currentY, height: pH, plotHeight: pH, isMain: false });
      currentY += pH;
    }
    return layouts;
  }

  private applyCanvasSizes(w: number, h: number, plotW: number, plotH: number, dpr: number): void {
    const physW = Math.max(1, Math.round(w * dpr));
    const physH = Math.max(1, Math.round(h * dpr));
    const physPlotW = Math.max(1, Math.round(plotW * dpr));
    const physPlotH = Math.max(1, Math.round(plotH * dpr));

    for (const c of [this.bgCanvas, this.primCanvas, this.scalesCanvas, this.hudCanvas]) {
      c.width = physW;
      c.height = physH;
      c.style.width = `${w}px`;
      c.style.height = `${h}px`;
    }
    this.glCanvas.width = physPlotW;
    this.glCanvas.height = physPlotH;
    this.glCanvas.style.width = `${plotW}px`;
    this.glCanvas.style.height = `${plotH}px`;
  }

  private initPipelines(): void {
    const rect = this.stageEl.getBoundingClientRect();
    const w = Math.max(100, Math.floor(rect.width || 800));
    const h = Math.max(100, Math.floor(this.fitContainerHeight && rect.height > 0 ? rect.height : this.getTargetHeight()));
    const dpr = Math.min(Math.max(1, typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1), 2);
    this.dims = { width: w, height: h };
    this.backingDpr = dpr;
    this.effectiveDpr = dpr;

    const priceScaleW = this.getPriceScaleWidth(w);
    const timeScaleH = this.getTimeScaleHeight();
    const mainPlotH = this.getMainPlotHeight(h);
    const plotW = Math.max(10, w - priceScaleW);
    const panesTotalH = Math.max(0, h - timeScaleH - mainPlotH);
    this.applyCanvasSizes(w, h, plotW, mainPlotH, dpr);

    const gl = new AuroraGLPipeline();
    gl.onContextLost = () => {
      this.isWebGLSupported = false;
      this.render();
    };
    gl.onContextRestored = () => {
      this.isWebGLSupported = true;
      const layout = this.syncCtrl.buffer.getLayout();
      if (layout.count > 0) gl.uploadCandles(layout.buffer, layout.count);
      this.render();
    };
    if (gl.init(this.glCanvas)) {
      this.glPipeline = gl;
      this.isWebGLSupported = true;
    } else {
      gl.destroy();
      this.isWebGLSupported = false;
    }

    const controller = new GestureKinematicsController(
      {
        onViewportChange: (vp, effectiveDpr) => {
          this.viewport = vp;
          this.effectiveDpr = effectiveDpr;
          this.render();
          this.emit("viewportChange", vp);
          if (
            vp.logicalRange.from < 25 &&
            !controller.isZoomingActive() &&
            this.syncCtrl.buffer.count > 0 &&
            Date.now() - this.lastLoadOlderAt > 1500
          ) {
            const layout = this.syncCtrl.buffer.getLayout();
            this.lastLoadOlderAt = Date.now();
            this.emit("loadOlder", layout.times[0]!);
          }
        },
        onCrosshairMove: (screenX, screenY) => {
          this.pendingCrosshair = { x: screenX, y: screenY };
          if (typeof requestAnimationFrame === "undefined") {
            this.flushCrosshair();
            return;
          }
          if (this.hudRafId == null) {
            this.hudRafId = requestAnimationFrame(() => {
              this.hudRafId = null;
              this.flushCrosshair();
            });
          }
        },
        onFrameStep: (now) => {
          const updated = this.syncCtrl.animator.step(now);
          if (!updated || this.syncCtrl.buffer.count === 0) return false;
          this.syncCtrl.buffer.updateLastCandle(this.syncCtrl.animator.getCurrent());
          this.glPipeline?.updateLastCandle(this.syncCtrl.buffer.data, this.syncCtrl.buffer.count - 1);
          if (this.hud.getHoverData() !== null) {
            const layout = this.syncCtrl.buffer.getLayout();
            this.hud.refreshHoverData(layout.buffer, layout.count, layout.times);
          }
          return true;
        },
      },
      DEFAULT_KINEMATICS,
    );
    controller.attach(this.stageEl);
    controller.setDimensions(w, h, dpr, priceScaleW, timeScaleH, panesTotalH);
    controller.setPriceScaleConfig(this.priceScale);
    this.kinematics = controller;
    this.viewport = controller.getViewportState(dpr);

    if (typeof ResizeObserver !== "undefined") {
      this.resizeObserver = new ResizeObserver((entries) => {
        const entry = entries[0];
        if (!entry) return;
        this.resize(entry.contentRect.width, this.fitContainerHeight ? entry.contentRect.height : undefined);
      });
      this.resizeObserver.observe(this.stageEl);
    }
  }

  private flushCrosshair(): void {
    const pending = this.pendingCrosshair;
    this.pendingCrosshair = null;
    if (!pending || !this.viewport) return;
    const layout = this.syncCtrl.buffer.getLayout();
    this.hud.setPointerPosition(pending.x, pending.y, this.viewport, layout.buffer, layout.count, layout.times);
    this.renderHud();
  }

  private renderScalesAndHud(
    frameBoxes: BoxOverlay[],
    frameSegments: SegmentOverlay[],
    frameLevels: PriceLevel[],
    timeTicks: TimeTick[],
    priceTicks: PriceTick[],
    paneLayouts: PaneLayout[],
    totalPlotH: number,
  ): void {
    if (!this.viewport) return;
    const vp = this.viewport;
    const dpr = this.backingDpr;
    const layout = this.syncCtrl.buffer.getLayout();

    const sCtx = this.scalesCanvas.getContext("2d");
    if (sCtx) {
      sCtx.save();
      sCtx.scale(dpr, dpr);
      sCtx.clearRect(0, 0, this.dims.width, this.dims.height);
      const lastCandle = resolveLiveMarketCandle(this.syncCtrl.buffer, layout.count, this.rawCandles);
      this.scaleRenderer.renderPriceScale(
        sCtx,
        vp,
        this.theme,
        this.decimals,
        lastCandle ? lastCandle.close : null,
        lastCandle ? lastCandle.close >= lastCandle.open : true,
        this.hud.getHoverPrice(),
        frameLevels,
        this.countdown,
        this.syncCtrl.animator.getPulse(),
        { precomputedTicks: priceTicks },
      );
      this.scaleRenderer.renderSubPanePriceScales(sCtx, vp, this.overlays.panes, paneLayouts, this.theme);
      this.scaleRenderer.renderTimeScale(
        sCtx,
        vp,
        layout.times,
        this.theme,
        this.hud.getHoverLogical(),
        this.hud.getCrosshairX(),
        timeTicks,
      );
      sCtx.restore();
    }

    const hCtx = this.hudCanvas.getContext("2d");
    if (hCtx) {
      hCtx.save();
      hCtx.scale(dpr, dpr);
      hCtx.clearRect(0, 0, this.dims.width, this.dims.height);
      this.hud.render(
        hCtx,
        vp,
        this.theme,
        layout.times,
        layout.buffer,
        layout.count,
        frameBoxes,
        totalPlotH,
        frameSegments,
        this.placedLabelRects,
        Boolean(this.kinematics?.isInteracting()),
      );
      if (
        this.drawings.length > 0 ||
        this.activeDragDrawing ||
        this.hoveredDrawing ||
        this.draft ||
        this.measurePreview ||
        this.snapIndicator
      ) {
        renderDrawingHud(hCtx, {
          viewport: vp,
          times: layout.times,
          plotHeight: totalPlotH,
          decimals: this.decimals,
          theme: this.theme,
          drawings: this.drawings,
          selectedDrawingId: this.selectedDrawingId,
          liveDragDrawing: this.activeDragDrawing,
          hoveredDrawing: this.hoveredDrawing,
          draft: this.draft,
          measurePreview: this.measurePreview,
          snapIndicator: this.snapIndicator,
        });
      }
      hCtx.restore();
    }
  }

  private bindStageInteractions(): void {
    this.stageEl.addEventListener("pointerdown", (e) => {
      if (!this.viewport || !this.enableDrawingTools || e.button !== 0) return;
      const rect = this.stageEl.getBoundingClientRect();
      const relX = e.clientX - rect.left;
      const relY = e.clientY - rect.top;
      const plotH = this.getMainPlotHeight(this.dims.height);
      if (relX > this.viewport.dimensions.plotWidth || relY > plotH) return;

      const layout = this.syncCtrl.buffer.getLayout();
      if (this.activeTool === "cursor") {
        const hit = hitTestDrawings(relX, relY, this.drawings, this.viewport, layout.times, plotH);
        if (hit) {
          e.stopPropagation();
          const target = this.drawings.find((d) => d.id === hit.drawingId);
          if (!target) return;
          this.selectedDrawingId = target.id;
          if (!target.locked) {
            const coords = screenPointToChartCoords(relX, relY, this.viewport, layout.times, plotH);
            this.activeDragDrawing = target;
            this.draggingHandle = {
              drawingId: target.id,
              handle: hit.handle,
              anchorStart: { t: coords.time, p: coords.price, original: target },
              pointerId: e.pointerId,
            };
          }
          this.renderHud();
        } else if (this.selectedDrawingId) {
          this.selectedDrawingId = null;
          this.renderHud();
        }
        return;
      }

      if (this.activeTool !== "measure" && this.activeTool !== "path" && this.activeTool !== "brush") {
        e.stopPropagation();
        const coords = screenPointToChartCoords(relX, relY, this.viewport, layout.times, plotH);
        const snapped =
          this.magnetMode !== "off"
            ? snapToCandleBuffer(
                coords.time,
                coords.price,
                relY,
                this.syncCtrl.buffer,
                this.viewport,
                plotH,
                this.magnetMode,
                false,
                this.rawCandles,
              )
            : null;
        const t = snapped ? snapped.time : coords.time;
        const p = snapped ? snapped.price : coords.price;
        this.draft = {
          tool: this.activeTool as DrawingDraftState["tool"],
          t1: t,
          p1: p,
          t2: t,
          p2: p,
        };
        this.renderHud();
      }
    });

    this.stageEl.addEventListener("pointermove", (e) => {
      if (!this.viewport) return;
      const rect = this.stageEl.getBoundingClientRect();
      const relX = e.clientX - rect.left;
      const relY = e.clientY - rect.top;
      const plotH = this.getMainPlotHeight(this.dims.height);
      const layout = this.syncCtrl.buffer.getLayout();

      if (this.draggingHandle && this.activeDragDrawing) {
        const coords = screenPointToChartCoords(relX, relY, this.viewport, layout.times, plotH);
        const resolved = e.shiftKey && this.draggingHandle.anchorStart
          ? resolveAngleLockedCoords(
              this.draggingHandle.anchorStart.t,
              this.draggingHandle.anchorStart.p,
              relX,
              relY,
              this.viewport,
              layout.times,
              plotH,
            )
          : coords;
        this.activeDragDrawing = applyDrawingHandleDrag(
          this.activeDragDrawing,
          this.draggingHandle.handle,
          resolved.time,
          resolved.price,
          this.draggingHandle.anchorStart,
        );
        this.renderHud();
        return;
      }

      if (this.draft) {
        const coords = screenPointToChartCoords(relX, relY, this.viewport, layout.times, plotH);
        this.draft = { ...this.draft, t2: coords.time, p2: coords.price };
        this.renderHud();
        return;
      }

      if (this.enableDrawingTools && this.activeTool === "cursor") {
        const hit = hitTestDrawings(relX, relY, this.drawings, this.viewport, layout.times, plotH);
        if ((hit?.drawingId ?? null) !== (this.hoveredDrawing?.drawingId ?? null) || hit?.handle !== this.hoveredDrawing?.handle) {
          this.hoveredDrawing = hit;
          this.stageEl.style.cursor = getDrawingHoverCursor(hit, this.drawings);
          this.renderHud();
        }
      }
    });

    this.stageEl.addEventListener("pointerup", () => {
      if (this.draggingHandle && this.activeDragDrawing) {
        const committed = this.activeDragDrawing;
        this.draggingHandle = null;
        this.activeDragDrawing = null;
        this.setDrawings(this.drawings.map((d) => (d.id === committed.id ? committed : d)));
        return;
      }
      if (this.draft) {
        const d = this.draft;
        this.draft = null;
        if (d.tool !== "measure" && (Math.abs(d.t2 - d.t1) > 0 || Math.abs(d.p2 - d.p1) > 0)) {
          const base: ChartDrawing = {
            id: `${d.tool}-${Date.now()}`,
            type: d.tool,
            t1: d.t1,
            p1: d.p1,
            t2: d.t2,
            p2: d.p2,
          };
          if (d.tool === "position_long" || d.tool === "position_short") {
            const priceSpan = this.viewport
              ? Math.abs(this.viewport.priceRange.max - this.viewport.priceRange.min)
              : Math.max(1, Math.abs(d.p1) * 0.02);
            const rr = createDefaultRiskRewardLevels(d.tool, d.p1, d.p2, priceSpan);
            base.stopPrice = rr.stopPrice;
            base.targetPrice = rr.targetPrice;
          }
          this.setDrawings([...this.drawings, base]);
        }
        this.activeTool = "cursor";
        this.renderHud();
      }
    });

    this.stageEl.addEventListener("contextmenu", (e) => {
      e.preventDefault();
      if (!this.viewport) return;
      const rect = this.stageEl.getBoundingClientRect();
      const relX = e.clientX - rect.left;
      const relY = e.clientY - rect.top;
      const plotH = this.getMainPlotHeight(this.dims.height);
      const layout = this.syncCtrl.buffer.getLayout();
      const logical = screenXToLogical(relX, this.viewport.logicalRange, this.viewport.dimensions.plotWidth);
      const barIndex = Math.round(logical);
      const timeSec =
        barIndex >= 0 && barIndex < layout.times.length ? layout.times[barIndex]! : null;
      const price = relY <= plotH ? screenYToPrice(relY, this.viewport.priceRange, plotH) : null;
      const hit = this.enableDrawingTools
        ? hitTestDrawings(relX, relY, this.drawings, this.viewport, layout.times, plotH)
        : null;
      this.emit("contextMenu", {
        x: relX,
        y: relY,
        clientX: e.clientX,
        clientY: e.clientY,
        price,
        timeSec,
        barIndex,
        drawingId: hit?.drawingId ?? null,
      });
    });

    this.stageEl.addEventListener("click", (e) => {
      if (this.timelineMarkHits.length === 0) return;
      const rect = this.stageEl.getBoundingClientRect();
      const relX = e.clientX - rect.left;
      const relY = e.clientY - rect.top;
      for (const hit of this.timelineMarkHits) {
        if (Math.hypot(relX - hit.x, relY - hit.y) <= hit.radius + 6) {
          this.emit("markClick", hit.marks);
          return;
        }
      }
    });
  }
}

/**
 * Primary headless factory for mounting Aurora charts into any DOM container.
 */
export function createChart(container: HTMLElement, options: ChartEngineOptions = {}): ChartEngine {
  return new ChartEngine(container, options);
}
