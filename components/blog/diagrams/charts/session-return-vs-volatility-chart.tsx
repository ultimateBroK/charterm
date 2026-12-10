"use client";

import { ActivityIcon } from "lucide-react";
import { BarChart, type BarChartDatum } from "@/components/panelui/bar-chart";
import { BlogChartFrame } from "../blog-chart-frame";

const SESSION_CORRELATION_DATA: BarChartDatum[] = [
  {
    pair: "XAU · Á→Âu",
    returnCorr: -0.019,
    rangeCorr: 0.615,
    note: "n = 2.022 ngày (2018–2026) · Hướng t=-0,85 · Biên độ t=35,04",
  },
  {
    pair: "XAU · Âu→Mỹ",
    returnCorr: 0.021,
    rangeCorr: 0.473,
    note: "n = 2.022 ngày (2018–2026) · Hướng t=+0,95 · Biên độ t=24,10",
  },
  {
    pair: "XAU · Mỹ→Á",
    returnCorr: 0.01,
    rangeCorr: 0.577,
    note: "n = 1.971 cặp ngày liên tiếp · Hướng t=+0,46 · Biên độ t=31,34",
  },
  {
    pair: "BTC · Á→Âu",
    returnCorr: 0.172,
    rangeCorr: 0.631,
    note: "n = 232 ngày · Hướng t=+2,64 · Biên độ t=12,32",
  },
  {
    pair: "BTC · Âu→Mỹ",
    returnCorr: -0.093,
    rangeCorr: 0.544,
    note: "n = 232 ngày · Hướng t=-1,42 · Biên độ t=9,82",
  },
  {
    pair: "EUR · Á→Âu",
    returnCorr: -0.024,
    rangeCorr: 0.289,
    note: "n = 183 ngày · Hướng t=-0,32 · Biên độ t=4,06",
  },
  {
    pair: "JPY · Âu→Mỹ",
    returnCorr: 0.108,
    rangeCorr: 0.354,
    note: "n = 179 ngày · Hướng t=+1,44 · Biên độ t=5,04",
  },
];

const SERIES_LABELS: Record<string, string> = {
  returnCorr: "Tương quan hướng lợi suất (Pearson r)",
  rangeCorr: "Tương quan biên độ / biến động (Pearson r)",
};

export function SessionReturnVsVolatilityChart() {
  return (
    <BlogChartFrame
      tone="info"
      icon={ActivityIcon}
      title="Tương quan Hướng đi vs. Truyền dẫn Biên độ giữa các phiên (Dữ liệu thực SQLite)"
      description="Trên 2.022 ngày XAUUSD và các tài sản thanh khoản cao khác, tương quan tuyến tính về hướng giữa hai phiên liên tiếp dao động quanh 0, trong khi tương quan biên độ (Volatility Spillover) đạt từ 0,29 đến 0,63 với t-stat rất cao."
      badge="THỰC NGHIỆM · PEARSON R"
      footer={
        <>
          <span>
            • Hướng XAUUSD (Á→Âu / Âu→Mỹ):{" "}
            <strong className="text-foreground">r = -0,019 / +0,021 (không có ý nghĩa)</strong>
          </span>
          <span>
            • Biên độ XAUUSD (Á→Âu / Mỹ→Á):{" "}
            <strong className="text-emerald-600 dark:text-emerald-400">r = 0,615 (t=35,0) / 0,577 (t=31,3)</strong>
          </span>
          <span>
            • Biên độ BTCUSD (Á→Âu):{" "}
            <strong className="text-info">r = 0,631 (t=12,3)</strong>
          </span>
        </>
      }
    >
      <BarChart
        data={SESSION_CORRELATION_DATA}
        xDataKey="pair"
        yDomain={[-0.15, 0.72]}
        height={295}
        cornerRadius={4}
        label="So sánh hệ số tương quan hướng lợi suất và tương quan biên độ giữa các phiên giao dịch"
      >
        <BarChart.Grid />
        <BarChart.Bar dataKey="returnCorr" color="warning" />
        <BarChart.Bar dataKey="rangeCorr" color="info" />
        <BarChart.XAxis />
        <BarChart.YAxis format={(v) => `${v >= 0 ? "+" : ""}${v.toFixed(2)}`} />
        <BarChart.Tooltip
          labels={SERIES_LABELS}
          formatX={(d) => `${d.pair} · ${d.note}`}
          formatValue={(v) => `${v >= 0 ? "+" : ""}${v.toFixed(3)}`}
        />
        <BarChart.Legend labels={SERIES_LABELS} />
      </BarChart>
    </BlogChartFrame>
  );
}
