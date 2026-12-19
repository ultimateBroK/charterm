"use client";

import { ShieldAlertIcon } from "lucide-react";
import { AreaChart, type AreaChartDatum } from "@/components/panelui/area-chart";
import { BlogChartFrame } from "../blog-chart-frame";

const DRAWDOWN_FLOOR_DATA: AreaChartDatum[] = [
  {
    step: "Mở TK ($100K)",
    static10: 90000,
    e8Locked6: 94000,
    ftmoInstant10: 90000,
    blitzTrailing5: 95000,
    note: "Khởi tạo $100.000: 4 sàn xuất phát ở $90K, $94K và $95K",
  },
  {
    step: "N1 (Đỉnh $104K)",
    static10: 90000,
    e8Locked6: 97000,
    ftmoInstant10: 93000,
    blitzTrailing5: 99000,
    note: "Lãi nổi chạm $104K rồi đóng $103K: Blitz vọt lên $99K; E8/FTMO chỉ tính lệnh đóng",
  },
  {
    step: "N2 (Đỉnh $106,5K)",
    static10: 90000,
    e8Locked6: 99000,
    ftmoInstant10: 95000,
    blitzTrailing5: 101500,
    note: "Lãi nổi chạm $106,5K rồi đóng $105K: sàn Blitz leo lên $101.500",
  },
  {
    step: "N3 (Hồi $101,5K)",
    static10: 90000,
    e8Locked6: 99000,
    ftmoInstant10: 95000,
    blitzTrailing5: 101500,
    note: "Tài khoản lùi về $101,5K: Blitz chạm ngưỡng cháy đúng lúc vẫn đang lãi +$1,5K",
  },
  {
    step: "N4 (Đóng $108K)",
    static10: 90000,
    e8Locked6: 100000,
    ftmoInstant10: 98000,
    blitzTrailing5: 103000,
    note: "E8 One khóa cứng vĩnh viễn tại vốn gốc $100.000; FTMO Instant tiếp tục bò lên $98K",
  },
  {
    step: "N5 (Đóng $111K)",
    static10: 90000,
    e8Locked6: 100000,
    ftmoInstant10: 101000,
    blitzTrailing5: 106000,
    note: "Đóng $111K: FTMO Instant lên $101K (vượt vốn gốc, không có khóa sàn)",
  },
  {
    step: "N6 (Rút $9K -> $102K)",
    static10: 90000,
    e8Locked6: 100000,
    ftmoInstant10: 101000,
    blitzTrailing5: 106000,
    note: "Rút $9K còn $102K: Static còn đệm $12K, E8 còn $2K, FTMO Instant chỉ còn đúng $1K",
  },
];

const SERIES_LABELS: Record<string, string> = {
  static10: "Static 10% (FTMO 2-Step · GFT 2-Step · The5ers HS)",
  e8Locked6: "Dynamic 6% khóa vốn gốc (E8 One · E8 Signature)",
  ftmoInstant10: "Trailing Balance không reset (FTMO Instant 10%)",
  blitzTrailing5: "Intraday Equity Trailing 5% (GFT Blitz · HERO)",
};

export function PropFourWayDrawdownFloorChart() {
  return (
    <BlogChartFrame
      tone="warning"
      icon={ShieldAlertIcon}
      title="Mô phỏng 4 kiểu sàn tổng (Max Loss) trên tài khoản $100.000 qua 7 nhịp biến động"
      description="Cùng một quỹ đạo giao dịch từ $100K lên $111K rồi rút $9K, sàn Static đứng yên ở $90K trong khi Intraday Equity Trailing bóp chết lệnh hồi và FTMO Instant bóp nghẹt đệm rút tiền."
      badge="4 KIỂU SÀN TỔNG · $100K"
      footer={
        <>
          <span>
            • Static 10%: <strong className="text-emerald-600 dark:text-emerald-400">Đứng yên $90.000</strong>
          </span>
          <span>
            • E8 Dynamic 6%: <strong className="text-blue-600 dark:text-blue-400">Khóa tại vốn gốc $100.000 (đường nét đứt)</strong>
          </span>
          <span>
            • FTMO Instant 10%: <strong className="text-amber-600 dark:text-amber-400">Không reset khi rút (đệm $1K)</strong>
          </span>
          <span>
            • Intraday Trailing 5%: <strong className="text-destructive">Kéo theo đỉnh nổi $106,5K</strong>
          </span>
        </>
      }
    >
      <AreaChart
        data={DRAWDOWN_FLOOR_DATA}
        xDataKey="step"
        yDomain={[88000, 108000]}
        height={300}
        label="Diễn biến 4 kiểu sàn tổng trên tài khoản $100.000 qua 7 mốc"
      >
        <AreaChart.Grid />
        <AreaChart.Area dataKey="blitzTrailing5" color="destructive" />
        <AreaChart.Area dataKey="ftmoInstant10" color="warning" />
        <AreaChart.Area dataKey="e8Locked6" color="info" />
        <AreaChart.Area dataKey="static10" color="success" />
        <AreaChart.ReferenceLine
          y={100000}
          color="info"
          dashArray="5 5"
        />
        <AreaChart.XAxis ticks={7} format={(_, index) => index === 0 ? "Mở" : `N${index}`} />
        <AreaChart.YAxis format={(v) => `$${v.toLocaleString("en-US")}`} />
        <AreaChart.Tooltip
          labels={SERIES_LABELS}
          formatX={(d) => `${d.step} · ${d.note}`}
          formatValue={(v) => `$${v.toLocaleString("en-US")}`}
        />
        <AreaChart.Legend labels={SERIES_LABELS} />
      </AreaChart>
    </BlogChartFrame>
  );
}
