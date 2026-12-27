import {
  DEFAULT_PRICE_SCALE_CONFIG,
  DEFAULT_KINEMATICS,
  type KinematicsConfig,
  type LogicalRange,
  type PriceRange,
  type PriceScaleConfig,
  type ViewportState,
} from "./types";
import { calculateVisiblePriceRange } from "./spatial-math";

export interface KinematicsCallbacks {
  onViewportChange: (viewport: ViewportState, effectiveDpr: number) => void;
  onCrosshairMove?: (screenX: number | null, screenY: number | null) => void;
  onPrefetchNeeded?: (projectedLogicalIndex: number) => void;
  onFrameStep?: (now: number) => boolean;
}

export function normalizeWheelDeltaPx(delta: number, deltaMode: number): number {
  if (deltaMode === 1) return delta * 16; // DOM_DELTA_LINE
  if (deltaMode === 2) return delta * 400; // DOM_DELTA_PAGE
  return delta;
}

export class GestureKinematicsController {
  private element: HTMLElement | null = null;
  private config: KinematicsConfig;
  private callbacks: KinematicsCallbacks;

  // Viewport state
  private logicalRange: LogicalRange = { from: 0, to: 100 };
  private targetLogicalRange: LogicalRange = { from: 0, to: 100 };
  private priceRange: PriceRange = { min: 0, max: 100 };
  private targetPriceRange: PriceRange = { min: 0, max: 100 };

  // Candle data reference for auto-scaling
  private candleData: Float32Array = new Float32Array(0);
  private candleCount: number = 0;
  private candleStride: number = 8;
  private readonly priceBlockSize: number = 64;
  private priceBlockHighs: Float32Array = new Float32Array(0);
  private priceBlockLows: Float32Array = new Float32Array(0);
  private priceBlockCount: number = 0;
  private priceBlocksDirty: boolean = true;

  // Kinematic state
  private isDragging: boolean = false;
  private lastPointerX: number = 0;
  private lastPointerY: number = 0;
  private lastPointerTime: number = 0;
  private velocityX: number = 0; // px/s
  private rafId: number | null = null;
  private lastRafTime: number = 0;

  // Multi-touch tracking for pinch-to-zoom & touch scrub
  private activePointers = new Map<number, { x: number; y: number }>();
  private initialPinchDistance: number = 0;
  private initialPinchSpan: number = 0;
  private pinchAnchorRatio: number = 0.5;
  private pinchAnchorLogical: number = 0;
  private touchHoldTimer: ReturnType<typeof setTimeout> | null = null;
  private touchDownX: number = 0;
  private touchDownY: number = 0;
  private hasTouchMoved: boolean = false;
  private isTouchScrubbing: boolean = false;

  // Interactive right price-scale vertical zoom & manual vertical pan
  private isScalingPrice: boolean = false;
  private isScalingTime: boolean = false;
  private isPanPaused: boolean = false;
  private manualPriceZoom: number = 1;
  private manualPriceOffset: number = 0;
  private lastTimeScaleAnchor: number = 0.75;
  private priceScaleConfig: Required<PriceScaleConfig> = {
    ...DEFAULT_PRICE_SCALE_CONFIG,
  };

  // Dimensions
  private width: number = 800;
  private height: number = 500;
  private priceScaleWidth: number = 65;
  private timeScaleHeight: number = 26;
  private panesHeight: number = 0;
  private dpr: number = 1;
  private hasMeasuredDimensions: boolean = false;
  private isFlinging: boolean = false;
  private isZooming: boolean = false;
  private dragDeltaBars: number = 0;
  private hasDirtyPriceOffset: boolean = false;
  private dirtyTargetPriceRange: boolean = false;
  private zoomAnchorRatio: number | null = null;
  private zoomAnchorLogical: number = 0;
  private edgePanVelocityPx: number = 0;
  private velocitySamples: Array<{ t: number; x: number }> = [];
  private needsRender: boolean = true;
  private cachedRect: DOMRect | null = null;
  private lastLiveAnimRenderAt: number = 0;
  private lastFrameAnimWasActive: boolean = false;

  constructor(callbacks: KinematicsCallbacks, config: Partial<KinematicsConfig> = {}) {
    this.callbacks = callbacks;
    this.config = { ...DEFAULT_KINEMATICS, ...config };
  }

  private invalidateRect = (): void => {
    this.cachedRect = null;
  };

  private getElementRect(forceRefresh = false): DOMRect | null {
    if (!this.element) return null;
    if (!forceRefresh && this.cachedRect) {
      return this.cachedRect;
    }
    this.cachedRect = this.element.getBoundingClientRect();
    return this.cachedRect;
  }

  private emitHoverAtPointer(e: PointerEvent): void {
    if (!this.element || !this.callbacks.onCrosshairMove) return;
    const rect = this.getElementRect(false);
    if (!rect) return;
    const relX = e.clientX - rect.left;
    const relY = e.clientY - rect.top;
    if (relX >= 0 && relX <= this.width && relY >= 0 && relY <= this.height) {
      this.callbacks.onCrosshairMove(relX, relY);
    } else {
      this.callbacks.onCrosshairMove(null, null);
    }
  }

  public isActivelyDragging(): boolean {
    return this.isDragging || this.isScalingPrice || this.isScalingTime;
  }

  public isZoomingActive(): boolean {
    return this.isZooming;
  }

  public isInteracting(): boolean {
    return (
      this.isDragging ||
      this.isFlinging ||
      this.isScalingPrice ||
      this.isScalingTime ||
      this.isZooming
    );
  }

  public attach(element: HTMLElement): void {
    this.element = element;
    this.cachedRect = null;

    // Passive false to allow preventDefault on wheel/touch
    element.addEventListener("pointerdown", this.onPointerDown);
    element.addEventListener("pointerleave", this.onPointerLeave);
    if (typeof window !== "undefined") {
      window.addEventListener("pointermove", this.onPointerMove, { passive: true });
      window.addEventListener("pointerup", this.onPointerUp);
      window.addEventListener("pointercancel", this.onPointerUp);
      window.addEventListener("blur", this.onWindowBlur);
      window.addEventListener("resize", this.invalidateRect, { passive: true });
      window.addEventListener("scroll", this.invalidateRect, { passive: true, capture: true });
    }
    element.addEventListener("wheel", this.onWheel, { passive: false });

    this.startLoop();
    this.step(performance.now());
  }

