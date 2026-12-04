"use client";

import { useState } from "react";
import {
  AlertTriangleIcon,
  AwardIcon,
  BookOpenIcon,
  CalculatorIcon,
  CheckCircle2Icon,
  ClockIcon,
  CoinsIcon,
  FilterIcon,
  LayersIcon,
  ScaleIcon,
  ShieldAlertIcon,
  ShieldCheckIcon,
  TrendingUpIcon,
  WalletIcon,
} from "lucide-react";
import {
  ArticleCallout,
  ArticleCard,
  ArticleEpigraph,
  ArticleImage,
  ArticleParagraph,
  ArticlePillarCard,
  ArticleQuote,
  ArticleSection,
  ArticleSubheading,
  BlogArticleShell,
  type BlogSectionItem,
} from "../blog-article-shell";
import { PropBudgetDrawdownCostChart } from "../diagrams/charts/prop-budget-drawdown-cost-chart";
import { PropBudgetPayoutExpectancyChart } from "../diagrams/charts/prop-budget-payout-expectancy-chart";
import { PropBudgetFirmTierChart } from "../diagrams/charts/prop-budget-firm-tier-chart";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { Table } from "@/components/panelui/table";

const SECTIONS: BlogSectionItem[] = [
  {
    id: "dinh-nghia-rau-dua-va-bay-gia-re",
    label: "Tư duy kiếm 'rau dưa' & Bẫy giá rẻ: Công thức Chi phí / $100 Drawdown thực",
    icon: ScaleIcon,
    cat: "Tư duy & Toán học",
  },
  {
    id: "ban-do-phan-tang-17-quy",
    label: "Tổng kiểm toán FAQ 17 quỹ (12 CFD + 5 Crypto): Chia 3 tầng Ưu tiên / Có điều kiện / Tránh",
    icon: LayersIcon,
    cat: "Toàn cảnh 17 Quỹ",
  },
  {
    id: "nhom-cfd-nen-chon",
    label: "Nhánh CFD/Forex: Top 3 gói vừa túi tiền (The5ers, FTMO, Maven) & 4 quỹ Tier 2",
    icon: ShieldCheckIcon,
    cat: "Quỹ CFD / Forex",
  },
  {
    id: "nhom-crypto-nen-chon",
    label: "Nhánh Crypto 24/7: Top 3 gói nên chọn (Breakout, Propr, HyroTrader) vs. CFT & Vest",
    icon: CoinsIcon,
    cat: "Quỹ Crypto / Perps",
  },
  {
    id: "bo-loc-chon-goi-tuong-tac",
    label: "Bộ lọc Chọn Quỹ & Mô phỏng Dòng tiền 'Rau Dưa' theo Ngân sách (Tương tác)",
    icon: FilterIcon,
    cat: "Công cụ Chọn Gói",
  },
  {
    id: "danh-sach-do-can-tranh",
    label: "6 quỹ Tier 3 cần tránh khi vốn mỏng: Từ bẫy cap $100 tới MFF tái sinh & UZO 2026",
    icon: ShieldAlertIcon,
    cat: "Danh sách Đỏ",
  },
  {
    id: "chien-thuat-giu-tai-khoan-kiem-rau-dua",
    label: "Lộ trình 'lấy mỡ nó rán nó' ($5K -> $10K -> $25K) & 5 nguyên tắc giữ tài khoản",
    icon: TrendingUpIcon,
    cat: "Chiến thuật Vận hành",
  },
  {
    id: "checklist-va-ket-luan",
    label: "Chốt chọn trong 30 giây, Checklist 7 bước đọc FAQ & Nguồn đối chiếu 17 quỹ",
    icon: BookOpenIcon,
    cat: "Tổng kết & Nguồn",
  },
];

/* ------------------------------------------------------------------ */
/* Verified FAQ & Help Center Data (Audited Nov–Dec 2026)             */
/* ------------------------------------------------------------------ */

const KPI_CARDS = [
  {
    value: "17 Quỹ",
    label: "12 quỹ CFD/Forex + 5 quỹ Crypto/Perps được rà soát trực tiếp qua FAQ & Help Center chính thức (12/2026)",
  },
  {
    value: "$35–$89",
    label: "Điểm ngọt ngân sách vừa túi tiền (~900K–2,2 tr VNĐ) cho cỡ $5K–$10K có Static Drawdown 8%–10%",
  },
  {
    value: "$5,50–$8,90",
    label: "Chi phí hiệu dụng trên mỗi $100 Max Static DD ở nhóm dẫn đầu (Maven 2-Step, The5ers HS, FTMO 2-Step)",
  },
  {
    value: "3%–5%",
    label: "Mục tiêu lãi thực tế hàng tháng để kiếm 'rau dưa' bền ($120–$400 net trên $5K–$10K) mà không cháy phí",
  },
  {
    value: "6 Quỹ Tránh",
    label: "Nhóm Tier 3 rủi ro cao hoặc thiếu lịch sử payout: MFF (mới mở lại 23/11), UZO, NLF, FT, Equity Edge, Vest",
  },
];

type TierLevel = "Tier 1" | "Tier 2" | "Tier 3";

interface MasterFirmRow {
  name: string;
  market: "CFD / Forex" | "Crypto / Perps";
  tier: TierLevel;
  entryPrice: string;
  drawdown: string;
  keyTrap: string;
  faqVerdict: string;
}

const MASTER_17_FIRMS: MasterFirmRow[] = [
  {
    name: "The5ers",
    market: "CFD / Forex",
    tier: "Tier 1",
    entryPrice: "High Stakes $2,5K $19–$22 · $5K $35–$39 · $10K $69–$78",
    drawdown: "10% Static · Daily 5% (max Bal/Eq lúc 05:00 VN)",
    keyTrap: "Cần 3 ngày lãi >=0,5%/phase · Cấm tin ±2p · Min rút $150 (phí 3,5%)",
    faqVerdict: "Ứng viên số 1 dưới $40: không consistency, Trustpilot 4,8/5, scaling tốt",
  },
  {
    name: "FTMO",
    market: "CFD / Forex",
    tier: "Tier 1",
    entryPrice: "2-Step $10K $89 (sale ~$62) · $25K $250 (sale ~$199)",
    drawdown: "10% Static · Daily 5% khoản $ cố định (06:00 VN)",
    keyTrap: "4 ngày trade tối thiểu · 1-Step có EOD trailing + 50% consistency",
    faqVerdict: "Chuẩn mực an toàn nhất 11 năm: phí rút $0, min rút $20, luật sạch",
  },
  {
    name: "Maven Trading",
    market: "CFD / Forex",
    tier: "Tier 1",
    entryPrice: "2-Step $2K $19 · $5K $22 · $10K $44 (1-Step $15–$37)",
    drawdown: "2-Step: 8% Static · Daily 4% (07:00 VN) · 1-Step: 5% Trailing",
    keyTrap: "Funded cấm tin ±2p (gồm cả khớp SL/TP) · 50% lệnh giữ >=60 giây",
    faqVerdict: "Rẻ nhất trên mỗi $100 Static DD ($5,50); chọn 2-Step, tránh Instant/Mini",
  },
  {
    name: "Breakout Prop",
    market: "Crypto / Perps",
    tier: "Tier 1",
    entryPrice: "1-Step Classic $5K $45 / $10K $85 · Pro $33 · Turbo $20",
    drawdown: "Static 6% (Classic) / 5% (Pro) / 3% (Turbo) · Daily 3% (07:30 VN)",
    keyTrap: "2-Step đã ngừng bán · Daily 3% đo trên equity mở · Min rút $50 USDC",
    faqVerdict: "Top 1 Crypto dễ thở: hậu thuẫn Kraken, 0 min days, 0 consistency, rút 24/7",
  },
  {
    name: "Propr",
    market: "Crypto / Perps",
    tier: "Tier 1",
    entryPrice: "Classic 1-Step $5K $60 · Classic 2-Step $5K $50 · Turbo $25",
    drawdown: "1-Step: 6% Static · Daily 3% · 2-Step: 8% Trailing khóa vốn gốc",
    keyTrap: "Full Profit Sweep khi rút · Tối đa 6 vị thế mở cùng lúc",
    faqVerdict: "Minh bạch nhất: Hyperliquid + SwissBorg, $4,58M payout on-chain (2h58m)",
  },
  {
    name: "HyroTrader",
    market: "Crypto / Perps",
    tier: "Tier 1",
    entryPrice: "Hyro Core $2,5K $9 · Two-Step $5K $59 · One-Step $5K $69",
    drawdown: "Static 5% (Core) · 8% (One-Step) · 10% (Two-Step)",
    keyTrap: "Bắt buộc SL · Eval giới hạn 40%/ngày · Mỗi lần rút tối đa 5% vốn gốc",
    faqVerdict: "API Bybit/BloFin thật, có dùng thử miễn phí 7 ngày; One-Step đệm rộng 8%",
  },
  {
    name: "Hola Prime",
    market: "CFD / Forex",
    tier: "Tier 2",
    entryPrice: "2-Step $5K ~$53–$59 · $10K ~$89–$109 (chưa giảm giá)",
    drawdown: "2-Step: 10% Static · Daily 5% · 1-Step Prime: 6% Static",
    keyTrap: "Split phụ thuộc chu kỳ rút (14 ngày 80%, 30 ngày 95%); rút có phí ~2,5%",
    faqVerdict: "Duyệt rút 1 giờ (TP 4,5/5); tốt nếu muốn rút nhanh nhưng giá $5K cao hơn 5ers",
  },
  {
    name: "E8 Markets",
    market: "CFD / Forex",
    tier: "Tier 2",
    entryPrice: "E8 Pro $5K $32 / $10K $68 · E8 One $5K $48 / $10K $88",
    drawdown: "One: 6% Dynamic · Pro: 8% Static (khóa sau Payout 1) · Classic: 4% Static",
    keyTrap: "E8 One dính 40% Best Day; E8 Pro dính Cap 2%/ngày + giữ 50% buffer; ẩn TP",
    faqVerdict: "1-Phase rẻ nhưng quá nhiều luật phụ; Trustpilot đang treo cờ xóa fake review",
  },
  {
    name: "IQ Capital CFD",
    market: "CFD / Forex",
    tier: "Tier 2",
    entryPrice: "Core / Flex / Rapid / Instant ($5K–$200K)",
    drawdown: "EoD Trailing Drawdown · Max Position Loss 0,5% (3 Strikes)",
    keyTrap: "Consistency 30% · Rút 50% + 50% lãi mới · Giữ lệnh >=15s · Inactivity 8 ngày",
    faqVerdict: "Chia 90/10 phẳng và trả nhanh (~3h), nhưng luật 0,5%/lệnh rất gắt khi đánh Vàng",
  },
  {
    name: "The Trading Pit",
    market: "CFD / Forex",
    tier: "Tier 2",
    entryPrice: "CFD Prime $5K ~$49 · $10K ~$99",
    drawdown: "Static 6%–8% · Daily EOD 3%–4% (chốt 16:15 CT)",
    keyTrap: "Cấm micro-scalping <10–15s · Soi lot consistency chặt · Min rút $100",
    faqVerdict: "Quỹ lâu năm (2022) nhưng giá $5K–$10K đắt hơn 5ers/Maven và ít linh hoạt",
  },
  {
    name: "Crypto Fund Trader",
    market: "Crypto / Perps",
    tier: "Tier 2",
    entryPrice: "1-Phase $5K ~$40 · 2-Phase $5K ~$58 (MT5 / Bybit)",
    drawdown: "2-Phase: 10% Static, Daily 5% · 1-Phase: 6%/5%/3% Static",
    keyTrap: "Gói Break thu Activation Fee cao ($198+); Ascend chỉ trả học bổng 1 lần rồi đóng",
    faqVerdict: "Hợp người bắt buộc dùng MT5 đánh Crypto; chu kỳ rút chậm hơn Breakout/Propr",
  },
  {
    name: "My Forex Funds",
    market: "CFD / Forex",
    tier: "Tier 3",
    entryPrice: "Evolution 1/2-Step · Accelerated $2K từ $99",
    drawdown: "Evolution 1-Step: 6% Static, Daily 3% · Cơ chế Partner/Intern Strikes",
    keyTrap: "Tái sinh 23/11/2026 dưới chủ mới Dubai · Split khởi điểm 70% · Cấm giữ qua tuần",
    faqVerdict: "Chưa đủ lịch sử payout hậu tái sinh sau vụ CFTC 2023 — không làm chuột bạch",
  },
  {
    name: "UZO",
    market: "CFD / Forex",
    tier: "Tier 3",
    entryPrice: "Instant $5K từ $41 · 1-Step / 2-Step / Flex",
    drawdown: "Trailing 5%–6% (Instant/Standard) · Daily 3%–4% (07:00 VN)",
    keyTrap: "Best Day 20% (Standard) · Phí rút $19,90 + 2,49% · Mới mở giữa 2026",
    faqVerdict: "Pháp nhân EonStrategy (Dubai) tuổi đời quá non; phí rút cố định ăn mòn lãi nhỏ",
  },
  {
    name: "Next Level Funded",
    market: "CFD / Forex",
    tier: "Tier 3",
    entryPrice: "Instant Flex $10K $9,90 · Instant Crown $5K $49",
    drawdown: "4% Trailing · Crown giới hạn lỗ thả nổi tổng chỉ 1% vốn gốc",
    keyTrap: "Flex $9,90 khóa trần rút 1 lần duy nhất $100 (trừ $15 phí = $85) rồi đóng TK",
    faqVerdict: "Điển hình bẫy mồi giá rẻ (Trustpilot ~2,9/5) + giữ lệnh >=2 phút + 15% consistency",
  },
  {
    name: "Funding Traders",
    market: "CFD / Forex",
    tier: "Tier 3",
    entryPrice: "$5K ~$39–$79 · $10K ~$59–$119",
    drawdown: "Static (2-Step Pro) / Trailing (1-Step Pro) · Daily 3%–5%",
    keyTrap: "Chu kỳ rút 21 ngày · Cap 30% lãi tin tức · Nhiều vụ RMG hủy payout & watchlist",
    faqVerdict: "Rủi ro đối tác cao khi rút tiền dù marketing rẻ — nên bỏ qua",
  },
  {
    name: "Equity Edge",
    market: "CFD / Forex",
    tier: "Tier 3",
    entryPrice: "$2,5K / $5K / $10K giá mềm theo mã giảm giá",
    drawdown: "Trailing DD trên 1-Step/Instant · Safety buffer 3%",
    keyTrap: "Consistency 15% rất chặt · Review thủ công 3 ngày · Nhiều tranh chấp rút lớn",
    faqVerdict: "Phụ thuộc influencer marketing; luật 15% biến mục tiêu rau dưa thành gánh nặng",
  },
  {
    name: "Vest Markets",
    market: "Crypto / Perps",
    tier: "Tier 3",
    entryPrice: "Silver $5K $40 (Bespoke $90) · Instant $500 từ $10",
    drawdown: "6% Static · Daily 3% (Instant 4% Static)",
    keyTrap: "Cấm API/bot · Không có bảng payout công khai · Tài liệu mâu thuẫn đòn bẩy 5x–100x",
    faqVerdict: "Thiếu bằng chứng thanh toán độc lập & có 3 sự cố giá trong 2026; thua xa Propr/Breakout",
  },
];

