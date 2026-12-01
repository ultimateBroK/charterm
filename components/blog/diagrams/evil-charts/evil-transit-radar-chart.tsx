"use client";

import { GlobeIcon } from "lucide-react";
import { Card } from "@/components/panelui/card";
import { EvilRadarChart } from "@/components/evilcharts/charts/recharts-radar-chart";
import type { ChartConfig } from "@/components/evilcharts/ui/recharts-chart";
import { BlogChartFrame } from "../blog-chart-frame";

type TransitMetric = {
  [key: string]: unknown;
  subject: string;
  Hanoi: number;
  Beijing: number;
  London: number;
  Paris: number;
};

const TRANSIT_DATA: TransitMetric[] = [
  { subject: "Mạng lưới Metro", Hanoi: 10, Beijing: 98, London: 95, Paris: 92 },
  { subject: "Độ phủ Xe buýt", Hanoi: 30, Beijing: 95, London: 90, Paris: 88 },
  { subject: "Quy hoạch TOD", Hanoi: 15, Beijing: 92, London: 88, Paris: 85 },
  { subject: "Lộ trình chuẩn bị", Hanoi: 5, Beijing: 85, London: 95, Paris: 90 },
  { subject: "Không xe cá nhân", Hanoi: 12, Beijing: 90, London: 92, Paris: 89 },
];

const TRANSIT_CONFIG = {
  Hanoi: {
    label: "Hà Nội (Việt Nam)",
    color: "var(--destructive)",
  },
  Beijing: {
    label: "Bắc Kinh (Trung Quốc)",
    color: "var(--success)",
  },
  London: {
    label: "London (Anh)",
    color: "var(--info)",
  },
  Paris: {
    label: "Paris (Pháp)",
    color: "oklch(0.65 0.15 295)",
  },
} satisfies ChartConfig;

export function EvilTransitRadarChart() {
  return (
    <BlogChartFrame
      tone="info"
      icon={GlobeIcon}
      title="So Sánh Năng Lực Hạ Tầng Giao Thông: Hà Nội vs Bắc Kinh vs London vs Paris"
      description="Thang điểm chuẩn hóa 0 - 100 — Sự chênh lệch khổng lồ giữa cấm cưỡng chế và chuẩn bị hạ tầng"
      badge="ĐỐI SÁNH HẠ TẦNG • ĐÔ THỊ"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        <div className="lg:col-span-8 h-[320px] w-full">
          <EvilRadarChart
            data={TRANSIT_DATA}
            config={TRANSIT_CONFIG}
            className="h-[320px] w-full"
          >
            <EvilRadarChart.PolarGrid />
            <EvilRadarChart.PolarAngleAxis dataKey="subject" />
            <EvilRadarChart.PolarRadiusAxis domain={[0, 100]} />
            <EvilRadarChart.Legend isClickable />
            <EvilRadarChart.Tooltip />
            <EvilRadarChart.Radar dataKey="Hanoi" variant="filled" isClickable />
            <EvilRadarChart.Radar dataKey="Beijing" variant="filled" isClickable />
            <EvilRadarChart.Radar dataKey="London" variant="filled" isClickable />
            <EvilRadarChart.Radar dataKey="Paris" variant="filled" isClickable />
          </EvilRadarChart>
        </div>

        <div className="lg:col-span-4 space-y-2.5 text-xs">
          <Card size="sm" className="p-3 border-destructive/25 bg-destructive/5 space-y-1">
            <div className="font-semibold font-mono text-destructive">
              🔴 Hà Nội: &apos;Chặt Chân Trước&apos;
            </div>
            <p className="text-[11.5px] text-muted-foreground leading-relaxed">
              Cấm xe máy đột ngột khi tàu điện mới có 1 tuyến rìa ngoài, xe buýt không phủ được ngõ 36 phố phường, ép người dân vào xe máy điện.
            </p>
          </Card>

          <Card size="sm" className="p-3 border-success/25 bg-success/5 space-y-1">
            <div className="font-semibold font-mono text-success">
              🟢 Bắc Kinh: 29 Tuyến Metro 880km
            </div>
            <p className="text-[11.5px] text-muted-foreground leading-relaxed">
              Xây dựng 523 nhà ga, 30.000 xe buýt điện, quy hoạch TOD xoay quanh ga tàu và mất hàng thập kỷ phân bổ biển số trước khi siết xe xăng.
            </p>
          </Card>
        </div>
      </div>
    </BlogChartFrame>
  );
}
