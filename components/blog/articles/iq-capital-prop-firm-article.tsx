"use client";

import { useState } from "react";
import {
  AlertTriangleIcon,
  AwardIcon,
  BarChart3Icon,
  BookOpenIcon,
  Building2Icon,
  CalculatorIcon,
  CheckCircle2Icon,
  ClockIcon,
  CoinsIcon,
  GlobeIcon,
  LayersIcon,
  ShieldAlertIcon,
  ShieldCheckIcon,
  SparklesIcon,
  TrendingUpIcon,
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
import { IqCapitalEodFreezeChart } from "../diagrams/charts/iq-capital-eod-freeze-chart";
import { IqCapitalPayoutCapsChart } from "../diagrams/charts/iq-capital-payout-caps-chart";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { Table } from "@/components/panelui/table";

const SECTIONS: BlogSectionItem[] = [
  {
    id: "tong-quan-phap-ly",
    label: "IQ Capital là gì? Pháp nhân Saint Lucia–Dubai, Christoph Radecker & Kiến trúc 3 thị trường",
    icon: Building2Icon,
    cat: "Tổng quan & Pháp lý",
  },
  {
    id: "so-lieu-va-due-diligence",
    label: "Số liệu hoạt động, Trustpilot 4,7/5 & 5 phát hiện kiểm toán hai chiều",
    icon: BarChart3Icon,
    cat: "Due Diligence",
  },
  {
    id: "cau-truc-4-dong-tai-khoan",
    label: "Giải phẫu 4 dòng tài khoản: Core, Flex (mới 12/2026), Rapid, Instant & Bộ mô phỏng",
    icon: CalculatorIcon,
    cat: "Cấu trúc gói",
  },
  {
    id: "co-che-eod-va-max-position-loss",
    label: "Luật sống còn: EoD Trailing Drawdown, Max Position Loss 0,5% & Hệ thống 3 Strikes",
    icon: ShieldCheckIcon,
    cat: "Quản trị rủi ro",
  },
  {
    id: "consistency-rut-thuong-va-phi",
    label: "Consistency 30%, cơ chế rút 50% + 50% lãi mới & Biểu phí hoa hồng thực tế",
    icon: CoinsIcon,
    cat: "Payout & Chi phí",
  },
  {
    id: "luat-hanh-vi-va-inactivity",
    label: "Luật hành vi: Scalping 15 giây, Không hoạt động 8 ngày, Tin tức, Hedging & Copy",
    icon: ShieldAlertIcon,
    cat: "Quy tắc hành vi",
  },
  {
    id: "lo-trinh-iq-elite",
    label: "Lộ trình IQ Elite: Chuyển từ mô phỏng lên vốn thật Live Market & Cooldown 5–10 tuần",
    icon: AwardIcon,
    cat: "IQ Elite",
  },
  {
    id: "so-sanh-va-trader-viet",
    label: "Đặt cạnh FTMO, GFT, TradersYard & Chiến thuật tối ưu cho Trader Việt Nam",
    icon: GlobeIcon,
    cat: "Đối chiếu & Địa phương",
  },
  {
    id: "ket-luan-va-nguon",
    label: "Kết luận, 5 nguyên tắc sống sót, Checklist trước khi mua & Nguồn kiểm chứng",
    icon: BookOpenIcon,
    cat: "Tổng kết & Nguồn",
  },
];

/* ------------------------------------------------------------------ */
/* Verified Data Constants (iqcapital.io & support.iqcapital.io 2026) */
/* ------------------------------------------------------------------ */

const KPI_CARDS = [
  {
    value: "20.000+",
    label: "Trader hoạt động tại 52 quốc gia (Việt Nam nằm trong danh sách được chấp nhận)",
  },
  {
    value: "$5,5M+",
    label: "Tổng thưởng công bố đã chi trả; tốc độ trung bình ~3 giờ (cam kết trong 48 giờ)",
  },
  {
    value: "4,7 / 5",
    label: "Điểm Trustpilot trên 697 đánh giá (89% 5 sao; chỉ phản hồi 12% review tiêu cực)",
  },
  {
    value: "90 / 10",
    label: "Tỷ lệ chia thưởng phẳng ngay từ $1 đầu tiên trên Core, Flex và Instant (Rapid 80/20)",
  },
  {
    value: "10 TK / $2M",
    label: "Tối đa 10 tài khoản Core mỗi nhánh (CFD/Crypto tới $2M; Futures tới $1M) + IQ Elite",
  },
];

const PLATFORM_ROUTING_ROWS = [
  {
    market: "Crypto & CFD (IQC)",
    feed: "FXCM / ByBit",
    platforms: "Volumetrica (IQC Trader Web / Desktop)",
    overnight: "Được phép (24/7, có bảo trì định kỳ)",
    leverage: "Crypto 5x (BTC/ETH/SOL) · 3x Altcoins; Phí Maker 0,016% / Taker 0,035%",
  },
  {
    market: "CFD Đa tài sản (MT5)",
    feed: "BlackBull Markets / GBE Brokers",
    platforms: "MetaTrader 5 (MT5)",
    overnight: "Được phép (tính phí Swap qua đêm)",
    leverage: "FX 50x · Indices & Commodities 25x; Crypto CFD MT5 phí 0,12% RT",
  },
  {
    market: "Futures (CME / Sàn tập trung)",
    feed: "dxFeed prop / Tradovate",
    platforms: "DeepCharts (+Web), ATAS/ATAS-X (macOS), Quantower, Tradovate, TradingView, NinjaTrader",
    overnight: "CẤM — Tự động đóng lệnh 16:45 New York (04:45 giờ VN mùa đông)",
    leverage: "Theo số Contract: 5 Minis / 50 Micros ($50K) · 10 Minis / 100 Micros ($100K)",
  },
];

const DUE_DILIGENCE_ROWS = [
  {
    metric: "Pháp nhân & Tài phán giải quyết tranh chấp",
    value: "BEYOND IQ CAPITAL Ltd. (Saint Lucia) · Luật UAE (Dubai)",
    note: "Đăng ký tại Rodney Bay, Gros Islet, Saint Lucia; nhưng Điều khoản sử dụng (01/07/2025) quy định luật áp dụng là UAE và tòa án giải quyết tranh chấp độc quyền đặt tại Dubai.",
  },
  {
    metric: "Người sáng lập & Ban cố vấn",
    value: "Christoph Radecker · Patrick Nill · Fabio Valentini",
    note: "Christoph Radecker (+97,3% trong 90 ngày, Á quân WCTC Forex 2022, 4 lần Top 5 Robbins World Cup, từng xây dựng NinjaTrader châu Âu); Patrick Nill (2 lần vô địch WCTC).",
  },
  {
    metric: "Hậu thuẫn vốn & Chứng nhận",
    value: "$10M+ Institutional · TÜV Rheinland",
    note: "Hồ sơ Trustpilot nêu hậu thuẫn $10M+ từ Phemex; trang chủ công bố là prop firm đầu tiên có chứng nhận chuyên môn từ TÜV Rheinland (Đức).",
  },
  {
    metric: "Trustpilot Snapshot (cập nhật 12/2026)",
    value: "4,7 / 5 sao · 697 đánh giá (657 trong 12 tháng)",
    note: "89% 5 sao · 5% 4 sao · <1% 3 sao · <1% 2 sao · 4% 1 sao. Claimed 09/2025 (gói trả phí), có mời khách đánh giá. Điểm trừ: chỉ trả lời 12% review tiêu cực, thời gian phản hồi > 1 tháng.",
  },
  {
    metric: "Mâu thuẫn số liệu marketing nội bộ",
    value: "20.000+ / $5,5M+ / Top 1% vs. 2.340+ / $3,5M+ / Top 5%",
    note: "Trang chủ ghi 20.000+ trader, $5,5M+ payout và Top 1% vào Elite; trang /payout ghi 2.340+ verified traders và Top 5%; bio Trustpilot ghi $3,5M+ và Top 5%.",
  },
  {
    metric: "Biến động Max Drawdown Futures (12/2026)",
    value: "Core Futures 50K giảm từ $3.000 xuống $2.000",
    note: "Nhiều trader phản ánh trên Trustpilot ngày 28/11/2026 về việc quỹ giảm Max DD gói Core Futures 50K xuống $2.000 (100K xuống $3.000) trong khi vài trang luật cũ vẫn ghi 6%.",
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
      50000: "Max Pos Loss 1% ($500) thi / 0,5% ($250) Funded (3 Strikes)",
      100000: "Max Pos Loss 1% ($1.000) thi / 0,5% ($500) Funded (3 Strikes)",
      200000: "Max Pos Loss 1% ($2.000) thi / 0,5% ($1.000) Funded (3 Strikes)",
    },
    consistency: "Thi: Không · Funded: <= 30% Best Day",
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
      50000: "Max Pos Loss 1% ($500) thi / 0,5% ($250) Funded · 5 Minis / 50 Micros",
      100000: "Max Pos Loss 1% ($1.000) thi / 0,5% ($500) Funded · 10 Minis / 100 Micros",
    },
    consistency: "Thi: Không · Funded: <= 30% Best Day",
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
    tagline: "Soft DLL khóa ngày · Không giới hạn lỗ từng lệnh",
    availableSizes: [50000, 100000],
    upfrontPromo: { 50000: 101, 100000: 169 },
    upfrontStandard: { 50000: 135, 100000: 225 },
    activationFee: { 50000: 129, 100000: 149 },
    targetPct: 6,
    maxDdUsd: { 50000: 2000, 100000: 3000 },
    riskGuard: {
      50000: "DLL $1.000/ngày (Soft Lock khóa tới hôm sau) · Hỗ trợ Tradovate",
      100000: "DLL $1.500/ngày (Soft Lock khóa tới hôm sau) · Hỗ trợ Tradovate",
    },
    consistency: "Thi: Không · Funded: <= 30% Best Day",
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
    tagline: "$0 Activation · 0% Consistency · Chu kỳ 5 ngày lãi",
    availableSizes: [25000, 50000, 100000],
    upfrontPromo: { 25000: 95, 50000: 139, 100000: 225 },
    upfrontStandard: { 25000: 95, 50000: 139, 100000: 225 },
    activationFee: { 25000: 0, 50000: 0, 100000: 0 },
    targetPct: 6,
    maxDdUsd: { 25000: 1000, 50000: 2000, 100000: 3000 },
    riskGuard: {
      25000: "DLL $650 (tùy chọn No-DLL +$30 ở checkout) · Min Profit Day $150",
      50000: "DLL $1.300 (tùy chọn No-DLL +$30 ở checkout) · Min Profit Day $250",
      100000: "DLL $1.800 (tùy chọn No-DLL +$30 ở checkout) · Min Profit Day $500",
    },
    consistency: "Không có (cả Challenge lẫn Funded)",
    split: "90% Trader / 10% Quỹ",
    payoutCycle: "5 ngày lãi đạt ngưỡng (tối đa 5 lần rút)",
    maxAccounts: 5,
    maxPayouts: "Tối đa 5 lần rút — đóng TK sau lần thứ 5",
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
    maxPayouts: "Tối đa 5 lần rút — đóng TK sau lần thứ 5",
    caps: {
      50000: "1D: $1.000/$1.500 | 3D: $2.000 mỗi chu kỳ",
      100000: "1D: $1.500/$2.000 | 3D: $2.000 (R1–2) -> $3.000 (R3–5)",
    },
  },
  instant: {
    id: "instant",
    name: "Instant Funding (CFD/Futures)",
    tagline: "Bỏ qua thi · Vào thẳng Funded · 90/10 Split",
    availableSizes: [50000, 100000],
    upfrontPromo: { 50000: 262, 100000: 524 },
    upfrontStandard: { 50000: 349, 100000: 699 },
    activationFee: { 50000: 0, 100000: 0 },
    targetPct: 0,
    maxDdUsd: { 50000: 3000, 100000: 5000 },
    riskGuard: {
      50000: "Max Pos Loss 0,5% ($250) · Hoặc DLL tùy phiên bản · Reset tối đa 2 lần",
      100000: "Max Pos Loss 0,5% ($500) · Hoặc DLL tùy phiên bản · Reset tối đa 2 lần",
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
    targetDd: "Target 8% · EoD DD 6% ($200K: 5%)",
    riskMode: "Max Pos Loss 1% thi / 0,5% Funded (3 Strikes)",
    payout: "90/10 · Chu kỳ 10 ngày · USDC hoặc Bank",
  },
  {
    plan: "Core Futures",
    price: "$101–$135 (50K) · $169–$225 (100K)",
    activation: "$129 / $149",
    targetDd: "Target 6% · EoD DD $2.000 (50K) / $3.000 (100K)",
    riskMode: "Max Pos Loss 1% thi / 0,5% Funded (3 Strikes)",
    payout: "90/10 · Chu kỳ 10 ngày · Max 10 TK",
  },
  {
    plan: "Core-DLL Futures",
    price: "$101–$135 (50K) · $169–$225 (100K)",
    activation: "$129 / $149",
    targetDd: "Target 6% · EoD DD $2.000 / $3.000",
    riskMode: "DLL $1.000 / $1.500 (Soft Lock từ 09/11/2026)",
    payout: "90/10 · Hỗ trợ Tradovate / TradingView / NT8",
  },
  {
    plan: "Flex Futures (Mới 12/2026)",
    price: "$95 (25K) · $139 (50K) · $225 (100K)",
    activation: "$0 (Miễn phí)",
    targetDd: "Target 6% · EoD DD $1K / $2K / $3K",
    riskMode: "DLL $650/$1.300/$1.800 (hoặc +$30 No-DLL)",
    payout: "90/10 · 0% Consistency · 5 ngày lãi · Max 5 lần",
  },
  {
    plan: "Rapid (1D / 3D)",
    price: "$101–$135 (50K) · $169–$225 (100K)",
    activation: "$0 (Không có Reset)",
    targetDd: "Target 6% · EoD DD $2.000 / $3.000",
    riskMode: "1D: DLL (1 vi phạm) | 3D: Không DLL + 40% Cons.",
    payout: "80/20 · 1 ngày hoặc 3 ngày · Max 5 lần (đóng TK)",
  },
  {
    plan: "Instant Funding",
    price: "$262–$349 (50K) · $524–$699 (100K)",
    activation: "$0 (Reset tối đa 2 lần)",
    targetDd: "Target theo 30% Cons. · EoD DD $3K / $5K",
    riskMode: "Max Pos Loss 0,5% (hoặc DLL) · 3 Strikes",
    payout: "90/10 · 10 ngày active · Rút qua USDC/Bank",
  },
];

