/**
 * Desk V2 progression — 7 nguồn XP kỷ luật (plan §3.3).
 *
 * Nguyên tắc bất biến: KHÔNG nguồn XP nào đọc profit/win/loss.
 * Thưởng kỷ luật, kiên nhẫn, tuân thủ rủi ro — không thưởng kết quả.
 * Cap 150 XP/ngày (trước multiplier). Multiplier theo streak:
 * 1 + 0.02 × min(streak, 25) — tối đa ×1.5.
 */

export type XpEventId =
  | "check_in_killzone"
  | "journal_before_entry"
  | "a_grade_executed"
  | "no_fomo"
  | "risk_compliant"
  | "review_closed"
  | "patient_day";

/** XP cố định theo plan — không cấu hình hoá, tránh tune thành cờ bạc. */
export const XP_EVENT_XP: Record<XpEventId, number> = {
  check_in_killzone: 10,
  journal_before_entry: 20,
  a_grade_executed: 50,
  no_fomo: 25,
  risk_compliant: 30,
  review_closed: 20,
  patient_day: 30,
};

export const DAILY_XP_CAP = 150;

export const STREAK_MULTIPLIER_STEP = 0.02;
export const STREAK_MULTIPLIER_MAX_STREAK = 25;
export const STREAK_MULTIPLIER_CEILING = 1.5;

export type XpDayFlags = {
  /** Mở desk trong khung Killzone ICT. */
  checkInKillzone: boolean;
  /** Record nhật ký tạo trước openTime MT5 ±15'. */
  journalBeforeEntry: boolean;
  /** Setup đạt điểm Scorecard ≥ 7 và có lệnh. */
  aGradeExecuted: boolean;
  /** 0 lệnh nào vào ngoài giờ Killzone. */
  noFomo: boolean;
  /** daily.status và overallStatus an toàn. */
  riskCompliant: boolean;
  /** Đóng sổ cuối phiên + ít nhất 1 dòng note. */
  reviewClosed: boolean;
  /** Không có lệnh nào trong ngày + đã hoàn tất review. */
  patientDay: boolean;
};

export type XpDayResult = {
  /** Tổng XP event trước cap (chỉ để hiển thị chi tiết). */
  raw: number;
  /** XP sau cap 150. */
  base: number;
  /** 1 + 0.02 × min(streak, 25). */
  multiplier: number;
  /** base × multiplier, làm tròn 1 chữ số (0.1 XP). */
  total: number;
  events: XpEventId[];
};

export function streakMultiplier(streak: number): number {
  const s =
    Number.isFinite(streak) && streak > 0 ? streak : 0;
  const m =
    1 + STREAK_MULTIPLIER_STEP * Math.min(s, STREAK_MULTIPLIER_MAX_STREAK);
  return Math.min(m, STREAK_MULTIPLIER_CEILING);
}

/**
 * XP một ngày. `patientDay` thay thế (không cộng chồng) các event
 * thuộc ngày có lệnh: không thể vừa "patient" vừa "a_grade_executed"
 * hay "journal_before_entry" — engine chỉ tính event patient_day và
 * bỏ 2 event lệnh nếu cờpatient bật, tránh double-dip.
 */
export function xpForDay(flags: XpDayFlags, streak: number): XpDayResult {
  const events: XpEventId[] = [];
  let raw = 0;

  const patient = flags.patientDay === true;

  const add = (id: XpEventId) => {
    events.push(id);
    raw += XP_EVENT_XP[id];
  };

  if (flags.checkInKillzone) add("check_in_killzone");
  if (flags.journalBeforeEntry && !patient) add("journal_before_entry");
  if (flags.aGradeExecuted && !patient) add("a_grade_executed");
  if (flags.noFomo) add("no_fomo");
  if (flags.riskCompliant) add("risk_compliant");
  if (flags.reviewClosed) add("review_closed");
  if (patient) add("patient_day");

  const base = Math.min(raw, DAILY_XP_CAP);
  const multiplier = streakMultiplier(streak);
  const total = Math.round(base * multiplier * 10) / 10;

  return { raw, base, multiplier, total, events };
}
