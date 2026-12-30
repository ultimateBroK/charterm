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
  ShieldAlertIcon,
  ShieldCheckIcon,
  LayersIcon,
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
import { EquityEdgeDrawdownMechanicsChart } from "../diagrams/charts/equity-edge-drawdown-mechanics-chart";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { Table } from "@/components/panelui/table";

const SECTIONS: BlogSectionItem[] = [
  {
    id: "tong-quan-phap-ly",
    label: "Pháp nhân, nền tảng và biểu phí 2026",
    icon: Building2Icon,
    cat: "Tổng quan & Pháp lý",
  },
  {
    id: "so-lieu-va-due-diligence",
    label: "Kiểm chứng Trustpilot, PFM và FPA",
    icon: BarChart3Icon,
    cat: "Due Diligence",
  },
  {
    id: "ma-tran-7-mo-hinh",
    label: "So sánh 7 mô hình và hệ số áp lực",
    icon: LayersIcon,
    cat: "Cấu trúc sản phẩm",
  },
  {
    id: "giai-phau-drawdown-va-reset",
    label: "Cơ chế Drawdown và giờ reset 22:00 UK",
    icon: ShieldCheckIcon,
    cat: "Quản trị rủi ro",
  },
  {
    id: "bo-mo-phong-payout-va-consistency",
    label: "Luật Instant 15% và mô phỏng rút tiền",
    icon: CalculatorIcon,
    cat: "Payout & Mô phỏng",
  },
  {
    id: "luat-tin-tuc-va-2-phut",
    label: "Luật tin tức và thời lượng >2 phút",
    icon: ClockIcon,
    cat: "Luật khớp lệnh",
  },
  {
    id: "luat-hanh-vi-va-vung-xam",
    label: "Hành vi bị cấm, Gap 2h và vùng IP",
    icon: ShieldAlertIcon,
    cat: "Luật hành vi",
  },
  {
    id: "scaling-plan-va-don-bay",
    label: "Scaling VIP $2M và đòn bẩy 5 nhóm",
    icon: CoinsIcon,
    cat: "Scaling & Đòn bẩy",
  },
  {
    id: "ket-luan-checklist-va-nguon",
    label: "Khuyến nghị, checklist và nguồn gốc",
    icon: BookOpenIcon,
    cat: "Tổng kết & Nguồn",
  },
];

const KEY_FACTS: readonly ArticleKeyFactItem[] = [
  {
    value: "$1M+ / 280K+",
    label: "Payout và trader quỹ tự công bố",
    tone: "accent",
  },
  {
    value: "80% -> 90%",
    label: "Chia lời Challenge (VIP 90%), Instant 90%",
  },
  {
    value: "14N / 48h",
    label: "Chu kỳ 14 ngày, mục tiêu trả 48h làm việc",
  },
  {
    value: "$500K Cap",
    label: "$200K Challenge + $300K Instant",
  },
  {
    value: "4,2/5, Unlisted",
    label: "Trustpilot ~3K review, chưa xác minh PFM",
    tone: "warning",
  },
];

const DUE_DILIGENCE_ROWS = [
  {
    item: "Pháp nhân & đăng ký",
    data: "Equity Edge Ltd, Saint Lucia #2025-00306",
    audit:
      "Trụ sở đặt tại Ground Floor, The Sotheby Building, Rodney Village, Rodney Bay, Gros-Islet, Saint Lucia. Quỹ ra mắt tháng 02/2024 với đồng sáng lập Berkay, trước khi chuyển từ tên miền cũ equityedge.co.uk (Equity Edge Analytics Limited).",
  },
  {
    item: "Bản chất & hoàn phí",
    data: "100% mô phỏng, Không hoàn phí thi",
    audit:
      "Phí thi là khoản participation fee cho hạ tầng mô phỏng, không phải tiền ký quỹ của bạn và không được hoàn lại (All sales are final), kể cả khi bạn đậu quỹ.",
  },
  {
    item: "Trustpilot (equityedge.io)",
    data: "4,2/5 (~3.000 review), 3,5/5 cục bộ",
    audit:
      "Điểm số phân cực rất mạnh. Nhiều người khen giá rẻ, dashboard dễ dùng và quỹ phản hồi 86% đến 92% review xấu; nhưng khoảng 20% đến 22% vẫn là đánh giá 1 sao vì trả thưởng chậm hoặc bị từ chối payout do vướng luật tin, 15% hay gambling.",
  },
  {
    item: "PFM & Forex Peace Army",
    data: "PFM: Unlisted (83, 4,0–4,4/5), FPA: 1,0/5 (12)",
    audit:
      "Quỹ chưa lọt vào nhóm khoảng 70 quỹ đã xác minh của PropFirmMatch. Trên FPA còn ghi nhận các tranh chấp payout từ giai đoạn chuyển đổi tên miền equityedge.co.uk sang equityedge.io.",
  },
  {
    item: "Minh bạch payout",
    data: "Chưa có kiểm toán bên thứ ba",
    audit:
      "Trang chủ nêu mốc > $1M payout, nhưng quỹ không công bố tỷ lệ duyệt hay từ chối, cũng chưa có bảng chi trả độc lập cập nhật theo thời gian thực.",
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
    news: "±2p (Thi & Funded)",
    weekend: "Có*",
  },
  {
    model: "1-Step Swift",
    target: "8%",
    daily: "3%",
    maxDd: "5% (Trailing)",
    pressure: "1,60x",
    minDays: "2 ngày",
    news: "±2p (Thi & Funded)",
    weekend: "Có*",
  },
  {
    model: "1-Step Flagship",
    target: "10%",
    daily: "4%",
    maxDd: "6% (Trailing)",
    pressure: "1,67x",
    minDays: "2 ngày",
    news: "Thi: Miễn, Funded: ±5p",
    weekend: "Có*",
  },
  {
    model: "2-Step Legacy",
    target: "10% / 5%",
    daily: "5%",
    maxDd: "10% (Static)",
    pressure: "1,00x",
    minDays: "2 ngày / vòng",
    news: "±2p (Thi & Funded)",
    weekend: "Có*",
  },
  {
    model: "2-Step Swift",
    target: "8% / 5%",
    daily: "4%",
    maxDd: "8% (Static)",
    pressure: "1,00x",
    minDays: "2 ngày / vòng",
    news: "±2p (Thi & Funded)",
    weekend: "Có*",
  },
  {
    model: "2-Step Flagship",
    target: "8% / 5%",
    daily: "4%",
    maxDd: "10% (Static)",
    pressure: "0,80x",
    minDays: "3 ngày / vòng",
    news: "Thi: Miễn, Funded: ±5p",
    weekend: "Có*",
  },
  {
    model: "Instant Account",
    target: "Buffer 3% + $125",
    daily: "3%",
    maxDd: "5% (Trailing)",
    pressure: "0,60x* (+15% Consist.)",
    minDays: "Không (Inact. 30N)",
    news: "±8p (Thi: N/A)",
    weekend: "Cấm giữ",
  },
];

