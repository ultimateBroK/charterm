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
  Cell,
  ReferenceLine,
} from "recharts";
import { SkullIcon, ShieldAlertIcon, TrendingDownIcon } from "lucide-react";

interface BankLeverageData {
  name: string;
  shortName: string;
  leverageRatio: number; // e.g. 31 means 31:1
  totalAssets: number;   // Tỷ USD
  equity: number;        // Tỷ USD
  fate: string;
  color: string;
}

const LEVERAGE_DATA: BankLeverageData[] = [
  {
    name: "Lehman Brothers",
    shortName: "Lehman",
    leverageRatio: 31,
    totalAssets: 691,
    equity: 22.5,
    fate: "Phá sản (15/09/2008)",
    color: "#ef4444",
  },
  {
    name: "Bear Stearns",
    shortName: "Bear Stearns",
    leverageRatio: 33,
    totalAssets: 395,
    equity: 11.8,
    fate: "Bán khẩn cấp cho JP Morgan ($2/cp)",
    color: "#f97316",
  },
  {
    name: "Merrill Lynch",
    shortName: "Merrill",
    leverageRatio: 28,
    totalAssets: 1020,
    equity: 36.4,
    fate: "Bán mình cho Bank of America",
    color: "#f59e0b",
  },
  {
    name: "Morgan Stanley",
    shortName: "Morgan St.",
    leverageRatio: 33,
    totalAssets: 1045,
    equity: 31.7,
    fate: "Chuyển đổi thành Bank Holding Co.",
    color: "#eab308",
  },
  {
    name: "Citigroup",
    shortName: "Citigroup",
    leverageRatio: 32,
    totalAssets: 2187,
    equity: 68.3,
    fate: "Nhận $45B TARP + Bảo lãnh $300B",
    color: "#3b82f6",
  },
  {
    name: "Goldman Sachs",
    shortName: "Goldman",
    leverageRatio: 26,
    totalAssets: 1120,
    equity: 43.1,
    fate: "Đổi Bank Holding + Nhận $5B Buffett",
    color: "#10b981",
  },
  {
    name: "Chuẩn Ngân hàng An toàn",
    shortName: "Chuẩn An Toàn",
    leverageRatio: 10,
    totalAssets: 200,
    equity: 20.0,
    fate: "Mức an toàn theo Basel",
    color: "#6b7280",
  },
];

export function EvilWallstreetLeverageChart() {
  return (
    <div className="my-6 rounded-2xl border border-rose-500/30 bg-card/90 p-5 shadow-xl backdrop-blur-md">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-border/50 pb-3 mb-4">
        <div className="flex items-center gap-2.5">
          <div className="flex size-8 items-center justify-center rounded-xl bg-rose-500/20 text-rose-400">
            <SkullIcon className="size-4" />
          </div>
          <div>
            <h4 className="text-sm sm:text-base font-bold text-foreground font-mono">
              Bảng Đòn Bẩy (Leverage Ratio) & Cấu Trúc Vốn Phố Wall (2007 - 2008)
            </h4>
            <p className="text-xs text-muted-foreground">
              Tỷ lệ Đòn bẩy (Nợ/Vốn chủ sở hữu) — Khi đòn bẩy vượt 30:1, tài sản chỉ cần giảm 3.3% là vốn chủ sở hữu bốc hơi 100%
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5 self-start sm:self-auto px-2.5 py-1 rounded-full bg-rose-500/10 border border-rose-500/30 text-[11px] font-mono text-rose-600 dark:text-rose-400 font-semibold">
          <span className="size-1.5 rounded-full bg-rose-500 animate-pulse" />
          <span>PHÂN TÍCH RỦI RO HỆ THỐNG</span>
        </div>
      </div>

      <div className="h-[300px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={LEVERAGE_DATA} margin={{ top: 20, right: 20, left: -10, bottom: 10 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#27272a" vertical={false} />
            <XAxis
              dataKey="shortName"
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
              tickFormatter={(v) => `${v}:1`}
              domain={[0, 40]}
            />
            <Tooltip
              content={({ active, payload }) => {
                if (active && payload && payload.length) {
                  const data = payload[0].payload as BankLeverageData;
                  return (
                    <div className="rounded-xl border border-border/80 bg-zinc-950/95 p-3.5 shadow-2xl backdrop-blur-md font-mono text-xs max-w-xs">
                      <div className="font-bold text-foreground mb-1.5 text-sm">{data.name}</div>
                      <div className="space-y-1 text-muted-foreground border-b border-border/50 pb-2 mb-2">
                        <div className="flex justify-between">
                          <span>Đòn bẩy tài chính:</span>
                          <span className="font-bold text-rose-400">{data.leverageRatio}:1</span>
                        </div>
                        <div className="flex justify-between">
                          <span>Tổng tài sản nợ:</span>
                          <span className="font-bold text-foreground">${data.totalAssets} Tỷ USD</span>
                        </div>
                        <div className="flex justify-between">
                          <span>Vốn chủ sở hữu:</span>
                          <span className="font-bold text-emerald-400">${data.equity} Tỷ USD</span>
                        </div>
                      </div>
                      <div className="text-[11px] text-amber-400 font-sans">
                        <strong>Số phận:</strong> {data.fate}
                      </div>
                    </div>
                  );
                }
                return null;
              }}
            />
            <ReferenceLine y={10} stroke="#10b981" strokeDasharray="3 3" label={{ value: "Ngưỡng An Toàn (10:1)", fill: "#10b981", fontSize: 10, position: "top" }} />
            <ReferenceLine y={30} stroke="#ef4444" strokeDasharray="3 3" label={{ value: "Vùng Tử Địa (30:1)", fill: "#ef4444", fontSize: 10, position: "top" }} />
            <Bar dataKey="leverageRatio" radius={[6, 6, 0, 0]}>
              {LEVERAGE_DATA.map((entry, index) => (
                <Cell key={`cell-${index}`} fill={entry.color} fillOpacity={0.85} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      <div className="mt-3 pt-3 border-t border-border/40 grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] font-mono text-muted-foreground">
        <div>• Lehman Brothers: <span className="text-rose-400 font-bold">31:1 ($691B nợ)</span></div>
        <div>• Bear Stearns: <span className="text-amber-400 font-bold">33:1 ($395B nợ)</span></div>
        <div>• Morgan Stanley: <span className="text-amber-400 font-bold">33:1 ($1.04T nợ)</span></div>
        <div>• Ngưỡng Basel III: <span className="text-emerald-400 font-bold">3-6% Vốn Cấp 1</span></div>
      </div>
    </div>
  );
}
