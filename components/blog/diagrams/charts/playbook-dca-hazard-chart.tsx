"use client";

import { AlertTriangleIcon } from "lucide-react";
import { BarChart, type BarChartDatum } from "@/components/panelui/bar-chart";
import { BlogChartFrame } from "../blog-chart-frame";

const DCA_HAZARD_DATA: BarChartDatum[] = [
  {
    adds: "1 (Kế hoạch)",
    stopLossPct: 0.4,
    gapLossPct: 0.4,
    note: "0,125 lot · Giá TB 4.160,0 · Stop 4.144 (-$200 = 0,40% vốn $50K)",
  },
  {
    adds: "2 lần nhồi",
    stopLossPct: 1.05,
    gapLossPct: 1.55,
    note: "0,250 lot · Giá TB 4.155,0 · Stop 4.134 (-$525 = 1,05% tại stop)",
  },
  {
    adds: "3 lần nhồi",
    stopLossPct: 1.95,
    gapLossPct: 5.7,
    note: "0,375 lot · Giá TB 4.150,0 · Stop 4.124 (-$975 = 1,95%) · Gap về 4.074 mất $2.850 (5,70%)",
  },
  {
    adds: "4 lần nhồi",
    stopLossPct: 3.1,
    gapLossPct: 8.1,
    note: "0,500 lot · Giá TB 4.145,0 · Stop 4.114 (-$1.550 = 3,10%) · Gap về 4.064 mất $4.050 (8,10%)",
  },
  {
    adds: "5 lần nhồi",
    stopLossPct: 4.5,
    gapLossPct: 10.75,
    note: "0,625 lot · Giá TB 4.140,0 · Stop 4.104 (-$2.250 = 4,50%) · Gap về 4.054 mất $5.375 (10,75%)",
  },
];

const SERIES_LABELS: Record<string, string> = {
  stopLossPct: "Lỗ tại Stop đúng kế hoạch (% tài khoản)",
  gapLossPct: "Lỗ khi giá trượt / gap qua stop (% tài khoản)",
};

export function PlaybookDcaHazardChart() {
  return (
    <BlogChartFrame
      tone="destructive"
      icon={AlertTriangleIcon}
      title="Thiệt hại lũy tiến khi DCA đều lot ngược xu hướng trên XAUUSD ($50.000)"
      description="Mô phỏng từ Mục 8.7: vào ban đầu 0,125 lot tại 4.160 (stop 4.144 = 0,40%), mỗi khi giá giảm 10 USD lại nhồi thêm 0,125 lot và giữ stop cách entry cuối 16 USD. Chỉ sau 3–5 lần nhồi, rủi ro vượt trần lỗ ngày và Max Drawdown của phần lớn quỹ Prop Firm."
      badge="MỤC 8.7 · HIỂM HỌA DCA NGƯỢC"
      footer={
        <>
          <span>
            • Rủi ro kế hoạch (1 lệnh):{" "}
            <strong className="text-emerald-600 dark:text-emerald-400">0,40% ($200)</strong>
          </span>
          <span>
            • Sau 5 lần nhồi tại Stop:{" "}
            <strong className="text-amber-600 dark:text-amber-400">4,50% ($2.250 — gấp 11,25x)</strong>
          </span>
          <span>
            • Nếu gặp Gap về 4.054:{" "}
            <strong className="text-destructive">10,75% ($5.375 — cháy quỹ Static 10%)</strong>
          </span>
        </>
      }
    >
      <BarChart
        data={DCA_HAZARD_DATA}
        xDataKey="adds"
        yDomain={[0, 12]}
        height={290}
        cornerRadius={4}
        label="So sánh % lỗ tài khoản tại Stop và kịch bản Gap khi DCA đều lot trên XAUUSD"
      >
        <BarChart.Grid />
        <BarChart.Bar dataKey="stopLossPct" color="warning" />
        <BarChart.Bar dataKey="gapLossPct" color="destructive" />
        <BarChart.XAxis />
        <BarChart.YAxis format={(v) => `${v.toFixed(1)}%`} />
        <BarChart.Tooltip
          labels={SERIES_LABELS}
          formatX={(d) => `${d.adds} · ${d.note}`}
          formatValue={(v) => `${v.toFixed(2)}% vốn`}
        />
        <BarChart.Legend labels={SERIES_LABELS} />
      </BarChart>
    </BlogChartFrame>
  );
}
