import type { CandleBufferLayout, TradingCandle } from "./types";

export const CANDLE_STRIDE = 8; // 8 floats per candle = 32 bytes
/**
 * CandleDataBuffer
 * High-performance hybrid storage for financial candle data:
 * 1. this.times (Float64Array): Single source of truth for timestamps (seconds or milliseconds).
 *    Preserves 53-bit precision, preventing Float32 truncation on timestamps > 16.7M (e.g. Unix epochs ~1.7B).
 *    Sole source used for binary search (timeToLogical), crosshairs, and spatial scale queries.
 * 2. this.data (Float32Array): Packed 8-float stride for WebGL2 instanced rendering attributes.
 *    Slot [offset + 1] stores timestamp for GPU attributes / relative offsets.
 */
export class CandleDataBuffer {
  public data: Float32Array;
  public times: Float64Array; // Float64 single source of truth for exact timestamps
  public count: number = 0;
  public capacity: number = 0;
  public isDirty: boolean = true;
  public lastUpdatedIndex: number = -1;

  constructor(initialCapacity = 1024) {
    this.capacity = initialCapacity;
    this.data = new Float32Array(this.capacity * CANDLE_STRIDE);
    this.times = new Float64Array(this.capacity);
  }

  public setCandles(candles: TradingCandle[]): void {
    const n = candles.length;
    this.ensureCapacity(n);
    this.count = n;

    for (let i = 0; i < n; i++) {
      const c = candles[i]!;
      const offset = i * CANDLE_STRIDE;
      const isUp = c.close >= c.open ? 1.0 : 0.0;

      this.data[offset + 0] = i; // logical index
      this.data[offset + 1] = c.time; // Float32 GPU attribute (ground truth in this.times)
      this.data[offset + 2] = c.open;
      this.data[offset + 3] = c.high;
      this.data[offset + 4] = c.low;
      this.data[offset + 5] = c.close;
      this.data[offset + 6] = Number.isFinite(c.volume) ? (c.volume as number) : 0.0;
      this.data[offset + 7] = isUp;

      this.times[i] = c.time;
    }

    this.isDirty = true;
    this.lastUpdatedIndex = n - 1;
  }

  public updateLastCandle(c: TradingCandle): void {
    if (this.count === 0) {
      this.setCandles([c]);
      return;
    }

    const lastIdx = this.count - 1;
    const offset = lastIdx * CANDLE_STRIDE;
    const isUp = c.close >= c.open ? 1.0 : 0.0;

    this.data[offset + 0] = lastIdx;
    this.data[offset + 1] = c.time; // Float32 GPU attribute (ground truth in this.times)
    this.data[offset + 2] = c.open;
    this.data[offset + 3] = c.high;
    this.data[offset + 4] = c.low;
    this.data[offset + 5] = c.close;
    this.data[offset + 6] = Number.isFinite(c.volume) ? (c.volume as number) : 0.0;
    this.data[offset + 7] = isUp;

    this.times[lastIdx] = c.time;
    this.isDirty = true;
    this.lastUpdatedIndex = lastIdx;
  }

  public appendCandle(c: TradingCandle): void {
    this.ensureCapacity(this.count + 1);
    const idx = this.count;
    const offset = idx * CANDLE_STRIDE;
    const isUp = c.close >= c.open ? 1.0 : 0.0;

    this.data[offset + 0] = idx;
    this.data[offset + 1] = c.time; // Float32 GPU attribute (ground truth in this.times)
    this.data[offset + 2] = c.open;
    this.data[offset + 3] = c.high;
    this.data[offset + 4] = c.low;
    this.data[offset + 5] = c.close;
    this.data[offset + 6] = Number.isFinite(c.volume) ? (c.volume as number) : 0.0;
    this.data[offset + 7] = isUp;

    this.times[idx] = c.time;
    this.count++;
    this.isDirty = true;
    this.lastUpdatedIndex = idx;
  }

  public getCandle(index: number): TradingCandle | null {
    if (index < 0 || index >= this.count) return null;
    const offset = index * CANDLE_STRIDE;
    return {
      time: this.times[index]!,
      open: this.data[offset + 2]!,
      high: this.data[offset + 3]!,
      low: this.data[offset + 4]!,
      close: this.data[offset + 5]!,
      volume: this.data[offset + 6]!,
    };
  }

  /**
   * Returns exact 64-bit high-precision timestamp for the candle at index.
   */
  public getTime(index: number): number | null {
    if (index < 0 || index >= this.count) return null;
    return this.times[index]!;
  }

  private ensureCapacity(requiredCount: number): void {
    if (requiredCount <= this.capacity) return;
    let newCap = Math.max(1024, this.capacity * 2);
    while (newCap < requiredCount) {
      newCap *= 2;
    }
    const newData = new Float32Array(newCap * CANDLE_STRIDE);
    const newTimes = new Float64Array(newCap);

    if (this.count > 0) {
      newData.set(this.data.subarray(0, this.count * CANDLE_STRIDE));
      newTimes.set(this.times.subarray(0, this.count));
    }

    this.data = newData;
    this.times = newTimes;
    this.capacity = newCap;
  }

  public getLayout(): CandleBufferLayout {
    return {
      count: this.count,
      buffer: this.data.subarray(0, this.count * CANDLE_STRIDE),
      times: this.times.subarray(0, this.count),
    };
  }

  public destroy(): void {
    this.count = 0;
    this.capacity = 0;
    this.data = new Float32Array(0);
    this.times = new Float64Array(0);
    this.lastUpdatedIndex = -1;
  }
}
