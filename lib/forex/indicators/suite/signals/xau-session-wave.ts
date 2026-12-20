import type { Candle } from "@/lib/charts/types";
import { isValidOhlc, toUnixSeconds } from "@/lib/forex/candle";
import {
  ICT_KILLZONES,
  isInSessionWindow,
} from "@/lib/forex/sessions/definitions";
import { nyMinuteOfDay } from "@/lib/forex/sessions/silver-bullet";

const DAY = 86400;
const HOUR = 3600;
const LONDON_KZ = ICT_KILLZONES.find((zone) => zone.id === "london_kz")!;
const NY_AM = ICT_KILLZONES.find((zone) => zone.id === "ny_am")!;
const MIN_ADR_DAYS = 5;
const ADR_WINDOW = 14;
export type XauWaveMode = "dual" | "classic" | "challenge" | "funded";
export type XauWaveSession = "LON" | "NYAM";

export interface XauWaveSignal {
  /** Start of the last closed chart bar, in Unix seconds. */
  time: number;
  confirmedAt: number;
  expiresAt: number;
  expiryET: string;
  rewardR: 2 | 2.5 | 3;
  riskScale: 1 | 0.25;
  session?: XauWaveSession;
  adr14?: number;
  side: "BUY" | "SELL";
  entry: number;
  stop: number;
  target: number;
  dayPosition: number;
  /** Range of the hour preceding the signal. */
  rangeHigh: number;
  rangeLow: number;
}

function xauWaveStep(symbol: string, timeframe: string): number {
  if (symbol.toUpperCase() !== "XAUUSD") return 0;
  switch (timeframe.toLowerCase()) {
    case "m1":
      return 60;
    case "m5":
      return 300;
    case "m15":
      return 900;
    default:
      return 0;
  }
}

type WaveStatus =
  | "unsupported"
  | "incomplete"
  | "warming"
  | "idle"
  | "watching"
  | "waiting"
  | "filtered"
  | "confirmed";

