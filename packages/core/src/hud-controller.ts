import { toUnixSeconds } from "./utils/time-ohlc";
import {
  auroraCrosshairBus,
  type CrosshairSyncAdapter,
  type CrosshairSyncEvent,
} from "./adapters";
import {
  logicalToScreenX,
  logicalToTime,
  priceToScreenY,
  screenXToLogical,
  screenYToPrice,
  snap,
  timeToLogical,
} from "./spatial-math";
import type {
  AuroraTheme,
  LogicalRange,
  PriceRange,
  BoxOverlay,
  Candle,
  SegmentOverlay,
  ViewportState,
} from "./types";
import { colorToRgba } from "./primitives-renderer";
import { LABEL_FONT, LABEL_FONT_FAMILY, LABEL_RADIUS, type LabelRect } from "./label-layer";
import { safeRoundRect } from "./spatial-math";

function rectOverlaps(a: LabelRect, b: LabelRect, gap = 3): boolean {
  return (
    a.x < b.x + b.w + gap &&
    a.x + a.w + gap > b.x &&
    a.y < b.y + b.h + gap &&
    a.y + a.h + gap > b.y
  );
}

function overlapArea(a: LabelRect, b: LabelRect): number {
  const ox = Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x));
  const oy = Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
  return ox * oy;
}

/**
 * Pick the first candidate `(x, y)` within plot bounds that avoids all `occupiedRects`
 * (e.g. already-placed Entry/SL/TP/R:R labels), falling back to minimal overlap area.
 */
function resolveHoverPillPosition(
  candidates: Array<{ x: number; y: number }>,
  pw: number,
  ph: number,
  plotWidth: number,
  plotHeight: number,
  occupiedRects?: readonly LabelRect[],
): { px: number; py: number } {
  const maxX = Math.max(6, plotWidth - pw - 6);
  const maxY = Math.max(6, plotHeight - ph - 6);
  const clamp = (c: { x: number; y: number }) => ({
    px: Math.round(Math.min(maxX, Math.max(6, c.x))),
    py: Math.round(Math.min(maxY, Math.max(6, c.y))),
  });

  if (!occupiedRects || occupiedRects.length === 0) {
    return clamp(candidates[0] ?? { x: 6, y: 6 });
  }

  let best = clamp(candidates[0] ?? { x: 6, y: 6 });
  let bestScore = Infinity;

  for (const raw of candidates) {
    const { px, py } = clamp(raw);
    const cand: LabelRect = { x: px, y: py, w: pw, h: ph };
    if (!occupiedRects.some((occ) => rectOverlaps(cand, occ, 3))) {
      return { px, py };
    }
    let area = 0;
    for (const occ of occupiedRects) {
      area += overlapArea(cand, occ);
    }
    if (area < bestScore) {
      bestScore = area;
      best = { px, py };
    }
  }

  return best;
}

export interface HoverData {
  timeStr: string;
  volume?: number;
  timeSec: number;
  open: string;
  high: string;
  low: string;
  close: string;
  changeStr: string;
  isUp: boolean;
}

const interactiveBoxesCache = new WeakMap<BoxOverlay[], BoxOverlay[]>();
const hoverSegmentsCache = new WeakMap<SegmentOverlay[], SegmentOverlay[]>();

function getInteractiveBoxes(boxes: BoxOverlay[]): BoxOverlay[] {
  let cached = interactiveBoxesCache.get(boxes);
  if (cached) return cached;
  cached = [];
  for (let i = 0; i < boxes.length; i++) {
    const b = boxes[i]!;
    if (b.isSeparator || b.isLiveHalt || b.riskReward) continue;
    if (b.kind === "ob" || b.kind === "breaker" || b.kind === "pivot_zone" || b.subKind === "killzone") {
      cached.push(b);
    }
  }
  interactiveBoxesCache.set(boxes, cached);
  return cached;
}

function getHoverSegments(segments: SegmentOverlay[]): SegmentOverlay[] {
  let cached = hoverSegmentsCache.get(segments);
  if (cached) return cached;
  cached = [];
  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i]!;
    const hoverText = seg.hoverLabel ?? seg.label;
    if (
      hoverText &&
      (Boolean(seg.hoverLabel) ||
        seg.labelVisibility === "hover" ||
        (seg.labelLane === "analysis" && Boolean(seg.compactLabel)))
    ) {
      cached.push(seg);
    }
  }
  hoverSegmentsCache.set(segments, cached);
  return cached;
}

