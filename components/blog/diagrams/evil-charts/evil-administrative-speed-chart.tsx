"use client";

import React, { useState } from "react";
import {
  GaugeIcon,
  ZapIcon,
  ActivityIcon,
  FlameIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { EvilRadarChart } from "@/components/evilcharts/charts/recharts-radar-chart";
import type { ChartConfig } from "@/components/evilcharts/ui/recharts-chart";

type SystemMetric = {
  [key: string]: unknown;
  attribute: string;
  threeTier: number; // Mô hình 3 Cấp Cũ (TƯ -> Tỉnh -> Huyện -> Xã)
  twoTier: number;   // Mô hình 2 Cấp Mới (TƯ -> Siêu Tỉnh -> Xã)
};

const SYSTEM_COMPARISON_DATA: SystemMetric[] = [
  { attribute: "Tốc Độ Truyền Lệnh", threeTier: 25, twoTier: 95 },
  { attribute: "Độ Nhạy Cảm Biến Cơ Sở", threeTier: 30, twoTier: 90 },
  { attribute: "Tập Quyền & Chỉ Huy", threeTier: 40, twoTier: 98 },
  { attribute: "Bộ Đệm Giảm Chấn", threeTier: 85, twoTier: 15 },
  { attribute: "Rủi Ro Sụp Đổ Domino (F1)", threeTier: 20, twoTier: 92 },
];

const SPEED_CONFIG = {
  threeTier: {
    label: "Mô hình 3 Cấp (Cũ)",
    color: "#3b82f6",
  },
  twoTier: {
    label: "Mô hình 2 Cấp Siêu Tốc (Mới)",
    color: "#f43f5e",
  },
} satisfies ChartConfig;

export function EvilAdministrativeSpeedChart() {
  const [activeTab, setActiveTab] = useState<"radar" | "feedback">("radar");

  return (
    <div className="my-6 rounded-2xl border border-amber-500/30 bg-card/95 p-4 sm:p-6 shadow-xl backdrop-blur-md">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border/50 pb-4 mb-4">
        <div className="flex items-center gap-3">
          <div className="flex size-9 items-center justify-center rounded-xl bg-amber-500/20 text-amber-500">
            <GaugeIcon className="size-5" />
          </div>
          <div>
            <h4 className="text-sm sm:text-base font-bold text-foreground font-mono">
              So Sánh Mô Hình Quản Trị: 3 Cấp (Cũ) vs 2 Cấp Siêu Tốc (Mới)
            </h4>
            <p className="text-xs text-muted-foreground">
              Đánh đổi giữa bộ đệm giảm chấn và tốc độ đường ống F1 — Hiệu ứng sụp đổ Domino khi xảy ra biến cố
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5 self-start sm:self-auto px-2.5 py-1 rounded-full bg-amber-500/10 border border-amber-500/30 text-[11px] font-mono text-amber-600 dark:text-amber-400 font-semibold">
          <span className="size-1.5 rounded-full bg-amber-500" />
          <span>VẬN HÀNH THỂ CHẾ • DÒNG LỆNH</span>
        </div>
      </div>

      {/* Mode Switcher */}
      <div className="flex gap-2 mb-4">
        <button
          type="button"
          onClick={() => setActiveTab("radar")}
          className={cn(
            "flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold font-mono transition-all cursor-pointer",
            activeTab === "radar"
              ? "bg-amber-600 text-white shadow-md shadow-amber-600/20"
              : "bg-muted/60 text-muted-foreground hover:text-foreground hover:bg-muted"
          )}
        >
          <ActivityIcon className="size-3.5" />
          <span>1. Radar Đối Sánh 5 Trục Vận Hành</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("feedback")}
          className={cn(
            "flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold font-mono transition-all cursor-pointer",
            activeTab === "feedback"
              ? "bg-amber-600 text-white shadow-md shadow-amber-600/20"
              : "bg-muted/60 text-muted-foreground hover:text-foreground hover:bg-muted"
          )}
        >
          <ZapIcon className="size-3.5" />
          <span>2. Cơ Chế Feedback Loop &amp; Nguy Cơ Quá Tải</span>
        </button>
      </div>

      {activeTab === "radar" ? (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="p-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-center space-y-1">
              <div className="text-xs text-muted-foreground font-mono">Tốc Độ Truyền Lệnh</div>
              <div className="text-xl font-black text-emerald-600 dark:text-emerald-400">Gấp 4 Lần</div>
              <div className="text-[10px] text-muted-foreground">Đường ống thẳng không qua Huyện</div>
            </div>

            <div className="p-3 rounded-xl border border-rose-500/30 bg-rose-500/10 text-center space-y-1">
              <div className="text-xs text-muted-foreground font-mono">Bộ Đệm Giảm Chấn</div>
              <div className="text-xl font-black text-rose-600 dark:text-rose-400">85% → 15%</div>
              <div className="text-[10px] text-muted-foreground">Xóa sổ rào chắn an toàn cấp Huyện</div>
            </div>

            <div className="p-3 rounded-xl border border-amber-500/30 bg-amber-500/10 text-center space-y-1">
              <div className="text-xs text-muted-foreground font-mono">Rủi Ro Đứt Gãy Domino</div>
              <div className="text-xl font-black text-amber-600 dark:text-amber-400">92 / 100</div>
              <div className="text-[10px] text-muted-foreground">Cỗ máy giòn tan như xe đua F1</div>
            </div>
          </div>

          <div className="h-[310px] w-full">
            <EvilRadarChart
              data={SYSTEM_COMPARISON_DATA}
              config={SPEED_CONFIG}
              className="h-[310px] w-full"
            >
              <EvilRadarChart.PolarGrid />
              <EvilRadarChart.PolarAngleAxis dataKey="attribute" />
              <EvilRadarChart.PolarRadiusAxis domain={[0, 100]} />
              <EvilRadarChart.Legend isClickable />
              <EvilRadarChart.Tooltip />
              <EvilRadarChart.Radar
                dataKey="threeTier"
                variant="filled"
                isClickable
              />
              <EvilRadarChart.Radar
                dataKey="twoTier"
                variant="filled"
                isClickable
              />
            </EvilRadarChart>
          </div>
        </div>
      ) : (
        /* Feedback Loop Deep-dive */
        <div className="space-y-3 font-mono text-xs">
          <div className="p-4 rounded-xl border border-amber-500/30 bg-amber-500/10 space-y-2">
            <div className="font-bold text-amber-700 dark:text-amber-400 text-sm flex items-center gap-2">
              <FlameIcon className="size-4" />
              Nghịch Lý Hệ Thống: Càng Siêu Tốc Càng Dễ Nổ Tung Khi Quá Tải
            </div>
            <p className="text-muted-foreground text-[11.5px] leading-relaxed">
              Mô hình 3 cấp cũ tuy rườm rà, quan liêu nhưng có <strong>cơ chế tự dập lửa tại chỗ</strong> (Cấp huyện hấp thụ các cuộc khiếu kiện đất đai, đình công).
            </p>
            <p className="text-muted-foreground text-[11.5px] leading-relaxed">
              Khi xóa bỏ cấp huyện, mọi làn sóng bất mãn từ cơ sở (xã) sẽ <strong>phản hồi thẳng lên cấp Tỉnh và Trung ương</strong> mà không hề có bộ giảm chấn. Nếu Trung ương chậm trễ xử lý 1 mắt xích, toàn bộ cỗ máy sẽ đứt gãy tức thì.
            </p>
          </div>
        </div>
      )}

      {/* Footer Insight */}
      <div className="mt-4 pt-3 border-t border-border/40 text-[11px] font-mono text-muted-foreground flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
        <span>Quy luật điều khiển học: Tăng tốc độ đáp ứng luôn đi kèm với việc làm giảm độ ổn định</span>
        <span className="text-amber-600 dark:text-amber-400 font-bold">Rủi ro: Đứt xích toàn hệ thống</span>
      </div>
    </div>
  );
}
