"use client";

import { SkullIcon } from "lucide-react";
import { EvilBarChart } from "@/components/evilcharts/charts/recharts-bar-chart";
import type { ChartConfig } from "@/components/evilcharts/ui/recharts-chart";
import { BlogChartFrame } from "../blog-chart-frame";

type BankLeverageData = {
  [key: string]: unknown;
  name: string;
  shortName: string;
  leverageRatio: number;
  totalAssets: number;
  equity: number;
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
    color: "var(--destructive)",
  },
} satisfies ChartConfig;

export function EvilWallstreetLeverageChart() {
  return (
    <BlogChartFrame
      tone="destructive"
      icon={SkullIcon}
      title="Bảng Đòn Bẩy (Leverage Ratio) & Cấu Trúc Vốn Phố Wall (2007 - 2008)"
      description="Tỷ lệ Đòn bẩy (Nợ/Vốn chủ sở hữu) — Khi đòn bẩy vượt 30:1, tài sản chỉ cần giảm 3.3% là vốn chủ sở hữu bốc hơi 100%"
      badge="PHÂN TÍCH RỦI RO HỆ THỐNG"
      footer={
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 w-full">
          <div>
            • Lehman Brothers: <strong className="text-destructive">31:1 ($691B nợ)</strong>
          </div>
          <div>
            • Bear Stearns: <strong className="text-warning">33:1 ($395B nợ)</strong>
          </div>
          <div>
            • Merrill Lynch: <strong className="text-warning">28:1 ($1T nợ)</strong>
          </div>
          <div>
            • Chuẩn An Toàn: <strong className="text-success">10:1 (Basel II)</strong>
          </div>
        </div>
      }
    >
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
    </BlogChartFrame>
  );
}
