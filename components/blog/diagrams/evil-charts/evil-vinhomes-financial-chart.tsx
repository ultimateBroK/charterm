"use client";

import React from "react";
import { TrendingDownIcon } from "lucide-react";
import { EvilBarChart } from "@/components/evilcharts/charts/recharts-bar-chart";
import type { ChartConfig } from "@/components/evilcharts/ui/recharts-chart";

type FinancialMetric = {
  [key: string]: unknown;
  metric: string;
  q1_2024: number; // Tỷ VNĐ
  q1_2025: number;
  change: string;
};

const FINANCIAL_DATA: FinancialMetric[] = [
  {
    metric: "LNST Kỳ Này",
    q1_2024: 32964,
    q1_2025: 1588,
    change: "-95.2%",
  },
  {
    metric: "DT Tài Chính",
    q1_2024: 9704,
    q1_2025: 2373,
    change: "-75.5%",
  },
  {
    metric: "Chi Phí Lãi Vay",
    q1_2024: 1758,
    q1_2025: 3040,
    change: "+72.9%",
  },
  {
    metric: "Biên LN Gộp (%)",
    q1_2024: 65,
    q1_2025: 29.7,
    change: "-54.3%",
  },
];

const VINHOMES_CONFIG = {
  q1_2024: {
    label: "Quý 1/2024",
    color: "#3b82f6",
  },
  q1_2025: {
    label: "Quý 1/2025",
    color: "#f43f5e",
  },
} satisfies ChartConfig;

export function EvilVinhomesFinancialChart() {
  return (
    <div className="my-6 rounded-2xl border border-rose-500/30 bg-card/90 p-5 shadow-xl backdrop-blur-md">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-border/50 pb-3 mb-4">
        <div className="flex items-center gap-2.5">
          <div className="flex size-8 items-center justify-center rounded-xl bg-rose-500/20 text-rose-400">
            <TrendingDownIcon className="size-4" />
          </div>
          <div>
            <h4 className="text-sm sm:text-base font-bold text-foreground font-mono">
              Báo Cáo Tài Chính Vinhomes: Q1/2024 vs Q1/2025 (Bò Sữa Khô Máu)
            </h4>
            <p className="text-xs text-muted-foreground">
              Đơn vị: Tỷ VNĐ / % — Lợi nhuận sụp đổ 95%, chi phí lãi vay tăng 73% (đốt 900 tỷ/tháng)
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5 self-start sm:self-auto px-2.5 py-1 rounded-full bg-rose-500/10 border border-rose-500/30 text-[11px] font-mono text-rose-600 dark:text-rose-400 font-semibold">
          <span className="size-1.5 rounded-full bg-rose-500" />
          <span>BÁO CÁO TÀI CHÍNH • KHỦNG HOẢNG DÒNG TIỀN</span>
        </div>
      </div>

      <div className="h-[300px] w-full">
        <EvilBarChart
          data={FINANCIAL_DATA}
          config={VINHOMES_CONFIG}
          className="h-[300px] w-full"
        >
          <EvilBarChart.Grid />
          <EvilBarChart.XAxis dataKey="metric" />
          <EvilBarChart.YAxis />
          <EvilBarChart.Legend isClickable />
          <EvilBarChart.Tooltip />
          <EvilBarChart.Bar
            dataKey="q1_2024"
            variant="gradient"
            radius={6}
            isClickable
          />
          <EvilBarChart.Bar
            dataKey="q1_2025"
            variant="gradient"
            radius={6}
            isClickable
          />
        </EvilBarChart>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-4 pt-3 border-t border-border/40 font-mono text-xs">
        {FINANCIAL_DATA.map((item, idx) => (
          <div key={idx} className="p-2.5 rounded-xl border border-border/40 bg-zinc-900/50 text-center">
            <div className="text-[10px] text-muted-foreground truncate">{item.metric}</div>
            <div className="text-sm font-black text-rose-400 mt-1">{item.change}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
