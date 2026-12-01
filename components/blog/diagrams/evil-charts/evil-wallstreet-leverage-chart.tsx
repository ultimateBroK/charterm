"use client";

import React from "react";
import { SkullIcon } from "lucide-react";
import { EvilBarChart } from "@/components/evilcharts/charts/recharts-bar-chart";
import type { ChartConfig } from "@/components/evilcharts/ui/recharts-chart";

type BankLeverageData = {
  [key: string]: unknown;
  name: string;
  shortName: string;
  leverageRatio: number; // e.g. 31 means 31:1
  totalAssets: number;   // Tỷ USD
  equity: number;        // Tỷ USD
  fate: string;
};

const LEVERAGE_DATA: BankLeverageData[] = [
  {
    name: "Lehman Brothers",
    shortName: "Lehman",
    leverageRatio: 31,
    totalAssets: 691,
    equity: 22.5,
    fate: "Phá sản (15/09/2008)",
  },
  {
    name: "Bear Stearns",
    shortName: "Bear Stearns",
    leverageRatio: 33,
    totalAssets: 395,
    equity: 11.8,
    fate: "Bán khẩn cấp cho JP Morgan ($2/cp)",
  },
  {
    name: "Merrill Lynch",
    shortName: "Merrill",
    leverageRatio: 28,
    totalAssets: 1020,
    equity: 36.4,
    fate: "Bán mình cho Bank of America",
  },
  {
    name: "Morgan Stanley",
    shortName: "Morgan St.",
    leverageRatio: 33,
    totalAssets: 1045,
    equity: 31.7,
    fate: "Chuyển đổi thành Bank Holding Co.",
  },
  {
    name: "Citigroup",
    shortName: "Citigroup",
    leverageRatio: 32,
    totalAssets: 2187,
    equity: 68.3,
    fate: "Nhận $45B TARP + Bảo lãnh $300B",
  },
  {
    name: "Goldman Sachs",
    shortName: "Goldman",
    leverageRatio: 26,
    totalAssets: 1120,
    equity: 43.1,
    fate: "Đổi Bank Holding + Nhận $5B Buffett",
  },
  {
    name: "Chuẩn Ngân hàng An toàn",
    shortName: "Chuẩn An Toàn",
    leverageRatio: 10,
    totalAssets: 200,
    equity: 20.0,
    fate: "Mức an toàn theo Basel",
  },
];

const LEVERAGE_CONFIG = {
  leverageRatio: {
    label: "Đòn bẩy tài chính (x:1)",
    color: "#f43f5e",
  },
} satisfies ChartConfig;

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
        <EvilBarChart
          data={LEVERAGE_DATA}
          config={LEVERAGE_CONFIG}
          className="h-[300px] w-full"
        >
          <EvilBarChart.Grid />
          <EvilBarChart.XAxis dataKey="shortName" />
          <EvilBarChart.YAxis
            domain={[0, 40]}
            tickFormatter={(v) => `${v}:1`}
          />
          <EvilBarChart.Tooltip />
          <EvilBarChart.Bar
            dataKey="leverageRatio"
            variant="gradient"
            radius={6}
            isClickable
          />
        </EvilBarChart>
      </div>

      <div className="mt-3 pt-3 border-t border-border/40 grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] font-mono text-muted-foreground">
        <div>• Lehman Brothers: <span className="text-rose-400 font-bold">31:1 ($691B nợ)</span></div>
        <div>• Bear Stearns: <span className="text-amber-400 font-bold">33:1 ($395B nợ)</span></div>
        <div>• Merrill Lynch: <span className="text-orange-400 font-bold">28:1 ($1T nợ)</span></div>
        <div>• Chuẩn An Toàn: <span className="text-emerald-400 font-bold">10:1 (Basel II)</span></div>
      </div>
    </div>
  );
}
