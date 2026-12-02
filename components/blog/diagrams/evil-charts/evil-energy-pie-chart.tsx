"use client";

import { DropletsIcon, FlameIcon, SunIcon } from "lucide-react";
import { Card } from "@/components/panelui/card";
import { PieChart, type PieDatum } from "@/components/panelui/pie-chart";
import { BlogChartFrame } from "../blog-chart-frame";

const ENERGY_PIE_DATA: PieDatum[] = [
  { label: "Nhiệt điện Than", value: 40.8, color: "warning" },
  { label: "Thủy điện", value: 13.8, color: "info" },
  { label: "Năng lượng Tái tạo", value: 11.51, color: "success" },
  { label: "Turbine Khí", value: 4.6, color: "chart-3" },
  { label: "Điện Nhập khẩu", value: 1.33, color: "chart-5" },
];

export function EvilEnergyPieChart() {
  return (
    <BlogChartFrame
      tone="warning"
      icon={FlameIcon}
      title="Cơ Cấu Sản Lượng Điện Quốc Gia Q1/2025 (72,2 Tỷ kWh)"
      description="Nguồn: EVN / Báo Nhân Dân — Điện than chiếm tới 56.5%, áp đảo hoàn toàn năng lượng tái tạo"
      badge="CƠ CẤU NĂNG LƯỢNG • Q1/2025"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
        <div className="lg:col-span-7 flex flex-col items-center justify-center">
          <PieChart
            data={ENERGY_PIE_DATA}
            size={230}
            innerRadius={0.58}
            padAngle={2}
            label="Cơ cấu sản lượng điện Q1/2025"
          >
            <PieChart.Slices cornerRadius={4} />
            <PieChart.Center
              defaultLabel="Tổng sản lượng"
              formatValue={(v) => `${v.toFixed(1)} tỷ kWh`}
            />
            <PieChart.Legend showValue />
          </PieChart>
        </div>

        <div className="lg:col-span-5 space-y-2.5 text-xs">
          <Card size="sm" className="p-3 border-warning/25 bg-warning/5 space-y-1">
            <div className="font-semibold font-mono text-warning flex items-center gap-1.5">
              <FlameIcon className="size-3.5 shrink-0" />
              <span>Điện Than: 56.5% (40.8 tỷ kWh)</span>
            </div>
            <p className="text-[11.5px] text-muted-foreground leading-relaxed">
              Trụ cột chịu tải nền của cả nền kinh tế. Phát thải carbon cao nhất nhưng bắt buộc phải duy trì để tránh mất điện miền Bắc.
            </p>
          </Card>

          <Card size="sm" className="p-3 border-info/25 bg-info/5 space-y-1">
            <div className="font-semibold font-mono text-info flex items-center gap-1.5">
              <DropletsIcon className="size-3.5 shrink-0" />
              <span>Thủy Điện: 19.1% (13.8 tỷ kWh)</span>
            </div>
            <p className="text-[11.5px] text-muted-foreground leading-relaxed">
              Phụ thuộc chặt chẽ vào thời tiết và hiện tượng El Nino / La Nina.
            </p>
          </Card>

          <Card size="sm" className="p-3 border-success/25 bg-success/5 space-y-1">
            <div className="font-semibold font-mono text-success flex items-center gap-1.5">
              <SunIcon className="size-3.5 shrink-0" />
              <span>Gió &amp; Mặt Trời: 16.0% (11.5 tỷ kWh)</span>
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
