"use client";

import { useState } from "react";
import {
  AlertTriangleIcon,
  AwardIcon,
  BookOpenIcon,
  CalculatorIcon,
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
  ArticleDivider,
  ArticleEpigraph,
  ArticleImage,
  ArticleKeyFacts,
  ArticleList,
  ArticleParagraph,
  ArticlePillarCard,
  ArticleQuote,
  ArticleSection,
  ArticleSubheading,
  BlogArticleShell,
  type ArticleKeyFactItem,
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
    label: "Tư duy rau dưa & Chi phí / $100 DD",
    icon: ScaleIcon,
    cat: "Tư duy & Toán học",
  },
  {
    id: "ban-do-phan-tang-17-quy",
    label: "Phân tầng FAQ 17 quỹ CFD & Crypto",
    icon: LayersIcon,
    cat: "17 Quỹ (12+5)",
  },
  {
    id: "nhom-cfd-nen-chon",
    label: "Nhánh CFD: Top 3 Tier 1 & 4 Tier 2",
    icon: ShieldCheckIcon,
    cat: "CFD / Forex",
  },
  {
    id: "nhom-crypto-nen-chon",
    label: "Nhánh Crypto 24/7: 3 chọn & 2 tránh",
    icon: CoinsIcon,
    cat: "Crypto / Perps",
  },
  {
    id: "bo-loc-chon-goi-tuong-tac",
    label: "Bộ lọc ngân sách & dòng tiền",
    icon: FilterIcon,
    cat: "Công cụ chọn gói",
  },
  {
    id: "danh-sach-do-can-tranh",
    label: "6 quỹ Tier 3 cần tránh khi vốn mỏng",
    icon: ShieldAlertIcon,
    cat: "Danh sách đỏ",
  },
  {
    id: "chien-thuat-giu-tai-khoan-kiem-rau-dua",
    label: "Lộ trình $5K -> $25K & 5 nguyên tắc",
    icon: TrendingUpIcon,
    cat: "Vận hành",
  },
  {
    id: "checklist-va-ket-luan",
    label: "Chốt nhanh, Checklist 7 bước & nguồn",
    icon: BookOpenIcon,
    cat: "Tổng kết & Nguồn",
  },
];

/* ------------------------------------------------------------------ */
/* Verified FAQ & Help Center Data (Audited Nov–Dec 2026)             */
/* ------------------------------------------------------------------ */

