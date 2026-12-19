"use client";

import { TrendingDownIcon } from "lucide-react";
import { BarChart, type BarChartDatum } from "@/components/panelui/bar-chart";
import { BlogChartFrame, BlogChartStatCard } from "../blog-chart-frame";

const FINANCIAL_DATA: (BarChartDatum & { metric: string; change: string })[] = [
  { metric: "LNST Kỳ Này", q1_2024: 32964, q1_2025: 1588, change: "-95.2%" },
  { metric: "DT Tài Chính", q1_2024: 9704, q1_2025: 2373, change: "-75.5%" },
  { metric: "Chi Phí Lãi Vay", q1_2024: 1758, q1_2025: 3040, change: "+72.9%" },
  { metric: "Biên LN Gộp (%)", q1_2024: 65, q1_2025: 29.7, change: "-54.3%" },
];

const VINHOMES_LABELS: Record<string, string> = {
  q1_2024: "Quý 1/2024",
  q1_2025: "Quý 1/2025",
};

export function VinhomesFinancialChart() {
  return (
    <BlogChartFrame
      tone="destructive"
      icon={TrendingDownIcon}
      title="Báo Cáo Tài Chính Vinhomes: Q1/2024 vs Q1/2025 (Bò Sữa Khô Máu)"
      description="Đơn vị: Tỷ VNĐ / % — Lợi nhuận sụp đổ 95%, chi phí lãi vay tăng 73% (đốt 900 tỷ/tháng)"
      badge="BÁO CÁO TÀI CHÍNH • KHỦNG HOẢNG DÒNG TIỀN"
    >
      <BarChart
        data={FINANCIAL_DATA}
        xDataKey="metric"
        height={250}
        cornerRadius={4}
        label="Báo cáo tài chính Vinhomes Q1/2024 vs Q1/2025"
      >
        <BarChart.Grid />
        <BarChart.Bar dataKey="q1_2024" color="info" />
        <BarChart.Bar dataKey="q1_2025" color="destructive" />
        <BarChart.XAxis format={(_, index) => ["LNST", "DTTC", "Lãi vay", "Biên (%)"][index]} />
        <BarChart.YAxis />
        <BarChart.Tooltip labels={VINHOMES_LABELS} />
        <BarChart.Legend labels={VINHOMES_LABELS} />
      </BarChart>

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