const PRICING_ROWS = [
  { size: "$2.500", oneStep: "~$14–$24", twoStep: "~$23–$25", comm: "$3/lot (Instant $6), Indices $0", note: "Thử hạ tầng & spread" },
  { size: "$5.000", oneStep: "~$18–$29", twoStep: "~$29–$32", comm: "$3/lot (Instant $6), Indices $0", note: "Test payout vòng đầu" },
  { size: "$10.000", oneStep: "~$39–$54", twoStep: "~$50–$59", comm: "$3/lot (Instant $6), Indices $0", note: "Phổ biến với trader mới" },
  { size: "$25.000", oneStep: "~$109–$128", twoStep: "~$119–$153", comm: "$3/lot (Instant $6), Indices $0", note: "Cân bằng phí và mục tiêu" },
  { size: "$50.000", oneStep: "~$239–$278", twoStep: "~$239–$296", comm: "$3/lot (Instant $6), Indices $0", note: "Phân khúc trung cấp" },
  { size: "$100.000", oneStep: "~$379–$526", twoStep: "~$379–$549", comm: "$3/lot (Instant $6), Indices $0", note: "Trần cộng dồn Legacy + Swift" },
  { size: "$200.000", oneStep: "Chỉ Flagship", twoStep: "Chỉ Flagship", comm: "$3/lot (Instant $6), Indices $0", note: "Trần tối đa Funded Challenge" },
  { size: "$300.000", oneStep: "Không mở", twoStep: "Không mở", comm: "$6/lot, Indices $0", note: "Chỉ mở ở Instant Account" },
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
    req: "Đậu thi + duyệt Risk (3N) + KYC",
    capBoost: "100% vốn gốc",
    split: "80%",
    payoutCycle: "Mỗi 14 ngày",
    maxDd: "1S: 6% (Swift 5%), 2S: 10% (Swift 8%)",
    dailyDd: "1S: 4% (Swift 3%), 2S: 5%/4%",
  },
  {
    tier: "Level 1",
    req: "4 payout + tổng lãi 10%",
    capBoost: "+20% vốn gốc",
    split: "80%",
    payoutCycle: "Mỗi 14 ngày",
    maxDd: "1S: 7% (Swift 6%), 2S: 11% (Swift 9%)",
    dailyDd: "Giữ nguyên khởi đầu",
  },
  {
    tier: "Level 2",
    req: "8 payout + tổng lãi 20%",
    capBoost: "+30% vốn gốc",
    split: "80%",
    payoutCycle: "Mỗi 14 ngày",
    maxDd: "1S: 8% (Swift 7%), 2S: 12% (Swift 10%)",
    dailyDd: "1S: 5% (Swift 4%), 2S: 6%/5%",
  },
  {
    tier: "Level 3",
    req: "12 payout + tổng lãi 30%",
    capBoost: "+40% vốn gốc",
    split: "80%",
    payoutCycle: "Mỗi 14 ngày",
    maxDd: "1S: 9% (Swift 8%), 2S: 13% (Swift 11%)",
    dailyDd: "Giữ nguyên Level 2",
  },
  {
    tier: "VIP Spot",
    req: "16 payout + tổng lãi 40%",
    capBoost: "x2 vốn (tối đa $2.000.000)",
    split: "90%",
    payoutCycle: "On-Demand",
    maxDd: "1S: 10% (Swift 9%), 2S: 14% (Swift 11%)",
    dailyDd: "1S: 6% (Swift 5%), 2S: 7%/6%",
  },
];