const KEY_FACTS: readonly ArticleKeyFactItem[] = [
  { value: "17 Quỹ", label: "12 CFD + 5 Crypto, rà soát FAQ 12/2026", tone: "accent" },
  { value: "$35–$89", label: "Điểm ngọt cỡ $5K–$10K Static DD" },
  { value: "$5,50–$8,90", label: "Phí trên mỗi $100 Max Static DD" },
  { value: "3%–5%", label: "Lãi tháng mục tiêu ($120–$400 net)" },
  { value: "6 Quỹ tránh", label: "Tier 3 rủi ro cao hoặc thiếu payout", tone: "danger" },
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
    faqVerdict: "Số 1 dưới $40: không consistency, Trustpilot 4,8/5, scaling tốt",
  },
  {
    name: "FTMO",
    market: "CFD / Forex",
    tier: "Tier 1",
    entryPrice: "2-Step $10K $89 (sale ~$62) · $25K $250 (sale ~$199)",
    drawdown: "10% Static · Daily 5% khoản $ cố định (06:00 VN)",
    keyTrap: "4 ngày trade tối thiểu · 1-Step có EOD trailing + 50% consistency",
    faqVerdict: "Ổn định nhất 11 năm: phí rút $0, min rút $20, luật sạch",
  },
  {
    name: "Maven Trading",
    market: "CFD / Forex",
    tier: "Tier 1",
    entryPrice: "2-Step $2K $19 · $5K $22 · $10K $44 (1-Step $15–$37)",
    drawdown: "2-Step: 8% Static · Daily 4% (07:00 VN) · 1-Step: 5% Trailing",
    keyTrap: "Funded cấm tin ±2p (gồm khớp SL/TP) · 50% lệnh giữ >=60 giây",
    faqVerdict: "Rẻ nhất trên mỗi $100 Static DD ($5,50); chọn 2-Step, tránh Instant/Mini",
  },
  {
    name: "Breakout Prop",
    market: "Crypto / Perps",
    tier: "Tier 1",
    entryPrice: "1-Step Classic $5K $45 / $10K $85 · Pro $33 · Turbo $20",
    drawdown: "Static 6% (Classic) / 5% (Pro) / 3% (Turbo) · Daily 3% (07:30 VN)",
    keyTrap: "2-Step đã ngừng bán · Daily 3% đo equity mở · Min rút $50 USDC",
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
    faqVerdict: "API Bybit/BloFin thật, dùng thử 7 ngày miễn phí; One-Step đệm rộng 8%",
  },
  {
    name: "Hola Prime",
    market: "CFD / Forex",
    tier: "Tier 2",
    entryPrice: "2-Step $5K ~$53–$59 · $10K ~$89–$109 (chưa giảm giá)",
    drawdown: "2-Step: 10% Static · Daily 5% · 1-Step Prime: 6% Static",
    keyTrap: "Split theo chu kỳ rút (14 ngày 80%, 30 ngày 95%); phí rút ~2,5%",
    faqVerdict: "Duyệt rút 1 giờ (TP 4,5/5); hợp cần rút nhanh nhưng $5K đắt hơn 5ers",
  },
  {
    name: "E8 Markets",
    market: "CFD / Forex",
    tier: "Tier 2",
    entryPrice: "E8 Pro $5K $32 / $10K $68 · E8 One $5K $48 / $10K $88",
    drawdown: "One: 6% Dynamic · Pro: 8% Static (khóa sau Payout 1) · Classic: 4% Static",
    keyTrap: "E8 One dính 40% Best Day; E8 Pro dính Cap 2%/ngày + giữ 50% buffer; ẩn TP",
    faqVerdict: "1-Phase rẻ nhưng nhiều luật phụ; Trustpilot đang treo cờ xóa fake review",
  },
  {
    name: "IQ Capital CFD",
    market: "CFD / Forex",
    tier: "Tier 2",
    entryPrice: "Core / Flex / Rapid / Instant ($5K–$200K)",
    drawdown: "EoD Trailing Drawdown · Max Position Loss 0,5% (3 Strikes)",
    keyTrap: "Consistency 30% · Rút 50% + 50% lãi mới · Giữ >=15s · Inactivity 8 ngày",
    faqVerdict: "Chia 90/10 phẳng, trả nhanh (~3h), nhưng luật 0,5%/lệnh gắt khi đánh Vàng",
  },
  {
    name: "The Trading Pit",
    market: "CFD / Forex",
    tier: "Tier 2",
    entryPrice: "CFD Prime $5K ~$49 · $10K ~$99",
    drawdown: "Static 6%–8% · Daily EOD 3%–4% (chốt 16:15 CT)",
    keyTrap: "Cấm micro-scalping <10–15s · Soi lot consistency chặt · Min rút $100",
    faqVerdict: "Lâu năm (2022) nhưng giá $5K–$10K đắt hơn 5ers/Maven và ít linh hoạt",
  },
  {
    name: "Crypto Fund Trader",
    market: "Crypto / Perps",
    tier: "Tier 2",
    entryPrice: "1-Phase $5K ~$40 · 2-Phase $5K ~$58 (MT5 / Bybit)",
    drawdown: "2-Phase: 10% Static, Daily 5% · 1-Phase: 6%/5%/3% Static",
    keyTrap: "Gói Break thu Activation Fee cao ($198+); Ascend trả học bổng 1 lần rồi đóng",
    faqVerdict: "Hợp người buộc dùng MT5 đánh Crypto; rút chậm hơn Breakout/Propr",
  },
  {
    name: "My Forex Funds",
    market: "CFD / Forex",
    tier: "Tier 3",
    entryPrice: "Evolution 1/2-Step · Accelerated $2K từ $99",
    drawdown: "Evolution 1-Step: 6% Static, Daily 3% · Partner/Intern Strikes",
    keyTrap: "Tái sinh 23/11/2026 dưới chủ mới Dubai · Split 70% · Cấm giữ qua tuần",
    faqVerdict: "Chưa đủ lịch sử payout sau vụ CFTC 2023, nên tránh làm chuột bạch",
  },
  {
    name: "UZO",
    market: "CFD / Forex",
    tier: "Tier 3",
    entryPrice: "Instant $5K từ $41 · 1-Step / 2-Step / Flex",
    drawdown: "Trailing 5%–6% (Instant/Standard) · Daily 3%–4% (07:00 VN)",
    keyTrap: "Best Day 20% (Standard) · Phí rút $19,90 + 2,49% · Mới mở giữa 2026",
    faqVerdict: "Pháp nhân EonStrategy (Dubai) còn non; phí cố định ăn mòn lãi nhỏ",
  },
  {
    name: "Next Level Funded",
    market: "CFD / Forex",
    tier: "Tier 3",
    entryPrice: "Instant Flex $10K $9,90 · Instant Crown $5K $49",
    drawdown: "4% Trailing · Crown giới hạn lỗ thả nổi tổng chỉ 1% vốn gốc",
    keyTrap: "Flex $9,90 khóa trần rút 1 lần $100 (trừ $15 = $85) rồi đóng TK",
    faqVerdict: "Bẫy giá mồi điển hình (TP ~2,9/5) + giữ >=2 phút + 15% consistency",
  },
  {
    name: "Funding Traders",
    market: "CFD / Forex",
    tier: "Tier 3",
    entryPrice: "$5K ~$39–$79 · $10K ~$59–$119",
    drawdown: "Static (2-Step Pro) / Trailing (1-Step Pro) · Daily 3%–5%",
    keyTrap: "Chu kỳ rút 21 ngày · Cap 30% lãi tin · Nhiều vụ RMG hủy payout",
    faqVerdict: "Rủi ro đối tác cao ở khâu duyệt rút dù marketing rẻ, nên bỏ qua",
  },
  {
    name: "Equity Edge",
    market: "CFD / Forex",
    tier: "Tier 3",
    entryPrice: "$2,5K / $5K / $10K giá mềm theo mã giảm giá",
    drawdown: "Trailing DD trên 1-Step/Instant · Safety buffer 3%",
    keyTrap: "Consistency 15% · Review thủ công 3 ngày · Tranh chấp rút lớn",
    faqVerdict: "Nặng marketing influencer; luật 15% làm chậm tiến độ rút rau dưa",
  },
  {
    name: "Vest Markets",
    market: "Crypto / Perps",
    tier: "Tier 3",
    entryPrice: "Silver $5K $40 (Bespoke $90) · Instant $500 từ $10",
    drawdown: "6% Static · Daily 3% (Instant 4% Static)",
    keyTrap: "Cấm API/bot · Không bảng payout công khai · Mâu thuẫn đòn bẩy 5x–100x",
    faqVerdict: "Thiếu bằng chứng chi trả độc lập & có 3 sự cố giá 2026; thua xa Propr/Breakout",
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
      whyFit: "Không luật consistency, 10% Static DD ($500) dễ thở cho vốn nhỏ, Trustpilot 4,8/5, hoàn phí khi lên Pro.",
      watchOut: "Cần 3 ngày lãi >=0,5%/phase, cấm đặt/khớp lệnh ±2 phút quanh tin đỏ, min rút $150 (3,5% phí rút).",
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
      whyFit: "Tiết kiệm thêm $4 so với Classic, vẫn giữ 10% Static DD ($500) và uy tín payout cao.",
      watchOut: "Vòng 1 phải kéo tới 10% thay vì 8% (thêm 2% mục tiêu chỉ để bớt $4), nên Classic $39 vẫn đáng hơn.",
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
      whyFit: "Chi phí hiệu dụng rẻ nhất ngành CFD ($5,50/$100 Static DD), không consistency ở 2-Step thường, min rút $20 mỗi 10 ngày làm việc.",
      watchOut: "Tránh tin đỏ ±2 phút trên tài khoản funded (kể cả lệnh chạm SL/TP tự động) và giữ >=50% lệnh trên 60 giây.",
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
      whyFit: "Phí dưới 500K VNĐ để làm quen quy trình quỹ Tier 1 trước khi nâng lên $5K–$10K.",
      watchOut: "Min rút $150 tương đương 7,5% lãi gộp trên $2,5K mới đủ 1 lượt rút, hợp luyện tay hơn rút đều.",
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
      whyFit: "1 vòng thi 8% với Static DD 8% giá $32, không Best Day Rule và rút hằng ngày khi có lãi.",
      watchOut: "Daily DD hẹp (2,5% = $125), xóa lãi vượt 2%/ngày, rút 50% (giữ 50% buffer), Trustpilot E8 đang bị ẩn điểm.",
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
      whyFit: "1 vòng giá $19, min rút $20; hợp trader scalping quen đánh 1 pha ngắn.",
      watchOut: "5% Trailing theo đỉnh equity dễ quét cháy khi lãi quay đầu; đa số người mới nên thêm $3 lấy 2-Step Static.",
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
      whyFit: "Hậu thuẫn Kraken, không ngày tối thiểu, không consistency, rút USDC 24/7. An toàn hơn gói Turbo $20 (3% DD).",
      watchOut: "Thêm $12 ($45) lên Breakout Classic sẽ có 6% Static DD và mục tiêu hạ từ 12% xuống 10%.",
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
      whyFit: "Vé vào rẻ nhất nhóm Crypto ($9), chạy trên Bybit/BloFin thật, có dùng thử miễn phí 7 ngày.",
      watchOut: "Bắt buộc đặt SL mọi lệnh, có luật 40%/ngày ở vòng thi và không hoàn phí $9.",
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
      whyFit: "Chỉ 230K VNĐ cho tài khoản Crypto Perps nghiêm túc, min rút $25 phần trader về ví USDT/USDC trong 24h.",
      watchOut: "Đệm lỗ tối đa chỉ $125 (lỗ ngày $75), cần chia rủi ro nhỏ (~$12/lệnh) để chịu râu nến BTC.",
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
      watchOut: "Tỷ lệ Target/DD = 3,0x (kiếm 9%, chỉ sai tối đa 3% = $150), không hợp người mới.",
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
      whyFit: "Đánh 1 pha có thể pass ngay trong ngày nếu đúng sóng, không consistency, rút theo yêu cầu 24/7.",
      watchOut: "Lỗ ngày 3% ($150) tính cả lệnh đang mở lúc 00:30 UTC, tránh giữ lệnh quá khổ qua giờ đóng nến.",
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
      whyFit: "Hỗ trợ API/Bot Python/JS, rút USDC on-chain trung vị 2h58m, min rút chỉ $20.",
      watchOut: "Đệm DD chỉ 3% ($150); pass rate toàn nền tảng Propr ~14,05%, nên cân nhắc Classic $60 (6% DD).",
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
      whyFit: "Điểm ngọt ổn định dài hạn: 11 năm payout, phí rút $0, min rút $20, lỗ ngày $500 cố định dễ tính lot Vàng.",
      watchOut: "Cần tối thiểu 4 ngày giao dịch mỗi vòng; Standard Funded né tin đỏ ±2 phút (Swing được miễn nhưng đòn bẩy 1:30).",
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
      whyFit: "Rẻ hơn FTMO niêm yết, vòng 1 nhẹ hơn (8% thay vì 10%), chia lãi tăng dần tới 100%, scaling rộng.",
      watchOut: "Cần 3 ngày lãi >=0,5% và phí rút 3,5% nếu rút tiền mặt/crypto thay vì Hub Credits.",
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
      whyFit: "Giá $44 cho cỡ $10K Static DD $800; lãi đều 4%/tháng rút $320 net (~8 tr VNĐ), hoàn phí ở lần rút thứ 3.",
      watchOut: "Lỗ ngày 4% ($400) chặt hơn FTMO/The5ers ($500); tuân thủ cửa sổ tin đỏ ±2 phút và giữ >=60 giây.",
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
      whyFit: "Thêm $34 so với Maven đổi lấy thêm $200 đệm Static DD, thêm $100 lỗ ngày và uy tín payout cao hơn.",
      watchOut: "Min rút $150 nên trên $10K cần đạt ~1,9% lãi gộp (chính xác 1,875%) mới đủ 1 lượt rút.",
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
      whyFit: "Thi 1 vòng, không yêu cầu ngày tối thiểu, chia thẳng 90% và hưởng độ tin cậy chi trả của FTMO.",
      watchOut: "Có 50% consistency và 10% EOD Trailing không khóa ở vốn gốc (rút sạch lãi có thể kéo sàn sát balance).",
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
      whyFit: "Xử lý payout trong 1 giờ, dòng Prime cho trade tin đỏ cả vòng thi lẫn funded, Trustpilot 4,5/5.",
      watchOut: "Tránh chọn On-Demand (dính consistency 20%–40%); rút nhiều lần mất phí xử lý ~2,5%.",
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
      whyFit: "Cân bằng nhất ở $10K Crypto: Kraken hậu thuẫn, 1 vòng 10%, 6% Static DD, 0 min days, 0 consistency, rút USDC 24/7.",
      watchOut: "Daily loss 3% ($300) đo cả floating PnL lúc 00:30 UTC; giữ rủi ro mỗi lệnh ở mức 0,5% ($50).",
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
      whyFit: "Tỷ lệ Target/DD rộng nhất nhánh Crypto (1,25x), nối API Bybit/BloFin và hoàn phí $69 ở lần rút đầu.",
      watchOut: "Bắt buộc đặt SL, Eval giới hạn 40%/ngày (tối đa 4%/ngày tính vào target), trần mỗi lần rút là 5% vốn gốc ($250).",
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
      watchOut: "Nâng lên 90% profit split phải mua add-on lúc thanh toán; nên giữ mặc định 80% để tiết kiệm.",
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
      whyFit: "Đệm lỗ ngang quỹ CFD chuẩn (10% Static / 5% Daily) trên 700+ cặp USDT perp và hoàn lại $59 khi rút lần 1.",
      watchOut: "Cần 4 ngày trade tối thiểu mỗi vòng và không được mở lệnh thiếu SL.",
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
      whyFit: "Rút USDC on-chain trung vị 2h58m, tra được tx hash công khai, đánh cả Vàng/FX/Crypto 24/7 trên Hyperliquid, hỗ trợ Bot/API.",
      watchOut: "Cơ chế Full Profit Sweep quét toàn bộ lãi vượt vốn gốc mỗi lần rút và giới hạn tối đa 6 lệnh mở.",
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
      whyFit: "Lỗ ngày $1.250 chịu tốt biên độ XAUUSD (~$108/ngày); lãi 3%/tháng rút $600 net (~15 tr VNĐ).",
      watchOut: "Nên chia thành 2 tài khoản $10K khác quỹ nếu chưa từng rút payout trên $5K–$10K.",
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
      whyFit: "Rủi ro đối tác thấp nhất khi dòng tiền lên $500–$1.000/tháng; phí rút $0 giữ trọn phần chia.",
      watchOut: "Chờ đợt sale chính hãng (~$199) thay vì mua giá gốc $250 nếu chưa gấp.",
    },
  ],
  scale150to250_cfd_cheap: [
    {
      rank: "Ưu tiên 1",
      firm: "FTMO + The5ers",
      planName: "Combo: FTMO $10K ($89) + The5ers $10K ($78)",
      accountSize: 20000,
      feeUsd: 167,
      feeVndApprox: "~4,3 triệu VNĐ",
      maxDdPct: 10,
      maxDdType: "Static ($2.000 tổng)",
      dailyDdPct: 5,
      splitPct: 80,
      minPayoutUsd: 20,
      resetVn: "05:00 (5ers) & 06:00 (FTMO)",
      whyFit: "Rẻ hơn 1 gói $25K đơn lẻ, giảm 50% rủi ro đối tác và luân phiên chờ payout thuận tiện.",
      watchOut: "Không đánh lệnh đối ứng (reverse hedging) giữa hai tài khoản và nhớ lệch 1 giờ reset sáng VN.",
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
      whyFit: "Giữ sẵn vốn dự phòng thi lại nếu gặp chuỗi thua ngoài ý muốn.",
      watchOut: "Luôn chừa ít nhất 50% ngân sách làm quỹ dự phòng thay vì dồn hết vào 1 lượt thi.",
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
      whyFit: "Chia 90% ngay từ payout đầu, không ngày tối thiểu, đáng cân nhắc trong đợt sale $159.",
      watchOut: "Có 50% consistency và sàn EOD Trailing không khóa ở vốn gốc; luôn chừa 3%–4% đệm khi rút.",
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
      whyFit: "1 vòng $25K dưới $150, duyệt rút trung vị 11h qua Rise/WorkMarket.",
      watchOut: "Cân nhắc cờ cảnh báo Trustpilot 12/2026, lỗ ngày 2,5% ($625) và xóa lãi vượt 2%/ngày của E8 Pro.",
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
      whyFit: "10% Static ($2.500) trên Bybit/BloFin chịu biến động BTC/ETH tốt và hoàn lại $249 ở lần rút đầu.",
      watchOut: "Trần mỗi lượt rút 5% vốn gốc ($1.250), muốn rút hơn phải chia nhiều đợt.",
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
      whyFit: "Không consistency, không trần rút theo % mỗi lượt, rút USDC 24/7 theo nhu cầu.",
      watchOut: "Lỗ ngày 3% ($750) đo theo equity mở; nên hạ rủi ro còn 0,4%/lệnh ($100).",
    },
  ],
  scale150to250_crypto_cheap: [
    {
      rank: "Ưu tiên 1",
      firm: "Breakout + Propr",
      planName: "Combo: Breakout Classic $10K ($85) + Propr Classic $10K ($115)",
      accountSize: 20000,
      feeUsd: 200,
      feeVndApprox: "~5,15 triệu VNĐ",
      maxDdPct: 6,
      maxDdType: "Static ($1.200 tổng)",
      dailyDdPct: 3,
      splitPct: 80,
      minPayoutUsd: 20,
      resetVn: "07:00 (Propr) & 07:30 (Breakout)",
      whyFit: "Phân tán trên 2 hạ tầng độc lập: Kraken + on-chain Hyperliquid có API.",
      watchOut: "Cả hai đều có lỗ ngày 3%; tránh mở nhiều vị thế altcoin tương quan cao cùng lúc.",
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
      whyFit: "Rẻ hơn Classic $25K ($275) tới $90, giữ đủ quyền API/bot và rút on-chain ~3 giờ.",
      watchOut: "Mục tiêu 12% trên đệm 5% (tỷ lệ 2,40x); chỉ nên chọn khi có backtest dương rõ ràng.",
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
      whyFit: "1 vòng không min days, đánh cả Crypto lẫn Vàng/Chỉ số 24/7 trên Hyperliquid, USDC về ví trong vài giờ.",
      watchOut: "Full Profit Sweep quét sạch phần lãi dư mỗi lần rút; nên chốt rõ nhịp rút.",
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
      whyFit: "Phí gọn $160, không ngày tối thiểu, không consistency, rút USDC 24/7.",
      watchOut: "Target 12% đòi hỏi giữ kỷ luật R:R >= 2:1 thay vì đánh gấp thếp.",
    },
  ],
};

