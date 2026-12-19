"use client";

import { ShieldAlertIcon } from "lucide-react";
import { Alert } from "@/components/panelui/alert";
import { AreaChart, type AreaChartDatum } from "@/components/panelui/area-chart";
import { Badge } from "@/components/panelui/badge";
import { BlogChartFrame } from "../blog-chart-frame";

const DEBT_TIMELINE: AreaChartDatum[] = [
  { year: "2021", accumulatedLoss: 32000, totalDebt: 85000 },
  { year: "2022", accumulatedLoss: 62000, totalDebt: 125000 },
  { year: "2023", accumulatedLoss: 121000, totalDebt: 172000 },
  { year: "2024", accumulatedLoss: 160000, totalDebt: 213500 },
  { year: "Q1/2025", accumulatedLoss: 190502, totalDebt: 222400 },
];

const DEBT_LABELS: Record<string, string> = {
  totalDebt: "Tổng Nợ Vay Vingroup (Tỷ VNĐ)",
  accumulatedLoss: "Lỗ Lũy Kế VinFast (Tỷ VNĐ)",
};

export function VinfastDebtTimelineChart() {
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
      <AreaChart
        data={DEBT_TIMELINE}
        xDataKey="year"
        height={250}
        label="Bức tường nợ và lỗ lũy kế VinFast Vingroup"
      >
        <AreaChart.Grid />
        <AreaChart.Area dataKey="totalDebt" color="warning" />
        <AreaChart.Area dataKey="accumulatedLoss" color="destructive" />
        <AreaChart.XAxis ticks={3} />
        <AreaChart.YAxis format={(v) => `${Math.round(v / 1000)}k tỷ`} />
        <AreaChart.Tooltip
          labels={DEBT_LABELS}
          formatValue={(v) => `${v.toLocaleString("vi-VN")} tỷ`}
        />
        <AreaChart.Legend labels={DEBT_LABELS} />
      </AreaChart>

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