/**
 * Finds the most specific interactive zone box (OB / Breaker / Killzone)
 * enclosing the hovered `(timeSec, price)` point (or top Killzone ribbon when `pointerY <= 24`).
 */
export function findHoveredBox(
  boxes: BoxOverlay[] | undefined,
  hoverTimeSec: number | null,
  hoverPrice: number | null,
  pointerY?: number | null,
): BoxOverlay | null {
  if (!boxes || boxes.length === 0 || hoverTimeSec == null || hoverPrice == null) {
    return null;
  }
  const interactive = getInteractiveBoxes(boxes);
  if (interactive.length === 0) return null;

  let best: BoxOverlay | null = null;
  let bestPriority = -1;
  let bestSpan = Infinity;

  for (const b of interactive) {
    if (!Number.isFinite(b.top) || !Number.isFinite(b.bottom) || b.top <= b.bottom) {
      continue;
    }

    const startT = b.startTime != null ? toUnixSeconds(b.startTime) : -Infinity;
    const endT = b.extendRight
      ? Infinity
      : b.endTime != null
        ? toUnixSeconds(b.endTime)
        : Infinity;
    if (hoverTimeSec < startT || hoverTimeSec > endT) continue;

    const isRibbonKz = b.subKind === "killzone" && b.displayMode === "ribbon";
    const onTopRibbon = isRibbonKz && pointerY != null && pointerY >= 0 && pointerY <= 24;
    const inPriceBounds = hoverPrice >= b.bottom && hoverPrice <= b.top;
    if (!onTopRibbon && !inPriceBounds) continue;

    // Prefer top Killzone ribbon on ribbon hover (3), OB/BB over broader Killzone/Pivot Zone (2 vs 1)
    const priority = onTopRibbon ? 3 : b.kind === "ob" || b.kind === "breaker" ? 2 : 1;
    const span = b.top - b.bottom;
    if (priority > bestPriority || (priority === bestPriority && span < bestSpan)) {
      best = b;
      bestPriority = priority;
      bestSpan = span;
    }
  }
  return best;
}

function pointToSegmentDist(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq <= 1e-6) return Math.hypot(px - x1, py - y1);
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

/**
 * Finds the closest hover-only labeled segment (e.g. closed history trade connector)
 * near the pointer cursor for 60fps hover-to-reveal.
 */
export function findHoveredSegment(
  segments: SegmentOverlay[] | undefined,
  viewport: ViewportState,
  times: Float64Array,
  mainPlotHeight: number,
  pointerX: number | null,
  pointerY: number | null,
): SegmentOverlay | null {
  if (!segments || segments.length === 0 || pointerX == null || pointerY == null) {
    return null;
  }
  const hoverSegments = getHoverSegments(segments);
  if (hoverSegments.length === 0) return null;

  const { plotWidth } = viewport.dimensions;
  let best: SegmentOverlay | null = null;
  let bestDist = Infinity;

  for (const seg of hoverSegments) {
    const l1 = seg.x1 ?? (seg.t1 != null ? timeToLogical(seg.t1, times) : null);
    const l2 = seg.x2 ?? (seg.t2 != null ? timeToLogical(seg.t2, times) : null);
    if (l1 == null || l2 == null) continue;

    let x1 = logicalToScreenX(l1, viewport.logicalRange, plotWidth);
    const y1 = priceToScreenY(seg.y1, viewport.priceRange, mainPlotHeight);
    let x2 = logicalToScreenX(l2, viewport.logicalRange, plotWidth);
    const y2 = priceToScreenY(seg.y2, viewport.priceRange, mainPlotHeight);
    if (!Number.isFinite(x1) || !Number.isFinite(y1) || !Number.isFinite(x2) || !Number.isFinite(y2)) {
      continue;
    }
    if (Math.abs(y2 - y1) < 0.5) {
      if (y1 < -16 || y1 > mainPlotHeight + 16) continue;
      if (seg.extend === "right" || seg.extend === "both") x2 = plotWidth;
      if (seg.extend === "left" || seg.extend === "both") x1 = 0;
    }

    const segDist = pointToSegmentDist(pointerX, pointerY, x1, y1, x2, y2);
    const exitDist = Math.hypot(pointerX - x2, pointerY - y2);
    if (segDist <= 12 || exitDist <= 16) {
      const score = Math.min(segDist, exitDist);
      if (score < bestDist) {
        bestDist = score;
        best = seg;
      }
    }
  }
  return best;
}

