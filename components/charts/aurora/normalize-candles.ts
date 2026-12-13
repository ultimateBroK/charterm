"use client";

import { sanitizeOhlcValues, toUnixSeconds } from "@/lib/forex/candle";
import type { TradingCandle } from "@/lib/charts/types";

export function normalizeCandles(candles: TradingCandle[]): TradingCandle[] {
  if (!candles || candles.length === 0) return [];
  const n = candles.length;
  const valid: TradingCandle[] = [];
  let isSorted = true;
  let hasDuplicate = false;
  let prevTime = -Infinity;

  for (let i = 0; i < n; i++) {
    const c = candles[i];
    if (!c || !(c.time > 0)) continue;
    const clean = sanitizeOhlcValues(c.open, c.high, c.low, c.close);
    if (!clean) continue;
    const time = toUnixSeconds(c.time);
    const item =
      time === c.time &&
        clean.open === c.open &&
        clean.high === c.high &&
        clean.low === c.low &&
        clean.close === c.close
        ? c
        : { ...c, time, ...clean };
    if (time <= prevTime) {
      if (time === prevTime) hasDuplicate = true;
      else isSorted = false;
    }
    prevTime = time;
    valid.push(item);
  }

  if (valid.length <= 1) return valid;

  let deduped = valid;
  if (!isSorted) {
    valid.sort((a, b) => a.time - b.time);
    hasDuplicate = true;
  }

  if (hasDuplicate) {
    const d: TradingCandle[] = [];
    for (let i = 0; i < valid.length; i++) {
      const row = valid[i]!;
      if (d.length > 0 && d[d.length - 1]!.time === row.time) {
        d[d.length - 1] = row;
      } else {
        d.push(row);
      }
    }
    deduped = d;
  }

  if (deduped.length <= 1) return deduped;

  const deltas: number[] = [];
  for (let i = 1; i < Math.min(deduped.length, 50); i++) {
    const d = deduped[i]!.time - deduped[i - 1]!.time;
    if (d > 0) deltas.push(d);
  }
  deltas.sort((a, b) => a - b);
  const medianStep = deltas.length > 0 ? deltas[Math.floor(deltas.length / 2)]! : 60;
  const minStep = Math.max(30, Math.floor(medianStep * 0.70));

  let hasViolation = false;
  for (let i = 1; i < deduped.length; i++) {
    if (deduped[i]!.time - deduped[i - 1]!.time < minStep) {
      hasViolation = true;
      break;
    }
  }
  if (!hasViolation) return deduped;

  const filtered: TradingCandle[] = [];
  for (const c of deduped) {
    if (filtered.length === 0) {
      filtered.push(c);
      continue;
    }
    const prev = filtered[filtered.length - 1]!;
    if (c.time - prev.time >= minStep) {
      filtered.push(c);
    } else {
      const prevRange = prev.high - prev.low;
      const currRange = c.high - c.low;
      if (currRange > prevRange) {
        filtered[filtered.length - 1] = c;
      }
    }
  }
  return filtered;
}
