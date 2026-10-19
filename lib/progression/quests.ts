/**
 * Desk V2 progression — quest hằng ngày (plan §3.1 QuestList).
 *
 * 3 quest/ngày xoay vòng TẤT ĐỊNH theo date (hash đơn giản) — không random
 * runtime, cùng ngày luôn ra cùng 3 quest, ngày khác xoay tiếp.
 * Quest chỉ thưởng kỷ luật: không đọc profit/win/loss.
 */

export type QuestDef = {
  id: string;
  labelVi: string;
  labelEn: string;
  xp: number;
  /** Diễn giải điều kiện hoàn thành cho trader. */
  hintVi: string;
};

export const QUEST_POOL: QuestDef[] = [
  {
    id: "killzone_checkin_3",
    labelVi: "Check-in Killzone 3 buổi",
    labelEn: "Check in 3 killzones",
    xp: 15,
    hintVi: "Mở desk trong ít nhất 3 khung Killzone trong ngày.",
  },
  {
    id: "journal_all_entries",
    labelVi: "Nhật ký trước mọi lệnh",
    labelEn: "Journal every entry",
    xp: 20,
    hintVi: "Mỗi lệnh đều có record nhật ký tạo trước openTime ±15'.",
  },
  {
    id: "zero_outside_killzone",
    labelVi: "0 lệnh ngoài Killzone",
    labelEn: "Zero out-of-killzone trades",
    xp: 20,
    hintVi: "Không có lệnh nào vào ngoài giờ Killzone cả ngày.",
  },
  {
    id: "risk_guard_green",
    labelVi: "Giữ khiên rủi ro xanh",
    labelEn: "Keep risk guard green",
    xp: 15,
    hintVi: "daily.status và overallStatus an toàn tới cuối ngày.",
  },
  {
    id: "review_note_3_lines",
    labelVi: "Review cuối phiên 3 dòng",
    labelEn: "Write a 3-line review",
    xp: 10,
    hintVi: "Đóng sổ cuối phiên với ít nhất 3 dòng note chất lượng.",
  },
  {
    id: "no_revenge_after_sl",
    labelVi: "Không trả đũa sau SL",
    labelEn: "No revenge after SL",
    xp: 20,
    hintVi: "Sau một lệnh SL, không vào lệnh mới trong 30 phút.",
  },
  {
    id: "walk_after_two_losses",
    labelVi: "Rời bàn sau 2 thua",
    labelEn: "Step away after 2 losses",
    xp: 15,
    hintVi: "Dừng giao dịch trong ngày sau 2 lệnh SL liên tiếp.",
  },
];

/** Hash date thành index seed ổn định (không phụ thuộc runtime). */
function dateSeed(date: string): number {
  let h = 0;
  for (let i = 0; i < date.length; i++) {
    h = (h * 31 + date.charCodeAt(i)) | 0;
  }
  return Math.abs(h);
}

/**
 * 3 quest cho ngày, xoay vòng theo seed ngày: index lấy từ
 * seed, seed+1, seed+2 (mod pool). Ngày kế tiếp dịch chuyển
 * tự nhiên vì chuỗi date đổi → seed đổi.
 */
export function dailyQuests(date: string): QuestDef[] {
  const seed = dateSeed(date);
  const out: QuestDef[] = [];
  for (let k = 0; k < 3; k++) {
    const q = QUEST_POOL[(seed + k) % QUEST_POOL.length];
    if (!out.includes(q)) out.push(q);
  }
  // Trường hợp trùng hiếm (pool < 3): lấp bằng vòng thứ hai.
  for (const q of QUEST_POOL) {
    if (out.length >= 3) break;
    if (!out.includes(q)) out.push(q);
  }
  return out;
}
