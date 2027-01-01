import type { ExnessInstrumentConditions } from "@/lib/exness/types";

export type ExnessSizeUnit = "lots" | "value" | "cost";

export function numOr(raw: string | number | null | undefined, fallback = 0): number {
  const n = typeof raw === "number" ? raw : Number.parseFloat(String(raw ?? ""));
  return Number.isFinite(n) ? n : fallback;
}

export function decimalPlaces(step: string | number): number {
  const s = String(step).trim();
  const dot = s.indexOf(".");
  if (dot < 0) return 0;
  return s.slice(dot + 1).replace(/0+$/, "").length;
}

export function snapVolume(vol: number, step: number, min: number, max: number): number {
  if (!Number.isFinite(vol) || vol <= 0 || step <= 0) return 0;
  const steps = Math.floor((vol + 1e-9) / step);
  const snapped = Number((steps * step).toFixed(Math.max(0, decimalPlaces(step))));
  if (snapped + 1e-9 < min) return 0;
  return Math.min(max, snapped);
}

export function exnessLotPresets(cond?: ExnessInstrumentConditions | null): number[] {
  const min = Math.max(0.01, numOr(cond?.volumeMin, 0.01));
  const max = Math.max(min, numOr(cond?.volumeMax, 200));
  const step = Math.max(0.01, numOr(cond?.volumeStep, 0.01));
  const candidates = [min, min * 5, min * 10, min * 50, min * 100];
  const out: number[] = [];
  for (const c of candidates) {
    const snapped = snapVolume(Math.min(max, c), step, min, max);
    if (snapped > 0 && !out.includes(snapped)) {
      out.push(snapped);
    }
    if (out.length === 4) break;
  }
  return out;
}

export type ExnessQuoteTickMap = Record<string, { bid: number; ask: number } | undefined>;

function midPrice(tick?: { bid: number; ask: number }): number | null {
  if (!tick) return null;
  const bid = tick.bid;
  const ask = tick.ask;
  if (Number.isFinite(bid) && Number.isFinite(ask) && bid > 0 && ask > 0) {
    return (bid + ask) / 2;
  }
  return Number.isFinite(bid) && bid > 0 ? bid : null;
}

export function exnessQuoteToAccountRate(
  cond: ExnessInstrumentConditions | null | undefined,
  entryPrice: number,
  accountCurrency = "USD",
  crossTicks?: ExnessQuoteTickMap,
): number | null {
  if (!cond) return 1;
  const acct = accountCurrency.toUpperCase();
  const quote = (cond.quoteCurrency || "").toUpperCase();
  const base = (cond.baseCurrency || "").toUpperCase();
  if (!quote || quote === acct) return 1;
  if (base === acct && entryPrice > 0) return 1 / entryPrice;
  if (crossTicks) {
    const directMid = midPrice(crossTicks[`${quote}${acct}`]);
    if (directMid !== null && directMid > 0) return directMid;
    const inverseMid = midPrice(crossTicks[`${acct}${quote}`]);
    if (inverseMid !== null && inverseMid > 0) return 1 / inverseMid;
  }
  return null;
}

export function exnessNotional(
  cond: ExnessInstrumentConditions | null | undefined,
  entryPrice: number,
  lots: number,
  accountCurrency = "USD",
  crossTicks?: ExnessQuoteTickMap,
): number | null {
  if (!cond || entryPrice <= 0 || lots <= 0) return null;
  const contract = numOr(cond.contractSize, 0);
  if (contract <= 0) return null;
  const rate = exnessQuoteToAccountRate(cond, entryPrice, accountCurrency, crossTicks);
  if (rate === null) return null;
  return lots * contract * entryPrice * rate;
}

export function exnessMargin(
  cond: ExnessInstrumentConditions | null | undefined,
  entryPrice: number,
  lots: number,
  leverage: number,
  accountCurrency = "USD",
  crossTicks?: ExnessQuoteTickMap,
): number | null {
  const notional = exnessNotional(cond, entryPrice, lots, accountCurrency, crossTicks);
  if (notional === null || leverage <= 0) return null;
  // Exness reports marginPercent as a multiplier (e.g. "1" = 100% of leverage margin).
  const mult = Math.max(0.01, numOr(cond?.marginPercent, 1));
  return (notional / leverage) * mult;
}

export function exnessSpreadCost(
  cond: ExnessInstrumentConditions | null | undefined,
  spread: number,
  lots: number,
  entryPrice: number,
  accountCurrency = "USD",
  crossTicks?: ExnessQuoteTickMap,
): number | null {
  if (!cond || spread < 0 || lots <= 0) return null;
  const contract = numOr(cond.contractSize, 0);
  if (contract <= 0) return null;
  const rate = exnessQuoteToAccountRate(cond, entryPrice, accountCurrency, crossTicks);
  if (rate === null) return null;
  return lots * contract * spread * rate;
}

export function exnessPnl(
  cond: ExnessInstrumentConditions | null | undefined,
  entryPrice: number,
  exitPrice: number,
  lots: number,
  side: "buy" | "sell",
  accountCurrency = "USD",
  crossTicks?: ExnessQuoteTickMap,
): number | null {
  if (!cond || entryPrice <= 0 || exitPrice <= 0 || lots <= 0) return null;
  const contract = numOr(cond.contractSize, 0);
  if (contract <= 0) return null;
  const rate = exnessQuoteToAccountRate(cond, exitPrice, accountCurrency, crossTicks);
  if (rate === null) return null;
  const dir = side === "buy" ? 1 : -1;
  return lots * contract * (exitPrice - entryPrice) * dir * rate;
}

