import { decimalPlaces, numOr, snapVolume } from "@/lib/common/order-math";
import type {
  ExnessHmrPeriod,
  ExnessInstrumentConditions,
  ExnessTradeSession,
} from "@/lib/exness/types";

export { decimalPlaces, numOr, snapVolume };

export type ExnessSizeUnit = "lots" | "value" | "cost";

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

const WEEK_DAYS: Record<string, number> = {
  sun: 0,
  mon: 1,
  tue: 2,
  wed: 3,
  thu: 4,
  fri: 5,
  sat: 6,
};

const WEEK_SECONDS = 7 * 86_400;

function parseWeekSessionSec(raw?: string): number | null {
  if (!raw) return null;
  const m = raw.trim().match(/^([A-Za-z]{3}),\s*(\d{2}):(\d{2}):(\d{2})$/);
  if (!m) return null;
  const day = WEEK_DAYS[m[1].toLowerCase()];
  if (day === undefined) return null;
  const h = Number(m[2]);
  const min = Number(m[3]);
  const sec = Number(m[4]);
  if (h > 23 || min > 59 || sec > 59) return null;
  return day * 86_400 + h * 3600 + min * 60 + sec;
}

export function exnessHasEnabledSession(cond?: ExnessInstrumentConditions | null): boolean {
  const sessions = cond?.tradeSessions;
  if (!sessions || sessions.length === 0) return false;
  return sessions.some((s) => s.tradeMode === "enabled");
}

/**
 * Computes the next UTC epoch ms when an Exness instrument enters an `enabled` session.
 * Returns null if no sessions exist or none are enabled.
 */
export function getNextExnessOpenMs(
  cond?: ExnessInstrumentConditions | null,
  nowMs = Date.now(),
): number | null {
  const sessions = cond?.tradeSessions;
  if (!sessions || sessions.length === 0 || !Number.isFinite(nowMs) || nowMs <= 0) return null;

  const d = new Date(nowMs);
  const nowWeekSec =
    d.getUTCDay() * 86_400 + d.getUTCHours() * 3600 + d.getUTCMinutes() * 60 + d.getUTCSeconds();

  let bestDeltaSec: number | null = null;
  for (const s of sessions) {
    if (s.tradeMode !== "enabled") continue;
    const startSec = parseWeekSessionSec(s.weekStartTime);
    if (startSec === null) continue;
    let delta = startSec - nowWeekSec;
    if (delta <= 0) delta += WEEK_SECONDS;
    if (bestDeltaSec === null || delta < bestDeltaSec) {
      bestDeltaSec = delta;
    }
  }
  return bestDeltaSec === null ? null : nowMs + bestDeltaSec * 1000;
}

export function formatExnessCountdown(remainingMs: number, isVi: boolean): string {
  const totalMin = Math.max(1, Math.ceil(remainingMs / 60_000));
  const days = Math.floor(totalMin / 1440);
  const hours = Math.floor((totalMin % 1440) / 60);
  const mins = totalMin % 60;
  if (days > 0) {
    return isVi
      ? `${days}n ${hours}g`
      : `${days}d ${hours}h`;
  }
  if (hours > 0) {
    return isVi
      ? `${hours}g ${mins}p`
      : `${hours}h ${mins}m`;
  }
  return isVi ? `${mins}p` : `${mins}m`;
}

export type ExnessTzMode = "local" | "utc";

export type ParsedExnessHmrPeriod = {
  id: string;
  kind: "regular" | "periodic";
  startRaw: string;
  endRaw: string;
  startMs: number | null;
  endMs: number | null;
  weekStartSec: number | null;
  weekEndSec: number | null;
  durationMin: number | null;
  leverageNum: number | null;
  marginPercent: string | null;
  impactsAccount: boolean;
  marginMultiplier: number | null;
  isActive: boolean;
};

const DAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;
const DAY_LABELS_VI = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"] as const;

function parseDatedUtcMs(raw?: string): number | null {
  if (!raw) return null;
  const m = raw.trim().match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2}):(\d{2})$/);
  if (!m) return null;
  return Date.UTC(
    Number(m[1]),
    Number(m[2]) - 1,
    Number(m[3]),
    Number(m[4]),
    Number(m[5]),
    Number(m[6]),
  );
}

function getLocalOffsetMin(): number {
  return -new Date().getTimezoneOffset();
}

