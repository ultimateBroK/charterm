"use client";

import React from "react";
import { BombIcon } from "lucide-react";
import { EvilComposedChart } from "@/components/evilcharts/charts/recharts-composed-chart";
import type { ChartConfig } from "@/components/evilcharts/ui/recharts-chart";

type DebtMarketComparison = {
  [key: string]: unknown;
  period: string;
  category: string;
  subprimeCdo: number;       // Tỷ USD
  cloPrivateCredit: number;  // Tỷ USD
  fedRate: number;           // % Lãi suất Fed
  description: string;
};

const MARKET_DATA: DebtMarketComparison[] = [
  {
    period: "2003",
    category: "Bắt đầu Bơm Tiền Rẻ",
    subprimeCdo: 332,
    cloPrivateCredit: 120,
    fedRate: 1.0,
    description: "FED hạ lãi suất xuống 1.0%, bắt đầu kỷ nguyên bùng nổ vay thế chấp NINJA",
  },
  {
    period: "2005",
    category: "Đỉnh Cao Bong Bóng Nhà",
    subprimeCdo: 625,
    cloPrivateCredit: 210,
    fedRate: 3.25,
    description: "MBS và CDO chiếm lĩnh thị trường, các lớp nợ rác Mezzanine được tái chế",
  },
  {
    period: "2007",
    category: "Trước Cú Nổ Subprime",
    subprimeCdo: 840,
    cloPrivateCredit: 350,
    fedRate: 5.25,
    description: "Fed tăng lãi suất lên 5.25%, người vay bắt đầu vỡ nợ hàng loạt",
  },
  {
    period: "2008",
    category: "Đại Khủng Hoảng 2008",
    subprimeCdo: 920,
    cloPrivateCredit: 300,
    fedRate: 0.25,
    description: "Lehman Brothers phá sản, AIG được giải cứu $182B, gói TARP $700B kích hoạt",
  },
  {
    period: "2016",
    category: "PE & CLO Trỗi Dậy",
    subprimeCdo: 50,
    cloPrivateCredit: 850,
    fedRate: 0.5,
    description: "Làn sóng Private Equity (Blackstone, KKR) bành trướng qua Leveraged Buyouts",
  },
  {
    period: "2020",
    category: "Tiền Siêu Rẻ Covid",
    subprimeCdo: 20,
    cloPrivateCredit: 1150,
    fedRate: 0.25,
    description: "Fed in tiền không giới hạn, thị trường nợ doanh nghiệp CLO đạt đỉnh cao mới",
  },
  {
    period: "2024",
    category: "Quả Bom CLO Thế Kỷ 21",
    subprimeCdo: 10,
    cloPrivateCredit: 1420,
    fedRate: 5.5,
    description: "Thị trường CLO vượt $1.4T + Private Credit $1.7T đối mặt lãi suất cao kéo dài",
  },
];

const BUBBLE_CONFIG = {
  subprimeCdo: {
    label: "CDO Subprime (2008) - Tỷ USD",
    color: "#f43f5e",
  },
  cloPrivateCredit: {
    label: "CLO / Leveraged Loans (2024) - Tỷ USD",
    color: "#10b981",
  },
  fedRate: {
    label: "Lãi Suất Fed (%)",
    color: "#ef4444",
  },
} satisfies ChartConfig;

export function EvilWallstreetBubbleEvolutionChart() {
  return (
    <div className="my-6 rounded-2xl border border-emerald-500/30 bg-card/90 p-5 shadow-xl backdrop-blur-md">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-border/50 pb-3 mb-4">
        <div className="flex items-center gap-2.5">
          <div className="flex size-8 items-center justify-center rounded-xl bg-emerald-500/20 text-emerald-400">
            <BombIcon className="size-4" />
          </div>
          <div>
            <h4 className="text-sm sm:text-base font-bold text-foreground font-mono">
              Quy Mô Nợ Độc Hại: CDO Subprime (2003-2008) vs CLO & Private Credit (2016-2024)
            </h4>
            <p className="text-xs text-muted-foreground">
              Đơn vị: Tỷ USD (Cột) & Lãi suất Fed % (Đường) — Quả bom nợ CLO ngày nay đã lớn gấp 1.5 lần đỉnh bong bóng 2008
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5 self-start sm:self-auto px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-[11px] font-mono text-emerald-600 dark:text-emerald-400 font-semibold">
          <span className="size-1.5 rounded-full bg-emerald-500" />
          <span>TIẾN HÓA CỖ MÁY SẢN XUẤT NỢ</span>
        </div>
      </div>

      <div className="h-[310px] w-full">
        <EvilComposedChart
          data={MARKET_DATA}
          config={BUBBLE_CONFIG}
          className="h-[310px] w-full"
        >
          <EvilComposedChart.Grid />
          <EvilComposedChart.XAxis dataKey="period" />
          <EvilComposedChart.YAxis tickFormatter={(v) => `$${v}B`} />
          <EvilComposedChart.Legend isClickable />
          <EvilComposedChart.Tooltip />
          <EvilComposedChart.Bar
            dataKey="subprimeCdo"
            variant="gradient"
            radius={4}
            isClickable
          />
          <EvilComposedChart.Bar
            dataKey="cloPrivateCredit"
            variant="gradient"
            radius={4}
            isClickable
          />
          <EvilComposedChart.Line
            dataKey="fedRate"
            strokeVariant="solid"
            curveType="monotone"
            isClickable
          >
            <EvilComposedChart.Dot variant="colored-border" />
          </EvilComposedChart.Line>
        </EvilComposedChart>
      </div>

      <div className="mt-3 pt-3 border-t border-border/40 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-muted-foreground">
        <div>• 2008 Subprime Peak: <span className="text-rose-400 font-bold">$920 Tỷ USD</span></div>
        <div>• 2024 CLO Market: <span className="text-emerald-400 font-bold">$1.42 Nghìn Tỷ USD</span></div>
        <div>• Private Credit Toàn cầu: <span className="text-amber-400 font-bold">$1.7+ Nghìn Tỷ USD</span></div>
      </div>
    </div>
  );
}
