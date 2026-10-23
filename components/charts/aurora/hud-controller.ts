import { crosshairBus, type CrosshairSyncEvent } from "@/lib/terminal/crosshair-bus";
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
  TradingCandle,
  ViewportState,
} from "./types";

export interface HoverData {
  timeStr: string;
  timeSec: number;
  open: string;
  high: string;
  low: string;
  close: string;
  changeStr: string;
  isUp: boolean;
}

export class HUDController {
  private paneId: string;
  private syncCrosshair: boolean;
  private decimals: number;

  private crosshairX: number | null = null;
  private crosshairY: number | null = null;
  private hoverLogical: number | null = null;
  private hoverPrice: number | null = null;
  private hoverData: HoverData | null = null;

  private unsubscribeBus: (() => void) | null = null;
  private onHoverChange: ((hover: HoverData | null) => void) | null = null;

  constructor(
    paneId: string = "main",
    syncCrosshair = false,
    decimals = 2,
    onHoverChange?: (hover: HoverData | null) => void,
  ) {
    this.paneId = paneId;
    this.syncCrosshair = syncCrosshair;
    this.decimals = decimals;
    this.onHoverChange = onHoverChange || null;

    if (this.syncCrosshair) {
      this.subscribeToBus();
    }
  }

  public updateConfig(paneId: string, syncCrosshair: boolean, decimals: number): void {
    this.paneId = paneId;
    this.decimals = decimals;

    if (this.syncCrosshair !== syncCrosshair) {
      this.syncCrosshair = syncCrosshair;
      if (syncCrosshair) {
        this.subscribeToBus();
      } else {
        this.unsubscribeFromBus();
      }
    }
  }

  private subscribeToBus(): void {
    this.unsubscribeFromBus();
    this.unsubscribeBus = crosshairBus.subscribe((evt: CrosshairSyncEvent) => {
      if (evt.sourcePaneId === this.paneId) return;

      if (evt.time == null) {
        this.crosshairX = null;
        this.hoverLogical = null;
        (this as any)._syncedTime = null;
      } else {
        // Will be mapped during render using times array
        (this as any)._syncedTime = evt.time;
      }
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
      this.crosshairX = null;
      this.crosshairY = null;
      this.hoverLogical = null;
      this.hoverPrice = null;
      this.hoverData = null;
      if (this.onHoverChange) this.onHoverChange(null);

      if (this.syncCrosshair) {
        crosshairBus.emit({
          sourcePaneId: this.paneId,
          time: null,
        });
      }
      return;
    }

    this.crosshairX = screenX;
    this.crosshairY = screenY;

    // Calculate logical and price
    const logical = screenXToLogical(screenX, viewport.logicalRange, plotWidth);
    const nearestIdx = Math.max(0, Math.min(candleCount - 1, Math.round(logical)));
    const candleTime = times[nearestIdx];

    // Snap crosshair X to the center of the candle
    const snappedScreenX = logicalToScreenX(nearestIdx, viewport.logicalRange, plotWidth);
    this.crosshairX = snappedScreenX;
    this.crosshairY = screenY;
    this.hoverLogical = nearestIdx;
    this.hoverPrice = screenYToPrice(screenY, viewport.priceRange, plotHeight);

    if (candleCount > 0 && nearestIdx >= 0 && nearestIdx < candleCount) {
      const offset = nearestIdx * 8;
      const open = candleData[offset + 2]!;
      const high = candleData[offset + 3]!;
      const low = candleData[offset + 4]!;
      const close = candleData[offset + 5]!;
      const isUp = close >= open;

      const change = close - open;
      const changePct = open !== 0 ? (change / open) * 100 : 0;
      const changeStr = `${change >= 0 ? "+" : ""}${change.toFixed(this.decimals)} (${change >= 0 ? "+" : ""}${changePct.toFixed(2)}%)`;

      const rawTime = candleTime ?? 0;
      const sec = rawTime > 1e11 ? Math.floor(rawTime / 1000) : rawTime;
      const d = new Date(sec * 1000);
      const timeStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
      this.hoverData = {
        timeStr,
        timeSec: sec,
        open: open.toFixed(this.decimals),
        high: high.toFixed(this.decimals),
        low: low.toFixed(this.decimals),
        close: close.toFixed(this.decimals),
        changeStr,
        isUp,
      };

      if (this.onHoverChange) this.onHoverChange(this.hoverData);

      if (this.syncCrosshair && candleTime != null) {
        crosshairBus.emit({
          sourcePaneId: this.paneId,
          time: candleTime,
          price: this.hoverPrice,
        });
      }
    }
  }

  public render(
    ctx: CanvasRenderingContext2D,
    viewport: ViewportState,
    theme: AuroraTheme,
    times: Float64Array,
  ): void {
    const { plotWidth, plotHeight } = viewport.dimensions;

    // Handle external synced time from other panes
    if (this.crosshairX == null && (this as any)._syncedTime != null) {
      const syncedTime = (this as any)._syncedTime;
      const logical = timeToLogical(syncedTime, times);
      const snappedIdx = Math.max(0, Math.min(times.length - 1, Math.round(logical)));
      this.crosshairX = logicalToScreenX(snappedIdx, viewport.logicalRange, plotWidth);
      this.hoverLogical = snappedIdx;
    }

    if (this.crosshairX == null && this.crosshairY == null) return;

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
    ctx.restore();
  }

  public getHoverPrice(): number | null {
    return this.hoverPrice;
  }

  public getHoverLogical(): number | null {
    return this.hoverLogical;
  }

  public getHoverData(): HoverData | null {
    return this.hoverData;
  }

  public destroy(): void {
    this.unsubscribeFromBus();
    this.onHoverChange = null;
  }
}
