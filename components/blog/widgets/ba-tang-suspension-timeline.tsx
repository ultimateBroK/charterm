"use client";

import { useState } from "react";
import { ArticleCard } from "@/components/blog/blog-article-shell";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { cn } from "@/lib/utils";

const SUSPENSION_TIMELINE = [
  {
    step: "Ngày 01",
    phase: "Có dấu hiệu tội phạm",
    window: "Khởi phát thủ tục",
    detail:
      "Cơ quan điều tra xác định hành vi thuộc Chương XVIII (các tội xâm phạm trật tự quản lý kinh tế) và hội đủ ba điều kiện cùng lúc: gây thiệt hại kinh tế nhưng vì mục đích phát triển kinh tế – xã hội, quốc phòng, an ninh; không có yếu tố tham nhũng; dự án chưa hoàn thành, hậu quả do nguyên nhân khách quan và còn phương án khả thi khắc phục. Trên cơ sở đó, cơ quan tố tụng tạm đình chỉ giải quyết nguồn tin, tạm đình chỉ điều tra hoặc hoãn phiên tòa.",
  },
  {
    step: "Năm 0–2",
    phase: "Thời gian khắc phục",
    window: "Treo thời hiệu truy cứu",
    detail:
      "Tổ chức, cá nhân ký cam kết khắc phục hậu quả và tiến độ dự án; cơ quan tố tụng phối hợp với chính quyền, bộ ngành giám sát tiến độ thực hiện. Toàn bộ khoảng thời gian 2 năm này không tính vào thời hiệu truy cứu trách nhiệm hình sự, nghĩa là chiếc đồng hồ pháp lý bị đóng băng hoàn toàn.",
  },
  {
    step: "Năm 2–3",
    phase: "Gia hạn một lần",
    window: "Tối đa thêm 12 tháng",
    detail:
      "Nếu dự án lớn hoặc vướng thủ tục giải ngân, cơ quan có thẩm quyền được gia hạn một lần tối đa 12 tháng. Hết ngưỡng 3 năm mà không khắc phục được theo cam kết thì quyết định tạm đình chỉ bị hủy, guồng máy tố tụng mở lại từ điểm đã dừng.",
  },
  {
    step: "Sau đó",
    phase: "Cửa ra hoặc cửa vào",
    window: "Miễn toàn phần / Giảm nhẹ",
    detail:
      "Khắc phục xong toàn bộ hậu quả và tạo ra hiệu quả kinh tế – xã hội thực tế thì được giữ ở trạng thái không khởi tố, đình chỉ vụ án, hoặc miễn TNHS; đồng nghĩa theo Điều 9 Nghị quyết 37 là miễn luôn kỷ luật. Nếu chỉ khắc phục một phần, tỷ lệ khắc phục được quy đổi thành tình tiết giảm nhẹ khi xét xử.",
  },
] as const;

export function BaTangSuspensionTimelineWidget() {
  const [activeStage, setActiveStage] = useState(0);
  const currentStage = SUSPENSION_TIMELINE[activeStage] ?? SUSPENSION_TIMELINE[0];

  return (
    <ArticleCard className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-subtle pb-4">
        <div>
          <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-muted-foreground">
            Mô phỏng quy trình 4 nấc: Tạm hoãn truy cứu (BLHS 2026)
          </div>
          <h4 className="font-serif text-lg font-semibold text-foreground mt-1">
            Đóng băng đồng hồ tố tụng trong tối đa 3 năm
          </h4>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {SUSPENSION_TIMELINE.map((stage, idx) => (
            <Button
              key={stage.step}
              size="xs"
              variant={activeStage === idx ? "default" : "outline"}
              onClick={() => setActiveStage(idx)}
            >
              <span className="font-mono">{stage.step}</span>
            </Button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-2">
        {SUSPENSION_TIMELINE.map((stage, idx) => {
          const isActive = idx === activeStage;
          return (
            <button
              key={stage.step}
              type="button"
              onClick={() => setActiveStage(idx)}
              className={cn(
                "text-left rounded-lg border p-3 transition-colors cursor-pointer",
                isActive
                  ? "border-primary/50 bg-primary/8 text-foreground"
                  : "border-border-subtle bg-muted/20 text-muted-foreground hover:border-border",
              )}
            >
              <div className="font-mono text-xs font-semibold uppercase tracking-wider">
                {stage.step}
              </div>
              <div className="text-sm font-medium mt-1">{stage.phase}</div>
            </button>
          );
        })}
      </div>

      <div className="rounded-xl border border-border bg-muted/25 p-4 sm:p-5 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-serif text-base font-semibold text-foreground">
            {currentStage.step}: {currentStage.phase}
          </span>
          <Badge variant="warning" size="sm" className="font-mono">
            {currentStage.window}
          </Badge>
        </div>
        <p className="text-sm sm:text-[15px] leading-relaxed text-foreground/90">
          {currentStage.detail}
        </p>
      </div>
    </ArticleCard>
  );
}