/** Dual-Session Daily Wave (London Open 02:00 NY -> 16:00 NY + NY AM 08:30 NY -> 10:30 NY). */
function computeDualSessionWave(
  candles: readonly Candle[],
  step: number,
  lastClosed: boolean,
): { signals: XauWaveSignal[]; status: WaveStatus; position?: number; adrDays?: number } {
  const signals: XauWaveSignal[] = [];
  const end = candles.length - (lastClosed ? 0 : 1);
  const minBarsForValidDay = Math.max(1, Math.floor((5 * HOUR) / step));

  let status: WaveStatus = "idle";
  let position: number | undefined;
  let day = -1;
  let dayBars = 0;
  let dayHigh = 0;
  let dayLow = Infinity;
  let lonConfirm = 0;
  let nyConfirm = 0;
  let nyClose = 0;
  let lonDone = false;
  let nyDone = false;
  let isWeekend = false;
  let adr14: number | undefined;
  const completedRanges: number[] = [];

  const finalizeDay = () => {
    if (day !== -1 && !isWeekend && dayBars >= minBarsForValidDay && dayHigh > dayLow) {
      completedRanges.push(dayHigh - dayLow);
      if (completedRanges.length > ADR_WINDOW) completedRanges.shift();
    }
  };

  for (let i = 0; i < end; i++) {
    const { time: rawTime, open, high, low, close } = candles[i]!;
    const time = toUnixSeconds(rawTime);
    if (
      !isValidOhlc(open, high, low, close) ||
      low <= 0 ||
      high < Math.max(open, close) ||
      low > Math.min(open, close)
    ) {
      continue;
    }

    const midnight = Math.floor(time / DAY) * DAY;
    if (midnight !== day) {
      finalizeDay();
      day = midnight;
      const weekday = new Date(day * 1000).getUTCDay();
      isWeekend = weekday === 0 || weekday === 6;
      dayBars = 0;
      dayHigh = 0;
      dayLow = Infinity;
      lonDone = false;
      nyDone = false;
      position = undefined;
      adr14 =
        completedRanges.length >= MIN_ADR_DAYS
          ? completedRanges.reduce((a, b) => a + b, 0) / completedRanges.length
          : undefined;
      const noon = day + 12 * HOUR;
      const nyMinAtNoon = nyMinuteOfDay(noon * 1000);
      lonConfirm = noon + (120 - nyMinAtNoon) * 60;
      nyConfirm = noon + (510 - nyMinAtNoon) * 60;
      nyClose = noon + (960 - nyMinAtNoon) * 60;
      status = isWeekend ? "idle" : adr14 == null ? "warming" : "watching";
    }

    if (isWeekend) continue;
    dayBars += 1;
    dayHigh = Math.max(dayHigh, high);
    dayLow = Math.min(dayLow, low);
    const dayRange = dayHigh - dayLow;
    position = dayRange > 0 ? (close - dayLow) / dayRange : undefined;
    const barClose = time + step;

    // Slot A: London Open 02:00 NY -> hold until 16:00 NY, SL = 0.50 * ADR(14), TP = 2.5R.
    if (!lonDone && time < lonConfirm && barClose >= lonConfirm) {
      lonDone = true;
      if (adr14 == null) {
        status = "warming";
      } else if (
        isInSessionWindow(lonConfirm * 1000, LONDON_KZ) &&
        dayRange >= 0.2 * adr14 &&
        position != null &&
        (position < 0.4 || position > 0.6)
      ) {
        const buy = position > 0.6;
        const risk = 0.5 * adr14;
        const signedRisk = buy ? risk : -risk;
        signals.push({
          time,
          confirmedAt: lonConfirm,
          expiresAt: nyClose,
          expiryET: "16:00",
          rewardR: 2.5,
          riskScale: 1,
          session: "LON",
          adr14,
          side: buy ? "BUY" : "SELL",
          entry: close,
          stop: close - signedRisk,
          target: close + 2.5 * signedRisk,
          dayPosition: position,
          rangeHigh: dayHigh,
          rangeLow: dayLow,
        });
        status = "confirmed";
      } else {
        status = "filtered";
      }
    }

    // Slot B: NY AM 08:30 NY -> hold 2h until 10:30 NY, SL = max(0.25*DR, 0.75*pre1h), TP = 2.0R.
    if (!nyDone && time < nyConfirm && barClose >= nyConfirm) {
      nyDone = true;
      if (adr14 == null) {
        status = "warming";
      } else {
        let rangeHigh = 0;
        let rangeLow = Infinity;
        const windowStart = nyConfirm - HOUR;
        for (let j = i; j >= 0; j--) {
          const bar = candles[j]!;
          const jt = toUnixSeconds(bar.time);
          if (jt < windowStart) break;
          if (
            jt < nyConfirm &&
            isValidOhlc(bar.open, bar.high, bar.low, bar.close) &&
            bar.low > 0
          ) {
            rangeHigh = Math.max(rangeHigh, bar.high);
            rangeLow = Math.min(rangeLow, bar.low);
          }
        }
        if (
          isInSessionWindow(nyConfirm * 1000, NY_AM) &&
          dayRange >= 0.25 * adr14 &&
          rangeHigh > rangeLow &&
          position != null &&
          (position < 0.45 || position > 0.55)
        ) {
          const buy = position > 0.55;
          const risk = Math.max(dayRange * 0.25, (rangeHigh - rangeLow) * 0.75);
          const signedRisk = buy ? risk : -risk;
          signals.push({
            time,
            confirmedAt: nyConfirm,
            expiresAt: nyConfirm + 2 * HOUR,
            expiryET: "10:30",
            rewardR: 2,
            riskScale: 1,
            session: "NYAM",
            adr14,
            side: buy ? "BUY" : "SELL",
            entry: close,
            stop: close - signedRisk,
            target: close + 2 * signedRisk,
            dayPosition: position,
            rangeHigh,
            rangeLow,
          });
          status = "confirmed";
        } else if (status !== "confirmed") {
          status = "filtered";
        }
      }
    }
  }

  return { signals, status, position, adrDays: completedRanges.length };
}