  public detach(): void {
    this.clearTouchHoldTimer();
    this.cachedRect = null;
    if (this.element) {
      this.element.removeEventListener("pointerdown", this.onPointerDown);
      this.element.removeEventListener("pointerleave", this.onPointerLeave);
      this.element.removeEventListener("wheel", this.onWheel);
      this.element = null;
    }
    if (typeof window !== "undefined") {
      window.removeEventListener("pointermove", this.onPointerMove);
      window.removeEventListener("pointerup", this.onPointerUp);
      window.removeEventListener("pointercancel", this.onPointerUp);
      window.removeEventListener("blur", this.onWindowBlur);
      window.removeEventListener("resize", this.invalidateRect);
      window.removeEventListener("scroll", this.invalidateRect, { capture: true });
    }

    this.stopLoop();
  }

  public setCandleData(data: Float32Array, count: number, stride: number = 8): void {
    const sameBuffer =
      !this.priceBlocksDirty &&
      data === this.candleData &&
      count === this.candleCount &&
      stride === this.candleStride &&
      this.priceBlockCount > 0;

    this.candleData = data;
    this.candleCount = count;
    this.candleStride = stride;
    if (sameBuffer) {
      this.refreshLastPriceBlock();
    } else {
      this.priceBlocksDirty = true;
    }
    this.updateTargetPriceRange();
    this.needsRender = true;
    this.wakeUp();
  }
  public setDimensions(
    width: number,
    height: number,
    dpr: number,
    priceScaleWidth = 65,
    timeScaleHeight = 26,
    panesHeight = 0,
    options?: { silent?: boolean; preserveBarSpacing?: boolean; preservePriceRange?: boolean },
  ): void {
    const prevPlotWidth = this.getPlotWidth();
    const prevHeight = this.height;
    const wasMeasured = this.hasMeasuredDimensions;
    this.width = width;
    this.height = height;
    this.dpr = dpr;
    this.priceScaleWidth = priceScaleWidth;
    this.timeScaleHeight = timeScaleHeight;
    this.panesHeight = Math.max(0, panesHeight);
    this.hasMeasuredDimensions = true;
    this.cachedRect = null;

    const nextPlotWidth = this.getPlotWidth();
    if (
      options?.preserveBarSpacing &&
      wasMeasured &&
      prevPlotWidth > 10 &&
      nextPlotWidth > 10 &&
      nextPlotWidth !== prevPlotWidth
    ) {
      const scale = nextPlotWidth / prevPlotWidth;
      const prevSpan = Math.max(1, this.logicalRange.to - this.logicalRange.from);
      const prevTargetSpan = Math.max(1, this.targetLogicalRange.to - this.targetLogicalRange.from);
      const maxSpan = Math.max(500, this.candleCount + 200, prevSpan, prevTargetSpan);
      const nextSpan = Math.min(maxSpan, Math.max(8, prevSpan * scale));
      this.logicalRange = {
        from: this.logicalRange.to - nextSpan,
        to: this.logicalRange.to,
      };
      const nextTargetSpan = Math.min(maxSpan, Math.max(8, prevTargetSpan * scale));
      this.targetLogicalRange = {
        from: this.targetLogicalRange.to - nextTargetSpan,
        to: this.targetLogicalRange.to,
      };
      this.zoomAnchorRatio = null;
      const isUninitializedPrice = this.priceRange.min === 0 && this.priceRange.max === 100;
      if (!options?.preservePriceRange || isUninitializedPrice) {
        this.updateTargetPriceRange();
      }
    } else if (
      wasMeasured &&
      height !== prevHeight &&
      ((this.priceScaleConfig.topInsetPx ?? 0) > 0 ||
        (this.priceScaleConfig.bottomInsetPx ?? 0) > 0) &&
      !options?.preservePriceRange
    ) {
      this.updateTargetPriceRange();
    }

    if (!options?.silent) {
      this.needsRender = true;
      this.wakeUp();
    }
  }

  public setPriceScaleConfig(config?: PriceScaleConfig): void {
    this.priceScaleConfig = {
      ...DEFAULT_PRICE_SCALE_CONFIG,
      ...config,
      scaleMargins: {
        ...DEFAULT_PRICE_SCALE_CONFIG.scaleMargins,
        ...config?.scaleMargins,
      },
    };
    this.applyScaleFlags(this.priceRange);
    this.applyScaleFlags(this.targetPriceRange);
    this.updateTargetPriceRange();
    this.needsRender = true;
    this.wakeUp();
  }

  private applyScaleFlags(range: PriceRange): PriceRange {
    if (this.priceScaleConfig.invertScale) {
      range.inverted = true;
    } else {
      delete range.inverted;
    }
    if (this.priceScaleConfig.mode === "logarithmic") {
      range.isLog = true;
    } else {
      delete range.isLog;
    }
    return range;
  }

  public setRange(range: LogicalRange, immediate = false): void {
    this.zoomAnchorRatio = null;
    this.targetLogicalRange = { ...range };
    if (immediate) {
      this.logicalRange = { ...range };
      this.isZooming = false;
    }
    this.updateTargetPriceRange();
    this.needsRender = true;
    this.wakeUp();
  }

  public shiftRange(deltaBars: number): void {
    if (!Number.isFinite(deltaBars) || deltaBars === 0) return;
    this.logicalRange.from += deltaBars;
    this.logicalRange.to += deltaBars;
    this.targetLogicalRange.from += deltaBars;
    this.targetLogicalRange.to += deltaBars;
    if (this.zoomAnchorRatio !== null) {
      this.zoomAnchorLogical += deltaBars;
    }
    if (this.activePointers.size === 2) {
      this.pinchAnchorLogical += deltaBars;
    }
    this.updateTargetPriceRange();
    this.needsRender = true;
    this.wakeUp();
  }
  public getPlotWidth(): number {
    return Math.max(10, this.width - this.priceScaleWidth);
  }

  public getPlotHeight(): number {
    return Math.max(10, this.height - this.timeScaleHeight - this.panesHeight);
  }

  public getLogicalRange(): LogicalRange {
    return { ...this.logicalRange };
  }

  public getPriceRange(): PriceRange {
    return { ...this.priceRange };
  }

  public syncPriceRangeForHeight(range: PriceRange, easeToTarget = true): void {
    this.priceRange = this.applyScaleFlags({ ...range });
    if (easeToTarget) {
      this.updateTargetPriceRange();
      this.needsRender = true;
      this.wakeUp();
    } else {
      this.targetPriceRange = { ...this.priceRange };
    }
  }

