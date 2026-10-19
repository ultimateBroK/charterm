/**
 * Desk V2 progression — derive toàn bộ tiến trình (plan P3).
 *
 * Hàm THUẦN TS: đầu vào là các "ngày giao dịch" đã tổng hợp từ
 * MT5 history + records nhật ký; đầu ra là XP/rank/streak/quests
 * cho UI render. UI không tự cộng điểm.
 *
 * Bất biến: P&L (dayPnl/winCount/lossCount) được chấp nhận trong
 * input nhưng KHÔNG bao giờ đọc bởi phép tính XP.
 */

import type { StreakDay } from "./streaks";
import { computeStreaks } from "./streaks";
import { rankForXp, nextRank, type RankDef } from "./ranks";
import { xpForDay, type XpDayFlags } from "./xp";
import { dailyQuests, type QuestDef } from "./quests";

export type ProgressionDayInput = {
  /** ISO date yyyy-mm-dd. */
  date: string;
  /** Chỉ tính XP khi source === "live" — demo tạm dừng XP. */
  source: "live" | "demo";
  /** Mở desk trong khung Killzone ICT trong ngày. */
  killzoneCheckIn: boolean;
  /** 0 lệnh vào ngoài giờ Killzone. */
  noOutOfKillzoneTrades: boolean;
  /** daily.status + overallStatus an toàn (RiskGuardCalculation). */
  riskCompliant: boolean;
  /** Đã bấm đóng sổ cuối phiên. */
  reviewClosed: boolean;
  /** Số dòng note review cuối ngày (≥1 để review có nội dung). */
  journalNotes: number;
  /** Có record nhật ký tạo trước openTime lệnh (±15'). */
  journalBeforeEntry: boolean;
  /** Số lệnh đạt Scorecard A+ (≥7/9) đã execute. */
  aGradeTrades: number;
  /** Tổng số lệnh trong ngày. */
  trades: number;
  /**
   * Các trường P&L — CÓ trong input để tiện downstream, nhưng engine
   * KHÔNG ĐỌC chúng khi tính XP (xem test "XP math never touches").
   */
  dayPnl?: number;
  winCount?: number;
  lossCount?: number;
};

export type ProgressionDayOutput = {
  date: string;
  source: "live" | "demo";
  xp: number;
  baseXp: number;
  multiplier: number;
  events: string[];
  onPlan: boolean;
};

export type Progression = {
  totalXp: number;
  rank: RankDef;
  nextRank: RankDef | null;
  xpToNextRank: number;
  currentStreak: number;
  longestStreak: number;
  brokenDates: string[];
  days: ProgressionDayOutput[];
  todayQuests: QuestDef[];
};

function dayFlags(day: ProgressionDayInput): XpDayFlags {
  const patientDay =
    day.trades === 0 && day.reviewClosed && day.journalNotes >= 1;
  return {
    checkInKillzone: day.killzoneCheckIn === true,
    journalBeforeEntry: day.journalBeforeEntry === true,
    aGradeExecuted: day.aGradeTrades > 0,
    noFomo: day.noOutOfKillzoneTrades === true,
    riskCompliant: day.riskCompliant === true,
    reviewClosed: day.reviewClosed === true && day.journalNotes >= 1,
    patientDay,
  };
}


export function deriveProgression(
  days: ProgressionDayInput[],
  today?: string,
): Progression {
  const sorted = [...days].sort((a, b) => a.date.localeCompare(b.date));

  // Ngày on-plan: kỷ luật lõi giữ vững (rủi ro an toàn + không FOMO).
  const streakDays: StreakDay[] = sorted.map((d) => ({
    date: d.date,
    onPlan: d.riskCompliant && d.noOutOfKillzoneTrades,
  }));
  const streaks = computeStreaks(streakDays);

  // Streak chạy song song: tính XP từng ngày với streak TRƯỚC ngày đó
  // (ngày hiện tại chưa được thưởng cho chính nó).
  let runningXp = 0;
  let streakBefore = 0;
  const outputs: ProgressionDayOutput[] = [];

  for (const day of sorted) {
    let xp = 0;
    let baseXp = 0;
    let multiplier = 1;
    let events: string[] = [];

    if (day.source === "live") {
      const res = xpForDay(dayFlags(day), streakBefore);
      xp = res.total;
      baseXp = res.base;
      multiplier = res.multiplier;
      events = res.events;
      runningXp += xp;
    }
    const onPlan = day.riskCompliant && day.noOutOfKillzoneTrades;
    outputs.push({
      date: day.date,
      source: day.source,
      xp,
      baseXp,
      multiplier,
      events,
      onPlan,
    });

    if (onPlan) streakBefore += 1;
    else streakBefore = 0;
  }

  const totalXp = Math.round(runningXp * 10) / 10;
  const rank = rankForXp(totalXp);
  const nx = nextRank(totalXp);
  const xpToNextRank = nx ? Math.max(0, Math.round(nx.minXp - totalXp)) : 0;

  const todayDate =
    today ?? (sorted.length > 0 ? sorted[sorted.length - 1].date : "");

  return {
    totalXp,
    rank,
    nextRank: nx,
    xpToNextRank,
    currentStreak: streaks.current,
    longestStreak: streaks.longest,
    brokenDates: streaks.brokenDates,
    days: outputs,
    todayQuests: todayDate ? dailyQuests(todayDate) : [],
  };
}
