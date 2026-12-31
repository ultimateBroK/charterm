"use client";

import { useState } from "react";
import {
  ActivityIcon,
  AlertTriangleIcon,
  BarChart3Icon,
  BookOpenIcon,
  CalculatorIcon,
  ClockIcon,
  CoinsIcon,
  GitBranchIcon,
  LayersIcon,
  ScaleIcon,
  ShieldAlertIcon,
  ShieldCheckIcon,
  TrendingUpIcon,
  ZapIcon,
} from "lucide-react";
import {
  ArticleCallout,
  ArticleCard,
  ArticleComparisonSplit,
  ArticleDivider,
  ArticleEpigraph,
  ArticleImage,
  ArticleKeyFacts,
  ArticleList,
  ArticleMetricBars,
  ArticleParagraph,
  ArticlePillarCard,
  ArticleQuote,
  ArticleSection,
  ArticleSubheading,
  BlogArticleShell,
  type ArticleKeyFactItem,
  type BlogSectionItem,
} from "../blog-article-shell";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { Table } from "@/components/panelui/table";
import { cn } from "@/lib/utils";

const SECTIONS: BlogSectionItem[] = [
  {
    id: "tong-quan-propr",
    label: "Propr là gì và giới hạn pháp lý",
    icon: LayersIcon,
    cat: "Tổng quan định chế",
  },
  {
    id: "so-lieu-transparency",
    label: "Số liệu từ Transparency Dashboard",
    icon: BarChart3Icon,
    cat: "Số liệu onchain",
  },
  {
    id: "nam-goi-challenge",
    label: "3 gói Perps mở bán & Predictions",
    icon: CalculatorIcon,
    cat: "Cấu trúc tài khoản",
  },
  {
    id: "hai-gioi-han-equity",
    label: "Daily Loss v1.0.5 và hai kiểu DD",
    icon: ShieldAlertIcon,
    cat: "Quản trị rủi ro",
  },
  {
    id: "ty-le-dau-va-tuoi-tho",
    label: "Pass rate 14,78% và tuổi thọ 1,29 ngày",
    icon: ActivityIcon,
    cat: "Thống kê thực nghiệm",
  },
  {
    id: "payout-va-bay-sweep",
    label: "Payout USDC 80% và Full Profit Sweep",
    icon: CoinsIcon,
    cat: "Thanh toán & KYC",
  },
  {
    id: "don-bay-va-thi-truong",
    label: "Đòn bẩy, 160+ thị trường và phí",
    icon: ZapIcon,
    cat: "Thị trường & Phí",
  },
  {
    id: "duoc-phep-va-bi-cam",
    label: "Tự do giao dịch vs. 12 luật cấm",
    icon: ScaleIcon,
    cat: "Quy tắc tuân thủ",
  },
  {
    id: "a-book-b-book-xung-dot",
    label: "A-Book/B-Book và so sánh đối thủ",
    icon: GitBranchIcon,
    cat: "Cấu trúc thanh khoản",
  },
  {
    id: "checklist-va-nguon",
    label: "Checklist, Changelog và nguồn",
    icon: BookOpenIcon,
    cat: "Thực chiến & Kiểm chứng",
  },
];

const KEY_FACTS: readonly ArticleKeyFactItem[] = [
  {
    value: "$5,42M",
    label: "Chi trả USDC, 9.581 giao dịch (~$867K/30 ngày)",
    tone: "accent",
  },
  {
    value: "12h 51m",
    label: "Trung vị payout 7 ngày (264 lệnh, TB 17,78 giờ)",
  },
  {
    value: "14,78 %",
    label: "Pass rate Perps trả phí (7.997 / 54.114 lượt)",
  },
  {
    value: "1,29 ngày",
    label: "Tuổi thọ trung vị (63 % xong trong 1–3 ngày)",
    tone: "warning",
  },
  {
    value: "97,7 / 2,3 %",
    label: "B-Book vs. A-Book (mốc snapshot 15/12/2026)",
  },
];