const PROHIBITED_ROWS = [
  {
    rule: "Cấm EA & Trade Copier",
    detail: "Quỹ cấm dùng EA, bot tín hiệu hoặc trade copier trên tài khoản Funded và Instant.",
    penalty: "Hủy đánh giá, hủy payout, đóng tài khoản.",
  },
  {
    rule: "Gap Trading (2h cuối thứ Sáu)",
    detail: "Mở lệnh trong 2 giờ cuối trước giờ đóng cửa rồi giữ qua kỳ nghỉ dài hơn 2 giờ. Luật này áp cho cả 1-Step và 2-Step.",
    penalty: "Từ chối payout hoặc chấm dứt tài khoản.",
  },
  {
    rule: "One-Sided Betting",
    detail: "Đóng rồi mở lại cùng chiều liên tiếp trên một mã. Bạn chỉ được re-entry cùng chiều tối đa 1 lần.",
    penalty: "Xóa lợi nhuận hoặc đóng tài khoản.",
  },
  {
    rule: "Impulsive Decision Making",
    detail: "Đảo chiều Mua và Bán liên tục, revenge trade, FOMO hoặc kéo Stop-Loss ra xa hơn.",
    penalty: "Gắn cờ Risk, khấu trừ hoặc đóng tài khoản.",
  },
  {
    rule: "Full Porting, Martingale & Spamming",
    detail: "Dồn rủi ro gần chạm Daily DD trong một lệnh (kể cả tách nhỏ để lách), gấp thếp hoặc bắn lệnh cách nhau vài giây.",
    penalty: "Hard breach hoặc hủy quyền rút tiền.",
  },
  {
    rule: "Hedging, Reverse & Copy Trading",
    detail: "Cấm mở lệnh đối ứng Mua/Bán cùng mã, kể cả lệch giờ giữa hai tài khoản. Bạn chỉ được copy tối đa 2 tài khoản Challenge và không được copy trên Instant.",
    penalty: "Tịch thu lợi nhuận, đóng toàn bộ tài khoản liên quan.",
  },
];