const COMMISSIONS_ROWS = [
  {
    asset: "Futures (CME Micros)",
    leverage: "50 Micros ($50K) · 100 Micros ($100K)",
    fee: "$0,80 / chiều ($1,60 khứ hồi / hợp đồng)",
    note: "Tính gộp phí cho 1 MNQ hoặc MGC mở và đóng. Không mất phí Swap qua đêm vì bắt đóng trong phiên.",
  },
  {
    asset: "Futures (CME Minis)",
    leverage: "5 Minis ($50K) · 10 Minis ($100K)",
    fee: "$2,88 / chiều ($5,76 khứ hồi / hợp đồng)",
    note: "Cao hơn ~92% so với TradersYard ($3,00 RT Mini), nhưng mở được tới 5–10 Minis trên Tradovate/ATAS/Quantower.",
  },
  {
    asset: "CFD Forex & Commodities (MT5)",
    leverage: "FX 50x · Commodities 25x (cố định)",
    fee: "$2,50 / lot / chiều ($5,00 khứ hồi / lot)",
    note: "Ví dụ 1 lot XAU/USD mất $5,00 commission + spread + Swap nếu giữ qua đêm.",
  },
  {
    asset: "CFD Indices (MT5)",
    leverage: "25x (cố định)",
    fee: "$0 Commission (chỉ tính Spread + Swap)",
    note: "Cảnh báo của quỹ: Swap qua đêm cho NASDAQ rất cao (đặc biệt đêm 3-day swap thứ Tư/Sáu).",
  },
  {
    asset: "Crypto CFD trên MT5 (GBE)",
    leverage: "Tùy cặp trên MT5",
    fee: "0,06% Half-Turn (0,12% Round-Turn)",
    note: "Cực đắt với trader đánh volume lớn: 1 BTC giá $100K tốn $120 RT, bị trừ thẳng vào Max Pos Loss 0,5%.",
  },
  {
    asset: "Crypto trên Volumetrica (IQC Trader)",
    leverage: "BTC/ETH/SOL 5x · Altcoins 3x (cố định)",
    fee: "0,035% Taker (Market) · 0,016% Maker (Limit)",
    note: "Rẻ hơn MT5 tới 2,4–3,7 lần + có voucher $50 phí khởi đầu; 1 BTC ($100K) vào Market ra Limit tốn $51.",
  },
];

const RULES_MATRIX_ROWS = [
  {
    rule: "Scalping dưới 15 giây",
    cfdCrypto: "Siết điều kiện Payout",
    futures: "Siết điều kiện Payout",
    detail: "Lệnh < 15s không bị Soft Breach ngay, nhưng khi xin rút tiền: >= 50% lợi nhuận VÀ >= 50% số lệnh phải giữ > 15 giây.",
  },
  {
    rule: "Không hoạt động (8 ngày)",
    cfdCrypto: "Hard Breach (đóng TK)",
    futures: "Hard Breach (đóng TK)",
    detail: "Từ 22/10/2026 bỏ phí gia hạn tháng, bắt buộc mở/đóng tối thiểu 1 lệnh trong mỗi 8 ngày dương lịch (kể cả T7/CN; lệnh đang mở tạm dừng đồng hồ).",
  },
  {
    rule: "Giao dịch tin mạnh (News)",
    cfdCrypto: "Được phép",
    futures: "Được phép",
    detail: "Không cấm đánh tin trên mọi gói, nhưng cảnh báo trượt giá/giãn spread khi tin ra sẽ cộng thẳng vào Max Position Loss 0,5%.",
  },
  {
    rule: "Giữ qua đêm & cuối tuần",
    cfdCrypto: "Được phép (24/7)",
    futures: "CẤM (Auto-close 16:45 NY)",
    detail: "CFD & Crypto hỗ trợ Swing Trading (tính Swap trên MT5); Futures đóng cưỡng bức mọi vị thế lúc 16:45 New York.",
  },
  {
    rule: "Hedging (Mua & Bán cùng lúc)",
    cfdCrypto: "Chỉ trên TK Hedging",
    futures: "CẤM tuyệt đối",
    detail: "Cấm hedge chéo giữa các tài khoản hoặc nhóm người dùng. Trên Futures cấm cả hedge 2 mã tương quan (vd Long NQ + Short MNQ).",
  },
  {
    rule: "Copy Trading & Bot / EA",
    cfdCrypto: "Chỉ copy giữa TK của chính mình",
    futures: "Chỉ copy giữa TK của chính mình",
    detail: "Cấm copy tín hiệu ngoài, cấm HFT/latency arbitrage, cấm bot thương mại hộp đen (chỉ cho phép EA tự code nắm 100% mã nguồn).",
  },
  {
    rule: "Tài khoản Promo ($9)",
    cfdCrypto: "Tối đa 1 TK / người",
    futures: "Tối đa 1 TK / người",
    detail: "Chỉ được mua 1 TK Promo CFD/Crypto và 1 TK Promo Futures suốt đời; cấm reset; lập nhiều hồ sơ sẽ bị khóa toàn bộ.",
  },
];

