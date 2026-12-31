"use client";

import { DollarSignIcon } from "lucide-react";
import { BarChart, type BarChartDatum } from "@/components/panelui/bar-chart";
import { BlogChartFrame } from "../blog-chart-frame";

const FEE_COMPARE_DATA: BarChartDatum[] = [
  {
    tier: "9% / 3% DD · 25K",
    phoenixList: 107,
    phoenixLaunch: 74.9,
    propr: 125,
    breakout: 95,
    hypernova: 120,
  },
  {
    tier: "9% / 3% DD · 100K",
    phoenixList: 427,
    phoenixLaunch: 298.9,
    propr: 450,
    breakout: 330,
    hypernova: 400,
  },
  {
    tier: "10% / 6% DD · 25K",
    phoenixList: 236,
    phoenixLaunch: 165.2,
    propr: 275,
    breakout: 215,
    hypernova: 275,
  },
  {
    tier: "10% / 6% DD · 100K",
    phoenixList: 927,
    phoenixLaunch: 648.9,
    propr: 999,
    breakout: 800,
    hypernova: 1000,
  },
];

const SERIES_LABELS: Record<string, string> = {
  phoenixLaunch: "Phoenix (mã LAUNCH -30%)",
  phoenixList: "Phoenix (giá niêm yết)",
  breakout: "Breakout (niêm yết)",
  hypernova: "Hypernova (niêm yết)",
  propr: "Propr (niêm yết)",
};

export function PhoenixPerpsFeeCompareChart() {
  return (
    <BlogChartFrame
      tone="warning"
      icon={DollarSignIcon}
      title="Giá thi 1-Step cùng cấu trúc: Phoenix Perps vs. Propr, Breakout, Hypernova"
      description="So sánh đúng hai cấu hình giống hệt nhau (9% target / 3% static DD và 10% target / 6% static DD) ở size $25K và $100K, tính bằng USD."
      badge="PHÍ THI 1-STEP (USD)"
      footer={
        <>
          <span>
            • Giá niêm yết thấp nhất: <strong className="text-foreground">Breakout</strong>
          </span>
          <span>
            • Áp mã LAUNCH (-30%): <strong className="text-primary">Phoenix rẻ nhất</strong>
          </span>
          <span>
            • Ghi chú: Breakout/Propr/Hypernova mặc định split 80%, Phoenix 90%
          </span>
        </>
      }
    >
      <BarChart
        data={FEE_COMPARE_DATA}
        xDataKey="tier"
        yDomain={[0, 1100]}
        height={285}
        cornerRadius={4}
        label="So sánh phí thi 1-Step của Phoenix Perps, Breakout, Hypernova và Propr"
      >
        <BarChart.Grid />
        <BarChart.Bar dataKey="phoenixLaunch" color="success" />
        <BarChart.Bar dataKey="phoenixList" color="warning" />
        <BarChart.Bar dataKey="breakout" color="info" />
        <BarChart.Bar dataKey="hypernova" color="primary" />
        <BarChart.Bar dataKey="propr" color="destructive" />
        <BarChart.XAxis />
        <BarChart.YAxis format={(v) => `$${v}`} />
        <BarChart.Tooltip
          labels={SERIES_LABELS}
          formatValue={(v) => `$${v.toLocaleString("en-US", { maximumFractionDigits: 2 })}`}
        />
        <BarChart.Legend labels={SERIES_LABELS} />
      </BarChart>
    </BlogChartFrame>
  );
}