/* ------------------------------------------------------------------ */
/* Interactive Budget Advisor State & Recommendations                 */
/* ------------------------------------------------------------------ */

type BudgetBand = "under40" | "mid45to100" | "scale150to250";
type MarketPref = "cfd" | "crypto";
type StylePref = "safe" | "cheap" | "fast";

interface PackageRecommendation {
  rank: string;
  firm: string;
  planName: string;
  accountSize: number;
  feeUsd: number;
  feeVndApprox: string;
  maxDdPct: number;
  maxDdType: string;
  dailyDdPct: number;
  splitPct: number;
  minPayoutUsd: number;
  resetVn: string;
  whyFit: string;
  watchOut: string;
}

const RECOMMENDATIONS: Record<
  `${BudgetBand}_${MarketPref}_${StylePref}`,
  [PackageRecommendation, PackageRecommendation]
> = {
  under40_cfd_safe: [
    {
      rank: "Ưu tiên 1",
      firm: "The5ers",
      planName: "High Stakes Classic $5K (2-Step 8%/5%)",
      accountSize: 5000,
      feeUsd: 39,
      feeVndApprox: "~1,0 triệu VNĐ",
      maxDdPct: 10,
      maxDdType: "Static ($500)",
      dailyDdPct: 5,
      splitPct: 80,
      minPayoutUsd: 150,
      resetVn: "05:00 sáng VN (mùa đông)",
      whyFit: "Không luật consistency, 10% Static DD ($500) cực dễ thở cho người vốn nhỏ, Trustpilot 4,8/5, hoàn phí khi lên Pro.",
      watchOut: "Phải đạt 3 ngày lãi >=0,5%/phase, cấm đặt/khớp lệnh ±2 phút quanh tin đỏ, min rút $150 (3,5% phí rút).",
    },
    {
      rank: "Ưu tiên 2",
      firm: "The5ers",
      planName: "High Stakes New $5K (2-Step 10%/5%)",
      accountSize: 5000,
      feeUsd: 35,
      feeVndApprox: "~900K VNĐ",
      maxDdPct: 10,
      maxDdType: "Static ($500)",
      dailyDdPct: 5,
      splitPct: 80,
      minPayoutUsd: 150,
      resetVn: "05:00 sáng VN (mùa đông)",
      whyFit: "Tiết kiệm thêm $4 so với Classic, vẫn giữ trọn 10% Static DD ($500) và uy tín payout hàng đầu.",
      watchOut: "Vòng 1 phải kéo tới 10% thay vì 8% — thêm 2% mục tiêu chỉ để tiết kiệm $4, nên Classic $39 vẫn đáng tiền hơn.",
    },
  ],
  under40_cfd_cheap: [
    {
      rank: "Ưu tiên 1",
      firm: "Maven Trading",
      planName: "2-Step Standard $5K (8%/5%)",
      accountSize: 5000,
      feeUsd: 22,
      feeVndApprox: "~565K VNĐ",
      maxDdPct: 8,
      maxDdType: "Static ($400)",
      dailyDdPct: 4,
      splitPct: 80,
      minPayoutUsd: 20,
      resetVn: "07:00 sáng VN (00:00 UTC)",
      whyFit: "Chi phí hiệu dụng rẻ nhất ngành CFD ($5,50/$100 Static DD), không consistency ở 2-Step thường, min rút chỉ $20 mỗi 10 ngày làm việc.",
      watchOut: "Tuyệt đối tránh tin đỏ ±2 phút trên tài khoản funded (kể cả lệnh bị chạm SL/TP tự động) và giữ >=50% lệnh trên 60 giây.",
    },
    {
      rank: "Ưu tiên 2",
      firm: "The5ers",
      planName: "High Stakes New $2,5K (2-Step 10%/5%)",
      accountSize: 2500,
      feeUsd: 19,
      feeVndApprox: "~490K VNĐ",
      maxDdPct: 10,
      maxDdType: "Static ($250)",
      dailyDdPct: 5,
      splitPct: 80,
      minPayoutUsd: 150,
      resetVn: "05:00 sáng VN (mùa đông)",
      whyFit: "Phí siêu mềm dưới 500K VNĐ để tập làm quen quy trình quỹ chuẩn tier 1 trước khi nâng lên $5K–$10K.",
      watchOut: "Min rút $150 tương đương phải kiếm 7,5% lãi gộp trên $2,5K mới đủ rút 1 lần — hợp luyện tay hơn là rút rau dưa đều.",
    },
  ],
  under40_cfd_fast: [
    {
      rank: "Ưu tiên 1",
      firm: "E8 Markets",
      planName: "E8 Pro 1-Phase $5K (8% Target)",
      accountSize: 5000,
      feeUsd: 32,
      feeVndApprox: "~820K VNĐ",
      maxDdPct: 8,
      maxDdType: "Static ($400, khóa sau Payout 1)",
      dailyDdPct: 2.5,
      splitPct: 80,
      minPayoutUsd: 100,
      resetVn: "05:00 sáng VN (mùa đông)",
      whyFit: "Chỉ 1 vòng thi 8% với Static DD 8% ở mức $32, không cần Best Day Rule và cho phép rút hằng ngày sau khi có lãi.",
      watchOut: "Daily DD rất hẹp (2,5% = $125), bị xóa lãi vượt 2%/ngày, chỉ rút 50% (giữ 50% buffer), và Trustpilot E8 đang bị ẩn điểm.",
    },
    {
      rank: "Ưu tiên 2",
      firm: "Maven Trading",
      planName: "1-Step Standard $5K (8% Target)",
      accountSize: 5000,
      feeUsd: 19,
      feeVndApprox: "~490K VNĐ",
      maxDdPct: 5,
      maxDdType: "Trailing ($250)",
      dailyDdPct: 3,
      splitPct: 80,
      minPayoutUsd: 20,
      resetVn: "07:00 sáng VN (00:00 UTC)",
      whyFit: "Vào nhanh 1 vòng giá chỉ $19, min rút $20; hợp trader scalping chắc tay thích thử 1 pha ngắn.",
      watchOut: "5% Trailing theo đỉnh equity rất dễ quét cháy nếu gồng lãi rồi quay đầu — phần lớn người mới nên bỏ thêm $3 mua 2-Step Static.",
    },
  ],
  under40_crypto_safe: [
    {
      rank: "Ưu tiên 1",
      firm: "Breakout Prop",
      planName: "1-Step Pro $5K (12% Target · 5% Static)",
      accountSize: 5000,
      feeUsd: 33,
      feeVndApprox: "~850K VNĐ",
      maxDdPct: 5,
      maxDdType: "Static ($250)",
      dailyDdPct: 3,
      splitPct: 80,
      minPayoutUsd: 50,
      resetVn: "07:30 sáng VN (00:30 UTC)",
      whyFit: "Hậu thuẫn Kraken, không ngày tối thiểu, không consistency, rút USDC 24/7 theo yêu cầu — an toàn hơn gói Turbo $20 (chỉ 3% DD).",
      watchOut: "Nếu cố thêm $12 nữa ($45) lên Breakout Classic sẽ có 6% Static DD và mục tiêu giảm từ 12% xuống 10% (rất đáng nâng).",
    },
    {
      rank: "Ưu tiên 2",
      firm: "HyroTrader",
      planName: "Hyro Core 1-Step $2,5K (10% Target)",
      accountSize: 2500,
      feeUsd: 9,
      feeVndApprox: "~230K VNĐ",
      maxDdPct: 5,
      maxDdType: "Static ($125)",
      dailyDdPct: 3,
      splitPct: 80,
      minPayoutUsd: 25,
      resetVn: "07:00 sáng VN (00:00 UTC)",
      whyFit: "Vé vào cổng rẻ nhất nhóm Crypto ($9), chạy trên hạ tầng Bybit/BloFin thật, có bản dùng thử miễn phí 7 ngày trước khi mua.",
      watchOut: "Bắt buộc đặt Stop-Loss cho mọi lệnh, có luật 40%/ngày ở vòng thi và không hoàn phí $9.",
    },
  ],
  under40_crypto_cheap: [
    {
      rank: "Ưu tiên 1",
      firm: "HyroTrader",
      planName: "Hyro Core 1-Step $2,5K (10% Target)",
      accountSize: 2500,
      feeUsd: 9,
      feeVndApprox: "~230K VNĐ",
      maxDdPct: 5,
      maxDdType: "Static ($125)",
      dailyDdPct: 3,
      splitPct: 80,
      minPayoutUsd: 25,
      resetVn: "07:00 sáng VN (00:00 UTC)",
      whyFit: "Chỉ 230K VNĐ cho một tài khoản Crypto Perps nghiêm túc, min rút $25 phần trader về ví USDT/USDC trong 24h.",
      watchOut: "Đệm tuyệt đối chỉ $125 (lỗ ngày $75) — phải chia rủi ro cực nhỏ (~$12/lệnh) nếu không muốn cháy chỉ sau vài cú quét râu BTC.",
    },
    {
      rank: "Ưu tiên 2",
      firm: "Breakout Prop",
      planName: "1-Step Turbo $5K (9% Target · 3% Static)",
      accountSize: 5000,
      feeUsd: 20,
      feeVndApprox: "~515K VNĐ",
      maxDdPct: 3,
      maxDdType: "Static ($150)",
      dailyDdPct: 3,
      splitPct: 80,
      minPayoutUsd: 50,
      resetVn: "07:30 sáng VN (00:30 UTC)",
      whyFit: "Chỉ $20, không consistency, không min days, rút USDC 24/7 trên hạ tầng Kraken.",
      watchOut: "Tỷ lệ Target/DD = 3,0x (kiếm 9% nhưng chỉ được sai 3% = $150) — chỉ hợp người đã có hệ thống thắng rõ ràng, không hợp người mới.",
    },
  ],
  under40_crypto_fast: [
    {
      rank: "Ưu tiên 1",
      firm: "Breakout Prop",
      planName: "1-Step Pro $5K (0 Min Days · USDC 24/7)",
      accountSize: 5000,
      feeUsd: 33,
      feeVndApprox: "~850K VNĐ",
      maxDdPct: 5,
      maxDdType: "Static ($250)",
      dailyDdPct: 3,
      splitPct: 80,
      minPayoutUsd: 50,
      resetVn: "07:30 sáng VN (00:30 UTC)",
      whyFit: "Đánh 1 pha có thể pass ngay trong ngày nếu đúng sóng, không consistency, rút tiền theo yêu cầu 24/7.",
      watchOut: "Lỗ ngày 3% ($150) tính cả lệnh đang mở lúc 00:30 UTC — không giữ lệnh quá khổ qua giờ đóng nến ngày.",
    },
    {
      rank: "Ưu tiên 2",
      firm: "Propr",
      planName: "Turbo 1-Step $5K (Hyperliquid On-chain)",
      accountSize: 5000,
      feeUsd: 25,
      feeVndApprox: "~645K VNĐ",
      maxDdPct: 3,
      maxDdType: "Static ($150)",
      dailyDdPct: 3,
      splitPct: 80,
      minPayoutUsd: 20,
      resetVn: "07:00 sáng VN (00:00 UTC)",
      whyFit: "Cho phép chạy API/Bot Python/JS, rút USDC on-chain trung vị 2h58m, min rút chỉ $20.",
      watchOut: "Biên độ DD chỉ 3% ($150) — tỷ lệ pass thực tế toàn nền tảng Propr chỉ ~14,05%, cân nhắc nâng lên Classic $60 (6% DD).",
    },
  ],
  mid45to100_cfd_safe: [
    {
      rank: "Ưu tiên 1",
      firm: "FTMO",
      planName: "2-Step Standard $10K (10%/5%)",
      accountSize: 10000,
      feeUsd: 89,
      feeVndApprox: "~1,6–2,3 tr VNĐ (tùy sale)",
      maxDdPct: 10,
      maxDdType: "Static ($1.000)",
      dailyDdPct: 5,
      splitPct: 80,
      minPayoutUsd: 20,
      resetVn: "06:00 sáng VN (mùa đông)",
      whyFit: "Điểm ngọt tuyệt đối để kiếm rau dưa dài hạn: 11 năm lịch sử payout, phí rút $0, min rút $20, lỗ ngày $500 cố định dễ tính lot Vàng.",
      watchOut: "Cần tối thiểu 4 ngày giao dịch mỗi vòng; trên tài khoản Standard Funded phải né tin đỏ ±2 phút (Swing được miễn nhưng đòn bẩy 1:30).",
    },
    {
      rank: "Ưu tiên 2",
      firm: "The5ers",
      planName: "High Stakes Classic $10K (2-Step 8%/5%)",
      accountSize: 10000,
      feeUsd: 78,
      feeVndApprox: "~1,8–2,0 tr VNĐ",
      maxDdPct: 10,
      maxDdType: "Static ($1.000)",
      dailyDdPct: 5,
      splitPct: 80,
      minPayoutUsd: 150,
      resetVn: "05:00 sáng VN (mùa đông)",
      whyFit: "Rẻ hơn FTMO niêm yết, mục tiêu vòng 1 nhẹ hơn (8% thay vì 10%), chia lãi tăng dần tới 100% và lộ trình scaling rộng nhất ngành.",
      watchOut: "Yêu cầu 3 ngày lãi >=0,5% (không chỉ mở lệnh như FTMO) và thu phí rút 3,5% nếu rút tiền mặt/crypto thay vì Hub Credits.",
    },
  ],
  mid45to100_cfd_cheap: [
    {
      rank: "Ưu tiên 1",
      firm: "Maven Trading",
      planName: "2-Step Standard $10K (8%/5%)",
      accountSize: 10000,
      feeUsd: 44,
      feeVndApprox: "~1,13 triệu VNĐ",
      maxDdPct: 8,
      maxDdType: "Static ($800)",
      dailyDdPct: 4,
      splitPct: 80,
      minPayoutUsd: 20,
      resetVn: "07:00 sáng VN (00:00 UTC)",
      whyFit: "Với $44 bạn sở hữu cỡ vốn $10K Static DD $800 — chỉ cần lãi đều 4%/tháng là rút $320 net (~8 tr VNĐ), hoàn phí ở lần rút thứ 3.",
      watchOut: "Lỗ ngày 4% ($400) chặt hơn FTMO/The5ers ($500) và bắt buộc tuân thủ cửa sổ tin đỏ ±2 phút + giữ lệnh tối thiểu 60 giây.",
    },
    {
      rank: "Ưu tiên 2",
      firm: "The5ers",
      planName: "High Stakes Classic $10K (hoặc 2 gói $5K)",
      accountSize: 10000,
      feeUsd: 78,
      feeVndApprox: "~1,8–2,0 tr VNĐ",
      maxDdPct: 10,
      maxDdType: "Static ($1.000)",
      dailyDdPct: 5,
      splitPct: 80,
      minPayoutUsd: 150,
      resetVn: "05:00 sáng VN (mùa đông)",
      whyFit: "Bỏ thêm $34 so với Maven để đổi lấy thêm $200 đệm Static DD, thêm $100 lỗ ngày và mức độ yên tâm payout bậc cao nhất.",
      watchOut: "Min rút $150 nên trên $10K cần đạt tối thiểu ~1,9% lãi gộp mới bấm rút được một lượt.",
    },
  ],
  mid45to100_cfd_fast: [
    {
      rank: "Ưu tiên 1",
      firm: "FTMO",
      planName: "1-Step $10K (10% Target · 90% Split)",
      accountSize: 10000,
      feeUsd: 79,
      feeVndApprox: "~1,45–2,0 tr VNĐ",
      maxDdPct: 10,
      maxDdType: "EOD Trailing ($1.000)",
      dailyDdPct: 3,
      splitPct: 90,
      minPayoutUsd: 20,
      resetVn: "06:00 sáng VN (mùa đông)",
      whyFit: "Thi 1 vòng duy nhất, không yêu cầu ngày tối thiểu, chia thẳng 90% lợi nhuận và hưởng độ tin cậy thanh toán số 1 của FTMO.",
      watchOut: "Có 50% consistency và 10% EOD Trailing (không khóa ở vốn gốc — rút sạch lãi có thể đẩy sàn sát balance).",
    },
    {
      rank: "Ưu tiên 2",
      firm: "Hola Prime",
      planName: "2-Step Prime $5K (Rút 1 giờ · Tin tức tự do)",
      accountSize: 5000,
      feeUsd: 55,
      feeVndApprox: "~1,4 triệu VNĐ",
      maxDdPct: 10,
      maxDdType: "Static ($500)",
      dailyDdPct: 5,
      splitPct: 80,
      minPayoutUsd: 50,
      resetVn: "05:00 sáng VN (17:00 EST)",
      whyFit: "Xử lý payout trong 1 giờ, dòng Prime cho phép trade tin đỏ cả ở vòng thi lẫn funded, Trustpilot 4,5/5.",
      watchOut: "Chọn sai chu kỳ rút (On-Demand dính consistency 20–40%) hoặc rút nhiều lần mất phí xử lý ~2,5%.",
    },
  ],
  mid45to100_crypto_safe: [
    {
      rank: "Ưu tiên 1",
      firm: "Breakout Prop",
      planName: "1-Step Classic $10K (10% Target · 6% Static)",
      accountSize: 10000,
      feeUsd: 85,
      feeVndApprox: "~2,2 triệu VNĐ",
      maxDdPct: 6,
      maxDdType: "Static ($600)",
      dailyDdPct: 3,
      splitPct: 80,
      minPayoutUsd: 50,
      resetVn: "07:30 sáng VN (00:30 UTC)",
      whyFit: "Lựa chọn Crypto $10K cân bằng nhất: Kraken hậu thuẫn, 1 vòng 10%, 6% Static DD, 0 min days, 0 consistency, rút USDC 24/7.",
      watchOut: "Daily loss 3% ($300) đo cả floating PnL lúc 00:30 UTC — giữ rủi ro mỗi lệnh Crypto ở mức 0,5% ($50).",
    },
    {
      rank: "Ưu tiên 2",
      firm: "HyroTrader",
      planName: "One-Step $5K (10% Target · 8% Static)",
      accountSize: 5000,
      feeUsd: 69,
      feeVndApprox: "~1,78 triệu VNĐ",
      maxDdPct: 8,
      maxDdType: "Static ($400)",
      dailyDdPct: 4,
      splitPct: 80,
      minPayoutUsd: 25,
      resetVn: "07:00 sáng VN (00:00 UTC)",
      whyFit: "Hình học rủi ro rộng nhất nhánh Crypto (tỷ lệ Target/DD chỉ 1,25x), nối thẳng API Bybit/BloFin và hoàn phí $69 ở lần rút đầu tiên.",
      watchOut: "Bắt buộc đặt SL, vòng thi giới hạn 40%/ngày (tối đa 4%/ngày tính vào target), trần mỗi lần rút là 5% vốn gốc ($250).",
    },
  ],
  mid45to100_crypto_cheap: [
    {
      rank: "Ưu tiên 1",
      firm: "Breakout Prop",
      planName: "1-Step Classic $5K (10% Target · 6% Static)",
      accountSize: 5000,
      feeUsd: 45,
      feeVndApprox: "~1,16 triệu VNĐ",
      maxDdPct: 6,
      maxDdType: "Static ($300)",
      dailyDdPct: 3,
      splitPct: 80,
      minPayoutUsd: 50,
      resetVn: "07:30 sáng VN (00:30 UTC)",
      whyFit: "Rẻ hơn Propr Classic $15 trên cùng cấu hình 10%/6% Static, không ràng buộc số ngày hay consistency.",
      watchOut: "Nếu muốn nâng lên 90% profit split phải mua add-on ngay lúc thanh toán (chỉ nên giữ mặc định 80% để tiết kiệm phí).",
    },
    {
      rank: "Ưu tiên 2",
      firm: "HyroTrader",
      planName: "Two-Step $5K (10%/5% · 10% Static)",
      accountSize: 5000,
      feeUsd: 59,
      feeVndApprox: "~1,52 triệu VNĐ",
      maxDdPct: 10,
      maxDdType: "Static ($500)",
      dailyDdPct: 5,
      splitPct: 80,
      minPayoutUsd: 25,
      resetVn: "07:00 sáng VN (00:00 UTC)",
      whyFit: "Đệm lỗ ngang quỹ CFD chuẩn (10% Static / 5% Daily) trên 700+ cặp USDT perp và hoàn lại toàn bộ $59 khi rút lần 1.",
      watchOut: "Cần 4 ngày trade tối thiểu mỗi vòng và không được để lệnh không có SL.",
    },
  ],
  mid45to100_crypto_fast: [
    {
      rank: "Ưu tiên 1",
      firm: "Propr",
      planName: "Classic 1-Step $5K (Hyperliquid + API)",
      accountSize: 5000,
      feeUsd: 60,
      feeVndApprox: "~1,55 triệu VNĐ",
      maxDdPct: 6,
      maxDdType: "Static ($300)",
      dailyDdPct: 3,
      splitPct: 80,
      minPayoutUsd: 20,
      resetVn: "07:00 sáng VN (00:00 UTC)",
      whyFit: "Rút USDC on-chain trung vị 2h58m, tra được tx hash công khai, trade được cả Vàng/FX/Crypto 24/7 trên Hyperliquid và hỗ trợ Bot/API.",
      watchOut: "Cơ chế Full Profit Sweep quét sạch lãi trên vốn gốc mỗi lần rút và giới hạn tối đa 6 lệnh mở đồng thời.",
    },
    {
      rank: "Ưu tiên 2",
      firm: "Breakout Prop",
      planName: "1-Step Classic $10K (0 Min Days · USDC 24/7)",
      accountSize: 10000,
      feeUsd: 85,
      feeVndApprox: "~2,2 triệu VNĐ",
      maxDdPct: 6,
      maxDdType: "Static ($600)",
      dailyDdPct: 3,
      splitPct: 80,
      minPayoutUsd: 50,
      resetVn: "07:30 sáng VN (00:30 UTC)",
      whyFit: "Phí/vốn tốt hơn Propr ở cỡ $10K, thanh khoản gắn Kraken, rút bất cứ khi nào đạt $50 net.",
      watchOut: "Không hỗ trợ chạy bot API tự do như Propr.",
    },
  ],
  scale150to250_cfd_safe: [
    {
      rank: "Ưu tiên 1",
      firm: "The5ers",
      planName: "High Stakes Classic $25K (2-Step 8%/5%)",
      accountSize: 25000,
      feeUsd: 195,
      feeVndApprox: "~4,5–5,0 tr VNĐ (sale $176)",
      maxDdPct: 10,
      maxDdType: "Static ($2.500)",
      dailyDdPct: 5,
      splitPct: 80,
      minPayoutUsd: 150,
      resetVn: "05:00 sáng VN (mùa đông)",
      whyFit: "Đệm lỗ ngày $1.250 chịu tốt biên độ Vàng XAUUSD 2026 (~$108/ngày), chỉ cần lãi 3%/tháng đã rút $600 net (~15 tr VNĐ).",
      watchOut: "Chia nhỏ thành 2 tài khoản $10K khác quỹ nếu bạn chưa từng rút payout trên $5K–$10K trước đó.",
    },
    {
      rank: "Ưu tiên 2",
      firm: "FTMO",
      planName: "2-Step Standard $25K (10%/5%)",
      accountSize: 25000,
      feeUsd: 250,
      feeVndApprox: "~5,1–6,4 tr VNĐ (sale $199)",
      maxDdPct: 10,
      maxDdType: "Static ($2.500)",
      dailyDdPct: 5,
      splitPct: 80,
      minPayoutUsd: 20,
      resetVn: "06:00 sáng VN (mùa đông)",
      whyFit: "Rủi ro đối tác thấp nhất toàn ngành khi bạn nâng quy mô dòng tiền lên $500–$1.000/tháng; phí rút $0 giúp giữ trọn 100% phần chia.",
      watchOut: "Chờ các đợt sale chính hãng (~$199) thay vì mua giá gốc $250 nếu chưa gấp.",
    },
  ],
  scale150to250_cfd_cheap: [
    {
      rank: "Ưu tiên 1",
      firm: "FTMO + The5ers",
      planName: "Combo phân tán: FTMO $10K ($89) + The5ers $10K ($78)",
      accountSize: 20000,
      feeUsd: 167,
      feeVndApprox: "~4,3 triệu VNĐ",
      maxDdPct: 10,
      maxDdType: "Static ($2.000 tổng)",
      dailyDdPct: 5,
      splitPct: 80,
      minPayoutUsd: 20,
      resetVn: "05:00 (5ers) & 06:00 (FTMO)",
      whyFit: "Tổng phí rẻ hơn 1 gói $25K đơn lẻ nhưng giảm 50% rủi ro đối tác và cho phép giữ 1 tài khoản đánh đều khi tài khoản kia đang nghỉ chờ payout.",
      watchOut: "Tuyệt đối KHÔNG đánh lệnh đối ứng (reverse hedging) giữa hai tài khoản và nhớ lệch nhau 1 tiếng giờ reset sáng VN.",
    },
    {
      rank: "Ưu tiên 2",
      firm: "Maven Trading",
      planName: "2-Step Standard $25K (hoặc 2× $10K = $88)",
      accountSize: 20000,
      feeUsd: 88,
      feeVndApprox: "~2,26 triệu VNĐ",
      maxDdPct: 8,
      maxDdType: "Static ($1.600 tổng)",
      dailyDdPct: 4,
      splitPct: 80,
      minPayoutUsd: 20,
      resetVn: "07:00 sáng VN (00:00 UTC)",
      whyFit: "Tối ưu ngân sách nhất để giữ sẵn vốn dự phòng thi lại nếu có chuỗi thua ngoài ý muốn.",
      watchOut: "Luôn chừa ít nhất 50% ngân sách làm quỹ dự phòng thay vì dồn hết tiền vào một lần thi duy nhất.",
    },
  ],
  scale150to250_cfd_fast: [
    {
      rank: "Ưu tiên 1",
      firm: "FTMO",
      planName: "1-Step $25K (10% Target · 90% Split)",
      accountSize: 25000,
      feeUsd: 199,
      feeVndApprox: "~4,1–5,1 tr VNĐ (sale $159)",
      maxDdPct: 10,
      maxDdType: "EOD Trailing ($2.500)",
      dailyDdPct: 3,
      splitPct: 90,
      minPayoutUsd: 20,
      resetVn: "06:00 sáng VN (mùa đông)",
      whyFit: "Chia 90% ngay từ payout đầu, không ngày tối thiểu, đặc biệt đáng giá trong các đợt sale $159.",
      watchOut: "Chấp nhận luật 50% consistency và sàn EOD Trailing không khóa ở vốn gốc — luôn chừa lại 3%–4% đệm khi rút.",
    },
    {
      rank: "Ưu tiên 2",
      firm: "E8 Markets",
      planName: "E8 Pro $25K ($148) hoặc E8 One $25K ($188)",
      accountSize: 25000,
      feeUsd: 148,
      feeVndApprox: "~3,8 triệu VNĐ",
      maxDdPct: 8,
      maxDdType: "Static ($2.000, khóa sau Payout 1)",
      dailyDdPct: 2.5,
      splitPct: 80,
      minPayoutUsd: 100,
      resetVn: "05:00 sáng VN (mùa đông)",
      whyFit: "Vào nhanh 1 vòng $25K dưới $150, duyệt rút trung vị 11h qua Rise/WorkMarket.",
      watchOut: "Cân nhắc kỹ cờ cảnh báo Trustpilot 12/2026 và giới hạn 2,5% lỗ ngày ($625) + xóa lãi vượt 2%/ngày của E8 Pro.",
    },
  ],
  scale150to250_crypto_safe: [
    {
      rank: "Ưu tiên 1",
      firm: "HyroTrader",
      planName: "Two-Step $25K ($249) hoặc One-Step $10K",
      accountSize: 25000,
      feeUsd: 249,
      feeVndApprox: "~6,4 triệu VNĐ",
      maxDdPct: 10,
      maxDdType: "Static ($2.500)",
      dailyDdPct: 5,
      splitPct: 80,
      minPayoutUsd: 25,
      resetVn: "07:00 sáng VN (00:00 UTC)",
      whyFit: "Biên độ 10% Static ($2.500) trên Bybit/BloFin chịu được biến động BTC/ETH mạnh và hoàn lại toàn bộ $249 ở lần rút đầu.",
      watchOut: "Mỗi lượt rút bị chặn trần 5% vốn gốc ($1.250), muốn rút hơn phải chia làm nhiều đợt.",
    },
    {
      rank: "Ưu tiên 2",
      firm: "Breakout Prop",
      planName: "1-Step Classic $25K (6% Static · Kraken)",
      accountSize: 25000,
      feeUsd: 215,
      feeVndApprox: "~5,5 triệu VNĐ",
      maxDdPct: 6,
      maxDdType: "Static ($1.500)",
      dailyDdPct: 3,
      splitPct: 80,
      minPayoutUsd: 50,
      resetVn: "07:30 sáng VN (00:30 UTC)",
      whyFit: "Không consistency, không giới hạn trần rút theo % mỗi lượt, rút USDC 24/7 theo nhu cầu.",
      watchOut: "Lỗ ngày 3% ($750) đo theo equity mở — giảm rủi ro xuống 0,4%/lệnh ($100) để không bị râu nến quét.",
    },
  ],
  scale150to250_crypto_cheap: [
    {
      rank: "Ưu tiên 1",
      firm: "Breakout + Propr",
      planName: "Combo 2 quỹ: Breakout Classic $10K ($85) + Propr Classic $10K ($115)",
      accountSize: 20000,
      feeUsd: 200,
      feeVndApprox: "~5,15 triệu VNĐ",
      maxDdPct: 6,
      maxDdType: "Static ($1.200 tổng)",
      dailyDdPct: 3,
      splitPct: 80,
      minPayoutUsd: 20,
      resetVn: "07:00 (Propr) & 07:30 (Breakout)",
      whyFit: "Vừa có thanh khoản Kraken vừa có tính minh bạch on-chain Hyperliquid + API; phân tán rủi ro trên 2 hạ tầng độc lập.",
      watchOut: "Cả hai đều có lỗ ngày 3% — không mở cùng lúc quá nhiều vị thế altcoin tương quan cao.",
    },
    {
      rank: "Ưu tiên 2",
      firm: "Propr",
      planName: "Pro 1-Step $25K ($185 · 5% Static)",
      accountSize: 25000,
      feeUsd: 185,
      feeVndApprox: "~4,75 triệu VNĐ",
      maxDdPct: 5,
      maxDdType: "Static ($1.250)",
      dailyDdPct: 3,
      splitPct: 80,
      minPayoutUsd: 20,
      resetVn: "07:00 sáng VN (00:00 UTC)",
      whyFit: "Tiết kiệm $90 so với Classic $25K ($275), vẫn được toàn quyền API/bot và thanh toán on-chain ~3 giờ.",
      watchOut: "Mục tiêu tăng lên 12% trên đệm 5% (tỷ lệ 2,40x) — chỉ nên chọn nếu đã có nhật ký backtest dương rõ ràng.",
    },
  ],
  scale150to250_crypto_fast: [
    {
      rank: "Ưu tiên 1",
      firm: "Propr",
      planName: "Classic 1-Step $25K (hoặc $10K + dự phòng)",
      accountSize: 25000,
      feeUsd: 275,
      feeVndApprox: "~7,0 tr VNĐ ($10K ~$2,9 tr)",
      maxDdPct: 6,
      maxDdType: "Static ($1.500)",
      dailyDdPct: 3,
      splitPct: 80,
      minPayoutUsd: 20,
      resetVn: "07:00 sáng VN (00:00 UTC)",
      whyFit: "Vào 1 vòng không min days, đánh cả Crypto lẫn Vàng/Chỉ số 24/7 trên Hyperliquid, tiền USDC về ví trong vài giờ.",
      watchOut: "Mỗi lần bấm rút sẽ quét sạch toàn bộ phần lãi dư (Full Profit Sweep), nên chốt rõ nhịp rút thay vì rút lắt nhắt.",
    },
    {
      rank: "Ưu tiên 2",
      firm: "Breakout Prop",
      planName: "1-Step Pro $25K ($160 · 5% Static)",
      accountSize: 25000,
      feeUsd: 160,
      feeVndApprox: "~4,1 triệu VNĐ",
      maxDdPct: 5,
      maxDdType: "Static ($1.250)",
      dailyDdPct: 3,
      splitPct: 80,
      minPayoutUsd: 50,
      resetVn: "07:30 sáng VN (00:30 UTC)",
      whyFit: "Phí gọn trong tầm $160, không ngày tối thiểu, không consistency, rút USDC 24/7.",
      watchOut: "Target 12% đòi hỏi giữ kỷ luật R:R >= 2:1 đều đặn thay vì đánh gấp thếp.",
    },
  ],
};

