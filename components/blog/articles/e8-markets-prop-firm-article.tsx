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
  GlobeIcon,
  LayersIcon,
  ShieldAlertIcon,
  ShieldCheckIcon,
  TrendingUpIcon,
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
import { E8MarketsDrawdownMechanicsChart } from "../diagrams/charts/e8-markets-drawdown-mechanics-chart";
import { E8MarketsPayoutBufferChart } from "../diagrams/charts/e8-markets-payout-buffer-chart";
import { E8MarketsCostMatrixChart } from "../diagrams/charts/e8-markets-cost-matrix-chart";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { Table } from "@/components/panelui/table";

const SECTIONS: BlogSectionItem[] = [
  {
    id: "tong-quan-phap-ly",
    label: "E8 Markets, 3 pháp nhân và SimFi™",
    icon: Building2Icon,
    cat: "Tổng quan",
  },
  {
    id: "so-lieu-va-due-diligence",
    label: "Số liệu $76,7M+ và cờ Trustpilot",
    icon: BarChart3Icon,
    cat: "Số liệu",
  },
  {
    id: "he-sinh-thai-5-dong-tai-khoan",
    label: "5 gói 1-Phase và bảng giá gốc",
    icon: LayersIcon,
    cat: "Sản phẩm",
  },
  {
    id: "giai-phau-drawdown-va-reset",
    label: "4 kiểu Drawdown và giờ reset 05:00",
    icon: ShieldCheckIcon,
    cat: "Rủi ro",
  },
  {
    id: "luat-payout-va-bo-mo-phong",
    label: "Best Day, Buffer và mô phỏng Payout",
    icon: CalculatorIcon,
    cat: "Payout",
  },
  {
    id: "nen-tang-don-bay-va-chi-phi",
    label: "Nền tảng, đòn bẩy và trần 20 lots",
    icon: CoinsIcon,
    cat: "Hạ tầng",
  },
  {
    id: "luat-hanh-vi-va-bay-chu-nho",
    label: "Tin tức ±5 phút, EA và de-risk 1%",
    icon: ShieldAlertIcon,
    cat: "Tuân thủ",
  },
  {
    id: "trader-viet-nam-va-doi-chieu",
    label: "Quy định KYC Việt Nam và so sánh",
    icon: GlobeIcon,
    cat: "Việt Nam",
  },
  {
    id: "ket-luan-checklist-va-nguon",
    label: "Chọn gói, checklist và nguồn gốc",
    icon: BookOpenIcon,
    cat: "Tổng kết",
  },
];

/* ------------------------------------------------------------------ */
/* Verified Primary Data (help.e8markets.com/en/ & Trustpilot 12/2026)*/
/* ------------------------------------------------------------------ */

const KEY_FACTS: readonly ArticleKeyFactItem[] = [
  {
    value: "$76,7M+",
    label: "22.606+ payouts (TB ~$3.393 · đỉnh $105.508)",
    tone: "accent",
  },
  {
    value: "11h / 24h",
    label: "Trung vị duyệt / về ví (01–05/2026)",
  },
  {
    value: "17,7%",
    label: "Pass rate active (01/2023–03/2024)",
  },
  {
    value: "Bị ẩn điểm",
    label: "Trustpilot 3.311 review · PFM 4,8/5",
    tone: "warning",
  },
  {
    value: "$200K Cap",
    label: "Trần E8 One KYC VN (toàn cầu $500K)",
    tone: "danger",
  },
];

const DUE_DILIGENCE_ROWS = [
  {
    item: "Pháp nhân & trụ sở",
    data: "3 thực thể (Mỹ, Saint Lucia, Puerto Rico)",
    audit: "Lập 11/2021 (CEO Dylan Elchami), thêm văn phòng Prague. Không phải broker FCA/CFTC.",
  },
  {
    item: "Cơ chế SimFi™",
    data: "100% Demo cả Challenge lẫn Performance",
    audit: "Bài 5514957: giá thật, vốn mô phỏng. Chi trả từ mô hình phí thi.",
  },
  {
    item: "Trustpilot (04/12/2026)",
    data: "3.311 review · 84% 5 sao · 10% 1 sao · ẩn điểm",
    audit: "Bị gỡ fake reviews; trước đó 4,3–4,4/5 (2024: 4,7/5). PropFirmMatch giữ 4,79–4,8/5 (~486 review).",
  },
  {
    item: "Tốc độ trả thưởng",
    data: "Trung vị 11h duyệt · 24h về ví",
    audit: "Số liệu 01/01–01/05/2026. Tối đa 5 ngày làm việc (không tính cuối tuần, tùy KYC).",
  },
  {
    item: "Khiếu nại (11/2026)",
    data: "De-risk 1% · Trượt giá · Lỗi đồng bộ",
    audit: "Tranh chấp Daily DD lệch dashboard, trượt giá Perpetual, bị ép hạ rủi ro 1%/trade idea.",
  },
];

const FIVE_PRODUCTS_ROWS = [
  {
    product: "E8 One",
    markets: "Classic · Perpetual",
    target: "6%–21% (Preset 9%)",
    daily: "3%–9,2% Hard (Balance)",
    maxDd: "Dynamic 4%–14% (khóa gốc)",
    consistency: "Thi: Không · Funded: 40% Best Day",
    payout: "On-Demand (>50% Daily DD, từ 3 ngày) · 80/90/100% · giữ buffer",
  },
  {
    product: "E8 Pro",
    markets: "Classic · Perpetual",
    target: "6% / 8% / 10% (Preset 8%)",
    daily: "2,5% Hard (Balance)",
    maxDd: "Static 6–10% (khóa gốc sau Payout 1)",
    consistency: "Cap lãi 2%/ngày (cắt 00:00–01:00)",
    payout: "Hằng ngày (min 1%/chu kỳ) · 50% rút + 50% buffer · 80/100%",
  },
  {
    product: "E8 Classic (v.2)",
    markets: "Classic · Perpetual",
    target: "8%",
    daily: "2% Hard max(Bal, Eq) hoặc Add-on Không",
    maxDd: "Static 4% cố định",
    consistency: "Không Best Day · Funded: tin tức tính 40%",
    payout: "Hằng ngày (nhiều lần/ngày), min $100 net · Không buffer · 80/90%",
  },
  {
    product: "E8 Signature",
    markets: "CME Futures (hạn chế VN*)",
    target: "6% ($1.500–$9.000)",
    daily: "Thi: Không · Funded: 2% Pause (Soft)",
    maxDd: "EOD Dynamic ($1K–$4K, khóa gốc)",
    consistency: "Funded: 35% Best Day + 5 ngày ≥0,3% (từ Payout 2)",
    payout: "On-Demand, buffer = EOD DD, có Cap · 4 lần rồi reset free · 80%",
  },
  {
    product: "E8 Zero (Starter/Max)",
    markets: "CME Futures (hạn chế VN*)",
    target: "$1.500–$13.500 (~6%–6,75%)",
    daily: "Không Daily Limit",
    maxDd: "EOD Dynamic ($1K–$6K; thi không khóa, Funded khóa gốc)",
    consistency: "Thi: 40% Best Day (min 3 ngày) · Funded: Không",
    payout: "Hằng ngày, min $100, có Cap · 4 lần (mua từ 01/10/2026) · 80/100%",
  },
];