  public getViewportState(effectiveDpr = this.dpr): ViewportState {
    const plotWidth = this.getPlotWidth();
    const plotHeight = this.getPlotHeight();
    let basePrice: number | undefined;
    if (this.candleCount > 0) {
      const firstVis = Math.max(0, Math.min(this.candleCount - 1, Math.floor(this.logicalRange.from)));
      basePrice = this.candleData[firstVis * this.candleStride + 2];
    }
    return {
      logicalRange: { ...this.logicalRange },
      priceRange: { ...this.priceRange },
      targetPriceRange: { ...this.targetPriceRange },
      dimensions: {
        width: this.width,
        height: this.height,
        dpr: effectiveDpr,
        priceScaleWidth: this.priceScaleWidth,
        timeScaleHeight: this.timeScaleHeight,
        plotWidth,
        plotHeight,
      },
      subPanes: [],
      priceScale: this.priceScaleConfig,
      basePrice,
    };
  }

  public isManualScaled(): boolean {
    return (
      this.manualPriceZoom !== 1 ||
      this.manualPriceOffset !== 0 ||
      this.priceScaleConfig.autoScale === false
    );
  }

  public setPanPaused(paused: boolean): void {
    this.isPanPaused = paused;
    if (paused) {
      this.isDragging = false;
      this.isFlinging = false;
      this.velocityX = 0;
      this.velocitySamples = [];
      this.dragDeltaBars = 0;
    }
  }

  public setEdgePanVelocity(pxPerSec: number): void {
    const clamped = Number.isFinite(pxPerSec)
      ? Math.max(-1400, Math.min(1400, pxPerSec))
      : 0;
    if (this.edgePanVelocityPx === clamped) return;
    this.edgePanVelocityPx = clamped;
    if (clamped !== 0) {
      this.zoomAnchorRatio = null;
      this.needsRender = true;
      this.wakeUp();
    }
  }

  public getInteractionZone(relX: number, relY: number): "plot" | "price-scale" | "time-scale" {
    const plotW = this.getPlotWidth();
    const totalPlotH = this.height - this.timeScaleHeight;
    if (relX >= plotW && relX <= this.width && relY >= 0 && relY <= totalPlotH) {
      return "price-scale";
    }
    if (relX >= 0 && relX < plotW && relY > totalPlotH && relY <= this.height) {
      return "time-scale";
    }
    return "plot";
  }

  public panByBars(deltaBars: number): void {
    this.zoomAnchorRatio = null;
    this.targetLogicalRange = {
      from: this.targetLogicalRange.from + deltaBars,
      to: this.targetLogicalRange.to + deltaBars,
    };
    this.updateTargetPriceRange();
    this.needsRender = true;
    this.wakeUp();
  }

  public zoomByFactor(factor: number, anchorRatio = 0.75): void {
    this.zoomAnchorRatio = null;
    const currentSpan = this.targetLogicalRange.to - this.targetLogicalRange.from;
    const newSpan = Math.max(6, Math.min(3000, currentSpan * factor));
    const clampedAnchor = Math.max(0, Math.min(1, anchorRatio));
    const anchorLogical = this.targetLogicalRange.from + clampedAnchor * currentSpan;
    this.targetLogicalRange = {
      from: anchorLogical - clampedAnchor * newSpan,
      to: anchorLogical + (1 - clampedAnchor) * newSpan,
    };
    this.updateTargetPriceRange();
    this.needsRender = true;
    this.wakeUp();
  }

  public resetPriceScale(): void {
    this.manualPriceZoom = 1;
    this.manualPriceOffset = 0;
    this.priceScaleConfig.autoScale = true;
    this.updateTargetPriceRange();
    this.needsRender = true;
    this.wakeUp();
  }

  private clearTouchHoldTimer(): void {
    if (this.touchHoldTimer !== null) {
      clearTimeout(this.touchHoldTimer);
      this.touchHoldTimer = null;
    }
  }

  private onPointerLeave = (e: PointerEvent): void => {
    if (e.pointerType !== "touch" && this.callbacks.onCrosshairMove) {
      this.callbacks.onCrosshairMove(null, null);
    }
  };

  private onWindowBlur = (): void => {
    this.clearTouchHoldTimer();
    this.activePointers.clear();
    this.isDragging = false;
    this.isScalingPrice = false;
    this.isScalingTime = false;
    this.isTouchScrubbing = false;
    this.hasTouchMoved = false;
    this.velocityX = 0;
    this.velocitySamples = [];
  };

  private onPointerDown = (e: PointerEvent): void => {
    if (e.button !== 0 && e.pointerType === "mouse") return; // Left mouse button only

    // Mouse only ever has one pointer; prune stale entries from missed pointerup/cancel
    // so a chart pane can never get stuck in pinch-zoom mode.
    if (e.pointerType === "mouse") {
      this.activePointers.clear();
    }

    this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (this.activePointers.size === 1) {
      const rect = this.getElementRect(true);
      if (rect) {
        const relX = e.clientX - rect.left;
        const relY = e.clientY - rect.top;
        const zone = this.getInteractionZone(relX, relY);
        if (zone === "price-scale") {
          this.isScalingPrice = true;
          this.isScalingTime = false;
          this.isDragging = false;
          this.isFlinging = false;
          this.isZooming = false;
          this.lastPointerY = e.clientY;
          this.velocityX = 0;
          this.velocitySamples = [];
          this.clearTouchHoldTimer();
          if (e.pointerType !== "touch") {
            this.callbacks.onCrosshairMove?.(null, null);
          }
          this.wakeUp();
          return;
        }
        if (zone === "time-scale") {
          this.isScalingTime = true;
          this.isScalingPrice = false;
          this.isDragging = false;
          this.isFlinging = false;
          this.isZooming = false;
          this.zoomAnchorRatio = null;
          this.lastPointerX = e.clientX;
          this.velocityX = 0;
          this.velocitySamples = [];
          // Anchor near right edge if latest candle is visible, otherwise center
          this.lastTimeScaleAnchor =
            this.candleCount > 0 && this.logicalRange.to >= this.candleCount - 4 ? 0.88 : 0.5;
          this.clearTouchHoldTimer();
          if (e.pointerType !== "touch") {
            this.callbacks.onCrosshairMove?.(null, null);
          }
          this.wakeUp();
          return;
        }
      }

      if (this.isPanPaused || e.shiftKey || e.ctrlKey || e.metaKey) {
        return;
      }

      this.isDragging = true;
      this.isFlinging = false;
      this.isZooming = false;
      this.zoomAnchorRatio = null;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      const now = performance.now();
      this.lastPointerTime = now;
      this.velocityX = 0;
      this.velocitySamples = [{ t: now, x: e.clientX }];
      if (e.pointerType !== "touch") {
        this.callbacks.onCrosshairMove?.(null, null);
      }

      if (e.pointerType === "touch") {
        this.touchDownX = e.clientX;
        this.touchDownY = e.clientY;
        this.hasTouchMoved = false;
        this.isTouchScrubbing = false;
        this.clearTouchHoldTimer();
        const downClientX = e.clientX;
        const downClientY = e.clientY;
        this.touchHoldTimer = setTimeout(() => {
          this.touchHoldTimer = null;
          if (this.activePointers.size === 1 && !this.hasTouchMoved && this.element) {
            this.isTouchScrubbing = true;
            this.isDragging = false;
            this.velocityX = 0;
            const touchRect = this.getElementRect(false);
            if (touchRect) {
              this.callbacks.onCrosshairMove?.(
                downClientX - touchRect.left,
                downClientY - touchRect.top,
              );
            }
          }
        }, 280);
      }

      this.wakeUp();
    } else if (this.activePointers.size === 2) {
      // Begin pinch anchored at midpoint between the two fingers
      this.clearTouchHoldTimer();
      this.isTouchScrubbing = false;
      this.isScalingPrice = false;
      this.isDragging = true;
      this.zoomAnchorRatio = null;
      const pts = Array.from(this.activePointers.values());
      const p1 = pts[0]!;
      const p2 = pts[1]!;
      this.initialPinchDistance = Math.hypot(p2.x - p1.x, p2.y - p1.y);
      this.initialPinchSpan = this.logicalRange.to - this.logicalRange.from;
      const plotWidth = this.getPlotWidth();
      const rect = this.getElementRect(true);
      const midRelX = rect ? ((p1.x + p2.x) / 2 - rect.left) : plotWidth / 2;
      this.pinchAnchorRatio = Math.max(0, Math.min(1, midRelX / plotWidth));
      this.pinchAnchorLogical = this.logicalRange.from + this.pinchAnchorRatio * this.initialPinchSpan;
      this.wakeUp();
    }
  };

