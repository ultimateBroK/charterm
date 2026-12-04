"use client";

import { CoinsIcon } from "lucide-react";
import { BarChart, type BarChartDatum } from "@/components/panelui/bar-chart";
import { BlogChartFrame } from "../blog-chart-frame";

const PAYOUT_EXPECTANCY_DATA: BarChartDatum[] = [
  {
    size: "$2.500",
    conservative3: 60,
    steady5: 100,
    strong8: 160,
    note: "Lãi 3% ($60 net) đủ rút Maven/Propr ($20) & Breakout ($50), nhưng chưa đủ min $150 của The5ers",
  },
  {
    size: "$5.000",
    conservative3: 120,
    steady5: 200,
    strong8: 320,
    note: "Đạt 5%/tháng ($200 net ~5 tr VNĐ): 1 lần rút đã hoàn 5x phí The5ers $39 hoặc 9x phí Maven $22",
  },
  {
    size: "$10.000",
    conservative3: 240,
    steady5: 400,
    strong8: 640,
    note: "Điểm ngọt kiếm rau dưa: 3–5%/tháng tạo $240–$400 net (~6–10 tr VNĐ) với áp lực rủi ro 0,5%/lệnh = $50",
  },
  {
    size: "$25.000",
    conservative3: 600,
    steady5: 1000,
    strong8: 1600,
    note: "Mức mở rộng bằng tiền payout: lỗ ngày 5% ($1.250) chịu tốt biên độ Vàng XAUUSD 2026 (~$108/ngày)",
  },
];

const SERIES_LABELS: Record<string, string> = {
  conservative3: "Thận trọng 3%/tháng (net 80%)",
  steady5: "Đều tay 5%/tháng (net 80%)",
  strong8: "Tháng thuận sóng 8%/tháng (net 80%)",
};

export function PropBudgetPayoutExpectancyChart() {
  return (
    <BlogChartFrame
      tone="info"
      icon={CoinsIcon}
      title="Bài toán dòng tiền 'rau dưa' thực nhận mỗi tháng (USD sau chia lãi 80/20)"
      description="Ước tính số tiền thực nhận về ví ở tỷ lệ chia mặc định 80% (chưa tính phí rút 3,5% của The5ers hoặc 2,5% của Hola Prime; FTMO/Propr/Breakout phí nền tảng $0). Đánh chậm 3–5%/tháng trên $5K–$10K bền hơn hẳn việc cố ép 15%/tháng trên $2.5K."
      badge="DÒNG TIỀN RAU DƯA · NET 80% SPLIT"
      footer={
        <>
          <span>
            • Ngưỡng tối thiểu nên nhắm:{" "}
            <strong className="text-emerald-600 dark:text-emerald-400">
              $5K–$10K (rút đều $200–$400/tháng)
            </strong>
          </span>
          <span>
            • Lưu ý sàn rút tối thiểu:{" "}
            <strong className="text-amber-600 dark:text-amber-400">
              FTMO/Maven/Propr $20 · Hyro $25 · Breakout $50 · The5ers $150
            </strong>
          </span>
          <span>
            • Mục tiêu bảo toàn vốn:{" "}
            <strong className="text-blue-600 dark:text-blue-400">
              Lấy payout 1 của $5K nâng lên $10K/FTMO, không rút sạch tiền túi
            </strong>
          </span>
        </>
      }
    >
      <BarChart
        data={PAYOUT_EXPECTANCY_DATA}
        xDataKey="size"
        yDomain={[0, 1750]}
        height={295}
        cornerRadius={4}
        label="Thu nhập ròng hàng tháng sau chia lãi 80 phần trăm theo cỡ tài khoản từ 2.500 đến 25.000 USD"
      >
        <BarChart.Grid />
        <BarChart.Bar dataKey="conservative3" color="info" />
        <BarChart.Bar dataKey="steady5" color="success" />
        <BarChart.Bar dataKey="strong8" color="warning" />
        <BarChart.XAxis />
        <BarChart.YAxis format={(v) => `$${v}`} />
        <BarChart.Tooltip
          labels={SERIES_LABELS}
          formatX={(d) => `Cỡ ${d.size} · ${d.note}`}
          formatValue={(v) => `$${v.toLocaleString("en-US")} net / tháng`}
        />
        <BarChart.Legend labels={SERIES_LABELS} />
      </BarChart>
    </BlogChartFrame>
  );
}