function fmtHhMm(h: number, m: number): string {
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export function formatExnessDuration(durationMin: number | null, isVi: boolean): string {
  if (durationMin === null || !Number.isFinite(durationMin) || durationMin <= 0) return "—";
  const rounded = Math.max(1, Math.round(durationMin));
  const h = Math.floor(rounded / 60);
  const m = rounded % 60;
  if (h > 0 && m > 0) return isVi ? `${h}g ${m}p` : `${h}h ${m}m`;
  if (h > 0) return isVi ? `${h}g` : `${h}h`;
  return isVi ? `${m}p` : `${m}m`;
}

export function parseExnessHmrPeriods(
  periods: readonly ExnessHmrPeriod[],
  accountLeverage: number,
  nowMs = Date.now(),
  marketOpen = true,
): ParsedExnessHmrPeriod[] {
  const safeLev = Number.isFinite(accountLeverage) && accountLeverage > 0 ? accountLeverage : 0;
  const seen = new Set<string>();
  const out: ParsedExnessHmrPeriod[] = [];

  for (let i = 0; i < periods.length; i++) {
    const p = periods[i];
    const startRaw = (p.start ?? "").trim();
    const endRaw = (p.end ?? "").trim();
    const rawObj = (p.raw ?? {}) as Record<string, unknown>;
    const rawType = typeof rawObj.event_type === "string" ? rawObj.event_type : "";
    const id = String(rawObj.period_id ?? `${startRaw}-${i}`);

    const startMs = parseDatedUtcMs(startRaw);
    const endMs = parseDatedUtcMs(endRaw);
    const weekStartSec = startMs === null ? parseWeekSessionSec(startRaw) : null;
    const weekEndSec = endMs === null ? parseWeekSessionSec(endRaw) : null;
    const isRegular = rawType === "regular" || startMs !== null;

    let durationMin: number | null = null;
    if (startMs !== null && endMs !== null && endMs > startMs) {
      durationMin = (endMs - startMs) / 60_000;
    } else if (weekStartSec !== null && weekEndSec !== null) {
      let delta = weekEndSec - weekStartSec;
      if (delta <= 0) delta += WEEK_SECONDS;
      durationMin = delta / 60;
    }

    const leverageNum = p.leverage ? numOr(p.leverage, NaN) : NaN;
    const validLev = Number.isFinite(leverageNum) && leverageNum > 0 ? leverageNum : null;
    const dedupeKey = `${isRegular ? "regular" : "periodic"}|${startRaw}|${endRaw}|${validLev ?? p.marginPercent ?? ""}`;
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);

    const impactsAccount = Boolean(validLev && safeLev > 0 && validLev < safeLev);
    const marginMultiplier = impactsAccount && validLev ? safeLev / validLev : null;

    let isActive = false;
    if (marketOpen) {
      if (isRegular && startMs !== null && endMs !== null && nowMs > 0) {
        isActive = nowMs >= startMs && nowMs <= endMs;
      } else if (!isRegular && weekStartSec !== null && weekEndSec !== null && nowMs > 0) {
        const d = new Date(nowMs);
        const nowWeekSec =
          d.getUTCDay() * 86_400 + d.getUTCHours() * 3600 + d.getUTCMinutes() * 60 + d.getUTCSeconds();
        isActive =
          weekEndSec >= weekStartSec
            ? nowWeekSec >= weekStartSec && nowWeekSec <= weekEndSec
            : nowWeekSec >= weekStartSec || nowWeekSec <= weekEndSec;
      }
    }

    out.push({
      id,
      kind: isRegular ? "regular" : "periodic",
      startRaw,
      endRaw,
      startMs,
      endMs,
      weekStartSec,
      weekEndSec,
      durationMin,
      leverageNum: validLev,
      marginPercent: p.marginPercent ?? null,
      impactsAccount,
      marginMultiplier,
      isActive,
    });
  }

  return out.sort((a, b) => {
    if (a.isActive !== b.isActive) return a.isActive ? -1 : 1;
    if (a.kind !== b.kind) return a.kind === "regular" ? -1 : 1;
    if (a.kind === "regular") {
      return (a.startMs ?? Infinity) - (b.startMs ?? Infinity);
    }
    const dayRank = (sec: number | null) => {
      if (sec === null) return 999_999;
      const d = Math.floor(sec / 86_400);
      const monFirst = d === 0 ? 6 : d - 1;
      return monFirst * 86_400 + (sec % 86_400);
    };
    return dayRank(a.weekStartSec) - dayRank(b.weekStartSec);
  });
}

