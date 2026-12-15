"use client";

import { useState } from "react";
import {
  ActivityIcon,
  AlertTriangleIcon,
  BarChart3Icon,
  BookOpenIcon,
  CalculatorIcon,
  CheckCircle2Icon,
  ClockIcon,
  CoinsIcon,
  FileTextIcon,
  GitBranchIcon,
  LayersIcon,
  ScaleIcon,
  ShieldAlertIcon,
  ShieldCheckIcon,
  SparklesIcon,
  TrendingUpIcon,
  ZapIcon,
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
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { Card } from "@/components/panelui/card";
import { Progress } from "@/components/panelui/progress";
import { Table } from "@/components/panelui/table";
import { cn } from "@/lib/utils";

const SECTIONS: BlogSectionItem[] = [
  {
    id: "tong-quan-propr",
    label: "Propr là gì? Pháp nhân BVI, hậu thuẫn SwissBorg & hạ tầng Hyperliquid",
    icon: SparklesIcon,
    cat: "Tổng quan định chế",
  },
  {
    id: "so-lieu-transparency",
    label: "Bức tranh tài chính & dữ liệu thực từ Transparency Dashboard",
    icon: BarChart3Icon,
    cat: "Số liệu onchain",
  },
  {
    id: "nam-goi-challenge",
    label: "Giải phẫu 5 gói Challenge & Bộ mô phỏng thông số tương tác",
    icon: CalculatorIcon,
    cat: "Cấu trúc tài khoản",
  },
  {
    id: "hai-gioi-han-equity",
    label: "Hai giới hạn sống còn: Max Daily Loss (v1.0.5) & Static vs. Trailing Drawdown",
    icon: ShieldAlertIcon,
    cat: "Quản trị rủi ro",
  },
  {
    id: "ty-le-dau-va-tuoi-tho",
    label: "Nghịch lý 1,32 ngày: Phân tích Pass Rate 14,52% và lý do 63% cháy sớm",
    icon: ActivityIcon,
    cat: "Thống kê thực nghiệm",
  },
  {
    id: "payout-va-bay-sweep",
    label: "Cơ chế rút tiền USDC 80%, tốc độ 9h 56m & “bẫy” Full Profit Sweep",
    icon: CoinsIcon,
    cat: "Thanh toán & KYC",
  },
  {
    id: "don-bay-va-thi-truong",
    label: "Đòn bẩy 11 nhóm tài sản, 160+ thị trường 24/7, 1-Step Max 40x & BTC 100x",
    icon: ZapIcon,
    cat: "Thị trường & Phí",
  },
  {
    id: "duoc-phep-va-bi-cam",
    label: "Ranh giới đỏ: 12 tự do giao dịch vs. 12 hành vi Anti-Farming bị khóa vĩnh viễn",
    icon: ScaleIcon,
    cat: "Quy tắc tuân thủ",
  },
  {
    id: "a-book-b-book-xung-dot",
    label: "Mô hình Hybrid A-Book / B-Book (97,7%), 4 xung đột lợi ích & So sánh 2026",
    icon: GitBranchIcon,
    cat: "Cấu trúc thanh khoản",
  },
  {
    id: "checklist-va-nguon",
    label: "Checklist sống sót cho Trader Việt Nam, Changelog v1.0→v1.0.6 & Nguồn",
    icon: BookOpenIcon,
    cat: "Thực chiến & Kiểm chứng",
  },
];

/* ------------------------------------------------------------------ */
/* Verified Data Constants (Snapshot: 15/12/2026)                     */
/* ------------------------------------------------------------------ */

const KPI_CARDS = [
  {
    value: "$5,06M",
    label: "Tổng chi trả USDC onchain (8.929 giao dịch · ~$990K trong 30 ngày gần nhất)",
  },
  {
    value: "9h 56m",
    label: "Thời gian trả thưởng trung vị (347 lệnh 7 ngày qua · trung bình 10,33 giờ)",
  },
  {
    value: "14,52 %",
    label: "Tỷ lệ đậu tổng thể các gói trả phí (7.446 / 51.281 lượt thi)",
  },
  {
    value: "1,32 ngày",
    label: "Tuổi thọ trung vị 1 tài khoản (63 % kết thúc trong 1–3 ngày đầu)",
  },
  {
    value: "97,7 / 2,3 %",
    label: "Tỷ trọng thực thi B-Book (ghi sổ nội bộ) vs. A-Book (onchain Hyperliquid)",
  },
];

const TRANSPARENCY_METRICS = [
  {
    metric: "Tổng doanh thu tích lũy (Lifetime Revenue)",
    value: "$7.538.135",
    note: "$1,321M trong 30 ngày gần nhất → tốc độ doanh thu năm (ARR) ~$16,08M",
  },
  {
    metric: "Tổng chi trả thưởng (Total Payouts)",
    value: "$5.058.211",
    note: "8.929 lệnh USDC onchain (chiếm 67,1 % tổng doanh thu tích lũy)",
  },
  {
    metric: "Hoa hồng Affiliate & Lợi nhuận gộp",
    value: "$508.591 / $1.973.828",
    note: "Biên lợi nhuận gộp tích lũy ~26,2 % sau khi trừ payout và hoa hồng",
  },
  {
    metric: "Dự trữ công khai onchain (Total Reserve)",
    value: "$390.533",
    note: "$300K Base hot reserve + $70K Ethereum hot reserve + $20,5K ví chi trả",
  },
  {
    metric: "Quy mô cộng đồng & KYC",
    value: "18.705 / 7.435 / 2.385",
    note: "18.705 tổng trader · 7.435 Paid Traders · 2.385 Funded · 3.730 KYC đã duyệt",
  },
  {
    metric: "Trader hoạt động 30 ngày (Active Traders)",
    value: "4.268 (2.881 Paid)",
    note: "Đang nắm giữ $99,22M vốn Challenge & $19,38M vốn Funded thực tại (543 trader)",
  },
  {
    metric: "Phân bổ vốn thi: 1-Step vs. 2-Step",
    value: "91,6 % vs. 8,4 %",
    note: "$90,86M (3.160 trader) chọn 1-Step · $8,36M (249 trader) chọn 2-Step",
  },
  {
    metric: "Tổng khối lượng giao dịch tích lũy",
    value: "$39,98 tỷ USD",
    note: "775.460 lệnh giao dịch được ghi nhận trên 294 mã tài sản từng niêm yết",
  },
];

type ChallengePlanId = "classic-1" | "turbo-1" | "pro-1" | "classic-2" | "max-1" | "max-1-ndl";

interface ChallengePlanConfig {
  id: ChallengePlanId;
  name: string;
  badge: string;
  targetPct: number;
  step1Pct?: number;
  dailyPct: number;
  drawdownPct: number;
  drawdownMode: "static" | "trailing";
  passRate: string;
  marketsNote: string;
  sizes: number[];
  fees: Record<number, number>;
  mathRatio: string;
}

const CHALLENGE_PLANS: Record<ChallengePlanId, ChallengePlanConfig> = {
  "classic-1": {
    id: "classic-1",
    name: "Classic 1-Step",
    badge: "Cân bằng nhất",
    targetPct: 10,
    dailyPct: 3,
    drawdownPct: 6,
    drawdownMode: "static",
    passRate: "15,14 % (2.471 / 16.317)",
    marketsNote: "160+ thị trường · đòn bẩy chuẩn (10x BTC/Index, 25x FX)",
    sizes: [5000, 10000, 25000, 50000, 100000, 200000],
    fees: { 5000: 60, 10000: 110, 25000: 275, 50000: 495, 100000: 999, 200000: 1998 },
    mathRatio: "1,67x (Target 10 % / DD 6 %)",
  },
  "turbo-1": {
    id: "turbo-1",
    name: "Turbo 1-Step",
    badge: "Phí rẻ · Sàn hẹp",
    targetPct: 9,
    dailyPct: 3,
    drawdownPct: 3,
    drawdownMode: "static",
    passRate: "15,33 % (4.298 / 28.041)",
    marketsNote: "160+ thị trường · Max DD bằng đúng 1 ngày Daily Loss (3 %)",
    sizes: [5000, 10000, 25000, 50000, 100000, 200000],
    fees: { 5000: 25, 10000: 50, 25000: 125, 50000: 245, 100000: 450, 200000: 899 },
    mathRatio: "3,00x (Target 9 % / DD 3 %)",
  },
  "pro-1": {
    id: "pro-1",
    name: "Pro 1-Step",
    badge: "Target cao · Phí vừa",
    targetPct: 12,
    dailyPct: 3,
    drawdownPct: 5,
    drawdownMode: "static",
    passRate: "10,15 % (349 / 3.438)",
    marketsNote: "160+ thị trường · trung gian giữa Classic và Turbo",
    sizes: [5000, 10000, 25000, 50000, 100000, 200000],
    fees: { 5000: 45, 10000: 85, 25000: 185, 50000: 355, 100000: 699, 200000: 1399 },
    mathRatio: "2,40x (Target 12 % / DD 5 %)",
  },
  "classic-2": {
    id: "classic-2",
    name: "Classic 2-Step",
    badge: "Trailing HWM · Daily 5 %",
    targetPct: 10,
    step1Pct: 5,
    dailyPct: 5,
    drawdownPct: 8,
    drawdownMode: "trailing",
    passRate: "7,36 % (164 / 2.228)",
    marketsNote: "160+ thị trường · tổng 2 vòng 15 % (5 % → 10 %)",
    sizes: [5000, 10000, 25000, 50000, 100000, 200000],
    fees: { 5000: 50, 10000: 100, 25000: 250, 50000: 450, 100000: 749, 200000: 1499 },
    mathRatio: "1,88x (Tổng 15 % / Trailing DD 8 %)",
  },
  "max-1": {
    id: "max-1",
    name: "1-Step Max (3% DLL)",
    badge: "Index 40x · 160+ cặp",
    targetPct: 10,
    dailyPct: 3,
    drawdownPct: 5,
    drawdownMode: "static",
    passRate: "13,05 % (153 / 1.172)",
    marketsNote: "S&P 500 & Nasdaq 40x, Gold 20x, Oil 10x (0,001 %/fill) + 160+ cặp chuẩn",
    sizes: [5000, 10000, 25000, 50000],
    fees: { 5000: 49, 10000: 95, 25000: 249, 50000: 495 },
    mathRatio: "2,00x (Target 10 % / DD 5 %)",
  },
  "max-1-ndl": {
    id: "max-1-ndl",
    name: "1-Step Max (No-DLL)",
    badge: "Mới 11/12 · Không lỗ ngày",
    targetPct: 10,
    dailyPct: 0,
    drawdownPct: 5,
    drawdownMode: "static",
    passRate: "11,90 % (5 / 42)",
    marketsNote: "Tắt Daily Loss Limit khi thanh toán · Chỉ giữ sàn 5 % static · 160+ cặp",
    sizes: [5000, 10000, 25000, 50000],
    fees: { 5000: 91, 10000: 177, 25000: 438, 50000: 872 },
    mathRatio: "2,00x (Target 10 % / DD 5 % · Không Daily Loss)",
  },
};

const STANDARD_FEE_ROWS = [
  { size: "$5.000", classic1: "$60", turbo1: "$25", pro1: "$45", classic2: "$50" },
  { size: "$10.000", classic1: "$110", turbo1: "$50", pro1: "$85", classic2: "$100" },
  { size: "$25.000", classic1: "$275", turbo1: "$125", pro1: "$185", classic2: "$250" },
  { size: "$50.000", classic1: "$495", turbo1: "$245", pro1: "$355", classic2: "$450" },
  { size: "$100.000", classic1: "$999", turbo1: "$450", pro1: "$699", classic2: "$749" },
  { size: "$200.000", classic1: "$1.998", turbo1: "$899", pro1: "$1.399", classic2: "$1.499" },
];

const TRAILING_HWM_STEPS = [
  {
    step: "Bước 1 · Khởi tạo",
    hwm: "$100.000",
    equity: "$100.000",
    floor: "$92.000",
    detail:
      "Tài khoản Classic 2-Step $100.000 mới mở có High Water Mark (HWM) = $100.000. Khoảng đệm tối đa 8 % ($8.000), nên sàn thanh lý nằm tại $92.000.",
  },
  {
    step: "Bước 2 · Lãi nổi $105K",
    hwm: "$105.000",
    equity: "$105.000",
    floor: "$97.000",
    detail:
      "Lệnh đang mở (chưa chốt) đẩy Equity lên đỉnh $105.000. Vì HWM tính cả floating P&L, sàn Trailing tự động kéo lên $105.000 − $8.000 = $97.000.",
  },
  {
    step: "Bước 3 · Chạm trần $108K → $115K",
    hwm: "$115.000",
    equity: "$103.000",
    floor: "$100.000 (Khóa trần)",
    detail:
      "Khi Equity chạm $108.000, sàn chạm mức vốn gốc $100.000 và DỪNG LẠI vĩnh viễn. Dù Equity vọt lên $115.000 rồi tụt lại $103.000, sàn vẫn giữ cố định ở $100.000 (không tụt xuống, cũng không vượt quá gốc).",
  },
  {
    step: "Bước 4 · Sau Payout",
    hwm: "$100.000 (Reset)",
    equity: "$100.000",
    floor: "$92.000 (Reset)",
    detail:
      "Khi bạn gửi yêu cầu rút tiền, toàn bộ lợi nhuận trên mức $100.000 bị quét sạch (Full Sweep). Số dư và HWM trở về $100.000, sàn Drawdown quay về $92.000 như ngày đầu.",
  },
];

const PASS_RATE_BARS = [
  { label: "Turbo 1-Step (Target 9 % · DD 3 %)", rate: 15.33, passed: "4.298 / 28.041" },
  { label: "Classic 1-Step (Target 10 % · DD 6 %)", rate: 15.14, passed: "2.471 / 16.317" },
  { label: "All Paid Combined (Tổng gói trả phí)", rate: 14.52, passed: "7.446 / 51.281" },
  { label: "BTC 100x (Drop thử nghiệm · Target 18 % · DD 6 %)", rate: 13.95, passed: "6 / 43" },
  { label: "1-Step Max (Index 40x · Target 10 % · DD 5 %)", rate: 13.05, passed: "153 / 1.172" },
  { label: "1-Step Max No-DLL (Tắt lỗ ngày · Mới 11/12)", rate: 11.9, passed: "5 / 42" },
  { label: "Pro 1-Step (Target 12 % · DD 5 %)", rate: 10.15, passed: "349 / 3.438" },
  { label: "Classic 2-Step (5 % → 10 % · Trailing 8 %)", rate: 7.36, passed: "164 / 2.228" },
  { label: "Free Trial (Dùng thử miễn phí)", rate: 7.34, passed: "1.328 / 18.081" },
];

const LIFESPAN_BUCKETS = [
  { bucket: "1–3 ngày", count: "35.609 tài khoản", pct: 63, note: "Gói Turbo $25K có trung vị chỉ 0,52 ngày (76 % xong trong 1–3 ngày)" },
  { bucket: "4–7 ngày", count: "7.589 tài khoản", pct: 13, note: "Nhóm swing ngắn hạn qua tuần đầu" },
  { bucket: "8–14 ngày", count: "5.158 tài khoản", pct: 9, note: "Nhóm đi vốn 0,5 %–1 %/lệnh" },
  { bucket: "15–21 ngày", count: "2.293 tài khoản", pct: 4, note: "Nhóm giữ nhịp ổn định" },
  { bucket: "22–30 ngày", count: "1.543 tài khoản", pct: 3, note: "Nhóm kiên nhẫn chờ thiết lập đẹp" },
  { bucket: "30+ ngày", count: "4.383 tài khoản", pct: 8, note: "Tài khoản sống sót dài hạn & Funded" },
];

const LEVERAGE_TABLE = [
  { asset: "FX Perpetuals (EUR, JPY...)", standard: "25x", maxPlan: "25x (chuẩn)", note: "Đòn bẩy cao nhất hệ thống chuẩn" },
  { asset: "BTC / ETH / SOL Perpetuals", standard: "10x", maxPlan: "10x (chuẩn)", note: "Riêng drop BTC 100x nâng BTC lên 100x (1 % margin)" },
  { asset: "S&P 500 & XYZ100 (Nasdaq-100)", standard: "10x", maxPlan: "40x (24/7)", note: "1-Step Max giữ nguyên 40x cả cuối tuần · phí 0,001 %" },
  { asset: "Gold (XAU) & Silver (XAG)", standard: "8x", maxPlan: "20x (Gold)", note: "Không bị cắt đòn bẩy chiều thứ Sáu" },
  { asset: "Dầu thô CL (WTI) & Brent Oil", standard: "8x", maxPlan: "10x (Oil)", note: "Giao dịch liên tục 24/7" },
  { asset: "Chỉ số & Hàng hóa khác", standard: "5x", maxPlan: "5x (chuẩn)", note: "Mở toàn bộ 160+ cặp trên Max từ 11/12/2026" },
  { asset: "Cổ phiếu & Pre-IPO (NVDA, TSLA, OpenAI, SpaceX)", standard: "4x", maxPlan: "4x (chuẩn)", note: "50+ mã Equities trên Hyperliquid" },
  { asset: "Altcoin khác (Other Crypto Perps)", standard: "2x", maxPlan: "2x (chuẩn)", note: "90+ altcoin Open Interest > $1M" },
];

const TOP_TRADED_ASSETS = [
  { asset: "BTC", volume: "$14,28 tỷ", trades: "169.780 lệnh", pct: 35.71 },
  { asset: "XYZ100 (Nasdaq-100)", volume: "$5,83 tỷ", trades: "27.904 lệnh", pct: 14.59 },
  { asset: "ETH", volume: "$5,15 tỷ", trades: "56.994 lệnh", pct: 12.87 },
  { asset: "GOLD (Vàng)", volume: "$4,00 tỷ", trades: "37.437 lệnh", pct: 10.0 },
  { asset: "SOL", volume: "$1,16 tỷ", trades: "30.611 lệnh", pct: 2.9 },
  { asset: "HYPE", volume: "$1,04 tỷ", trades: "48.546 lệnh", pct: 2.6 },
  { asset: "CL (Dầu WTI)", volume: "$1,00 tỷ", trades: "9.629 lệnh", pct: 2.49 },
  { asset: "SP500 (S&P 500)", volume: "$0,94 tỷ", trades: "8.596 lệnh", pct: 2.35 },
];

const ALLOWED_FREEDOMS = [
  { rule: "Consistency rule", status: "Không có — lãi 100 % trong 1 ngày vẫn được tính" },
  { rule: "Số ngày giao dịch tối thiểu", status: "Không có — có thể pass ngay trong 1 lệnh duy nhất" },
  { rule: "Giới hạn thời gian (Time limit)", status: "Không có — thi bao lâu tùy ý" },
  { rule: "Trần lợi nhuận (Profit cap)", status: "Không giới hạn ở 5 gói chính (riêng drop BTC 100x giới hạn thưởng tối đa 25 % vốn)" },
  { rule: "Giao dịch tin tức (News trading)", status: "Tự do ở 4 gói chuẩn · Funded 1-Step Max cấm ±2 phút quanh tin mạnh; BTC 100x đóng lệnh ±5 phút quanh tin vĩ mô Mỹ" },
  { rule: "Giữ lệnh qua đêm & cuối tuần", status: "Cho phép toàn bộ — thị trường Hyperliquid chạy 24/7" },
  { rule: "Giới hạn khối lượng / Stop-Loss", status: "Không bắt buộc SL và không giới hạn risk/lệnh (chỉ giới hạn đòn bẩy & tổng exposure 40x trên Max)" },
  { rule: "Bot, EA, AI Agent & Copy Trade", status: "Cung cấp sẵn REST/WebSocket API + Python/JS SDK (>2.000 API user, >300 agent)" },
];

const PROHIBITED_CONDUCT = [
  "1–3. Khai thác bug/lỗi hiển thị giá, chia sẻ/mua bán tài khoản, hoặc giả mạo danh tính KYC.",
  "4–5. Hedge ngược chiều giữa các tài khoản Propr hoặc hedge chéo với CEX/DEX bên ngoài (kể cả cặp tương quan như Long ETH / Short SOL).",
  "6–7. Thông đồng nhóm bên thứ ba để đánh đối ứng, hoặc 'Account Cycling' (mua lặp lại nhiều gói để đánh all-in kiểu vé số).",
  "8–9. Lợi dụng tương tác Payout/Drawdown trên gói 2-Step, hoặc Latency Arbitrage / Tick Sniping chênh lệch feed.",
  "10. Wash trading (tự khớp lệnh với chính mình hoặc nhóm phối hợp để thổi volume không rủi ro).",
  "11. Dùng chung thiết bị, IP hoặc cùng hộ gia đình cho nhiều tài khoản (dễ vô tình vi phạm nếu 2 người cùng nhà dùng chung Wi-Fi!).",
  "12. Chiến lược không thể sao chép lên thị trường thật (gây Auto-Deleveraging hoặc biên độ floating P&L cực đoan).",
];

const COMPETITOR_COMPARISON = [
  {
    firm: "Propr",
    score: "4,2 / 5",
    fee100k: "$450 – $999",
    split: "80 %",
    maxFunded: "$300.000",
    markets: "160+ (Crypto, Stock, Index, Hàng hóa, FX · 24/7)",
    api: "Có (REST/WS + SDK)",
  },
  {
    firm: "Breakout (Kraken)",
    score: "3,7 / 5",
    fee100k: "$330 – $800",
    split: "80 % (90 % add-on)",
    maxFunded: "$200.000",
    markets: "72 (68 Crypto + Nasdaq, S&P, Oil, Silver)",
    api: "Không",
  },
  {
    firm: "Hypernova",
    score: "3,5 / 5",
    fee100k: "$400 – $1.350",
    split: "80 %",
    maxFunded: "$300.000",
    markets: "106 (Crypto, Stock, Index, Hàng hóa, FX)",
    api: "Không (UI only)",
  },
  {
    firm: "Vest",
    score: "3,5 / 5",
    fee100k: "Max $50K ($850)",
    split: "70 % – 95 %",
    maxFunded: "$50.000 / TK",
    markets: "Crypto, ~60 Stock/ETF, Index, Hàng hóa, FX (khóa cuối tuần)",
    api: "Không prop API",
  },
  {
    firm: "My Funded Perps",
    score: "3,4 / 5",
    fee100k: "$360 – $870",
    split: "80 % (90 % add-on)",
    maxFunded: "$300.000",
    markets: "122 (Crypto, 31 Stock, 7 Index, 12 Hàng hóa, 6 FX)",
    api: "Có",
  },
];

const CHANGELOG_ROWS = [
  { ver: "11/12 Max + BTC 100x", date: "11/12/2026", change: "Bổ sung tùy chọn No-DLL (tắt giới hạn lỗ ngày, $91–$872) và mở toàn bộ 160+ thị trường cho 1-Step Max; ra mắt drop thử nghiệm BTC 100x (100 suất) & chiến dịch Propr Christmas (chia 10% doanh thu tháng 12)." },
  { ver: "v1.0.6", date: "25/11/2026", change: "Đưa gói 1-Step Max ($5K–$50K) vào Rulebook chính thức: Target 10 %, Static DD 5 %, Daily 3 %, đòn bẩy 40x SP500/XYZ100, 20x Gold, 10x Oil, phí 0,001 %/fill, cấm giao dịch ±2 phút quanh tin mạnh ở vòng Funded." },
  { ver: "v1.0.5", date: "27/07/2026", change: "Daily Loss tính theo % của Start-of-Day Balance (co giãn theo Balance chốt lời/lỗ; reset 00:00 UTC)." },
  { ver: "v1.0.4", date: "21/07/2026", change: "Neo Daily Loss vào max(Starting Balance, Day-Start Balance) trước khi tinh chỉnh thành v1.0.5." },
  { ver: "v1.0.3", date: "29/06/2026", change: "Ra mắt gói Turbo 1-Step (Target 9 %, DD 3 %) và nâng trần tổng vốn Funded từ $200K lên $300K." },
  { ver: "v1.0.2", date: "23/04/2026", change: "Từng thử nghiệm cố định Daily Loss theo vốn gốc (sau đó đã thay thế ở v1.0.4–v1.0.5)." },
  { ver: "v1.0.1", date: "25/02/2026", change: "Gỡ bỏ giới hạn cấm mua cùng lúc nhiều tài khoản thi cùng mệnh giá." },
  { ver: "v1.0", date: "25/02/2026", change: "Ban hành bộ luật gốc: 1-Step Static 6 % & 2-Step Trailing 8 %, chia 80 %, không Consistency/Time limit." },
];

const SOURCES = [
  {
    source: "Official Rulebook (propr.xyz/rules)",
    date: "v1.0.6 · Chụp 15/12/2026",
    note: "Toàn văn 24 mục luật chính thức: bảng phí 5 gói (gồm 1-Step Max $49/$95/$249/$495), công thức Equity, KYC, 12 quy tắc Anti-Farming và Changelog.",
  },
  {
    source: "Transparency Dashboard & API",
    date: "Live · 15/12/2026",
    note: "Dữ liệu trực tiếp từ api.propr.xyz & propr.xyz/api/transparency/*: doanh thu $7,54M, payout $5,06M, pass rate 14,52 %, tuổi thọ 1,32 ngày, A/B-Book.",
  },
  {
    source: "1-Step Max, BTC 100x & Christmas",
    date: "Cập nhật 11–15/12/2026",
    note: "Trang propr.xyz/max (No-DLL Max $91–$872, 160+ thị trường), propr.xyz/btc-100x (100 suất 100x BTC) và propr.xyz/christmas (quỹ thưởng $56,8K).",
  },
  {
    source: "Propr Facts & Disclosures",
    date: "Cập nhật 11/12/2026",
    note: "Thông tin pháp nhân Propr Limited (BVI Reg. No. 2211330), hậu thuẫn SwissBorg và tuyên bố miễn trừ pháp lý.",
  },
  {
    source: "Propr Benchmark Study",
    date: "Cập nhật 26/11/2026",
    note: "Bảng đối chiếu 9 quỹ Perps Prop Firm năm 2026 (Propr tự chấm điểm và công khai dẫn nguồn từng đối thủ).",
  },
];

function formatUsd(n: number): string {
  return `$${n.toLocaleString("en-US")}`;
}

export function ProprHyperliquidPropFirmArticle() {
  const [selectedPlan, setSelectedPlan] = useState<ChallengePlanId>("classic-1");
  const [selectedSize, setSelectedSize] = useState<number>(50000);
  const [hwmStep, setHwmStep] = useState<number>(0);
  const [copiedQuote, setCopiedQuote] = useState(false);

  const plan = CHALLENGE_PLANS[selectedPlan];
  const effectiveSize = plan.sizes.includes(selectedSize) ? selectedSize : plan.sizes[plan.sizes.length - 1]!;
  const fee = plan.fees[effectiveSize] ?? 0;
  const targetUsd = Math.round((effectiveSize * plan.targetPct) / 100);
  const dailyLossUsd = Math.round((effectiveSize * plan.dailyPct) / 100);
  const maxDdUsd = Math.round((effectiveSize * plan.drawdownPct) / 100);
  const initialFloorUsd = effectiveSize - maxDdUsd;
  const currentHwm = TRAILING_HWM_STEPS[hwmStep] ?? TRAILING_HWM_STEPS[0]!;

  const quotePhilosophy =
    "The two equity limits (daily loss and max drawdown) are the only trading rules. How you trade within those limits is entirely up to you.";

  const handleCopyPhilosophy = () => {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(quotePhilosophy);
      setCopiedQuote(true);
      setTimeout(() => setCopiedQuote(false), 2000);
    }
  };

  return (
    <BlogArticleShell
      sections={SECTIONS}
      themeColor="emerald"
      topicLabel="Hạ tầng Quỹ & Perps Onchain"
      readTime="24 phút đọc"
    >
        {/* Opening Epigraph */}
        <ArticleEpigraph
          kicker="Official Rulebook v1.0.6 · Transparency Audit 15/12/2026"
          icon={LayersIcon}
          themeColor="emerald"
          sourceUrl="https://www.propr.xyz/rules"
          sourceLabel="propr.xyz/rules"
          quote={`“${quotePhilosophy}” — Hai giới hạn Equity (lỗ ngày và sụt giảm tối đa) là hai luật giao dịch duy nhất. Cách bạn giao dịch bên trong ranh giới đó hoàn toàn do bạn quyết định.`}
          author="Propr Official Rulebook · Section 14"
          date="Phiên bản v1.0.6 · Cập nhật Max & BTC 100x (11–15/12/2026)"
        />

        {/* ============================================================ */}
        {/* SECTION 1: TỔNG QUAN PROPR & BẢN CHẤT PHÁP LÝ                */}
        {/* ============================================================ */}
        <ArticleSection
          id="tong-quan-propr"
          title="Propr là gì? Pháp nhân BVI, hậu thuẫn SwissBorg & hạ tầng Hyperliquid"
          subtitle="Khác với các quỹ CFD truyền thống đóng cửa cuối tuần và giấu sổ lệnh, Propr đưa bảng giá và lịch sử chi trả lên hạ tầng Hyperliquid — nhưng không vì thế mà bạn đang giao dịch tiền thật trên ví cá nhân."
          icon={SparklesIcon}
        >
          <ArticleParagraph lead>
            Ra mắt chính thức ngày <strong>14/04/2026</strong> (sau khi công bố bộ luật v1.0 ngày 25/02/2026), <strong>Propr</strong> (<code>propr.xyz</code>) định vị là một <strong>Perps Prop Firm</strong> (quỹ cấp vốn hợp đồng tương lai vĩnh cửu) xây dựng trực tiếp trên hạ tầng giá và thanh khoản của <strong>Hyperliquid</strong>. Thay vì chỉ bó hẹp trong tiền mã hóa, quỹ tận dụng các thị trường HIP-3/Perp trên Hyperliquid để cung cấp hơn <strong>160 cặp giao dịch 24/7</strong>: từ Bitcoin, Ethereum, altcoin đến chỉ số S&amp;P 500, Nasdaq-100, vàng, dầu thô, ngoại hối và cổ phiếu Mỹ (NVDA, TSLA, AAPL, thậm chí các mã pre-IPO như OpenAI, SpaceX).
          </ArticleParagraph>

          <ArticleParagraph>
            Về mặt quản trị và hậu thuẫn, quỹ được điều hành bởi CEO <strong>Louis Regis</strong> cùng đội ngũ sáng lập có hồ sơ xuất thân từ mảng Risk Quant tại <em>Credit Suisse</em>, Crypto Lead tại <em>Rothschild &amp; Co</em>, top 10 giải đấu <em>ByBit WSOT</em> và nhóm người dùng sớm của Hyperliquid. Propr nhận hậu thuẫn chiến lược từ <strong>SwissBorg</strong> — nền tảng quản lý tài sản crypto lớn tại châu Âu với hơn 1 triệu người dùng và $2 tỷ AUM. Pháp nhân vận hành là <strong>Propr Limited</strong> (Số đăng ký <code>2211330</code>, trụ sở tại Trinity Chambers, Road Town, Tortola, Quần đảo Virgin thuộc Anh — BVI).
          </ArticleParagraph>

          <ArticleCallout
            variant="warning"
            title="Cảnh báo bản chất pháp lý: Không phải Broker, Không “Fully Onchain”"
            icon={AlertTriangleIcon}
          >
            Trong mục Disclosures và trang <code>/facts</code>, Propr tự công bố 4 giới hạn pháp lý cực kỳ thẳng thắn mà mọi trader cần đọc kỹ trước khi nạp phí:
            <ul className="list-disc ps-5 space-y-1.5 mt-2">
              <li>
                <strong>100 % tài khoản là mô phỏng (Simulated):</strong> Cả tài khoản Challenge lẫn Funded đều là môi trường giả lập. Bạn gửi tín hiệu giao dịch, không phải lệnh sở hữu tài sản thật.
              </li>
              <li>
                <strong>Không phải sàn giao dịch được cấp phép:</strong> Propr Limited không phải broker, không nhận tiền gửi đầu tư và <strong>không được cấp phép</strong> bởi BVI Financial Services Commission hay bất kỳ cơ quan tài chính nào.
              </li>
              <li>
                <strong>Không “fully onchain”:</strong> Khớp lệnh của phần lớn trader diễn ra nội bộ (B-Book). Chỉ có các lệnh được quỹ chọn sao chép (A-Book/Hedge trên Hyperliquid), ví dự trữ và các giao dịch chi trả USDC là nằm trên blockchain để kiểm chứng.
              </li>
              <li>
                <strong>Phần thưởng hiệu suất:</strong> Khoản tiền bạn rút là phần thưởng đánh giá tín hiệu (performance-based reward), không phải lợi tức đầu tư tài chính.
              </li>
            </ul>
          </ArticleCallout>
        </ArticleSection>

        {/* ============================================================ */}
        {/* SECTION 2: SỐ LIỆU TỪ TRANSPARENCY DASHBOARD                */}
        {/* ============================================================ */}
        <ArticleSection
          id="so-lieu-transparency"
          title="Bức tranh tài chính & dữ liệu thực từ Transparency Dashboard"
          subtitle="Đối chiếu trực tiếp từ hệ thống API công khai của Propr tại thời điểm 15/12/2026: dòng tiền thật sự đi đâu, tốc độ tăng trưởng và điểm nhạy cảm trong quỹ dự trữ."
          icon={BarChart3Icon}
        >
          <ArticleParagraph>
            Điểm khác biệt lớn nhất giúp Propr tạo được sức hút nhanh trong năm 2026 là bảng <strong>Transparency Dashboard</strong> cập nhật liên tục doanh thu, số tiền chi trả, tỷ lệ đậu, độ tuổi tài khoản, tỷ lệ A-Book/B-Book và số dư ví onchain. Tổng hợp dữ liệu trực tiếp ngày <strong>15/12/2026</strong> cho thấy quy mô vận hành của quỹ sau đúng 8 tháng hoạt động:
          </ArticleParagraph>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 sm:gap-3">
            {KPI_CARDS.map((item, idx) => (
              <Card
                key={item.value}
                className={cn(
                  "p-3 sm:p-4 flex flex-col justify-between gap-2",
                  idx === KPI_CARDS.length - 1 && "col-span-2 sm:col-span-1",
                )}
              >
                <div className="font-mono text-lg sm:text-2xl font-bold tracking-tight text-foreground tabular-nums">
                  {item.value}
                </div>
                <div className="text-xs leading-snug text-muted-foreground">{item.label}</div>
              </Card>
            ))}
          </div>

          <ArticleCard className="p-0 overflow-hidden">
            <Table density="comfortable" striped framed>
              <Table.Header>
                <Table.Row>
                  <Table.Head>Chỉ số hệ thống (Live 15/12/2026)</Table.Head>
                  <Table.Head>Giá trị ghi nhận</Table.Head>
                  <Table.Head>Ý nghĩa &amp; Ghi chú phân tích</Table.Head>
                </Table.Row>
              </Table.Header>
              <Table.Body>
                {TRANSPARENCY_METRICS.map((row) => (
                  <Table.Row key={row.metric}>
                    <Table.Cell className="font-semibold text-foreground">{row.metric}</Table.Cell>
                    <Table.Cell className="font-mono text-sm font-semibold text-primary whitespace-nowrap tabular-nums">
                      {row.value}
                    </Table.Cell>
                    <Table.Cell className="text-sm text-muted-foreground min-w-[260px]">{row.note}</Table.Cell>
                  </Table.Row>
                ))}
              </Table.Body>
            </Table>
          </ArticleCard>

          <ArticleCallout
            variant="info"
            title="Đọc vị sức khỏe dòng tiền: Vượt mốc $5,06M Payout nhưng Reserve giảm còn $390,5K"
            icon={TrendingUpIcon}
          >
            Sau 8 tháng (tính tới 15/12/2026), Propr thu về <strong>$7,54M</strong> doanh thu, chi trả <strong>$5,06M</strong> (tỷ lệ payout/revenue nâng lên <strong>67,1 %</strong> — tăng từ 65,2 % đầu tháng) và giữ <strong>$1,97M</strong> lợi nhuận gộp sau hoa hồng affiliate. Tuy nhiên, góc nhìn phân tích rủi ro đối tác ghi nhận hai tín hiệu đáng theo dõi: (1) tổng dự trữ nóng công khai trên chuỗi (Base + Ethereum + ví payout) giảm từ $547,3K xuống <strong>$390.533</strong> (~$391K) trong khi tốc độ chi trả 30 ngày giữ ở mức <strong>~$990K/tháng</strong> (~$33K/ngày), tức lượng USDC sẵn trên ví công khai chỉ tương đương <strong>~12 ngày chi trả</strong>; và (2) thời gian trả thưởng trung vị 7 ngày qua giãn từ 2h 58m lên <strong>9h 56m</strong> (vẫn dưới cam kết 24h). Trong tháng 12, Propr cũng chạy chiến dịch <strong>Propr Christmas</strong> trích 10 % doanh thu tháng 12 vào quỹ thưởng quay số onchain tháng 1/2027 (đạt <strong>$56.791</strong> tính tới 15/12).
          </ArticleCallout>
        </ArticleSection>

        {/* ============================================================ */}
        {/* SECTION 3: 5 GÓI CHALLENGE & SIMULATOR                       */}
        {/* ============================================================ */}
        <ArticleSection
          id="nam-goi-challenge"
          title="Giải phẫu 5 gói Challenge & Bộ mô phỏng thông số tương tác"
          subtitle="Từ gói Turbo giá $25 đến gói 1-Step Max 40x tùy chọn tắt Daily Loss Limit (No-DLL): chọn đúng cấu trúc gói quyết định hơn nửa xác suất vượt qua thử thách."
          icon={CalculatorIcon}
        >
          <ArticleParagraph>
            Trong bộ luật <strong>v1.0.6</strong> (hiệu lực 25/11/2026), Propr chính thức hóa <strong>5 gói chủ lực</strong>: 4 gói tiêu chuẩn (<code>Classic 1-Step</code>, <code>Turbo 1-Step</code>, <code>Pro 1-Step</code>, <code>Classic 2-Step</code>) với 6 mệnh giá $5.000–$200.000, cùng gói <strong>1-Step Max</strong> ($5.000–$50.000) chuyên đòn bẩy 40x cho chỉ số. Đặc biệt, ngày <strong>11/12/2026</strong>, Propr nâng cấp 1-Step Max với hai thay đổi lớn: <strong>mở toàn bộ 160+ thị trường</strong> và cho phép <strong>tắt Daily Loss Limit (No-DLL)</strong> ngay lúc thanh toán. Trên thực tế, <strong>91,6 % lượng vốn đang thi</strong> ($90,86M / $99,22M) tập trung ở các gói 1-Step vì trader muốn tránh Trailing Drawdown của gói 2-Step.
          </ArticleParagraph>

          {/* Interactive Challenge Simulator */}
          <ArticleCard variant="emerald" className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-subtle pb-4">
              <div>
                <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-muted-foreground">
                  Công cụ mô phỏng thông số · Rulebook v1.0.6 + Max No-DLL
                </div>
                <h4 className="font-serif text-lg font-semibold text-foreground mt-1">
                  So sánh mức sàn Equity, Mục tiêu &amp; Độ khó toán học
                </h4>
              </div>
              <Badge variant="success" size="sm" className="font-mono">
                {plan.badge}
              </Badge>
            </div>

            <div className="space-y-3">
              <div className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
                1. Chọn loại thử thách
              </div>
              <div className="flex flex-wrap gap-2">
                {(Object.keys(CHALLENGE_PLANS) as ChallengePlanId[]).map((id) => {
                  const item = CHALLENGE_PLANS[id];
                  return (
                    <Button
                      key={id}
                      size="xs"
                      variant={selectedPlan === id ? "default" : "outline"}
                      onClick={() => setSelectedPlan(id)}
                    >
                      {item.name}
                    </Button>
                  );
                })}
              </div>

              <div className="text-xs font-mono uppercase tracking-wider text-muted-foreground pt-1">
                2. Chọn quy mô tài khoản
              </div>
              <div className="flex flex-wrap gap-2">
                {plan.sizes.map((size) => (
                  <Button
                    key={size}
                    size="xs"
                    variant={effectiveSize === size ? "default" : "outline"}
                    onClick={() => setSelectedSize(size)}
                  >
                    <span className="font-mono">{formatUsd(size)}</span>
                  </Button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 pt-1">
              <div className="rounded-lg border border-border bg-background/60 p-2.5 sm:p-3">
                <div className="text-[11px] font-mono text-muted-foreground">Phí 1 lần</div>
                <div className="font-mono text-base sm:text-lg font-bold text-foreground mt-1 tabular-nums">
                  {formatUsd(fee)}
                </div>
              </div>
              <div className="rounded-lg border border-border bg-background/60 p-2.5 sm:p-3">
                <div className="text-[11px] font-mono text-muted-foreground">Mục tiêu</div>
                <div className="font-mono text-base sm:text-lg font-bold text-bull mt-1 tabular-nums">
                  {plan.step1Pct ? `${plan.step1Pct}% → ${plan.targetPct}%` : `+${formatUsd(targetUsd)} (${plan.targetPct}%)`}
                </div>
              </div>
              <div className="rounded-lg border border-border bg-background/60 p-2.5 sm:p-3">
                <div className="text-[11px] font-mono text-muted-foreground">Max Daily Loss</div>
                <div className="font-mono text-base sm:text-lg font-bold text-warn mt-1 tabular-nums">
                  {plan.dailyPct === 0 ? "Không giới hạn" : `−${formatUsd(dailyLossUsd)} (${plan.dailyPct}%)`}
                </div>
              </div>
              <div className="rounded-lg border border-border bg-background/60 p-2.5 sm:p-3">
                <div className="text-[11px] font-mono text-muted-foreground">Max Drawdown</div>
                <div className="font-mono text-base sm:text-lg font-bold text-bear mt-1 tabular-nums">
                  −{formatUsd(maxDdUsd)} ({plan.drawdownPct}%)
                </div>
              </div>
              <div className="rounded-lg border border-border bg-background/60 p-2.5 sm:p-3">
                <div className="text-[11px] font-mono text-muted-foreground">Sàn Equity đầu</div>
                <div className="font-mono text-base sm:text-lg font-bold text-foreground mt-1 tabular-nums">
                  {formatUsd(initialFloorUsd)}
                </div>
              </div>
              <div className="rounded-lg border border-border bg-background/60 p-2.5 sm:p-3">
                <div className="text-[11px] font-mono text-muted-foreground">Kiểu Drawdown</div>
                <div className="font-mono text-xs sm:text-sm font-bold text-foreground mt-1.5 uppercase">
                  {plan.drawdownMode === "static" ? "Static (Cố định)" : "Trailing (HWM)"}
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-border bg-muted/25 p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs sm:text-sm">
              <div>
                <span className="font-mono text-muted-foreground">Hệ số Target / MaxDD: </span>
                <strong className="text-foreground">{plan.mathRatio}</strong>
                <span className="text-muted-foreground"> · {plan.marketsNote}</span>
              </div>
              <div className="font-mono text-xs shrink-0">
                Pass rate thực tế: <strong className="text-primary">{plan.passRate}</strong>
              </div>
            </div>
          </ArticleCard>

          <ArticleSubheading
            badge="3.1"
            title="Bảng phí chính thức 4 gói tiêu chuẩn & thông số gói 1-Step Max"
          />

          <ArticleCard className="p-0 overflow-hidden">
            <Table density="compact" striped framed>
              <Table.Header>
                <Table.Row>
                  <Table.Head>Quy mô vốn</Table.Head>
                  <Table.Head>Classic 1-Step (10% / 3% / 6% static)</Table.Head>
                  <Table.Head>Turbo 1-Step (9% / 3% / 3% static)</Table.Head>
                  <Table.Head>Pro 1-Step (12% / 3% / 5% static)</Table.Head>
                  <Table.Head>Classic 2-Step (5%→10% / 5% / 8% trail)</Table.Head>
                </Table.Row>
              </Table.Header>
              <Table.Body>
                {STANDARD_FEE_ROWS.map((row) => (
                  <Table.Row key={row.size}>
                    <Table.Cell className="font-mono font-semibold text-foreground">{row.size}</Table.Cell>
                    <Table.Cell className="font-mono text-sm">{row.classic1}</Table.Cell>
                    <Table.Cell className="font-mono text-sm">{row.turbo1}</Table.Cell>
                    <Table.Cell className="font-mono text-sm">{row.pro1}</Table.Cell>
                    <Table.Cell className="font-mono text-sm">{row.classic2}</Table.Cell>
                  </Table.Row>
                ))}
              </Table.Body>
            </Table>
          </ArticleCard>

          <ArticleParagraph>
            Riêng gói <strong>1-Step Max</strong> nhắm trực tiếp tới các trader CME NQ/ES chuyển sang: giữ <strong>S&amp;P 500 &amp; Nasdaq 40x</strong>, <strong>Gold 20x</strong>, <strong>Oil 10x</strong> (24/7 cả cuối tuần, phí siêu thấp <strong>0,001 %/fill</strong> = $10 cho vị thế $1M, tổng exposure tối đa 40x), đồng thời từ <strong>11/12/2026</strong> mở thêm toàn bộ <strong>160+ cặp thị trường</strong> trên Propr theo đòn bẩy và phí chuẩn. Mục tiêu <strong>10 %</strong>, sàn <strong>5 % static</strong>, đi kèm 2 tùy chọn giá lúc thanh toán: bản tiêu chuẩn có Daily Loss 3 % (<strong>$49 / $95 / $249 / $495</strong> cho $5K–$50K, ưu đãi mã <code>MAX4</code> giảm 25 % khi mua 4 gói) hoặc bản <strong>No-DLL tắt hoàn toàn giới hạn lỗ ngày</strong> (<strong>$91 / $177 / $438 / $872</strong>, chỉ còn duy nhất sàn 5 % static, không thể đổi sau khi mua).
          </ArticleParagraph>

          <ArticleCallout
            variant="info"
            title="Sản phẩm thử nghiệm mới tháng 12: BTC 100x (Giới hạn 100 suất)"
            icon={ZapIcon}
          >
            Song song với 5 gói chính, Propr mở drop giới hạn <strong>100 tài khoản BTC 100x</strong> (mỗi người tối đa 1 suất): 4 mệnh giá <strong>Starter $5K ($35)</strong>, <strong>Core $10K ($65)</strong>, <strong>Pro $25K ($159)</strong>, <strong>Elite $50K ($319)</strong>. Cơ chế khác biệt hoàn toàn với 5 gói chính: đòn bẩy tối đa <strong>100x</strong> trên BTC-PERP (ký quỹ 1 %), mục tiêu <strong>18 %</strong>, Daily Loss <strong>6 %</strong> và Static Drawdown <strong>6 %</strong>, phí cố định 0,03 %/lệnh (hệ thống tự từ chối lệnh nếu phí khứ hồi vượt phần room còn lại để tránh bị phí làm cháy), buộc đóng vị thế <strong>±5 phút</strong> quanh các tin vĩ mô Mỹ (CPI, PPI, NFP, PCE, GDP, FOMC), và chia thưởng bậc thang nghịch đảo từ <strong>90 %</strong> (2 % rút đầu tiên) giảm dần xuống <strong>10 %</strong>, trần thưởng tối đa <strong>25 % quy mô tài khoản</strong> ($1.250–$12.500). Lưu ý mọi phí challenge đều <strong>không hoàn lại</strong> sau khi kích hoạt.
          </ArticleCallout>
        </ArticleSection>

        {/* ============================================================ */}
        {/* SECTION 4: HAI GIỚI HẠN EQUITY & DRAWDOWN                    */}
        {/* ============================================================ */}
        <ArticleSection
          id="hai-gioi-han-equity"
          title="Hai giới hạn sống còn: Max Daily Loss (v1.0.5) & Static vs. Trailing Drawdown"
          subtitle="90 % trader mới cháy tài khoản không phải vì thiếu chiến lược, mà vì hiểu sai chữ Equity và quên đồng hồ 00:00 UTC."
          icon={ShieldAlertIcon}
        >
          <ArticleParagraph>
            Mọi tài khoản Propr — cả vòng thi lẫn vòng Funded — bị giám sát liên tục bởi hai ngưỡng: <strong>Maximum Daily Loss</strong> và <strong>Maximum Drawdown</strong>. Cả hai đều được tính trên <strong>Equity</strong> (<code>Equity = Balance + Unrealized P&amp;L</code>), nghĩa là <strong>tính cả lãi/lỗ thả nổi của các lệnh đang mở</strong>. Chỉ cần Equity chạm đúng hoặc tụt dưới 1 trong 2 sàn trong một tích tắc, hệ thống lập tức kích hoạt <strong>Breach</strong>: đóng toàn bộ vị thế và chấm dứt tài khoản vĩnh viễn. Không có khái niệm “soft breach”, không có reset mất phí và không có khiếu nại.
          </ArticleParagraph>

          <ArticleImage
            src="/images/blog/propr-hyperliquid-prop-firm-luat-va-so-lieu/co-che-drawdown-va-equity.jpg"
            alt="Minh họa cơ chế Static Drawdown cố định bên trái và Trailing Drawdown theo High Water Mark bị chặn trần ở vốn gốc bên phải"
            caption="So sánh hai kiến trúc bảo vệ vốn: Static Drawdown giữ nguyên sàn cố định từ ngày đầu (trái), còn Trailing Drawdown của gói 2-Step bám theo đỉnh Equity cao nhất và dừng lại tại mức vốn gốc (phải)."
          />

          <ArticleSubheading
            badge="4.1"
            title="Max Daily Loss (Cập nhật v1.0.5 ngày 27/07/2026): Co giãn theo Start-of-Day Balance"
          />

          <ArticleParagraph>
            Sau hai lần điều chỉnh vào tháng 4 và tháng 7/2026, phiên bản hiện hành <strong>v1.0.5</strong> quy định giới hạn lỗ ngày được tính lại vào <strong>00:00 UTC mỗi ngày</strong> (tức <strong>07:00 sáng giờ Việt Nam</strong>) dựa trên <strong>Start-of-Day Balance</strong> (số dư đã chốt):
          </ArticleParagraph>

          <ArticleCallout
            variant="danger"
            title="Công thức lỗ ngày v1.0.5 — Co lại khi lỗ, nở ra khi chốt lời"
            icon={ClockIcon}
          >
            <div className="space-y-2">
              <div>
                <code>Daily Loss Limit = (3 % hoặc 5 %) × Start-of-Day Balance</code>
              </div>
              <div>
                <code>Equity Floor hôm nay = Start-of-Day Balance − Daily Loss Limit</code>
              </div>
              <p className="pt-1">
                <strong>Ví dụ từ Rulebook Mục 06 ($100.000 · gói 2-Step 5 %):</strong> Mở ngày ở Balance $100.000 → hạn mức lỗ ngày là <strong>$5.000</strong> (sàn $95.000). Nếu bạn chốt lỗ kéo Balance về $90.000, ngày hôm sau lúc 07:00 sáng VN hạn mức co lại còn <code>5 % × $90.000 = $4.500</code> (sàn $85.500). Ngược lại, nếu bạn chốt lời nâng Balance lên $105.000, hạn mức nở lên <code>$5.250</code>. Cảnh giác đặc biệt: nếu bạn giữ lệnh đang lãi nổi +$5.000 qua mốc 00:00 UTC mà chưa chốt, Start-of-Day Balance vẫn chỉ là $100.000; nhưng nếu bạn vừa chốt lời trước 00:00 UTC, hạn mức ngày mới lập tức tăng theo!
              </p>
            </div>
          </ArticleCallout>

          <ArticleSubheading
            badge="4.2"
            title="1-Step Static Drawdown vs. 2-Step Trailing High Water Mark (HWM)"
          />

          <ArticleParagraph>
            Trên toàn bộ 4 biến thể <strong>1-Step</strong> (Classic 6 %, Pro 5 %, Max 5 %, Turbo 3 %), sàn Maximum Drawdown là <strong>Static (tĩnh tuyệt đối)</strong>: khóa chết ngay từ giây đầu tiên và không bao giờ nhúc nhích dù bạn lời thêm bao nhiêu. Một tài khoản Classic 1-Step $50.000 có sàn $47.000; khi bạn đánh lên $60.000, sàn vẫn là $47.000 — tương đương bạn đang có tới <strong>$13.000 đệm chịu lỗ</strong> (vẫn phải tuân thủ Daily Loss 3 % mỗi ngày).
          </ArticleParagraph>

          <ArticleParagraph>
            Ngược lại, gói <strong>Classic 2-Step</strong> áp dụng <strong>Trailing Drawdown 8 % theo High Water Mark (HWM)</strong>: <code>Max DD Floor = HWM − (8 % × Starting Balance)</code>. HWM liên tục dâng lên theo đỉnh Equity cao nhất (kể cả lãi thả nổi chưa chốt!), nhưng dừng lại vĩnh viễn khi chạm mức vốn gốc ban đầu. Bấm qua 4 bước mô phỏng dưới đây để thấy bẫy tâm lý khi đánh gói 2-Step:
          </ArticleParagraph>

          <ArticleCard className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-subtle pb-3">
              <div className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
                Mô phỏng Trailing HWM · Tài khoản 2-Step $100.000 (8 % = $8.000)
              </div>
              <div className="flex flex-wrap gap-1.5">
                {TRAILING_HWM_STEPS.map((item, idx) => (
                  <Button
                    key={item.step}
                    size="xs"
                    variant={hwmStep === idx ? "default" : "outline"}
                    onClick={() => setHwmStep(idx)}
                  >
                    {idx + 1}
                  </Button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-2">
              {TRAILING_HWM_STEPS.map((item, idx) => (
                <button
                  key={item.step}
                  type="button"
                  onClick={() => setHwmStep(idx)}
                  className={cn(
                    "text-left rounded-lg border p-3 transition-colors cursor-pointer",
                    idx === hwmStep
                      ? "border-primary/50 bg-primary/8 text-foreground"
                      : "border-border-subtle bg-muted/20 text-muted-foreground hover:border-border",
                  )}
                >
                  <div className="font-mono text-xs font-semibold">{item.step}</div>
                  <div className="text-xs font-mono mt-1">Sàn: {item.floor}</div>
                </button>
              ))}
            </div>

            <div className="rounded-xl border border-border bg-muted/25 p-4 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-serif text-base font-semibold text-foreground">{currentHwm.step}</span>
                <div className="flex flex-wrap gap-2">
                  <Badge variant="info" size="sm" className="font-mono">
                    HWM: {currentHwm.hwm}
                  </Badge>
                  <Badge variant="destructive" size="sm" className="font-mono">
                    Sàn Breach: {currentHwm.floor}
                  </Badge>
                </div>
              </div>
              <p className="text-sm leading-relaxed text-foreground/90">{currentHwm.detail}</p>
            </div>
          </ArticleCard>

          <ArticleParagraph>
            Một chi tiết kỹ thuật có lợi cho trader ở Mục 09: <strong>Performance Target cũng tính theo Equity</strong>. Nếu lệnh đang mở của bạn có lãi thả nổi chạm đúng mục tiêu (ví dụ $55.000 trên gói Classic 1-Step $50.000), hệ thống tự động ghi nhận vượt qua vòng thi ngay lập tức mà không bắt buộc bạn phải chờ nến đóng hay mất thêm ngày giao dịch.
          </ArticleParagraph>
        </ArticleSection>

        {/* ============================================================ */}
        {/* SECTION 5: TỶ LỆ ĐẬU & TUỔI THỌ TÀI KHOẢN                   */}
        {/* ============================================================ */}
        <ArticleSection
          id="ty-le-dau-va-tuoi-tho"
          title="Nghịch lý 1,32 ngày: Phân tích Pass Rate 14,52% và lý do 63% cháy sớm"
          subtitle="Dù không giới hạn thời gian và không có luật consistency, gần hai phần ba tài khoản vẫn kết thúc cuộc chơi trong vòng 72 giờ đầu tiên."
          icon={ActivityIcon}
        >
          <ArticleParagraph>
            Nhìn vào dữ liệu thực tế từ API thống kê của Propr (<code>v1/stats/challenges/pass-rates</code> và <code>v1/stats/accounts/lifespan</code>), tỷ lệ đậu trung bình trên <strong>51.281 lượt thi trả phí</strong> đạt <strong>14,52 %</strong> (7.446 lượt đậu). Con số này cao hơn mặt bằng một số quỹ CFD cổ điển vốn dao động 5–10 %, đồng thời gói 1-Step Max sau gần 3 tuần vận hành đã ghi nhận tỷ lệ đậu nhảy lên <strong>13,05 %</strong> (153/1.172) khi thu hút nhóm trader chỉ số chuyên biệt:
          </ArticleParagraph>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <ArticleCard className="space-y-4">
              <div className="space-y-1">
                <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-muted-foreground">
                  Pass Rate theo gói · Dữ liệu 15/12/2026
                </div>
                <h4 className="font-serif text-lg font-semibold text-foreground">
                  Tỷ lệ vượt qua thử thách (%)
                </h4>
              </div>
              <div className="space-y-3.5 pt-1">
                {PASS_RATE_BARS.map((item) => (
                  <Progress
                    key={item.label}
                    value={(item.rate / 16) * 100}
                    color={item.rate >= 14 ? "success" : item.rate >= 10 ? "info" : "warning"}
                    size="md"
                    label={
                      <span className="flex flex-wrap items-baseline gap-x-2">
                        <span className="font-medium text-foreground text-xs sm:text-sm">{item.label}</span>
                        <span className="text-[11px] font-mono text-muted-foreground">({item.passed})</span>
                      </span>
                    }
                    valueLabel={`${item.rate.toFixed(2).replace(".", ",")} %`}
                  />
                ))}
              </div>
            </ArticleCard>

            <ArticleCard className="space-y-4">
              <div className="space-y-1">
                <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-muted-foreground">
                  Account Lifespan · Trung vị 1,32 ngày · TB 8,82 ngày
                </div>
                <h4 className="font-serif text-lg font-semibold text-foreground">
                  Phân bố tuổi thọ tài khoản trước khi kết thúc
                </h4>
              </div>
              <div className="space-y-3.5 pt-1">
                {LIFESPAN_BUCKETS.map((item) => (
                  <Progress
                    key={item.bucket}
                    value={item.pct}
                    color={item.pct >= 50 ? "destructive" : "primary"}
                    size="md"
                    label={
                      <span className="flex flex-wrap items-baseline gap-x-2">
                        <span className="font-mono font-semibold text-foreground text-xs sm:text-sm">{item.bucket}</span>
                        <span className="text-[11px] text-muted-foreground">{item.count}</span>
                      </span>
                    }
                    valueLabel={`${item.pct} %`}
                  />
                ))}
              </div>
            </ArticleCard>
          </div>

          <ArticleImage
            src="/images/blog/propr-hyperliquid-prop-firm-luat-va-so-lieu/vong-doi-tai-khoan-va-ky-luat.jpg"
            alt="Minh họa hành lang lọc sinh tồn của tài khoản prop firm: phần lớn vệt sáng tắt sớm ở 3 cổng đầu, chỉ dải ánh sáng xanh kỷ luật đi xuyên tới cuối đường"
            caption="63 % tài khoản kết thúc trong 1–3 ngày đầu (tuổi thọ trung vị toàn hệ thống là 1,32 ngày; riêng gói Turbo $25K chỉ là 0,52 ngày). Sự tự do không thời hạn bị vô hiệu hóa bởi thói quen all-in ngay ngày đầu."
          />

          <ArticleParagraph>
            Tại sao một quỹ cho phép thi vô thời hạn lại có tuổi thọ tài khoản trung vị chỉ <strong>1,32 ngày</strong> (và riêng gói Turbo $25K có trung vị vỏn vẹn <strong>0,52 ngày</strong> — tức hơn 12 tiếng đồng hồ, với 77 % xong trong 1–3 ngày)? Lý do nằm ở hai yếu tố tâm lý cấu trúc: thứ nhất, việc không có Consistency Rule khiến nhiều trader mua gói Turbo giá rẻ ($25–$125) rồi đánh đòn bẩy tối đa ngay lệnh đầu để “được ăn cả ngã về không”; thứ hai, trên Turbo 1-Step, ngưỡng Max Drawdown (3 %) bằng đúng 100 % ngưỡng Daily Loss (3 %), nghĩa là chỉ cần một cú trượt 3 % là bay sạch không có ngày hôm sau để gỡ.
          </ArticleParagraph>
        </ArticleSection>

        {/* ============================================================ */}
        {/* SECTION 6: PAYOUT, KYC & BẪY FULL PROFIT SWEEP               */}
        {/* ============================================================ */}
        <ArticleSection
          id="payout-va-bay-sweep"
          title="Cơ chế rút tiền USDC 80%, tốc độ 9h 56m & “bẫy” Full Profit Sweep"
          subtitle="Rút tiền theo yêu cầu bất kỳ lúc nào từ $20 và nhận USDC trong ngày — nhưng có một quy tắc quét sạch lợi nhuận thay đổi hoàn toàn cách quản trị vốn Funded."
          icon={CoinsIcon}
        >
          <ArticleParagraph>
            Khi đã lên tài khoản <strong>Funded</strong>, mục tiêu lợi nhuận biến mất hoàn toàn. Mọi gói chính và mọi mức vốn đều hưởng chung một tỷ lệ chia thưởng: <strong>80 % thuộc về trader</strong>, 20 % thuộc về Propr (ngoại trừ gói thử nghiệm <code>BTC 100x</code> chia bậc thang 90%→10%). Yêu cầu rút tiền mở <strong>on-demand</strong> (bất kỳ lúc nào, không cần đợi đủ 14 ngày hay 5 ngày giao dịch như nhiều quỹ khác), hạn mức tối thiểu chỉ <strong>$20</strong>, không giới hạn số lần rút, không tính phí rút và cam kết xử lý trong vòng 24 giờ bằng <strong>USDC onchain</strong>. Số liệu thực nghiệm 7 ngày gần nhất (tính tới 15/12/2026) trên 347 lệnh rút cho thấy thời gian trung vị từ lúc bấm nút đến khi tiền về ví là <strong>9 giờ 56 phút</strong> (trung bình 10,33 giờ — chậm hơn mức 2h 58m hồi đầu tháng 12 nhưng vẫn giữ vững cam kết dưới 24 giờ).
          </ArticleParagraph>

          <ArticleCallout
            variant="warning"
            title="“Bẫy” kỹ thuật: Full Profit Sweep — Không cho phép rút một phần"
            icon={ShieldAlertIcon}
          >
            <p>
              Công thức thanh toán tại Mục 11 là: <code>Payout = (Current Balance − Starting Balance) × 0,80</code>. Propr áp dụng cơ chế <strong>Full Profit Sweep</strong>: mỗi lần rút sẽ <strong>quét toàn bộ 100 % phần lãi hiện có</strong> (không hỗ trợ chỉ rút một nửa và giữ nửa còn lại làm đệm). Trước khi gửi yêu cầu, bạn phải <strong>đóng toàn bộ vị thế và hủy hết lệnh chờ</strong>.
            </p>
            <p className="mt-2">
              <strong>Ví dụ thực tế (tài khoản Funded Classic 1-Step $50.000):</strong> Bạn giao dịch lãi lên $56.000 (+$6.000 Gross) rồi bấm rút. Bạn nhận <strong>$4.800 USDC</strong> (80 %), Propr nhận $1.200 (20 %). Ngay lập tức, <strong>Balance reset về $50.000</strong> và <strong>Drawdown Limit quay về $47.000</strong>. Hệ quả sống còn: trước khi bấm rút, bạn có tới $9.000 đệm chịu lỗ ($56K → $47K); sau khi bấm rút, lớp đệm này bị xóa sạch, tài khoản chỉ còn lại đúng 6 % ($3.000) khoảng thở như ngày mới nhận quỹ!
            </p>
          </ArticleCallout>

          <ArticleSubheading
            badge="6.1"
            title="Quy trình KYC, Quốc gia hạn chế & Trần tổng vốn $300.000"
          />

          <ArticleParagraph>
            Theo Mục 16 và Mục 17 của Rulebook:
          </ArticleParagraph>
          <ul className="list-disc ps-6 space-y-2 text-[0.96em] leading-relaxed text-[var(--md-ink)]">
            <li>
              <strong>KYC không cần lúc mua/thi:</strong> Bạn có thể đăng ký và giao dịch Challenge ngay. KYC chỉ bắt buộc sau khi đậu vòng thi để mở khóa tài khoản Funded và nhận tiền (chỉ cần CCCD/Hộ chiếu + ảnh selfie xác thực gương mặt, <strong>không yêu cầu hóa đơn địa chỉ</strong> trừ một số trường hợp rà soát riêng, duyệt trong vài phút; đã có 3.730 hồ sơ KYC được duyệt).
            </li>
            <li>
              <strong>Thị trường Việt Nam &amp; Quốc gia bị cấm:</strong> Propr phục vụ hơn 160 quốc gia (bao gồm <strong>Việt Nam, Mỹ và Anh</strong>). Danh sách cấm hoàn toàn (kể cả dùng VPN) gồm 31 quốc gia/vùng lãnh thổ thuộc diện trừng phạt hoặc rủi ro cao như Nga, Belarus, Iran, Triều Tiên, Cuba, Venezuela, Myanmar, Pakistan, Nigeria, Crimea/Donetsk/Luhansk...
            </li>
            <li>
              <strong>Giới hạn gộp tài khoản:</strong> Mỗi cá nhân được cầm tối đa <strong>$200.000 tổng vốn Challenge</strong> và tối đa <strong>$300.000 tổng vốn Funded</strong> cùng lúc (ví dụ: 1 tài khoản Funded $200K + 1 tài khoản $100K, hoặc nhiều tài khoản nhỏ gộp lại).
            </li>
          </ul>
        </ArticleSection>

        {/* ============================================================ */}
        {/* SECTION 7: ĐÒN BẨY, THỊ TRƯỜNG & PHÍ GIAO DỊCH                */}
        {/* ============================================================ */}
        <ArticleSection
          id="don-bay-va-thi-truong"
          title="Đòn bẩy 11 nhóm tài sản, 160+ thị trường 24/7, 1-Step Max 40x & BTC 100x"
          subtitle="Dòng tiền $39,98 tỷ USD volume trên Propr chảy vào đâu, chi phí ẩn có tồn tại không và hạ tầng API dành cho bot giao dịch hoạt động ra sao?"
          icon={ZapIcon}
        >
          <ArticleParagraph>
            Propr niêm yết toàn bộ các hợp đồng perpetual trên Hyperliquid có Open Interest trên $1 triệu USD (hiện đã mở rộng lên <strong>160+ thị trường</strong> đang hoạt động gồm crypto, cổ phiếu Mỹ, chỉ số chứng khoán, hàng hóa và ngoại hối, giao dịch liên tục 24/7). Bảng đòn bẩy tối đa theo Mục 12 được phân tầng rõ theo thanh khoản của từng lớp tài sản:
          </ArticleParagraph>

          <ArticleCard className="p-0 overflow-hidden">
            <Table density="compact" striped framed>
              <Table.Header>
                <Table.Row>
                  <Table.Head>Nhóm tài sản</Table.Head>
                  <Table.Head>4 Gói tiêu chuẩn</Table.Head>
                  <Table.Head>Gói 1-Step Max</Table.Head>
                  <Table.Head>Ghi chú</Table.Head>
                </Table.Row>
              </Table.Header>
              <Table.Body>
                {LEVERAGE_TABLE.map((row) => (
                  <Table.Row key={row.asset}>
                    <Table.Cell className="font-semibold text-foreground">{row.asset}</Table.Cell>
                    <Table.Cell className="font-mono font-semibold text-primary">{row.standard}</Table.Cell>
                    <Table.Cell className="font-mono text-sm">{row.maxPlan}</Table.Cell>
                    <Table.Cell className="text-sm text-muted-foreground">{row.note}</Table.Cell>
                  </Table.Row>
                ))}
              </Table.Body>
            </Table>
          </ArticleCard>

          <ArticleCard className="space-y-4">
            <div className="space-y-1">
              <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-muted-foreground">
                Phân bổ khối lượng giao dịch thực tế · Tổng $39,98 tỷ USD (775.460 lệnh)
              </div>
              <h4 className="font-serif text-lg font-semibold text-foreground">
                Top 8 tài sản chiếm hơn 83 % thanh khoản trên Propr
              </h4>
            </div>
            <div className="space-y-3 pt-1">
              {TOP_TRADED_ASSETS.map((item) => (
                <Progress
                  key={item.asset}
                  value={(item.pct / 40) * 100}
                  color={item.pct >= 15 ? "primary" : item.pct >= 8 ? "info" : "success"}
                  size="md"
                  label={
                    <span className="flex flex-wrap items-baseline gap-x-2">
                      <span className="font-mono font-semibold text-foreground">{item.asset}</span>
                      <span className="text-xs text-muted-foreground">
                        {item.volume} · {item.trades}
                      </span>
                    </span>
                  }
                  valueLabel={`${item.pct.toFixed(2).replace(".", ",")} %`}
                />
              ))}
            </div>
          </ArticleCard>

          <ArticleParagraph>
            Biến động đáng chú ý nhất giữa tháng 12/2026: nhờ lực đẩy từ gói 1-Step Max 40x, <strong>XYZ100 (Nasdaq-100)</strong> đã bứt phá lên <strong>$5,83 tỷ USD (14,59 %)</strong>, chính thức <strong>vượt qua Ethereum ($5,15 tỷ)</strong> để trở thành tài sản có khối lượng giao dịch lớn thứ hai toàn sàn, trong khi <strong>GOLD ($4,00 tỷ)</strong> giữ vững #4 và <strong>SP500 ($0,94 tỷ)</strong> lọt Top 8. Về phí giao dịch (Mục 20), các gói chuẩn áp dụng phí maker/taker gốc từ Hyperliquid (<strong>không cộng markup</strong>), gói 1-Step Max tính 0,001 %/fill trên chỉ số/vàng/dầu, gói BTC 100x tính 0,03 %/fill, và <strong>không có bất kỳ phí ẩn nào</strong> (không phí duy trì tháng, không phí dữ liệu, không phí rút). Hệ sinh thái <strong>API-first</strong> (REST API, WebSocket và SDK Python/JS, kèm quỹ <strong>$1M Builders Grant</strong>) đã thu hút <strong>hơn 2.000 người dùng API</strong> và hơn 300 bot/AI agent hoạt động.
          </ArticleParagraph>
        </ArticleSection>

        {/* ============================================================ */}
        {/* SECTION 8: ĐƯỢC PHÉP VS. BỊ CẤM (ANTI-FARMING)               */}
        {/* ============================================================ */}
        <ArticleSection
          id="duoc-phep-va-bi-cam"
          title="Ranh giới đỏ: 12 tự do giao dịch vs. 12 hành vi Anti-Farming bị khóa vĩnh viễn"
          subtitle="Propr cho phép gần như mọi chiến lược giao dịch — nhưng siết cực chặt ở lớp chống gian lận hệ thống và trùng lặp thiết bị/IP."
          icon={ScaleIcon}
        >
          <ArticleQuote
            quote={quotePhilosophy}
            context="Propr Official Rulebook · Section 14 (What Is NOT Restricted)"
            onCopy={handleCopyPhilosophy}
            copied={copiedQuote}
          />

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <ArticleCard variant="emerald" className="space-y-3">
              <div className="flex items-center gap-2">
                <CheckCircle2Icon className="size-4 text-bull shrink-0" />
                <h4 className="font-serif text-base sm:text-lg font-semibold text-foreground">
                  Những gì KHÔNG bị hạn chế (Mục 14)
                </h4>
              </div>
              <div className="space-y-2.5 text-sm">
                {ALLOWED_FREEDOMS.map((item) => (
                  <div key={item.rule} className="border-b border-border-subtle/60 pb-2 last:border-b-0 last:pb-0">
                    <div className="font-semibold text-foreground">{item.rule}</div>
                    <div className="text-muted-foreground text-xs sm:text-[13px] mt-0.5">{item.status}</div>
                  </div>
                ))}
              </div>
            </ArticleCard>

            <ArticleCard variant="red" className="space-y-3">
              <div className="flex items-center gap-2">
                <ShieldAlertIcon className="size-4 text-bear shrink-0" />
                <h4 className="font-serif text-base sm:text-lg font-semibold text-foreground">
                  12 Hành vi BỊ CẤM TUYỆT ĐỐI (Mục 15)
                </h4>
              </div>
              <ul className="space-y-2 text-xs sm:text-[13px] leading-relaxed text-foreground/90">
                {PROHIBITED_CONDUCT.map((line) => (
                  <li key={line} className="border-b border-border-subtle/60 pb-2 last:border-b-0 last:pb-0">
                    {line}
                  </li>
                ))}
              </ul>
            </ArticleCard>
          </div>

          <ArticleCallout
            variant="danger"
            title="Hai điểm chết người trader Việt Nam cực dễ vô tình vi phạm"
            icon={ShieldCheckIcon}
          >
            <ol className="list-decimal ps-5 space-y-1.5">
              <li>
                <strong>Dùng chung Wi-Fi / Thiết bị (Mục 15.11):</strong> Luật cấm chia sẻ tài khoản hoặc giao dịch nhiều tài khoản từ <em>cùng một hộ gia đình, thiết bị hoặc địa chỉ IP</em>. Nếu hai anh em hoặc hai bạn cùng phòng trọ cùng trade hai tài khoản Propr trên một mạng Wi-Fi, hệ thống quét IP/device fingerprinting có thể gắn cờ thông đồng và tịch thu tài khoản không hoàn tiền.
              </li>
              <li>
                <strong>Ngoại lệ tin tức trên gói 1-Step Max (FAQ Max) &amp; BTC 100x:</strong> Ở 4 gói chuẩn, đánh tin tức hoàn toàn tự do cả hai vòng. Nhưng với gói <strong>1-Step Max</strong> ở vòng <strong>Funded</strong>, bạn <strong>không được mở hoặc đóng lệnh trong khoảng ±2 phút quanh các tin high-impact</strong>; còn với drop <strong>BTC 100x</strong>, hệ thống tự đóng vị thế và chặn lệnh <strong>±5 phút</strong> quanh các bản tin vĩ mô Mỹ (CPI, PPI, NFP, PCE, GDP, FOMC).
              </li>
            </ol>
          </ArticleCallout>
        </ArticleSection>

        {/* ============================================================ */}
        {/* SECTION 9: MÔ HÌNH A-BOOK / B-BOOK & SO SÁNH 2026            */}
        {/* ============================================================ */}
        <ArticleSection
          id="a-book-b-book-xung-dot"
          title="Mô hình Hybrid A-Book / B-Book (97,7%), 4 xung đột lợi ích & So sánh 2026"
          subtitle="Tại sao 97,7 % khối lượng trên Propr là B-Book? Hiểu rõ cơ chế định tuyến lệnh và 4 xung đột lợi ích mà chính quỹ tự thừa nhận trong Rulebook."
          icon={GitBranchIcon}
        >
          <ArticleParagraph>
            Mục 18 và Mục 19 của Rulebook mô tả minh bạch cơ chế thực thi lai (Hybrid Execution). Khi trader bấm lệnh, Propr toàn quyền quyết định từng lệnh một theo hai luồng:
          </ArticleParagraph>

          <ArticleImage
            src="/images/blog/propr-hyperliquid-prop-firm-luat-va-so-lieu/mo-hinh-abook-bbook-hyperliquid.jpg"
            alt="Sơ đồ lăng kính tách dòng lệnh: một tia xanh mảnh đi thẳng ra khối blockchain Hyperliquid (A-Book) và dòng chảy rộng đi vào buồng mô phỏng nội bộ (B-Book)"
            caption="Cơ chế định tuyến lai trên Propr: tại thời điểm 15/12/2026, 97,70 % khối lượng được ghi sổ nội bộ (B-Book) và 2,30 % được đẩy thẳng lên chuỗi Hyperliquid (A-Book). Kết quả P&L hiển thị cho trader là giống hệt nhau."
          />

          <ArticleParagraph>
            Với <strong>A-Book (2,30 % khối lượng tại ngày 15/12/2026)</strong>, lệnh được định tuyến ra thị trường Hyperliquid thật, kiểm chứng được bằng hash giao dịch và quỹ chịu rủi ro biến động thị trường. Với <strong>B-Book (97,70 %)</strong>, lệnh chỉ ghi nhận trên sổ nội bộ dựa theo bảng giá Hyperliquid; trader nhận P&amp;L giả lập y hệt nhưng quỹ là bên đối ứng trực tiếp. Điểm tiến bộ của Propr là mọi lệnh trên dashboard cá nhân đều gắn nhãn rõ ràng là A-booked hay B-booked, đồng thời công khai tỷ trọng tổng hợp.
          </ArticleParagraph>

          <ArticleParagraph>
            Đáng chú ý hơn cả là đoạn <strong>Conflicts of Interest (Mục 19)</strong>, nơi Propr công khai thừa nhận <strong>4 xung đột lợi ích cấu trúc</strong>: (1) Khi ghi B-Book, lợi nhuận của quỹ tỷ lệ nghịch với lợi nhuận của trader; (2) Quỹ thu phí mỗi lần trader cháy tài khoản và mua lại nên có động cơ tài chính thiết kế bài thi đủ khó; (3) Các khoản ưu đãi/rebate từ bên thứ ba không được chia sẻ cho trader; và (4) Quyết định hedging của quỹ không nhất thiết đồng nhất với lợi ích cá nhân của từng trader.
          </ArticleParagraph>

          <ArticleSubheading
            badge="9.1"
            title="Đặt cạnh các Perps Prop Firm khác năm 2026"
          />

          <ArticleParagraph>
            Theo báo cáo đối chiếu 9 quỹ ngày 26/11/2026 do chính CMO của Propr công bố (có dẫn nguồn từng đối thủ), Propr tự chấm điểm 4,2/5 nhờ gói Max 40x cuối tuần, API cho bot và bảng Transparency. Tuy nhiên, nếu xét khách quan theo nhu cầu thực tế, đối thủ vẫn có những điểm vượt trội rõ rệt: <strong>Breakout</strong> (thuộc sàn Kraken) nắm kỷ lục trả thưởng lớn nhất lịch sử phân khúc (&gt;$80 triệu USD, phí $5K Turbo chỉ $20, Trustpilot 4,7/5); <strong>Hypernova</strong> có tốc độ trả USDC tính bằng giây (giới hạn $10K/ngày trong beta); còn <strong>Vest</strong> cấp đòn bẩy 50x Nasdaq ngày thường và 0 % phí maker.
          </ArticleParagraph>

          <ArticleCard className="p-0 overflow-hidden">
            <Table density="compact" striped framed>
              <Table.Header>
                <Table.Row>
                  <Table.Head>Quỹ Perps Prop</Table.Head>
                  <Table.Head>Điểm (theo Propr)</Table.Head>
                  <Table.Head>Phí gói $100K</Table.Head>
                  <Table.Head>Chia thưởng</Table.Head>
                  <Table.Head>Trần Funded</Table.Head>
                  <Table.Head>API Bot</Table.Head>
                </Table.Row>
              </Table.Header>
              <Table.Body>
                {COMPETITOR_COMPARISON.map((row) => (
                  <Table.Row key={row.firm}>
                    <Table.Cell className="font-semibold text-foreground">{row.firm}</Table.Cell>
                    <Table.Cell className="font-mono text-sm">{row.score}</Table.Cell>
                    <Table.Cell className="font-mono text-xs">{row.fee100k}</Table.Cell>
                    <Table.Cell className="font-mono text-xs">{row.split}</Table.Cell>
                    <Table.Cell className="font-mono text-xs">{row.maxFunded}</Table.Cell>
                    <Table.Cell className="text-xs text-muted-foreground">{row.api}</Table.Cell>
                  </Table.Row>
                ))}
              </Table.Body>
            </Table>
          </ArticleCard>
        </ArticleSection>

        {/* ============================================================ */}
        {/* SECTION 10: CHECKLIST THỰC CHIẾN, CHANGELOG & NGUỒN          */}
        {/* ============================================================ */}
        <ArticleSection
          id="checklist-va-nguon"
          title="Checklist sống sót cho Trader Việt Nam, Changelog v1.0→v1.0.6 & Nguồn"
          subtitle="Ba nguyên tắc vận hành thực chiến để đứng vào nhóm ~14,5 % vượt qua thử thách và tránh mất tài khoản vì lỗi kỹ thuật."
          icon={BookOpenIcon}
        >
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <ArticlePillarCard
              pillarNumber={1}
              title="Ưu tiên Classic 1-Step thay vì Turbo hay 2-Step"
              badgeColor="emerald"
            >
              Với tỷ lệ Target/MaxDD chỉ 1,67x (10 % chia 6 % static), Classic 1-Step có biên an toàn cao gần gấp đôi Turbo (3,00x) và không bị dính HWM Trailing theo lãi thả nổi như Classic 2-Step (tỷ lệ đậu thực tế chỉ 7,36 %).
            </ArticlePillarCard>

            <ArticlePillarCard
              pillarNumber={2}
              title="Canh mốc 07:00 sáng VN & Tách biệt IP/Thiết bị"
              badgeColor="amber"
            >
              Daily Loss (3 % hoặc 5 %) reset lúc 00:00 UTC (07:00 sáng VN) theo Start-of-Day Balance (hoặc chọn 1-Step Max No-DLL để tắt lỗ ngày). Tuyệt đối không đăng nhập nhiều tài khoản của các cá nhân khác nhau trên cùng một Wi-Fi/máy tính, và nhớ cấm mở/đóng lệnh ±2 phút quanh tin mạnh trên Funded 1-Step Max (±5 phút trên BTC 100x).
            </ArticlePillarCard>

            <ArticlePillarCard
              pillarNumber={3}
              title="Tính kỹ thời điểm bấm rút trước luật Full Sweep"
              badgeColor="blue"
            >
              Vì mỗi lần rút sẽ quét 100 % lãi và đưa sàn Drawdown trở lại sát Balance gốc (mất toàn bộ đệm bảo vệ), hãy tách hai chiến lược rõ ràng: hoặc rút đều đặn ngay khi đủ biên độ mục tiêu để thu hồi vốn gốc, hoặc tích đệm +4–6 % rồi giữ vị thế size nhỏ ở lượt sau.
            </ArticlePillarCard>
          </div>

          <ArticleSubheading
            badge="10.1"
            title="Lịch sử sửa luật công khai (Changelog v1.0 → v1.0.6 & Nâng cấp 12/2026)"
          />

          <ArticleParagraph>
            Propr cam kết công bố mọi thay đổi quy tắc kèm ngày hiệu lực tại Mục 24 và không áp dụng hồi tố đối với tài khoản đang mở:
          </ArticleParagraph>

          <ArticleCard className="p-0 overflow-hidden">
            <Table density="compact" striped framed>
              <Table.Header>
                <Table.Row>
                  <Table.Head>Phiên bản</Table.Head>
                  <Table.Head>Ngày hiệu lực</Table.Head>
                  <Table.Head>Nội dung thay đổi</Table.Head>
                </Table.Row>
              </Table.Header>
              <Table.Body>
                {CHANGELOG_ROWS.map((row) => (
                  <Table.Row key={row.ver}>
                    <Table.Cell className="font-mono font-semibold text-primary whitespace-nowrap">{row.ver}</Table.Cell>
                    <Table.Cell className="font-mono text-xs whitespace-nowrap">{row.date}</Table.Cell>
                    <Table.Cell className="text-sm text-muted-foreground">{row.change}</Table.Cell>
                  </Table.Row>
                ))}
              </Table.Body>
            </Table>
          </ArticleCard>

          <ArticleSubheading
            badge="10.2"
            title="Nguồn tư liệu kiểm chứng"
          />

          <ArticleCard className="p-0 overflow-hidden">
            <Table density="compact" striped framed>
              <Table.Header>
                <Table.Row>
                  <Table.Head>Nguồn công bố</Table.Head>
                  <Table.Head>Thời điểm</Table.Head>
                  <Table.Head>Phạm vi đối chiếu</Table.Head>
                </Table.Row>
              </Table.Header>
              <Table.Body>
                {SOURCES.map((item) => (
                  <Table.Row key={item.source}>
                    <Table.Cell className="font-semibold text-foreground whitespace-nowrap">{item.source}</Table.Cell>
                    <Table.Cell className="font-mono text-xs whitespace-nowrap">{item.date}</Table.Cell>
                    <Table.Cell className="text-sm text-muted-foreground">{item.note}</Table.Cell>
                  </Table.Row>
                ))}
              </Table.Body>
            </Table>
          </ArticleCard>
        </ArticleSection>
    </BlogArticleShell>
  );
}
