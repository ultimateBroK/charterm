"use client";

import React, { useState } from "react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";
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
import { Badge } from "@/components/ui/badge";

interface CostStage {
  stage: string;
  shortLabel: string;
  directViolenceCost: number; // Chi phí bạo lực trực tiếp (súng đạn, lính) %
  institutionalCost: number;   // Chi phí nuôi Heo Tiến sĩ & sách luật %
  selfCensorshipRate: number;  // Tỷ lệ bầy cừu Tự Kiểm Duyệt %
  rebellionRisk: number;       // Rủi ro nổi dậy / phản kháng %
  taxEfficiency: number;       // Hiệu quả vơ vét thuế %
}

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

export function EvilViolenceCostChart() {
  const [activeMode, setActiveMode] = useState<"comparison" | "mechanisms">("comparison");
  const [selectedStage, setSelectedStage] = useState<number>(2); // Default to stage 3

  return (
    <div className="my-6 rounded-2xl border border-emerald-500/30 bg-card/95 p-4 sm:p-6 shadow-xl backdrop-blur-md">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border/50 pb-4 mb-4">
        <div className="flex items-center gap-3">
          <div className="flex size-9 items-center justify-center rounded-xl bg-emerald-500/20 text-emerald-500">
            <ScaleIcon className="size-5" />
          </div>
          <div>
            <h4 className="text-sm sm:text-base font-bold text-foreground font-mono">
              Mô Hình Toán Kinh Tế: &quot;Tiết Kiệm Chi Phí Bạo Lực&quot; Của Thể Chế
            </h4>
            <p className="text-xs text-muted-foreground">
              Tại sao nhà nước cần lũ Heo Tiến sĩ đọc sách luật như một chiếc &quot;ống giảm thanh&quot; cho khẩu súng
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5 self-start sm:self-auto px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-[11px] font-mono text-emerald-700 dark:text-emerald-300 font-semibold">
          <span className="size-1.5 rounded-full bg-emerald-500" />
          <span>MÔ HÌNH THỂ CHẾ • KINH TẾ CHÍNH TRỊ</span>
        </div>
      </div>

      {/* Mode Switcher */}
      <div className="flex gap-2 mb-4">
        <button
          type="button"
          onClick={() => setActiveMode("comparison")}
          className={cn(
            "flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold font-mono transition-all cursor-pointer",
            activeMode === "comparison"
              ? "bg-emerald-600 text-white shadow-md shadow-emerald-600/20"
              : "bg-muted/60 text-muted-foreground hover:text-foreground hover:bg-muted"
          )}
        >
          <ZapIcon className="size-3.5" />
          <span>1. Biểu Đồ 3 Giai Đoạn Tiến Hóa Chi Phí</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveMode("mechanisms")}
          className={cn(
            "flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold font-mono transition-all cursor-pointer",
            activeMode === "mechanisms"
              ? "bg-emerald-600 text-white shadow-md shadow-emerald-600/20"
              : "bg-muted/60 text-muted-foreground hover:text-foreground hover:bg-muted"
          )}
        >
          <LockIcon className="size-3.5" />
          <span>2. Cơ Chế 3 Phép Thuật Biến Đổi Hành Vi</span>
        </button>
      </div>

      {activeMode === "comparison" ? (
        <div className="space-y-4">
          {/* Summary KPI Badges */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="p-3 rounded-xl border border-rose-500/30 bg-rose-500/10 space-y-1 text-center">
              <div className="text-xs text-muted-foreground font-mono">Chi Phí Bạo Lực Trực Tiếp</div>
              <div className="text-xl font-black text-rose-600 dark:text-rose-400">100% → 12%</div>
              <div className="text-[10px] text-muted-foreground">Giảm 88% ngân sách súng đạn &amp; lính</div>
            </div>

            <div className="p-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 space-y-1 text-center">
              <div className="text-xs text-muted-foreground font-mono">Bầy Cừu Tự Kiểm Duyệt</div>
              <div className="text-xl font-black text-emerald-600 dark:text-emerald-400">8% → 94%</div>
              <div className="text-[10px] text-muted-foreground">Tự giác tuân thủ vì sợ tờ biên lai phạt</div>
            </div>

            <div className="p-3 rounded-xl border border-amber-500/30 bg-amber-500/10 space-y-1 text-center">
              <div className="text-xs text-muted-foreground font-mono">Rủi Ro Nổi Dậy Lật Đổ</div>
              <div className="text-xl font-black text-amber-600 dark:text-amber-400">88% → 6%</div>
              <div className="text-[10px] text-muted-foreground">Triệt tiêu ý chí phản kháng nhờ &quot;Đạo đức&quot;</div>
            </div>
          </div>

          {/* Area Chart */}
          <div className="h-[290px] w-full pt-1">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={CONTROL_STAGES_DATA} margin={{ top: 10, right: 15, left: -20, bottom: 5 }}>
                <defs>
                  <linearGradient id="violenceGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#f43f5e" stopOpacity={0.8} />
                    <stop offset="95%" stopColor="#f43f5e" stopOpacity={0.05} />
                  </linearGradient>
                  <linearGradient id="censorshipGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.8} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0.05} />
                  </linearGradient>
                  <linearGradient id="rebellionGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.8} />
                    <stop offset="95%" stopColor="#f59e0b" stopOpacity={0.05} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#52525b20" />
                <XAxis
                  dataKey="shortLabel"
                  stroke="#a1a1aa"
                  fontSize={11}
                  fontFamily="var(--font-mono)"
                />
                <YAxis
                  stroke="#a1a1aa"
                  fontSize={10}
                  fontFamily="var(--font-mono)"
                  unit="%"
                  domain={[0, 100]}
                />
                <Tooltip
                  content={({ active, payload, label }) => {
                    if (active && payload && payload.length) {
                      const data = payload[0].payload as CostStage;
                      return (
                        <div className="rounded-xl border border-border/80 bg-zinc-950/95 p-3 text-xs shadow-2xl backdrop-blur-md font-mono">
                          <div className="font-bold text-foreground border-b border-border/50 pb-1 mb-2">
                            {data.stage}
                          </div>
                          <div className="flex items-center justify-between gap-4 text-muted-foreground">
                            <span>Chi phí bạo lực:</span>
                            <span className="font-bold text-rose-400">{data.directViolenceCost}%</span>
                          </div>
                          <div className="flex items-center justify-between gap-4 text-muted-foreground">
                            <span>Tự kiểm duyệt:</span>
                            <span className="font-bold text-emerald-400">{data.selfCensorshipRate}%</span>
                          </div>
                          <div className="flex items-center justify-between gap-4 text-muted-foreground">
                            <span>Rủi ro nổi dậy:</span>
                            <span className="font-bold text-amber-400">{data.rebellionRisk}%</span>
                          </div>
                          <div className="flex items-center justify-between gap-4 text-muted-foreground">
                            <span>Hiệu quả vơ vét thuế:</span>
                            <span className="font-bold text-blue-400">{data.taxEfficiency}%</span>
                          </div>
                        </div>
                      );
                    }
                    return null;
                  }}
                />
                <Legend wrapperStyle={{ fontSize: "11px", paddingTop: "8px", fontFamily: "var(--font-mono)" }} />
                <Area
                  type="monotone"
                  dataKey="directViolenceCost"
                  name="Chi Phí Bạo Lực Trực Tiếp (%)"
                  stroke="#f43f5e"
                  fill="url(#violenceGrad)"
                  strokeWidth={2}
                />
                <Area
                  type="monotone"
                  dataKey="selfCensorshipRate"
                  name="Mức Độ Tự Kiểm Duyệt Của Cừu (%)"
                  stroke="#10b981"
                  fill="url(#censorshipGrad)"
                  strokeWidth={2}
                />
                <Area
                  type="monotone"
                  dataKey="rebellionRisk"
                  name="Rủi Ro Bị Bật Lại / Bạo Loạn (%)"
                  stroke="#f59e0b"
                  fill="url(#rebellionGrad)"
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      ) : (
        /* Mechanism Transformations */
        <div className="space-y-3 font-mono text-xs">
          <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-900 dark:text-emerald-300 leading-relaxed">
            📜 <strong>Bản chất của &quot;Ống Giảm Thanh&quot;:</strong> Cuốn sách luật che giấu nòng súng. Khi có sách luật, kẻ cầm súng cảm thấy mình đang thực thi công lý, còn kẻ bị chĩa súng lại cảm thấy mình có tội.
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="p-4 rounded-xl border border-border/60 bg-muted/20 space-y-2">
              <div className="flex items-center gap-2 text-rose-500 font-bold text-sm">
                <FlameIcon className="size-4" /> 1. Cướp Bóc
              </div>
              <div className="text-muted-foreground text-[11px]">Bản chất nguyên thủy:</div>
              <div className="p-2 rounded-lg bg-rose-500/10 border border-rose-500/30 text-foreground font-semibold">
                Dí súng vào đầu cướp tài sản
              </div>
              <div className="text-muted-foreground text-[11px] pt-1">Được phẫu thuật qua sách luật:</div>
              <div className="p-2 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 font-bold">
                👉 &quot;Nghĩa vụ Đóng Thuế&quot;
              </div>
            </div>

            <div className="p-4 rounded-xl border border-border/60 bg-muted/20 space-y-2">
              <div className="flex items-center gap-2 text-amber-500 font-bold text-sm">
                <ShieldAlertIcon className="size-4" /> 2. Bắt Cóc
              </div>
              <div className="text-muted-foreground text-[11px]">Bản chất nguyên thủy:</div>
              <div className="p-2 rounded-lg bg-amber-500/10 border border-amber-500/30 text-foreground font-semibold">
                Nhốt người vào lồng sắt
              </div>
              <div className="text-muted-foreground text-[11px] pt-1">Được phẫu thuật qua sách luật:</div>
              <div className="p-2 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 font-bold">
                👉 &quot;Biện pháp Tạm Giam&quot;
              </div>
            </div>

            <div className="p-4 rounded-xl border border-border/60 bg-muted/20 space-y-2">
              <div className="flex items-center gap-2 text-purple-500 font-bold text-sm">
                <LockIcon className="size-4" /> 3. Giết Người
              </div>
              <div className="text-muted-foreground text-[11px]">Bản chất nguyên thủy:</div>
              <div className="p-2 rounded-lg bg-purple-500/10 border border-purple-500/30 text-foreground font-semibold">
                Tước đoạt mạng sống con người
              </div>
              <div className="text-muted-foreground text-[11px] pt-1">Được phẫu thuật qua sách luật:</div>
              <div className="p-2 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 font-bold">
                👉 &quot;Thi Hành Án Tử Hình&quot;
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Analytical Footnote */}
      <div className="mt-4 pt-3 border-t border-border/40 text-[11px] text-muted-foreground flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 font-mono">
        <span>Lý thuyết Khế ước Xã hội (Social Contract) &amp; Khái niệm Leviathan (Thomas Hobbes)</span>
        <span className="text-emerald-600 dark:text-emerald-400 font-bold">Tối ưu hóa: Bạo lực hóa thành Giấy tờ</span>
      </div>
    </div>
  );
}
