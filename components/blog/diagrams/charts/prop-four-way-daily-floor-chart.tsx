"use client";

import { ActivityIcon } from "lucide-react";
import { BarChart, type BarChartDatum } from "@/components/panelui/bar-chart";
import { BlogChartFrame } from "../blog-chart-frame";

const DAILY_FLOOR_DATA: BarChartDatum[] = [
  {
    state: "Khởi tạo ($100K)",
    ftmoFixed5: 5000,
    maxBalEq5: 5000,
    e8Fixed4: 4000,
    note: "Ngày đầu: FTMO & GFT/The5ers cùng cho đệm $5.000; E8 One 4% cho $4.000",
  },
  {
    state: "Lãi nổi (Bal $105K · Eq $107K)",
    ftmoFixed5: 5000,
    maxBalEq5: 3350,
    e8Fixed4: 4000,
    note: "GFT/The5ers lấy max(105K, 107K) - 5% = sàn $101.650 -> đệm tính từ Balance tụt còn $3.350",
  },
  {
    state: "Chốt lãi ($115K · Eq $115K)",
    ftmoFixed5: 5000,
    maxBalEq5: 5750,
    e8Fixed4: 4000,
    note: "Tài khoản lớn lên: % linh hoạt phình ra $5.750; khoản $ cố định FTMO giữ nguyên $5.000 (4,35%)",
  },
  {
    state: "Đang âm ($96K · Eq $96K)",
    ftmoFixed5: 5000,
    maxBalEq5: 4800,
    e8Fixed4: 4000,
    note: "Đang drawdown: % linh hoạt co lại còn $4.800; FTMO vẫn giữ nguyên khoản trừ $5.000",
  },
];

const SERIES_LABELS: Record<string, string> = {
  ftmoFixed5: "FTMO 5% cố định ($5.000 từ Balance 00:00 CET)",
  maxBalEq5: "GFT / The5ers 5% × max(Balance, Equity) tại Reset",
  e8Fixed4: "E8 One 4% cố định ($4.000 từ Balance 00:00 Server)",
};

export function PropFourWayDailyFloorChart() {
  return (
    <BlogChartFrame
      tone="info"
      icon={ActivityIcon}
      title="Đệm lỗ ngày thực tế tính từ Balance ($) giữa 2 họ công thức sàn ngày trên TK $100K"
      description="So sánh trực tiếp công thức khoản $ cố định (FTMO, E8) với công thức % của max(Balance, Equity) (Goat Funded Trader, The5ers) qua 4 trạng thái tài khoản."
      badge="2 HỌ CÔNG THỨC SÀN NGÀY · $100K"
      footer={
        <>
          <span>
            • FTMO/E8 (khoản $ cố định): <strong className="text-emerald-600 dark:text-emerald-400">Lãi nổi không kéo sàn</strong>
          </span>
          <span>
            • GFT/The5ers max(Bal, Eq): <strong className="text-amber-600 dark:text-amber-400">Lãi nổi +$2K qua giờ reset rút đệm xuống $3.350</strong>
          </span>
        </>
      }
    >
      <BarChart
        data={DAILY_FLOOR_DATA}
        xDataKey="state"
        yDomain={[0, 6500]}
        height={285}
        cornerRadius={4}
        label="So sánh đệm lỗ ngày thực tế tính từ Balance trên tài khoản $100.000"
      >
        <BarChart.Grid />
        <BarChart.Bar dataKey="ftmoFixed5" color="success" />
        <BarChart.Bar dataKey="maxBalEq5" color="warning" />
        <BarChart.Bar dataKey="e8Fixed4" color="info" />
        <BarChart.XAxis format={(d) => String(d.state).split(" (")[0]} />
        <BarChart.YAxis format={(v) => `$${v.toLocaleString("en-US")}`} />
        <BarChart.Tooltip
          labels={SERIES_LABELS}
          formatX={(d) => `${d.state} · ${d.note}`}
          formatValue={(v) => `$${v.toLocaleString("en-US")}`}
        />
        <BarChart.Legend labels={SERIES_LABELS} />
      </BarChart>
    </BlogChartFrame>
  );
}
