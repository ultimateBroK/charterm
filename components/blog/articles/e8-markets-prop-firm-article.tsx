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
import { E8MarketsDrawdownMechanicsChart } from "../diagrams/charts/e8-markets-drawdown-mechanics-chart";
import { E8MarketsPayoutBufferChart } from "../diagrams/charts/e8-markets-payout-buffer-chart";
import { E8MarketsCostMatrixChart } from "../diagrams/charts/e8-markets-cost-matrix-chart";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { Table } from "@/components/panelui/table";

const SECTIONS: BlogSectionItem[] = [
  {
    id: "tong-quan-phap-ly",
    label: "E8 Markets là gì? Hành trình 2021–2026, 3 pháp nhân & Hệ sinh thái SimFi™",
    icon: Building2Icon,
    cat: "Tổng quan & Pháp lý",
  },
  {
    id: "so-lieu-va-due-diligence",
    label: "Số liệu công bố ($76,7M+ / 11h–24h) & Cảnh báo Trustpilot 12/2026",
    icon: BarChart3Icon,
    cat: "Due Diligence",
  },
  {
    id: "he-sinh-thai-5-dong-tai-khoan",
    label: "Bản đồ 5 dòng tài khoản 1-Phase: E8 One, E8 Pro, E8 Classic v.2, Signature & Zero",
    icon: LayersIcon,
    cat: "Cấu trúc sản phẩm",
  },
  {
    id: "giai-phau-drawdown-va-reset",
    label: "Giải phẫu 4 cơ chế Drawdown, Daily Pause 2% & Đồng hồ Reset 05:00 sáng VN",
    icon: ShieldCheckIcon,
    cat: "Quản trị rủi ro",
  },
  {
    id: "luat-payout-va-bo-mo-phong",
    label: "Best Day 40%/35%, Cơ chế Buffer 50/50, Cap 2% & Bộ mô phỏng Payout tương tác",
    icon: CalculatorIcon,
    cat: "Payout & Mô phỏng",
  },
  {
    id: "nen-tang-don-bay-va-chi-phi",
    label: "5 nền tảng thực thi, Hedging vs. Netting, Đòn bẩy & Giới hạn kỹ thuật 20 lots Vàng",
    icon: CoinsIcon,
    cat: "Hạ tầng & Phí",
  },
  {
    id: "luat-hanh-vi-va-bay-chu-nho",
    label: "Luật hành vi: Tin tức ±5 phút, Inactivity 60/7 ngày, EA 1-Strategy & De-risking 1%",
    icon: ShieldAlertIcon,
    cat: "Luật hành vi",
  },
  {
    id: "trader-viet-nam-va-doi-chieu",
    label: "Bản đồ cho Trader Việt Nam (Trần $200K, Cấm Futures, Rise/WorkMarket) & So sánh quỹ",
    icon: GlobeIcon,
    cat: "Trader Việt & So sánh",
  },
  {
    id: "ket-luan-checklist-va-nguon",
    label: "Kết luận, 5 nguyên tắc sống sót, Checklist trước khi mua & Nguồn gốc Help Center",
    icon: BookOpenIcon,
    cat: "Tổng kết & Nguồn",
  },
];

/* ------------------------------------------------------------------ */
/* Verified Primary Data (help.e8markets.com/en/ & Trustpilot 12/2026)*/
/* ------------------------------------------------------------------ */

const KPI_CARDS = [
  {
    value: "$76,7M+",
    label: "Tổng thưởng công bố đã chi trả qua 22.606+ lượt rút (trung bình ~$3.393/lượt; kỷ lục $105.508)",
  },
  {
    value: "11h / 24h",
    label: "Trung vị duyệt nội bộ (11h) và tiền về Rise/WorkMarket (24h) giai đoạn 01–05/2026 (tối đa 5 ngày làm việc)",
  },
  {
    value: "17,7%",
    label: "Tỷ lệ đỗ (pass rate) từng được E8 công bố cho nhóm trader active (01/2023–03/2024)",
  },
  {
    value: "Flagged",
    label: "Trustpilot (3.311 review) đang tạm ẩn điểm vì vi phạm quy chuẩn fake reviews; PropFirmMatch đạt 4,8/5",
  },
  {
    value: "$200K Cap",
    label: "Hạn mức E8 One tối đa cho KYC Việt Nam ($500K toàn cầu); mảng Futures có mặt VN trong danh sách hạn chế",
  },
];

const DUE_DILIGENCE_ROWS = [
  {
    item: "Pháp nhân vận hành & Địa chỉ",
    data: "3 thực thể: E8 Funding LLC (Dallas, TX) · E8 Markets Ltd (Saint Lucia #2025-00347) · Digital Renaissance LLC (Puerto Rico)",
    audit: "Thành lập 11/2021 bởi CEO Dylan Elchami (cựu CIO Digital Renaissance Management), văn phòng vận hành thêm tại Prague (CH Séc). Không phải broker được FCA/CFTC cấp phép; không nhận tiền gửi ký quỹ.",
  },
  {
    item: "Bản chất tài khoản SimFi™",
    data: "100% Demo mô phỏng ở cả Challenge lẫn Performance",
    audit: "Tài liệu chính thức (5514957) khẳng định: 'Market data is real. The capital is not.' Cả hai giai đoạn đều khớp lệnh mô phỏng và chi trả thưởng từ mô hình doanh thu phí thi.",
  },
  {
    item: "Hồ sơ Trustpilot (04/12/2026)",
    data: "3.311 đánh giá · 84% 5 sao · 10% 1 sao · Rating đang bị ẩn",
    audit: "Banner cảnh báo đỏ trên Trustpilot: 'Rating unavailable due to a breach of our guidelines — We've removed a number of fake reviews for this company'. Điểm đối trọng: PropFirmMatch giữ mức 4,79–4,8/5 (~486 đánh giá).",
  },
  {
    item: "Tốc độ thanh toán thực tế",
    data: "Trung vị 11 giờ duyệt · 24 giờ tiền về ví/ngân hàng",
    audit: "Thống kê chính thức 01/01–01/05/2026. Lưu ý: 50% nhanh hơn trung vị, nhưng tối đa có thể tới 5 ngày làm việc tùy KYC của Rise/WorkMarket và không xử lý vào cuối tuần.",
  },
  {
    item: "Tranh chấp nổi bật (11/2026)",
    data: "De-risking 1%/trade idea · Trượt giá Perpetuals · Lỗi đồng bộ Daily DD",
    audit: "Các review 1 sao cuối tháng 11/2026 phản ánh: bị ép giảm rủi ro về 1% và khấu trừ payout theo quyền đánh giá của Risk Team; trượt giá mạnh trên E8 Perpetual; hoặc bị đánh fail Daily DD dù lịch dashboard chưa chạm.",
  },
];

const FIVE_PRODUCTS_ROWS = [
  {
    product: "E8 One",
    markets: "Classic Markets · Perpetual Futures",
    target: "6%–21% (Preset 9% · Tỷ lệ 1,5 × Dynamic DD)",
    daily: "3%–9,2% Hard (trên Balance đầu ngày)",
    maxDd: "Dynamic 4%–14% (bám Closed Balance, khóa ở vốn gốc)",
    consistency: "Thi: Không · Funded: 40% Best Day",
    payout: "On-Demand (min >50% Daily DD, từ 3 ngày) · 80% / 90% / 100% · Cần giữ buffer",
  },
  {
    product: "E8 Pro",
    markets: "Classic Markets · Perpetual Futures",
    target: "6% / 8% / 10% (Preset 8%)",
    daily: "2,5% Hard (trên Balance đầu ngày)",
    maxDd: "Static 6% / 8% / 10% (nhảy lên khóa vốn gốc sau Payout 1)",
    consistency: "Không Best Day · Cap lãi 2%/ngày (cắt phần vượt lúc 00:00–01:00)",
    payout: "Hằng ngày (min 1% lãi/chu kỳ) · 50% rút + 50% buffer · 80% / 100%",
  },
  {
    product: "E8 Classic (v.2)",
    markets: "Classic Markets · Perpetual Futures",
    target: "8%",
    daily: "2% Hard trên max(Balance, Equity) đầu ngày HOẶC Không Daily DD",
    maxDd: "Static 4% cố định vĩnh viễn (không bao giờ dịch chuyển)",
    consistency: "Không Consistency · Funded: Lãi tin tức tính tối đa 40%",
    payout: "Hằng ngày (nhiều lần/ngày), min $100 net · Không buffer · 80% / 90%",
  },
  {
    product: "E8 Signature",
    markets: "CME Futures (VN nằm trong bảng hạn chế)",
    target: "6% ($1.500–$9.000)",
    daily: "Thi: Không · Funded: 2% Daily Pause (Soft breach, khóa hết ngày)",
    maxDd: "EOD Dynamic ($1K / $2K / $3K / $4K), khóa tại vốn gốc",
    consistency: "Thi: Không · Funded: 35% Best Day + 5 ngày lãi >=0,3% (từ Payout 2)",
    payout: "On-Demand, buffer = EOD DD, có Payout Cap · Tối đa 4 lần rồi reset free · 80%",
  },
  {
    product: "E8 Zero (Starter/Max)",
    markets: "CME Futures (VN nằm trong bảng hạn chế)",
    target: "$1.500–$13.500 (~6%–6,75%)",
    daily: "Không có Daily Limit",
    maxDd: "EOD Dynamic ($1K–$6K; Challenge không khóa, Funded khóa ở vốn gốc)",
    consistency: "Thi: 40% Best Day (min 3 ngày) · Funded: Không Consistency",
    payout: "Hằng ngày, min $100, có Payout Cap · Tối đa 4 lần (mua từ 01/10/2026) · 80% / 100%",
  },
];