export class HUDController {
  private paneId: string;
  private syncCrosshair: boolean;
  private decimals: number;
  private symbol: string | null = null;

  private crosshairX: number | null = null;
  private crosshairY: number | null = null;
  private hoverLogical: number | null = null;
  private hoverPrice: number | null = null;
  private hoverData: HoverData | null = null;
  private syncedTime: number | null = null;
  private syncedPrice: number | null = null;
  private isExternalSync = false;
  private hasLocalPointer = false;
  private lastHoverKey: string | null = null;
  private cachedSpotlightCtx: CanvasRenderingContext2D | null = null;
  private cachedSpotlightKey = "";
  private cachedSpotlightGrad: CanvasGradient | null = null;

  private crosshairSync: CrosshairSyncAdapter;
  private unsubscribeBus: (() => void) | null = null;
  private onHoverChange: ((hover: HoverData | null) => void) | null = null;
  private onSyncUpdate: (() => void) | null = null;

  constructor(
    paneId: string = "main",
    syncCrosshair = false,
    decimals = 2,
    onHoverChange?: (hover: HoverData | null) => void,
    onSyncUpdate?: () => void,
    crosshairSync: CrosshairSyncAdapter = auroraCrosshairBus,
    symbol?: string,
  ) {
    this.paneId = paneId;
    this.syncCrosshair = syncCrosshair;
    this.decimals = decimals;
    this.symbol = symbol?.trim() ? symbol.trim().toUpperCase() : null;
    this.onHoverChange = onHoverChange || null;
    this.onSyncUpdate = onSyncUpdate || null;
    this.crosshairSync = crosshairSync;

    if (this.syncCrosshair) {
      this.subscribeToBus();
    }
  }

  public updateConfig(
    paneId: string,
    syncCrosshair: boolean,
    decimals: number,
    symbol?: string,
  ): void {
    this.paneId = paneId;
    this.decimals = decimals;
    if (symbol !== undefined) {
      this.symbol = symbol.trim() ? symbol.trim().toUpperCase() : null;
    }

    if (this.syncCrosshair !== syncCrosshair) {
      this.syncCrosshair = syncCrosshair;
      if (syncCrosshair) {
        this.subscribeToBus();
      } else {
        this.unsubscribeFromBus();
        this.syncedTime = null;
        this.syncedPrice = null;
        if (this.isExternalSync) {
          this.isExternalSync = false;
          this.crosshairX = null;
          this.crosshairY = null;
          this.hoverLogical = null;
          this.hoverPrice = null;
          this.hoverData = null;
          this.lastHoverKey = null;
          this.onHoverChange?.(null);
        }
      }
    }
  }

  private subscribeToBus(): void {
    this.unsubscribeFromBus();
    this.unsubscribeBus = this.crosshairSync.subscribe((evt: CrosshairSyncEvent) => {
      if (evt.sourcePaneId === this.paneId) return;

      if (evt.time == null) {
        this.syncedTime = null;
        this.syncedPrice = null;
        if (!this.hasLocalPointer) {
          this.isExternalSync = false;
          this.crosshairX = null;
          this.crosshairY = null;
          this.hoverLogical = null;
          this.hoverPrice = null;
          this.hoverData = null;
          this.lastHoverKey = null;
          this.onHoverChange?.(null);
        }
      } else {
        this.syncedTime = evt.time;
        const evtSym = evt.symbol?.trim() ? evt.symbol.trim().toUpperCase() : null;
        const sameSymbol = Boolean(this.symbol && evtSym && this.symbol === evtSym);
        this.syncedPrice =
          sameSymbol && typeof evt.price === "number" && Number.isFinite(evt.price)
            ? evt.price
            : null;
        if (!this.hasLocalPointer) {
          this.isExternalSync = true;
          this.crosshairX = null;
          this.crosshairY = null;
          this.hoverLogical = null;
        }
      }
      this.onSyncUpdate?.();
    });
  }

  private unsubscribeFromBus(): void {
    if (this.unsubscribeBus) {
      this.unsubscribeBus();
      this.unsubscribeBus = null;
    }
  }

