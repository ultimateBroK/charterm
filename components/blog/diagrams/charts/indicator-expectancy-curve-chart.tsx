"use client";

import { TrendingUpIcon } from "lucide-react";
import { AreaChart, type AreaChartDatum } from "@/components/panelui/area-chart";
import { BlogChartFrame } from "../blog-chart-frame";

const EXPECTANCY_CURVE_DATA: AreaChartDatum[] = [
  { trade: "L0", comboFull: 10000, earlyExit: 10000, noFilter: 10000 },
  { trade: "L5", comboFull: 10125, earlyExit: 10010, noFilter: 9900 },
  { trade: "L10", comboFull: 10225, earlyExit: 9975, noFilter: 9850 },
  { trade: "L15", comboFull: 10375, earlyExit: 9945, noFilter: 9775 },
  { trade: "L20", comboFull: 10475, earlyExit: 9910, noFilter: 9725 },
  { trade: "L25", comboFull: 10650, earlyExit: 9890, noFilter: 9650 },
  { trade: "L30", comboFull: 10775, earlyExit: 9860, noFilter: 9600 },
  { trade: "L35", comboFull: 10900, earlyExit: 9835, noFilter: 9560 },
  { trade: "L40", comboFull: 11025, earlyExit: 9810, noFilter: 9515 },
  { trade: "L45", comboFull: 11175, earlyExit: 9785, noFilter: 9480 },
  { trade: "L50", comboFull: 11275, earlyExit: 9765, noFilter: 9450 },
  { trade: "L55", comboFull: 11400, earlyExit: 9745, noFilter: 9420 },
  { trade: "L60", comboFull: 11515, earlyExit: 9730, noFilter: 9395 },
];

const CURVE_LABELS: Record<string, string> = {
  comboFull: "4 lớp hợp lưu · Set & Forget (R:R 1:2,5 · WR 43%)",
  earlyExit: "Cùng tín hiệu nhưng cắt non (R:R 1:1,1 · WR 43%)",
  noFilter: "Chỉ báo đơn lẻ, không lọc phiên (R:R 1:1,5 · WR 32%)",
};

export function IndicatorExpectancyCurveChart() {
  return (
    <BlogChartFrame
      tone="info"
      icon={TrendingUpIcon}
      title="Mô phỏng 60 lệnh ($10.000 · Rủi ro 0,5% = $50/lệnh): Edge chỉ báo chỉ hóa thành tiền khi giữ đủ R:R"
      description="Biến thiên vốn giả lập minh họa tác động của toán học Expectancy — Cắt non phá hủy toàn bộ lợi thế chọn điểm vào của hệ thống"
      badge="TOÁN HỌC EXPECTANCY · 60 LỆNH"
      footer={
        <>
          <span>
            • 4 lớp + Giữ nguyên SL/TP: <strong className="text-emerald-600 dark:text-emerald-400">$11.515 (+15,15% · Đậu 8% ở L32)</strong>
          </span>
          <span>
            • Cắt non R:R 1:1,1: <strong className="text-amber-600 dark:text-amber-400">$9.730 (-2,70%)</strong>
          </span>
          <span>
            • Chỉ báo đơn không lọc: <strong className="text-red-600 dark:text-red-400">$9.395 (-6,05%)</strong>
          </span>
        </>
      }
    >
      <AreaChart
        data={EXPECTANCY_CURVE_DATA}
        xDataKey="trade"
        yDomain={[9250, 11700]}
        height={285}
        label="Đường cong vốn mô phỏng 60 lệnh theo 3 chế độ thực thi chỉ báo"
      >
        <AreaChart.Grid />
        <AreaChart.Area dataKey="comboFull" color="success" />
        <AreaChart.Area dataKey="earlyExit" color="warning" />
        <AreaChart.Area dataKey="noFilter" color="destructive" />
        <AreaChart.ReferenceLine
          y={10800}
          color="success"
          dashArray="5 5"
          label="Mục tiêu Quỹ +8% ($10.800)"
        />
        <AreaChart.ReferenceLine
          y={10000}
          color="info"
          dashArray="3 3"
          label="Vốn gốc ($10.000)"
        />
        <AreaChart.XAxis ticks={7} />
        <AreaChart.YAxis format={(v) => `$${v.toLocaleString("en-US")}`} />
        <AreaChart.Tooltip
          labels={CURVE_LABELS}
          formatX={(d) => `Mốc ${d.trade}`}
          formatValue={(v) =>
            `$${Number(v).toLocaleString("en-US", {
              minimumFractionDigits: 0,
              maximumFractionDigits: 0,
            })}`
          }
        />
        <AreaChart.Legend labels={CURVE_LABELS} />
      </AreaChart>
    </BlogChartFrame>
  );
}