const PRICING_ROWS = [
  { size: "$2.000", one: "-", pro: "-", classic2: "$29", classicNo: "$36", signature: "-" },
  { size: "$5.000", one: "$48", pro: "$32", classic2: "$59", classicNo: "$69", signature: "-" },
  { size: "$10.000", one: "$88", pro: "$68", classic2: "$119", classicNo: "$129", signature: "-" },
  { size: "$25.000", one: "$188", pro: "$148", classic2: "$229", classicNo: "$319", signature: "$120" },
  { size: "$50.000", one: "$288", pro: "$228", classic2: "$449", classicNo: "$629", signature: "$170" },
  { size: "$100.000", one: "$488", pro: "$488", classic2: "-", classicNo: "-", signature: "$280" },
  { size: "$150.000", one: "-", pro: "-", classic2: "-", classicNo: "-", signature: "$450" },
  { size: "$200.000", one: "$798 (Trần VN)", pro: "$998", classic2: "-", classicNo: "-", signature: "-" },
  { size: "$400.000", one: "$1.598 (Khóa VN)", pro: "$2.098", classic2: "-", classicNo: "-", signature: "-" },
  { size: "$500.000", one: "$1.998 (Khóa VN)", pro: "$2.598", classic2: "-", classicNo: "-", signature: "-" },
];

const E8_ONE_CUSTOM_TIERS = [
  { dynDd: "4%", dailyDd: "3,0%", target: "6,0%", ratio: "1,50×", fit: "Lướt sóng nhanh" },
  { dynDd: "6% (Preset)", dailyDd: "4,0%", target: "9,0%", ratio: "1,50×", fit: "Cân bằng mặc định" },
  { dynDd: "8%", dailyDd: "5,3%", target: "12,0%", ratio: "1,50×", fit: "Swing vài ngày" },
  { dynDd: "10%", dailyDd: "6,6%", target: "15,0%", ratio: "1,50×", fit: "Trung hạn, đệm rộng" },
  { dynDd: "14%", dailyDd: "9,2%", target: "21,0%", ratio: "1,50×", fit: "Đệm tối đa, phí cao nhất" },
];

const LEVERAGE_PLATFORMS_ROWS = [
  {
    market: "Classic (One / Pro)",
    forex: "1:30",
    metals: "1:15",
    indices: "1:15",
    crypto: "1:1",
    system: "Hedging · Swap-free (+10%)",
  },
  {
    market: "Perpetual (One / Pro)",
    forex: "1:25",
    metals: "1:15 · Energy 1:15",
    indices: "1:15 · Stocks 1:5",
    crypto: "BTC/ETH 1:15 · Alt 1:2",
    system: "Netting · E8 Terminal",
  },
  {
    market: "Classic (v.2)",
    forex: "1:25",
    metals: "1:20 · Energy 1:10",
    indices: "1:30 · Stocks 1:5",
    crypto: "BTC/ETH 1:15 · Alt 1:3",
    system: "Classic Hedging · Perp Netting · Raw/No Comm",
  },
  {
    market: "Signature (Futures)",
    forex: "Theo hợp đồng",
    metals: "2–12 Contracts",
    indices: "2–12 ($20K–$120K)",
    crypto: "-",
    system: "Netting · đóng 23:00, mở 00:15 Server",
  },
];

const BEHAVIOR_RULES_ROWS = [
  {
    rule: "Tin mạnh (High-Impact)",
    e8One: "Thi: tự do · Funded: cấm ±5 phút (mở, đóng, SL/TP, Stop)",
    e8Pro: "Cho phép cả 2 vòng (tự chịu trượt giá)",
    e8Classic: "Thi: tự do · Funded: lãi tin tức tính tối đa 40%",
  },
  {
    rule: "Qua đêm & cuối tuần",
    e8One: "Cho phép cả 2 vòng",
    e8Pro: "Cho phép cả 2 vòng",
    e8Classic: "Cho phép (chú ý equity đầu ngày)",
  },
  {
    rule: "Inactivity (CME Futures: 7 ngày)",
    e8One: "60 ngày (đóng ≥1 lệnh, kể cả 0,1 lot)",
    e8Pro: "60 ngày (gồm TK mới chưa trade)",
    e8Classic: "60 ngày (Classic/Perpetual)",
  },
  {
    rule: "EA & Copy trade",
    e8One: "EA riêng, copy chính chủ; cấm trùng EA người khác",
    e8Pro: "EA riêng, copy chính chủ; 1 chiến lược/user",
    e8Classic: "EA riêng, copy chính chủ; 1 Profile E8X",
  },
  {
    rule: "Hedge chéo & All-in",
    e8One: "Cấm hedge chéo TK; all-in bị de-risk 1%",
    e8Pro: "Cấm hedge chéo TK; Cap 2%/ngày chặn all-in",
    e8Classic: "Cấm hedge chéo; hedge nội bộ 1 TK Classic",
  },
];

const COMPETITOR_ROWS = [
  {
    firm: "E8 Markets",
    model: "1-Phase SimFi™ (5 gói)",
    drawdown: "One: Dyn 6% · Pro: Stat 8% nhảy gốc · Classic: Stat 4%",
    consistency: "One: 40% · Pro: Cap 2% + 50/50 · Classic: Không",
    payout: "Rise/WM (min $100) · 11h/24h",
    trust: "PFM 4,8/5 · Trustpilot ẩn điểm",
  },
  {
    firm: "FTMO",
    model: "2-Step & 1-Step",
    drawdown: "Stat 10% (2-Step) · EoD 10% (1-Step)",
    consistency: "2-Step: Không · 1-Step: 50% (từ 10/2026)",
    payout: "80%→90% · hoàn phí Payout 1",
    trust: "Trustpilot 4,8/5 (58.000+)",
  },
  {
    firm: "The5ers",
    model: "2-Step & Instant",
    drawdown: "Stat 10% (HS cũ) / 8% (HS mới)",
    consistency: "Không (HS: min 3 ngày lãi)",
    payout: "80%→100% · Rise/Crypto",
    trust: "Trustpilot 4,7–4,8/5 (45.000+)",
  },
  {
    firm: "IQ Capital",
    model: "1-Step Crypto/CFD/Futures",
    drawdown: "EoD 5%–6% (khóa sau Payout 1)",
    consistency: "Core: 30% + Max Loss 0,5% · Flex: Không",
    payout: "90/10 · USDC ERC-20 · ~3h",
    trust: "Trustpilot 4,7/5 (697)",
  },
];

