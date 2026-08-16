"use client";

import React from "react";
import {
  ResponsiveContainer,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar,
  Tooltip,
  Legend,
} from "recharts";
import { GlobeIcon, CarIcon } from "lucide-react";

interface TransitMetric {
  subject: string;
  Hanoi: number;      // Thang điểm 0 - 100
  Beijing: number;
  London: number;
  Paris: number;
}

const TRANSIT_DATA: TransitMetric[] = [
  { subject: "Mạng lưới Metro/Đường sắt", Hanoi: 10, Beijing: 98, London: 95, Paris: 92 },
  { subject: "Độ phủ Xe buýt công cộng", Hanoi: 30, Beijing: 95, London: 90, Paris: 88 },
  { subject: "Quy hoạch Đô thị TOD", Hanoi: 15, Beijing: 92, London: 88, Paris: 85 },
  { subject: "Lộ trình chuẩn bị (Thời gian)", Hanoi: 5, Beijing: 85, London: 95, Paris: 90 },
  { subject: "Khả năng đi lại không xe cá nhân", Hanoi: 12, Beijing: 90, London: 92, Paris: 89 },
];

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
          <ResponsiveContainer width="100%" height="100%">
            <RadarChart data={TRANSIT_DATA} outerRadius="75%">
              <PolarGrid stroke="#27272a" />
              <PolarAngleAxis
                dataKey="subject"
                stroke="#a1a1aa"
                fontSize={10.5}
                fontFamily="var(--font-mono)"
              />
              <PolarRadiusAxis
                angle={30}
                domain={[0, 100]}
                stroke="#52525b"
                fontSize={9}
              />
              <Tooltip
                content={({ active, payload }) => {
                  if (active && payload && payload.length) {
                    return (
                      <div className="rounded-xl border border-border/80 bg-zinc-950/95 p-3 shadow-2xl backdrop-blur-md font-mono text-xs space-y-1">
                        <div className="font-bold text-foreground mb-1.5">{payload[0].payload.subject}</div>
                        <div className="text-rose-400 flex justify-between gap-4">
                          <span>Hà Nội:</span>
                          <span className="font-bold">{payload[0].payload.Hanoi}/100</span>
                        </div>
                        <div className="text-emerald-400 flex justify-between gap-4">
                          <span>Bắc Kinh:</span>
                          <span className="font-bold">{payload[0].payload.Beijing}/100</span>
                        </div>
                        <div className="text-blue-400 flex justify-between gap-4">
                          <span>London:</span>
                          <span className="font-bold">{payload[0].payload.London}/100</span>
                        </div>
                        <div className="text-purple-400 flex justify-between gap-4">
                          <span>Paris:</span>
                          <span className="font-bold">{payload[0].payload.Paris}/100</span>
                        </div>
                      </div>
                    );
                  }
                  return null;
                }}
              />
              <Legend
                verticalAlign="top"
                wrapperStyle={{ paddingBottom: "10px", fontSize: "11px", fontFamily: "var(--font-mono)" }}
              />
              <Radar name="Hà Nội (Việt Nam)" dataKey="Hanoi" stroke="#f43f5e" fill="#f43f5e" fillOpacity={0.4} strokeWidth={2} />
              <Radar name="Bắc Kinh (Trung Quốc)" dataKey="Beijing" stroke="#10b981" fill="#10b981" fillOpacity={0.15} strokeWidth={1.5} />
              <Radar name="London (Anh)" dataKey="London" stroke="#3b82f6" fill="#3b82f6" fillOpacity={0.15} strokeWidth={1.5} />
              <Radar name="Paris (Pháp)" dataKey="Paris" stroke="#a855f7" fill="#a855f7" fillOpacity={0.15} strokeWidth={1.5} />
            </RadarChart>
          </ResponsiveContainer>
        </div>

        <div className="lg:col-span-4 space-y-2.5 font-mono text-xs">
          <div className="p-3 rounded-xl border border-rose-500/30 bg-rose-500/10">
            <div className="font-bold text-rose-400 mb-1">🔴 Hà Nội: 'Chặt Chân Trước'</div>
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
