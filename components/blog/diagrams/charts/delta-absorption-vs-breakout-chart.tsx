"use client";

import { ActivityIcon } from "lucide-react";
import { AreaChart, type AreaChartDatum } from "@/components/panelui/area-chart";
import { BlogChartFrame } from "../blog-chart-frame";

const DELTA_DIVERGENCE_DATA: AreaChartDatum[] = [
  {
    phase: "P1 · Trong VA",
    priceIndex: 100,
    cvdAbsorption: 100,
    cvdInitiative: 100,
    note: "Giá dao động quanh VPOC — hai phe mua/bán cân bằng",
  },
  {
    phase: "P2 · Chạm VAH",
    priceIndex: 104,
    cvdAbsorption: 106,
    cvdInitiative: 108,
    note: "Lực mua chủ động (hit Ask) đẩy giá chạm biên trên VAH",
  },
  {
    phase: "P3 · Quét VAH+",
    priceIndex: 107,
    cvdAbsorption: 115,
    cvdInitiative: 118,
    note: "Bứt nhẹ qua VAH: Điểm phân tách giữa Bẫy Hấp thụ và Breakout thật",
  },
  {
    phase: "P4 · Điểm kẹt",
    priceIndex: 108,
    cvdAbsorption: 121,
    cvdInitiative: 129,
    note: "Kịch bản A: CVD tăng vọt (+21%) nhưng giá chỉ nhích +1 đv do Limit Sell hấp thụ",
  },
  {
    phase: "P5 · Phản ứng",
    priceIndex: 104,
    cvdAbsorption: 109,
    cvdInitiative: 138,
    note: "Kịch bản A: Giá sập lại vào VA kéo phe mua kẹt cắt lỗ; Kịch bản B: CVD +38% mở rộng",
  },
  {
    phase: "P6 · Kết quả",
    priceIndex: 100,
    cvdAbsorption: 96,
    cvdInitiative: 146,
    note: "Kịch bản A quay về VPOC (100); Kịch bản B chấp nhận Value Area cao mới",
  },
];

const SERIES_LABELS: Record<string, string> = {
  priceIndex: "Chỉ số Giá chuẩn hóa (Price Index = 100 tại VPOC)",
  cvdAbsorption: "CVD Kịch bản A: Hấp thụ & Đảo chiều (Bẫy tại VAH)",
  cvdInitiative: "CVD Kịch bản B: Initiative Breakout thật (Mở rộng đều)",
};

export function DeltaAbsorptionVsBreakoutChart() {
  return (
    <BlogChartFrame
      tone="warning"
      icon={ActivityIcon}
      title="Phân biệt Hấp thụ (Absorption Trap) và Phá vỡ Chủ động (Initiative Breakout) qua đường cong CVD"
      description="Cùng một nhịp đẩy giá qua VAH (P2 → P4): ở Kịch bản A (Hấp thụ), CVD vẫn vọt lên 121 nhưng biên độ giá bị nén chặt từ 107 lên 108 trước khi đảo chiều về VPOC (100). Ở Kịch bản B (Breakout thật), giá giữ vững trên VAH kèm CVD bùng nổ liên tục qua các pha."
      badge="ĐỘNG HỌC DELTA & CVD"
      footer={
        <>
          <span>
            • Tín hiệu Absorption:{" "}
            <strong className="text-destructive">Delta / Effort tăng vọt nhưng Price Result bị chặn đứng</strong>
          </span>
          <span>
            • Tín hiệu Breakout thật:{" "}
            <strong className="text-emerald-600 dark:text-emerald-400">CVD đồng pha với giá đóng cửa giữ ngoài VAH</strong>
          </span>
        </>
      }
    >
      <AreaChart
        data={DELTA_DIVERGENCE_DATA}
        xDataKey="phase"
        yDomain={[90, 152]}
        height={295}
        label="So sánh chỉ số giá và hai kịch bản Cumulative Volume Delta tại vùng Value Area High"
      >
        <AreaChart.Grid />
        <AreaChart.Area dataKey="priceIndex" color="info" />
        <AreaChart.Area dataKey="cvdAbsorption" color="destructive" />
        <AreaChart.Area dataKey="cvdInitiative" color="success" />
        <AreaChart.ReferenceLine
          y={104}
          color="warning"
          dashArray="4 4"
          label="Biên VAH (104)"
        />
        <AreaChart.XAxis />
        <AreaChart.YAxis format={(v) => `${v.toFixed(0)}`} />
        <AreaChart.Tooltip
          labels={SERIES_LABELS}
          formatX={(d) => `${d.phase} · ${d.note}`}
          formatValue={(v) => `${Number(v).toFixed(0)} điểm chuẩn hóa`}
        />
        <AreaChart.Legend labels={SERIES_LABELS} />
      </AreaChart>
    </BlogChartFrame>
  );
}
