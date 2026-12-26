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
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { Progress } from "@/components/panelui/progress";
import { Table } from "@/components/panelui/table";
import { cn } from "@/lib/utils";

const SECTIONS: BlogSectionItem[] = [
  {
    id: "tong-quan-propr",
    label: "Propr là gì và giới hạn pháp lý",
    icon: SparklesIcon,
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
    label: "5 gói Challenge và bộ mô phỏng",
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
    label: "Pass rate 14,52% và tuổi thọ 1,32 ngày",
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

/* ------------------------------------------------------------------ */
/* Verified Data Constants (Snapshot: 15/12/2026)                     */
/* ------------------------------------------------------------------ */

const KEY_FACTS: readonly ArticleKeyFactItem[] = [
  {
    value: "$5,06M",
    label: "Chi trả USDC · 8.929 giao dịch (~$990K/30 ngày)",
    tone: "accent",
  },
  {
    value: "9h 56m",
    label: "Trung vị payout 7 ngày (347 lệnh · TB 10,33 giờ)",
  },
  {
    value: "14,52 %",
    label: "Pass rate trả phí (7.446 / 51.281 lượt thi)",
  },
  {
    value: "1,32 ngày",
    label: "Tuổi thọ trung vị (63 % xong trong 1–3 ngày)",
    tone: "warning",
  },
  {
    value: "97,7 / 2,3 %",
    label: "Khối lượng B-Book nội bộ vs. A-Book Hyperliquid",
  },
];

const TRANSPARENCY_METRICS = [
  {
    metric: "Doanh thu tích lũy",
    value: "$7.538.135",
    note: "$1,321M/30 ngày · ARR ~$16,08M",
  },
  {
    metric: "Tổng chi trả thưởng",
    value: "$5.058.211",
    note: "8.929 lệnh USDC (67,1 % doanh thu)",
  },
  {
    metric: "Affiliate / Lãi gộp",
    value: "$508.591 / $1.973.828",
    note: "Biên gộp tích lũy ~26,2 %",
  },
  {
    metric: "Dự trữ công khai onchain",
    value: "$390.533",
    note: "$300K Base + $70K ETH + $20,5K ví payout",
  },
  {
    metric: "Cộng đồng / Paid / Funded",
    value: "18.705 / 7.435 / 2.385",
    note: "3.730 KYC đã duyệt",
  },
  {
    metric: "Hoạt động 30 ngày",
    value: "4.268 (2.881 Paid)",
    note: "$99,22M Challenge · $19,38M Funded (543 trader)",
  },
  {
    metric: "Vốn thi 1-Step vs. 2-Step",
    value: "91,6 % vs. 8,4 %",
    note: "$90,86M (3.160) vs. $8,36M (249 trader)",
  },
  {
    metric: "Khối lượng tích lũy",
    value: "$39,98 tỷ USD",
    note: "775.460 lệnh trên 294 mã từng niêm yết",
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
      "Classic 2-Step $100.000 mới mở có HWM = $100.000. Với đệm tối đa 8 % ($8.000), sàn thanh lý đặt tại $92.000.",
  },
  {
    step: "Bước 2 · Lãi nổi $105K",
    hwm: "$105.000",
    equity: "$105.000",
    floor: "$97.000",
    detail:
      "Lệnh chưa chốt đẩy Equity lên $105.000. HWM tính cả lãi thả nổi nên sàn Trailing kéo lên $105.000 − $8.000 = $97.000.",
  },
  {
    step: "Bước 3 · Chạm trần $108K → $115K",
    hwm: "$115.000",
    equity: "$103.000",
    floor: "$100.000 (Khóa trần)",
    detail:
      "Khi Equity chạm $108.000, sàn chạm vốn gốc $100.000 và dừng vĩnh viễn. Dù Equity lên $115.000 rồi tụt về $103.000, sàn vẫn giữ ở $100.000.",
  },
  {
    step: "Bước 4 · Sau Payout",
    hwm: "$100.000 (Reset)",
    equity: "$100.000",
    floor: "$92.000 (Reset)",
    detail:
      "Khi gửi lệnh rút tiền, Full Profit Sweep quét sạch phần lãi trên $100.000. Số dư và HWM về $100.000, sàn Drawdown quay về $92.000.",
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
  { bucket: "1–3 ngày", count: "35.609 tài khoản", pct: 63, note: "Turbo $25K có trung vị chỉ 0,52 ngày" },
  { bucket: "4–7 ngày", count: "7.589 tài khoản", pct: 13, note: "Swing ngắn qua tuần đầu" },
  { bucket: "8–14 ngày", count: "5.158 tài khoản", pct: 9, note: "Đi vốn 0,5 %–1 %/lệnh" },
  { bucket: "15–21 ngày", count: "2.293 tài khoản", pct: 4, note: "Giữ nhịp ổn định" },
  { bucket: "22–30 ngày", count: "1.543 tài khoản", pct: 3, note: "Chờ thiết lập rõ ràng" },
  { bucket: "30+ ngày", count: "4.383 tài khoản", pct: 8, note: "Tài khoản sống lâu & Funded" },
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
  "Không giới hạn trần lợi nhuận ở 5 gói chính (riêng drop BTC 100x giới hạn thưởng 25 % vốn).",
  "Tin tức tự do ở 4 gói chuẩn (Funded 1-Step Max cấm ±2 phút quanh tin mạnh; BTC 100x đóng lệnh ±5 phút quanh tin vĩ mô Mỹ).",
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
  { firm: "Propr", score: "4,2 / 5", fee100k: "$450 – $999", split: "80 %", maxFunded: "$300.000", api: "REST/WS + SDK" },
  { firm: "Breakout (Kraken)", score: "3,7 / 5", fee100k: "$330 – $800", split: "80 % (90 % add-on)", maxFunded: "$200.000", api: "Không" },
  { firm: "Hypernova", score: "3,5 / 5", fee100k: "$400 – $1.350", split: "80 %", maxFunded: "$300.000", api: "Không (UI)" },
  { firm: "Vest", score: "3,5 / 5", fee100k: "Max $50K ($850)", split: "70 – 95 %", maxFunded: "$50.000 / TK", api: "Không" },
  { firm: "My Funded Perps", score: "3,4 / 5", fee100k: "$360 – $870", split: "80 % (90 % add-on)", maxFunded: "$300.000", api: "Có" },
];

const CHANGELOG_ROWS = [
  { ver: "11/12 Max + BTC", date: "11/12/2026", change: "No-DLL ($91–$872), 160+ cặp Max, drop BTC 100x (100 suất), Christmas (10 % DT T12)." },
  { ver: "v1.0.6", date: "25/11/2026", change: "Thêm 1-Step Max: 10 % / 5 % static / 3 %, 40x index, 20x Gold, 10x Oil, 0,001 %/fill, cấm tin ±2p Funded." },
  { ver: "v1.0.5", date: "27/07/2026", change: "Daily Loss theo Start-of-Day Balance (00:00 UTC)." },
  { ver: "v1.0.4", date: "21/07/2026", change: "Neo Daily Loss vào max(Starting, Day-Start Balance)." },
  { ver: "v1.0.3", date: "29/06/2026", change: "Ra Turbo (9/3 %) và nâng trần Funded lên $300K." },
  { ver: "v1.0.2", date: "23/04/2026", change: "Cố định Daily Loss theo gốc (thay ở v1.0.4–v1.0.5)." },
  { ver: "v1.0.1", date: "25/02/2026", change: "Bỏ giới hạn mua nhiều gói cùng mệnh giá." },
  { ver: "v1.0", date: "25/02/2026", change: "Luật gốc: Static 6 %, Trailing 8 %, chia 80 %." },
];

const SOURCES = [
  { source: "Official Rulebook", date: "v1.0.6 · 15/12/2026", note: "propr.xyz/rules: 24 mục, bảng phí, Equity, KYC, 12 luật cấm." },
  { source: "Transparency API", date: "Live · 15/12/2026", note: "api.propr.xyz: DT $7,54M, payout $5,06M, pass 14,52 %, A/B-Book." },
  { source: "Max, BTC 100x & Xmas", date: "11–15/12/2026", note: "propr.xyz/max, /btc-100x (100 suất), /christmas ($56.791)." },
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
        kicker="Official Rulebook v1.0.6 · Transparency Audit 15/12/2026"
        icon={LayersIcon}
        themeColor="emerald"
        sourceUrl="https://www.propr.xyz/rules"
        sourceLabel="propr.xyz/rules"
        quote="“Hai giới hạn Equity (lỗ ngày và sụt giảm tối đa) là hai luật giao dịch duy nhất. Cách bạn giao dịch trong ranh giới đó hoàn toàn do bạn quyết định.”"
        author="Propr Official Rulebook · Section 14"
        date="v1.0.6 · Cập nhật Max & BTC 100x (11–15/12/2026)"
      />

      <ArticleKeyFacts items={KEY_FACTS} />

      {/* ============================================================ */}
      {/* SECTION 1: TỔNG QUAN PROPR & BẢN CHẤT PHÁP LÝ                */}
      {/* ============================================================ */}
      <ArticleSection
        id="tong-quan-propr"
        title="Propr là gì? Pháp nhân BVI và hạ tầng Hyperliquid"
        subtitle="Propr dùng bảng giá Hyperliquid để mở 160+ cặp 24/7, nhưng lệnh của đa số trader vẫn chạy trên sổ mô phỏng nội bộ."
        icon={SparklesIcon}
      >
        <ArticleParagraph lead>
          <strong>Propr</strong> (<code>propr.xyz</code>) ra mắt ngày 14/04/2026 sau khi công bố bộ luật v1.0 vào 25/02/2026. Quỹ xây dựng hợp đồng tương lai vĩnh cửu trên thanh khoản <strong>Hyperliquid</strong> (HIP-3/Perp), mở hơn 160 cặp 24/7 gồm crypto, chỉ số Mỹ, vàng, dầu, FX, cổ phiếu (NVDA, TSLA, AAPL) và mã pre-IPO (OpenAI, SpaceX).
        </ArticleParagraph>

        <ArticleParagraph>
          Pháp nhân: <strong>Propr Limited</strong> (BVI Reg. No. <code>2211330</code>, Trinity Chambers, Road Town, Tortola). CEO Louis Regis; đội ngũ xuất thân Credit Suisse, Rothschild &amp; Co, top 10 ByBit WSOT; nhận hậu thuẫn SwissBorg (&gt;1M người dùng, $2 tỷ AUM).
        </ArticleParagraph>

        <ArticleCallout
          variant="warning"
          title="4 giới hạn pháp lý tại Disclosures và /facts"
          icon={AlertTriangleIcon}
        >
          <ArticleList spacing="tight">
            <li>100 % tài khoản (Challenge và Funded) là mô phỏng (Simulated).</li>
            <li>Không phải broker; không được BVI FSC hay cơ quan tài chính nào cấp phép.</li>
            <li>Không “fully onchain”: đa số lệnh ghi B-Book; chỉ A-Book/Hedge, dự trữ và payout USDC nằm trên chuỗi.</li>
            <li>Khoản rút là thưởng hiệu suất (performance-based reward), không phải lợi tức đầu tư.</li>
          </ArticleList>
        </ArticleCallout>
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 2: SỐ LIỆU TỪ TRANSPARENCY DASHBOARD                */}
      {/* ============================================================ */}
      <ArticleSection
        id="so-lieu-transparency"
        title="Số liệu thực từ Transparency Dashboard (15/12/2026)"
        subtitle="Đối chiếu doanh thu, payout và ví dự trữ công khai sau 8 tháng vận hành."
        icon={BarChart3Icon}
      >
        <ArticleParagraph>
          Khác với quỹ đóng giấu sổ sách, Propr mở API Transparency cập nhật doanh thu, chi trả, tỷ lệ đậu, tuổi thọ tài khoản và tỷ trọng A-Book/B-Book. Bảng dưới chốt số liệu trực tiếp ngày 15/12/2026.
        </ArticleParagraph>

        <ArticleCard className="p-0 overflow-hidden">
          <Table density="comfortable" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Chỉ số (Live 15/12/2026)</Table.Head>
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
          title="Dòng tiền vượt $5,06M Payout nhưng Reserve còn $390,5K"
          icon={TrendingUpIcon}
        >
          Tỷ lệ payout/revenue tăng từ 65,2 % lên <strong>67,1 %</strong> ($5,06M / $7,54M), lãi gộp $1,97M sau affiliate. Hai điểm cần theo dõi: dự trữ nóng giảm từ $547,3K còn $390.533 (~12 ngày payout ở mức ~$990K/tháng, ~$33K/ngày), và thời gian trả trung vị 7 ngày giãn từ 2h 58m lên 9h 56m (dưới cam kết 24h). Propr Christmas (10 % doanh thu T12, quay số T1/2027) đạt $56.791 tính tới 15/12.
        </ArticleCallout>
      </ArticleSection>

      <ArticleDivider />

      {/* ============================================================ */}
      {/* SECTION 3: 5 GÓI CHALLENGE & SIMULATOR                       */}
      {/* ============================================================ */}
      <ArticleSection
        id="nam-goi-challenge"
        title="5 gói Challenge & bộ mô phỏng thông số"
        subtitle="Từ Turbo $25 đến 1-Step Max 40x tùy chọn No-DLL: 91,6 % lượng vốn đang thi dồn về các gói 1-Step."
        icon={CalculatorIcon}
      >
        <ArticleParagraph>
          Rulebook v1.0.6 có 4 gói cơ bản ($5K–$200K) và <strong>1-Step Max</strong> ($5K–$50K). Từ 11/12/2026, Max mở toàn bộ 160+ cặp và thêm tùy chọn <strong>No-DLL</strong> (tắt lỗ ngày).
        </ArticleParagraph>

        {/* Interactive Challenge Simulator */}
        <ArticleCard variant="emerald" className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-subtle pb-4">
            <div>
              <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-muted-foreground">
                Mô phỏng thông số · Rulebook v1.0.6 + Max No-DLL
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
              <span className="text-muted-foreground"> · {plan.marketsNote}</span>
            </div>
            <div className="font-mono text-xs shrink-0">
              Pass rate thực tế: <span className="font-semibold text-primary">{plan.passRate}</span>
            </div>
          </div>
        </ArticleCard>

        <ArticleSubheading badge="3.1" title="Bảng phí 4 gói chuẩn và thông số 1-Step Max" />

        <ArticleParagraph>
          Bảng dưới đối chiếu mức phí một lần (không hoàn lại sau kích hoạt) trên 6 quy mô vốn của 4 gói tiêu chuẩn.
        </ArticleParagraph>

        <ArticleCard className="p-0 overflow-hidden">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Quy mô</Table.Head>
                <Table.Head>Classic 1-Step (10/3/6 static)</Table.Head>
                <Table.Head>Turbo 1-Step (9/3/3 static)</Table.Head>
                <Table.Head>Pro 1-Step (12/3/5 static)</Table.Head>
                <Table.Head>Classic 2-Step (5→10/5/8 trail)</Table.Head>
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
          1-Step Max giữ 40x S&amp;P 500/Nasdaq, 20x Gold, 10x Oil cả cuối tuần (phí 0,001 %/fill, exposure 40x), kèm 160+ cặp chuẩn. Target 10 %, Static DD 5 %, chọn lúc mua (không đổi sau): Daily 3 % ($49/$95/$249/$495; mã <code>MAX4</code> giảm 25 %/4 gói) hoặc No-DLL ($91/$177/$438/$872).
        </ArticleParagraph>

        <ArticleCallout
          variant="info"
          title="Drop thử nghiệm tháng 12: BTC 100x (100 suất)"
          icon={ZapIcon}
        >
          Tối đa 1 suất/người: Starter $5K ($35), Core $10K ($65), Pro $25K ($159), Elite $50K ($319). Thông số: 100x BTC-PERP (1 % margin), Target 18 %, Daily 6 %, Static DD 6 %, phí 0,03 %/fill (chặn lệnh nếu phí khứ hồi vượt room). Đóng lệnh ±5 phút tin vĩ mô Mỹ (CPI, PPI, NFP, PCE, GDP, FOMC); chia 90 % (2 % đầu) xuống 10 %, trần 25 % vốn ($1.250–$12.500).
        </ArticleCallout>
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 4: HAI GIỚI HẠN EQUITY & DRAWDOWN                    */}
      {/* ============================================================ */}
      <ArticleSection
        id="hai-gioi-han-equity"
        title="Max Daily Loss (v1.0.5) và Static vs. Trailing Drawdown"
        subtitle="Hai sàn đều quét theo Equity gồm lãi/lỗ thả nổi và đóng cứng ngay khi chạm ngưỡng."
        icon={ShieldAlertIcon}
      >
        <ArticleParagraph>
          Cả vòng thi lẫn vòng Funded đều áp dụng <code>Equity = Balance + Unrealized P&amp;L</code>. Chỉ cần Equity chạm một trong hai sàn trong tích tắc, hệ thống lập tức đóng lệnh và khóa tài khoản (không soft breach, không reset có phí). Chiều ngược lại, Performance Target cũng xét theo Equity nên lệnh đang lãi chạm mục tiêu sẽ tự đậu ngay.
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
              2-Step $100K (5 %): mở ngày $100K có hạn mức $5.000 (sàn $95K). Chốt lỗ về $90K, ngày sau co còn $4.500 (sàn $85,5K); chốt lời lên $105K nở lên $5.250 (lãi nổi +$5K chưa chốt qua 00:00 UTC không tính).
            </p>
          </div>
        </ArticleCallout>

        <ArticleSubheading badge="4.2" title="Static 1-Step vs. Trailing HWM 2-Step" />

        <ArticleParagraph>
          Bốn biến thể 1-Step dùng <strong>Static Drawdown</strong> khóa chết từ đầu (Classic $50K sàn $47K; lên $60K đệm đạt $13K, vẫn chịu Daily 3 %). Classic 2-Step dùng <strong>Trailing HWM 8 %</strong> tính cả lãi nổi, dừng tại vốn gốc. Xem 4 bước dưới:
        </ArticleParagraph>

        <ArticleCard className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-subtle pb-3">
            <div className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
              Trailing HWM · 2-Step $100.000 (8 % = $8.000)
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

      {/* ============================================================ */}
      {/* SECTION 5: TỶ LỆ ĐẬU & TUỔI THỌ TÀI KHOẢN                   */}
      {/* ============================================================ */}
      <ArticleSection
        id="ty-le-dau-va-tuoi-tho"
        title="Pass rate 14,52 % và lý do 63 % tài khoản kết thúc sớm"
        subtitle="Không có giới hạn thời gian hay Consistency, nhưng tuổi thọ trung vị vẫn chỉ 1,32 ngày."
        icon={ActivityIcon}
      >
        <ArticleParagraph>
          Trên 51.281 lượt thi trả phí, Propr ghi nhận 7.446 lượt đậu (14,52 %). Hai biểu đồ dưới trích từ API <code>v1/stats/challenges/pass-rates</code> và <code>v1/stats/accounts/lifespan</code> ngày 15/12/2026.
        </ArticleParagraph>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <ArticleCard className="space-y-4">
            <div className="space-y-1">
              <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-muted-foreground">
                Pass Rate theo gói · 15/12/2026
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
                Lifespan · Trung vị 1,32 ngày · TB 8,82 ngày
              </div>
              <h4 className="font-serif text-lg font-semibold text-foreground">
                Tuổi thọ tài khoản trước khi kết thúc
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
          alt="Hành lang lọc sinh tồn của tài khoản prop firm: phần lớn tắt sớm ở 3 cổng đầu"
          caption="63 % tài khoản kết thúc trong 1–3 ngày đầu (riêng Turbo $25K trung vị chỉ 0,52 ngày, khoảng 76 % xong trong 1–3 ngày)."
        />

        <ArticleParagraph>
          Hai nguyên nhân kéo tuổi thọ trung vị về 1,32 ngày: thiếu Consistency Rule khiến nhiều trader mua Turbo rẻ ($25–$125) rồi vào lệnh lớn ngay ngày đầu, và trên Turbo 1-Step mức Max DD (3 %) bằng đúng Daily Loss (3 %) nên một cú trượt 3 % là hết luôn cơ hội gỡ.
        </ArticleParagraph>
      </ArticleSection>

      <ArticleDivider />

      {/* ============================================================ */}
      {/* SECTION 6: PAYOUT, KYC & BẪY FULL PROFIT SWEEP               */}
      {/* ============================================================ */}
      <ArticleSection
        id="payout-va-bay-sweep"
        title="Rút tiền USDC 80 %, tốc độ 9h 56m và Full Profit Sweep"
        subtitle="Rút on-demand từ $20 và nhận tiền trong ngày, nhưng mỗi lần rút đều quét sạch 100 % lãi làm đệm."
        icon={CoinsIcon}
      >
        <ArticleParagraph>
          Ở vòng Funded, mọi gói chính hưởng chung mức chia <strong>80 % cho trader</strong> (trừ BTC 100x bậc thang 90 %→10 %). Bạn rút on-demand từ $20, không giới hạn số lần, không phí rút, nhận USDC onchain trong 24 giờ. Trong 7 ngày qua (347 lệnh tính tới 15/12/2026), thời gian trung vị là 9h 56m (trung bình 10,33 giờ).
        </ArticleParagraph>

        <ArticleCallout
          variant="warning"
          title="Cơ chế Full Profit Sweep: Không cho rút một phần"
          icon={ShieldAlertIcon}
        >
          Mục 11: <code>Payout = (Current Balance − Starting Balance) × 0,80</code>. Đóng mọi lệnh/lệnh chờ trước khi rút. Ví dụ Classic 1-Step $50K lên $56K (+$6K): nhận $4.800 USDC (80 %), Propr giữ $1.200; Balance về $50K, sàn DD về $47K (đệm giảm từ $9K về $3K / 6 %).
        </ArticleCallout>

        <ArticleSubheading badge="6.1" title="KYC, quốc gia hạn chế và trần vốn $300.000" />

        <ArticleParagraph>
          Theo Mục 16 và Mục 17 của Rulebook, ba quy tắc hành chính chính cần nắm trước khi giao dịch:
        </ArticleParagraph>

        <ArticleList>
          <li>KYC chỉ bắt buộc sau khi đậu để mở Funded và rút: CCCD/Hộ chiếu + selfie, không đòi hóa đơn địa chỉ trừ rà soát riêng (3.730 hồ sơ duyệt).</li>
          <li>Phục vụ 160+ quốc gia gồm Việt Nam, Mỹ, Anh; cấm 31 vùng (kể cả VPN), tiêu biểu gồm Nga, Belarus, Iran, Triều Tiên, Cuba, Venezuela, Myanmar, Pakistan, Nigeria, Crimea/Donetsk/Luhansk...</li>
          <li>Trần gộp mỗi cá nhân: $200.000 Challenge và $300.000 Funded cùng lúc.</li>
        </ArticleList>
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 7: ĐÒN BẨY, THỊ TRƯỜNG & PHÍ GIAO DỊCH                */}
      {/* ============================================================ */}
      <ArticleSection
        id="don-bay-va-thi-truong"
        title="Đòn bẩy 160+ thị trường 24/7, 1-Step Max 40x và phí"
        subtitle="Gần $40 tỷ USD khối lượng tập trung vào 8 tài sản đầu bảng, không có phí duy trì tháng."
        icon={ZapIcon}
      >
        <ArticleParagraph>
          Propr niêm yết các hợp đồng perpetual trên Hyperliquid có Open Interest trên $1M (160+ mã). Bảng dưới phân tầng đòn bẩy theo Mục 12 giữa 4 gói chuẩn và 1-Step Max.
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

        <ArticleCard className="space-y-4">
          <div className="space-y-1">
            <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-muted-foreground">
              Tổng khối lượng $39,98 tỷ USD (775.460 lệnh)
            </div>
            <h4 className="font-serif text-lg font-semibold text-foreground">
              Top 8 tài sản chiếm hơn 83 % thanh khoản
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
          <strong>XYZ100 (Nasdaq-100)</strong> đạt $5,83 tỷ (14,59 %), vượt ETH ($5,15 tỷ) ở vị trí #2; GOLD #4 ($4,00 tỷ), SP500 #8 ($0,94 tỷ). Phí gói chuẩn theo Hyperliquid (không markup), Max 0,001 %/fill (chỉ số/vàng/dầu), BTC 100x 0,03 %/fill, không phí ẩn. API (REST/WS + SDK, quỹ $1M Builders Grant) có &gt;2.000 user, 300+ bot/agent.
        </ArticleParagraph>
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 8: ĐƯỢC PHÉP VS. BỊ CẤM (ANTI-FARMING)               */}
      {/* ============================================================ */}
      <ArticleSection
        id="duoc-phep-va-bi-cam"
        title="8 nhóm tự do giao dịch vs. 12 hành vi bị cấm"
        subtitle="Thoải mái ở phương pháp vào lệnh, nhưng kiểm soát chặt gian lận và trùng lặp IP/thiết bị."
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
                Không bị hạn chế (Mục 14)
              </h4>
            </div>
            <ArticleList spacing="tight" className="text-xs sm:text-[13px]">
              {ALLOWED_FREEDOMS.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ArticleList>
          </ArticleCard>

          <ArticleCard variant="red" className="space-y-3">
            <div className="flex items-center gap-2">
              <ShieldAlertIcon className="size-4 text-bear shrink-0" />
              <h4 className="font-serif text-base sm:text-lg font-semibold text-foreground">
                12 hành vi Anti-Farming bị cấm (Mục 15)
              </h4>
            </div>
            <ArticleList ordered spacing="tight" className="text-xs sm:text-[13px]">
              {PROHIBITED_CONDUCT.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ArticleList>
          </ArticleCard>
        </div>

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

      {/* ============================================================ */}
      {/* SECTION 9: MÔ HÌNH A-BOOK / B-BOOK & SO SÁNH 2026            */}
      {/* ============================================================ */}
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
          Mục 19 tự thừa nhận 4 xung đột lợi ích: ở B-Book lợi nhuận quỹ ngược chiều trader; quỹ thu phí mỗi lần mua lại nên có động cơ giữ độ khó bài thi; rebate bên thứ ba không chia cho trader; và quyết định hedge không phải lúc nào cũng khớp lợi ích từng cá nhân.
        </ArticleParagraph>

        <ArticleSubheading badge="9.1" title="Đối chiếu các quỹ Perps Prop năm 2026" />

        <ArticleParagraph>
          Nghiên cứu 9 quỹ (26/11/2026) do CMO Propr tự công bố (chấm 4,2/5). Thế mạnh đối thủ: Breakout (&gt;$80M payout, Turbo $5K giá $20, Trustpilot 4,7/5); Hypernova trả USDC tính bằng giây (trần $10K/ngày beta); Vest có 50x Nasdaq ngày thường, 0 % maker.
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

      {/* ============================================================ */}
      {/* SECTION 10: CHECKLIST THỰC CHIẾN, CHANGELOG & NGUỒN          */}
      {/* ============================================================ */}
      <ArticleSection
        id="checklist-va-nguon"
        title="Checklist thực chiến, Changelog và nguồn kiểm chứng"
        subtitle="Ba nguyên tắc để giảm rủi ro cháy sớm và tránh khóa tài khoản vì lỗi vận hành."
        icon={BookOpenIcon}
      >
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <ArticlePillarCard
            pillarNumber={1}
            title="Chọn Classic 1-Step trước Turbo và 2-Step"
            badgeColor="emerald"
          >
            Hệ số Target/MaxDD của Classic 1-Step là 1,67x (10 % / 6 % static), dễ thở hơn Turbo (3,00x) và tránh HWM Trailing theo lãi nổi của 2-Step (pass rate 7,36 %).
          </ArticlePillarCard>

          <ArticlePillarCard
            pillarNumber={2}
            title="Canh 07:00 sáng VN và tách IP/thiết bị"
            badgeColor="amber"
          >
            Daily Loss reset lúc 00:00 UTC (07:00 VN) theo Start-of-Day Balance (hoặc chọn Max No-DLL). Tách mạng Wi-Fi/máy nếu ở chung, tránh ±2 phút tin mạnh trên Funded Max (±5 phút BTC 100x).
          </ArticlePillarCard>

          <ArticlePillarCard
            pillarNumber={3}
            title="Lên kế hoạch trước Full Profit Sweep"
            badgeColor="blue"
          >
            Rút tiền sẽ quét 100 % lãi và đưa sàn về sát gốc. Hoặc rút đều để thu hồi phí, hoặc giữ đệm +4–6 % rồi hạ size sau lần rút đầu.
          </ArticlePillarCard>
        </div>

        <ArticleSubheading badge="10.1" title="Changelog công khai (v1.0 → 12/2026)" />

        <ArticleParagraph>
          Mục 24 ghi rõ từng lần đổi luật kèm ngày hiệu lực và cam kết không áp dụng hồi tố cho tài khoản đang mở.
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