const SOURCES = [
  {
    source: "Trang chủ & Pháp nhân",
    url: "equityedge.io, equityedge.io/about, equityedge.io/funded",
    scope: "Equity Edge Ltd (Saint Lucia #2025-00306), số liệu tự công bố >$1M / 280K+ trader, quốc gia bị chặn",
  },
  {
    source: "Bộ luật Giao dịch (Mục 1–13)",
    url: "equityedge.io/trading-rules/trading-rules-and-guidelines",
    scope: "Thông số 7 mô hình, reset 22:00 UK, Trailing DD, trần $200K/$300K, IP matching, không hoàn phí, đòn bẩy 5 nhóm",
  },
  {
    source: "Luật Tin tức & 2 Phút",
    url: "equityedge.io/trading-rules/news-trading, .../2-minute-average-trade-duration-rule",
    scope: "Khung ±2p / ±5p / ±8p, tin USD khóa mọi cặp, bài phát biểu, ngưỡng khấu trừ và reset 25%",
  },
  {
    source: "Instant & Scaling Plan",
    url: "equityedge.io/instant-accounts/performance-consistency-rules, .../scaling-plan",
    scope: "Consistency 15%, Buffer 3%, tối thiểu $125, Biggest Loss <= Biggest Win, 30-Day Inactivity, VIP $2M",
  },
  {
    source: "Hành vi cấm & Hoa hồng",
    url: "equityedge.io/funded-traders/prohibited-strategies-on-funded-accounts, .../commission-fees",
    scope: "Gap Trading 2h, One-Sided Betting, dời SL, EA/Copy policy và bảng phí $3/$6/lot",
  },
  {
    source: "Đánh giá độc lập",
    url: "trustpilot.com/review/equityedge.io, propfirmmatch.com/unlisted-prop-firms/equity-edge",
    scope: "Trustpilot 4,2/5 (~3K review; 3,5/5 cục bộ), phản hồi 86%–92%, Unlisted PFM, tranh chấp FPA",
  },
];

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
    desc: "Đỉnh Equity chạm $105.000 và chốt đúng mức đó. Ngày thắng cao nhất là $700 (14% tổng lãi).",
    peakEquity: 105000,
    endingEquity: 105000,
    bestDayProfit: 700,
    totalNetProfit: 5000,
  },
  {
    id: "big-day",
    label: "Kịch bản 2: Một ngày ăn lớn +$1.500 (Tổng +$5.000)",
    desc: "Tổng lãi ròng đạt +$5.000 nhưng riêng một ngày đã ăn $1.500 (30% tổng lãi, vượt ngưỡng 15%).",
    peakEquity: 105000,
    endingEquity: 105000,
    bestDayProfit: 1500,
    totalNetProfit: 5000,
  },
  {
    id: "floating-pullback",
    label: "Kịch bản 3: Thả nổi đỉnh $109K rồi hồi về $102K",
    desc: "Tài khoản từng lãi nổi +$9.000 (đỉnh $109.000) nhưng không chốt, rồi giá quay đầu kéo Equity về $102.000.",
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
    statusLabel = "HARD BREACH: CHÁY TÀI KHOẢN";
    statusVariant = "danger";
    netPayoutUsd = 0;
    explanation = `Sàn ${model.ddType} ${model.maxDdPct}% đã trượt theo đỉnh Equity ${formatUsd(scenario.peakEquity)} lên mức ${formatUsd(lossFloor)}. Khi Equity rơi về ${formatUsd(scenario.endingEquity)}, hệ thống đánh cháy tài khoản ngay dù bạn vẫn đang dương ${formatUsd(scenario.endingEquity - baseCapital)} so với vốn gốc.`;
  } else if (isInstant) {
    if (scenario.totalNetProfit < minInstantTotal) {
      statusLabel = `Chưa vượt Buffer 3% + $125 (${formatUsd(minInstantTotal)})`;
      statusVariant = "warning";
      explanation = `Gói Instant buộc bạn giữ lại vùng đệm 3% (${formatUsd(safetyBufferUsd)}) và có ít nhất $125 lãi nằm trên vùng đó. Bạn cần kiếm thêm ${formatUsd(minInstantTotal - scenario.totalNetProfit)} mới mở được nút rút tiền.`;
    } else if (scenario.bestDayProfit > scenario.totalNetProfit * 0.15) {
      statusLabel = `Chưa đạt Consistency 15% (Hiện tại: ${consistencyRatioPct}%)`;
      statusVariant = "warning";
      explanation = `Ngày thắng lớn nhất ${formatUsd(scenario.bestDayProfit)} đang chiếm ${consistencyRatioPct}% tổng lãi, vượt trần 15%. Theo công thức ${formatUsd(scenario.bestDayProfit)} / 0,15, bạn phải nâng tổng lãi ròng lên tối thiểu ${formatUsd(reqProfitByConsistency)} (thiếu ${formatUsd(reqProfitByConsistency - scenario.totalNetProfit)}) trước khi gửi yêu cầu rút.`;
    } else {
      const withdrawableGross = Math.max(0, scenario.totalNetProfit - safetyBufferUsd);
      netPayoutUsd = Math.round((withdrawableGross * model.splitPct) / 100);
      statusLabel = "Đủ điều kiện rút tiền (90% Split)";
      statusVariant = "success";
      explanation = `Bạn đã qua cả luật Consistency 15% (${consistencyRatioPct}%) lẫn vùng đệm 3% (${formatUsd(safetyBufferUsd)}). Phần tiền nằm trên buffer là ${formatUsd(withdrawableGross)}, thực nhận ${formatUsd(netPayoutUsd)} sau mức chia 90% vào ngày lịch thứ 14.`;
    }
  } else {
    netPayoutUsd = Math.round((scenario.totalNetProfit * model.splitPct) / 100);
    statusLabel = "An toàn & Đủ điều kiện rút tiền";
    statusVariant = "success";
    explanation = `Gói ${model.name} không áp luật Consistency 15% hay vùng đệm 3% như Instant. Sàn ${model.ddType} đứng ở ${formatUsd(lossFloor)} (còn đệm ${formatUsd(remainingBuffer)}), nên với lãi ${formatUsd(scenario.totalNetProfit)} bạn sẽ nhận ${formatUsd(netPayoutUsd)} theo tỷ lệ 80% sau 14 ngày.`;
  }

  return (
    <BlogArticleShell sections={SECTIONS} themeColor="emerald" readTime="11 phút đọc">
      <ArticleEpigraph
        kicker="HỒ SƠ QUỸ PROP, EQUITYEDGE.IO (12/2026)"
        quote="Equity Edge có giá vào thấp ($14–$25 cho gói $2.500), đòn bẩy 1:100 ở 2-Step Flagship và VIP 90% On-Demand. Nhưng muốn rút tiền, bạn phải tránh 4 rào chắn: Trailing Equity Drawdown (1-Step/Instant), Consistency 15%, thời lượng lệnh trung bình trên 2 phút và Gap Trading 2 giờ cuối tuần."
        author="Charterm Research Desk, đối chiếu tài liệu equityedge.io"
        date="04/12/2026"
        sourceUrl="https://equityedge.io/trading-rules/trading-rules-and-guidelines"
        sourceLabel="Equity Edge Official Trading Rules"
        themeColor="emerald"
      />

      <ArticleKeyFacts items={KEY_FACTS} />

      <ArticleSection
        id="tong-quan-phap-ly"
        title="Pháp nhân Saint Lucia #2025-00306, nền tảng và biểu phí"
        subtitle="Cơ sở pháp lý, nền tảng hỗ trợ Việt Nam và khung giá 8 mức tài khoản."
        icon={Building2Icon}
      >
        <ArticleParagraph>
          <strong>Equity Edge</strong> (<code>equityedge.io</code>) ra mắt tháng <code>02/2024</code> do Berkay đồng sáng lập, cho giao dịch CFD và Crypto. Trước đây quỹ dùng tên miền <code>equityedge.co.uk</code> dưới pháp nhân <em>Equity Edge Analytics Limited</em> (<code>@EquityEdgeUK</code>), còn hiện tại họ vận hành qua <strong>Equity Edge Ltd</strong> đăng ký tại Saint Lucia (<code>2025-00306</code>).
        </ArticleParagraph>

        <ArticleParagraph>
          Toàn bộ tài khoản đều chạy mô phỏng. Khoản bạn đóng là phí tham gia đánh giá (participation fee), không tính là tiền ký quỹ và quỹ không hoàn lại kể cả khi bạn đậu.
        </ArticleParagraph>

        <ArticleList spacing="tight">
          <li>
            Nền tảng: hỗ trợ <code>MT5</code> và <code>Match-Trader</code> tại hơn 160 quốc gia, có Việt Nam (ngoài danh sách 25 nước bị chặn). Mỹ và Canada không dùng được MT5 hay dịch vụ của quỹ; Ba Lan bị chặn Match-Trader. Sau khi mua, bạn không đổi được nền tảng.
          </li>
          <li>
            Chi phí giao dịch: spread thả nổi, tính Swap lúc <code>00:00 UTC</code> và chưa có tài khoản Swap-free. Hoa hồng là <code>$3/lot</code> ở gói 1-Step/2-Step, <code>$6/lot</code> ở Instant, riêng Indices miễn phí <code>$0</code>.
          </li>
          <li>
            Trần vốn: quỹ không giới hạn tổng vốn vòng thi. Khi lên Funded, bạn cầm tối đa <code>$200K</code> (Legacy cộng Swift không quá <code>$100K</code>, Flagship tối đa <code>$200K</code>) và thêm tối đa <code>$300K</code> trên Instant. Quỹ cấm gộp tài khoản (No Merging).
          </li>
        </ArticleList>

        <ArticleSubheading badge="1.1" title="Khung giá tham khảo ($2.500–$300.000)" />

        <ArticleParagraph>
          Gói Swift rẻ nhất và thường được giảm 35% đến 50% qua mã đối tác. Bảng này ghi giá niêm yết trước khuyến mãi:
        </ArticleParagraph>

        <ArticleCard className="p-0 overflow-hidden my-4">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Quy mô vốn</Table.Head>
                <Table.Head>Phí 1-Step</Table.Head>
                <Table.Head>Phí 2-Step</Table.Head>
                <Table.Head>Hoa hồng</Table.Head>
                <Table.Head>Ghi chú</Table.Head>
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

      <ArticleSection
        id="so-lieu-va-due-diligence"
        title="Kiểm chứng Trustpilot, PropFirmMatch và FPA"
        subtitle="Đối chiếu số liệu tự công bố với nguồn đánh giá ngoài."
        icon={BarChart3Icon}
      >
        <ArticleParagraph>
          Trên trang chủ, Equity Edge tự công bố hơn 280.000 trader, mốc <code>$1.000.000+</code> payout và mục tiêu xử lý rút tiền trong 48 giờ làm việc. Kết quả đối chiếu từ các nguồn độc lập:
        </ArticleParagraph>

        <ArticleCard className="p-0 overflow-hidden my-4">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Hạng mục</Table.Head>
                <Table.Head>Dữ liệu ghi nhận</Table.Head>
                <Table.Head>Bối cảnh &amp; lưu ý</Table.Head>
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
          title="Vì sao đánh giá bị phân cực?"
          icon={AlertTriangleIcon}
        >
          <p>
            Nhóm đánh giá 5 sao thường khen phí rẻ và dashboard mượt. Ngược lại, 20% đến 22% review 1 sao trên Trustpilot đều xoay quanh khâu duyệt payout thủ công của Risk Team.
          </p>
          <p>
            Vì quỹ chưa có kiểm toán payout bên thứ ba và vẫn mang nhãn Unlisted trên PropFirmMatch, bạn chỉ nên thử gói nhỏ để kiểm chứng qua 1 đến 2 kỳ rút tiền thực tế.
          </p>
        </ArticleCallout>
      </ArticleSection>

      <ArticleSection
        id="ma-tran-7-mo-hinh"
        title="So sánh 7 mô hình và hệ số áp lực"
        subtitle="Mục tiêu, Daily DD, Max DD (Static hay Trailing) và khung cấm tin tức."
        icon={LayersIcon}
      >
        <ArticleParagraph>
          Quỹ có 6 gói thi (không giới hạn thời gian và không phạt bỏ trống tài khoản) cùng 1 gói Instant. Nhóm 1-Step và Instant dùng sàn <strong>Trailing</strong>, còn cả ba gói 2-Step đều dùng sàn <strong>Static</strong>.
        </ArticleParagraph>

        <ArticleImage
          src="/images/blog/equity-edge-prop-firm-luat-so-lieu-va-co-che-2026/ma-tran-7-mo-hinh-equity-edge-2026.jpg"
          alt="Phân tích định lượng 7 mô hình cấp vốn Equity Edge gồm mục tiêu Phase 1, Max Drawdown, Daily Loss và chỉ số áp lực toán học"
          caption="Gói 2-Step Flagship có hệ số áp lực Phase 1 nhẹ nhất (0,80x = mục tiêu 8% trên 10% Static DD), đòn bẩy 1:100 và được miễn luật tin ở vòng thi. Cả ba gói 1-Step đều nằm ở mức 1,60x đến 1,67x trên sàn Trailing."
        />

        <ArticleCard className="p-0 overflow-hidden my-4">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Mô hình</Table.Head>
                <Table.Head>Mục tiêu (P1/P2)</Table.Head>
                <Table.Head>Daily DD</Table.Head>
                <Table.Head>Max DD</Table.Head>
                <Table.Head>Hệ số P1</Table.Head>
                <Table.Head>Ngày min</Table.Head>
                <Table.Head>Tin đỏ</Table.Head>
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
          So về tỷ lệ lợi nhuận trên rủi ro, <strong>2-Step Flagship</strong> vượt hẳn các gói còn lại. Mục tiêu Phase 1 chỉ 8% và Phase 2 là 5% trên nền <strong>10% Static DD</strong>, yêu cầu tối thiểu 3 ngày giao dịch mỗi vòng, miễn luật tin suốt hai vòng thi và cấp đòn bẩy Forex cao gấp 2,5 đến 3,3 lần các gói khác.
        </ArticleParagraph>
      </ArticleSection>

      <ArticleSection
        id="giai-phau-drawdown-va-reset"
        title="Cơ chế Drawdown và giờ reset 22:00 UK"
        subtitle="Cách tính sàn lỗ ngày max(Balance, Equity) và Trailing Equity theo đỉnh."
        icon={ShieldCheckIcon}
      >
        <ArticleParagraph>
          Sàn Daily DD reset lúc <code>22:00</code> giờ UK (<code>04:00</code> sáng VN mùa hè BST từ tháng 4 đến 10, <code>05:00</code> sáng VN mùa đông GMT từ tháng 11 đến 3). Hạn mức ngày bằng 3%, 4% hoặc 5% nhân với <code>max(Balance, Equity)</code>, đã gồm lãi/lỗ thả nổi, Swap và Commission.
        </ArticleParagraph>

        <ArticleParagraph>
          Ở gói 1-Step (6%/5%) và Instant (5%), <strong>Max Loss Limit</strong> bám theo đỉnh Balance hoặc Equity cao nhất (High-Water Mark), tính cả khoản lãi chưa chốt. Chỉ cần giá quay đầu mạnh sau khi tạo đỉnh, tài khoản vẫn có thể bị đánh cháy dù đang dương vốn.
        </ArticleParagraph>

        <EquityEdgeDrawdownMechanicsChart />

        <ArticleList spacing="tight">
          <li>
            Rủi ro ôm lãi qua giờ rollover: trên gói <code>$100K</code> có Daily DD 4%, nếu bạn đang lãi nổi <code>+$5K</code> đúng lúc 22:00 UK, quỹ sẽ chốt sàn lỗ ngày mới ở <code>$100.800</code> (<code>$105K</code> trừ 4%). Khi lệnh quay về hòa vốn, tài khoản dính <strong>Hard Breach</strong> ngay.
          </li>
          <li>
            Cơ chế reset Trailing trên Instant: sau khi rút tiền, nếu sàn Trailing đã trượt vượt vốn gốc thì quỹ kéo nó về lại mức vốn ban đầu, đổi lại bạn phải giữ lại <code>3% Safety Buffer</code>.
          </li>
        </ArticleList>
      </ArticleSection>

      <ArticleDivider />

      <ArticleSection
        id="bo-mo-phong-payout-va-consistency"
        title="Luật Instant 15% và mô phỏng rút tiền"
        subtitle="Năm rào cản của gói Instant và bộ mô phỏng trên tài khoản $100.000."
        icon={CalculatorIcon}
      >
        <ArticleParagraph>
          Gói Instant chia lời 90% và bỏ qua vòng thi, nhưng bạn phải vượt đủ 5 luật trong mục <code>performance-consistency-rules</code> mới rút được tiền:
        </ArticleParagraph>

        <ArticleList spacing="tight">
          <li>
            <strong>Consistency Score 15%</strong>: ngày lãi lớn nhất không được vượt 15% tổng lãi ròng (tính từ đầu hoặc từ sau kỳ rút trước). Một ngày ăn <code>$1.000</code> buộc bạn có tổng lãi <code>$6.667</code>; ăn <code>$2.250</code> thì cần tới <code>$15.000</code>.
          </li>
          <li>
            Vùng đệm 3% cộng <code>$125</code>: quỹ giữ lại 3% lãi đầu tiên làm lớp đệm, và bạn phải kiếm dư trên mức đó ít nhất <code>$125</code> (gói <code>$100K</code> cần chạm <code>$103.125</code>).
          </li>
          <li>
            Biggest Loss &le; Biggest Win: lệnh lỗ lớn nhất không được vượt quá lệnh lãi lớn nhất.
          </li>
          <li>
            Thời lượng lệnh trung bình phải trên 2 phút, áp dụng giống tài khoản Funded.
          </li>
          <li>
            Luật 30-Day Inactivity: sau lệnh đầu tiên, nếu bạn bỏ trống tài khoản quá 30 ngày thì quỹ sẽ hủy vĩnh viễn.
          </li>
        </ArticleList>

        <ArticleImage
          src="/images/blog/equity-edge-prop-firm-luat-so-lieu-va-co-che-2026/bay-trailing-drawdown-va-consistency-15.jpg"
          alt="Minh họa hai rủi ro định lượng dễ mất payout tại Equity Edge: Trailing Drawdown theo đỉnh Equity và Quy tắc Nhất quán 15%"
          caption="Bên trái: sàn Trailing 5%/6% đánh cháy tài khoản dù bạn vẫn dương từ +$2.000 đến +$3.200. Bên phải: luật Consistency 15% nhân 6,67 lần tổng lãi bắt buộc nếu bạn lỡ có một ngày thắng lớn."
        />

        <ArticleParagraph>
          Chọn mô hình và kịch bản mẫu bên dưới để tính sàn cắt lỗ, yêu cầu Consistency 15% và số tiền thực nhận trên tài khoản <code>$100.000</code>:
        </ArticleParagraph>

        {/* Interactive Payout & Drawdown Simulator */}
        <ArticleCard className="p-4 sm:p-5 space-y-4 my-5 border-primary/30">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="font-mono text-xs uppercase tracking-wider text-primary font-semibold">
                Bộ mô phỏng tương tác, Quy mô $100.000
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
              Thông số kèm theo: Hoa hồng {model.commission}, Khung cấm tin {model.newsWindow}, Daily DD {model.dailyDdPct}% (reset 22:00 UK).
            </p>
          </div>
        </ArticleCard>
      </ArticleSection>

      <ArticleSection
        id="luat-tin-tuc-va-2-phut"
        title="Luật tin tức và thời lượng >2 phút"
        subtitle="Khung ±2p/±5p/±8p và án reset 25%."
        icon={ClockIcon}
      >
        <ArticleSubheading badge="6.1" title="Cửa sổ tin đỏ (High-Impact News)" />

        <ArticleParagraph>
          Bạn được giữ lệnh đã mở trước giờ ra tin, nhưng quỹ cấm mọi thao tác mở hoặc đóng lệnh (cả bấm tay, lệnh chờ Pending lẫn SL/TP tự khớp) trong các khung giờ sau:
        </ArticleParagraph>

        <ArticleList spacing="tight">
          <li>
            Legacy và Swift (<code>±2p</code>): áp cho cả vòng Thi và Funded. Lỡ khớp SL/TP ngay vòng thi là bị <strong>Hard Breach</strong>.
          </li>
          <li>
            Flagship (<code>±5p</code>): miễn vòng thi, chỉ áp khi đã lên Funded.
          </li>
          <li>
            Instant (<code>±8p</code>): khóa tổng cộng 16 phút quanh tin đỏ. Nếu tái phạm, quỹ có thể đóng tài khoản vĩnh viễn.
          </li>
          <li>
            Phạm vi ảnh hưởng: tin USD khóa mọi mã (Vàng, cặp chéo, Chỉ số, Crypto). Tin EUR khóa cặp EUR và <code>GER30/FRA40/ITA40</code>; tin GBP khóa cặp GBP và <code>UK100</code>. Các bài phát biểu (Speeches) khóa từ trước lúc bắt đầu tới khi kết thúc hẳn.
          </li>
        </ArticleList>

        <ArticleSubheading badge="6.2" title="Thời lượng lệnh TB >2 phút & ngưỡng 25%" />

        <ArticleParagraph>
          Cả tài khoản Funded lẫn Instant đều bắt buộc thời lượng lệnh trung bình trên 2 phút. Quỹ dùng chung ngưỡng <code>25%</code> để phạt cả lỗi tin tức lẫn lỗi 2 phút. Lãi từ lệnh vi phạm bị trừ đi; nếu tổng phần trừ từ 25% số lãi xin rút trở lên, quỹ hủy payout, tịch thu lãi rồi reset tài khoản Funded về vốn gốc.
        </ArticleParagraph>

        <ArticleCallout
          variant="info"
          title="Đừng lỡ ngày thứ 14 và mốc 17:00 UK"
          icon={ClockIcon}
        >
          <p>
            Chu kỳ rút là 14 ngày lịch tính từ lệnh đầu tiên trên Funded hoặc Instant. Hãy gửi yêu cầu trước <code>17:00</code> giờ UK (<code>23:00</code> mùa hè hoặc <code>00:00</code> mùa đông giờ VN). Yêu cầu gửi Chủ nhật được xử lý từ Thứ Hai, mục tiêu trả trong 48 giờ làm việc qua Bank Wire hoặc Crypto.
          </p>
          <p>
            Riêng gói Instant, nếu lỡ hạn ngày thứ 14 thì bạn phải chờ đủ 14 ngày nữa mới đến lượt rút kế tiếp.
          </p>
        </ArticleCallout>
      </ArticleSection>

      <ArticleSection
        id="luat-hanh-vi-va-vung-xam"
        title="Hành vi bị cấm, Gap 2h và vùng IP"
        subtitle="Các điều khoản từ mục Prohibited Strategies."
        icon={ShieldAlertIcon}
      >
        <ArticleParagraph>
          Hệ thống nâng lên Phase 2 tự động sau khoảng 2 giờ, nhưng trước khi cấp tài khoản Funded thì Risk Team sẽ kiểm tra thủ công trong tối đa 3 ngày làm việc. Các hành vi bị cấm gồm:
        </ArticleParagraph>

        <ArticleCard className="p-0 overflow-hidden my-4">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Điều khoản</Table.Head>
                <Table.Head>Mô tả chính thức</Table.Head>
                <Table.Head>Chế tài</Table.Head>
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

        <ArticleSubheading badge="7.1" title="Đồng bộ vùng IP & bằng chứng di chuyển" />

        <ArticleParagraph>
          Địa chỉ IP khi bạn thanh toán, đăng nhập <code>app.equityedge.io</code>, thi và giao dịch Funded/Instant phải cùng một khu vực địa lý. Nếu phát hiện đổi vùng IP, Risk Team có thể đòi vé máy bay, dấu hộ chiếu xuất nhập cảnh hoặc gọi video xác minh. Hãy tắt VPN và gửi email báo trước cho <code>support@equityedge.io</code> mỗi khi đi xa.
        </ArticleParagraph>
      </ArticleSection>

      <ArticleSection
        id="scaling-plan-va-don-bay"
        title="Scaling VIP $2M và đòn bẩy 5 nhóm"
        subtitle="4 bậc tăng vốn và bảng đòn bẩy (1-Step/2-Step)."
        icon={CoinsIcon}
      >
        <ArticleParagraph>
          Chương trình Scaling Plan gồm 4 cấp, áp cho gói 1-Step và 2-Step (không áp cho Instant). Bạn phải đi lần lượt từng cấp chứ không được nhảy cóc. Khi lên được <strong>VIP Spot</strong>, quỹ nhân đôi vốn, cộng thêm 4% vào Max DD và tăng Daily DD thêm 2%.
        </ArticleParagraph>

        <ArticleImage
          src="/images/blog/equity-edge-prop-firm-luat-so-lieu-va-co-che-2026/lo-trinh-scaling-va-ma-tran-don-bay.jpg"
          alt="Lộ trình mở rộng vốn Scaling Plan 4 cấp độ và bản đồ đòn bẩy chính thức theo 5 nhóm tài sản của Equity Edge"
          caption="Bên trái: 4 bậc Scaling trên gốc $100K (2-Step Legacy/Flagship) nâng Max DD từ 10% lên 14% và mở VIP chia 90% On-Demand. Bên phải: gói 2-Step Flagship dẫn đầu về đòn bẩy ở Forex (1:100), Vàng/Bạc (1:30) và Chỉ số (1:20)."
        />

        <ArticleCard className="p-0 overflow-hidden my-4">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Cấp độ</Table.Head>
                <Table.Head>Điều kiện</Table.Head>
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

        <ArticleSubheading badge="8.1" title="Đòn bẩy chính thức (Mục 13 Trading Rules)" />

        <ArticleParagraph>
          Bảng đòn bẩy chính thức áp cho từng nhóm tài khoản và 5 lớp tài sản trên <code>equityedge.io</code>:
        </ArticleParagraph>

        <ArticleCard className="p-0 overflow-hidden my-4">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Nhóm tài khoản</Table.Head>
                <Table.Head>Forex</Table.Head>
                <Table.Head>Metals</Table.Head>
                <Table.Head>Indices</Table.Head>
                <Table.Head>Energies</Table.Head>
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

      <ArticleDivider />

      <ArticleSection
        id="ket-luan-checklist-va-nguon"
        title="Khuyến nghị, checklist 7 bước và nguồn gốc"
        subtitle="Chọn gói, việc cần kiểm tra và tài liệu gốc."
        icon={BookOpenIcon}
      >
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <ArticlePillarCard
            pillarNumber={1}
            title="Ưu tiên: 2-Step Flagship ($5K–$25K)"
            badgeColor="emerald"
          >
            Gói này hội tụ <strong>Static DD 10%</strong>, mục tiêu Phase 1 chỉ 8%, đòn bẩy <code>1:100</code> Forex và <code>1:30</code> Vàng, hoa hồng <code>$3/lot</code> cùng quyền miễn luật tin ở vòng thi. Bạn nên thử cỡ nhỏ trước khi tăng vốn.
          </ArticlePillarCard>

          <ArticlePillarCard
            pillarNumber={2}
            title="Cân nhắc 1-Step và Instant"
            badgeColor="amber"
          >
            Nhóm 1-Step chịu áp lực 1,60x đến 1,67x trên sàn <strong>Trailing Equity</strong>. Gói Instant tuy chia 90% nhưng phí lên tới <code>$6/lot</code>, cấm giữ qua tuần, cấm tin ±8 phút và dính thêm Consistency 15%.
          </ArticlePillarCard>

          <ArticlePillarCard
            pillarNumber={3}
            title="Rủi ro đối tác"
            badgeColor="blue"
          >
            Quỹ dùng pháp nhân offshore Saint Lucia, không hoàn phí thi, chưa kiểm toán payout độc lập và vẫn Unlisted trên PropFirmMatch. Bạn chỉ nên phân bổ một phần vốn nhỏ để thử nghiệm.
          </ArticlePillarCard>
        </div>

        <ArticleQuote
          quote="Ưu thế của Equity Edge nằm ở phí thi rẻ và gói 2-Step Flagship dùng Static DD 10%. Muốn rút được tiền về ví, bạn cần canh chặt mốc 22:00 UK, giữ thời lượng lệnh trên 2 phút và tránh các lỗi hành vi."
          context="Charterm Research Desk, Tổng kết 12/2026"
        />

        <ArticleSubheading badge="9.1" title="Checklist 7 bước cho trader Việt" />

        <ArticleParagraph>
          Hãy rà lại 7 điểm này trước khi thanh toán và trước mỗi kỳ rút tiền:
        </ArticleParagraph>

        <ArticleList ordered spacing="tight">
          <li>
            Chọn dứt khoát MT5 hoặc Match-Trader lúc mua vì bạn không đổi được và phí không hoàn lại.
          </li>
          <li>
            Đặt nhắc mốc <code>04:00</code> mùa hè hoặc <code>05:00</code> mùa đông giờ VN để tránh ôm lãi nổi lớn qua 22:00 UK.
          </li>
          <li>
            Gỡ SL/TP và lệnh chờ trước tin đỏ (±2p / ±5p / ±8p); nhớ rằng tin USD khóa mọi mã.
          </li>
          <li>
            Giữ lệnh trên 3 phút để tránh rớt dưới ngưỡng trung bình 2 phút và dính án reset 25%.
          </li>
          <li>
            Đặt SL cố định 0,5% đến 1%/lệnh. Cấm gấp thếp, dời SL ra xa, spam lệnh và chỉ re-entry cùng chiều tối đa 1 lần.
          </li>
          <li>
            Tránh mở lệnh trong 2 giờ cuối thứ Sáu để không dính lỗi Gap Trading. Riêng gói Instant, hãy đóng sạch lệnh trước cuối tuần.
          </li>
          <li>
            Tắt VPN (báo trước tới <code>support@equityedge.io</code> nếu đi xa), rồi gửi rút đúng ngày thứ 14 trước <code>23:00/00:00</code> VN.
          </li>
        </ArticleList>

        <ArticleSubheading badge="9.2" title="Nguồn tài liệu gốc đã đối chiếu (04/12/2026)" />

        <ArticleCard className="p-0 overflow-hidden">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Nhóm tài liệu</Table.Head>
                <Table.Head>Đường dẫn</Table.Head>
                <Table.Head>Phạm vi dữ liệu</Table.Head>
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
