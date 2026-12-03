"use client";

import { ShieldCheckIcon } from "lucide-react";
import { AreaChart, type AreaChartDatum } from "@/components/panelui/area-chart";
import { BlogChartFrame } from "../blog-chart-frame";

const EOD_DATA: AreaChartDatum[] = [
  { session: "Ngày 0 (Mở TK)", eodBalance: 100000, tyFloor: 97000, intradayPeak: 100000, note: "Khởi tạo $100K Standard" },
  { session: "Ngày 1", eodBalance: 101000, tyFloor: 98000, intradayPeak: 102200, note: "Đóng phiên $101K -> Sàn lên $98K" },
  { session: "Ngày 2", eodBalance: 100200, tyFloor: 98000, intradayPeak: 101100, note: "Sàn EoD giữ nguyên $98K" },
  { session: "Ngày 3", eodBalance: 103000, tyFloor: 100000, intradayPeak: 103400, note: "Khóa vĩnh viễn tại $100K" },
  { session: "Ngày 4", eodBalance: 102500, tyFloor: 100000, intradayPeak: 103100, note: "Sàn cố định $100K" },
  { session: "Ngày 5 (Rút)", eodBalance: 101250, tyFloor: 100000, intradayPeak: 102600, note: "Rút $1.250 -> Buffer còn $1.250" },
  { session: "Ngày 6", eodBalance: 101800, tyFloor: 100000, intradayPeak: 102100, note: "Sàn vẫn giữ $100K" },
  { session: "Ngày 7", eodBalance: 104200, tyFloor: 100000, intradayPeak: 104500, note: "Lãi mới tăng đệm an toàn" },
];

const SERIES_LABELS: Record<string, string> = {
  intradayPeak: "Đỉnh phiên (Intraday High)",
  eodBalance: "Số dư đóng phiên (17:00 EST)",
  tyFloor: "Sàn TradersYard EoD (Khóa 0%)",
};

export function TradersyardEodDrawdownChart() {
  return (
    <BlogChartFrame
      tone="success"
      icon={ShieldCheckIcon}
      title="Mô phỏng EoD Trailing Drawdown & Khóa sàn vĩnh viễn tại 0% ($100K Standard)"
      description="Sàn cắt lỗ chỉ cập nhật lúc 17:00 EST theo đỉnh đóng phiên mới và dừng hẳn khi chạm vốn gốc $100.000 — tránh bẫy Intraday Trailing."
      badge="EOD TRAILING · $100K STANDARD"
      footer={
        <>
          <span>
            • Khởi đầu: <strong className="text-foreground">Sàn $97.000 (-3%)</strong>
          </span>
          <span>
            • Ngày 3 đóng $103.000: <strong className="text-emerald-600 dark:text-emerald-400">Khóa sàn $100.000</strong>
          </span>
          <span>
            • Sau rút $1.250 (Ngày 5): <strong className="text-amber-600 dark:text-amber-400">Buffer thực còn $1.250</strong>
          </span>
        </>
      }
    >
      <AreaChart
        data={EOD_DATA}
        xDataKey="session"
        yDomain={[96000, 105500]}
        height={290}
        label="Diễn biến số dư đóng phiên, đỉnh trong phiên và sàn EoD Trailing qua 8 phiên"
      >
        <AreaChart.Grid />
        <AreaChart.Area dataKey="intradayPeak" color="info" />
        <AreaChart.Area dataKey="eodBalance" color="success" />
        <AreaChart.Area dataKey="tyFloor" color="warning" />
        <AreaChart.ReferenceLine
          y={100000}
          color="success"
          dashArray="5 5"
          label="Mốc khóa sàn vĩnh viễn ($100.000)"
        />
        <AreaChart.XAxis ticks={8} />
        <AreaChart.YAxis format={(v) => `$${v.toLocaleString("en-US")}`} />
        <AreaChart.Tooltip
          labels={SERIES_LABELS}
          formatX={(d) => `${d.session} — ${d.note}`}
          formatValue={(v) => `$${v.toLocaleString("en-US")}`}
        />
        <AreaChart.Legend labels={SERIES_LABELS} />
      </AreaChart>
    </BlogChartFrame>
  );
}
