"use client";

import { ActivityIcon } from "lucide-react";
import { BarChart, type BarChartDatum } from "@/components/panelui/bar-chart";
import { BlogChartFrame } from "../blog-chart-frame";

const FREQUENCY_DATA: BarChartDatum[] = [
  {
    bucket: "1–2 lệnh/ngày",
    actualPnl: 727.53,
    shadowPnl: 965.85,
    days: 15,
    trades: 21,
    wr: "52,4%",
  },
  {
    bucket: "3–4 lệnh/ngày",
    actualPnl: 393.92,
    shadowPnl: 472.6,
    days: 11,
    trades: 37,
    wr: "37,8%",
  },
  {
    bucket: "5+ lệnh/ngày",
    actualPnl: -685.79,
    shadowPnl: -561.75,
    days: 9,
    trades: 53,
    wr: "22,6%",
  },
];

const FREQUENCY_LABELS: Record<string, string> = {
  actualPnl: "PnL Thực tế ($)",
  shadowPnl: "PnL Shadow ($)",
};

export function Mt5OvertradingCliffChart() {
  return (
    <BlogChartFrame
      tone="destructive"
      icon={ActivityIcon}
      title="Vách đá Overtrading: Lợi nhuận ròng theo số lệnh mở trong ngày"
      description="Phân nhóm 35 ngày giao dịch (111 lệnh XAUUSD.X) — Ngưỡng 5+ lệnh/ngày xóa sạch hơn một nửa thành quả kỷ luật"
      badge="TẦN SUẤT GIAO DỊCH · OVERTRADING"
      footer={
        <>
          <span>
            • 1–2 lệnh/ngày (15 ngày): <strong className="text-emerald-600 dark:text-emerald-400">+$727,53 (WR 52,4%)</strong>
          </span>
          <span>
            • 3–4 lệnh/ngày (11 ngày): <strong className="text-amber-600 dark:text-amber-400">+$393,92 (WR 37,8%)</strong>
          </span>
          <span>
            • 5+ lệnh/ngày (9 ngày): <strong className="text-red-600 dark:text-red-400">-$685,79 (WR 22,6%)</strong>
          </span>
        </>
      }
    >
      <BarChart
        data={FREQUENCY_DATA}
        xDataKey="bucket"
        yDomain={[-800, 1100]}
        height={265}
        cornerRadius={4}
        label="So sánh lợi nhuận theo mật độ lệnh mở trong ngày"
      >
        <BarChart.Grid />
        <BarChart.Bar dataKey="actualPnl" color="warning" />
        <BarChart.Bar dataKey="shadowPnl" color="success" />
        <BarChart.XAxis />
        <BarChart.YAxis format={(v) => `${v >= 0 ? "+" : ""}$${v}`} />
        <BarChart.Tooltip
          labels={FREQUENCY_LABELS}
          formatX={(d) => `${d.bucket} · ${d.days} ngày / ${d.trades} lệnh (WR ${d.wr})`}
          formatValue={(v) => `${v >= 0 ? "+" : "-"}$${Math.abs(v).toFixed(2)}`}
        />
        <BarChart.Legend labels={FREQUENCY_LABELS} />
      </BarChart>
    </BlogChartFrame>
  );
}
