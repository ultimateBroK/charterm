"use client";

import { ScaleIcon } from "lucide-react";
import { BarChart, type BarChartDatum } from "@/components/panelui/bar-chart";
import { BlogChartFrame } from "../blog-chart-frame";

const EXPECTANCY_RR_DATA: BarChartDatum[] = [
  {
    rr: "1:1",
    expectancyWr45: -0.1,
    expectancyWr55: 0.1,
    breakevenPct: 50.0,
    note: "Hòa vốn ở WR 50,0% — WR 45% bị âm -0,10R/lệnh trước phí",
  },
  {
    rr: "1:1,5",
    expectancyWr45: 0.13,
    expectancyWr55: 0.38,
    breakevenPct: 40.0,
    note: "Hòa vốn ở WR 40,0% — ranh giới tối thiểu trước spread & commission",
  },
  {
    rr: "1:2",
    expectancyWr45: 0.35,
    expectancyWr55: 0.65,
    breakevenPct: 33.3,
    note: "Ngưỡng lọc kỷ luật đề xuất: hòa vốn chỉ cần WR 33,3%",
  },
  {
    rr: "1:2,5",
    expectancyWr45: 0.58,
    expectancyWr55: 0.93,
    breakevenPct: 28.6,
    note: "Hòa vốn ở WR 28,6% — đệm chi phí dày cho XAUUSD",
  },
  {
    rr: "1:3",
    expectancyWr45: 0.8,
    expectancyWr55: 1.2,
    breakevenPct: 25.0,
    note: "Hòa vốn ở WR 25,0% — kỳ vọng +0,80R/lệnh ngay cả khi WR 45%",
  },
  {
    rr: "1:4",
    expectancyWr45: 1.25,
    expectancyWr55: 1.75,
    breakevenPct: 20.0,
    note: "Hòa vốn ở WR 20,0% — nhưng cần kiểm chứng MFE để tránh target quá xa",
  },
];

const SERIES_LABELS: Record<string, string> = {
  expectancyWr45: "Kỳ vọng mỗi lệnh tại Win Rate 45% (R)",
  expectancyWr55: "Kỳ vọng mỗi lệnh tại Win Rate 55% (R)",
};

export function PlaybookExpectancyRrChart() {
  return (
    <BlogChartFrame
      tone="success"
      icon={ScaleIcon}
      title="Kỳ vọng toán học (Expectancy theo R) ở Win Rate 45% và 55% theo từng mức R:R"
      description="Số liệu từ Mục 8.2: ở tỉ lệ thắng 45%, kèo R:R 1:1 mang kỳ vọng âm (-0,10R/lệnh), còn từ R:R >= 1:2 trở lên chỉ cần thắng 33,3% để hòa vốn và tạo +0,35R đến +1,25R mỗi lệnh."
      badge="MỤC 8.2 · NGƯỠNG LỌC R:R >= 2"
      footer={
        <>
          <span>
            • R:R 1:1 (WR 45%):{" "}
            <strong className="text-destructive">-0,10R/lệnh (lỗ dài hạn)</strong>
          </span>
          <span>
            • R:R 1:2 (WR 45%):{" "}
            <strong className="text-emerald-600 dark:text-emerald-400">+0,35R/lệnh (hòa vốn 33,3%)</strong>
          </span>
          <span>
            • R:R 1:3 (WR 45%):{" "}
            <strong className="text-foreground">+0,80R/lệnh (hòa vốn 25,0%)</strong>
          </span>
        </>
      }
    >
      <BarChart
        data={EXPECTANCY_RR_DATA}
        xDataKey="rr"
        yDomain={[-0.25, 1.9]}
        height={290}
        cornerRadius={4}
        label="Biểu đồ kỳ vọng toán học theo R ở Win Rate 45% và 55%"
      >
        <BarChart.Grid />
        <BarChart.Bar dataKey="expectancyWr45" color="warning" />
        <BarChart.Bar dataKey="expectancyWr55" color="success" />
        <BarChart.XAxis />
        <BarChart.YAxis format={(v) => `${v >= 0 ? "+" : ""}${v.toFixed(2)}R`} />
        <BarChart.Tooltip
          labels={SERIES_LABELS}
          formatX={(d) => `R:R ${d.rr} (Hòa vốn ${d.breakevenPct}%) · ${d.note}`}
          formatValue={(v) => `${v >= 0 ? "+" : ""}${v.toFixed(2)}R`}
        />
        <BarChart.Legend labels={SERIES_LABELS} />
      </BarChart>
    </BlogChartFrame>
  );
}
