import {
  activeWindows,
  FOREX_SESSIONS,
  ICT_KILLZONES,
  utcMinuteOfDay,
} from "@/lib/forex/sessions/definitions";
import {
  activeSilverBullets,
  SILVER_BULLET_WINDOWS,
} from "@/lib/forex/sessions/silver-bullet";

import type { DeskSessionResponse } from "./types";

import { getRegionalHolidayInfo, isMarketClosed, marketClosedReason } from "@/lib/forex/holiday-utils";
import { getSymbolMarketStatus } from "@/lib/forex/market-schedule";

export function buildSessionNow(at: Date = new Date(), symbol?: string): DeskSessionResponse {
  const symDetail = getSymbolMarketStatus(symbol || "EURUSD", at, "vi");
  const closed = symbol ? symDetail.isClosed : isMarketClosed(at);
  const reason = closed ? marketClosedReason(at, "vi", symbol) : null;
  const reasonEn = closed ? marketClosedReason(at, "en", symbol) : null;

  let holidayNotice: string | null = null;
  let holidayNoticeEn: string | null = null;
  if (!closed) {
    if (symDetail.status === "holiday_early_close") {
      holidayNotice = symDetail.localeReason.vi;
      holidayNoticeEn = symDetail.localeReason.en;
    } else {
      const reg = getRegionalHolidayInfo(at);
      if (reg) {
        holidayNotice = `Nghỉ Lễ ${reg.date} (${reg.vi}) — Thanh khoản mỏng`;
        holidayNoticeEn = `Market Holiday ${reg.date} (${reg.en}) — Thin Liquidity`;
      }
    }
  }

  const reopenTimeVN = closed ? (symDetail.countdown?.timeVN ?? null) : null;
  const reopenCountdownVi = closed ? (symDetail.countdown?.formattedVi ?? null) : null;
  const reopenCountdownEn = closed ? (symDetail.countdown?.formattedEn ?? null) : null;

  const sessions = activeWindows(at, FOREX_SESSIONS).map((w) => ({
    id: w.id,
    label: w.label,
    kind: w.kind,
    startMin: w.startMin,
    endMin: w.endMin,
  }));
  const killzones = activeWindows(at, ICT_KILLZONES).map((w) => ({
    id: w.id,
    label: w.label,
    kind: w.kind,
    startMin: w.startMin,
    endMin: w.endMin,
  }));

  const activeSb = closed ? new Set<string>() : new Set(activeSilverBullets(at).map((w) => w.id));
  const silverBullets = SILVER_BULLET_WINDOWS.map((w) => ({
    id: w.id,
    label: w.label,
    active: activeSb.has(w.id),
  }));

  return {
    nowUtc: at.toISOString(),
    minuteOfDay: utcMinuteOfDay(at),
    isClosed: closed,
    marketStatus: closed ? symDetail.status : holidayNotice ? "holiday_early_close" : symDetail.status,
    closedReason: reason,
    closedReasonEn: reasonEn,
    holidayNotice,
    holidayNoticeEn,
    reopenTimeVN,
    reopenCountdownVi,
    reopenCountdownEn,
    symbol,
    sessions,
    killzones,
    silverBullets,
    fetchedAt: at.toISOString(),
  };
}
