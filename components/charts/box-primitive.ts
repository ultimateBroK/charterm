import type { CanvasRenderingTarget2D } from "fancy-canvas";
import type {
  IChartApi,
  IPrimitivePaneRenderer,
  IPrimitivePaneView,
  ISeriesApi,
  ISeriesPrimitive,
  Logical,
  PrimitivePaneViewZOrder,
  SeriesAttachedParameter,
  SeriesType,
  Time,
  UTCTimestamp,
} from "lightweight-charts";

import type { TradingBox, TradingCandle } from "./trading-chart";

class BoxPaneRenderer implements IPrimitivePaneRenderer {
  private _source: BoxPrimitive;

  constructor(source: BoxPrimitive) {
    this._source = source;
  }

  public draw(target: CanvasRenderingTarget2D): void {
    target.useMediaCoordinateSpace((scope) => {
      this._drawImpl(scope.context, scope.mediaSize.width, scope.mediaSize.height);
    });
  }

  private _drawImpl(ctx: CanvasRenderingContext2D, width: number, height: number): void {
    const chart = this._source.chart;
    const series = this._source.series;
    const boxes = this._source.boxes;
    const candles = this._source.candles;

    if (!chart || !series || !boxes.length) return;

    // The pane media space already excludes the right price scale and the time
    // axis, so `width`/`height` are exactly the drawable plot area — do NOT
    // subtract the price-scale width again (that cuts open-ended zones short).
    const maxPlotX = width;
    const mainPaneHeight = height;
    const timeScale = chart.timeScale();
    const n = candles.length;
    if (n === 0) return;

    // Estimate bar spacing & half-bar offset for candle boundary alignment
    let barSpacing = 6;
    if (n >= 2) {
      const c0 = timeScale.logicalToCoordinate(0 as Logical);
      const c1 = timeScale.logicalToCoordinate(1 as Logical);
      if (c0 != null && c1 != null) {
        barSpacing = Math.abs(c1 - c0);
      }
    }
    const halfBar = barSpacing > 0 ? barSpacing / 2 : 3;

    // Time-to-candle-logical mapper with historical/future step extrapolation
    const candleStep =
      n >= 2 ? (candles[n - 1]!.time - candles[0]!.time) / (n - 1) : 60;

    const findLogicalForTime = (sec?: number): number | null => {
      if (sec == null || n === 0) return null;
      if (sec < candles[0]!.time && candleStep > 0) {
        return Math.round((sec - candles[0]!.time) / candleStep);
      }
      if (sec > candles[n - 1]!.time && candleStep > 0) {
        return (n - 1) + Math.round((sec - candles[n - 1]!.time) / candleStep);
      }

      let low = 0;
      let high = n - 1;
      while (low <= high) {
        const mid = (low + high) >> 1;
        const t = candles[mid]!.time;
        if (t === sec) return mid;
        if (t < sec) low = mid + 1;
        else high = mid - 1;
      }
      return Math.max(0, high);
    };

    ctx.save();
    // Clip strictly to main candle pane area (never bleeds into right price scale or sub-panes)
    ctx.beginPath();
    ctx.rect(0, 0, maxPlotX, mainPaneHeight);
    ctx.clip();

    for (let i = 0; i < boxes.length; i++) {
      const b = boxes[i]!;
      const yTop = series.priceToCoordinate(b.top);
      const yBottom = series.priceToCoordinate(b.bottom);
      if (yTop == null || yBottom == null) continue;

      // Enforce a minimum visible band so thin FVG gaps stay readable,
      // applied consistently to fill, border and label
      let rawMinY = Math.min(yTop, yBottom);
      let rawMaxY = Math.max(yTop, yBottom);
      const MIN_BOX_H = 3;
      if (rawMaxY - rawMinY < MIN_BOX_H) {
        const mid = (rawMinY + rawMaxY) / 2;
        rawMinY = mid - MIN_BOX_H / 2;
        rawMaxY = mid + MIN_BOX_H / 2;
      }
      const boxH = rawMaxY - rawMinY;

      // Culling: off-screen vertically
      if (rawMaxY < 0 || rawMinY > mainPaneHeight) continue;

      // 1. Resolve start X coordinate
      let startLogical: number | null = null;
      if (typeof b.startBarIndex === "number") {
        startLogical = b.startBarIndex;
      } else if (b.startTime != null) {
        startLogical = findLogicalForTime(b.startTime);
      }

      let x: number | null = null;
      if (startLogical != null) {
        const coord = timeScale.logicalToCoordinate(startLogical as Logical);
        if (coord != null) x = coord - halfBar;
      }
      if (x == null && b.startTime != null) {
        const coord = timeScale.timeToCoordinate(b.startTime as UTCTimestamp);
        if (coord != null) x = coord - halfBar;
      }
      if (x == null) x = 0;

      // 2. Resolve end X coordinate
      let endLogical: number | null = null;
      if (typeof b.endBarIndex === "number") {
        endLogical = b.endBarIndex;
      } else if (b.endTime != null) {
        endLogical = findLogicalForTime(b.endTime);
      }

      let xEnd: number | null = null;
      if (endLogical != null) {
        const coord = timeScale.logicalToCoordinate(endLogical as Logical);
        if (coord != null) xEnd = coord + halfBar;
      }
      if (xEnd == null && b.endTime != null) {
        const coord = timeScale.timeToCoordinate(b.endTime as UTCTimestamp);
        if (coord != null) xEnd = coord + halfBar;
      }

      const isOpenEnded = b.extendRight !== false && b.endBarIndex == null && b.endTime == null;

      if (xEnd == null) {
        if (b.extendRight === false) {
          const endLogicalFallback = n - 1 + (this._source.extraRightBars || 0);
          const coord = timeScale.logicalToCoordinate(endLogicalFallback as Logical);
          xEnd = coord != null ? coord + halfBar : maxPlotX;
        } else {
          // Open-ended ray: extend past maxPlotX so right vertical border is clipped outside
          xEnd = maxPlotX + 30;
        }
      }

      if (xEnd < x) {
        const temp = x;
        x = xEnd;
        xEnd = temp;
      }

      const boxW = xEnd - x;
      if (boxW <= 0) continue;

      // Culling: off-screen horizontally
      if (xEnd < 0 || x > maxPlotX) continue;

      // Draw box fill with subtle vertical glass gradient
      if (b.glassStyle !== false && boxH > 4) {
        // Parse base color → derive top specular (higher alpha) and bottom shadow (lower alpha)
        const alphaMatch = b.color.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/);
        if (alphaMatch) {
          const r = alphaMatch[1], g = alphaMatch[2], bl = alphaMatch[3];
          const a = parseFloat(alphaMatch[4] ?? "1");
          const aTop    = Math.min(1, a * 2.2);   // specular highlight
          const aMid    = a;
          const aBottom = Math.max(0, a * 0.5);   // subtle shadow
          const grad = ctx.createLinearGradient(0, rawMinY, 0, rawMaxY);
          grad.addColorStop(0,   `rgba(${r},${g},${bl},${aTop})`);
          grad.addColorStop(0.5, `rgba(${r},${g},${bl},${aMid})`);
          grad.addColorStop(1,   `rgba(${r},${g},${bl},${aBottom})`);
          ctx.fillStyle = grad;
        } else {
          ctx.fillStyle = b.color;
        }
        ctx.fillRect(x, rawMinY, boxW, boxH);
      } else {
        ctx.fillStyle = b.color;
        ctx.fillRect(x, rawMinY, boxW, boxH);
      }

      // Draw box border — snapped to half-pixels for crisp 1px lines
      if (b.borderColor) {
        const bx = Math.round(x) + 0.5;
        const by = Math.round(rawMinY) + 0.5;
        const bxEnd = Math.round(xEnd) - 0.5;
        const byEnd = Math.round(rawMaxY) - 0.5;
        ctx.strokeStyle = b.borderColor;
        ctx.lineWidth = 1;
        ctx.setLineDash(b.dashed ? [4, 3] : []);
        if (isOpenEnded) {
          // For open-ended zones, draw top, bottom and start line (no artificial closed cap on the right)
          ctx.beginPath();
          ctx.moveTo(bxEnd, by);
          ctx.lineTo(bx, by);
          ctx.lineTo(bx, byEnd);
          ctx.lineTo(bxEnd, byEnd);
          ctx.stroke();
        } else {
          ctx.strokeRect(bx, by, bxEnd - bx, byEnd - by);
        }
        ctx.setLineDash([]);

        // Specular highlight on top edge (Optical Glass Micro-Bevel)
        if (b.glassStyle !== false && boxW > 8) {
          ctx.save();
          ctx.strokeStyle = "rgba(255, 255, 255, 0.25)";
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(bx, by);
          ctx.lineTo(bxEnd, by);
          ctx.stroke();
          ctx.restore();
        }
      }

      // Dashed midline — FVG Consequent Encroachment (50% CE) or Order Block Mean Threshold (50% MT)
      if (b.midline && boxH >= 8) {
        const midY = Math.round((rawMinY + rawMaxY) / 2) + 0.5;
        const mColor = b.midlineColor || b.borderColor || "rgba(255, 255, 255, 0.65)";
        ctx.save();
        ctx.strokeStyle = mColor;
        ctx.globalAlpha = 0.75;
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.moveTo(x + 1, midY);
        ctx.lineTo(isOpenEnded ? xEnd : xEnd - 1, midY);
        ctx.stroke();
        ctx.restore();

        // Midline label (e.g. "CE 50%", "50% MT", "50% EQ")
        if (b.midlineLabel) {
          const visibleLeft = Math.max(0, x);
          const visibleRight = Math.min(maxPlotX, xEnd);
          if (visibleRight - visibleLeft > 36 && midY >= 14 && midY <= mainPaneHeight - 6) {
            ctx.save();
            ctx.font = "500 8.5px ui-monospace, SFMono-Regular, Menlo, monospace";
            ctx.fillStyle = mColor;
            ctx.globalAlpha = 0.85;
            ctx.fillText(b.midlineLabel, visibleLeft + 4, midY - 2.5);
            ctx.restore();
          }
        }
      }

      // Draw box label - dynamically sticky to visible viewport
      if (b.label) {
        const visibleLeft = Math.max(0, x);
        const visibleRight = Math.min(maxPlotX, xEnd);
        const visibleWidth = visibleRight - visibleLeft;

        if (visibleWidth > 35 && rawMinY + 12 <= mainPaneHeight && rawMaxY >= 10) {
          ctx.save();
          ctx.font = "500 8.5px ui-monospace, SFMono-Regular, Menlo, monospace";
          ctx.fillStyle = b.borderColor || "#f59e0b";
          const labelX = visibleLeft + 4;
          const labelY = Math.min(
            mainPaneHeight - 4,
            Math.max(13, rawMinY + Math.min(13, Math.max(10, boxH / 2 + 3))),
          );
          ctx.fillText(b.label, labelX, labelY);
          ctx.restore();
        }
      }
    }