  private onPointerMove = (e: PointerEvent): void => {
    if (
      e.pointerType === "mouse" &&
      e.buttons === 0 &&
      (this.isDragging || this.isScalingPrice || this.isScalingTime)
    ) {
      this.onWindowBlur();
    }

    if (this.activePointers.has(e.pointerId)) {
      this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }

    if (this.isScalingPrice) {
      const dy = e.clientY - this.lastPointerY;
      this.lastPointerY = e.clientY;
      this.manualPriceZoom = Math.max(0.25, Math.min(4.0, this.manualPriceZoom * Math.exp(dy * 0.005)));
      this.updateTargetPriceRange();
      this.priceRange = { ...this.targetPriceRange };
      this.needsRender = true;
      this.wakeUp();
      return;
    }

    if (this.isScalingTime) {
      const dx = e.clientX - this.lastPointerX;
      this.lastPointerX = e.clientX;
      const factor = Math.exp(-dx * 0.005);
      const currentSpan = this.logicalRange.to - this.logicalRange.from;
      const newSpan = Math.max(6, Math.min(3000, currentSpan * factor));
      const anchor = this.lastTimeScaleAnchor;
      const anchorLogical = this.logicalRange.from + anchor * currentSpan;
      this.logicalRange.from = anchorLogical - anchor * newSpan;
      this.logicalRange.to = anchorLogical + (1 - anchor) * newSpan;
      this.targetLogicalRange = { ...this.logicalRange };
      this.updateTargetPriceRange();
      this.needsRender = true;
      this.wakeUp();
      return;
    }

    if (e.pointerType === "touch") {
      if (this.activePointers.size === 1 && !this.isTouchScrubbing && !this.hasTouchMoved) {
        if (Math.hypot(e.clientX - this.touchDownX, e.clientY - this.touchDownY) >= 8) {
          this.hasTouchMoved = true;
          this.clearTouchHoldTimer();
        }
      }
      if (this.isTouchScrubbing && this.activePointers.size === 1) {
        if (this.element && this.callbacks.onCrosshairMove) {
          const rect = this.getElementRect(false);
          if (rect) {
            this.callbacks.onCrosshairMove(e.clientX - rect.left, e.clientY - rect.top);
          }
        }
        return;
      }
    } else if (
      this.element &&
      this.callbacks.onCrosshairMove &&
      !this.isDragging &&
      !this.isScalingPrice &&
      !this.isScalingTime
    ) {
      // Mouse / pen hover crosshair (suppressed while actively dragging/scaling)
      this.emitHoverAtPointer(e);
    }

    if (!this.isDragging) return;
    this.wakeUp();

    if (this.activePointers.size === 2) {
      // Multi-touch pinch zoom applied immediately around midpoint
      const pts = Array.from(this.activePointers.values());
      const p1 = pts[0]!;
      const p2 = pts[1]!;
      const currentDist = Math.hypot(p2.x - p1.x, p2.y - p1.y);
      if (this.initialPinchDistance > 10 && currentDist > 10) {
        const factor = this.initialPinchDistance / currentDist;
        const newSpan = Math.max(6, Math.min(2000, this.initialPinchSpan * factor));
        const from = this.pinchAnchorLogical - this.pinchAnchorRatio * newSpan;
        const to = from + newSpan;
        this.logicalRange.from = from;
        this.logicalRange.to = to;
        this.targetLogicalRange.from = from;
        this.targetLogicalRange.to = to;
        this.updateTargetPriceRange();
        this.priceRange = { ...this.targetPriceRange };
        this.needsRender = true;
      }
      return;
    }

    const now = performance.now();
    const dx = e.clientX - this.lastPointerX;
    const dy = e.clientY - this.lastPointerY;

    const plotWidth = this.getPlotWidth();
    const span = this.logicalRange.to - this.logicalRange.from;
    const barsPerPx = span / plotWidth;

    // Accumulate drag delta for RAF step
    const deltaBars = -dx * barsPerPx;
    this.dragDeltaBars += deltaBars;

    // Vertical price panning when Y-scale is manually unlocked/zoomed
    if (this.isManualScaled() && dy !== 0) {
      const plotH = this.getPlotHeight();
      const sign = this.priceScaleConfig.invertScale ? -1 : 1;
      if (this.priceScaleConfig.autoScale === false) {
        const pSpan = Math.max(1e-8, this.priceRange.max - this.priceRange.min);
        const dp = sign * (dy / Math.max(10, plotH)) * pSpan;
        if (!this.priceScaleConfig.mode || this.priceScaleConfig.mode !== "logarithmic" || this.priceRange.min + dp > 0) {
          this.priceRange.min += dp;
          this.priceRange.max += dp;
          this.targetPriceRange.min = this.priceRange.min;
          this.targetPriceRange.max = this.priceRange.max;
        }
      } else {
        const pSpan = Math.max(1e-8, this.priceRange.max - this.priceRange.min);
        this.manualPriceOffset += sign * (dy / Math.max(10, plotH)) * pSpan;
      }
      this.hasDirtyPriceOffset = true;
    }

    this.needsRender = true;

    const lastSample = this.velocitySamples[this.velocitySamples.length - 1];
    if (!lastSample || now - lastSample.t >= 1.5) {
      this.velocitySamples.push({ t: now, x: e.clientX });
      const cutoff = now - 80;
      while (this.velocitySamples.length > 2 && this.velocitySamples[0]!.t < cutoff) {
        this.velocitySamples.shift();
      }
      if (this.velocitySamples.length >= 2) {
        const oldest = this.velocitySamples[0]!;
        const newest = this.velocitySamples[this.velocitySamples.length - 1]!;
        const spanSec = (newest.t - oldest.t) / 1000;
        if (spanSec >= 0.006) {
          const rawV = (newest.x - oldest.x) / spanSec;
          const cap = this.config.panMaxFlingVelocity;
          this.velocityX = Math.max(-cap, Math.min(cap, rawV));
        }
      }
      this.lastPointerTime = now;
    }

    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
  };

