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

import { isMarketClosed, marketClosedReason } from "@/lib/forex/holiday-utils";

export function buildSessionNow(at: Date = new Date(), symbol?: string): DeskSessionResponse {
  const closed = isMarketClosed(at, symbol);
  const reason = marketClosedReason(at, "vi", symbol);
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
    closedReason: reason,
    symbol,
    sessions,
    killzones,
    silverBullets,
    fetchedAt: at.toISOString(),
  };
}
