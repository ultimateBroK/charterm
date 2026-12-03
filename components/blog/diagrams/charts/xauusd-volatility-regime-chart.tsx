"use client";

import { ActivityIcon } from "lucide-react";
import { BarChart, type BarChartDatum } from "@/components/panelui/bar-chart";
import { BlogChartFrame } from "../blog-chart-frame";

const XAUUSD_DAILY_RANGES: BarChartDatum[] = [
  { session: "12/11", rangeUsd: 148.1, avgRef: 108.0, note: "O:3988.63 → L:3852.45 (-111.0 USD)" },
  { session: "13/11", rangeUsd: 55.4, avgRef: 108.0, note: "Phiên nén sau cú sập" },
  { session: "16/11", rangeUsd: 68.8, avgRef: 108.0, note: "Tích lũy biên hẹp 3832–3901" },
  { session: "17/11", rangeUsd: 54.1, avgRef: 108.0, note: "Đáy biến độ 20 ngày ($54,11)" },
  { session: "18/11", rangeUsd: 137.6, avgRef: 108.0, note: "Phá vỡ biên giảm -129.9 USD" },
  { session: "19/11", rangeUsd: 138.6, avgRef: 108.0, note: "Xả mạnh 3758 → 3620" },
  { session: "20/11", rangeUsd: 134.0, avgRef: 108.0, note: "Tiếp diễn đà giảm về 3502.84" },
  { session: "23/11", rangeUsd: 136.0, avgRef: 108.0, note: "Hồi phục +66.6 USD" },
  { session: "24/11", rangeUsd: 131.6, avgRef: 108.0, note: "Quét 2 chiều 3546–3678" },
  { session: "25/11", rangeUsd: 163.0, avgRef: 108.0, note: "Đỉnh biến độ ($163,05): râu đáy 3426.57" },
  { session: "26/11", rangeUsd: 55.8, avgRef: 108.0, note: "Ngày đi ngang chuẩn Biên VWAP ($55,84)" },
  { session: "27/11", rangeUsd: 127.5, avgRef: 108.0, note: "Bứt phá tăng +88.6 USD" },
  { session: "30/11", rangeUsd: 96.0, avgRef: 108.0, note: "Nhịp rũ đầu tuần 3608–3704" },
  { session: "01/12", rangeUsd: 90.1, avgRef: 108.0, note: "Giằng co quanh Pivot 3623" },
  { session: "02/12", rangeUsd: 109.1, avgRef: 108.0, note: "Sweep SSL 3570.78 rồi kéo ngược +51.8 USD" },
  { session: "03/12", rangeUsd: 122.3, avgRef: 108.0, note: "Rũ London 3647.82 rồi vọt 3759.93" },
];

const SERIES_LABELS: Record<string, string> = {
  rangeUsd: "Biên độ High–Low thực tế D1 (USD/oz)",
};

export function XauusdVolatilityRegimeChart() {
  return (
    <BlogChartFrame
      tone="warning"
      icon={ActivityIcon}
      title="Biên độ dao động thực tế XAUUSD 16 phiên gần nhất (12/11 → 03/12/2026 · Dữ liệu SQLite)"
      description="Trung bình 20 phiên D1 đạt $107,99/ngày (11/20 phiên vượt $100), nến H1 trung bình $21,25 và M15 trung bình $9,13 — giải thích vì sao SL $3–$5 liên tục bị nhiễu quét."
      badge="DỮ LIỆU THỰC · D1 TRUNG BÌNH $107,99"
      footer={
        <>
          <span>
            • Trung bình D1 (20N):{" "}
            <strong className="text-warning">$107,99 / ngày</strong>
          </span>
          <span>
            • Biên độ cực đại (25/11):{" "}
            <strong className="text-destructive">$163,05 (3426.57 → 3589.62)</strong>
          </span>
          <span>
            • Nhiễu nền M15 / H1:{" "}
            <strong className="text-info">$9,13 / 15p · $21,25 / giờ</strong>
          </span>
        </>
      }
    >
      <BarChart
        data={XAUUSD_DAILY_RANGES}
        xDataKey="session"
        yDomain={[0, 180]}
        height={275}
        cornerRadius={4}
        label="Biên độ High–Low hàng ngày của XAUUSD từ 12/11 đến 03/12/2026"
      >
        <BarChart.Grid />
        <BarChart.Bar dataKey="rangeUsd" color="warning" />
        <BarChart.XAxis />
        <BarChart.YAxis format={(v) => `$${Number(v).toFixed(0)}`} />
        <BarChart.Tooltip
          labels={SERIES_LABELS}
          formatX={(d) => `Ngày ${d.session} · ${d.note}`}
          formatValue={(v) => `$${Number(v).toFixed(1)}`}
        />
        <BarChart.Legend labels={SERIES_LABELS} />
      </BarChart>
    </BlogChartFrame>
  );
}
