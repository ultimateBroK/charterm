/**
 * Desk V2 progression — chuỗi ngày on-plan (plan §3.1 StreakStrip).
 *
 * Ngày off-plan hiển thị XÁM, đứt chuỗi KHÔNG báo động đỏ
 * (không kích hoạt hoảng loạn khi trade).
 */

export type StreakDay = {
  /** ISO date yyyy-mm-dd (múi giờ local của trader). */
  date: string;
  /** Ngày tuân thủ kế hoạch (kỷ luật + rủi ro an toàn). */
  onPlan: boolean;
};

export type StreakResult = {
  /** Chuỗi on-plan liên tục tính tới ngày cuối. */
  current: number;
  longest: number;
  /** Các ngày làm đứt chuỗi (render xám). */
  brokenDates: string[];
};

export function computeStreaks(days: StreakDay[]): StreakResult {
  const sorted = [...days].sort((a, b) => a.date.localeCompare(b.date));
  const brokenDates: string[] = [];

  let current = 0;
  let longest = 0;
  let run = 0;

  for (const d of sorted) {
    if (d.onPlan) {
      run += 1;
      current = run;
    } else {
      if (run > 0) brokenDates.push(d.date);
      run = 0;
      current = 0;
    }
    if (run > longest) longest = run;
  }

  return { current, longest, brokenDates };
}
