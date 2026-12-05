"use client";

import { LayersIcon } from "lucide-react";
import { AreaChart, type AreaChartDatum } from "@/components/panelui/area-chart";
import { BlogChartFrame } from "../blog-chart-frame";

const ORDER_BOOK_PROFILE_DATA: AreaChartDatum[] = [
  {
    offsetAtr: "-1,0 ATR",
    restingLimits: 18,
    stopCluster: 6,
    displacementPressure: 12,
    note: "Vùng Discount dưới kháng cự — thanh khoản thưa, giá trượt nhanh qua khoảng trống FVG",
  },
  {
    offsetAtr: "-0,5 ATR",
    restingLimits: 36,
    stopCluster: 10,
    displacementPressure: 20,
    note: "Đệm Mean Threshold / CE 50% trước vùng kháng cự — dòng lệnh cân bằng dần",
  },
  {
    offsetAtr: "-0,2 ATR",
    restingLimits: 68,
    stopCluster: 14,
    displacementPressure: 28,
    note: "Mép dưới dải Kháng cự (S/R Front-run): Limit Sell bắt đầu dồn mật độ cao",
  },
  {
    offsetAtr: "0,0 S/R",
    restingLimits: 95,
    stopCluster: 26,
    displacementPressure: 34,
    note: "Tâm vùng Kháng cự / Số tròn (.00 / .50): Đỉnh mật độ Limit Orders (Kavajecz & Odders-White, 2004)",
  },
  {
    offsetAtr: "+0,25 ATR",
    restingLimits: 38,
    stopCluster: 88,
    displacementPressure: 62,
    note: "Vùng Stop-Loss dày đặc nhất ngay sau S/R (Osler, 2003): Nhiên liệu cho Liquidity Sweep",
  },
  {
    offsetAtr: "+0,5 ATR",
    restingLimits: 22,
    stopCluster: 74,
    displacementPressure: 84,
    note: "Ranh giới phân tách: Nếu hấp thụ hết Buy-Stop rồi sập lại = Sweep; nếu duy trì áp lực = Breakout",
  },
  {
    offsetAtr: "+1,0 ATR",
    restingLimits: 15,
    stopCluster: 19,
    displacementPressure: 42,
    note: "Vùng xác nhận mở rộng sau khi phá vỡ cấu trúc hoặc rút chân hoàn tất",
  },
];

const SERIES_LABELS: Record<string, string> = {
  restingLimits: "Mật độ Limit Orders (Vùng S/R hấp thụ)",
  stopCluster: "Cụm Stop-Loss & Buy-Stop (Nhiên liệu Sweep SMC)",
  displacementPressure: "Áp lực khớp lệnh chủ động (Price Action Displacement)",
};

export function OrderBookSrSmcMechanicsChart() {
  return (
    <BlogChartFrame
      tone="info"
      icon={LayersIcon}
      title="Mô hình vi mô sổ lệnh quanh một vùng Kháng cự (0,0 ATR): Vì sao S/R, PA và SMC nhìn cùng một bức tranh?"
      description="Biểu đồ mô hình hóa tổng hợp cơ chế theo Osler (2003) và Kavajecz–Odders-White (2004): Limit Orders tập trung tại tâm S/R (0,0 ATR), trong khi cụm Stop-Loss của phe bán sớm và Buy-Stop của phe đánh Breakout lại dồn ngay phía trên (+0,25 đến +0,50 ATR) tạo vùng quét thanh khoản."
      badge="MÔ HÌNH VI MÔ · SỔ LỆNH"
      footer={
        <>
          <span>
            • Tâm S/R (0,0 ATR):{" "}
            <strong className="text-foreground">Đỉnh Limit Orders hấp thụ (S/R cổ điển)</strong>
          </span>
          <span>
            • +0,25 ATR sau S/R:{" "}
            <strong className="text-destructive">Đỉnh cụm Stop-Loss / Buy-Stop (Liquidity Pool)</strong>
          </span>
          <span>
            • Hậu Sweep (+0,5 ATR):{" "}
            <strong className="text-emerald-600 dark:text-emerald-400">Hấp thụ ngược = Reclaim; giữ thân nến = Breakout</strong>
          </span>
        </>
      }
    >
      <AreaChart
        data={ORDER_BOOK_PROFILE_DATA}
        xDataKey="offsetAtr"
        yDomain={[0, 105]}
        height={290}
        label="Mô hình phân bố mật độ sổ lệnh quanh vùng kháng cự theo đơn vị ATR"
      >
        <AreaChart.Grid />
        <AreaChart.Area dataKey="restingLimits" color="info" />
        <AreaChart.Area dataKey="stopCluster" color="destructive" />
        <AreaChart.Area dataKey="displacementPressure" color="success" />
        <AreaChart.XAxis />
        <AreaChart.YAxis format={(v) => `${v.toFixed(0)} đv`} />
        <AreaChart.Tooltip
          labels={SERIES_LABELS}
          formatX={(d) => `${d.offsetAtr} · ${d.note}`}
          formatValue={(v) => `${Number(v).toFixed(0)} đơn vị mật độ`}
        />
        <AreaChart.Legend labels={SERIES_LABELS} />
      </AreaChart>
    </BlogChartFrame>
  );
}