const TRANSPARENCY_METRICS = [
  {
    metric: "Doanh thu tích lũy",
    value: "$7.900.192",
    note: "ARR ~$10,98M (giảm từ $16,08M ngày 15/12)",
  },
  {
    metric: "Tổng chi trả thưởng",
    value: "$5.423.377",
    note: "9.581 lệnh USDC (68,6 % doanh thu; $867K/30d)",
  },
  {
    metric: "Payout trung bình / Lớn nhất",
    value: "$445,38 / $30.351",
    note: "7 ngày qua: trung vị 12h 51m, TB 17,78 giờ",
  },
  {
    metric: "Dự trữ công khai onchain",
    value: "$365.085",
    note: "Giảm từ $390,5K (đủ ~12,6 ngày ở nhịp $867K/30d)",
  },
  {
    metric: "Trader Active 30d / Paid",
    value: "4.242 / 7.709",
    note: "Funded AUM: $16,99M (15/12: $19,38M)",
  },
  {
    metric: "Pass rate tổng (2 cách đo)",
    value: "14,78 % / 16,17 %",
    note: "API slug: 7.997/54.114; Overview: 8.008/49.530",
  },
  {
    metric: "A-Book / B-Book & Affiliate*",
    value: "2,3 / 97,7 %",
    note: "*Snapshot 15/12: lãi gộp $1,97M, affiliate $508,6K",
  },
  {
    metric: "Khối lượng tích lũy*",
    value: "$39,98 tỷ USD",
    note: "*Snapshot 15/12: 775.460 lệnh trên 294 mã",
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
    badge: "Hạ phí ~20% (v1.0.14)",
    targetPct: 10,
    dailyPct: 3,
    drawdownPct: 6,
    drawdownMode: "static",
    passRate: "15,30 % (2.549 / 16.656)",
    marketsNote: "160+ thị trường, đòn bẩy chuẩn (10x BTC/Index, 25x FX)",
    sizes: [5000, 10000, 25000, 50000, 100000],
    fees: { 5000: 48, 10000: 88, 25000: 220, 50000: 420, 100000: 800 },
    mathRatio: "1,67x (Target 10 % / DD 6 %)",
  },
  "turbo-1": {
    id: "turbo-1",
    name: "Turbo 1-Step",
    badge: "Hạ phí 20%, từ $20",
    targetPct: 9,
    dailyPct: 3,
    drawdownPct: 3,
    drawdownMode: "static",
    passRate: "15,53 % (4.637 / 29.854)",
    marketsNote: "160+ thị trường, Max DD bằng đúng 1 ngày Daily Loss (3 %)",
    sizes: [5000, 10000, 25000, 50000, 100000],
    fees: { 5000: 20, 10000: 40, 25000: 100, 50000: 196, 100000: 360 },
    mathRatio: "3,00x (Target 9 % / DD 3 %)",
  },
  "pro-1": {
    id: "pro-1",
    name: "Pro 1-Step (Ngừng bán)",
    badge: "Ngừng bán 30/12",
    targetPct: 12,
    dailyPct: 3,
    drawdownPct: 5,
    drawdownMode: "static",
    passRate: "10,35 % (365 / 3.525)",
    marketsNote: "Chỉ còn hiệu lực với tài khoản đã mua trước v1.0.14",
    sizes: [5000, 10000, 25000, 50000, 100000, 200000],
    fees: { 5000: 45, 10000: 85, 25000: 185, 50000: 355, 100000: 699, 200000: 1399 },
    mathRatio: "2,40x (Target 12 % / DD 5 %)",
  },
  "classic-2": {
    id: "classic-2",
    name: "Classic 2-Step (Ngừng bán)",
    badge: "Ngừng bán 30/12",
    targetPct: 10,
    step1Pct: 5,
    dailyPct: 5,
    drawdownPct: 8,
    drawdownMode: "trailing",
    passRate: "7,30 % (166 / 2.274)",
    marketsNote: "Step 2 reset về vốn gốc; payout reset HWM về gốc (v1.0.10)",
    sizes: [5000, 10000, 25000, 50000, 100000, 200000],
    fees: { 5000: 50, 10000: 100, 25000: 250, 50000: 450, 100000: 749, 200000: 1499 },
    mathRatio: "1,88x (Tổng 15 % / Trailing DD 8 %)",
  },
  "max-1": {
    id: "max-1",
    name: "1-Step Max (3% DLL)",
    badge: "Index 40x, 160+ cặp",
    targetPct: 10,
    dailyPct: 3,
    drawdownPct: 5,
    drawdownMode: "static",
    passRate: "15,84 % (247 / 1.559)",
    marketsNote: "S&P 500 & Nasdaq 40x, Gold 20x, Oil 10x (0,001 %/fill) + 160+ cặp chuẩn",
    sizes: [5000, 10000, 25000, 50000],
    fees: { 5000: 49, 10000: 95, 25000: 249, 50000: 495 },
    mathRatio: "2,00x (Target 10 % / DD 5 %)",
  },
  "max-1-ndl": {
    id: "max-1-ndl",
    name: "1-Step Max (No-DLL)",
    badge: "Không lỗ ngày (v1.0.7)",
    targetPct: 10,
    dailyPct: 0,
    drawdownPct: 5,
    drawdownMode: "static",
    passRate: "11,34 % (11 / 97)",
    marketsNote: "Tắt Daily Loss Limit khi mua. Chỉ giữ sàn 5 % static, 160+ cặp",
    sizes: [5000, 10000, 25000, 50000],
    fees: { 5000: 91, 10000: 177, 25000: 438, 50000: 872 },
    mathRatio: "2,00x (Target 10 % / DD 5 %, Không Daily Loss)",
  },
};

const STANDARD_FEE_ROWS = [
  { size: "$5.000", classic1: "$48 (cũ $60)", turbo1: "$20 (cũ $25)", maxDll: "$49", maxNoDll: "$91" },
  { size: "$10.000", classic1: "$88 (cũ $110)", turbo1: "$40 (cũ $50)", maxDll: "$95", maxNoDll: "$177" },
  { size: "$25.000", classic1: "$220 (cũ $275)", turbo1: "$100 (cũ $125)", maxDll: "$249", maxNoDll: "$438" },
  { size: "$50.000", classic1: "$420 (cũ $495)", turbo1: "$196 (cũ $245)", maxDll: "$495", maxNoDll: "$872" },
  { size: "$100.000", classic1: "$800 (cũ $999)", turbo1: "$360 (cũ $450)", maxDll: "Không bán", maxNoDll: "Không bán" },
  { size: "$200.000", classic1: "Ngừng bán", turbo1: "Ngừng bán", maxDll: "Không bán", maxNoDll: "Không bán" },
];

const PREDICTIONS_ROWS = [
  { plan: "Mini (v1.0.11)", size: "$1.000", fee: "$18", target: "$150 (15%)", daily: "$40 (4%)", totalDd: "$70 (7%)", caps: "50 / 100 shares" },
  { plan: "Core (v1.0.10)", size: "$5.000", fee: "$89", target: "$750 (15%)", daily: "$200 (4%)", totalDd: "$350 (7%)", caps: "250 / 500 shares" },
  { plan: "Pro (v1.0.10)", size: "$10.000", fee: "$179", target: "$1.500 (15%)", daily: "$400 (4%)", totalDd: "$700 (7%)", caps: "500 / 1.000 shares" },
  { plan: "Elite (v1.0.10)", size: "$25.000", fee: "$449", target: "$3.750 (15%)", daily: "$1.000 (4%)", totalDd: "$1.750 (7%)", caps: "1.250 / 2.500 shares" },
];

const TRAILING_HWM_STEPS = [
  {
    step: "Bước 1, Khởi tạo",
    hwm: "$100.000",
    equity: "$100.000",
    floor: "$92.000",
    detail:
      "Classic 2-Step $100.000 mới mở có HWM = $100.000. Với đệm tối đa 8 % ($8.000), sàn thanh lý đặt tại $92.000.",
  },
  {
    step: "Bước 2, Lãi nổi $105K",
    hwm: "$105.000",
    equity: "$105.000",
    floor: "$97.000",
    detail:
      "Lệnh chưa chốt đẩy Equity lên $105.000. HWM tính cả lãi thả nổi nên sàn Trailing kéo lên $105.000 − $8.000 = $97.000.",
  },
  {
    step: "Bước 3, Chạm trần $108K → $115K",
    hwm: "$115.000",
    equity: "$103.000",
    floor: "$100.000 (Khóa trần)",
    detail:
      "Khi Equity chạm $108.000, sàn chạm vốn gốc $100.000 và dừng vĩnh viễn. Dù Equity lên $115.000 rồi tụt về $103.000, sàn vẫn giữ ở $100.000.",
  },
  {
    step: "Bước 4, Sau Payout",
    hwm: "$100.000 (Reset)",
    equity: "$100.000",
    floor: "$92.000 (Reset)",
    detail:
      "Khi gửi lệnh rút tiền, Full Profit Sweep quét sạch phần lãi trên $100.000. Số dư và HWM về $100.000, sàn Drawdown quay về $92.000.",
  },
];

