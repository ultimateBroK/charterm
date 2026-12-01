"use client";

import { ShieldAlertIcon } from "lucide-react";
import { Alert } from "@/components/panelui/alert";
import { Badge } from "@/components/panelui/badge";
import { EvilAreaChart } from "@/components/evilcharts/charts/recharts-area-chart";
import type { ChartConfig } from "@/components/evilcharts/ui/recharts-chart";
import { BlogChartFrame } from "../blog-chart-frame";

type DebtTimelinePoint = {
  [key: string]: unknown;
  year: string;
  accumulatedLoss: number;
  totalDebt: number;
};

const DEBT_TIMELINE: DebtTimelinePoint[] = [
  { year: "2021", accumulatedLoss: 32000, totalDebt: 85000 },
  { year: "2022", accumulatedLoss: 62000, totalDebt: 125000 },
  { year: "2023", accumulatedLoss: 121000, totalDebt: 172000 },
  { year: "2024", accumulatedLoss: 160000, totalDebt: 213500 },
  { year: "Q1/2025", accumulatedLoss: 190502, totalDebt: 222400 },
];

const DEBT_CONFIG = {
  totalDebt: {
    label: "Tổng Nợ Vay Vingroup (Tỷ VNĐ)",
    color: "var(--warning)",
  },
  accumulatedLoss: {
    label: "Lỗ Lũy Kế VinFast (Tỷ VNĐ)",
    color: "var(--destructive)",
  },
} satisfies ChartConfig;

export function EvilVinfastDebtTimelineChart() {
  return (
    <BlogChartFrame
      tone="warning"
      icon={ShieldAlertIcon}
      title="Bức Tường Nợ & Lỗ Lũy Kế VinFast / Vingroup (2021 - 2025)"
      description="Đơn vị: Tỷ VNĐ — Lỗ lũy kế chạm mốc 190.502 tỷ (~7.5 tỷ USD), tổng nợ vay vọt lên 222.400 tỷ"
      badge="PHÂN TÍCH TÀI CHÍNH • DÒNG TIỀN"
      footer={
        <>
          <span>Báo cáo tài chính hợp nhất 2021 – Q1/2025</span>
          <Badge variant="destructive" size="sm" className="font-mono">
            Vốn CSH VinFast: Âm 65.400 tỷ VNĐ
          </Badge>
        </>
      }
    >
      <div className="h-[290px] w-full">
        <EvilAreaChart
          data={DEBT_TIMELINE}
          config={DEBT_CONFIG}
          className="h-[290px] w-full"
        >
          <EvilAreaChart.Grid />
          <EvilAreaChart.XAxis dataKey="year" />
          <EvilAreaChart.YAxis tickFormatter={(v) => `${(Number(v) / 1000).toFixed(0)}k tỷ`} />
          <EvilAreaChart.Legend isClickable />
          <EvilAreaChart.Tooltip />
          <EvilAreaChart.Area
            dataKey="totalDebt"
            variant="gradient"
            strokeVariant="solid"
            isClickable
          />
          <EvilAreaChart.Area
            dataKey="accumulatedLoss"
            variant="gradient"
            strokeVariant="solid"
            isClickable
          />
        </EvilAreaChart>
      </div>

      <Alert tone="warning" variant="plain">
        <Alert.Icon />
        <Alert.Title>Áp lực đáo hạn trái phiếu</Alert.Title>
        <Alert.Description className="text-xs font-mono">
          500 triệu USD trái phiếu quốc tế (Tháng 4/2026) + 13.000 tỷ TP nội địa lãi suất 12.5% (Tháng 4-5/2027).
        </Alert.Description>
      </Alert>
    </BlogChartFrame>
  );
}
