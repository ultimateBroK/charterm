"use client";

import React from "react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  CartesianGrid,
} from "recharts";
import { TrendingDownIcon, DollarSignIcon } from "lucide-react";

interface FinancialMetric {
  metric: string;
  q1_2024: number; // Tỷ VNĐ
  q1_2025: number;
  change: string;
  isNegativeChange: boolean;
}

const FINANCIAL_DATA: FinancialMetric[] = [
  {
    metric: "LNST Kỳ Này (421b)",
    q1_2024: 32964,
    q1_2025: 1588,
    change: "-95.2%",
    isNegativeChange: true,
  },
  {
    metric: "Doanh Thu Tài Chính",
    q1_2024: 9704,
    q1_2025: 2373,
    change: "-75.5%",
    isNegativeChange: true,
  },
  {
    metric: "Chi Phí Lãi Vay (Tài chính)",
    q1_2024: 1758,
    q1_2025: 3040,
    change: "+72.9%",
    isNegativeChange: true,
  },
  {
    metric: "Biên Lợi Nhuận Gộp (%)",
    q1_2024: 65,
    q1_2025: 29.7,
    change: "-54.3%",
    isNegativeChange: true,
  },
];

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
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={FINANCIAL_DATA} margin={{ top: 20, right: 30, left: 10, bottom: 20 }}>
            <defs>
              <linearGradient id="bar2024" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#3b82f6" stopOpacity={0.9} />
                <stop offset="100%" stopColor="#1d4ed8" stopOpacity={0.6} />
              </linearGradient>
              <linearGradient id="bar2025" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#f43f5e" stopOpacity={0.9} />
                <stop offset="100%" stopColor="#be123c" stopOpacity={0.6} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#27272a" vertical={false} />
            <XAxis
              dataKey="metric"
              stroke="#71717a"
              fontSize={11}
              fontFamily="var(--font-mono)"
              tickLine={false}
            />
            <YAxis
              stroke="#71717a"
              fontSize={11}
              fontFamily="var(--font-mono)"
              tickLine={false}
              axisLine={false}
            />
            <Tooltip
              content={({ active, payload, label }) => {
                if (active && payload && payload.length) {
                  return (
                    <div className="rounded-xl border border-border/80 bg-zinc-950/95 p-3 shadow-2xl backdrop-blur-md font-mono text-xs">
                      <div className="font-bold text-foreground mb-2">{label}</div>
                      <div className="flex items-center justify-between gap-4 text-blue-400">
                        <span>Q1/2024:</span>
                        <span className="font-bold">{payload[0].value?.toLocaleString()}</span>
                      </div>
                      <div className="flex items-center justify-between gap-4 text-rose-400">
                        <span>Q1/2025:</span>
                        <span className="font-bold">{payload[1].value?.toLocaleString()}</span>
                      </div>
                    </div>
                  );
                }
                return null;
              }}
            />
            <Legend
              verticalAlign="top"
              align="right"
              wrapperStyle={{ paddingBottom: "10px", fontSize: "11px", fontFamily: "var(--font-mono)" }}
            />
            <Bar dataKey="q1_2024" name="Quý 1/2024" fill="url(#bar2024)" radius={[6, 6, 0, 0]} />
            <Bar dataKey="q1_2025" name="Quý 1/2025" fill="url(#bar2025)" radius={[6, 6, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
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