const SOURCES = [
  {
    source: "Sản phẩm & Bảng giá (6 bài)",
    url: "help.e8markets.com/en/articles/13106558 · 11775980 · 15274219 · 18310577 · 11755943 · 8880316",
    scope: "E8 One, Pro, Classic (v.2), Signature, Custom Account & giá gốc.",
  },
  {
    source: "E8 Futures (1 bài)",
    url: "helpfutures.e8markets.com/en/articles/15935817-e8-zero-starter-and-max",
    scope: "E8 Zero Starter/Max, 40% Best Day thi, 4 lần rút (01/10/2026), đóng 15:10 CT.",
  },
  {
    source: "Drawdown & Guardrails (6 bài)",
    url: "help.e8markets.com/en/articles/11769446 · 11782996 · 13653031 · 11864596 · 11969807 · 15319043",
    scope: "Daily, Dynamic, Static, EOD Dynamic, Daily Pause 2% & Cap 2%.",
  },
  {
    source: "Payout & Consistency (8 bài)",
    url: "help.e8markets.com/en/articles/9448349 · 9323884 · 13653464 · 11940573 · 10450125 · 11865587 · 15272556 · 9448411",
    scope: "On-Demand, Buffer, Best Day 40%/35%, tốc độ 11h/24h, Rise/WorkMarket/Aeropay.",
  },
  {
    source: "Hành vi, Kỹ thuật & Quốc gia (10 bài)",
    url: "help.e8markets.com/en/articles/6929927 · 9185497 · 5514957 · 5514966 · 9453425 · 5515409 · 5515039 · 9799834 · 5514278 · 10305202",
    scope: "SimFi™ demo/live, tin tức ±5 phút, inactivity 60/7 ngày, 20 lots XAUUSD, trần $3,9M, VN & Server UTC+2.",
  },
  {
    source: "Kiểm chứng ngoài (04/12/2026)",
    url: "trustpilot.com/review/e8markets.com · traderverified.com · fundedtrading.com · propfirmsfinder.com",
    scope: "3.311 review Trustpilot, 3 pháp nhân, pass rate 17,7% & payout $76,7M+.",
  },
];

/* ------------------------------------------------------------------ */
/* Interactive Simulator Types & Presets                              */
/* ------------------------------------------------------------------ */

type SimModelId = "e8-one-100k" | "e8-pro-100k" | "e8-classic-50k";
type SimScenarioId = "steady" | "spiky" | "aggressive";

interface SimModelSpec {
  id: SimModelId;
  label: string;
  size: number;
  splitPct: number;
  fee: number;
  ddFloorInitial: number;
  ruleTag: string;
}

const SIM_MODELS: Record<SimModelId, SimModelSpec> = {
  "e8-one-100k": {
    id: "e8-one-100k",
    label: "E8 One $100K (6% Dyn · 40% Best Day)",
    size: 100000,
    splitPct: 80,
    fee: 488,
    ddFloorInitial: 94000,
    ruleTag: "Split 80% preset ($488) · Min rút >$2.000 · Tự chừa Buffer",
  },
  "e8-pro-100k": {
    id: "e8-pro-100k",
    label: "E8 Pro $100K (8% Static · Cap 2% · 50/50)",
    size: 100000,
    splitPct: 100,
    fee: 488,
    ddFloorInitial: 92000,
    ruleTag: "0% Best Day · Cap $2K/ngày · Giữ 50% · Add-on 100% (preset $488 là 80%)",
  },
  "e8-classic-50k": {
    id: "e8-classic-50k",
    label: "E8 Classic v.2 $50K (4% Static · 0% Cons)",
    size: 50000,
    splitPct: 90,
    fee: 449,
    ddFloorInitial: 48000,
    ruleTag: "Static $48K cố định · Không Buffer · Add-on 90% (preset $449 là 80%)",
  },
};

const SIM_SCENARIOS: Record<
  SimScenarioId,
  { id: SimScenarioId; label: string; day1: number; day2: number; day3: number; withdrawRatio: number }
> = {
  steady: {
    id: "steady",
    label: "Đều tay (+$1.8K / +$1.6K / +$1.7K)",
    day1: 1800,
    day2: 1600,
    day3: 1700,
    withdrawRatio: 0.55,
  },
  spiky: {
    id: "spiky",
    label: "1 ngày đỉnh (+$3.2K / +$900 / +$900)",
    day1: 3200,
    day2: 900,
    day3: 900,
    withdrawRatio: 0.7,
  },
  aggressive: {
    id: "aggressive",
    label: "Rút 100% (+$2.4K / +$2.4K / +$1.2K)",
    day1: 2400,
    day2: 2400,
    day3: 1200,
    withdrawRatio: 1.0,
  },
};

function formatUsd(val: number): string {
  return `$${Math.round(val).toLocaleString("en-US")}`;
}