const TIER_2_CFD_ROWS = [
  {
    firm: "Hola Prime",
    cost5k10k: "$53–$59 (5K) · $89–$109 (10K)",
    drawdown: "2-Step: 10% Static · Daily 5% (đóng ngày trước)",
    payout: "1 giờ · 14 ngày (80%) · 30 ngày (95%) · phí ~2,5%",
    fitWhen: "Cần rút rất nhanh & trade tin tự do (chọn dòng Prime, tránh Pro/On-Demand).",
  },
  {
    firm: "E8 Markets",
    cost5k10k: "Pro $32/$68 · One $48/$88 · Classic $59/$119",
    drawdown: "One 6% Dynamic · Pro 8% Static (khóa sau P1) · Classic 4% Static",
    payout: "11h duyệt / 24h về ví (Rise/WM) · Min $100 · VN trần $200K",
    fitWhen: "Chấp nhận luật phụ (40% Best Day của One, Cap 2%/ngày + 50% Buffer của Pro); TP đang bị ẩn điểm.",
  },
  {
    firm: "IQ Capital CFD",
    cost5k10k: "Core / Flex / Rapid / Instant ($5K–$200K)",
    drawdown: "EoD Trailing · Max Position Loss 0,5%/lệnh (3 Strikes)",
    payout: "90/10 phẳng từ $1 · ~3h · Rút 50% + 50% lãi mới",
    fitWhen: "Đánh <=0,3%/lệnh, chịu Consistency 30%, giữ >=15s, không nghỉ quá 8 ngày.",
  },
  {
    firm: "The Trading Pit",
    cost5k10k: "CFD Prime ~$49 (5K) · ~$99 (10K)",
    drawdown: "Static 6%–8% · Daily EOD 3%–4% (16:15 CT)",
    payout: "80% · 14 ngày/lần · Min $100 · MT4/MT5/cTrader",
    fitWhen: "Cần quỹ lâu năm (2022) cả Futures lẫn CFD, không micro-scalping <10–15s.",
  },
];

