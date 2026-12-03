"use client";

import { useState } from "react";
import {
  AlertTriangleIcon,
  BarChart3Icon,
  BookOpenIcon,
  Building2Icon,
  CalculatorIcon,
  CheckCircle2Icon,
  CoinsIcon,
  GitBranchIcon,
  GlobeIcon,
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
import { TradersyardEodDrawdownChart } from "../diagrams/charts/tradersyard-eod-drawdown-chart";
import { TradersyardPayoutCycleChart } from "../diagrams/charts/tradersyard-payout-cycle-chart";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { Table } from "@/components/panelui/table";

const SECTIONS: BlogSectionItem[] = [
  {
    id: "tong-quan-tradersyard",
    label: "TradersYard là gì? Pháp nhân Vienna, hậu thuẫn Andromeda & cú chuyển trục 100% Futures",
    icon: Building2Icon,
    cat: "Tổng quan định chế",
  },
  {
    id: "so-lieu-va-minh-bach",
    label: "Số liệu hoạt động, Payout On-Chain & Đánh giá Due Diligence hai chiều",
    icon: BarChart3Icon,
    cat: "Số liệu & Minh bạch",
  },
  {
    id: "goi-standard-va-premium",
    label: "Giải phẫu 2 gói Standard & Premium + Bộ mô phỏng thông số tương tác",
    icon: CalculatorIcon,
    cat: "Cấu trúc tài khoản",
  },
  {
    id: "co-che-eod-drawdown",
    label: "Cơ chế EoD Trailing Drawdown (17:00 EST), Khóa sàn tại 0% & Bẫy hậu rút tiền",
    icon: ShieldCheckIcon,
    cat: "Quản trị rủi ro",
  },
  {
    id: "luat-consistency-va-rut-thuong",
    label: "Luật Consistency (Bẫy cộng dồn Premium) & Cơ chế rút 50% Carry-Forward",
    icon: CoinsIcon,
    cat: "Thanh toán & Consistency",
  },
  {
    id: "lo-trinh-live-va-luat-cam",
    label: "Lộ trình Move to Live ($12.750 Max), Cooldown 30 ngày & Danh sách Luật Cấm",
    icon: ShieldAlertIcon,
    cat: "Quy tắc tuân thủ",
  },
  {
    id: "futures-khac-gi-cfd",
    label: "Quỹ Futures có gì khác với Quỹ CFD/Forex? Bản chất CME & 4 ngộ nhận tốn tiền",
    icon: GitBranchIcon,
    cat: "Futures vs. CFD",
  },
  {
    id: "so-sanh-doi-thu-va-viet-nam",
    label: "Định vị TradersYard vs. Topstep, Apex, FTMO & Lưu ý riêng cho Trader Việt Nam",
    icon: GlobeIcon,
    cat: "Đối chiếu & Địa phương",
  },
  {
    id: "checklist-va-nguon",
    label: "Kết luận, 3 nguyên tắc sống sót, Checklist 5 bước & Nguồn tư liệu kiểm chứng",
    icon: BookOpenIcon,
    cat: "Thực chiến & Nguồn",
  },
];

/* ------------------------------------------------------------------ */
/* Verified Data Constants (tradersyard.com/rules & 2026 disclosures) */
/* ------------------------------------------------------------------ */

const KPI_CARDS = [
  {
    value: "$117.120/năm",
    label: "Chi phí cố định giấy phép dữ liệu CME 4 sàn (29.280 USD/sàn) + 610 EUR/tháng/sàn",
  },
  {
    value: "$49 – $699",
    label: "Phí thi 1 lần duy nhất cho 4 cỡ vốn $25K–$150K ($0 phí tháng, $0 kích hoạt)",
  },
  {
    value: "0% Daily DD",
    label: "Không áp giới hạn lỗ ngày; dùng EoD Trailing 3%–4% khóa cứng tại vốn gốc",
  },
  {
    value: "100% -> 90%",
    label: "Tỷ lệ chia thưởng: 100% cho $300 đầu tiên, 90% phần trên $300 (chu kỳ 10 ngày)",
  },
  {
    value: "$65.209 (30N)",
    label: "Dòng tiền ví on-chain ghi nhận qua 39 giao dịch (FundedTrading score 8,5/10)",
  },
];

const DUE_DILIGENCE_ROWS = [
  {
    metric: "Pháp nhân vận hành & Mã đăng ký",
    value: "TradersYard GmbH (FN 543439a)",
    note: "Kärntnerring 5-7/7, 1010 Vienna, Áo · VAT ATU77254506 · CEO Manuel Sonnleithner",
  },
  {
    metric: "Quy mô lịch sử công bố (FX + Futures)",
    value: "$410.000+ · 25.000+ Trader",
    note: "$76 triệu khối lượng thử thách tích lũy; đội ngũ tinh gọn ~15 nhân sự in-house",
  },
  {
    metric: "FundedTrading On-Chain Payout (30 ngày)",
    value: "$65.209 / 39 lệnh rút",
    note: "Payout Score 74 (Strong) · Chi trả 16/30 ngày · Lệnh đơn lẻ lớn nhất $4.000 · Khoảng trống dài nhất 5 ngày",
  },
  {
    metric: "FundedTrading On-Chain Payout (90 ngày)",
    value: "$99.830 / 63 lệnh rút",
    note: "Lưu ý phương pháp đo: ví on-chain là cận trên, không bao gồm chuyển khoản fiat qua Rise",
  },
  {
    metric: "Điểm đánh giá độc lập (FundedTrading / Feefo)",
    value: "8,5/10 · 4,4/5 sao (45 lượt)",
    note: "Tín hiệu tích cực từ Feefo và bộ lọc luật minh bạch trên trang chủ chính thức",
  },
  {
    metric: "Cảnh báo Trustpilot & Tuổi đời Futures",
    value: "Tạm đình chỉ (mẫu 69 review)",
    note: "Trustpilot tạm gỡ điểm do vi phạm nguyên tắc và xóa review ảo; dòng Futures mới chạy từ 01/2026",
  },
];

type TyPlanId = "standard" | "premium";
type TySizeUsd = 25000 | 50000 | 100000 | 150000;

interface TyPlanSpec {
  id: TyPlanId;
  name: string;
  tagline: string;
  targetPct: number;
  eodDdPct: number;
  step1Consistency: string;
  fundedConsistency: string;
  minProfitDaysFunded: string;
  fees: Record<TySizeUsd, number>;
  maxMinis: Record<TySizeUsd, number>;
  maxMicros: Record<TySizeUsd, number>;
  capPreSplit: Record<TySizeUsd, number>;
  capPostSplit: Record<TySizeUsd, number>;
}

const TY_SIZES: TySizeUsd[] = [25000, 50000, 100000, 150000];

const TY_PLANS: Record<TyPlanId, TyPlanSpec> = {
  standard: {
    id: "standard",
    name: "Futures Standard",
    tagline: "Phí thấp · Không Consistency khi Funded",
    targetPct: 5,
    eodDdPct: 3,
    step1Consistency: "< 40% (Best Day / Tổng lãi)",
    fundedConsistency: "Không có (Tự do tỷ trọng ngày)",
    minProfitDaysFunded: "5 ngày riêng biệt (>= 0,3% vốn gốc/ngày)",
    fees: { 25000: 49, 50000: 99, 100000: 219, 150000: 339 },
    maxMinis: { 25000: 1, 50000: 2, 100000: 4, 150000: 6 },
    maxMicros: { 25000: 10, 50000: 20, 100000: 40, 150000: 60 },
    capPreSplit: { 25000: 1000, 50000: 1500, 100000: 2500, 150000: 3500 },
    capPostSplit: { 25000: 930, 50000: 1380, 100000: 2280, 150000: 3180 },
  },
  premium: {
    id: "premium",
    name: "Futures Premium",
    tagline: "Gấp đôi Contract · Đệm 4% EoD · Không Min Days",
    targetPct: 6,
    eodDdPct: 4,
    step1Consistency: "< 51% (Best Day / Tổng lãi)",
    fundedConsistency: "< 40% cộng dồn vĩnh viễn (trừ tiền đã rút)",
    minProfitDaysFunded: "Không yêu cầu",
    fees: { 25000: 109, 50000: 219, 100000: 459, 150000: 699 },
    maxMinis: { 25000: 2, 50000: 4, 100000: 8, 150000: 12 },
    maxMicros: { 25000: 20, 50000: 40, 100000: 80, 150000: 120 },
    capPreSplit: { 25000: 2000, 50000: 3000, 100000: 4000, 150000: 5000 },
    capPostSplit: { 25000: 1830, 50000: 2730, 100000: 3630, 150000: 4530 },
  },
};

const ALL_PLANS_ROWS = [
  {
    tier: "$25.000",
    stdFee: "$49",
    stdTargetDd: "$1.250 (5%) / $750 (3%)",
    stdContracts: "1 Mini / 10 Micros",
    stdCap: "$1.000 -> $930",
    prmFee: "$109",
    prmTargetDd: "$1.500 (6%) / $1.000 (4%)",
    prmContracts: "2 Minis / 20 Micros",
    prmCap: "$2.000 -> $1.830",
  },
  {
    tier: "$50.000",
    stdFee: "$99",
    stdTargetDd: "$2.500 (5%) / $1.500 (3%)",
    stdContracts: "2 Minis / 20 Micros",
    stdCap: "$1.500 -> $1.380",
    prmFee: "$219",
    prmTargetDd: "$3.000 (6%) / $2.000 (4%)",
    prmContracts: "4 Minis / 40 Micros",
    prmCap: "$3.000 -> $2.730",
  },
  {
    tier: "$100.000",
    stdFee: "$219",
    stdTargetDd: "$5.000 (5%) / $3.000 (3%)",
    stdContracts: "4 Minis / 40 Micros",
    stdCap: "$2.500 -> $2.280",
    prmFee: "$459",
    prmTargetDd: "$6.000 (6%) / $4.000 (4%)",
    prmContracts: "8 Minis / 80 Micros",
    prmCap: "$4.000 -> $3.630",
  },
  {
    tier: "$150.000",
    stdFee: "$339",
    stdTargetDd: "$7.500 (5%) / $4.500 (3%)",
    stdContracts: "6 Minis / 60 Micros",
    stdCap: "$3.500 -> $3.180",
    prmFee: "$699",
    prmTargetDd: "$9.000 (6%) / $6.000 (4%)",
    prmContracts: "12 Minis / 120 Micros",
    prmCap: "$5.000 -> $4.530",
  },
];

const MOVE_TO_LIVE_CAPS = [
  { plan: "$25K Standard / Premium", dd: "$750 / $1.000", cap: "$375 / $500" },
  { plan: "$50K Standard / Premium", dd: "$1.500 / $2.000", cap: "$750 / $1.000" },
  { plan: "$100K Standard / Premium", dd: "$3.000 / $4.000", cap: "$1.500 / $2.000" },
  { plan: "$150K Standard / Premium", dd: "$4.500 / $6.000", cap: "$2.250 / $3.000" },
];

const PROHIBITED_ROWS = [
  {
    level: "Cấp 1 · Trừ lãi vi phạm",
    rule: "Scalping siêu ngắn (< 10 giây)",
    detail: "Lãi từ các lệnh giữ dưới 10 giây không được vượt quá 30% tổng lợi nhuận đóng. Phần vượt ngưỡng bị khấu trừ; nếu khấu trừ khiến equity tụt qua sàn DD thì TK bị đóng.",
  },
  {
    level: "Cấp 1 · Trừ lãi vi phạm",
    rule: "Giao dịch tin mạnh (-10 / +5 phút)",
    detail: "Cấm mở, đóng lệnh hoặc đặt lệnh chờ từ 10 phút trước đến 5 phút sau tin mạnh. Trên TK Funded luật này áp dụng vĩnh viễn và hệ thống không khớp SL/TP trong cửa sổ tin.",
  },
  {
    level: "Cấp 1 · Hạn chế bắt buộc",
    rule: "Giữ lệnh qua đêm & Inactivity 30 ngày",
    detail: "Cấm giữ lệnh qua đêm hoặc cuối tuần trên thử thách Futures. Phải vào tối thiểu 1 lệnh mỗi 30 ngày nếu không muốn tài khoản bị đóng vĩnh viễn.",
  },
  {
    level: "Cấp 2 · Hard Breach (Cấm vĩnh viễn)",
    rule: "Sử dụng VPN hoặc VPS",
    detail: "Bất kỳ kết nối qua VPN hoặc VPS nào đều dẫn tới khóa và cấm tài khoản vĩnh viễn (yêu cầu IP dân cư khớp KYC).",
  },
  {
    level: "Cấp 2 · Hard Breach (Cấm vĩnh viễn)",
    rule: "Copy Trading, Hedging chéo & EA bên thứ 3",
    detail: "Cấm copy lệnh theo nhóm/bên ngoài, hedging ngược chiều giữa các tài khoản, arbitrage độ trễ, ăn gap, Account Churning hoặc chạy EA không sở hữu mã nguồn.",
  },
];

const FUTURES_SYMBOLS_GROUPS = [
  {
    group: "Chỉ số Mỹ & Quốc tế",
    symbols: "ES, MES, NQ, MNQ, YM, RTY, M2K, EMD, NKD, NIY",
  },
  {
    group: "Kim loại quý & Công nghiệp",
    symbols: "GC, MGC (Vàng), SI, QI (Bạc), HG (Đồng), PL, PA",
  },
  {
    group: "Năng lượng",
    symbols: "CL, QM (Dầu WTI), NG, QG (Khí tự nhiên), RB (Xăng RBOB)",
  },
  {
    group: "Tiền tệ (FX Futures)",
    symbols: "6E, M6E, E7 (EUR), 6B, M6B (GBP), 6A, M6A (AUD), 6C (CAD), 6S, MSF.F (CHF), RP.F",
  },
  {
    group: "Trái phiếu & Lãi suất Mỹ",
    symbols: "ZT (2Y), ZF (5Y), ZN (10Y), TN (Ultra 10Y), UB (Ultra Bond), ZQ (Fed Funds)",
  },
  {
    group: "Nông sản & Crypto Micro",
    symbols: "ZC, MZC, ZS, MZS, ZL, MZL, ZM, MZM, MZW.F, ZO, ZR, LE, GF, MBT.F (BTC), MET.F (ETH)",
  },
];

const FUTURES_VS_CFD_ROWS = [
  {
    criteria: "Bản chất thị trường",
    futures: "Hợp đồng tương lai chuẩn hóa, giao dịch trên sở giao dịch tập trung (CME, CBOT, NYMEX, COMEX).",
    cfd: "Hợp đồng chênh lệch OTC — giá và thanh khoản đi qua từng broker/LP riêng lẻ.",
  },
  {
    criteria: "Minh bạch giá & Sổ lệnh",
    futures: "100% trader nhìn chung một Order Book tập trung và khớp một mức giá.",
    cfd: "Spread, trượt giá và độ giãn phiên phụ thuộc vào server thanh khoản của quỹ.",
  },
  {
    criteria: "Đơn vị & Đòn bẩy",
    futures: "Tính theo Hợp đồng (Mini / Micro); giới hạn cứng số contract tối đa.",
    cfd: "Tính theo Lot; đòn bẩy danh nghĩa 1:30 đến 1:100.",
  },
  {
    criteria: "Chi phí giao dịch",
    futures: "Commission cố định ($3,00 RT Mini / $1,00 RT Micro) + $0 Swap.",
    cfd: "Spread biến động + Commission/lot + Phí Swap qua đêm.",
  },
  {
    criteria: "Cơ chế Drawdown",
    futures: "Thường là Trailing Drawdown (EoD hoặc Intraday) 3% – 4%.",
    cfd: "Thường là Static Drawdown 8% – 10% + Daily Loss Limit 4% – 5%.",
  },
  {
    criteria: "Vốn rủi ro thực trên TK $100K",
    futures: "Chỉ $3.000 – $4.000 (tương đương TK $30K – $40K bên CFD).",
    cfd: "Thường là $10.000 (gấp 2,5 – 3,3 lần sức chịu lỗ).",
  },
  {
    criteria: "Cấu trúc thi & Phí",
    futures: "Phổ biến 1-Step; nhiều quỹ Mỹ thu phí tháng + activation (TradersYard $0/tháng).",
    cfd: "Phổ biến 2-Step (8% + 5%); thu phí 1 lần và thường hoàn phí khi rút lần 1.",
  },
  {
    criteria: "Giữ lệnh qua đêm / cuối tuần",
    futures: "Thường bị cấm (đóng lệnh trước 17:00 EST) -> Thuần Day Trading / Scalping.",
    cfd: "Thường được phép (trừ gói hạn chế cuối tuần) -> Hợp cả Swing Trading.",
  },
  {
    criteria: "Lộ trình vốn thật",
    futures: "Có cơ chế Move to Live lên sàn CME thật (vốn gộp thực tế nhỏ hơn danh nghĩa).",
    cfd: "Đa số duy trì mô hình Simulated / B-Book / Copy-risk kết hợp Scaling.",
  },
  {
    criteria: "Pháp lý tại Mỹ (CFTC / MetaQuotes)",
    futures: "Thuận lợi: hợp đồng tương lai thuộc khung pháp lý quen thuộc của CME/CFTC.",
    cfd: "Siết chặt: MetaQuotes hạn chế cấp phép MT4/MT5 phục vụ khách hàng Mỹ.",
  },
];

const COMPETITOR_ROWS = [
  {
    firm: "TradersYard Futures",
    feeModel: "1 lần ($49–$699) · $0/tháng · $0 kích hoạt",
    ddType: "EoD Trailing (3%–4%), khóa tại vốn gốc",
    dailyLimit: "Không có",
    overnight: "Cấm",
    platform: "WebTrader / iOS / Android riêng",
    bestFor: "Day trader thích 1-Step, $0 phí tháng, đánh Micros",
  },
  {
    firm: "Topstep",
    feeModel: "Phí tháng + Phí kích hoạt (tùy cấu hình)",
    ddType: "EoD Trailing",
    dailyLimit: "Có giới hạn lỗ ngày",
    overnight: "Cấm",
    platform: "TopstepX / Tradovate / Quantower",
    bestFor: "Trader chuộng uy tín lâu năm (từ 2012) & TopstepX",
  },
  {
    firm: "Apex Trader Funding",
    feeModel: "Phí tháng (thường sale sâu) + phí PA",
    ddType: "Intraday Trailing (bám lãi chưa chốt)",
    dailyLimit: "Không có",
    overnight: "Cấm",
    platform: "Rithmic / Tradovate / WealthCharts",
    bestFor: "Trader chạy nhiều tài khoản copy trade (tới 20 TK)",
  },
  {
    firm: "FTMO (CFD 2-Step)",
    feeModel: "1 lần (~€155–€1.080), hoàn phí rút lần 1",
    ddType: "Static 10%",
    dailyLimit: "5% theo ngày",
    overnight: "Được phép",
    platform: "MT4 / MT5 / cTrader / DXtrade",
    bestFor: "Swing trader cần đệm Static DD rộng & giữ qua tuần",
  },
];

const SOURCES = [
  {
    source: "TradersYard Rules & Symbols",
    date: "Cập nhật 2026",
    note: "tradersyard.com/rules (Standard & Premium Objectives, Rewards, Prohibited Practices, Move to Live) và danh mục 66 mã tại tradersyard.com/symbols.",
  },
  {
    source: "TradersYard Legal & HelpCenter",
    date: "08 – 11/2026",
    note: "tradersyard.com/legal/imprint (FN 543439a, ATU77254506), Rewards & Payments (Veriff/Riseworks, bảo hành 48h), và Country Restrictions (02/11/2026).",
  },
  {
    source: "FinanceFeeds / GlobeNewswire",
    date: "21 – 22/09/2026",
    note: "Thông cáo chính thức ngừng FX/CFD sau 30/09/2026 để chuyển 100% sang Futures, gọi vốn từ Andromeda Capital Partners và lộ trình B2B.",
  },
  {
    source: "Finance Magnates",
    date: "2026",
    note: "Phân tích biểu phí CME Group hiệu lực 01/01/2026 ($29.280/sàn × 4 sàn = $117.120/năm + €610/tháng/sàn) và phỏng vấn Ingmar Mattus & Manuel Sonnleithner.",
  },
  {
    source: "FundedTrading & PropFirmsRadar",
    date: "09 – 10/2026",
    note: "FundedTrading Review (8,5/10), On-Chain Payout Tracker ($65.209 / 30 ngày) và PropFirmsRadar audit (cảnh báo Trustpilot suspended & tranh chấp đơn lẻ).",
  },
];

function formatUsd(val: number): string {
  return `$${val.toLocaleString("en-US")}`;
}

export function TradersyardFuturesPropFirmArticle() {
  const [selectedPlan, setSelectedPlan] = useState<TyPlanId>("standard");
  const [selectedSize, setSelectedSize] = useState<TySizeUsd>(100000);

  const plan = TY_PLANS[selectedPlan];
  const fee = plan.fees[selectedSize];
  const targetUsd = Math.round((selectedSize * plan.targetPct) / 100);
  const maxDdUsd = Math.round((selectedSize * plan.eodDdPct) / 100);
  const initialFloorUsd = selectedSize - maxDdUsd;
  const maxMinis = plan.maxMinis[selectedSize];
  const maxMicros = plan.maxMicros[selectedSize];
  const capPre = plan.capPreSplit[selectedSize];
  const capPost = plan.capPostSplit[selectedSize];
  const costPer1kRisk = (fee / (maxDdUsd / 1000)).toFixed(1);
  const targetToDd = (plan.targetPct / plan.eodDdPct).toFixed(2);
  const liveCapContribution = Math.round(maxDdUsd * 0.5);

  return (
    <BlogArticleShell
      sections={SECTIONS}
      themeColor="emerald"
      readTime="24 phút đọc"
    >
      {/* ============================================================ */}
      {/* EPIGRAPH & KPI SUMMARY                                       */}
      {/* ============================================================ */}
      <ArticleEpigraph
        kicker="HỒ SƠ NGHIÊN CỨU · CẬP NHẬT Q4/2026"
        quote="Đừng để con số $100.000 danh nghĩa đánh lừa: trên tài khoản Futures, sức chịu lỗ thật chỉ là $3.000–$4.000, và việc đọc sót một điều khoản Consistency cộng dồn hay bẫy khóa sàn hậu rút tiền có thể khiến bạn kẹt payout dù tỷ lệ thắng rất cao."
        author="Charterm Research Desk — Phân tích quỹ TradersYard & cấu trúc CME Futures"
        themeColor="emerald"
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
      {/* SECTION 1: HỒ SƠ PHÁP NHÂN & CÚ CHUYỂN TRỤC FUTURES          */}
      {/* ============================================================ */}
      <ArticleSection
        id="tong-quan-tradersyard"
        title="TradersYard là gì? Pháp nhân Vienna, hậu thuẫn Andromeda & cú chuyển trục 100% Futures"
        subtitle="Từ một cộng đồng social trading tại Áo đến quyết định khai tử toàn bộ mảng FX/CFD sau ngày 30/09/2026 để dồn lực cho hợp đồng tương lai CME."
        icon={Building2Icon}
      >
        <ArticleParagraph>
          Khác với số đông quỹ prop mới thành lập đặt vỏ bọc pháp nhân tại các đảo thuế offshore (Dubai, St. Lucia, Seychelles), <strong>TradersYard</strong> vận hành minh bạch dưới pháp nhân <strong>TradersYard GmbH</strong> tại Áo (mã đăng ký <code>FN 543439a</code> tại Tòa án Thương mại Vienna, VAT ID <code>ATU77254506</code>, trụ sở tại Kärntnerring 5-7/7, 1010 Vienna).
        </ArticleParagraph>

        <ArticleParagraph>
          Người đồng sáng lập kiêm CEO là <strong>Manuel Sonnleithner</strong> — gương mặt quen thuộc đứng sau nền tảng giao dịch <strong>AgenaTrader</strong>. Thay vì đi thuê hạ tầng white-label phổ thông (như Rithmic kết hợp NinjaTrader hay MetaTrader), đội ngũ kỹ thuật tinh gọn khoảng <strong>15 nhân sự</strong> của TradersYard tự phát triển toàn bộ nền tảng nội bộ gồm <strong>TradersYard WebTrader</strong> cùng hai ứng dụng <strong>iOS và Android</strong>.
        </ArticleParagraph>

        <ArticleSubheading
          badge="1.1"
          title="Dòng vốn Andromeda Capital Partners & Lộ trình rời bỏ FX/CFD"
        />

        <ArticleParagraph>
          Đứng sau TradersYard là quỹ đầu tư fintech Thụy Sĩ <strong>Andromeda Capital Partners Suisse AG</strong> do <strong>Ingmar Mattus</strong> (đồng sáng lập sàn giao dịch <strong>Tickmill</strong>) dẫn dắt. Hệ sinh thái của Andromeda còn nắm cổ phần tại <strong>MetroTrade</strong> (một futures broker được quản lý tại Mỹ) và <strong>Change Securities</strong>. Nhờ nguồn lực này, TradersYard triển khai lộ trình chuyển dịch dứt khoát:
        </ArticleParagraph>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 my-4">
          <ArticleCard variant="emerald" className="p-4 space-y-1.5">
            <div className="font-mono text-xs uppercase tracking-wider text-muted-foreground">2023 – Đầu 2025</div>
            <div className="font-serif font-semibold text-foreground">R&amp;D &amp; Public Beta</div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Nhận vốn hạt giống năm 2023, thử nghiệm beta trên cộng đồng hơn 20.000 trader và gọi thêm €1,5 triệu vào mùa hè 2025.
            </p>
          </ArticleCard>
          <ArticleCard variant="emerald" className="p-4 space-y-1.5">
            <div className="font-mono text-xs uppercase tracking-wider text-muted-foreground">Tháng 01/2026</div>
            <div className="font-serif font-semibold text-foreground">Tách riêng dòng Futures</div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Ra mắt thử thách Futures chuyên biệt để loại bỏ sự khập khiễng khi ép bộ luật FX/CFD vào hợp đồng tương lai.
            </p>
          </ArticleCard>
          <ArticleCard variant="amber" className="p-4 space-y-1.5">
            <div className="font-mono text-xs uppercase tracking-wider text-muted-foreground">Tháng 07 – 09/2026</div>
            <div className="font-serif font-semibold text-foreground">Gọi vốn &amp; Tuyên bố Pivot</div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Ngày 21–22/09/2026 công bố nhận vòng vốn mới từ Andromeda và ấn định lộ trình chuyển trọng tâm chiến lược.
            </p>
          </ArticleCard>
          <ArticleCard variant="blue" className="p-4 space-y-1.5">
            <div className="font-mono text-xs uppercase tracking-wider text-muted-foreground">Sau 30/09/2026</div>
            <div className="font-serif font-semibold text-foreground">100% Futures &amp; B2B</div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Ngừng bán toàn bộ thử thách FX/CFD, tập trung vào Futures CME và cung cấp nền tảng B2B cho các công ty môi giới.
            </p>
          </ArticleCard>
        </div>

        <ArticleSubheading
          badge="1.2"
          title="Giấy phép dữ liệu trực tiếp CME: Lợi thế hạ tầng nhưng không phải lệnh lên sàn thật"
        />

        <ArticleParagraph>
          Theo điều tra của <em>Finance Magnates</em> dựa trên biểu phí hiệu lực từ <strong>01/01/2026</strong> của CME Group, giấy phép phân phối dữ liệu thời gian thực có chi phí cố định <strong>$29.280/năm cho mỗi sở giao dịch</strong>. Một giấy phép mô phỏng chuyên biệt cho prop firm (prop-specific sim licence) bắt buộc mua đủ cả <strong>4 sở giao dịch</strong> (<code>CME</code>, <code>CBOT</code>, <code>NYMEX</code>, <code>COMEX</code>), tương đương <strong>$117.120/năm</strong> cộng thêm phí đường truyền hàng tháng <strong>€610/sàn</strong> (dự kiến tăng khoảng 3,5% vào năm 2027).
        </ArticleParagraph>

        <ArticleCallout
          variant="info"
          title="Bóc tách bản chất giấy phép CME của TradersYard"
          icon={SparklesIcon}
        >
          CME đã ngừng cấp mới giấy phép loại này cho các quỹ mô phỏng thuần túy. TradersYard đáp ứng được điều kiện pháp lý vì nằm trong nhóm Andromeda có sẵn broker được cấp phép để chuyển tiếp hợp pháp khi trader lên Live. Tuy vậy, cần phân biệt rạch ròi: <strong>giấy phép CME giúp TradersYard tự chủ nguồn giá chuẩn sàn và kiểm soát độ trễ, nhưng toàn bộ tài khoản thi và Funded mô phỏng vẫn khớp lệnh nội bộ, chưa đẩy lệnh thẳng ra sàn CME</strong>.
        </ArticleCallout>
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 2: SỐ LIỆU HOẠT ĐỘNG & DUE DILIGENCE                 */}
      {/* ============================================================ */}
      <ArticleSection
        id="so-lieu-va-minh-bach"
        title="Số liệu hoạt động, Payout On-Chain & Đánh giá Due Diligence hai chiều"
        subtitle="Đối chiếu công bố từ TradersYard với dữ liệu ví on-chain của FundedTrading, Feefo và cảnh báo từ Trustpilot."
        icon={BarChart3Icon}
      >
        <ArticleParagraph>
          Một bản nghiên cứu quỹ cấp vốn có trách nhiệm phải đặt cạnh nhau cả hai mặt: <strong>dòng tiền thực đang chảy ra từ ví chi trả</strong> lẫn <strong>các vết gợn uy tín trên kênh đánh giá cộng đồng</strong>.
        </ArticleParagraph>

        <ArticleCard className="p-0 overflow-hidden">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Chỉ tiêu kiểm chứng</Table.Head>
                <Table.Head>Số liệu ghi nhận</Table.Head>
                <Table.Head>Ghi chú đối chiếu &amp; Ngữ cảnh</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {DUE_DILIGENCE_ROWS.map((row) => (
                <Table.Row key={row.metric}>
                  <Table.Cell className="font-semibold text-foreground">{row.metric}</Table.Cell>
                  <Table.Cell className="font-mono text-sm font-semibold text-primary whitespace-nowrap">{row.value}</Table.Cell>
                  <Table.Cell className="text-xs sm:text-sm text-muted-foreground">{row.note}</Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        </ArticleCard>

        <ArticleCallout
          variant="warning"
          title="Ba điểm mờ cần tự kiểm chứng trước khi xuống tiền lớn"
          icon={AlertTriangleIcon}
        >
          <ul className="list-disc pl-5 space-y-1.5 text-sm">
            <li>
              <strong>Hồ sơ Trustpilot bị tạm đình chỉ:</strong> Theo ghi nhận của <em>PropFirmsRadar</em> (09/2026), hồ sơ Trustpilot của TradersYard (với mẫu khá nhỏ chỉ 69 đánh giá, gồm ~81% 5 sao và 13% 1 sao) đã bị Trustpilot tạm gỡ điểm xếp hạng do vi phạm nguyên tắc và xóa một số đánh giá ảo.
            </li>
            <li>
              <strong>Tranh chấp đơn lẻ &amp; Tuổi đời dòng Futures:</strong> Có phản ánh độc lập trên mạng về việc bị từ chối hoặc chậm payout mà TradersYard bác bỏ bằng kênh <em>Payout Proof</em> trên Discord. Đồng thời, bộ luật Futures hiện tại mới vận hành từ <strong>01/2026</strong>, chưa có bề dày nhiều năm như Topstep hay FTMO.
            </li>
            <li>
              <strong>Chưa đồng bộ ở vài trang phụ:</strong> Tiêu đề SEO trang chủ vẫn ghi cũ là <em>&ldquo;Up to $125,000&rdquo;</em> trong khi trang Rules và Catalogue chính thức đã mở tới <strong>$150.000</strong>; một số bài blog cũ tháng 08/2026 còn nhắc bậc chia 80% trên $1.000 trong khi bảng Rules Futures chính thức áp dụng <strong>100% ($300 đầu) và 90% (trên $300)</strong>.
            </li>
          </ul>
        </ArticleCallout>
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 3: STANDARD VS PREMIUM & SIMULATOR                   */}
      {/* ============================================================ */}
      <ArticleSection
        id="goi-standard-va-premium"
        title="Giải phẫu 2 gói Standard & Premium + Bộ mô phỏng thông số tương tác"
        subtitle="Mọi thử thách Futures tại TradersYard đều là 1-Step với $0 phí hàng tháng và $0 phí kích hoạt — chọn cỡ vốn bên dưới để tính thông số chính xác."
        icon={CalculatorIcon}
      >
        <ArticleParagraph>
          Sau khi bỏ FX/CFD, TradersYard chuẩn hóa danh mục Futures thành hai gói 1 vòng duy nhất: <strong>Standard</strong> (phí mềm, mục tiêu 5%, EoD DD 3%, không còn Consistency sau khi Funded) và <strong>Premium</strong> (nhân đôi số contract, mục tiêu 6%, EoD DD 4%, không yêu cầu số ngày lãi tối thiểu khi Funded nhưng dính Consistency cộng dồn vĩnh viễn).
        </ArticleParagraph>

        {/* Interactive Simulator */}
        <ArticleCard variant="emerald" className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-subtle pb-4">
            <div>
              <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-muted-foreground">
                Mô phỏng thông số chính thức · tradersyard.com/rules (2026)
              </div>
              <h4 className="font-serif text-lg font-semibold text-foreground mt-1">
                {plan.name} — Tài khoản {formatUsd(selectedSize)}
              </h4>
            </div>
            <Badge variant="success" size="sm" className="font-mono">
              {plan.tagline}
            </Badge>
          </div>

          <div className="space-y-3">
            <div className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
              1. Chọn lộ trình 1-Step
            </div>
            <div className="flex flex-wrap gap-2">
              {(Object.keys(TY_PLANS) as TyPlanId[]).map((id) => (
                <Button
                  key={id}
                  size="xs"
                  variant={selectedPlan === id ? "default" : "outline"}
                  onClick={() => setSelectedPlan(id)}
                >
                  {TY_PLANS[id].name}
                </Button>
              ))}
            </div>

            <div className="text-xs font-mono uppercase tracking-wider text-muted-foreground pt-1">
              2. Chọn quy mô vốn danh nghĩa
            </div>
            <div className="flex flex-wrap gap-2">
              {TY_SIZES.map((size) => (
                <Button
                  key={size}
                  size="xs"
                  variant={selectedSize === size ? "default" : "outline"}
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
              <div className="text-[11px] font-mono text-muted-foreground">Target Step 1</div>
              <div className="font-mono text-base sm:text-lg font-bold text-bull mt-1 tabular-nums">
                +{formatUsd(targetUsd)} ({plan.targetPct}%)
              </div>
            </div>
            <div className="rounded-lg border border-border bg-background/60 p-2.5 sm:p-3">
              <div className="text-[11px] font-mono text-muted-foreground">EoD Max DD</div>
              <div className="font-mono text-base sm:text-lg font-bold text-bear mt-1 tabular-nums">
                -{formatUsd(maxDdUsd)} ({plan.eodDdPct}%)
              </div>
            </div>
            <div className="rounded-lg border border-border bg-background/60 p-2.5 sm:p-3">
              <div className="text-[11px] font-mono text-muted-foreground">Sàn ban đầu</div>
              <div className="font-mono text-base sm:text-lg font-bold text-foreground mt-1 tabular-nums">
                {formatUsd(initialFloorUsd)}
              </div>
            </div>
            <div className="rounded-lg border border-border bg-background/60 p-2.5 sm:p-3">
              <div className="text-[11px] font-mono text-muted-foreground">Max Contracts</div>
              <div className="font-mono text-sm sm:text-base font-bold text-primary mt-1 tabular-nums">
                {maxMinis} Mini / {maxMicros} Micro
              </div>
            </div>
            <div className="rounded-lg border border-border bg-background/60 p-2.5 sm:p-3">
              <div className="text-[11px] font-mono text-muted-foreground">Trần rút / chu kỳ</div>
              <div className="font-mono text-sm sm:text-base font-bold text-warn mt-1 tabular-nums">
                {formatUsd(capPost)} net ({formatUsd(capPre)})
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-border bg-muted/25 p-3.5 sm:p-4 grid grid-cols-1 md:grid-cols-2 gap-2.5 text-xs sm:text-sm">
            <div>
              <span className="font-mono text-muted-foreground">Consistency (Step 1 / Funded): </span>
              <strong className="text-foreground">{plan.step1Consistency}</strong>
              <span className="text-muted-foreground"> · {plan.fundedConsistency}</span>
            </div>
            <div className="md:text-right">
              <span className="font-mono text-muted-foreground">Chi phí / $1K rủi ro thật: </span>
              <strong className="text-primary">${costPer1kRisk}</strong>
              <span className="text-muted-foreground"> · Target/DD: <strong>{targetToDd}x</strong> · Góp Live tối đa: <strong>{formatUsd(liveCapContribution)}</strong></span>
            </div>
          </div>
        </ArticleCard>

        <ArticleSubheading
          badge="3.1"
          title="Bảng thông số đầy đủ cả 8 cấu hình Standard & Premium"
        />

        <ArticleCard className="p-0 overflow-hidden">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Quy mô</Table.Head>
                <Table.Head>Standard (Phí · Target/DD · Contracts · Trần rút net)</Table.Head>
                <Table.Head>Premium (Phí · Target/DD · Contracts · Trần rút net)</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {ALL_PLANS_ROWS.map((row) => (
                <Table.Row key={row.tier}>
                  <Table.Cell className="font-mono font-bold text-foreground whitespace-nowrap">{row.tier}</Table.Cell>
                  <Table.Cell className="text-xs sm:text-sm">
                    <span className="font-mono font-semibold text-primary">{row.stdFee}</span>
                    <span className="text-muted-foreground"> · {row.stdTargetDd} · {row.stdContracts} · </span>
                    <span className="font-mono text-foreground">{row.stdCap}</span>
                  </Table.Cell>
                  <Table.Cell className="text-xs sm:text-sm">
                    <span className="font-mono font-semibold text-amber-600 dark:text-amber-400">{row.prmFee}</span>
                    <span className="text-muted-foreground"> · {row.prmTargetDd} · {row.prmContracts} · </span>
                    <span className="font-mono text-foreground">{row.prmCap}</span>
                  </Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        </ArticleCard>

        <ArticleParagraph>
          <strong>Phí giao dịch &amp; Hoàn tiền:</strong> Commission cố định <strong>$1,50/chiều ($3,00 khứ hồi)</strong> cho hợp đồng Standard/Mini và <strong>$0,50/chiều ($1,00 khứ hồi)</strong> cho Micro; hoàn toàn <strong>$0 Swap</strong>. Không có giới hạn thời gian thi (chỉ cần tối thiểu 1 lệnh mỗi 30 ngày). Quỹ <strong>không có nút Reset</strong> — nếu trượt, bạn nhận email coupon giảm <strong>10%</strong> cho lần mua mới; và chỉ được hoàn tiền 100% trong vòng <strong>14 ngày</strong> nếu bạn <strong>chưa đặt bất kỳ lệnh nào</strong>.
        </ArticleParagraph>
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 4: EOD TRAILING DRAWDOWN & BẪY HẬU RÚT TIỀN          */}
      {/* ============================================================ */}
      <ArticleSection
        id="co-che-eod-drawdown"
        title="Cơ chế EoD Trailing Drawdown (17:00 EST), Khóa sàn tại 0% & Bẫy hậu rút tiền"
        subtitle="Tại sao cơ chế chỉ cập nhật cuối phiên của TradersYard lại cứu sống trader khỏi những pha rũ hàng trong phiên, nhưng lại siết đệm rủi ro sau lần rút tiền đầu tiên."
        icon={ShieldCheckIcon}
      >
        <ArticleParagraph>
          Khác với các quỹ Mỹ dùng <em>Intraday Trailing Drawdown</em> (sàn cắt lỗ nhảy lên theo từng đỉnh lãi thả nổi ngay giữa phiên, khiến lệnh đang lãi chưa kịp chốt quay đầu nhẹ cũng có thể làm cháy tài khoản), TradersYard áp dụng <strong>End-of-Day (EoD) Trailing Max Drawdown</strong> kết hợp <strong>khóa vĩnh viễn tại vốn gốc (0% ceiling)</strong>.
        </ArticleParagraph>

        <TradersyardEodDrawdownChart />

        <ArticleImage
          src="/images/blog/tradersyard-futures-prop-firm-luat-so-lieu-va-so-sanh-cfd/eod-trailing-drawdown.png"
          alt="Biểu đồ mô phỏng cơ chế EoD Trailing Drawdown và khóa sàn tại 0% của TradersYard"
          caption="Đối chiếu thực nghiệm trên tài khoản $100K Standard (Max DD 3%): đỉnh phiên Ngày 1 ($102.200) kéo sàn Intraday lên $99.200 và làm cháy tài khoản ở đáy phiên Ngày 2 ($99.150), trong khi sàn EoD TradersYard ($98.000) vẫn an toàn và khóa cứng tại $100.000 từ Ngày 3."
        />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 my-4">
          <ArticleCard variant="emerald" className="p-4 space-y-2">
            <div className="font-serif font-semibold text-foreground">
              Quy tắc khóa sàn tại 0% (Ví dụ $100K Standard)
            </div>
            <ul className="list-disc pl-4 space-y-1.5 text-xs sm:text-sm text-muted-foreground">
              <li>Khởi tạo tài khoản $100.000 → Sàn cắt lỗ đặt tại <strong>$97.000</strong> (-3%).</li>
              <li>Ngày 1 đóng phiên tại <strong>$101.000</strong> (17:00 EST) → Sàn nâng lên <strong>$98.000</strong>.</li>
              <li>Ngày 2 đóng phiên tại $100.200 (thấp hơn đỉnh $101.000) → Sàn <strong>giữ nguyên $98.000</strong>.</li>
              <li>Ngày 3 đóng phiên tại <strong>$103.000</strong> → Sàn chạm <strong>$100.000</strong> và <strong>khóa cứng vĩnh viễn</strong>, không bao giờ nhích lên nữa dù tài khoản lên $115.000.</li>
            </ul>
          </ArticleCard>

          <ArticleCard variant="amber" className="p-4 space-y-2">
            <div className="font-serif font-semibold text-foreground">
              Cảnh báo kỹ thuật: Sàn khóa ngay sau khi rút tiền
            </div>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              Nếu bạn đang có số dư đóng phiên cao nhất là <strong>$102.500</strong> (sàn tạm thời ở <strong>$99.500</strong>) và bạn yêu cầu rút <strong>$1.250</strong> đưa số dư về <strong>$101.250</strong>, thì bước sang chu kỳ kế tiếp <strong>sàn drawdown sẽ tự động nhảy lên khóa cứng tại $100.000</strong>.
            </p>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              Điều này có nghĩa đệm chịu lỗ thực tế sau khi rút chỉ còn đúng <strong>$1.250</strong>. Nếu không hạ khối lượng hợp đồng xuống Micros ngay sau payout, chỉ 2 lệnh thua liên tiếp cũng có thể chạm mốc $100.000.
            </p>
          </ArticleCard>
        </div>
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 5: LUẬT CONSISTENCY & CƠ CHẾ RÚT 50% CARRY-FORWARD   */}
      {/* ============================================================ */}
      <ArticleSection
        id="luat-consistency-va-rut-thuong"
        title="Luật Consistency (Bẫy cộng dồn Premium) & Cơ chế rút 50% Carry-Forward"
        subtitle="Vì sao cùng một tỷ lệ 40%, gói Standard lại cực kỳ dễ thở khi Funded còn gói Premium có thể tự khóa nút rút tiền nếu bạn ăn một kèo quá đậm."
        icon={CoinsIcon}
      >
        <ArticleParagraph>
          TradersYard tính Consistency thuần túy trên <strong>các lệnh đã đóng (closed trades)</strong> theo công thức: <code>Consistency (%) = (Best Day Profit ÷ Total Closed Profit) × 100</code>. Vượt ngưỡng này <strong>không làm cháy tài khoản</strong>, nhưng hệ thống sẽ giữ nút qua vòng hoặc nút rút thưởng cho đến khi bạn giao dịch thêm để kéo tỷ lệ xuống dưới mức quy định.
        </ArticleParagraph>

        <ArticleCallout
          variant="warning"
          title="Bẫy toán học trên tài khoản Funded gói Premium (40% cộng dồn vĩnh viễn)"
          icon={AlertTriangleIcon}
        >
          Ở gói <strong>Standard</strong>, luật <code>&lt; 40%</code> chỉ áp dụng ở vòng thi Step 1; khi đã <strong>Funded thì KHÔNG còn luật Consistency</strong> (chỉ cần tối thiểu 5 ngày giao dịch có lãi đóng đạt từ 0,3% vốn gốc/ngày trở lên). Ngược lại, trên gói <strong>Premium Funded</strong>, ngưỡng <code>&lt; 40%</code> được tính <strong>cộng dồn vĩnh viễn suốt vòng đời tài khoản</strong> và <strong>mỗi đồng bạn đã rút sẽ bị trừ khỏi mẫu số Total Closed Profit</strong> trong khi ngày lãi kỷ lục (Best Day) vẫn giữ nguyên. Nếu Chu kỳ 1 bạn lãi $4.000 với một ngày ăn $1.400 (35%) rồi rút $2.000, mẫu số cho chu kỳ sau chỉ còn $2.000 — một ngày nổ lớn quá đà có thể khiến bạn phải cày thêm rất lâu mới kéo tỷ lệ về dưới 40%.
        </ArticleCallout>

        <TradersyardPayoutCycleChart />

        <ArticleImage
          src="/images/blog/tradersyard-futures-prop-firm-luat-so-lieu-va-so-sanh-cfd/plans-and-payout-carry-forward.png"
          alt="Cấu trúc gói Standard Premium và cơ chế rút 50% Carry-Forward qua 4 chu kỳ"
          caption="Bên trái: So sánh Max EoD Drawdown và Trần rút thưởng sau split giữa Standard và Premium. Bên phải: Mô phỏng dòng tiền rút 50% tổng tích lũy và giữ lại 50% làm đệm qua 4 chu kỳ trên tài khoản $100K Standard."
        />

        <ArticleSubheading
          badge="5.1"
          title="Năm lớp quy tắc của một lệnh rút thưởng (Payout Mechanics)"
        />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <ArticleCard className="p-4 space-y-2">
            <div className="font-serif font-semibold text-foreground">Chu kỳ, Ngưỡng tối thiểu &amp; Carry-Forward</div>
            <ul className="list-disc pl-4 space-y-1.5 text-xs sm:text-sm text-muted-foreground">
              <li><strong>Chu kỳ 10 ngày:</strong> Lần rút đầu mở sau 10 ngày, các lần tiếp theo lặp lại mỗi 10 ngày.</li>
              <li><strong>Điều kiện 1% lãi mới:</strong> Mỗi chu kỳ phải tạo thêm tối thiểu <strong>1%</strong> vốn gốc (ví dụ $1.000 trên TK $100K) mới được mở nút rút; mức rút tối thiểu cũng là <strong>1%</strong> vốn gốc.</li>
              <li><strong>Rút 50% tổng tích lũy:</strong> Chỉ rút tối đa 50% toàn bộ phần lãi đang nằm trên vốn gốc (gồm cả phần giữ lại từ các kỳ trước). 50% còn lại không bị khóa chết mà cộng dồn nâng hạn mức rút ở kỳ sau.</li>
            </ul>
          </ArticleCard>

          <ArticleCard className="p-4 space-y-2">
            <div className="font-serif font-semibold text-foreground">Chia bậc 100%/90% &amp; Bảo hành 48h</div>
            <ul className="list-disc pl-4 space-y-1.5 text-xs sm:text-sm text-muted-foreground">
              <li><strong>Chia thưởng theo bậc:</strong> Bạn giữ <strong>100%</strong> cho $300 đầu tiên và <strong>90%</strong> cho phần lợi nhuận trên $300 (ví dụ rút $1.200 nhận $1.110; lưu ý tài khoản giveaway $10K bị giới hạn 1 lần rút trần $500).</li>
              <li><strong>Tốc độ thực tế:</strong> Duyệt chính thức 1–2 ngày làm việc sau KYC, phần lớn trader nhận tiền trong <strong>4–6 giờ làm việc</strong>.</li>
              <li><strong>Cam kết phạt chậm:</strong> Nếu quá <strong>48 giờ làm việc</strong> chưa thanh toán, quỹ thưởng thêm <strong>1%</strong> tổng quỹ thưởng (tối đa <strong>$500</strong>).</li>
            </ul>
          </ArticleCard>
        </div>
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 6: MOVE TO LIVE, COOLDOWN & LUẬT CẤM                 */}
      {/* ============================================================ */}
      <ArticleSection
        id="lo-trinh-live-va-luat-cam"
        title="Lộ trình Move to Live ($12.750 Max), Cooldown 30 ngày & Danh sách Luật Cấm"
        subtitle="Khi chạm 10 lần rút tổng, 3 lần rút trên 1 tài khoản hoặc $20.000 tổng thưởng, bạn bước vào kỳ xét duyệt chuyển sang vốn thật."
        icon={ShieldAlertIcon}
      >
        <ArticleParagraph>
          TradersYard Futures <strong>không có Scaling Plan</strong> tăng size tài khoản mô phỏng. Thay vào đó, khi bạn đạt <strong>10 lần rút thưởng tổng</strong> (tính trên mọi tài khoản Futures), HOẶC <strong>3 lần rút trên cùng một tài khoản Funded</strong>, HOẶC <strong>$20.000 tổng thưởng trong chu kỳ</strong> (tùy mốc nào đến trước), đội ngũ quản trị rủi ro sẽ xem xét hồ sơ để chuyển bạn sang <strong>Live Account Provider</strong> (thời gian bàn giao 7–10 ngày) hoặc đặt trạng thái <strong>Cooldown 30 ngày</strong> (tạm khóa các tài khoản đến ngày thứ 30 rồi mở lại).
        </ArticleParagraph>

        <ArticleParagraph>
          Nếu được duyệt lên Live, tối đa <strong>5 tài khoản Funded</strong> (gồm tối đa <strong>2 Premium</strong> và <strong>3 Standard</strong> — cũng là trần phân bổ Funded tối đa bạn được phép nắm giữ cùng lúc) sẽ được <strong>gộp thành 1 tài khoản Live duy nhất</strong>. Số dư Live khởi điểm của mỗi tài khoản đóng góp bằng <code>min(50% lãi còn dư sau lần rút cuối, 50% Max EoD Drawdown)</code>. Cấu hình kịch trần (2 Premium $150K + 3 Standard $150K) tạo ra tài khoản Live khởi điểm lớn nhất là <strong>$12.750</strong>.
        </ArticleParagraph>

        <ArticleCard className="p-0 overflow-hidden">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Gói tài khoản Funded</Table.Head>
                <Table.Head>Max EoD Drawdown (3% / 4%)</Table.Head>
                <Table.Head>Trần đóng góp tối đa vào vốn Live (50%)</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {MOVE_TO_LIVE_CAPS.map((row) => (
                <Table.Row key={row.plan}>
                  <Table.Cell className="font-semibold text-foreground">{row.plan}</Table.Cell>
                  <Table.Cell className="font-mono text-sm">{row.dd}</Table.Cell>
                  <Table.Cell className="font-mono text-sm font-semibold text-primary">{row.cap}</Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        </ArticleCard>

        <ArticleParagraph>
          Trên tài khoản Live, bạn được rút tiền <strong>hàng ngày không giới hạn trần</strong> theo tỷ lệ <strong>90/10</strong> và áp dụng <strong>Static Loss Limit 90%</strong> (giữ sàn equity cố định ở 10% vốn Live khởi điểm, không trailing). Nếu không thể hoàn tất onboarding lên Live vì lý do pháp lý khu vực/broker, TradersYard bồi thường 1 lần bằng <strong>90% số vốn Live tính được</strong> và kết thúc hợp tác. Nếu đánh cháy tài khoản Live: lần 1 được quay lại thi Sim ngay (không được dùng mã giảm giá), lần 2 bị Cooldown tối thiểu 30 ngày, lần 3 bị cấm vĩnh viễn.
        </ArticleParagraph>

        <ArticleSubheading
          badge="6.1"
          title="Bảng các hành vi bị cấm (Cấp 1: Trừ lãi · Cấp 2: Khóa vĩnh viễn)"
        />

        <ArticleCard className="p-0 overflow-hidden">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Mức xử phạt</Table.Head>
                <Table.Head>Quy tắc / Hành vi</Table.Head>
                <Table.Head>Chi tiết kỹ thuật bắt buộc nhớ</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {PROHIBITED_ROWS.map((row) => (
                <Table.Row key={row.rule}>
                  <Table.Cell className="font-mono text-xs font-semibold whitespace-nowrap text-warn">{row.level}</Table.Cell>
                  <Table.Cell className="font-semibold text-foreground text-sm">{row.rule}</Table.Cell>
                  <Table.Cell className="text-xs sm:text-sm text-muted-foreground">{row.detail}</Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        </ArticleCard>

        <ArticleSubheading
          badge="6.2"
          title="Danh mục 66 hợp đồng CME Group được phép giao dịch"
        />

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {FUTURES_SYMBOLS_GROUPS.map((item) => (
            <ArticleCard key={item.group} className="p-3.5 space-y-1.5">
              <div className="text-xs font-mono uppercase tracking-wider text-primary font-semibold">
                {item.group}
              </div>
              <div className="font-mono text-xs leading-relaxed text-muted-foreground">
                {item.symbols}
              </div>
            </ArticleCard>
          ))}
        </div>
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 7: QUỸ FUTURES KHÁC GÌ VỚI QUỸ CFD                   */}
      {/* ============================================================ */}
      <ArticleSection
        id="futures-khac-gi-cfd"
        title="Quỹ Futures có gì khác với Quỹ CFD/Forex? Bản chất sàn CME & 4 ngộ nhận tốn tiền"
        subtitle="Không chỉ khác ở phần mềm đặt lệnh, Futures và CFD khác nhau từ sổ lệnh tập trung, cách tính đơn vị rủi ro cho tới kích thước vốn chịu lỗ thật."
        icon={GitBranchIcon}
      >
        <ArticleImage
          src="/images/blog/tradersyard-futures-prop-firm-luat-so-lieu-va-so-sanh-cfd/futures-exchange-vs-otc-cfd.jpg"
          alt="Minh họa trực quan giữa sàn giao dịch Futures tập trung CME và mạng lưới thanh khoản OTC phân mảnh của CFD"
          caption="Bên trái: Mọi trader Futures giao dịch trên một sổ lệnh tập trung duy nhất tại CME Group. Bên phải: Thị trường CFD vận hành phi tập trung (OTC), nơi spread và độ trượt giá phụ thuộc vào từng broker và nhà cung cấp thanh khoản."
        />

        <ArticleCard className="p-0 overflow-hidden">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Tiêu chí</Table.Head>
                <Table.Head>Quỹ Futures (CME Group)</Table.Head>
                <Table.Head>Quỹ CFD / Forex (OTC)</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {FUTURES_VS_CFD_ROWS.map((row) => (
                <Table.Row key={row.criteria}>
                  <Table.Cell className="font-semibold text-foreground whitespace-nowrap">{row.criteria}</Table.Cell>
                  <Table.Cell className="text-xs sm:text-sm text-muted-foreground">{row.futures}</Table.Cell>
                  <Table.Cell className="text-xs sm:text-sm text-muted-foreground">{row.cfd}</Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        </ArticleCard>

        <ArticleImage
          src="/images/blog/tradersyard-futures-prop-firm-luat-so-lieu-va-so-sanh-cfd/futures-vs-cfd-metrics.png"
          alt="Biểu đồ so sánh định lượng vốn rủi ro thực tế và tỷ lệ Target trên Drawdown giữa quỹ Futures và CFD"
          caption="So sánh định lượng trên tài khoản danh nghĩa $100K: vốn rủi ro thực của Futures ($3.000–$4.000) chỉ bằng 30%–40% so với quỹ CFD Static 10% ($10.000), đổi lại quỹ Futures thường chỉ yêu cầu thi 1 vòng và không có Daily Loss Limit (như TradersYard)."
        />

        <ArticleSubheading
          badge="7.1"
          title="Bốn ngộ nhận đắt giá nhất khi trader CFD chuyển sang Futures"
        />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <ArticleCard className="p-4 space-y-2">
            <div className="font-serif font-semibold text-foreground">
              1. Ảo giác &ldquo;$100K Futures = $100K CFD&rdquo;
            </div>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              Tài khoản CFD $100K (Static DD 10%) cho phép bạn lỗ tối đa <strong>$10.000</strong> (chi phí thi ~$580 tương đương <strong>$58,0 / $1.000 rủi ro</strong>). Trong khi đó, tài khoản TradersYard Futures $100K Standard chỉ có <strong>$3.000</strong> rủi ro (bằng tài khoản <strong>$30.000</strong> bên CFD!), với phí $219 tương đương <strong>$73,0 / $1.000 rủi ro</strong>. Điểm bù lại là bạn chỉ thi 1 vòng (Target/DD = 1,67x) và không dính giới hạn lỗ ngày.
            </p>
          </ArticleCard>

          <ArticleCard className="p-4 space-y-2">
            <div className="font-serif font-semibold text-foreground">
              2. Đổi tư duy từ &ldquo;Lot&rdquo; sang &ldquo;Mini vs. Micro Contract&rdquo;
            </div>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              1 hợp đồng Mini biến động rất gắt: <code>ES</code> = <strong>$50/điểm</strong>, <code>NQ</code> = <strong>$20/điểm</strong>, <code>GC</code> = <strong>$100/ounce</strong>. Nếu chỉ có $3.000 Max DD mà vào 2 <code>NQ</code> với stoploss 30 điểm, 1 lệnh thua đã mất $1.200 (40% quỹ rủi ro). Hãy dùng <strong>Micro</strong>: <code>MES</code> ($5/điểm), <code>MNQ</code> ($2/điểm), <code>MGC</code> ($10/ounce) — 5 <code>MNQ</code> stoploss 30 điểm chỉ rủi ro $300, chia nhỏ mượt như 0,1–0,3 lot MT5.
            </p>
          </ArticleCard>

          <ArticleCard className="p-4 space-y-2">
            <div className="font-serif font-semibold text-foreground">
              3. Bẫy đóng phiên 17:00 EST &amp; Trailing vs. Static
            </div>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              Nếu quen đánh Swing gồng lệnh XAUUSD hay EURUSD qua nhiều ngày trên MT5, bạn sẽ gặp cú sốc đầu tiên khi sang Futures: mọi vị thế phải tất toán trước giờ nghỉ phiên hàng ngày. Đồng thời, bạn cần ưu tiên quỹ có EoD Trailing khóa sàn tại 0% thay vì Intraday Trailing bám theo lãi thả nổi.
            </p>
          </ArticleCard>

          <ArticleCard className="p-4 space-y-2">
            <div className="font-serif font-semibold text-foreground">
              4. Làn sóng dịch chuyển toàn ngành 2025–2026
            </div>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              Sau khi MetaQuotes siết cấp phép MT4/MT5 với khách hàng Mỹ từ 2024, hàng loạt tên tuổi châu Âu — kể cả <strong>FTMO</strong> (mở mảng Futures tháng 09/2026) và <strong>TradersYard</strong> (chuyển 100% sang Futures sau 30/09/2026) — đều đổ bộ vào CME Futures để hưởng tính minh bạch sổ lệnh tập trung và đầu ra Live hợp pháp.
            </p>
          </ArticleCard>
        </div>
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 8: ĐỊNH VỊ ĐỐI THỦ & LƯU Ý CHO TRADER VIỆT NAM       */}
      {/* ============================================================ */}
      <ArticleSection
        id="so-sanh-doi-thu-va-viet-nam"
        title="Định vị TradersYard vs. Topstep, Apex, FTMO & Lưu ý riêng cho Trader Việt Nam"
        subtitle="Đặt TradersYard cạnh ba chuẩn mực lớn nhất thị trường để thấy rõ ai hợp và ai nên né."
        icon={GlobeIcon}
      >
        <ArticleCard className="p-0 overflow-hidden">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Quỹ Prop</Table.Head>
                <Table.Head>Cấu trúc phí</Table.Head>
                <Table.Head>Loại Drawdown</Table.Head>
                <Table.Head>Daily Limit</Table.Head>
                <Table.Head>Qua đêm</Table.Head>
                <Table.Head>Nền tảng</Table.Head>
                <Table.Head>Phù hợp nhất với</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {COMPETITOR_ROWS.map((row) => (
                <Table.Row key={row.firm}>
                  <Table.Cell className="font-semibold text-foreground whitespace-nowrap">{row.firm}</Table.Cell>
                  <Table.Cell className="text-xs">{row.feeModel}</Table.Cell>
                  <Table.Cell className="text-xs">{row.ddType}</Table.Cell>
                  <Table.Cell className="text-xs">{row.dailyLimit}</Table.Cell>
                  <Table.Cell className="text-xs">{row.overnight}</Table.Cell>
                  <Table.Cell className="text-xs">{row.platform}</Table.Cell>
                  <Table.Cell className="text-xs text-muted-foreground">{row.bestFor}</Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        </ArticleCard>

        <ArticleCallout
          variant="success"
          title="Điều kiện thực tế cho Trader tại Việt Nam (Cập nhật 11/2026)"
          icon={CheckCircle2Icon}
        >
          <ul className="list-disc pl-5 space-y-1.5 text-sm">
            <li>
              <strong>Không bị cấm &amp; Không bị giới hạn trần $100K:</strong> Trong danh sách hạn chế Futures công bố ngày 02/11/2026, TradersYard chặn hơn 45 quốc gia (gồm Nga, Belarus, Myanmar, Campuchia, Lào, Philippines...), nhưng <strong>Việt Nam không nằm trong danh sách cấm</strong> và cũng <strong>không bị áp trần $100.000</strong> như Malaysia, Indonesia hay Pakistan (vẫn kiểm tra lại ô chọn quốc gia khi thanh toán).
            </li>
            <li>
              <strong>Rút tiền tối ưu qua Crypto (USDT/USDC) hoặc Riseworks:</strong> Với người dùng Việt Nam, rút trực tiếp qua ví Crypto sau khi KYC bằng <strong>Veriff</strong> (kèm xuất hóa đơn dịch vụ cung cấp tín hiệu theo mẫu gửi về <code>TradersYard GmbH</code>) thường giải quyết nhanh trong vài giờ làm việc, tránh kẹt chuyển khoản SWIFT.
            </li>
            <li>
              <strong>Kỷ luật IP &amp; Thuế:</strong> Tuyệt đối không bật VPN/VPS khi đăng nhập hoặc giao dịch; lưu giữ đầy đủ hóa đơn và lịch sử rút tiền phục vụ kê khai thu nhập cá nhân khi cần.
            </li>
          </ul>
        </ArticleCallout>
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 9: KẾT LUẬN, CHECKLIST 5 BƯỚC & NGUỒN               */}
      {/* ============================================================ */}
      <ArticleSection
        id="checklist-va-nguon"
        title="Kết luận, 3 nguyên tắc sống sót, Checklist 5 bước & Nguồn tư liệu kiểm chứng"
        subtitle="Tổng kết quyết định thực chiến: chọn gói nào, tránh bẫy nào và lộ trình kiểm chứng quỹ trước khi tăng quy mô."
        icon={BookOpenIcon}
      >
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <ArticlePillarCard
            pillarNumber={1}
            title="Ưu tiên gói Standard cho Day Trader"
            badgeColor="emerald"
          >
            Standard ($49–$339) có mục tiêu 5% dễ đạt hơn, phí rẻ hơn một nửa so với Premium và đặc biệt là không còn luật Consistency khi đã lên Funded — cực kỳ an toàn cho người giao dịch phiên Âu/Mỹ trên MES, MNQ hoặc MGC.
          </ArticlePillarCard>

          <ArticlePillarCard
            pillarNumber={2}
            title="Cảnh giác bẫy cộng dồn của Premium"
            badgeColor="amber"
          >
            Luật Consistency dưới 40% vĩnh viễn cộng dồn (trừ tiền đã rút khỏi mẫu số) trên Premium Funded có thể trói tay bạn nếu vô tình có một ngày lãi đột biến. Chỉ chọn Premium khi bạn cần hạn mức hợp đồng lớn và giữ phong độ cực đều.
          </ArticlePillarCard>

          <ArticlePillarCard
            pillarNumber={3}
            title="Bắt đầu nhỏ ($25K–$50K) để tự kiểm chứng"
            badgeColor="blue"
          >
            Do hồ sơ Trustpilot đang bị tạm đình chỉ và dòng Futures mới chạy từ 01/2026, hãy test 1 tài khoản $25K ($49) hoặc $50K ($99) qua đủ chu kỳ rút 10 ngày đầu tiên trước khi mở rộng tối đa lên 5 tài khoản Funded.
          </ArticlePillarCard>
        </div>

        <ArticleQuote
          quote="Bản chất của giao dịch quỹ không nằm ở con số $100K hay $150K trên màn hình, mà là số lần bạn biến phần đệm rủi ro $3.000 thành dòng tiền rút thưởng thực tế mà không vướng lỗi kỹ thuật."
          context="Charterm Research Desk · Tổng kết nghiên cứu TradersYard Futures"
        />

        <ArticleCard className="p-4 sm:p-5 space-y-3">
          <div className="flex items-center gap-2 font-serif font-semibold text-foreground">
            <TrendingUpIcon className="h-4 w-4 text-primary shrink-0" />
            <span>Checklist 5 bước trước khi mua thử thách TradersYard</span>
          </div>
          <ol className="list-decimal pl-5 space-y-1.5 text-xs sm:text-sm text-muted-foreground">
            <li><strong>Tắt toàn bộ VPN/VPS</strong> trên máy tính và điện thoại trước khi tạo tài khoản hoặc mở WebTrader.</li>
            <li><strong>Quy đổi khối lượng sang Micros</strong> sao cho rủi ro mỗi lệnh tối đa bằng 5%–10% Max EoD Drawdown (tối đa $150–$300 trên gói $100K Standard).</li>
            <li><strong>Đặt chuông báo tin mạnh &amp; giờ đóng phiên:</strong> đứng ngoài trước tin mạnh 10 phút / sau tin 5 phút và đóng toàn bộ lệnh trước 16:55 EST.</li>
            <li><strong>Kiểm soát thời gian giữ lệnh tối thiểu trên 10 giây</strong> để tỷ trọng lãi scalping luôn dưới ngưỡng 30%.</li>
            <li><strong>Hoàn tất Veriff/Riseworks KYC sớm</strong> và lưu ý đệm rủi ro bị co lại về <code>Balance - Vốn gốc</code> ngay sau khi sàn khóa cứng hậu rút tiền.</li>
          </ol>
        </ArticleCard>

        <ArticleSubheading
          badge="9.1"
          title="Nguồn tư liệu & Dữ liệu đối chiếu (Q4/2026)"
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
