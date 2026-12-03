"use client";

import { ShieldAlertIcon } from "lucide-react";
import { BarChart, type BarChartDatum } from "@/components/panelui/bar-chart";
import { BlogChartFrame } from "../blog-chart-frame";

const RISK_25K_DATA: BarChartDatum[] = [
  {
    model: "GFT 2-Step GOAT",
    maxDd: 2500,
    targetP1: 2000,
    guardLimit: 500,
    note: "Phí ~$158 ($79 sale) · Vòng 2 +$1.500 · Daily DD $1.000",
  },
  {
    model: "GFT 1-Step",
    maxDd: 1500,
    targetP1: 2500,
    guardLimit: 500,
    note: "Phí ~$213 ($149 sale) · Daily DD $750 (3%)",
  },
  {
    model: "TY Standard",
    maxDd: 750,
    targetP1: 1250,
    guardLimit: 750,
    note: "Phí $49 ($0/tháng) · $0 Daily DD · EoD khóa 0%",
  },
  {
    model: "TY Premium",
    maxDd: 1000,
    targetP1: 1500,
    guardLimit: 1000,
    note: "Phí $109 ($0/tháng) · $0 Daily DD · Gấp đôi contract",
  },
];

const SERIES_LABELS: Record<string, string> = {
  maxDd: "Max Drawdown thực ($)",
  targetP1: "Mục tiêu Vòng 1 ($)",
  guardLimit: "Ngưỡng cảnh báo / Goat Guard ($)",
};

export function GftTradersyard25kRiskChart() {
  return (
    <BlogChartFrame
      tone="warning"
      icon={ShieldAlertIcon}
      title="Đối chiếu Rủi ro thực (Max DD), Target Vòng 1 & Goat Guard trên Tài khoản $25.000"
      description="GFT 2-Step GOAT có đệm lỗ rộng nhất ($2.500 Static), nhưng tài khoản Funded bị khống chế bởi Goat Guard 2% (-$500 floating loss)."
      badge="ĐỐI CHIẾU RỦI RO · $25K"
      footer={
        <>
          <span>
            • GFT 2-Step Max DD: <strong className="text-foreground">$2.500 (Static 10%)</strong>
          </span>
          <span>
            • GFT Goat Guard: <strong className="text-amber-600 dark:text-amber-400">-$500 (2% floating)</strong>
          </span>
          <span>
            • TradersYard Standard: <strong className="text-emerald-600 dark:text-emerald-400">$750 EoD · 0% Daily</strong>
          </span>
        </>
      }
    >
      <BarChart
        data={RISK_25K_DATA}
        xDataKey="model"
        yDomain={[0, 2800]}
        height={275}
        cornerRadius={4}
        label="So sánh Max Drawdown, Target Vòng 1 và ngưỡng Goat Guard trên 4 gói $25K"
      >
        <BarChart.Grid />
        <BarChart.Bar dataKey="maxDd" color="destructive" />
        <BarChart.Bar dataKey="targetP1" color="success" />
        <BarChart.Bar dataKey="guardLimit" color="warning" />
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
