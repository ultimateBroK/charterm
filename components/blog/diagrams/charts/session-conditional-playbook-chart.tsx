"use client";

import { TargetIcon } from "lucide-react";
import { BarChart, type BarChartDatum } from "@/components/panelui/bar-chart";
import { BlogChartFrame } from "../blog-chart-frame";

const CONDITIONAL_PLAYBOOK_DATA: BarChartDatum[] = [
  {
    scenario: "Á nén + Lon phá",
    hitRatePct: 49.2,
    baselinePct: 50.0,
    note: "XAUUSD (n=325): Á <= Q25 & London đóng phá range -> Mỹ đi tiếp 49,2% (+0,60 bps)",
  },
  {
    scenario: "Á rộng + Lon phá",
    hitRatePct: 56.5,
    baselinePct: 50.0,
    note: "XAUUSD (n=237): Á >= Q75 & London đóng phá range -> Mỹ đi tiếp 56,5% (+13,76 bps)",
  },
  {
    scenario: "Quét đáy Á (Judas)",
    hitRatePct: 58.1,
    baselinePct: 50.0,
    note: "XAUUSD (n=308): 07-08 UTC quét Asia Low & đóng trong -> Chạm lại Asia High 58,1%",
  },
  {
    scenario: "Quét đỉnh Á (Judas)",
    hitRatePct: 52.8,
    baselinePct: 50.0,
    note: "XAUUSD (n=358): 07-08 UTC quét Asia High & đóng trong -> Chạm lại Asia Low 52,8%",
  },
  {
    scenario: "Đầu Mỹ → Cuối Mỹ",
    hitRatePct: 49.3,
    baselinePct: 50.0,
    note: "XAUUSD (n=2.022): 13-16 UTC vs 17-20 UTC cùng chiều chỉ 49,3% (+0,06 bps)",
  },
  {
    scenario: "Đỉnh 20N (BTC D1)",
    hitRatePct: 58.4,
    baselinePct: 50.0,
    note: "BTCUSD D1 (n=185): Phá & đóng trên đỉnh 20 ngày -> Tăng tiếp sau 5 ngày 58,4% (+2,34%)",
  },
  {
    scenario: "Đáy 20N (XAU D1)",
    hitRatePct: 42.0,
    baselinePct: 50.0,
    note: "XAUUSD D1 (n=81): Phá & đóng dưới đáy 20 ngày -> Giảm tiếp sau 5 ngày chỉ 42,0% (lỗ -0,26%)",
  },
];

const SERIES_LABELS: Record<string, string> = {
  hitRatePct: "Xác suất đạt kịch bản / tiếp diễn (%)",
  baselinePct: "Mốc ngẫu nhiên 50/50 (%)",
};

export function SessionConditionalPlaybookChart() {
  return (
    <BlogChartFrame
      tone="success"
      icon={TargetIcon}
      title="Xác suất thực nghiệm của 7 kịch bản có điều kiện (XAUUSD 2018–2026 & BTCUSD D1)"
      description="Đối chiếu các niềm tin phổ biến với dữ liệu thực tế: Á nén chặt không giúp London breakout chạy tiếp sang Mỹ (49,2%), ngược lại Á rộng (>= Q75) và quét đáy Á đầu phiên London (58,1% chạm lại đỉnh Á) mới tạo lợi thế rõ rệt."
      badge="XÁC SUẤT CÓ ĐIỀU KIỆN"
      footer={
        <>
          <span>
            • Lợi thế dương:{" "}
            <strong className="text-emerald-600 dark:text-emerald-400">
              Á rộng + Lon phá (56,5%) · Judas đáy Á (58,1%) · Đỉnh 20N BTC (58,4%)
            </strong>
          </span>
          <span>
            • Bẫy ngẫu nhiên / âm:{" "}
            <strong className="text-destructive">
              Á nén + Lon phá (49,2%) · Sau 17h UTC (49,3%) · Đáy 20N Vàng (42,0%)
            </strong>
          </span>
        </>
      }
    >
      <BarChart
        data={CONDITIONAL_PLAYBOOK_DATA}
        xDataKey="scenario"
        yDomain={[30, 68]}
        height={295}
        cornerRadius={4}
        label="Xác suất thành công của 7 kịch bản Price Action theo phiên và breakout 20 ngày"
      >
        <BarChart.Grid />
        <BarChart.Bar dataKey="hitRatePct" color="success" />
        <BarChart.Bar dataKey="baselinePct" color="warning" />
        <BarChart.XAxis />
        <BarChart.YAxis format={(v) => `${v.toFixed(0)}%`} />
        <BarChart.Tooltip
          labels={SERIES_LABELS}
          formatX={(d) => `${d.scenario} · ${d.note}`}
          formatValue={(v) => `${v.toFixed(1)}%`}
        />
        <BarChart.Legend labels={SERIES_LABELS} />
      </BarChart>
    </BlogChartFrame>
  );
}