const PASS_RATE_BARS = [
  { label: "1-Step Max (Index 40x, Target 10 %, DD 5 %)", rate: 15.84, passed: "247 / 1.559" },
  { label: "Turbo 1-Step (Target 9 %, DD 3 %)", rate: 15.53, passed: "4.637 / 29.854" },
  { label: "Classic 1-Step (Target 10 %, DD 6 %)", rate: 15.3, passed: "2.549 / 16.656" },
  { label: "All Perps Paid (Tổng Perps trả phí)", rate: 14.78, passed: "7.997 / 54.114" },
  { label: "BTC 100x (Target 18 %, DD 6 %)", rate: 14.77, passed: "22 / 149" },
  { label: "1-Step Max No-DLL (Tắt lỗ ngày, v1.0.7)", rate: 11.34, passed: "11 / 97" },
  { label: "Pro 1-Step (Ngừng bán 30/12)", rate: 10.35, passed: "365 / 3.525" },
  { label: "Classic 2-Step (Ngừng bán 30/12)", rate: 7.3, passed: "166 / 2.274" },
  { label: "Free Trial Perps (Dùng thử miễn phí)", rate: 7.39, passed: "1.378 / 18.653" },
  { label: "Predictions Paid (Polymarket, mới 19/12)", rate: 3.42, passed: "11 / 322" },
];

const LIFESPAN_BUCKETS = [
  { bucket: "1–3 ngày", count: "37.869 tài khoản", pct: 63, note: "Turbo $25K có trung vị chỉ 0,52 ngày" },
  { bucket: "4–7 ngày", count: "8.003 tài khoản", pct: 13, note: "Swing ngắn qua tuần đầu" },
  { bucket: "8–14 ngày", count: "5.439 tài khoản", pct: 9, note: "Đi vốn 0,5 %–1 %/lệnh" },
  { bucket: "15–21 ngày", count: "2.432 tài khoản", pct: 4, note: "Giữ nhịp ổn định" },
  { bucket: "22–30 ngày", count: "1.628 tài khoản", pct: 3, note: "Chờ thiết lập rõ ràng" },
  { bucket: "30+ ngày", count: "4.552 tài khoản", pct: 8, note: "Tài khoản sống lâu & Funded" },
];

const LEVERAGE_TABLE = [
  { asset: "FX Perpetuals (EUR, JPY...)", standard: "25x", maxPlan: "25x", note: "Cao nhất ở gói chuẩn" },
  { asset: "BTC / ETH / SOL", standard: "10x", maxPlan: "10x", note: "Drop BTC 100x riêng: 1 % margin" },
  { asset: "S&P 500 & XYZ100", standard: "10x", maxPlan: "40x (24/7)", note: "Phí 0,001 %/fill trên Max" },
  { asset: "Gold (XAU) & Silver (XAG)", standard: "8x", maxPlan: "20x (Gold)", note: "Không hạ đòn bẩy thứ Sáu" },
  { asset: "Dầu WTI (CL) & Brent", standard: "8x", maxPlan: "10x (Oil)", note: "Chạy 24/7" },
  { asset: "Chỉ số & Hàng hóa khác", standard: "5x", maxPlan: "5x", note: "Mở từ 11/12/2026" },
  { asset: "Cổ phiếu & Pre-IPO", standard: "4x", maxPlan: "4x", note: "50+ mã (NVDA, TSLA, OpenAI, SpaceX)" },
  { asset: "Altcoin khác", standard: "2x", maxPlan: "2x", note: "90+ mã OI > $1M" },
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
  "Không có Consistency rule: lãi 100 % trong 1 ngày vẫn tính.",
  "Không yêu cầu số ngày giao dịch tối thiểu: pass được trong 1 lệnh.",
  "Không giới hạn thời gian thi (Time limit).",
  "Không giới hạn trần lợi nhuận ở 3 gói Perps mở bán (riêng BTC 100x giới hạn thưởng 25 % vốn).",
  "Tin tức tự do ở Classic/Turbo (Funded 1-Step Max cấm ±2 phút tin mạnh; BTC 100x đóng lệnh ±5 phút tin Mỹ).",
  "Giữ lệnh qua đêm và cuối tuần trên toàn bộ thị trường Hyperliquid 24/7.",
  "Không bắt buộc Stop-Loss, không giới hạn risk/lệnh (chỉ giới hạn đòn bẩy và exposure 40x trên Max).",
  "Hỗ trợ Bot, EA, AI Agent, Copy Trade qua REST/WS API và Python/JS SDK (>2.000 API user, >300 agent).",
];

const PROHIBITED_CONDUCT = [
  "Khai thác bug hoặc lỗi hiển thị giá.",
  "Chia sẻ hoặc mua bán tài khoản.",
  "Giả mạo danh tính KYC.",
  "Hedge ngược chiều giữa các tài khoản Propr.",
  "Hedge chéo với CEX/DEX ngoài (gồm cặp tương quan như Long ETH / Short SOL).",
  "Thông đồng nhóm bên thứ ba để đánh đối ứng.",
  "Account Cycling (mua lặp lại nhiều gói để đánh all-in kiểu vé số).",
  "Lợi dụng tương tác Payout và Drawdown trên gói 2-Step.",
  "Latency Arbitrage hoặc Tick Sniping theo độ trễ feed.",
  "Wash trading (tự khớp hoặc nhóm phối hợp thổi volume không rủi ro).",
  "Dùng chung thiết bị, IP hoặc cùng hộ gia đình cho nhiều tài khoản.",
  "Chiến lược không sao chép được ra thị trường thật (gây Auto-Deleveraging hoặc biên độ floating P&L cực đoan).",
];

const COMPETITOR_COMPARISON = [
  { firm: "Propr", score: "4,2 / 5", fee100k: "$360 – $800", split: "80 %", maxFunded: "$300.000", api: "REST/WS + SDK" },
  { firm: "Breakout (Kraken)", score: "3,7 / 5", fee100k: "$330 – $800", split: "80 % (90 % add-on)", maxFunded: "$200.000", api: "Không" },
  { firm: "Hypernova", score: "3,5 / 5", fee100k: "$400 – $1.350", split: "80 %", maxFunded: "$300.000", api: "Không (UI)" },
  { firm: "Vest", score: "3,5 / 5", fee100k: "Max $50K ($850)", split: "70 – 95 %", maxFunded: "$50.000 / TK", api: "Không" },
  { firm: "My Funded Perps", score: "3,4 / 5", fee100k: "$360 – $870", split: "80 % (90 % add-on)", maxFunded: "$300.000", api: "Có" },
];