  private onPointerUp = (e: PointerEvent): void => {
    const wasTwoPointers = this.activePointers.size === 2;
    this.activePointers.delete(e.pointerId);
    this.clearTouchHoldTimer();

    if ((this.isScalingPrice || this.isScalingTime) && this.activePointers.size === 0) {
      this.isScalingPrice = false;
      this.isScalingTime = false;
      this.needsRender = true;
      this.wakeUp();
      if (e.pointerType !== "touch") {
        this.emitHoverAtPointer(e);
      }
      return;
    }

    // Transition smoothly from 2-finger pinch to 1-finger pan without jumping
    if (wasTwoPointers && this.activePointers.size === 1) {
      const remaining = Array.from(this.activePointers.values())[0]!;
      this.lastPointerX = remaining.x;
      this.lastPointerY = remaining.y;
      const now = performance.now();
      this.lastPointerTime = now;
      this.velocityX = 0;
      this.velocitySamples = [{ t: now, x: remaining.x }];
      this.dragDeltaBars = 0;
      return;
    }

    if (e.pointerType === "touch" && this.activePointers.size === 0) {
      this.isTouchScrubbing = false;
      this.hasTouchMoved = false;
      this.callbacks.onCrosshairMove?.(null, null);
    }

    if (this.activePointers.size === 0 && this.isDragging) {
      this.isDragging = false;

      const now = performance.now();
      // Nếu con trỏ đứng yên quá 60ms trước khi nhả chuột, xóa vận tốc (đây là dừng chủ động, không phải fling)
      if (now - this.lastPointerTime > 60) {
        this.velocityX = 0;
      }

      // Check for fling release
      const absV = Math.abs(this.velocityX);
      if (this.config.panMomentum && absV >= this.config.panMinFlingVelocity) {
        // Clamp to max fling velocity
        const sign = Math.sign(this.velocityX);
        this.velocityX = sign * Math.min(absV, this.config.panMaxFlingVelocity);
        this.isFlinging = true;
        this.wakeUp();
        if (this.callbacks.onPrefetchNeeded) {
          const plotWidth = this.getPlotWidth();
          const span = this.logicalRange.to - this.logicalRange.from;
          const barsPerPx = span / plotWidth;
          const projectedPx = this.velocityX / this.config.panFriction;
          const projectedDeltaBars = -projectedPx * barsPerPx;
          this.callbacks.onPrefetchNeeded(this.logicalRange.to + projectedDeltaBars);
        }
      } else {
        this.velocityX = 0;
        this.isFlinging = false;
        this.needsRender = true;
        this.wakeUp();
      }
      if (e.pointerType !== "touch") {
        this.emitHoverAtPointer(e);
      }
    }
  };

  private onWheel = (e: WheelEvent): void => {
    e.preventDefault();

    const rect = this.getElementRect(false);
    if (!rect) return;
    this.isFlinging = false;
    this.velocityX = 0;
    const plotWidth = this.getPlotWidth();
    const mouseX = Math.max(0, Math.min(plotWidth, e.clientX - rect.left));
    const normDeltaX = normalizeWheelDeltaPx(e.deltaX, e.deltaMode ?? 0);
    const normDeltaY = normalizeWheelDeltaPx(e.deltaY, e.deltaMode ?? 0);

    // Trackpad two-finger horizontal panning (eased smoothly via targetLogicalRange)
    if (Math.abs(normDeltaX) > Math.abs(normDeltaY) && !e.ctrlKey) {
      this.zoomAnchorRatio = null;
      const span = this.targetLogicalRange.to - this.targetLogicalRange.from;
      const barsPerPx = span / plotWidth;
      const deltaBars = normDeltaX * barsPerPx;

      this.targetLogicalRange.from += deltaBars;
      this.targetLogicalRange.to += deltaBars;
      if (!this.config.zoomEasing) {
        this.logicalRange.from = this.targetLogicalRange.from;
        this.logicalRange.to = this.targetLogicalRange.to;
        this.isZooming = false;
      } else {
        this.isZooming = true;
      }
      this.dirtyTargetPriceRange = true;
      this.needsRender = true;
      this.wakeUp();
      return;
    }

    // Cursor-locked exponential zoom
    const zoomIntensity = e.ctrlKey ? 0.012 : 0.0018;
    const clampedDeltaY = Math.max(-450, Math.min(450, normDeltaY));
    const factor = Math.exp(clampedDeltaY * zoomIntensity);
    const currentSpan = this.logicalRange.to - this.logicalRange.from;
    const targetSpan = this.targetLogicalRange.to - this.targetLogicalRange.from;
    const newSpan = Math.max(6, Math.min(3000, targetSpan * factor));
    if (Math.abs(newSpan - targetSpan) <= 1e-6) {
      return;
    }

    const anchorRatio = mouseX / plotWidth;
    // Pin exact bar currently under the cursor so rapid zooms never drift sideways
    const anchorLogical =
      this.zoomAnchorRatio !== null && Math.abs(this.zoomAnchorRatio - anchorRatio) < 0.002
        ? this.zoomAnchorLogical
        : this.logicalRange.from + anchorRatio * currentSpan;

    this.zoomAnchorRatio = anchorRatio;
    this.zoomAnchorLogical = anchorLogical;
    this.targetLogicalRange.from = anchorLogical - anchorRatio * newSpan;
    this.targetLogicalRange.to = this.targetLogicalRange.from + newSpan;

    if (!this.config.zoomEasing) {
      this.logicalRange.from = this.targetLogicalRange.from;
      this.logicalRange.to = this.targetLogicalRange.to;
      this.zoomAnchorRatio = null;
      this.isZooming = false;
    } else {
      this.isZooming = true;
    }

    this.dirtyTargetPriceRange = true;
    this.needsRender = true;
    this.wakeUp();
  };

