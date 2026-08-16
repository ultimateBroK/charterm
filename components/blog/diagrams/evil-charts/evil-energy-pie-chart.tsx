"use client";

import React from "react";
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
  Legend,
} from "recharts";
import { ZapIcon, FlameIcon } from "lucide-react";

interface EnergyDataPoint {
  name: string;
  value: number; // tỷ kWh
  percentage: number;
  color: string;
  fill: string;
}

const ENERGY_DATA: EnergyDataPoint[] = [
  { name: "Nhiệt điện Than", value: 40.8, percentage: 56.5, color: "#f59e0b", fill: "url(#coalGradient)" },
  { name: "Thủy điện", value: 13.8, percentage: 19.1, color: "#3b82f6", fill: "url(#hydroGradient)" },
  { name: "Năng lượng Tái tạo (Gió + MT)", value: 11.51, percentage: 16.0, color: "#10b981", fill: "url(#renewableGradient)" },
  { name: "Turbine Khí", value: 4.6, percentage: 6.4, color: "#a855f7", fill: "url(#gasGradient)" },
  { name: "Điện Nhập khẩu", value: 1.33, percentage: 1.8, color: "#64748b", fill: "url(#importGradient)" },
];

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
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <defs>
                <linearGradient id="coalGradient" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#f59e0b" stopOpacity={0.9} />
                  <stop offset="100%" stopColor="#d97706" stopOpacity={0.7} />
                </linearGradient>
                <linearGradient id="hydroGradient" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#3b82f6" stopOpacity={0.9} />
                  <stop offset="100%" stopColor="#1d4ed8" stopOpacity={0.7} />
                </linearGradient>
                <linearGradient id="renewableGradient" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#10b981" stopOpacity={0.9} />
                  <stop offset="100%" stopColor="#047857" stopOpacity={0.7} />
                </linearGradient>
                <linearGradient id="gasGradient" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#a855f7" stopOpacity={0.9} />
                  <stop offset="100%" stopColor="#7e22ce" stopOpacity={0.7} />
                </linearGradient>
                <linearGradient id="importGradient" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#94a3b8" stopOpacity={0.9} />
                  <stop offset="100%" stopColor="#475569" stopOpacity={0.7} />
                </linearGradient>
              </defs>
              <Tooltip
                content={({ active, payload }) => {
                  if (active && payload && payload.length) {
                    const data = payload[0].payload as EnergyDataPoint;
                    return (
                      <div className="rounded-xl border border-border/80 bg-zinc-950/95 p-3 shadow-2xl backdrop-blur-md">
                        <div className="text-xs font-bold text-foreground mb-1">{data.name}</div>
                        <div className="flex items-center gap-2 text-xs font-mono">
                          <span className="text-muted-foreground">Sản lượng:</span>
                          <span className="font-bold text-amber-400">{data.value} tỷ kWh</span>
                        </div>
                        <div className="flex items-center gap-2 text-xs font-mono">
                          <span className="text-muted-foreground">Tỷ trọng:</span>
                          <span className="font-bold text-emerald-400">{data.percentage}%</span>
                        </div>
                      </div>
                    );
                  }
                  return null;
                }}
              />
              <Pie
                data={ENERGY_DATA}
                cx="50%"
                cy="50%"
                innerRadius={65}
                outerRadius={105}
                paddingAngle={4}
                dataKey="value"
                stroke="#09090b"
                strokeWidth={2}
              >
                {ENERGY_DATA.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={entry.fill} />
                ))}
              </Pie>
            </PieChart>
          </ResponsiveContainer>
        </div>

        {/* Breakdown details */}
        <div className="lg:col-span-5 space-y-2 font-mono text-xs">
          {ENERGY_DATA.map((item, idx) => (
            <div
              key={idx}
              className="flex items-center justify-between p-2.5 rounded-xl border border-border/40 bg-zinc-900/40 hover:bg-zinc-900/80 transition-colors"
            >
              <div className="flex items-center gap-2.5">
                <span
                  className="size-3 rounded-md shadow-sm"
                  style={{ backgroundColor: item.color }}
                />
                <span className="text-muted-foreground text-xs">{item.name}</span>
              </div>
              <div className="text-right">
                <span className="font-bold text-foreground">{item.percentage}%</span>
                <span className="text-[11px] text-muted-foreground ml-1.5">({item.value} tỷ kWh)</span>
              </div>
            </div>
          ))}
          <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-[11px] text-amber-300 leading-relaxed mt-2">
            ⚠️ <strong>Kết luận:</strong> Cứ mỗi lần cắm sạc xe điện, 56.5% nguồn điện tiêu thụ trực tiếp đốt than bitum nhập khẩu từ Úc và Indonesia.
          </div>
        </div>
      </div>
    </div>
  );
}
