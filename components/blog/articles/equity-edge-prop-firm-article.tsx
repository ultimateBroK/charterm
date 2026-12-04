"use client";

import { useState } from "react";
import {
  AlertTriangleIcon,
  BarChart3Icon,
  BookOpenIcon,
  Building2Icon,
  CalculatorIcon,
  ClockIcon,
  CoinsIcon,
  LayersIcon,
  ShieldAlertIcon,
  ShieldCheckIcon,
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
import { EquityEdgeDrawdownMechanicsChart } from "../diagrams/charts/equity-edge-drawdown-mechanics-chart";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { Table } from "@/components/panelui/table";

const SECTIONS: BlogSectionItem[] = [
  {
    id: "tong-quan-phap-ly",
    label: "Equity Edge là gì? Pháp nhân Saint Lucia #2025-00306, Chi phí & Biểu phí 2026",
    icon: Building2Icon,
    cat: "Tổng quan & Pháp lý",
  },
  {
    id: "so-lieu-va-due-diligence",
    label: "Kiểm chứng Độc lập: Số liệu công bố, Trustpilot, PropFirmMatch & Forex Peace Army",
    icon: BarChart3Icon,
    cat: "Due Diligence",
  },
  {
    id: "ma-tran-7-mo-hinh",
    label: "Giải mã 7 Mô hình Cấp vốn (Legacy, Swift, Flagship & Instant) & Hệ số Áp lực",
    icon: LayersIcon,
    cat: "Cấu trúc sản phẩm",
  },
  {
    id: "giai-phau-drawdown-va-reset",
    label: "Cơ chế Drawdown (Static vs. Trailing Equity HWM) & Mốc Reset 22:00 giờ Anh",
    icon: ShieldCheckIcon,
    cat: "Quản trị rủi ro",
  },
  {
    id: "bo-mo-phong-payout-va-consistency",
    label: "Bộ 5 Luật Instant (Consistency 15%, Buffer 3%) & Bộ mô phỏng Rút tiền tương tác",
    icon: CalculatorIcon,
    cat: "Payout & Mô phỏng",
  },
  {
    id: "luat-tin-tuc-va-2-phut",
    label: "Luật Tin tức (±2p / ±5p / ±8p), Luật Thời lượng > 2 Phút & Ngưỡng Reset 25%",
    icon: ClockIcon,
    cat: "Luật khớp lệnh",
  },
  {
    id: "luat-hanh-vi-va-vung-xam",
    label: "Chiến lược bị cấm, Bẫy Gap Trading 2h cuối tuần, IP & Vùng xám xét duyệt",
    icon: ShieldAlertIcon,
    cat: "Luật hành vi",
  },
  {
    id: "scaling-plan-va-don-bay",
    label: "Lộ trình Scaling Plan (Level 1 -> VIP $2M) & Bản đồ Đòn bẩy theo Nhóm Tài sản",
    icon: CoinsIcon,
    cat: "Scaling & Đòn bẩy",
  },
  {
    id: "ket-luan-checklist-va-nguon",
    label: "Khuyến nghị thực chiến, Checklist 7 bước cho Trader Việt & Nguồn gốc kiểm chứng",
    icon: BookOpenIcon,
    cat: "Tổng kết & Nguồn",
  },
];

/* ------------------------------------------------------------------ */
/* Verified Primary Data (equityedge.io official docs & 12/2026 audit)*/
/* ------------------------------------------------------------------ */

const KPI_CARDS = [
  {
    value: "$1M+ / 280K+",
    label: "Tổng payout (> $1M) và quy mô cộng đồng (> 280.000 trader tại 160+ quốc gia) do Equity Edge tự công bố",
  },
  {
    value: "80% -> 90%",
    label: "Tỷ lệ chia lời khởi điểm 80% trên 1-Step/2-Step (lên 90% ở VIP); gói Instant nhận 90% ngay từ kỳ rút đầu",
  },
  {
    value: "14N / 48h",
    label: "Chu kỳ rút mỗi 14 ngày lịch (gửi trước 17:00 UK); mục tiêu xử lý trong 48 giờ làm việc qua Bank Wire/Crypto",
  },
  {
    value: "$500K Cap",
    label: "Hạn mức vốn hoạt động tối đa gồm $200.000 tài khoản Funded (Challenge) cộng thêm $300.000 gói Instant",
  },
  {
    value: "4,2/5 · Unlisted",
    label: "Trustpilot ~3.000 review (~20–22% 1 sao); chưa phải đối tác xác minh trên PropFirmMatch; FPA 1,0/5",
  },
];

const DUE_DILIGENCE_ROWS = [
  {
    item: "Pháp nhân & Trụ sở đăng ký",
    data: "Equity Edge Ltd · Saint Lucia #2025-00306",
    audit: "Đăng ký tại Ground Floor, The Sotheby Building, Rodney Village, Rodney Bay, Gros-Islet, Saint Lucia. Khởi lập 02/2024 (đồng sáng lập Berkay), trước đây vận hành qua tên miền equityedge.co.uk (Equity Edge Analytics Limited).",
  },
  {
    item: "Bản chất tài khoản & Hoàn phí",
    data: "100% môi trường mô phỏng · Không hoàn phí thi",
    audit: "Chân trang chính thức khẳng định phí thi là participation fee cho hạ tầng đánh giá mô phỏng, không phải tiền ký quỹ khách hàng và không hoàn lại (All sales are final) ngay cả khi đậu quỹ.",
  },
  {
    item: "Hồ sơ Trustpilot (equityedge.io)",
    data: "4,2/5 (~3.000 review quốc tế) · 3,5/5 cục bộ",
    audit: "Phân cực rõ rệt: nhiều người khen giá đầu vào thấp, dashboard dễ dùng và đội ngũ phản hồi 86%–92% đánh giá tiêu cực; nhưng ~20%–22% đánh giá 1 sao phản ánh chậm chi trả hoặc từ chối payout vì luật tin, nhất quán 15% hoặc gambling.",
  },
  {
    item: "PropFirmMatch & Forex Peace Army",
    data: "PFM: Unlisted (83 review · 4,0–4,4/5) · FPA: 1,0/5 (12 review)",
    audit: "Chưa vượt qua bộ lọc đối tác xác minh của PropFirmMatch (nhóm ~70 quỹ có lịch sử kiểm chứng). Trên FPA ghi nhận tranh chấp payout từ giai đoạn chuyển đổi tên miền equityedge.co.uk -> equityedge.io.",
  },
  {
    item: "Minh bạch thống kê Payout",
    data: "Chưa có kiểm toán bên thứ ba",
    audit: "Trang chủ công bố cột mốc > $1M payout nhưng không xuất bản tỷ lệ duyệt/từ chối rút tiền hay dữ liệu xác thực thời gian thực qua nền tảng độc lập.",
  },
];

const SEVEN_MODELS_ROWS = [
  {
    model: "1-Step Legacy",
    target: "10%",
    daily: "4%",
    maxDd: "6% (Trailing)",
    pressure: "1,67x",
    minDays: "2 ngày",
    news: "±2 phút (Thi & Funded)",
    weekend: "Có*",
  },
  {
    model: "1-Step Swift",
    target: "8%",
    daily: "3%",
    maxDd: "5% (Trailing)",
    pressure: "1,60x",
    minDays: "2 ngày",
    news: "±2 phút (Thi & Funded)",
    weekend: "Có*",
  },
  {
    model: "1-Step Flagship",
    target: "10%",
    daily: "4%",
    maxDd: "6% (Trailing)",
    pressure: "1,67x",
    minDays: "2 ngày",
    news: "Thi: Miễn · Funded: ±5p",
    weekend: "Có*",
  },
  {
    model: "2-Step Legacy",
    target: "10% / 5%",
    daily: "5%",
    maxDd: "10% (Static)",
    pressure: "1,00x",
    minDays: "2 ngày / vòng",
    news: "±2 phút (Thi & Funded)",
    weekend: "Có*",
  },
  {
    model: "2-Step Swift",
    target: "8% / 5%",
    daily: "4%",
    maxDd: "8% (Static)",
    pressure: "1,00x",
    minDays: "2 ngày / vòng",
    news: "±2 phút (Thi & Funded)",
    weekend: "Có*",
  },
  {
    model: "2-Step Flagship",
    target: "8% / 5%",
    daily: "4%",
    maxDd: "10% (Static)",
    pressure: "0,80x (Tối ưu)",
    minDays: "3 ngày / vòng",
    news: "Thi: Miễn · Funded: ±5p",
    weekend: "Có*",
  },
  {
    model: "Instant Account",
    target: "Buffer 3% + $125",
    daily: "3%",
    maxDd: "5% (Trailing)",
    pressure: "0,60x* (+15% Consist.)",
    minDays: "Không (Inact. 30N)",
    news: "±8 phút (Rất gắt)",
    weekend: "Cấm tuyệt đối",
  },
];

const PRICING_ROWS = [
  { size: "$2.500", oneStep: "~$14 – $24", twoStep: "~$23 – $25", comm: "$3/lot (Instant $6) · Indices $0", note: "Mức thử nghiệm hạ tầng & spread" },
  { size: "$5.000", oneStep: "~$18 – $29", twoStep: "~$29 – $32", comm: "$3/lot (Instant $6) · Indices $0", note: "Phù hợp kiểm thử payout vòng đầu" },
  { size: "$10.000", oneStep: "~$39 – $54", twoStep: "~$50 – $59", comm: "$3/lot (Instant $6) · Indices $0", note: "Phân khúc phổ biến cho trader mới" },
  { size: "$25.000", oneStep: "~$109 – $128", twoStep: "~$119 – $153", comm: "$3/lot (Instant $6) · Indices $0", note: "Cân bằng chi phí & lợi nhuận mục tiêu" },
  { size: "$50.000", oneStep: "~$239 – $278", twoStep: "~$239 – $296", comm: "$3/lot (Instant $6) · Indices $0", note: "Phân khúc trung cấp" },
  { size: "$100.000", oneStep: "~$379 – $526", twoStep: "~$379 – $549", comm: "$3/lot (Instant $6) · Indices $0", note: "Trần cộng dồn của Legacy + Swift" },
  { size: "$200.000", oneStep: "Chỉ mở Flagship", twoStep: "Chỉ mở Flagship", comm: "$3/lot (Instant $6) · Indices $0", note: "Trần tối đa Funded Challenge" },
  { size: "$300.000", oneStep: "—", twoStep: "—", comm: "$6/lot · Indices $0", note: "Độc quyền cho gói Instant Account" },
];

const LEVERAGE_ROWS = [
  { group: "2-Step Flagship", fx: "1:100", metals: "1:30", indices: "1:20", energies: "1:10", crypto: "1:2" },
  { group: "1-Step Flagship", fx: "1:50", metals: "1:10", indices: "1:10", energies: "1:10", crypto: "1:2" },
  { group: "2-Step Legacy", fx: "1:40", metals: "1:15", indices: "1:15", energies: "1:10", crypto: "1:2" },
  { group: "1-Step Legacy", fx: "1:40", metals: "1:10", indices: "1:10", energies: "1:10", crypto: "1:2" },
  { group: "1-Step & 2-Step Swift", fx: "1:30", metals: "1:10", indices: "1:10", energies: "1:10", crypto: "1:2" },
  { group: "Instant Account", fx: "1:30", metals: "1:10", indices: "1:10", energies: "1:10", crypto: "1:2" },
];

const SCALING_ROWS = [
  {
    tier: "Khởi đầu (Funded)",
    req: "Đậu vòng thi + Duyệt Risk (3 ngày) + KYC",
    capBoost: "100% vốn gốc",
    split: "80%",
    payoutCycle: "Mỗi 14 ngày",
    maxDd: "1S: 6% (Swift 5%) · 2S: 10% (Swift 8%)",
    dailyDd: "1S: 4% (Swift 3%) · 2S: 5%/4%",
  },
  {
    tier: "Level 1",
    req: "4 lần payout + tổng lợi nhuận 10%",
    capBoost: "+20% vốn ban đầu",
    split: "80%",
    payoutCycle: "Mỗi 14 ngày",
    maxDd: "1S: 7% (Swift 6%) · 2S: 11% (Swift 9%)",
    dailyDd: "Giữ nguyên mức khởi đầu",
  },
  {
    tier: "Level 2",
    req: "8 lần payout + tổng lợi nhuận 20%",
    capBoost: "+30% vốn ban đầu",
    split: "80%",
    payoutCycle: "Mỗi 14 ngày",
    maxDd: "1S: 8% (Swift 7%) · 2S: 12% (Swift 10%)",
    dailyDd: "1S: 5% (Swift 4%) · 2S: 6%/5%",
  },
  {
    tier: "Level 3",
    req: "12 lần payout + tổng lợi nhuận 30%",
    capBoost: "+40% vốn ban đầu",
    split: "80%",
    payoutCycle: "Mỗi 14 ngày",
    maxDd: "1S: 9% (Swift 8%) · 2S: 13% (Swift 11%)",
    dailyDd: "Giữ nguyên bậc Level 2",
  },
  {
    tier: "VIP Spot",
    req: "16 lần payout + tổng lợi nhuận 40%",
    capBoost: "x2 vốn gốc (tiềm năng tối đa $2.000.000)",
    split: "90%",
    payoutCycle: "On-Demand (Rút theo yêu cầu)",
    maxDd: "1S: 10% (Swift 9%) · 2S: 14% (Swift 11%)",
    dailyDd: "1S: 6% (Swift 5%) · 2S: 7%/6%",
  },
];

const PROHIBITED_ROWS = [
  {
    rule: "Cấm EA & Trade Copier",
    detail: "Không cho phép dùng Expert Advisors (EA), signal bot hay trade copier trên tài khoản Funded/Instant.",
    penalty: "Từ chối đánh giá, hủy payout và đóng tài khoản.",
  },
  {
    rule: "Gap Trading (2 giờ cuối thứ Sáu)",
    detail: "Mở lệnh trong 2 giờ cuối trước giờ đóng cửa rồi giữ xuyên kỳ nghỉ kéo dài trên 2 giờ (dù 1-Step/2-Step cho giữ qua tuần).",
    penalty: "Từ chối payout, từ chối hợp đồng hoặc chấm dứt tài khoản.",
  },
  {
    rule: "One-Sided Betting (Đặt cược 1 chiều)",
    detail: "Đóng lệnh rồi liên tục mở lại cùng chiều trên cùng một mã. Quỹ chỉ chấp nhận tối đa 1 lần re-entry cùng chiều.",
    penalty: "Xóa lợi nhuận và/hoặc chấm dứt tài khoản.",
  },
  {
    rule: "Impulsive Decision Making (Cảm tính)",
    detail: "Đảo chiều Mua–Bán liên tục, giao dịch trả thù (revenge), FOMO không có kế hoạch và hành vi dời Stop-Loss ra xa hơn để né cắt lỗ.",
    penalty: "Gắn cờ kiểm tra rủi ro, khấu trừ hoặc chấm dứt tài khoản.",
  },
  {
    rule: "Full Porting, Martingale & Spamming",
    detail: "Rủi ro gần chạm hết Daily DD trong 1 lệnh (hoặc tách nhỏ nhiều lệnh để lách), gấp thếp sau thua, bấm liên tiếp nhiều lệnh nhỏ cách nhau vài giây.",
    penalty: "Hard breach hoặc hủy toàn bộ quyền rút tiền.",
  },
  {
    rule: "Hedging, Reverse & Copy Trading",
    detail: "Cấm đối ứng Mua/Bán trên cùng mã (kể cả lệch giờ giữa 2 tài khoản). Copy trading chỉ cho tối đa 2 tài khoản Challenge; cấm tuyệt đối trên Instant.",
    penalty: "Từ chối payout, tịch thu lợi nhuận và đóng toàn bộ tài khoản liên quan.",
  },
];

const SOURCES = [
  {
    source: "Trang chủ & Pháp nhân",
    url: "equityedge.io · equityedge.io/about · equityedge.io/funded",
    scope: "Pháp nhân Equity Edge Ltd (Saint Lucia #2025-00306), số liệu công bố >$1M / 280K+ trader, miễn trừ pháp lý & khu vực hạn chế",
  },
  {
    source: "Bộ luật Giao dịch Gốc (Mục 1–13)",
    url: "equityedge.io/trading-rules/trading-rules-and-guidelines",
    scope: "Thông số 7 mô hình, giờ reset 22:00 UK, ví dụ Trailing DD, hạn mức $200K/$300K, IP matching, không hoàn phí & bảng đòn bẩy 5 nhóm tài sản",
  },
  {
    source: "Luật Tin tức & Thời lượng 2 Phút",
    url: "equityedge.io/trading-rules/news-trading · .../2-minute-average-trade-duration-rule",
    scope: "Khung cấm ±2p / ±5p / ±8p, tin USD khoá mọi cặp, quy tắc bài phát biểu, ngưỡng khấu trừ & reset tài khoản 25%",
  },
  {
    source: "Luật Instant & Scaling Plan",
    url: "equityedge.io/instant-accounts/performance-consistency-rules · .../scaling-plan",
    scope: "Consistency 15% (4 ví dụ), Buffer 3%, tối thiểu $125, Biggest Loss <= Biggest Win, 30-Day Inactivity & lộ trình 4 bậc VIP $2M",
  },
  {
    source: "Chiến lược bị cấm & Hoa hồng",
    url: "equityedge.io/funded-traders/prohibited-strategies-on-funded-accounts · .../commission-fees",
    scope: "Gap Trading 2h, One-Sided Betting, Impulsive Decision Making (dời SL), EA/Copy policy & bảng phí $3/$6/lot",
  },
  {
    source: "Kiểm chứng Cộng đồng Độc lập",
    url: "trustpilot.com/review/equityedge.io · propfirmmatch.com/unlisted-prop-firms/equity-edge",
    scope: "Điểm Trustpilot 4,2/5 (~3K review; 3,5/5 cục bộ), tỷ lệ phản hồi 86%–92%, trạng thái Unlisted trên PFM và đánh giá trên Forex Peace Army",
  },
];

/* ------------------------------------------------------------------ */
/* Interactive Drawdown & 15% Consistency Simulator ($100K models)    */
/* ------------------------------------------------------------------ */

type SimModelId = "2step-flagship" | "1step-legacy" | "instant-100k";
type SimScenarioId = "steady" | "big-day" | "floating-pullback";

const SIM_MODELS: {
  id: SimModelId;
  name: string;
  splitPct: number;
  ddType: "Static" | "Trailing";
  maxDdPct: number;
  dailyDdPct: number;
  commission: string;
  newsWindow: string;
}[] = [
  {
    id: "2step-flagship",
    name: "2-Step Flagship ($100K)",
    splitPct: 80,
    ddType: "Static",
    maxDdPct: 10,
    dailyDdPct: 4,
    commission: "$3 / lot (Indices $0)",
    newsWindow: "±5 phút (Thi: Miễn)",
  },
  {
    id: "1step-legacy",
    name: "1-Step Legacy ($100K)",
    splitPct: 80,
    ddType: "Trailing",
    maxDdPct: 6,
    dailyDdPct: 4,
    commission: "$3 / lot (Indices $0)",
    newsWindow: "±2 phút (Thi & Funded)",
  },
  {
    id: "instant-100k",
    name: "Instant Account ($100K)",
    splitPct: 90,
    ddType: "Trailing",
    maxDdPct: 5,
    dailyDdPct: 3,
    commission: "$6 / lot (Indices $0)",
    newsWindow: "±8 phút + Cấm qua tuần",
  },
];

const SIM_SCENARIOS: {
  id: SimScenarioId;
  label: string;
  desc: string;
  peakEquity: number;
  endingEquity: number;
  bestDayProfit: number;
  totalNetProfit: number;
}[] = [
  {
    id: "steady",
    label: "Kịch bản 1: Lãi đều 8 ngày (+$5.000)",
    desc: "Đỉnh Equity $105.000, chốt lời gọn $105.000; ngày thắng lớn nhất chỉ $700 (14% tổng lãi).",
    peakEquity: 105000,
    endingEquity: 105000,
    bestDayProfit: 700,
    totalNetProfit: 5000,
  },
  {
    id: "big-day",
    label: "Kịch bản 2: Một ngày ăn lớn +$1.500 (Tổng +$5.000)",
    desc: "Tổng lãi ròng +$5.000 nhưng có 1 ngày ăn đậm $1.500 (chiếm 30% tổng lãi — vi phạm mốc 15%).",
    peakEquity: 105000,
    endingEquity: 105000,
    bestDayProfit: 1500,
    totalNetProfit: 5000,
  },
  {
    id: "floating-pullback",
    label: "Kịch bản 3: Thả nổi đỉnh $109K rồi hồi về $102K",
    desc: "Lệnh từng lời thả nổi +$9.000 ($109.000) nhưng không chốt, giá đảo chiều kéo Equity về $102.000.",
    peakEquity: 109000,
    endingEquity: 102000,
    bestDayProfit: 900,
    totalNetProfit: 2000,
  },
];

function formatUsd(n: number): string {
  return `$${Math.round(n).toLocaleString("en-US")}`;
}

export function EquityEdgePropFirmArticle() {
  const [selectedModelId, setSelectedModelId] = useState<SimModelId>("instant-100k");
  const [selectedScenarioId, setSelectedScenarioId] = useState<SimScenarioId>("big-day");

  const model = SIM_MODELS.find((m) => m.id === selectedModelId) ?? SIM_MODELS[2]!;
  const scenario = SIM_SCENARIOS.find((s) => s.id === selectedScenarioId) ?? SIM_SCENARIOS[1]!;

  const baseCapital = 100000;
  const lossFloor =
    model.ddType === "Static"
      ? baseCapital * (1 - model.maxDdPct / 100)
      : Math.round(scenario.peakEquity * (1 - model.maxDdPct / 100));
  const isBreached = scenario.endingEquity <= lossFloor;
  const remainingBuffer = Math.max(0, scenario.endingEquity - lossFloor);

  const isInstant = model.id === "instant-100k";
  const safetyBufferUsd = isInstant ? 3000 : 0; // 3% buffer on $100K Instant
  const minInstantTotal = 3125; // $3,000 + $125
  const reqProfitByConsistency = isInstant ? Math.ceil(scenario.bestDayProfit / 0.15) : 0;
  const consistencyRatioPct =
    scenario.totalNetProfit > 0 ? Math.round((scenario.bestDayProfit / scenario.totalNetProfit) * 100) : 0;

  let statusLabel = "Đủ điều kiện rút tiền";
  let statusVariant: "success" | "warning" | "danger" = "success";
  let netPayoutUsd = 0;
  let explanation = "";

  if (isBreached) {
    statusLabel = "HARD BREACH — CHÁY TÀI KHOẢN";
    statusVariant = "danger";
    netPayoutUsd = 0;
    explanation = `Sàn ${model.ddType} ${model.maxDdPct}% đã leo theo đỉnh Equity ${formatUsd(scenario.peakEquity)} lên mức ${formatUsd(lossFloor)}. Khi Equity hồi về ${formatUsd(scenario.endingEquity)}, tài khoản bị đánh cháy ngay lập tức dù vẫn dương ${formatUsd(scenario.endingEquity - baseCapital)} so với vốn gốc!`;
  } else if (isInstant) {
    if (scenario.totalNetProfit < minInstantTotal) {
      statusLabel = `Chưa vượt Buffer 3% + $125 (${formatUsd(minInstantTotal)})`;
      statusVariant = "warning";
      explanation = `Gói Instant yêu cầu tối thiểu $125 nằm trên vùng đệm an toàn 3% (${formatUsd(safetyBufferUsd)}). Bạn cần kiếm thêm ${formatUsd(minInstantTotal - scenario.totalNetProfit)} mới mở khóa nút rút tiền.`;
    } else if (scenario.bestDayProfit > scenario.totalNetProfit * 0.15) {
      statusLabel = `Chưa đạt Consistency 15% (Hiện tại: ${consistencyRatioPct}%)`;
      statusVariant = "warning";
      explanation = `Ngày thắng lớn nhất ${formatUsd(scenario.bestDayProfit)} chiếm ${consistencyRatioPct}% tổng lãi (vượt trần 15%). Theo công thức chính thức (${formatUsd(scenario.bestDayProfit)} / 0,15), bạn phải cày tổng lãi ròng lên tối thiểu ${formatUsd(reqProfitByConsistency)} (còn thiếu ${formatUsd(reqProfitByConsistency - scenario.totalNetProfit)}) trước khi được rút.`;
    } else {
      const withdrawableGross = Math.max(0, scenario.totalNetProfit - safetyBufferUsd);
      netPayoutUsd = Math.round((withdrawableGross * model.splitPct) / 100);
      statusLabel = "Đủ điều kiện rút tiền (90% Split)";
      statusVariant = "success";
      explanation = `Thỏa mãn đồng thời Consistency 15% (${consistencyRatioPct}%) và vượt vùng đệm 3% (${formatUsd(safetyBufferUsd)}). Phần lợi nhuận khả dụng trên buffer là ${formatUsd(withdrawableGross)} -> Thực nhận ${formatUsd(netPayoutUsd)} (sau 90% split) vào ngày lịch thứ 14.`;
    }
  } else {
    netPayoutUsd = Math.round((scenario.totalNetProfit * model.splitPct) / 100);
    statusLabel = "An toàn & Đủ điều kiện rút tiền";
    statusVariant = "success";
    explanation = `Gói ${model.name} KHÔNG áp dụng quy tắc Consistency 15% hay Safety Buffer 3% của Instant. Với sàn ${model.ddType} tại ${formatUsd(lossFloor)} (đệm còn ${formatUsd(remainingBuffer)}), khoản lãi ${formatUsd(scenario.totalNetProfit)} cho mức thực nhận ${formatUsd(netPayoutUsd)} (80% split) sau chu kỳ 14 ngày.`;
  }

  return (
    <BlogArticleShell sections={SECTIONS} themeColor="emerald" readTime="24 phút đọc">
      {/* ============================================================ */}
      {/* EPIGRAPH & KPI SUMMARY                                       */}
      {/* ============================================================ */}
      <ArticleEpigraph
        kicker="HỒ SƠ NGHIÊN CỨU QUỸ PROP · EQUITYEDGE.IO (12/2026)"
        quote="Equity Edge thu hút hàng trăm nghìn trader nhờ rào cản gia nhập siêu thấp ($14–$25 cho gói $2.500), đòn bẩy 1:100 ở 2-Step Flagship và lộ trình VIP 90% On-Demand. Nhưng ranh giới giữa rút tiền trong 48 giờ và bị reset tài khoản nằm ở bộ luật phân tầng gắt gao: Equity Trailing Drawdown trên 1-Step/Instant, Consistency 15%, luật thời lượng lệnh > 2 phút, bẫy Gap Trading 2 giờ cuối tuần và lệnh cấm EA ở vòng Funded."
        author="Charterm Research Desk — Kiểm toán tài liệu gốc equityedge.io"
        date="04/12/2026"
        sourceUrl="https://equityedge.io/trading-rules/trading-rules-and-guidelines"
        sourceLabel="Equity Edge Official Trading Rules"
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
      {/* SECTION 1: TỔNG QUAN PHÁP LÝ & CHI PHÍ                       */}
      {/* ============================================================ */}
      <ArticleSection
        id="tong-quan-phap-ly"
        title="Equity Edge là gì? Pháp nhân Saint Lucia #2025-00306, Chi phí & Biểu phí 2026"
        subtitle="Hồ sơ pháp lý, lịch sử chuyển dịch từ Anh Quốc sang Saint Lucia, hạ tầng MT5 / Match-Trader và cơ cấu phí hoa hồng."
        icon={Building2Icon}
      >
        <ArticleParagraph>
          Ra mắt vào <strong>tháng 02/2024</strong> (đồng sáng lập bởi <strong>Berkay</strong>),{" "}
          <strong>Equity Edge</strong> (<code>equityedge.io</code>) định vị mình là quỹ cấp vốn (Prop Firm) chi phí thấp phủ rộng cả CFD truyền thống (Forex, Kim loại, Chỉ số, Năng lượng) lẫn Crypto. Khởi đầu với dấu ấn vận hành gắn với thị trường Anh Quốc (tên miền cũ <code>equityedge.co.uk</code> thuộc <em>Equity Edge Analytics Limited</em> và hệ thống kênh truyền thông <code>@EquityEdgeUK</code>), hiện tại pháp nhân chính thức công bố trên website là{" "}
          <strong>Equity Edge Ltd</strong>, đăng ký tại <strong>Saint Lucia</strong> theo mã doanh nghiệp{" "}
          <code>2025-00306</code>.
        </ArticleParagraph>

        <ArticleParagraph>
          Tuyên bố pháp lý ở chân trang <code>equityedge.io</code> nêu rất rõ: toàn bộ chương trình thi và tài khoản cấp vốn đều vận hành trong{" "}
          <strong>môi trường giao dịch mô phỏng (simulated trading environment)</strong>. Khoản tiền trader thanh toán là{" "}
          <strong>phí dịch vụ tham gia hệ thống đánh giá (participation fee)</strong>, không phải tiền ký quỹ khách hàng và{" "}
          <strong>không được hoàn lại dưới bất kỳ hình thức nào</strong> (khác với nhiều quỹ hoàn phí thi ở kỳ rút đầu tiên).
        </ArticleParagraph>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 my-4">
          <ArticleCard variant="emerald" className="p-4 space-y-1.5">
            <div className="font-mono text-xs uppercase tracking-wider text-muted-foreground">
              Nền tảng &amp; Khả dụng VN
            </div>
            <div className="font-serif font-semibold text-foreground">MT5 &amp; Match-Trader (Hỗ trợ VN)</div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Phủ sóng <strong>160+ quốc gia</strong>, <strong>Việt Nam được hỗ trợ đầy đủ</strong> (không nằm trong danh sách 25 quốc gia bị chặn). Mỹ &amp; Canada bị cấm MT5/dịch vụ; Ba Lan bị cấm Match-Trader. Không được đổi nền tảng sau khi thanh toán.
            </p>
          </ArticleCard>
          <ArticleCard variant="blue" className="p-4 space-y-1.5">
            <div className="font-mono text-xs uppercase tracking-wider text-muted-foreground">
              Chi phí giao dịch trực tiếp
            </div>
            <div className="font-serif font-semibold text-foreground">$3/lot (Thi) · $6/lot (Instant)</div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Spread thả nổi theo thị trường, phí Swap qua đêm tính lúc <code>00:00 UTC</code> (chưa hỗ trợ Swap-free). Hoa hồng <strong>$3/round lot</strong> cho 1-Step/2-Step, <strong>$6/round lot</strong> cho Instant; riêng <strong>Chỉ số (Indices) miễn phí $0</strong>.
            </p>
          </ArticleCard>
          <ArticleCard variant="amber" className="p-4 space-y-1.5">
            <div className="font-mono text-xs uppercase tracking-wider text-muted-foreground">
              Trần phân bổ vốn tối đa
            </div>
            <div className="font-serif font-semibold text-foreground">$200K Challenge + $300K Instant</div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Không giới hạn tổng vốn đang thi, nhưng vốn <strong>Funded Challenge tối đa $200.000</strong> (trong đó Legacy + Swift cộng dồn tối đa $100.000; Flagship tối đa $200.000), cộng thêm tối đa <strong>$300.000 Instant</strong>. Cấm gộp tài khoản (No Merging).
            </p>
          </ArticleCard>
        </div>

        <ArticleSubheading
          badge="1.1"
          title="Khung giá tham khảo 8 mức quy mô tài khoản ($2.500 – $300.000)"
        />

        <ArticleParagraph>
          Equity Edge áp dụng định giá động theo biến thể (<em>Swift</em> rẻ nhất, <em>Legacy</em> và <em>Flagship</em> cao hơn) và thường xuyên tung mã giảm giá 35%–50% qua kênh đối tác. Bảng dưới tổng hợp mức phí niêm yết tham khảo trước khuyến mãi:
        </ArticleParagraph>

        <ArticleCard className="p-0 overflow-hidden my-4">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Quy mô vốn</Table.Head>
                <Table.Head>Phí 1-Step (Tham khảo)</Table.Head>
                <Table.Head>Phí 2-Step (Tham khảo)</Table.Head>
                <Table.Head>Hoa hồng (Commission)</Table.Head>
                <Table.Head>Ghi chú phân bổ</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {PRICING_ROWS.map((row) => (
                <Table.Row key={row.size}>
                  <Table.Cell className="font-mono font-semibold text-foreground whitespace-nowrap">
                    {row.size}
                  </Table.Cell>
                  <Table.Cell className="font-mono text-xs">{row.oneStep}</Table.Cell>
                  <Table.Cell className="font-mono text-xs">{row.twoStep}</Table.Cell>
                  <Table.Cell className="text-xs text-primary font-medium">{row.comm}</Table.Cell>
                  <Table.Cell className="text-xs text-muted-foreground">{row.note}</Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        </ArticleCard>
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 2: SỐ LIỆU CÔNG BỐ & KIỂM CHỨNG ĐỘC LẬP              */}
      {/* ============================================================ */}
      <ArticleSection
        id="so-lieu-va-due-diligence"
        title="Kiểm chứng Độc lập: Số liệu công bố, Trustpilot, PropFirmMatch & Forex Peace Army"
        subtitle="Đối chiếu những con số marketing nổi bật trên trang chủ Equity Edge với dữ liệu đánh giá thực tế từ cộng đồng giao dịch quốc tế."
        icon={BarChart3Icon}
      >
        <ArticleParagraph>
          Trên trang chủ <code>equityedge.io</code>, quỹ công bố đã phục vụ hơn <strong>280.000 trader</strong> toàn cầu, chi trả vượt mốc <strong>$1.000.000</strong> tổng payout và xử lý yêu cầu rút tiền trong vòng <strong>48 giờ làm việc</strong>. Tuy nhiên, một quy trình kiểm toán độc lập cần đặt các thông điệp marketing cạnh dữ liệu từ các tổ chức đánh giá bên thứ ba.
        </ArticleParagraph>

        <ArticleCard className="p-0 overflow-hidden my-4">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Hạng mục kiểm chứng</Table.Head>
                <Table.Head>Dữ liệu ghi nhận</Table.Head>
                <Table.Head>Phân tích bối cảnh &amp; Điểm cần lưu ý</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {DUE_DILIGENCE_ROWS.map((row) => (
                <Table.Row key={row.item}>
                  <Table.Cell className="font-semibold text-foreground">{row.item}</Table.Cell>
                  <Table.Cell className="font-mono text-xs sm:text-sm font-semibold text-primary">
                    {row.data}
                  </Table.Cell>
                  <Table.Cell className="text-xs sm:text-sm text-muted-foreground">{row.audit}</Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        </ArticleCard>

        <ArticleCallout
          variant="warning"
          title="Góc nhìn Due Diligence: Vì sao đánh giá Equity Edge bị phân cực mạnh?"
          icon={AlertTriangleIcon}
        >
          <p>
            Phần lớn đánh giá 5 sao đến từ giai đoạn <strong>mua gói rẻ, giao diện dashboard mượt và đội ngũ hỗ trợ phản hồi nhanh</strong>. Ngược lại, nhóm 20%–22% đánh giá 1 sao trên Trustpilot và các chủ đề trên Reddit gần như tập trung vào cùng một nút thắt: <strong>khâu xét duyệt payout thủ công của Risk Team</strong>.
          </p>
          <p>
            Vì Equity Edge chưa công bố báo cáo kiểm toán tỷ lệ duyệt/từ chối payout và đang nằm ở nhóm <em>Unlisted</em> trên PropFirmMatch, trader nên xem đây là một <strong>quỹ cấp vốn chi phí thấp mang tính thử nghiệm phân bổ nhỏ</strong> — tuyệt đối không bỏ vốn lớn ngay từ đầu trước khi tự kiểm chứng thành công 1–2 kỳ rút tiền thực tế.
          </p>
        </ArticleCallout>
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 3: MA TRẬN 7 MÔ HÌNH CẤP VỐN                         */}
      {/* ============================================================ */}
      <ArticleSection
        id="ma-tran-7-mo-hinh"
        title="Giải mã 7 Mô hình Cấp vốn (Legacy, Swift, Flagship & Instant) & Hệ số Áp lực"
        subtitle="So sánh trực diện mục tiêu lợi nhuận, drawdown cố định vs. đuổi theo equity, số ngày thi tối thiểu và khung cấm tin của cả 7 gói."
        icon={LayersIcon}
      >
        <ArticleParagraph>
          Toàn bộ sản phẩm của Equity Edge được chia thành <strong>6 chương trình đánh giá (Evaluation)</strong> không giới hạn ngày thi và không có luật không hoạt động (<em>No Inactivity Rule</em>), cộng thêm <strong>1 dòng cấp vốn trực tiếp (Instant Account)</strong>. Điểm mấu chốt nằm ở việc <strong>1-Step và Instant dùng Trailing Drawdown</strong>, trong khi <strong>toàn bộ nhóm 2-Step dùng Static Drawdown</strong>.
        </ArticleParagraph>

        <ArticleImage
          src="/images/blog/equity-edge-prop-firm-luat-so-lieu-va-co-che-2026/ma-tran-7-mo-hinh-equity-edge-2026.jpg"
          alt="Phân tích định lượng 7 mô hình cấp vốn Equity Edge gồm mục tiêu Phase 1, Max Drawdown, Daily Loss và chỉ số áp lực toán học"
          caption="So sánh định lượng 7 mô hình của Equity Edge: 2-Step Flagship có hệ số áp lực Phase 1 thấp nhất (0,80x = 8% Target / 10% Static DD) kèm đòn bẩy 1:100 và miễn luật tin vòng thi; trong khi cả 3 gói 1-Step đều chịu áp lực 1,60x–1,67x trên sàn Trailing."
        />

        <ArticleCard className="p-0 overflow-hidden my-4">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Mô hình</Table.Head>
                <Table.Head>Mục tiêu (P1 / P2)</Table.Head>
                <Table.Head>Daily DD</Table.Head>
                <Table.Head>Max DD</Table.Head>
                <Table.Head>Hệ số P1</Table.Head>
                <Table.Head>Ngày tối thiểu</Table.Head>
                <Table.Head>Cấm tin đỏ</Table.Head>
                <Table.Head>Qua tuần</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {SEVEN_MODELS_ROWS.map((row) => (
                <Table.Row key={row.model}>
                  <Table.Cell className="font-semibold text-foreground whitespace-nowrap">
                    {row.model}
                  </Table.Cell>
                  <Table.Cell className="font-mono text-xs">{row.target}</Table.Cell>
                  <Table.Cell className="font-mono text-xs">{row.daily}</Table.Cell>
                  <Table.Cell className="text-xs font-medium text-primary">{row.maxDd}</Table.Cell>
                  <Table.Cell className="font-mono text-xs font-semibold">{row.pressure}</Table.Cell>
                  <Table.Cell className="text-xs text-muted-foreground">{row.minDays}</Table.Cell>
                  <Table.Cell className="text-xs">{row.news}</Table.Cell>
                  <Table.Cell className="text-xs">{row.weekend}</Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        </ArticleCard>

        <ArticleParagraph>
          Về mặt toán học, <strong>2-Step Flagship</strong> vượt trội hoàn toàn phần còn lại trong hệ sinh thái Equity Edge: mục tiêu vòng 1 chỉ <strong>8%</strong> (vòng 2 là <strong>5%</strong>) trên đệm <strong>10% Static Drawdown cố định</strong>, chỉ đòi thêm 1 ngày giao dịch tối thiểu (3 ngày thay vì 2 ngày), được <strong>miễn toàn bộ luật tin ở cả 2 vòng thi</strong> và hưởng đòn bẩy Forex cao gấp 2,5–3,3 lần các gói khác.
        </ArticleParagraph>
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 4: CƠ CHẾ DRAWDOWN & MỐC RESET 22:00 UK              */}
      {/* ============================================================ */}
      <ArticleSection
        id="giai-phau-drawdown-va-reset"
        title="Cơ chế Drawdown (Static vs. Trailing Equity HWM) & Mốc Reset 22:00 giờ Anh"
        subtitle="Hiểu đúng cách tính sàn lỗ ngày theo max(Balance, Equity) và lý do tài khoản 1-Step/Instant có thể cháy ngay cả khi đang có lãi."
        icon={ShieldCheckIcon}
      >
        <ArticleParagraph>
          Tại Equity Edge, giới hạn lỗ ngày (<strong>Maximum Daily Loss</strong>) tự động reset vào lúc{" "}
          <strong>22:00 giờ London (UK)</strong> — tương ứng <strong>04:00 sáng giờ Việt Nam</strong> vào mùa hè (BST, tháng 4–10) và{" "}
          <strong>05:00 sáng giờ Việt Nam</strong> vào mùa đông (GMT, tháng 11–3). Mức lỗ ngày được tính bằng tỷ lệ phần trăm (<code>3%</code>, <code>4%</code> hoặc <code>5%</code>) nhân với{" "}
          <strong>giá trị cao hơn giữa Balance và Equity</strong> tại đúng thời điểm rollover 22:00 UK. Toàn bộ lãi/lỗ thả nổi, lỗ đã chốt, phí Swap và Commission đều cộng dồn vào giới hạn này.
        </ArticleParagraph>

        <ArticleParagraph>
          Khác biệt sống còn nhất giữa 2-Step và 1-Step/Instant nằm ở <strong>Max Loss Limit</strong>. Trên tài khoản{" "}
          <strong>1-Step (6% / 5%)</strong> và <strong>Instant (5%)</strong>, sàn cắt lỗ đuổi liên tục theo{" "}
          <strong>đỉnh Balance hoặc Equity cao nhất từng ghi nhận</strong> (High-Water Mark) — bao gồm cả lãi thả nổi chưa chốt lời. Trang hướng dẫn chính thức của Equity Edge cảnh báo rõ: nếu lệnh của bạn kéo Equity tăng vọt rồi quay đầu trước khi chốt, sàn Trailing đã dâng lên theo đỉnh và có thể đánh cháy tài khoản ngay cả khi số dư vẫn cao hơn vốn ban đầu.
        </ArticleParagraph>

        <EquityEdgeDrawdownMechanicsChart />

        <ArticleCallout
          variant="danger"
          title="Hai chi tiết nhỏ về Drawdown cực dễ gây cháy oan"
          icon={AlertTriangleIcon}
        >
          <p>
            <strong>1. Lãi thả nổi xuyên 04:00/05:00 sáng VN:</strong> Nếu bạn cầm tài khoản <code>$100.000</code> (Daily DD 4%) và giữ lệnh đang lãi thả nổi <code>+$5.000</code> (Equity <code>$105.000</code>) đi qua mốc reset 22:00 UK, sàn Daily DD ngày mới sẽ chốt ở <code>$100.800</code> (<code>$105.000 - 4%</code>). Nếu lệnh quay đầu về hòa vốn <code>$100.000</code> ngay trong phiên sáng, tài khoản lập tức bị <strong>Hard Breach</strong>.
          </p>
          <p>
            <strong>2. Reset sàn Trailing trên Instant sau payout:</strong> Riêng gói Instant, sau khi bạn gửi yêu cầu rút tiền thành công, sàn Max Trailing Loss (nếu đã trượt vượt vốn gốc) sẽ reset về lại đúng mức <strong>vốn ban đầu</strong> — và đó cũng là lý do Equity Edge bắt buộc phải giữ lại <strong>3% Safety Buffer</strong> để bạn có đệm giao dịch tiếp.
          </p>
        </ArticleCallout>
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 5: LUẬT INSTANT & BỘ MÔ PHỎNG TƯƠNG TÁC              */}
      {/* ============================================================ */}
      <ArticleSection
        id="bo-mo-phong-payout-va-consistency"
        title="Bộ 5 Luật Instant (Consistency 15%, Buffer 3%) & Bộ mô phỏng Rút tiền tương tác"
        subtitle="Kiểm thử trực tiếp tác động của Equity Trailing Drawdown và công thức Nhất quán 15% trên cùng quy mô tài khoản $100.000."
        icon={CalculatorIcon}
      >
        <ArticleParagraph>
          Nhiều trader bị hấp dẫn bởi quảng cáo <em>&ldquo;Instant Account — không cần thi, chia 90%&rdquo;</em> mà bỏ qua trang{" "}
          <code>performance-consistency-rules</code>. Thực tế, để bấm được nút rút tiền trên tài khoản Instant, bạn phải đồng thời vượt qua <strong>5 lớp chốt chặn</strong>:
        </ArticleParagraph>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 my-4">
          <ArticleCard variant="emerald" className="p-4 space-y-1">
            <Badge variant="outline" size="sm">Chốt chặn 1</Badge>
            <div className="font-serif font-semibold text-foreground">Consistency Score 15%</div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Ngày lãi lớn nhất không được vượt quá <strong>15% tổng lợi nhuận ròng</strong> kể từ đầu (hoặc từ kỳ rút trước). Một ngày ăn $1.000 buộc tổng lãi đạt <code>$6.667</code>; ăn $2.250 buộc tổng lãi đạt <code>$15.000</code>.
            </p>
          </ArticleCard>
          <ArticleCard variant="blue" className="p-4 space-y-1">
            <Badge variant="outline" size="sm">Chốt chặn 2</Badge>
            <div className="font-serif font-semibold text-foreground">Safety Buffer 3% + Tối thiểu $125</div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              3% lãi đầu tiên là vùng đệm an toàn không được rút; lợi nhuận phải đạt thêm ít nhất <strong>$125 nằm trên buffer 3%</strong> (trên gói $100K tối thiểu là <code>$103.125</code>).
            </p>
          </ArticleCard>
          <ArticleCard variant="amber" className="p-4 space-y-1">
            <Badge variant="outline" size="sm">Chốt chặn 3–5</Badge>
            <div className="font-serif font-semibold text-foreground">Biggest Loss, 2 Phút &amp; 30 Ngày</div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              <strong>Lệnh lỗ lớn nhất không được vượt quá lệnh lãi lớn nhất</strong>; thời lượng lệnh trung bình &gt; 2 phút; và sau lệnh đầu tiên không được bỏ trống tài khoản quá <strong>30 ngày</strong> (tài khoản bị hủy vĩnh viễn).
            </p>
          </ArticleCard>
        </div>

        <ArticleImage
          src="/images/blog/equity-edge-prop-firm-luat-so-lieu-va-co-che-2026/bay-trailing-drawdown-va-consistency-15.jpg"
          alt="Minh họa hai cái bẫy định lượng dễ mất payout nhất tại Equity Edge: Trailing Drawdown theo đỉnh Equity và Quy tắc Nhất quán 15%"
          caption="Trực quan hóa hai bẫy toán học lớn nhất tại Equity Edge: (Trái) Đường Trailing 5%/6% quét cháy tài khoản ngay khi vẫn đang dương +$2.000–$3.200; (Phải) Công thức Consistency 15% nhân gấp 6,67 lần mức lãi yêu cầu nếu bạn có một ngày thắng lớn."
        />

        {/* Interactive Payout & Drawdown Simulator */}
        <ArticleCard className="p-4 sm:p-5 space-y-4 my-5 border-primary/30">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="font-mono text-xs uppercase tracking-wider text-primary font-semibold">
                Bộ mô phỏng tương tác · Quy mô $100.000
              </div>
              <div className="font-serif text-base sm:text-lg font-semibold text-foreground">
                Kiểm thử Sàn Drawdown, Consistency 15% &amp; Thực nhận Payout
              </div>
            </div>
            <Badge
              variant={
                statusVariant === "danger"
                  ? "destructive"
                  : statusVariant === "warning"
                    ? "warning"
                    : "success"
              }
            >
              {statusLabel}
            </Badge>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
              1. Chọn mô hình tài khoản ($100K)
            </div>
            <div className="flex flex-wrap gap-2">
              {SIM_MODELS.map((m) => (
                <Button
                  key={m.id}
                  type="button"
                  size="sm"
                  variant={selectedModelId === m.id ? "default" : "outline"}
                  onClick={() => setSelectedModelId(m.id)}
                >
                  {m.name}
                </Button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
              2. Chọn kịch bản giao dịch thực tế
            </div>
            <div className="flex flex-wrap gap-2">
              {SIM_SCENARIOS.map((s) => (
                <Button
                  key={s.id}
                  type="button"
                  size="sm"
                  variant={selectedScenarioId === s.id ? "default" : "outline"}
                  onClick={() => setSelectedScenarioId(s.id)}
                >
                  {s.label}
                </Button>
              ))}
            </div>
            <p className="text-xs text-muted-foreground">{scenario.desc}</p>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
            <div className="rounded-lg border border-border bg-muted/30 p-3 space-y-1">
              <div className="text-xs text-muted-foreground">Sàn cắt lỗ ({model.ddType} {model.maxDdPct}%)</div>
              <div className="font-mono text-base font-bold text-foreground tabular-nums">
                {formatUsd(lossFloor)}
              </div>
            </div>
            <div className="rounded-lg border border-border bg-muted/30 p-3 space-y-1">
              <div className="text-xs text-muted-foreground">Đệm sống sót còn lại</div>
              <div className="font-mono text-base font-bold text-foreground tabular-nums">
                {isBreached ? "$0 (Cháy)" : formatUsd(remainingBuffer)}
              </div>
            </div>
            <div className="rounded-lg border border-border bg-muted/30 p-3 space-y-1">
              <div className="text-xs text-muted-foreground">Tổng lãi yêu cầu (15% Rule)</div>
              <div className="font-mono text-base font-bold text-foreground tabular-nums">
                {isInstant ? formatUsd(Math.max(minInstantTotal, reqProfitByConsistency)) : "Không áp dụng"}
              </div>
            </div>
            <div className="rounded-lg border border-border bg-muted/30 p-3 space-y-1">
              <div className="text-xs text-muted-foreground">Thực nhận ({model.splitPct}% Split)</div>
              <div className="font-mono text-base font-bold text-primary tabular-nums">
                {formatUsd(netPayoutUsd)}
              </div>
            </div>
          </div>

          <div className="rounded-lg border border-border bg-muted/20 p-3.5 text-xs sm:text-sm text-muted-foreground leading-relaxed space-y-1">
            <p className="text-foreground font-medium">{explanation}</p>
            <p className="font-mono text-xs text-muted-foreground">
              Thông số kèm theo: Hoa hồng {model.commission} · Khung cấm tin {model.newsWindow} · Daily DD {model.dailyDdPct}% (reset 22:00 UK).
            </p>
          </div>
        </ArticleCard>
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 6: LUẬT TIN TỨC & LUẬT THỜI LƯỢNG 2 PHÚT             */}
      {/* ============================================================ */}
      <ArticleSection
        id="luat-tin-tuc-va-2-phut"
        title="Luật Tin tức (±2p / ±5p / ±8p), Luật Thời lượng > 2 Phút & Ngưỡng Reset 25%"
        subtitle="Hai quy tắc khớp lệnh tự động kích hoạt điều khoản tịch thu lợi nhuận và đưa tài khoản về vốn gốc nếu vượt mốc 25%."
        icon={ClockIcon}
      >
        <ArticleSubheading badge="6.1" title="Luật giao dịch tin đỏ (High-Impact / Red Folder News)" />

        <ArticleParagraph>
          Equity Edge cho phép <strong>giữ lệnh xuyên tin</strong> nếu lệnh được mở trước thời điểm cấm, nhưng{" "}
          <strong>cấm tuyệt đối mở mới hoặc đóng lệnh</strong> (bao gồm cả bấm tay, lệnh chờ Pending và{" "}
          <strong>cả trường hợp SL/TP tự kích hoạt!</strong>) trong cửa sổ thời gian quy định theo từng dòng gói:
        </ArticleParagraph>

        <ul className="list-disc pl-5 space-y-1.5 text-sm text-muted-foreground my-3">
          <li>
            <strong>Legacy &amp; Swift (±2 phút):</strong> Áp dụng ở cả vòng Thi và vòng Funded. Nếu SL/TP khớp trong khung ±2 phút ở <strong>vòng thi</strong>, tài khoản bị tính <strong>vi phạm (Hard Breach)</strong> ngay lập tức.
          </li>
          <li>
            <strong>Flagship (±5 phút):</strong> <strong>Miễn hoàn toàn trong vòng thi</strong>; chỉ áp dụng khung cấm ±5 phút ở giai đoạn tài khoản Funded.
          </li>
          <li>
            <strong>Instant Account (±8 phút):</strong> Khung cấm rộng nhất (tổng 16 phút quanh mỗi bản tin đỏ); tái phạm có thể dẫn đến chấm dứt tài khoản vĩnh viễn.
          </li>
          <li>
            <strong>Phạm vi khóa theo tiền tệ &amp; bài phát biểu:</strong> Tin đỏ <strong>USD khóa toàn bộ mọi sản phẩm</strong> (gồm cả Vàng, Forex chéo, Chỉ số, Crypto). Tin EUR khóa cặp EUR và chỉ số <code>GER30 / FRA40 / ITA40</code>; tin GBP khóa cặp GBP và <code>UK100</code>. Với <strong>bài phát biểu (Speeches)</strong>, cửa sổ cấm kéo dài từ trước khi bắt đầu cho tới <strong>sau khi diễn giả kết thúc hoàn toàn</strong>.
          </li>
        </ul>

        <ArticleSubheading badge="6.2" title="Luật Thời lượng Lệnh Trung bình > 2 Phút & Án phạt mốc 25%" />

        <ArticleParagraph>
          Trên cả tài khoản <strong>Funded</strong> lẫn <strong>Instant</strong>, thời lượng nắm giữ trung bình của tất cả các lệnh phải <strong>vượt quá 2 phút</strong> (chống tick scalping và HFT). Điểm cực kỳ nguy hiểm là <strong>cả Luật Tin tức lẫn Luật 2 Phút đều gắn chung ngưỡng 25%</strong>: mọi lợi nhuận phát sinh từ lệnh đóng dưới 2 phút hoặc khớp trong khung tin sẽ bị khấu trừ khi xét duyệt payout; nếu tổng phần bị khấu trừ đạt từ{" "}
          <strong>25% trở lên so với phần lợi nhuận yêu cầu rút</strong>, toàn bộ payout sẽ bị <strong>từ chối, tịch thu lợi nhuận và reset tài khoản Funded về số dư ban đầu</strong>.
        </ArticleParagraph>

        <ArticleCallout
          variant="info"
          title="Đừng bỏ lỡ 'Ngày thứ 14' và mốc 17:00 giờ Anh khi bấm rút tiền"
          icon={ClockIcon}
        >
          <p>
            Chu kỳ rút tiền là <strong>mỗi 14 ngày lịch</strong> tính từ lệnh giao dịch đầu tiên trên tài khoản Funded/Instant. Yêu cầu phải gửi trước <strong>17:00 giờ UK</strong> (tức <code>23:00</code> mùa hè / <code>00:00</code> mùa đông giờ VN); yêu cầu gửi ngày Chủ nhật sẽ bắt đầu xử lý từ Thứ Hai và hoàn tất mục tiêu trong <strong>48 giờ làm việc</strong> qua Bank Wire hoặc Crypto. Đặc biệt trên <strong>Instant Account</strong>: nếu bạn <strong>bỏ lỡ ngày lịch thứ 14</strong>, bạn phải <strong>chờ thêm trọn vẹn 14 ngày lịch tiếp theo</strong> mới được bấm rút!
          </p>
        </ArticleCallout>
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 7: LUẬT HÀNH VI, GAP TRADING & VÙNG XÁM              */}
      {/* ============================================================ */}
      <ArticleSection
        id="luat-hanh-vi-va-vung-xam"
        title="Chiến lược bị cấm, Bẫy Gap Trading 2h cuối tuần, IP & Vùng xám xét duyệt"
        subtitle="Danh mục đầy đủ các hành vi cấm được trích nguyên văn từ mục Prohibited Strategies trên equityedge.io."
        icon={ShieldAlertIcon}
      >
        <ArticleParagraph>
          Sau khi hoàn thành mục tiêu vòng thi (chuyển từ Phase 1 sang Phase 2 thường tự động trong ~2 giờ), toàn bộ lịch sử giao dịch của bạn sẽ được <strong>Risk Team kiểm tra thủ công trong tối đa 3 ngày làm việc</strong> trước khi cấp hợp đồng Funded. Hiểu rõ bảng điều khoản cấm dưới đây giúp bạn tránh rơi vào các lý do từ chối payout phổ biến nhất:
        </ArticleParagraph>

        <ArticleCard className="p-0 overflow-hidden my-4">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Điều khoản cấm</Table.Head>
                <Table.Head>Mô tả chính thức từ Equity Edge</Table.Head>
                <Table.Head>Chế tài xử lý</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {PROHIBITED_ROWS.map((row) => (
                <Table.Row key={row.rule}>
                  <Table.Cell className="font-semibold text-foreground whitespace-nowrap">
                    {row.rule}
                  </Table.Cell>
                  <Table.Cell className="text-xs sm:text-sm text-muted-foreground">{row.detail}</Table.Cell>
                  <Table.Cell className="text-xs font-medium text-destructive">{row.penalty}</Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        </ArticleCard>

        <ArticleSubheading badge="7.1" title="Quy định đồng bộ vùng IP & Bằng chứng di chuyển" />

        <ArticleParagraph>
          Vùng địa lý của địa chỉ IP dùng lúc <strong>thanh toán mua gói</strong>, đăng nhập dashboard (<code>app.equityedge.io</code>), thi vòng đánh giá và giao dịch tài khoản Funded/Instant phải <strong>trùng khớp nhau</strong>. Nếu hệ thống phát hiện thay đổi vùng IP trên tài khoản Funded/Instant, Risk Team có quyền yêu cầu cung cấp{" "}
          <strong>vé máy bay, dấu xuất nhập cảnh hộ chiếu hoặc quay video trực tiếp tại địa điểm</strong> để chứng minh không có bên thứ ba đánh hộ. Do đó, hãy tắt VPN hoàn toàn và chủ động gửi email báo trước cho <code>support@equityedge.io</code> nếu có kế hoạch đi công tác hoặc du lịch.
        </ArticleParagraph>
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 8: SCALING PLAN & MA TRẬN ĐÒN BẨY                    */}
      {/* ============================================================ */}
      <ArticleSection
        id="scaling-plan-va-don-bay"
        title="Lộ trình Scaling Plan (Level 1 -> VIP $2M) & Bản đồ Đòn bẩy theo Nhóm Tài sản"
        subtitle="Cơ chế nới rộng đồng thời vốn cấp, Daily DD lẫn Max DD qua 4 cấp độ tuần tự — cùng bảng đòn bẩy chính thức cho 5 nhóm tài sản."
        icon={CoinsIcon}
      >
        <ArticleParagraph>
          Một điểm cộng lớn của Equity Edge dành cho trader đường dài trên các gói <strong>1-Step và 2-Step</strong> là{" "}
          <strong>Scaling Plan 4 cấp độ</strong> (<em>không áp dụng cho Instant Account</em>). Trader bắt buộc thăng hạng tuần tự từ Level 1 đến VIP Spot (cấm nhảy cóc); bù lại, không chỉ quy mô vốn tăng mà{" "}
          <strong>cả Max Drawdown lẫn Daily Drawdown đều được nới rộng thêm tới +4% và +2%</strong> khi chạm mốc VIP.
        </ArticleParagraph>

        <ArticleImage
          src="/images/blog/equity-edge-prop-firm-luat-so-lieu-va-co-che-2026/lo-trinh-scaling-va-ma-tran-don-bay.jpg"
          alt="Lộ trình mở rộng vốn Scaling Plan 4 cấp độ và bản đồ đòn bẩy chính thức theo 5 nhóm tài sản của Equity Edge"
          caption="Trái: Lộ trình thăng hạng 4 bậc Scaling Plan trên gốc $100K (2-Step Legacy/Flagship) mở rộng Max DD từ 10% lên 14% và đạt VIP 90% On-Demand. Phải: Heatmap đòn bẩy cho thấy 2-Step Flagship vượt trội tuyệt đối ở Forex (1:100), Vàng/Bạc (1:30) và Chỉ số (1:20)."
        />

        <ArticleCard className="p-0 overflow-hidden my-4">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Cấp độ</Table.Head>
                <Table.Head>Điều kiện thăng hạng</Table.Head>
                <Table.Head>Tăng vốn</Table.Head>
                <Table.Head>Split</Table.Head>
                <Table.Head>Chu kỳ rút</Table.Head>
                <Table.Head>Max DD mới</Table.Head>
                <Table.Head>Daily DD mới</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {SCALING_ROWS.map((row) => (
                <Table.Row key={row.tier}>
                  <Table.Cell className="font-semibold text-foreground whitespace-nowrap">
                    {row.tier}
                  </Table.Cell>
                  <Table.Cell className="text-xs">{row.req}</Table.Cell>
                  <Table.Cell className="font-mono text-xs font-semibold text-primary">{row.capBoost}</Table.Cell>
                  <Table.Cell className="font-mono text-xs font-semibold">{row.split}</Table.Cell>
                  <Table.Cell className="text-xs">{row.payoutCycle}</Table.Cell>
                  <Table.Cell className="text-xs text-muted-foreground">{row.maxDd}</Table.Cell>
                  <Table.Cell className="text-xs text-muted-foreground">{row.dailyDd}</Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        </ArticleCard>

        <ArticleSubheading badge="8.1" title="Bảng đòn bẩy chính thức theo 5 nhóm tài sản (Mục 13 Trading Rules)" />

        <ArticleCard className="p-0 overflow-hidden my-4">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Nhóm tài khoản</Table.Head>
                <Table.Head>Forex</Table.Head>
                <Table.Head>Metals (Vàng/Bạc)</Table.Head>
                <Table.Head>Indices (Chỉ số)</Table.Head>
                <Table.Head>Energies (Dầu)</Table.Head>
                <Table.Head>Crypto</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {LEVERAGE_ROWS.map((row) => (
                <Table.Row key={row.group}>
                  <Table.Cell className="font-semibold text-foreground whitespace-nowrap">
                    {row.group}
                  </Table.Cell>
                  <Table.Cell className="font-mono text-xs font-semibold text-primary">{row.fx}</Table.Cell>
                  <Table.Cell className="font-mono text-xs">{row.metals}</Table.Cell>
                  <Table.Cell className="font-mono text-xs">{row.indices}</Table.Cell>
                  <Table.Cell className="font-mono text-xs">{row.energies}</Table.Cell>
                  <Table.Cell className="font-mono text-xs text-muted-foreground">{row.crypto}</Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        </ArticleCard>
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 9: KẾT LUẬN, CHECKLIST 7 BƯỚC & NGUỒN GỐC            */}
      {/* ============================================================ */}
      <ArticleSection
        id="ket-luan-checklist-va-nguon"
        title="Khuyến nghị thực chiến, Checklist 7 bước cho Trader Việt & Nguồn gốc kiểm chứng"
        subtitle="Tổng kết lựa chọn gói tối ưu theo từng hồ sơ rủi ro, quy tắc sống sót thực tế và danh mục tài liệu gốc đã đối chiếu."
        icon={BookOpenIcon}
      >
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <ArticlePillarCard
            pillarNumber={1}
            title="Ưu tiên số 1: 2-Step Flagship ($5K–$25K)"
            badgeColor="emerald"
          >
            Đây là gói duy nhất hội tụ <strong>Static Drawdown 10%</strong>, mục tiêu Phase 1 thấp (<strong>8%</strong>), đòn bẩy <strong>1:100 FX / 1:30 Vàng</strong>, hoa hồng chỉ $3/lot và <strong>miễn luật tin trong vòng thi</strong>. Nên test quy mô nhỏ để xác thực payout trước khi nâng cấp.
          </ArticlePillarCard>

          <ArticlePillarCard
            pillarNumber={2}
            title="Cân nhắc kỹ trước khi mua 1-Step hoặc Instant"
            badgeColor="amber"
          >
            Nhóm <strong>1-Step</strong> có hệ số áp lực 1,60x–1,67x trên sàn <strong>Equity Trailing</strong> rất dễ bị quét khi thả nổi lãi. Gói <strong>Instant</strong> dù chia 90% nhưng phí $6/lot, cấm qua tuần, cấm tin ±8p và dính <strong>Consistency 15%</strong> chỉ phù hợp trader đánh đều tay siêu kỷ luật.
          </ArticlePillarCard>

          <ArticlePillarCard
            pillarNumber={3}
            title="Quản trị rủi ro đối tác (Counterparty Risk)"
            badgeColor="blue"
          >
            Vì Equity Edge là pháp nhân offshore Saint Lucia, không hoàn phí thi, chưa có kiểm toán payout độc lập và nằm ở nhóm <em>Unlisted</em> trên PropFirmMatch, chỉ nên phân bổ tỷ trọng vốn nhỏ (phần ngân sách thử nghiệm) song song với các quỹ đầu ngành.
          </ArticlePillarCard>
        </div>

        <ArticleQuote
          quote="Tại Equity Edge, lợi thế nằm ở giá đầu vào thấp và gói 2-Step Flagship Static 10%; nhưng phần thưởng chỉ thực sự về ví nếu bạn tôn trọng tuyệt đối ba hàng rào: đồng hồ 22:00 UK, thời lượng lệnh > 2 phút và không để lại dấu vết vi phạm các điều khoản hành vi chủ quan."
          context="Charterm Research Desk · Tổng kết kiểm toán Equity Edge 2026"
        />

        <ArticleCard className="p-4 sm:p-5 space-y-3 my-4">
          <div className="flex items-center gap-2 font-serif font-semibold text-foreground">
            <TrendingUpIcon className="h-4 w-4 text-primary shrink-0" />
            <span>Checklist 7 bước bắt buộc cho Trader Việt Nam trước khi xuống tiền</span>
          </div>
          <ol className="list-decimal pl-5 space-y-1.5 text-xs sm:text-sm text-muted-foreground">
            <li>
              <strong>Chọn đúng nền tảng ngay lúc checkout:</strong> MT5 và Match-Trader đều mở cho KYC Việt Nam, nhưng không được đổi nền tảng sau khi mua; kiểm tra kỹ tổng phí thực tế sau mã giảm giá và nhớ rằng phí không hoàn lại.
            </li>
            <li>
              <strong>Ghi nhớ đồng hồ Reset Daily DD theo giờ VN:</strong> Đặt báo thức lúc <code>04:00 sáng</code> (mùa hè) và <code>05:00 sáng</code> (mùa đông) để không giữ lệnh đang lãi thả nổi lớn xuyên qua mốc chốt sàn ngày 22:00 UK.
            </li>
            <li>
              <strong>Kiểm tra lịch tin đỏ trước mỗi phiên giao dịch:</strong> Đóng lệnh hoặc tháo toàn bộ SL/TP/Pending trước khung cấm (±2p / ±5p / ±8p); ghi nhớ tin đỏ USD khóa toàn bộ mọi cặp tiền và Vàng.
            </li>
            <li>
              <strong>Giữ thời lượng mọi lệnh trên 3 phút:</strong> Chủ động tạo vùng an toàn vượt mốc trung bình 2 phút để không bao giờ chạm ngưỡng khấu trừ/reset tài khoản 25%.
            </li>
            <li>
              <strong>Cố định SL từ lúc vào lệnh, rủi ro 0,5%–1%/lệnh:</strong> Không dời SL ra xa hơn, không nhồi lệnh gấp thếp, không bấm liên tiếp nhiều lệnh nhỏ và không mở lại cùng chiều quá 1 lần sau khi đóng (tránh bị quy kết <em>Impulsive / One-Sided Betting / Full Porting</em>).
            </li>
            <li>
              <strong>Tránh mở lệnh mới trong 2 giờ cuối phiên thứ Sáu:</strong> Kể cả khi dùng 1-Step/2-Step được giữ lệnh qua tuần, mở lệnh sát giờ đóng cửa sẽ dính điều khoản <em>Gap Trading</em>; trên Instant phải đóng sạch lệnh trước khi thị trường nghỉ cuối tuần.
            </li>
            <li>
              <strong>Tắt VPN, giữ ổn định vùng IP &amp; đặt lịch ngày thứ 14:</strong> Báo trước cho <code>support@equityedge.io</code> nếu đi công tác/du lịch; đặt lịch bấm rút đúng ngày thứ 14 trước <code>23:00/00:00 giờ VN</code> để không bị trượt sang chu kỳ 14 ngày tiếp theo.
            </li>
          </ol>
        </ArticleCard>

        <ArticleSubheading badge="9.1" title="Danh mục tài liệu gốc & nguồn kiểm chứng (04/12/2026)" />

        <ArticleCard className="p-0 overflow-hidden">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Nhóm tài liệu</Table.Head>
                <Table.Head>Đường dẫn đối chiếu</Table.Head>
                <Table.Head>Phạm vi dữ liệu trích xuất</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {SOURCES.map((item) => (
                <Table.Row key={item.source}>
                  <Table.Cell className="font-semibold text-foreground whitespace-nowrap">
                    {item.source}
                  </Table.Cell>
                  <Table.Cell className="font-mono text-xs text-primary">{item.url}</Table.Cell>
                  <Table.Cell className="text-xs sm:text-sm text-muted-foreground">{item.scope}</Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        </ArticleCard>
      </ArticleSection>
    </BlogArticleShell>
  );
}
