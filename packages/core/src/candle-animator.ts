import type { Candle } from "./types";

export type CandleTickDirection = "up" | "down" | "neutral";

export interface CandlePulseState {
  direction: CandleTickDirection;
  intensity: number; // 0.0 -> 1.0
}

export interface CandleAnimatorOptions {
  /**
   * Exponential easing rate k. Default 26.0 (converges ~95% in ~115ms).
   */
  easeRate?: number;
  /**
   * Decay rate of the momentum pulse per second. Default 3.5 (~280ms duration).
   */
  pulseDecayRate?: number;
  /**
   * Price convergence tolerance. Default 1e-6.
   */
  priceEpsilon?: number;
  /**
   * If true, snaps immediately without animation (e.g. accessibility prefers-reduced-motion).
   */
  reducedMotion?: boolean;
}

/**
 * Zero-allocation real-time candle kinematics lerp engine.
 * Smoothly interpolates live tick updates on the active candle at 60-120 FPS.
 */
export class CandleAnimator {
  private target: Candle = {
    time: 0,
    open: 0,
    high: 0,
    low: 0,
    close: 0,
    volume: 0,
  };

  private current: Candle = {
    time: 0,
    open: 0,
    high: 0,
    low: 0,
    close: 0,
    volume: 0,
  };

  private pulse: CandlePulseState = {
    direction: "neutral",
    intensity: 0,
  };

  private isAnimating = false;
  private lastTimestamp = 0;
  private easeRate = 26.0;
  private pulseDecayRate = 3.5;
  private priceEpsilon = 1e-6;
  private reducedMotion = false;

  constructor(options?: CandleAnimatorOptions) {
    if (options?.easeRate !== undefined) {
      this.easeRate = options.easeRate;
    }
    if (options?.pulseDecayRate !== undefined) {
      this.pulseDecayRate = options.pulseDecayRate;
    }
    if (options?.priceEpsilon !== undefined) {
      this.priceEpsilon = options.priceEpsilon;
    }
    if (options?.reducedMotion !== undefined) {
      this.reducedMotion = options.reducedMotion;
    } else if (typeof window !== "undefined" && window.matchMedia) {
      try {
        this.reducedMotion = window.matchMedia(
          "(prefers-reduced-motion: reduce)",
        ).matches;
      } catch {
        this.reducedMotion = false;
      }
    }
  }

  public setReducedMotion(enabled: boolean): void {
    this.reducedMotion = enabled;
    if (enabled && this.isAnimating) {
      this.snap();
    }
  }

  public setEaseRate(rate: number): void {
    this.easeRate = Math.max(1.0, rate);
  }

  public setPulseDecayRate(rate: number): void {
    this.pulseDecayRate = Math.max(0.1, rate);
  }

  public isCurrentlyAnimating(): boolean {
    return this.isAnimating;
  }

  public getCurrent(): Readonly<Candle> {
    return this.current;
  }

  public getTarget(): Readonly<Candle> {
    return this.target;
  }

  public getPulse(): Readonly<CandlePulseState> {
    return this.pulse;
  }

  /**
   * Updates target values from incoming server/tick data.
   * If new candle or forceSnap: immediately snaps current = target without lerp.
   */
  public updateTarget(candle: Candle, forceSnap = false): void {
    const isNewBar = this.target.time === 0 || candle.time !== this.target.time;

    if (forceSnap || this.reducedMotion || isNewBar) {
      this.target.time = candle.time;
      this.target.open = candle.open;
      this.target.high = candle.high;
      this.target.low = candle.low;
      this.target.close = candle.close;
      this.target.volume = candle.volume;

      this.current.time = candle.time;
      this.current.open = candle.open;
      this.current.high = candle.high;
      this.current.low = candle.low;
      this.current.close = candle.close;
      this.current.volume = candle.volume;

      this.pulse.direction = "neutral";
      this.pulse.intensity = 0;
      this.isAnimating = false;
      this.lastTimestamp = 0;
      return;
    }

    // Same bar live update
    const delta = candle.close - this.current.close;
    if (Math.abs(delta) > this.priceEpsilon) {
      this.pulse.direction = delta > 0 ? "up" : "down";
      this.pulse.intensity = 1.0;
    }

    this.target.open = candle.open;
    this.target.close = candle.close;
    this.target.high = Math.max(candle.high, candle.close);
    this.target.low = Math.min(candle.low, candle.close);
    this.target.volume = candle.volume;

    const needsCloseLerp =
      Math.abs(this.target.close - this.current.close) > this.priceEpsilon;
    const needsHighLerp =
      Math.abs(this.target.high - this.current.high) > this.priceEpsilon;
    const needsLowLerp =
      Math.abs(this.target.low - this.current.low) > this.priceEpsilon;

    if (needsCloseLerp || needsHighLerp || needsLowLerp || this.pulse.intensity > 0) {
      if (!this.isAnimating) {
        this.lastTimestamp = 0;
      }
      this.isAnimating = true;
    }
  }

