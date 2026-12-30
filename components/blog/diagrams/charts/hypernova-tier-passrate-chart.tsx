"use client";

import { BarChart3Icon } from "lucide-react";
import { BarChart, type BarChartDatum } from "@/components/panelui/bar-chart";
import { BlogChartFrame } from "../blog-chart-frame";

const PASSRATE_BY_SIZE_DATA: BarChartDatum[] = [
  {
    size: "$5K",
    passRate: 17.2,
    tightShare: 92.8,
    note: "$5K: 406/2.359 đậu (17,2%), 2.282/2.459 gói là Tight Risk (92,8%)",
  },
  {
    size: "$10K",
    passRate: 17.3,
    tightShare: 83.0,
    note: "$10K: 253/1.465 đậu (17,3%), 1.268/1.528 gói là Tight Risk (83,0%)",
  },
  {
    size: "$25K",
    passRate: 21.1,
    tightShare: 83.7,
    note: "$25K: 130/615 đậu (21,1%), 534/638 gói là Tight Risk (83,7%)",
  },
  {
    size: "$50K",
    passRate: 21.8,
    tightShare: 76.8,
    note: "$50K: 444/2.035 đậu (21,8%), 1.630/2.123 gói là Tight Risk (76,8%)",
  },
  {
    size: "$100K",
    passRate: 23.4,
    tightShare: 82.4,
    note: "$100K: 704/3.003 đậu (23,4% cao nhất), 2.503/3.038 gói là Tight Risk (82,4%)",
  },
  {
    size: "$200K",
    passRate: 23.2,
    tightShare: 88.2,
    note: "$200K: 238/1.028 đậu (23,2%), 923/1.046 gói là Tight Risk (88,2%)",
  },
];

const SERIES_LABELS: Record<string, string> = {
  passRate: "Tỷ lệ đậu thực tế theo size (%)",
  tightShare: "Tỷ trọng trader chọn gói Tight Risk 3% DD (%)",
};

export function HypernovaTierPassrateChart() {
  return (
    <BlogChartFrame
      tone="warning"
      icon={BarChart3Icon}
      title="Bẫy chọn gói trên hypernova.xyz/stats: Tỷ lệ đậu theo quy mô vốn vs. Tỷ trọng mua Tight Risk"
      description="Dữ liệu on-chain trích xuất ngày 04/12/2026 trên 10.832 lượt mua và 10.505 tài khoản đã ngã ngũ theo cỡ vốn: có tới 84,4% trader đổ xô mua gói Tight Risk ($25–$800) chỉ vì phí rẻ nhất, bất chấp tỷ lệ áp lực 3,00x (9% mục tiêu / 3% Max DD) kéo tuổi thọ trung vị về vỏn vẹn 0,2 ngày."
      badge="ON-CHAIN STATS (04/12/2026)"
      footer={
        <>
          <span className="inline-flex flex-wrap items-center gap-x-2">
            <span>• Theo gói (Homepage):</span>
            <strong className="text-rose-600 dark:text-rose-400">
              Tight 19,5%
            </strong>
            <strong className="text-amber-600 dark:text-amber-400">
              Low 21,7%
            </strong>
            <strong className="text-emerald-600 dark:text-emerald-400">
              Medium 30,7%
            </strong>
          </span>
          <span>
            • Size đậu cao nhất:{" "}
            <strong className="text-indigo-600 dark:text-indigo-400">
              $100K (23,4%) &amp; $200K (23,2%)
            </strong>
          </span>
          <span>
            • Tuổi thọ tài khoản:{" "}
            <strong className="text-muted-foreground">
              Trung vị 0,2 ngày (~4,8h), Trung bình 2,3 ngày
            </strong>
          </span>
        </>
      }
    >
      <BarChart
        data={PASSRATE_BY_SIZE_DATA}
        xDataKey="size"
        yDomain={[0, 100]}
        height={290}
        cornerRadius={4}
        label="So sánh tỷ lệ đậu và tỷ trọng chọn gói Tight Risk theo 6 quy mô tài khoản tại Hypernova"
      >
        <BarChart.Grid />
        <BarChart.Bar dataKey="passRate" color="success" />
        <BarChart.Bar dataKey="tightShare" color="warning" />
        <BarChart.XAxis />
        <BarChart.YAxis format={(v) => `${v}%`} />
        <BarChart.Tooltip
          labels={SERIES_LABELS}
          formatX={(d) => `${d.size}: ${d.note}`}
          formatValue={(v) => `${v.toFixed(1)}%`}
        />
        <BarChart.Legend labels={SERIES_LABELS} />
      </BarChart>
    </BlogChartFrame>
  );
}