  private rebuildPriceBlocks(): void {
    const count = this.candleCount;
    const stride = this.candleStride;
    const data = this.candleData;
    const blockSize = this.priceBlockSize;
    const neededBlocks = Math.ceil(count / blockSize);
    if (this.priceBlockHighs.length < neededBlocks) {
      this.priceBlockHighs = new Float32Array(neededBlocks);
      this.priceBlockLows = new Float32Array(neededBlocks);
    }
    for (let b = 0; b < neededBlocks; b++) {
      const start = b * blockSize;
      const end = Math.min(count, start + blockSize);
      let bHigh = -Infinity;
      let bLow = Infinity;
      for (let i = start; i < end; i++) {
        const high = data[i * stride + 3]!;
        const low = data[i * stride + 4]!;
        if (high > bHigh) bHigh = high;
        if (low < bLow) bLow = low;
      }
      this.priceBlockHighs[b] = bHigh;
      this.priceBlockLows[b] = bLow;
    }
    this.priceBlockCount = neededBlocks;
    this.priceBlocksDirty = false;
  }

  private refreshLastPriceBlock(): void {
    if (this.candleCount === 0 || this.priceBlockCount === 0) return;
    const b = this.priceBlockCount - 1;
    const start = b * this.priceBlockSize;
    const end = this.candleCount;
    let bHigh = -Infinity;
    let bLow = Infinity;
    for (let i = start; i < end; i++) {
      const high = this.candleData[i * this.candleStride + 3]!;
      const low = this.candleData[i * this.candleStride + 4]!;
      if (high > bHigh) bHigh = high;
      if (low < bLow) bLow = low;
    }
    this.priceBlockHighs[b] = bHigh;
    this.priceBlockLows[b] = bLow;
  }

  private computeVisiblePriceRange(
    range: LogicalRange,
    margins: { top: number; bottom: number },
  ): PriceRange {
    const count = this.candleCount;
    if (count < 128) {
      return calculateVisiblePriceRange(
        this.candleData,
        count,
        this.candleStride,
        range,
        margins,
      );
    }
    if (this.priceBlocksDirty) {
      this.rebuildPriceBlocks();
    }
    const startIdx = Math.max(0, Math.floor(range.from));
    const endIdx = Math.min(count - 1, Math.ceil(range.to));
    if (startIdx > endIdx) {
      return calculateVisiblePriceRange(
        this.candleData,
        count,
        this.candleStride,
        range,
        margins,
      );
    }

    const blockSize = this.priceBlockSize;
    const stride = this.candleStride;
    const data = this.candleData;
    const firstFullBlock = Math.ceil(startIdx / blockSize);
    const lastFullBlock = Math.floor((endIdx + 1) / blockSize) - 1;

    let minLow = Infinity;
    let maxHigh = -Infinity;

    if (firstFullBlock <= lastFullBlock) {
      const headEnd = firstFullBlock * blockSize;
      for (let i = startIdx; i < headEnd; i++) {
        const high = data[i * stride + 3]!;
        const low = data[i * stride + 4]!;
        if (high > maxHigh) maxHigh = high;
        if (low < minLow) minLow = low;
      }
      for (let b = firstFullBlock; b <= lastFullBlock; b++) {
        const bHigh = this.priceBlockHighs[b]!;
        const bLow = this.priceBlockLows[b]!;
        if (bHigh > maxHigh) maxHigh = bHigh;
        if (bLow < minLow) minLow = bLow;
      }
      const tailStart = (lastFullBlock + 1) * blockSize;
      for (let i = tailStart; i <= endIdx; i++) {
        const high = data[i * stride + 3]!;
        const low = data[i * stride + 4]!;
        if (high > maxHigh) maxHigh = high;
        if (low < minLow) minLow = low;
      }
    } else {
      for (let i = startIdx; i <= endIdx; i++) {
        const high = data[i * stride + 3]!;
        const low = data[i * stride + 4]!;
        if (high > maxHigh) maxHigh = high;
        if (low < minLow) minLow = low;
      }
    }

    if (!Number.isFinite(minLow) || !Number.isFinite(maxHigh) || minLow > maxHigh) {
      minLow = 0;
      maxHigh = 100;
    }

    const diff = maxHigh - minLow;
    const padding = diff === 0 ? (maxHigh !== 0 ? Math.abs(maxHigh) * 0.02 : 1) : diff;
    return {
      min: minLow - padding * margins.bottom,
      max: maxHigh + padding * margins.top,
    };
  }
  private applyManualPriceZoom(range: PriceRange): PriceRange {
    if (this.manualPriceZoom === 1 && this.manualPriceOffset === 0) return range;
    const mid = (range.min + range.max) / 2;
    const half = ((range.max - range.min) / 2) * this.manualPriceZoom;
    let nextMin = mid - half + this.manualPriceOffset;
    let nextMax = mid + half + this.manualPriceOffset;
    if (this.priceScaleConfig.mode === "logarithmic" && nextMin <= 0) {
      const shift = Math.max(1e-6, range.min * 0.1) - nextMin;
      nextMin += shift;
      nextMax += shift;
    }
    return { min: nextMin, max: nextMax };
  }

  private resolveEffectiveScaleMargins(): { top: number; bottom: number } {
    const base = this.priceScaleConfig.scaleMargins;
    const topInset = Math.max(0, this.priceScaleConfig.topInsetPx ?? 0);
    const bottomInset = Math.max(0, this.priceScaleConfig.bottomInsetPx ?? 0);
    if (!(topInset > 0) && !(bottomInset > 0)) {
      return base;
    }
    const plotH = Math.max(120, this.getPlotHeight());
    let nextTop = base.top;
    let nextBottom = base.bottom;
    if (topInset > 0) {
      const topContentClearancePx = topInset + 56;
      const minFraction = Math.min(0.4, topContentClearancePx / plotH);
      const minTopMargin =
        (minFraction * (1 + base.bottom)) / Math.max(0.15, 1 - minFraction);
      nextTop = Math.max(base.top, minTopMargin);
    }
    if (bottomInset > 0) {
      const bottomContentClearancePx = bottomInset + 12;
      const minFraction = Math.min(0.35, bottomContentClearancePx / plotH);
      const minBottomMargin =
        (minFraction * (1 + nextTop)) / Math.max(0.15, 1 - minFraction);
      nextBottom = Math.max(base.bottom, minBottomMargin);
    }
    return {
      top: nextTop,
      bottom: nextBottom,
    };
  }

