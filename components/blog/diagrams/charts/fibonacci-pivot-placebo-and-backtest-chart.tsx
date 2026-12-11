"use client";

import { ActivityIcon } from "lucide-react";
import { BarChart, type BarChartDatum } from "@/components/panelui/bar-chart";
import { BlogChartFrame } from "../blog-chart-frame";

const BACKTEST_DATA: BarChartDatum[] = [
  {
    strategy: "Fade mù R1/S1",
    profitFactor: 0.93,
    winRate: 39.4,
    note: "N=1.832 lệnh · Kỳ vọng -0,041R · Tổng -74,9R (bị xuyên liên tục vì R1/S1 quá gần PP)",
  },
  {
    strategy: "Fade mù R2/S2",
    profitFactor: 0.94,
    winRate: 42.6,
    note: "N=1.339 lệnh · Kỳ vọng -0,028R · Tổng -37,7R (dính nhiều ngày nén bung xu hướng)",
  },
  {
    strategy: "Cản tàu R3/S3",
    profitFactor: 0.66,
    winRate: 35.7,
    note: "N=70 lệnh · Kỳ vọng -0,184R · Tổng -12,9R (chạm R3/S3 đa số là Trend Day hoặc tin lớn)",
  },
  {
    strategy: "Regime Fade R2/S2",
    profitFactor: 1.24,
    winRate: 43.1,
    note: "N=109 lệnh · Kỳ vọng +0,108R · Tổng +11,8R (PrevRange ≥ 1,0 ADR + London/NY + Nến từ chối)",
  },
];

const SERIES_LABELS: Record<string, string> = {
  profitFactor: "Profit Factor (PF > 1,0 mới có lãi gộp)",
};

export function FibonacciPivotPlaceboAndBacktestChart() {
  return (
    <BlogChartFrame
      tone="warning"
      icon={ActivityIcon}
      title="Kiểm chứng XAUUSD H1 (2.050 ngày · 2018–2026): Đánh chạm mù vs Lọc Regime & Nến từ chối"
      description="Cùng bộ mức Fibonacci Pivot trên 46.239 nến H1 của Vàng: đặt lệnh chờ chạm mù tại R1/S1 (-74,9R), R2/S2 (-37,7R) hay cản tàu R3/S3 (-12,9R) đều cho Profit Factor dưới 1,0. Chỉ khi tách đúng bối cảnh phiên trước giãn rộng (PrevRange ≥ 1,0 ADR20), chờ phiên London/NY và xác nhận nến H1 đóng ngược vào trong biên R2/S2, kỳ vọng mới đảo chiều lên +0,108R (PF 1,24)."
      badge="KIỂM CHỨNG H1 · 46.239 NẾN XAUUSD"
      footer={
        <>
          <span>
            • Bẫy chạm mù:{" "}
            <strong className="text-destructive">Fade R1/S1 lỗ -74,9R · Cản R3/S3 PF chỉ 0,66</strong>
          </span>
          <span>
            • Lọc Regime + Killzone:{" "}
            <strong className="text-emerald-600 dark:text-emerald-400">Regime Fade R2/S2 đạt PF 1,24 (+0,108R/lệnh)</strong>
          </span>
        </>
      }
    >
      <BarChart
        data={BACKTEST_DATA}
        xDataKey="strategy"
        yDomain={[0, 1.45]}
        height={295}
        cornerRadius={4}
        label="So sánh Profit Factor giữa các chiến thuật Fibonacci Pivot mù và có lọc biến động trên XAUUSD H1"
      >
        <BarChart.Grid />
        <BarChart.Bar dataKey="profitFactor" color="warning" />
        <BarChart.XAxis />
        <BarChart.YAxis format={(v) => `PF ${v.toFixed(2)}`} />
        <BarChart.Tooltip
          labels={SERIES_LABELS}
          formatX={(d) => `${d.strategy} · ${d.note}`}
          formatValue={(v) => `PF ${v.toFixed(2)}`}
        />
        <BarChart.Legend labels={SERIES_LABELS} />
      </BarChart>
    </BlogChartFrame>
  );
}
