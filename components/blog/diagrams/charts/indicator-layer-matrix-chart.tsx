"use client";

import { LayersIcon } from "lucide-react";
import { BarChart, type BarChartDatum } from "@/components/panelui/bar-chart";
import { BlogChartFrame } from "../blog-chart-frame";

const LAYER_BENCHMARK_DATA: BarChartDatum[] = [
  {
    setup: "1 chỉ báo đơn",
    winRate: 31,
    netR: -8.5,
    desc: "Không lọc xu hướng & phiên",
  },
  {
    setup: "3 chỉ báo trùng lớp",
    winRate: 33,
    netR: -5.0,
    desc: "RSI + Stoch + MACD cùng trễ",
  },
  {
    setup: "2 lớp trực giao",
    winRate: 41,
    netR: 18.5,
    desc: "EMA 89 + Order Block",
  },
  {
    setup: "4 lớp chuẩn (SMC Pro)",
    winRate: 48,
    netR: 46.0,
    desc: "MTF + HTF/VWAP + OB/Liq + KZ",
  },
  {
    setup: "Bật Full 9 chỉ báo",
    winRate: 36,
    netR: 4.0,
    desc: "Quá tải thị giác, trễ nhịp",
  },
];

const SERIES_LABELS: Record<string, string> = {
  winRate: "Win Rate ước tính (%)",
  netR: "Kỳ vọng ròng sau 100 lệnh (R)",
};

export function IndicatorLayerMatrixChart() {
  return (
    <BlogChartFrame
      tone="success"
      icon={LayersIcon}
      title="Đường cong chữ U ngược của Hợp lưu: Trực giao (3–4 lớp) thắng cả Đơn lẻ lẫn Quá tải"
      description="Mô hình minh họa trên 100 lệnh giả lập (cùng R:R mục tiêu 1:2,5) — Kết hợp 3 chỉ báo cùng loại chỉ nhân đôi độ trễ, không nhân đôi xác suất"
      badge="MÔ HÌNH TRỰC GIAO · CONFLUENCE"
      footer={
        <>
          <span>
            • Ảo giác trùng lớp (3 động lượng): <strong className="text-red-600 dark:text-red-400">WR 33% · -5,0R</strong>
          </span>
          <span>
            • Điểm ngọt 4 lớp trực giao: <strong className="text-emerald-600 dark:text-emerald-400">WR 48% · +46,0R</strong>
          </span>
          <span>
            • Bật Full 9 chỉ báo cùng lúc: <strong className="text-amber-600 dark:text-amber-400">WR 36% · +4,0R (tê liệt)</strong>
          </span>
        </>
      }
    >
      <BarChart
        data={LAYER_BENCHMARK_DATA}
        xDataKey="setup"
        yDomain={[-15, 55]}
        height={275}
        cornerRadius={4}
        label="So sánh Win Rate và kỳ vọng R theo kiến trúc kết hợp chỉ báo"
      >
        <BarChart.Grid />
        <BarChart.Bar dataKey="winRate" color="info" />
        <BarChart.Bar dataKey="netR" color="success" />
        <BarChart.XAxis />
        <BarChart.YAxis format={(v) => `${v}`} />
        <BarChart.Tooltip
          labels={SERIES_LABELS}
          formatX={(d) => `${d.setup} (${d.desc})`}
          formatValue={(v, key) =>
            key === "winRate" ? `${v}%` : `${v >= 0 ? "+" : ""}${Number(v).toFixed(1)}R`
          }
        />
        <BarChart.Legend labels={SERIES_LABELS} />
      </BarChart>
    </BlogChartFrame>
  );
}
