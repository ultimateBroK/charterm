"use client";

import React, { useState } from "react";
import {
  ScaleIcon,
  FlameIcon,
  ShieldAlertIcon,
  LockIcon,
  ZapIcon,
  CheckCircle2Icon,
  FileTextIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/panelui/badge";
import { EvilAreaChart } from "@/components/evilcharts/charts/recharts-area-chart";
import type { ChartConfig } from "@/components/evilcharts/ui/recharts-chart";

type CostStage = {
  [key: string]: unknown;
  stage: string;
  shortLabel: string;
  directViolenceCost: number; // Chi phí bạo lực trực tiếp (súng đạn, lính) %
  institutionalCost: number;   // Chi phí nuôi Heo Tiến sĩ & sách luật %
  selfCensorshipRate: number;  // Tỷ lệ bầy cừu Tự Kiểm Duyệt %
  rebellionRisk: number;       // Rủi ro nổi dậy / phản kháng %
  taxEfficiency: number;       // Hiệu quả vơ vét thuế %
};

const CONTROL_STAGES_DATA: CostStage[] = [
  {
    stage: "GĐ 1: Bạo Lực Trần Trụi",
    shortLabel: "GĐ 1: Súng",
    directViolenceCost: 100,
    institutionalCost: 5,
    selfCensorshipRate: 8,
    rebellionRisk: 88,
    taxEfficiency: 22,
  },
  {
    stage: "GĐ 2: Đẻ Ra 'Khế Ước Xã Hội'",
    shortLabel: "GĐ 2: Sách Luật",
    directViolenceCost: 45,
    institutionalCost: 32,
    selfCensorshipRate: 58,
    rebellionRisk: 28,
    taxEfficiency: 68,
  },
  {
    stage: "GĐ 3: Tự Kiểm Duyệt (Đỉnh Cao)",
    shortLabel: "GĐ 3: Tự Kiểm Duyệt",
    directViolenceCost: 12,
    institutionalCost: 24,
    selfCensorshipRate: 94,
    rebellionRisk: 6,
    taxEfficiency: 96,
  },
];

const VIOLENCE_CONFIG = {
  directViolenceCost: {
    label: "Chi Phí Bạo Lực Trực Tiếp (%)",
    color: "#f43f5e",
  },
  selfCensorshipRate: {
    label: "Mức Độ Tự Kiểm Duyệt Của Cừu (%)",
    color: "#10b981",
  },
  rebellionRisk: {
    label: "Rủi Ro Bị Bật Lại / Bạo Loạn (%)",
    color: "#f59e0b",
  },
} satisfies ChartConfig;

export function EvilViolenceCostChart() {
  const [activeMode, setActiveMode] = useState<"comparison" | "mechanisms">("comparison");
  const [selectedStage, setSelectedStage] = useState<number>(2); // Default to stage 3

  return (
    <div className="my-6 rounded-2xl border border-rose-500/30 bg-card/90 p-5 shadow-xl backdrop-blur-md">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border/50 pb-3 mb-4">
        <div className="flex items-center gap-2.5">
          <div className="flex size-8 items-center justify-center rounded-xl bg-rose-500/20 text-rose-400">
            <ScaleIcon className="size-4" />
          </div>
          <div>
            <h4 className="text-sm sm:text-base font-bold text-foreground font-mono">
              Quy Luật Tối Ưu Chi Phí Bạo Lực & Thu Phục Bầy Cừu
            </h4>
            <p className="text-xs text-muted-foreground">
              Mô hình hóa định lượng từ <i>Trại Súc Vật Kỹ Thuật Số</i> (George Orwell x Foucault)
            </p>
          </div>
        </div>

        {/* View Toggle */}
        <div className="flex items-center gap-1 rounded-xl bg-muted/40 p-1 border border-border/40 self-start sm:self-auto">
          <button
            onClick={() => setActiveMode("comparison")}
            className={cn(
              "flex items-center gap-1.5 px-3 py-1 text-xs font-mono rounded-lg transition-all",
              activeMode === "comparison"
                ? "bg-rose-500/20 text-rose-400 font-bold border border-rose-500/30 shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <FlameIcon className="size-3" />
            <span>3 Giai Đoạn Đô Hộ</span>
          </button>
          <button
            onClick={() => setActiveMode("mechanisms")}
            className={cn(
              "flex items-center gap-1.5 px-3 py-1 text-xs font-mono rounded-lg transition-all",
              activeMode === "mechanisms"
                ? "bg-emerald-500/20 text-emerald-400 font-bold border border-emerald-500/30 shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <LockIcon className="size-3" />
            <span>Bộ Máy Tẩy Não</span>
          </button>
        </div>
      </div>

      {activeMode === "comparison" ? (
        <div className="space-y-4">
          {/* Main Area Chart */}
          <div className="h-72 w-full">
            <EvilAreaChart
              data={CONTROL_STAGES_DATA}
              config={VIOLENCE_CONFIG}
              className="h-72 w-full"
            >
              <EvilAreaChart.Grid />
              <EvilAreaChart.XAxis dataKey="shortLabel" />
              <EvilAreaChart.YAxis unit="%" domain={[0, 100]} />
              <EvilAreaChart.Legend isClickable />
              <EvilAreaChart.Tooltip />
              <EvilAreaChart.Area
                dataKey="directViolenceCost"
                variant="gradient"
                strokeVariant="solid"
                isClickable
              />
              <EvilAreaChart.Area
                dataKey="selfCensorshipRate"
                variant="gradient"
                strokeVariant="solid"
                isClickable
              />
              <EvilAreaChart.Area
                dataKey="rebellionRisk"
                variant="gradient"
                strokeVariant="solid"
                isClickable
              />
            </EvilAreaChart>
          </div>

          {/* Key Metrics / Insights */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 font-mono text-xs">
            <div className="p-3.5 rounded-xl border border-rose-500/20 bg-rose-500/5 space-y-1">
              <div className="font-bold text-rose-400 flex items-center gap-1.5">
                <ShieldAlertIcon className="size-3.5" /> GĐ 1: Dùng Bạo Lực
              </div>
              <p className="text-[11.5px] text-muted-foreground leading-relaxed">
                Tốn kém nhất, rủi ro cao nhất. Bầy cừu căm thù, chỉ chực chờ cơ hội lật đổ.
              </p>
            </div>
            <div className="p-3.5 rounded-xl border border-amber-500/20 bg-amber-500/5 space-y-1">
              <div className="font-bold text-amber-400 flex items-center gap-1.5">
                <FileTextIcon className="size-3.5" /> GĐ 2: Dùng Luật Pháp
              </div>
              <p className="text-[11.5px] text-muted-foreground leading-relaxed">
                Hợp thức hóa quyền lực. Thuê Heo tiến sĩ viết luật, chuyển bạo lực thành nghĩa vụ.
              </p>
            </div>
            <div className="p-3.5 rounded-xl border border-emerald-500/20 bg-emerald-500/5 space-y-1">
              <div className="font-bold text-emerald-400 flex items-center gap-1.5">
                <CheckCircle2Icon className="size-3.5" /> GĐ 3: Tự Kiểm Duyệt
              </div>
              <p className="text-[11.5px] text-muted-foreground leading-relaxed">
                Hoàn hảo nhất. Cừu tự nguyện ca tụng xiềng xích và tự tố cáo lẫn nhau.
              </p>
            </div>
          </div>
        </div>
      ) : (
        /* Detailed Mechanisms Grid */
        <div className="space-y-4 font-mono text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 border-b border-border/40 pb-3">
            {CONTROL_STAGES_DATA.map((stg, i) => (
              <button
                key={i}
                onClick={() => setSelectedStage(i)}
                className={cn(
                  "p-3 rounded-xl border text-left transition-all",
                  selectedStage === i
                    ? "border-rose-500/50 bg-rose-500/10 text-foreground shadow-sm"
                    : "border-border/40 bg-muted/20 text-muted-foreground hover:bg-muted/40"
                )}
              >
                <div className="font-bold text-xs">{stg.stage}</div>
                <div className="text-[11px] text-muted-foreground mt-1 flex justify-between">
                  <span>Tự kiểm duyệt: <strong className="text-emerald-400">{stg.selfCensorshipRate}%</strong></span>
                  <span>Rủi ro: <strong className="text-rose-400">{stg.rebellionRisk}%</strong></span>
                </div>
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 pt-1">
            <div className="p-4 rounded-xl border border-border/60 bg-muted/20 space-y-2">
              <div className="font-bold text-sm text-foreground flex items-center gap-1.5">
                <ZapIcon className="size-4 text-amber-400" />
                Hiệu Suất Vơ Vét (Tax Efficiency)
              </div>
              <div className="text-2xl font-black text-emerald-400">
                {CONTROL_STAGES_DATA[selectedStage].taxEfficiency}%
              </div>
              <p className="text-muted-foreground text-[11.5px] leading-relaxed">
                Ở giai đoạn 3, kẻ cai trị không cần đưa lính đến tận cửa để đòi thuế. Bầy cừu tự kê khai, tự tranh đua nộp phạt vì nghĩ rằng đó là &quot;lòng yêu nước&quot;.
              </p>
            </div>

            <div className="p-4 rounded-xl border border-border/60 bg-muted/20 space-y-2">
              <div className="font-bold text-sm text-foreground flex items-center gap-1.5">
                <ShieldAlertIcon className="size-4 text-rose-400" />
                Chi Phí Bạo Lực & Duy Trì Hệ Thống
              </div>
              <div className="text-2xl font-black text-rose-400">
                {CONTROL_STAGES_DATA[selectedStage].directViolenceCost}%
              </div>
              <p className="text-muted-foreground text-[11.5px] leading-relaxed">
                Chi phí thực thi giảm từ 100% (giai đoạn cầm roi) xuống chỉ còn 12% (giai đoạn thuật toán và dư luận viên). Lợi nhuận cai trị đạt mức cực đại.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Footer Quote */}
      <div className="mt-4 pt-3 border-t border-border/40 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-[11px] font-mono text-muted-foreground">
        <span>&ldquo;Đỉnh cao của sự thống trị là khi nô lệ tin rằng mình đang tự do.&rdquo;</span>
        <Badge variant="outline" className="border-rose-500/30 text-rose-400 bg-rose-500/5">
          Quy luật Orwell-Foucault
        </Badge>
      </div>
    </div>
  );
}
