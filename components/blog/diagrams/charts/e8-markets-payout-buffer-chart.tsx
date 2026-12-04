"use client";

import { CoinsIcon } from "lucide-react";
import { BarChart, type BarChartDatum } from "@/components/panelui/bar-chart";
import { BlogChartFrame } from "../blog-chart-frame";

const E8_PRO_BUFFER_DATA: BarChartDatum[] = [
  {
    day: "Ngày 1",
    cumulativePayout: 0,
    remainingBuffer: 2000,
    cappedExcess: 0,
    note: "Lãi +$2.000 (Balance $102.000, chưa rút; vừa đủ ngưỡng Cap 2%)",
  },
  {
    day: "Ngày 2 (Rút 1)",
    cumulativePayout: 2000,
    remainingBuffer: 2000,
    cappedExcess: 0,
    note: "Lãi +$2.000 -> Balance $104K: rút 50% = $2.000, giữ 50% = $2.000 làm buffer (sàn khóa $100K)",
  },
  {
    day: "Ngày 3 (Rút 2)",
    cumulativePayout: 3500,
    remainingBuffer: 1500,
    cappedExcess: 0,
    note: "Lãi +$1.000 -> Balance $103K: rút 50% của $3K tổng lãi còn lại = $1.500 (lũy kế $3.500)",
  },
  {
    day: "Ngày 4 (Lỗ)",
    cumulativePayout: 3500,
    remainingBuffer: 500,
    cappedExcess: 0,
    note: "Lỗ -$1.000 -> Balance $100.500 (đệm giảm còn $500, chưa đủ 1% để rút tiếp)",
  },
  {
    day: "Ngày 5",
    cumulativePayout: 3500,
    remainingBuffer: 2500,
    cappedExcess: 0,
    note: "Lãi +$2.000 -> Balance $102.500 (đủ điều kiện >1% chu kỳ mới nhưng chưa bấm rút)",
  },
  {
    day: "Ngày 6 (Rút 3)",
    cumulativePayout: 5750,
    remainingBuffer: 2250,
    cappedExcess: 1500,
    note: "Ví dụ chuẩn +$2K -> rút $2.250 (lũy kế $5.750) + buffer $2.250; cột đỏ minh họa nếu lãi $3.5K vượt cap 2% bị cắt $1.500",
  },
];

const SERIES_LABELS: Record<string, string> = {
  cumulativePayout: "Tổng tiền rút lũy kế (50% Payout · 100% split)",
  remainingBuffer: "Đệm bảo vệ giữ lại trên TK (50% Buffer)",
  cappedExcess: "Lãi vượt trần 2%/ngày bị cắt lúc 00:00–01:00 Server",
};

export function E8MarketsPayoutBufferChart() {
  return (
    <BlogChartFrame
      tone="success"
      icon={CoinsIcon}
      title="Cơ chế Payout 50/50 Buffer & Trần lãi ngày 2% trên E8 Pro ($100.000 · 100% split)"
      description="Theo đúng chuỗi ví dụ 6 ngày trên Help Center E8 Pro: sau 3 lần rút, trader thu về $5.750 trong khi luôn giữ được $2.250 đệm bảo vệ phía trên sàn khóa $100.000; bất kỳ phần lãi nào vượt trần 2% ($2.000/ngày) đều bị xóa sau rollover."
      badge="E8 PRO · 50/50 BUFFER & 2% CAP"
      footer={
        <>
          <span>
            • Tổng rút 6 ngày: <strong className="text-emerald-600 dark:text-emerald-400">$5.750</strong> (qua 3 lệnh rút)
          </span>
          <span>
            • Đệm còn lại ngày 6: <strong className="text-blue-600 dark:text-blue-400">$2.250</strong> (thuộc về trader cho chu kỳ sau)
          </span>
          <span>
            • Trần lãi ngày 2%: <strong className="text-destructive">Tối đa $2.000/ngày</strong> (vượt trần bị thu hồi)
          </span>
        </>
      }
    >
      <BarChart
        data={E8_PRO_BUFFER_DATA}
        xDataKey="day"
        yDomain={[0, 6500]}
        height={290}
        cornerRadius={4}
        label="Diễn biến tổng tiền rút, đệm buffer 50% và phần lãi bị cắt do Daily Profit Cap 2% trên E8 Pro $100.000"
      >
        <BarChart.Grid />
        <BarChart.Bar dataKey="cumulativePayout" color="success" />
        <BarChart.Bar dataKey="remainingBuffer" color="info" />
        <BarChart.Bar dataKey="cappedExcess" color="destructive" />
        <BarChart.XAxis />
        <BarChart.YAxis format={(v) => `$${v.toLocaleString("en-US")}`} />
        <BarChart.Tooltip
          labels={SERIES_LABELS}
          formatX={(d) => `${d.day} · ${d.note}`}
          formatValue={(v) => `$${v.toLocaleString("en-US")}`}
        />
        <BarChart.Legend labels={SERIES_LABELS} />
      </BarChart>
    </BlogChartFrame>
  );
}