const ELITE_DD_ROWS = [
  {
    fundedSize: "$25.000 Funded (có >= 1 payout)",
    firstFive: "$1.000 / tài khoản",
    nextFive: "$1.000 / tài khoản",
    maxTen: "$10.000 Fixed DD (vốn thật)",
  },
  {
    fundedSize: "$50.000 Funded (có >= 1 payout)",
    firstFive: "$2.000 / tài khoản",
    nextFive: "$1.000 / tài khoản",
    maxTen: "$15.000 Fixed DD (5×$2K + 5×$1K)",
  },
  {
    fundedSize: "$100.000 Funded (có >= 1 payout)",
    firstFive: "$3.000 / tài khoản",
    nextFive: "$1.000 / tài khoản",
    maxTen: "$20.000 Fixed DD (5×$3K + 5×$1K)",
  },
  {
    fundedSize: "$200.000 Funded (có >= 1 payout)",
    firstFive: "$3.500 / tài khoản",
    nextFive: "$1.000 / tài khoản",
    maxTen: "$22.500 Fixed DD (5×$3.5K + 5×$1K)",
  },
];

const COMPETITOR_ROWS = [
  {
    firm: "IQ Capital (Core / Flex)",
    markets: "Crypto + CFD + Futures",
    ddModel: "EoD Trailing 5%–6% (Futures $2K–$3K), khóa ở vốn gốc sau Payout 1",
    riskLimit: "Core: Max Pos Loss 0,5% (3 Strikes) | Core-DLL & Flex: Soft DLL",
    feeStructure: "Core: Phí rẻ ($29–$169) + Activation $129–$999 | Flex: $95–$225 + $0 Act",
    payoutRails: "90/10 phẳng · USDC (ERC-20) hoặc Bank/Rise · Trung bình 3h",
    realCapital: "IQ Elite (Top 1%–5% hoặc đạt $25K/TK) -> Đánh vốn thật rút tuần",
  },
  {
    firm: "TradersYard (Futures)",
    markets: "100% CME Futures",
    ddModel: "EoD Trailing 3%–4%, khóa tại vốn gốc khi đạt +3%/+4%",
    riskLimit: "0% Daily Loss Limit · Scalping 10s (<30% lãi)",
    feeStructure: "$49–$699 một lần · $0 phí tháng · $0 Activation",
    payoutRails: "100% ($300 đầu) -> 90% · Rise / Crypto · Bảo hành 48h",
    realCapital: "Move to Live sau 3 lần rút/TK hoặc 10 lần tổng ($12.750 Max)",
  },
  {
    firm: "Goat Funded Trader (GFT)",
    markets: "CFD (MT5 / TradeLocker)",
    ddModel: "Static 10% (2-Step GOAT) hoặc EoD/Static 6% (1-Step)",
    riskLimit: "Daily DD 4% + Goat Guard (khóa trần lợi nhuận ngày 2%)",
    feeStructure: "Phí sale sâu (~$82 cho 25K 2-Step), $0 Activation",
    payoutRails: "80%–100% · Crypto / Rise · Chu kỳ 14 ngày hoặc On-demand",
    realCapital: "Duy trì mô hình mô phỏng + Scaling lên tới $2M danh nghĩa",
  },
  {
    firm: "FTMO (Chuẩn mực CFD)",
    markets: "CFD + Futures (mới 09/2026)",
    ddModel: "Static 10% (2-Step) · EoD 10% (1-Step)",
    riskLimit: "Daily Loss Limit 5% (2-Step) · 3% (1-Step)",
    feeStructure: "Phí cao hơn (~€155–€1.080), hoàn 100% phí ở Payout 1",
    payoutRails: "80% -> 90% · Bank / Skrill / Crypto · Không trần rút",
    realCapital: "Scaling Plan + Quantlane (đối tác desk vốn thật chọn lọc)",
  },
];