const CRYPTO_COMPARE_ROWS = [
  {
    firm: "Breakout Prop",
    backing: "Hậu thuẫn Kraken · Terminal riêng",
    entry5k10k: "Classic $45/$85 · Pro $33/$65 · Turbo $20/$40",
    geometry: "1-Step: 10%/6% Static (Classic) · Daily 3% (07:30 VN)",
    rules: "0 min days · 0 consistency · Không bắt buộc SL",
    payout: "USDC 24/7 theo yêu cầu · Min $50 · 80% (add-on 90%)",
  },
  {
    firm: "Propr",
    backing: "Hyperliquid + Lighter · SwissBorg",
    entry5k10k: "Classic 1S $60 · Classic 2S $50 · Pro 1S $45 · Turbo $25",
    geometry: "1-Step: 10%/6% Static · 2-Step: 5%/10% & 8% Trailing khóa gốc",
    rules: "0 min days · 0 consistency · API/Bot · Max 6 lệnh mở",
    payout: "USDC on-chain (tx hash) · Trung vị 2h58m · Min $20 · Full Sweep",
  },
  {
    firm: "HyroTrader",
    backing: "API Bybit / BloFin · 700+ cặp USDT perp",
    entry5k10k: "Core $2,5K $9 · Two-Step $5K $59 · One-Step $5K $69",
    geometry: "One-Step: 10%/8% Static · Two-Step: 15%/10% Static",
    rules: "Bắt buộc SL · Eval 40%/ngày · 3–4 min days · Trial 7 ngày",
    payout: "USDT/USDC 24h · Min $25 · Trần 5% gốc/lượt · Hoàn phí P1",
  },
  {
    firm: "Crypto Fund Trader",
    backing: "MT5 / Match-Trader / Bybit",
    entry5k10k: "1-Phase $5K ~$40 · 2-Phase $5K ~$58",
    geometry: "2-Phase: 8%/5% & 10% Static · Daily 5% (07:05 VN)",
    rules: "5 min days/phase · Break phí kích hoạt $198+ · Ascend đóng sau P2",
    payout: "80%→90% · Mỗi 15 ngày trade hoặc 30 ngày lịch (add-on tuần)",
  },
  {
    firm: "Vest Markets",
    backing: "Vest Labs (Panama · Không quản lý)",
    entry5k10k: "Silver $5K $40 (Bespoke $90) · Instant $500 từ $10",
    geometry: "10% Target · 6% Static · Daily 3% (Instant 4% Static)",
    rules: "Cấm API/bot · Mâu thuẫn đòn bẩy (5x vs 50x vs 100x)",
    payout: "USDC 24h · Min $1 · Không bảng payout công khai độc lập",
  },
];

const RED_FLAG_ROWS = [
  {
    firm: "Next Level Funded",
    bait: "Instant Flex $10K chỉ $9,90 (~250K VNĐ) & Crown chia 100%",
    faqFact: "Flex $9,90 dùng 4% Trailing, 15% consistency, min 10 lệnh >=0,5%, giữ >=2p và khóa trần rút 1 lần $100 (trừ $15 phí còn $85) rồi đóng TK. Crown $49 giới hạn lỗ thả nổi tổng 1% ($50 trên $5K).",
    verdict: "Bẫy giá mồi (TP ~2,9/5), không tạo dòng tiền bền.",
  },
  {
    firm: "My Forex Funds (MFF)",
    bait: "Thương hiệu cũ tái sinh ngày 23/11/2026",
    faqFact: "Chủ mới Dubai (Global Solutions Operations FZE). Evolution 1-Step áp 12% / 6% Static kèm Partner/Intern Strikes (lỗ 2%–3% tự đóng lệnh). Split khởi điểm 70%, cấm giữ qua tuần, Accelerated $2K giá $99.",
    verdict: "Thiếu dữ liệu payout 6–12 tháng hậu tái sinh.",
  },
  {
    firm: "UZO (EonStrategy)",
    bait: "Nền tảng 'Syn-Fi' AI mở giữa 2026, Instant $5K từ $41, chia 90%",
    faqFact: "Standard dính 20% Best Day consistency (đổi Flex giảm split còn 80% + thêm min days). Phí rút $19,90 + 2,49%: rút $100 mất $22,39 tiền phí.",
    verdict: "Tuổi đời non, phí cố định xén nặng lãi nhỏ.",
  },
  {
    firm: "Funding Traders",
    bait: "Giảm giá mạnh gói $5K–$10K, 0% hoa hồng",
    faqFact: "Chu kỳ rút 21 ngày (bản Pro), cap 30% lãi tin, 15% consistency (Instant) / 50% (1-Step). Nhiều khiếu nại RMG hủy payout và từng bị PropFirmMatch cảnh báo/gỡ niêm yết.",
    verdict: "Rủi ro duyệt rút vượt phần phí tiết kiệm.",
  },
  {
    firm: "Equity Edge",
    bait: "Quảng bá influencer, nhiều mã giảm $2,5K–$10K",
    faqFact: "Consistency 15% (1 ngày thắng buộc cày tổng lãi gấp ~6,7 lần mới rút được), safety buffer 3%, review thủ công 3 ngày làm việc, nhiều tranh chấp khi rút lớn.",
    verdict: "Trailing DD + luật 15% làm chậm tiến độ rút.",
  },
  {
    firm: "Vest Markets",
    bait: "Trade 24/7 cả cổ phiếu/vàng/crypto, Instant từ $10, min rút $1",
    faqFact: "Cấm API/bot, xảy ra 3 sự cố giá trong 2026, tài liệu mâu thuẫn đòn bẩy 5x–100x và không có bảng payout on-chain kiểm chứng độc lập.",
    verdict: "Bespoke $5K ($90) đắt hơn mặt bằng mà kém minh bạch.",
  },
];