    ctx.restore();
  }
}

class BoxPaneView implements IPrimitivePaneView {
  private _primitive: BoxPrimitive;
  private _renderer: BoxPaneRenderer;

  constructor(primitive: BoxPrimitive) {
    this._primitive = primitive;
    this._renderer = new BoxPaneRenderer(primitive);
  }

  public zOrder(): PrimitivePaneViewZOrder {
    return "normal";
  }

  public renderer(): IPrimitivePaneRenderer {
    return this._renderer;
  }
}

export class BoxPrimitive implements ISeriesPrimitive<Time> {
  private _chart: IChartApi | null = null;
  private _series: ISeriesApi<SeriesType> | null = null;
  private _requestUpdate: (() => void) | null = null;
  private _boxes: TradingBox[] = [];
  private _candles: TradingCandle[] = [];
  private _mainPaneHeight: number = 460;
  private _extraRightBars: number = 0;
  private _paneView: BoxPaneView;

  constructor() {
    this._paneView = new BoxPaneView(this);
  }

  public get chart(): IChartApi | null {
    return this._chart;
  }

  public get series(): ISeriesApi<SeriesType> | null {
    return this._series;
  }

  public get boxes(): TradingBox[] {
    return this._boxes;
  }

  public get candles(): TradingCandle[] {
    return this._candles;
  }

  public get mainPaneHeight(): number {
    return this._mainPaneHeight;
  }

  public get extraRightBars(): number {
    return this._extraRightBars;
  }

  public attached(param: SeriesAttachedParameter<Time>): void {
    this._chart = param.chart as unknown as IChartApi;
    this._series = param.series;
    this._requestUpdate = param.requestUpdate;
  }

  public detached(): void {
    this._chart = null;
    this._series = null;
    this._requestUpdate = null;
  }

  public updateData(
    boxes: TradingBox[],
    candles: TradingCandle[],
    mainPaneHeight: number,
    extraRightBars: number,
  ): void {
    this._boxes = boxes;
    this._candles = candles;
    this._mainPaneHeight = mainPaneHeight;
    this._extraRightBars = extraRightBars;
    this._requestUpdate?.();
  }

  public updateAllViews(): void {
    // Called by lightweight-charts when scale/viewport changes
  }

  public paneViews(): readonly IPrimitivePaneView[] {
    return [this._paneView];
  }
}
