"use client";

import { ShieldAlertIcon } from "lucide-react";
import { BarChart, type BarChartDatum } from "@/components/panelui/bar-chart";
import { BlogChartFrame } from "../blog-chart-frame";

const RISK_GEOMETRY_DATA: BarChartDatum[] = [
  {
    plan: "Phoenix Sharp",
    target: 9,
    maxDd: 3,
    daily: 3,
  },
  {
    plan: "Phoenix Steady",
    target: 10,
    maxDd: 6,
    daily: 3,
  },
  {
    plan: "Phoenix Forge*",
    target: 12,
    maxDd: 8,
    daily: 0,
  },
  {
    plan: "Propr Classic",
    target: 10,
    maxDd: 6,
    daily: 3,
  },
  {
    plan: "Breakout Classic",
    target: 10,
    maxDd: 6,
    daily: 3,
  },
  {
    plan: "HyroTrader 1-Step",
    target: 10,
    maxDd: 8,
    daily: 4,
  },
];

const SERIES_LABELS: Record<string, string> = {
  target: "Profit target (%)",
  maxDd: "Max drawdown (%)",
  daily: "Daily loss limit (%)",
};

export function PhoenixPerpsRiskGeometryChart() {
  return (
    <BlogChartFrame
      tone="info"
      icon={ShieldAlertIcon}
      title="Hình học Target, Max Drawdown và Daily Loss giữa các gói 1-Step (%)"
      description="Sharp, Steady, Propr Classic và Breakout Classic dùng cùng công thức. *Forge là mẫu 8%/12% EOD trailing (0% daily loss limit)."
      badge="TỶ LỆ RỦI RO (%)"
      footer={
        <>
          <span>
            • Tỷ lệ Target/DD cao nhất: <strong className="text-destructive">Sharp (3,00×)</strong>
          </span>
          <span>
            • Đệm lỗ 1-Step rộng nhất: <strong className="text-foreground">Forge &amp; HyroTrader (8%)</strong>
          </span>
          <span>
            • Không Daily Loss Limit: <strong className="text-primary">Phoenix Forge</strong>
          </span>
        </>
      }
    >
      <BarChart
        data={RISK_GEOMETRY_DATA}
        xDataKey="plan"
        yDomain={[0, 14]}
        height={275}
        cornerRadius={4}
        label="So sánh Target, Max Drawdown và Daily Loss Limit theo phần trăm"
      >
        <BarChart.Grid />
        <BarChart.Bar dataKey="target" color="success" />
        <BarChart.Bar dataKey="maxDd" color="warning" />
        <BarChart.Bar dataKey="daily" color="destructive" />
        <BarChart.XAxis />
        <BarChart.YAxis format={(v) => `${v}%`} />
        <BarChart.Tooltip
          labels={SERIES_LABELS}
          formatValue={(v) => `${v}%`}
        />
        <BarChart.Legend labels={SERIES_LABELS} />
      </BarChart>
    </BlogChartFrame>
  );
}
