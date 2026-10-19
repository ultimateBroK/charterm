"use client";

import { useEffect, useMemo, useState } from "react";
import { useDeskFetch } from "@/hooks/use-desk-fetch";
import { calculateRiskGuard } from "@/lib/mt5/risk-calc";
import type { RiskGuardCalculation } from "@/lib/mt5/risk-calc";
import {
  deriveProgression,
  type Progression,
  type ProgressionDayInput,
} from "@/lib/progression/derive";
import type { Mt5AccountSummary, Mt5Position, Mt5HistoryTrade } from "@/lib/mt5/types";
import type { BacktestRecord } from "@/lib/desk/backtest";
import { getBacktestRecords } from "@/lib/desk/backtest";
import { isMarketClosed } from "@/lib/forex/holiday-utils";
import { isInSessionWindow, ICT_KILLZONES } from "@/lib/forex/sessions/definitions";

function localDateKey(ts: Date): string {
  const y = ts.getFullYear();
  const m = String(ts.getMonth() + 1).padStart(2, "0");
  const d = String(ts.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

type Mt5AccountResponse = {
  account?: Mt5AccountSummary;
  positions?: Mt5Position[];
  history?: Mt5HistoryTrade[];
  connected?: boolean;
};

/**
 * Hợp nhất MT5 history + risk guard + journal (backtest records) thành
 * progression input theo ngày. P4/P5: UI chỉ render — mọi phép tính
 * nằm trong lib/progression.
 *
 * Chiến lược dữ liệu:
 * - riskCompliant: daily.status + overallStatus an toàn.
 * - noOutOfKillzoneTrades: mọi lệnh MT5 trong ngày mở trong killzone ICT.
 * - killzoneCheckIn: desk đang mở trong killzone.
 * - journalBeforeEntry: có record journal tạo TRƯỚC openTime lệnh (±15').
 * - aGradeTrades: record có confluence score >= 70 (A-grade heuristic —
 *   scorecard 9 điểm của plan map ~70/100 confluence).
 * - journalNotes: số record có notes trong ngày.
 */
function buildDays(
  history: Mt5HistoryTrade[],
  journal: BacktestRecord[],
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

  // Journal theo ngày: ghi trước lệnh + A-grade + notes.
  const journalByDate = new Map<
    string,
    { count: number; notes: number; aGrade: number; preEntries: number }
  >();
  for (const r of journal) {
    const created = new Date(r.createdAt);
    if (Number.isNaN(created.getTime())) continue;
    const key = localDateKey(created);
    const j = journalByDate.get(key) ?? { count: 0, notes: 0, aGrade: 0, preEntries: 0 };
    j.count += 1;
    if (r.notes && r.notes.trim().length > 0) j.notes += 1;
    if ((r.score ?? 0) >= 70) j.aGrade += 1;
    journalByDate.set(key, j);
  }
  // journal_before_entry: record tồn tại trước openTime lệnh MT5 cùng ngày (+15').
  for (const t of history) {
    if (!t.openTime) continue;
    const open = new Date(t.openTime);
    if (Number.isNaN(open.getTime())) continue;
    const date = localDateKey(open);
    const j = journalByDate.get(date);
    if (!j) continue;
    const hasPre = journal.some((r) => {
      const c = new Date(r.createdAt).getTime();
      return Number.isFinite(c) && c <= open.getTime() + 15 * 60_000;
    });
    if (hasPre) j.preEntries += 1;
  }

  const days: ProgressionDayInput[] = [];
  for (const [date, bucket] of byDate) {
    const risk = riskByDate.get(date);
    const j = journalByDate.get(date);
    days.push({
      date,
      source: "live",
      killzoneCheckIn: date === todayKey ? killzoneCheckIn : true,
      riskCompliant: risk ? risk.dailySafe : true,
      reviewClosed: date !== todayKey, // ngày quá khứ coi như đã đóng sổ
      noOutOfKillzoneTrades: bucket.trades === bucket.inKillzone,
      journalNotes: j?.notes ?? 0,
      journalBeforeEntry: (j?.preEntries ?? 0) > 0,
      aGradeTrades: j?.aGrade ?? 0,
      trades: bucket.trades,
    });
  }

  // Ngày có journal nhưng không có lệnh MT5 vẫn tính kỷ luật (kế hoạch/kiên nhẫn).
  for (const [date, j] of journalByDate) {
    if (byDate.has(date)) continue;
    days.push({
      date,
      source: "live",
      killzoneCheckIn: date === todayKey ? killzoneCheckIn : true,
      riskCompliant: true,
      reviewClosed: date !== todayKey,
      noOutOfKillzoneTrades: true,
      journalNotes: j.notes,
      journalBeforeEntry: false,
      aGradeTrades: j.aGrade,
      trades: 0,
    });
  }

  // Ngày hôm nay luôn hiện (kể cả chưa có lệnh) để QuestList/StreakStrip render.
  if (!byDate.has(todayKey) && !journalByDate.has(todayKey)) {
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

  // Journal (backtest records) — localStorage, hydration-safe qua effect.
  const [journal, setJournal] = useState<BacktestRecord[]>([]);
  useEffect(() => {
    setJournal(getBacktestRecords());
  }, [data?.account?.lastUpdated]);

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
      journal,
      riskByDate,
      todayKey,
      killzoneCheckIn,
    );
    return deriveProgression(days, todayKey);
  }, [data, journal, risk, todayKey, killzoneCheckIn]);

  return { progression, risk, loading };
}