  public setPointerPosition(
    screenX: number | null,
    screenY: number | null,
    viewport: ViewportState,
    candleData: Float32Array,
    candleCount: number,
    times: Float64Array,
  ): void {
    const { plotWidth, plotHeight } = viewport.dimensions;

    if (
      screenX == null ||
      screenY == null ||
      screenX < 0 ||
      screenX > plotWidth ||
      screenY < 0 ||
      screenY > plotHeight
    ) {
      const shouldNotify = this.lastHoverKey !== null || this.hoverData !== null;
      this.hasLocalPointer = false;
      this.isExternalSync = false;
      this.crosshairX = null;
      this.crosshairY = null;
      this.hoverLogical = null;
      this.hoverPrice = null;
      this.hoverData = null;
      this.lastHoverKey = null;
      if (shouldNotify && this.onHoverChange) this.onHoverChange(null);

      if (this.syncCrosshair) {
        this.crosshairSync.emit({
          sourcePaneId: this.paneId,
          time: null,
          ...(this.symbol ? { symbol: this.symbol } : {}),
        });
      }
      return;
    }

    this.hasLocalPointer = true;
    this.isExternalSync = false;
    this.crosshairX = screenX;
    this.crosshairY = screenY;

    // Calculate logical and price
    const logical = screenXToLogical(screenX, viewport.logicalRange, plotWidth);
    this.hoverLogical = logical;
    this.hoverPrice = screenYToPrice(screenY, viewport.priceRange, plotHeight);

    const nearestIdx = Math.round(logical);

    if (candleCount > 0 && nearestIdx >= 0) {
      const displayIdx = Math.min(candleCount - 1, nearestIdx);
      const offset = displayIdx * 8;
      const open = candleData[offset + 2]!;
      const high = candleData[offset + 3]!;
      const low = candleData[offset + 4]!;
      const close = candleData[offset + 5]!;
      const candleTime =
        displayIdx >= 0 && displayIdx < times.length
          ? times[displayIdx]!
          : logicalToTime(displayIdx, times);
      const hoverKey = `${displayIdx}|${candleTime}|${open}|${high}|${low}|${close}|${this.decimals}`;

      if (hoverKey !== this.lastHoverKey) {
        this.lastHoverKey = hoverKey;
        this.hoverData = this.buildHoverData(displayIdx, candleData, candleCount, times);
        if (this.onHoverChange) this.onHoverChange(this.hoverData);
      }
    } else if (this.lastHoverKey !== null || this.hoverData !== null) {
      this.hoverData = null;
      this.lastHoverKey = null;
      if (this.onHoverChange) this.onHoverChange(null);
    }

    if (this.syncCrosshair && times.length > 0) {
      const projectedTime =
        nearestIdx >= 0 && nearestIdx < times.length
          ? times[nearestIdx]!
          : logicalToTime(nearestIdx, times);

      this.crosshairSync.emit({
        sourcePaneId: this.paneId,
        time: projectedTime,
        price: this.hoverPrice,
        ...(this.symbol ? { symbol: this.symbol } : {}),
      });
    }
  }

  private buildHoverData(
    nearestIdx: number,
    candleData: Float32Array,
    candleCount: number,
    times: Float64Array,
  ): HoverData | null {
    if (candleCount <= 0 || nearestIdx < 0) return null;
    const displayIdx = Math.min(candleCount - 1, nearestIdx);
    const offset = displayIdx * 8;
    const open = candleData[offset + 2]!;
    const high = candleData[offset + 3]!;
    const low = candleData[offset + 4]!;
    const close = candleData[offset + 5]!;
    const isUp = close >= open;

    const change = close - open;
    const changePct = open !== 0 ? (change / open) * 100 : 0;
    const changeStr = `${change >= 0 ? "+" : ""}${change.toFixed(this.decimals)} (${change >= 0 ? "+" : ""}${changePct.toFixed(2)}%)`;

    const candleTime =
      displayIdx >= 0 && displayIdx < times.length
        ? times[displayIdx]!
        : logicalToTime(displayIdx, times);

    const rawTime = candleTime ?? 0;
    const sec = toUnixSeconds(rawTime);
    const d = new Date(sec * 1000);
    const timeStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
    return {
      timeStr,
      timeSec: sec,
      volume: candleData[offset + 6],
      open: open.toFixed(this.decimals),
      high: high.toFixed(this.decimals),
      low: low.toFixed(this.decimals),
      close: close.toFixed(this.decimals),
      changeStr,
      isUp,
    };
  }

