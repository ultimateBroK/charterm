"use client";

import { TrendingUpIcon } from "lucide-react";
import { AreaChart, type AreaChartDatum } from "@/components/panelui/area-chart";
import { BlogChartFrame } from "../blog-chart-frame";

const EQUITY_DATA: AreaChartDatum[] = [
  { date: "14/10", actual: 10000.0, shadow: 10000.0, trades: 0 },
  { date: "15/10", actual: 9959.36, shadow: 9959.36, trades: 1 },
  { date: "16/10", actual: 9972.17, shadow: 9877.77, trades: 6 },
  { date: "19/10", actual: 10072.41, shadow: 10118.93, trades: 2 },
  { date: "20/10", actual: 10056.37, shadow: 10158.29, trades: 3 },
  { date: "22/10", actual: 10326.79, shadow: 10438.87, trades: 4 },
  { date: "23/10", actual: 10209.59, shadow: 10227.27, trades: 4 },
  { date: "26/10", actual: 10141.19, shadow: 10129.99, trades: 5 },
  { date: "27/10", actual: 10089.51, shadow: 10085.39, trades: 5 },
  { date: "28/10", actual: 10188.03, shadow: 10164.39, trades: 3 },
  { date: "29/10", actual: 10146.11, shadow: 10122.47, trades: 1 },
  { date: "30/10", actual: 10230.71, shadow: 10201.99, trades: 2 },
  { date: "02/11", actual: 10157.59, shadow: 10077.35, trades: 3 },
  { date: "03/11", actual: 10277.15, shadow: 10196.91, trades: 1 },
  { date: "04/11", actual: 10153.14, shadow: 10157.34, trades: 6 },
  { date: "05/11", actual: 10019.18, shadow: 10276.26, trades: 6 },
  { date: "06/11", actual: 10070.62, shadow: 10235.42, trades: 5 },
  { date: "09/11", actual: 10229.74, shadow: 10314.5, trades: 2 },
  { date: "10/11", actual: 10201.98, shadow: 10274.3, trades: 1 },
  { date: "11/11", actual: 10285.94, shadow: 10512.74, trades: 2 },
  { date: "12/11", actual: 10407.14, shadow: 10633.94, trades: 1 },
  { date: "13/11", actual: 10450.42, shadow: 10677.22, trades: 1 },
  { date: "16/11", actual: 10330.1, shadow: 10554.54, trades: 3 },
  { date: "17/11", actual: 10372.14, shadow: 10593.46, trades: 3 },
  { date: "18/11", actual: 10548.1, shadow: 10915.5, trades: 4 },
  { date: "19/11", actual: 10669.18, shadow: 11036.58, trades: 1 },
  { date: "20/11", actual: 10630.1, shadow: 10992.7, trades: 9 },
  { date: "23/11", actual: 10546.1, shadow: 10908.7, trades: 6 },
  { date: "24/11", actual: 10505.74, shadow: 10868.34, trades: 1 },
  { date: "25/11", actual: 10662.94, shadow: 11025.54, trades: 4 },
  { date: "26/11", actual: 10582.62, shadow: 10945.22, trades: 2 },
  { date: "27/11", actual: 10580.74, shadow: 10943.34, trades: 4 },
  { date: "30/11", actual: 10721.86, shadow: 11162.9, trades: 3 },
  { date: "01/12", actual: 10476.1, shadow: 10917.14, trades: 6 },
  { date: "02/12", actual: 10312.82, shadow: 10753.86, trades: 4 },
];

const SERIES_LABELS: Record<string, string> = {
  shadow: "Shadow Equity (Giữ nguyên SL/TP)",
  actual: "Actual Equity (Thực tế trên MT5)",
};

export function Mt5EquityShadowChart() {
  return (
    <BlogChartFrame
      tone="warning"
      icon={TrendingUpIcon}
      title="Đường cong Equity 114 lệnh MT5: Thực tế vs. Shadow Counterfactual (15/10 – 02/12/2026)"
      description="Tài khoản Goat Funded 2-Step Phase 1 ($10.000 · Login 476790922) — Shadow vượt mục tiêu $10.800 ngay tại lệnh #74 (18/11)"
      badge="EQUITY CURVE · SHADOW AUDIT"
      footer={
        <>
          <span>
            • Thực tế cuối kỳ: <strong className="text-amber-600 dark:text-amber-400">$10.312,82 (+$312,82)</strong>
          </span>
          <span>
            • Shadow cuối kỳ: <strong className="text-emerald-600 dark:text-emerald-400">$10.753,86 (+$753,86)</strong>
          </span>
          <span>
            • Thuế can thiệp tay: <strong className="text-red-600 dark:text-red-400">-$441,04</strong>
          </span>
        </>
      }
    >
      <AreaChart
        data={EQUITY_DATA}
        xDataKey="date"
        yDomain={[9800, 11250]}
        height={290}
        label="Đường cong Equity thực tế và Shadow Counterfactual qua 35 ngày giao dịch"
      >
        <AreaChart.Grid />
        <AreaChart.Area dataKey="shadow" color="success" />
        <AreaChart.Area dataKey="actual" color="warning" />
        <AreaChart.ReferenceLine
          y={10800}
          color="success"
          dashArray="5 5"
          label="Mục tiêu Phase 1 ($10.800)"
        />
        <AreaChart.XAxis ticks={6} />
        <AreaChart.YAxis format={(v) => `$${v.toLocaleString("en-US")}`} />
        <AreaChart.Tooltip
          labels={SERIES_LABELS}
          formatX={(d) => `${d.date} (${d.trades} lệnh đóng)`}
          formatValue={(v) => `$${v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
        />
        <AreaChart.Legend labels={SERIES_LABELS} />
      </AreaChart>
    </BlogChartFrame>
  );
}
