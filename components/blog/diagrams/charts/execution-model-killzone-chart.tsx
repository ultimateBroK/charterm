"use client";

import { ClockIcon } from "lucide-react";
import { BarChart, type BarChartDatum } from "@/components/panelui/bar-chart";
import { BlogChartFrame } from "../blog-chart-frame";

const EXECUTION_MODEL_KILLZONE_DATA: BarChartDatum[] = [
  {
    config: "Confirm · 24h",
    winRatePct: 32.2,
    maxDrawdownPct: 13.13,
    note: "208 lệnh · Fill 100% · Exp -0,03R · PF 0,94 · Tổng -6,94R",
  },
  {
    config: "Confirm · KZ",
    winRatePct: 32.9,
    maxDrawdownPct: 14.58,
    note: "216 lệnh · Fill 100% · Exp -0,01R · PF 0,97 · Tổng -2,74R",
  },
  {
    config: "Retest · 24h",
    winRatePct: 34.5,
    maxDrawdownPct: 6.92,
    note: "171 lệnh · Fill 56,3% · Exp 0,00R · PF 1,00 · Tổng +0,74R",
  },
  {
    config: "Retest · KZ",
    winRatePct: 34.7,
    maxDrawdownPct: 6.92,
    note: "167 lệnh · Fill 55,3% · Exp 0,00R · PF 0,99 · Tổng -0,21R",
  },
  {
    config: "Limit CE · 24h",
    winRatePct: 33.5,
    maxDrawdownPct: 8.61,
    note: "164 lệnh · Fill 43,4% · Exp -0,04R · PF 0,94 · Tổng -5,93R",
  },
  {
    config: "Limit CE · KZ",
    winRatePct: 36.1,
    maxDrawdownPct: 5.58,
    note: "155 lệnh · Fill 43,3% · Exp +0,05R · PF 1,07 · Tổng +8,25R (Breakout Retest đạt +0,45R)",
  },
];

const SERIES_LABELS: Record<string, string> = {
  winRatePct: "Tỉ lệ thắng Win Rate (%)",
  maxDrawdownPct: "Sụt giảm tối đa Max Drawdown (%)",
};

export function ExecutionModelKillzoneChart() {
  return (
    <BlogChartFrame
      tone="success"
      icon={ClockIcon}
      title="Tác động của Model khớp lệnh (Confirmation vs Retest vs Limit CE) & Bộ lọc Killzone trên XAUUSD (M15/H1 · 5.500 nến)"
      description="Chuyển từ khớp lệnh ngay khi đóng nến (Confirmation) sang chờ Limit tại 50% CE trong khung giờ Killzone giúp Win Rate tăng từ 32,2% lên 36,1%, đảo chiều Expectancy sang +0,05R (+8,25R) và cắt hơn một nửa Max Drawdown từ 13,13% xuống còn 5,58%."
      badge="THỰC NGHIỆM · XAUUSD EXECUTION"
      footer={
        <>
          <span>
            • Confirmation (24h):{" "}
            <strong className="text-destructive">MDD 13,13% · -6,94R (100% fill)</strong>
          </span>
          <span>
            • Retest (24h):{" "}
            <strong className="text-amber-600 dark:text-amber-400">MDD 6,92% · +0,74R (56,3% fill)</strong>
          </span>
          <span>
            • Limit CE + Killzone:{" "}
            <strong className="text-emerald-600 dark:text-emerald-400">MDD 5,58% · +8,25R (WR 36,1%)</strong>
          </span>
        </>
      }
    >
      <BarChart
        data={EXECUTION_MODEL_KILLZONE_DATA}
        xDataKey="config"
        yDomain={[0, 42]}
        height={295}
        cornerRadius={4}
        label="Biểu đồ Win Rate và Max Drawdown trên XAUUSD theo 3 model vào lệnh và bộ lọc Killzone"
      >
        <BarChart.Grid />
        <BarChart.Bar dataKey="winRatePct" color="success" />
        <BarChart.Bar dataKey="maxDrawdownPct" color="destructive" />
        <BarChart.XAxis />
        <BarChart.YAxis format={(v) => `${v.toFixed(1)}%`} />
        <BarChart.Tooltip
          labels={SERIES_LABELS}
          formatX={(d) => `${d.config} · ${d.note}`}
          formatValue={(v) => `${v.toFixed(2)}%`}
        />
        <BarChart.Legend labels={SERIES_LABELS} />
      </BarChart>
    </BlogChartFrame>
  );
}
