"use client";

import { CoinsIcon } from "lucide-react";
import { BarChart, type BarChartDatum } from "@/components/panelui/bar-chart";
import { BlogChartFrame } from "../blog-chart-frame";

const GOLD_COST_DATA: BarChartDatum[] = [
  {
    trades: "10 lệnh",
    mgcTradersyard: 20,
    cfdNormalSpread: 32,
    cfdVolatileSpread: 62,
    note: "1 MGC = 0,10 lot XAUUSD (10 oz) · Mô phỏng ma sát vào/ra",
  },
  {
    trades: "25 lệnh",
    mgcTradersyard: 50,
    cfdNormalSpread: 80,
    cfdVolatileSpread: 155,
    note: "Chênh lệch tích lũy đạt $30–$105 sau 25 vòng giao dịch",
  },
  {
    trades: "50 lệnh",
    mgcTradersyard: 100,
    cfdNormalSpread: 160,
    cfdVolatileSpread: 310,
    note: "Chi phí CFD lúc giãn spread tương đương 41% Max DD của TY $25K",
  },
  {
    trades: "100 lệnh",
    mgcTradersyard: 200,
    cfdNormalSpread: 320,
    cfdVolatileSpread: 620,
    note: "Lợi thế sổ lệnh CME 1-tick ($0,10) và $0 Swap khi đánh ngắn",
  },
];

const SERIES_LABELS: Record<string, string> = {
  mgcTradersyard: "1 MGC TradersYard ($1,00 RT + 1 tick = $2,00/lệnh)",
  cfdNormalSpread: "0,10 lot CFD chuẩn (~$2,50 spread + $0,70 comm = $3,20)",
  cfdVolatileSpread: "0,10 lot CFD giãn phiên Mỹ (~$5,50 spread + $0,70 = $6,20)",
};

export function FuturesGoldCostComparisonChart() {
  return (
    <BlogChartFrame
      tone="info"
      icon={CoinsIcon}
      title="Chi phí ma sát khứ hồi tích lũy: 1 MGC CME vs. 0,10 lot XAUUSD CFD (Minh họa)"
      description="Số liệu minh họa dựa trên phí công bố $1,00 RT của Micro TradersYard + 1 tick ($0,10/oz = $1,00) trên sổ lệnh CME so với spread OTC thông thường và lúc mở phiên Mỹ."
      badge="CHI PHÍ MA SÁT · 0,10 LOT VS 1 MGC"
      footer={
        <>
          <span>
            • 1 MGC ($1,00 RT + 1 tick):{" "}
            <strong className="text-emerald-600 dark:text-emerald-400">$200 / 100 lệnh ($0 Swap)</strong>
          </span>
          <span>
            • 0,10 lot CFD chuẩn:{" "}
            <strong className="text-amber-600 dark:text-amber-400">$320 / 100 lệnh (+Swap nếu qua đêm)</strong>
          </span>
          <span>
            • 0,10 lot CFD giãn phiên:{" "}
            <strong className="text-destructive">$620 / 100 lệnh</strong>
          </span>
        </>
      }
    >
      <BarChart
        data={GOLD_COST_DATA}
        xDataKey="trades"
        yDomain={[0, 680]}
        height={280}
        cornerRadius={4}
        label="So sánh chi phí ma sát khứ hồi tích lũy cho khối lượng tương đương 10 troy ounce Vàng"
      >
        <BarChart.Grid />
        <BarChart.Bar dataKey="mgcTradersyard" color="success" />
        <BarChart.Bar dataKey="cfdNormalSpread" color="warning" />
        <BarChart.Bar dataKey="cfdVolatileSpread" color="destructive" />
        <BarChart.XAxis />
        <BarChart.YAxis format={(v) => `$${v.toLocaleString("en-US")}`} />
        <BarChart.Tooltip
          labels={SERIES_LABELS}
          formatX={(d) => `${d.trades} · ${d.note}`}
          formatValue={(v) => `$${v.toLocaleString("en-US")}`}
        />
        <BarChart.Legend labels={SERIES_LABELS} />
      </BarChart>
    </BlogChartFrame>
  );
}
