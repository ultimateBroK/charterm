"use client";

import { FlameIcon } from "lucide-react";
import { Card } from "@/components/panelui/card";
import { EvilPieChart } from "@/components/evilcharts/charts/recharts-pie-chart";
import type { ChartConfig } from "@/components/evilcharts/ui/recharts-chart";
import { BlogChartFrame } from "../blog-chart-frame";

type EnergyDataPoint = {
  [key: string]: unknown;
  name: string;
  value: number;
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
    color: "var(--warning)",
  },
  "Thủy điện": {
    label: "Thủy điện (19.1%)",
    color: "var(--info)",
  },
  "Năng lượng Tái tạo": {
    label: "Năng lượng Tái tạo (16.0%)",
    color: "var(--success)",
  },
  "Turbine Khí": {
    label: "Turbine Khí (6.4%)",
    color: "oklch(0.65 0.15 295)",
  },
  "Điện Nhập khẩu": {
    label: "Điện Nhập khẩu (1.8%)",
    color: "var(--muted-foreground)",
  },
} satisfies ChartConfig;

export function EvilEnergyPieChart() {
  return (
    <BlogChartFrame
      tone="warning"
      icon={FlameIcon}
      title="Cơ Cấu Sản Lượng Điện Quốc Gia Q1/2025 (72,2 Tỷ kWh)"
      description="Nguồn: EVN / Báo Nhân Dân — Điện than chiếm tới 56.5%, áp đảo hoàn toàn năng lượng tái tạo"
      badge="CƠ CẤU NĂNG LƯỢNG • Q1/2025"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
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

        <div className="lg:col-span-5 space-y-2.5 text-xs">
          <Card size="sm" className="p-3 border-warning/25 bg-warning/5 space-y-1">
            <div className="font-semibold font-mono text-warning">
              🪨 Điện Than: 56.5% (40.8 tỷ kWh)
            </div>
            <p className="text-[11.5px] text-muted-foreground leading-relaxed">
              Trụ cột chịu tải nền của cả nền kinh tế. Phát thải carbon cao nhất nhưng bắt buộc phải duy trì để tránh mất điện miền Bắc.
            </p>
          </Card>

          <Card size="sm" className="p-3 border-info/25 bg-info/5 space-y-1">
            <div className="font-semibold font-mono text-info">
              💧 Thủy Điện: 19.1% (13.8 tỷ kWh)
            </div>
            <p className="text-[11.5px] text-muted-foreground leading-relaxed">
              Phụ thuộc chặt chẽ vào thời tiết và hiện tượng El Nino / La Nina.
            </p>
          </Card>

          <Card size="sm" className="p-3 border-success/25 bg-success/5 space-y-1">
            <div className="font-semibold font-mono text-success">
              ☀️ Gió &amp; Mặt Trời: 16.0% (11.5 tỷ kWh)
            </div>
            <p className="text-[11.5px] text-muted-foreground leading-relaxed">
              Tắc nghẽn truyền tải và thiếu hệ thống pin lưu trữ BESS.
            </p>
          </Card>
        </div>
      </div>
    </BlogChartFrame>
  );
}
