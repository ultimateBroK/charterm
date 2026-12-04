"use client";

import { ShieldCheckIcon } from "lucide-react";
import { AreaChart, type AreaChartDatum } from "@/components/panelui/area-chart";
import { BlogChartFrame } from "../blog-chart-frame";

const HYPERNOVA_DRAWDOWN_DATA: AreaChartDatum[] = [
  {
    stage: "N0 ($50K)",
    equity: 50000,
    dailyFloor: 48500,
    staticFloor: 47000,
    note: "Khởi tạo $50K Low Risk: Daily Loss 3% = $48.500 · Static Max DD 6% = $47.000",
  },
  {
    stage: "N2 (+$3K)",
    equity: 53000,
    dailyFloor: 48500,
    staticFloor: 47000,
    note: "Đóng lệnh lãi +$3.000 trong ngày: sàn ngày vẫn $48.500; đệm tới Static Floor nở lên $6.000",
  },
  {
    stage: "N3 (00:00 UTC)",
    equity: 53000,
    dailyFloor: 51410,
    staticFloor: 47000,
    note: "Qua mốc 00:00 UTC (07:00 VN): Daily Limit tự nâng lên $53.000 × 97% = $51.410; Static giữ $47.000",
  },
  {
    stage: "N5 (+$6K)",
    equity: 56000,
    dailyFloor: 54320,
    staticFloor: 47000,
    note: "Đạt $56.000 (lãi gộp +$6.000) sau chốt ngày: Daily Limit = $54.320; đệm Static đạt $9.000",
  },
  {
    stage: "N5 (Rút $6K)",
    equity: 50000,
    dailyFloor: 48320,
    staticFloor: 47000,
    note: "Rút toàn bộ $6.000 lãi (nhận $4.800 ở 80% / $5.400 ở 90%): Daily Limit hạ tương ứng -$6.000 về $48.320, không breach; Static giữ $47.000",
  },
  {
    stage: "N6 (00:00 UTC)",
    equity: 50000,
    dailyFloor: 48500,
    staticFloor: 47000,
    note: "Sang ngày UTC mới sau payout: tài khoản quay lại trạng thái chuẩn Balance $50K · Daily $48.500 · Static $47.000",
  },
];

const SERIES_LABELS: Record<string, string> = {
  equity: "Đường Equity / Balance ($50K Low Risk)",
  dailyFloor: "Sàn Daily Loss 3% (chốt 00:00 UTC · hấp thụ Payout)",
  staticFloor: "Sàn Static Max DD 6% (cố định vĩnh viễn $47.000)",
};

export function HypernovaDrawdownMechanicsChart() {
  return (
    <BlogChartFrame
      tone="info"
      icon={ShieldCheckIcon}
      title="Cơ chế 2 giới hạn Equity trên tài khoản $50.000 Low Risk: Daily Reset 00:00 UTC, Static Floor & Ngày Rút Tiền"
      description="Dựng theo ví dụ chính thức tại Rulebook v1.6 (Mục 05, 06 và 10): sàn Max Drawdown cố định vĩnh viễn ở $47.000, còn Daily Loss tính theo Balance chốt lúc 00:00 UTC (07:00 sáng VN) nhưng tự động hạ đúng bằng số tiền payout để không gây cháy khi rút lời."
      badge="RULEBOOK v1.6 · $50K LOW RISK"
      footer={
        <>
          <span>
            • Static Max DD (6%):{" "}
            <strong className="text-emerald-600 dark:text-emerald-400">
              Cố định $47.000 — không bao giờ đuổi theo lãi
            </strong>
          </span>
          <span>
            • Daily Loss (3%):{" "}
            <strong className="text-amber-600 dark:text-amber-400">
              Tính theo Balance 00:00 UTC · Quét theo Equity thả nổi
            </strong>
          </span>
          <span>
            • Bảo vệ ngày Payout:{" "}
            <strong className="text-indigo-600 dark:text-indigo-400">
              Rút $6.000 không tính là lỗ ngày (sàn ngày hạ -$6.000)
            </strong>
          </span>
        </>
      }
    >
      <AreaChart
        data={HYPERNOVA_DRAWDOWN_DATA}
        xDataKey="stage"
        yDomain={[45500, 57500]}
        height={300}
        label="Biểu đồ đường Equity, sàn Daily Loss 3% và sàn Static Max Drawdown 6% trên tài khoản Hypernova $50.000"
      >
        <AreaChart.Grid />
        <AreaChart.Area dataKey="equity" color="info" />
        <AreaChart.Area dataKey="dailyFloor" color="warning" />
        <AreaChart.Area dataKey="staticFloor" color="success" />
        <AreaChart.ReferenceLine
          y={50000}
          color="muted"
          dashArray="4 4"
          label="Vốn gốc $50.000"
        />
        <AreaChart.XAxis ticks={6} />
        <AreaChart.YAxis format={(v) => `$${v.toLocaleString("en-US")}`} />
        <AreaChart.Tooltip
          labels={SERIES_LABELS}
          formatX={(d) => `${d.stage} · ${d.note}`}
          formatValue={(v) => `$${v.toLocaleString("en-US")}`}
        />
        <AreaChart.Legend labels={SERIES_LABELS} />
      </AreaChart>
    </BlogChartFrame>
  );
}
