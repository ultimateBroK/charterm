"use client";

import { BombIcon } from "lucide-react";
import { BarChart, type BarChartDatum } from "@/components/panelui/bar-chart";
import { BlogChartFrame } from "../blog-chart-frame";

const MARKET_DATA: BarChartDatum[] = [
  { period: "2003", subprimeCdo: 332, cloPrivateCredit: 120, fedRate: 1.0 },
  { period: "2005", subprimeCdo: 625, cloPrivateCredit: 210, fedRate: 3.25 },
  { period: "2007", subprimeCdo: 840, cloPrivateCredit: 350, fedRate: 5.25 },
  { period: "2008", subprimeCdo: 920, cloPrivateCredit: 300, fedRate: 0.25 },
  { period: "2016", subprimeCdo: 50, cloPrivateCredit: 850, fedRate: 0.5 },
  { period: "2020", subprimeCdo: 20, cloPrivateCredit: 1150, fedRate: 0.25 },
  { period: "2024", subprimeCdo: 10, cloPrivateCredit: 1420, fedRate: 5.5 },
];

const BUBBLE_LABELS: Record<string, string> = {
  subprimeCdo: "CDO Subprime (2008) - Tỷ USD",
  cloPrivateCredit: "CLO / Leveraged Loans (2024) - Tỷ USD",
};

export function EvilWallstreetBubbleEvolutionChart() {
  return (
    <BlogChartFrame
      tone="success"
      icon={BombIcon}
      title="Quy Mô Nợ Độc Hại: CDO Subprime (2003-2008) vs CLO & Private Credit (2016-2024)"
      description="Đơn vị: Tỷ USD — Quả bom nợ CLO ngày nay đã lớn gấp 1.5 lần đỉnh bong bóng 2008"
      badge="TIẾN HÓA CỖ MÁY SẢN XUẤT NỢ"
      footer={
        <>
          <span>
            • 2008 Subprime Peak: <strong className="text-destructive">$920 Tỷ USD</strong>
          </span>
          <span>
            • 2024 CLO Market: <strong className="text-success">$1.42 Nghìn Tỷ USD</strong>
          </span>
          <span>
            • Private Credit Toàn cầu: <strong className="text-warning">$1.7+ Nghìn Tỷ USD</strong>
          </span>
        </>
      }
    >
      <BarChart
        data={MARKET_DATA}
        xDataKey="period"
        height={270}
        cornerRadius={4}
        label="Quy mô nợ CDO Subprime vs CLO Private Credit"
      >
        <BarChart.Grid />
        <BarChart.Bar dataKey="subprimeCdo" color="destructive" />
        <BarChart.Bar dataKey="cloPrivateCredit" color="success" />
        <BarChart.XAxis />
        <BarChart.YAxis format={(v) => `$${v}B`} />
        <BarChart.Tooltip
          labels={BUBBLE_LABELS}
          formatX={(d) => `${d.period} · Fed ${d.fedRate}%`}
          formatValue={(v) => `$${v}B`}
        />
        <BarChart.Legend labels={BUBBLE_LABELS} />
      </BarChart>
    </BlogChartFrame>
  );
}