  public render(
    ctx: CanvasRenderingContext2D,
    viewport: ViewportState,
    theme: AuroraTheme,
    times: Float64Array,
    candleData?: Float32Array,
    candleCount?: number,
    boxes?: BoxOverlay[],
    mainPlotHeight?: number,
    segments?: SegmentOverlay[],
    occupiedRects?: readonly LabelRect[],
    fastPass = false,
  ): void {
    const { plotWidth, plotHeight } = viewport.dimensions;
    const activeMainH = mainPlotHeight ?? plotHeight;

    // Handle external synced crosshair from sibling panes when local pointer is not hovering
    if (this.isExternalSync && this.syncedTime != null) {
      const rawLogical = timeToLogical(this.syncedTime, times);
      const snappedLogical =
        times.length > 0 && rawLogical >= 0 && rawLogical < times.length
          ? Math.floor(rawLogical + 1e-6)
          : Math.round(rawLogical);
      this.crosshairX = logicalToScreenX(snappedLogical, viewport.logicalRange, plotWidth);
      this.hoverLogical = snappedLogical;

      if (this.syncedPrice != null && Number.isFinite(this.syncedPrice)) {
        this.hoverPrice = this.syncedPrice;
        this.crosshairY = priceToScreenY(this.syncedPrice, viewport.priceRange, activeMainH);
      } else {
        this.hoverPrice = null;
        this.crosshairY = null;
      }

      if (candleData && candleCount && candleCount > 0 && snappedLogical >= 0) {
        const displayIdx = Math.min(candleCount - 1, snappedLogical);
        const offset = displayIdx * 8;
        const candleTime =
          displayIdx < times.length ? times[displayIdx]! : logicalToTime(displayIdx, times);
        const syncKey = `sync|${displayIdx}|${candleTime}|${candleData[offset + 5]}|${this.decimals}`;
        if (syncKey !== this.lastHoverKey) {
          this.lastHoverKey = syncKey;
          this.hoverData = this.buildHoverData(displayIdx, candleData, candleCount, times);
          this.onHoverChange?.(this.hoverData);
        }
      }
    }

    if (this.crosshairX == null && this.crosshairY == null) return;

    // 1. Hovered Candle Spotlight (subtle vertical beam on active candle)
    if (
      this.hoverLogical != null &&
      candleCount != null &&
      candleCount > 0 &&
      typeof ctx.createLinearGradient === "function"
    ) {
      const snappedIdx = Math.max(0, Math.min(candleCount - 1, Math.round(this.hoverLogical)));
      const barX = logicalToScreenX(snappedIdx, viewport.logicalRange, plotWidth);
      const barSpacing = plotWidth / Math.max(1, viewport.logicalRange.to - viewport.logicalRange.from);
      const beamW = Math.max(4, Math.min(34, barSpacing * 0.85));
      if (barX >= -beamW && barX <= plotWidth + beamW) {
        ctx.save();
        const spotColor = theme.spotlight ?? (theme.isDark !== false ? "rgba(255, 255, 255, 0.032)" : "rgba(15, 23, 42, 0.03)");
        const spotKey = `${activeMainH}|${spotColor}`;
        let beamGrad =
          this.cachedSpotlightCtx === ctx && this.cachedSpotlightKey === spotKey
            ? this.cachedSpotlightGrad
            : null;
        if (!beamGrad) {
          beamGrad = ctx.createLinearGradient(0, 0, 0, activeMainH);
          beamGrad.addColorStop(0, "rgba(0, 0, 0, 0)");
          beamGrad.addColorStop(0.25, spotColor);
          beamGrad.addColorStop(0.75, spotColor);
          beamGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
          this.cachedSpotlightCtx = ctx;
          this.cachedSpotlightKey = spotKey;
          this.cachedSpotlightGrad = beamGrad;
        }
        ctx.fillStyle = beamGrad;
        ctx.fillRect(barX - beamW / 2, 0, beamW, activeMainH);
        ctx.restore();
      }
    }

    // 2. Interactive Zone Hover Highlight (OB / Breaker / Killzone) — skipped during active zoom/pan
    if (
      !fastPass &&
      boxes &&
      boxes.length > 0 &&
      this.hoverLogical != null &&
      this.hoverPrice != null &&
      this.crosshairY != null &&
      this.crosshairY <= activeMainH
    ) {
      const hoverTime = logicalToTime(this.hoverLogical, times);
      const hoveredBox = findHoveredBox(boxes, hoverTime, this.hoverPrice, this.crosshairY);
      if (hoveredBox) {
        const startLog = hoveredBox.startBarIndex ?? (hoveredBox.startTime != null ? timeToLogical(hoveredBox.startTime, times) : 0);
        const endLog = hoveredBox.extendRight
          ? viewport.logicalRange.to + 4
          : hoveredBox.endBarIndex ?? (hoveredBox.endTime != null ? timeToLogical(hoveredBox.endTime, times) : viewport.logicalRange.to);
        const xLeft = Math.max(0, logicalToScreenX(startLog, viewport.logicalRange, plotWidth));
        const xRight = Math.min(plotWidth, logicalToScreenX(endLog, viewport.logicalRange, plotWidth));
        const yTop = priceToScreenY(hoveredBox.top, viewport.priceRange, activeMainH);
        const yBot = priceToScreenY(hoveredBox.bottom, viewport.priceRange, activeMainH);
        const minY = Math.max(0, Math.min(yTop, yBot));
        const maxY = Math.min(activeMainH, Math.max(yTop, yBot));
        const boxW = xRight - xLeft;
        const boxH = maxY - minY;
        if (boxW >= 6 && boxH >= 4) {
          const accent = hoveredBox.borderColor || hoveredBox.labelColor || "#38bdf8";
          ctx.save();
          if (hoveredBox.subKind === "killzone") {
            const isRibbonKz = hoveredBox.displayMode === "ribbon";
            if (isRibbonKz) {
              ctx.fillStyle = colorToRgba(accent, 0.07);
              ctx.fillRect(xLeft, minY, boxW, boxH);
              ctx.strokeStyle = colorToRgba(accent, 0.72);
              ctx.lineWidth = 1.25;
              ctx.setLineDash([]);
              ctx.beginPath();
              ctx.moveTo(xLeft, snap(minY));
              ctx.lineTo(xRight, snap(minY));
              ctx.moveTo(xLeft, snap(maxY));
              ctx.lineTo(xRight, snap(maxY));
              ctx.stroke();
            }
            const shouldDrawKzMidline =
              hoveredBox.midline &&
              hoveredBox.top > hoveredBox.bottom &&
              boxH >= 12 &&
              (isRibbonKz || hoveredBox.midlineVisibility === "hover");
            if (shouldDrawKzMidline) {
              const midPrice = (hoveredBox.top + hoveredBox.bottom) / 2;
              const midY = snap(priceToScreenY(midPrice, viewport.priceRange, activeMainH));
              if (Number.isFinite(midY) && midY > minY + 2 && midY < maxY - 2) {
                ctx.strokeStyle = colorToRgba(hoveredBox.midlineColor || accent, 0.65);
                ctx.lineWidth = 1;
                ctx.setLineDash([3, 3]);
                ctx.beginPath();
                ctx.moveTo(xLeft, midY);
                ctx.lineTo(xRight, midY);
                ctx.stroke();
                ctx.setLineDash([]);
              }
            }
          } else {
            ctx.strokeStyle = colorToRgba(accent, 0.85);
            ctx.lineWidth = 1.5;
            ctx.setLineDash([]);
            ctx.strokeRect(snap(xLeft), snap(minY), Math.floor(boxW), Math.floor(boxH));
            if (hoveredBox.midline && hoveredBox.midlineVisibility === "hover" && boxH >= 10) {
              const midY = snap((minY + maxY) / 2);
              ctx.strokeStyle = colorToRgba(hoveredBox.midlineColor || accent, 0.72);
              ctx.lineWidth = 1;
              ctx.setLineDash([3, 3]);
              ctx.beginPath();
              ctx.moveTo(xLeft, midY);
              ctx.lineTo(xRight, midY);
              ctx.stroke();
              ctx.setLineDash([]);
            }
          }

          // Micro readout pill in top-left/right inside hovered zone
          const midVal = (hoveredBox.top + hoveredBox.bottom) / 2;
          const spanVal = hoveredBox.top - hoveredBox.bottom;
          const baseTag = hoveredBox.hoverLabel || hoveredBox.sessionTag || hoveredBox.label || "Zone";
          let infoText: string;
          if (hoveredBox.hoverLabel) {
            infoText = hoveredBox.hoverLabel;
          } else if (hoveredBox.subKind === "killzone") {
            const rangeLabel = hoveredBox.rangeText || `Δ ${spanVal.toFixed(this.decimals)}`;
            infoText = hoveredBox.midline
              ? `${baseTag} · ${rangeLabel} · 50% ${midVal.toFixed(this.decimals)}`
              : `${baseTag} · ${rangeLabel}`;
          } else {
            infoText = hoveredBox.midline
              ? `${baseTag} · 50% ${midVal.toFixed(this.decimals)}`
              : `${baseTag} · Δ ${spanVal.toFixed(this.decimals)}`;
          }
          if (typeof ctx.measureText === "function") {
            ctx.font = LABEL_FONT;
            const tw = Math.ceil(ctx.measureText(infoText).width);
            const pw = tw + 12;
            const ph = 16;
            const prefYAbove = minY >= ph + 6 ? minY - ph - 4 : minY + 4;
            const prefYBelow = maxY + ph + 6 <= activeMainH ? maxY + 4 : Math.max(6, minY + 4);
            const pointerX =
              this.crosshairX != null ? this.crosshairX - pw / 2 : xLeft + 6;
            const candidates: Array<{ x: number; y: number }> = [
              { x: xLeft + 6, y: prefYAbove },
              { x: xLeft + 6, y: minY + 4 },
              { x: xLeft + 6, y: prefYBelow },
              { x: pointerX, y: prefYAbove },
              { x: pointerX, y: prefYBelow },
            ];
            if (occupiedRects && occupiedRects.length > 0) {
              const probeY = Math.round(Math.min(Math.max(6, activeMainH - ph - 6), Math.max(6, prefYAbove)));
              for (const occ of occupiedRects) {
                if (probeY < occ.y + occ.h + 3 && probeY + ph + 3 > occ.y) {
                  candidates.push({ x: occ.x - pw - 6, y: probeY });
                }
              }
            }
            const { px, py } = resolveHoverPillPosition(
              candidates,
              pw,
              ph,
              plotWidth,
              activeMainH,
              occupiedRects,
            );
            ctx.fillStyle = theme.hudSurface ?? (theme.isDark !== false ? "rgba(8, 10, 14, 0.88)" : "rgba(255, 255, 255, 0.94)");
            ctx.beginPath();
            safeRoundRect(ctx, px, py, pw, ph, LABEL_RADIUS);
            ctx.fill();
            ctx.strokeStyle = colorToRgba(accent, 0.45);
            ctx.lineWidth = 1;
            ctx.stroke();
            ctx.fillStyle = hoveredBox.labelColor || (theme.isDark !== false ? "#f8fafc" : "#0f172a");
            ctx.textBaseline = "middle";
            ctx.fillText(infoText, px + 6, Math.round(py + ph / 2));
          }
          ctx.restore();
        }
      }
    }

    // 2.5 Hover-to-Reveal for closed history trade segments — skipped during active zoom/pan
    if (
      !fastPass &&
      segments &&
      segments.length > 0 &&
      this.crosshairX != null &&
      this.crosshairY != null &&
      this.crosshairY <= activeMainH
    ) {
      const hoveredSeg = findHoveredSegment(
        segments,
        viewport,
        times,
        activeMainH,
        this.crosshairX,
        this.crosshairY,
      );
      const hoveredSegLabel = hoveredSeg?.hoverLabel ?? hoveredSeg?.label;
      if (hoveredSeg && hoveredSegLabel) {
        const l1 = hoveredSeg.x1 ?? (hoveredSeg.t1 != null ? timeToLogical(hoveredSeg.t1, times) : 0);
        const l2 = hoveredSeg.x2 ?? (hoveredSeg.t2 != null ? timeToLogical(hoveredSeg.t2, times) : 0);
        let x1 = logicalToScreenX(l1, viewport.logicalRange, plotWidth);
        const y1 = priceToScreenY(hoveredSeg.y1, viewport.priceRange, activeMainH);
        let x2 = logicalToScreenX(l2, viewport.logicalRange, plotWidth);
        const y2 = priceToScreenY(hoveredSeg.y2, viewport.priceRange, activeMainH);
        const isExtendedRight =
          Math.abs(y2 - y1) < 0.5 &&
          (hoveredSeg.extend === "right" || hoveredSeg.extend === "both");
        if (isExtendedRight) x2 = plotWidth;
        if (
          Math.abs(y2 - y1) < 0.5 &&
          (hoveredSeg.extend === "left" || hoveredSeg.extend === "both")
        ) {
          x1 = 0;
        }
        const accent = hoveredSeg.labelColor || hoveredSeg.color;

        ctx.save();
        ctx.strokeStyle = colorToRgba(accent, 0.92);
        ctx.lineWidth = 2;
        ctx.setLineDash([]);
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();

        if (typeof ctx.arc === "function") {
          ctx.fillStyle = accent;
          ctx.beginPath();
          ctx.arc(x1, y1, 3, 0, Math.PI * 2);
          ctx.arc(x2, y2, 3, 0, Math.PI * 2);
          ctx.fill();
        }

        if (typeof ctx.measureText === "function") {
          ctx.font = LABEL_FONT;
          const tw = Math.ceil(ctx.measureText(hoveredSegLabel).width);
          const pw = tw + 12;
          const ph = 18;
          const rawPx = isExtendedRight ? plotWidth - pw - 6 : x2 + 6;
          const rawPy = y2 - ph / 2;
          const segCandidates: Array<{ x: number; y: number }> = [
            { x: rawPx, y: rawPy },
            { x: rawPx, y: rawPy - ph - 4 },
            { x: rawPx, y: rawPy + ph + 4 },
          ];
          if (occupiedRects && occupiedRects.length > 0) {
            for (const occ of occupiedRects) {
              if (rawPy < occ.y + occ.h + 3 && rawPy + ph + 3 > occ.y) {
                segCandidates.push({ x: occ.x - pw - 6, y: rawPy });
              }
            }
          }
          const { px, py } = resolveHoverPillPosition(
            segCandidates,
            pw,
            ph,
            plotWidth,
            activeMainH,
            occupiedRects,
          );
          ctx.fillStyle =
            hoveredSeg.labelBgColor ??
            (theme.isDark !== false ? "rgba(8, 10, 14, 0.92)" : "rgba(255, 255, 255, 0.96)");
          ctx.beginPath();
          safeRoundRect(ctx, px, py, pw, ph, LABEL_RADIUS);
          ctx.fill();
          ctx.strokeStyle = hoveredSeg.glassBorderColor ?? colorToRgba(accent, 0.55);
          ctx.lineWidth = 1;
          ctx.stroke();
          ctx.fillStyle = accent;
          ctx.textBaseline = "middle";
          ctx.fillText(hoveredSegLabel, px + 6, Math.round(py + ph / 2));
        }
        ctx.restore();
      }
    }

    ctx.save();
    ctx.strokeStyle = theme.crosshair;
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 3]);

    ctx.beginPath();
    // Vertical line across full plot
    if (this.crosshairX != null && this.crosshairX >= 0 && this.crosshairX <= plotWidth) {
      const x = snap(this.crosshairX);
      ctx.moveTo(x, 0);
      ctx.lineTo(x, plotHeight);
    }

    // Horizontal line
    if (this.crosshairY != null && this.crosshairY >= 0 && this.crosshairY <= plotHeight) {
      const y = snap(this.crosshairY);
      ctx.moveTo(0, y);
      ctx.lineTo(plotWidth, y);
    }

    ctx.stroke();

    // Subtle intersection focus ring
    if (
      this.crosshairX != null &&
      this.crosshairY != null &&
      this.crosshairX >= 0 &&
      this.crosshairX <= plotWidth &&
      this.crosshairY >= 0 &&
      this.crosshairY <= plotHeight &&
      typeof ctx.arc === "function"
    ) {
      ctx.setLineDash([]);
      ctx.strokeStyle = theme.crosshair;
      ctx.beginPath();
      ctx.arc(snap(this.crosshairX), snap(this.crosshairY), 3.5, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  public refreshHoverData(
    candleData: Float32Array,
    candleCount: number,
    times: Float64Array,
  ): void {
    if (this.hoverLogical == null || candleCount <= 0) return;
    const nearestIdx = Math.round(this.hoverLogical);
    if (nearestIdx < 0) return;
    this.lastHoverKey = null;
    this.hoverData = this.buildHoverData(nearestIdx, candleData, candleCount, times);
    this.onHoverChange?.(this.hoverData);
  }

  public getHoverPrice(): number | null {
    return this.hoverPrice;
  }

  public getHoverLogical(): number | null {
    return this.hoverLogical;
  }

  public getCrosshairX(): number | null {
    return this.crosshairX;
  }

  public getCrosshairY(): number | null {
    return this.crosshairY;
  }

  public getHoverData(): HoverData | null {
    return this.hoverData;
  }

  public get _syncedTime(): number | null {
    return this.syncedTime;
  }

  public getSyncedTime(): number | null {
    return this.syncedTime;
  }

  public destroy(): void {
    this.unsubscribeFromBus();
    this.onHoverChange = null;
    this.onSyncUpdate = null;
    this.cachedSpotlightCtx = null;
    this.cachedSpotlightKey = "";
    this.cachedSpotlightGrad = null;
  }
}
