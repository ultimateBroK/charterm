"use client";

import { useState } from "react";
import {
  AlertTriangleIcon,
  AwardIcon,
  BarChart3Icon,
  BookOpenIcon,
  Building2Icon,
  CalculatorIcon,
  ClockIcon,
  CoinsIcon,
  GlobeIcon,
  LayersIcon,
  ShieldAlertIcon,
  ShieldCheckIcon,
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
import { IqCapitalEodFreezeChart } from "../diagrams/charts/iq-capital-eod-freeze-chart";
import { IqCapitalPayoutCapsChart } from "../diagrams/charts/iq-capital-payout-caps-chart";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { Table } from "@/components/panelui/table";

const SECTIONS: BlogSectionItem[] = [
  {
    id: "tong-quan-phap-ly",
    label: "Pháp nhân, sáng lập và 3 thị trường",
    icon: Building2Icon,
    cat: "Tổng quan",
  },
  {
    id: "so-lieu-va-due-diligence",
    label: "Số liệu và 5 phát hiện đối chiếu",
    icon: BarChart3Icon,
    cat: "Số liệu",
  },
  {
    id: "cau-truc-4-dong-tai-khoan",
    label: "4 dòng tài khoản và bộ mô phỏng",
    icon: CalculatorIcon,
    cat: "Cấu trúc gói",
  },
  {
    id: "co-che-eod-va-max-position-loss",
    label: "EoD Trailing, 0,5% và 3 Strikes",
    icon: ShieldCheckIcon,
    cat: "Quản trị rủi ro",
  },
  {
    id: "consistency-rut-thuong-va-phi",
    label: "Consistency 30%, rút 50% và phí",
    icon: CoinsIcon,
    cat: "Payout & Phí",
  },
  {
    id: "luat-hanh-vi-va-inactivity",
    label: "Scalping 15 giây và luật 8 ngày",
    icon: ShieldAlertIcon,
    cat: "Quy tắc hành vi",
  },
  {
    id: "lo-trinh-iq-elite",
    label: "IQ Elite và cooldown 5–10 tuần",
    icon: AwardIcon,
    cat: "IQ Elite",
  },
  {
    id: "so-sanh-va-trader-viet",
    label: "So sánh quỹ và lưu ý trader Việt",
    icon: GlobeIcon,
    cat: "Đối chiếu",
  },
  {
    id: "ket-luan-va-nguon",
    label: "Chọn gói, checklist và nguồn gốc",
    icon: BookOpenIcon,
    cat: "Tổng kết",
  },
];

/* ------------------------------------------------------------------ */
/* Verified Data Constants (iqcapital.io & support.iqcapital.io 2026) */
/* ------------------------------------------------------------------ */

const KEY_FACTS: readonly ArticleKeyFactItem[] = [
  {
    value: "20.000+",
    label: "Trader tại 52 quốc gia (có Việt Nam)",
  },
  {
    value: "$5,5M+",
    label: "Payout công bố (TB ~3h, tối đa 48h)",
    tone: "accent",
  },
  {
    value: "4,7 / 5",
    label: "Trustpilot 697 review (reply xấu 12%)",
    tone: "warning",
  },
  {
    value: "90 / 10",
    label: "Chia lãi từ $1 (Rapid: 80/20)",
  },
  {
    value: "10 TK / $2M",
    label: "Core CFD/Crypto $2M · Futures $1M",
  },
];

const PLATFORM_ROUTING_ROWS = [
  {
    market: "Crypto & CFD (IQC)",
    feed: "FXCM / ByBit",
    platforms: "Volumetrica (IQC Trader Web / Desktop)",
    overnight: "Được phép (24/7, có bảo trì định kỳ)",
    leverage: "Crypto 5x (BTC/ETH/SOL) · 3x Altcoins; Maker 0,016% / Taker 0,035%",
  },
  {
    market: "CFD Đa tài sản (MT5)",
    feed: "BlackBull Markets / GBE Brokers",
    platforms: "MetaTrader 5 (MT5)",
    overnight: "Được phép (có phí Swap qua đêm)",
    leverage: "FX 50x · Indices & Commodities 25x; Crypto CFD MT5 phí 0,12% RT",
  },
  {
    market: "Futures (CME)",
    feed: "dxFeed prop / Tradovate",
    platforms: "DeepCharts (+Web), ATAS/ATAS-X (macOS), Quantower, Tradovate, TradingView, NinjaTrader",
    overnight: "CẤM: tự đóng 16:45 NY (04:45 sáng VN mùa đông)",
    leverage: "5 Minis / 50 Micros ($50K) · 10 Minis / 100 Micros ($100K)",
  },
];

const DUE_DILIGENCE_ROWS = [
  {
    metric: "Pháp nhân & Tài phán",
    value: "BEYOND IQ CAPITAL Ltd. (Saint Lucia) · Luật UAE",
    note: "Đăng ký tại Rodney Bay, Gros Islet, Saint Lucia; Mục 14 Terms of Use (01/07/2025) chọn luật UAE và tòa án Dubai.",
  },
  {
    metric: "Sáng lập & Cố vấn",
    value: "Christoph Radecker · Patrick Nill · Fabio Valentini",
    note: "Radecker (+97,3% trong 90 ngày, Á quân WCTC Forex 2022, 4 lần Top 5 Robbins World Cup); Nill (2 lần vô địch WCTC).",
  },
  {
    metric: "Hậu thuẫn & Chứng nhận",
    value: "$10M+ Institutional · TÜV Rheinland",
    note: "Trustpilot nêu hậu thuẫn $10M+ từ Phemex; trang chủ nêu chứng nhận quy trình từ TÜV Rheinland (Đức), không phải giấy phép broker.",
  },
  {
    metric: "Trustpilot (12/2026)",
    value: "4,7 / 5 sao · 697 đánh giá (657 trong 12 tháng)",
    note: "89% 5 sao · 5% 4 sao · <1% 3 sao · <1% 2 sao · 4% 1 sao. Claimed 09/2025, có mời đánh giá; chỉ trả lời 12% review xấu (>1 tháng).",
  },
  {
    metric: "Lệch số liệu nội bộ",
    value: "20.000+ / $5,5M+ / Top 1% vs. 2.340+ / $3,5M+ / Top 5%",
    note: "Trang chủ ghi 20.000+ trader, $5,5M+ và Top 1%; trang /payout ghi 2.340+ verified và Top 5%; bio Trustpilot ghi $3,5M+ và Top 5%.",
  },
  {
    metric: "Giảm Max DD Futures (12/2026)",
    value: "Core Futures 50K: $3.000 xuống $2.000",
    note: "Phản ánh ngày 28/11/2026 trên Trustpilot: 50K còn $2.000, 100K còn $3.000; vài trang luật cũ vẫn sót mốc 6%.",
  },
];

type IqcPlanId =
  | "core-cfd"
  | "core-futures"
  | "core-dll-futures"
  | "flex-futures"
  | "rapid-futures-3d"
  | "instant";

type IqcSizeUsd = 25000 | 50000 | 100000 | 200000;

interface IqcPlanSpec {
  id: IqcPlanId;
  name: string;
  tagline: string;
  availableSizes: IqcSizeUsd[];
  upfrontPromo: Partial<Record<IqcSizeUsd, number>>;
  upfrontStandard: Partial<Record<IqcSizeUsd, number>>;
  activationFee: Partial<Record<IqcSizeUsd, number>>;
  targetPct: number;
  maxDdUsd: Partial<Record<IqcSizeUsd, number>>;
  riskGuard: Partial<Record<IqcSizeUsd, string>>;
  consistency: string;
  split: string;
  payoutCycle: string;
  maxAccounts: number;
  maxPayouts: string;
  caps: Partial<Record<IqcSizeUsd, string>>;
}

const IQC_SIZES: IqcSizeUsd[] = [25000, 50000, 100000, 200000];

const IQC_PLANS: Record<IqcPlanId, IqcPlanSpec> = {
  "core-cfd": {
    id: "core-cfd",
    name: "Core CFD + Crypto",
    tagline: "1-Step · 90/10 · Không DLL · Không Consistency khi thi",
    availableSizes: [50000, 100000, 200000],
    upfrontPromo: { 50000: 29, 100000: 75, 200000: 150 },
    upfrontStandard: { 50000: 39, 100000: 100, 200000: 200 },
    activationFee: { 50000: 129, 100000: 149, 200000: 999 },
    targetPct: 8,
    maxDdUsd: { 50000: 3000, 100000: 6000, 200000: 10000 },
    riskGuard: {
      50000: "Max Pos Loss 1% ($500) Eval / 0,5% ($250) Funded (3 Strikes)",
      100000: "Max Pos Loss 1% ($1.000) Eval / 0,5% ($500) Funded (3 Strikes)",
      200000: "Max Pos Loss 1% ($2.000) Eval / 0,5% ($1.000) Funded (3 Strikes)",
    },
    consistency: "Eval: Không · Funded: <= 30% Best Day",
    split: "90% Trader / 10% Quỹ",
    payoutCycle: "Mỗi 10 ngày giao dịch active",
    maxAccounts: 10,
    maxPayouts: "Không giới hạn (tới mốc xét IQ Elite)",
    caps: {
      50000: "$1.500 (R1–2) -> $2.000 (R3–4) -> $2.500 (R5+)",
      100000: "$2.000 (R1–2) -> $2.500 (R3–4) -> $3.000 (R5+)",
      200000: "$3.000 (R1–2) -> $3.500 (R3–4) -> $4.000 (R5+)",
    },
  },
  "core-futures": {
    id: "core-futures",
    name: "Core Futures (Max Pos Loss)",
    tagline: "1-Step · 90/10 · Không DLL · Target 6%",
    availableSizes: [50000, 100000],
    upfrontPromo: { 50000: 101, 100000: 169 },
    upfrontStandard: { 50000: 135, 100000: 225 },
    activationFee: { 50000: 129, 100000: 149 },
    targetPct: 6,
    maxDdUsd: { 50000: 2000, 100000: 3000 },
    riskGuard: {
      50000: "Max Pos Loss 1% ($500) Eval / 0,5% ($250) Funded · 5 Minis / 50 Micros",
      100000: "Max Pos Loss 1% ($1.000) Eval / 0,5% ($500) Funded · 10 Minis / 100 Micros",
    },
    consistency: "Eval: Không · Funded: <= 30% Best Day",
    split: "90% Trader / 10% Quỹ",
    payoutCycle: "Mỗi 10 ngày giao dịch active",
    maxAccounts: 10,
    maxPayouts: "Không giới hạn (tới mốc xét IQ Elite)",
    caps: {
      50000: "$1.500 (R1–2) -> $2.000 (R3–4) -> $2.500 (R5+)",
      100000: "$2.000 (R1–2) -> $2.500 (R3–4) -> $3.000 (R5+)",
    },
  },
  "core-dll-futures": {
    id: "core-dll-futures",
    name: "Core-DLL Futures (Tradovate/TV)",
    tagline: "Soft Lock DLL · Không giới hạn lỗ từng lệnh",
    availableSizes: [50000, 100000],
    upfrontPromo: { 50000: 101, 100000: 169 },
    upfrontStandard: { 50000: 135, 100000: 225 },
    activationFee: { 50000: 129, 100000: 149 },
    targetPct: 6,
    maxDdUsd: { 50000: 2000, 100000: 3000 },
    riskGuard: {
      50000: "DLL $1.000/ngày (Soft Lock tới hôm sau) · Hỗ trợ Tradovate",
      100000: "DLL $1.500/ngày (Soft Lock tới hôm sau) · Hỗ trợ Tradovate",
    },
    consistency: "Eval: Không · Funded: <= 30% Best Day",
    split: "90% Trader / 10% Quỹ",
    payoutCycle: "Mỗi 10 ngày giao dịch active",
    maxAccounts: 10,
    maxPayouts: "Không giới hạn (tới mốc xét IQ Elite)",
    caps: {
      50000: "$1.500 (R1–2) -> $2.000 (R3–4) -> $2.500 (R5+)",
      100000: "$2.000 (R1–2) -> $2.500 (R3–4) -> $3.000 (R5+)",
    },
  },
  "flex-futures": {
    id: "flex-futures",
    name: "Flex Futures (Mới 12/2026)",
    tagline: "$0 Activation · 0% Consistency · 5 ngày lãi",
    availableSizes: [25000, 50000, 100000],
    upfrontPromo: { 25000: 95, 50000: 139, 100000: 225 },
    upfrontStandard: { 25000: 95, 50000: 139, 100000: 225 },
    activationFee: { 25000: 0, 50000: 0, 100000: 0 },
    targetPct: 6,
    maxDdUsd: { 25000: 1000, 50000: 2000, 100000: 3000 },
    riskGuard: {
      25000: "DLL $650 (add-on No-DLL +$30 ở checkout) · Min Profit Day $150",
      50000: "DLL $1.300 (add-on No-DLL +$30 ở checkout) · Min Profit Day $250",
      100000: "DLL $1.800 (add-on No-DLL +$30 ở checkout) · Min Profit Day $500",
    },
    consistency: "Không có (cả Eval lẫn Funded)",
    split: "90% Trader / 10% Quỹ",
    payoutCycle: "5 ngày lãi đạt ngưỡng (tối đa 5 lần rút)",
    maxAccounts: 5,
    maxPayouts: "Tối đa 5 lần rút (đóng TK sau lần thứ 5)",
    caps: {
      25000: "$500 -> $750 -> $750 -> $1.000 -> $1.000",
      50000: "$1.000 -> $1.250 -> $1.500 -> $1.750 -> $2.000",
      100000: "$1.500 -> $1.750 -> $2.000 -> $2.250 -> $2.500",
    },
  },
  "rapid-futures-3d": {
    id: "rapid-futures-3d",
    name: "Rapid Futures (1D / 3D)",
    tagline: "Rút 1–3 ngày · 80/20 Split · Đóng TK sau lần 5",
    availableSizes: [50000, 100000],
    upfrontPromo: { 50000: 101, 100000: 169 },
    upfrontStandard: { 50000: 135, 100000: 225 },
    activationFee: { 50000: 0, 100000: 0 },
    targetPct: 6,
    maxDdUsd: { 50000: 2000, 100000: 3000 },
    riskGuard: {
      50000: "1D: DLL $1.000 (max 1 vi phạm) | 3D: Không DLL, Consistency 40%",
      100000: "1D: DLL $1.500 (max 1 vi phạm) | 3D: Không DLL, Consistency 40%",
    },
    consistency: "1D: Không · 3D: <= 40% Best Day",
    split: "80% Trader / 20% Quỹ",
    payoutCycle: "1 ngày (1D) hoặc 3 ngày (3D) · Không Reset",
    maxAccounts: 5,
    maxPayouts: "Tối đa 5 lần rút (đóng TK sau lần thứ 5)",
    caps: {
      50000: "1D: $1.000/$1.500 | 3D: $2.000 mỗi chu kỳ",
      100000: "1D: $1.500/$2.000 | 3D: $2.000 (R1–2) -> $3.000 (R3–5)",
    },
  },
  instant: {
    id: "instant",
    name: "Instant Funding (CFD/Futures)",
    tagline: "Bỏ qua Eval · Vào thẳng Funded · 90/10 Split",
    availableSizes: [50000, 100000],
    upfrontPromo: { 50000: 262, 100000: 524 },
    upfrontStandard: { 50000: 349, 100000: 699 },
    activationFee: { 50000: 0, 100000: 0 },
    targetPct: 0,
    maxDdUsd: { 50000: 3000, 100000: 5000 },
    riskGuard: {
      50000: "Max Pos Loss 0,5% ($250) hoặc DLL tùy bản · Reset tối đa 2 lần",
      100000: "Max Pos Loss 0,5% ($500) hoặc DLL tùy bản · Reset tối đa 2 lần",
    },
    consistency: "30% Best Day (Target ngầm = Best Day ÷ 0,30)",
    split: "90% Trader / 10% Quỹ",
    payoutCycle: "10 ngày giao dịch active đầu tiên",
    maxAccounts: 10,
    maxPayouts: "Không giới hạn (tới mốc xét IQ Elite)",
    caps: {
      50000: "$1.500 (R1–2) -> $2.000 (R3–4) -> $2.500 (R5+)",
      100000: "$2.000 (R1–2) -> $2.500 (R3–4) -> $3.000 (R5+)",
    },
  },
};

const ALL_PLANS_SUMMARY = [
  {
    plan: "Core CFD + Crypto",
    price: "$29–$39 (50K) · $75–$100 (100K) · $150–$200 (200K)",
    activation: "$129 / $149 / $999",
    targetDd: "Target 8% · EoD 6% ($200K: 5%)",
    riskMode: "Max Pos Loss 1% Eval / 0,5% Funded (3 Strikes)",
    payout: "90/10 · 10 ngày · USDC / Bank",
  },
  {
    plan: "Core Futures",
    price: "$101–$135 (50K) · $169–$225 (100K)",
    activation: "$129 / $149",
    targetDd: "Target 6% · EoD $2.000 / $3.000",
    riskMode: "Max Pos Loss 1% Eval / 0,5% Funded (3 Strikes)",
    payout: "90/10 · 10 ngày · Max 10 TK · Bank / Rise",
  },
  {
    plan: "Core-DLL Futures",
    price: "$101–$135 (50K) · $169–$225 (100K)",
    activation: "$129 / $149",
    targetDd: "Target 6% · EoD $2.000 / $3.000",
    riskMode: "DLL $1.000 / $1.500 (Soft Lock từ 09/11/2026)",
    payout: "90/10 · Tradovate / TV / NT8",
  },
  {
    plan: "Flex Futures (12/2026)",
    price: "$95 (25K) · $139 (50K) · $225 (100K)",
    activation: "$0",
    targetDd: "Target 6% · EoD $1K / $2K / $3K",
    riskMode: "DLL $650/$1.300/$1.800 (add-on +$30 No-DLL)",
    payout: "90/10 · 0% Cons. · 5 ngày lãi · Max 5 lần",
  },
  {
    plan: "Rapid (1D / 3D)",
    price: "$101–$135 (50K) · $169–$225 (100K)",
    activation: "$0 (không Reset)",
    targetDd: "Target 6% · EoD $2.000 / $3.000",
    riskMode: "1D: DLL (1 vi phạm) | 3D: Không DLL + 40% Cons.",
    payout: "80/20 · 1D/3D · Max 5 lần · Futures: Bank",
  },
  {
    plan: "Instant Funding",
    price: "$262–$349 (50K) · $524–$699 (100K)",
    activation: "$0 (max 2 Reset)",
    targetDd: "Theo 30% Cons. · EoD $3K / $5K",
    riskMode: "Max Pos Loss 0,5% (hoặc DLL) · 3 Strikes",
    payout: "90/10 · 10 ngày active · USDC / Bank",
  },
];

const COMMISSIONS_ROWS = [
  {
    asset: "Futures (CME Micros)",
    leverage: "50 Micros ($50K) · 100 Micros ($100K)",
    fee: "$0,80 / side ($1,60 round turn)",
    note: "Tính gộp mở + đóng cho 1 MNQ hoặc MGC. Không phí Swap vì bắt đóng trong phiên.",
  },
  {
    asset: "Futures (CME Minis)",
    leverage: "5 Minis ($50K) · 10 Minis ($100K)",
    fee: "$2,88 / side ($5,76 round turn)",
    note: "Cao hơn ~92% so với TradersYard ($3,00 round turn), nhưng mở được 5–10 Minis.",
  },
  {
    asset: "CFD Forex & Commodities (MT5)",
    leverage: "FX 50x · Commodities 25x",
    fee: "$2,50 / lot / side ($5,00 round turn)",
    note: "1 lot XAU/USD mất $5,00 commission cộng spread và Swap nếu giữ qua đêm.",
  },
  {
    asset: "CFD Indices (MT5)",
    leverage: "25x (cố định)",
    fee: "$0 Commission (Spread + Swap)",
    note: "Quỹ cảnh báo Swap qua đêm cho NASDAQ rất cao (nhất là 3-day swap).",
  },
  {
    asset: "Crypto CFD trên MT5 (GBE)",
    leverage: "Tùy cặp trên MT5",
    fee: "0,06% / side (0,12% round turn)",
    note: "1 BTC giá $100K tốn $120 round turn, trừ thẳng vào Max Pos Loss 0,5%.",
  },
  {
    asset: "Crypto trên Volumetrica (IQC)",
    leverage: "BTC/ETH/SOL 5x · Altcoins 3x",
    fee: "0,035% Taker · 0,016% Maker",
    note: "Có voucher $50 phí khởi đầu. 1 BTC ($100K): $70 (2 Taker), $51 (Taker+Maker), $32 (2 Maker).",
  },
];

const RULES_MATRIX_ROWS = [
  {
    rule: "Scalping dưới 15 giây",
    cfdCrypto: "Siết điều kiện Payout",
    futures: "Siết điều kiện Payout",
    detail: "Không Soft Breach ngay; khi rút tiền phải đạt đồng thời >= 50% lãi và >= 50% số lệnh giữ > 15 giây.",
  },
  {
    rule: "Không hoạt động (8 ngày)",
    cfdCrypto: "Hard Breach (đóng TK)",
    futures: "Hard Breach (đóng TK)",
    detail: "Từ 18:00 ngày 22/10/2026 bỏ phí tháng; mở/đóng >= 1 lệnh mỗi 8 ngày dương lịch (lệnh đang mở tạm dừng đồng hồ).",
  },
  {
    rule: "Tin mạnh (News)",
    cfdCrypto: "Được phép",
    futures: "Được phép",
    detail: "Mọi gói đều cho đánh tin, nhưng trượt giá và giãn spread cộng thẳng vào Max Position Loss 0,5%.",
  },
  {
    rule: "Qua đêm & cuối tuần",
    cfdCrypto: "Được phép (24/7)",
    futures: "CẤM (đóng lúc 16:45 NY)",
    detail: "CFD/Crypto giữ Swing được (tính Swap trên MT5); Futures tự động đóng mọi vị thế lúc 16:45 New York.",
  },
  {
    rule: "Hedging",
    cfdCrypto: "Chỉ trên TK Hedging",
    futures: "Cấm hoàn toàn",
    detail: "Cấm hedge chéo TK/nhóm. Trên Futures cấm cả hedge 2 mã tương quan (vd Long NQ + Short MNQ).",
  },
  {
    rule: "Copy Trading & EA",
    cfdCrypto: "Chỉ giữa TK chính chủ",
    futures: "Chỉ giữa TK chính chủ",
    detail: "Cấm copy tín hiệu ngoài, HFT/latency arb, bot thương mại hộp đen (chỉ dùng EA tự code 100% mã nguồn).",
  },
  {
    rule: "Tài khoản Promo ($9)",
    cfdCrypto: "Tối đa 1 TK / người",
    futures: "Tối đa 1 TK / người",
    detail: "Suốt đời được 1 Promo CFD/Crypto và 1 Promo Futures; cấm reset; tạo nhiều hồ sơ bị khóa toàn bộ.",
  },
];

const ELITE_DD_ROWS = [
  {
    fundedSize: "$25.000 Funded (>= 1 payout)",
    firstFive: "$1.000 / TK",
    nextFive: "$1.000 / TK",
    maxTen: "$10.000 Fixed DD (vốn thật)",
  },
  {
    fundedSize: "$50.000 Funded (>= 1 payout)",
    firstFive: "$2.000 / TK",
    nextFive: "$1.000 / TK",
    maxTen: "$15.000 Fixed DD (5×$2K + 5×$1K)",
  },
  {
    fundedSize: "$100.000 Funded (>= 1 payout)",
    firstFive: "$3.000 / TK",
    nextFive: "$1.000 / TK",
    maxTen: "$20.000 Fixed DD (5×$3K + 5×$1K)",
  },
  {
    fundedSize: "$200.000 Funded (>= 1 payout)",
    firstFive: "$3.500 / TK",
    nextFive: "$1.000 / TK",
    maxTen: "$22.500 Fixed DD (5×$3,5K + 5×$1K)",
  },
];

const COMPETITOR_ROWS = [
  {
    firm: "IQ Capital (Core / Flex)",
    markets: "Crypto + CFD + Futures",
    ddModel: "EoD 5%–6% (Futures $2K–$3K), khóa vốn gốc sau Payout 1",
    riskLimit: "Core: Max Pos Loss 0,5% (3 Strikes) | Core-DLL & Flex: Soft DLL",
    feeStructure: "Core: $29–$169 + Act $129–$999 | Flex: $95–$225 + $0 Act",
    payoutRails: "90/10 · USDC (CFD/Crypto) / Bank / Rise · ~3h · IQ Elite vốn thật",
  },
  {
    firm: "TradersYard (Futures)",
    markets: "100% CME Futures",
    ddModel: "EoD 3%–4%, khóa tại vốn gốc khi đạt +3%/+4%",
    riskLimit: "0% Daily Loss Limit · Scalping 10s (<30% lãi)",
    feeStructure: "$49–$699 một lần · $0 tháng · $0 Act",
    payoutRails: "100% ($300 đầu) -> 90% · Rise/Crypto · Live sau 3–10 payout ($12.750 Max)",
  },
  {
    firm: "Goat Funded Trader (GFT)",
    markets: "CFD (MT5 / TradeLocker)",
    ddModel: "Static 10% (2-Step GOAT) / EoD hoặc Static 6% (1-Step)",
    riskLimit: "Daily DD 4% + Goat Guard (trần lãi ngày 2%)",
    feeStructure: "Sale sâu (~$82 cho 25K 2-Step) · $0 Act",
    payoutRails: "80%–100% · Crypto / Rise · 14 ngày / On-demand · Scaling $2M",
  },
  {
    firm: "FTMO (Chuẩn mực CFD)",
    markets: "CFD + Futures (09/2026)",
    ddModel: "Static 10% (2-Step) · EoD 10% (1-Step)",
    riskLimit: "Daily DD 5% (2-Step) · 3% (1-Step)",
    feeStructure: "~€155–€1.080 · Hoàn 100% phí ở Payout 1",
    payoutRails: "80% -> 90% · Bank / Skrill / Crypto · Không trần · Quantlane chọn lọc",
  },
];

const SOURCES = [
  {
    source: "IQ Capital Rules & Pricing",
    date: "Q4/2026",
    note: "iqcapital.io/general-rules, /pricing, /cfd, /crypto, /futures, /payout.",
  },
  {
    source: "IQ Capital Legal",
    date: "07/2025 – 2026",
    note: "iqcapital.io/imprint (BEYOND IQ CAPITAL Ltd., Saint Lucia), /terms-of-use (luật UAE, Dubai, No Refund), /countries.",
  },
  {
    source: "Help Center (Intercom)",
    date: "11–12/2026",
    note: "support.iqcapital.io/en/: Max-Position-Loss, EoD Drawdown, Core/Rapid Rewards, NEW Flex Plan (01/12/2026), Commissions, Inactivity (22/10/2026), Elite.",
  },
  {
    source: "IQ Elite & Advisory",
    date: "2026",
    note: "iqcapital.io/elite và iqelite.xyz (Christoph Radecker, Patrick Nill, Fabio Valentini, Imre Gams).",
  },
  {
    source: "Trustpilot & Reddit",
    date: "28/11 – 03/12/2026",
    note: "trustpilot.com/review/iqcapital.io (4,7/5 trên 697 review, 12% reply review xấu) và r/PropFirmTester.",
  },
];

function formatUsd(val: number): string {
  return `$${val.toLocaleString("en-US")}`;
}

export function IqCapitalPropFirmArticle() {
  const [selectedPlan, setSelectedPlan] = useState<IqcPlanId>("core-cfd");
  const [selectedSize, setSelectedSize] = useState<IqcSizeUsd>(50000);

  const plan = IQC_PLANS[selectedPlan];
  const effectiveSize = plan.availableSizes.includes(selectedSize)
    ? selectedSize
    : plan.availableSizes[0];

  const promoFee = plan.upfrontPromo[effectiveSize] ?? 0;
  const standardFee = plan.upfrontStandard[effectiveSize] ?? 0;
  const activationFee = plan.activationFee[effectiveSize] ?? 0;
  const totalCostPromo = promoFee + activationFee;
  const totalCostStd = standardFee + activationFee;
  const maxDdUsd = plan.maxDdUsd[effectiveSize] ?? 0;
  const targetUsd = Math.round((effectiveSize * plan.targetPct) / 100);
  const riskGuard = plan.riskGuard[effectiveSize] ?? "";
  const capSummary = plan.caps[effectiveSize] ?? "";
  const costPer1kRisk = maxDdUsd > 0 ? (totalCostPromo / (maxDdUsd / 1000)).toFixed(1) : "N/A";

  const handlePlanChange = (nextPlan: IqcPlanId) => {
    setSelectedPlan(nextPlan);
    if (!IQC_PLANS[nextPlan].availableSizes.includes(selectedSize)) {
      setSelectedSize(IQC_PLANS[nextPlan].availableSizes[0]);
    }
  };

  return (
    <BlogArticleShell
      sections={SECTIONS}
      themeColor="blue"
      readTime="12 phút đọc"
    >
      {/* ============================================================ */}
      {/* EPIGRAPH & KEY FACTS                                         */}
      {/* ============================================================ */}
      <ArticleEpigraph
        kicker="HỒ SƠ QUỸ PROP · CẬP NHẬT 12/2026"
        quote="Phí thi $29–$101 và chia 90% nghe nhẹ. Nhưng hãy tính trước ba thứ: Activation Fee $129–$999, sàn EoD khóa vốn gốc sau payout 1, và trần 0,5% gộp sẵn phí lẫn trượt giá."
        author="Charterm Research Desk · iqcapital.io"
        themeColor="blue"
      />

      <ArticleKeyFacts items={KEY_FACTS} />

      {/* ============================================================ */}
      {/* SECTION 1: PHÁP NHÂN & 3 THỊ TRƯỜNG                          */}
      {/* ============================================================ */}
      <ArticleSection
        id="tong-quan-phap-ly"
        title="Pháp nhân Saint Lucia–Dubai, sáng lập và 3 thị trường"
        subtitle="Mô hình gộp Crypto, CFD và CME Futures."
        icon={Building2Icon}
      >
        <ArticleParagraph>
          <strong>IQ Capital</strong> (<code>iqcapital.io</code>) gộp Crypto, CFD và CME Futures trong cùng khung rủi ro. Pháp nhân trên trang Imprint là <strong>BEYOND IQ CAPITAL Ltd.</strong> (Rodney Bay, Saint Lucia).
        </ArticleParagraph>

        <ArticleParagraph>
          Mục 14 <em>Terms of Use</em> (01/07/2025) chọn luật UAE và tòa án Dubai. Cấu trúc offshore này không có bảo lãnh bán lẻ châu Âu cho tài khoản mô phỏng.
        </ArticleParagraph>

        <ArticleSubheading
          badge="1.1"
          title="Đội ngũ sáng lập, hậu thuẫn vốn và TÜV Rheinland"
        />

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 my-4">
          <ArticleCard variant="blue" className="p-4 space-y-1.5">
            <div className="font-mono text-xs uppercase tracking-wider text-muted-foreground">Managing Director</div>
            <div className="font-serif font-semibold text-foreground">Christoph Radecker</div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Giao dịch từ 2008, đạt +97,3% trong 90 ngày (Á quân WCTC Forex 2022), 4 lần Top 5 Robbins World Cup, từng xây dựng NinjaTrader châu Âu.
            </p>
          </ArticleCard>
          <ArticleCard variant="emerald" className="p-4 space-y-1.5">
            <div className="font-mono text-xs uppercase tracking-wider text-muted-foreground">Advisory Board (IQ Elite)</div>
            <div className="font-serif font-semibold text-foreground">Patrick Nill &amp; Cộng sự</div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Patrick Nill (2 lần vô địch WCTC), Fabio Valentini và Imre Gams. Playbook của họ được dùng để huấn luyện AI Coach trong IQ Elite.
            </p>
          </ArticleCard>
          <ArticleCard variant="amber" className="p-4 space-y-1.5">
            <div className="font-mono text-xs uppercase tracking-wider text-muted-foreground">Hậu thuẫn &amp; Kiểm định</div>
            <div className="font-serif font-semibold text-foreground">$10M+ &amp; TÜV Rheinland</div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Trustpilot nêu hậu thuẫn $10M+ từ Phemex. Chứng nhận TÜV Rheinland (Đức) đánh giá năng lực/quy trình, không phải giấy phép môi giới.
            </p>
          </ArticleCard>
        </div>

        <ArticleSubheading
          badge="1.2"
          title="3 đường ống kỹ thuật tách biệt"
        />

        <ArticleParagraph>
          Chọn nhầm nền tảng lúc mua sẽ không đổi lại được (trừ gói Futures có DLL có thể sang Tradovate).
        </ArticleParagraph>

        <ArticleImage
          src="/images/blog/iq-capital-prop-firm-luat-so-lieu-va-co-che-2026/kien-truc-da-tai-san-iq-capital.jpg"
          alt="Sơ đồ kiến trúc đa tài sản của IQ Capital kết nối Crypto, CFD và CME Futures"
          caption="Ba đường ống độc lập: Volumetrica (FXCM/ByBit), MT5 (BlackBull/GBE Brokers) và Futures (dxFeed/Tradovate)."
        />

        <ArticleCard className="p-0 overflow-hidden my-4">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Nhánh thị trường</Table.Head>
                <Table.Head>Nguồn giá (LP)</Table.Head>
                <Table.Head>Nền tảng</Table.Head>
                <Table.Head>Qua đêm</Table.Head>
                <Table.Head>Đòn bẩy &amp; phí</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {PLATFORM_ROUTING_ROWS.map((row) => (
                <Table.Row key={row.market}>
                  <Table.Cell className="font-semibold text-foreground whitespace-nowrap">{row.market}</Table.Cell>
                  <Table.Cell className="font-mono text-xs">{row.feed}</Table.Cell>
                  <Table.Cell className="text-xs sm:text-sm">{row.platforms}</Table.Cell>
                  <Table.Cell className="text-xs font-medium">{row.overnight}</Table.Cell>
                  <Table.Cell className="text-xs text-muted-foreground">{row.leverage}</Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        </ArticleCard>

        <ArticleCallout
          variant="info"
          title="Việt Nam được hỗ trợ đầy đủ"
          icon={GlobeIcon}
        >
          Việt Nam hợp lệ theo <code>iqcapital.io/countries</code>; quỹ chặn hơn 20 vùng cấm vận. VPN đi du lịch được phép, giả mạo cư trú bị tịch thu tài khoản.
        </ArticleCallout>
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 2: SỐ LIỆU & 5 PHÁT HIỆN ĐỐI CHIẾU                   */}
      {/* ============================================================ */}
      <ArticleSection
        id="so-lieu-va-due-diligence"
        title="Số liệu hoạt động và 5 phát hiện đối chiếu"
        subtitle="Đối chiếu với Trustpilot 697 review, Help Center và Reddit."
        icon={BarChart3Icon}
      >
        <ArticleParagraph>
          IQ Capital đạt <strong>4,7 / 5</strong> trên Trustpilot (89% 5 sao) và công bố trả <strong>$5,5M+</strong> trong ~3 giờ. Đối chiếu nội bộ lộ ra 5 điểm gợn.
        </ArticleParagraph>

        <ArticleCard className="p-0 overflow-hidden my-4">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Hạng mục</Table.Head>
                <Table.Head>Dữ liệu ghi nhận</Table.Head>
                <Table.Head>Chi tiết đối chiếu</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {DUE_DILIGENCE_ROWS.map((row) => (
                <Table.Row key={row.metric}>
                  <Table.Cell className="font-semibold text-foreground">{row.metric}</Table.Cell>
                  <Table.Cell className="font-mono text-xs sm:text-sm font-semibold text-primary">{row.value}</Table.Cell>
                  <Table.Cell className="text-xs sm:text-sm text-muted-foreground">{row.note}</Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        </ArticleCard>

        <ArticleSubheading
          badge="2.1"
          title="5 điểm rủi ro rút ra từ hồ sơ công khai"
        />

        <ArticleParagraph>
          Tổng hợp từ chênh lệch giữa trang marketing, điều khoản và phản hồi cuối 2026:
        </ArticleParagraph>

        <ArticleList ordered>
          <li>
            <strong>Trễ sửa Max DD (12/2026):</strong> Cuối tháng 11/2026, Core Futures 50K giảm từ $3.000 xuống $2.000 (100K xuống $3.000), nhưng trang <code>/general-rules</code> cũ vẫn sót mốc 6% và 5%.
          </li>
          <li>
            <strong>Lệch số liệu nội bộ:</strong> Trang chủ ghi 20.000+ trader, $5,5M+ và Top 1%; trang <code>/payout</code> ghi 2.340+ verified traders và Top 5%; bio Trustpilot ghi $3,5M+ và Top 5%. Quỹ chưa công bố hash payout on-chain.
          </li>
          <li>
            <strong>Activation Fee ngoài bảng giá nhanh:</strong> Trang <code>/pricing</code> chỉ hiện giá thi ($29–$225); phí kích hoạt dòng Core ($129 / $149 / $999) chỉ hiện trong thẻ chi tiết tại <code>/cfd</code> hoặc <code>/crypto</code>.
          </li>
          <li>
            <strong>Hậu kiểm sát 0,5%:</strong> Phản ánh trên <code>r/PropFirmTester</code> và 4% đánh giá 1 sao xoay quanh việc trừ thưởng hoặc đóng tài khoản vì lỗ cộng gộp phí, spread và trượt giá chạm đúng 0,5%.
          </li>
          <li>
            <strong>Phản hồi chậm và không hoàn phí:</strong> Quỹ mới trả lời 12% đánh giá tiêu cực (trung bình trên 1 tháng). Mục 09 Terms of Use quy định No Refund kèm điều khoản bảo mật thông tin liên lạc.
          </li>
        </ArticleList>
      </ArticleSection>

      <ArticleDivider />

      {/* ============================================================ */}
      {/* SECTION 3: 4 DÒNG TÀI KHOẢN & BỘ MÔ PHỎNG                    */}
      {/* ============================================================ */}
      <ArticleSection
        id="cau-truc-4-dong-tai-khoan"
        title="4 dòng tài khoản và bộ mô phỏng chi phí"
        subtitle="1-Step không ép ngày tối thiểu; tính đủ Activation Fee."
        icon={CalculatorIcon}
      >
        <ArticleParagraph>
          Gồm 4 nhánh: Core/Core-DLL (dài hơi, có Activation), Flex Futures (01/12/2026, $0 Activation, đóng sau 5 lần rút), Rapid 1D/3D (80/20, đóng sau 5 lần rút) và Instant. Gói $9 Promo giới hạn 1 CFD/Crypto và 1 Futures suốt đời, cấm reset.
        </ArticleParagraph>

        {/* Interactive Plan Simulator */}
        <ArticleCard variant="blue" className="space-y-5 my-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-subtle pb-4">
            <div>
              <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-muted-foreground">
                Mô phỏng thông số · iqcapital.io &amp; Help Center (12/2026)
              </div>
              <h4 className="font-serif text-lg font-semibold text-foreground mt-1">
                {plan.name} ({formatUsd(effectiveSize)})
              </h4>
            </div>
            <Badge variant="info" size="sm" className="font-mono">
              {plan.tagline}
            </Badge>
          </div>

          <div className="space-y-3">
            <div className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
              1. Chọn dòng sản phẩm
            </div>
            <div className="flex flex-wrap gap-2">
              {(Object.keys(IQC_PLANS) as IqcPlanId[]).map((id) => (
                <Button
                  key={id}
                  size="xs"
                  variant={selectedPlan === id ? "default" : "outline"}
                  onClick={() => handlePlanChange(id)}
                >
                  {IQC_PLANS[id].name}
                </Button>
              ))}
            </div>

            <div className="text-xs font-mono uppercase tracking-wider text-muted-foreground pt-1">
              2. Chọn quy mô tài khoản danh nghĩa
            </div>
            <div className="flex flex-wrap gap-2">
              {IQC_SIZES.map((size) => {
                const enabled = plan.availableSizes.includes(size);
                return (
                  <Button
                    key={size}
                    size="xs"
                    disabled={!enabled}
                    variant={effectiveSize === size ? "default" : "outline"}
                    onClick={() => enabled && setSelectedSize(size)}
                  >
                    <span className="font-mono">{formatUsd(size)}</span>
                  </Button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 pt-1">
            <div className="rounded-lg border border-border bg-background/60 p-2.5 sm:p-3">
              <div className="text-[11px] font-mono text-muted-foreground">Phí thi (Promo / Chuẩn)</div>
              <div className="font-mono text-base sm:text-lg font-bold text-foreground mt-1 tabular-nums">
                {formatUsd(promoFee)}
                {standardFee !== promoFee ? ` / ${formatUsd(standardFee)}` : ""}
              </div>
            </div>
            <div className="rounded-lg border border-border bg-background/60 p-2.5 sm:p-3">
              <div className="text-[11px] font-mono text-muted-foreground">Activation Fee</div>
              <div className="font-mono text-base sm:text-lg font-bold text-warn mt-1 tabular-nums">
                {activationFee === 0 ? "$0 (Free)" : formatUsd(activationFee)}
              </div>
            </div>
            <div className="rounded-lg border border-border bg-background/60 p-2.5 sm:p-3">
              <div className="text-[11px] font-mono text-muted-foreground">Tổng vốn tối thiểu</div>
              <div className="font-mono text-base sm:text-lg font-bold text-primary mt-1 tabular-nums">
                {formatUsd(totalCostPromo)}
                {totalCostStd !== totalCostPromo ? `–${formatUsd(totalCostStd)}` : ""}
              </div>
            </div>
            <div className="rounded-lg border border-border bg-background/60 p-2.5 sm:p-3">
              <div className="text-[11px] font-mono text-muted-foreground">Target qua vòng</div>
              <div className="font-mono text-base sm:text-lg font-bold text-bull mt-1 tabular-nums">
                {plan.targetPct === 0 ? "Vào thẳng" : `+${formatUsd(targetUsd)} (${plan.targetPct}%)`}
              </div>
            </div>
            <div className="rounded-lg border border-border bg-background/60 p-2.5 sm:p-3">
              <div className="text-[11px] font-mono text-muted-foreground">Max EoD Drawdown</div>
              <div className="font-mono text-base sm:text-lg font-bold text-bear mt-1 tabular-nums">
                -{formatUsd(maxDdUsd)} ({((maxDdUsd / effectiveSize) * 100).toFixed(1)}%)
              </div>
            </div>
            <div className="rounded-lg border border-border bg-background/60 p-2.5 sm:p-3">
              <div className="text-[11px] font-mono text-muted-foreground">Chi phí / $1K DD</div>
              <div className="font-mono text-base sm:text-lg font-bold text-foreground mt-1 tabular-nums">
                ${costPer1kRisk}
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-border bg-muted/25 p-3.5 sm:p-4 grid grid-cols-1 md:grid-cols-2 gap-2.5 text-xs sm:text-sm">
            <div className="space-y-1">
              <div>
                <span className="font-mono text-muted-foreground">Khóa rủi ro: </span>
                <span className="font-medium text-foreground">{riskGuard}</span>
              </div>
              <div>
                <span className="font-mono text-muted-foreground">Consistency: </span>
                <span className="font-medium text-foreground">{plan.consistency}</span>
              </div>
            </div>
            <div className="space-y-1 md:text-right">
              <div>
                <span className="font-mono text-muted-foreground">Split &amp; Chu kỳ: </span>
                <span className="font-semibold text-primary">{plan.split}</span> · {plan.payoutCycle}
              </div>
              <div>
                <span className="font-mono text-muted-foreground">Trần mỗi lần rút: </span>
                <span className="font-medium text-foreground">{capSummary}</span>
              </div>
              <div className="text-xs text-muted-foreground">
                Giới hạn: tối đa {plan.maxAccounts} TK · {plan.maxPayouts}
              </div>
            </div>
          </div>
        </ArticleCard>

        <ArticleSubheading
          badge="3.1"
          title="Bảng đối chiếu 6 biến thể sản phẩm (12/2026)"
        />

        <ArticleParagraph>
          Bảng sau tách rõ Activation Fee, luật rủi ro và cổng rút tiền của từng biến thể.
        </ArticleParagraph>

        <ArticleCard className="p-0 overflow-hidden my-4">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Dòng gói</Table.Head>
                <Table.Head>Phí mua</Table.Head>
                <Table.Head>Activation</Table.Head>
                <Table.Head>Target &amp; EoD</Table.Head>
                <Table.Head>Chặn rủi ro</Table.Head>
                <Table.Head>Payout &amp; Kênh rút</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {ALL_PLANS_SUMMARY.map((row) => (
                <Table.Row key={row.plan}>
                  <Table.Cell className="font-semibold text-foreground whitespace-nowrap">{row.plan}</Table.Cell>
                  <Table.Cell className="font-mono text-xs text-primary">{row.price}</Table.Cell>
                  <Table.Cell className="font-mono text-xs font-semibold">{row.activation}</Table.Cell>
                  <Table.Cell className="text-xs">{row.targetDd}</Table.Cell>
                  <Table.Cell className="text-xs text-muted-foreground">{row.riskMode}</Table.Cell>
                  <Table.Cell className="text-xs">{row.payout}</Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        </ArticleCard>

        <ArticleCallout
          variant="info"
          title="Tính tổng chi phí thật"
          icon={LayersIcon}
        >
          Core CFD 200K có phí thi $150–$200 nhưng Activation Fee lên tới <strong>$999</strong> (gấp khoảng 5–6,7 lần phí thi), đưa tổng vốn lên $1.149–$1.199 mà không hoàn phí. Ở mốc Futures 50K, Flex Futures ($139, $0 Activation) rẻ hơn Core Futures ($230–$264 gồm Activation) nếu bạn chỉ nhắm 5 lần rút (trần gộp $7.500, thực nhận $6.750 sau chia 90/10).
        </ArticleCallout>
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 4: EOD TRAILING, MAX POSITION LOSS & 3 STRIKES       */}
      {/* ============================================================ */}
      <ArticleSection
        id="co-che-eod-va-max-position-loss"
        title="EoD Trailing, Max Position Loss 0,5% và 3 Strikes"
        subtitle="Đệm rủi ro trước và sau payout đầu tiên."
        icon={ShieldCheckIcon}
      >
        <ArticleSubheading
          badge="4.1"
          title="EoD Trailing và khóa sàn lên vốn gốc sau payout 1"
        />

        <ArticleParagraph>
          100% gói dùng EoD Trailing, chốt <strong>17:15 EST / 23:15 CET</strong> (05:15 sáng VN mùa đông) cho Core; Rapid chốt 16:45 EST / 22:45 CET (04:45 sáng VN mùa đông). Lãi thả nổi không kéo sàn.
        </ArticleParagraph>

        <IqCapitalEodFreezeChart />

        <ArticleParagraph>
          Sau payout 1, sàn khóa cứng ở vốn gốc ($50K / $100K / $200K); đệm còn lại chỉ bằng lãi giữ lại. Ví dụ chuẩn $100K:
        </ArticleParagraph>

        <ArticleList spacing="tight">
          <li>Khởi tạo tài khoản $100.000 (EoD 6%): sàn đặt tại $94.000.</li>
          <li>Ngày 1 đóng $102.000, sàn nâng lên $96.000. Ngày 2 lùi về $100.500, sàn vẫn giữ nguyên $96.000.</li>
          <li>Ngày 3 đóng $103.000, sàn nâng lên $97.000.</li>
          <li>Ngày 4 rút $1.500 (còn $101.500), sàn lập tức khóa cứng tại $100.000; đệm chịu lỗ thực tế chỉ còn đúng $1.500.</li>
        </ArticleList>

        <ArticleSubheading
          badge="4.2"
          title="Max Position Loss 0,5%, 3 Strikes và Soft Lock DLL"
        />

        <ArticleParagraph>
          Core và Instant (bản không DLL) chặn lỗ 1% khi thi và <strong>0,5% khi Funded</strong> ($250 trên 50K; $500 trên 100K), gộp cả spread, commission và trượt giá. Mọi lệnh cùng một mã (như 2 lệnh XAUUSD hoặc NQ) đều cộng làm một vị thế; quỹ khuyên chỉ rủi ro 0,25%–0,40%.
        </ArticleParagraph>

        <ArticleImage
          src="/images/blog/iq-capital-prop-firm-luat-so-lieu-va-co-che-2026/co-che-eod-va-3-strikes.jpg"
          alt="Minh họa cơ chế End-of-Day Trailing Drawdown và hệ thống 3 Strikes của IQ Capital"
          caption="Hai lớp bảo vệ: sàn EoD khóa tại vốn gốc sau payout đầu và cơ chế 3 Strikes (2 Soft Breach, lần 3 đóng tài khoản)."
        />

        <ArticleList>
          <li>
            <strong>Core (3 Strikes):</strong> Vi phạm lần 1 và 2 là Soft Breach (tự đóng vị thế, tài khoản vẫn sống). Strike không bao giờ reset; chạm lần 3 là Hard Breach đóng tài khoản. Hai lệnh cùng mã đóng cùng thời điểm chỉ tính 1 strike.
          </li>
          <li>
            <strong>Core-DLL Futures (từ 09/11/2026):</strong> Bỏ giới hạn từng lệnh, thay bằng DLL ($1.000 trên 50K; $1.500 trên 100K). Chạm DLL sẽ đóng lệnh và khóa tới hết ngày rồi mở lại hôm sau, không đóng tài khoản dù lặp lại; bắt buộc chọn nhánh này để migrate sang Tradovate, TradingView hoặc NinjaTrader.
          </li>
        </ArticleList>
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 5: CONSISTENCY, RÚT 50% & BIỂU PHÍ                   */}
      {/* ============================================================ */}
      <ArticleSection
        id="consistency-rut-thuong-va-phi"
        title="Consistency 30%, rút 50% và biểu phí thực tế"
        subtitle="Quy tắc mở nút payout và chênh lệch phí Volumetrica vs. MT5."
        icon={CoinsIcon}
      >
        <ArticleParagraph>
          Core Funded và Instant áp Consistency 30% (Rapid 3D: 40%; Eval Core và Flex: 0%), reset về 0 sau mỗi payout. Công thức: <code>Best Day &lt;= 30% × Tổng lãi</code> (lãi ngày $1.500 đẩy target lên $5.000).
        </ArticleParagraph>

        <ArticleSubheading
          badge="5.1"
          title="Điều kiện mở payout và quy tắc 50% lãi mới"
        />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 my-4">
          <ArticleCard className="p-4 space-y-2.5">
            <div className="font-serif font-semibold text-foreground">
              4 điều kiện rút (Core / Core-DLL)
            </div>
            <ArticleList ordered spacing="tight" className="text-xs sm:text-sm text-muted-foreground">
              <li>Đủ 10 ngày active (ngày thứ 10 chốt 23:15 CET).</li>
              <li>Đạt Consistency &lt;= 30% trong chu kỳ.</li>
              <li>Thỏa Scalping 15 giây (&gt;= 50% lãi và &gt;= 50% lệnh).</li>
              <li>Không quá 2 lần Soft Breach (Max Pos Loss).</li>
            </ArticleList>
          </ArticleCard>

          <ArticleCard className="p-4 space-y-2.5">
            <div className="font-serif font-semibold text-foreground">
              Luật rút 50% và 50% lãi mới (từ lần 2)
            </div>
            <ArticleList spacing="tight" className="text-xs sm:text-sm text-muted-foreground">
              <li>Rút tối đa 50% tổng lãi hiện có và không vượt trần Cap của gói.</li>
              <li>100K Core lãi $6.000: trần lần 1–2 là $2.000 (nhận $1.800 sau 90/10), còn $4.000 làm đệm.</li>
              <li>Từ lần rút 2: muốn rút X phải tạo thêm tối thiểu 50% × X lãi mới tính từ sau lần rút trước.</li>
            </ArticleList>
          </ArticleCard>
        </div>

        <IqCapitalPayoutCapsChart />

        <ArticleSubheading
          badge="5.2"
          title="Phí hoa hồng và đòn bẩy theo nền tảng"
        />

        <ArticleParagraph>
          Phí trừ thẳng vào trần 0,5%. Crypto trên MT5 (GBE) thu 0,12% round turn ($120/BTC $100K), đắt hơn Volumetrica 1,7x (Taker) đến 3,8x (Maker).
        </ArticleParagraph>

        <ArticleCard className="p-0 overflow-hidden my-4">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Tài sản / Nền tảng</Table.Head>
                <Table.Head>Đòn bẩy / Volume</Table.Head>
                <Table.Head>Hoa hồng</Table.Head>
                <Table.Head>Lưu ý thực chiến</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {COMMISSIONS_ROWS.map((row) => (
                <Table.Row key={row.asset}>
                  <Table.Cell className="font-semibold text-foreground">{row.asset}</Table.Cell>
                  <Table.Cell className="font-mono text-xs">{row.leverage}</Table.Cell>
                  <Table.Cell className="font-mono text-xs font-semibold text-primary">{row.fee}</Table.Cell>
                  <Table.Cell className="text-xs text-muted-foreground">{row.note}</Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        </ArticleCard>
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 6: LUẬT HÀNH VI & INACTIVITY 8 NGÀY                  */}
      {/* ============================================================ */}
      <ArticleSection
        id="luat-hanh-vi-va-inactivity"
        title="Scalping 15 giây, luật 8 ngày và quy tắc hành vi"
        subtitle="Quy định từ 22/10/2026: miễn phí tháng, thêm hạn 8 ngày."
        icon={ShieldAlertIcon}
      >
        <ArticleParagraph>
          Mua sau 18:00 ngày 22/10/2026 được miễn phí tháng cũ ($5 CFD/Crypto, $19 Futures). Bù lại, quỹ áp luật <strong>8 ngày</strong> không hoạt động (tạm dừng nếu đang có lệnh mở) và hạn Challenge 90 ngày; tài khoản Funded và Instant không giới hạn thời gian.
        </ArticleParagraph>

        <ArticleCard className="p-0 overflow-hidden my-4">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Quy tắc</Table.Head>
                <Table.Head>CFD &amp; Crypto</Table.Head>
                <Table.Head>CME Futures</Table.Head>
                <Table.Head>Chi tiết áp dụng</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {RULES_MATRIX_ROWS.map((row) => (
                <Table.Row key={row.rule}>
                  <Table.Cell className="font-semibold text-foreground whitespace-nowrap">{row.rule}</Table.Cell>
                  <Table.Cell className="font-mono text-xs text-primary">{row.cfdCrypto}</Table.Cell>
                  <Table.Cell className="font-mono text-xs text-warn">{row.futures}</Table.Cell>
                  <Table.Cell className="text-xs text-muted-foreground">{row.detail}</Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        </ArticleCard>

        <ArticleCallout
          variant="warning"
          title="Scalping 15 giây và giới hạn 5 tài khoản"
          icon={ClockIcon}
        >
          Khi xin rút, cả số lệnh (&gt;= 50%) lẫn lợi nhuận (&gt;= 50%) phải giữ trên <strong>15 giây</strong>. Rapid và Flex chỉ mở tối đa 5 TK active (gộp chung trần 10 TK Funded).
        </ArticleCallout>
      </ArticleSection>

      <ArticleDivider />

      {/* ============================================================ */}
      {/* SECTION 7: IQ ELITE                                          */}
      {/* ============================================================ */}
      <ArticleSection
        id="lo-trinh-iq-elite"
        title="IQ Elite: lên vốn thật và cooldown 5–10 tuần"
        subtitle="Vốn live $0 khởi điểm, rút hàng tuần 90/10."
        icon={AwardIcon}
      >
        <ArticleParagraph>
          <strong>IQ Elite</strong> đưa trader ổn định sang vốn thật (186 người theo trang giới thiệu), kèm Daily Prep, Monthly Flashback và AI Coach.
        </ArticleParagraph>

        <ArticleImage
          src="/images/blog/iq-capital-prop-firm-luat-so-lieu-va-co-che-2026/lo-trinh-funded-den-iq-elite.jpg"
          alt="Lộ trình thăng hạng từ Challenge lên Funded mô phỏng và IQ Elite vốn thật"
          caption="Ba tầng: Challenge 1-Step -> Funded mô phỏng -> hợp nhất thành tài khoản vốn thật IQ Elite rút hàng tuần."
        />

        <ArticleList>
          <li>
            <strong>Điều kiện mời:</strong> Thuộc Top 1%–5%, từng đạt Elite trước đó, hoặc chạm trần thưởng tích lũy $25.000 mỗi tài khoản.
          </li>
          <li>
            <strong>Vận hành:</strong> Các tài khoản mô phỏng cũ bị tắt khi lên Elite. Số dư khởi điểm $0, chia lãi 90/10, rút tới 100% lãi mỗi tuần (Fixed Max DD giữ nguyên).
          </li>
          <li>
            <strong>Cooldown:</strong> Nếu làm cháy tài khoản Elite, bạn bị khóa mở Challenge lẫn Funded mới từ 5 đến 10 tuần.
          </li>
        </ArticleList>

        <ArticleParagraph>
          Mức Fixed Max DD vốn thật khi gộp tối đa 10 tài khoản Funded (&gt;= 1 payout):
        </ArticleParagraph>

        <ArticleCard className="p-0 overflow-hidden my-4">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Cỡ TK Funded</Table.Head>
                <Table.Head>5 TK đầu</Table.Head>
                <Table.Head>TK thứ 6–10</Table.Head>
                <Table.Head>Tổng Fixed DD (10 TK)</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {ELITE_DD_ROWS.map((row) => (
                <Table.Row key={row.fundedSize}>
                  <Table.Cell className="font-semibold text-foreground">{row.fundedSize}</Table.Cell>
                  <Table.Cell className="font-mono text-xs sm:text-sm text-primary">{row.firstFive}</Table.Cell>
                  <Table.Cell className="font-mono text-xs sm:text-sm">{row.nextFive}</Table.Cell>
                  <Table.Cell className="font-mono text-xs sm:text-sm font-bold text-bull">{row.maxTen}</Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        </ArticleCard>
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 8: SO SÁNH & TRADER VIỆT NAM                         */}
      {/* ============================================================ */}
      <ArticleSection
        id="so-sanh-va-trader-viet"
        title="So sánh đối thủ và 4 lưu ý cho trader Việt"
        subtitle="So với TradersYard, GFT, FTMO và điều chỉnh UTC+7."
        icon={GlobeIcon}
      >
        <ArticleParagraph>
          Đối chiếu drawdown, giới hạn ngày và cổng rút tiền của 4 quỹ cuối 2026:
        </ArticleParagraph>

        <ArticleCard className="p-0 overflow-hidden my-4">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Quỹ Prop</Table.Head>
                <Table.Head>Thị trường</Table.Head>
                <Table.Head>Drawdown</Table.Head>
                <Table.Head>Giới hạn rủi ro</Table.Head>
                <Table.Head>Chi phí</Table.Head>
                <Table.Head>Rút tiền &amp; Live</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {COMPETITOR_ROWS.map((row) => (
                <Table.Row key={row.firm}>
                  <Table.Cell className="font-semibold text-foreground whitespace-nowrap">{row.firm}</Table.Cell>
                  <Table.Cell className="text-xs">{row.markets}</Table.Cell>
                  <Table.Cell className="text-xs">{row.ddModel}</Table.Cell>
                  <Table.Cell className="text-xs text-muted-foreground">{row.riskLimit}</Table.Cell>
                  <Table.Cell className="text-xs">{row.feeStructure}</Table.Cell>
                  <Table.Cell className="text-xs text-muted-foreground">{row.payoutRails}</Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        </ArticleCard>

        <ArticleSubheading
          badge="8.1"
          title="4 điều chỉnh khi giao dịch từ Việt Nam"
        />

        <ArticleList>
          <li>
            <strong>Giờ chốt (UTC+7):</strong> Core 05:15 sáng (mùa hè 04:15); Futures auto-close 04:45 (03:45 hè).
          </li>
          <li>
            <strong>Cổng rút:</strong> Core/Rapid CFD &amp; Crypto có USDC (ERC-20); Rapid Futures chỉ Bank Transfer; Futures chuẩn có Rise.
          </li>
          <li>
            <strong>Nền tảng &amp; size:</strong> Crypto ưu tiên Volumetrica (voucher $50) thay MT5 0,12%; Futures 50K ưu tiên Micro (MNQ, MGC).
          </li>
          <li>
            <strong>Chọn DLL nếu hay nhồi lệnh:</strong> Core-DLL hoặc Flex (+$30 No-DLL) để dùng TradingView / Tradovate.
          </li>
        </ArticleList>
      </ArticleSection>

      <ArticleDivider />

      {/* ============================================================ */}
      {/* SECTION 9: KẾT LUẬN, CHECKLIST & NGUỒN                       */}
      {/* ============================================================ */}
      <ArticleSection
        id="ket-luan-va-nguon"
        title="Chọn gói, checklist 5 bước và nguồn gốc"
        subtitle="Tổng kết nhanh và tư liệu đối chiếu 12/2026."
        icon={BookOpenIcon}
      >
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <ArticlePillarCard
            pillarNumber={1}
            title="Flex Futures ($0 phí ẩn)"
            badgeColor="emerald"
          >
            $95–$225 một lần, $0 Activation Fee, 0% Consistency, tùy chọn +$30 No-DLL. Hợp để lấy 5 vòng rút (50K tới $6.750 net).
          </ArticlePillarCard>

          <ArticlePillarCard
            pillarNumber={2}
            title="Core-DLL & Volumetrica"
            badgeColor="blue"
          >
            Đi đường dài lên IQ Elite: chọn Core-DLL (Soft Lock từ 09/11/2026) hoặc Volumetrica để rút qua USDC.
          </ArticlePillarCard>

          <ArticlePillarCard
            pillarNumber={3}
            title="Chừa đệm phí & payout 1"
            badgeColor="amber"
          >
            Ở trần 0,5% chỉ nên đặt rủi ro 0,25%–0,35%; sau payout 1 hãy giữ lại 6–8R trên tài khoản.
          </ArticlePillarCard>
        </div>

        <ArticleQuote
          quote="Giá vé $29 hay $101 chưa phải giá thật. Giá thật nằm ở Activation Fee, đệm sau payout 1 và cách tính trượt giá."
          context="Charterm Research Desk · 12/2026"
        />

        <ArticleSubheading
          badge="9.1"
          title="Checklist 5 bước trước khi thanh toán"
        />

        <ArticleList ordered>
          <li>Cộng Activation Fee ($129–$999 Core; $0 Flex/Rapid/Instant).</li>
          <li>Chốt nền tảng Volumetrica, MT5 hay Futures ngay lúc mua.</li>
          <li>Kiểm tra Max DD trên Dashboard (50K Futures $2.000).</li>
          <li>Nhắc lịch 8 ngày và giữ đa số lệnh &gt; 20 giây.</li>
          <li>Test payout đầu ở gói $50K trước khi mở thêm TK.</li>
        </ArticleList>

        <ArticleSubheading
          badge="9.2"
          title="Nguồn tư liệu sơ cấp (12/2026)"
        />

        <ArticleParagraph>
          Trích xuất từ trang luật, Help Center và hồ sơ cộng đồng đầu tháng 12/2026.
        </ArticleParagraph>

        <ArticleCard className="p-0 overflow-hidden">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Nguồn</Table.Head>
                <Table.Head>Thời điểm</Table.Head>
                <Table.Head>Phạm vi dữ liệu</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {SOURCES.map((item) => (
                <Table.Row key={item.source}>
                  <Table.Cell className="font-semibold text-foreground whitespace-nowrap">{item.source}</Table.Cell>
                  <Table.Cell className="font-mono text-xs whitespace-nowrap">{item.date}</Table.Cell>
                  <Table.Cell className="text-xs sm:text-sm text-muted-foreground">{item.note}</Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        </ArticleCard>
      </ArticleSection>
    </BlogArticleShell>
  );
}
