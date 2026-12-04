"use client";

import { CalculatorIcon } from "lucide-react";
import { BarChart, type BarChartDatum } from "@/components/panelui/bar-chart";
import { BlogChartFrame } from "../blog-chart-frame";

const DRAWDOWN_COST_DATA: BarChartDatum[] = [
  {
    pkg: "Maven 2S $5K",
    costPer100MaxDd: 5.5,
    costPer100DailyDd: 11.0,
    note: "Phí $22 · Max DD 8% tĩnh ($400) · Lỗ ngày 4% ($200) · Tỷ lệ rẻ nhất nhóm CFD",
  },
  {
    pkg: "Hyro Core $2.5K",
    costPer100MaxDd: 7.2,
    costPer100DailyDd: 12.0,
    note: "Phí $9 · Max DD 5% tĩnh ($125) · Lỗ ngày 3% ($75) · Bắt buộc SL, đệm tuyệt đối mỏng",
  },
  {
    pkg: "5ers HS $5K",
    costPer100MaxDd: 7.8,
    costPer100DailyDd: 15.6,
    note: "Classic $39 (New $35 = $7,00/$100 DD) · Max DD 10% tĩnh ($500) · Lỗ ngày 5% ($250)",
  },
  {
    pkg: "FTMO 2S $10K",
    costPer100MaxDd: 8.9,
    costPer100DailyDd: 17.8,
    note: "Niêm yết $89 (Sale $62 = $6,20/$100 DD) · Max DD 10% tĩnh ($1.000) · Lỗ ngày cố định $500",
  },
  {
    pkg: "Hola 2S $5K",
    costPer100MaxDd: 11.0,
    costPer100DailyDd: 22.0,
    note: "Khoảng $55 niêm yết · Max DD 10% tĩnh ($500) · Lỗ ngày 5% ($250) · Rút 1 giờ",
  },
  {
    pkg: "Breakout T $5K",
    costPer100MaxDd: 13.33,
    costPer100DailyDd: 13.33,
    note: "Turbo $20 nhìn rẻ nhưng Max DD chỉ 3% tĩnh ($150) = bằng đúng lỗ ngày 3% ($150)",
  },
  {
    pkg: "Breakout C $5K",
    costPer100MaxDd: 15.0,
    costPer100DailyDd: 30.0,
    note: "Classic 1-Step $45 · Max DD 6% tĩnh ($300) · Lỗ ngày 3% ($150) · Không consistency",
  },
  {
    pkg: "E8 One $5K",
    costPer100MaxDd: 16.0,
    costPer100DailyDd: 24.0,
    note: "Phí $48 · Max DD 6% động ($300, trượt lên theo lãi) · Lỗ ngày 4% ($200) · Best Day 40%",
  },
  {
    pkg: "Propr C1S $5K",
    costPer100MaxDd: 20.0,
    costPer100DailyDd: 40.0,
    note: "Classic 1-Step $60 · Max DD 6% tĩnh ($300) · Lỗ ngày 3% ($150) · On-chain Hyperliquid",
  },
];

const SERIES_LABELS: Record<string, string> = {
  costPer100MaxDd: "Chi phí / $100 Max Drawdown (USD)",
  costPer100DailyDd: "Chi phí / $100 Daily Drawdown (USD)",
};

export function PropBudgetDrawdownCostChart() {
  return (
    <BlogChartFrame
      tone="success"
      icon={CalculatorIcon}
      title="Nghịch lý giá rẻ: Chi phí thực tế để mua mỗi $100 đệm Drawdown (USD / $100 DD)"
      description="Quy đổi giá niêm yết (chưa giảm giá) từ FAQ chính thức của từng quỹ về đơn vị USD bỏ ra cho mỗi $100 đệm lỗ tổng và $100 đệm lỗ ngày. Gói Turbo $20 trông rẻ hơn The5ers $39 nhưng thực chất đắt gần gấp đôi trên mỗi $100 Drawdown thực."
      badge="CHI PHÍ HIỆU DỤNG · USD / $100 DRAWDOWN"
      footer={
        <>
          <span>
            • Rẻ nhất trên mỗi $100 Static DD:{" "}
            <strong className="text-emerald-600 dark:text-emerald-400">
              Maven 2-Step ($5,50) &amp; The5ers High Stakes ($7,00–$7,80)
            </strong>
          </span>
          <span>
            • Bẫy giá danh nghĩa:{" "}
            <strong className="text-amber-600 dark:text-amber-400">
              Breakout Turbo $20 ($13,33/$100 DD — 1 nhịp sai là cháy)
            </strong>
          </span>
          <span>
            • Chuẩn an toàn $10K:{" "}
            <strong className="text-blue-600 dark:text-blue-400">
              FTMO 2-Step $8,90/$100 DD (đợt sale $62 chỉ còn $6,20)
            </strong>
          </span>
        </>
      }
    >
      <BarChart
        data={DRAWDOWN_COST_DATA}
        xDataKey="pkg"
        yDomain={[0, 44]}
        height={300}
        cornerRadius={4}
        label="So sánh chi phí thực trên mỗi 100 USD Max Drawdown và Daily Drawdown của 9 gói phổ biến"
      >
        <BarChart.Grid />
        <BarChart.Bar dataKey="costPer100MaxDd" color="success" />
        <BarChart.Bar dataKey="costPer100DailyDd" color="warning" />
        <BarChart.XAxis />
        <BarChart.YAxis format={(v) => `$${v}`} />
        <BarChart.Tooltip
          labels={SERIES_LABELS}
          formatX={(d) => `${d.pkg} · ${d.note}`}
          formatValue={(v) => `$${v.toFixed(2)} / $100 DD`}
        />
        <BarChart.Legend labels={SERIES_LABELS} />
      </BarChart>
    </BlogChartFrame>
  );
}