  private updateTargetPriceRange(): void {
    const isUninitialized = this.priceRange.min === 0 && this.priceRange.max === 100;
    if (this.priceScaleConfig.autoScale === false && !isUninitialized) {
      this.applyScaleFlags(this.priceRange);
      this.applyScaleFlags(this.targetPriceRange);
      return;
    }

    const margins = this.resolveEffectiveScaleMargins();
    if (!this.config.autoScaleEasing) {
      this.priceRange = this.applyScaleFlags(
        this.applyManualPriceZoom(
          this.computeVisiblePriceRange(this.logicalRange, margins),
        ),
      );
      this.targetPriceRange = { ...this.priceRange };
      return;
    }

    this.targetPriceRange = this.applyScaleFlags(
      this.applyManualPriceZoom(
        this.computeVisiblePriceRange(this.targetLogicalRange, margins),
      ),
    );

    // Initial snap if priceRange is uninitialized
    if (isUninitialized) {
      this.priceRange = { ...this.targetPriceRange };
    }
  }

  public startLoop(): void {
    if (this.rafId != null) return;
    if (typeof requestAnimationFrame === "undefined") return;
    this.lastRafTime = performance.now();
    const loop = (now: number) => {
      this.step(now);
      if (this.rafId != null) {
        this.rafId = requestAnimationFrame(loop);
      }
    };
    this.rafId = requestAnimationFrame(loop);
  }

  public stopLoop(): void {
    if (this.rafId != null) {
      if (typeof cancelAnimationFrame !== "undefined") {
        cancelAnimationFrame(this.rafId);
      }
      this.rafId = null;
    }
    this.lastFrameAnimWasActive = false;
  }

  public wakeUp(): void {
    if (this.rafId == null && this.element) {
      this.startLoop();
    }
  }

  public requestFrame(): void {
    this.needsRender = true;
    this.wakeUp();
  }

