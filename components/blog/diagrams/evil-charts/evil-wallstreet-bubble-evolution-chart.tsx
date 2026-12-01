"use client";

import { BombIcon } from "lucide-react";
import { EvilComposedChart } from "@/components/evilcharts/charts/recharts-composed-chart";
import type { ChartConfig } from "@/components/evilcharts/ui/recharts-chart";
import { BlogChartFrame } from "../blog-chart-frame";

type DebtMarketComparison = {
  [key: string]: unknown;
  period: string;
  category: string;
  subprimeCdo: number;
  cloPrivateCredit: number;
  fedRate: number;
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
    color: "var(--destructive)",
  },
  cloPrivateCredit: {
    label: "CLO / Leveraged Loans (2024) - Tỷ USD",
    color: "var(--success)",
  },
  fedRate: {
    label: "Lãi Suất Fed (%)",
    color: "var(--warning)",
  },
} satisfies ChartConfig;

export function EvilWallstreetBubbleEvolutionChart() {
  return (
    <BlogChartFrame
      tone="success"
      icon={BombIcon}
      title="Quy Mô Nợ Độc Hại: CDO Subprime (2003-2008) vs CLO & Private Credit (2016-2024)"
      description="Đơn vị: Tỷ USD (Cột) & Lãi suất Fed % (Đường) — Quả bom nợ CLO ngày nay đã lớn gấp 1.5 lần đỉnh bong bóng 2008"
      badge="TIẾN HÓA CỖ MÁY SẢN XUẤT NỢ"
      footer={
        <>
          <span>
            • 2008 Subprime Peak: <strong className="text-destructive">$920 Tỷ USD</strong>
          </span>
          <span>
            • 2024 CLO Market: <strong className="text-success">$1.42 Nghìn Tỷ USD</strong>
          </span>
          <span>
            • Private Credit Toàn cầu: <strong className="text-warning">$1.7+ Nghìn Tỷ USD</strong>
          </span>
        </>
      }
    >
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
    </BlogChartFrame>
  );
}
