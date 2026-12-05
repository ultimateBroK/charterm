"use client";

import { BrainIcon } from "lucide-react";
import { BarChart, type BarChartDatum } from "@/components/panelui/bar-chart";
import { BlogChartFrame } from "../blog-chart-frame";

const OVERLOAD_BENCHMARK_DATA: BarChartDatum[] = [
  {
    profile: "smc_pro (8/9)",
    activeLayers: 8,
    cognitiveChunks: 14,
    desc: "MTF + EMA + HTF + Pivot + OB/BB/FVG + Liq + KZ + Breaks",
  },
  {
    profile: "trend_pullback (6/9)",
    activeLayers: 6,
    cognitiveChunks: 10,
    desc: "Preset mặc định hiện tại: 3 lớp hướng + 2 lớp hộp + KZ",
  },
  {
    profile: "sweep_reversal (5/9)",
    activeLayers: 5,
    cognitiveChunks: 7,
    desc: "HTF + OB/BB/FVG + Liq + KZ + Breaks",
  },
  {
    profile: "Bản đồ Thanh khoản (2/9)",
    activeLayers: 2,
    cognitiveChunks: 3,
    desc: "Chỉ HTF (PDH/PDL) + Liquidity chọn lọc — dưới ngưỡng 4 chunk",
  },
  {
    profile: "Nến Trơn (0/9)",
    activeLayers: 0,
    cognitiveChunks: 2,
    desc: "Cấu trúc Swing thô + 1 vùng vẽ tay chủ đích",
  },
];

const SERIES_LABELS: Record<string, string> = {
  activeLayers: "Số công tắc bật (/9)",
  cognitiveChunks: "Số khối thông tin phải đối chiếu (Working Memory)",
};

export function SimplifyIndicatorOverloadChart() {
  return (
    <BlogChartFrame
      tone="warning"
      icon={BrainIcon}
      title="Gánh nặng trí nhớ làm việc theo từng cấu hình chỉ báo trên Charterm"
      description="Ngưỡng trí nhớ làm việc (Cowan, 2001) chỉ giữ ổn định khoảng 4 khối thông tin độc lập; khi số khối vọt lên 10–14 ở preset mặc định hoặc smc_pro, não rơi vào quá tải quyết định"
      badge="COGNITIVE LOAD · HICK-HYMAN"
      footer={
        <>
          <span>
            • Ngưỡng an toàn (Cowan): <strong className="text-emerald-600 dark:text-emerald-400">{"<= 4 khối thông tin"}</strong>
          </span>
          <span>
            • Mặc định hiện tại (trend_pullback): <strong className="text-amber-600 dark:text-amber-400">6 lớp · ~10 khối</strong>
          </span>
          <span>
            • Cấu hình đề xuất (2/9 hoặc 0/9): <strong className="text-emerald-600 dark:text-emerald-400">2–3 khối · Đọc trong 60 giây</strong>
          </span>
        </>
      }
    >
      <BarChart
        data={OVERLOAD_BENCHMARK_DATA}
        xDataKey="profile"
        yDomain={[0, 16]}
        height={275}
        cornerRadius={4}
        label="So sánh số lớp hiển thị và số khối thông tin đối chiếu giữa các preset"
      >
        <BarChart.Grid />
        <BarChart.Bar dataKey="activeLayers" color="info" />
        <BarChart.Bar dataKey="cognitiveChunks" color="warning" />
        <BarChart.XAxis />
        <BarChart.YAxis format={(v) => `${v}`} />
        <BarChart.Tooltip
          labels={SERIES_LABELS}
          formatX={(d) => `${d.profile} — ${d.desc}`}
          formatValue={(v, key) =>
            key === "activeLayers" ? `${v} / 9 công tắc` : `${v} khối thông tin`
          }
        />
        <BarChart.Legend labels={SERIES_LABELS} />
      </BarChart>
    </BlogChartFrame>
  );
}
