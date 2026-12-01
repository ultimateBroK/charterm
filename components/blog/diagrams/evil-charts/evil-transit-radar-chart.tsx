"use client";

import React from "react";
import { GlobeIcon } from "lucide-react";
import { EvilRadarChart } from "@/components/evilcharts/charts/recharts-radar-chart";
import type { ChartConfig } from "@/components/evilcharts/ui/recharts-chart";

type TransitMetric = {
  [key: string]: unknown;
  subject: string;
  Hanoi: number;      // Thang điểm 0 - 100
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
    color: "#f43f5e",
  },
  Beijing: {
    label: "Bắc Kinh (Trung Quốc)",
    color: "#10b981",
  },
  London: {
    label: "London (Anh)",
    color: "#3b82f6",
  },
  Paris: {
    label: "Paris (Pháp)",
    color: "#a855f7",
  },
} satisfies ChartConfig;

export function EvilTransitRadarChart() {
  return (
    <div className="my-6 rounded-2xl border border-blue-500/30 bg-card/90 p-5 shadow-xl backdrop-blur-md">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-border/50 pb-3 mb-4">
        <div className="flex items-center gap-2.5">
          <div className="flex size-8 items-center justify-center rounded-xl bg-blue-500/20 text-blue-400">
            <GlobeIcon className="size-4" />
          </div>
          <div>
            <h4 className="text-sm sm:text-base font-bold text-foreground font-mono">
              So Sánh Năng Lực Hạ Tầng Giao Thông: Hà Nội vs Bắc Kinh vs London vs Paris
            </h4>
            <p className="text-xs text-muted-foreground">
              Thang điểm chuẩn hóa 0 - 100 — Sự chênh lệch khổng lồ giữa cấm cưỡng chế và chuẩn bị hạ tầng
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5 self-start sm:self-auto px-2.5 py-1 rounded-full bg-blue-500/10 border border-blue-500/30 text-[11px] font-mono text-blue-600 dark:text-blue-400 font-semibold">
          <span className="size-1.5 rounded-full bg-blue-500" />
          <span>ĐỐI SÁNH HẠ TẦNG • ĐÔ THỊ</span>
        </div>
      </div>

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
            <EvilRadarChart.Radar
              dataKey="Hanoi"
              variant="filled"
              isClickable
            />
            <EvilRadarChart.Radar
              dataKey="Beijing"
              variant="filled"
              isClickable
            />
            <EvilRadarChart.Radar
              dataKey="London"
              variant="filled"
              isClickable
            />
            <EvilRadarChart.Radar
              dataKey="Paris"
              variant="filled"
              isClickable
            />
          </EvilRadarChart>
        </div>

        <div className="lg:col-span-4 space-y-2.5 font-mono text-xs">
          <div className="p-3 rounded-xl border border-rose-500/30 bg-rose-500/10">
            <div className="font-bold text-rose-400 mb-1">🔴 Hà Nội: &apos;Chặt Chân Trước&apos;</div>
            <p className="text-[11px] text-muted-foreground leading-relaxed">
              Cấm xe máy đột ngột khi tàu điện mới có 1 tuyến rìa ngoài, xe buýt không phủ được ngõ 36 phố phường, ép người dân vào xe máy điện.
            </p>
          </div>
          <div className="p-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10">
            <div className="font-bold text-emerald-400 mb-1">🟢 Bắc Kinh: 29 Tuyến Metro 880km</div>
            <p className="text-[11px] text-muted-foreground leading-relaxed">
              Xây dựng 523 nhà ga, 30.000 xe buýt điện, quy hoạch TOD xoay quanh ga tàu và mất hàng thập kỷ phân bổ biển số trước khi siết xe xăng.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
