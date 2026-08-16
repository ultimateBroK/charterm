"use client";

import React, { useState } from "react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar,
} from "recharts";
import {
  GaugeIcon,
  ZapIcon,
  ShieldAlertIcon,
  ActivityIcon,
  LayersIcon,
  FlameIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface SystemMetric {
  attribute: string;
  threeTier: number; // Mô hình 3 Cấp Cũ (TƯ -> Tỉnh -> Huyện -> Xã)
  twoTier: number;   // Mô hình 2 Cấp Mới (TƯ -> Siêu Tỉnh -> Xã)
}

const SYSTEM_COMPARISON_DATA: SystemMetric[] = [
  { attribute: "Tốc Độ Truyền Lệnh", threeTier: 25, twoTier: 95 },
  { attribute: "Độ Nhạy Cảm Biến Cơ Sở", threeTier: 30, twoTier: 90 },
  { attribute: "Tập Quyền & Chỉ Huy", threeTier: 40, twoTier: 98 },
  { attribute: "Bộ Đệm Giảm Chấn", threeTier: 85, twoTier: 15 },
  { attribute: "Rủi Ro Sụp Đổ Domino (F1)", threeTier: 20, twoTier: 92 },
];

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
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart data={SYSTEM_COMPARISON_DATA} outerRadius="70%">
                <PolarGrid stroke="#52525b30" />
                <PolarAngleAxis
                  dataKey="attribute"
                  stroke="#a1a1aa"
                  fontSize={11}
                  fontFamily="var(--font-mono)"
                />
                <PolarRadiusAxis
                  angle={30}
                  domain={[0, 100]}
                  stroke="#71717a"
                  fontSize={9}
                  fontFamily="var(--font-mono)"
                />
                <Tooltip
                  content={({ active, payload }) => {
                    if (active && payload && payload.length) {
                      return (
                        <div className="rounded-xl border border-border/80 bg-zinc-950/95 p-3 text-xs shadow-2xl backdrop-blur-md font-mono">
                          <div className="font-bold text-foreground border-b border-border/50 pb-1 mb-2">
                            {payload[0]?.payload?.attribute}
                          </div>
                          <div className="flex items-center justify-between gap-4 text-muted-foreground py-0.5">
                            <span className="text-blue-400">Mô hình 3 Cấp Cũ:</span>
                            <span className="font-bold text-foreground">{payload[0]?.payload?.threeTier}/100</span>
                          </div>
                          <div className="flex items-center justify-between gap-4 text-muted-foreground py-0.5">
                            <span className="text-amber-400">Mô hình 2 Cấp Mới (F1):</span>
                            <span className="font-bold text-foreground">{payload[0]?.payload?.twoTier}/100</span>
                          </div>
                        </div>
                      );
                    }
                    return null;
                  }}
                />
                <Legend wrapperStyle={{ fontSize: "11px", paddingTop: "8px", fontFamily: "var(--font-mono)" }} />
                <Radar
                  name="Mô Hình 3 Cấp Cũ (TƯ -> Tỉnh -> Huyện -> Xã)"
                  dataKey="threeTier"
                  stroke="#3b82f6"
                  fill="#3b82f6"
                  fillOpacity={0.25}
                  strokeWidth={1.5}
                />
                <Radar
                  name="Mô Hình 2 Cấp Mới (TƯ -> Siêu Tỉnh -> Xã)"
                  dataKey="twoTier"
                  stroke="#f59e0b"
                  fill="#f59e0b"
                  fillOpacity={0.35}
                  strokeWidth={2}
                />
              </RadarChart>
            </ResponsiveContainer>
          </div>
        </div>
      ) : (
        /* Feedback Loop Analysis */
        <div className="space-y-3 font-mono text-xs">
          <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-900 dark:text-amber-300 leading-relaxed">
            ⚡ <strong>Con dao 2 lưỡi của dòng lệnh siêu tốc:</strong> Cấp Huyện vốn là nút thắt cổ chai làm chậm tiến độ nhưng lại là bức tường lửa (firewall) ngăn các xung đột đất đai lan rộng. Xóa Huyện giúp lệnh bắn thẳng nhưng khiến cả hệ thống mất tấm đệm giảm chấn.
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            <div className="p-4 rounded-xl border border-border/60 bg-muted/20 space-y-2">
              <div className="font-bold text-sm text-foreground flex items-center gap-1.5">
                <span className="size-2 rounded-full bg-rose-500" />
                1. Đỉnh Quá Tải (Đầu Não Tỉnh)
              </div>
              <p className="text-muted-foreground text-[11.5px] leading-relaxed">
                Thay vì quản lý 10-15 huyện, đầu não tỉnh phải xử lý thông tin thô và ra lệnh trực tiếp cho 100-200 xã. Một sai lầm nhỏ từ đỉnh sẽ gây tàn phá trên quy mô liên tỉnh ngay lập tức.
              </p>
            </div>

            <div className="p-4 rounded-xl border border-border/60 bg-muted/20 space-y-2">
              <div className="font-bold text-sm text-foreground flex items-center gap-1.5">
                <span className="size-2 rounded-full bg-amber-500" />
                2. Đáy Ngộp Thở (Cán Bộ Xã)
              </div>
              <p className="text-muted-foreground text-[11.5px] leading-relaxed">
                Cấp xã trở thành bia đỡ đạn trực tiếp hứng chịu mọi áp lực GPMB từ trên dội xuống và mọi bức xúc khiếu kiện của người dân từ dưới dâng lên mà không có đủ nguồn lực tài chính/nhân sự.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Analytical Footnote */}
      <div className="mt-4 pt-3 border-t border-border/40 text-[11px] text-muted-foreground flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 font-mono">
        <span>Cấu trúc Quản trị Công &amp; Lý thuyết Độ giòn Hệ thống (Nassim Taleb)</span>
        <span className="text-amber-600 dark:text-amber-400 font-bold">Quy luật: Tốc độ cao = Độ giòn lớn</span>
      </div>
    </div>
  );
}