const PRICING_ROWS = [
  {
    size: "$2.000",
    one: "—",
    pro: "—",
    classic2: "$29",
    classicNo: "$36",
    signature: "—",
  },
  {
    size: "$5.000",
    one: "$48",
    pro: "$32",
    classic2: "$59",
    classicNo: "$69",
    signature: "—",
  },
  {
    size: "$10.000",
    one: "$88",
    pro: "$68",
    classic2: "$119",
    classicNo: "$129",
    signature: "—",
  },
  {
    size: "$25.000",
    one: "$188",
    pro: "$148",
    classic2: "$229",
    classicNo: "$319",
    signature: "$120",
  },
  {
    size: "$50.000",
    one: "$288",
    pro: "$228",
    classic2: "$449",
    classicNo: "$629",
    signature: "$170",
  },
  {
    size: "$100.000",
    one: "$488",
    pro: "$488",
    classic2: "—",
    classicNo: "—",
    signature: "$280",
  },
  {
    size: "$150.000",
    one: "—",
    pro: "—",
    classic2: "—",
    classicNo: "—",
    signature: "$450",
  },
  {
    size: "$200.000",
    one: "$798 (Trần VN)",
    pro: "$998",
    classic2: "—",
    classicNo: "—",
    signature: "—",
  },
  {
    size: "$400.000",
    one: "$1.598 (Khóa VN)",
    pro: "$2.098",
    classic2: "—",
    classicNo: "—",
    signature: "—",
  },
  {
    size: "$500.000",
    one: "$1.998 (Khóa VN)",
    pro: "$2.598",
    classic2: "—",
    classicNo: "—",
    signature: "—",
  },
];

const E8_ONE_CUSTOM_TIERS = [
  { dynDd: "4%", dailyDd: "3,0%", target: "6,0%", ratio: "1,50×", fit: "Lướt sóng nhanh, yêu cầu độ chính xác điểm vào cao" },
  { dynDd: "6% (Preset)", dailyDd: "4,0%", target: "9,0%", ratio: "1,50×", fit: "Cấu hình cân bằng mặc định của E8 One" },
  { dynDd: "8%", dailyDd: "5,3%", target: "12,0%", ratio: "1,50×", fit: "Swing giữ lệnh nhiều ngày, chịu nhịp rung lắc" },
  { dynDd: "10%", dailyDd: "6,6%", target: "15,0%", ratio: "1,50×", fit: "Đánh trung hạn, ưu tiên đệm lỗ tổng rộng" },
  { dynDd: "14%", dailyDd: "9,2%", target: "21,0%", ratio: "1,50×", fit: "Đệm lỗ tối đa trên Classic/Perpetual (phí mua cao nhất)" },
];

const LEVERAGE_PLATFORMS_ROWS = [
  {
    market: "Classic Markets (E8 One / Pro)",
    forex: "1:30",
    metals: "1:15",
    indices: "1:15",
    crypto: "1:1",
    system: "Hedging (đóng/mở song song trong cùng 1 TK) · Swap-free (+10% phí)",
  },
  {
    market: "Perpetual Futures (E8 One / Pro)",
    forex: "1:25",
    metals: "1:15 · Energy 1:15",
    indices: "1:15 · Stocks 1:5",
    crypto: "BTC/ETH 1:15 · Altcoins 1:2",
    system: "Netting (lệnh ngược chiều tự triệt tiêu) · E8 Terminal hỗ trợ",
  },
  {
    market: "E8 Classic (v.2)",
    forex: "1:25",
    metals: "1:20 · Energy 1:10",
    indices: "1:30 · Stocks 1:5",
    crypto: "BTC/ETH 1:15 · Altcoins 1:3",
    system: "Classic = Hedging · Perpetual = Netting · Có tùy chọn Raw Spread / No Comm",
  },
  {
    market: "E8 Signature (Futures)",
    forex: "Theo hợp đồng",
    metals: "2–12 Contracts",
    indices: "2–12 Contracts ($20K–$120K margin)",
    crypto: "—",
    system: "Netting · Đóng toàn bộ lệnh lúc 23:00 Server Time (mở lại 00:15)",
  },
];

const BEHAVIOR_RULES_ROWS = [
  {
    rule: "Giao dịch tin mạnh (High-Impact News)",
    e8One: "Thi: Tự do · Funded: CẤM ±5 phút quanh tin (mở, đóng, SL/TP, Stop)",
    e8Pro: "Được phép cả 2 vòng (cảnh báo trượt giá tự chịu)",
    e8Classic: "Thi: Tự do · Funded: Lãi sinh ra trong cửa sổ tin chỉ tính 40%",
  },
  {
    rule: "Giữ qua đêm & Cuối tuần",
    e8One: "Được phép cả 2 vòng (tự chịu gap/giãn spread)",
    e8Pro: "Được phép cả 2 vòng (tự chịu gap/giãn spread)",
    e8Classic: "Được phép cả 2 vòng (chú ý equity đầu ngày tính Daily DD)",
  },
  {
    rule: "Không hoạt động (Inactivity)",
    e8One: "60 ngày (Classic/Perpetual) · Đóng ít nhất 1 lệnh (kể cả 0,1 lot)",
    e8Pro: "60 ngày (Classic/Perpetual) · Áp dụng cả TK mới mua chưa trade",
    e8Classic: "60 ngày (Classic/Perpetual) · Nhắn Support trước nếu đi vắng dài",
  },
  {
    rule: "Expert Advisor (EA) & Copy Trade",
    e8One: "Cho phép EA riêng & copy giữa các TK chính chủ; CẤM trùng EA với người khác",
    e8Pro: "Cho phép EA riêng & copy giữa các TK chính chủ; CẤM trùng chiến lược",
    e8Classic: "Cho phép EA riêng & copy giữa các TK chính chủ; 1 Profile E8X duy nhất",
  },
  {
    rule: "Hedging chéo & All-or-Nothing",
    e8One: "CẤM hedge chéo nhiều TK · CẤM dồn hết Daily DD vào 1 lệnh (de-risk 1%)",
    e8Pro: "CẤM hedge chéo nhiều TK · 2% Daily Profit Cap chặn lệnh all-in",
    e8Classic: "CẤM hedge chéo nhiều TK · Chỉ được hedge trong nội bộ 1 TK Classic",
  },
];

const COMPETITOR_ROWS = [
  {
    firm: "E8 Markets (One / Pro / Classic v.2)",
    model: "100% 1-Phase SimFi™ (5 dòng)",
    drawdown: "One: Dynamic 6% khóa gốc · Pro: Static 8% nhảy sau rút 1 · Classic: Static 4% cố định",
    consistency: "One: 40% Best Day · Pro: Cap 2%/ngày + 50/50 Buffer · Classic: 0% Consistency",
    payout: "On-Demand / Hằng ngày · Rise / WorkMarket (min $100) · Trung vị 11h–24h",
    trust: "PropFirmMatch 4,8/5 · Trustpilot bị ẩn điểm vì fake reviews",
  },
  {
    firm: "FTMO (2-Step & 1-Step)",
    model: "2-Step & 1-Step CFD/Futures",
    drawdown: "Static 10% (2-Step) · EoD 10% (1-Step)",
    consistency: "2-Step: Không · 1-Step: 50% Consistency (từ 10/2026)",
    payout: "80% -> 90% · Hoàn 100% phí thi ở Payout 1 · Bank / Crypto / Skrill",
    trust: "Trustpilot 4,8/5 (58.000+ đánh giá) — Chuẩn mực đầu ngành",
  },
  {
    firm: "The5ers (High Stakes / Hyper)",
    model: "2-Step & Instant Growth",
    drawdown: "Static 10% (HS cũ) / 8% (HS mới) · Daily max(Balance, Equity)",
    consistency: "Không Consistency (High Stakes có min 3 ngày lãi)",
    payout: "80% -> 100% · Rise / Crypto · Không trần rút",
    trust: "Trustpilot 4,7–4,8/5 (45.000+ đánh giá)",
  },
  {
    firm: "IQ Capital (Core / Flex)",
    model: "1-Step Crypto / CFD / Futures",
    drawdown: "EoD Trailing 5%–6% (khóa vốn gốc sau Payout 1)",
    consistency: "Core: 30% Best Day + Max Pos Loss 0,5% (3 Strikes) · Flex: Không",
    payout: "90/10 phẳng · Rút trực tiếp USDC (ERC-20) hoặc Rise/Bank · ~3h",
    trust: "Trustpilot 4,7/5 (697 đánh giá) · Trả lời review xấu chậm",
  },
];

