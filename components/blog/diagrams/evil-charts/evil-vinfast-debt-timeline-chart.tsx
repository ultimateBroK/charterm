"use client";

import React from "react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  CartesianGrid,
} from "recharts";
import { ShieldAlertIcon, TrendingUpIcon } from "lucide-react";

interface DebtTimelinePoint {
  year: string;
  accumulatedLoss: number; // Tỷ VNĐ
  totalDebt: number;       // Tỷ VNĐ
}

const DEBT_TIMELINE: DebtTimelinePoint[] = [
  { year: "2021", accumulatedLoss: 32000, totalDebt: 85000 },
  { year: "2022", accumulatedLoss: 62000, totalDebt: 125000 },
  { year: "2023", accumulatedLoss: 121000, totalDebt: 172000 },
  { year: "2024", accumulatedLoss: 160000, totalDebt: 213500 },
  { year: "Q1/2025", accumulatedLoss: 190502, totalDebt: 222400 },
];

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
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={DEBT_TIMELINE} margin={{ top: 20, right: 30, left: 10, bottom: 10 }}>
            <defs>
              <linearGradient id="lossGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#f43f5e" stopOpacity={0.8} />
                <stop offset="100%" stopColor="#f43f5e" stopOpacity={0.05} />
              </linearGradient>
              <linearGradient id="debtGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#f59e0b" stopOpacity={0.8} />
                <stop offset="100%" stopColor="#f59e0b" stopOpacity={0.05} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#27272a" vertical={false} />
            <XAxis
              dataKey="year"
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
              tickFormatter={(v) => `${(v / 1000).toFixed(0)}k tỷ`}
            />
            <Tooltip
              content={({ active, payload, label }) => {
                if (active && payload && payload.length) {
                  return (
                    <div className="rounded-xl border border-border/80 bg-zinc-950/95 p-3 shadow-2xl backdrop-blur-md font-mono text-xs">
                      <div className="font-bold text-foreground mb-2">Năm {label}</div>
                      <div className="flex items-center justify-between gap-4 text-amber-400 mb-1">
                        <span>Tổng Nợ Vay VIC:</span>
                        <span className="font-bold">{payload[0].value?.toLocaleString()} tỷ VNĐ</span>
                      </div>
                      <div className="flex items-center justify-between gap-4 text-rose-400">
                        <span>Lỗ Lũy Kế VinFast:</span>
                        <span className="font-bold">{payload[1].value?.toLocaleString()} tỷ VNĐ</span>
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
            <Area
              type="monotone"
              dataKey="totalDebt"
              name="Tổng Nợ Vay Vingroup"
              stroke="#f59e0b"
              strokeWidth={2.5}
              fill="url(#debtGradient)"
            />
            <Area
              type="monotone"
              dataKey="accumulatedLoss"
              name="Lỗ Lũy Kế VinFast"
              stroke="#f43f5e"
              strokeWidth={2.5}
              fill="url(#lossGradient)"
            />
          </AreaChart>
        </ResponsiveContainer>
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
