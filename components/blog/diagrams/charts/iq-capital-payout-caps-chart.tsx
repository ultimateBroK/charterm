"use client";

import { CoinsIcon } from "lucide-react";
import { BarChart, type BarChartDatum } from "@/components/panelui/bar-chart";
import { BlogChartFrame } from "../blog-chart-frame";

const PAYOUT_CAPS_DATA: BarChartDatum[] = [
  {
    cycle: "Payout 1",
    coreNet: 1350,
    flexNet: 900,
    rapid3dNet: 1600,
    note: "Core $1.500 (90%) · Flex $1.000 (90%) · Rapid 3D $2.000 (80%)",
  },
  {
    cycle: "Payout 2",
    coreNet: 1350,
    flexNet: 1125,
    rapid3dNet: 1600,
    note: "Core $1.500 (90%) · Flex $1.250 (90%) · Rapid 3D $2.000 (80%)",
  },
  {
    cycle: "Payout 3",
    coreNet: 1800,
    flexNet: 1350,
    rapid3dNet: 1600,
    note: "Core $2.000 (90%) · Flex $1.500 (90%) · Rapid 3D $2.000 (80%)",
  },
  {
    cycle: "Payout 4",
    coreNet: 1800,
    flexNet: 1575,
    rapid3dNet: 1600,
    note: "Core $2.000 (90%) · Flex $1.750 (90%) · Rapid 3D $2.000 (80%)",
  },
  {
    cycle: "Payout 5",
    coreNet: 2250,
    flexNet: 1800,
    rapid3dNet: 1600,
    note: "Core $2.500 (90%, tiếp tục mở) · Flex $2.000 & Rapid $2.000 (Đóng TK)",
  },
];

const SERIES_LABELS: Record<string, string> = {
  coreNet: "Core 50K · 90/10 · 10 ngày (TK sống tiếp)",
  flexNet: "Flex Futures 50K · 90/10 · 5 ngày lãi (Đóng sau kỳ 5)",
  rapid3dNet: "Rapid 3D Futures 50K · 80/20 · 3 ngày (Đóng sau kỳ 5)",
};

export function IqCapitalPayoutCapsChart() {
  return (
    <BlogChartFrame
      tone="success"
      icon={CoinsIcon}
      title="Trần Payout thực nhận (Net sau Split) qua 5 chu kỳ trên cỡ $50.000"
      description="So sánh số tiền thực về túi tối đa ở mỗi lần rút giữa Core (90%, không giới hạn lần rút), Flex Futures (90%, tối đa 5 lần) và Rapid 3D Futures (80%, tối đa 5 lần)."
      badge="TRẦN PAYOUT 5 CHU KỲ · $50K"
      footer={
        <>
          <span>
            • Tổng 5 kỳ Core: <strong className="text-blue-600 dark:text-blue-400">$8.550</strong> (rút tiếp $2.250/kỳ)
          </span>
          <span>
            • Tổng vòng đời Flex: <strong className="text-emerald-600 dark:text-emerald-400">$6.750</strong> ($0 Activation)
          </span>
          <span>
            • Tổng vòng đời Rapid 3D: <strong className="text-amber-600 dark:text-amber-400">$8.000</strong> (40% Consistency)
          </span>
        </>
      }
    >
      <BarChart
        data={PAYOUT_CAPS_DATA}
        xDataKey="cycle"
        yDomain={[0, 2500]}
        height={280}
        cornerRadius={4}
        label="Đối chiếu tiền thực nhận tối đa sau Profit Split qua 5 chu kỳ đầu trên tài khoản $50.000"
      >
        <BarChart.Grid />
        <BarChart.Bar dataKey="coreNet" color="info" />
        <BarChart.Bar dataKey="flexNet" color="success" />
        <BarChart.Bar dataKey="rapid3dNet" color="warning" />
        <BarChart.XAxis />
        <BarChart.YAxis format={(v) => `$${v.toLocaleString("en-US")}`} />
        <BarChart.Tooltip
          labels={SERIES_LABELS}
          formatX={(d) => `${d.cycle} · ${d.note}`}
          formatValue={(v) => `$${v.toLocaleString("en-US")}`}
        />
        <BarChart.Legend labels={SERIES_LABELS} />
      </BarChart>
    </BlogChartFrame>
  );
}
