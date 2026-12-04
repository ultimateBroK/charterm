"use client";

import { CalculatorIcon } from "lucide-react";
import { BarChart, type BarChartDatum } from "@/components/panelui/bar-chart";
import { BlogChartFrame } from "../blog-chart-frame";

const COST_MATRIX_DATA: BarChartDatum[] = [
  {
    tier: "$5K",
    e8One: 9.6,
    e8Pro: 6.4,
    e8Classic2Dd: 11.8,
    note: "$5K: E8 One $48 ($9,60/$1K) · E8 Pro $32 ($6,40/$1K) · Classic 2% DD $59 ($11,80/$1K)",
  },
  {
    tier: "$10K",
    e8One: 8.8,
    e8Pro: 6.8,
    e8Classic2Dd: 11.9,
    note: "$10K: E8 One $88 ($8,80/$1K) · E8 Pro $68 ($6,80/$1K) · Classic 2% DD $119 ($11,90/$1K)",
  },
  {
    tier: "$25K",
    e8One: 7.52,
    e8Pro: 5.92,
    e8Classic2Dd: 9.16,
    note: "$25K: E8 One $188 ($7,52/$1K) · E8 Pro $148 ($5,92/$1K) · Classic 2% DD $229 ($9,16/$1K)",
  },
  {
    tier: "$50K",
    e8One: 5.76,
    e8Pro: 4.56,
    e8Classic2Dd: 8.98,
    note: "$50K: E8 One $288 ($5,76/$1K) · E8 Pro $228 ($4,56/$1K) · Classic 2% DD $449 ($8,98/$1K)",
  },
  {
    tier: "$100K",
    e8One: 4.88,
    e8Pro: 4.88,
    e8Classic2Dd: 0,
    note: "$100K (điểm ngọt): E8 One & Pro đều $488 ($4,88/$1K); Classic tối đa $50K",
  },
  {
    tier: "$500K",
    e8One: 4.0,
    e8Pro: 5.2,
    e8Classic2Dd: 0,
    note: "$500K: E8 One $1.998 ($4,00/$1K — nhưng VN bị trần $200K) · E8 Pro $2.598 ($5,20/$1K)",
  },
];

const SERIES_LABELS: Record<string, string> = {
  e8One: "E8 One Preset (6% Dynamic · 80% split)",
  e8Pro: "E8 Pro Preset (8% Static · 80% split)",
  e8Classic2Dd: "E8 Classic v.2 (4% Static · 2% Daily DD)",
};

export function E8MarketsCostMatrixChart() {
  return (
    <BlogChartFrame
      tone="warning"
      icon={CalculatorIcon}
      title="Chi phí chuẩn hóa trên mỗi $1.000 vốn cấp (USD / $1K) theo từng size tài khoản"
      description="Tính từ bảng giá gốc preset 80% split chưa áp mã giảm giá trên help.e8markets.com/en/articles/8880316. E8 Pro rẻ nhất ở dải nhỏ ($5K–$50K), cân bằng với E8 One tại $100K ($4,88/$1K), trong khi Classic v.2 đắt hơn nhưng cho Static 4% không khóa."
      badge="CHI PHÍ CHUẨN HÓA · USD / $1K VỐN"
      footer={
        <>
          <span>
            • Tốt nhất size vừa ($50K): <strong className="text-emerald-600 dark:text-emerald-400">E8 Pro $4,56/$1K ($228)</strong>
          </span>
          <span>
            • Điểm ngọt $100K: <strong className="text-blue-600 dark:text-blue-400">One &amp; Pro đồng giá $4,88/$1K ($488)</strong>
          </span>
          <span>
            • Lưu ý phụ phí: <strong className="text-amber-600 dark:text-amber-400">Swap-free +10% · cTrader +$10 (gói &lt;$100)</strong>
          </span>
        </>
      }
    >
      <BarChart
        data={COST_MATRIX_DATA}
        xDataKey="tier"
        yDomain={[0, 13.5]}
        height={285}
        cornerRadius={4}
        label="Chi phí mua Challenge chuẩn hóa trên mỗi $1.000 vốn cấp từ $5K đến $500K"
      >
        <BarChart.Grid />
        <BarChart.Bar dataKey="e8One" color="info" />
        <BarChart.Bar dataKey="e8Pro" color="success" />
        <BarChart.Bar dataKey="e8Classic2Dd" color="warning" />
        <BarChart.XAxis />
        <BarChart.YAxis format={(v) => `$${v.toFixed(1)}`} />
        <BarChart.Tooltip
          labels={SERIES_LABELS}
          formatX={(d) => `${d.tier} · ${d.note}`}
          formatValue={(v) => (v === 0 ? "Không bán size này" : `$${v.toFixed(2)} / $1K vốn`)}
        />
        <BarChart.Legend labels={SERIES_LABELS} />
      </BarChart>
    </BlogChartFrame>
  );
}