const CHANGELOG_ROWS = [
  { ver: "v1.0.15", date: "30/12/2026", change: "Làm rõ Predictions phủ thêm kinh tế, công nghệ, văn hóa ngoài crypto, thể thao, chính trị." },
  { ver: "v1.0.14", date: "30/12/2026", change: "Hạ phí Classic ($48–$800) & Turbo ($20–$360). Ngừng bán Pro 1-Step, Classic 2-Step và size $200K." },
  { ver: "v1.0.13", date: "30/12/2026", change: "Sửa Predictions: biên 10¢–90¢ chỉ áp khi mở/bồi (bán tự do); bỏ trần lãi ngày 5 % ở Funded." },
  { ver: "v1.0.12", date: "29/12/2026", change: "Chặn thêm cư dân Hàn Quốc khỏi Predictions (cùng Mỹ)." },
  { ver: "v1.0.11", date: "29/12/2026", change: "Predictions mở thể thao, chính trị; thêm gói Mini $1K ($18); chặn Mỹ; cắt lệnh 60s chỉ cho crypto." },
  { ver: "v1.0.10", date: "19/12/2026", change: "Ra mắt Predictions (Polymarket, 15/4/7 static). Làm rõ 2-Step: Step 2 & HWM payout reset về vốn gốc." },
  { ver: "v1.0.9", date: "19/12/2026", change: "Thêm Afghanistan và Bulgaria vào danh sách 33 quốc gia hạn chế." },
  { ver: "v1.0.8", date: "14/12/2026", change: "Chính thức hóa drop BTC 100x (100 suất, target 18 % không lệnh mở, chia bậc 90 %→10 %, trần 25 %)." },
  { ver: "v1.0.7", date: "11/12/2026", change: "1-Step Max mở tùy chọn No-DLL ($91–$872) và toàn bộ 160+ cặp thị trường Propr." },
  { ver: "v1.0.6", date: "25/11/2026", change: "Thêm 1-Step Max: 10 % / 5 % static / 3 %, 40x index, 20x Gold, 10x Oil, 0,001 %/fill, cấm tin ±2p Funded." },
  { ver: "v1.0.5", date: "27/07/2026", change: "Daily Loss theo Start-of-Day Balance (00:00 UTC)." },
  { ver: "v1.0.4", date: "21/07/2026", change: "Neo Daily Loss vào max(Starting, Day-Start Balance)." },
  { ver: "v1.0.3", date: "29/06/2026", change: "Ra Turbo (9/3 %) và nâng trần Funded lên $300K." },
  { ver: "v1.0.2", date: "23/04/2026", change: "Cố định Daily Loss theo gốc (thay ở v1.0.4–v1.0.5)." },
  { ver: "v1.0.1", date: "25/02/2026", change: "Bỏ giới hạn mua nhiều gói cùng mệnh giá." },
  { ver: "v1.0", date: "25/02/2026", change: "Luật gốc: Static 6 %, Trailing 8 %, chia 80 %." },
];