const QUICK_VERDICT_ROWS = [
  {
    profile: "Vốn mỏng (< 1 tr VNĐ) · Vàng / Forex",
    pick: "The5ers High Stakes Classic $5K ($39)",
    backup: "Maven 2-Step $5K ($22) nếu cần phí thấp nhất",
    targetMonthly: "3%–5% ($120–$200 net)",
  },
  {
    profile: "Vốn vừa (1,5–2,3 tr VNĐ) · Ưu tiên an toàn",
    pick: "FTMO 2-Step $10K ($89 / ~$62 sale)",
    backup: "The5ers High Stakes Classic $10K ($78)",
    targetMonthly: "3%–5% ($240–$400 net)",
  },
  {
    profile: "Crypto 24/7 · Ít luật phụ",
    pick: "Breakout Classic $5K ($45) / $10K ($85)",
    backup: "Propr Classic 1-Step $5K ($60) nếu cần API/Bot",
    targetMonthly: "4%–6% ($160–$480 net USDC)",
  },
  {
    profile: "Thử quỹ Crypto rẻ / chạy Bybit thật",
    pick: "HyroTrader Trial 7N -> Core $2,5K ($9) / One-Step $5K ($69)",
    backup: "HyroTrader Two-Step $5K ($59, hoàn phí P1)",
    targetMonthly: "3%–5% ($60–$200 net, <=5%/lượt)",
  },
];

