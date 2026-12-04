"use client";

import { ShieldCheckIcon } from "lucide-react";
import { AreaChart, type AreaChartDatum } from "@/components/panelui/area-chart";
import { BlogChartFrame } from "../blog-chart-frame";

const DRAWDOWN_MECHANICS_DATA: AreaChartDatum[] = [
  {
    stage: "Mở TK ($100K)",
    oneDynamic6: 94000,
    proStatic8: 92000,
    classicStatic4: 96000,
    note: "Khởi tạo $100K: E8 One (-6% = $94K), E8 Pro (-8% = $92K), E8 Classic (-4% = $96K)",
  },
  {
    stage: "Lãi +$2K ($102K)",
    oneDynamic6: 96000,
    proStatic8: 92000,
    classicStatic4: 96000,
    note: "Đóng lệnh +$2K: E8 One kéo sàn lên $96K theo closed balance; E8 Pro & Classic giữ nguyên",
  },
  {
    stage: "Lỗ -$3K ($99K)",
    oneDynamic6: 96000,
    proStatic8: 92000,
    classicStatic4: 96000,
    note: "Sụt giảm -$3K về $99K: cả 3 sàn giữ nguyên mốc cũ (E8 One giữ $96K)",
  },
  {
    stage: "Lãi +$7K ($106K)",
    oneDynamic6: 100000,
    proStatic8: 92000,
    classicStatic4: 96000,
    note: "Đạt $106K: E8 One chạm đủ 6% lãi đóng và khóa vĩnh viễn sàn tại vốn gốc $100.000",
  },
  {
    stage: "Payout 1 ($103K)",
    oneDynamic6: 100000,
    proStatic8: 100000,
    classicStatic4: 96000,
    note: "Rút $3K còn $103K: E8 Pro nhảy từ $92K lên khóa cứng tại $100K; Classic vẫn cố định $96K",
  },
  {
    stage: "Rút tiếp ($101K)",
    oneDynamic6: 100000,
    proStatic8: 100000,
    classicStatic4: 96000,
    note: "Còn $101K: E8 One/Pro chỉ còn đệm $1.000, trong khi E8 Classic vẫn còn đệm $5.000",
  },
];

const SERIES_LABELS: Record<string, string> = {
  oneDynamic6: "E8 One · Dynamic 6% (bám closed balance, khóa tại $100K)",
  proStatic8: "E8 Pro · Static 8% (đứng yên $92K, nhảy lên $100K sau Payout 1)",
  classicStatic4: "E8 Classic v.2 · Static 4% (cố định $96K vĩnh viễn)",
};

export function E8MarketsDrawdownMechanicsChart() {
  return (
    <BlogChartFrame
      tone="info"
      icon={ShieldCheckIcon}
      title="Mô phỏng dịch chuyển Loss Level trên $100.000: E8 One vs. E8 Pro vs. E8 Classic (v.2)"
      description="Số liệu kiểm chứng từ các trang Dynamic Drawdown và Static Drawdown của help.e8markets.com/en/: E8 One kéo theo lãi đóng rồi khóa ở $100K; E8 Pro chỉ nhảy lên $100K sau lệnh rút đầu tiên; E8 Classic v.2 cố định vĩnh viễn."
      badge="LOSS LEVEL · $100K SIMFI"
      footer={
        <>
          <span>
            • E8 One (Dynamic 6%): <strong className="text-blue-600 dark:text-blue-400">Khóa cứng ở $100K khi đạt +6%</strong>
          </span>
          <span>
            • E8 Pro (Static 8%): <strong className="text-amber-600 dark:text-amber-400">Nhảy từ $92K lên $100K tại Payout 1</strong>
          </span>
          <span>
            • E8 Classic v.2 (Static 4%): <strong className="text-emerald-600 dark:text-emerald-400">Không bao giờ dịch chuyển ($96K)</strong>
          </span>
        </>
      }
    >
      <AreaChart
        data={DRAWDOWN_MECHANICS_DATA}
        xDataKey="stage"
        yDomain={[90000, 102000]}
        height={295}
        label="So sánh đường Loss Level qua 6 giai đoạn giữa E8 One, E8 Pro và E8 Classic v.2 trên cỡ $100.000"
      >
        <AreaChart.Grid />
        <AreaChart.Area dataKey="oneDynamic6" color="info" />
        <AreaChart.Area dataKey="proStatic8" color="warning" />
        <AreaChart.Area dataKey="classicStatic4" color="success" />
        <AreaChart.ReferenceLine
          y={100000}
          color="destructive"
          dashArray="5 5"
          label="Mốc vốn gốc $100.000 (ngưỡng khóa sau lãi / sau payout đầu)"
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
