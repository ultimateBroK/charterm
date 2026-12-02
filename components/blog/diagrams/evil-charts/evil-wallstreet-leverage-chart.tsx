"use client";

import { SkullIcon } from "lucide-react";
import { BarChart, type BarChartDatum } from "@/components/panelui/bar-chart";
import { BlogChartFrame } from "../blog-chart-frame";

const LEVERAGE_DATA: BarChartDatum[] = [
  { name: "Lehman Brothers", shortName: "Lehman", leverageRatio: 31 },
  { name: "Bear Stearns", shortName: "Bear Stearns", leverageRatio: 33 },
  { name: "Merrill Lynch", shortName: "Merrill", leverageRatio: 28 },
  { name: "Morgan Stanley", shortName: "Morgan St.", leverageRatio: 33 },
  { name: "Citigroup", shortName: "Citigroup", leverageRatio: 32 },
  { name: "Goldman Sachs", shortName: "Goldman", leverageRatio: 26 },
  { name: "Chuẩn Ngân hàng An toàn", shortName: "Chuẩn An Toàn", leverageRatio: 10 },
];

const LEVERAGE_LABELS: Record<string, string> = {
  leverageRatio: "Đòn bẩy tài chính (x:1)",
};

export function EvilWallstreetLeverageChart() {
  return (
    <BlogChartFrame
      tone="destructive"
      icon={SkullIcon}
      title="Bảng Đòn Bẩy (Leverage Ratio) & Cấu Trúc Vốn Phố Wall (2007 - 2008)"
      description="Tỷ lệ Đòn bẩy (Nợ/Vốn chủ sở hữu) — Khi đòn bẩy vượt 30:1, tài sản chỉ cần giảm 3.3% là vốn chủ sở hữu bốc hơi 100%"
      badge="PHÂN TÍCH RỦI RO HỆ THỐNG"
      footer={
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 w-full">
          <div>
            • Lehman Brothers: <strong className="text-destructive">31:1 ($691B nợ)</strong>
          </div>
          <div>
            • Bear Stearns: <strong className="text-warning">33:1 ($395B nợ)</strong>
          </div>
          <div>
            • Merrill Lynch: <strong className="text-warning">28:1 ($1T nợ)</strong>
          </div>
          <div>
            • Chuẩn An Toàn: <strong className="text-success">10:1 (Basel II)</strong>
          </div>
        </div>
      }
    >
      <BarChart
        data={LEVERAGE_DATA}
        xDataKey="shortName"
        yDomain={[0, 40]}
        height={250}
        cornerRadius={4}
        label="Tỷ lệ đòn bẩy tài chính Phố Wall 2007-2008"
      >
        <BarChart.Grid />
        <BarChart.Bar dataKey="leverageRatio" color="destructive" />
        <BarChart.XAxis />
        <BarChart.YAxis format={(v) => `${v}:1`} />
        <BarChart.Tooltip
          labels={LEVERAGE_LABELS}
          formatValue={(v) => `${v}:1`}
        />
        <BarChart.Legend labels={LEVERAGE_LABELS} />
      </BarChart>
    </BlogChartFrame>
  );
}
