"use client";

import React, { useState } from "react";
import {
  CompassIcon,
  ActivityIcon,
  ShieldCheckIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { EvilRadarChart } from "@/components/evilcharts/charts/recharts-radar-chart";
import type { ChartConfig } from "@/components/evilcharts/ui/recharts-chart";

type TransitionMetric = {
  [key: string]: unknown;
  factor: string;
  spain1975: number;   // Tây Ban Nha 1975
  korea1987: number;   // Hàn Quốc 1987
  syria2011: number;   // Syria 2011 (Thất bại / Nội chiến)
};

const TRANSITION_RADAR_DATA: TransitionMetric[] = [
  { factor: "Tầng Lớp Trung Lưu", spain1975: 85, korea1987: 90, syria2011: 25 },
  { factor: "Rạn Nứt Nội Bộ", spain1975: 95, korea1987: 85, syria2011: 15 },
  { factor: "Quân Đội Trung Lập", spain1975: 90, korea1987: 80, syria2011: 10 },
  { factor: "Xã Hội Dân Sự", spain1975: 75, korea1987: 95, syria2011: 30 },
  { factor: "Áp Lực Quốc Tế", spain1975: 95, korea1987: 85, syria2011: 20 },
];

const TRANSITION_CONFIG = {
  spain1975: {
    label: "Tây Ban Nha 1975 (Thành công)",
    color: "#10b981",
  },
  korea1987: {
    label: "Hàn Quốc 1987 (Thành công)",
    color: "#3b82f6",
  },
  syria2011: {
    label: "Syria 2011 (Thất bại / Nội chiến)",
    color: "#f43f5e",
  },
} satisfies ChartConfig;

const VACUUM_SCENARIOS = [
  {
    title: "1. Nội Chiến Đẫm Máu (Civil War)",
    desc: "Các phe phái quân sự, sắc tộc, tôn giáo lao vào tranh giành cái xác của chế độ cũ. Bài học nhãn tiền từ Syria, Libya.",
    risk: "Cực kỳ cao khi thiếu xã hội dân sự và quân đội bị chia rẽ phe phái.",
    badgeColor: "border-rose-500/30 text-rose-600 dark:text-rose-400 bg-rose-500/10",
  },
  {
    title: "2. Bạo Chúa Mới / Vòng Lặp Trật Tự (New Tyrant)",
    desc: "Một vị tướng từ chế độ cũ bước ra, dùng bàn tay sắt 'khôi phục trật tự' khi đám đông kiệt quệ vì hỗn loạn. Vòng lặp bạo quyền tái sinh.",
    risk: "Phổ biến nhất khi dân chúng vẫn mang tâm lý thèm khát 'Người cầm đèn'.",
    badgeColor: "border-amber-500/30 text-amber-600 dark:text-amber-400 bg-amber-500/10",
  },
  {
    title: "3. Hạ Cánh Mềm & Dân Chủ Hóa (Pacted Transition)",
    desc: "Phe cải cách trong chế độ bắt tay với phe đối lập ôn hòa, tổ chức bầu cử tự do và bảo đảm an toàn cho các bên tham gia.",
    risk: "Chỉ xảy ra khi tầng lớp trung lưu lớn mạnh và quân đội giữ vị thế trung lập.",
    badgeColor: "border-emerald-500/30 text-emerald-600 dark:text-emerald-400 bg-emerald-500/10",
  },
];

export function EvilDemocraticTransitionChart() {
  const [activeTab, setActiveTab] = useState<"radar" | "vacuum">("radar");

  return (
    <div className="my-6 rounded-2xl border border-blue-500/30 bg-card/95 p-4 sm:p-6 shadow-xl backdrop-blur-md">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border/50 pb-4 mb-4">
        <div className="flex items-center gap-3">
          <div className="flex size-9 items-center justify-center rounded-xl bg-blue-500/20 text-blue-500">
            <CompassIcon className="size-5" />
          </div>
          <div>
            <h4 className="text-sm sm:text-base font-bold text-foreground font-mono">
              Điều Kiện Chuyển Đổi Dân Chủ &amp; Nghịch Lý &apos;Chân Không Quyền Lực&apos;
            </h4>
            <p className="text-xs text-muted-foreground">
              So sánh 5 điều kiện tiên quyết: Tây Ban Nha 1975, Hàn Quốc 1987 vs Thất bại Syria 2011
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5 self-start sm:self-auto px-2.5 py-1 rounded-full bg-blue-500/10 border border-blue-500/30 text-[11px] font-mono text-blue-600 dark:text-blue-400 font-semibold">
          <span className="size-1.5 rounded-full bg-blue-500" />
          <span>CHUYỂN ĐỔI THỂ CHẾ • HỌC THUYẾT LINZ</span>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 mb-4">
        <button
          type="button"
          onClick={() => setActiveTab("radar")}
          className={cn(
            "flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold font-mono transition-all cursor-pointer",
            activeTab === "radar"
              ? "bg-blue-600 text-white shadow-md shadow-blue-600/20"
              : "bg-muted/60 text-muted-foreground hover:text-foreground hover:bg-muted"
          )}
        >
          <ActivityIcon className="size-3.5" />
          <span>1. Radar Đối Soát 5 Điều Kiện Chuyển Đổi</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("vacuum")}
          className={cn(
            "flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold font-mono transition-all cursor-pointer",
            activeTab === "vacuum"
              ? "bg-blue-600 text-white shadow-md shadow-blue-600/20"
              : "bg-muted/60 text-muted-foreground hover:text-foreground hover:bg-muted"
          )}
        >
          <ShieldCheckIcon className="size-3.5" />
          <span>2. 3 Kịch Bản Sau Sụp Đổ</span>
        </button>
      </div>

      {activeTab === "radar" ? (
        <div className="space-y-4">
          <div className="h-[320px] w-full">
            <EvilRadarChart
              data={TRANSITION_RADAR_DATA}
              config={TRANSITION_CONFIG}
              className="h-[320px] w-full"
            >
              <EvilRadarChart.PolarGrid />
              <EvilRadarChart.PolarAngleAxis dataKey="factor" />
              <EvilRadarChart.PolarRadiusAxis domain={[0, 100]} />
              <EvilRadarChart.Legend isClickable />
              <EvilRadarChart.Tooltip />
              <EvilRadarChart.Radar
                dataKey="spain1975"
                variant="filled"
                isClickable
              />
              <EvilRadarChart.Radar
                dataKey="korea1987"
                variant="filled"
                isClickable
              />
              <EvilRadarChart.Radar
                dataKey="syria2011"
                variant="filled"
                isClickable
              />
            </EvilRadarChart>
          </div>
        </div>
      ) : (
        /* Vacuum Scenarios Grid */
        <div className="space-y-3 font-mono text-xs">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            {VACUUM_SCENARIOS.map((item, idx) => (
              <div
                key={idx}
                className="p-4 rounded-xl border border-border/60 bg-muted/20 space-y-2 flex flex-col justify-between"
              >
                <div>
                  <div className="font-bold text-sm text-foreground mb-1.5">
                    {item.title}
                  </div>
                  <p className="text-muted-foreground text-[11.5px] leading-relaxed mb-3">
                    {item.desc}
                  </p>
                </div>
                <div className={cn("p-2.5 rounded-lg border text-[11px] leading-relaxed", item.badgeColor)}>
                  <strong>Rủi ro:</strong> {item.risk}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Footer Quote */}
      <div className="mt-4 pt-3 border-t border-border/40 text-[11px] font-mono text-muted-foreground flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
        <span>Sự sụp đổ của một bạo chúa chỉ là 10% chặng đường; 90% còn lại là xây dựng luật chơi mới</span>
        <span className="text-blue-600 dark:text-blue-400 font-bold">Quy luật chuyển tiếp Juan Linz</span>
      </div>
    </div>
  );
}
