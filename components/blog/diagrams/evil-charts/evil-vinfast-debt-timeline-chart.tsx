"use client";

import React from "react";
import { ShieldAlertIcon } from "lucide-react";
import { EvilAreaChart } from "@/components/evilcharts/charts/recharts-area-chart";
import type { ChartConfig } from "@/components/evilcharts/ui/recharts-chart";

type DebtTimelinePoint = {
  [key: string]: unknown;
  year: string;
  accumulatedLoss: number; // Tỷ VNĐ
  totalDebt: number;       // Tỷ VNĐ
};

const DEBT_TIMELINE: DebtTimelinePoint[] = [
  { year: "2021", accumulatedLoss: 32000, totalDebt: 85000 },
  { year: "2022", accumulatedLoss: 62000, totalDebt: 125000 },
  { year: "2023", accumulatedLoss: 121000, totalDebt: 172000 },
  { year: "2024", accumulatedLoss: 160000, totalDebt: 213500 },
  { year: "Q1/2025", accumulatedLoss: 190502, totalDebt: 222400 },
];

const DEBT_CONFIG = {
  totalDebt: {
    label: "Tổng Nợ Vay Vingroup (Tỷ VNĐ)",
    color: "#f59e0b",
  },
  accumulatedLoss: {
    label: "Lỗ Lũy Kế VinFast (Tỷ VNĐ)",
    color: "#f43f5e",
  },
} satisfies ChartConfig;

export function EvilVinfastDebtTimelineChart() {
  return (
    <div className="my-6 rounded-2xl border border-amber-500/30 bg-card/90 p-5 shadow-xl backdrop-blur-md">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-border/50 pb-3 mb-4">
        <div className="flex items-center gap-2.5">
          <div className="flex size-8 items-center justify-center rounded-xl bg-amber-500/20 text-amber-400">
            <ShieldAlertIcon className="size-4" />
          </div>
          <div>
            <h4 className="text-sm sm:text-base font-bold text-foreground font-mono">
              Bức Tường Nợ & Lỗ Lũy Kế VinFast / Vingroup (2021 - 2025)
            </h4>
            <p className="text-xs text-muted-foreground">
              Đơn vị: Tỷ VNĐ — Lỗ lũy kế chạm mốc 190.502 tỷ (~7.5 tỷ USD), tổng nợ vay vọt lên 222.400 tỷ
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5 self-start sm:self-auto px-2.5 py-1 rounded-full bg-amber-500/10 border border-amber-500/30 text-[11px] font-mono text-amber-600 dark:text-amber-400 font-semibold">
          <span className="size-1.5 rounded-full bg-amber-500" />
          <span>PHÂN TÍCH TÀI CHÍNH • DÒNG TIỀN</span>
        </div>
      </div>

      <div className="h-[290px] w-full">
        <EvilAreaChart
          data={DEBT_TIMELINE}
          config={DEBT_CONFIG}
          className="h-[290px] w-full"
        >
          <EvilAreaChart.Grid />
          <EvilAreaChart.XAxis dataKey="year" />
          <EvilAreaChart.YAxis tickFormatter={(v) => `${(Number(v) / 1000).toFixed(0)}k tỷ`} />
          <EvilAreaChart.Legend isClickable />
          <EvilAreaChart.Tooltip />
          <EvilAreaChart.Area
            dataKey="totalDebt"
            variant="gradient"
            strokeVariant="solid"
            isClickable
          />
          <EvilAreaChart.Area
            dataKey="accumulatedLoss"
            variant="gradient"
            strokeVariant="solid"
            isClickable
          />
        </EvilAreaChart>
      </div>

      <div className="p-3 rounded-xl bg-zinc-900/60 border border-border/40 text-xs font-mono flex flex-col sm:flex-row justify-between gap-2 mt-3">
        <div className="text-muted-foreground">
          ⚠️ <strong>Áp lực đáo hạn:</strong> 500 triệu USD trái phiếu quốc tế (Tháng 4/2026) + 13.000 tỷ TP nội địa lãi suất 12.5% (Tháng 4-5/2027).
        </div>
        <div className="font-bold text-rose-400 shrink-0">
          Vốn CSH VinFast: Âm 65.400 tỷ VNĐ
        </div>
      </div>
    </div>
  );
}
