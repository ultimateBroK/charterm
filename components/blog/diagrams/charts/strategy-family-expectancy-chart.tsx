"use client";

import { BarChart3Icon } from "lucide-react";
import { BarChart, type BarChartDatum } from "@/components/panelui/bar-chart";
import { BlogChartFrame } from "../blog-chart-frame";

const STRATEGY_FAMILY_EXPECTANCY_DATA: BarChartDatum[] = [
  {
    asset: "XAUUSD",
    breakoutRetest: 0.28,
    trendPullback: -0.07,
    sweepReversal: -0.52,
    smcSequence: 0.19,
    note: "5.000 nến M15/H1 (confirmation): Breakout Retest +0,28R (PF 1,44) & SMC 'A' +0,19R (PF 1,29) dẫn đầu",
  },
  {
    asset: "EURUSD",
    breakoutRetest: 0.04,
    trendPullback: -0.09,
    sweepReversal: 0.05,
    smcSequence: -0.13,
    note: "5.000 nến M15/H1 (confirmation): S/R Breakout Retest (+0,04R) & Sweep (+0,05R) nhỉnh hơn Mean-Reversion",
  },
  {
    asset: "GBPUSD",
    breakoutRetest: 0.15,
    trendPullback: -0.18,
    sweepReversal: -0.48,
    smcSequence: 0.14,
    note: "5.000 nến M15/H1 (confirmation): Breakout Retest +0,15R (PF 1,22) & SMC 'A' +0,14R (PF 1,18) cùng dương",
  },
  {
    asset: "BTCUSD",
    breakoutRetest: -0.19,
    trendPullback: -0.09,
    sweepReversal: -0.48,
    smcSequence: 0.13,
    note: "5.000 nến M15/H1 (confirmation): Chỉ SMC 'A' (+0,13R, PF 1,18) giữ kỳ vọng dương trên thị trường 24/7",
  },
];

const SERIES_LABELS: Record<string, string> = {
  breakoutRetest: "S/R: Breakout & Retest (R)",
  trendPullback: "PA: Trend Pullback đơn lẻ (R)",
  sweepReversal: "SMC thiếu FVG/OB: Sweep Reversal (R)",
  smcSequence: "SMC đầy đủ: Chuỗi 'A' Sweep→MSS→POI (R)",
};

export function StrategyFamilyExpectancyChart() {
  return (
    <BlogChartFrame
      tone="info"
      icon={BarChart3Icon}
      title="Kỳ vọng toán học (Expectancy theo R) của 4 chiến thuật trên 4 tài sản (M15/H1 · 5.000 nến)"
      description="Kiểm chứng no-lookahead bằng engine Charterm (model confirmation, đã tính spread & trượt giá mặc định): Trend Pullback đơn lẻ và Sweep thiếu POI đều âm trên đa số thị trường, trong khi Breakout Retest và chuỗi SMC 'A' đầy đủ tách nhóm dương rõ rệt."
      badge="THỰC NGHIỆM · 4 TÀI SẢN"
      footer={
        <>
          <span>
            • S/R Breakout Retest (XAUUSD):{" "}
            <strong className="text-emerald-600 dark:text-emerald-400">+0,28R (PF 1,44 · WR 40,9%)</strong>
          </span>
          <span>
            • SMC Chuỗi A (XAUUSD / GBP / BTC):{" "}
            <strong className="text-foreground">+0,19R / +0,14R / +0,13R</strong>
          </span>
          <span>
            • PA Pullback &amp; Sweep thiếu POI:{" "}
            <strong className="text-destructive">Âm ở 7/8 phép thử (-0,07R đến -0,52R)</strong>
          </span>
        </>
      }
    >
      <BarChart
        data={STRATEGY_FAMILY_EXPECTANCY_DATA}
        xDataKey="asset"
        yDomain={[-0.6, 0.36]}
        height={300}
        cornerRadius={4}
        label="So sánh Expectancy (R) giữa chiến thuật S/R, Price Action và SMC trên 4 tài sản"
      >
        <BarChart.Grid />
        <BarChart.Bar dataKey="breakoutRetest" color="success" />
        <BarChart.Bar dataKey="trendPullback" color="warning" />
        <BarChart.Bar dataKey="sweepReversal" color="destructive" />
        <BarChart.Bar dataKey="smcSequence" color="info" />
        <BarChart.XAxis />
        <BarChart.YAxis format={(v) => `${v >= 0 ? "+" : ""}${v.toFixed(2)}R`} />
        <BarChart.Tooltip
          labels={SERIES_LABELS}
          formatX={(d) => `${d.asset} · ${d.note}`}
          formatValue={(v) => `${v >= 0 ? "+" : ""}${v.toFixed(2)}R`}
        />
        <BarChart.Legend labels={SERIES_LABELS} />
      </BarChart>
    </BlogChartFrame>
  );
}
