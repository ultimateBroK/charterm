"use client";

import { ActivityIcon } from "lucide-react";
import { BarChart, type BarChartDatum } from "@/components/panelui/bar-chart";
import { BlogChartFrame } from "../blog-chart-frame";

const STREAK_PROBABILITY_DATA: BarChartDatum[] = [
  {
    streak: "Chuỗi >= 5 lệnh thua",
    wr50: 81.0,
    wr45: 92.0,
    wr40: 97.6,
    note: "Gần như chắc chắn xảy ra trong 100 lệnh bất kỳ hệ thống nào",
  },
  {
    streak: "Chuỗi >= 8 lệnh thua",
    wr50: 17.0,
    wr45: 30.7,
    wr40: 49.0,
    note: "Với WR 40%, cứ 2 chu kỳ 100 lệnh lại có 1 lần thua 8 lệnh liên tiếp",
  },
  {
    streak: "Chuỗi >= 10 lệnh thua",
    wr50: 4.4,
    wr45: 10.1,
    wr40: 20.5,
    note: "Với WR 45%, xác suất 10,1% — nếu risk 1%/lệnh bạn mất 10% vốn",
  },
  {
    streak: "Chuỗi >= 12 lệnh thua",
    wr50: 1.1,
    wr45: 3.1,
    wr40: 7.7,
    note: "Rủi ro 0,25%–0,50%/lệnh giúp sống sót qua cả chuỗi đuôi 12 lệnh",
  },
];

const SERIES_LABELS: Record<string, string> = {
  wr50: "Tỉ lệ thắng 50%",
  wr45: "Tỉ lệ thắng 45%",
  wr40: "Tỉ lệ thắng 40%",
};

export function PlaybookLosingStreakChart() {
  return (
    <BlogChartFrame
      tone="warning"
      icon={ActivityIcon}
      title="Xác suất gặp chuỗi thua liên tiếp trong 100 lệnh (theo Win Rate)"
      description="Tính toán theo xích Markov cho 100 lệnh độc lập (Mục 8.4). Một chiến lược thắng 45% có tới 92% xác suất dính chuỗi 5 lệnh thua liên tiếp và 10,1% dính chuỗi 10 lệnh thua — điều này là toán học bình thường, không phải hệ thống hỏng."
      badge="MỤC 8.4 · TOÁN HỌC CHUỖI THUA"
      footer={
        <>
          <span>
            • WR 45% dính chuỗi &gt;= 5:{" "}
            <strong className="text-amber-600 dark:text-amber-400">92,0% (chắc chắn gặp)</strong>
          </span>
          <span>
            • WR 45% dính chuỗi &gt;= 10:{" "}
            <strong className="text-foreground">10,1%</strong>
          </span>
          <span>
            • Kết luận sizing:{" "}
            <strong className="text-emerald-600 dark:text-emerald-400">Giữ 0,25%–0,50%/lệnh để 10 thua vẫn an toàn</strong>
          </span>
        </>
      }
    >
      <BarChart
        data={STREAK_PROBABILITY_DATA}
        xDataKey="streak"
        yDomain={[0, 105]}
        height={285}
        cornerRadius={4}
        label="Xác suất xuất hiện ít nhất một chuỗi thua độ dài k trong 100 lệnh"
      >
        <BarChart.Grid />
        <BarChart.Bar dataKey="wr50" color="success" />
        <BarChart.Bar dataKey="wr45" color="warning" />
        <BarChart.Bar dataKey="wr40" color="destructive" />
        <BarChart.XAxis />
        <BarChart.YAxis format={(v) => `${v.toFixed(0)}%`} />
        <BarChart.Tooltip
          labels={SERIES_LABELS}
          formatX={(d) => `${d.streak} · ${d.note}`}
          formatValue={(v) => `${v.toFixed(1)}%`}
        />
        <BarChart.Legend labels={SERIES_LABELS} />
      </BarChart>
    </BlogChartFrame>
  );
}
