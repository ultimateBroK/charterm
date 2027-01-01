"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { HistoryIcon, TargetIcon } from "lucide-react";
import { Badge } from "@/components/panelui/badge";
import { cn } from "@/lib/utils";

const PREPARATION_STAGES = [
  {
    stage: "Giai đoạn 1",
    time: "2017 – 2019",
    name: "Khởi động Ý chí & Dọn đường Pháp lý",
    action: "Nghị quyết 18-NQ/TW (HNTW 6 Khóa XII) đặt phát súng lệnh sắp xếp tinh gọn bộ máy; Ủy ban Thường vụ Quốc hội ra Nghị quyết 653/2019 định ra tiêu chí dân số, diện tích cụ thể để sáp nhập xã, huyện.",
    significance: "Đúc sẵn cái khuôn pháp lý hoàn chỉnh từ 6 năm trước.",
  },
  {
    stage: "Giai đoạn 2",
    time: "2019 – 2022",
    name: "Thí nghiệm Mô hình Cai trị Mới",
    action: "Diễn tập quy mô lớn: Thí điểm bỏ Hội đồng nhân dân (HĐND) cấp phường tại Hà Nội, TP.HCM và Đà Nẵng. Quyền lực tập trung vào UBND chịu sự điều hành trực tiếp từ trên.",
    significance: "Đo lường phản ứng xã hội và kiểm chứng mô hình chính quyền 2 cấp.",
  },
  {
    stage: "Giai đoạn 3",
    time: "2020 – 2024",
    name: "Rèn Đúc Thanh Gươm Công Nghệ",
    action: "Đề án 06, CCCD gắn chip, Cơ sở dữ liệu quốc gia về dân cư tập trung tại Bộ Công An; ép buộc áp dụng hóa đơn điện tử, máy tính tiền kết nối thuế và thanh toán số.",
    significance: "Giám sát định danh con người và dòng tiền theo thời gian thực.",
  },
  {
    stage: "Giai đoạn 4",
    time: "2016 – 2024",
    name: "Dọn dẹp Bàn cờ Nhân sự ('Đốt Lò')",
    action: "Chiến dịch chống tham nhũng triệt hạ hàng loạt 'sứ quân' địa phương, các Bí thư, Chủ tịch tỉnh có mạng lưới sân sau bám rễ sâu, dọn chỗ cho dàn lãnh đạo mới trẻ hơn và trung thành với Trung ương.",
    significance: "Xóa sổ chướng ngại vật về con người trước khi đập bỏ cấu trúc.",
  },
];

export function CuocDaiPhauStagesExplorer() {
  const [activeStage, setActiveStage] = useState<number>(0);
  const current = PREPARATION_STAGES[activeStage] ?? PREPARATION_STAGES[0];

  return (
    <div className="my-6 rounded-2xl border border-border/80 dark:border-amber-500/30 bg-card p-4 sm:p-6 space-y-4 shadow-2xs">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div className="text-xs font-mono font-bold text-amber-900 dark:text-amber-400 uppercase flex items-center gap-2">
          <HistoryIcon className="size-4 text-amber-800 dark:text-amber-400" /> Tiến Trình 4 Giai Đoạn Chuẩn Bị
        </div>
        <span className="text-[11px] text-muted-foreground font-mono">Bấm từng giai đoạn để xem chi tiết</span>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {PREPARATION_STAGES.map((stg, idx) => (
          <button
            key={stg.stage}
            type="button"
            onClick={() => setActiveStage(idx)}
            className={cn(
              "p-3 rounded-xl border text-left transition-all cursor-pointer space-y-1",
              activeStage === idx
                ? "border-amber-600 bg-amber-100/80 text-amber-950 dark:border-amber-500 dark:bg-amber-500/20 dark:text-amber-300 shadow-2xs font-bold"
                : "border-border/80 bg-background/80 hover:bg-accent text-muted-foreground",
            )}
          >
            <div className={cn("text-micro font-mono", activeStage === idx ? "text-amber-900 dark:text-amber-400 font-bold" : "text-muted-foreground")}>
              {stg.time}
            </div>
            <div className="text-xs font-bold text-foreground truncate">{stg.stage}</div>
          </button>
        ))}
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={activeStage}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.2 }}
          className="rounded-xl border border-stone-200 dark:border-amber-500/30 bg-stone-50/60 dark:bg-amber-950/20 p-4 sm:p-5 space-y-3 shadow-2xs"
        >
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div className="text-sm font-bold text-amber-950 dark:text-amber-400">
              {current.stage}: {current.name}
            </div>
            <Badge variant="outline" className="font-mono text-xs text-amber-900 border-amber-300 bg-amber-100/50 dark:text-amber-300 dark:border-amber-500/40 dark:bg-transparent">
              {current.time}
            </Badge>
          </div>
          <p className="text-xs sm:text-sm text-foreground/90 leading-relaxed">{current.action}</p>
          <div className="text-xs font-mono text-amber-900 dark:text-amber-300/90 pt-2 border-t border-border/60 dark:border-amber-500/20 flex items-start gap-1.5">
            <TargetIcon className="size-3.5 shrink-0 mt-0.5" />
            <span>Ý nghĩa chiến lược: {current.significance}</span>
          </div>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