const SOURCES = [
  {
    source: "E8 Product Overviews & Account Specs",
    url: "help.e8markets.com/en/articles/13106558 · 11775980 · 15274219 · 18310577 · 11755943 · 8880316",
    scope: "Đối chiếu toàn bộ thông số E8 One, E8 Pro, E8 Classic (v.2), E8 Signature, Custom Account & bảng giá gốc.",
  },
  {
    source: "E8 Futures Help Center (E8 Zero)",
    url: "helpfutures.e8markets.com/en/articles/15935817-e8-zero-starter-and-max",
    scope: "Cấu trúc E8 Zero Starter/Max, 40% Best Day ở Challenge, mốc giới hạn 4 lần rút từ 01/10/2026 và giờ đóng lệnh 15:10 CT.",
  },
  {
    source: "E8 Drawdown & Guardrails",
    url: "help.e8markets.com/en/articles/11769446 · 11782996 · 13653031 · 11864596 · 11969807 · 15319043",
    scope: "Công thức Daily Drawdown, Dynamic Drawdown, Static Drawdown, EOD Dynamic, Daily Pause 2% và Daily Profit Cap 2%.",
  },
  {
    source: "E8 Payout Mechanics & Consistency",
    url: "help.e8markets.com/en/articles/9448349 · 9323884 · 13653464 · 11940573 · 10450125 · 11865587 · 15272556 · 9448411",
    scope: "Payout On Demand, Buffer E8 One/Pro/Signature, Best Day 40%/35%, thống kê tốc độ 11h/24h, cổng Rise/WorkMarket/Aeropay.",
  },
  {
    source: "E8 Behavioral, Tech & Geo Policies",
    url: "help.e8markets.com/en/articles/6929927 · 9185497 · 5514966 · 9453425 · 5515409 · 5515039 · 9799834 · 5514278 · 10305202",
    scope: "Luật tin tức ±5 phút, qua đêm, inactivity 60/7 ngày, max 20 lots XAUUSD, phân bổ $3,9M, danh sách quốc gia VN và Server Time UTC+2.",
  },
  {
    source: "Trustpilot & Independent Audits (12/2026)",
    url: "trustpilot.com/review/e8markets.com · traderverified.com · fundedtrading.com · propfirmsfinder.com",
    scope: "Kiểm chứng 3.311 review Trustpilot (rating đang bị ẩn do fake reviews), cấu trúc 3 pháp nhân, pass rate 17,7% và tổng payout $76,7M+.",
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
    ruleTag: "40% Best Day · Min rút >$2.000 · Phải tự chừa Buffer",
  },
  "e8-pro-100k": {
    id: "e8-pro-100k",
    label: "E8 Pro $100K (8% Static · Cap 2% · 50/50)",
    size: 100000,
    splitPct: 100,
    fee: 488,
    ddFloorInitial: 92000,
    ruleTag: "0% Best Day · Cap $2.000/ngày · Giữ 50% Buffer tự động",
  },
  "e8-classic-50k": {
    id: "e8-classic-50k",
    label: "E8 Classic v.2 $50K (4% Static · 0% Cons)",
    size: 50000,
    splitPct: 90,
    fee: 449,
    ddFloorInitial: 48000,
    ruleTag: "0% Best Day · Static $48K cố định · Không giữ Buffer",
  },
};

const SIM_SCENARIOS: Record<
  SimScenarioId,
  { id: SimScenarioId; label: string; day1: number; day2: number; day3: number; withdrawRatio: number }
