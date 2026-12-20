import type { Candle } from "@/lib/charts/types";
import { isValidOhlc, toUnixSeconds } from "@/lib/forex/candle";

const DAY = 86400;
const M5 = 300;
export const ASIA_END = 7 * 3600;
const LONDON_START = ASIA_END + 1800;
export const LONDON_END = 9 * 3600;
const VOLUME_PERIOD = 20;

export interface AsianSweepRules {
  strictRange: boolean;
  strictDepth: boolean;
  pipSize: 0.01 | 0.1;
  stopPips: number;
  minRvol: number;
}

export const DEFAULT_SWEEP_RULES: AsianSweepRules = {
  strictRange: false,
  strictDepth: false,
  pipSize: 0.1,
  stopPips: 2,
  minRvol: 1.4,
};

export interface AsianRange {
  day: number;
  high: number;
  low: number;
  mid: number;
  ideal: boolean;
}

export interface AsianSweepSignal {
  time: number;
  confirmedAt: number;
  side: "BUY" | "SELL";
  entry: number;
  stop: number;
  tp1: number;
  tp2: number;
  rvol: number;
  depthPips: number;
}

type Status =
  | "unsupported"
  | "idle"
  | "incomplete"
  | "forming"
  | "range"
  | "watching"
  | "swept"
  | "noVolume"
  | "lowVolume"
  | "filtered"
  | "confirmed"
  | "finished";

interface SweepResult {
  ranges: AsianRange[];
  signals: AsianSweepSignal[];
  /** First valid price rejection per day that could not pass the volume check. */
  blocked: { time: number; boundary: "AH" | "AL"; rvol: number | null }[];
  status: Status;
}

// The decision clock is always M5. A partial M1 group must never confirm a sweep.
export function computeAsianSweep(
  candles: readonly Candle[],
  symbol: string,
  timeframe: string,
  lastClosed = false,
  rules: AsianSweepRules = DEFAULT_SWEEP_RULES,
): SweepResult {
  const ranges: AsianRange[] = [];
  const signals: AsianSweepSignal[] = [];
  const blocked: SweepResult["blocked"] = [];
  const step =
    timeframe.toLowerCase() === "m1"
      ? 60
      : timeframe.toLowerCase() === "m5"
        ? M5
        : 0;
  if (symbol.toUpperCase() !== "XAUUSD" || !step)
    return { ranges, signals, blocked, status: "unsupported" };
  const end = candles.length - (lastClosed ? 0 : 1);
  let status: Status = "idle";
  let day = -1,
    next = -1;
  let high = -Infinity,
    low = Infinity,
    volume = 0;
  let asia: AsianRange | undefined;
  let sweep: { sell: boolean; wick: number; start: number } | undefined;
  let inside = false;
  const history: number[] = [];
  for (let i = 0; i < end; i++) {
    const bar = candles[i]!;
    const time = toUnixSeconds(bar.time);
    const midnight = Math.floor(time / DAY) * DAY;
    if (day !== midnight) {
      day = midnight;
      const weekday = new Date(day * 1000).getUTCDay();
      next = weekday === 0 || weekday === 6 ? -1 : day;
      status = next < 0 ? "idle" : "forming";
      history.length = 0;
      asia = undefined;
      sweep = undefined;
      inside = false;
      high = -Infinity;
      low = Infinity;
      volume = 0;
    }
    if (next < 0) continue;
    if (
      time !== next ||
      !isValidOhlc(bar.open, bar.high, bar.low, bar.close) ||
      bar.low <= 0 ||
      bar.high < Math.max(bar.open, bar.close) ||
      bar.low > Math.min(bar.open, bar.close) ||
      (bar.high === bar.low && bar.volume === 0)
    ) {
      status = "incomplete";
      next = -1;
      continue;
    }
    next += step;
    high = Math.max(high, bar.high);
    low = Math.min(low, bar.low);
    volume +=
      bar.volume != null && Number.isFinite(bar.volume) && bar.volume > 0
        ? bar.volume
        : NaN;
    if (next % M5 !== 0) continue;
    const close = bar.close;
    const total =
      history.length === VOLUME_PERIOD
        ? history.reduce((sum, v) => sum + v, 0)
        : NaN;
    const rvol = (volume * VOLUME_PERIOD) / total;
    history.push(volume);
    if (history.length > VOLUME_PERIOD) history.shift();
    volume = 0;
    const elapsed = next - day;
    if (elapsed < ASIA_END) continue;
    const h = high,
      l = low;
    high = -Infinity;
    low = Infinity;
    if (elapsed === ASIA_END) {
      const width = h - l;
      asia = {
        day,
        high: h,
        low: l,
        mid: (h + l) / 2,
        ideal: width >= 8 && width <= 18,
      };
      ranges.push(asia);
      status = "range";
      if (width <= 0 || (rules.strictRange && !asia.ideal)) {
        status = "filtered";
        next = -1;
      }
      continue;
    }
    if (!asia) continue;
    const wasInside = inside;
    inside = close >= asia.low && close <= asia.high;
    if (elapsed <= LONDON_START) continue;
    const last = elapsed === LONDON_END;
    const confirmedAt = next;
    if (last) next = -1;
    status = !Number.isFinite(rvol)
      ? "noVolume"
      : last
        ? "finished"
        : "watching";
    const above = h > asia.high,
      below = l < asia.low;
    // Discard two-sided bars and breaks already running before the window.
    if ((above && below) || (sweep && (sweep.sell ? below : above))) {
      sweep = undefined;
      continue;
    }
    if (!sweep && wasInside && (above || below)) {
      sweep = { sell: above, wick: above ? h : l, start: confirmedAt };
    }
    if (!sweep) continue;
    const sell = sweep.sell;
    sweep.wick = sell ? Math.max(sweep.wick, h) : Math.min(sweep.wick, l);
    if (close <= asia.low || close >= asia.high) {
      if (confirmedAt - sweep.start >= 2 * M5 || last) sweep = undefined;
      else status = "swept";
      continue;
    }
    // Only the first return close can confirm. Never reuse its wick on a later volume spike.
    const wick = sweep.wick;
    sweep = undefined;
    const depth = sell ? wick - asia.high : asia.low - wick;
    const depthPips = Number((depth / rules.pipSize).toFixed(6));
    if (
      (rules.strictDepth && (depthPips < 5 || depthPips > 25)) ||
      (sell ? close <= asia.mid : close >= asia.mid)
    ) {
      status = "filtered";
      continue;
    }
    if (!Number.isFinite(rvol) || rvol <= rules.minRvol) {
      status = Number.isFinite(rvol) ? "lowVolume" : "noVolume";
      // Keep watching for a confirmed signal, without stacking labels on repeated sweeps.
      if ((blocked.at(-1)?.time ?? -Infinity) < day) {
        blocked.push({
          time,
          boundary: sell ? "AH" : "AL",
          rvol: Number.isFinite(rvol) ? rvol : null,
        });
      }
      continue;
    }
    signals.push({
      time,
      confirmedAt,
      side: sell ? "SELL" : "BUY",
      entry: close,
      stop: wick + (sell ? 1 : -1) * rules.stopPips * rules.pipSize,
      tp1: asia.mid,
      tp2: sell ? asia.low : asia.high,
      rvol,
      depthPips,
    });
    status = "confirmed";
    next = -1;
  }
  return { ranges, signals, blocked, status };
}
