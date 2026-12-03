"use client";

import { CoinsIcon } from "lucide-react";
import { BarChart, type BarChartDatum } from "@/components/panelui/bar-chart";
import { BlogChartFrame } from "../blog-chart-frame";

const PAYOUT_CYCLE_DATA: BarChartDatum[] = [
  {
    cycle: "Chu kỳ 1 (+$2.000)",
    withdrawnPre: 1000,
    carriedForward: 1000,
    netNote: "Thực nhận $930 (100% $300 đầu + 90% $700)",
  },
  {
    cycle: "Chu kỳ 2 (+$1.500)",
    withdrawnPre: 1250,
    carriedForward: 1250,
    netNote: "Tổng $2.500 -> Rút $1.250 · Thực nhận $1.155",
  },
  {
    cycle: "Chu kỳ 3 (+$500 < 1%)",
    withdrawnPre: 0,
    carriedForward: 1750,
    netNote: "Không đạt +1% ($1.000) -> Không rút, giữ 100% ($1.750)",
  },
  {
    cycle: "Chu kỳ 4 (+$1.300)",
    withdrawnPre: 1525,
    carriedForward: 1525,
    netNote: "Tổng $3.050 -> Rút $1.525 · Thực nhận $1.402,50",
  },
];

const SERIES_LABELS: Record<string, string> = {
  withdrawnPre: "Rút 50% tổng tích lũy (Pre-split USD)",
  carriedForward: "Giữ lại 50% cộng dồn kỳ sau (USD)",
};

export function TradersyardPayoutCycleChart() {
  return (
    <BlogChartFrame
      tone="success"
      icon={CoinsIcon}
      title="Cơ chế Rút 50% & Cộng dồn (Carry-Forward) qua 4 chu kỳ ($100K Standard)"
      description="Ví dụ chuẩn từ trang Rules TradersYard: chỉ rút tối đa 50% tổng lãi tích lũy, yêu cầu lãi mới tối thiểu +1%/chu kỳ 10 ngày."
      badge="50% CARRY-FORWARD · 10 NGÀY"
      footer={
        <>
          <span>
            • Tổng rút 4 chu kỳ (Pre-split): <strong className="text-emerald-600 dark:text-emerald-400">$3.775</strong>
          </span>
          <span>
            • Thực nhận sau split 100%/90%: <strong className="text-foreground">$3.487,50</strong>
          </span>
          <span>
            • Đệm lãi còn trên TK: <strong className="text-amber-600 dark:text-amber-400">$1.525</strong>
          </span>
        </>
      }
    >
      <BarChart
        data={PAYOUT_CYCLE_DATA}
        xDataKey="cycle"
        yDomain={[0, 2000]}
        height={270}
        cornerRadius={4}
        label="Đối chiếu phần tiền rút và phần lãi cộng dồn giữ lại qua 4 chu kỳ 10 ngày"
      >
        <BarChart.Grid />
        <BarChart.Bar dataKey="withdrawnPre" color="success" />
        <BarChart.Bar dataKey="carriedForward" color="warning" />
        <BarChart.XAxis />
        <BarChart.YAxis format={(v) => `$${v.toLocaleString("en-US")}`} />
        <BarChart.Tooltip
          labels={SERIES_LABELS}
          formatX={(d) => `${d.cycle} · ${d.netNote}`}
          formatValue={(v) => `$${v.toLocaleString("en-US")}`}
        />
        <BarChart.Legend labels={SERIES_LABELS} />
      </BarChart>
    </BlogChartFrame>
  );
}