const SOURCES = [
  {
    source: "IQ Capital Official Rules & Pricing",
    date: "Cập nhật Q4/2026",
    note: "iqcapital.io/general-rules, iqcapital.io/pricing, iqcapital.io/cfd, iqcapital.io/crypto, iqcapital.io/futures, iqcapital.io/payout.",
  },
  {
    source: "IQ Capital Legal & Jurisdictions",
    date: "07/2025 – 2026",
    note: "iqcapital.io/imprint (BEYOND IQ CAPITAL Ltd., Saint Lucia), iqcapital.io/terms-of-use (Luật UAE / Tòa án Dubai, No Refund), iqcapital.io/countries.",
  },
  {
    source: "IQ Capital Help Center (Intercom)",
    date: "Cập nhật 11–12/2026",
    note: "support.iqcapital.io/en/: Max-Position-Loss, Max. Drawdown (End-of-Day), Performance-Reward Core/Rapid, NEW Flex Plan (01/12/2026), Commissions, Account Durations & Inactivity (22/10/2026), Elite Accounts.",
  },
  {
    source: "IQ Elite & Advisory Board",
    date: "2026",
    note: "iqcapital.io/elite và iqelite.xyz (Christoph Radecker, Patrick Nill, Fabio Valentini, Imre Gams, cấu trúc Elite Account).",
  },
  {
    source: "Trustpilot & Community Audits",
    date: "28/11 – 03/12/2026",
    note: "trustpilot.com/review/iqcapital.io (4,7/5 trên 697 reviews, tỷ lệ trả lời review tiêu cực 12%) và phản hồi cộng đồng trên Reddit r/PropFirmTester.",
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
  const costPer1kRisk = maxDdUsd > 0 ? (totalCostPromo / (maxDdUsd / 1000)).toFixed(1) : "—";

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
      readTime="24 phút đọc"
    >
      {/* ============================================================ */}
      {/* EPIGRAPH & KPI SUMMARY                                       */}
      {/* ============================================================ */}
      <ArticleEpigraph
        kicker="HỒ SƠ NGHIÊN CỨU QUỸ PROP · CẬP NHẬT 12/2026"
        quote="IQ Capital bán mức phí vào cổng chỉ $29–$101 cùng chia lãi 90% ngay từ $1 đầu tiên và cơ chế 3 Strikes thay vì cháy ngay lập tức. Nhưng đằng sau lớp vỏ thân thiện đó là ba thứ bạn bắt buộc phải tính bằng máy tính bỏ túi: Activation Fee ẩn sau vòng thi ($129–$999), sàn EoD khóa cứng lên vốn gốc ngay sau lần rút đầu, và ngưỡng Max Position Loss 0,5% đã cộng sẵn cả spread lẫn trượt giá."
        author="Charterm Research Desk — Phân tích hệ sinh thái IQ Capital (iqcapital.io)"
        themeColor="blue"
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 my-6">
        {KPI_CARDS.map((card) => (
          <ArticleCard key={card.value} className="p-3.5 sm:p-4 space-y-1.5">
            <div className="font-mono text-lg sm:text-xl font-bold text-primary tabular-nums">
              {card.value}
            </div>
            <div className="text-xs leading-relaxed text-muted-foreground">
              {card.label}
            </div>
          </ArticleCard>
        ))}
      </div>

      {/* ============================================================ */}
      {/* SECTION 1: TỔNG QUAN PHÁP LÝ & KIẾN TRÚC 3 THỊ TRƯỜNG        */}
      {/* ============================================================ */}
      <ArticleSection
        id="tong-quan-phap-ly"
        title="IQ Capital là gì? Pháp nhân Saint Lucia–Dubai, Christoph Radecker & Kiến trúc 3 thị trường"
        subtitle="Từ nhà vô địch World Cup Trading Championship đến mô hình gộp Crypto, CFD và CME Futures dưới cùng một mái nhà."
        icon={Building2Icon}
      >
        <ArticleParagraph>
          Khác với phần lớn quỹ prop truyền thống chỉ chọn một chân (thuần Forex/CFD như FTMO hay thuần CME Futures như Topstep), <strong>IQ Capital</strong> (<code>iqcapital.io</code>) định vị mình là một &ldquo;nhà cái cấp vốn đa tài sản&rdquo; (multi-asset prop house), cho phép trader giao dịch cả <strong>Crypto, CFD và CME Futures</strong> trên cùng một tài khoản quản trị rủi ro.
        </ArticleParagraph>

        <ArticleParagraph>
          Về mặt pháp nhân, trang <em>Imprint</em> của quỹ ghi rõ đơn vị vận hành là <strong>BEYOND IQ CAPITAL Ltd.</strong>, đăng ký tại <em>The Sotheby Building, Rodney Village, Rodney Bay, Gros Islet, Saint Lucia</em>. Tuy nhiên, Mục 14 trong <em>Terms of Use</em> (hiệu lực từ <strong>01/07/2025</strong>) lại quy định hợp đồng chịu sự điều chỉnh của <strong>luật Các Tiểu vương quốc Ả Rập Thống nhất (UAE)</strong> và mọi tranh chấp thuộc thẩm quyền giải quyết độc quyền của <strong>tòa án tại Dubai</strong>. Cấu trúc hai tầng offshore (Saint Lucia) – trung tâm điều hành (Dubai) này là điểm pháp lý đầu tiên trader cần nắm rõ: không có cơ quan bảo vệ người tiêu dùng bán lẻ châu Âu nào đứng ra bảo lãnh cho tài khoản mô phỏng của bạn.
        </ArticleParagraph>

        <ArticleSubheading
          badge="1.1"
          title="Đội ngũ sáng lập, Hậu thuẫn vốn & Chứng nhận TÜV Rheinland"
        />

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 my-4">
          <ArticleCard variant="blue" className="p-4 space-y-1.5">
            <div className="font-mono text-xs uppercase tracking-wider text-muted-foreground">Managing Director</div>
            <div className="font-serif font-semibold text-foreground">Christoph Radecker</div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Giao dịch từ năm 2008, đạt thành tích <strong>+97,3% trong 90 ngày</strong> để giành hạng 2 tại <em>World Cup Trading Championship (Forex) 2022</em>, 4 lần lọt Top 5 Robbins World Cup và từng tham gia xây dựng sự hiện diện của NinjaTrader tại châu Âu.
            </p>
          </ArticleCard>
          <ArticleCard variant="emerald" className="p-4 space-y-1.5">
            <div className="font-mono text-xs uppercase tracking-wider text-muted-foreground">Advisory Board (IQ Elite)</div>
            <div className="font-serif font-semibold text-foreground">Patrick Nill &amp; Cộng sự</div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Hội đồng cố vấn gồm <strong>Patrick Nill</strong> (2 lần vô địch World Trading Championship), <strong>Fabio Valentini</strong> và <strong>Imre Gams</strong> — playbook của ba người này được dùng để huấn luyện tính năng AI Coach trong gói IQ Elite.
            </p>
          </ArticleCard>
          <ArticleCard variant="amber" className="p-4 space-y-1.5">
            <div className="font-mono text-xs uppercase tracking-wider text-muted-foreground">Hậu thuẫn &amp; Kiểm định</div>
            <div className="font-serif font-semibold text-foreground">$10M+ &amp; TÜV Rheinland</div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Hồ sơ Trustpilot của quỹ ghi được hậu thuẫn bởi <strong>$10M+ vốn định chế từ sàn Phemex</strong>, đồng thời trang chủ nhấn mạnh chứng nhận chuyên môn từ <strong>TÜV Rheinland</strong> (Đức) — dù cần lưu ý chứng nhận này là đánh giá năng lực/quy trình, không phải giấy phép môi giới tài chính (broker license).
            </p>
          </ArticleCard>
        </div>

        <ArticleSubheading
          badge="1.2"
          title="Kiến trúc định tuyến 3 thị trường: Chọn nhầm nền tảng lúc mua là không thể đổi"
        />

        <ArticleParagraph>
          Một sai lầm rất phổ biến của người mới tại IQ Capital là mua gói Challenge mà không để ý nguồn thanh khoản và phần mềm đi kèm. Quỹ phân tách hạ tầng thành <strong>ba đường ống kỹ thuật hoàn toàn độc lập</strong> và <strong>không cho phép chuyển đổi qua lại sau khi thanh toán</strong> (trừ trường hợp tài khoản Futures dùng Daily Loss Limit được phép migrate sang Tradovate).
        </ArticleParagraph>

        <ArticleImage
          src="/images/blog/iq-capital-prop-firm-luat-so-lieu-va-co-che-2026/kien-truc-da-tai-san-iq-capital.jpg"
          alt="Sơ đồ kiến trúc đa tài sản của IQ Capital kết nối Crypto, CFD và CME Futures"
          caption="Kiến trúc 3 đường ống thực thi độc lập của IQ Capital: Crypto/CFD trên Volumetrica (FXCM/ByBit), CFD đa tài sản trên MT5 (BlackBull/GBE Brokers) và Futures tập trung qua dxFeed/Tradovate (ATAS, Quantower, DeepCharts, TradingView, NinjaTrader)."
        />

        <ArticleCard className="p-0 overflow-hidden my-4">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Nhánh thị trường</Table.Head>
                <Table.Head>Nguồn giá (DataFeed / LP)</Table.Head>
                <Table.Head>Nền tảng thực thi</Table.Head>
                <Table.Head>Qua đêm / Cuối tuần</Table.Head>
                <Table.Head>Đòn bẩy &amp; Đặc trưng phí</Table.Head>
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
          title="Phạm vi quốc gia: Việt Nam được hỗ trợ đầy đủ"
          icon={GlobeIcon}
        >
          Theo danh mục chính thức tại <code>iqcapital.io/countries</code>, <strong>Việt Nam (Vietnam)</strong> nằm trong nhóm các quốc gia được chấp nhận bên cạnh EU, Mỹ, Anh, Úc, Singapore và UAE. Quỹ chặn hơn 20 vùng lãnh thổ chịu lệnh trừng phạt (Nga, Belarus, Myanmar, Iran, Triều Tiên, Cuba, Venezuela...). Lưu ý quan trọng: dùng VPN cho mục đích bảo mật cá nhân khi đi du lịch được phép, nhưng dùng VPN để giả mạo cư trú từ vùng bị cấm sẽ bị tịch thu toàn bộ tài khoản và tiền thưởng.
        </ArticleCallout>
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 2: SỐ LIỆU HOẠT ĐỘNG & DUE DILIGENCE HAI CHIỀU       */}
      {/* ============================================================ */}
      <ArticleSection
        id="so-lieu-va-due-diligence"
        title="Số liệu hoạt động, Trustpilot 4,7/5 & 5 phát hiện kiểm toán hai chiều"
        subtitle="Đối chiếu toàn bộ dữ liệu công khai trên trang chủ IQ Capital với hồ sơ Trustpilot 697 đánh giá, trang Help Center và phản hồi từ Reddit."
        icon={BarChart3Icon}
      >
        <ArticleParagraph>
          Trên phương diện marketing bề mặt, IQ Capital sở hữu bộ chỉ số khá ấn tượng: <strong>4,7/5 sao</strong> trên Trustpilot với <strong>89% đánh giá 5 sao</strong>, tuyên bố trả thưởng <strong>$5,5M+</strong> cho hơn <strong>20.000 trader</strong> với thời gian xử lý trung bình <strong>3 giờ</strong> (cam kết tối đa 48 giờ). Tuy nhiên, quá trình đối chiếu chéo từng trang nội bộ của chính IQ Capital lại phát lộ những vết nứt thông tin mà người chơi tiền thật phải đọc kỹ.
        </ArticleParagraph>

        <ArticleCard className="p-0 overflow-hidden my-4">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Hạng mục kiểm toán</Table.Head>
                <Table.Head>Dữ liệu ghi nhận</Table.Head>
                <Table.Head>Chi tiết đối chiếu &amp; Độ tin cậy</Table.Head>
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

        <ArticleCallout
          variant="warning"
          title="Năm điểm gợn rủi ro rút ra từ hồ sơ kiểm chứng"
          icon={AlertTriangleIcon}
        >
          <ol className="list-decimal pl-5 space-y-2 text-xs sm:text-sm">
            <li>
              <strong>Độ trễ đồng bộ khi sửa luật (12/2026):</strong> Cuối tháng 11/2026, IQ Capital thông báo giảm Max Drawdown của gói Core Futures 50K từ <strong>$3.000 xuống $2.000</strong> (100K xuống <strong>$3.000</strong>), khiến nhiều trader lâu năm phản ứng gay gắt trên Trustpilot (28/11/2026). Dù bảng <em>Core Futures Funding</em> mới và bảng giá đã cập nhật $2.000/$3.000, trang <code>/general-rules</code> và bảng Challenge cũ vẫn còn dòng chữ 6% ($3.000) và 5%.
            </li>
            <li>
              <strong>Bất nhất số liệu công bố:</strong> Trang chủ quảng bá <em>20.000+ trader</em>, <em>$5,5M+ payout</em> và <em>Top 1% vào IQ Elite</em>; nhưng trang <code>/payout</code> lại ghi <em>2.340+ verified traders</em> và <em>Top 5%</em>, còn phần tự giới thiệu trên Trustpilot lại ghi <em>$3,5M+</em> và <em>Top 5%</em>. Ngoài ra, IQ Capital <strong>không công bố bảng hash on-chain công khai theo thời gian thực</strong> như Propr hay Hypernova.
            </li>
            <li>
              <strong>Activation Fee ẩn khỏi bảng so sánh nhanh:</strong> Trên trang <code>/pricing</code> tổng quan chỉ hiện phí mua Challenge ($29–$225), còn phí kích hoạt tài khoản Funded ở dòng <strong>Core</strong> — lên tới <strong>$129 (50K)</strong>, <strong>$149 (100K)</strong> và tới <strong>$999 (200K)</strong> — chỉ xuất hiện khi bạn mở thẻ chi tiết tại <code>/cfd</code> hoặc <code>/crypto</code>.
            </li>
            <li>
              <strong>Tranh chấp hậu kiểm Max Position Loss 0,5%:</strong> Trên Reddit (<code>r/PropFirmTester</code>) và các review 1 sao trên Trustpilot (chiếm 4%), điểm phàn nàn lặp lại nhiều nhất là việc kiểm tra thủ công trước khi payout phát hiện các lệnh chạm sát ngưỡng 0,5% do <strong>cộng dồn phí hoa hồng, spread và trượt giá</strong>, dẫn tới đóng tài khoản hoặc trừ thưởng.
            </li>
            <li>
              <strong>Tỷ lệ phản hồi review tiêu cực thấp &amp; Điều khoản chặt:</strong> Hồ sơ Trustpilot cho thấy quỹ mới chỉ trả lời <strong>12% số đánh giá tiêu cực</strong> với thời gian phản hồi trung bình <strong>trên 1 tháng</strong>. Đồng thời, Mục 09 <em>Terms of Use</em> quy định chặt: <strong>không hoàn phí trong mọi trường hợp</strong> (No Refund) và điều khoản bảo mật thông tin liên lạc (Confidentiality Clause).
            </li>
          </ol>
        </ArticleCallout>
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 3: 4 DÒNG TÀI KHOẢN & BỘ MÔ PHỎNG TƯƠNG TÁC          */}
      {/* ============================================================ */}
      <ArticleSection
        id="cau-truc-4-dong-tai-khoan"
        title="Giải phẫu 4 dòng tài khoản: Core, Flex (mới 12/2026), Rapid, Instant & Bộ mô phỏng"
        subtitle="Mọi thử thách tại IQ Capital đều là 1-Step không giới hạn ngày tối thiểu. Chọn gói và quy mô vốn để xem tổng chi phí thực (gồm Activation Fee) và luật áp dụng."
        icon={CalculatorIcon}
      >
        <ArticleParagraph>
          Hệ thống sản phẩm của IQ Capital cuối năm 2026 chia thành 4 dòng chiến lược rõ rệt: <strong>Core / Core-DLL</strong> (đánh dài hơi, không giới hạn số lần rút, phải đóng Activation Fee khi pass), <strong>Flex Futures</strong> (mới áp dụng từ <strong>01/12/2026</strong>, bỏ Activation Fee, bỏ Consistency, nhưng đóng tài khoản sau lần rút thứ 5), <strong>Rapid 1D/3D</strong> (rút nhanh 1–3 ngày, chia 80/20, đóng sau lần 5), và <strong>Instant Funding</strong> (vào thẳng Funded không cần thi). Bên cạnh đó còn có gói <strong>$9 Promo Challenge</strong> dùng thử (giới hạn tối đa 1 lần cho nhánh CFD/Crypto và 1 lần cho nhánh Futures, không được reset).
        </ArticleParagraph>

        {/* Interactive Plan Simulator */}
        <ArticleCard variant="blue" className="space-y-5 my-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-subtle pb-4">
            <div>
              <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-muted-foreground">
                Bộ mô phỏng thông số chính thức · iqcapital.io &amp; Help Center (12/2026)
              </div>
              <h4 className="font-serif text-lg font-semibold text-foreground mt-1">
                {plan.name} — Quy mô {formatUsd(effectiveSize)}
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
                <strong className="text-foreground">{riskGuard}</strong>
              </div>
              <div>
                <span className="font-mono text-muted-foreground">Consistency: </span>
                <strong className="text-foreground">{plan.consistency}</strong>
              </div>
            </div>
            <div className="space-y-1 md:text-right">
              <div>
                <span className="font-mono text-muted-foreground">Split &amp; Chu kỳ: </span>
                <strong className="text-primary">{plan.split}</strong> · {plan.payoutCycle}
              </div>
              <div>
                <span className="font-mono text-muted-foreground">Trần mỗi lần rút: </span>
                <strong className="text-foreground">{capSummary}</strong>
              </div>
              <div className="text-xs text-muted-foreground">
                Giới hạn: tối đa {plan.maxAccounts} TK · {plan.maxPayouts}
              </div>
            </div>
          </div>
        </ArticleCard>

        <ArticleSubheading
          badge="3.1"
          title="Bảng đối chiếu toàn bộ 6 biến thể sản phẩm IQ Capital (Cập nhật 12/2026)"
        />

        <ArticleCard className="p-0 overflow-hidden my-4">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Dòng gói</Table.Head>
                <Table.Head>Phí mua (Promo–Chuẩn)</Table.Head>
                <Table.Head>Activation Fee</Table.Head>
                <Table.Head>Target &amp; Max DD</Table.Head>
                <Table.Head>Lớp chặn rủi ro</Table.Head>
                <Table.Head>Chia lãi &amp; Chu kỳ</Table.Head>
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
          title="Phép tính chi phí thật: Đừng chỉ nhìn con số $29 hay $101 trên trang chủ"
          icon={LayersIcon}
        >
          Với gói <strong>Core CFD 200K</strong>, phí vào cổng khi sale chỉ <strong>$150–$200</strong>, nhưng ngay khi bạn thi đậu, hóa đơn <strong>Activation Fee là $999</strong> (gấp 5–6 lần tiền thi!), đưa tổng vốn bỏ ra lên tới <strong>$1.149–$1.199</strong> — ngang bằng hoặc cao hơn phí 2-Step của FTMO vốn được hoàn phí khi rút lần 1. Ngược lại, ở phân khúc Futures 50K, <strong>Flex Futures ($139, $0 Activation)</strong> lại có tổng chi phí thấp hơn đáng kể so với <strong>Core Futures ($101–$135 + $129 Activation = $230–$264)</strong> nếu bạn chỉ định rút 5 vòng tối đa $6.750 net.
        </ArticleCallout>
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 4: EOD TRAILING, MAX POSITION LOSS & 3 STRIKES       */}
      {/* ============================================================ */}
      <ArticleSection
        id="co-che-eod-va-max-position-loss"
        title="Luật sống còn: EoD Trailing Drawdown, Max Position Loss 0,5% & Hệ thống 3 Strikes"
        subtitle="Ba cơ chế kỹ thuật quyết định tài khoản của bạn sống qua tuần thứ hai hay bốc hơi ngay sau lần rút tiền đầu tiên."
        icon={ShieldCheckIcon}
      >
        <ArticleSubheading
          badge="4.1"
          title="End-of-Day (EoD) Trailing Drawdown & Bẫy khóa sàn hậu rút tiền"
        />

        <ArticleParagraph>
          Điểm cộng lớn của IQ Capital so với các quỹ dùng Intraday Trailing (như Apex) là <strong>100% các gói đều dùng End-of-Day (EoD) Trailing Drawdown</strong>. Ngưỡng cắt lỗ chỉ được tính toán lại một lần mỗi ngày sau giờ đóng cửa New York (khoảng <strong>17:15 EST / 23:15 CET</strong> cho Core, tức <strong>05:15 sáng giờ Việt Nam mùa đông</strong>; riêng Rapid chốt sớm hơn lúc <strong>16:45 EDT / 22:45 CET</strong>). Trong phiên, nếu lệnh từng chạy lãi +$3.000 rồi quay đầu về hòa vốn, sàn EoD vẫn đứng yên ở mức đóng phiên ngày hôm trước — chỉ tăng lên theo đỉnh Equity đóng phiên mới và không bao giờ hạ xuống.
        </ArticleParagraph>

        <IqCapitalEodFreezeChart />

        <ArticleParagraph>
          Tuy nhiên, <strong>bẫy chết người nằm ở Giai đoạn 2: ngay sau lần rút tiền (Performance Reward) đầu tiên</strong>. Theo tài liệu chính thức <em>Max. Drawdown (End-of-Day)</em> của IQ Capital, khi bạn nhận payout đầu tiên, <strong>sàn drawdown lập tức nhảy lên và khóa cứng vĩnh viễn tại mức vốn ban đầu ($50.000 / $100.000 / $200.000)</strong>. Từ khoảnh khắc đó, bạn không còn đệm 5%–6% của tài khoản nữa — <strong>toàn bộ sức chịu lỗ của bạn chỉ còn đúng bằng số tiền lãi bạn để lại trên tài khoản</strong>.
        </ArticleParagraph>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 my-4">
          <ArticleCard variant="blue" className="p-4 space-y-2">
            <div className="font-serif font-semibold text-foreground">
              Ví dụ chuẩn trên tài khoản $100K (Help Center)
            </div>
            <ul className="list-disc pl-4 space-y-1.5 text-xs sm:text-sm text-muted-foreground">
              <li>Khởi tạo $100.000 (DD 6%) → Sàn ban đầu tại <strong>$94.000</strong>.</li>
              <li>Ngày 1 đóng phiên $102.000 → Sàn nâng lên <strong>$96.000</strong>. Ngày 2 tụt về $100.500 → Sàn giữ nguyên $96.000.</li>
              <li>Ngày 3 đóng phiên $103.000 → Sàn lên <strong>$97.000</strong>.</li>
              <li>Ngày 4 bạn rút <strong>$1.500</strong>, đưa số dư còn <strong>$101.500</strong> → Sàn lập tức khóa cứng tại <strong>$100.000</strong>. Đệm thực tế còn lại đúng <strong>$1.500</strong> (không phải $6.000!). Nếu chạm hoặc xuống dưới $100.000 lúc chốt ngày, tài khoản đóng ngay.</li>
            </ul>
          </ArticleCard>

          <ArticleCard variant="amber" className="p-4 space-y-2">
            <div className="font-serif font-semibold text-foreground">
              Max Position Loss (1% / 0,5%) &amp; Quy tắc 1 Market = 1 Trade
            </div>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              Ở các gói <strong>Core / Instant</strong> không dùng Daily Loss Limit, IQ Capital thay thế bằng trần lỗ cho mỗi vị thế: tối đa <strong>1% vốn gốc khi thi</strong> ($500 trên 50K) và <strong>0,5% vốn gốc khi đã Funded</strong> ($250 trên 50K; $500 trên 100K).
            </p>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              <strong>Hai chi tiết cực dễ chết:</strong> Thứ nhất, ngưỡng này cộng gộp cả <strong>lỗ thả nổi + spread + commission + slippage</strong> (chạm đúng bằng mức 0,5% cũng đã tính là vi phạm). Thứ hai, <strong>mọi lệnh cùng một mã (market) được cộng dồn làm 1 vị thế duy nhất</strong> — nếu bạn mở 2 lệnh XAUUSD hoặc 2 lệnh NQ cùng lúc trên tài khoản 50K Funded, tổng lỗ + phí cả hai lệnh không được chạm $250. Chính IQ Capital khuyên nên đặt rủi ro thực tế chỉ ở mức <strong>0,25%–0,40%</strong> mỗi thị trường.
            </p>
          </ArticleCard>
        </div>

        <ArticleSubheading
          badge="4.2"
          title="Hệ thống 3 Strikes (Soft Breach -> Hard Breach) & Sự khác biệt của Core-DLL"
        />

        <ArticleImage
          src="/images/blog/iq-capital-prop-firm-luat-so-lieu-va-co-che-2026/co-che-eod-va-3-strikes.jpg"
          alt="Minh họa cơ chế End-of-Day Trailing Drawdown và hệ thống 3 Strikes của IQ Capital"
          caption="Cơ chế phòng vệ 2 lớp: đường EoD Drawdown khóa cứng tại vốn gốc sau lần rút đầu tiên, đi kèm 3 nấc bảo vệ vị thế (2 lần Soft Breach tự động cắt lệnh cảnh cáo, lần thứ 3 kích hoạt Hard Breach đóng vĩnh viễn tài khoản)."
        />

        <ArticleCallout
          variant="success"
          title="Phân biệt hai nhánh bảo vệ: 3 Strikes (Core) vs. Soft Lock (Core-DLL từ 09/11/2026)"
          icon={ShieldCheckIcon}
        >
          <ul className="list-disc pl-5 space-y-1.5 text-xs sm:text-sm">
            <li>
              <strong>Core (Max Position Loss):</strong> Áp dụng cơ chế <strong>3 Strikes</strong>. Ở lần vi phạm 1 và 2 (<em>Soft Breach</em>), hệ thống tự động đóng vị thế vi phạm và tài khoản vẫn sống để bạn trade tiếp ngay. Lưu ý: <strong>số strike KHÔNG bao giờ reset</strong> — chạm lần thứ 3 (<em>Hard Breach</em>) là đóng tài khoản vĩnh viễn. (Nếu hai lệnh cùng thị trường đóng cùng một thời điểm exit sẽ chỉ tính gộp thành 1 strike).
            </li>
            <li>
              <strong>Core-DLL Futures (cập nhật 09/11/2026):</strong> Bỏ hoàn toàn Max Position Loss, thay bằng Daily Loss Limit (<strong>$1.000</strong> cho 50K; <strong>$1.500</strong> cho 100K). Với mọi tài khoản mua từ <strong>09/11/2026</strong> trở đi, khi chạm DLL hệ thống tự đóng hết lệnh và <strong>khóa tài khoản đến hết ngày giao dịch đó</strong>, sang ngày hôm sau mở lại bình thường và <strong>KHÔNG bị đóng tài khoản dù chạm lại nhiều lần</strong>. Đây cũng là dòng bắt buộc nếu bạn muốn migrate lên <strong>Tradovate / TradingView / NinjaTrader</strong>.
            </li>
          </ul>
        </ArticleCallout>
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 5: CONSISTENCY, CƠ CHẾ RÚT 50% & BIỂU PHÍ            */}
      {/* ============================================================ */}
      <ArticleSection
        id="consistency-rut-thuong-va-phi"
        title="Consistency 30%, cơ chế rút 50% + 50% lãi mới & Biểu phí hoa hồng thực tế"
        subtitle="Hiểu đúng toán học của nút Request Payout để không bị giữ thưởng vì thiếu chỉ tiêu lãi mới hoặc mất tiền oan vì phí Crypto CFD trên MT5."
        icon={CoinsIcon}
      >
        <ArticleParagraph>
          Trên toàn bộ các gói <strong>Core Funded</strong> và <strong>Instant Funding</strong>, IQ Capital áp dụng quy tắc <strong>Consistency 30%</strong> (riêng Rapid 3D áp mức 40%; còn Challenge Core/Core-DLL và toàn bộ gói Flex Futures là 0%). Công thức toán học là: <code>Ngày lãi cao nhất (Best Day) &lt;= 30% × Tổng lợi nhuận chu kỳ</code>. Nếu vô tình bạn có một ngày nổ đậm kiếm <strong>$1.500</strong> trên tài khoản Core Funded, hệ thống sẽ tự đẩy mục tiêu lợi nhuận tối thiểu để được rút thưởng lên thành <code>$1.500 ÷ 0,30 = $5.000</code>. Điểm nhân văn là <strong>Consistency được reset về 0 hoàn toàn sau mỗi lần Payout</strong>, không bị cộng dồn vĩnh viễn suốt đời như gói Premium của TradersYard.
        </ArticleParagraph>

        <ArticleSubheading
          badge="5.1"
          title="Bốn điều kiện mở nút rút thưởng & Quy tắc 50% Buffer + 50% Lãi mới"
        />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 my-4">
          <ArticleCard className="p-4 space-y-2">
            <div className="font-serif font-semibold text-foreground">
              4 Điều kiện rút thưởng (Core / Core-DLL)
            </div>
            <ol className="list-decimal pl-4 space-y-1.5 text-xs sm:text-sm text-muted-foreground">
              <li>Đạt tối thiểu <strong>10 ngày giao dịch active</strong> (mỗi ngày có ít nhất 1 lệnh mở/đóng, không yêu cầu mức lãi tối thiểu/ngày; ngày thứ 10 chốt lúc 23:15 CET).</li>
              <li>Hoàn thành mục tiêu và thỏa mãn <strong>Consistency &lt;= 30%</strong>.</li>
              <li>Tuân thủ <strong>Scalping Rule 15 giây</strong> (&gt;= 50% lãi và &gt;= 50% số lệnh giữ trên 15 giây).</li>
              <li>Không vượt quá <strong>2 lần vi phạm Soft Breach</strong> (Max Position Loss).</li>
            </ol>
          </ArticleCard>

          <ArticleCard className="p-4 space-y-2">
            <div className="font-serif font-semibold text-foreground">
              Luật rút tối đa 50% &amp; Bắt buộc 50% lãi mới từ lần 2
            </div>
            <ul className="list-disc pl-4 space-y-1.5 text-xs sm:text-sm text-muted-foreground">
              <li>Mỗi lần rút chỉ được lấy tối đa <strong>50% tổng lãi hiện có</strong> và không vượt quá <strong>Trần Payout (Cap)</strong> theo bậc của gói.</li>
              <li><strong>Ví dụ 100K Core:</strong> Tổng lãi $6.000 (50% = $3.000), nhưng trần lần rút 1–2 của 100K là <strong>$2.000</strong> → bạn chỉ rút tối đa $2.000 (thực nhận $1.800 sau split 90/10), $4.000 còn lại làm buffer.</li>
              <li><strong>Từ lần rút thứ 2 trở đi:</strong> Muốn rút số tiền X (ví dụ $2.000), bạn bắt buộc phải kiếm thêm ít nhất <strong>50% × X tiền lãi mới</strong> ($1.000) tính từ sau lần rút trước đó, chứ không được rút tiếp phần lãi cũ còn nằm trong buffer.</li>
            </ul>
          </ArticleCard>
        </div>

        <IqCapitalPayoutCapsChart />

        <ArticleSubheading
          badge="5.2"
          title="Bảng phí hoa hồng & đòn bẩy thực tế theo từng nền tảng"
        />

        <ArticleParagraph>
          Phí giao dịch là yếu tố âm thầm quyết định tỷ lệ thắng thực tế, đặc biệt khi nó được tính thẳng vào giới hạn lỗ vị thế 0,5%. Chênh lệch chi phí giữa việc đánh Crypto bằng <strong>MT5 (GBE)</strong> so với <strong>Volumetrica (IQC Trader)</strong> lên tới gần <strong>2,4–3,7 lần</strong>.
        </ArticleParagraph>

        <ArticleCard className="p-0 overflow-hidden my-4">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Loại tài sản / Nền tảng</Table.Head>
                <Table.Head>Đòn bẩy / Khối lượng tối đa</Table.Head>
                <Table.Head>Phí hoa hồng chính thức</Table.Head>
                <Table.Head>Lưu ý thực chiến &amp; Tối ưu</Table.Head>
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
      {/* SECTION 6: LUẬT HÀNH VI, SCALPING 15S & INACTIVITY 8 NGÀY     */}
      {/* ============================================================ */}
      <ArticleSection
        id="luat-hanh-vi-va-inactivity"
        title="Luật hành vi: Scalping 15 giây, Không hoạt động 8 ngày, Tin tức, Hedging & Copy"
        subtitle="Những thay đổi quan trọng có hiệu lực từ 22/10/2026 về thời hạn tài khoản cùng ranh giới rõ ràng giữa hành vi được phép và bị cấm."
        icon={ShieldAlertIcon}
      >
        <ArticleParagraph>
          Nếu mua tài khoản từ sau <strong>18:00 ngày 22/10/2026</strong>, bạn được hưởng một nâng cấp rất lớn: <strong>xóa bỏ hoàn toàn phí gia hạn hàng tháng</strong> (trước đó là $5/tháng cho CFD/Crypto và $19/tháng cho Futures). Tuy nhiên, để chống tình trạng trader giữ tài khoản ngủ đông, IQ Capital siết chặt bằng <strong>Luật Không hoạt động 8 ngày dương lịch (8-Day Inactivity Rule)</strong>: bạn phải mở hoặc đóng ít nhất 1 lệnh trong vòng mỗi 8 ngày (tính cả thứ Bảy, Chủ nhật và ngày lễ). Ngoại lệ duy nhất là nếu bạn đang có lệnh mở (ví dụ đánh Swing trên CFD/Crypto), đồng hồ 8 ngày sẽ tạm dừng và chỉ đếm lại khi tài khoản flat hoàn toàn. Ngoài ra, vòng Challenge mới có giới hạn thời gian tối đa là <strong>90 ngày</strong> (tài khoản Funded/Instant thì vô thời hạn).
        </ArticleParagraph>

        <ArticleCard className="p-0 overflow-hidden my-4">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Quy tắc hành vi</Table.Head>
                <Table.Head>CFD &amp; Crypto</Table.Head>
                <Table.Head>CME Futures</Table.Head>
                <Table.Head>Chi tiết thực thi</Table.Head>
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
          title="Cảnh giác bẫy Scalping 15 giây &amp; Bẫy số lượng tài khoản"
          icon={ClockIcon}
        >
          Lệnh đóng dưới <strong>15 giây</strong> không bị hệ thống phạt Soft Breach tại thời điểm khớp, nhưng lịch sử lệnh sẽ gắn cờ đánh dấu. Khi bạn bấm nút rút thưởng, bộ lọc kiểm tra đồng thời hai vế: (1) <strong>&gt;= 50% tổng số lệnh</strong> và (2) <strong>&gt;= 50% tổng lợi nhuận</strong> phải đến từ các lệnh giữ <strong>trên 15 giây</strong> (chính sách mới siết đồng thời điều kiện này thay vì chỉ tính 1 chiều). Ngoài ra, dù Core cho phép giữ tới <strong>10 tài khoản mỗi nhánh</strong>, gói <strong>Rapid</strong> và <strong>Flex</strong> bị giới hạn chỉ <strong>5 tài khoản hoạt động đồng thời</strong> (và vẫn tính gộp vào trần tổng 10 tài khoản Funded).
        </ArticleCallout>
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 7: LỘ TRÌNH IQ ELITE (LIVE REAL CAPITAL)             */}
      {/* ============================================================ */}
      <ArticleSection
        id="lo-trinh-iq-elite"
        title="Lộ trình IQ Elite: Chuyển từ mô phỏng lên vốn thật Live Market & Cooldown 5–10 tuần"
        subtitle="Nấc thang cao nhất dành cho nhóm Top 1%–5% trader rút tiền đều đặn: tài khoản $0 khởi điểm, chia lãi 90/10 hàng tuần và cái giá phải trả nếu làm cháy."
        icon={AwardIcon}
      >
        <ArticleParagraph>
          Khác với nhiều quỹ prop cho trader đánh mô phỏng mãi mãi rồi tìm cách khóa khi họ thắng quá lớn, IQ Capital thiết kế <strong>IQ Elite</strong> như một bàn chuyển tiếp sang vốn thật (<em>live market institutional capital</em>) đi kèm cộng đồng khép kín (186 trader vốn thật theo trang giới thiệu), báo cáo Daily Prep, Monthly Flashback và AI Coach.
        </ArticleParagraph>

        <ArticleImage
          src="/images/blog/iq-capital-prop-firm-luat-so-lieu-va-co-che-2026/lo-trinh-funded-den-iq-elite.jpg"
          alt="Lộ trình thăng hạng từ Challenge lên Funded mô phỏng và IQ Elite vốn thật"
          caption="Ba tầng phát triển tại IQ Capital: vượt qua Challenge 1-Step -> tích lũy đệm và rút thưởng tại Funded (mô phỏng) -> hợp nhất các tài khoản có payout thành một tài khoản vốn thật IQ Elite rút hàng tuần."
        />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 my-4">
          <ArticleCard variant="emerald" className="p-4 space-y-2">
            <div className="font-serif font-semibold text-foreground">
              Cơ chế chuyển đổi &amp; Vận hành tài khoản Elite
            </div>
            <ul className="list-disc pl-4 space-y-1.5 text-xs sm:text-sm text-muted-foreground">
              <li><strong>Điều kiện mời:</strong> Đạt hiệu suất ổn định vượt trội (Top 1%–5%), từng đạt cấp Elite trước đó, hoặc chạm mức trần thưởng tích lũy <strong>$25.000/tài khoản</strong>.</li>
              <li><strong>Vô hiệu hóa TK cũ:</strong> Khi chuyển sang Elite, toàn bộ các tài khoản Funded mô phỏng đang chạy sẽ bị tắt để dồn hạn mức sang tài khoản vốn thật.</li>
              <li><strong>Cấu trúc Elite:</strong> Số dư khởi điểm là <strong>$0</strong> (đếm lãi tuần), tỷ lệ chia <strong>90/10</strong>, được rút <strong>lên tới 100% lãi mỗi tuần</strong> (sau khi rút, số dư về $0 nhưng mức Max Drawdown cố định giữ nguyên). Khối lượng tối đa và Daily Loss Limit do đội ngũ Risk thiết lập riêng cho từng người.</li>
            </ul>
          </ArticleCard>

          <ArticleCard variant="red" className="p-4 space-y-2">
            <div className="font-serif font-semibold text-foreground">
              Rủi ro Cooldown 5–10 tuần nếu làm cháy Elite
            </div>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              Nếu bạn làm cháy tài khoản vốn thật IQ Elite, hệ thống sẽ <strong>khóa quyền mở Challenge mới lẫn tài khoản Funded mới</strong> trong một khoảng thời gian chờ (cooldown) kéo dài từ <strong>5 đến 10 tuần</strong> tùy theo quy mô tài khoản Elite và hiệu suất trước khi cháy.
            </p>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              Điều này có nghĩa dù vốn danh nghĩa có thể mở rộng tới $1.000.000 sức mua khi đạt các mốc checkpoint, phần vốn rủi ro thật (Fixed Max DD) được quy đổi theo công thức phân bổ khá chặt dưới đây.
            </p>
          </ArticleCard>
        </div>

        <ArticleCard className="p-0 overflow-hidden my-4">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Cỡ tài khoản Funded đóng góp</Table.Head>
                <Table.Head>5 tài khoản đầu (mỗi TK)</Table.Head>
                <Table.Head>Tài khoản thứ 6–10 (mỗi TK)</Table.Head>
                <Table.Head>Tổng Fixed DD nếu đủ 10 TK</Table.Head>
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
      {/* SECTION 8: ĐỐI CHIẾU ĐỐI THỦ & CHIẾN THUẬT TRADER VIỆT NAM    */}
      {/* ============================================================ */}
      <ArticleSection
        id="so-sanh-va-trader-viet"
        title="Đặt cạnh FTMO, GFT, TradersYard & Chiến thuật tối ưu cho Trader Việt Nam"
        subtitle="So sánh định lượng 4 quỹ phổ biến nhất cuối 2026 và những tinh chỉnh bắt buộc về múi giờ, kênh thanh toán và chọn nền tảng khi giao dịch từ Việt Nam."
        icon={GlobeIcon}
      >
        <ArticleCard className="p-0 overflow-hidden my-4">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Quỹ Prop</Table.Head>
                <Table.Head>Thị trường</Table.Head>
                <Table.Head>Mô hình Drawdown</Table.Head>
                <Table.Head>Giới hạn rủi ro</Table.Head>
                <Table.Head>Chi phí &amp; Activation</Table.Head>
                <Table.Head>Kênh rút &amp; Lên Live</Table.Head>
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
                  <Table.Cell className="text-xs text-muted-foreground">{row.payoutRails} · {row.realCapital}</Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        </ArticleCard>

        <ArticleSubheading
          badge="8.1"
          title="Bốn tinh chỉnh thực chiến dành riêng cho Trader tại Việt Nam"
        />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 my-4">
          <ArticleCard className="p-4 space-y-2">
            <div className="font-serif font-semibold text-foreground">
              1. Quy đổi chuẩn đồng hồ chốt EoD về giờ Việt Nam (UTC+7)
            </div>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              Thay vì mặc định 00:00 nửa đêm, IQ Capital chốt ngày tại <strong>23:15 CET (Berlin) / 17:15 EST</strong> cho Core — tức <strong>05:15 sáng giờ Việt Nam</strong> (mùa đông) và <strong>04:15 sáng</strong> (mùa hè). Với nhánh <strong>Futures</strong>, hệ thống cưỡng bức đóng toàn bộ vị thế lúc <strong>16:45 New York</strong> (<strong>04:45 sáng</strong> mùa đông / <strong>03:45 sáng</strong> mùa hè). Đừng giữ lệnh vàng hay chỉ số Mỹ qua 04:40 sáng nếu không muốn bị thanh lý tự động ở mức giá bất lợi.
            </p>
          </ArticleCard>

          <ArticleCard className="p-4 space-y-2">
            <div className="font-serif font-semibold text-foreground">
              2. Lựa chọn kênh rút tiền tránh nghẽn SWIFT ngân hàng
            </div>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              Nếu đánh nhánh <strong>Core / Rapid CFD &amp; Crypto</strong>, bạn có sẵn cổng rút bằng <strong>USDC (ERC-20)</strong> — cực nhanh và ít bị ngân hàng nội địa tra soát như điện chuyển SWIFT. Ngược lại, tài liệu <em>Performance Rewards Rapid — Futures</em> ghi rõ gói này chỉ hỗ trợ <strong>Bank Transfer</strong> (hoặc qua <strong>Rise</strong> trên nhánh Futures chuẩn). Nếu ưu tiên rút stablecoin, hãy kiểm tra kỹ cổng payout của gói Futures trước khi thanh toán.
            </p>
          </ArticleCard>

          <ArticleCard className="p-4 space-y-2">
            <div className="font-serif font-semibold text-foreground">
              3. Tránh MT5 khi đánh Crypto &amp; Ưu tiên Micros trên Futures
            </div>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              Đánh Crypto CFD qua MT5 (GBE) chịu phí <strong>0,12% RT</strong> trong khi Volumetrica chỉ thu <strong>0,016% Maker / 0,035% Taker</strong> và tặng sẵn $50 phí khởi đầu. Ở nhánh Futures, nếu giao dịch NQ hay GC với mức rủi ro 0,5% ($250 trên TK 50K), hãy đánh bằng hợp đồng Micro (<code>MNQ</code> = $2/điểm, <code>MGC</code> = $10/oz) thay vì Mini để tránh một nhịp giật 12 điểm làm mất Strike đầu tiên.
            </p>
          </ArticleCard>

          <ArticleCard className="p-4 space-y-2">
            <div className="font-serif font-semibold text-foreground">
              4. Chọn Core-DLL hoặc Flex (+$30 No-DLL) nếu không quen 0,5%
            </div>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              Điểm dễ gãy nhất của trader Việt khi sang IQ Capital là đánh gồng hoặc nhồi 2–3 lệnh cùng cặp XAUUSD/BTC rồi bị quét 1 Strike vì quỹ cộng gộp toàn bộ vị thế cùng mã vào trần 0,5%. Với người đánh theo vùng thanh khoản rộng hoặc muốn giao dịch trực tiếp trên <strong>TradingView / Tradovate</strong>, gói <strong>Core-DLL</strong> hoặc <strong>Flex Futures (+$30 bỏ DLL)</strong> an toàn hơn nhiều về mặt kỹ thuật.
            </p>
          </ArticleCard>
        </div>
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 9: KẾT LUẬN, CHECKLIST & NGUỒN                       */}
      {/* ============================================================ */}
      <ArticleSection
        id="ket-luan-va-nguon"
        title="Kết luận, 5 nguyên tắc sống sót, Checklist trước khi mua & Nguồn kiểm chứng"
        subtitle="Tổng kết đánh giá khách quan: IQ Capital phù hợp với chân dung trader nào, nên tránh ở điểm nào và bộ kiểm tra 5 bước trước khi xuống tiền."
        icon={BookOpenIcon}
      >
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <ArticlePillarCard
            pillarNumber={1}
            title="Flex Futures cho người thích $0 phí ẩn"
            badgeColor="emerald"
          >
            Ra mắt từ 01/12/2026, Flex Futures ($95–$225) bỏ hoàn toàn Activation Fee, bỏ Consistency và có tùy chọn +$30 No-DLL. Phù hợp nhất để cày 5 chu kỳ rút gọn gàng (tới $6.750 net trên 50K) trước khi tài khoản tự đóng.
          </ArticlePillarCard>

          <ArticlePillarCard
            pillarNumber={2}
            title="Core-DLL & Volumetrica cho đường dài"
            badgeColor="blue"
          >
            Nếu muốn giữ tài khoản lâu dài để leo tới mốc IQ Elite vốn thật, hãy chọn Core-DLL (Futures trên Tradovate/TradingView, Soft Lock DLL từ 09/11/2026) hoặc Core Crypto trên Volumetrica (phí Maker 0,016%, rút USDC).
          </ArticlePillarCard>

          <ArticlePillarCard
            pillarNumber={3}
            title="Giữ đệm sau Payout 1 & Chừa biên phí"
            badgeColor="amber"
          >
            Luôn đặt stoploss thực ở mức 0,25%–0,35% nếu chạy gói Max Position Loss 0,5% để chừa biên trượt giá, và chỉ rút số tiền sao cho phần lãi để lại đủ tối thiểu 6–8 lệnh thua liên tiếp khi sàn nhảy lên khóa cứng tại vốn gốc.
          </ArticlePillarCard>
        </div>

        <ArticleQuote
          quote="Phí mua Challenge $29 hay $101 chỉ là tấm vé vào cửa; giá thật của một tài khoản prop nằm ở Activation Fee, độ rộng của đệm rủi ro sau lần rút tiền đầu tiên và mức độ minh bạch khi kiểm toán từng lệnh khớp."
          context="Charterm Research Desk · Tổng kết nghiên cứu IQ Capital 2026"
        />

        <ArticleCard className="p-4 sm:p-5 space-y-3 my-4">
          <div className="flex items-center gap-2 font-serif font-semibold text-foreground">
            <TrendingUpIcon className="h-4 w-4 text-primary shrink-0" />
            <span>Checklist 5 bước bắt buộc trước khi thanh toán tại iqcapital.io</span>
          </div>
          <ol className="list-decimal pl-5 space-y-1.5 text-xs sm:text-sm text-muted-foreground">
            <li><strong>Cộng sẵn Activation Fee vào tổng vốn:</strong> Kiểm tra gói bạn chọn là $0 Activation (Flex/Rapid/Instant) hay $129–$999 Activation (Core) để tính đúng tỷ suất Risk/Cost.</li>
            <li><strong>Chốt đúng nền tảng ngay từ bước mua:</strong> Xác nhận rõ Volumetrica (Crypto/CFD rẻ phí) hay MT5 hay Futures (dxFeed/Tradovate) vì không thể chuyển đổi sau thanh toán.</li>
            <li><strong>Kiểm tra lại Max Drawdown mới nhất trên Dashboard:</strong> Sau đợt điều chỉnh 12/2026 ($2.000 cho 50K Futures Core), luôn ưu tiên con số hiển thị trực tiếp trong Trader Dashboard thay vì bài blog cũ.</li>
            <li><strong>Cài lịch nhắc 8-Day Inactivity &amp; 15-Second Hold:</strong> Đảm bảo mở/đóng ít nhất 1 lệnh mỗi tuần và giữ đa số lệnh thắng tối thiểu trên 20 giây để qua bộ lọc Scalping Rule khi rút tiền.</li>
            <li><strong>Test vòng rút đầu tiên ở quy mô nhỏ ($50K):</strong> Trải nghiệm thực tế tốc độ duyệt KYC và xử lý USDC/Rise trước khi nhân rộng lên nhiều tài khoản song song.</li>
          </ol>
        </ArticleCard>

        <ArticleSubheading
          badge="9.1"
          title="Nguồn tư liệu sơ cấp & Dữ liệu đối chiếu (12/2026)"
        />

        <ArticleCard className="p-0 overflow-hidden">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Nguồn kiểm chứng</Table.Head>
                <Table.Head>Thời điểm</Table.Head>
                <Table.Head>Phạm vi dữ liệu trích xuất</Table.Head>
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