/** At most one confirmed signal per slot per UTC day (2 in dual mode, 1 in legacy modes). */
export function computeXauSessionWave(
  candles: readonly Candle[],
  symbol: string,
  timeframe: string,
  lastClosed = false,
  mode: XauWaveMode = "dual",
): { signals: XauWaveSignal[]; status: WaveStatus; position?: number; adrDays?: number } {
  const step = xauWaveStep(symbol, timeframe);
  if (!step) return { signals: [], status: "unsupported" };
  if (mode === "dual") return computeDualSessionWave(candles, step, lastClosed);
  const signals: XauWaveSignal[] = [];
  let status: WaveStatus = "incomplete";
  let position: number | undefined;
  let day = -1;
  let next = -1;
  let confirmation = 0;
  let dayHigh = 0;
  let dayLow = Infinity;
  let deferred = false;
  const classic = mode === "classic";
  const rewardR = mode === "challenge" ? 3 : 2;
  const end = candles.length - (lastClosed ? 0 : 1);

  for (let i = 0; i < end; i++) {
    const { time: rawTime, open, high, low, close, volume } = candles[i]!;
    const time = toUnixSeconds(rawTime);
    const midnight = Math.floor(time / DAY) * DAY;
    if (midnight !== day) {
      day = midnight;
      const weekday = new Date(day * 1000).getUTCDay();
      status = "idle";
      position = undefined;
      next = weekday === 0 || weekday === 6 ? -1 : day;
      // Probe at UTC noon, after any US DST transition and before the decision.
      const noon = day + 12 * HOUR;
      confirmation = noon + (570 - nyMinuteOfDay(noon * 1000)) * 60;
      deferred = false;
      dayHigh = 0;
      dayLow = Infinity;
    }
    if (next === -1) continue;
    if (
      time !== next ||
      !isValidOhlc(open, high, low, close) ||
      low <= 0 ||
      high < Math.max(open, close) ||
      low > Math.min(open, close) ||
      (high === low && volume === 0)
    ) {
      next = -1;
      status = "incomplete";
      position = undefined;
      continue;
    }
    next += step;
    dayHigh = Math.max(dayHigh, high);
    dayLow = Math.min(dayLow, low);
    if (time < confirmation - HOUR) continue;

    const dayRange = dayHigh - dayLow;
    position = dayRange > 0 ? (close - dayLow) / dayRange : undefined;
    status = deferred ? "waiting" : "watching";
    if (next !== confirmation) continue;
    // Recompute the trailing hour at the actual decision, excluding 08:30–08:45 if deferred.
    let rangeHigh = 0;
    let rangeLow = Infinity;
    for (let j = i + 1 - HOUR / step; j <= i; j++) {
      rangeHigh = Math.max(rangeHigh, candles[j]!.high);
      rangeLow = Math.min(rangeLow, candles[j]!.low);
    }
    status = "filtered";
    if (
      !isInSessionWindow(confirmation * 1000, NY_AM) ||
      dayRange <= 0.005 * close ||
      rangeHigh <= rangeLow ||
      position == null ||
      (position >= 0.45 && position <= 0.55)
    ) {
      next = -1;
      continue;
    }
    if (!classic && !deferred && (position < 0.1 || position > 0.9)) {
      deferred = true;
      confirmation += 15 * 60;
      status = "waiting";
      continue;
    }

    next = -1;
    const buy = position > 0.55;
    const risk = Math.max(dayRange * 0.25, (rangeHigh - rangeLow) * 0.75);
    const signedRisk = buy ? risk : -risk;
    signals.push({
      time,
      confirmedAt: confirmation,
      expiresAt: confirmation + (classic ? 2 : 3) * HOUR,
      expiryET: classic ? "11:30" : deferred ? "12:45" : "12:30",
      rewardR,
      riskScale: !classic && (position < 0.25 || position > 0.75) ? 0.25 : 1,
      side: buy ? "BUY" : "SELL",
      entry: close,
      stop: close - signedRisk,
      target: close + rewardR * signedRisk,
      dayPosition: position,
      rangeHigh,
      rangeLow,
    });
    status = "confirmed";
  }
  return { signals, status, position };
}