const FAQ_SOURCES = [
  { firm: "The5ers", url: "https://the5ers.com/high-stakes/", note: "Giá High Stakes New/Classic, 10% Static DD, 3 ngày lãi" },
  { firm: "FTMO", url: "https://ftmo.com/en/faq/", note: "Luật 2-Step/1-Step, reset 00:00 CET, phí rút $0, min $20" },
  { firm: "Maven Trading", url: "https://maventrading.com/faq", note: "2-Step 8% Static, reset 00:00 UTC, tin ±2p, giữ 60s" },
  { firm: "Breakout Prop", url: "https://www.breakoutprop.com/faq/", note: "1-Step Classic/Pro/Turbo ($45/$33/$20), 00:30 UTC, USDC 24/7" },
  { firm: "Propr", url: "https://www.propr.xyz/rules", note: "Rulebook v1.0.5, dashboard on-chain ($4,58M payout)" },
  { firm: "HyroTrader", url: "https://www.hyrotrader.com/trading-rules/", note: "Core $9, One-Step 8% Static, cap 40%/ngày eval, bắt buộc SL" },
  { firm: "Hola Prime", url: "https://holaprime.com/", note: "Payout 1h, 14N (80%) vs 30N (95%), luật tin Prime/Pro" },
  { firm: "E8 Markets", url: "https://help.e8markets.com/en/", note: "5 dòng SimFi 1-Phase, 40% Best Day, 50/50 Buffer, trần VN $200K" },
  { firm: "IQ Capital", url: "https://support.iqcapital.io/", note: "EoD Trailing, Max Position Loss 0,5% (3 Strikes), 30% consistency" },
  { firm: "The Trading Pit", url: "https://www.thetradingpit.com/", note: "CFD Prime 5K/10K, cutoff EOD 16:15 CT, min payout $100" },
  { firm: "Crypto Fund Trader", url: "https://cryptofundtrader.com/", note: "1/2-Phase static, phí kích hoạt Break, mô hình học bổng Ascend" },
  { firm: "MFF / UZO / NLF / FT / Equity Edge / Vest", url: "https://myforexfunds.com/", note: "Đối chiếu FAQ trực tiếp 12/2026 cho 6 quỹ Tier 3" },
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
    <BlogArticleShell sections={SECTIONS} themeColor="emerald" readTime="12 phút đọc">
      {/* ============================================================ */}
      {/* EPIGRAPH & KEY FACTS                                         */}
      {/* ============================================================ */}
      <ArticleEpigraph
        kicker="Cẩm nang chọn quỹ · Đối chiếu FAQ 17 quỹ (04/12/2026)"
        quote="Muốn kiếm 'rau dưa' đều từ Prop Firm, đừng hỏi gói $10 nào rẻ nhất. Hãy tính phí trên mỗi $100 đệm Drawdown tĩnh, đếm số luật chặn ở cửa rút và giữ mục tiêu ở mức 3%–5%/tháng."
        author="Charterm Research Desk (12 quỹ CFD & 5 quỹ Crypto)"
        date="04/12/2026"
        themeColor="emerald"
      />

      <ArticleKeyFacts items={KEY_FACTS} />

      {/* ============================================================ */}
      {/* SECTION 1: TƯ DUY RAU DƯA & BẪY GIÁ RẺ                       */}
      {/* ============================================================ */}
      <ArticleSection
        id="dinh-nghia-rau-dua-va-bay-gia-re"
        title="Tư duy rau dưa & Chi phí / $100 DD"
        subtitle="Vì sao gói $9,90 hay $20 thường đốt tiền túi nhanh hơn gói $39–$89 có đệm Static."
        icon={ScaleIcon}
      >
        <ArticleParagraph>
          Phản xạ phổ biến của người vốn mỏng là mua gói dưới $20 vì nghĩ cháy cũng chỉ mất vài trăm nghìn. Quỹ giá rẻ kiếm tiền từ đúng tâm lý đó: họ bán con số danh nghĩa $5K hoặc $10K nhưng kẹp bên trong đệm lỗ rất mỏng hoặc hàng loạt điều khoản chặn rút.
        </ArticleParagraph>

        <ArticleParagraph>
          Số vốn danh nghĩa không phải tiền của bạn. Thứ duy nhất bạn mua là <strong>đệm lỗ tối đa (Max Drawdown)</strong>, vì chạm vạch đó là dừng cuộc chơi. Khi chia phí thi cho mỗi $100 đệm thực, thứ tự rẻ và đắt đảo ngược rõ rệt.
        </ArticleParagraph>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 my-4">
          <ArticlePillarCard
            pillarNumber="01"
            title="Turbo $20 đắt hơn The5ers $39"
            badgeColor="amber"
          >
            Breakout Turbo $5K giá $20 chỉ có 3% DD ($150), tức $13,33 cho mỗi $100 đệm. The5ers Classic $5K giá $39 có 10% Static DD ($500), tức $7,80 cho mỗi $100 đệm và rộng gấp ~3,3 lần.
          </ArticlePillarCard>
          <ArticlePillarCard
            pillarNumber="02"
            title="Ưu tiên Static DD"
            badgeColor="emerald"
          >
            Sàn tĩnh (Static) không nâng theo đỉnh lãi: dương 3% rồi lùi 2% tài khoản vẫn yên ổn. Sàn Trailing theo equity trong ngày dễ quét cháy chỉ vì một cú rút râu của Vàng hay BTC.
          </ArticlePillarCard>
          <ArticlePillarCard
            pillarNumber="03"
            title="Mục tiêu 3%–5%/tháng"
            badgeColor="blue"
          >
            Ép 15%/tháng trên tài khoản $2,5K đẩy rủi ro lên quá cao. Đánh đều 3%–5%/tháng trên $5K–$10K (rủi ro 0,5%/lệnh) tạo $120–$400 net mà vẫn giữ được nhịp tâm lý.
          </ArticlePillarCard>
        </div>

        <PropBudgetDrawdownCostChart />

        <ArticleCallout
          variant="info"
          title="Nhắc lại bản chất pháp lý"
          icon={AlertTriangleIcon}
        >
          <p>
            Cả 17 quỹ trong bài (gồm FTMO, The5ers, Breakout, Propr) đều ghi rõ trong FAQ rằng mọi tài khoản đều là mô phỏng (simulated/demo). Bạn mua quyền nhận thưởng theo hiệu suất mô phỏng, nên lịch sử chi trả quan trọng ngang giá vé.
          </p>
        </ArticleCallout>
      </ArticleSection>

      <ArticleDivider />

      {/* ============================================================ */}
      {/* SECTION 2: PHÂN TẦNG FAQ 17 QUỸ                              */}
      {/* ============================================================ */}
      <ArticleSection
        id="ban-do-phan-tang-17-quy"
        title="Phân tầng FAQ 17 quỹ CFD & Crypto"
        subtitle="Rà soát trực tiếp 12 quỹ CFD/Forex và 5 quỹ Crypto/Perps tính đến 04/12/2026."
        icon={LayersIcon}
      >
        <ArticleParagraph>
          Bảng tổng hợp xếp 17 quỹ vào ba tầng dựa trên bốn bộ lọc thực dụng thay vì mã giảm giá hay review tài trợ:
        </ArticleParagraph>

        <ArticleList spacing="tight">
          <li>Chi phí hiệu dụng trên mỗi $100 Max Static Drawdown.</li>
          <li>Độ sạch của luật phụ gồm consistency, cửa sổ tin tức và thời gian giữ lệnh tối thiểu.</li>
          <li>Ngưỡng rút tối thiểu (min payout) và phí rút thực tế ăn vào phần lãi nhỏ.</li>
          <li>Lịch sử chi trả kiểm chứng được độc lập (on-chain, thời gian hoạt động, cờ Trustpilot).</li>
        </ArticleList>

        <ArticleImage
          src="/images/blog/chon-quy-prop-firm-vua-tui-tien-kiem-rau-dua-2026/ma-tran-17-quy-cfd-va-crypto-2026.jpg"
          alt="Sơ đồ phễu lọc phân tầng 17 quỹ Prop Firm năm 2026 thành 3 nhóm Tier 1 ưu tiên, Tier 2 có điều kiện và Tier 3 cần tránh"
          caption="Phễu lọc 17 quỹ: 6 quỹ vào Tier 1 (3 CFD + 3 Crypto), 5 quỹ ở Tier 2 có điều kiện và 6 quỹ rơi vào Tier 3."
        />

        <ArticleCard className="p-0 overflow-hidden my-5">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Quỹ</Table.Head>
                <Table.Head>Nhánh</Table.Head>
                <Table.Head>Tầng</Table.Head>
                <Table.Head>Giá khởi điểm ($2,5K–$10K)</Table.Head>
                <Table.Head>Drawdown (FAQ)</Table.Head>
                <Table.Head>Bẫy chữ nhỏ</Table.Head>
                <Table.Head>Kết luận</Table.Head>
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

      <ArticleDivider />

      {/* ============================================================ */}
      {/* SECTION 3: NHÁNH CFD / FOREX                                 */}
      {/* ============================================================ */}
      <ArticleSection
        id="nhom-cfd-nen-chon"
        title="Nhánh CFD: Top 3 Tier 1 & 4 Tier 2"
        subtitle="Ba lựa chọn hàng đầu cho Vàng (XAUUSD), Forex và Chỉ số trên MT5/cTrader."
        icon={ShieldCheckIcon}
      >
        <ArticleParagraph>
          Trong 12 quỹ CFD/Forex, chỉ ba quỹ cân bằng tốt giá vào, đệm Static DD và độ sạch điều khoản cho người vốn mỏng: The5ers ở cỡ $5K, FTMO ở cỡ $10K–$25K và Maven Trading nếu bạn ưu tiên phí thấp nhất.
        </ArticleParagraph>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 my-5">
          <ArticleCard variant="emerald" className="p-4 space-y-2.5">
            <div className="flex flex-col items-start gap-1.5">
              <span className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground whitespace-nowrap">
                Dưới $40
              </span>
              <Badge variant="success" className="whitespace-nowrap">
                The5ers · High Stakes
              </Badge>
            </div>
            <div className="font-serif text-lg font-semibold text-foreground">
              High Stakes Classic $5K ($39)
            </div>
            <p className="text-xs leading-relaxed text-muted-foreground">
              High Stakes tách bản New (10%/5%: $2,5K $19, $5K $35, $10K $69) và Classic (8%/5%: $2,5K $22, $5K $39, $10K $78). Trả thêm $4 cho bản Classic giúp giảm 2% mục tiêu vòng 1.
            </p>
            <ArticleList spacing="tight" className="text-xs leading-relaxed text-muted-foreground">
              <li>10% Static ($500), Daily 5% ($250) tính trên max(Balance, Equity) lúc 05:00 sáng VN mùa đông.</li>
              <li>Không giới hạn thời gian, không consistency, chia 80% tiến lên 100%, Trustpilot 4,8/5.</li>
              <li>Cần 3 ngày lãi &gt;=0,5%/phase, cấm tin ±2 phút, min rút $150 (phí 3,5% ngoài Hub Credits).</li>
            </ArticleList>
          </ArticleCard>

          <ArticleCard variant="blue" className="p-4 space-y-2.5">
            <div className="flex flex-col items-start gap-1.5">
              <span className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground whitespace-nowrap">
                An toàn $10K
              </span>
              <Badge variant="info" className="whitespace-nowrap">
                FTMO · 2-Step
              </Badge>
            </div>
            <div className="font-serif text-lg font-semibold text-foreground">
              FTMO 2-Step $10K ($89, sale ~$62)
            </div>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Ở tầm 1,6–2,3 triệu VNĐ, chọn <strong>2-Step</strong> để giữ đệm tĩnh sạch nhất. Cẩn thận với 1-Step vì bản đó có 10% EOD Trailing không khóa và 50% consistency.
            </p>
            <ArticleList spacing="tight" className="text-xs leading-relaxed text-muted-foreground">
              <li>10% Static ($1.000), lỗ ngày $500 cố định trừ từ balance lúc 06:00 sáng VN.</li>
              <li>11 năm lịch sử chi trả, phí rút $0, min rút $20, không consistency ở 2-Step.</li>
              <li>Tối thiểu 4 ngày lệnh/phase; Standard Funded né tin ±2 phút (Swing được miễn, đòn bẩy 1:30).</li>
            </ArticleList>
          </ArticleCard>

          <ArticleCard variant="amber" className="p-4 space-y-2.5">
            <div className="flex flex-col items-start gap-1.5">
              <span className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground whitespace-nowrap">
                Tiết kiệm nhất
              </span>
              <Badge variant="warning" className="whitespace-nowrap">
                Maven · 2-Step
              </Badge>
            </div>
            <div className="font-serif text-lg font-semibold text-foreground">
              Maven 2-Step $5K ($22) / $10K ($44)
            </div>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Chọn đúng <strong>2-Step Standard</strong> (8% Static). Tránh Instant Mini (70% split, 3% intraday trailing, 15% consistency) và 1-Step Trailing.
            </p>
            <ArticleList spacing="tight" className="text-xs leading-relaxed text-muted-foreground">
              <li>8% Static ($400 trên $5K, $800 trên $10K), Daily 4% lúc 07:00 sáng VN (00:00 UTC).</li>
              <li>Rẻ nhất ngành ($5,50/$100 Static DD), không consistency ở 2-Step, min rút $20 mỗi 10 ngày làm việc.</li>
              <li>Funded cấm tin đỏ ±2 phút (gồm khớp SL/TP) và giữ &gt;=50% lệnh tối thiểu 60 giây.</li>
            </ArticleList>
          </ArticleCard>
        </div>

        <ArticleSubheading title="4 quỹ CFD nhóm Tier 2" />
        <ArticleParagraph>
          Hola Prime, E8 Markets, IQ Capital CFD và The Trading Pit đều vẫn trả thưởng, nhưng mỗi quỹ gắn ít nhất một rào cản kỹ thuật khiến người vốn nhỏ phải cân nhắc trước khi mua.
        </ArticleParagraph>

        <ArticleCard className="p-0 overflow-hidden my-4">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Quỹ Tier 2</Table.Head>
                <Table.Head>Giá $5K / $10K</Table.Head>
                <Table.Head>Drawdown (FAQ)</Table.Head>
                <Table.Head>Cơ chế Payout</Table.Head>
                <Table.Head>Chỉ nên chọn khi</Table.Head>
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
        title="Nhánh Crypto 24/7: 3 chọn & 2 tránh"
        subtitle="Rút USDC trực tiếp về ví cuối tuần, nhưng cần tránh gói Turbo 3% mỏng."
        icon={CoinsIcon}
      >
        <ArticleParagraph>
          Nhánh Crypto hợp người chỉ rảnh buổi tối hoặc cuối tuần và muốn nhận USDC/USDT thẳng về ví. Vì BTC/ETH giật râu nhanh hơn FX, hãy ưu tiên gói 5%–8% Static DD ở ba quỹ đầu thay vì ham rẻ gói Turbo 3%.
        </ArticleParagraph>

        <ArticleCard className="p-0 overflow-hidden my-4">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Quỹ Crypto</Table.Head>
                <Table.Head>Hạ tầng &amp; Hậu thuẫn</Table.Head>
                <Table.Head>Giá $5K / $10K</Table.Head>
                <Table.Head>Hình học rủi ro</Table.Head>
                <Table.Head>Luật đặc thù</Table.Head>
                <Table.Head>Payout</Table.Head>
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
          title="3 chi tiết FAQ nhánh Crypto dễ bị bỏ sót"
          icon={AlertTriangleIcon}
        >
          <ArticleList spacing="tight">
            <li>Breakout Prop đã ngừng bán 2-Step cho người mới; hiện chỉ còn 1-Step Classic ($45/$85), Pro ($33/$65) và Turbo ($20/$40). Lỗ ngày 3% reset lúc 00:30 UTC (07:30 sáng VN) trên cả lệnh đang mở, nên Classic $45 (6% Static) an toàn hơn Turbo $20 (3% Static).</li>
            <li>Propr minh bạch on-chain với $4,58M payout (trung vị 2h58m) và hỗ trợ bot/API, nhưng áp Full Profit Sweep: mỗi lần rút sẽ quét toàn bộ lãi vượt vốn gốc (80% về ví, 20% về quỹ).</li>
            <li>Crypto Fund Trader tách hai bẫy rõ: gói Ascend tự đóng sau Phase 2 để trả học bổng một lần ($210 cho $5K, $420 cho $10K, cấm tin ±2 phút), còn gói Break thu Activation Fee $198–$328 sau khi pass.</li>
          </ArticleList>
        </ArticleCallout>
      </ArticleSection>

      <ArticleDivider />

      {/* ============================================================ */}
      {/* SECTION 5: BỘ LỌC TƯƠNG TÁC & MÔ PHỎNG DÒNG TIỀN             */}
      {/* ============================================================ */}
      <ArticleSection
        id="bo-loc-chon-goi-tuong-tac"
        title="Bộ lọc ngân sách & dòng tiền"
        subtitle="Chọn cỡ ví, thị trường và ưu tiên để lấy 2 gói hợp nhất kèm rủi ro 0,5%/lệnh."
        icon={FilterIcon}
      >
        <ArticleParagraph>
          Chọn ba thông số bên dưới để lọc nhanh từ 17 trang FAQ. Công cụ tính luôn phí trên mỗi $100 Max DD, rủi ro tối đa 0,5%/lệnh và lợi nhuận ròng kỳ vọng ở mức 3%–5%/tháng.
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
                  Lý do hợp: {pick.whyFit}
                </p>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  Lưu ý FAQ: {pick.watchOut}
                </p>
              </div>
            ))}
          </div>

          <div className="rounded-xl border border-border bg-card p-4 space-y-2">
            <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-primary">
              <CalculatorIcon className="h-3.5 w-3.5" />
              <span>Thông số vận hành cho {primaryPick.firm} ({formatUsd(primaryPick.accountSize)})</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
              <div>
                <div className="text-[11px] text-muted-foreground">Chi phí / $100 Max DD</div>
                <div className="font-mono text-base font-bold text-foreground tabular-nums">
                  ${primaryCostPer100Dd}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-muted-foreground">Rủi ro / lệnh (0,5%)</div>
                <div className="font-mono text-base font-bold text-foreground tabular-nums">
                  {formatUsd(primaryRiskPerTrade)}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-muted-foreground">Trần lỗ ngày tự khóa (50%)</div>
                <div className="font-mono text-base font-bold text-amber-600 dark:text-amber-400 tabular-nums">
                  {formatUsd(primarySelfDailyCap)}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-muted-foreground">Lãi net (3%–5%/tháng)</div>
                <div className="font-mono text-base font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                  {formatUsd(primaryNet3Pct)}–{formatUsd(primaryNet5Pct)}
                </div>
              </div>
            </div>
            <p className="text-xs text-muted-foreground pt-1">
              Min rút {formatUsd(primaryPick.minPayoutUsd)} (chia {primaryPick.splitPct}%). Ở nhịp 3%–5%/tháng, bạn cần khoảng{" "}
              {primaryNet3Pct >= primaryPick.minPayoutUsd ? "1 chu kỳ (2–4 tuần)" : "2 chu kỳ tích lũy"} cho lượt rút đầu tiên.
            </p>
          </div>
        </ArticleCard>

        <PropBudgetPayoutExpectancyChart />
      </ArticleSection>

      <ArticleDivider />

      {/* ============================================================ */}
      {/* SECTION 6: DANH SÁCH ĐỎ 6 QUỸ TIER 3                         */}
      {/* ============================================================ */}
      <ArticleSection
        id="danh-sach-do-can-tranh"
        title="6 quỹ Tier 3 cần tránh khi vốn mỏng"
        subtitle="Vốn nhỏ không đủ dư địa thử các quỹ mới mở lại, phí rút nặng hoặc gài trần rút."
        icon={ShieldAlertIcon}
      >
        <ArticleParagraph>
          Sáu quỹ dưới đây quảng cáo phí mềm hoặc dựa vào tên tuổi cũ, nhưng đối chiếu FAQ tháng 12/2026 lộ ra rủi ro không tương xứng:
        </ArticleParagraph>

        <ArticleList spacing="tight">
          <li>Next Level Funded khóa trần rút 1 lần $100 (còn $85 sau phí) ở gói Flex $9,90.</li>
          <li>My Forex Funds vừa tái sinh ngày 23/11/2026 dưới chủ mới Dubai, chưa đủ lịch sử chi trả.</li>
          <li>UZO (EonStrategy) thu phí rút cố định $19,90 cộng 2,49% và áp Best Day 20%.</li>
          <li>Funding Traders kéo chu kỳ rút 21 ngày kèm nhiều khiếu nại RMG từ chối payout.</li>
          <li>Equity Edge dùng luật Consistency 15% khiến 1 ngày thắng lớn phải cày bù ~6,7 lần.</li>
          <li>Vest Markets cấm API/bot, có 3 sự cố giá năm 2026 và thiếu bảng payout công khai.</li>
        </ArticleList>

        <ArticleCard className="p-0 overflow-hidden my-4">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Quỹ cần tránh</Table.Head>
                <Table.Head>Mồi hút khách</Table.Head>
                <Table.Head>Số liệu FAQ (12/2026)</Table.Head>
                <Table.Head>Lý do loại</Table.Head>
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
          quote="Thua nặng nhất không phải lúc cháy gói $39, mà là lúc dồn 3 tuần kỷ luật pass một quỹ lạ rồi nhận email từ chối payout hoặc trần rút $85 sau phí."
          context="Charterm Research Desk · Đối chiếu FAQ 12/2026"
        />
      </ArticleSection>

      <ArticleDivider />

      {/* ============================================================ */}
      {/* SECTION 7: LỘ TRÌNH 3 TẦNG & 5 NGUYÊN TẮC                    */}
      {/* ============================================================ */}
      <ArticleSection
        id="chien-thuat-giu-tai-khoan-kiem-rau-dua"
        title="Lộ trình $5K -> $25K & 5 nguyên tắc"
        subtitle="Biến 1 triệu VNĐ ban đầu thành hai tài khoản độc lập bằng chính tiền payout."
        icon={TrendingUpIcon}
      >
        <ArticleParagraph>
          Thay vì dồn trọn 5 triệu VNĐ vào một gói $25K ngay lần đầu, hãy đi theo lộ trình ba tầng dùng tiền rút thưởng để mở rộng cỡ vốn:
        </ArticleParagraph>

        <ArticleImage
          src="/images/blog/chon-quy-prop-firm-vua-tui-tien-kiem-rau-dua-2026/lo-trinh-3-tang-ngan-sach-kiem-rau-dua.jpg"
          alt="Lộ trình 3 tầng nâng cỡ tài khoản Prop Firm bằng tiền payout từ 5K lên 10K và 25K"
          caption="Nâng cấp từ $5K lên $10K–$25K bằng tiền payout giúp đưa rủi ro vốn túi về 0 sau lượt rút đầu."
        />

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 my-4">
          <ArticleCard className="p-4 space-y-1.5">
            <div className="flex items-center gap-2 font-mono text-xs text-primary">
              <WalletIcon className="h-3.5 w-3.5" />
              <span>Tầng 1 · Vốn túi ($35–$45)</span>
            </div>
            <div className="font-serif font-semibold text-foreground">
              1 gói $5K làm bước đệm
            </div>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Chọn The5ers Classic $5K ($39), Breakout Classic $5K ($45) hoặc Maven 2-Step $5K ($22). Mục tiêu đầu tiên là rút về $150–$200.
            </p>
          </ArticleCard>

          <ArticleCard className="p-4 space-y-1.5">
            <div className="flex items-center gap-2 font-mono text-xs text-primary">
              <AwardIcon className="h-3.5 w-3.5" />
              <span>Tầng 2 · $0 vốn túi</span>
            </div>
            <div className="font-serif font-semibold text-foreground">
              Lấy Payout 1 mua gói $10K
            </div>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Rút $200 net từ $5K: hoàn lại $40 vốn túi, trích $62–$89 mua FTMO 2-Step $10K, phần dư ~$71–$98 giữ tiêu dùng.
            </p>
          </ArticleCard>

          <ArticleCard className="p-4 space-y-1.5">
            <div className="flex items-center gap-2 font-mono text-xs text-primary">
              <TrendingUpIcon className="h-3.5 w-3.5" />
              <span>Tầng 3 · $15K–$35K</span>
            </div>
            <div className="font-serif font-semibold text-foreground">
              Chạy song song 2 quỹ Tier 1
            </div>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Ví dụ FTMO $10K + The5ers $5K/$10K (hoặc thêm Breakout $10K). Đánh đều 3%–4%/tháng trên mỗi quỹ để giảm rủi ro phụ thuộc một nơi.
            </p>
          </ArticleCard>
        </div>

        <ArticleSubheading title="5 nguyên tắc giữ tài khoản" />
        <ArticleList ordered>
          <li>Cố định rủi ro 0,4%–0,5% mỗi lệnh ($20–$25 trên $5K, $40–$50 trên $10K) để chịu được chuỗi 20 lệnh thua liên tiếp trước vạch 10% Static DD.</li>
          <li>Tự khóa lỗ ngày ở 50% hạn mức của quỹ: quỹ cho 5% thì nghỉ ở 2%–2,5%, quỹ Crypto cho 3% thì nghỉ ở 1,5%.</li>
          <li>Canh đúng giờ reset mùa đông Việt Nam: 05:00 (The5ers, E8, Hola Prime), 06:00 (FTMO), 07:00 (Maven, Propr, HyroTrader) và 07:30 (Breakout).</li>
          <li>Đứng ngoài cửa sổ tin đỏ CPI, NFP, FOMC ±5 phút ở mọi quỹ dù luật ghi ±2 phút để tránh trượt giá SL Vàng và vi phạm ngoài ý muốn.</li>
          <li>Chia ngân sách làm ba phần khi bắt đầu: có $120 (~3 triệu VNĐ) thì mua một gói $35–$45 và giữ lại $75–$85 làm hai mạng dự phòng.</li>
        </ArticleList>
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 8: CHỐT NHANH, CHECKLIST 7 BƯỚC & NGUỒN              */}
      {/* ============================================================ */}
      <ArticleSection
        id="checklist-va-ket-luan"
        title="Chốt nhanh, Checklist 7 bước & nguồn"
        subtitle="Bảng chọn theo 4 chân dung phổ biến và 12 cổng FAQ chính thức để kiểm tra lại."
        icon={BookOpenIcon}
      >
        <ArticleParagraph>
          Nếu cần chốt ngay trong 30 giây, đối chiếu ví và thị trường quen tay của bạn ở bảng dưới.
        </ArticleParagraph>

        <ArticleCard className="p-0 overflow-hidden my-4">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Chân dung &amp; Ngân sách</Table.Head>
                <Table.Head>Chọn số 1</Table.Head>
                <Table.Head>Phương án thay thế</Table.Head>
                <Table.Head>Kỳ vọng 3%–5%</Table.Head>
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

        <ArticleSubheading title="Checklist 7 bước đọc FAQ trước khi trả tiền" />
        <ArticleList ordered spacing="tight">
          <li>Xác nhận Max Drawdown là Static hay Trailing; ưu tiên Static khi vốn nhỏ.</li>
          <li>Kiểm tra Daily Drawdown đo trên Balance đầu ngày hay max(Balance, Equity) và đổi sang giờ Việt Nam.</li>
          <li>Tìm mục Consistency Rule hoặc Best Day Rule của đúng gói sắp mua vì nhiều quỹ miễn ở 2-Step nhưng gài ở 1-Step/Instant.</li>
          <li>Đọc kỹ phí ẩn sau khi pass (Activation Fee) và trần rút tiền (Payout Cap) ở 1–2 lần đầu.</li>
          <li>So sánh min payout và phí rút (0% ở FTMO/Propr/Breakout so với 3,5% ở The5ers hay $19,90 + 2,49% ở UZO).</li>
          <li>Xác nhận cửa sổ cấm tin (±2 hay ±5 phút, có tính chạm SL/TP tự động như Maven không) và thời gian giữ lệnh tối thiểu (15s–120s).</li>
          <li>Kiểm tra hạn chế KYC cho Việt Nam (ví dụ E8 Markets giới hạn trần $200K và cấm mảng CME Futures).</li>
        </ArticleList>

        <ArticleSubheading title="Nguồn FAQ đối chiếu (04/12/2026)" />
        <ArticleCard className="p-0 overflow-hidden my-4">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Quỹ</Table.Head>
                <Table.Head>Cổng FAQ / Rulebook gốc</Table.Head>
                <Table.Head>Nội dung kiểm chứng</Table.Head>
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