const TIER_2_CFD_ROWS = [
  {
    firm: "Hola Prime",
    cost5k10k: "$53–$59 (5K) · $89–$109 (10K)",
    drawdown: "2-Step: 10% Static · Daily 5% (giá đóng ngày trước)",
    payout: "Xử lý 1 giờ · 14 ngày (80%) · 30 ngày (95%) · phí ~2,5%",
    fitWhen: "Bạn cần tốc độ rút cực nhanh và muốn trade tin đỏ tự do (chọn dòng Prime, tránh Pro/On-Demand dính consistency).",
  },
  {
    firm: "E8 Markets",
    cost5k10k: "Pro $32/$68 · One $48/$88 · Classic $59/$119",
    drawdown: "One 6% Dynamic · Pro 8% Static (khóa sau P1) · Classic 4% Static",
    payout: "Trung vị 11h duyệt / 24h về ví (Rise/WM) · Min $100 · VN trần $200K",
    fitWhen: "Bạn thích 1-Phase và hiểu rõ luật phụ (Best Day 40% của One hoặc Cap 2%/ngày + 50% Buffer của Pro); lưu ý Trustpilot đang bị ẩn điểm.",
  },
  {
    firm: "IQ Capital CFD",
    cost5k10k: "Core / Flex / Rapid / Instant ($5K–$200K)",
    drawdown: "EoD Trailing · Max Position Loss 0,5%/lệnh (3 Strikes)",
    payout: "Chia 90/10 phẳng từ $1 · Trung bình ~3h · Rút 50% + 50% lãi mới",
    fitWhen: "Bạn đánh rủi ro siêu nhỏ <=0,3%/lệnh, chịu được Consistency 30%, giữ lệnh >=15s và không bỏ trống tài khoản quá 8 ngày.",
  },
  {
    firm: "The Trading Pit",
    cost5k10k: "CFD Prime ~$49 (5K) · ~$99 (10K)",
    drawdown: "Static 6%–8% · Daily EOD 3%–4% (16:15 CT)",
    payout: "80% · 14 ngày/lần · Min $100 · Hỗ trợ MT4/MT5/cTrader",
    fitWhen: "Bạn cần thương hiệu thành lập từ 2022 có cả Futures lẫn CFD, không micro-scalping (<10–15s) và giữ khối lượng lot rất đều.",
  },
];