export function E8MarketsPropFirmArticle() {
  const [simModel, setSimModel] = useState<SimModelId>("e8-one-100k");
  const [simScenario, setSimScenario] = useState<SimScenarioId>("spiky");

  const model = SIM_MODELS[simModel];
  const scenario = SIM_SCENARIOS[simScenario];

  const scaleFactor = model.size / 100000;
  const rawDays = [
    Math.round(scenario.day1 * scaleFactor),
    Math.round(scenario.day2 * scaleFactor),
    Math.round(scenario.day3 * scaleFactor),
  ];

  // Apply E8 Pro 2% daily profit cap per day
  const dailyCapUsd = model.id === "e8-pro-100k" ? model.size * 0.02 : Number.POSITIVE_INFINITY;
  const countedDays = rawDays.map((d) => Math.min(d, dailyCapUsd));
  const forfeitedUsd = rawDays.reduce((acc, d, i) => acc + Math.max(0, d - countedDays[i]!), 0);
  const totalCountedProfit = countedDays.reduce((a, b) => a + b, 0);
  const bestDayUsd = Math.max(...countedDays);
  const bestDaySharePct = totalCountedProfit > 0 ? (bestDayUsd / totalCountedProfit) * 100 : 0;

  let eligibilityStatus = "Đủ điều kiện rút ngay";
  let requiredTotalProfit = totalCountedProfit;
  let maxRequestableGross = totalCountedProfit;
  let recommendedPayoutNet = 0;
  let floorAfterPayout = model.ddFloorInitial;
  let bufferAfterPayout = 0;
  let simNote = "";

  if (model.id === "e8-one-100k") {
    requiredTotalProfit = Math.ceil(bestDayUsd / 0.4);
    const passesBestDay = bestDaySharePct <= 40.0001;
    const minPayoutNet = model.size * 0.02 + 0.01; // >50% of 4% daily DD
    const grossRequested = Math.round(totalCountedProfit * scenario.withdrawRatio);
    const netReceived = Math.round((grossRequested * model.splitPct) / 100);
    const dynamicDdAmount = model.size * 0.06;
    floorAfterPayout =
      totalCountedProfit >= dynamicDdAmount
        ? model.size
        : model.size - (dynamicDdAmount - totalCountedProfit);
    const balanceAfter = model.size + totalCountedProfit - grossRequested;
    bufferAfterPayout = balanceAfter - floorAfterPayout;

    if (!passesBestDay) {
      eligibilityStatus = `Chưa đủ 40% Best Day (cần thêm ${formatUsd(requiredTotalProfit - totalCountedProfit)})`;
      recommendedPayoutNet = 0;
      simNote = `Ngày đỉnh ${formatUsd(bestDayUsd)} chiếm ${bestDaySharePct.toFixed(1)}% (>40%). Tài khoản không bị khóa, nhưng cần đánh thêm để tổng lãi đạt ${formatUsd(requiredTotalProfit)}.`;
    } else if (netReceived < minPayoutNet) {
      eligibilityStatus = `Chưa đạt mức rút tối thiểu (>${formatUsd(2000)} net)`;
      recommendedPayoutNet = 0;
      simNote = `Đã qua 40% Best Day nhưng phần rút ròng ${formatUsd(netReceived)} nhỏ hơn ngưỡng >50% Daily DD ($2.000,01).`;
    } else if (bufferAfterPayout <= 0) {
      eligibilityStatus = "Cảnh báo cháy tài khoản khi rút 100%";
      recommendedPayoutNet = netReceived;
      simNote = `Rút đủ ${formatUsd(grossRequested)} kéo Balance về đúng Loss Level ${formatUsd(floorAfterPayout)}, đệm còn $0 và fail ngay. Hãy chừa lại 2%–3%.`;
    } else {
      eligibilityStatus = "Đủ điều kiện & an toàn";
      recommendedPayoutNet = netReceived;
      simNote = `Rút ${formatUsd(grossRequested)} (thực nhận ${formatUsd(netReceived)} ở split ${model.splitPct}%). Balance còn ${formatUsd(balanceAfter)}, sàn ở ${formatUsd(floorAfterPayout)}, đệm còn ${formatUsd(bufferAfterPayout)}.`;
    }
  } else if (model.id === "e8-pro-100k") {
    const minCycleProfit = model.size * 0.01;
    maxRequestableGross = Math.round(totalCountedProfit * 0.5);
    recommendedPayoutNet = Math.round((maxRequestableGross * model.splitPct) / 100);
    floorAfterPayout = model.size;
    bufferAfterPayout = totalCountedProfit - maxRequestableGross;
    eligibilityStatus =
      totalCountedProfit < minCycleProfit
        ? `Cần tối thiểu 1% lãi (${formatUsd(minCycleProfit)})`
        : "Đủ điều kiện rút hằng ngày (50/50)";
    simNote = `${forfeitedUsd > 0 ? `${formatUsd(forfeitedUsd)} vượt trần 2%/ngày bị cắt lúc 00:00 server. ` : ""}50% (${formatUsd(maxRequestableGross)}) được rút ở split mô phỏng ${model.splitPct}%, 50% (${formatUsd(bufferAfterPayout)}) giữ làm đệm trên sàn khóa $100.000.`;
  } else {
    const minNet = 100;
    const grossRequested = Math.round(totalCountedProfit * scenario.withdrawRatio);
    const netReceived = Math.round((grossRequested * model.splitPct) / 100);
    floorAfterPayout = 48000;
    const balanceAfter = model.size + totalCountedProfit - grossRequested;
    bufferAfterPayout = balanceAfter - floorAfterPayout;
    eligibilityStatus =
      netReceived >= minNet ? "Đủ điều kiện rút (không Buffer)" : "Chưa đạt tối thiểu $100 net";
    recommendedPayoutNet = netReceived >= minNet ? netReceived : 0;
    simNote = `Static 4% ($48.000) đứng yên kể cả sau rút. Rút ${scenario.withdrawRatio === 1 ? "100%" : `${Math.round(scenario.withdrawRatio * 100)}%`} lãi (${formatUsd(grossRequested)}, nhận ${formatUsd(netReceived)} ở split ${model.splitPct}%), bạn vẫn giữ đệm $2.000 gốc.`;
  }

  return (
    <BlogArticleShell sections={SECTIONS} themeColor="blue" readTime="12 phút đọc">
      {/* ============================================================ */}
      {/* EPIGRAPH & KEY FACTS                                         */}
      {/* ============================================================ */}
      <ArticleEpigraph
        kicker="HỒ SƠ QUỸ PROP · HELP.E8MARKETS.COM/EN/ (04/12/2026)"
        quote="E8 Markets chạy hoàn toàn 1-Phase SimFi™ với 5 dòng tài khoản. Rủi ro thật nằm ở chữ nhỏ: khóa sàn sau Payout 1, tin tức ±5 phút, trần $200.000 cho VN và cờ Trustpilot 12/2026."
        author="Charterm Research Desk · 31 tài liệu Help Center E8"
        date="04/12/2026"
        sourceUrl="https://help.e8markets.com/en/"
        sourceLabel="E8 Markets Help Center"
        themeColor="blue"
      />

      <ArticleKeyFacts items={KEY_FACTS} className="my-6" />

      {/* ============================================================ */}
      {/* SECTION 1: TỔNG QUAN PHÁP LÝ & SIMFI                         */}
      {/* ============================================================ */}
      <ArticleSection
        id="tong-quan-phap-ly"
        title="E8 Markets, 3 pháp nhân và mô hình SimFi™"
        subtitle="Từ E8 Funding (2021) đến mô hình 1-Phase SimFi™ do ba thực thể vận hành."
        icon={Building2Icon}
      >
        <ArticleParagraph>
          Lập tháng 11/2021 dưới tên <strong>E8 Funding</strong> (CEO Dylan Elchami, cựu CIO Digital Renaissance Management), quỹ đổi tên thành E8 Markets cuối năm 2023. E8 bỏ thi 2–3 vòng, tập trung vào <strong>1-Phase SimFi™</strong> trên Classic, Perpetual và CME Futures.
        </ArticleParagraph>

        <ArticleParagraph>
          Bài 5514957 nói rõ Challenge lẫn Performance đều là demo trên dữ liệu thật (<em>&ldquo;Market data is real. The capital is not&rdquo;</em>), không chịu giám sát CFTC/FCA và không nhận ký quỹ.
        </ArticleParagraph>

        <ArticleList>
          <li>
            <strong>E8 Funding LLC</strong> (4101 McEwen Rd, Suite 205, Dallas, TX 75244), thêm văn phòng Prague (CH Séc): vận hành TradeLocker, cTrader và Match-Trader.
          </li>
          <li>
            E8 Markets Ltd (Saint Lucia, mã <code>2025-00347</code>): đứng tên nhánh MetaTrader 5 (MT5) cho khách ngoài Mỹ nhằm tránh rào cản cấp phép MetaQuotes.
          </li>
          <li>
            Digital Renaissance LLC (Puerto Rico): quản trị website và dashboard <code>e8x.e8markets.com</code>.
          </li>
        </ArticleList>
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 2: SỐ LIỆU CÔNG BỐ & DUE DILIGENCE                   */}
      {/* ============================================================ */}
      <ArticleSection
        id="so-lieu-va-due-diligence"
        title="Số liệu $76,7M+ và cờ Trustpilot 12/2026"
        subtitle="Đối chiếu thống kê chi trả với Trustpilot, PropFirmMatch và khiếu nại 11/2026."
        icon={BarChart3Icon}
      >
        <ArticleParagraph>
          Trang <code>e8markets.com/e8-traders-stories</code> ghi hơn <strong>$76,7M+</strong> ($76.708.711) qua 22.606 payouts, trung bình ~$3.393 và đỉnh $105.508 (02/2026). Giai đoạn 01–05/2026, trung vị duyệt là 11 giờ và về Rise/WorkMarket là 24 giờ (tối đa 5 ngày làm việc).
        </ArticleParagraph>

        <ArticleCard className="p-0 overflow-hidden my-4">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Hạng mục</Table.Head>
                <Table.Head>Số liệu</Table.Head>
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
          variant="danger"
          title="Cảnh báo 04/12/2026: Trustpilot ẩn điểm E8 Markets"
          icon={AlertTriangleIcon}
        >
          <p>
            <code>trustpilot.com/review/e8markets.com</code> (3.311 review: 84% 5 sao, 10% 1 sao) đang gắn cờ gỡ fake reviews. Tháng 11/2026 nổi bật ba khiếu nại: lệch Daily DD, trượt giá Perpetual, và Risk Team ép <code>1%/trade idea</code> kèm cắt payout.
          </p>
        </ArticleCallout>
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 3: 5 DÒNG TÀI KHOẢN & BẢNG GIÁ GỐC                   */}
      {/* ============================================================ */}
      <ArticleSection
        id="he-sinh-thai-5-dong-tai-khoan"
        title="5 gói 1-Phase và bảng giá gốc"
        subtitle="Chương trình scaling ELEV8 ($2,4M) đã ngừng. Toàn bộ 5 gói hiện hành đều là 1-Step không giới hạn ngày thi."
        icon={LayersIcon}
      >
        <ArticleParagraph>
          Tên gói gần nhau nhưng luật Drawdown và Payout khác hẳn. Dấu <code>*</code> đánh dấu mâu thuẫn Futures với VN ở mục 8.
        </ArticleParagraph>

        <ArticleImage
          src="/images/blog/e8-markets-prop-firm-luat-so-lieu-va-co-che-2026/kien-truc-5-goi-simfi-e8-markets.jpg"
          alt="Kiến trúc 5 dòng tài khoản 1-Phase SimFi của E8 Markets phân nhánh theo 3 động cơ thị trường"
          caption="E8 One, E8 Pro và E8 Classic (v.2) chạy trên Classic & Perpetual; E8 Signature và E8 Zero chạy riêng trên CME Futures."
        />

        <ArticleCard className="p-0 overflow-hidden my-4">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Gói</Table.Head>
                <Table.Head>Thị trường</Table.Head>
                <Table.Head>Target</Table.Head>
                <Table.Head>Giới hạn ngày</Table.Head>
                <Table.Head>Max DD</Table.Head>
                <Table.Head>Consistency / Cap</Table.Head>
                <Table.Head>Payout</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {FIVE_PRODUCTS_ROWS.map((row) => (
                <Table.Row key={row.product}>
                  <Table.Cell className="font-semibold text-foreground whitespace-nowrap">
                    {row.product}
                  </Table.Cell>
                  <Table.Cell className="text-xs">{row.markets}</Table.Cell>
                  <Table.Cell className="font-mono text-xs">{row.target}</Table.Cell>
                  <Table.Cell className="text-xs">{row.daily}</Table.Cell>
                  <Table.Cell className="text-xs font-medium text-primary">{row.maxDd}</Table.Cell>
                  <Table.Cell className="text-xs text-muted-foreground">{row.consistency}</Table.Cell>
                  <Table.Cell className="text-xs">{row.payout}</Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        </ArticleCard>

        <ArticleSubheading
          badge="3.1"
          title="Custom Account trên E8 One: Target = 1,5 × Dynamic DD"
        />

        <ArticleParagraph>
          Trên E8 One, tăng Dynamic DD sẽ tự kéo Target tăng đúng 1,5 lần và Daily DD tăng khoảng 2/3 Dynamic DD. Add-on <strong>Swap-free</strong> cộng +10% phí (không áp dụng Futures/Perpetuals), nâng split lên 90%/100% tăng giá theo nấc, còn chọn cTrader trên gói dưới $100 bị phụ thu +$10.
        </ArticleParagraph>

        <ArticleCard className="p-0 overflow-hidden my-4">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Dynamic DD</Table.Head>
                <Table.Head>Daily DD</Table.Head>
                <Table.Head>Target</Table.Head>
                <Table.Head>Hệ số</Table.Head>
                <Table.Head>Phù hợp</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {E8_ONE_CUSTOM_TIERS.map((tier) => (
                <Table.Row key={tier.dynDd}>
                  <Table.Cell className="font-mono font-semibold text-foreground">{tier.dynDd}</Table.Cell>
                  <Table.Cell className="font-mono text-xs sm:text-sm">{tier.dailyDd}</Table.Cell>
                  <Table.Cell className="font-mono text-xs sm:text-sm font-bold text-primary">
                    {tier.target}
                  </Table.Cell>
                  <Table.Cell className="font-mono text-xs">{tier.ratio}</Table.Cell>
                  <Table.Cell className="text-xs sm:text-sm text-muted-foreground">{tier.fit}</Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        </ArticleCard>

        <ArticleSubheading badge="3.2" title="Bảng giá gốc Preset (split 80%)" />

        <ArticleParagraph>
          E8 thu phí một lần duy nhất (không có Activation Fee hay phí tháng). Giá trích từ bài <code>8880316</code> trước mã giảm giá:
        </ArticleParagraph>

        <ArticleCard className="p-0 overflow-hidden my-4">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Quy mô</Table.Head>
                <Table.Head>E8 One</Table.Head>
                <Table.Head>E8 Pro</Table.Head>
                <Table.Head>Classic (2% Daily)</Table.Head>
                <Table.Head>Classic (No Daily)</Table.Head>
                <Table.Head>Signature</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {PRICING_ROWS.map((row) => (
                <Table.Row key={row.size}>
                  <Table.Cell className="font-mono font-semibold text-foreground">{row.size}</Table.Cell>
                  <Table.Cell className="font-mono text-xs sm:text-sm">{row.one}</Table.Cell>
                  <Table.Cell className="font-mono text-xs sm:text-sm text-primary">{row.pro}</Table.Cell>
                  <Table.Cell className="font-mono text-xs sm:text-sm">{row.classic2}</Table.Cell>
                  <Table.Cell className="font-mono text-xs sm:text-sm">{row.classicNo}</Table.Cell>
                  <Table.Cell className="font-mono text-xs sm:text-sm text-muted-foreground">{row.signature}</Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        </ArticleCard>

        <E8MarketsCostMatrixChart />
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 4: 4 CƠ CHẾ DRAWDOWN & GIỜ RESET VN                  */}
      {/* ============================================================ */}
      <ArticleSection
        id="giai-phau-drawdown-va-reset"
        title="4 kiểu Drawdown và giờ reset 05:00 sáng VN"
        subtitle="Nhầm bước nhảy Payout 1 hoặc Equity đầu ngày dễ làm gãy tài khoản khi đang lãi."
        icon={ShieldCheckIcon}
      >
        <ArticleParagraph>
          Xác định đúng kiểu sàn lỗ trước khi giao dịch để không bị chạm ngưỡng ngoài dự kiến:
        </ArticleParagraph>

        <ArticleImage
          src="/images/blog/e8-markets-prop-firm-luat-so-lieu-va-co-che-2026/co-che-drawdown-va-payout-buffer.jpg"
          alt="Minh họa ba cơ chế bảo vệ sàn lỗ và payout buffer của E8 Markets"
          caption="Dynamic Drawdown khóa ở vốn gốc (trái), cơ chế chia đôi 50/50 trên E8 Pro (giữa), và Static 4% cố định trên E8 Classic (v.2) (phải)."
        />

        <ArticleList>
          <li>
            <strong>Dynamic (E8 One):</strong> <code>Highest Closed Balance − DD</code>, không bám equity nổi; khóa ở $100.000 khi lãi đóng đạt DD (vd +$6.000 gói 100K 6%).
          </li>
          <li>
            <strong>Static nhảy trần (E8 Pro):</strong> đứng yên $92.000 (100K 8%), nhưng nhảy lên khóa $100.000 ngay khi gửi Payout 1 (<code>13653031</code>).
          </li>
          <li>
            <strong>Static 4% (E8 Classic (v.2)):</strong> cố định kể cả sau rút. Bản 2% Daily tính <code>max(Balance, Equity)</code> lúc 00:00 server (khác add-on No Daily).
          </li>
          <li>
            EOD Dynamic (Signature / Zero): cập nhật cuối ngày; Signature Funded dùng 2% Daily Pause (soft breach). Challenge E8 Zero không khóa sàn ở vốn gốc.
          </li>
        </ArticleList>

        <E8MarketsDrawdownMechanicsChart />

        <ArticleCallout
          variant="info"
          title="Giờ Reset Server Time (01/11/2026)"
          icon={ClockIcon}
        >
          <p>
            Bài <code>10305202</code>: server chạy <strong>UTC+2</strong> mùa đông (05:00 VN), UTC+3 mùa hè (04:00 VN). Ví dụ Classic (v.2) $50.000 có Balance $51.000 + lãi nổi $2.200 qua 05:00 (Equity $53.200), sàn Daily 2% neo $52.200 nên về hòa vốn $51.000 là fail. One/Pro tính theo Balance nên tránh được.
          </p>
        </ArticleCallout>
      </ArticleSection>

      <ArticleDivider />

      {/* ============================================================ */}
      {/* SECTION 5: LUẬT PAYOUT, BUFFER & BỘ MÔ PHỎNG TƯƠNG TÁC       */}
      {/* ============================================================ */}
      <ArticleSection
        id="luat-payout-va-bo-mo-phong"
        title="Best Day 40%/35%, Buffer 50/50 và mô phỏng"
        subtitle="Ngưỡng ngày đỉnh, rủi ro rút 100% trên E8 One và máy tính 3 gói."
        icon={CalculatorIcon}
      >
        <ArticleParagraph>
          One và Signature trả On-Demand với <strong>40% Best Day</strong> (Signature: 35%); Pro và Classic (v.2) bỏ Best Day nhưng Pro có Cap 2%/ngày và giữ 50% buffer. E8 cấm chia lệnh thắng qua nhiều ngày để né luật.
        </ArticleParagraph>

        <ArticleList>
          <li>
            Tổng lãi tối thiểu bằng <code>BestDay ÷ 0,40</code> (One) hoặc <code>÷ 0,35</code> (Signature). Vượt ngưỡng không mất tài khoản, chỉ cần trade thêm.
          </li>
          <li>
            E8 One $100K (6% Dyn, <code>9323884</code>) ở mức $106.000: rút $3.000 còn đệm $3.000; rút $5.000 còn $1.000; rút $6.000 là fail ngay. Chừa lại 2%–3%.
          </li>
        </ArticleList>

        <E8MarketsPayoutBufferChart />

        <ArticleParagraph>
          Chọn gói và kịch bản 3 phiên để xem lãi sau Cap, Best Day và đệm còn lại:
        </ArticleParagraph>

        {/* Interactive Payout & Buffer Simulator */}
        <ArticleCard variant="blue" className="space-y-5 my-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-subtle pb-4">
            <div>
              <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-muted-foreground">
                Bộ mô phỏng Payout · Best Day · Buffer
              </div>
              <h4 className="font-serif text-lg font-semibold text-foreground mt-1">
                {model.label}
              </h4>
            </div>
            <Badge variant="info" size="sm" className="font-mono">
              {model.ruleTag}
            </Badge>
          </div>

          <div className="space-y-3">
            <div className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
              1. Chọn dòng tài khoản
            </div>
            <div className="flex flex-wrap gap-2">
              {(Object.keys(SIM_MODELS) as SimModelId[]).map((id) => (
                <Button
                  key={id}
                  size="xs"
                  variant={simModel === id ? "default" : "outline"}
                  onClick={() => setSimModel(id)}
                >
                  {SIM_MODELS[id].label}
                </Button>
              ))}
            </div>

            <div className="text-xs font-mono uppercase tracking-wider text-muted-foreground pt-1">
              2. Chọn kịch bản 3 phiên (Performance)
            </div>
            <div className="flex flex-wrap gap-2">
              {(Object.keys(SIM_SCENARIOS) as SimScenarioId[]).map((id) => (
                <Button
                  key={id}
                  size="xs"
                  variant={simScenario === id ? "default" : "outline"}
                  onClick={() => setSimScenario(id)}
                >
                  {SIM_SCENARIOS[id].label}
                </Button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 pt-1">
            <div className="rounded-lg border border-border bg-background/60 p-2.5 sm:p-3">
              <div className="text-[11px] font-mono text-muted-foreground">Lãi 3 phiên (sau Cap)</div>
              <div className="font-mono text-base sm:text-lg font-bold text-foreground mt-1 tabular-nums">
                {formatUsd(totalCountedProfit)}
              </div>
            </div>
            <div className="rounded-lg border border-border bg-background/60 p-2.5 sm:p-3">
              <div className="text-[11px] font-mono text-muted-foreground">Tỷ trọng Best Day</div>
              <div className="font-mono text-base sm:text-lg font-bold text-primary mt-1 tabular-nums">
                {bestDaySharePct.toFixed(1)}%
              </div>
            </div>
            <div className="rounded-lg border border-border bg-background/60 p-2.5 sm:p-3">
              <div className="text-[11px] font-mono text-muted-foreground">Lãi vượt Cap</div>
              <div className="font-mono text-base sm:text-lg font-bold text-warn mt-1 tabular-nums">
                {forfeitedUsd > 0 ? formatUsd(forfeitedUsd) : "$0"}
              </div>
            </div>
            <div className="rounded-lg border border-border bg-background/60 p-2.5 sm:p-3">
              <div className="text-[11px] font-mono text-muted-foreground">Thực nhận (Net)</div>
              <div className="font-mono text-base sm:text-lg font-bold text-bull mt-1 tabular-nums">
                {formatUsd(recommendedPayoutNet)}
              </div>
            </div>
            <div className="rounded-lg border border-border bg-background/60 p-2.5 sm:p-3">
              <div className="text-[11px] font-mono text-muted-foreground">Sàn Loss sau rút</div>
              <div className="font-mono text-base sm:text-lg font-bold text-foreground mt-1 tabular-nums">
                {formatUsd(floorAfterPayout)}
              </div>
            </div>
            <div className="rounded-lg border border-border bg-background/60 p-2.5 sm:p-3">
              <div className="text-[11px] font-mono text-muted-foreground">Đệm còn lại</div>
              <div className="font-mono text-base sm:text-lg font-bold text-primary mt-1 tabular-nums">
                {formatUsd(bufferAfterPayout)}
              </div>
            </div>
          </div>

          <ArticleCallout
            variant={bufferAfterPayout <= 0 && model.id === "e8-one-100k" ? "danger" : "info"}
            title={`Kết quả: ${eligibilityStatus}`}
            icon={ShieldCheckIcon}
          >
            {simNote}
          </ArticleCallout>
        </ArticleCard>
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 6: NỀN TẢNG, ĐÒN BẨY & GIỚI HẠN KỸ THUẬT            */}
      {/* ============================================================ */}
      <ArticleSection
        id="nen-tang-don-bay-va-chi-phi"
        title="5 nền tảng, đòn bẩy và trần 20 lots XAUUSD"
        subtitle="Hedging hay Netting phụ thuộc thị trường, cùng các giới hạn kỹ thuật cứng áp trên mọi tài khoản."
        icon={CoinsIcon}
      >
        <ArticleParagraph>
          Classic và Perpetual hỗ trợ 5 nền tảng: MT5, cTrader, TradeLocker, Match-Trader và E8 Terminal (riêng Perpetual). Khách Mỹ không dùng được MT5/cTrader; khách ngoài Mỹ cần xác minh E8X trước nếu checkout chưa hiện MT5.
        </ArticleParagraph>

        <ArticleCard className="p-0 overflow-hidden my-4">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Nhánh</Table.Head>
                <Table.Head>Forex</Table.Head>
                <Table.Head>Metals / Energy</Table.Head>
                <Table.Head>Indices / Stocks</Table.Head>
                <Table.Head>Crypto</Table.Head>
                <Table.Head>Cơ chế</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {LEVERAGE_PLATFORMS_ROWS.map((row) => (
                <Table.Row key={row.market}>
                  <Table.Cell className="font-semibold text-foreground">{row.market}</Table.Cell>
                  <Table.Cell className="font-mono text-xs">{row.forex}</Table.Cell>
                  <Table.Cell className="font-mono text-xs">{row.metals}</Table.Cell>
                  <Table.Cell className="font-mono text-xs">{row.indices}</Table.Cell>
                  <Table.Cell className="font-mono text-xs">{row.crypto}</Table.Cell>
                  <Table.Cell className="text-xs text-muted-foreground">{row.system}</Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        </ArticleCard>

        <ArticleParagraph>
          Bài <code>5515409</code> đặt ba giới hạn kỹ thuật cứng cho mọi tài khoản, đặc biệt cần lưu ý nếu chạy bot grid hoặc trailing SL dày:
        </ArticleParagraph>

        <ArticleList spacing="tight">
          <li>
            Khối lượng mỗi lệnh: tối đa 50 lots với đa số cặp, riêng Vàng (XAUUSD) khóa ở <strong>20 lots</strong>.
          </li>
          <li>
            Tối đa 100 lệnh đồng thời (gồm lệnh đang mở và lệnh chờ).
          </li>
          <li>
            Tối đa 2.000 server requests/ngày (đặt, hủy, sửa lệnh, kéo SL/TP) và 2.000 vị thế/ngày.
          </li>
        </ArticleList>
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 7: LUẬT HÀNH VI & ĐIỀU KHOẢN CHỮ NHỎ                 */}
      {/* ============================================================ */}
      <ArticleSection
        id="luat-hanh-vi-va-bay-chu-nho"
        title="Luật tin tức ±5 phút, EA và de-risking 1%"
        subtitle="Những điều khoản ít hiện ở trang bán hàng nhưng hay xuất hiện khi xét duyệt payout."
        icon={ShieldAlertIcon}
      >
        <ArticleParagraph>
          Nền tảng không tự chặn lệnh vi phạm tin tức hay trùng EA, nhưng bộ phận rủi ro sẽ rà soát lại trước khi trả thưởng.
        </ArticleParagraph>

        <ArticleCard className="p-0 overflow-hidden my-4">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Quy tắc</Table.Head>
                <Table.Head>E8 One</Table.Head>
                <Table.Head>E8 Pro</Table.Head>
                <Table.Head>E8 Classic (v.2)</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {BEHAVIOR_RULES_ROWS.map((row) => (
                <Table.Row key={row.rule}>
                  <Table.Cell className="font-semibold text-foreground">{row.rule}</Table.Cell>
                  <Table.Cell className="text-xs sm:text-sm">{row.e8One}</Table.Cell>
                  <Table.Cell className="text-xs sm:text-sm">{row.e8Pro}</Table.Cell>
                  <Table.Cell className="text-xs sm:text-sm">{row.e8Classic}</Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        </ArticleCard>

        <ArticleSubheading badge="7.1" title="Bốn điều khoản chữ nhỏ dễ mất payout" />

        <ArticleList>
          <li>
            Tin tức ±5 phút (Performance E8 One): cấm mở, đóng tay, SL/TP, Stop quanh tin đỏ và phát biểu; lãi phát sinh bị trừ lúc rút.
          </li>
          <li>
            EA &ldquo;one strategy per user&rdquo; (<code>6929927</code>): trùng bot thương mại giữa nhiều người có thể bị đóng cả nhóm.
          </li>
          <li>
            All-or-Nothing (E8 One): dễ bị ép de-risk <strong>1%/trade idea</strong>, kéo dài ngày trade hoặc phỏng vấn video.
          </li>
          <li>
            Trần hộ gia đình/IP: $500K/thị trường (One, Pro), $100K (Classic), 3 TK (Zero), 5 TK (Signature), tổng $3,9M. Inactivity: 60 ngày (Futures 7 ngày).
          </li>
        </ArticleList>
      </ArticleSection>

      <ArticleDivider />

      {/* ============================================================ */}
      {/* SECTION 8: TRADER VIỆT NAM & SO SÁNH THỊ TRƯỜNG              */}
      {/* ============================================================ */}
      <ArticleSection
        id="trader-viet-nam-va-doi-chieu"
        title="Hạn mức $200.000, KYC Việt Nam và so sánh"
        subtitle="Đối chiếu trang Accepted Countries (5514278), cổng Rise/WorkMarket và đặt E8 cạnh FTMO, The5ers, IQ Capital."
        icon={GlobeIcon}
      >
        <ArticleParagraph>
          Hồ sơ quốc gia tính theo giấy tờ KYC, không tính theo địa chỉ IP. Trước khi mua gói lớn hoặc CME Futures, trader Việt cần kiểm tra kỹ ba điểm sau.
        </ArticleParagraph>

        <ArticleImage
          src="/images/blog/e8-markets-prop-firm-luat-so-lieu-va-co-che-2026/ban-do-luat-hanh-vi-va-trader-viet.jpg"
          alt="Bản đồ lộ trình tuân thủ, giờ reset 05:00 sáng và cổng thanh toán cho Trader Việt Nam tại E8 Markets"
          caption="Mốc reset 05:00 sáng VN (mùa đông UTC+2), trần $200.000 trên E8 One và thanh toán qua Rise / WorkMarket."
        />

        <ArticleCallout
          variant="warning"
          title="Lưu ý Việt Nam (5514278, 9448411 & 15272556)"
          icon={GlobeIcon}
        >
          <ArticleList spacing="tight">
            <li>
              Nhóm 4 nước (Ấn Độ, VN, Kenya, Indonesia): E8 One tối đa <strong>$200.000</strong> (theo KYC, không phải IP). Pro và Classic (v.2) mở đủ cỡ vốn.
            </li>
            <li>
              Mâu thuẫn Futures: bảng Restricted list có &ldquo;VietNam&rdquo;, nhưng mục $200K ngay dưới lại nhắc Signature/Zero. Hỏi Live Support xác nhận bằng văn bản trước khi mua.
            </li>
            <li>
              Rút tiền: không trả crypto trực tiếp. Qua Rise (Riseworks.io, có stablecoin/crypto sau KYC) hoặc WorkMarket (ngân hàng). Email trùng E8X; min <strong>$100 net</strong> ($125 gross ở 80%, $112 ở 90%).
            </li>
          </ArticleList>
        </ArticleCallout>

        <ArticleParagraph>
          Bảng dưới đặt E8 Markets cạnh ba quỹ đối trọng phổ biến tính đến tháng 12/2026:
        </ArticleParagraph>

        <ArticleCard className="p-0 overflow-hidden my-4">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Quỹ</Table.Head>
                <Table.Head>Mô hình</Table.Head>
                <Table.Head>Drawdown</Table.Head>
                <Table.Head>Consistency</Table.Head>
                <Table.Head>Payout</Table.Head>
                <Table.Head>Độ tin cậy</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {COMPETITOR_ROWS.map((row) => (
                <Table.Row key={row.firm}>
                  <Table.Cell className="font-semibold text-foreground">{row.firm}</Table.Cell>
                  <Table.Cell className="text-xs">{row.model}</Table.Cell>
                  <Table.Cell className="text-xs">{row.drawdown}</Table.Cell>
                  <Table.Cell className="text-xs text-muted-foreground">{row.consistency}</Table.Cell>
                  <Table.Cell className="text-xs">{row.payout}</Table.Cell>
                  <Table.Cell className="text-xs font-medium">{row.trust}</Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        </ArticleCard>
      </ArticleSection>

      <ArticleDivider />

      {/* ============================================================ */}
      {/* SECTION 9: KẾT LUẬN, CHECKLIST & NGUỒN GỐC                   */}
      {/* ============================================================ */}
      <ArticleSection
        id="ket-luan-checklist-va-nguon"
        title="Chọn gói, checklist và 31 nguồn gốc"
        subtitle="Ba hướng chọn nhanh theo cách đánh và năm việc nên làm trước khi thanh toán."
        icon={BookOpenIcon}
      >
        <ArticleParagraph>
          Mỗi gói E8 đánh đổi một điểm bất tiện riêng, nên hãy chọn theo thói quen giữ lệnh thay vì nhìn phí rẻ nhất.
        </ArticleParagraph>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <ArticlePillarCard pillarNumber={1} title="E8 Pro: rút hằng ngày" badgeColor="emerald">
            Phù hợp nếu muốn bỏ Best Day và đánh tin tự do. Chốt lãi dưới 2%/ngày trước 05:00 sáng VN để không bị cắt phần dư.
          </ArticlePillarCard>

          <ArticlePillarCard pillarNumber={2} title="Classic v.2: không buffer" badgeColor="blue">
            Static 4% đứng yên cả sau Payout 1, không giữ buffer 50%. Cân nhắc add-on No Daily nếu hay ôm lệnh lãi qua đêm.
          </ArticlePillarCard>

          <ArticlePillarCard pillarNumber={3} title="E8 One: cân nhắc kỹ" badgeColor="amber">
            Hợp nếu chấp nhận 40% Best Day, tránh tin ±5 phút và không all-in. Vì Trustpilot đang ẩn điểm, chỉ mua cỡ vốn chịu được rủi ro.
          </ArticlePillarCard>
        </div>

        <ArticleQuote
          quote="Tại E8 Markets, phần khó không nằm ở Challenge 1 vòng mà ở việc khớp loại Drawdown với thói quen qua đêm và giữ đệm sau lần rút đầu."
          context="Charterm Research Desk · 12/2026"
        />

        <ArticleCard className="p-4 sm:p-5 space-y-3 my-4">
          <div className="flex items-center gap-2 font-serif font-semibold text-foreground">
            <TrendingUpIcon className="h-4 w-4 text-primary shrink-0" />
            <span>Checklist 5 bước trước khi mua E8 Markets</span>
          </div>
          <ArticleList ordered spacing="tight">
            <li>Hoàn tất KYC E8X để mở MT5, kiểm tra trần $200.000 (E8 One) và trạng thái Futures.</li>
            <li>Đặt ngưỡng dừng ngày thấp hơn Daily DD ít nhất 20% để chừa trượt giá.</li>
            <li>Chụp Loss Level lúc 05:00 sáng VN (mùa hè 04:00) để đối chất khi lệch số.</li>
            <li>Không rút 100% lãi trên E8 One; chừa đệm tối thiểu 2%–3%.</li>
            <li>Email E8X trùng Rise/WorkMarket; đóng ≥1 lệnh mỗi 60 ngày (Futures: 7 ngày).</li>
          </ArticleList>
        </ArticleCard>

        <ArticleSubheading badge="9.1" title="31 bài Help Center và nguồn ngoài (04/12/2026)" />

        <ArticleParagraph>
          Toàn bộ thông số trích từ 30 bài trên <code>help.e8markets.com/en/</code>, 1 bài trên <code>helpfutures.e8markets.com/en/</code> và hồ sơ kiểm chứng độc lập:
        </ArticleParagraph>

        <ArticleCard className="p-0 overflow-hidden">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Nhóm tài liệu</Table.Head>
                <Table.Head>Đường dẫn</Table.Head>
                <Table.Head>Phạm vi</Table.Head>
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
