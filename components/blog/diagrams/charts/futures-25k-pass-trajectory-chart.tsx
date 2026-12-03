"use client";

import { TrendingUpIcon } from "lucide-react";
import { AreaChart, type AreaChartDatum } from "@/components/panelui/area-chart";
import { BlogChartFrame } from "../blog-chart-frame";

const PASS_25K_DATA: AreaChartDatum[] = [
  {
    session: "Phiên 0",
    balance: 25000,
    eodFloor: 24250,
    targetNeeded: 26250,
    note: "Khởi tạo $25K Standard · Sàn EoD $24.250 (-$750)",
  },
  {
    session: "Phiên 1 (+$360)",
    balance: 25360,
    eodFloor: 24610,
    targetNeeded: 26250,
    note: "Đóng phiên $25.360 -> Sàn nâng lên $24.610 (Dưới trần $499/ngày)",
  },
  {
    session: "Phiên 2 (-$140)",
    balance: 25220,
    eodFloor: 24610,
    targetNeeded: 26250,
    note: "Thua 2 lệnh $70 -> Sàn giữ nguyên $24.610, không tụt theo",
  },
  {
    session: "Phiên 3 (+$420)",
    balance: 25640,
    eodFloor: 24890,
    targetNeeded: 26250,
    note: "Đỉnh đóng phiên mới $25.640 -> Sàn lên $24.890",
  },
  {
    session: "Phiên 4 (+$390)",
    balance: 26030,
    eodFloor: 25000,
    targetNeeded: 26250,
    note: "Đỉnh vượt $25.750 -> Sàn khóa cứng vĩnh viễn tại $25.000",
  },
  {
    session: "Phiên 5 (-$120)",
    balance: 25910,
    eodFloor: 25000,
    targetNeeded: 26250,
    note: "Lỗ nhẹ $120, vẫn còn đệm $910 so với sàn $25.000",
  },
  {
    session: "Phiên 6 (+$350)",
    balance: 26260,
    eodFloor: 25000,
    targetNeeded: 26250,
    note: "Chạm $26.260 (+$1.260) · Best Day $420 = 33,3% < 40% -> PASS sạch",
  },
];

const SERIES_LABELS: Record<string, string> = {
  balance: "Số dư đóng phiên 17:00 EST ($)",
  eodFloor: "Sàn EoD Trailing ($750 · khóa tại $25.000)",
  targetNeeded: "Mục tiêu Step 1 chuẩn ($26.250)",
};

export function Futures25kPassTrajectoryChart() {
  return (
    <BlogChartFrame
      tone="success"
      icon={TrendingUpIcon}
      title="Kịch bản vượt Step 1 ($25K Standard) né bẫy Consistency < 40% trong 6 phiên"
      description="Khống chế lãi mỗi ngày trong vùng +$350 đến +$450 giúp bạn qua vòng gọn ở $26.260 (Best Day = 33,3%). Ngược lại, nếu Ngày 1 ăn +$750, tổng lãi buộc phải đạt $750 / 0,40 = $1.875 ($26.875)."
      badge="LỘ TRÌNH PASS $25K STANDARD"
      footer={
        <>
          <span>
            • Best Day kịch bản chuẩn:{" "}
            <strong className="text-emerald-600 dark:text-emerald-400">$420 / $1.260 = 33,3% (&lt; 40%)</strong>
          </span>
          <span>
            • Khóa sàn tại $25.000:{" "}
            <strong className="text-foreground">Khi đóng phiên &gt;= $25.750</strong>
          </span>
          <span>
            • Bẫy nếu 1 ngày ăn +$750:{" "}
            <strong className="text-amber-600 dark:text-amber-400">Target phình lên $26.875</strong>
          </span>
        </>
      }
    >
      <AreaChart
        data={PASS_25K_DATA}
        xDataKey="session"
        yDomain={[24000, 26600]}
        height={290}
        label="Mô phỏng quỹ đạo số dư, sàn EoD Trailing và mục tiêu Step 1 trên TradersYard $25K Standard"
      >
        <AreaChart.Grid />
        <AreaChart.Area dataKey="targetNeeded" color="info" />
        <AreaChart.Area dataKey="balance" color="success" />
        <AreaChart.Area dataKey="eodFloor" color="warning" />
        <AreaChart.ReferenceLine
          y={26250}
          color="success"
          dashArray="5 5"
          label="Target Step 1: $26.250 (+5%)"
        />
        <AreaChart.ReferenceLine
          y={25000}
          color="warning"
          dashArray="4 4"
          label="Khóa sàn vĩnh viễn: $25.000"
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
