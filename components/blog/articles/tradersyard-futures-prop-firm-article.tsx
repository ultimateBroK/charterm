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
import { TradersyardEodDrawdownChart } from "../diagrams/charts/tradersyard-eod-drawdown-chart";
import { TradersyardPayoutCycleChart } from "../diagrams/charts/tradersyard-payout-cycle-chart";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { Table } from "@/components/panelui/table";

const SECTIONS: BlogSectionItem[] = [
  {
    id: "tong-quan-tradersyard",
    label: "Pháp nhân Vienna và chuyển trục Futures",
    icon: Building2Icon,
    cat: "Tổng quan định chế",
  },
  {
    id: "so-lieu-va-minh-bach",
    label: "Số liệu payout và Due Diligence",
    icon: BarChart3Icon,
    cat: "Số liệu & Minh bạch",
  },
  {
    id: "goi-standard-va-premium",
    label: "Gói Standard, Premium và mô phỏng",
    icon: CalculatorIcon,
    cat: "Cấu trúc tài khoản",
  },
  {
    id: "co-che-eod-drawdown",
    label: "EoD Trailing 17:00 EST và hậu rút tiền",
    icon: ShieldCheckIcon,
    cat: "Quản trị rủi ro",
  },
  {
    id: "luat-consistency-va-rut-thuong",
    label: "Consistency và rút 50% Carry-Forward",
    icon: CoinsIcon,
    cat: "Thanh toán & Consistency",
  },
  {
    id: "lo-trinh-live-va-luat-cam",
    label: "Move to Live, Cooldown và luật cấm",
    icon: ShieldAlertIcon,
    cat: "Quy tắc tuân thủ",
  },
  {
    id: "futures-khac-gi-cfd",
    label: "Futures khác gì quỹ CFD?",
    icon: GitBranchIcon,
    cat: "Futures vs. CFD",
  },
  {
    id: "so-sanh-doi-thu-va-viet-nam",
    label: "So sánh đối thủ và trader Việt Nam",
    icon: GlobeIcon,
    cat: "Đối chiếu & Địa phương",
  },
  {
    id: "checklist-va-nguon",
    label: "Nguyên tắc, checklist và nguồn",
    icon: BookOpenIcon,
    cat: "Thực chiến & Nguồn",
  },
];

const KEY_FACTS: readonly ArticleKeyFactItem[] = [
  {
    value: "$117.120/năm",
    label: "Giấy phép dữ liệu CME 4 sàn + €610/tháng/sàn",
    tone: "accent",
  },
  {
    value: "$49 – $699",
    label: "Phí thi 1 lần ($25K–$150K), $0/tháng",
  },
  {
    value: "0% Daily DD",
    label: "EoD Trailing 3%–4%, khóa tại vốn gốc",
  },
  {
    value: "100% -> 90%",
    label: "$300 đầu giữ 100%, trên $300 giữ 90%",
  },
  {
    value: "$65.209 (30N)",
    label: "Ví on-chain qua 39 lệnh rút, 8,5/10",
    tone: "warning",
  },
];

