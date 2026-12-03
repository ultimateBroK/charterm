"use client";

import { ShieldCheckIcon } from "lucide-react";
import { AreaChart, type AreaChartDatum } from "@/components/panelui/area-chart";
import { BlogChartFrame } from "../blog-chart-frame";

const EOD_FREEZE_DATA: AreaChartDatum[] = [
  {
    session: "Ngày 0 (Mở TK)",
    eodEquity: 100000,
    ddFloor: 94000,
    intradayPeak: 100000,
    note: "Khởi tạo $100K Core (DD 6% = $6.000)",
  },
  {
    session: "Ngày 1",
    eodEquity: 102000,
    ddFloor: 96000,
    intradayPeak: 103200,
    note: "Đóng phiên $102K -> Sàn tăng lên $96.000",
  },
  {
    session: "Ngày 2",
    eodEquity: 100500,
    ddFloor: 96000,
    intradayPeak: 101400,
    note: "Ngày lỗ nhẹ -> Sàn giữ nguyên $96.000",
  },
  {
    session: "Ngày 3",
    eodEquity: 103000,
    ddFloor: 97000,
    intradayPeak: 103800,
    note: "Đỉnh đóng phiên mới $103K -> Sàn lên $97.000",
  },
  {
    session: "Ngày 4 (Sau Payout 1)",
    eodEquity: 101500,
    ddFloor: 100000,
    intradayPeak: 103000,
    note: "Rút $1.500 -> Sàn khóa cứng tại $100.000 (đệm còn $1.500)",
  },
  {
    session: "Ngày 5",
    eodEquity: 102800,
    ddFloor: 100000,
    intradayPeak: 103300,
    note: "Sàn khóa cố định $100.000 -> Đệm tăng lên $2.800",
  },
  {
    session: "Ngày 6",
    eodEquity: 106000,
    ddFloor: 100000,
    intradayPeak: 106600,
    note: "Chưa rút tiếp -> Đệm tích lũy phục hồi về $6.000",
  },
];

const SERIES_LABELS: Record<string, string> = {
  intradayPeak: "Đỉnh Equity trong phiên",
  eodEquity: "Equity đóng phiên (17:15 EST)",
  ddFloor: "Sàn EoD Trailing & Khóa cứng",
};

export function IqCapitalEodFreezeChart() {
  return (
    <BlogChartFrame
      tone="info"
      icon={ShieldCheckIcon}
      title="Mô phỏng EoD Trailing Drawdown & Khóa sàn sau Payout đầu tiên ($100K Core)"
      description="Theo ví dụ chuẩn từ Help Center IQ Capital: sàn bám đỉnh đóng phiên (~17:15 EST) rồi nhảy lên khóa vĩnh viễn tại vốn gốc $100.000 ngay sau lần rút đầu."
      badge="EOD TRAILING · $100K CORE"
      footer={
        <>
          <span>
            • Khởi đầu: <strong className="text-foreground">Sàn $94.000 (-6%)</strong>
          </span>
          <span>
            • Sau Payout 1 (-$1.500):{" "}
            <strong className="text-blue-600 dark:text-blue-400">Khóa cứng $100.000</strong>
          </span>
          <span>
            • Bẫy đệm thực tế:{" "}
            <strong className="text-amber-600 dark:text-amber-400">Chỉ còn $1.500</strong> (tăng lại khi giữ lãi)
          </span>
        </>
      }
    >
      <AreaChart
        data={EOD_FREEZE_DATA}
        xDataKey="session"
        yDomain={[93000, 107500]}
        height={290}
        label="Diễn biến Equity đóng phiên, đỉnh trong phiên và sàn EoD Trailing qua 7 mốc thời gian"
      >
        <AreaChart.Grid />
        <AreaChart.Area dataKey="intradayPeak" color="info" />
        <AreaChart.Area dataKey="eodEquity" color="success" />
        <AreaChart.Area dataKey="ddFloor" color="warning" />
        <AreaChart.ReferenceLine
          y={100000}
          color="success"
          dashArray="5 5"
          label="Khóa sàn vĩnh viễn tại vốn gốc ($100.000)"
        />
        <AreaChart.XAxis ticks={7} />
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