> = {
  steady: {
    id: "steady",
    label: "Đều tay 3 phiên (+$1.8K / +$1.6K / +$1.7K)",
    day1: 1800,
    day2: 1600,
    day3: 1700,
    withdrawRatio: 0.55,
  },
  spiky: {
    id: "spiky",
    label: "1 ngày bùng nổ (+$3.2K / +$900 / +$900)",
    day1: 3200,
    day2: 900,
    day3: 900,
    withdrawRatio: 0.7,
  },
  aggressive: {
    id: "aggressive",
    label: "Đánh lớn rút kịch trần (+$2.4K / +$2.4K / +$1.2K)",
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
    // On E8 One 6% Dynamic DD, if profit >= 6% ($6,000), floor locks at $100,000; if < 6%, floor = 100,000 + totalCountedProfit - 6,000
    const dynamicDdAmount = model.size * 0.06;
    floorAfterPayout =
      totalCountedProfit >= dynamicDdAmount
        ? model.size
        : model.size - (dynamicDdAmount - totalCountedProfit);
    const balanceAfter = model.size + totalCountedProfit - grossRequested;
    bufferAfterPayout = balanceAfter - floorAfterPayout;

    if (!passesBestDay) {
      eligibilityStatus = `Chưa đủ 40% Best Day (cần thêm ${formatUsd(requiredTotalProfit - totalCountedProfit)} lãi)`;
      recommendedPayoutNet = 0;
      simNote = `Ngày đỉnh ${formatUsd(bestDayUsd)} chiếm ${bestDaySharePct.toFixed(1)}% tổng lãi (>40%). Không bị mất tài khoản, nhưng phải giao dịch tiếp tới tối thiểu ${formatUsd(requiredTotalProfit)} tổng lãi.`;
    } else if (netReceived < minPayoutNet) {
      eligibilityStatus = `Chưa đạt mức rút tối thiểu (>${formatUsd(2000)} net)`;
      recommendedPayoutNet = 0;
      simNote = `Lãi đã đạt Best Day nhưng phần rút ròng ${formatUsd(netReceived)} nhỏ hơn ngưỡng >50% Daily DD ($2.000,01).`;
    } else if (bufferAfterPayout <= 0) {
      eligibilityStatus = "CẢNH BÁO CHÁY TÀI KHOẢN KHI RÚT 100%";
      recommendedPayoutNet = netReceived;
      simNote = `Rút toàn bộ ${formatUsd(grossRequested)} kéo Balance về đúng Loss Level ${formatUsd(floorAfterPayout)} -> Đệm còn $0 (Cháy ngay lập tức). Hãy chừa lại tối thiểu 2%–3% làm đệm.`;
    } else {
      eligibilityStatus = "Đủ điều kiện & An toàn";
      recommendedPayoutNet = netReceived;
      simNote = `Rút ${formatUsd(grossRequested)} (thực nhận ${formatUsd(netReceived)} sau ${model.splitPct}% split). Balance còn ${formatUsd(balanceAfter)}, sàn ở ${formatUsd(floorAfterPayout)}, đệm an toàn còn ${formatUsd(bufferAfterPayout)}.`;
    }
  } else if (model.id === "e8-pro-100k") {
    const minCycleProfit = model.size * 0.01;
    maxRequestableGross = Math.round(totalCountedProfit * 0.5);
    recommendedPayoutNet = Math.round((maxRequestableGross * model.splitPct) / 100);
    floorAfterPayout = model.size; // Moves to initial balance upon first payout
    bufferAfterPayout = totalCountedProfit - maxRequestableGross;
    if (totalCountedProfit < minCycleProfit) {
      eligibilityStatus = `Cần tối thiểu 1% lãi (${formatUsd(minCycleProfit)})`;
    } else {
      eligibilityStatus = "Đủ điều kiện rút hằng ngày (50/50)";
    }
    simNote = `Không có Best Day Rule. Tuy nhiên ${forfeitedUsd > 0 ? `${formatUsd(forfeitedUsd)} vượt trần 2%/ngày đã bị xóa lúc 00:00 server. ` : ""}50% (${formatUsd(maxRequestableGross)}) được rút, 50% (${formatUsd(bufferAfterPayout)}) tự động giữ lại làm đệm phía trên sàn khóa $100.000.`;
  } else {
    // E8 Classic v.2 $50K
    const minNet = 100;
    const grossRequested = Math.round(totalCountedProfit * scenario.withdrawRatio);
    const netReceived = Math.round((grossRequested * model.splitPct) / 100);
    floorAfterPayout = 48000; // Static 4% never moves
    const balanceAfter = model.size + totalCountedProfit - grossRequested;
    bufferAfterPayout = balanceAfter - floorAfterPayout;
    eligibilityStatus =
      netReceived >= minNet ? "Đủ điều kiện rút hằng ngày (Không Buffer)" : "Chưa đạt tối thiểu $100 net";
    recommendedPayoutNet = netReceived >= minNet ? netReceived : 0;
    simNote = `Static 4% ($48.000) KHÔNG BAO GIỜ dịch chuyển. Ngay cả khi rút ${scenario.withdrawRatio === 1 ? "100%" : `${Math.round(scenario.withdrawRatio * 100)}%`} lãi (${formatUsd(grossRequested)}, nhận ${formatUsd(netReceived)}), bạn vẫn giữ nguyên toàn bộ đệm $2.000 gốc.`;
  }

  return (
    <BlogArticleShell sections={SECTIONS} themeColor="blue" readTime="26 phút đọc">
      {/* ============================================================ */}
      {/* EPIGRAPH & KPI SUMMARY                                       */}
      {/* ============================================================ */}
      <ArticleEpigraph
        kicker="HỒ SƠ NGHIÊN CỨU QUỸ PROP · HELP.E8MARKETS.COM/EN/ (12/2026)"
        quote="E8 Markets là một trong số ít quỹ chuyển hoàn toàn sang mô hình 1-Phase SimFi™ với quyền tùy biến sâu nhất thị trường — từ Dynamic Drawdown, Static nhảy trần cho đến Static 4% cố định vĩnh viễn. Nhưng giữa 5 dòng sản phẩm có cái tên na ná nhau, ranh giới giữa rút tiền mượt và mất trắng lợi nhuận nằm ở những chi tiết kỹ thuật ít người đọc: khóa sàn sau Payout 1, cửa sổ tin tức ±5 phút, trần $200.000 cho Việt Nam và cờ cảnh báo Trustpilot cuối năm 2026."
        author="Charterm Research Desk — Kiểm toán tài liệu gốc help.e8markets.com/en/"
        date="04/12/2026"
        sourceUrl="https://help.e8markets.com/en/"
        sourceLabel="E8 Markets Help Center"
        themeColor="blue"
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
      {/* SECTION 1: TỔNG QUAN PHÁP LÝ & SIMFI                         */}
      {/* ============================================================ */}
      <ArticleSection
        id="tong-quan-phap-ly"
        title="E8 Markets là gì? Hành trình 2021–2026, 3 pháp nhân & Hệ sinh thái SimFi™"
        subtitle="Từ tiền thân E8 Funding tại Dallas đến mô hình đánh giá 1 vòng (Single-Phase) đa thị trường và kiến trúc pháp lý ba thực thể."
        icon={Building2Icon}
      >
        <ArticleParagraph>
          Được thành lập vào <strong>tháng 11/2021</strong> dưới tên gọi ban đầu là <em>E8 Funding</em> bởi CEO{" "}
          <strong>Dylan Elchami</strong> (cựu CIO tại <em>Digital Renaissance Management</em>), quỹ chính thức tái định vị thương hiệu thành{" "}
          <strong>E8 Markets</strong> vào cuối năm 2023. Khác với thế hệ quỹ prop 2 vòng truyền thống (FTMO 2-Step, The5ers High Stakes), E8 Markets đã loại bỏ các thử thách 2–3 pha cũ để tập trung 100% vào cấu trúc{" "}
          <strong>1-Phase (Single-Phase)</strong> mang tên thương mại <strong>SimFi™</strong>, phủ ba nhánh thị trường: Classic Markets (FX/CFD), Perpetual Futures và CME Futures.
        </ArticleParagraph>

        <ArticleParagraph>
          Về bản chất pháp lý và thực thi, tài liệu chính thức{" "}
          <em>Is my account Live or Demo?</em> trên <code>help.e8markets.com</code> khẳng định thẳng thắn: cả tài khoản thi (<strong>SimFi™ Challenge</strong>) lẫn tài khoản cấp vốn (<strong>SimFi™ Performance</strong>) đều là{" "}
          <strong>tài khoản demo chạy trong môi trường mô phỏng</strong> kết nối nguồn giá thị trường thật (<em>&ldquo;The market data is real. The capital is not&rdquo;</em>). E8 không phải là nhà môi giới chứng khoán hay sàn giao dịch chịu giám sát của CFTC/FCA và không nhận tiền ký quỹ đầu tư từ khách hàng.
        </ArticleParagraph>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 my-4">
          <ArticleCard variant="blue" className="p-4 space-y-1.5">
            <div className="font-mono text-xs uppercase tracking-wider text-muted-foreground">
              Thực thể Hoa Kỳ
            </div>
            <div className="font-serif font-semibold text-foreground">E8 Funding LLC (Dallas, TX)</div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Địa chỉ đăng ký tại <em>4101 McEwen Rd, Suite 205, Dallas, TX 75244</em>, vận hành cùng văn phòng điều hành tại Prague (CH Séc). Phụ trách các tài khoản chạy trên <strong>TradeLocker, cTrader và Match-Trader</strong>.
            </p>
          </ArticleCard>
          <ArticleCard variant="emerald" className="p-4 space-y-1.5">
            <div className="font-mono text-xs uppercase tracking-wider text-muted-foreground">
              Thực thể Offshore (MT5)
            </div>
            <div className="font-serif font-semibold text-foreground">E8 Markets Ltd (Saint Lucia)</div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Đăng ký tại Saint Lucia với mã doanh nghiệp <code>2025-00347</code>. Đây là pháp nhân đứng ra cung cấp và vận hành toàn bộ nhánh tài khoản sử dụng phần mềm <strong>MetaTrader 5 (MT5)</strong> cho khách hàng ngoài Hoa Kỳ.
            </p>
          </ArticleCard>
          <ArticleCard variant="amber" className="p-4 space-y-1.5">
            <div className="font-mono text-xs uppercase tracking-wider text-muted-foreground">
              Quản trị nền tảng web
            </div>
            <div className="font-serif font-semibold text-foreground">Digital Renaissance LLC</div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Đăng ký tại <strong>Puerto Rico</strong>, giữ vai trò quản trị chính sách website và hệ sinh thái dashboard <code>e8x.e8markets.com</code>. Phân tách pháp nhân giúp quỹ né được rào cản cấp phép MT5 của MetaQuotes tại Mỹ.
            </p>
          </ArticleCard>
        </div>
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 2: SỐ LIỆU CÔNG BỐ & DUE DILIGENCE                   */}
      {/* ============================================================ */}
      <ArticleSection
        id="so-lieu-va-due-diligence"
        title="Số liệu công bố ($76,7M+ / 11h–24h) & Cảnh báo Trustpilot 12/2026"
        subtitle="Đặt bảng thống kê chi trả của E8 Markets cạnh dữ liệu kiểm chứng độc lập từ Trustpilot, PropFirmMatch và hồ sơ khiếu nại tháng 11/2026."
        icon={BarChart3Icon}
      >
        <ArticleParagraph>
          Trên bảng theo dõi thanh toán công khai (<code>e8markets.com/e8-traders-stories</code>), E8 Markets ghi nhận hơn{" "}
          <strong>$76,7 triệu USD</strong> ($76.708.711) đã chi trả qua <strong>22.606 lượt rút tiền</strong>, đạt giá trị trung bình khoảng <strong>$3.393/lượt</strong> (khoản rút đơn lẻ lớn nhất từng xác nhận đạt <strong>$105.508</strong> vào tháng 02/2026). Theo số liệu nội bộ được Help Center cập nhật cho giai đoạn <strong>01/01 – 01/05/2026</strong>, thời gian trung vị từ lúc bấm rút đến khi đội ngũ duyệt là <strong>11 giờ</strong>, và thời gian trung vị để tiền về ví <strong>Rise hoặc WorkMarket là 24 giờ</strong> (50% giao dịch xong trong 24h; 50% còn lại có thể mất tối đa tới <strong>5 ngày làm việc</strong> nếu vướng cuối tuần hoặc xác minh KYC lần đầu).
        </ArticleParagraph>

        <ArticleCard className="p-0 overflow-hidden my-4">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Hạng mục kiểm toán</Table.Head>
                <Table.Head>Số liệu ghi nhận</Table.Head>
                <Table.Head>Bối cảnh kiểm chứng &amp; Lưu ý rủi ro</Table.Head>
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
          title="Cảnh báo Due Diligence (04/12/2026): Trustpilot tạm ẩn điểm đánh giá của E8 Markets"
          icon={AlertTriangleIcon}
        >
          <p>
            Khi kiểm tra trực tiếp hồ sơ <code>trustpilot.com/review/e8markets.com</code> vào ngày <strong>04/12/2026</strong>, trang của E8 Markets hiện đang treo cảnh báo đỏ: <em>&ldquo;This company&apos;s rating is unavailable due to a breach of our guidelines — We&apos;ve removed a number of fake reviews for this company&rdquo;</em> trên tổng số <strong>3.311 đánh giá</strong> (84% 5 sao, 10% 1 sao). Trước khi bị rút điểm, mức rating dao động quanh 4,3–4,4/5 (giảm từ đỉnh 4,7/5 năm 2024).
          </p>
          <p>
            Dù E8 vẫn giữ điểm <strong>4,79–4,8/5</strong> trên <em>PropFirmMatch</em> (~486 review) và lịch sử chi trả kéo dài từ 2021, ba nhóm khiếu nại 1 sao lặp lại dày đặc cuối tháng 11/2026 cần được ghi nhận nghiêm túc: (1) tranh chấp bị đánh fail Daily Drawdown dù lịch dashboard không hiển thị chạm ngưỡng; (2) trượt giá đột biến trên nhánh <strong>E8 Perpetual</strong>; và (3) điều khoản <strong>Protective Risk Measures</strong> cho phép Risk Team đơn phương hạ giới hạn rủi ro xuống <code>1%/trade idea</code> và cắt giảm payout nếu nghi ngờ phong cách đánh <em>all-or-nothing</em>.
          </p>
        </ArticleCallout>
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 3: 5 DÒNG TÀI KHOẢN & BẢNG GIÁ GỐC                   */}
      {/* ============================================================ */}
      <ArticleSection
        id="he-sinh-thai-5-dong-tai-khoan"
        title="Bản đồ 5 dòng tài khoản 1-Phase: E8 One, E8 Pro, E8 Classic v.2, Signature & Zero"
        subtitle="Điểm mạnh nhất cũng là cái bẫy lớn nhất của E8 Markets: năm dòng sản phẩm 1-Step phục vụ những chiến thuật hoàn toàn khác nhau."
        icon={LayersIcon}
      >
        <ArticleParagraph>
          Tất cả các sản phẩm đang mở bán tại E8 Markets cuối năm 2026 đều là thử thách <strong>1-Step không giới hạn ngày thi</strong> (chương trình scaling <em>ELEV8</em> lên $2,4M cũ đã chính thức ngừng hoạt động). Tuy nhiên, chọn nhầm giữa 5 gói dưới đây là lỗi phổ biến nhất khiến trader qua vòng nhưng không rút được tiền.
        </ArticleParagraph>

        <ArticleImage
          src="/images/blog/e8-markets-prop-firm-luat-so-lieu-va-co-che-2026/kien-truc-5-goi-simfi-e8-markets.jpg"
          alt="Kiến trúc 5 dòng tài khoản 1-Phase SimFi của E8 Markets phân nhánh theo 3 động cơ thị trường"
          caption="Hệ sinh thái 5 dòng tài khoản 1-Phase của E8 Markets: E8 One, E8 Pro và E8 Classic v.2 chạy trên Classic Markets & Perpetual Futures; E8 Signature và E8 Zero chạy chuyên biệt trên CME Futures."
        />

        <ArticleCard className="p-0 overflow-hidden my-4">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Dòng gói</Table.Head>
                <Table.Head>Thị trường</Table.Head>
                <Table.Head>Target</Table.Head>
                <Table.Head>Giới hạn ngày</Table.Head>
                <Table.Head>Max Drawdown</Table.Head>
                <Table.Head>Consistency / Cap</Table.Head>
                <Table.Head>Cơ chế Payout</Table.Head>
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
          title="Cơ chế Custom Account trên E8 One: Quy luật tỷ lệ cứng Target = 1,5 × Dynamic Drawdown"
        />

        <ArticleParagraph>
          Trên <strong>E8 One</strong>, bạn không thể tự ý kéo tăng Drawdown mà giữ nguyên Profit Target 6%. Bộ tùy biến của E8X khóa cứng quan hệ tuyến tính giữa ba thông số: mỗi khi bạn tăng Dynamic Drawdown thêm một nấc ở checkout, <strong>Profit Target tự động nhân lên đúng 1,5 lần</strong> (và Daily Drawdown tăng theo tỷ lệ ~2/3 Dynamic DD). Ngoài ra, chọn tài khoản <strong>Swap-free</strong> (không áp dụng cho Futures/Perpetuals) cộng thêm <strong>+10% giá</strong>, nâng tỷ lệ chia thưởng lên 90%/100% tăng giá tuyến tính, và chọn nền tảng <strong>cTrader</strong> trên các gói giá dưới $100 bị phụ thu thêm <strong>+$10</strong>.
        </ArticleParagraph>

        <ArticleCard className="p-0 overflow-hidden my-4">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Dynamic Drawdown</Table.Head>
                <Table.Head>Daily Drawdown</Table.Head>
                <Table.Head>Profit Target bắt buộc</Table.Head>
                <Table.Head>Hệ số Target / DD</Table.Head>
                <Table.Head>Chân dung chiến lược phù hợp</Table.Head>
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

        <ArticleSubheading
          badge="3.2"
          title="Bảng giá gốc Preset (80% Split) & Điểm ngọt chi phí tại mốc $50K–$100K"
        />

        <ArticleParagraph>
          Mọi gói tại E8 Markets đều thu <strong>phí một lần duy nhất</strong> (không thu Activation Fee sau khi pass như một số quỹ Futures, không có phí duy trì hằng tháng). Bảng dưới đây trích xuất nguyên bản từ trang <em>What is the Custom Account?</em> (<code>8880316</code>) trước khi áp mã giảm giá:
        </ArticleParagraph>

        <ArticleCard className="p-0 overflow-hidden my-4">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Quy mô TK</Table.Head>
                <Table.Head>E8 One (6% Dyn)</Table.Head>
                <Table.Head>E8 Pro (8% Stat)</Table.Head>
                <Table.Head>Classic v.2 (2% Daily)</Table.Head>
                <Table.Head>Classic v.2 (No Daily)</Table.Head>
                <Table.Head>Signature (Futures)</Table.Head>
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
      {/* SECTION 4: GIẢI PHẪU 4 CƠ CHẾ DRAWDOWN & GIỜ RESET VN        */}
      {/* ============================================================ */}
      <ArticleSection
        id="giai-phau-drawdown-va-reset"
        title="Giải phẫu 4 cơ chế Drawdown, Daily Pause 2% & Đồng hồ Reset 05:00 sáng VN"
        subtitle="E8 Markets sử dụng tới 4 biến thể tính Loss Level khác nhau. Hiểu sai 1 biến thể (đặc biệt là bước nhảy sàn sau Payout 1 hoặc Equity đầu ngày trên Classic) sẽ làm cháy tài khoản dù bạn đang có lãi."
        icon={ShieldCheckIcon}
      >
        <ArticleImage
          src="/images/blog/e8-markets-prop-firm-luat-so-lieu-va-co-che-2026/co-che-drawdown-va-payout-buffer.jpg"
          alt="Minh họa ba cơ chế bảo vệ sàn lỗ và payout buffer của E8 Markets"
          caption="Ba cơ chế cốt lõi của E8 Markets: Dynamic Drawdown bậc thang khóa ở vốn gốc (trái), bình chia đôi Payout 50/50 giữ Buffer trên E8 Pro (giữa), và sàn Static 4% bất biến trên E8 Classic v.2 (phải)."
        />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 my-4">
          <ArticleCard variant="blue" className="p-4 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="font-serif font-semibold text-foreground">1. Dynamic Drawdown (E8 One)</span>
              <Badge variant="info" size="sm" className="font-mono">Closed Balance</Badge>
            </div>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              <code>Loss Level = Highest Closed Balance − Drawdown ($ cố định)</code>. Khác với trailing theo equity nổi của nhiều quỹ khác, sàn của E8 One <strong>chỉ dịch chuyển lên khi bạn đóng lệnh có lãi</strong> — cực kỳ thân thiện cho swing trader đang gồng lệnh dương. Khi tổng lãi đóng chạm đúng mức Dynamic Drawdown (ví dụ +$6.000 trên 100K gói 6%), sàn <strong>khóa vĩnh viễn tại vốn gốc $100.000</strong>.
            </p>
          </ArticleCard>

          <ArticleCard variant="amber" className="p-4 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="font-serif font-semibold text-foreground">2. Static Drawdown nhảy trần (E8 Pro)</span>
              <Badge variant="warning" size="sm" className="font-mono">Khóa sau Payout 1</Badge>
            </div>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              Ở Challenge và trước khi rút tiền lần đầu, sàn lỗ đứng yên hoàn toàn ở mức <code>$92.000</code> (gói 100K 8% Static). Tuy nhiên, theo tài liệu <code>13653031</code>, <strong>ngay khi bạn yêu cầu Payout lần 1</strong>, Loss Level lập tức <strong>nhảy từ $92.000 lên khóa vĩnh viễn ở $100.000</strong>. Đó là lý do E8 Pro ép giữ lại 50% lãi làm buffer để tránh cháy ngay sau khi rút.
            </p>
          </ArticleCard>

          <ArticleCard variant="emerald" className="p-4 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="font-serif font-semibold text-foreground">3. Static 4% cố định tuyệt đối (E8 Classic v.2)</span>
              <Badge variant="success" size="sm" className="font-mono">Bất biến</Badge>
            </div>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              <code>Loss Level = Initial Balance − 4%</code> ($48.000 trên TK $50K) và <strong>không bao giờ dịch chuyển kể cả sau khi rút tiền</strong> (<em>&ldquo;It never trails or moves. Never&rdquo;</em>). Đổi lại, nếu chọn tùy chọn <strong>2% Daily Drawdown</strong>, mốc sàn ngày lại tính theo <code>max(Balance, Equity)</code> lúc 00:00 server — cẩn thận nếu ôm lệnh lãi nổi lớn qua 05:00 sáng VN!
            </p>
          </ArticleCard>

          <ArticleCard variant="indigo" className="p-4 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="font-serif font-semibold text-foreground">4. EOD Dynamic &amp; Daily Pause 2% (Signature / Zero)</span>
              <Badge variant="secondary" size="sm" className="font-mono">Soft Breach</Badge>
            </div>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              Chỉ cập nhật Loss Level một lần vào cuối ngày theo đỉnh <em>End-of-Day Balance</em> (biến động trong phiên không kéo sàn lên). Đặc biệt, <strong>E8 Signature Performance</strong> thay Hard Daily Breach bằng <strong>2% Daily Pause</strong>: chạm -2% trong ngày hệ thống tự đóng lệnh và khóa giao dịch tới <code>00:00</code> server hôm sau thay vì hủy tài khoản. Lưu ý riêng trên Challenge của <strong>E8 Zero</strong>: EOD Dynamic <em>không khóa ở vốn gốc</em> mà tiếp tục bám theo nếu bạn lãi vượt target trước khi qua vòng.
            </p>
          </ArticleCard>
        </div>

        <E8MarketsDrawdownMechanicsChart />

        <ArticleCallout
          variant="info"
          title="Đồng hồ Reset Server Time & Bẫy ôm lệnh qua đêm trên E8 Classic (v.2)"
          icon={ClockIcon}
        >
          <p>
            Theo thông báo cập nhật ngày <strong>01/11/2026</strong> (<code>10305202-server-time</code>), máy chủ của E8 Markets chuyển sang <strong>UTC+2</strong> vào mùa đông (từ đầu tháng 11 đến cuối tháng 3) và <strong>UTC+3</strong> vào mùa hè. Như vậy, mốc reset ngày <code>00:00 Server Time</code> tương ứng với <strong>05:00 sáng giờ Việt Nam (UTC+7)</strong> hiện nay (và <strong>04:00 sáng</strong> vào mùa hè).
          </p>
          <p>
            <strong>Cạm bẫy thực tế trên E8 Classic (v.2):</strong> Nếu tài khoản $50.000 có Balance $51.000 nhưng đang gồng lệnh dương +$2.200 qua 05:00 sáng (Equity đầu ngày = $53.200), sàn Daily 2% ($1.000 hoặc ví dụ 4% = $2.000) sẽ neo tại <strong>$53.200 − $1.000 = $52.200</strong>. Nếu giá quay đầu về hòa vốn ($51.000), lệnh vẫn đang hòa tiền nhưng bạn <strong>cháy ngay lập tức vì gãy Daily Drawdown</strong>. Riêng E8 One &amp; E8 Pro tính Daily DD trên <em>Starting Balance</em> đầu ngày nên miễn nhiễm với bẫy floating equity này.
          </p>
        </ArticleCallout>
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 5: LUẬT PAYOUT, BUFFER & BỘ MÔ PHỎNG TƯƠNG TÁC       */}
      {/* ============================================================ */}
      <ArticleSection
        id="luat-payout-va-bo-mo-phong"
        title="Best Day 40%/35%, Cơ chế Buffer 50/50, Cap 2% & Bộ mô phỏng Payout tương tác"
        subtitle="Tại sao một ngày lãi lớn trên E8 One lại khóa nút rút tiền, tại sao E8 Pro cắt lãi vượt 2%/ngày lúc nửa đêm, và cách tính số tiền rút an toàn."
        icon={CalculatorIcon}
      >
        <ArticleParagraph>
          Hệ thống chia thưởng của E8 Markets chia làm hai trường phái đối lập. <strong>E8 One</strong> và <strong>E8 Signature</strong> dùng cơ chế <em>Payout On-Demand</em> kiểm soát độ đều của đường cong lợi nhuận qua quy tắc <strong>Best Day Rule</strong> (40% trên E8 One, 35% trên E8 Signature). Trong khi đó, <strong>E8 Pro</strong> và <strong>E8 Classic (v.2)</strong> bỏ hoàn toàn Best Day Rule để cho rút hằng ngày, nhưng E8 Pro đặt chốt chặn <strong>Daily Profit Cap 2%</strong> và cơ chế giữ 50% Buffer.
        </ArticleParagraph>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 my-4">
          <ArticleCard className="p-4 space-y-2">
            <div className="font-serif font-semibold text-foreground">
              Công thức 40% Best Day &amp; Cấm lách bằng chia lệnh
            </div>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              Nếu ngày lãi cao nhất trong chu kỳ là <code>BestDay</code>, tổng lợi nhuận tối thiểu bạn phải tích lũy để mở khóa nút rút là <code>BestDay ÷ 0,40</code> (hoặc <code>÷ 0,35</code> trên E8 Signature). Vi phạm Best Day <strong>không làm mất tài khoản</strong> — bạn chỉ cần giao dịch tiếp để kéo tổng lãi vượt ngưỡng. Chú ý: E8 <strong>cấm chia nhỏ 1 lệnh thắng lớn để đóng dần qua nhiều ngày</strong> hoặc đóng rồi mở lại ngay lập tức để lách Best Day hay Daily Cap 2% — hệ thống có quyền gộp toàn bộ lãi đó về 1 ngày duy nhất.
            </p>
          </ArticleCard>

          <ArticleCard className="p-4 space-y-2">
            <div className="font-serif font-semibold text-foreground">
              Bẫy rút 100% lãi trên E8 One ($100K Dynamic 6%)
            </div>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              Khi rút tiền trên E8 One, <strong>sàn Dynamic Drawdown không hạ xuống theo số tiền rút</strong>. Theo bảng chính thức <code>9323884</code> trên tài khoản $100K lãi lên $106.000 (sàn đã khóa ở $100.000): rút <strong>$3.000</strong> giúp bạn còn đệm $3.000 an toàn; rút <strong>$5.000</strong> chỉ còn đệm $1.000 cực kỳ rủi ro; còn bấm rút đủ <strong>$6.000</strong> sẽ kéo Balance về đúng $100.000 bằng Loss Level và <strong>FAIL tài khoản ngay lập tức</strong>. Khuyến nghị chính thức của E8: luôn giữ lại ít nhất <strong>2%–3%</strong> làm đệm.
            </p>
          </ArticleCard>
        </div>

        <E8MarketsPayoutBufferChart />

        {/* Interactive Payout & Buffer Simulator */}
        <ArticleCard variant="blue" className="space-y-5 my-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-subtle pb-4">
            <div>
              <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-muted-foreground">
                Bộ mô phỏng Luật Payout · Best Day · Buffer (help.e8markets.com/en/)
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
              1. Chọn dòng tài khoản kiểm tra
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
              2. Chọn kịch bản 3 phiên giao dịch (giai đoạn Performance)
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
              <div className="text-[11px] font-mono text-muted-foreground">Lãi vượt Cap bị cắt</div>
              <div className="font-mono text-base sm:text-lg font-bold text-warn mt-1 tabular-nums">
                {forfeitedUsd > 0 ? formatUsd(forfeitedUsd) : "$0"}
              </div>
            </div>
            <div className="rounded-lg border border-border bg-background/60 p-2.5 sm:p-3">
              <div className="text-[11px] font-mono text-muted-foreground">Tiền về túi (Net)</div>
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
              <div className="text-[11px] font-mono text-muted-foreground">Đệm sống sót còn lại</div>
              <div className="font-mono text-base sm:text-lg font-bold text-primary mt-1 tabular-nums">
                {formatUsd(bufferAfterPayout)}
              </div>
            </div>
          </div>

          <ArticleCallout
            variant={bufferAfterPayout <= 0 && model.id === "e8-one-100k" ? "danger" : "info"}
            title={`Trạng thái kiểm tra: ${eligibilityStatus}`}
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
        title="5 nền tảng thực thi, Hedging vs. Netting, Đòn bẩy & Giới hạn kỹ thuật 20 lots Vàng"
        subtitle="Đòn bẩy và cơ chế quản lý lệnh thay đổi theo từng cặp Sản phẩm × Thị trường. Nắm rõ trần ticket 20 lots XAUUSD và 2.000 server requests/ngày để không bị hệ thống chặn lệnh."
        icon={CoinsIcon}
      >
        <ArticleParagraph>
          Trên nhánh Classic Markets và Perpetual Futures, E8 Markets hỗ trợ <strong>5 nền tảng giao dịch</strong>: <strong>MetaTrader 5 (MT5)</strong>, <strong>cTrader</strong>, <strong>TradeLocker</strong>, <strong>Match-Trader</strong> và nền tảng tự phát triển <strong>E8 Terminal</strong> (riêng cho Perpetual Futures). Lưu ý: khách hàng cư trú tại Hoa Kỳ không được phép dùng MT5 và cTrader; còn trader ngoài Mỹ nếu không thấy MT5 ở màn hình checkout cần hoàn tất bước xác minh hồ sơ (<em>Verification</em>) trên E8X trước.
        </ArticleParagraph>

        <ArticleCard className="p-0 overflow-hidden my-4">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Nhánh sản phẩm</Table.Head>
                <Table.Head>Forex</Table.Head>
                <Table.Head>Metals / Energy</Table.Head>
                <Table.Head>Indices / Stocks</Table.Head>
                <Table.Head>Crypto</Table.Head>
                <Table.Head>Cơ chế &amp; Tùy chọn phí</Table.Head>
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

        <ArticleCallout
          variant="warning"
          title="Giới hạn kỹ thuật cứng (Technical Caps) trên mọi tài khoản E8 (5515409)"
          icon={TrendingUpIcon}
        >
          <ul className="list-disc pl-5 space-y-1.5 text-xs sm:text-sm">
            <li>
              <strong>Khối lượng tối đa mỗi lệnh (Max Ticket Size):</strong> <strong>50 lots</strong> cho đa số sản phẩm, nhưng riêng Vàng (<strong>XAUUSD</strong>) bị giới hạn ở <strong>20 lots/lệnh</strong>.
            </li>
            <li>
              <strong>Số lệnh đồng thời:</strong> Tối đa <strong>100 lệnh</strong> đang mở + lệnh chờ (pending orders) tại cùng một thời điểm.
            </li>
            <li>
              <strong>Tần suất máy chủ &amp; vị thế ngày:</strong> Tối đa <strong>2.000 server requests/ngày</strong> (gồm đặt, hủy, sửa lệnh, kéo SL/TP) và tối đa <strong>2.000 vị thế/ngày</strong> mỗi tài khoản — trader dùng bot grid/trailing stop dày đặc cần kiểm soát tần suất sửa SL/TP để không vượt trần 2.000 requests.
            </li>
          </ul>
        </ArticleCallout>
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 7: LUẬT HÀNH VI & CÁC CÁI BẪY CHỮ NHỎ                */}
      {/* ============================================================ */}
      <ArticleSection
        id="luat-hanh-vi-va-bay-chu-nho"
        title="Luật hành vi: Tin tức ±5 phút, Inactivity 60/7 ngày, EA 1-Strategy & De-risking 1%"
        subtitle="Những điều khoản không hiện ở trang bán hàng nhưng quyết định tài khoản Performance có được duyệt chi trả hay bị hủy khi rà soát."
        icon={ShieldAlertIcon}
      >
        <ArticleCard className="p-0 overflow-hidden my-4">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Quy tắc hành vi</Table.Head>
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

        <ArticleSubheading
          badge="7.1"
          title="Bốn điều khoản chữ nhỏ có thể tước quyền rút tiền"
        />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 my-4">
          <ArticleCard className="p-4 space-y-2">
            <div className="font-serif font-semibold text-foreground">
              1. Cửa sổ tin tức ±5 phút trên E8 One Performance
            </div>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              Trong vòng Challenge của E8 One, bạn được đánh tin tự do. Nhưng lên tới <strong>SimFi™ Performance</strong>, mọi hành động mở lệnh, đóng lệnh tay, kích hoạt <code>SL/TP</code> hoặc <code>Buy/Sell Stop</code> trong vòng <strong>5 phút trước đến 5 phút sau tin đỏ</strong> (hoặc từ 5 phút trước bài phát biểu tới 5 phút sau khi kết thúc) đều bị cấm. Nền tảng <em>không tự động chặn</em>, nhưng khi bạn bấm rút tiền, lợi nhuận phát sinh sẽ bị khấu trừ tự động.
            </p>
          </ArticleCard>

          <ArticleCard className="p-4 space-y-2">
            <div className="font-serif font-semibold text-foreground">
              2. Giới hạn 1 chiến lược / 1 người dùng đối với EA
            </div>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              E8 cho phép chạy EA và tự copy giữa các tài khoản đứng tên chính bạn. Tuy nhiên, điều khoản <code>6929927</code> quy định <strong>&ldquo;one strategy per user&rdquo;</strong>: nếu hệ thống phát hiện nhiều tài khoản của các người dùng khác nhau vào cùng một chuỗi lệnh từ một con EA thương mại bán đại trà, tất cả tài khoản liên quan có nguy cơ bị chấm dứt.
            </p>
          </ArticleCard>

          <ArticleCard className="p-4 space-y-2">
            <div className="font-serif font-semibold text-foreground">
              3. All-or-Nothing, De-risking 1% &amp; Phỏng vấn E8 One
            </div>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              Riêng trên <strong>E8 One</strong>, việc dồn toàn bộ Daily Drawdown vào một lệnh duy nhất bị xếp vào nhóm hành vi cấm. Risk Team có quyền áp biện pháp bảo vệ: <strong>ép mức rủi ro tối đa còn 1% cho mỗi trade idea</strong>, buộc kéo dài thời gian giao dịch để chứng minh tính bền vững, hoặc mời <strong>phỏng vấn video ngẫu nhiên</strong> để kiểm tra nguồn gốc chiến lược trước khi duyệt payout.
            </p>
          </ArticleCard>

          <ArticleCard className="p-4 space-y-2">
            <div className="font-serif font-semibold text-foreground">
              4. Trần phân bổ $3,9M theo Hộ gia đình / IP &amp; Luật 60/7 ngày
            </div>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              Bạn có thể mua không giới hạn tài khoản Challenge, nhưng tổng vốn Performance đang chạy tối đa là <strong>$500.000/thị trường</strong> với E8 One và E8 Pro, <strong>$100.000</strong> với E8 Classic, <strong>3 tài khoản</strong> với E8 Zero và <strong>5 tài khoản</strong> với Signature (tối đa gộp toàn hệ thống $3,9M) — lưu ý giới hạn này tính <strong>gộp theo hộ gia đình / cùng địa chỉ IP</strong>. Đồng thời, tài khoản không đóng tối thiểu 1 lệnh (kể cả 0,1 lot) trong <strong>60 ngày</strong> (Classic/Perpetual) hoặc <strong>7 ngày</strong> (Futures) sẽ bị đóng vĩnh viễn.
            </p>
          </ArticleCard>
        </div>
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 8: TRADER VIỆT NAM & SO SÁNH THỊ TRƯỜNG              */}
      {/* ============================================================ */}
      <ArticleSection
        id="trader-viet-nam-va-doi-chieu"
        title="Bản đồ cho Trader Việt Nam (Trần $200K, Cấm Futures, Rise/WorkMarket) & So sánh quỹ"
        subtitle="Kiểm chứng trực tiếp từ trang Accepted Countries (5514278): Việt Nam được phép và bị hạn chế ở những sản phẩm nào, rút tiền qua đâu, và đặt E8 Markets cạnh FTMO, The5ers, IQ Capital."
        icon={GlobeIcon}
      >
        <ArticleImage
          src="/images/blog/e8-markets-prop-firm-luat-so-lieu-va-co-che-2026/ban-do-luat-hanh-vi-va-trader-viet.jpg"
          alt="Bản đồ lộ trình tuân thủ, giờ reset 05:00 sáng và cổng thanh toán cho Trader Việt Nam tại E8 Markets"
          caption="Bản đồ vận hành dành cho Trader Việt Nam tại E8 Markets: đồng hồ reset 05:00 sáng (mùa đông UTC+2), kết nối mạng lưới Dallas–Prague, trần $200K trên E8 One và thanh toán qua cổng Rise / WorkMarket."
        />

        <ArticleCallout
          variant="warning"
          title="Hồ sơ Việt Nam trên Help Center E8 (5514278): Cấm Futures & Giới hạn E8 One $200.000"
          icon={GlobeIcon}
        >
          <ul className="list-disc pl-5 space-y-1.5 text-xs sm:text-sm">
            <li>
              <strong>Nhánh Classic Markets &amp; Perpetual Futures:</strong> Việt Nam <strong>được chấp nhận</strong>, nhưng nằm trong nhóm 4 quốc gia (Ấn Độ, Việt Nam, Kenya, Indonesia) bị <strong>giới hạn E8 One tối đa $200.000</strong> (thay vì $500.000). Ngược lại, <strong>E8 Pro</strong> và <strong>E8 Classic (v.2)</strong> được mở toàn bộ các cỡ vốn. Quốc gia được xác định theo <strong>giấy tờ KYC</strong>, không phải IP hiện tại.
            </li>
            <li>
              <strong>Mâu thuẫn tài liệu nhánh Futures:</strong> Trong bảng <em>Restricted country list (Futures)</em> ở trang <code>5514278</code>, tên <strong>&ldquo;VietNam&rdquo;</strong> xuất hiện rõ trong danh sách quốc gia bị hạn chế của mảng Futures; tuy nhiên ngay bên dưới ở mục hạn mức $200K lại ghi nhóm quốc gia này có thể mua E8 Signature và E8 Zero. Nếu có ý định thi nhánh CME Futures bằng hộ chiếu/CCCD Việt Nam, hãy chụp ảnh hỏi Live Support xác nhận bằng văn bản trước khi thanh toán.
            </li>
            <li>
              <strong>Kênh rút tiền (9448411 &amp; 15272556):</strong> E8 Markets <strong>không trả crypto trực tiếp</strong>. Trader Việt Nam nhận tiền thông qua <strong>Rise (Riseworks.io)</strong> — hỗ trợ rút tiền mặt hoặc stablecoin/crypto sau khi KYC — hoặc <strong>WorkMarket</strong> (chuyển khoản ngân hàng). Email tài khoản E8X bắt buộc phải trùng khớp với email đăng ký Rise/WorkMarket; ngưỡng rút tối thiểu là <strong>$100 net</strong> (tức phải yêu cầu ít nhất $125 lãi gross ở gói 80% split, hoặc $112 ở gói 90% split).
            </li>
          </ul>
        </ArticleCallout>

        <ArticleCard className="p-0 overflow-hidden my-4">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Quỹ Prop</Table.Head>
                <Table.Head>Mô hình</Table.Head>
                <Table.Head>Drawdown chính</Table.Head>
                <Table.Head>Consistency &amp; Chốt chặn</Table.Head>
                <Table.Head>Payout &amp; Thanh toán</Table.Head>
                <Table.Head>Hồ sơ tin cậy (12/2026)</Table.Head>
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

      {/* ============================================================ */}
      {/* SECTION 9: KẾT LUẬN, CHECKLIST & NGUỒN GỐC                   */}
      {/* ============================================================ */}
      <ArticleSection
        id="ket-luan-checklist-va-nguon"
        title="Kết luận, 5 nguyên tắc sống sót, Checklist trước khi mua & Nguồn gốc Help Center"
        subtitle="Tổng kết lựa chọn tối ưu theo từng phong cách giao dịch và bộ kiểm tra bắt buộc trước khi kích hoạt tài khoản tại E8 Markets."
        icon={BookOpenIcon}
      >
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <ArticlePillarCard
            pillarNumber={1}
            title="E8 Pro cho người ưu tiên rút tiền hằng ngày"
            badgeColor="emerald"
          >
            Chọn <strong>E8 Pro ($50K–$100K)</strong> nếu bạn muốn bỏ hoàn toàn Best Day Rule, được đánh tin tức tự do và rút hằng ngày. Chỉ cần giữ kỷ luật chốt lãi dưới trần <code>2%/ngày</code> trước 05:00 sáng VN để không bị cắt phần dư lúc rollover.
          </ArticlePillarCard>

          <ArticlePillarCard
            pillarNumber={2}
            title="E8 Classic v.2 cho người ghét trailing & buffer"
            badgeColor="blue"
          >
            Nếu không muốn sàn nhảy lên $100K sau lần rút đầu, <strong>E8 Classic (v.2)</strong> là gói duy nhất giữ Static 4% cố định vĩnh viễn và không giữ buffer 50%. Cân nhắc chọn bản <em>No Daily Drawdown</em> nếu bạn hay giữ lệnh có lãi qua đêm.
          </ArticlePillarCard>

          <ArticlePillarCard
            pillarNumber={3}
            title="Thận trọng với E8 One & Trustpilot Flagged"
            badgeColor="amber"
          >
            E8 One ($200K cap tại VN) chỉ phù hợp với người chấp nhận 40% Best Day, tránh tin đỏ ±5 phút và không đánh all-in 1 lệnh. Với việc Trustpilot đang ẩn điểm vì fake reviews, chỉ phân bổ vốn thi ở mức rủi ro chấp nhận được và luôn test rút vòng đầu sớm.
          </ArticlePillarCard>
        </div>

        <ArticleQuote
          quote="Tại E8 Markets, độ khó không nằm ở việc qua Challenge 1 vòng — độ khó nằm ở việc chọn đúng loại Drawdown khớp với thói quen giữ lệnh qua 05:00 sáng và kiểm soát kỳ vọng payout sau mốc khóa sàn đầu tiên."
          context="Charterm Research Desk · Kiểm toán hệ sinh thái E8 Markets 2026"
        />

        <ArticleCard className="p-4 sm:p-5 space-y-3 my-4">
          <div className="flex items-center gap-2 font-serif font-semibold text-foreground">
            <TrendingUpIcon className="h-4 w-4 text-primary shrink-0" />
            <span>5 nguyên tắc sống sót &amp; Checklist trước khi thanh toán E8 Markets</span>
          </div>
          <ol className="list-decimal pl-5 space-y-1.5 text-xs sm:text-sm text-muted-foreground">
            <li>
              <strong>Xác minh danh tính (KYC) &amp; kiểm tra nền tảng trước:</strong> Hoàn tất Verification trên E8X để mở khóa MT5 và đối chiếu lại quyền mua sản phẩm theo giấy tờ Việt Nam (đặc biệt giới hạn $200K của E8 One và trạng thái Futures).
            </li>
            <li>
              <strong>Đặt Stop-Loss bảo vệ ít nhất 20% dưới ngưỡng Daily DD:</strong> Ví dụ Daily DD là $2.500 (E8 Pro 100K), hãy đặt ngưỡng dừng ngày cá nhân ở -$1.800 đến -$2.000 để chừa biên trượt giá (đặc biệt trên Perpetuals).
            </li>
            <li>
              <strong>Chụp màn hình Loss Level trên Dashboard mỗi 05:00 sáng VN:</strong> Lưu lại bằng chứng Balance/Equity đầu ngày tại thời điểm rollover để có cơ sở đối chất nếu phát sinh sai lệch hiển thị lịch.
            </li>
            <li>
              <strong>Không bao giờ bấm rút 100% lãi trên E8 One:</strong> Luôn để lại tối thiểu 2%–3% trên Balance phía trên Loss Level đã khóa để tránh tự làm cháy tài khoản ngay khi lệnh rút được duyệt.
            </li>
            <li>
              <strong>Kiểm tra email Rise / WorkMarket trước khi bấm Payout đầu tiên:</strong> Đảm bảo trùng khớp email 100% với hồ sơ E8X và giữ lịch tối thiểu 1 lệnh đóng trong vòng 60 ngày (hoặc 7 ngày nếu dùng Futures) để không bị đóng tài khoản vì Inactivity.
            </li>
          </ol>
        </ArticleCard>

        <ArticleSubheading badge="9.1" title="Danh mục tài liệu gốc đã kiểm chứng (04/12/2026)" />

        <ArticleCard className="p-0 overflow-hidden">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Nhóm tài liệu</Table.Head>
                <Table.Head>Đường dẫn kiểm chứng</Table.Head>
                <Table.Head>Phạm vi nội dung trích xuất</Table.Head>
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
