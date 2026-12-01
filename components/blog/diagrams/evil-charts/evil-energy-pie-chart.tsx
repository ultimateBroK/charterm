"use client";

import React from "react";
import { FlameIcon } from "lucide-react";
import { EvilPieChart } from "@/components/evilcharts/charts/recharts-pie-chart";
import type { ChartConfig } from "@/components/evilcharts/ui/recharts-chart";

type EnergyDataPoint = {
  [key: string]: unknown;
  name: string;
  value: number; // tỷ kWh
  percentage: number;
};

const ENERGY_DATA: EnergyDataPoint[] = [
  { name: "Nhiệt điện Than", value: 40.8, percentage: 56.5 },
  { name: "Thủy điện", value: 13.8, percentage: 19.1 },
  { name: "Năng lượng Tái tạo", value: 11.51, percentage: 16.0 },
  { name: "Turbine Khí", value: 4.6, percentage: 6.4 },
  { name: "Điện Nhập khẩu", value: 1.33, percentage: 1.8 },
];

const ENERGY_CONFIG = {
  "Nhiệt điện Than": {
    label: "Nhiệt điện Than (56.5%)",
    color: "#f59e0b",
  },
  "Thủy điện": {
    label: "Thủy điện (19.1%)",
    color: "#3b82f6",
  },
  "Năng lượng Tái tạo": {
    label: "Năng lượng Tái tạo (16.0%)",
    color: "#10b981",
  },
  "Turbine Khí": {
    label: "Turbine Khí (6.4%)",
    color: "#a855f7",
  },
  "Điện Nhập khẩu": {
    label: "Điện Nhập khẩu (1.8%)",
    color: "#64748b",
  },
} satisfies ChartConfig;

export function EvilEnergyPieChart() {
  return (
    <div className="my-6 rounded-2xl border border-amber-500/30 bg-card/90 p-5 shadow-xl backdrop-blur-md">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-border/50 pb-3 mb-4">
        <div className="flex items-center gap-2.5">
          <div className="flex size-8 items-center justify-center rounded-xl bg-amber-500/20 text-amber-400">
            <FlameIcon className="size-4" />
          </div>
          <div>
            <h4 className="text-sm sm:text-base font-bold text-foreground font-mono">
              Cơ Cấu Sản Lượng Điện Quốc Gia Q1/2025 (72,2 Tỷ kWh)
            </h4>
            <p className="text-xs text-muted-foreground">
              Nguồn: EVN / Báo Nhân Dân — Điện than chiếm tới 56.5%, áp đảo hoàn toàn năng lượng tái tạo
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5 self-start sm:self-auto px-2.5 py-1 rounded-full bg-amber-500/10 border border-amber-500/30 text-[11px] font-mono text-amber-600 dark:text-amber-400 font-semibold">
          <span className="size-1.5 rounded-full bg-amber-500" />
          <span>CƠ CẤU NĂNG LƯỢNG • Q1/2025</span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        {/* Chart */}
        <div className="lg:col-span-7 h-[280px] w-full">
          <EvilPieChart
            data={ENERGY_DATA}
            config={ENERGY_CONFIG}
            dataKey="value"
            nameKey="name"
            className="h-[280px] w-full"
          >
            <EvilPieChart.Tooltip />
            <EvilPieChart.Legend isClickable />
            <EvilPieChart.Pie
              innerRadius={55}
              outerRadius={95}
              paddingAngle={3}
              cornerRadius={5}
              isClickable
            />
          </EvilPieChart>
        </div>

        {/* Strategic Insights */}
        <div className="lg:col-span-5 space-y-3 font-mono text-xs">
          <div className="p-3 rounded-xl border border-amber-500/30 bg-amber-500/10">
            <div className="font-bold text-amber-600 dark:text-amber-400 flex items-center gap-1.5 mb-1">
              <span>🪨 Điện Than: 56.5% (40.8 tỷ kWh)</span>
            </div>
            <p className="text-[11px] text-muted-foreground leading-relaxed">
              Trụ cột chịu tải nền của cả nền kinh tế. Phát thải carbon cao nhất nhưng bắt buộc phải duy trì để tránh mất điện miền Bắc.
            </p>
          </div>

          <div className="p-3 rounded-xl border border-blue-500/30 bg-blue-500/10">
            <div className="font-bold text-blue-600 dark:text-blue-400 flex items-center gap-1.5 mb-1">
              <span>💧 Thủy Điện: 19.1% (13.8 tỷ kWh)</span>
            </div>
            <p className="text-[11px] text-muted-foreground leading-relaxed">
              Phụ thuộc chặt chẽ vào thời tiết và hiện tượng El Nino / La Nina.
            </p>
          </div>

          <div className="p-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10">
            <div className="font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5 mb-1">
              <span>☀️ Gió &amp; Mặt Trời: 16.0% (11.5 tỷ kWh)</span>
            </div>
            <p className="text-[11px] text-muted-foreground leading-relaxed">
              Tắc nghẽn truyền tải và thiếu hệ thống pin lưu trữ BESS.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