  public isLoopActive(): boolean {
    return this.rafId != null;
  }
  public step(now: number): void {
    const rawDt = (now - this.lastRafTime) / 1000;
    this.lastRafTime = now;
    const dt = Math.max(0.001, Math.min(0.05, rawDt)); // Clamp dt 1ms - 50ms
    let needsRender = this.needsRender;
    this.needsRender = false;

    const spanYPre = Math.max(1e-6, this.priceRange.max - this.priceRange.min);
    const deadbandPre = this.config.autoScaleEaseDeadband || 0.0005;
    const hasActiveGestureOrCamera =
      needsRender ||
      this.isDragging ||
      this.dragDeltaBars !== 0 ||
      this.hasDirtyPriceOffset ||
      this.dirtyTargetPriceRange ||
      this.edgePanVelocityPx !== 0 ||
      this.isFlinging ||
      this.isZooming ||
      (this.config.zoomEasing &&
        !this.isDragging &&
        (this.zoomAnchorRatio !== null ||
          Math.abs(this.targetLogicalRange.from - this.logicalRange.from) > 0.001 ||
          Math.abs(this.targetLogicalRange.to - this.logicalRange.to) > 0.001)) ||
      (this.config.autoScaleEasing &&
        !this.isDragging &&
        (Math.abs(this.targetPriceRange.min - this.priceRange.min) / spanYPre > deadbandPre ||
          Math.abs(this.targetPriceRange.max - this.priceRange.max) / spanYPre > deadbandPre));

    const idleInterval = this.config.idleAnimFrameIntervalMs ?? 0;
    const shouldThrottleIdleAnim =
      idleInterval > 0 &&
      this.lastFrameAnimWasActive &&
      !hasActiveGestureOrCamera &&
      this.lastLiveAnimRenderAt > 0 &&
      now - this.lastLiveAnimRenderAt < idleInterval;

    let frameAnimActive = false;
    // Frame step callback (e.g. smooth candle animation interpolation)
    if (shouldThrottleIdleAnim) {
      frameAnimActive = true;
    } else if (this.callbacks.onFrameStep) {
      frameAnimActive = this.callbacks.onFrameStep(now);
      this.lastFrameAnimWasActive = frameAnimActive;
      if (frameAnimActive) {
        this.updateTargetPriceRange();
        needsRender = true;
      }
    }
    if (this.dragDeltaBars !== 0 || this.hasDirtyPriceOffset) {
      if (this.dragDeltaBars !== 0) {
        this.logicalRange.from += this.dragDeltaBars;
        this.logicalRange.to += this.dragDeltaBars;
        this.targetLogicalRange.from = this.logicalRange.from;
        this.targetLogicalRange.to = this.logicalRange.to;
        this.dragDeltaBars = 0;
      }
      this.hasDirtyPriceOffset = false;
      this.updateTargetPriceRange();
      needsRender = true;
    }

    if (this.dirtyTargetPriceRange) {
      this.dirtyTargetPriceRange = false;
      this.updateTargetPriceRange();
      needsRender = true;
    }

    if (this.edgePanVelocityPx !== 0) {
      const plotWidth = this.getPlotWidth();
      const span = this.logicalRange.to - this.logicalRange.from;
      const deltaBars = (this.edgePanVelocityPx * dt) * (span / plotWidth);
      this.logicalRange.from += deltaBars;
      this.logicalRange.to += deltaBars;
      this.targetLogicalRange.from = this.logicalRange.from;
      this.targetLogicalRange.to = this.logicalRange.to;
      this.updateTargetPriceRange();
      needsRender = true;
    }
    // 1. Pan momentum friction decay
    if (this.isFlinging && Math.abs(this.velocityX) > 0) {
      const decay = Math.exp(-this.config.panFriction * dt);
      const plotWidth = this.getPlotWidth();
      const span = this.logicalRange.to - this.logicalRange.from;
      const barsPerPx = span / plotWidth;

      // Integrate velocity: offset = v * dt
      const dx = this.velocityX * dt;
      const deltaBars = -dx * barsPerPx;

      this.logicalRange.from += deltaBars;
      this.logicalRange.to += deltaBars;
      this.targetLogicalRange.from = this.logicalRange.from;
      this.targetLogicalRange.to = this.logicalRange.to;

      this.velocityX *= decay;

      if (Math.abs(this.velocityX) < this.config.panMinFlingVelocity) {
        this.velocityX = 0;
        this.isFlinging = false;
      }
      needsRender = true;
      this.updateTargetPriceRange();
    }

    // 2. Zoom easing interpolation: alpha = 1 - exp(-zoomEaseRate * dt)
    if (this.config.zoomEasing && !this.isDragging) {
      const alpha = 1.0 - Math.exp(-this.config.zoomEaseRate * dt);
      let zoomChanged = false;
      if (this.zoomAnchorRatio !== null) {
        const curSpan = Math.max(1e-4, this.logicalRange.to - this.logicalRange.from);
        const targetSpan = Math.max(1e-4, this.targetLogicalRange.to - this.targetLogicalRange.from);
        const logDiff = Math.log(targetSpan) - Math.log(curSpan);
        if (Math.abs(logDiff) > 0.0004) {
          const nextSpan = Math.exp(Math.log(curSpan) + logDiff * alpha);
          this.logicalRange.from = this.zoomAnchorLogical - this.zoomAnchorRatio * nextSpan;
          this.logicalRange.to = this.logicalRange.from + nextSpan;
          this.isZooming = true;
          zoomChanged = true;
          needsRender = true;
        } else {
          if (
            this.logicalRange.from !== this.targetLogicalRange.from ||
            this.logicalRange.to !== this.targetLogicalRange.to
          ) {
            zoomChanged = true;
          }
          this.logicalRange.from = this.targetLogicalRange.from;
          this.logicalRange.to = this.targetLogicalRange.to;
          this.zoomAnchorRatio = null;
          this.isZooming = false;
          needsRender = true;
        }
      } else {
        const diffFrom = this.targetLogicalRange.from - this.logicalRange.from;
        const diffTo = this.targetLogicalRange.to - this.logicalRange.to;

        if (Math.abs(diffFrom) > 0.001 || Math.abs(diffTo) > 0.001) {
          this.logicalRange.from += diffFrom * alpha;
          this.logicalRange.to += diffTo * alpha;
          this.isZooming = true;
          zoomChanged = true;
          needsRender = true;
        } else if (
          this.logicalRange.from !== this.targetLogicalRange.from ||
          this.logicalRange.to !== this.targetLogicalRange.to
        ) {
          this.logicalRange.from = this.targetLogicalRange.from;
          this.logicalRange.to = this.targetLogicalRange.to;
          this.isZooming = false;
          zoomChanged = true;
          needsRender = true;
        } else {
          this.isZooming = false;
        }
      }
      if (zoomChanged && !this.config.autoScaleEasing) {
        this.updateTargetPriceRange();
      }
    } else {
      this.isZooming = false;
    }

    // 3. Smooth Y-axis auto-scaling continuous convergence
    if (this.config.autoScaleEasing) {
      if (this.isDragging) {
        // Khi đang chủ động kéo chuột (pan), khớp ngay lập tức targetPriceRange
        // để nến không bị trồi sụt/nhấp nhô theo phương thẳng đứng dưới con trỏ
        if (
          this.priceRange.min !== this.targetPriceRange.min ||
          this.priceRange.max !== this.targetPriceRange.max
        ) {
          this.priceRange.min = this.targetPriceRange.min;
          this.priceRange.max = this.targetPriceRange.max;
          needsRender = true;
        }
      } else {
        const alphaY = 1.0 - Math.exp(-this.config.autoScaleEaseRate * dt);
        const diffMin = this.targetPriceRange.min - this.priceRange.min;
        const diffMax = this.targetPriceRange.max - this.priceRange.max;
        const spanY = Math.max(1e-6, this.priceRange.max - this.priceRange.min);
        const deadband = this.config.autoScaleEaseDeadband || 0.0005;

        if (Math.abs(diffMin) / spanY > deadband || Math.abs(diffMax) / spanY > deadband) {
          this.priceRange.min += diffMin * alphaY;
          this.priceRange.max += diffMax * alphaY;
          needsRender = true;
        } else if (
          this.priceRange.min !== this.targetPriceRange.min ||
          this.priceRange.max !== this.targetPriceRange.max
        ) {
          this.priceRange.min = this.targetPriceRange.min;
          this.priceRange.max = this.targetPriceRange.max;
          needsRender = true;
        }
      }
    }

    // 4. Dynamic DPR Throttling: lower DPR during high-speed fling
    let effectiveDpr = this.dpr;
    if (this.isFlinging && Math.abs(this.velocityX) > 500) {
      effectiveDpr = Math.min(this.dpr, this.config.dprCapHeld);
    }

    // Emit viewport update
    const viewport = this.getViewportState(effectiveDpr);
    if (needsRender || this.isFlinging) {
      this.lastLiveAnimRenderAt = now;
      this.callbacks.onViewportChange(viewport, effectiveDpr);
    }

    // Evaluate idle conditions to sleep loop when static (0% GPU/CPU idle)
    const isInteracting = this.isDragging || this.dragDeltaBars !== 0;
    const isFlingActive =
      this.isFlinging && Math.abs(this.velocityX) >= this.config.panMinFlingVelocity;
    const isEdgePanActive = this.edgePanVelocityPx !== 0;
    const isDirtyRange = this.dirtyTargetPriceRange;
    const isZoomEasing =
      this.config.zoomEasing &&
      (this.zoomAnchorRatio !== null ||
        Math.abs(this.targetLogicalRange.from - this.logicalRange.from) > 0.001 ||
        Math.abs(this.targetLogicalRange.to - this.logicalRange.to) > 0.001);
    const spanY = Math.max(1e-6, this.priceRange.max - this.priceRange.min);
    const deadband = this.config.autoScaleEaseDeadband || 0.0005;
    const isPriceEasing =
      this.config.autoScaleEasing &&
      !this.isDragging &&
      (Math.abs(this.targetPriceRange.min - this.priceRange.min) / spanY > deadband ||
        Math.abs(this.targetPriceRange.max - this.priceRange.max) / spanY > deadband);
    const isFrameActive = frameAnimActive === true;
    const hasPendingRender = this.needsRender;

    const isBusy =
      isInteracting ||
      isFlingActive ||
      isEdgePanActive ||
      isDirtyRange ||
      isZoomEasing ||
      isPriceEasing ||
      isFrameActive ||
      hasPendingRender;

    if (!isBusy) {
      this.stopLoop();
    }
  }
}
