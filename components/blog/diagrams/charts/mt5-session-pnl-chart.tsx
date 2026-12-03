"use client";

import { ClockIcon } from "lucide-react";
import { BarChart, type BarChartDatum } from "@/components/panelui/bar-chart";
import { BlogChartFrame } from "../blog-chart-frame";

const SESSION_DATA: BarChartDatum[] = [
  { window: "H04–05", actualPnl: 222.48, shadowPnl: 143.48, trades: 7, wr: "57,1%", vnTime: "09:00–11:00 VN" },
  { window: "H06–07", actualPnl: -254.95, shadowPnl: -353.39, trades: 11, wr: "9,1%", vnTime: "11:00–13:00 VN" },
  { window: "H08–09", actualPnl: -80.52, shadowPnl: 313.36, trades: 20, wr: "25,0%", vnTime: "13:00–15:00 VN" },
  { window: "H10–14", actualPnl: 709.2, shadowPnl: 750.64, trades: 28, wr: "46,4%", vnTime: "15:00–20:00 VN" },
  { window: "H15–16", actualPnl: -474.64, shadowPnl: -497.28, trades: 20, wr: "15,0%", vnTime: "20:00–22:00 VN" },
  { window: "H17–19", actualPnl: 187.37, shadowPnl: 397.97, trades: 23, wr: "43,5%", vnTime: "22:00–01:00 VN" },
  { window: "H20–22", actualPnl: 3.88, shadowPnl: -0.92, trades: 5, wr: "20,0%", vnTime: "01:00–04:00 VN" },
];

const SESSION_LABELS: Record<string, string> = {
  actualPnl: "PnL Thực tế ($)",
  shadowPnl: "PnL Shadow ($)",
};

export function Mt5SessionPnlChart() {
  return (
    <BlogChartFrame
      tone="info"
      icon={ClockIcon}
      title="Phân bổ lợi nhuận theo khung giờ mở lệnh (Giờ Server MT5)"
      description="Hai hố đen H06–07 (Pre-London) và H15–16 (NY Open Sweep) đốt -$729,59 thực tế với Win Rate chỉ 9,1% và 15,0%"
      badge="KHUNG GIỜ PHIÊN · TIME-OF-DAY EDGE"
      footer={
        <>
          <span>
            • Khung vàng H10–14 (London Core): <strong className="text-emerald-600 dark:text-emerald-400">+$709,20 (WR 46,4%)</strong>
          </span>
          <span>
            • Hố đen H06–07 + H15–16: <strong className="text-red-600 dark:text-red-400">-$729,59 (31 lệnh · 4W)</strong>
          </span>
          <span>
            • Nghịch lý H08–09: <strong className="text-amber-600 dark:text-amber-400">-$80,52 thực tế vs +$313,36 Shadow</strong>
          </span>
        </>
      }
    >
      <BarChart
        data={SESSION_DATA}
        xDataKey="window"
        yDomain={[-500, 850]}
        height={275}
        cornerRadius={4}
        label="Lợi nhuận thực tế và Shadow theo khung giờ mở lệnh MT5"
      >
        <BarChart.Grid />
        <BarChart.Bar dataKey="actualPnl" color="warning" />
        <BarChart.Bar dataKey="shadowPnl" color="success" />
        <BarChart.XAxis />
        <BarChart.YAxis format={(v) => `${v >= 0 ? "+" : ""}$${v}`} />
        <BarChart.Tooltip
          labels={SESSION_LABELS}
          formatX={(d) => `${d.window} (${d.vnTime}) · ${d.trades} lệnh · WR ${d.wr}`}
          formatValue={(v) => `${v >= 0 ? "+" : "-"}$${Math.abs(v).toFixed(2)}`}
        />
        <BarChart.Legend labels={SESSION_LABELS} />
      </BarChart>
    </BlogChartFrame>
  );
}
