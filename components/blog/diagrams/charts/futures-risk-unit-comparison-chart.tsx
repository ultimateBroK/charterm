"use client";

import { ShieldAlertIcon } from "lucide-react";
import { BarChart, type BarChartDatum } from "@/components/panelui/bar-chart";
import { BlogChartFrame } from "../blog-chart-frame";

const RISK_UNIT_25K_DATA: BarChartDatum[] = [
  {
    model: "GFT 2-Step GOAT",
    maxDd: 2500,
    targetP1: 2000,
    effectiveIntradayCap: 500,
    note: "Phí ~$158 ($79 sale -50%) · $31,6–$63,2/$1K rủi ro · Static DD + Goat Guard -$500",
  },
  {
    model: "TY $25K Standard",
    maxDd: 750,
    targetP1: 1250,
    effectiveIntradayCap: 750,
    note: "Phí $49 ($0/tháng) · $65,3/$1K rủi ro · 0% Daily DD · EoD khóa tại $25.000",
  },
  {
    model: "TY $25K Premium",
    maxDd: 1000,
    targetP1: 1500,
    effectiveIntradayCap: 1000,
    note: "Phí $109 ($0/tháng) · $109,0/$1K rủi ro · 0% Daily DD · Consistency <40% vĩnh viễn",
  },
];

const SERIES_LABELS: Record<string, string> = {
  maxDd: "Max Drawdown thực ($)",
  targetP1: "Mục tiêu Vòng 1 ($)",
  effectiveIntradayCap: "Ngưỡng chịu lỗ 1 phiên / Goat Guard ($)",
};

export function FuturesRiskUnitComparisonChart() {
  return (
    <BlogChartFrame
      tone="warning"
      icon={ShieldAlertIcon}
      title="Vốn rủi ro thực, Target Vòng 1 & Ngưỡng chịu lỗ 1 phiên trên tài khoản $25.000"
      description="Phí $49 của TradersYard Standard rẻ hơn giá gốc GFT ($158), nhưng sức chịu lỗ thực ($750 EoD) chỉ bằng 30% so với đệm $2.500 Static của GFT 2-Step GOAT."
      badge="VỐN RỦI RO THỰC · $25K"
      footer={
        <>
          <span>
            • Chi phí / $1K rủi ro (GFT GOAT):{" "}
            <strong className="text-foreground">$31,6 (sale $79) / $63,2 (gốc $158)</strong>
          </span>
          <span>
            • Chi phí / $1K rủi ro (TY Standard):{" "}
            <strong className="text-emerald-600 dark:text-emerald-400">$65,3 ($49)</strong>
          </span>
          <span>
            • Chi phí / $1K rủi ro (TY Premium):{" "}
            <strong className="text-amber-600 dark:text-amber-400">$109,0 ($109)</strong>
          </span>
        </>
      }
    >
      <BarChart
        data={RISK_UNIT_25K_DATA}
        xDataKey="model"
        yDomain={[0, 2800]}
        height={280}
        cornerRadius={4}
        label="Đối chiếu Max Drawdown thực, Mục tiêu Vòng 1 và Ngưỡng chịu lỗ phiên trên 3 gói $25K"
      >
        <BarChart.Grid />
        <BarChart.Bar dataKey="maxDd" color="destructive" />
        <BarChart.Bar dataKey="targetP1" color="success" />
        <BarChart.Bar dataKey="effectiveIntradayCap" color="warning" />
        <BarChart.XAxis />
        <BarChart.YAxis format={(v) => `$${v.toLocaleString("en-US")}`} />
        <BarChart.Tooltip
          labels={SERIES_LABELS}
          formatX={(d) => `${d.model} · ${d.note}`}
          formatValue={(v) => `$${v.toLocaleString("en-US")}`}
        />
        <BarChart.Legend labels={SERIES_LABELS} />
      </BarChart>
    </BlogChartFrame>
  );
}
