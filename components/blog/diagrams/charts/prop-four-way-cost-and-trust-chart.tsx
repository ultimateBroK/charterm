"use client";

import { CoinsIcon } from "lucide-react";
import { BarChart, type BarChartDatum } from "@/components/panelui/bar-chart";
import { BlogChartFrame } from "../blog-chart-frame";

const COST_TRUST_DATA: BarChartDatum[] = [
  {
    model: "GFT 2-Step GOAT",
    costPer1kDd: 26.3,
    note: "Phí $263 (mã GFT45) / $10K Static DD · Trustpilot ~3,4-3,5/5 (nhiều tranh chấp copy/VPN)",
  },
  {
    model: "GFT 2-Step Std",
    costPer1kDd: 34.5,
    note: "Phí $345 (mã GFT45) / $10K Static DD · Cấm VPN/VPS từ 06/10/2026",
  },
  {
    model: "FTMO 2-Step",
    costPer1kDd: 47.5,
    note: "Phí €439 (~$475) / $10K Static DD · Hoàn phí ở Payout 1 · Trustpilot 4,8/5 (59K+)",
  },
  {
    model: "The5ers HS New",
    costPer1kDd: 50.6,
    note: "Phí $405 / $8K Static DD (bị siết 8% ở 50K-100K) · Trustpilot 4,8/5 (46K+)",
  },
  {
    model: "E8 Pro (8% Static)",
    costPer1kDd: 61.0,
    note: "Phí $488 / $8K Static DD (nhảy lên vốn gốc sau Payout 1) · Trustpilot bị rút điểm",
  },
  {
    model: "E8 One (6% Dyn)",
    costPer1kDd: 81.3,
    note: "Phí $488 / $6K Dynamic DD · Target 9% / Daily 4% · Trustpilot bị rút điểm",
  },
];

const SERIES_LABELS: Record<string, string> = {
  costPer1kDd: "Chi phí thực trên mỗi $1.000 Max Drawdown ($)",
};

export function PropFourWayCostAndTrustChart() {
  return (
    <BlogChartFrame
      tone="success"
      icon={CoinsIcon}
      title="Giá mua thực trên mỗi $1.000 Max Drawdown (Gói $100.000) & Độ tin cậy đối tác"
      description="Không nhìn vốn danh nghĩa $100K: chuẩn hóa phí thi (đã tính khuyến mãi công bố) trên đúng sức chịu lỗ tối đa ban đầu của 6 gói chủ lực."
      badge="PHÍ TRÊN MỖI $1.000 VỐN CHỊU LỖ · $100K"
      footer={
        <>
          <span>
            • Rẻ nhất trên giấy: <strong className="text-amber-600 dark:text-amber-400">GFT GOAT ($26,3/$1K DD · TP ~3,5)</strong>
          </span>
          <span>
            • Cân bằng &amp; hoàn phí: <strong className="text-emerald-600 dark:text-emerald-400">FTMO 2-Step ($47,5/$1K DD · TP 4,8)</strong>
          </span>
          <span>
            • Đắt nhất theo đệm DD: <strong className="text-destructive">E8 One 6% ($81,3/$1K DD · TP bị rút điểm)</strong>
          </span>
        </>
      }
    >
      <BarChart
        data={COST_TRUST_DATA}
        xDataKey="model"
        yDomain={[0, 95]}
        height={285}
        cornerRadius={4}
        label="Chi phí vào cửa chia cho mỗi $1.000 Max Drawdown trên các gói $100.000"
      >
        <BarChart.Grid />
        <BarChart.Bar dataKey="costPer1kDd" color="info" />
        <BarChart.XAxis format={(_, i) => ["GOAT", "GFT Std", "FTMO", "5ers HS", "E8 Pro", "E8 One"][i]} />
        <BarChart.YAxis format={(v) => `$${v.toFixed(0)}`} />
        <BarChart.Tooltip
          labels={SERIES_LABELS}
          formatX={(d) => `${d.model} · ${d.note}`}
          formatValue={(v) => `$${v.toFixed(1)} / $1K DD`}
        />
        <BarChart.Legend labels={SERIES_LABELS} />
      </BarChart>
    </BlogChartFrame>
  );
}