const DUE_DILIGENCE_ROWS = [
  {
    metric: "Pháp nhân & Đăng ký",
    value: "TradersYard GmbH (FN 543439a)",
    note: "Vienna, Áo, VAT ATU77254506, CEO Manuel Sonnleithner",
  },
  {
    metric: "Quy mô công bố (FX + Futures)",
    value: "$410.000+, 25.000+ trader",
    note: "$76 triệu khối lượng thử thách; ~15 nhân sự in-house",
  },
  {
    metric: "On-chain Payout (30 ngày)",
    value: "$65.209 / 39 lệnh",
    note: "Score 74 (Strong), 16/30 ngày, max $4.000, gap 5 ngày",
  },
  {
    metric: "On-chain Payout (90 ngày)",
    value: "$99.830 / 63 lệnh",
    note: "Chỉ theo dõi ví on-chain, chưa tính khoản chi fiat qua Rise",
  },
  {
    metric: "FundedTrading / Feefo",
    value: "8,5/10, 4,4/5 (45 lượt)",
    note: "Bộ lọc luật được công khai thẳng trên trang chủ",
  },
  {
    metric: "Trustpilot & Tuổi đời Futures",
    value: "Tạm đình chỉ (69 review)",
    note: "Đã gỡ điểm vì vi phạm và review ảo; mảng Futures mới chạy từ 01/2026",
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
    tagline: "Phí thấp, Không Consistency khi Funded",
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
    tagline: "Gấp đôi Contract, Đệm 4% EoD, Không Min Days",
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
    level: "Cấp 1, Trừ lãi",
    rule: "Scalping < 10 giây",
    detail: "Tối đa 30% tổng lãi đóng; nếu phần bị trừ kéo equity xuống dưới sàn DD thì đóng tài khoản.",
  },
  {
    level: "Cấp 1, Trừ lãi",
    rule: "Tin mạnh -10 / +5 phút",
    detail: "Cấm mở, đóng hay đặt lệnh chờ quanh tin; áp dụng vĩnh viễn trên Funded và không khớp SL/TP.",
  },
  {
    level: "Cấp 1, Hạn chế",
    rule: "Qua đêm & Inactivity 30N",
    detail: "Cấm giữ lệnh qua đêm hoặc cuối tuần; vào tối thiểu 1 lệnh mỗi 30 ngày.",
  },
  {
    level: "Cấp 2, Cấm vĩnh viễn",
    rule: "VPN hoặc VPS",
    detail: "Mọi kết nối đi qua VPN/VPS đều bị khóa vĩnh viễn; bắt buộc dùng IP dân cư khớp KYC.",
  },
  {
    level: "Cấp 2, Cấm vĩnh viễn",
    rule: "Copy, Hedge chéo & EA",
    detail: "Cấm copy nhóm, hedge chéo, latency arb, ăn gap, churning và EA bạn không sở hữu mã nguồn.",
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
    criteria: "Sở & Giá",
    futures: "Sàn tập trung CME/CBOT/NYMEX/COMEX, chung 1 Order Book.",
    cfd: "OTC phân mảnh; spread/trượt phụ thuộc broker & LP.",
  },
  {
    criteria: "Đơn vị & Phí",
    futures: "Mini/Micro; $3,00 RT Mini, $1,00 RT Micro, $0 Swap.",
    cfd: "Lot (1:30–1:100); spread + commission + Swap.",
  },
  {
    criteria: "Drawdown",
    futures: "Trailing (EoD hoặc Intraday) 3%–4%.",
    cfd: "Static 8%–10% + Daily Loss 4%–5%.",
  },
  {
    criteria: "Vốn rủi ro ($100K)",
    futures: "$3.000–$4.000 (bằng $30K–$40K bên CFD).",
    cfd: "$10.000 (rộng gấp 2,5–3,3 lần).",
  },
  {
    criteria: "Thi & Giữ lệnh",
    futures: "1-Step, đóng trước 17:00 EST (Day Trading).",
    cfd: "2-Step (8%+5%), thường cho giữ Swing qua đêm.",
  },
  {
    criteria: "Live & Pháp lý Mỹ",
    futures: "Có Move to Live; thuận khung CME/CFTC.",
    cfd: "Đa số B-Book/Sim; bị MetaQuotes siết tại Mỹ.",
  },
];

const COMPETITOR_ROWS = [
  {
    firm: "TradersYard",
    feeModel: "1 lần $49–$699, $0/tháng",
    ddType: "EoD 3%–4%, khóa 0%",
    dailyLimit: "Không",
    overnight: "Cấm",
    platform: "WebTrader / iOS / Android",
    bestFor: "Day trader 1-Step, thích Micros",
  },
  {
    firm: "Topstep",
    feeModel: "Phí tháng + kích hoạt",
    ddType: "EoD Trailing",
    dailyLimit: "Có",
    overnight: "Cấm",
    platform: "TopstepX / Tradovate",
    bestFor: "Uy tín lâu năm (từ 2012)",
  },
  {
    firm: "Apex",
    feeModel: "Phí tháng + phí PA",
    ddType: "Intraday Trailing",
    dailyLimit: "Không",
    overnight: "Cấm",
    platform: "Rithmic / Tradovate",
    bestFor: "Copy nhiều TK (tới 20 TK)",
  },
  {
    firm: "FTMO (CFD)",
    feeModel: "€155–€1.080, hoàn phí rút 1",
    ddType: "Static 10%",
    dailyLimit: "5%/ngày",
    overnight: "Cho phép",
    platform: "MT4 / MT5 / cTrader",
    bestFor: "Swing trader cần đệm rộng",
  },
];