const CRYPTO_COMPARE_ROWS = [
  {
    firm: "Breakout Prop",
    backing: "Hậu thuẫn Kraken · Terminal riêng",
    entry5k10k: "Classic $45/$85 · Pro $33/$65 · Turbo $20/$40",
    geometry: "1-Step: 10%/6% Static (Classic) · Daily 3% lúc 07:30 VN",
    rules: "0 ngày tối thiểu · 0 consistency · Không bắt buộc SL",
    payout: "USDC 24/7 theo yêu cầu · Min $50 sau split · 80% (add-on 90%)",
  },
  {
    firm: "Propr",
    backing: "Hyperliquid + Lighter · Hậu thuẫn SwissBorg",
    entry5k10k: "Classic 1S $60 · Classic 2S $50 · Pro 1S $45 · Turbo $25",
    geometry: "1-Step: 10%/6% Static · 2-Step: 5%/10% & 8% Trailing khóa gốc",
    rules: "0 ngày tối thiểu · 0 consistency · Hỗ trợ API/Bot · Max 6 lệnh mở",
    payout: "USDC on-chain (tx hash công khai) · Trung vị 2h58m · Min $20 · Full Sweep",
  },
  {
    firm: "HyroTrader",
    backing: "API Bybit / BloFin · 700+ cặp USDT perp",
    entry5k10k: "Core $2,5K $9 · Two-Step $5K $59 · One-Step $5K $69",
    geometry: "One-Step: 10%/8% Static (rộng nhất) · Two-Step: 15%/10% Static",
    rules: "Bắt buộc SL · Eval giới hạn 40%/ngày · 3–4 ngày tối thiểu · Free trial 7 ngày",
    payout: "USDT/USDC trong 24h · Min $25 · Trần 5% vốn gốc/lượt · Hoàn phí ở Payout 1",
  },
  {
    firm: "Crypto Fund Trader",
    backing: "MT5 / Match-Trader / Bybit",
    entry5k10k: "1-Phase $5K ~$40 · 2-Phase $5K ~$58",
    geometry: "2-Phase: 8%/5% & 10% Static · Daily 5% lúc 07:05 VN",
    rules: "5 ngày tối thiểu/phase · Gói Break thu phí kích hoạt ($198+) · Ascend đóng TK sau P2",
    payout: "80%→90% · Mỗi 15 ngày trade hoặc 30 ngày lịch (add-on tuần)",
  },
  {
    firm: "Vest Markets",
    backing: "Sàn perp riêng Vest Labs (Panama · Không quản lý)",
    entry5k10k: "Silver $5K $40 (Bespoke $90) · Instant $500 từ $10",
    geometry: "10% Target · 6% Static · Daily 3% (Instant 4% Static)",
    rules: "Cấm API/bot · Tài liệu mâu thuẫn đòn bẩy (5x vs 50x vs 100x)",
    payout: "USDC 24h · Min $1 · Không có bảng payout công khai kiểm chứng độc lập",
  },
];

