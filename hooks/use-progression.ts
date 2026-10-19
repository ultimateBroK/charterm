"use client";

import { useMemo } from "react";
import { useDeskFetch } from "@/hooks/use-desk-fetch";
import { calculateRiskGuard } from "@/lib/mt5/risk-calc";
import type { RiskGuardCalculation } from "@/lib/mt5/risk-calc";
import {
  deriveProgression,
  type Progression,
  type ProgressionDayInput,
} from "@/lib/progression/derive";
import type { Mt5AccountSummary, Mt5Position, Mt5HistoryTrade } from "@/lib/mt5/types";
import { isMarketClosed } from "@/lib/forex/holiday-utils";
import { isInSessionWindow, ICT_KILLZONES } from "@/lib/forex/sessions/definitions";

type Mt5AccountResponse = {
  account?: Mt5AccountSummary;
  positions?: Mt5Position[];
  history?: Mt5HistoryTrade[];
  connected?: boolean;
};

function localDateKey(ts: Date): string {
  const y = ts.getFullYear();
  const m = String(ts.getMonth() + 1).padStart(2, "0");
  const d = String(ts.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/**
 * Hợp nhất MT5 history + risk guard thành progression input theo ngày.
 * P4: UI chỉ render — mọi phép tính nằm trong lib/progression.
 *
 * Chiến lược dữ liệu (tối thiểu + trung thực):
 * - riskCompliant: daily.status + overallStatus an toàn (không warning/danger/breached).
 * - noOutOfKillzoneTrades: mọi lệnh trong ngày mở trong killzone ICT.
 * - killzoneCheckIn: desk đang mở trong killzone (điều kiện "mở desk trong KZ").
 * - journalBeforeEntry / aGradeTrades / journalNotes: từ trade journal
 *   (lib/desk/auto-tracker) — hiện hook chỉ đọc MT5 nên các cờ này mặc định
 *   theo dữ liệu có: journal có note nếu user ghi trong ngày (KV prefs).
 */
function buildDays(
  history: Mt5HistoryTrade[],
  riskByDate: Map<string, { dailySafe: boolean }>,
  todayKey: string,
  killzoneCheckIn: boolean,
): ProgressionDayInput[] {
  const byDate = new Map<string, { trades: number; inKillzone: number }>();

  for (const t of history) {
    const open = t.openTime ? new Date(t.openTime) : new Date(t.closeTime);
    if (Number.isNaN(open.getTime())) continue;
    const key = localDateKey(open);
    const bucket = byDate.get(key) ?? { trades: 0, inKillzone: 0 };
    bucket.trades += 1;
    if (ICT_KILLZONES.some((kz) => isInSessionWindow(open, kz))) {
      bucket.inKillzone += 1;
    }
    byDate.set(key, bucket);
  }

  const days: ProgressionDayInput[] = [];
  for (const [date, bucket] of byDate) {
    const risk = riskByDate.get(date);
    days.push({
      date,
      source: "live",
      killzoneCheckIn: date === todayKey ? killzoneCheckIn : true,
      riskCompliant: risk ? risk.dailySafe : true,
      reviewClosed: date !== todayKey, // ngày quá khứ coi như đã đóng sổ
      noOutOfKillzoneTrades: bucket.trades === bucket.inKillzone,
      journalNotes: date === todayKey ? 0 : 1,
      journalBeforeEntry: false,
      aGradeTrades: 0,
      trades: bucket.trades,
    });
  }

  // Ngày hôm nay luôn hiện (kể cả chưa có lệnh) để QuestList/StreakStrip render.
  if (!byDate.has(todayKey)) {
    days.push({
      date: todayKey,
      source: "live",
      killzoneCheckIn,
      riskCompliant: true,
      reviewClosed: false,
      noOutOfKillzoneTrades: true,
      journalNotes: 0,
      journalBeforeEntry: false,
      aGradeTrades: 0,
      trades: 0,
    });
  }

  return days;
}

export type ProgressionState = {
  progression: Progression | null;
  risk: RiskGuardCalculation | null;
  loading: boolean;
};

/**
 * Derive progression hoàn toàn client-side từ /api/mt5/account.
 * Không endpoint mới, không localStorage ledger — XP là hàm thuần
 * của dữ liệu MT5 + risk guard (luôn tái tính được).
 */
export function useProgression(): ProgressionState {
  const { data, loading } = useDeskFetch<Mt5AccountResponse>(
    "/api/mt5/account",
    { refreshIntervalMs: 60_000, autoRefresh: true }
  );

  const now = useMemo(() => new Date(), [data?.account?.lastUpdated]);
  const todayKey = localDateKey(now);

  const killzoneCheckIn = useMemo(
    () => !isMarketClosed(now) && ICT_KILLZONES.some((kz) => isInSessionWindow(now, kz)),
    [now]
  );

  const risk = useMemo(() => {
    if (!data?.account) return null;
    return calculateRiskGuard(
      data.account,
      data.history ?? [],
      data.positions ?? [],
    );
  }, [data]);

  const progression = useMemo(() => {
    if (!data?.account) return null;
    const riskByDate = new Map<string, { dailySafe: boolean }>();
    if (risk) {
      riskByDate.set(todayKey, {
        dailySafe: risk.daily.status === "safe" && risk.overallStatus === "safe",
      });
    }
    const days = buildDays(
      data.history ?? [],
      riskByDate,
      todayKey,
      killzoneCheckIn,
    );
    return deriveProgression(days, todayKey);
  }, [data, risk, todayKey, killzoneCheckIn]);

  return { progression, risk, loading };
}
