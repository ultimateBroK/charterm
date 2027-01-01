"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";

const DEFENSES = [
  {
    title: "“Vùng đất hiếu học, Địa linh nhân kiệt”",
    tag: "Văn mẫu 1",
    desc: "Lấp liếm bằng lý do cải tiến phương pháp giảng dạy và tinh thần vượt khó. Nhưng Tuyên Quang (sáp nhập với Hà Giang) có truyền thống học hành nổi trội gì đâu khi bê bối chấn động năm 2018 vẫn còn nhơ nhuốc chưa rửa sạch?",
    counter: "Không thể dùng khái niệm địa linh nhân kiệt để giải thích sự vượt trội áp đảo 147 điểm 10 so với toàn bộ các trường chuyên danh giá nhất Hà Nội và Sài Gòn.",
  },
  {
    title: "Điểm cao nhờ “Trúng tủ”",
    tag: "Văn mẫu 2",
    desc: "Lý do càng ấu trĩ và nhảm nhí. Thầy cô giáo dạy giỏi tới mấy cũng chỉ luyện trúng dạng cho vài chục con 10 là cùng, không tài nào phù phép đồng loạt đến 147 điểm 10 và hàng trăm điểm 9.0+ ở một đề thi phân hóa cao độ.",
    counter: "Trúng tủ môn Toán với 24 mã đề trắc nghiệm đảo lộn hoàn toàn là bất khả thi về mặt lý thuyết xác suất nếu không có đáp án gốc.",
  },
  {
    title: "“Đừng dìm hàng nỗ lực của các em”",
    tag: "Văn mẫu 3",
    desc: "Chiêu bài lấy tấm bình phong đạo đức và bảo vệ trẻ em để biến những người lên tiếng truy vấn thành kẻ ác độc, ghen ăn tức ở với thành tích học sinh chuyên.",
    counter: "Đánh tráo khái niệm giữa việc bảo vệ quyền lợi trẻ em trung thực với việc tiếp tay cho hành vi cướp đoạt tương lai của hàng ngàn học sinh khác.",
  },
  {
    title: "Lấy học lực thật để che điểm giả",
    tag: "Văn mẫu 4",
    desc: "Đường dây lấy một vài học sinh chuyên có năng lực thật (như giải quốc gia, thủ khoa tiếng Anh) ra làm 'bùa hộ mệnh' cho hơn 100 đứa khác gian lận cùng chuyến tàu, dùng hào quang thật che đậy tội lỗi tập thể.",
    counter: "Vài cá nhân giỏi thật không thể hợp thức hóa cho phổ điểm 148 học sinh khối Xã hội đạt điểm trung bình môn Toán 9.0.",
  },
  {
    title: "“Quy trình nghiêm ngặt, không có sai sót”",
    tag: "Văn mẫu 5",
    desc: "Chiêu phòng thủ hành chính quen thuộc trước khi bị phanh phui, nhằm dán nhãn những ai nghi ngờ khâu in sao, vận chuyển, coi thi và chấm thi là kẻ suy diễn vô căn cứ.",
    counter: "Khi quy trình 'nghiêm ngặt' được chính các mắt xích lãnh đạo cao nhất vô hiệu hóa thì nó chỉ còn là chiếc bình phong che mắt dư luận.",
  },
];

export function CtqDefensesTabs() {
  const [activeDefense, setActiveDefense] = useState<number>(0);
  const current = DEFENSES[activeDefense] ?? DEFENSES[0];

  return (
    <div className="rounded-2xl border border-border/80 bg-card p-4 space-y-4 shadow-sm">
      <div className="flex flex-wrap gap-1.5">
        {DEFENSES.map((d, idx) => (
          <button
            key={d.tag}
            type="button"
            onClick={() => setActiveDefense(idx)}
            className={cn(
              "px-3 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer",
              activeDefense === idx
                ? "bg-destructive text-destructive-foreground shadow-sm"
                : "bg-muted text-muted-foreground hover:bg-muted/80 hover:text-foreground",
            )}
          >
            {d.tag}
          </button>
        ))}
      </div>

      <div className="p-4 rounded-xl bg-muted/40 border border-border/60 space-y-2.5">
        <div className="text-sm font-bold text-rose-500">{current.title}</div>
        <p className="text-xs sm:text-sm text-foreground/90 leading-relaxed">{current.desc}</p>
        <div className="text-xs text-muted-foreground border-t border-border/60 pt-2 flex items-start gap-1.5">
          <span className="font-bold text-amber-500">Thực tế vạch trần:</span>
          <span>{current.counter}</span>
        </div>
      </div>
    </div>
  );
}