const SOURCES = [
  { source: "Official Rulebook", date: "v1.0.15, 01/01/2027", note: "propr.xyz/rules: Perps (24 mục) + Predictions (5 mục) + Changelog v1.0→v1.0.15." },
  { source: "Transparency Overview & API", date: "Live, 01/01/2027", note: "overview, payouts/timeseries, pass-rates, lifespan (chốt hết 31/12/2026)." },
  { source: "Snapshot phụ (A/B-Book, Top 8)", date: "15/12/2026", note: "Chưa có endpoint công khai; giữ mốc cũ 97,7/2,3 %, $39,98B, Xmas $56.791." },
  { source: "Facts & Disclosures", date: "11/12/2026", note: "Propr Limited (BVI 2211330), SwissBorg, miễn trừ pháp lý." },
  { source: "Benchmark Study", date: "26/11/2026", note: "So sánh 9 quỹ Perps 2026 do Propr tự chấm." },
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
      readTime="12 phút đọc"
    >
      <ArticleEpigraph
        kicker="Official Rulebook v1.0.15, Transparency Audit 01/01/2027"
        icon={LayersIcon}
        themeColor="emerald"
        sourceUrl="https://www.propr.xyz/rules"
        sourceLabel="propr.xyz/rules"
        quote="“Hai giới hạn Equity (lỗ ngày và sụt giảm tối đa) là hai luật giao dịch duy nhất. Cách bạn giao dịch trong ranh giới đó hoàn toàn do bạn quyết định.”"
        author="Propr Official Rulebook, Section 14"
        date="v1.0.15, Hạ phí 1-Step & Ra mắt Predictions (30/12/2026)"
      />

      <ArticleKeyFacts items={KEY_FACTS} />

      <ArticleSection
        id="tong-quan-propr"
        title="Propr là gì? Pháp nhân BVI và hạ tầng Hyperliquid"
        subtitle="Propr dùng bảng giá Hyperliquid để mở 160+ cặp 24/7, nhưng lệnh của đa số trader vẫn chạy trên sổ mô phỏng nội bộ."
        icon={LayersIcon}
      >
        <ArticleParagraph lead>
          <strong>Propr</strong> (<code>propr.xyz</code>) ra mắt ngày 14/04/2026 sau khi công bố bộ luật v1.0 vào 25/02/2026. Quỹ xây dựng hợp đồng tương lai vĩnh cửu trên thanh khoản <strong>Hyperliquid</strong> (HIP-3/Perp), mở hơn 160 cặp 24/7 gồm crypto, chỉ số Mỹ, vàng, dầu, FX, cổ phiếu (NVDA, TSLA, AAPL) và mã pre-IPO (OpenAI, SpaceX).
        </ArticleParagraph>

        <ArticleParagraph>
          Quỹ vận hành dưới pháp nhân <strong>Propr Limited</strong> (BVI Reg. No. <code>2211330</code>, Trinity Chambers, Road Town, Tortola) do CEO Louis Regis điều hành. Đội ngũ từng làm tại Credit Suisse, Rothschild &amp; Co, lọt top 10 ByBit WSOT và nhận hậu thuẫn từ SwissBorg (&gt;1M người dùng, $2 tỷ AUM).
        </ArticleParagraph>

        <ArticleCallout
          variant="warning"
          title="4 giới hạn pháp lý tại Disclosures và /facts"
          icon={AlertTriangleIcon}
        >
          <ArticleList spacing="tight">
            <li>100 % tài khoản (Challenge và Funded) chạy trên môi trường mô phỏng (Simulated).</li>
            <li>Propr không hoạt động như broker và chưa được BVI FSC hay cơ quan tài chính nào cấp phép.</li>
            <li>Quỹ không chạy hoàn toàn onchain: đa số lệnh nằm ở sổ B-Book nội bộ, chỉ có A-Book/Hedge, ví dự trữ và payout USDC lên chuỗi.</li>
            <li>Tiền bạn rút là thưởng hiệu suất (performance-based reward) trên tài khoản mô phỏng, khác với lợi tức đầu tư.</li>
          </ArticleList>
        </ArticleCallout>
      </ArticleSection>

      <ArticleSection
        id="so-lieu-transparency"
        title="Số liệu thực từ Transparency Dashboard (01/01/2027)"
        subtitle="Đối chiếu doanh thu, payout và ví dự trữ công khai sau hơn 8 tháng vận hành."
        icon={BarChart3Icon}
      >
        <ArticleParagraph>
          Propr mở API Transparency để công khai doanh thu, chi trả, tỷ lệ đậu và tuổi thọ tài khoản. Bảng dưới cập nhật live ngày 01/01/2027 (chốt hết 31/12/2026); các dòng có dấu <code>*</code> giữ mốc snapshot 15/12/2026 vì chưa có endpoint mở.
        </ArticleParagraph>

        <ArticleCard className="p-0 overflow-hidden">
          <Table density="comfortable" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Chỉ số (Live 01/01/2027)</Table.Head>
                <Table.Head>Giá trị</Table.Head>
                <Table.Head>Ghi chú</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {TRANSPARENCY_METRICS.map((row) => (
                <Table.Row key={row.metric}>
                  <Table.Cell className="font-semibold text-foreground">{row.metric}</Table.Cell>
                  <Table.Cell className="font-mono text-sm font-semibold text-primary whitespace-nowrap tabular-nums">
                    {row.value}
                  </Table.Cell>
                  <Table.Cell className="text-sm text-muted-foreground min-w-[200px]">{row.note}</Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        </ArticleCard>

        <ArticleCallout
          variant="info"
          title="Payout chạm $5,42M nhưng ARR hạ nhiệt và thời gian trả kéo dài"
          icon={TrendingUpIcon}
        >
          Tỷ lệ chi trả trên doanh thu tăng từ 67,1 % lên <strong>68,6 %</strong> ($5,42M / $7,90M). Trong nửa cuối tháng 12, ARR 30 ngày hạ từ $16,08M về $10,98M, còn ví dự trữ nóng lùi từ $390,5K về $365.085 (~12,6 ngày ở nhịp ~$867K/30d). Trung vị trả thưởng 7 ngày tăng từ 9h 56m lên 12h 51m (TB 17,78 giờ), vẫn dưới mốc 24 giờ. Quỹ Propr Christmas ghi $56.791 ở snapshot 15/12.
        </ArticleCallout>
      </ArticleSection>

      <ArticleDivider />

      <ArticleSection
        id="nam-goi-challenge"
        title="3 gói Perps mở bán, bộ mô phỏng và Predictions"
        subtitle="Từ v1.0.14 (30/12), Propr chỉ bán Classic 1-Step, Turbo 1-Step, 1-Step Max ($5K–$100K) và mảng mới Polymarket."
        icon={CalculatorIcon}
      >
        <ArticleParagraph>
          Rulebook v1.0.15 ngừng bán <strong>Pro 1-Step</strong>, <strong>Classic 2-Step</strong> và mệnh giá <strong>$200.000</strong> (tài khoản cũ vẫn giữ luật gốc). Classic và Turbo giảm ~20 % phí; 1-Step Max giữ giá và mở tùy chọn No-DLL.
        </ArticleParagraph>

        {/* Interactive Challenge Simulator */}
        <ArticleCard variant="emerald" className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-subtle pb-4">
            <div>
              <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-muted-foreground">
                Mô phỏng thông số, Rulebook v1.0.15 (Perps)
              </div>
              <h4 className="font-serif text-lg font-semibold text-foreground mt-1">
                So sánh sàn Equity, Mục tiêu &amp; Hệ số Target / DD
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
              <span className="font-semibold text-foreground">{plan.mathRatio}</span>
              <span className="text-muted-foreground">, {plan.marketsNote}</span>
            </div>
            <div className="font-mono text-xs shrink-0">
              Pass rate thực tế: <span className="font-semibold text-primary">{plan.passRate}</span>
            </div>
          </div>
        </ArticleCard>

        <ArticleSubheading badge="3.1" title="Bảng phí Perps v1.0.14 và drop BTC 100x" />

        <ArticleParagraph>
          Bảng dưới đối chiếu mức phí mới (hiệu lực 30/12/2026) so với giá cũ trên 3 gói Perps còn mở bán. Pro 1-Step, Classic 2-Step và size $200K đã ngừng phát hành.
        </ArticleParagraph>

        <ArticleCard className="p-0 overflow-hidden">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Quy mô</Table.Head>
                <Table.Head>Classic 1-Step (10/3/6)</Table.Head>
                <Table.Head>Turbo 1-Step (9/3/3)</Table.Head>
                <Table.Head>1-Step Max (3% DLL)</Table.Head>
                <Table.Head>1-Step Max (No-DLL)</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {STANDARD_FEE_ROWS.map((row) => (
                <Table.Row key={row.size}>
                  <Table.Cell className="font-mono font-semibold text-foreground">{row.size}</Table.Cell>
                  <Table.Cell className="font-mono text-sm">{row.classic1}</Table.Cell>
                  <Table.Cell className="font-mono text-sm">{row.turbo1}</Table.Cell>
                  <Table.Cell className="font-mono text-sm">{row.maxDll}</Table.Cell>
                  <Table.Cell className="font-mono text-sm">{row.maxNoDll}</Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        </ArticleCard>

        <ArticleParagraph>
          Trên 1-Step Max, phí/trượt giá lúc tự đóng lệnh chạm target không làm mất pass (Mục 9). Rút tiền yêu cầu hủy sạch lệnh chờ, chỉ 1 yêu cầu pending và tạm dừng giao dịch khi xử lý (Mục 11).
        </ArticleParagraph>

        <ArticleSubheading badge="3.2" title="Mảng mới: Propr Predictions trên Polymarket (v1.0.10–v1.0.15)" />

        <ArticleParagraph>
          Từ 19/12/2026, Propr mở thử thách 1-Step trên Polymarket (crypto Up/Down 5m–24h, thể thao, chính trị, kinh tế, công nghệ, văn hóa). Gói này cấm cư dân Mỹ, Hàn Quốc và danh sách 33 vùng hạn chế; mã <code>POLY30</code> giảm 30 % tới 03/01/2027.
        </ArticleParagraph>

        <ArticleCard className="p-0 overflow-hidden">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Gói Predictions</Table.Head>
                <Table.Head>Quy mô</Table.Head>
                <Table.Head>Phí</Table.Head>
                <Table.Head>Target</Table.Head>
                <Table.Head>Daily DD</Table.Head>
                <Table.Head>Total DD</Table.Head>
                <Table.Head>Trần share (1 mã / tổng)</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {PREDICTIONS_ROWS.map((row) => (
                <Table.Row key={row.plan}>
                  <Table.Cell className="font-semibold text-foreground">{row.plan}</Table.Cell>
                  <Table.Cell className="font-mono text-sm">{row.size}</Table.Cell>
                  <Table.Cell className="font-mono text-sm font-semibold text-primary">{row.fee}</Table.Cell>
                  <Table.Cell className="font-mono text-xs">{row.target}</Table.Cell>
                  <Table.Cell className="font-mono text-xs">{row.daily}</Table.Cell>
                  <Table.Cell className="font-mono text-xs">{row.totalDd}</Table.Cell>
                  <Table.Cell className="font-mono text-xs text-muted-foreground">{row.caps}</Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        </ArticleCard>

        <ArticleList spacing="tight">
          <li>Khớp lệnh trễ 2 giây, giữ tối thiểu 10 giây, cắt lệnh mới 60 giây trước giờ chốt (chỉ crypto Up/Down), chỉ mở/bồi trong biên 10¢–90¢ (bán giá nào cũng được, sửa ở v1.0.13).</li>
          <li>Một chiều mỗi thị trường (gộp cả nhiều tài khoản), trần 1/20 quy mô mỗi mã và 1/10 tổng danh mục; tính phí taker Polymarket, không funding, dừng đồng hồ DD nếu outage &gt;5 phút.</li>
          <li>Payout USDC chia 80 %, từ $20 tới tối đa 5 % vốn/lần, cần 3 ngày lãi ≥+1 % (không liên tiếp); không trần lãi ngày ở Funded (sửa ở v1.0.13).</li>
        </ArticleList>

        <ArticleCallout
          variant="info"
          title="Drop BTC 100x (v1.0.8, giới hạn 100 suất)"
          icon={ZapIcon}
        >
          Tối đa 1 suất/người: $5K ($35), $10K ($65), $25K ($159), $50K ($319). Target 18 % (tính khi không còn lệnh mở), Daily 6 %, Static DD 6 %, đòn bẩy 100x BTC, cấm giao dịch ±5 phút quanh tin Mỹ (CPI, PPI, NFP, PCE, GDP, FOMC). Chia thưởng giảm bậc 90 % (0–2 %) / 60 % / 40 % / 20 % / 10 % (&gt;25 %), trần 25 % vốn, 1 lệnh rút/ngày UTC.
        </ArticleCallout>
      </ArticleSection>

      <ArticleSection
        id="hai-gioi-han-equity"
        title="Max Daily Loss (v1.0.5) và Static vs. Trailing Drawdown"
        subtitle="Hai sàn đều quét theo Equity gồm lãi/lỗ thả nổi và đóng cứng ngay khi chạm ngưỡng."
        icon={ShieldAlertIcon}
      >
        <ArticleParagraph>
          Cả vòng thi lẫn vòng Funded đều áp dụng <code>Equity = Balance + Unrealized P&amp;L</code>. Chỉ cần Equity chạm một trong hai sàn trong tích tắc, hệ thống lập tức đóng lệnh và khóa tài khoản, không có soft breach hay reset trả phí. Chiều ngược lại, Performance Target cũng xét theo Equity nên lệnh đang lãi chạm mục tiêu sẽ tự đậu ngay.
        </ArticleParagraph>

        <ArticleImage
          src="/images/blog/propr-hyperliquid-prop-firm-luat-va-so-lieu/co-che-drawdown-va-equity.jpg"
          alt="Minh họa Static Drawdown cố định bên trái và Trailing Drawdown theo High Water Mark bị chặn trần ở vốn gốc bên phải"
          caption="Static Drawdown giữ nguyên sàn từ ngày đầu (trái). Trailing Drawdown của gói 2-Step bám theo đỉnh Equity cao nhất và dừng tại vốn gốc (phải)."
        />

        <ArticleSubheading badge="4.1" title="Max Daily Loss (v1.0.5): Co theo Balance đầu ngày" />

        <ArticleParagraph>
          Từ 27/07/2026 (v1.0.5), giới hạn lỗ ngày tính lại lúc 00:00 UTC (07:00 sáng VN) theo Start-of-Day Balance đã chốt.
        </ArticleParagraph>

        <ArticleCallout
          variant="danger"
          title="Công thức lỗ ngày v1.0.5"
          icon={ClockIcon}
        >
          <div className="space-y-1.5">
            <div>
              <code>Daily Loss Limit = (3 % hoặc 5 %) × Start-of-Day Balance</code>
            </div>
            <div>
              <code>Equity Floor = Start-of-Day Balance − Daily Loss Limit</code>
            </div>
            <p className="pt-1">
              Ví dụ với 2-Step $100K (Daily 5 %): đầu ngày $100K bạn được lỗ $5.000 (sàn $95K). Nếu chốt lỗ về $90K, ngày sau hạn mức co lại còn $4.500 (sàn $85,5K). Chốt lời lên $105K sẽ nới hạn mức lên $5.250, còn lãi nổi +$5K chưa đóng qua 00:00 UTC không được cộng.
            </p>
          </div>
        </ArticleCallout>

        <ArticleSubheading badge="4.2" title="Static 1-Step vs. Trailing HWM 2-Step" />

        <ArticleParagraph>
          Bốn biến thể 1-Step dùng <strong>Static Drawdown</strong> khóa chết từ đầu. Với Classic $50K, sàn đứng yên ở $47K nên khi kéo vốn lên $60K thì đệm lỗ nở thành $13K, dù hạn mức lỗ ngày vẫn là 3 %. Riêng Classic 2-Step dùng <strong>Trailing HWM 8 %</strong> tính cả lãi nổi rồi khóa trần tại vốn gốc qua 4 bước mô phỏng:
        </ArticleParagraph>

        <ArticleCard className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-subtle pb-3">
            <div className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
              Trailing HWM, 2-Step $100.000 (8 % = $8.000)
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
      </ArticleSection>

      <ArticleSection
        id="ty-le-dau-va-tuoi-tho"
        title="Pass rate 14,78 % và lý do 63 % tài khoản kết thúc sớm"
        subtitle="Perps ổn định quanh 15 %, riêng Predictions mới chỉ đạt 3,42 % và tuổi thọ trung vị Perps là 1,29 ngày."
        icon={ActivityIcon}
      >
        <ArticleParagraph>
          Trên 54.114 lượt thi Perps trả phí, Propr ghi 7.997 lượt đậu (14,78 %), còn Predictions mới ghi 11/322 (3,42 %). Dữ liệu trích trực tiếp từ API <code>pass-rates</code> và <code>lifespan</code> ngày 01/01/2027.
        </ArticleParagraph>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <ArticleMetricBars
            title="Tỷ lệ vượt qua thử thách (%)"
            subtitle="Pass Rate theo gói, live 01/01/2027"
            items={PASS_RATE_BARS.map((item) => ({
              label: item.label,
              note: `(${item.passed})`,
              value: item.rate,
              max: 17,
              displayValue: `${item.rate.toFixed(2).replace(".", ",")} %`,
              color: item.label.startsWith("All Perps") ? "primary" : "muted",
            }))}
          />

          <ArticleMetricBars
            title="Tuổi thọ tài khoản trước khi kết thúc"
            subtitle="Lifespan: trung vị 1,29 ngày, trung bình 8,73 ngày"
            items={LIFESPAN_BUCKETS.map((item) => ({
              label: item.bucket,
              note: item.count,
              value: item.pct,
              max: 100,
              displayValue: `${item.pct} %`,
              color: item.pct >= 50 ? "destructive" : "muted",
            }))}
          />
        </div>

        <ArticleImage
          src="/images/blog/propr-hyperliquid-prop-firm-luat-va-so-lieu/vong-doi-tai-khoan-va-ky-luat.jpg"
          alt="Hành lang lọc sinh tồn của tài khoản prop firm: phần lớn tắt sớm ở 3 cổng đầu"
          caption="63 % tài khoản kết thúc trong 1–3 ngày đầu (riêng Turbo $25K trung vị chỉ 0,52 ngày, khoảng 76 % xong trong 1–3 ngày)."
        />

        <ArticleParagraph>
          Tuổi thọ trung vị dừng ở 1,29 ngày vì hai lý do. Propr bỏ Consistency Rule nên nhiều trader mua Turbo rẻ ($20–$100 sau đợt giảm giá v1.0.14) rồi đánh lớn ngày đầu. Ngoài ra, Max DD của Turbo (3 %) bằng đúng Daily Loss (3 %).
        </ArticleParagraph>
      </ArticleSection>

      <ArticleDivider />

      <ArticleSection
        id="payout-va-bay-sweep"
        title="Rút tiền USDC 80 %, tốc độ 12h 51m và Full Profit Sweep"
        subtitle="Rút on-demand từ $20 trong 24 giờ, nhưng mỗi lần rút đều quét sạch 100 % lãi làm đệm."
        icon={CoinsIcon}
      >
        <ArticleParagraph>
          Ở vòng Funded Perps, 3 gói chính chia chung <strong>80 % cho trader</strong>. Rút on-demand từ $20, không phí rút, nhận USDC trong 24 giờ. Trong 7 ngày qua (264 lệnh tới 31/12/2026), trung vị xử lý là 12h 51m (TB 17,78 giờ).
        </ArticleParagraph>

        <ArticleCallout
          variant="warning"
          title="Cơ chế Full Profit Sweep: Không cho rút một phần"
          icon={ShieldAlertIcon}
        >
          Theo Mục 11, quỹ tính <code>Payout = (Current Balance − Starting Balance) × 0,80</code> và yêu cầu bạn đóng sạch lệnh mở lẫn lệnh chờ trước khi rút. Ví dụ Classic 1-Step $50K lên $56K (+$6K): bạn nhận $4.800 USDC (80 %), Propr giữ $1.200. Sau đó Balance quay về $50K, sàn DD lùi về $47K nên đệm lỗ giảm từ $9K xuống còn $3K (6 %).
        </ArticleCallout>

        <ArticleSubheading badge="6.1" title="KYC, quốc gia hạn chế và trần vốn $300.000" />

        <ArticleParagraph>
          Mục 16 và Mục 17 trong Rulebook đặt ra ba quy định hành chính trước khi bạn mở tài khoản Funded:
        </ArticleParagraph>

        <ArticleList>
          <li>KYC chỉ bắt buộc sau khi đậu: CCCD/hộ chiếu (bằng lái nhận cho Canada, Úc, Brazil) + selfie; có thể đòi thêm xác minh địa chỉ.</li>
          <li>Cấm 33 quốc gia (v1.0.9 thêm Afghanistan, Bulgaria) cùng Crimea/Donetsk/Luhansk và vùng OFAC; Predictions cấm thêm Mỹ (v1.0.11) và Hàn Quốc (v1.0.12). Việt Nam vẫn được hỗ trợ.</li>
          <li>Trần gộp mỗi cá nhân (gồm cả Perps và Predictions): $200.000 Challenge và $300.000 Funded cùng lúc.</li>
        </ArticleList>
      </ArticleSection>

      <ArticleSection
        id="don-bay-va-thi-truong"
        title="Đòn bẩy 160+ thị trường 24/7, 1-Step Max 40x và phí"
        subtitle="Gần $40 tỷ USD khối lượng tập trung vào 8 tài sản đầu bảng, không có phí duy trì tháng."
        icon={ZapIcon}
      >
        <ArticleParagraph>
          Propr niêm yết các hợp đồng perpetual trên Hyperliquid có Open Interest trên $1M (160+ mã). Bảng dưới phân tầng đòn bẩy theo Mục 12 giữa gói thường (Classic/Turbo, Pro/2-Step cũ) và 1-Step Max.
        </ArticleParagraph>

        <ArticleCard className="p-0 overflow-hidden">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Nhóm tài sản</Table.Head>
                <Table.Head>4 Gói chuẩn</Table.Head>
                <Table.Head>1-Step Max</Table.Head>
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

        <ArticleMetricBars
          title="Top 8 tài sản chiếm hơn 83 % thanh khoản"
          subtitle="Tổng khối lượng $39,98 tỷ USD (775.460 lệnh)"
          items={TOP_TRADED_ASSETS.map((item, idx) => ({
            label: item.asset,
            note: `${item.volume}, ${item.trades}`,
            value: item.pct,
            max: 40,
            displayValue: `${item.pct.toFixed(2).replace(".", ",")} %`,
            color: idx === 0 ? "primary" : "muted",
          }))}
        />

        <ArticleParagraph>
          <strong>XYZ100 (Nasdaq-100)</strong> đạt $5,83 tỷ (14,59 %), vượt ETH ($5,15 tỷ) để đứng #2; GOLD đứng #4 ($4,00 tỷ) và SP500 đứng #8 ($0,94 tỷ). Bốn gói chuẩn thu phí khớp theo Hyperliquid (không cộng chênh lệch), gói Max thu 0,001 %/fill (chỉ số, vàng, dầu), BTC 100x thu 0,03 %/fill và đều không có phí ẩn. Hệ thống API (REST/WS, SDK và quỹ $1M Builders Grant) hiện phục vụ hơn 2.000 người dùng cùng 300+ bot/agent.
        </ArticleParagraph>
      </ArticleSection>

      <ArticleSection
        id="duoc-phep-va-bi-cam"
        title="8 nhóm tự do giao dịch vs. 12 hành vi bị cấm"
        subtitle="Thoải mái ở phương pháp vào lệnh, nhưng kiểm soát chặt gian lận và trùng lặp IP/thiết bị."
        icon={ScaleIcon}
      >
        <ArticleQuote
          quote={quotePhilosophy}
          context="Propr Official Rulebook, Section 14 (What Is NOT Restricted)"
          onCopy={handleCopyPhilosophy}
          copied={copiedQuote}
        />

        <ArticleComparisonSplit
          left={{
            label: "Mục 14",
            title: "Không bị hạn chế",
            tone: "positive",
            items: ALLOWED_FREEDOMS,
          }}
          right={{
            label: "Mục 15",
            title: "12 hành vi Anti-Farming bị cấm",
            tone: "negative",
            items: PROHIBITED_CONDUCT,
          }}
        />

        <ArticleCallout
          variant="danger"
          title="Hai lỗi trader Việt Nam dễ vô tình mắc phải"
          icon={ShieldCheckIcon}
        >
          <ArticleList ordered spacing="tight">
            <li>Dùng chung Wi-Fi hoặc máy tính (Mục 15.11): hai người cùng nhà/phòng trọ mở hai tài khoản trên một mạng dễ bị gắn cờ thông đồng và khóa không hoàn tiền.</li>
            <li>Cửa sổ tin tức ở gói đặc biệt: Funded 1-Step Max cấm mở/đóng lệnh ±2 phút quanh tin mạnh; BTC 100x tự đóng lệnh và chặn giao dịch ±5 phút quanh tin vĩ mô Mỹ (CPI, PPI, NFP, PCE, GDP, FOMC).</li>
          </ArticleList>
        </ArticleCallout>
      </ArticleSection>

      <ArticleSection
        id="a-book-b-book-xung-dot"
        title="Mô hình A-Book / B-Book (97,7 %) và so sánh 2026"
        subtitle="Gần như toàn bộ lệnh ghi sổ nội bộ, đi kèm 4 xung đột lợi ích được nêu thẳng trong Mục 19."
        icon={GitBranchIcon}
      >
        <ArticleParagraph>
          Propr chạy cơ chế định tuyến lai (Mục 18): mỗi lệnh được đẩy ra Hyperliquid (A-Book, 2,30 % khối lượng ngày 15/12/2026) hoặc giữ nội bộ theo giá Hyperliquid (B-Book, 97,70 %). P&amp;L hiển thị giống nhau và từng lệnh trên dashboard đều gắn nhãn rõ luồng xử lý.
        </ArticleParagraph>

        <ArticleImage
          src="/images/blog/propr-hyperliquid-prop-firm-luat-va-so-lieu/mo-hinh-abook-bbook-hyperliquid.jpg"
          alt="Sơ đồ lăng kính tách dòng lệnh A-Book ra Hyperliquid và B-Book vào sổ mô phỏng nội bộ"
          caption="Tại 15/12/2026: 97,70 % khối lượng ghi B-Book nội bộ, 2,30 % đẩy lên Hyperliquid (A-Book)."
        />

        <ArticleParagraph>
          Mục 19 tự nêu ra 4 xung đột lợi ích. Trên sổ B-Book, lợi nhuận của quỹ đi ngược với trader. Quỹ thu phí mỗi lần bạn mua lại bài thi nên vẫn có động cơ giữ độ khó. Ngoài ra, Propr giữ lại rebate từ bên thứ ba, và quyết định hedge của quỹ không phải lúc nào cũng khớp lợi ích từng cá nhân.
        </ArticleParagraph>

        <ArticleSubheading badge="9.1" title="Đối chiếu các quỹ Perps Prop năm 2026" />

        <ArticleParagraph>
          Nghiên cứu 9 quỹ (26/11/2026) do CMO Propr tự công bố và tự chấm mình 4,2/5 nên cần đọc dè dặt. Các đối thủ cũng có thế mạnh riêng: Breakout đã chi hơn $80M (Turbo $5K giá $20, Trustpilot 4,7/5), Hypernova trả USDC tính bằng giây (trần $10K/ngày beta), còn Vest mở 50x Nasdaq ngày thường với 0 % phí maker.
        </ArticleParagraph>

        <ArticleCard className="p-0 overflow-hidden">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Quỹ Perps</Table.Head>
                <Table.Head>Điểm (Propr chấm)</Table.Head>
                <Table.Head>Phí $100K</Table.Head>
                <Table.Head>Chia</Table.Head>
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

      <ArticleDivider />

      <ArticleSection
        id="checklist-va-nguon"
        title="Checklist thực chiến, Changelog và nguồn kiểm chứng"
        subtitle="Ba nguyên tắc để giảm rủi ro cháy sớm và tránh khóa tài khoản vì lỗi vận hành."
        icon={BookOpenIcon}
      >
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <ArticlePillarCard
            pillarNumber={1}
            title="Chọn Classic 1-Step ($48–$800) trước Turbo"
            badgeColor="emerald"
          >
            Hệ số Target/MaxDD của Classic 1-Step là 1,67x (10 % / 6 % static), dễ thở hơn Turbo (3,00x). Pro 1-Step, 2-Step và $200K đã ngừng bán từ v1.0.14.
          </ArticlePillarCard>

          <ArticlePillarCard
            pillarNumber={2}
            title="Canh 07:00 sáng VN và tách IP/thiết bị"
            badgeColor="amber"
          >
            Daily Loss reset lúc 00:00 UTC (07:00 VN) theo Start-of-Day Balance (hoặc bạn chọn Max No-DLL). Tách mạng Wi-Fi và máy nếu ở chung phòng, né ±2 phút tin mạnh trên Funded Max (±5 phút với BTC 100x).
          </ArticlePillarCard>

          <ArticlePillarCard
            pillarNumber={3}
            title="Lên kế hoạch trước Full Profit Sweep"
            badgeColor="blue"
          >
            Rút tiền sẽ quét 100 % lãi và đưa sàn về sát gốc. Hoặc rút đều để thu hồi phí, hoặc giữ đệm +4–6 % rồi hạ size sau lần rút đầu.
          </ArticlePillarCard>
        </div>

        <ArticleSubheading badge="10.1" title="Changelog công khai (v1.0 → v1.0.15)" />

        <ArticleParagraph>
          Mục 24 ghi đủ từng bản vá từ v1.0 đến v1.0.15 (trước 19/12/2026 web từng hiển thị sót v1.0.3–v1.0.9) và cam kết không áp dụng hồi tố.
        </ArticleParagraph>

        <ArticleCard className="p-0 overflow-hidden">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Phiên bản</Table.Head>
                <Table.Head>Ngày</Table.Head>
                <Table.Head>Thay đổi</Table.Head>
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

        <ArticleSubheading badge="10.2" title="Nguồn đối chiếu" />

        <ArticleCard className="p-0 overflow-hidden">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Nguồn</Table.Head>
                <Table.Head>Thời điểm</Table.Head>
                <Table.Head>Phạm vi</Table.Head>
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