const RED_FLAG_ROWS = [
  {
    firm: "Next Level Funded",
    bait: "Quảng cáo Instant Flex $10K chỉ $9,90 (~250K VNĐ) & Instant Crown chia 100%",
    faqFact: "FAQ xác nhận Flex $9,90 dùng 4% Trailing, 15% consistency, tối thiểu 10 lệnh >=0,5%, giữ >=2 phút và KHÓA TRẦN RÚT 1 LẦN DUY NHẤT $100 (trừ $15 phí còn $85) rồi đóng tài khoản. Gói Crown $49 giới hạn lỗ thả nổi tổng chỉ 1% vốn gốc ($50 trên $5K).",
    verdict: "Bẫy giá mồi điển hình (Trustpilot ~2,9/5). Không thể tạo dòng tiền rau dưa bền vững.",
  },
  {
    firm: "My Forex Funds (MFF)",
    bait: "Thương hiệu cũ đình đám vừa tái sinh chính thức ngày 23/11/2026",
    faqFact: "Đổi sang chủ mới tại Dubai (Global Solutions Operations FZE). Evolution 1-Step áp mục tiêu 12% / 6% Static kèm hệ thống Partner/Intern Strikes (lỗ 2%–3% tự đóng lệnh + nhận strike). Split khởi điểm chỉ 70%, cấm giữ lệnh qua tuần, gói Accelerated $2K giá $99.",
    verdict: "Quá mới hậu tái sinh, chưa có chuỗi dữ liệu chi trả ổn định 6–12 tháng — đừng bỏ tiền làm chuột bạch.",
  },
  {
    firm: "UZO (EonStrategy)",
    bait: "Nền tảng 'Syn-Fi' AI mới ra giữa 2026, Instant $5K từ $41, chia 90%",
    faqFact: "Standard dính 20% Best Day consistency (muốn bỏ phải đổi sang Flex, giảm split còn 80% và thêm min days). Biểu phí rút tiền thu $19,90 cố định + 2,49% — rút $100 rau dưa bị xén mất hơn $22 tiền phí.",
    verdict: "Tuổi đời quá non và cấu trúc phí rút bất lợi nặng cho tài khoản nhỏ $5K–$10K.",
  },
  {
    firm: "Funding Traders",
    bait: "Phí $5K–$10K giảm giá mạnh, quảng bá 0% hoa hồng & không giới hạn thời gian",
    faqFact: "Chu kỳ rút 21 ngày trên bản Pro, giới hạn 30% lãi từ tin tức, 15% consistency (Instant) / 50% (1-Step). Lịch sử cộng đồng dày đặc khiếu nại RMG từ chối payout vì lỗi mơ hồ và từng bị PropFirmMatch gắn cảnh báo/gỡ niêm yết.",
    verdict: "Rủi ro đối tác ở khâu duyệt rút vượt xa phần phí tiết kiệm được.",
  },
  {
    firm: "Equity Edge",
    bait: "Đánh mạnh truyền thông influencer, nhiều mã giảm giá gói $2,5K–$10K",
    faqFact: "FAQ áp dụng 15% consistency (1 ngày thắng to buộc phải cày thêm tổng lãi gấp ~6,7 lần ngày đó mới được rút), safety buffer 3%, review thủ công 3 ngày làm việc và nhiều tranh chấp khóa tài khoản khi rút lớn.",
    verdict: "Luật 15% và Trailing DD khiến người đánh rau dưa mất rất nhiều thời gian chỉ để hợp thức hóa lệnh rút.",
  },
  {
    firm: "Vest Markets",
    bait: "Trade 24/7 cả cổ phiếu/vàng/crypto, gói Instant từ $10, min rút $1 USDC",
    faqFact: "Cấm hoàn toàn API/bot, xảy ra 3 sự cố định giá trong 2026, tài liệu disclosure và marketing mâu thuẫn nhau (đòn bẩy 5x–100x, challenge vs instant) và là quỹ duy nhất trong nhóm Crypto lớn không công bố bất kỳ bảng payout kiểm chứng on-chain nào.",
    verdict: "Đắt hơn mặt bằng ở cấu hình chuẩn ($90 Bespoke $5K) mà minh bạch thua xa Propr và Breakout.",
  },
];

const QUICK_VERDICT_ROWS = [
  {
    profile: "Vốn mỏng (< 1 triệu VNĐ) · Đánh Vàng / Forex",
    pick: "The5ers High Stakes Classic $5K ($39)",
    backup: "Maven Trading 2-Step $5K ($22) nếu muốn phí thấp hơn nữa",
    targetMonthly: "3%–5% ($120–$200 net / ~3–5 tr VNĐ)",
  },
  {
    profile: "Vốn vừa (1,5–2,3 triệu VNĐ) · Ưu tiên an toàn tuyệt đối",
    pick: "FTMO 2-Step $10K ($89 gốc / ~$62 sale)",
    backup: "The5ers High Stakes Classic $10K ($78)",
    targetMonthly: "3%–5% ($240–$400 net / ~6–10 tr VNĐ)",
  },
  {
    profile: "Đánh Crypto 24/7 · Không thích luật lắt nhắt",
    pick: "Breakout Prop 1-Step Classic $5K ($45) hoặc $10K ($85)",
    backup: "Propr Classic 1-Step $5K ($60) nếu cần API/Bot & on-chain",
    targetMonthly: "4%–6% ($160–$480 net USDC về ví)",
  },
  {
    profile: "Muốn thử quỹ Crypto siêu rẻ hoặc chạy sàn Bybit thật",
    pick: "HyroTrader Free Trial 7 ngày -> Core $2,5K ($9) hoặc One-Step $5K ($69)",
    backup: "HyroTrader Two-Step $5K ($59, hoàn phí ở Payout 1)",
    targetMonthly: "3%–5% ($60–$200 net, rút <=5%/lượt)",
  },
];

const FAQ_SOURCES = [
  { firm: "The5ers", url: "https://the5ers.com/high-stakes/", note: "High Stakes New & Classic pricing, 10% Static DD, 3 profitable days" },
  { firm: "FTMO", url: "https://ftmo.com/en/faq/", note: "2-Step / 1-Step rules, 00:00 CET reset, $0 withdrawal fee, min $20" },
  { firm: "Maven Trading", url: "https://maventrading.com/faq", note: "2-Step 8% Static, 00:00 UTC reset, ±2m news window, 60s hold rule" },
  { firm: "Breakout Prop", url: "https://www.breakoutprop.com/faq/", note: "1-Step Classic/Pro/Turbo ($45/$33/$20), 00:30 UTC daily reset, USDC 24/7" },
  { firm: "Propr", url: "https://www.propr.xyz/rules", note: "Rulebook v1.0.5, on-chain Transparency Dashboard ($4,58M payouts)" },
  { firm: "HyroTrader", url: "https://www.hyrotrader.com/trading-rules/", note: "Core $9, One-Step 8% Static, 40% eval daily cap, mandatory SL" },
  { firm: "Hola Prime", url: "https://holaprime.com/", note: "1-Hour payout, Bi-weekly (80%) vs Monthly (95%), Prime vs Pro news rules" },
  { firm: "E8 Markets", url: "https://help.e8markets.com/en/", note: "5 dòng SimFi 1-Phase, 40% Best Day, 50/50 Buffer, VN $200K cap" },
  { firm: "IQ Capital", url: "https://support.iqcapital.io/", note: "EoD Trailing, Max Position Loss 0,5% (3 Strikes), 30% consistency" },
  { firm: "The Trading Pit", url: "https://www.thetradingpit.com/", note: "CFD Prime 5K/10K, EOD daily cutoff 16:15 CT, min payout $100" },
  { firm: "Crypto Fund Trader", url: "https://cryptofundtrader.com/", note: "1/2-Phase static rules, Break Activation Fee, Ascend scholarship model" },
  { firm: "My Forex Funds / UZO / NLF / FT / Equity Edge / Vest", url: "https://myforexfunds.com/", note: "Đối chiếu FAQ trực tiếp 12/2026 cho nhóm cảnh báo Tier 3" },
];

function getTierBadgeVariant(tier: TierLevel): "success" | "warning" | "destructive" {
  if (tier === "Tier 1") return "success";
  if (tier === "Tier 2") return "warning";
  return "destructive";
}

function formatUsd(n: number): string {
  return `$${n.toLocaleString("en-US")}`;
}