export function formatExnessHmrWindow(
  item: ParsedExnessHmrPeriod,
  tzMode: ExnessTzMode,
  isVi: boolean,
): string {
  const offsetMin = tzMode === "local" ? getLocalOffsetMin() : 0;
  const labels = isVi ? DAY_LABELS_VI : DAY_LABELS;

  if (item.kind === "regular" && item.startMs !== null && item.endMs !== null) {
    const s = new Date(item.startMs + offsetMin * 60_000);
    const e = new Date(item.endMs + offsetMin * 60_000);
    const sDay = `${String(s.getUTCDate()).padStart(2, "0")}/${String(s.getUTCMonth() + 1).padStart(2, "0")}`;
    const eDay = `${String(e.getUTCDate()).padStart(2, "0")}/${String(e.getUTCMonth() + 1).padStart(2, "0")}`;
    const sTime = fmtHhMm(s.getUTCHours(), s.getUTCMinutes());
    const eTime = fmtHhMm(e.getUTCHours(), e.getUTCMinutes());
    return sDay === eDay ? `${sDay} ${sTime}–${eTime}` : `${sDay} ${sTime}–${eDay} ${eTime}`;
  }

  if (item.weekStartSec !== null && item.weekEndSec !== null) {
    const shift = (sec: number) => (((sec + offsetMin * 60) % WEEK_SECONDS) + WEEK_SECONDS) % WEEK_SECONDS;
    const s = shift(item.weekStartSec);
    const e = shift(item.weekEndSec);
    const sDayIdx = Math.floor(s / 86_400);
    const eDayIdx = Math.floor(e / 86_400);
    const sTime = fmtHhMm(Math.floor((s % 86_400) / 3600), Math.floor((s % 3600) / 60));
    const eTime = fmtHhMm(Math.floor((e % 86_400) / 3600), Math.floor((e % 3600) / 60));
    return sDayIdx === eDayIdx
      ? `${labels[sDayIdx]} ${sTime}–${eTime}`
      : `${labels[sDayIdx]} ${sTime}–${labels[eDayIdx]} ${eTime}`;
  }

  return `${item.startRaw || "—"}–${item.endRaw || "—"}`;
}

export type ExnessDaySchedule = {
  dayIndex: number;
  dayLabel: string;
  ranges: Array<{
    startMin: number;
    endMin: number;
    label: string;
    tradeMode: string;
  }>;
};

/**
 * Merges contiguous weekly sessions of the same mode and splits them cleanly by weekday.
 */
export function groupExnessSessionsByDay(
  sessions: readonly ExnessTradeSession[],
  tzMode: ExnessTzMode,
  isVi: boolean,
  offsetMinOverride?: number,
): ExnessDaySchedule[] {
  const offsetSec =
    (offsetMinOverride ?? (tzMode === "local" ? getLocalOffsetMin() : 0)) * 60;
  const labels = isVi ? DAY_LABELS_VI : DAY_LABELS;

  type Seg = { start: number; end: number; tradeMode: string };
  const byDay: Seg[][] = Array.from({ length: 7 }, () => []);

  const pushWrapped = (startSec: number, endSec: number, tradeMode: string) => {
    let s = ((startSec % WEEK_SECONDS) + WEEK_SECONDS) % WEEK_SECONDS;
    let len = endSec - startSec;
    if (len <= 0) return;
    while (len > 0) {
      const dayIdx = Math.floor(s / 86_400);
      const dayEnd = (dayIdx + 1) * 86_400;
      const chunk = Math.min(len, dayEnd - s);
      byDay[dayIdx].push({
        start: s % 86_400,
        end: (s % 86_400) + chunk,
        tradeMode,
      });
      s = (s + chunk) % WEEK_SECONDS;
      len -= chunk;
    }
  };

  for (const row of sessions) {
    const rawS = parseWeekSessionSec(row.weekStartTime);
    const rawE = parseWeekSessionSec(row.weekEndTime);
    if (rawS === null || rawE === null) continue;
    const endInclusive = rawE + 1; // e.g. 23:59:59 -> 24:00:00
    const len = endInclusive >= rawS ? endInclusive - rawS : endInclusive + WEEK_SECONDS - rawS;
    pushWrapped(rawS + offsetSec, rawS + offsetSec + len, row.tradeMode);
  }

  // Mon -> Sun display order
  const order = [1, 2, 3, 4, 5, 6, 0];
  return order
    .map((dayIndex) => {
      const sorted = byDay[dayIndex].sort((a, b) => a.start - b.start);
      const merged: Seg[] = [];
      for (const seg of sorted) {
        const prev = merged[merged.length - 1];
        if (prev && prev.tradeMode === seg.tradeMode && seg.start <= prev.end + 2) {
          prev.end = Math.max(prev.end, seg.end);
        } else {
          merged.push({ ...seg });
        }
      }
      const ranges = merged.map((seg) => {
        const sMin = Math.floor(seg.start / 60);
        const eMin = Math.min(1440, Math.round(seg.end / 60));
        const sLabel = fmtHhMm(Math.floor(sMin / 60), sMin % 60);
        const eLabel = eMin >= 1440 ? "24:00" : fmtHhMm(Math.floor(eMin / 60), eMin % 60);
        return {
          startMin: sMin,
          endMin: eMin,
          label: `${sLabel}–${eLabel}`,
          tradeMode: seg.tradeMode,
        };
      });
      return { dayIndex, dayLabel: labels[dayIndex], ranges };
    })
    .filter((d) => d.ranges.length > 0);
}
