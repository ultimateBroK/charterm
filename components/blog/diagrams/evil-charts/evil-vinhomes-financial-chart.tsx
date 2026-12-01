"use client";

import { TrendingDownIcon } from "lucide-react";
import { EvilBarChart } from "@/components/evilcharts/charts/recharts-bar-chart";
import type { ChartConfig } from "@/components/evilcharts/ui/recharts-chart";
import { BlogChartFrame, BlogChartStatCard } from "../blog-chart-frame";

type FinancialMetric = {
  [key: string]: unknown;
  metric: string;
  q1_2024: number;
  q1_2025: number;
  change: string;
};

const FINANCIAL_DATA: FinancialMetric[] = [
  {
    metric: "LNST Kỳ Này",
    q1_2024: 32964,
    q1_2025: 1588,
    change: "-95.2%",
  },
  {
    metric: "DT Tài Chính",
    q1_2024: 9704,
    q1_2025: 2373,
    change: "-75.5%",
  },
  {
    metric: "Chi Phí Lãi Vay",
    q1_2024: 1758,
    q1_2025: 3040,
    change: "+72.9%",
  },
  {
    metric: "Biên LN Gộp (%)",
    q1_2024: 65,
    q1_2025: 29.7,
    change: "-54.3%",
  },
];

const VINHOMES_CONFIG = {
  q1_2024: {
    label: "Quý 1/2024",
    color: "var(--info)",
  },
  q1_2025: {
    label: "Quý 1/2025",
    color: "var(--destructive)",
  },
} satisfies ChartConfig;

export function EvilVinhomesFinancialChart() {
  return (
    <BlogChartFrame
      tone="destructive"
      icon={TrendingDownIcon}
      title="Báo Cáo Tài Chính Vinhomes: Q1/2024 vs Q1/2025 (Bò Sữa Khô Máu)"
      description="Đơn vị: Tỷ VNĐ / % — Lợi nhuận sụp đổ 95%, chi phí lãi vay tăng 73% (đốt 900 tỷ/tháng)"
      badge="BÁO CÁO TÀI CHÍNH • KHỦNG HOẢNG DÒNG TIỀN"
    >
      <div className="h-[300px] w-full">
        <EvilBarChart
          data={FINANCIAL_DATA}
          config={VINHOMES_CONFIG}
          className="h-[300px] w-full"
        >
          <EvilBarChart.Grid />
          <EvilBarChart.XAxis dataKey="metric" />
          <EvilBarChart.YAxis />
          <EvilBarChart.Legend isClickable />
          <EvilBarChart.Tooltip />
          <EvilBarChart.Bar
            dataKey="q1_2024"
            variant="gradient"
            radius={6}
            isClickable
          />
          <EvilBarChart.Bar
            dataKey="q1_2025"
            variant="gradient"
            radius={6}
            isClickable
          />
        </EvilBarChart>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
        {FINANCIAL_DATA.map((item) => (
          <BlogChartStatCard
            key={item.metric}
            tone="destructive"
            label={item.metric}
            value={item.change}
          />
        ))}
      </div>
    </BlogChartFrame>
  );
}
