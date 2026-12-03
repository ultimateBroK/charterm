"use client";

import { CoinsIcon } from "lucide-react";
import { BarChart, type BarChartDatum } from "@/components/panelui/bar-chart";
import { BlogChartFrame } from "../blog-chart-frame";

const PAYOUT_25K_DATA: BarChartDatum[] = [
  {
    cycle: "Chu kỳ 1 (+$1.500)",
    gftGoat: 1200,
    tyStandard: 705,
    tyPremium: 705,
    note: "GFT ngày 14 (cap $1.500 × 80%) · TY ngày 10 (rút 50% = $750 -> $705 net)",
  },
  {
    cycle: "Lũy kế Chu kỳ 2",
    gftGoat: 2400,
    tyStandard: 1635,
    tyPremium: 1747.5,
    note: "GFT ngày 28 (+$1.200) · TY Std chạm cap $1.000 ($930) · TY Prm rút $1.125 ($1.042,5)",
  },
  {
    cycle: "Lũy kế Chu kỳ 3",
    gftGoat: 3600,
    tyStandard: 2565,
    tyPremium: 2961,
    note: "GFT ngày 42 (từ lần 3 bỏ trần 6%) · TY ngày 30 (chạm 3 lần rút -> xét Move to Live!)",
  },
];

const SERIES_LABELS: Record<string, string> = {
  gftGoat: "GFT 2-Step GOAT (80% split · 14N)",
  tyStandard: "TradersYard Standard (100/90% · 10N)",
  tyPremium: "TradersYard Premium (100/90% · 10N)",
};

export function GftTradersyard25kPayoutChart() {
  return (
    <BlogChartFrame
      tone="success"
      icon={CoinsIcon}
      title="Thực nhận tích lũy qua 3 chu kỳ rút thưởng trên TK $25.000 (Lãi đều +$1.500/chu kỳ)"
      description="GFT trả theo chu kỳ 14 ngày không bị cổng giữ 50% Carry-Forward (từ lần 3 bỏ trần 6%); TradersYard trả mỗi 10 ngày và xét Move to Live sau lần rút thứ 3."
      badge="DÒNG TIỀN PAYOUT · 3 CHU KỲ"
      footer={
        <>
          <span>
            • GFT 3 chu kỳ (42 ngày): <strong className="text-foreground">$3.600 net</strong>
          </span>
          <span>
            • TY Standard (30 ngày): <strong className="text-emerald-600 dark:text-emerald-400">$2.565 net + xét Live</strong>
          </span>
          <span>
            • TY Premium (30 ngày): <strong className="text-amber-600 dark:text-amber-400">$2.961 net + xét Live</strong>
          </span>
        </>
      }
    >
      <BarChart
        data={PAYOUT_25K_DATA}
        xDataKey="cycle"
        yDomain={[0, 4000]}
        height={275}
        cornerRadius={4}
        label="Đối chiếu tổng tiền thực nhận tích lũy qua 3 chu kỳ rút thưởng trên tài khoản $25K"
      >
        <BarChart.Grid />
        <BarChart.Bar dataKey="gftGoat" color="warning" />
        <BarChart.Bar dataKey="tyStandard" color="success" />
        <BarChart.Bar dataKey="tyPremium" color="info" />
        <BarChart.XAxis />
        <BarChart.YAxis format={(v) => `$${v.toLocaleString("en-US")}`} />
        <BarChart.Tooltip
          labels={SERIES_LABELS}
          formatX={(d) => `${d.cycle} — ${d.note}`}
          formatValue={(v) => `$${v.toLocaleString("en-US")}`}
        />
        <BarChart.Legend labels={SERIES_LABELS} />
      </BarChart>
    </BlogChartFrame>
  );
}