export function ChonQuyPropFirmVuaTuiTienKiemRauDuaArticle() {
  const [budget, setBudget] = useState<BudgetBand>("mid45to100");
  const [market, setMarket] = useState<MarketPref>("cfd");
  const [style, setStyle] = useState<StylePref>("safe");

  const [primaryPick, secondaryPick] = RECOMMENDATIONS[`${budget}_${market}_${style}`];

  const primaryRiskPerTrade = Math.round(primaryPick.accountSize * 0.005);
  const primarySelfDailyCap = Math.round((primaryPick.accountSize * primaryPick.dailyDdPct) / 100 / 2);
  const primaryNet3Pct = Math.round((primaryPick.accountSize * 0.03 * primaryPick.splitPct) / 100);
  const primaryNet5Pct = Math.round((primaryPick.accountSize * 0.05 * primaryPick.splitPct) / 100);
  const primaryCostPer100Dd = (
    primaryPick.feeUsd /
    ((primaryPick.accountSize * primaryPick.maxDdPct) / 100 / 100)
  ).toFixed(2);

  return (
    <BlogArticleShell sections={SECTIONS} themeColor="emerald" readTime="24 phút đọc">
      {/* ============================================================ */}
      {/* EPIGRAPH & KPI SUMMARY                                       */}
      {/* ============================================================ */}
      <ArticleEpigraph
        kicker="CẨM NANG CHỌN QUỸ PROP FIRM · KIỂM CHỨNG FAQ 17 QUỸ (04/12/2026)"
        quote="Muốn dùng Prop Firm kiếm 'rau dưa' đều hàng tháng mà không biến mình thành nguồn thu phí thi của quỹ, đừng bắt đầu từ câu hỏi 'quỹ nào bán gói $10 rẻ nhất?'. Hãy bắt đầu từ ba con số thực dụng hơn: bạn tốn bao nhiêu đô để mua mỗi $100 đệm Drawdown tĩnh, có bao nhiêu luật ẩn chặn ở cửa rút tiền, và bạn cần đánh bao nhiêu phần trăm mỗi tháng để tiền về ví đủ sống khỏe mà không phải gồng quá sức."
        author="Charterm Research Desk — Đối chiếu FAQ gốc 12 quỹ CFD & 5 quỹ Crypto"
        date="04/12/2026"
        themeColor="emerald"
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 my-6">
        {KPI_CARDS.map((card) => (
          <ArticleCard key={card.value} className="p-3.5 sm:p-4 space-y-1.5">
            <div className="font-mono text-lg sm:text-xl font-bold text-primary tabular-nums">
              {card.value}
            </div>
            <div className="text-xs leading-relaxed text-muted-foreground">{card.label}</div>
          </ArticleCard>
        ))}
      </div>

      {/* ============================================================ */}
      {/* SECTION 1: TƯ DUY RAU DƯA & BẪY GIÁ RẺ                       */}
      {/* ============================================================ */}
      <ArticleSection
        id="dinh-nghia-rau-dua-va-bay-gia-re"
        title="Tư duy kiếm 'rau dưa' & Bẫy giá rẻ: Công thức Chi phí / $100 Drawdown thực"
        subtitle="Vì sao gói thi $9,90 hay $20 thường đốt tiền túi nhanh gấp 3 lần gói $39–$89, và ngưỡng vốn nào mới thực sự tạo được dòng tiền đều."
        icon={ScaleIcon}
      >
        <ArticleParagraph>
          Hầu hết trader mới bước vào thị trường Prop Firm với ngân sách giới hạn đều mắc chung một phản xạ: mở bảng giá, tìm gói rẻ nhất dưới <strong>$20</strong> (như Instant Flex $9,90, Turbo $20, hoặc các gói Mini) rồi nhẩm tính <em>&ldquo;cháy cũng chỉ mất vài trăm nghìn&rdquo;</em>. Đó chính là mô hình kinh doanh béo bở nhất của các quỹ giá rẻ: bán cho bạn một con số danh nghĩa to ($5.000 hoặc $10.000) nhưng kẹp bên trong một <strong>biên độ lỗ (Drawdown) siêu mỏng</strong> hoặc một <strong>bộ luật chặn rút tiền dày đặc</strong>.
        </ArticleParagraph>

        <ArticleParagraph>
          Trên thực tế, <strong>số vốn danh nghĩa $5K hay $10K không phải tiền của bạn</strong>. Thứ duy nhất bạn đang bỏ tiền ra mua là <strong>đệm lỗ tối đa (Max Drawdown)</strong> — vì chạm vạch đó là tài khoản chấm dứt. Khi quy đổi mọi gói thi về cùng một thước đo duy nhất là <strong>Chi phí trên mỗi $100 Max Drawdown thực</strong>, bức tranh đảo ngược hoàn toàn:
        </ArticleParagraph>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 my-4">
          <ArticlePillarCard
            pillarNumber="01"
            title="Gói Turbo $20 đắt hơn The5ers $39"
            badgeColor="amber"
          >
            Breakout Turbo $5K giá $20 nhưng Max DD chỉ 3% ($150) =&gt; bạn trả $13,33 cho mỗi $100 đệm lỗ. The5ers High Stakes Classic $5K giá $39 có 10% Static DD ($500) =&gt; chỉ tốn $7,80 cho mỗi $100 đệm lỗ, lại dễ thở hơn gấp 3,3 lần.
          </ArticlePillarCard>
          <ArticlePillarCard
            pillarNumber="02"
            title="Static DD là bạn của người đánh rau dưa"
            badgeColor="emerald"
          >
            Với sàn tĩnh (Static), lãi không kéo vạch cháy lên. Bạn ăn +3% rồi lùi lại 2% vẫn hoàn toàn bình yên. Với Trailing theo equity trong ngày, một cú rút râu của Vàng hay BTC cũng đủ đóng tài khoản dù cả tháng bạn đang dương.
          </ArticlePillarCard>
          <ArticlePillarCard
            pillarNumber="03"
            title="Kiếm rau dưa = 3% đến 5%/tháng"
            badgeColor="blue"
          >
            Cố ép 15%/tháng trên tài khoản $2,5K sẽ đẩy bạn vào over-leverage và cháy phí liên tục. Một tài khoản $5K–$10K đánh chậm 3%–5%/tháng (rủi ro 0,5%/lệnh) tạo đều $120–$400 net (~3–10 tr VNĐ) mà tâm lý hoàn toàn nhẹ.
          </ArticlePillarCard>
        </div>

        <PropBudgetDrawdownCostChart />

        <ArticleCallout
          variant="info"
          title="Nhắc lại bản chất pháp lý trước khi xuống tiền"
          icon={AlertTriangleIcon}
        >
          <p>
            Toàn bộ 17 quỹ trong danh sách này — kể cả FTMO, The5ers, Breakout hay Propr — đều ghi rõ trong FAQ và Điều khoản rằng <strong>mọi tài khoản (gồm cả tài khoản đã cấp vốn) là tài khoản mô phỏng (simulated/demo)</strong>. Bạn đang mua một hợp đồng chia thưởng dựa trên hiệu suất giao dịch mô phỏng, nên <strong>uy tín chi trả (payout reliability)</strong> quan trọng ngang hàng với giá mua gói thi.
          </p>
        </ArticleCallout>
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 2: TỔNG KIỂM TOÁN FAQ 17 QUỸ                         */}
      {/* ============================================================ */}
      <ArticleSection
        id="ban-do-phan-tang-17-quy"
        title="Tổng kiểm toán FAQ 17 quỹ (12 CFD + 5 Crypto): Chia 3 tầng Ưu tiên / Có điều kiện / Tránh"
        subtitle="Rà soát trực tiếp trang FAQ & Help Center của toàn bộ 12 quỹ CFD và 5 quỹ Crypto từ danh sách cộng đồng tính đến 04/12/2026."
        icon={LayersIcon}
      >
        <ArticleParagraph>
          Thay vì cảm tính theo review quảng cáo hoặc mã giảm giá trên mạng xã hội, bảng dưới đây tổng hợp đầy đủ <strong>17 quỹ</strong> (12 quỹ nhánh CFD/Forex và 5 quỹ nhánh Crypto/Perps) dựa trên 4 bộ lọc khắt khe cho người tìm quỹ <em>vừa túi tiền &amp; kiếm rau dưa</em>: <strong>(1) Giá/Đệm Static DD</strong>, <strong>(2) Độ sạch của luật phụ (Consistency, Tin tức, Thời gian giữ lệnh)</strong>, <strong>(3) Ngưỡng rút tối thiểu &amp; phí rút</strong>, và <strong>(4) Lịch sử chi trả kiểm chứng được</strong>.
        </ArticleParagraph>

        <ArticleImage
          src="/images/blog/chon-quy-prop-firm-vua-tui-tien-kiem-rau-dua-2026/ma-tran-17-quy-cfd-va-crypto-2026.jpg"
          alt="Sơ đồ phễu lọc phân tầng 17 quỹ Prop Firm năm 2026 thành 3 nhóm Tier 1 ưu tiên, Tier 2 có điều kiện và Tier 3 cần tránh"
          caption="Phễu sàng lọc 17 quỹ Prop Firm theo tiêu chí vừa túi tiền và kiếm dòng tiền ổn định: chỉ 6 cái tên (3 CFD + 3 Crypto) lọt vào Tier 1 nhờ cân bằng được đệm Drawdown tĩnh, luật sạch và lịch sử payout minh bạch."
        />

        <ArticleCard className="p-0 overflow-hidden my-5">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Quỹ</Table.Head>
                <Table.Head>Nhánh</Table.Head>
                <Table.Head>Xếp tầng</Table.Head>
                <Table.Head>Giá khởi điểm ($2,5K–$10K)</Table.Head>
                <Table.Head>Cơ chế Drawdown (FAQ)</Table.Head>
                <Table.Head>Bẫy chữ nhỏ cần biết</Table.Head>
                <Table.Head>Kết luận nhanh</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {MASTER_17_FIRMS.map((row) => (
                <Table.Row key={row.name}>
                  <Table.Cell className="font-semibold text-foreground whitespace-nowrap">
                    {row.name}
                  </Table.Cell>
                  <Table.Cell className="text-xs text-muted-foreground whitespace-nowrap">
                    {row.market}
                  </Table.Cell>
                  <Table.Cell className="whitespace-nowrap">
                    <Badge variant={getTierBadgeVariant(row.tier)}>{row.tier}</Badge>
                  </Table.Cell>
                  <Table.Cell className="font-mono text-xs text-foreground">
                    {row.entryPrice}
                  </Table.Cell>
                  <Table.Cell className="text-xs text-muted-foreground">{row.drawdown}</Table.Cell>
                  <Table.Cell className="text-xs text-muted-foreground">{row.keyTrap}</Table.Cell>
                  <Table.Cell className="text-xs font-medium text-foreground">
                    {row.faqVerdict}
                  </Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        </ArticleCard>

        <PropBudgetFirmTierChart />
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 3: NHÁNH CFD / FOREX                                 */}
      {/* ============================================================ */}
      <ArticleSection
        id="nhom-cfd-nen-chon"
        title="Nhánh CFD/Forex: Top 3 gói vừa túi tiền (The5ers, FTMO, Maven) & 4 quỹ Tier 2"
        subtitle="Nếu bạn giao dịch Vàng (XAUUSD), EURUSD, GBPUSD hay Chỉ số trên MT5/cTrader, đây là ba lựa chọn hiệu quả nhất cho từng cỡ ví."
        icon={ShieldCheckIcon}
      >
        <ArticleParagraph>
          Trong 12 quỹ CFD/Forex được rà soát, chỉ có <strong>3 cái tên</strong> thực sự tối ưu cho mục tiêu đánh nhỏ, giữ kỷ luật và rút tiền bền vững: <strong>The5ers</strong> (cân bằng tốt nhất ở $5K), <strong>FTMO</strong> (an toàn tuyệt đối ở $10K–$25K) và <strong>Maven Trading</strong> (giá mềm nhất trên mỗi $100 Static DD).
        </ArticleParagraph>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 my-5">
          <ArticleCard variant="emerald" className="p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-xs uppercase tracking-wider text-muted-foreground">
                Top 1 dưới $40
              </span>
              <Badge variant="success">The5ers · High Stakes</Badge>
            </div>
            <div className="font-serif text-lg font-semibold text-foreground">
              High Stakes Classic $5K — $39
            </div>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Theo FAQ chính thức của The5ers, dòng High Stakes tách thành bản <strong>New</strong> (10%/5%: $2,5K $19 · $5K $35 · $10K $69) và <strong>Classic</strong> (8%/5%: $2,5K $22 · $5K $39 · $10K $78). Nên trả thêm đúng $4 chọn <strong>Classic $5K ($39)</strong> để giảm 2% mục tiêu vòng 1.
            </p>
            <ul className="text-xs text-muted-foreground space-y-1 list-disc pl-4">
              <li><strong>Đệm rủi ro:</strong> 10% Static ($500), Daily Loss 5% ($250, hard breach, tính trên max(Balance, Equity) lúc 05:00 sáng VN mùa đông).</li>
              <li><strong>Điểm mạnh:</strong> Không giới hạn thời gian, <strong>không luật consistency</strong>, chia 80% tiến lên 100%, Trustpilot 4,8/5.</li>
              <li><strong>Cần nhớ:</strong> Phải có 3 ngày lãi &gt;=0,5%/phase, cấm tin đỏ ±2 phút, min rút $150 (phí rút 3,5% nếu rút Rise/Crypto/Bank).</li>
            </ul>
          </ArticleCard>

          <ArticleCard variant="blue" className="p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-xs uppercase tracking-wider text-muted-foreground">
                Top 1 An toàn $10K
              </span>
              <Badge variant="info">FTMO · 2-Step</Badge>
            </div>
            <div className="font-serif text-lg font-semibold text-foreground">
              FTMO 2-Step $10K — $89 (Sale ~$62)
            </div>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Nếu túi tiền cho phép tầm 1,6–2,3 triệu VNĐ, FTMO 2-Step $10K là tài khoản <em>&ldquo;mua một lần cho đỡ đau đầu&rdquo;</em> nhất. Đặc biệt <strong>chọn 2-Step, cẩn thận với 1-Step</strong> vì FTMO 1-Step áp 10% EOD Trailing không khóa và 50% consistency.
            </p>
            <ul className="text-xs text-muted-foreground space-y-1 list-disc pl-4">
              <li><strong>Đệm rủi ro:</strong> 10% Static ($1.000), lỗ ngày 5% là <strong>khoản $500 cố định</strong> trừ vào balance đầu ngày lúc 06:00 sáng VN (lãi thả nổi không đẩy sàn ngày lên).</li>
              <li><strong>Điểm mạnh:</strong> 11 năm lịch sử chi trả, <strong>phí rút $0</strong>, min rút chỉ <strong>$20</strong>, không consistency ở 2-Step.</li>
              <li><strong>Cần nhớ:</strong> Tối thiểu 4 ngày mở lệnh/phase; tài khoản Standard Funded cấm tin ±2 phút (bản Swing được phép nhưng đòn bẩy 1:30).</li>
            </ul>
          </ArticleCard>

          <ArticleCard variant="amber" className="p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-xs uppercase tracking-wider text-muted-foreground">
                Top 1 Tiết kiệm
              </span>
              <Badge variant="warning">Maven · 2-Step</Badge>
            </div>
            <div className="font-serif text-lg font-semibold text-foreground">
              Maven 2-Step $5K ($22) / $10K ($44)
            </div>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Dành cho người muốn phí vào cực nhẹ để thử kỷ luật trên tài khoản thật. Bắt buộc chọn <strong>2-Step Standard</strong> (8% Static) — <strong>tránh Instant Mini</strong> (70% split, 3% intraday trailing, 15% consistency) và tránh 1-Step Trailing.
            </p>
            <ul className="text-xs text-muted-foreground space-y-1 list-disc pl-4">
              <li><strong>Đệm rủi ro:</strong> 8% Static ($400 trên $5K; $800 trên $10K), Daily DD 4% đo theo max(Balance, Equity) lúc 07:00 sáng VN (00:00 UTC).</li>
              <li><strong>Điểm mạnh:</strong> Chi phí hiệu dụng rẻ nhất ($5,50/$100 Static DD), <strong>không consistency ở 2-Step tiêu chuẩn</strong>, min rút chỉ $20 mỗi 10 ngày làm việc.</li>
              <li><strong>Cần nhớ:</strong> FAQ cấm mở/đóng lệnh (kể cả SL/TP tự khớp) trong ±2 phút quanh tin đỏ trên funded, và &gt;=50% lệnh phải giữ tối thiểu 60 giây.</li>
            </ul>
          </ArticleCard>
        </div>

        <ArticleSubheading title="Bốn quỹ CFD nhóm Tier 2: Vì sao chỉ nên chọn có điều kiện?" />
        <ArticleParagraph>
          Bốn quỹ <strong>Hola Prime</strong>, <strong>E8 Markets</strong>, <strong>IQ Capital CFD</strong> và <strong>The Trading Pit</strong> đều có lượng người dùng thật và vẫn đang trả thưởng, nhưng mỗi quỹ lại mang theo ít nhất một rào cản kỹ thuật khiến người đánh rau dưa vốn nhỏ phải tính toán rất kỹ:
        </ArticleParagraph>

        <ArticleCard className="p-0 overflow-hidden my-4">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Quỹ Tier 2</Table.Head>
                <Table.Head>Giá $5K / $10K</Table.Head>
                <Table.Head>Drawdown (FAQ)</Table.Head>
                <Table.Head>Cơ chế Payout</Table.Head>
                <Table.Head>Chỉ nên chọn khi...</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {TIER_2_CFD_ROWS.map((row) => (
                <Table.Row key={row.firm}>
                  <Table.Cell className="font-semibold text-foreground whitespace-nowrap">
                    {row.firm}
                  </Table.Cell>
                  <Table.Cell className="font-mono text-xs text-foreground">{row.cost5k10k}</Table.Cell>
                  <Table.Cell className="text-xs text-muted-foreground">{row.drawdown}</Table.Cell>
                  <Table.Cell className="text-xs text-muted-foreground">{row.payout}</Table.Cell>
                  <Table.Cell className="text-xs text-foreground">{row.fitWhen}</Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        </ArticleCard>
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 4: NHÁNH CRYPTO / PERPS 24/7                         */}
      {/* ============================================================ */}
      <ArticleSection
        id="nhom-crypto-nen-chon"
        title="Nhánh Crypto 24/7: Top 3 gói nên chọn (Breakout, Propr, HyroTrader) vs. CFT & Vest"
        subtitle="Giao dịch cuối tuần, rút USDC trực tiếp về ví không qua ngân hàng trung gian — nhưng khác biệt giữa 5 quỹ Crypto nằm ở minh bạch on-chain và hình học rủi ro."
        icon={CoinsIcon}
      >
        <ArticleParagraph>
          Nếu bạn bận làm giờ hành chính, chủ yếu giao dịch buổi tối hoặc cuối tuần và muốn nhận tiền qua ví <strong>USDC/USDT</strong> thay vì khai báo ngân hàng/Rise, nhánh quỹ Crypto là giải pháp rất gọn. Tuy nhiên, đòn bẩy và tốc độ giật râu của BTC/ETH/Altcoin khiến <strong>biên độ lỗ 3% (gói Turbo) trở thành cạm bẫy chết người</strong>. Hãy ưu tiên cấu hình <strong>5%–8% Static DD</strong> từ ba quỹ đứng đầu dưới đây.
        </ArticleParagraph>

        <ArticleCard className="p-0 overflow-hidden my-4">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Quỹ Crypto</Table.Head>
                <Table.Head>Hạ tầng &amp; Hậu thuẫn</Table.Head>
                <Table.Head>Giá $5K / $10K</Table.Head>
                <Table.Head>Hình học rủi ro</Table.Head>
                <Table.Head>Luật đặc thù (FAQ)</Table.Head>
                <Table.Head>Payout &amp; Kiểm chứng</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {CRYPTO_COMPARE_ROWS.map((row) => (
                <Table.Row key={row.firm}>
                  <Table.Cell className="font-semibold text-foreground whitespace-nowrap">
                    {row.firm}
                  </Table.Cell>
                  <Table.Cell className="text-xs text-muted-foreground">{row.backing}</Table.Cell>
                  <Table.Cell className="font-mono text-xs text-foreground">{row.entry5k10k}</Table.Cell>
                  <Table.Cell className="text-xs text-muted-foreground">{row.geometry}</Table.Cell>
                  <Table.Cell className="text-xs text-muted-foreground">{row.rules}</Table.Cell>
                  <Table.Cell className="text-xs text-foreground">{row.payout}</Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        </ArticleCard>

        <ArticleCallout
          variant="warning"
          title="3 chi tiết FAQ đắt giá ở nhánh Crypto mà bảng quảng cáo thường bỏ qua"
          icon={AlertTriangleIcon}
        >
          <p>
            <strong>1. Breakout Prop đã ngừng bán 2-Step cho người mua mới:</strong> Hiện chỉ mở 1-Step Classic ($45/$85), Pro ($33/$65) và Turbo ($20/$40). Lỗ ngày 3% reset lúc <strong>00:30 UTC (07:30 sáng VN)</strong> và đo trên cả lệnh đang mở. Hãy chọn <strong>Classic ($45)</strong> để có 6% Static DD thay vì ham rẻ Turbo $20 (chỉ 3% DD).
          </p>
          <p>
            <strong>2. Propr có cơ chế Full Profit Sweep:</strong> Dù minh bạch số 1 với $4,58M payout on-chain (trung vị 2h58m) và hỗ trợ bot/API, mỗi lần bấm rút trên Propr sẽ quét toàn bộ phần lãi vượt vốn gốc (tách 80% về ví bạn, 20% về quỹ) và đưa tài khoản về lại đúng vạch xuất phát.
          </p>
          <p>
            <strong>3. Crypto Fund Trader (CFT) tách bẫy Ascend và Break:</strong> Gói <em>Ascend</em> không cấp tài khoản funded dài hạn mà tự đóng sau Phase 2 để trả một phiếu học bổng cố định ($210 cho $5K; $420 cho $10K) và cấm tin ±2 phút. Trong khi đó gói <em>Break</em> bán phí vào rẻ nhưng thu thêm <strong>Activation Fee</strong> rất cao ($198–$328) sau khi bạn pass.
          </p>
        </ArticleCallout>
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 5: BỘ LỌC TƯƠNG TÁC & MÔ PHỎNG DÒNG TIỀN RAU DƯA     */}
      {/* ============================================================ */}
      <ArticleSection
        id="bo-loc-chon-goi-tuong-tac"
        title="Bộ lọc Chọn Quỹ & Mô phỏng Dòng tiền 'Rau Dưa' theo Ngân sách (Tương tác)"
        subtitle="Chọn đúng cỡ ví, thị trường quen tay và phong cách giao dịch của bạn để lấy ngay 2 đề xuất cụ thể kèm bảng tính quản trị rủi ro."
        icon={FilterIcon}
      >
        <ArticleParagraph>
          Thay vì phải tự nhớ hàng trăm thông số từ 17 trang FAQ, bạn chỉ cần chọn 3 tiêu chí sát nhất với tình hình hiện tại của mình bên dưới. Hệ thống sẽ trả về <strong>Top 2 gói phù hợp nhất</strong>, quy đổi ra chi phí hiệu dụng trên mỗi $100 Drawdown, mức rủi ro tối đa 0,5%/lệnh và dòng tiền ròng kỳ vọng khi đánh đều 3%–5%/tháng.
        </ArticleParagraph>

        <ArticleCard className="p-4 sm:p-5 space-y-5 my-5">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-2">
              <div className="font-mono text-xs uppercase tracking-wider text-muted-foreground">
                1. Ngân sách mỗi lần thi
              </div>
              <div className="flex flex-wrap gap-1.5">
                <Button
                  size="sm"
                  variant={budget === "under40" ? "default" : "outline"}
                  onClick={() => setBudget("under40")}
                >
                  Dưới $40 (&lt;1 tr)
                </Button>
                <Button
                  size="sm"
                  variant={budget === "mid45to100" ? "default" : "outline"}
                  onClick={() => setBudget("mid45to100")}
                >
                  $45–$100 (1,1–2,5 tr)
                </Button>
                <Button
                  size="sm"
                  variant={budget === "scale150to250" ? "default" : "outline"}
                  onClick={() => setBudget("scale150to250")}
                >
                  $150–$250 (3,8–6,4 tr)
                </Button>
              </div>
            </div>

            <div className="space-y-2">
              <div className="font-mono text-xs uppercase tracking-wider text-muted-foreground">
                2. Thị trường ưu tiên
              </div>
              <div className="flex flex-wrap gap-1.5">
                <Button
                  size="sm"
                  variant={market === "cfd" ? "default" : "outline"}
                  onClick={() => setMarket("cfd")}
                >
                  CFD Vàng / Forex (MT5)
                </Button>
                <Button
                  size="sm"
                  variant={market === "crypto" ? "default" : "outline"}
                  onClick={() => setMarket("crypto")}
                >
                  Crypto Perps 24/7
                </Button>
              </div>
            </div>

            <div className="space-y-2">
              <div className="font-mono text-xs uppercase tracking-wider text-muted-foreground">
                3. Tiêu chí ưu tiên nhất
              </div>
              <div className="flex flex-wrap gap-1.5">
                <Button
                  size="sm"
                  variant={style === "safe" ? "default" : "outline"}
                  onClick={() => setStyle("safe")}
                >
                  An toàn, ít luật
                </Button>
                <Button
                  size="sm"
                  variant={style === "cheap" ? "default" : "outline"}
                  onClick={() => setStyle("cheap")}
                >
                  Tối ưu phí mềm
                </Button>
                <Button
                  size="sm"
                  variant={style === "fast" ? "default" : "outline"}
                  onClick={() => setStyle("fast")}
                >
                  1 vòng / Rút nhanh
                </Button>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-2 border-t border-border">
            {[primaryPick, secondaryPick].map((pick, idx) => (
              <div
                key={`${pick.firm}-${pick.planName}`}
                className="rounded-xl border border-border bg-muted/30 p-4 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <Badge variant={idx === 0 ? "success" : "info"}>{pick.rank}</Badge>
                  <span className="font-mono text-xs font-semibold text-primary">
                    {formatUsd(pick.feeUsd)} ({pick.feeVndApprox})
                  </span>
                </div>
                <div>
                  <div className="text-xs font-mono text-muted-foreground">{pick.firm}</div>
                  <div className="font-serif text-base font-semibold text-foreground">
                    {pick.planName}
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs font-mono">
                  <div className="rounded-lg border border-border bg-card px-2.5 py-1.5">
                    <span className="text-muted-foreground block text-[11px]">Max Drawdown</span>
                    <span className="font-semibold text-foreground">
                      {pick.maxDdPct}% · {pick.maxDdType}
                    </span>
                  </div>
                  <div className="rounded-lg border border-border bg-card px-2.5 py-1.5">
                    <span className="text-muted-foreground block text-[11px]">Lỗ ngày / Reset VN</span>
                    <span className="font-semibold text-foreground">
                      {pick.dailyDdPct}% · {pick.resetVn}
                    </span>
                  </div>
                </div>
                <p className="text-xs leading-relaxed text-foreground">
                  <strong>Vì sao hợp:</strong> {pick.whyFit}
                </p>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  <strong>Lưu ý FAQ:</strong> {pick.watchOut}
                </p>
              </div>
            ))}
          </div>

          <div className="rounded-xl border border-border bg-card p-4 space-y-2">
            <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-primary">
              <CalculatorIcon className="h-3.5 w-3.5" />
              <span>Thông số vận hành đề xuất cho gói Ưu tiên 1 ({primaryPick.firm} · {formatUsd(primaryPick.accountSize)})</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
              <div>
                <div className="text-[11px] text-muted-foreground">Chi phí / $100 Max DD</div>
                <div className="font-mono text-base font-bold text-foreground tabular-nums">
                  ${primaryCostPer100Dd}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-muted-foreground">Rủi ro tối đa / lệnh (0,5%)</div>
                <div className="font-mono text-base font-bold text-foreground tabular-nums">
                  {formatUsd(primaryRiskPerTrade)}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-muted-foreground">Trần lỗ ngày tự khóa (50% DD)</div>
                <div className="font-mono text-base font-bold text-amber-600 dark:text-amber-400 tabular-nums">
                  {formatUsd(primarySelfDailyCap)}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-muted-foreground">Rau dưa net (3%–5%/tháng)</div>
                <div className="font-mono text-base font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                  {formatUsd(primaryNet3Pct)}–{formatUsd(primaryNet5Pct)}
                </div>
              </div>
            </div>
            <p className="text-xs text-muted-foreground pt-1">
              Ngưỡng rút tối thiểu của gói này là <strong>{formatUsd(primaryPick.minPayoutUsd)}</strong> (tỷ lệ chia {primaryPick.splitPct}%). Khi đạt mức lãi 3%–5%/tháng, bạn cần khoảng{" "}
              <strong>{primaryNet3Pct >= primaryPick.minPayoutUsd ? "1 chu kỳ (2–4 tuần)" : "2 chu kỳ tích lũy"}</strong> để nhận đủ khoản rút đầu tiên.
            </p>
          </div>
        </ArticleCard>

        <PropBudgetPayoutExpectancyChart />
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 6: DANH SÁCH ĐỎ 6 QUỸ TIER 3 CẦN TRÁNH               */}
      {/* ============================================================ */}
      <ArticleSection
        id="danh-sach-do-can-tranh"
        title="6 quỹ Tier 3 cần tránh khi vốn mỏng: Từ bẫy cap $100 tới MFF tái sinh & UZO 2026"
        subtitle="Tiền túi eo hẹp thì càng không có dư địa để đánh cược vào các quỹ thiếu minh bạch, mới mở lại hoặc gài trần rút tiền."
        icon={ShieldAlertIcon}
      >
        <ArticleParagraph>
          Trong danh sách 17 kênh Discord, có tới <strong>6 cái tên</strong> tạo cảm giác rất hấp dẫn nhờ quảng cáo phí siêu rẻ hoặc tên tuổi cũ, nhưng khi mở đúng trang FAQ và hồ sơ vận hành tháng 12/2026 thì lộ ra những rủi ro không đáng đánh đổi:
        </ArticleParagraph>

        <ArticleCard className="p-0 overflow-hidden my-4">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Quỹ cần tránh</Table.Head>
                <Table.Head>Mồi hút khách</Table.Head>
                <Table.Head>Sự thật trong FAQ &amp; Hồ sơ 12/2026</Table.Head>
                <Table.Head>Lý do loại trừ</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {RED_FLAG_ROWS.map((row) => (
                <Table.Row key={row.firm}>
                  <Table.Cell className="font-semibold text-foreground whitespace-nowrap">
                    {row.firm}
                  </Table.Cell>
                  <Table.Cell className="text-xs text-muted-foreground">{row.bait}</Table.Cell>
                  <Table.Cell className="text-xs text-foreground">{row.faqFact}</Table.Cell>
                  <Table.Cell className="text-xs font-medium text-rose-600 dark:text-rose-400">
                    {row.verdict}
                  </Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        </ArticleCard>

        <ArticleQuote
          quote="Một trader vốn nhỏ thua lỗ nặng nhất không phải lúc bị cháy một tài khoản $39, mà là lúc dồn 3 tuần kỷ luật để pass một quỹ lạ rồi nhận email từ chối payout vì 'vi phạm rủi ro nội bộ' hoặc phát hiện trần rút chỉ có $85 sau phí."
          context="Charterm Research Desk · Kiểm chứng FAQ 17 Quỹ Prop (12/2026)"
        />
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 7: LỘ TRÌNH LẤY MỠ NÓ RÁN NÓ & 5 NGUYÊN TẮC          */}
      {/* ============================================================ */}
      <ArticleSection
        id="chien-thuat-giu-tai-khoan-kiem-rau-dua"
        title="Lộ trình 'lấy mỡ nó rán nó' ($5K -> $10K -> $25K) & 5 nguyên tắc giữ tài khoản"
        subtitle="Cách biến 1 triệu VNĐ ban đầu thành hệ thống tài khoản $10K–$25K kiếm rau dưa đều mà không phải nạp thêm tiền túi."
        icon={TrendingUpIcon}
      >
        <ArticleParagraph>
          Sai lầm lớn nhất của người có ngân sách ~5 triệu VNĐ là dồn trọn một cục vào 1 tài khoản $25K ngay từ lần đầu. Cháy một phát là mất sạch vốn lẫn tâm lý. Thay vào đó, hãy vận hành theo <strong>lộ trình 3 tầng "lấy mỡ nó rán nó"</strong>:
        </ArticleParagraph>

        <ArticleImage
          src="/images/blog/chon-quy-prop-firm-vua-tui-tien-kiem-rau-dua-2026/lo-trinh-3-tang-ngan-sach-kiem-rau-dua.jpg"
          alt="Lộ trình 3 tầng nâng cỡ tài khoản Prop Firm bằng tiền payout từ 5K lên 10K và 25K"
          caption="Chiến lược nâng cấp cỡ tài khoản bằng chính tiền rút thưởng: dùng $39–$45 mua bước đệm đầu tiên, dùng payout đầu tiên hoàn vốn túi và mua tài khoản $10K thứ hai để phân tán rủi ro đối tác."
        />

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 my-4">
          <ArticleCard className="p-4 space-y-1.5">
            <div className="flex items-center gap-2 font-mono text-xs text-primary">
              <WalletIcon className="h-3.5 w-3.5" />
              <span>TẦNG 1 · VỐN TÚI ($35–$45)</span>
            </div>
            <div className="font-serif font-semibold text-foreground">
              1 tài khoản $5K làm máy in học phí
            </div>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Chọn <strong>The5ers Classic $5K ($39)</strong> hoặc <strong>Breakout Classic $5K ($45)</strong> (hoặc Maven 2-Step $5K $22). Mục tiêu duy nhất: chứng minh bạn pass và rút được <strong>payout đầu tiên $150–$200</strong>.
            </p>
          </ArticleCard>

          <ArticleCard className="p-4 space-y-1.5">
            <div className="flex items-center gap-2 font-mono text-xs text-primary">
              <AwardIcon className="h-3.5 w-3.5" />
              <span>TẦNG 2 · TIỀN QUỸ ($0 VỐN TÚI)</span>
            </div>
            <div className="font-serif font-semibold text-foreground">
              Lấy Payout 1 mua FTMO / 5ers $10K
            </div>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Khi rút về $200 net từ tài khoản $5K: cất lại $40 hoàn vốn túi ban đầu, trích <strong>$62–$89</strong> mua 1 gói <strong>FTMO 2-Step $10K</strong>, phần dư ~$70–$90 bỏ túi tiêu rau dưa. Lúc này rủi ro tiền túi bằng 0.
            </p>
          </ArticleCard>

          <ArticleCard className="p-4 space-y-1.5">
            <div className="flex items-center gap-2 font-mono text-xs text-primary">
              <TrendingUpIcon className="h-3.5 w-3.5" />
              <span>TẦNG 3 · DÒNG TIỀN ĐỀU ($15K–$35K)</span>
            </div>
            <div className="font-serif font-semibold text-foreground">
              Vận hành song song 2 quỹ độc lập
            </div>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Giữ song song 2 tài khoản ở 2 quỹ Tier 1 (ví dụ FTMO $10K + The5ers $5K/$10K hoặc thêm Breakout $10K). Chỉ cần mỗi tài khoản đều tay <strong>3%–4%/tháng</strong> là đủ tạo dòng tiền phụ bền bỉ mà không chịu áp lực.
            </p>
          </ArticleCard>
        </div>

        <ArticleSubheading title="5 nguyên tắc sống sót bắt buộc để không cháy tài khoản rau dưa" />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 my-4">
          <ArticleCard className="p-4 space-y-1">
            <div className="font-semibold text-sm text-foreground">1. Rủi ro cố định 0,4%–0,5% mỗi lệnh</div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Trên $5K là <strong>$20–$25/lệnh</strong>; trên $10K là <strong>$40–$50/lệnh</strong>. Với mức này, bạn phải thua liên tiếp 20 lệnh mới chạm sàn 10% Static DD — dư sức sống qua mọi chuỗi nhiễu thị trường.
            </p>
          </ArticleCard>
          <ArticleCard className="p-4 space-y-1">
            <div className="font-semibold text-sm text-foreground">2. Tự khóa lỗ ngày ở mức 50% Daily DD của quỹ</div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Quỹ cho lỗ ngày 5% thì tự chốt trần <strong>2%–2,5%</strong> (thua 2 lệnh nghỉ luôn phiên đó); quỹ Crypto cho 3% thì tự chốt <strong>1,5%</strong>. Tuyệt đối không để một ngày tilt xóa sạch công sức 2 tuần.
            </p>
          </ArticleCard>
          <ArticleCard className="p-4 space-y-1">
            <div className="font-semibold text-sm text-foreground">3. Nhớ đúng đồng hồ Reset theo giờ Việt Nam (mùa đông)</div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              <strong>05:00 sáng VN:</strong> The5ers, E8 Markets, Hola Prime · <strong>06:00 sáng VN:</strong> FTMO · <strong>07:00 sáng VN:</strong> Maven, Propr, HyroTrader · <strong>07:30 sáng VN:</strong> Breakout. Tránh giữ lệnh lỗ thả nổi lớn đi qua giờ reset vì spread giãn mạnh.
            </p>
          </ArticleCard>
          <ArticleCard className="p-4 space-y-1">
            <div className="font-semibold text-sm text-foreground">4. Tránh hẳn cửa sổ tin đỏ ±5 phút ở mọi quỹ</div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Dù luật ghi ±2 phút (The5ers, FTMO Standard, Maven) hay ±5 phút (E8), hãy đặt thói quen chung là đóng hoặc không mở mới lệnh quanh CPI, NFP, FOMC ±5 phút — vừa tránh vi phạm, vừa tránh trượt giá SL Vàng.
            </p>
          </ArticleCard>
        </div>

        <ArticleCallout
          variant="success"
          title="5. Quy tắc chia ngân sách 1/3 khi bắt đầu"
          icon={ClockIcon}
        >
          <p>
            Nếu tổng số tiền bạn sẵn sàng chi cho Prop Firm là <strong>$120 (~3 triệu VNĐ)</strong>, đừng mua một gói $120. Hãy mua một gói <strong>$35–$45</strong> và giữ lại <strong>$75–$85</strong> làm hai mạng dự phòng (hoặc chờ pass xong dùng mua gói thứ hai). Có mạng dự phòng trong ví làm giảm đáng kể áp lực tâm lý khi vào lệnh.
          </p>
        </ArticleCallout>
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 8: CHỐT CHỌN TRONG 30 GIÂY, CHECKLIST & NGUỒN        */}
      {/* ============================================================ */}
      <ArticleSection
        id="checklist-va-ket-luan"
        title="Chốt chọn trong 30 giây, Checklist 7 bước đọc FAQ & Nguồn đối chiếu 17 quỹ"
        subtitle="Bảng tóm gọn hành động ngay theo 4 chân dung phổ biến nhất và danh sách nguồn FAQ chính thức để tự kiểm tra lại trước lúc thanh toán."
        icon={BookOpenIcon}
      >
        <ArticleCard className="p-0 overflow-hidden my-4">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Chân dung &amp; Ngân sách</Table.Head>
                <Table.Head>Lựa chọn số 1</Table.Head>
                <Table.Head>Phương án thay thế</Table.Head>
                <Table.Head>Kỳ vọng rau dưa (3%–5%)</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {QUICK_VERDICT_ROWS.map((row) => (
                <Table.Row key={row.profile}>
                  <Table.Cell className="font-semibold text-foreground">{row.profile}</Table.Cell>
                  <Table.Cell className="font-medium text-emerald-700 dark:text-emerald-400">
                    {row.pick}
                  </Table.Cell>
                  <Table.Cell className="text-xs text-muted-foreground">{row.backup}</Table.Cell>
                  <Table.Cell className="font-mono text-xs text-foreground">
                    {row.targetMonthly}
                  </Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        </ArticleCard>

        <ArticleSubheading title="Checklist 7 bước bắt buộc kiểm tra trên FAQ trước khi quẹt thẻ" />
        <div className="space-y-2 my-4">
          {[
            "Kiểm tra lại Max Drawdown là Static (tĩnh) hay Trailing (chạy theo equity/balance) — ưu tiên Static cho người mới.",
            "Xác nhận công thức Daily Drawdown đo trên Balance đầu ngày hay max(Balance, Equity) và quy đổi sang giờ Việt Nam.",
            "Tìm cụm từ 'Consistency Rule' hoặc 'Best Day Rule' trong FAQ của đúng gói sắp mua (nhiều quỹ miễn ở 2-Step nhưng gài ở 1-Step/Instant).",
            "Kiểm tra có phí ẩn sau khi pass (Activation Fee) hay trần rút tiền (Payout Cap) ở 1–2 lần rút đầu hay không.",
            "Đọc rõ ngưỡng rút tối thiểu (Min Payout) và phí rút (0% ở FTMO/Propr/Breakout so với 3,5% ở The5ers hoặc $19,90 + 2,49% ở UZO).",
            "Xác nhận luật tin tức (±2 phút hay ±5 phút, có tính lệnh chạm SL/TP tự động như Maven không) và thời gian giữ lệnh tối thiểu (15s–120s).",
            "Kiểm tra danh sách quốc gia hạn chế KYC đối với Việt Nam (ví dụ E8 Markets giới hạn trần $200K và cấm mảng CME Futures cho VN).",
          ].map((item, index) => (
            <div
              key={item}
              className="flex items-start gap-2.5 rounded-lg border border-border bg-muted/30 px-3.5 py-2.5 text-xs sm:text-sm text-foreground"
            >
              <CheckCircle2Icon className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
              <span>
                <strong className="font-mono mr-1.5">0{index + 1}.</strong>
                {item}
              </span>
            </div>
          ))}
        </div>

        <ArticleSubheading title="Nguồn FAQ & Tài liệu chính thức đã đối chiếu (04/12/2026)" />
        <ArticleCard className="p-0 overflow-hidden my-4">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Quỹ</Table.Head>
                <Table.Head>Cổng FAQ / Rulebook gốc</Table.Head>
                <Table.Head>Nội dung đã kiểm chứng</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {FAQ_SOURCES.map((src) => (
                <Table.Row key={src.firm}>
                  <Table.Cell className="font-semibold text-foreground whitespace-nowrap">
                    {src.firm}
                  </Table.Cell>
                  <Table.Cell className="font-mono text-xs text-primary">
                    <a
                      href={src.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="underline underline-offset-2 hover:opacity-80"
                    >
                      {src.url}
                    </a>
                  </Table.Cell>
                  <Table.Cell className="text-xs text-muted-foreground">{src.note}</Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        </ArticleCard>
      </ArticleSection>
    </BlogArticleShell>
  );
}
