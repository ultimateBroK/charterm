"use client";

import { ShieldCheckIcon } from "lucide-react";
import { AreaChart, type AreaChartDatum } from "@/components/panelui/area-chart";
import { BlogChartFrame } from "../blog-chart-frame";

const EQUITY_EDGE_DRAWDOWN_DATA: AreaChartDatum[] = [
  {
    stage: "N0 ($100K)",
    equity: 100000,
    static10: 90000,
    trailing6: 94000,
    instant5: 95000,
    note: "Khởi tạo $100K: 2-Step Static ($90K), 1-Step Trailing 6% ($94K), Instant Trailing 5% ($95K)",
  },
  {
    stage: "N2 (+$5K)",
    equity: 105000,
    static10: 90000,
    trailing6: 98700,
    instant5: 99750,
    note: "Equity chạm $105K: sàn 1-Step leo lên $98.700; sàn Instant leo lên $99.750; Static giữ $90K",
  },
  {
    stage: "N3 ($103,5K)",
    equity: 103500,
    static10: 90000,
    trailing6: 98700,
    instant5: 99750,
    note: "Hồi về $103,5K: sàn Trailing KHÔNG lùi xuống mà khóa ở đỉnh $105K đã lập trước đó",
  },
  {
    stage: "N5 (+$9K)",
    equity: 109000,
    static10: 90000,
    trailing6: 102460,
    instant5: 103550,
    note: "Lãi thả nổi đỉnh $109K chưa chốt: sàn 1-Step vọt lên $102.460; Instant vọt lên $103.550",
  },
  {
    stage: "N8 ($103,2K)",
    equity: 103200,
    static10: 90000,
    trailing6: 102460,
    instant5: 103550,
    note: "Giá quay đầu về $103,2K: CHÁY tài khoản Instant ($103,2K < $103,55K) dù vẫn đang lãi +$3.200",
  },
  {
    stage: "N9 ($102K)",
    equity: 102000,
    static10: 90000,
    trailing6: 102460,
    instant5: 103550,
    note: "Về $102K: CHÁY tiếp 1-Step ($102K < $102,46K) dù đang lãi +$2.000; 2-Step Static vẫn dư đệm $12K",
  },
];

const SERIES_LABELS: Record<string, string> = {
  equity: "Đường Equity tài khoản ($100K gốc)",
  instant5: "Instant · Trailing 5% (theo đỉnh Equity/Balance)",
  trailing6: "1-Step Legacy/Flagship · Trailing 6%",
  static10: "2-Step Legacy/Flagship · Static 10% (cố định $90K)",
};

export function EquityEdgeDrawdownMechanicsChart() {
  return (
    <BlogChartFrame
      tone="info"
      icon={ShieldCheckIcon}
      title="Mô phỏng đường sàn Drawdown trên $100.000: 2-Step Static vs. 1-Step Trailing 6% vs. Instant 5%"
      description="Dựng lại đúng ví dụ chính thức tại equityedge.io/trading-rules: khi Equity thả nổi chạm đỉnh $109.000 rồi quay đầu về $102.000, cả Instant (sàn $103.550) lẫn 1-Step (sàn $102.460) đều bị Hard Breach dù tài khoản vẫn dương tiền."
      badge="EQUITY HIGH-WATER MARK · $100K"
      footer={
        <>
          <span>
            • Instant (Trailing 5%): <strong className="text-rose-600 dark:text-rose-400">Cháy ở $103.550 (khi đang lãi +$3.200)</strong>
          </span>
          <span>
            • 1-Step (Trailing 6%): <strong className="text-amber-600 dark:text-amber-400">Cháy ở $102.460 (khi đang lãi +$2.000)</strong>
          </span>
          <span>
            • 2-Step (Static 10%): <strong className="text-emerald-600 dark:text-emerald-400">Cố định $90.000 — còn dư đệm $12.000</strong>
          </span>
        </>
      }
    >
      <AreaChart
        data={EQUITY_EDGE_DRAWDOWN_DATA}
        xDataKey="stage"
        yDomain={[88000, 111000]}
        height={300}
        label="So sánh đường Equity và 3 ngưỡng sàn Drawdown trên tài khoản $100.000 tại Equity Edge"
      >
        <AreaChart.Grid />
        <AreaChart.Area dataKey="equity" color="info" />
        <AreaChart.Area dataKey="instant5" color="destructive" />
        <AreaChart.Area dataKey="trailing6" color="warning" />
        <AreaChart.Area dataKey="static10" color="success" />
        <AreaChart.ReferenceLine
          y={100000}
          color="muted"
          dashArray="4 4"
          label="Mốc vốn gốc $100.000"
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