const SOURCES = [
  {
    source: "TradersYard Rules & Symbols",
    date: "2026",
    note: "tradersyard.com/rules (Standard, Premium, Payout, Live) và 66 mã tại tradersyard.com/symbols.",
  },
  {
    source: "Legal & HelpCenter",
    date: "08–11/2026",
    note: "Imprint (FN 543439a, ATU77254506), Veriff/Riseworks 48h, Country Restrictions (02/11/2026).",
  },
  {
    source: "FinanceFeeds / GlobeNewswire",
    date: "21–22/09/2026",
    note: "Ngừng FX/CFD sau 30/09/2026, vốn từ Andromeda Capital Partners và lộ trình B2B.",
  },
  {
    source: "Finance Magnates",
    date: "2026",
    note: "Biểu phí CME từ 01/01/2026 ($117.120/năm + €610/tháng/sàn), phỏng vấn Mattus & Sonnleithner.",
  },
  {
    source: "FundedTrading & PropFirmsRadar",
    date: "09–10/2026",
    note: "Review 8,5/10, ví on-chain $65.209/30N, cảnh báo Trustpilot suspended.",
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
      readTime="12 phút đọc"
    >
      <ArticleEpigraph
        kicker="HỒ SƠ NGHIÊN CỨU, Q4/2026"
        quote="Mua tài khoản Futures $100.000 nhưng số tiền bạn thực sự được phép thua chỉ từ $3.000 đến $4.000. Sơ ý trước luật Consistency cộng dồn hay mức sàn khóa cứng sau payout là đủ kẹt tiền rút."
        author="Charterm Research Desk, TradersYard & CME Futures"
        themeColor="emerald"
      />

      <ArticleKeyFacts items={KEY_FACTS} className="my-6" />

      <ArticleSection
        id="tong-quan-tradersyard"
        title="Pháp nhân Vienna và cú chuyển trục 100% Futures"
        subtitle="Rời mảng FX/CFD sau 30/09/2026 để tập trung hẳn vào hợp đồng tương lai CME."
        icon={Building2Icon}
      >
        <ArticleParagraph>
          <strong>TradersYard GmbH</strong> đăng ký tại Áo (<code>FN 543439a</code>, VAT <code>ATU77254506</code>, 1010 Vienna, Kärntnerring 5-7/7). CEO Manuel Sonnleithner từng dựng AgenaTrader, còn đội ngũ khoảng 15 người của quỹ tự viết WebTrader, app iOS và Android thay vì đi thuê white-label.
        </ArticleParagraph>

        <ArticleSubheading
          badge="1.1"
          title="Hậu thuẫn Andromeda và lộ trình bỏ FX/CFD"
        />

        <ArticleParagraph>
          Đứng sau quỹ là Andromeda Capital Partners Suisse AG tại Thụy Sĩ (CEO Ingmar Mattus, đồng sáng lập Tickmill). Quỹ này cũng đang nắm cổ phần tại MetroTrade (Mỹ) và Change Securities.
        </ArticleParagraph>

        <ArticleList>
          <li>2023–2025: gọi vốn hạt giống, mở beta cho 20.000+ trader, huy động €1,5 triệu hè 2025.</li>
          <li>01/2026: tách riêng gói thi Futures khỏi bộ luật FX/CFD.</li>
          <li>21–22/09/2026: nhận vòng vốn mới từ Andromeda và công bố đổi hướng.</li>
          <li>Sau 30/09/2026: dừng mảng FX/CFD, chuyển hẳn sang Futures CME và B2B.</li>
        </ArticleList>

        <ArticleSubheading
          badge="1.2"
          title="Giấy phép dữ liệu CME: lợi thế giá nhưng chưa lên sàn thật"
        />

        <ArticleParagraph>
          Theo Finance Magnates (biểu phí từ 01/01/2026), bản giấy phép mô phỏng bắt buộc mua đủ 4 sở (<code>CME</code>, <code>CBOT</code>, <code>NYMEX</code>, <code>COMEX</code>). Mức phí là <strong>$29.280 mỗi sở một năm</strong> (tổng <strong>$117.120/năm</strong>), cộng €610/tháng/sàn và dự kiến tăng 3,5% năm 2027.
        </ArticleParagraph>

        <ArticleCallout
          variant="info"
          title="Dữ liệu chuẩn sàn, khớp lệnh vẫn nội bộ"
          icon={Building2Icon}
        >
          CME đã ngừng cấp mới giấy phép này cho các quỹ sim thuần. TradersYard giữ được nhờ broker thuộc nhóm Andromeda khi đưa trader lên Live, nhưng ở giai đoạn thi và Funded mô phỏng thì lệnh vẫn khớp nội bộ.
        </ArticleCallout>
      </ArticleSection>

      <ArticleSection
        id="so-lieu-va-minh-bach"
        title="Số liệu payout và đánh giá Due Diligence hai chiều"
        subtitle="Đối chiếu dòng tiền on-chain với đánh giá Feefo, FundedTrading và cảnh báo Trustpilot."
        icon={BarChart3Icon}
      >
        <ArticleParagraph>
          Đặt dữ liệu ví on-chain cạnh phản hồi cộng đồng để nhìn rõ cả bằng chứng chi trả lẫn rủi ro vận hành.
        </ArticleParagraph>

        <ArticleCard className="p-0 overflow-hidden">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Chỉ tiêu</Table.Head>
                <Table.Head>Số liệu</Table.Head>
                <Table.Head>Ghi chú đối chiếu</Table.Head>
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
          title="Ba điểm mờ cần kiểm tra trước khi tăng size"
          icon={AlertTriangleIcon}
        >
          <ArticleList spacing="tight">
            <li>Trustpilot đang tạm đình chỉ xếp hạng (PropFirmsRadar 09/2026): trên mẫu 69 đánh giá (khoảng 81% 5 sao, 13% 1 sao), nền tảng đã gỡ điểm vì vi phạm và xóa review ảo.</li>
            <li>Có tranh chấp đơn lẻ (quỹ phản hồi qua Discord Payout Proof); mảng Futures mới chạy từ 01/2026 nên dữ liệu dài hạn còn mỏng.</li>
            <li>Một số trang phụ cập nhật chậm: SEO trang chủ còn ghi &ldquo;Up to $125,000&rdquo; dù mục Rules đã mở $150.000; bài 08/2026 ghi chia 80% trên $1.000 thay vì bậc 100% ($300 đầu) và 90%.</li>
          </ArticleList>
        </ArticleCallout>
      </ArticleSection>

      <ArticleDivider />

      <ArticleSection
        id="goi-standard-va-premium"
        title="Gói Standard, Premium và mô phỏng thông số"
        subtitle="Hai gói 1-Step với $0 phí tháng và $0 phí kích hoạt."
        icon={CalculatorIcon}
      >
        <ArticleParagraph>
          Gói Standard phí thấp hơn (target 5%, EoD 3%) và bỏ luật Consistency khi lên Funded. Gói Premium cho phép vào gấp đôi hợp đồng (target 6%, EoD 4%, không yêu cầu ngày tối thiểu), nhưng giữ Consistency cộng dồn vĩnh viễn.
        </ArticleParagraph>

        {/* Interactive Simulator */}
        <ArticleCard variant="emerald" className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-subtle pb-4">
            <div>
              <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-muted-foreground">
                Mô phỏng thông số, tradersyard.com/rules (2026)
              </div>
              <h4 className="font-serif text-lg font-semibold text-foreground mt-1">
                {plan.name}: Tài khoản {formatUsd(selectedSize)}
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
              <span className="font-mono text-muted-foreground">Consistency (Eval / Funded): </span>
              <span className="font-semibold text-foreground">{plan.step1Consistency}</span>
              <span className="text-muted-foreground">, {plan.fundedConsistency}</span>
            </div>
            <div className="md:text-right">
              <span className="font-mono text-muted-foreground">Chi phí / $1K rủi ro: </span>
              <span className="font-semibold text-primary">${costPer1kRisk}</span>
              <span className="text-muted-foreground">, Target/DD: {targetToDd}x, Góp Live tối đa: {formatUsd(liveCapContribution)}</span>
            </div>
          </div>
        </ArticleCard>

        <ArticleSubheading
          badge="3.1"
          title="Bảng thông số 8 cấu hình Standard và Premium"
        />

        <ArticleCard className="p-0 overflow-hidden">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Quy mô</Table.Head>
                <Table.Head>Standard (Phí, Target/DD, Contracts, Trần rút)</Table.Head>
                <Table.Head>Premium (Phí, Target/DD, Contracts, Trần rút)</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {ALL_PLANS_ROWS.map((row) => (
                <Table.Row key={row.tier}>
                  <Table.Cell className="font-mono font-bold text-foreground whitespace-nowrap">{row.tier}</Table.Cell>
                  <Table.Cell className="text-xs sm:text-sm">
                    <span className="font-mono font-semibold text-primary">{row.stdFee}</span>
                    <span className="text-muted-foreground">, {row.stdTargetDd}, {row.stdContracts}, </span>
                    <span className="font-mono text-foreground">{row.stdCap}</span>
                  </Table.Cell>
                  <Table.Cell className="text-xs sm:text-sm">
                    <span className="font-mono font-semibold text-amber-600 dark:text-amber-400">{row.prmFee}</span>
                    <span className="text-muted-foreground">, {row.prmTargetDd}, {row.prmContracts}, </span>
                    <span className="font-mono text-foreground">{row.prmCap}</span>
                  </Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        </ArticleCard>

        <ArticleParagraph>
          Phí khớp lệnh là $1,50 một chiều ($3,00 khứ hồi) cho Mini và $0,50 một chiều ($1,00 khứ hồi) cho Micro, không thu Swap. Quỹ không giới hạn thời gian thi, chỉ yêu cầu tối thiểu 1 lệnh mỗi 30 ngày. Không có nút Reset (trượt nhận coupon giảm 10%), nhưng được hoàn tiền 100% trong 14 ngày nếu chưa vào lệnh nào.
        </ArticleParagraph>
      </ArticleSection>

      <ArticleSection
        id="co-che-eod-drawdown"
        title="EoD Trailing 17:00 EST và bẫy hậu rút tiền"
        subtitle="Sàn cắt lỗ chỉ cập nhật cuối phiên và khóa cứng tại vốn gốc."
        icon={ShieldCheckIcon}
      >
        <ArticleParagraph>
          Khác với Intraday Trailing bám sát đỉnh lãi giữa phiên, <strong>EoD Trailing</strong> chỉ cập nhật một lần lúc 17:00 EST và khóa cứng ngay khi chạm vốn gốc (0%).
        </ArticleParagraph>

        <TradersyardEodDrawdownChart />

        <ArticleImage
          src="/images/blog/tradersyard-futures-prop-firm-luat-so-lieu-va-so-sanh-cfd/eod-trailing-drawdown.png"
          alt="Biểu đồ mô phỏng cơ chế EoD Trailing Drawdown và khóa sàn tại 0% của TradersYard"
          caption="TK $100K Standard (3% DD): đỉnh Ngày 1 ($102.200) kéo sàn Intraday lên $99.200 và cháy ở $99.150 Ngày 2. Sàn EoD ($98.000) vẫn sống và khóa cứng tại $100.000 từ Ngày 3."
        />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 my-4">
          <ArticleCard variant="emerald" className="p-4 space-y-2">
            <div className="font-serif font-semibold text-foreground">
              Ví dụ khóa sàn 0% ($100K Standard)
            </div>
            <ArticleList spacing="tight" className="text-xs sm:text-sm text-muted-foreground">
              <li>Khởi tạo $100.000: sàn $97.000 (-3%).</li>
              <li>Ngày 1 đóng 17:00 EST $101.000: sàn $98.000.</li>
              <li>Ngày 2 đóng $100.200: giữ nguyên $98.000.</li>
              <li>Ngày 3 đóng $103.000: khóa cứng $100.000 vĩnh viễn.</li>
            </ArticleList>
          </ArticleCard>

          <ArticleCard variant="amber" className="p-4 space-y-2">
            <div className="font-serif font-semibold text-foreground">
              Lưu ý đệm bị co sau lần rút đầu
            </div>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              Giả sử đỉnh đóng phiên của bạn là $102.500 (sàn ở $99.500) và bạn rút $1.250 để số dư về $101.250. Sang chu kỳ sau, sàn tự động <strong>khóa cứng tại $100.000</strong>.
            </p>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              Đệm lỗ lúc này chỉ còn đúng $1.250. Ngay sau payout, bạn nên hạ về Micro để tránh cháy vì hai lệnh thua liên tiếp.
            </p>
          </ArticleCard>
        </div>
      </ArticleSection>

      <ArticleSection
        id="luat-consistency-va-rut-thuong"
        title="Luật Consistency và rút 50% Carry-Forward"
        subtitle="Standard dễ thở khi Funded, còn Premium cộng dồn suốt vòng đời."
        icon={CoinsIcon}
      >
        <ArticleParagraph>
          Quỹ tính tỷ trọng trên lệnh đã đóng theo công thức <code>(Best Day ÷ Total Closed Profit) × 100</code>. Vượt ngưỡng chỉ tạm khóa nút pass Eval hoặc nút rút tiền chứ không làm cháy tài khoản.
        </ArticleParagraph>

        <ArticleCallout
          variant="warning"
          title="Rủi ro cộng dồn trên Premium Funded"
          icon={AlertTriangleIcon}
        >
          Standard chỉ áp <code>&lt; 40%</code> ở vòng Eval; lên Funded được bỏ luật này nhưng cần 5 ngày có lãi đóng ≥0,3% vốn gốc mỗi ngày. Ngược lại, Premium Funded tính <code>&lt; 40%</code> <strong>cộng dồn vĩnh viễn</strong>: phần tiền đã rút bị trừ khỏi mẫu số trong khi Best Day giữ nguyên. Ví dụ lãi $4.000 với Best Day $1.400 (35%), rút $2.000 thì mẫu số chỉ còn $2.000.
        </ArticleCallout>

        <TradersyardPayoutCycleChart />

        <ArticleImage
          src="/images/blog/tradersyard-futures-prop-firm-luat-so-lieu-va-so-sanh-cfd/plans-and-payout-carry-forward.png"
          alt="Cấu trúc gói Standard Premium và cơ chế rút 50% Carry-Forward qua 4 chu kỳ"
          caption="Trái: so sánh EoD DD và trần rút sau split giữa Standard và Premium. Phải: mô phỏng rút 50% tổng tích lũy qua 4 chu kỳ trên $100K Standard."
        />

        <ArticleSubheading
          badge="5.1"
          title="Quy tắc của một chu kỳ rút thưởng"
        />

        <ArticleParagraph>
          Cơ chế 50% Carry-Forward buộc bạn kiếm lãi đều tay thay vì thắng đậm một kỳ rồi rút cạn đệm lỗ.
        </ArticleParagraph>

        <ArticleList>
          <li>Mỗi chu kỳ dài 10 ngày (lần rút đầu mở sau 10 ngày).</li>
          <li>Lãi mới tối thiểu 1% vốn gốc mỗi chu kỳ ($1.000 trên $100K) và rút tối thiểu 1%.</li>
          <li>Carry-Forward 50%: bạn rút tối đa 50% tổng lãi trên vốn gốc (gồm phần giữ lại kỳ trước), 50% còn lại cộng dồn cho kỳ sau.</li>
          <li>Chia bậc: bạn giữ 100% ở $300 đầu và 90% phần trên $300 (tài khoản giveaway $10K rút 1 lần trần $500).</li>
          <li>Thời gian duyệt 1–2 ngày làm việc sau KYC (thực tế 4–6 giờ); trễ quá 48 giờ làm việc quỹ thưởng thêm 1% tổng quỹ thưởng (tối đa $500).</li>
        </ArticleList>
      </ArticleSection>

      <ArticleDivider />

      <ArticleSection
        id="lo-trinh-live-va-luat-cam"
        title="Move to Live ($12.750 Max) và luật cấm"
        subtitle="Không có Scaling Plan mô phỏng; đạt mốc rút sẽ xét duyệt vốn thật."
        icon={ShieldAlertIcon}
      >
        <ArticleParagraph>
          Khi đạt 10 lần rút tổng, 3 lần rút trên cùng một tài khoản Funded, hoặc $20.000 tổng thưởng trong chu kỳ (tùy mốc tới trước), quỹ sẽ đưa bạn vào diện duyệt lên vốn Live (bàn giao 7–10 ngày). Nếu chưa chuyển ngay, tài khoản sẽ vào <strong>Cooldown 30 ngày</strong> rồi mở lại.
        </ArticleParagraph>

        <ArticleParagraph>
          Bạn được gộp tối đa 5 tài khoản Funded (gồm tối đa 2 Premium và 3 Standard) thành 1 tài khoản Live. Mỗi tài khoản góp <code>min(50% lãi còn dư sau lần rút cuối, 50% Max EoD DD)</code>, tối đa cả nhóm là <strong>$12.750</strong>.
        </ArticleParagraph>

        <ArticleCard className="p-0 overflow-hidden">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Gói Funded</Table.Head>
                <Table.Head>Max EoD DD (3% / 4%)</Table.Head>
                <Table.Head>Trần góp Live (50%)</Table.Head>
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
          Tài khoản Live cho phép rút hàng ngày không trần theo tỷ lệ 90/10, với Static Loss Limit 90% (sàn dừng cố định ở 10% vốn khởi đầu). Nếu khu vực cư trú vướng pháp lý, quỹ trả đứt một lần 90% vốn Live. Nếu làm cháy tài khoản Live: lần đầu bạn được thi Sim ngay (không coupon), lần hai chờ Cooldown tối thiểu 30 ngày, lần ba quỹ cấm vĩnh viễn.
        </ArticleParagraph>

        <ArticleSubheading
          badge="6.1"
          title="Hành vi bị cấm: trừ lãi và khóa vĩnh viễn"
        />

        <ArticleParagraph>
          Lỗi giao dịch thông thường chỉ bị trừ lãi; các vi phạm về IP, copy lệnh hoặc EA ngoài sẽ khiến tài khoản bị khóa vĩnh viễn.
        </ArticleParagraph>

        <ArticleCard className="p-0 overflow-hidden">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Mức xử phạt</Table.Head>
                <Table.Head>Quy tắc</Table.Head>
                <Table.Head>Điều kiện chính</Table.Head>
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
          title="Danh mục 66 hợp đồng CME Group"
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

      <ArticleSection
        id="futures-khac-gi-cfd"
        title="Quỹ Futures khác gì quỹ CFD/Forex?"
        subtitle="Khác từ sổ lệnh tập trung CME, đơn vị contract đến sức chịu lỗ thực."
        icon={GitBranchIcon}
      >
        <ArticleParagraph>
          Chuyển từ CFD sang Futures là đổi cả sổ lệnh khớp giá lẫn khoảng đệm chịu lỗ.
        </ArticleParagraph>

        <ArticleImage
          src="/images/blog/tradersyard-futures-prop-firm-luat-so-lieu-va-so-sanh-cfd/futures-exchange-vs-otc-cfd.jpg"
          alt="Minh họa giữa sàn Futures tập trung CME và mạng lưới thanh khoản OTC của CFD"
          caption="Trái: trader Futures khớp trên một sổ lệnh tập trung tại CME Group. Phải: thị trường CFD vận hành OTC, spread và độ trượt phụ thuộc từng broker."
        />

        <ArticleCard className="p-0 overflow-hidden">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Tiêu chí</Table.Head>
                <Table.Head>Futures (CME)</Table.Head>
                <Table.Head>CFD / Forex (OTC)</Table.Head>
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
          alt="So sánh vốn rủi ro thực tế và tỷ lệ Target trên Drawdown giữa Futures và CFD"
          caption="Trên cùng mức danh nghĩa $100K: vốn rủi ro thực của Futures ($3.000–$4.000) chỉ bằng 30%–40% CFD Static 10% ($10.000)."
        />

        <ArticleSubheading
          badge="7.1"
          title="Bốn ngộ nhận thường gặp khi chuyển từ CFD"
        />

        <ArticleParagraph>
          Đa số tài khoản Futures cháy sớm do trader bê nguyên thói quen tính lot và gồng Swing từ CFD sang CME.
        </ArticleParagraph>

        <ArticleList>
          <li>$100K Futures khác xa $100K CFD: gói CFD Static 10% chịu lỗ $10.000 (giá khoảng $580, tức $58,0 mỗi $1K rủi ro); TradersYard Standard chỉ chịu $3.000 (giá $219, tức $73,0 mỗi $1K rủi ro) nhưng chỉ thi 1 vòng (Target/DD 1,67x) và không có Daily DD.</li>
          <li>Hợp đồng Mini khá nặng cho tài khoản nhỏ: ES chạy $50/điểm, NQ $20/điểm, GC $100/oz (2 NQ với SL 30 điểm đã mất $1.200). An toàn hơn là đánh Micro: MES $5/điểm, MNQ $2/điểm, MGC $10/oz (5 MNQ SL 30 điểm chỉ mất $300).</li>
          <li>Bắt buộc đóng lệnh trước 17:00 EST nên không hợp để giữ Swing qua nhiều ngày; bù lại EoD Trailing khóa cứng tại 0% giúp bạn dễ thở hơn trong phiên.</li>
          <li>Sau khi MetaQuotes siết MT4/MT5 tại Mỹ (2024), cả FTMO (mở Futures tháng 09/2026) lẫn TradersYard đều chuyển hướng sang CME.</li>
        </ArticleList>
      </ArticleSection>

      <ArticleDivider />

      <ArticleSection
        id="so-sanh-doi-thu-va-viet-nam"
        title="So sánh đối thủ và lưu ý trader Việt Nam"
        subtitle="Đặt TradersYard cạnh Topstep, Apex và FTMO để chọn đúng mô hình."
        icon={GlobeIcon}
      >
        <ArticleParagraph>
          Điểm khác rõ nhất giữa bốn quỹ này nằm ở mô hình thu phí và kiểu tính drawdown.
        </ArticleParagraph>

        <ArticleCard className="p-0 overflow-hidden">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Quỹ</Table.Head>
                <Table.Head>Phí</Table.Head>
                <Table.Head>Drawdown</Table.Head>
                <Table.Head>Daily</Table.Head>
                <Table.Head>Qua đêm</Table.Head>
                <Table.Head>Nền tảng</Table.Head>
                <Table.Head>Hợp với</Table.Head>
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
          title="Trader tại Việt Nam (11/2026)"
          icon={CheckCircle2Icon}
        >
          <ArticleList spacing="tight">
            <li>Việt Nam không bị cấm hay bị áp trần $100K (khác Malaysia, Indonesia, Pakistan). Danh sách ngày 02/11/2026 chặn hơn 45 nước, trong đó có Nga, Belarus, Myanmar, Campuchia, Lào và Philippines.</li>
            <li>Rút qua Crypto (USDT/USDC) hoặc Riseworks sau khi KYC Veriff và gửi hóa đơn cho TradersYard GmbH nhanh hơn chuyển khoản SWIFT.</li>
            <li>Đừng bật VPN/VPS khi giao dịch và hãy lưu lại hóa đơn để kê khai thuế khi cần.</li>
          </ArticleList>
        </ArticleCallout>
      </ArticleSection>

      <ArticleSection
        id="checklist-va-nguon"
        title="Nguyên tắc, checklist 5 bước và nguồn"
        subtitle="Tóm tắt cách chọn gói, tránh lỗi kỹ thuật và kiểm chứng quỹ trước khi tăng vốn."
        icon={BookOpenIcon}
      >
        <ArticleParagraph>
          Muốn giữ tài khoản qua chu kỳ rút đầu, bạn cần chọn đúng gói và tôn trọng khoảng đệm lỗ thực.
        </ArticleParagraph>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <ArticlePillarCard
            pillarNumber={1}
            title="Ưu tiên gói Standard"
            badgeColor="emerald"
          >
            Phí $49–$339, target 5%, lên Funded bỏ Consistency. Gói này hợp với day trader đánh MES, MNQ và MGC.
          </ArticlePillarCard>

          <ArticlePillarCard
            pillarNumber={2}
            title="Cẩn trọng với Premium"
            badgeColor="amber"
          >
            Mức 40% cộng dồn vĩnh viễn dễ khóa payout ngay sau một ngày lãi đậm. Chỉ chọn khi bạn thật sự cần gấp đôi số hợp đồng.
          </ArticlePillarCard>

          <ArticlePillarCard
            pillarNumber={3}
            title="Thử nhỏ trước"
            badgeColor="blue"
          >
            Chạy thử 1 tài khoản $25K ($49) hoặc $50K ($99) qua chu kỳ rút 10 ngày đầu rồi mới mở lên 5 tài khoản.
          </ArticlePillarCard>
        </div>

        <ArticleQuote
          quote="Chuyện đánh quỹ ăn thua ở số lần bạn rút được tiền thật từ khoảng đệm $3.000 mà không phạm luật. Con số $100K trên màn hình chỉ là mức danh nghĩa."
          context="Charterm Research Desk, TradersYard"
        />

        <ArticleCard className="p-4 sm:p-5 space-y-3">
          <div className="flex items-center gap-2 font-serif font-semibold text-foreground">
            <TrendingUpIcon className="h-4 w-4 text-primary shrink-0" />
            <span>Checklist 5 bước trước khi mua thử thách</span>
          </div>
          <ArticleList ordered spacing="tight" className="text-xs sm:text-sm text-muted-foreground">
            <li>Tắt VPN/VPS trên mọi thiết bị trước khi đăng ký và mở WebTrader.</li>
            <li>Đánh Micros với rủi ro ≤5%–10% Max EoD DD ($150–$300 trên $100K Standard).</li>
            <li>Đứng ngoài khung tin mạnh -10/+5 phút và đóng hết lệnh trước 16:55 EST.</li>
            <li>Giữ lệnh trên 10 giây để phần lãi scalping nằm dưới trần 30%.</li>
            <li>Hoàn tất KYC Veriff/Riseworks sớm; sau payout hãy nhớ đệm co về số dư trừ vốn gốc.</li>
          </ArticleList>
        </ArticleCard>

        <ArticleSubheading
          badge="9.1"
          title="Nguồn tư liệu đối chiếu (Q4/2026)"
        />

        <ArticleCard className="p-0 overflow-hidden">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Nguồn</Table.Head>
                <Table.Head>Thời điểm</Table.Head>
                <Table.Head>Phạm vi dữ liệu</Table.Head>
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