  /**
   * Starts a newly formed live candle from its open price so body and wicks
   * extend smoothly instead of popping in abruptly.
   */
  public spawnBar(candle: Candle): void {
    const cleanHigh = Math.max(candle.open, candle.high, candle.close);
    const cleanLow = Math.min(candle.open, candle.low, candle.close);
    const hasExcursion =
      Math.abs(candle.close - candle.open) > this.priceEpsilon ||
      Math.abs(cleanHigh - candle.open) > this.priceEpsilon ||
      Math.abs(cleanLow - candle.open) > this.priceEpsilon;

    if (this.reducedMotion || !hasExcursion) {
      this.updateTarget(candle, true);
      return;
    }

    this.target.time = candle.time;
    this.target.open = candle.open;
    this.target.high = cleanHigh;
    this.target.low = cleanLow;
    this.target.close = candle.close;
    this.target.volume = candle.volume;

    this.current.time = candle.time;
    this.current.open = candle.open;
    this.current.high = candle.open;
    this.current.low = candle.open;
    this.current.close = candle.open;
    this.current.volume = candle.volume;

    this.pulse.direction = candle.close >= candle.open ? "up" : "down";
    this.pulse.intensity = 0.8;
    this.isAnimating = true;
    this.lastTimestamp = 0;
  }

  /**
   * Advances kinematics interpolation by one frame.
   * Returns true if visual state changed and redraw is required, false if settled.
   */
  public step(now: number): boolean {
    if (!this.isAnimating) {
      return false;
    }

    if (this.lastTimestamp <= 0) {
      this.lastTimestamp = now;
      return true;
    }

    const rawDt = (now - this.lastTimestamp) / 1000;
    this.lastTimestamp = now;

    if (!Number.isFinite(rawDt) || rawDt < 0) {
      return false;
    }

    if (rawDt >= 0.25) {
      // Long pause or tab switch (>250ms): snap immediately to prevent lagging artifacts
      this.snap();
      return true;
    }

    // Clamp dt between 1ms (1000 FPS) and 100ms (10 FPS)
    const dt = Math.max(0.001, Math.min(0.1, rawDt));

    // Continuous exponential decay independent of frame rate
    const alpha = 1.0 - Math.exp(-this.easeRate * dt);

    // 1. Interpolate close price
    this.current.close += (this.target.close - this.current.close) * alpha;

    // 2. Interpolate high wick: expands dynamically with close or targets new high
    if (this.current.close > this.current.high) {
      this.current.high = this.current.close;
    } else if (this.target.high > this.current.high) {
      this.current.high += (this.target.high - this.current.high) * alpha;
    } else {
      this.current.high = Math.max(this.current.close, this.target.high);
    }

    // 3. Interpolate low wick: shrinks/expands dynamically with close or targets new low
    if (this.current.close < this.current.low) {
      this.current.low = this.current.close;
    } else if (this.target.low < this.current.low) {
      this.current.low += (this.target.low - this.current.low) * alpha;
    } else {
      this.current.low = Math.min(this.current.close, this.target.low);
    }

    // Open & time & volume always match target
    this.current.open = this.target.open;
    this.current.time = this.target.time;
    this.current.volume = this.target.volume;

    // 4. Decay pulse intensity
    if (this.pulse.intensity > 0) {
      this.pulse.intensity = Math.max(0, this.pulse.intensity - dt * this.pulseDecayRate);
      if (this.pulse.intensity < 0.01) {
        this.pulse.intensity = 0;
      }
    }

    // 5. Check convergence (both absolute epsilon and relative 1e-6 tolerance)
    const closeDiff = Math.abs(this.target.close - this.current.close);
    const highDiff = Math.abs(this.target.high - this.current.high);
    const lowDiff = Math.abs(this.target.low - this.current.low);

    const isCloseConverged =
      closeDiff <= this.priceEpsilon ||
      closeDiff / Math.max(1, Math.abs(this.target.close)) <= 1e-6;
    const isHighConverged =
      highDiff <= this.priceEpsilon ||
      highDiff / Math.max(1, Math.abs(this.target.high)) <= 1e-6;
    const isLowConverged =
      lowDiff <= this.priceEpsilon ||
      lowDiff / Math.max(1, Math.abs(this.target.low)) <= 1e-6;

    if (
      isCloseConverged &&
      isHighConverged &&
      isLowConverged &&
      this.pulse.intensity <= 0
    ) {
      this.current.close = this.target.close;
      this.current.high = this.target.high;
      this.current.low = this.target.low;
      this.pulse.intensity = 0;
      this.isAnimating = false;
    }

    return true;
  }

  /**
   * Immediately snaps current state to target state and halts animation.
   */
  public snap(): void {
    this.current.time = this.target.time;
    this.current.open = this.target.open;
    this.current.high = this.target.high;
    this.current.low = this.target.low;
    this.current.close = this.target.close;
    this.current.volume = this.target.volume;

    this.pulse.intensity = 0;
    this.pulse.direction = "neutral";
    this.isAnimating = false;
    this.lastTimestamp = 0;
  }

  /**
   * Resets all internal states.
   */
  public reset(): void {
    this.target = { time: 0, open: 0, high: 0, low: 0, close: 0, volume: 0 };
    this.current = { time: 0, open: 0, high: 0, low: 0, close: 0, volume: 0 };
    this.pulse = { direction: "neutral", intensity: 0 };
    this.isAnimating = false;
    this.lastTimestamp = 0;
  }
}
