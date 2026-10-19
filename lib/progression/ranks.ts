/**
 * Desk V2 progression — 8 bậc rank không tụt (plan §3.2).
 * Rank là floor của band XP: XP có thể tụt (điểm số), bậc không hạ.
 */

export type RankId = "L1" | "L2" | "L3" | "L4" | "L5" | "L6" | "L7" | "L8";

export type RankDef = {
  id: RankId;
  nameVi: string;
  nameEn: string;
  minXp: number;
  meaningVi: string;
};

export const RANKS: RankDef[] = [
  {
    id: "L1",
    nameVi: "Tập Sự",
    nameEn: "Novice",
    minXp: 0,
    meaningVi: "Làm quen quy trình kiểm soát rủi ro",
  },
  {
    id: "L2",
    nameVi: "Giữ Nhịp",
    nameEn: "Rhythm",
    minXp: 300,
    meaningVi: "Bắt đầu vào nhịp giao dịch có kế hoạch",
  },
  {
    id: "L3",
    nameVi: "Kỷ Luật",
    nameEn: "Discipline",
    minXp: 900,
    meaningVi: "Không vi phạm rủi ro, ghi chép đều đặn",
  },
  {
    id: "L4",
    nameVi: "Thợ Săn POI",
    nameEn: "POI Hunter",
    minXp: 2000,
    meaningVi: "Chỉ giao dịch đúng vùng giá hợp lưu SMC",
  },
  {
    id: "L5",
    nameVi: "Kiến Trúc Sư",
    nameEn: "Architect",
    minXp: 3600,
    meaningVi: "Xây dựng hệ thống vào lệnh chuẩn mực",
  },
  {
    id: "L6",
    nameVi: "Nhất Quán",
    nameEn: "Consistent",
    minXp: 6000,
    meaningVi: "Duy trì chuỗi on-plan bền vững",
  },
  {
    id: "L7",
    nameVi: "Chuẩn Mực Quỹ",
    nameEn: "Fund Ready",
    minXp: 9600,
    meaningVi: "Đạt toàn bộ chỉ số an toàn quỹ cấp vốn",
  },
  {
    id: "L8",
    nameVi: "Huyền Thoại",
    nameEn: "Legend",
    minXp: 15000,
    meaningVi: "Tự chủ kỷ luật hoàn toàn",
  },
];

/** Bậc hiện tại — floor band, không bao giờ tụt. */
export function rankForXp(xp: number): RankDef {
  const safe = Number.isFinite(xp) && xp > 0 ? xp : 0;
  let current = RANKS[0];
  for (const r of RANKS) {
    if (safe >= r.minXp) current = r;
    else break;
  }
  return current;
}

/** Bậc kế tiếp, hoặc null nếu đã ở L8. */
export function nextRank(xp: number): RankDef | null {
  const cur = rankForXp(xp);
  const idx = RANKS.findIndex((r) => r.id === cur.id);
  return idx >= 0 && idx < RANKS.length - 1 ? RANKS[idx + 1] : null;
}

/** XP còn thiếu tới bậc kế tiếp (0 nếu đã L8). */
export function xpForNextRank(xp: number): number {
  const nx = nextRank(xp);
  if (!nx) return 0;
  return Math.max(0, Math.round(nx.minXp - xp));
}
