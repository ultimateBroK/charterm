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
import { getSymbolMarketStatus, isPerp247Source } from "@/lib/forex/market-schedule";

export function buildSessionNow(
  at: Date = new Date(),
  symbol?: string,
  source?: string | null,
): DeskSessionResponse {
  const symDetail = getSymbolMarketStatus(symbol || "EURUSD", at, "vi", source);
  const isPerp = isPerp247Source(source);
  const closed = isPerp ? false : symbol ? symDetail.isClosed : isMarketClosed(at, undefined, source);
  const reason = closed ? marketClosedReason(at, "vi", symbol, source) : null;
  const reasonEn = closed ? marketClosedReason(at, "en", symbol, source) : null;

  let holidayNotice: string | null = null;
  let holidayNoticeEn: string | null = null;
  if (!closed && !isPerp) {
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
