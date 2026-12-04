"use client";

import { ShieldCheckIcon } from "lucide-react";
import { BarChart, type BarChartDatum } from "@/components/panelui/bar-chart";
import { BlogChartFrame } from "../blog-chart-frame";

const FIRM_TIER_DATA: BarChartDatum[] = [
  {
    firm: "The5ers",
    rulesClean: 90,
    budgetFit: 92,
    payoutTrust: 96,
    note: "Tier 1 CFD: Static 10%, không consistency, $35–$39 cho 5K, Trustpilot 4,8/5",
  },
  {
    firm: "FTMO",
    rulesClean: 92,
    budgetFit: 78,
    payoutTrust: 98,
    note: "Tier 1 CFD: Chuẩn mực 11 năm, phí rút $0, min $20, 2-Step $10K $89 (sale $62)",
  },
  {
    firm: "Maven",
    rulesClean: 76,
    budgetFit: 96,
    payoutTrust: 82,
    note: "Tier 1 CFD Giá mềm: 2-Step $5K $22 / $10K $44, Static 8%; lưu ý tin ±2p & hold 60s",
  },
  {
    firm: "Breakout",
    rulesClean: 88,
    budgetFit: 84,
    payoutTrust: 92,
    note: "Tier 1 Crypto: Hậu thuẫn Kraken, 0 min days, 0 consistency, USDC 24/7 (chọn Classic $45)",
  },
  {
    firm: "Propr",
    rulesClean: 86,
    budgetFit: 76,
    payoutTrust: 94,
    note: "Tier 1 Crypto: Hyperliquid + SwissBorg, $4,58M payout on-chain (2h58m), chú ý profit sweep",
  },
  {
    firm: "HyroTrader",
    rulesClean: 74,
    budgetFit: 88,
    payoutTrust: 84,
    note: "Tier 1 Crypto: API Bybit thật, Core từ $9, One-Step DD 8%; bắt buộc SL & cap 40% eval",
  },
  {
    firm: "Hola Prime",
    rulesClean: 72,
    budgetFit: 76,
    payoutTrust: 82,
    note: "Tier 2 CFD: Duyệt rút 1 giờ, Trustpilot 4,5/5; split phụ thuộc chu kỳ rút & consistency",
  },
  {
    firm: "E8 / IQ Cap",
    rulesClean: 58,
    budgetFit: 74,
    payoutTrust: 68,
    note: "Tier 2 CFD: Luật phụ dày (Best Day 40%/30%, buffer 50/50, MPL 0,5%); E8 đang ẩn Trustpilot",
  },
  {
    firm: "Nhóm Tier 3",
    rulesClean: 34,
    budgetFit: 48,
    payoutTrust: 32,
    note: "Tránh khi vốn mỏng: MFF (mới relaunch 23/11), UZO (2026), NLF (cap $100), FT, Equity Edge, Vest",
  },
];

const SERIES_LABELS: Record<string, string> = {
  rulesClean: "Độ sạch luật & Đệm DD (/100)",
  budgetFit: "Độ vừa túi tiền (/100)",
  payoutTrust: "Uy tín & Minh bạch Payout (/100)",
};

export function PropBudgetFirmTierChart() {
  return (
    <BlogChartFrame
      tone="primary"
      icon={ShieldCheckIcon}
      title="Thang điểm đối chiếu 3 trụ cột cho người đánh 'rau dưa' (trích từ 17 quỹ trong danh sách)"
      description="Điểm tổng hợp định lượng từ dữ liệu FAQ chính thức, hồ sơ Trustpilot / on-chain dashboard và độ dày của các điều khoản hạn chế payout tính đến 04/12/2026. Quỹ 'rẻ' nhưng điểm Uy tín hoặc Độ sạch luật dưới 50 đều nằm trong danh sách loại trừ."
      badge="PHÂN TẦNG 17 QUỸ · 3 TRỤ CỘT"
      footer={
        <>
          <span>
            • Bộ ba CFD nòng cốt:{" "}
            <strong className="text-emerald-600 dark:text-emerald-400">
              The5ers · FTMO · Maven Trading
            </strong>
          </span>
          <span>
            • Bộ ba Crypto 24/7:{" "}
            <strong className="text-blue-600 dark:text-blue-400">
              Breakout (Kraken) · Propr (Hyperliquid) · HyroTrader (Bybit)
            </strong>
          </span>
          <span>
            • Ngưỡng loại trừ Tier 3:{" "}
            <strong className="text-rose-600 dark:text-rose-400">
              MFF · UZO · Next Level · Funding Traders · Equity Edge · Vest
            </strong>
          </span>
        </>
      }
    >
      <BarChart
        data={FIRM_TIER_DATA}
        xDataKey="firm"
        yDomain={[0, 105]}
        height={305}
        cornerRadius={4}
        label="Điểm đánh giá 3 trụ cột cho nhóm quỹ Tier 1, Tier 2 và Tier 3 từ danh sách 17 prop firm"
      >
        <BarChart.Grid />
        <BarChart.Bar dataKey="rulesClean" color="info" />
        <BarChart.Bar dataKey="budgetFit" color="warning" />
        <BarChart.Bar dataKey="payoutTrust" color="success" />
        <BarChart.XAxis />
        <BarChart.YAxis format={(v) => `${v}`} />
        <BarChart.Tooltip
          labels={SERIES_LABELS}
          formatX={(d) => `${d.firm} · ${d.note}`}
          formatValue={(v) => `${v} / 100 điểm`}
        />
        <BarChart.Legend labels={SERIES_LABELS} />
      </BarChart>
    </BlogChartFrame>
  );
}
