"use client";

import { useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  AlertTriangleIcon,
  ArrowRightIcon,
  BarChart3Icon,
  BookOpenIcon,
  CalculatorIcon,
  CheckCircle2Icon,
  ClockIcon,
  CoinsIcon,
  CompassIcon,
  GitBranchIcon,
  LayersIcon,
  ScaleIcon,
  ShieldAlertIcon,
  ShieldCheckIcon,
  TrendingUpIcon,
  WorkflowIcon,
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
import { FuturesRiskUnitComparisonChart } from "../diagrams/charts/futures-risk-unit-comparison-chart";
import { FuturesGoldCostComparisonChart } from "../diagrams/charts/futures-gold-cost-comparison-chart";
import { Futures25kPassTrajectoryChart } from "../diagrams/charts/futures-25k-pass-trajectory-chart";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { Slider } from "@/components/panelui/slider";
import { Table } from "@/components/panelui/table";

const SECTIONS: BlogSectionItem[] = [
  {
    id: "vi-sao-re-khong-dong-nghia-de",
    label: "Giải mã bài toán $49: GFT 2-Step GOAT ($25K) vs. TradersYard 1-Step ($25K)",
    icon: ScaleIcon,
    cat: "Bài toán chi phí",
  },
  {
    id: "giai-phau-hop-dong-vang-cme",
    label: "Giải phẫu hợp đồng Vàng CME: Quy đổi XAUUSD (CFD) sang MGC & GC không bị sốc",
    icon: LayersIcon,
    cat: "Cấu trúc hợp đồng",
  },
  {
    id: "bo-quy-doi-lot-sang-contract",
    label: "Bộ quy đổi Lot XAUUSD sang MGC tương tác dưới trần rủi ro $750 EoD",
    icon: CalculatorIcon,
    cat: "Bộ quy đổi",
  },
  {
    id: "basis-rollover-va-so-lenh-cme",
    label: "4 khác biệt kỹ thuật khiến trader Vàng CFD hay mất tiền khi sang CME Futures",
    icon: GitBranchIcon,
    cat: "Cơ chế sàn CME",
  },
  {
    id: "dong-ho-phien-cme-gio-viet-nam",
    label: "Đồng hồ phiên COMEX Globex theo giờ Việt Nam & Cửa sổ cấm tin -10/+5 phút",
    icon: ClockIcon,
    cat: "Đồng hồ phiên VN",
  },
  {
    id: "van-hanh-lenh-va-eod-consistency",
    label: "Vận hành lệnh thực chiến: Chế ngự EoD Trailing, Consistency < 40% & Bẫy co đệm sau Payout",
    icon: ShieldCheckIcon,
    cat: "Kỹ thuật quản trị",
  },
  {
    id: "quy-trinh-vao-lenh-mgc-thuc-chien",
    label: "Chu trình 6 bước vào 1 lệnh MGC chuẩn từ TradingView sang WebTrader",
    icon: WorkflowIcon,
    cat: "Quy trình 6 bước",
  },
  {
    id: "lo-trinh-chuyen-doi-30-ngay",
    label: "Lộ trình 30 ngày chuyển từ GFT 2-Step GOAT sang TradersYard $25K không sốc luật",
    icon: CompassIcon,
    cat: "Lộ trình 30 ngày",
  },
  {
    id: "checklist-va-nguon",
    label: "Checklist 7 điểm trước phiên MGC & Nguồn kiểm chứng (Q4/2026)",
    icon: BookOpenIcon,
    cat: "Checklist & Nguồn",
  },
];

/* ------------------------------------------------------------------ */
/* Verified Data Constants (CME COMEX, TradersYard & GFT Q4/2026)     */
/* ------------------------------------------------------------------ */

const KPI_TRANSITION_CARDS = [
  {
    value: "1 MGC = 0,10 lot",
    label: "Micro Gold (10 oz · $1,00/tick · $10/giá) — đơn vị sống còn cho tài khoản $25K",
  },
  {
    value: "$49 vs. $79–$158",
    label: "Phí thi $25K: TradersYard 1-Step Standard ($0 kích hoạt) vs. GFT 2-Step GOAT",
  },
  {
    value: "$750 vs. $2.500",
    label: "Max Drawdown thực: TradersYard Standard (3% EoD) chỉ bằng 30% đệm lỗ của GFT GOAT",
  },
  {
    value: "$1,00 RT · $0 Swap",
    label: "Phí khứ hồi cố định cho 1 MGC trên TradersYard (3,00 RT cho 1 GC Mini)",
  },
  {
    value: "04:55 VN · -10/+5p",
    label: "Giờ đóng toàn bộ lệnh (mùa đông) và cửa sổ cấm tin mạnh trên Funded TradersYard",
  },
];

const PACKAGE_25K_COMPARE_ROWS = [
  {
    metric: "Phí thi 1 lần ($25K)",
    gftGoat: "~$158 (~$79 với code FIRSTGFT -50%)",
    tyStandard: "$49 ($0/tháng · $0 kích hoạt)",
    tyPremium: "$109 ($0/tháng · $0 kích hoạt)",
  },
  {
    metric: "Số vòng & Mục tiêu (Target)",
    gftGoat: "2 vòng: +$2.000 (8%) rồi +$1.500 (6%)",
    tyStandard: "1 vòng: +$1.250 (5%)",
    tyPremium: "1 vòng: +$1.500 (6%)",
  },
  {
    metric: "Giới hạn lỗ ngày (Daily DD)",
    gftGoat: "4% ($1.000 · reset 17:00 EST)",
    tyStandard: "Không có (0% Daily DD)",
    tyPremium: "Không có (0% Daily DD)",
  },
  {
    metric: "Hạn mức lỗ tối đa (Max DD)",
    gftGoat: "10% Static ($2.500 · sàn $22.500)",
    tyStandard: "3% EoD Trailing ($750 · khóa tại $25.000)",
    tyPremium: "4% EoD Trailing ($1.000 · khóa tại $25.000)",
  },
  {
    metric: "Chi phí / $1.000 rủi ro thực",
    gftGoat: "$31,6 (sale $79) / $63,2 (gốc $158)",
    tyStandard: "$65,3 ($49 / $0,75K)",
    tyPremium: "$109,0 ($109 / $1,0K)",
  },
  {
    metric: "Đòn bẩy / Hợp đồng tối đa",
    gftGoat: "Eval Vàng 1:20 · Funded giảm 50% (1:10)",
    tyStandard: "Tối đa 1 Mini (GC) / 10 Micros (MGC)",
    tyPremium: "Tối đa 2 Minis (GC) / 20 Micros (MGC)",
  },
  {
    metric: "Lỗ thả nổi & Giữ lệnh ngắn",
    gftGoat: "Goat Guard -$500 (2%) · Cấm chốt <120s Funded",
    tyStandard: "Không giới hạn thả nổi · Trần 30% lệnh <10s",
    tyPremium: "Không giới hạn thả nổi · Trần 30% lệnh <10s",
  },
  {
    metric: "Consistency & Min Days",
    gftGoat: "Không Consistency · 3N Eval / 4N Funded (>=$125)",
    tyStandard: "<40% Step 1 · Không có Funded (5N >=$75)",
    tyPremium: "<51% Step 1 · <40% cộng dồn vĩnh viễn Funded",
  },
  {
    metric: "Tin mạnh & Giữ qua đêm/tuần",
    gftGoat: "Tin ±5p trần lãi 1% ($250) · Giữ qua đêm/tuần OK",
    tyStandard: "Cấm tin -10/+5p (Funded tắt khớp SL/TP) · Cấm qua đêm",
    tyPremium: "Cấm tin -10/+5p (Funded tắt khớp SL/TP) · Cấm qua đêm",
  },
];

const GOLD_CONTRACT_SPECS = [
  {
    spec: "Quy mô 1 đơn vị",
    cfd: "1,00 lot = 100 troy oz (chia nhỏ tới 0,01 lot = 1 oz)",
    mgc: "1 MGC = 10 troy oz (cố định, không chia lẻ 0,5 MGC)",
    gc: "1 GC = 100 troy oz (bằng 10 MGC)",
  },
  {
    spec: "Quy đổi sang CFD Lot",
    cfd: "0,10 lot = 10 oz · 0,05 lot = 5 oz",
    mgc: "1 MGC = đúng 0,10 lot XAUUSD",
    gc: "1 GC = đúng 1,00 lot XAUUSD",
  },
  {
    spec: "Bước giá nhỏ nhất (Tick)",
    cfd: "$0,01/oz (phụ thuộc feed broker)",
    mgc: "$0,10/oz = $1,00 / tick",
    gc: "$0,10/oz = $10,00 / tick",
  },
  {
    spec: "Biến động $1,00 giá Vàng",
    cfd: "$100 (1 lot) · $10 (0,10 lot) · $1 (0,01 lot)",
    mgc: "$10,00 / hợp đồng ($1,00 cho mỗi 0,1 giá)",
    gc: "$100,00 / hợp đồng ($10,00 cho mỗi 0,1 giá)",
  },
  {
    spec: "Chi phí giao dịch chuẩn",
    cfd: "Spread biến động (~$0,20–$0,60/oz) + Comm + Swap đêm",
    mgc: "$1,00 khứ hồi (TY) + spread sổ lệnh ~1 tick · $0 Swap",
    gc: "$3,00 khứ hồi (TY) + spread sổ lệnh ~1 tick · $0 Swap",
  },
  {
    spec: "Trần khối lượng TY $25K Std",
    cfd: "GFT $25K Vàng 1:20 Eval -> giảm 1:10 khi Funded",
    mgc: "Tối đa 10 MGC (nhưng thực chiến chỉ nên đi 1–2 MGC)",
    gc: "Tối đa 1 GC (Tuyệt đối tránh ở $25K: SL $7,5 = cháy)",
  },
];

const ALTERNATIVE_MICRO_ROWS = [
  {
    symbol: "MGC (Micro Gold)",
    exchange: "COMEX",
    valuePerMove: "$1,00 / tick ($0,10) · $10,00 / $1 giá",
    typicalSl: "$4,0 – $7,5 giá ($40 – $75 / 1 MGC)",
    note: "Mã chính cho trader XAUUSD; tránh đánh phiên Á mỏng thanh khoản.",
  },
  {
    symbol: "MNQ (Micro Nasdaq 100)",
    exchange: "CME",
    valuePerMove: "$0,50 / tick (0,25 pt) · $2,00 / 1 điểm",
    typicalSl: "20 – 35 điểm ($40 – $70 / 1 MNQ)",
    note: "Dễ chia nhỏ hơn MGC khi Vàng biến động quá rộng (ATR cao).",
  },
  {
    symbol: "MES (Micro S&P 500)",
    exchange: "CME",
    valuePerMove: "$1,25 / tick (0,25 pt) · $5,00 / 1 điểm",
    typicalSl: "8 – 14 điểm ($40 – $70 / 1 MES)",
    note: "Nhịp đi mượt, ít quét râu hơn MGC và MNQ vào đầu phiên Mỹ.",
  },
  {
    symbol: "M6E (Micro EUR/USD)",
    exchange: "CME",
    valuePerMove: "$1,25 / tick (0,0001 = 1 pip)",
    typicalSl: "20 – 40 pips ($25 – $50 / 1 M6E)",
    note: "Phù hợp lúc Vàng đang nén biên hoặc chờ tin USD quá gắt.",
  },
  {
    symbol: "QI / SIL (Mini & Micro Silver)",
    exchange: "COMEX",
    valuePerMove: "QI = 2.500 oz ($31,25/tick) · SIL = 1.000 oz",
    typicalSl: "Rất nặng tiền trên $25K ($750 EoD)",
    note: "Không dùng cho $25K vì 1 tick của QI đã tốn $31,25.",
  },
];

const ROLLOVER_MONTH_ROWS = [
  { code: "G", month: "Tháng 2 (February)", window: "Cuối Tháng 1 chuyển sang J (Tháng 4)" },
  { code: "J", month: "Tháng 4 (April)", window: "Cuối Tháng 3 chuyển sang M (Tháng 6)" },
  { code: "M", month: "Tháng 6 (June)", window: "Cuối Tháng 5 chuyển sang Q (Tháng 8)" },
  { code: "Q", month: "Tháng 8 (August)", window: "Cuối Tháng 7 chuyển sang V (Tháng 10)" },
  { code: "V", month: "Tháng 10 (October)", window: "Cuối Tháng 9 chuyển sang Z (Tháng 12)" },
  { code: "Z", month: "Tháng 12 (December)", window: "Cuối Tháng 11 chuyển sang G (Tháng 2 năm sau)" },
];

const SESSION_CLOCK_VN_ROWS = [
  {
    session: "Mở ngày CME (Trade Date mới)",
    etTime: "18:00 ET",
    vnWinter: "06:00 sáng",
    vnSummer: "05:00 sáng",
    note: "Sổ lệnh vừa mở lại sau 60p bảo trì; spread có thể giãn 2–4 tick vài phút đầu.",
  },
  {
    session: "Phiên Á (Tokyo / Singapore)",
    etTime: "18:00 – 02:00 ET",
    vnWinter: "06:00 – 14:00",
    vnSummer: "05:00 – 13:00",
    note: "MGC thường mỏng thanh khoản hơn CFD Spot; chỉ vào nếu có cấu trúc rõ trên M15.",
  },
  {
    session: "London Killzone",
    etTime: "03:00 – 05:00 ET",
    vnWinter: "15:00 – 17:00",
    vnSummer: "14:00 – 16:00",
    note: "Thanh khoản bắt đầu dày lên; phù hợp bắt quét đỉnh/đáy phiên Á.",
  },
  {
    session: "COMEX Gold Pit & NY Open (Giờ vàng)",
    etTime: "08:20 – 11:30 ET",
    vnWinter: "20:20 – 23:30",
    vnSummer: "19:20 – 22:30",
    note: "Thanh khoản MGC dày nhất ngày (~1 tick spread); 80% kèo đẹp của trader VN nằm ở đây.",
  },
  {
    session: "Cửa sổ cấm tin mạnh TradersYard",
    etTime: "-10p đến +5p tin đỏ",
    vnWinter: "Thường 20:30 / 02:00",
    vnSummer: "Thường 19:30 / 01:00",
    note: "Trên Funded TY, hệ thống KHÔNG khớp cả SL lẫn TP trong 15 phút này — bắt buộc đứng ngoài.",
  },
  {
    session: "Hạn chót đóng toàn bộ lệnh (Flatten)",
    etTime: "16:55 ET",
    vnWinter: "04:55 sáng hôm sau",
    vnSummer: "03:55 sáng hôm sau",
    note: "Phải phẳng tài khoản trước 17:00 ET (giờ nghỉ 60p CME & chốt EoD snapshot).",
  },
];

type SimAccountId = "ty_std" | "ty_prm" | "gft_goat";

interface SimAccountSpec {
  id: SimAccountId;
  label: string;
  feeLabel: string;
  maxDd: number;
  targetStep1: number;
  guardOrDaily: string;
  maxMgcCap: number;
  step1DailySafeCap: number | null;
  allowsSubMicro: boolean;
}

const SIM_ACCOUNTS: Record<SimAccountId, SimAccountSpec> = {
  ty_std: {
    id: "ty_std",
    label: "TY $25K Standard ($49 · $750 EoD)",
    feeLabel: "$49 (1-Step)",
    maxDd: 750,
    targetStep1: 1250,
    guardOrDaily: "0% Daily DD · Đệm EoD $750",
    maxMgcCap: 10,
    step1DailySafeCap: 499,
    allowsSubMicro: false,
  },
  ty_prm: {
    id: "ty_prm",
    label: "TY $25K Premium ($109 · $1.000 EoD)",
    feeLabel: "$109 (1-Step)",
    maxDd: 1000,
    targetStep1: 1500,
    guardOrDaily: "0% Daily DD · Đệm EoD $1.000",
    maxMgcCap: 20,
    step1DailySafeCap: 764,
    allowsSubMicro: false,
  },
  gft_goat: {
    id: "gft_goat",
    label: "GFT 2-Step GOAT ($79–$158 · $2.500 Static)",
    feeLabel: "~$79 sale / $158 gốc",
    maxDd: 2500,
    targetStep1: 2000,
    guardOrDaily: "Daily $1.000 · Goat Guard -$500 (Funded)",
    maxMgcCap: 25,
    step1DailySafeCap: null,
    allowsSubMicro: true,
  },
};

const MGC_CHECKLIST_ITEMS = [
  "Tắt toàn bộ VPN/VPS trên máy tính và điện thoại trước khi mở TradersYard WebTrader hoặc app (luật cấp 2 khóa tài khoản vĩnh viễn).",
  "Kiểm tra đúng mã hợp đồng MGC tháng đang có thanh khoản cao nhất (G, J, M, Q, V, Z), tránh tuần sát First Notice Day.",
  "Đọc cấu trúc và vẽ vùng thanh khoản trực tiếp trên biểu đồ COMEX:MGC1! — không sao chép giá Spot XAUUSD vì lệch Basis $15–$40+.",
  "Đánh dấu toàn bộ tin đỏ USD trên lịch kinh tế; đứng ngoài trước 10 phút và sau 5 phút (trên Funded TY, SL/TP không được khớp trong khung này).",
  "Chỉ vào lệnh MGC khi Stoploss cấu trúc <= $7,5 giá (1 MGC <= $75 + $1 RT). Nếu ATR buộc đặt SL $10–$14, chuyển sang 1 MNQ hoặc 1 MES.",
  "Đặt cứng OCO Bracket (SL + TP) ngay lúc khớp lệnh, giữ lệnh tối thiểu trên 10 giây, và dừng giao dịch ngay khi chạm +$420 hoặc -$150 trong ngày (Step 1).",
  "Cài báo thức lúc 04:45 sáng VN (mùa đông) / 03:45 sáng VN (mùa hè) để đóng sạch toàn bộ lệnh mở trước mốc bảo trì 17:00 ET.",
];

const SOURCES = [
  {
    source: "CME Group · Micro Gold (MGC) & Gold (GC) Specs",
    date: "Q4/2026",
    note: "Quy mô 10 oz vs. 100 oz, Tick $0,10/oz ($1 vs. $10), lịch 6 tháng đáo hạn (G/J/M/Q/V/Z) và giờ nghỉ Globex 17:00–18:00 ET.",
  },
  {
    source: "TradersYard Official Rules (tradersyard.com/rules)",
    date: "11–12/2026",
    note: "Gói $25K Standard ($49, 5%/3% EoD, $930 cap) & Premium ($109, 6%/4% EoD), commission $1,00 RT Micro, cấm tin -10/+5p, 50% Carry-Forward & Move to Live.",
  },
  {
    source: "Goat Funded Trader Help Center (2-Step GOAT)",
    date: "11–12/2026",
    note: "Target 8%/6%, 10% Static DD, 4% Daily DD, Goat Guard 2% (-$500), giảm 50% đòn bẩy Funded, luật giữ lệnh 120s và tin ±5p trần 1%.",
  },
  {
    source: "FundedTrading On-Chain Payout Tracker",
    date: "11/2026",
    note: "Đối chiếu thanh toán 30 ngày: GFT $1,16M (Score 94) vs. TradersYard $65.209 (Score 74, dòng Futures chạy từ 01/2026, lưu ý Trustpilot tạm đình chỉ).",
  },
];

export function FuturesCfdXauusdGuideArticle() {
  const [simAccount, setSimAccount] = useState<SimAccountId>("ty_std");
  const [slDollars, setSlDollars] = useState<number>(6);
  const [riskPctDd, setRiskPctDd] = useState<number>(10);

  const acc = SIM_ACCOUNTS[simAccount];
  const riskBudgetUsd = Math.round((acc.maxDd * riskPctDd) / 100);
  const riskPerOneMgc = slDollars * 10; // 1 MGC = $10 per $1 gold move
  const rawMgc = riskBudgetUsd / riskPerOneMgc;
  const recommendedMgc = Math.min(acc.maxMgcCap, Math.floor(rawMgc));
  const equivalentLot = acc.allowsSubMicro
    ? Number((riskBudgetUsd / (slDollars * 100)).toFixed(2))
    : Number((recommendedMgc * 0.1).toFixed(2));
  const actualRiskUsd = acc.allowsSubMicro
    ? Math.round(equivalentLot * slDollars * 100)
    : Math.round(recommendedMgc * riskPerOneMgc + recommendedMgc * 1);
  const tradesToBlow = actualRiskUsd > 0 ? Math.floor(acc.maxDd / actualRiskUsd) : 0;
  const oneMgcExceedsBudget = !acc.allowsSubMicro && riskPerOneMgc > riskBudgetUsd;
  const targetWinsAt2R =
    actualRiskUsd > 0 ? Math.ceil(acc.targetStep1 / (actualRiskUsd * 2)) : 0;

  return (
    <BlogArticleShell
      sections={SECTIONS}
      themeColor="amber"
      topicLabel="Hướng dẫn Thực chiến · CME Futures"
      readTime="26 phút đọc"
    >
      <ArticleEpigraph
        kicker="Cẩm nang Chuyển dịch CFD XAUUSD sang CME Futures · Cập nhật 12/2026"
        quote="Cái bẫy đắt nhất khi cầm $49 mua tài khoản TradersYard $25K không phải là chuyển từ MetaTrader sang WebTrader — mà là mang tư duy rủi ro của đệm $2.500 Static sang một tài khoản chỉ có đúng $750 EoD Trailing và đơn vị nhỏ nhất cố định ở 0,10 lot (1 MGC)."
        author="Charterm Research Desk"
        date="3 Tháng 12, 2026"
        sourceUrl="https://www.cmegroup.com/markets/metals/precious/e-micro-gold.contractSpecs.html"
        sourceLabel="CME COMEX MGC Specs"
      />

      {/* ============================================================ */}
      {/* SECTION 1: BÀI TOÁN CHI PHÍ $49 VS GFT 2-STEP GOAT          */}
      {/* ============================================================ */}
      <ArticleSection
        id="vi-sao-re-khong-dong-nghia-de"
        title="Giải mã bài toán $49: GFT 2-Step GOAT ($25K) vs. TradersYard 1-Step ($25K)"
        subtitle="Tại sao phí thi $49 của TradersYard $25K Standard trông rẻ hơn một nửa so với GFT 2-Step GOAT, nhưng vốn rủi ro thực tế lại nhỏ hơn 3,3 lần?"
        icon={ScaleIcon}
      >
        <ArticleParagraph lead>
          Nếu bạn đang quen giao dịch <strong>XAUUSD</strong> trên tài khoản{" "}
          <strong>GFT 2-Step GOAT ($25.000)</strong> và thấy mức giá <strong>$49</strong> cho gói{" "}
          <strong>TradersYard Futures $25K 1-Step Standard</strong> (không phí tháng, không phí kích hoạt, không giới hạn lỗ ngày), phản xạ đầu tiên là muốn chuyển sang ngay. Nhưng trước khi bấm thanh toán, bạn cần tách bạch hai khái niệm hoàn toàn khác nhau: <strong>vốn danh nghĩa trên màn hình ($25.000)</strong> và <strong>số tiền tối đa quỹ cho phép bạn thua (Max Drawdown)</strong>.
        </ArticleParagraph>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 my-4">
          {KPI_TRANSITION_CARDS.map((kpi) => (
            <ArticleCard key={kpi.value} className="p-3.5 space-y-1.5">
              <div className="font-mono text-base sm:text-lg font-bold text-primary tabular-nums">
                {kpi.value}
              </div>
              <p className="text-xs text-muted-foreground leading-relaxed">{kpi.label}</p>
            </ArticleCard>
          ))}
        </div>

        <ArticleParagraph>
          Trên giấy tờ, cả hai đều ghi nhãn <strong>$25.000</strong>. Nhưng ngoài đời thực,{" "}
          <strong>GFT 2-Step GOAT</strong> cấp cho bạn <strong>$2.500 đệm lỗ Static (10%)</strong>, còn{" "}
          <strong>TradersYard $25K Standard</strong> chỉ cấp <strong>$750 đệm lỗ EoD Trailing (3%)</strong> — tức sức chịu lỗ thực tế chỉ tương đương một tài khoản CFD <strong>$7.500</strong>. Nếu quy đổi về <em>chi phí trên mỗi $1.000 tiền được phép lỗ</em>: giá sale 50% của GFT GOAT (~$79 với mã <code>FIRSTGFT</code>) chỉ tốn <strong>$31,6 / $1.000 rủi ro</strong> (giá gốc $158 tốn $63,2), trong khi TradersYard $25K Standard ($49) tốn <strong>$65,3 / $1.000 rủi ro</strong>. Nói cách khác, TradersYard rẻ về <strong>ngân sách vé vào cửa ($49)</strong> và thắng ở <strong>tốc độ 1 vòng (+$1.250)</strong>, chứ không hề rẻ hơn trên mỗi đô la rủi ro.
        </ArticleParagraph>

        <FuturesRiskUnitComparisonChart />

        <ArticleCard className="p-0 overflow-hidden my-4">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Thông số sống còn ($25K)</Table.Head>
                <Table.Head>GFT 2-Step GOAT (CFD)</Table.Head>
                <Table.Head>TradersYard Standard (CME)</Table.Head>
                <Table.Head>TradersYard Premium (CME)</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {PACKAGE_25K_COMPARE_ROWS.map((row) => (
                <Table.Row key={row.metric}>
                  <Table.Cell className="font-semibold text-foreground whitespace-nowrap">
                    {row.metric}
                  </Table.Cell>
                  <Table.Cell className="text-xs sm:text-sm text-muted-foreground">
                    {row.gftGoat}
                  </Table.Cell>
                  <Table.Cell className="text-xs sm:text-sm text-foreground">
                    {row.tyStandard}
                  </Table.Cell>
                  <Table.Cell className="text-xs sm:text-sm text-muted-foreground">
                    {row.tyPremium}
                  </Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        </ArticleCard>

        <ArticleCallout
          variant="info"
          title="Đọc thêm hai bài nghiên cứu nền tảng trước khi xuống tiền"
          icon={CompassIcon}
        >
          <p className="text-sm leading-relaxed">
            Bài viết này tập trung vào <strong>kỹ thuật giao dịch Futures cho người quen CFD XAUUSD</strong>. Nếu bạn muốn xem đầy đủ kiểm toán pháp lý TradersYard GmbH, payout on-chain và đối chiếu dòng tiền 3 chu kỳ với GFT, hãy mở song song hai chuyên khảo đã kiểm chứng:
          </p>
          <div className="flex flex-wrap gap-2.5 pt-2">
            <Link
              to="/blog/$slug"
              params={{ slug: "tradersyard-futures-prop-firm-luat-so-lieu-va-so-sanh-cfd" }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background/70 px-3 py-1.5 text-xs font-medium text-foreground hover:border-primary transition-colors"
            >
              <span>Giải mã TradersYard Futures 2026</span>
              <ArrowRightIcon className="size-3.5 text-primary" />
            </Link>
            <Link
              to="/blog/$slug"
              params={{ slug: "so-sanh-gft-goat-funded-trader-va-tradersyard-tai-khoan-25k" }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background/70 px-3 py-1.5 text-xs font-medium text-foreground hover:border-primary transition-colors"
            >
              <span>So sánh GFT vs. TradersYard $25K</span>
              <ArrowRightIcon className="size-3.5 text-primary" />
            </Link>
          </div>
        </ArticleCallout>
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 2: GIẢI PHẪU HỢP ĐỒNG VÀNG CME (MGC & GC)           */}
      {/* ============================================================ */}
      <ArticleSection
        id="giai-phau-hop-dong-vang-cme"
        title="Giải phẫu hợp đồng Vàng CME: Quy đổi XAUUSD (CFD) sang MGC & GC không bị sốc"
        subtitle="Trong Futures không có khái niệm 0,01 hay 0,05 lot: bạn chỉ được chọn bội số nguyên của hợp đồng Micro (MGC) hoặc Standard (GC)."
        icon={LayersIcon}
      >
        <ArticleParagraph>
          Trên MT5 hoặc cTrader ở GFT, bạn quen gõ <code>0,05</code>, <code>0,12</code> hay{" "}
          <code>0,25 lot XAUUSD</code> để khớp chính xác 1% rủi ro cho mọi khoảng Stoploss. Khi bước sang sở giao dịch hàng hóa <strong>COMEX (thuộc CME Group)</strong>, khái niệm <em>Lot</em> biến mất hoàn toàn và được thay bằng hai mã hợp đồng chuẩn hóa: <strong>GC (Standard Gold)</strong> và <strong>MGC (Micro Gold)</strong>.
        </ArticleParagraph>

        <ArticleImage
          src="/images/blog/huong-dan-giao-dich-futures-tu-cfd-xauusd-sang-tradersyard-25k/xauusd-sang-mgc-gc-anatomy.jpg"
          alt="Sơ đồ giải phẫu quy đổi từ Lot XAUUSD CFD sang hợp đồng GC và MGC trên sàn CME COMEX"
          caption="1 GC tương đương đúng 1,00 lot XAUUSD (100 troy oz = $100 mỗi $1 biến động); 1 MGC tương đương đúng 0,10 lot XAUUSD (10 troy oz = $10 mỗi $1 biến động). Trên tài khoản $25K ($750 EoD), tuyệt đối tránh GC."
        />

        <ArticleCard className="p-0 overflow-hidden my-4">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Thuộc tính kỹ thuật</Table.Head>
                <Table.Head>XAUUSD (CFD · GFT)</Table.Head>
                <Table.Head>MGC (Micro Gold · CME)</Table.Head>
                <Table.Head>GC (Standard Gold · CME)</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {GOLD_CONTRACT_SPECS.map((row) => (
                <Table.Row key={row.spec}>
                  <Table.Cell className="font-semibold text-foreground whitespace-nowrap">
                    {row.spec}
                  </Table.Cell>
                  <Table.Cell className="text-xs sm:text-sm text-muted-foreground">
                    {row.cfd}
                  </Table.Cell>
                  <Table.Cell className="text-xs sm:text-sm font-medium text-foreground">
                    {row.mgc}
                  </Table.Cell>
                  <Table.Cell className="text-xs sm:text-sm text-muted-foreground">
                    {row.gc}
                  </Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        </ArticleCard>

        <ArticleCallout
          variant="warning"
          title="Bẫy chia nhỏ khối lượng (Atomic Granularity Trap) trên tài khoản $25K"
          icon={AlertTriangleIcon}
        >
          <p className="text-sm leading-relaxed">
            Đây là cú sốc thực tế nhất với trader Vàng CFD: bên GFT, nếu một kèo H1 có Stoploss <strong>$12 giá</strong>, bạn chỉ cần hạ xuống <strong>0,04 lot</strong> để giữ rủi ro ở mức <strong>$48</strong>. Sang CME Futures, đơn vị nhỏ nhất là <strong>1 MGC (= 0,10 lot)</strong>. Nếu bạn vẫn giữ thói quen đặt SL $12 giá cho 1 MGC, rủi ro đã là <strong>$120 + $1 phí = $121</strong> — nuốt trọn <strong>16,1%</strong> toàn bộ hạn mức $750 EoD chỉ trong một lệnh! Với TradersYard $25K Standard, bạn buộc phải thu hẹp khung vào lệnh xuống M1/M5 để SL cấu trúc nằm trong vùng <strong>$4,0 – $7,5 giá</strong>, hoặc chuyển sang <code>MNQ</code>/<code>MES</code> khi biên độ Vàng quá rộng.
          </p>
        </ArticleCallout>

        <ArticleSubheading
          badge="2.1"
          title="Bảng dự phòng các hợp đồng Micro khác khi Vàng chạy quá gắt"
        />

        <ArticleCard className="p-0 overflow-hidden">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Mã hợp đồng</Table.Head>
                <Table.Head>Sở</Table.Head>
                <Table.Head>Giá trị Tick &amp; Điểm</Table.Head>
                <Table.Head>SL thực chiến ($25K)</Table.Head>
                <Table.Head>Ghi chú chuyển đổi</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {ALTERNATIVE_MICRO_ROWS.map((row) => (
                <Table.Row key={row.symbol}>
                  <Table.Cell className="font-mono text-xs font-semibold text-foreground whitespace-nowrap">
                    {row.symbol}
                  </Table.Cell>
                  <Table.Cell className="font-mono text-xs text-muted-foreground">
                    {row.exchange}
                  </Table.Cell>
                  <Table.Cell className="text-xs sm:text-sm text-foreground">
                    {row.valuePerMove}
                  </Table.Cell>
                  <Table.Cell className="font-mono text-xs text-primary whitespace-nowrap">
                    {row.typicalSl}
                  </Table.Cell>
                  <Table.Cell className="text-xs text-muted-foreground">{row.note}</Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        </ArticleCard>
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 3: BỘ QUY ĐỔI LOT SANG CONTRACT TƯƠNG TÁC            */}
      {/* ============================================================ */}
      <ArticleSection
        id="bo-quy-doi-lot-sang-contract"
        title="Bộ quy đổi Lot XAUUSD sang MGC tương tác dưới trần rủi ro $750 EoD"
        subtitle="Kéo thanh trượt Stoploss Vàng và mức rủi ro theo % Max DD để kiểm tra ngay số hợp đồng MGC an toàn và tuổi thọ chuỗi thua."
        icon={CalculatorIcon}
      >
        <ArticleParagraph>
          Thay vì tính nhẩm theo phần trăm của con số $25.000 (1% = $250 — mức cực kỳ nguy hiểm trên TradersYard Standard vì 3 lệnh thua sẽ cháy tài khoản), hãy tính rủi ro dựa trên <strong>tỷ lệ của Max Drawdown thực</strong>. Công thức vàng cho tài khoản Futures mới là <strong>5% đến 10% Max DD mỗi lệnh</strong> (tức <strong>$37,5 – $75</strong> trên gói Standard).
        </ArticleParagraph>

        <ArticleCard variant="amber" className="space-y-5 my-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-subtle pb-3.5">
            <div>
              <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-muted-foreground">
                Bộ tính Position Sizing cho Vàng (MGC vs. XAUUSD)
              </div>
              <h4 className="font-serif text-lg font-semibold text-foreground mt-1">
                {acc.label}
              </h4>
            </div>
            <Badge variant="warning" size="sm" className="font-mono">
              {acc.guardOrDaily}
            </Badge>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
              1. Chọn gói tài khoản $25.000
            </div>
            <div className="flex flex-wrap gap-2">
              {(Object.keys(SIM_ACCOUNTS) as SimAccountId[]).map((id) => (
                <Button
                  key={id}
                  size="xs"
                  variant={simAccount === id ? "default" : "outline"}
                  onClick={() => setSimAccount(id)}
                >
                  {SIM_ACCOUNTS[id].label}
                </Button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
            <div className="space-y-2">
              <Slider
                variant="fill"
                color="warning"
                label="2. Khoảng Stoploss Vàng ($/oz)"
                min={2}
                max={18}
                step={0.5}
                value={slDollars}
                onValueChange={(val) =>
                  setSlDollars(typeof val === "number" ? val : (val[0] ?? 6))
                }
                format={(v) => `$${v.toFixed(1)} (${Math.round(v * 10)} ticks)`}
              />
            </div>

            <div className="space-y-2">
              <Slider
                variant="fill"
                color="primary"
                label="3. Rủi ro / lệnh (% của Max DD)"
                min={5}
                max={20}
                step={1}
                value={riskPctDd}
                onValueChange={(val) =>
                  setRiskPctDd(typeof val === "number" ? val : (val[0] ?? 10))
                }
                format={(v) => `${v}% (= $${Math.round((acc.maxDd * v) / 100)})`}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 pt-1">
            <div className="rounded-lg border border-border bg-background/60 p-2.5 sm:p-3">
              <div className="text-[11px] font-mono text-muted-foreground">Ngân sách lệnh</div>
              <div className="font-mono text-base sm:text-lg font-bold text-foreground mt-1 tabular-nums">
                ${riskBudgetUsd}
              </div>
            </div>

            <div className="rounded-lg border border-border bg-background/60 p-2.5 sm:p-3">
              <div className="text-[11px] font-mono text-muted-foreground">
                {acc.allowsSubMicro ? "Lot XAUUSD tối ưu" : "Số MGC vào lệnh"}
              </div>
              <div className="font-mono text-base sm:text-lg font-bold text-primary mt-1 tabular-nums">
                {acc.allowsSubMicro ? `${equivalentLot.toFixed(2)} lot` : `${recommendedMgc} MGC`}
              </div>
            </div>

            <div className="rounded-lg border border-border bg-background/60 p-2.5 sm:p-3">
              <div className="text-[11px] font-mono text-muted-foreground">Quy đổi CFD tương đương</div>
              <div className="font-mono text-base sm:text-lg font-bold text-foreground mt-1 tabular-nums">
                {equivalentLot.toFixed(2)} lot
              </div>
            </div>

            <div className="rounded-lg border border-border bg-background/60 p-2.5 sm:p-3">
              <div className="text-[11px] font-mono text-muted-foreground">Rủi ro thực (kèm phí)</div>
              <div className="font-mono text-base sm:text-lg font-bold text-bear mt-1 tabular-nums">
                {actualRiskUsd > 0 ? `-$${actualRiskUsd}` : "Vượt trần"}
              </div>
            </div>

            <div className="rounded-lg border border-border bg-background/60 p-2.5 sm:p-3">
              <div className="text-[11px] font-mono text-muted-foreground">Đạn chịu thua liên tiếp</div>
              <div className="font-mono text-base sm:text-lg font-bold text-warn mt-1 tabular-nums">
                {tradesToBlow > 0 ? `${tradesToBlow} lệnh` : "0 lệnh"}
              </div>
            </div>

            <div className="rounded-lg border border-border bg-background/60 p-2.5 sm:p-3">
              <div className="text-[11px] font-mono text-muted-foreground">Thắng R:R 1:2 để Pass</div>
              <div className="font-mono text-base sm:text-lg font-bold text-bull mt-1 tabular-nums">
                {targetWinsAt2R > 0 ? `${targetWinsAt2R} kèo` : "—"}
              </div>
            </div>
          </div>

          {oneMgcExceedsBudget ? (
            <ArticleCallout
              variant="danger"
              title="Cảnh báo Granularity: Ngay cả 1 MGC cũng vượt ngân sách rủi ro của bạn"
              icon={ShieldAlertIcon}
            >
              Với Stoploss <strong>${slDollars.toFixed(1)}</strong>, chỉ cần vào{" "}
              <strong>1 MGC</strong> bạn đã chịu rủi ro <strong>${Math.round(riskPerOneMgc)}</strong>{" "}
              (lớn hơn ngân sách <strong>${riskBudgetUsd}</strong> mà bạn đặt ra). Hãy chờ giá hồi về vùng khớp lệnh M1/M5 để ép SL xuống tối đa{" "}
              <strong>${(riskBudgetUsd / 10).toFixed(1)}</strong>, hoặc chuyển sang 1 MNQ / 1 MES.
            </ArticleCallout>
          ) : (
            <div className="rounded-xl border border-border bg-muted/25 p-3.5 text-xs sm:text-sm text-muted-foreground flex flex-wrap items-center justify-between gap-2">
              <span>
                Phí vào cửa: <strong className="text-foreground">{acc.feeLabel}</strong> · Target Step 1:{" "}
                <strong className="text-foreground">+${acc.targetStep1.toLocaleString("en-US")}</strong>
              </span>
              <span>
                {acc.step1DailySafeCap !== null ? (
                  <>
                    Trần lãi 1 ngày an toàn dưới Consistency:{" "}
                    <strong className="text-primary">&lt;= ${acc.step1DailySafeCap}/ngày</strong>
                  </>
                ) : (
                  <>
                    Lưu ý Funded GFT:{" "}
                    <strong className="text-warn">Goat Guard cắt ngay nếu tổng âm thả nổi chạm -$500</strong>
                  </>
                )}
              </span>
            </div>
          )}
        </ArticleCard>
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 4: BASIS, ROLLOVER & SỔ LỆNH TẬP TRUNG CME          */}
      {/* ============================================================ */}
      <ArticleSection
        id="basis-rollover-va-so-lenh-cme"
        title="4 khác biệt kỹ thuật khiến trader Vàng CFD hay mất tiền khi sang CME Futures"
        subtitle="Không còn chênh spread theo broker hay tick volume giả lập — nhưng bạn phải hiểu độ vênh Basis, lịch đáo hạn tháng (G/J/M/Q/V/Z) và chiều sâu sổ lệnh."
        icon={GitBranchIcon}
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 my-4">
          <ArticleCard className="p-4 space-y-2">
            <div className="font-serif font-semibold text-foreground">
              1. Độ vênh giá Basis (Spot XAUUSD vs. Futures MGC/GC)
            </div>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              Giá Vàng Futures (<code>GC</code>/<code>MGC</code>) thường cao hơn giá Vàng giao ngay (<code>XAUUSD</code>) từ <strong>$15 đến $40+</strong> do chi phí vốn và lưu kho (<em>Cost of Carry</em>) cho tới ngày đáo hạn hợp đồng. Lỗi kinh điển của người mới là mở chart <code>OANDA:XAUUSD</code> để phân tích rồi qua WebTrader đặt Limit đúng con số đó trên <code>MGC</code> — kết quả là lệnh khớp sai cấu trúc hoàn toàn. Hãy phân tích trực tiếp trên mã <code>COMEX:MGC1!</code> hoặc hợp đồng tháng đang active.
            </p>
          </ArticleCard>

          <ArticleCard className="p-4 space-y-2">
            <div className="font-serif font-semibold text-foreground">
              2. Lịch đáo hạn &amp; Tuần Rollover (Không phải hợp đồng vĩnh viễn)
            </div>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              XAUUSD CFD là hợp đồng giao ngay trượt qua đêm vô thời hạn. Ngược lại, <code>MGC</code> và <code>GC</code> có ngày hết hạn giao nhận vật chất, giao dịch chính ở 6 tháng chẵn: <strong>G, J, M, Q, V, Z</strong>. Khoảng 1–2 tuần trước <em>First Notice Day</em>, thanh khoản dịch chuyển sang kỳ hạn kế tiếp (ví dụ cuối tháng 11 sang đầu tháng 12 chuyển từ mã tháng 12 <code>Z</code> sang tháng 2 năm sau <code>G</code>). Giao dịch nhầm tháng cũ đã cạn thanh khoản sẽ bị giãn spread nặng.
            </p>
          </ArticleCard>

          <ArticleCard className="p-4 space-y-2">
            <div className="font-serif font-semibold text-foreground">
              3. Sổ lệnh tập trung (CLOB / DOM) &amp; Volume giao dịch thật
            </div>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              Toàn thế giới giao dịch trên cùng một sổ lệnh tập trung (<em>Central Limit Order Book</em>) tại COMEX Globex. Không có chuyện broker A quét râu sâu hơn broker B, và <strong>Volume</strong> bạn nhìn thấy trên biểu đồ là số hợp đồng thật khớp qua sàn (không phải tick volume). Nhờ vậy, các công cụ như <em>Volume Profile</em>, <em>Anchored VWAP</em> và đọc khối lượng hấp thụ (Absorption) hoạt động chuẩn xác hơn hẳn trên CFD.
            </p>
          </ArticleCard>

          <ArticleCard className="p-4 space-y-2">
            <div className="font-serif font-semibold text-foreground">
              4. Ma sát chi phí cố định ($1,00 RT Micro) &amp; $0 Swap
            </div>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              Thay vì chịu spread CFD giãn mạnh lúc giao phiên hay mở cửa New York, TradersYard tính phí cố định <strong>$0,50/chiều ($1,00 khứ hồi)</strong> cho mỗi 1 MGC (và $3,00 khứ hồi cho 1 GC), hoàn toàn không thu phí Swap. Với người đánh tần suất 25–100 lệnh/tháng, chênh lệch chi phí ma sát trở thành lợi thế cộng dồn rất lớn.
            </p>
          </ArticleCard>
        </div>

        <ArticleSubheading
          badge="4.1"
          title="Bảng mã 6 tháng giao dịch chính của Vàng COMEX (GC / MGC)"
        />

        <ArticleCard className="p-0 overflow-hidden mb-4">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Ký tự mã</Table.Head>
                <Table.Head>Tháng đáo hạn</Table.Head>
                <Table.Head>Thời điểm dịch chuyển thanh khoản (Rollover)</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {ROLLOVER_MONTH_ROWS.map((row) => (
                <Table.Row key={row.code}>
                  <Table.Cell className="font-mono font-bold text-primary">{row.code}</Table.Cell>
                  <Table.Cell className="font-semibold text-foreground">{row.month}</Table.Cell>
                  <Table.Cell className="text-xs sm:text-sm text-muted-foreground">{row.window}</Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        </ArticleCard>

        <FuturesGoldCostComparisonChart />
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 5: ĐỒNG HỒ PHIÊN CME THEO GIỜ VIỆT NAM               */}
      {/* ============================================================ */}
      <ArticleSection
        id="dong-ho-phien-cme-gio-viet-nam"
        title="Đồng hồ phiên COMEX Globex theo giờ Việt Nam & Cửa sổ cấm tin -10/+5 phút"
        subtitle="Chuyển sang Futures đồng nghĩa bạn phải thuộc lòng hai khung giờ sinh tử theo giờ Việt Nam: giờ nghỉ bảo trì 60 phút của CME và cửa sổ tin đỏ của TradersYard."
        icon={ClockIcon}
      >
        <ArticleParagraph>
          Hợp đồng Vàng COMEX trên hệ thống điện tử Globex giao dịch 23 giờ mỗi ngày từ Chủ nhật 18:00 ET tới Thứ Sáu 17:00 ET, nghỉ bảo trì đúng 60 phút mỗi ngày từ <strong>17:00 đến 18:00 ET</strong>. Tại TradersYard, mốc <strong>17:00 EST/EDT</strong> cũng là thời điểm chụp ảnh số dư cuối ngày để tính <strong>EoD Trailing Drawdown</strong> và buộc mọi vị thế phải đóng phẳng trước giờ nghỉ.
        </ArticleParagraph>

        <ArticleImage
          src="/images/blog/huong-dan-giao-dich-futures-tu-cfd-xauusd-sang-tradersyard-25k/dong-ho-phien-cme-gio-viet-nam.jpg"
          alt="Đồng hồ phiên giao dịch COMEX Gold Futures ánh xạ sang giờ Việt Nam UTC+7"
          caption="Bản đồ 24 giờ phiên Vàng Futures theo giờ Việt Nam (mùa đông): khung thanh khoản tối ưu COMEX NY Open rơi vào 20:20 – 23:30 tối, và hạn chót đóng sạch mọi lệnh là 04:55 sáng hôm sau (03:55 sáng vào mùa hè Mỹ)."
        />

        <ArticleCard className="p-0 overflow-hidden my-4">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Phiên / Mốc sự kiện</Table.Head>
                <Table.Head>Giờ Mỹ (ET)</Table.Head>
                <Table.Head>Giờ VN (Mùa đông)</Table.Head>
                <Table.Head>Giờ VN (Mùa hè)</Table.Head>
                <Table.Head>Hành động thực chiến</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {SESSION_CLOCK_VN_ROWS.map((row) => (
                <Table.Row key={row.session}>
                  <Table.Cell className="font-semibold text-foreground">{row.session}</Table.Cell>
                  <Table.Cell className="font-mono text-xs whitespace-nowrap">{row.etTime}</Table.Cell>
                  <Table.Cell className="font-mono text-xs font-semibold text-primary whitespace-nowrap">
                    {row.vnWinter}
                  </Table.Cell>
                  <Table.Cell className="font-mono text-xs text-muted-foreground whitespace-nowrap">
                    {row.vnSummer}
                  </Table.Cell>
                  <Table.Cell className="text-xs text-muted-foreground">{row.note}</Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        </ArticleCard>
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 6: VẬN HÀNH LỆNH & EOD / CONSISTENCY / PAYOUT        */}
      {/* ============================================================ */}
      <ArticleSection
        id="van-hanh-lenh-va-eod-consistency"
        title="Vận hành lệnh thực chiến: Chế ngự EoD Trailing, Consistency < 40% & Bẫy co đệm sau Payout"
        subtitle="Không có Daily Drawdown giúp bạn không bị sút giữa phiên vì một nhịp giật râu, nhưng lại tạo ra cái bẫy tâm lý nếu không tự đặt giới hạn lỗ ngày."
        icon={ShieldCheckIcon}
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 my-3">
          <ArticleCard variant="emerald" className="p-4 space-y-2">
            <div className="font-serif font-semibold text-foreground">
              1. Không Daily DD không có nghĩa là đánh thả phanh
            </div>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              Bên GFT, bạn bị chặn bởi Daily DD 4% ($1.000) và Goat Guard (-$500 floating trên Funded). Sang TradersYard, hệ thống <strong>không giới hạn lỗ trong ngày</strong> — tức nếu mất kiểm soát tâm lý (tilt), bạn hoàn toàn có thể đốt sạch toàn bộ $750 EoD chỉ trong một buổi tối. Hãy tự cài trần kỷ luật cá nhân: <strong>dừng ngày ngay ở -$150</strong> (tương đương 2–3 lệnh thua 1 MGC).
            </p>
          </ArticleCard>

          <ArticleCard variant="amber" className="p-4 space-y-2">
            <div className="font-serif font-semibold text-foreground">
              2. Luật Consistency &lt; 40% ở Step 1 ($25K Standard)
            </div>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              Để qua vòng 1 (+$1.250) trên gói Standard, ngày lãi lớn nhất không được vượt <strong>40% tổng lãi đóng</strong> — tức tối đa <strong>$499/ngày</strong> nếu muốn pass đúng ở mốc $26.250. Nếu lỡ ăn một ngày +$750, hệ thống không đánh cháy bạn nhưng tổng lãi yêu cầu sẽ bị đẩy lên <code>$750 / 0,40 = $1.875</code> ($26.875). Vì vậy, hãy khóa mục tiêu mỗi phiên xanh trong vùng <strong>+$350 đến +$450</strong>.
            </p>
          </ArticleCard>
        </div>

        <Futures25kPassTrajectoryChart />

        <ArticleCallout
          variant="warning"
          title="Cạm bẫy co đệm rủi ro ngay sau lần rút tiền đầu tiên (50% Carry-Forward)"
          icon={AlertTriangleIcon}
        >
          <p className="text-sm leading-relaxed">
            Khi tài khoản $25K Standard Funded vượt mức $25.750 cuối phiên, sàn EoD khóa cứng vĩnh viễn tại <strong>$25.000</strong>. Giả sử sau 10 ngày bạn đánh lên <strong>$26.000</strong> (+$1.000 lãi) và gửi lệnh rút tối đa 50% theo cơ chế Carry-Forward = <strong>$500</strong> (nhận net $300 × 100% + $200 × 90% = <strong>$480</strong>). Khi đó, số dư tài khoản lùi về <strong>$25.500</strong> trong khi sàn cắt lỗ vẫn khóa cứng tại <strong>$25.000</strong>. Nghĩa là đệm chịu lỗ thực tế của bạn bị co từ $750 xuống chỉ còn <strong>$500</strong>! Ngay sau mỗi lần rút tiền, hãy giữ khối lượng ở mức tối thiểu <strong>1 MGC</strong> (SL &lt;= $5,0 = $50) cho tới khi tích lũy lại đệm lên trên $25.750.
          </p>
        </ArticleCallout>

        <ArticleParagraph>
          <strong>Đặt lệnh Bracket (OCO) &amp; Thời gian giữ lệnh tối thiểu:</strong> Trên TradersYard WebTrader, luôn bật sẵn mẫu <em>OCO Bracket</em> (tự động gắn cứng Stoploss và Take Profit ngay khi khớp lệnh Market/Limit) để tránh trường hợp rớt mạng hoặc mất điện không kịp cắt lỗ trước tin đỏ. Đồng thời lưu ý sự khác biệt về thời gian giữ lệnh: <strong>GFT Funded xóa sạch lãi mọi lệnh đóng dưới 120 giây</strong>, còn TradersYard cho phép đóng thoải mái sau <strong>10 giây</strong> (chỉ các lệnh dưới 10 giây mới bị áp trần tối đa 30% tổng lợi nhuận).
        </ArticleParagraph>
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 7: CHU TRÌNH 6 BƯỚC VÀO LỆNH MGC THỰC CHIẾN          */}
      {/* ============================================================ */}
      <ArticleSection
        id="quy-trinh-vao-lenh-mgc-thuc-chien"
        title="Chu trình 6 bước vào 1 lệnh MGC chuẩn từ TradingView sang WebTrader"
        subtitle="Ánh xạ trực tiếp một kèo Price Action XAUUSD quen thuộc (quét thanh khoản + phá cấu trúc M5) thành một lệnh 1 MGC đúng chuẩn kỹ thuật CME."
        icon={WorkflowIcon}
      >
        <ArticleImage
          src="/images/blog/huong-dan-giao-dich-futures-tu-cfd-xauusd-sang-tradersyard-25k/quy-trinh-lenh-mgc-webtrader.jpg"
          alt="Chu trình 6 bước vào lệnh Micro Gold MGC trên TradersYard WebTrader"
          caption="Quy trình 6 bước kiểm tra trước và trong lúc khớp lệnh MGC: từ tắt VPN, lọc tin đỏ -10/+5p, đối chiếu Basis trên COMEX:MGC1!, định cỡ 1 MGC với SL <= $7,5 cho tới đóng phẳng trước 04:55 sáng VN."
        />

        <ArticleCard variant="blue" className="p-4 sm:p-5 space-y-3 my-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-serif text-base sm:text-lg font-semibold text-foreground">
              Ví dụ thực chiến 1 lệnh buổi tối (21:05 giờ VN · Phiên COMEX NY Open)
            </span>
            <Badge variant="info" size="sm" className="font-mono">
              1 MGC · R:R = 1:2,5 · +$149 NET
            </Badge>
          </div>
          <ol className="list-decimal pl-5 space-y-2 text-xs sm:text-sm text-muted-foreground leading-relaxed">
            <li>
              <strong>Kiểm tra điều kiện môi trường (20:50 VN):</strong> Đã tắt VPN trên máy, lịch kinh tế không có tin đỏ Mỹ từ 20:55 đến 21:25, hợp đồng đang mở là <code>MGC</code> tháng active, số dư đang ở $25.360 (sàn EoD ở $24.610, còn $750 đệm).
            </li>
            <li>
              <strong>Đọc bối cảnh trên COMEX:MGC1! (không nhìn Spot):</strong> Giá Vàng Futures quét râu qua đáy phiên London tại <code>2662.0</code> rồi đóng nến M5 đảo chiều tạo CHoCH tăng qua <code>2665.5</code>, để lại vùng FVG sạch.
            </li>
            <li>
              <strong>Đo Stoploss &amp; Chốt khối lượng:</strong> Đặt Buy Limit hồi về 50% FVG tại <code>2664.2</code>, SL dưới đáy quét tại <code>2658.2</code> → Khoảng SL đúng <strong>$6,0 giá (60 ticks)</strong>. Trên 1 MGC, rủi ro là <strong>$60 + $1,00 phí RT = $61</strong> (= 8,1% đệm $750 EoD). Đạt chuẩn an toàn!
            </li>
            <li>
              <strong>Gắn cứng OCO Bracket:</strong> Đặt TP tại đỉnh thanh khoản phiên Á <code>2679.2</code> (+$15,0 giá = +$150 gộp = <strong>+$149 net</strong> sau trừ $1 RT). Tỷ lệ R:R thực đạt <strong>1:2,44</strong>.
            </li>
            <li>
              <strong>Quản trị sau khớp:</strong> Khi giá chạy đạt +1,5R (<code>2673.2</code>), dời SL về <code>2664.4</code> (+2 ticks bù phí). Nếu chạm TP lúc 22:18 VN, lệnh giữ 73 phút (vượt xa ngưỡng 10 giây) và số dư lên <strong>$25.509</strong> — dừng máy giữ phong độ.
            </li>
          </ol>
        </ArticleCard>
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 8: LỘ TRÌNH CHUYỂN ĐỔI 30 NGÀY KHÔNG SỐC LUẬT        */}
      {/* ============================================================ */}
      <ArticleSection
        id="lo-trinh-chuyen-doi-30-ngay"
        title="Lộ trình 30 ngày chuyển từ GFT 2-Step GOAT sang TradersYard $25K không sốc luật"
        subtitle="Đừng đốt 3–4 tài khoản $49 chỉ để làm quen tick size; hãy dùng lộ trình 3 chặng kết hợp tự kiểm chứng khả năng thanh toán của quỹ."
        icon={CompassIcon}
      >
        <ArticleParagraph>
          Một dữ kiện minh bạch bạn cần ghi nhớ khi cân nhắc chuyển ngân sách lớn từ GFT sang TradersYard: theo theo dõi ví on-chain của <em>FundedTrading</em> (11/2026), GFT chi trả khoảng <strong>$1,16M/30 ngày</strong> (1.825 lệnh, Payout Score 94), trong khi dòng Futures mới của TradersYard (chạy từ 01/2026) có quy mô nhỏ hơn (<strong>$65.209/30 ngày</strong> on-chain, 39 lệnh, Score 74) và hồ sơ Trustpilot đang bị tạm đình chỉ rà soát. Vì vậy, <strong>$49</strong> nên được dùng làm bài kiểm tra thực tế có kiểm soát theo đúng 3 chặng dưới đây:
        </ArticleParagraph>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 my-4">
          <ArticleCard variant="blue" className="p-4 space-y-2">
            <Badge variant="info" size="sm" className="font-mono">
              CHẶNG 1 · NGÀY 1–7
            </Badge>
            <div className="font-serif font-semibold text-foreground">
              Paper &amp; Bar Replay trên COMEX:MGC1!
            </div>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              Chưa mua thi vội. Dùng tài khoản Demo hoặc chế độ Bar Replay luyện vào đúng khung 20:20–23:30 VN với quy tắc cứng: chỉ khớp khi SL &lt;= $7,5 và mô phỏng khóa ngày ở +$420 / -$150 trong 1 tuần.
            </p>
          </ArticleCard>

          <ArticleCard variant="emerald" className="p-4 space-y-2">
            <Badge variant="success" size="sm" className="font-mono">
              CHẶNG 2 · NGÀY 8–20
            </Badge>
            <div className="font-serif font-semibold text-foreground">
              Test 1 gói $25K Standard ($49) · 1 MGC
            </div>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              Mua duy nhất 1 tài khoản $49 (không mua Premium lúc đầu để né bẫy Consistency vĩnh viễn khi Funded). Đánh đúng 1 MGC, hoàn thành mục tiêu +$1.250 trong 4–6 phiên xanh đều để vượt Step 1.
            </p>
          </ArticleCard>

          <ArticleCard variant="amber" className="p-4 space-y-2">
            <Badge variant="warning" size="sm" className="font-mono">
              CHẶNG 3 · NGÀY 21–30+
            </Badge>
            <div className="font-serif font-semibold text-foreground">
              KYC Veriff &amp; Tự kiểm chứng Payout lần 1
            </div>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              Đánh đủ tối thiểu 5 ngày lãi &gt;= $75 và chạm mốc +1% ($25.250+) sau chu kỳ 10 ngày, sau đó rút thử lần đầu qua Crypto (USDC/USDT) hoặc Riseworks để tự đo tốc độ thanh toán trước khi tăng size lên $50K–$100K.
            </p>
          </ArticleCard>
        </div>

        <ArticleSubheading
          badge="8.1"
          title="Ai nên chuyển hẳn, ai nên ở lại GFT, và ai nên chạy mô hình lai?"
        />

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <ArticlePillarCard
            pillarNumber={1}
            title="Chuyển sang TradersYard $25K"
            badgeColor="emerald"
          >
            Hợp nếu bạn đánh Intraday Vàng buổi tối VN (20:20–23:30), giữ lệnh từ 1 phút đến vài giờ (với GFT hay dính bẫy &lt;120s), muốn thi gọn 1 vòng với ngân sách $49 và ưa thích sự minh bạch của sổ lệnh CME không giãn spread.
          </ArticlePillarCard>

          <ArticlePillarCard
            pillarNumber={2}
            title="Giữ nguyên GFT 2-Step GOAT"
            badgeColor="amber"
          >
            Hợp nếu bạn quen đánh Swing giữ lệnh XAUUSD qua đêm/cuối tuần, cần Stoploss rộng $12–$20 với khối lượng chia lẻ 0,03–0,05 lot, hoặc ưu tiên đệm chịu lỗ rộng $2.500 Static cùng lịch sử chi trả $1,16M/tháng.
          </ArticlePillarCard>

          <ArticlePillarCard
            pillarNumber={3}
            title="Chạy song song Hybrid (Tối ưu nhất)"
            badgeColor="blue"
          >
            Dùng GFT $25K cho các setup H4/D1 giữ qua tuần (chấp nhận 2 vòng và luật &gt;120s), đồng thời dùng 1 gói TradersYard $25K ($49) chuyên đánh kèo M5 NY Open với 1 MGC để xoay vòng payout nhanh mỗi 10 ngày.
          </ArticlePillarCard>
        </div>
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 9: CHECKLIST 7 ĐIỂM & NGUỒN KIỂM CHỨNG               */}
      {/* ============================================================ */}
      <ArticleSection
        id="checklist-va-nguon"
        title="Checklist 7 điểm trước phiên MGC & Nguồn kiểm chứng (Q4/2026)"
        subtitle="In hoặc ghim 7 gạch đầu dòng này ngay cạnh màn hình trước khi mở WebTrader mỗi tối để không bao giờ mất tài khoản vì lỗi kỹ thuật."
        icon={BookOpenIcon}
      >
        <ArticleCard className="p-4 sm:p-5 space-y-3">
          <div className="flex items-center gap-2 font-serif font-semibold text-foreground">
            <CheckCircle2Icon className="size-4 text-primary shrink-0" />
            <span>Checklist 7 bước bắt buộc trước và trong phiên giao dịch MGC</span>
          </div>
          <ol className="list-decimal pl-5 space-y-2 text-xs sm:text-sm text-muted-foreground leading-relaxed">
            {MGC_CHECKLIST_ITEMS.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ol>
        </ArticleCard>

        <ArticleQuote
          quote="Chuyển từ CFD XAUUSD sang CME Futures không đòi hỏi bạn phải đổi phương pháp Price Action — nó chỉ đòi hỏi bạn đổi thước đo từ Lot sang MGC, đổi giờ đóng lệnh về 04:55 sáng VN và tôn trọng giới hạn $750 EoD như mạng sống của tài khoản."
          context="Charterm Research Desk · Cẩm nang Thực chiến Futures cho Trader Vàng CFD"
        />

        <ArticleSubheading
          badge="9.1"
          title="Nguồn tư liệu & Thông số đối chiếu (Q4/2026)"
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
                  <Table.Cell className="font-semibold text-foreground whitespace-nowrap">
                    {item.source}
                  </Table.Cell>
                  <Table.Cell className="font-mono text-xs whitespace-nowrap">
                    {item.date}
                  </Table.Cell>
                  <Table.Cell className="text-xs sm:text-sm text-muted-foreground">
                    {item.note}
                  </Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        </ArticleCard>
      </ArticleSection>
    </BlogArticleShell>
  );
}