export function exnessSwapPerNight(
  cond: ExnessInstrumentConditions | null | undefined,
  lots: number,
  side: "buy" | "sell",
  entryPrice: number,
  accountCurrency = "USD",
  crossTicks?: ExnessQuoteTickMap,
): number | null {
  if (!cond || lots <= 0) return null;
  const rawSwap = numOr(side === "buy" ? cond.swapLong : cond.swapShort, 0);
  if (rawSwap === 0) return 0;
  const contract = numOr(cond.contractSize, 0);
  if (contract <= 0) return null;
  const point = 10 ** -Math.max(0, cond.pointDigits);
  const rate = exnessQuoteToAccountRate(cond, entryPrice, accountCurrency, crossTicks);
  if (rate === null) return null;
  return lots * contract * point * rawSwap * rate;
}

export function exnessLotFromUsd(
  cond: ExnessInstrumentConditions | null | undefined,
  entryPrice: number,
  leverage: number,
  usdAmount: number,
  mode: "value" | "cost",
  accountCurrency = "USD",
  crossTicks?: ExnessQuoteTickMap,
): number {
  if (!cond || entryPrice <= 0 || usdAmount <= 0) return 0;
  const perLotNotional = exnessNotional(cond, entryPrice, 1, accountCurrency, crossTicks);
  if (perLotNotional === null || perLotNotional <= 0) return 0;
  const mult = Math.max(0.01, numOr(cond.marginPercent, 1));
  const denom = mode === "cost" ? (perLotNotional / Math.max(1, leverage)) * mult : perLotNotional;
  if (denom <= 0) return 0;
  const min = numOr(cond.volumeMin, 0.01);
  const max = numOr(cond.volumeMax, 200);
  const step = numOr(cond.volumeStep, 0.01);
  return snapVolume(usdAmount / denom, step, min, max);
}

export function exnessLotFromRisk(
  cond: ExnessInstrumentConditions | null | undefined,
  entryPrice: number,
  slPrice: number,
  equity: number,
  riskPct: number,
  leverage: number,
  freeMargin: number,
  accountCurrency = "USD",
  crossTicks?: ExnessQuoteTickMap,
): number {
  if (!cond || entryPrice <= 0 || slPrice <= 0 || slPrice === entryPrice || equity <= 0) return 0;
  const perLotLoss = Math.abs(
    exnessPnl(cond, entryPrice, slPrice, 1, "buy", accountCurrency, crossTicks) ?? 0,
  );
  if (perLotLoss <= 0) return 0;
  const riskBudget = (equity * riskPct) / 100;
  let lots = riskBudget / perLotLoss;
  const perLotMargin = exnessMargin(cond, entryPrice, 1, leverage, accountCurrency, crossTicks);
  if (perLotMargin !== null && perLotMargin > 0 && freeMargin > 0) {
    lots = Math.min(lots, freeMargin / perLotMargin);
  }
  const min = numOr(cond.volumeMin, 0.01);
  const max = numOr(cond.volumeMax, 200);
  const step = numOr(cond.volumeStep, 0.01);
  return snapVolume(lots, step, min, max);
}

export function exnessStopOutBuffer(equity: number, usedMargin: number, stopoutPct: number): number | null {
  if (usedMargin <= 0) return null;
  return equity - (usedMargin * stopoutPct) / 100;
}

export function exnessStopOutPrice(
  cond: ExnessInstrumentConditions | null | undefined,
  currentPrice: number,
  lots: number,
  side: "buy" | "sell",
  equity: number,
  usedMargin: number,
  stopoutPct: number,
  accountCurrency = "USD",
  crossTicks?: ExnessQuoteTickMap,
): number | null {
  if (!cond || currentPrice <= 0 || lots <= 0 || usedMargin <= 0) return null;
  const buffer = exnessStopOutBuffer(equity, usedMargin, stopoutPct);
  if (buffer === null) return null;
  const contract = numOr(cond.contractSize, 0);
  const rate = exnessQuoteToAccountRate(cond, currentPrice, accountCurrency, crossTicks);
  if (contract <= 0 || rate === null || rate <= 0) return null;
  const perPriceUnit = lots * contract * rate;
  if (perPriceUnit <= 0) return null;
  const move = Math.max(0, buffer) / perPriceUnit;
  const est = side === "buy" ? currentPrice - move : currentPrice + move;
  if (!Number.isFinite(est) || est <= 0) return null;
  return est;
}

export function exnessTripleSwapDay(cond?: ExnessInstrumentConditions | null): string {
  const hit = cond?.swapMultipliers?.find((m) => m.multiplier >= 3);
  return hit?.day ?? "—";
}

export function exnessIsValidVolume(vol: number, cond?: ExnessInstrumentConditions | null): boolean {
  if (!Number.isFinite(vol) || vol <= 0) return false;
  const min = numOr(cond?.volumeMin, 0.01);
  const max = numOr(cond?.volumeMax, 200);
  const step = numOr(cond?.volumeStep, 0.01);
  if (vol + 1e-9 < min || vol - 1e-9 > max) return false;
  const ratio = (vol - min) / step;
  return Math.abs(ratio - Math.round(ratio)) < 1e-6;
}
