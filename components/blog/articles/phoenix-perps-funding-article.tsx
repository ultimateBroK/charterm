"use client";

import { useState } from "react";
import {
  AlertTriangleIcon,
  BookOpenIcon,
  Building2Icon,
  CalculatorIcon,
  CoinsIcon,
  CpuIcon,
  GitBranchIcon,
  ShieldAlertIcon,
  ZapIcon,
} from "lucide-react";
import {
  ArticleCallout,
  ArticleCard,
  ArticleComparisonSplit,
  ArticleDivider,
  ArticleEpigraph,
  ArticleKeyFacts,
  ArticleList,
  ArticleMetricBars,
  ArticleParagraph,
  ArticlePillarCard,
  ArticleSection,
  ArticleSpecGrid,
  ArticleStepTimeline,
  ArticleSubheading,
  BlogArticleShell,
  type ArticleKeyFactItem,
  type ArticleMetricBarItem,
  type ArticleSpecItem,
  type ArticleStepItem,
  type BlogSectionItem,
} from "../blog-article-shell";
import { PhoenixPerpsFeeCompareChart } from "../diagrams/charts/phoenix-perps-fee-compare-chart";
import { PhoenixPerpsRiskGeometryChart } from "../diagrams/charts/phoenix-perps-risk-geometry-chart";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { Table } from "@/components/panelui/table";

const SECTIONS: BlogSectionItem[] = [
  {
    id: "ho-so-va-phap-ly",
    label: "Hồ sơ pháp lý & nguồn gốc Phoenix",
    icon: Building2Icon,
    cat: "Pháp nhân",
  },
  {
    id: "ba-goi-thi-va-bo-mo-phong",
    label: "Ba gói thi & bộ mô phỏng phí",
    icon: CalculatorIcon,
    cat: "Cấu trúc gói",
  },
  {
    id: "drawdown-daily-va-funding-guarantee",
    label: "Drawdown, Daily & Funding Guarantee",
    icon: ShieldAlertIcon,
    cat: "Quản trị rủi ro",
  },
  {
    id: "payout-dem-von-va-van-hanh",
    label: "Payout 90%, đệm vốn & phí rút",
    icon: CoinsIcon,
    cat: "Thanh toán",
  },
  {
    id: "thi-truong-don-bay-va-holding-fee",
    label: "144 thị trường, đòn bẩy & phí giữ",
    icon: ZapIcon,
    cat: "Thị trường",
  },
  {
    id: "he-sinh-thai-api-va-ai-mcp",
    label: "Odin, 7 SDK & máy chủ AI MCP",
    icon: CpuIcon,
    cat: "Công nghệ & AI",
  },
  {
    id: "so-sanh-5-quy-perps-2026",
    label: "So sánh 5 quỹ Perps năm 2026",
    icon: GitBranchIcon,
    cat: "Đối chiếu",
  },
  {
    id: "luu-y-thuc-chien-va-nguon",
    label: "Lưu ý thực chiến & nguồn kiểm tra",
    icon: BookOpenIcon,
    cat: "Tổng kết",
  },
];

const KEY_FACTS: readonly ArticleKeyFactItem[] = [
  {
    value: "144 mã",
    label: "Crypto, cổ phiếu, chỉ số, hàng hóa & FX (24/7 trừ FX)",
    tone: "accent",
  },
  {
    value: "90%",
    label: "Profit split mặc định trên cả Sharp, Steady & Forge",
  },
  {
    value: "6 ngày",
    label: "Thua liên tiếp trên Sharp/Steady được cấp funded miễn phí",
    tone: "warning",
  },
  {
    value: "1:10 / 1:50",
    label: "Đòn bẩy tối đa Crypto / FX (đa số mã ở mức 1:2–1:5)",
  },
  {
    value: "€20.000",
    label: "Vốn điều lệ Phoenix Perpetuals SAS (RCS Paris)",
  },
];

type PlanKey = "sharp" | "steady" | "forge";
type SizeKey = 5000 | 10000 | 25000 | 50000 | 100000;

interface PlanSpec {
  id: PlanKey;
  name: string;
  tag: string;
  targetPct: number;
  maxDdPct: number;
  dailyLossPct: number | null;
  ddType: string;
  minDays: string;
  consistency: string;
  cushionPct: number;
  payoutCapPct: number;
  payoutCapNote: string;
  profitDaysNote: string;
  lifetimeCapPct: number | null;
  listFees: Record<SizeKey, number>;
  allowsSoftDaily: boolean;
  allowsLowFees: boolean;
}

const PLANS: Record<PlanKey, PlanSpec> = {
  sharp: {
    id: "sharp",
    name: "Sharp",
    tag: "Rẻ nhất, sàn hẹp",
    targetPct: 9,
    maxDdPct: 3,
    dailyLossPct: 3,
    ddType: "Static (cố định)",
    minDays: "Không",
    consistency: "Không",
    cushionPct: 3,
    payoutCapPct: 3,
    payoutCapNote: "3 lần đầu, sau đó bỏ trần",
    profitDaysNote: "5 ngày ≥ 0,4%/ngày",
    lifetimeCapPct: null,
    listFees: { 5000: 21, 10000: 41, 25000: 107, 50000: 213, 100000: 427 },
    allowsSoftDaily: true,
    allowsLowFees: true,
  },
  steady: {
    id: "steady",
    name: "Steady",
    tag: "Gấp đôi đệm lỗ",
    targetPct: 10,
    maxDdPct: 6,
    dailyLossPct: 3,
    ddType: "Static (cố định)",
    minDays: "Không",
    consistency: "Không",
    cushionPct: 6,
    payoutCapPct: 4,
    payoutCapNote: "3 lần đầu, sau đó bỏ trần",
    profitDaysNote: "5 ngày ≥ 0,4%/ngày",
    lifetimeCapPct: null,
    listFees: { 5000: 47, 10000: 93, 25000: 236, 50000: 470, 100000: 927 },
    allowsSoftDaily: false,
    allowsLowFees: true,
  },
  forge: {
    id: "forge",
    name: "Forge (8% / 12%)",
    tag: "Tự chọn tham số",
    targetPct: 12,
    maxDdPct: 8,
    dailyLossPct: null,
    ddType: "EOD trailing (khóa ở vốn gốc)",
    minDays: "2 ngày",
    consistency: "51% eval / 30% funded",
    cushionPct: 4.8,
    payoutCapPct: 1.6,
    payoutCapNote: "Cố định tới khi hết trần",
    profitDaysNote: "≥ 4 ngày (không ngày > 30%)",
    lifetimeCapPct: 80,
    listFees: { 5000: 69, 10000: 137, 25000: 343, 50000: 686, 100000: 1371 },
    allowsSoftDaily: false,
    allowsLowFees: false,
  },
};

const SIZES: SizeKey[] = [5000, 10000, 25000, 50000, 100000];

const MARKET_ROWS = [
  { group: "Crypto", count: "70 mã", hours: "24/7", maxLev: "1:10", maxFee: "0,015%", note: "BTC holding 0,03%/ngày" },
  { group: "Cổ phiếu", count: "50 mã", hours: "24/7", maxLev: "1:5", maxFee: "0,0035%", note: "Giá lệch gốc ngoài giờ sàn" },
  { group: "Chỉ số", count: "10 mã", hours: "24/7 (US30 trừ)", maxLev: "1:12", maxFee: "0,0035%", note: "US30 đóng cuối tuần" },
  { group: "Hàng hóa", count: "8 mã", hours: "24/7", maxLev: "1:10", maxFee: "0,0035%", note: "Gồm Vàng, Bạc, Dầu, Đồng" },
  { group: "FX", count: "6 mã", hours: "24/5", maxLev: "1:50", maxFee: "0,002%", note: "Tự đóng 15 phút trước nghỉ" },
];

const PEER_COMPARISON_ROWS = [
  {
    firm: "Phoenix Perps",
    backing: "Phoenix SAS (Pháp, mới)",
    fee100k: "$427 / $927 (LAUNCH -30%: $299 / $649)",
    split: "90%",
    payout: "Rise (~2 ngày), min $50, đệm 3–6%, 5 ngày lãi",
    leverage: "BTC 1:10, FX 1:50",
    edge: "MCP AI, 7 SDK, Funding Guarantee 6 ngày",
  },
  {
    firm: "Propr",
    backing: "Onchain ($5,06M chi trả)",
    fee100k: "$450 (Turbo) / $999 (Classic)",
    split: "80% USDC",
    payout: "Trung vị 9h56m, Full Profit Sweep, min $20",
    leverage: "Chuẩn 10–25x, gói BTC 100x",
    edge: "Minh bạch số liệu API, 160+ mã Hyperliquid",
  },
  {
    firm: "Breakout",
    backing: "Liên kết hạ tầng Kraken",
    fee100k: "$330 (Turbo) / $800 (Classic)",
    split: "80% (+20% → 90%)",
    payout: "USDC 24/7, không đệm, không min days",
    leverage: "Tối đa 5x–10x (BTC/ETH 5x)",
    edge: "Hậu thuẫn lớn, rút mượt không khóa đệm",
  },
  {
    firm: "Hypernova",
    backing: "Arbitrum ($4,33M onchain)",
    fee100k: "$400 (Tight) / $1.000 (Low)",
    split: "80% (+15% → 90%)",
    payout: "USDC trung bình 6,2 giây, dự trữ $638,1K",
    leverage: "Theo từng cặp (108 mã)",
    edge: "Tất toán nhanh nhất, Nova Score giảm phí",
  },
  {
    firm: "HyroTrader",
    backing: "Crypto-native (Bybit/BloFin)",
    fee100k: "~$540–$579 (1-Step/2-Step)",
    split: "80% → 90%",
    payout: "USDT/USDC, cap 5%/lần trên một số gói",
    leverage: "Tới 100:1–150:1",
    edge: "Đánh trực tiếp sàn Bybit/BloFin/Tealstreet",
  },
  {
    firm: "Crypto Fund Trader",
    backing: "Hoạt động từ 2022",
    fee100k: "~$380–$499 (tùy nền tảng)",
    split: "80% → 90%",
    payout: "Crypto, min 7 ngày giao dịch",
    leverage: "Tới 1:100 (đa tài sản)",
    edge: "Hỗ trợ MT5, Match-Trader và Bybit",
  },
];

const LEGAL_SPECS: readonly ArticleSpecItem[] = [
  { label: "Pháp nhân", value: "Phoenix Perpetuals SAS", hint: "SASU, trụ sở 60 rue François 1er, 75008 Paris" },
  { label: "Vốn điều lệ", value: "€20.000", mono: true, hint: "Tách biệt với Phoenix Trader Funding (futures)" },
  { label: "Mã đăng ký", value: "RCS Paris 132 046 129", mono: true, hint: "EUID FR7501.132046129 · VAT FR02132046129" },
  { label: "Người điều hành", value: "Léon Grimm", hint: "Phoenix Technologies SAS (RCS 938 548 112)" },
  { label: "Giám sát tài chính", value: "Không thuộc AMF / ACPR", tone: "warning", hint: "Toàn bộ tài khoản là mô phỏng" },
  { label: "Thanh toán đầu vào", value: "Crypto (không hoàn tiền)", tone: "danger", hint: "Refund Policy mục 9" },
];

const LEVERAGE_DISTRIBUTION: readonly ArticleMetricBarItem[] = [
  { label: "Đòn bẩy 1:5", value: 54, max: 144, displayValue: "54 mã (38%)", color: "warning" },
  { label: "Đòn bẩy 1:2", value: 45, max: 144, displayValue: "45 mã (31%)", color: "muted" },
  { label: "Đòn bẩy 1:3 – 1:4", value: 26, max: 144, displayValue: "26 mã (18%)", color: "muted" },
  { label: "Đòn bẩy 1:8 – 1:12", value: 13, max: 144, displayValue: "13 mã (9%)", color: "muted" },
  { label: "Đòn bẩy 1:25 – 1:50", value: 6, max: 144, displayValue: "6 mã (4%)", note: "Chủ yếu FX", color: "muted" },
];

const PAYOUT_FLOW_STEPS: readonly ArticleStepItem[] = [
  {
    title: "Vượt vòng 1-Step",
    meta: "Không giới hạn ngày",
    description: "Chạm mục tiêu 9% (Sharp), 10% (Steady) hoặc mục tiêu tự chọn (Forge) mà không chạm sàn drawdown.",
  },
  {
    title: "Hoàn tất KYC và ký thỏa thuận",
    meta: "Tối đa $200K funded",
    description: "Xác minh qua Phoenix Identity và ký Funded Trader Agreement; không thu phí kích hoạt.",
  },
  {
    title: "Tích lũy đệm và đủ ngày lãi",
    meta: "5 ngày ≥ 0,4%/ngày",
    description: "Giữ đệm 3% (Sharp) hoặc 6% (Steady) trong tài khoản; Forge yêu cầu không ngày nào vượt 30% tổng lãi.",
  },
  {
    title: "Rút tiền qua Rise (90% split)",
    meta: "~2 ngày làm việc",
    description: "Tối thiểu $50 mỗi lần rút; nhận tiền mặt qua Rise hoặc đổi store credit hưởng thêm 5% (hết hạn 45 ngày).",
  },
];

const SOURCES = [
  { name: "Phoenix Perpetuals (chính thức)", scope: "Trang chủ, Sharp, Steady, Forge, How It Works", date: "31/12/2026" },
  { name: "Văn bản pháp lý Phoenix", scope: "Legal Notice, Terms, Refund, Risk, Rewards Rules", date: "31/12/2026" },
  { name: "Phoenix Developer Docs", scope: "MCP Server (/mcp) và 7 SDK v1.3.1 (/sdks)", date: "31/12/2026" },
  { name: "Breakout / HyroTrader / CFT", scope: "Biểu phí và luật rút công khai đối chiếu 2026", date: "31/12/2026" },
  { name: "Hồ sơ Charterm nội bộ", scope: "Bài Propr (15/12/2026) & Hypernova (04/12/2026)", date: "12/2026" },
];

function fmtUsd(value: number): string {
  return `$${value.toLocaleString("en-US", {
    minimumFractionDigits: Number.isInteger(value) ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

export function PhoenixPerpsFundingArticle() {
  const [planKey, setPlanKey] = useState<PlanKey>("sharp");
  const [size, setSize] = useState<SizeKey>(25000);
  const [useLaunch, setUseLaunch] = useState(true);
  const [lowFees, setLowFees] = useState(false);
  const [softDaily, setSoftDaily] = useState(false);

  const plan = PLANS[planKey];
  const baseFee = plan.listFees[size];
  const promoFee = useLaunch ? baseFee * 0.7 : baseFee;
  const addonRate =
    (plan.allowsLowFees && lowFees ? 0.2 : 0) +
    (plan.allowsSoftDaily && softDaily ? 0.3 : 0);
  const finalFee = promoFee * (1 + addonRate);

  const targetUsd = (size * plan.targetPct) / 100;
  const maxDdUsd = (size * plan.maxDdPct) / 100;
  const dailyUsd = plan.dailyLossPct === null ? null : (size * plan.dailyLossPct) / 100;
  const cushionUsd = (size * plan.cushionPct) / 100;
  const payoutCapUsd = (size * plan.payoutCapPct) / 100;
  const profitDayUsd = size * 0.004;
  const traderCapTakeHome = payoutCapUsd * 0.9;
  const lifetimeUsd = plan.lifetimeCapPct === null ? null : (size * plan.lifetimeCapPct) / 100;

  return (
    <BlogArticleShell
      sections={SECTIONS}
      themeColor="amber"
      topicLabel="Nghiên cứu Quỹ Perps"
      readTime="12 phút đọc"
    >
      <ArticleEpigraph
        kicker="Hồ sơ Perps Prop · 31/12/2026"
        quote="Phoenix Perpetuals dùng chung khung luật 9%/3%/3% và 10%/6%/3% với Propr và Breakout, nhưng khác hẳn ở cách khóa đệm payout, phí giữ lệnh theo giờ, Funding Guarantee 6 ngày thua và máy chủ AI MCP."
        author="Charterm Research Desk"
        date="31/12/2026"
        sourceUrl="https://phoenixperpsfunding.com/"
        sourceLabel="phoenixperpsfunding.com"
      />

      <ArticleKeyFacts items={KEY_FACTS} />

      <ArticleSection
        id="ho-so-va-phap-ly"
        title="Hồ sơ pháp lý và nguồn gốc Phoenix"
        subtitle="Pháp nhân Pháp công khai đầy đủ mã số doanh nghiệp, nhưng lịch sử payout còn mỏng."
        icon={Building2Icon}
      >
        <ArticleParagraph>
          Phoenix Perpetuals (phoenixperpsfunding.com) là công ty chị em mảng hợp đồng vĩnh cửu của Phoenix Trader Funding, vốn quen thuộc ở mảng Futures. Quỹ đặt trụ sở tại Pháp và công bố thông tin pháp nhân rõ hơn nhiều sàn prop ẩn danh trên thị trường crypto.
        </ArticleParagraph>

        <ArticleSpecGrid
          title="Hồ sơ pháp lý công khai"
          items={LEGAL_SPECS}
          columns={2}
        />

        <ArticleCallout
          variant="warning"
          title="Hai điểm cần đọc kỹ trước khi thanh toán"
          icon={AlertTriangleIcon}
        >
          Trang Checkout thu tiền bằng crypto (USDT, USDC, BTC, ETH) và Refund Policy mục 9 ghi rõ khoản đã trả bằng crypto không được hoàn tiền. Ngoài ra, hồ sơ Trustpilot riêng của Phoenix Perpetuals mới có vài đánh giá (quanh 3,9–4,0/5), thấp hơn độ dày lịch sử của Phoenix Trader Funding (~4,5/5 với hơn 250 review). Quỹ cũng chưa mở dashboard chi trả onchain công khai như Propr hay Hypernova.
        </ArticleCallout>
      </ArticleSection>

      <ArticleSection
        id="ba-goi-thi-va-bo-mo-phong"
        title="Ba gói thi 1-Step và bộ mô phỏng chi phí"
        subtitle="Không có phí kích hoạt, không gia hạn hàng tháng; kèm gói Free Trial 10K mỗi 30 ngày."
        icon={CalculatorIcon}
      >
        <ArticleParagraph>
          Phoenix chỉ bán gói 1 vòng (1-Step): Sharp và Steady có luật cố định, còn Forge cho phép tự chọn mức lỗ tối đa từ 4% đến 8% và mục tiêu từ 4% đến 24% (gấp 1× đến 3× max loss). Mã giảm giá LAUNCH (-30%) đang áp dụng trên giá niêm yết khi khảo sát ngày 31/12/2026.
        </ArticleParagraph>

        <ArticleCard className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-caption font-sans font-medium text-muted-foreground">
                Mô phỏng tài khoản Phoenix Perpetuals
              </div>
              <h4 className="font-serif text-lg font-semibold text-foreground">
                {plan.name} {fmtUsd(size)} ({plan.tag})
              </h4>
            </div>
            <Badge variant="warning" className="font-mono">
              {useLaunch ? "Mã LAUNCH -30%" : "Giá niêm yết"}
            </Badge>
          </div>

          <div className="flex flex-wrap gap-2">
            {(Object.keys(PLANS) as PlanKey[]).map((key) => (
              <Button
                key={key}
                size="sm"
                variant={planKey === key ? "default" : "outline"}
                onClick={() => {
                  setPlanKey(key);
                  if (!PLANS[key].allowsLowFees) setLowFees(false);
                  if (!PLANS[key].allowsSoftDaily) setSoftDaily(false);
                }}
              >
                {PLANS[key].name}
              </Button>
            ))}
          </div>

          <div className="flex flex-wrap gap-2">
            {SIZES.map((s) => (
              <Button
                key={s}
                size="sm"
                variant={size === s ? "secondary" : "ghost"}
                onClick={() => setSize(s)}
                className="font-mono"
              >
                ${s / 1000}K
              </Button>
            ))}
          </div>

          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant={useLaunch ? "default" : "outline"}
              onClick={() => setUseLaunch((v) => !v)}
            >
              LAUNCH -30%
            </Button>
            {plan.allowsLowFees && (
              <Button
                size="sm"
                variant={lowFees ? "default" : "outline"}
                onClick={() => setLowFees((v) => !v)}
              >
                Low Fees (+20%)
              </Button>
            )}
            {plan.allowsSoftDaily && (
              <Button
                size="sm"
                variant={softDaily ? "default" : "outline"}
                onClick={() => setSoftDaily((v) => !v)}
              >
                Soft Daily Limit (+30%)
              </Button>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-border-subtle">
            <div>
              <div className="text-[11px] text-muted-foreground">Phí thanh toán một lần</div>
              <div className="font-mono text-lg font-semibold text-foreground tabular-nums">
                {fmtUsd(finalFee)}
              </div>
              <div className="text-[11px] text-muted-foreground">
                Gốc {fmtUsd(baseFee)}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-muted-foreground">Mục tiêu / Max DD</div>
              <div className="font-mono text-lg font-semibold text-foreground tabular-nums">
                {fmtUsd(targetUsd)} / {fmtUsd(maxDdUsd)}
              </div>
              <div className="text-[11px] text-muted-foreground">
                {plan.ddType}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-muted-foreground">Daily Loss / Đệm rút</div>
              <div className="font-mono text-lg font-semibold text-foreground tabular-nums">
                {dailyUsd === null ? "Không" : fmtUsd(dailyUsd)} / {fmtUsd(cushionUsd)}
              </div>
              <div className="text-[11px] text-muted-foreground">
                {plan.profitDaysNote}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-muted-foreground">Trần 1 lần rút (nhận 90%)</div>
              <div className="font-mono text-lg font-semibold text-primary tabular-nums">
                {fmtUsd(traderCapTakeHome)}
              </div>
              <div className="text-[11px] text-muted-foreground">
                Gross {fmtUsd(payoutCapUsd)} · {plan.payoutCapNote}
              </div>
            </div>
          </div>

          <div className="text-xs text-muted-foreground">
            Ngưỡng tính ngày lãi trên {plan.name}: {planKey === "forge" ? `không ngày nào vượt 30% tổng lãi từ lần rút trước (tối thiểu 4 ngày).` : `${fmtUsd(profitDayUsd)}/ngày từ lệnh đã đóng.`}
            {lifetimeUsd !== null ? ` Trần rút trọn đời của Forge 8%/12%: ${fmtUsd(lifetimeUsd)} gross trước khi đóng tài khoản.` : " Không có trần rút trọn đời."}
          </div>
        </ArticleCard>

        <ArticleParagraph>
          Hai tùy chọn trả thêm lúc mua đáng cân nhắc theo tần suất đánh. Low Fees (+20%) cắt một nửa cả phí giao dịch lẫn phí giữ lệnh qua giờ trên Sharp và Steady. Soft Daily Limit (+30%) chỉ bán cho Sharp: khi tài khoản Funded chạm lỗ ngày 3%, hệ thống đóng lệnh và khóa giao dịch tới 00:00 New York thay vì hủy tài khoản.
        </ArticleParagraph>
      </ArticleSection>

      <ArticleDivider />

      <ArticleSection
        id="drawdown-daily-va-funding-guarantee"
        title="Drawdown, Daily Loss và Funding Guarantee"
        subtitle="Hai gói cố định dễ hiểu hơn Forge, nhưng cần chú ý thời điểm reset và quy tắc ngày thua."
        icon={ShieldAlertIcon}
      >
        <ArticleParagraph>
          Trên Sharp và Steady, mức lỗ tối đa là static: sàn nằm dưới vốn gốc 3% hoặc 6% và không bao giờ chạy theo đỉnh lãi. Cả hai đều đo cả lệnh đang mở (equity) và tính lại giới hạn lỗ ngày lúc 00:00 giờ New York (12:00 trưa giờ Việt Nam mùa đông).
        </ArticleParagraph>

        <PhoenixPerpsRiskGeometryChart />

        <ArticleSubheading badge="3.1" title="Forge khác biệt ở EOD trailing và Consistency" />

        <ArticleParagraph>
          Forge bỏ hoàn toàn Daily Loss Limit, đổi lại sàn lỗ tối đa chạy theo số dư đóng cửa cuối ngày (EOD) và dừng hẳn khi chạm vốn gốc. Gói này áp Consistency 51% ở vòng thi và 30% ở vòng funded. Vượt mức này không làm cháy tài khoản, bạn chỉ cần giao dịch thêm cho tới khi tỷ lệ hạ xuống.
        </ArticleParagraph>

        <ArticleSubheading badge="3.2" title="Cơ chế Funding Guarantee: thua 6 ngày liên tiếp" />

        <ArticleParagraph>
          Phoenix thêm chính sách bảo hiểm thất bại cho người mua Sharp và Steady: chạm 6 ngày thua liên tiếp sẽ tự động mở một tài khoản funded miễn phí, vẫn hưởng split 90% và cùng luật gói đó. Ba điều kiện thực tế cần nhớ trước khi tính toán EV:
        </ArticleParagraph>

        <ArticleList>
          <li>Thua nhiều tài khoản cùng một ngày (00:00–00:00 NY) chỉ được tính 1 ngày duy nhất.</li>
          <li>Đậu bất kỳ bài thi nào giữa chừng sẽ đặt bộ đếm về 0.</li>
          <li>Tài khoản funded miễn phí lấy theo gói và size nhỏ nhất trong 6 ngày đó (trần 1 tài khoản/30 ngày; tài khoản thứ hai xếp hàng chờ).</li>
        </ArticleList>
      </ArticleSection>

      <ArticleSection
        id="payout-dem-von-va-van-hanh"
        title="Payout 90%, đệm vốn và giới hạn vận hành"
        subtitle="Tỷ lệ chia cao hơn đối thủ nhưng bị giữ đệm 3%–6% và bắt buộc 5 ngày lãi cho mỗi lần rút."
        icon={CoinsIcon}
      >
        <ArticleParagraph>
          Khác với Breakout hay Propr cho rút ngay sau khi có lãi, Phoenix yêu cầu người chơi giữ lại một khoản đệm (cushion) trong tài khoản và chỉ trả 90% phần lãi vượt lên trên. Yêu cầu rút tối thiểu $50, duyệt trong khoảng 2 ngày làm việc qua Rise (riseworks.io) hoặc đổi store credit nhận thêm 5% (hết hạn sau 45 ngày).
        </ArticleParagraph>

        <ArticleStepTimeline
          title="Lộ trình từ lúc thi đến khi nhận payout"
          items={PAYOUT_FLOW_STEPS}
        />

        <ArticleCard className="p-0 overflow-hidden">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Quy tắc payout</Table.Head>
                <Table.Head>Sharp</Table.Head>
                <Table.Head>Steady</Table.Head>
                <Table.Head>Forge (8%/12%)</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              <Table.Row>
                <Table.Cell className="font-semibold text-foreground">Profit split</Table.Cell>
                <Table.Cell className="font-mono">90%</Table.Cell>
                <Table.Cell className="font-mono">90%</Table.Cell>
                <Table.Cell className="font-mono">90%</Table.Cell>
              </Table.Row>
              <Table.Row>
                <Table.Cell className="font-semibold text-foreground">Đệm bắt buộc</Table.Cell>
                <Table.Cell className="font-mono">3% vốn gốc</Table.Cell>
                <Table.Cell className="font-mono">6% vốn gốc</Table.Cell>
                <Table.Cell className="font-mono">4,8% vốn gốc</Table.Cell>
              </Table.Row>
              <Table.Row>
                <Table.Cell className="font-semibold text-foreground">Ngày lãi / lần rút</Table.Cell>
                <Table.Cell className="font-mono">5 ngày ≥ 0,4%</Table.Cell>
                <Table.Cell className="font-mono">5 ngày ≥ 0,4%</Table.Cell>
                <Table.Cell className="font-mono">≥ 4 ngày (30% cap)</Table.Cell>
              </Table.Row>
              <Table.Row>
                <Table.Cell className="font-semibold text-foreground">Trần mỗi lần rút</Table.Cell>
                <Table.Cell className="font-mono">3% (3 lần đầu)</Table.Cell>
                <Table.Cell className="font-mono">4% (3 lần đầu)</Table.Cell>
                <Table.Cell className="font-mono">1,6% cố định</Table.Cell>
              </Table.Row>
              <Table.Row>
                <Table.Cell className="font-semibold text-foreground">Trần trọn đời</Table.Cell>
                <Table.Cell>Không</Table.Cell>
                <Table.Cell>Không</Table.Cell>
                <Table.Cell className="font-mono">80% vốn gốc</Table.Cell>
              </Table.Row>
            </Table.Body>
          </Table>
        </ArticleCard>

        <ArticleParagraph>
          Tổng vốn gốc các tài khoản funded đang hoạt động bị giới hạn ở $200.000 mỗi người (tài khoản mua trước 08/12/2026 không bị tính). Bạn cũng phải khớp ít nhất một lệnh mỗi 30 ngày ở vòng thi và 7 ngày ở vòng funded để tránh bị đóng do không hoạt động.
        </ArticleParagraph>
      </ArticleSection>

      <ArticleSection
        id="thi-truong-don-bay-va-holding-fee"
        title="144 thị trường, đòn bẩy và phí giữ lệnh"
        subtitle="Mở cửa 24/7 cho cả cổ phiếu và hàng hóa, thay funding rate bằng holding fee cố định theo giờ."
        icon={ZapIcon}
      >
        <ArticleParagraph>
          Phoenix gom 5 nhóm tài sản vào cùng một tài khoản qua nguồn giá TFeed Perpetuals. Đòn bẩy thấp hơn hẳn các quỹ chuyên altcoin: trên 144 mã niêm yết, 125 mã bị giới hạn từ 1:2 đến 1:5, chỉ có 3 mã lên tới 1:50 (nhóm FX).
        </ArticleParagraph>

        <ArticleCard className="p-0 overflow-hidden">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Nhóm</Table.Head>
                <Table.Head>Số mã</Table.Head>
                <Table.Head>Giờ mở</Table.Head>
                <Table.Head>Đòn bẩy max</Table.Head>
                <Table.Head>Phí tối đa</Table.Head>
                <Table.Head>Lưu ý</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {MARKET_ROWS.map((row) => (
                <Table.Row key={row.group}>
                  <Table.Cell className="font-semibold text-foreground">{row.group}</Table.Cell>
                  <Table.Cell className="font-mono text-xs">{row.count}</Table.Cell>
                  <Table.Cell className="font-mono text-xs">{row.hours}</Table.Cell>
                  <Table.Cell className="font-mono font-semibold text-primary">{row.maxLev}</Table.Cell>
                  <Table.Cell className="font-mono text-xs">{row.maxFee}</Table.Cell>
                  <Table.Cell className="text-xs text-muted-foreground">{row.note}</Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        </ArticleCard>

        <ArticleMetricBars
          title="Phân bố đòn bẩy tối đa trên 144 thị trường"
          subtitle="Đa số mã (125/144) bị giới hạn trong vùng 1:2 – 1:5; chỉ 3 mã FX đạt trần 1:50."
          items={LEVERAGE_DISTRIBUTION}
        />

        <ArticleParagraph>
          Lệnh limit và market trả chung một mức phí trên giá trị danh nghĩa (không phân biệt maker hay taker), và không có phí dữ liệu. Thay vì funding rate biến động 8 giờ/lần, vị thế mở trả holding fee bằng 1/24 phí ngày mỗi giờ (ví dụ BTC 0,03%/ngày), trừ thẳng vào balance nên ảnh hưởng trực tiếp đến drawdown.
        </ArticleParagraph>

        <ArticleList spacing="tight">
          <li>Được giao dịch tin tức, giữ lệnh qua đêm và cuối tuần (trừ FX, US30 tự đóng 15 phút trước giờ nghỉ).</li>
          <li>Giới hạn lệnh đồng thời: tối đa 15 vị thế mở và 20 lệnh chờ vào lệnh.</li>
          <li>Tốc độ gửi lệnh mở: giãn cách ít nhất 0,5 giây, tối đa 30 lệnh/phút và 250 lệnh/giờ (lệnh đóng không giới hạn).</li>
        </ArticleList>
      </ArticleSection>

      <ArticleSection
        id="he-sinh-thai-api-va-ai-mcp"
        title="Odin, 7 SDK và máy chủ AI MCP"
        subtitle="Điểm mạnh nhất về công cụ kỹ thuật trong nhóm quỹ Perps tính tới cuối năm 2026."
        icon={CpuIcon}
      >
        <ArticleParagraph>
          Ngoài 4 giao diện giao dịch là Odin (web), Quantower (add-on TFeed), Sierra Chart (tự mua license) và công cụ copy giữa tài khoản cá nhân Thor, Phoenix phát hành bộ 7 SDK mã nguồn mở v1.3.1 trên GitHub (Python, TypeScript, Go, C#, Java, Rust, PHP) kèm sandbox $100.000 miễn phí.
        </ArticleParagraph>

        <ArticleSubheading badge="6.1" title="Máy chủ MCP OAuth 2.1 cho trợ lý AI" />

        <ArticleParagraph>
          Địa chỉ mcp.phoenixperpsfunding.com (và /sandbox) cho phép Claude, ChatGPT, Gemini CLI, Cursor, Copilot, Mistral hoặc OpenClaw đọc rủi ro và đặt lệnh qua OAuth 2.1 + PKCE mà không cần dán API key dạng văn bản. Các hàng rào an toàn mặc định gồm:
        </ArticleParagraph>

        <ArticleList>
          <li>Quyền mặc định chỉ đọc (Read); bật Trade trên tài khoản live phải xác nhận thêm mã email.</li>
          <li>Guard rails cứng: lệnh tối đa $10.000, dừng lỗ ngày $2.000, khóa danh sách mã và chế độ reduce-only.</li>
          <li>Preview bắt buộc trước khi gửi lệnh live, yêu cầu xác nhận lại trong vòng 120 giây kèm idempotency_key.</li>
          <li>Cấm hoàn toàn rút tiền, tạo khóa API hay mở tài khoản từ MCP; giới hạn 6 lệnh giao dịch/phút và 60/giờ.</li>
        </ArticleList>
      </ArticleSection>

      <ArticleDivider />

      <ArticleSection
        id="so-sanh-5-quy-perps-2026"
        title="So sánh Phoenix Perps với 5 quỹ Perps khác"
        subtitle="Cùng công thức 1-Step nhưng khác hẳn ở tốc độ rút, đòn bẩy và mức độ chứng minh uy tín."
        icon={GitBranchIcon}
      >
        <ArticleParagraph>
          Nếu đặt Phoenix cạnh Propr, Breakout và Hypernova, cấu trúc bài thi gần như giống hệt nhau: 9%/3%/3% hoặc 10%/6%/3%. Khác biệt nằm ở giá sau khuyến mãi, đệm vốn khi rút tiền và lịch sử thanh toán đã được kiểm chứng độc lập.
        </ArticleParagraph>

        <PhoenixPerpsFeeCompareChart />

        <ArticleCard className="p-0 overflow-hidden">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Quỹ</Table.Head>
                <Table.Head>Hậu thuẫn / Quy mô</Table.Head>
                <Table.Head>Phí 1-Step $100K</Table.Head>
                <Table.Head>Split</Table.Head>
                <Table.Head>Cơ chế payout</Table.Head>
                <Table.Head>Đòn bẩy</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {PEER_COMPARISON_ROWS.map((row) => (
                <Table.Row key={row.firm}>
                  <Table.Cell className="font-semibold text-foreground whitespace-nowrap">{row.firm}</Table.Cell>
                  <Table.Cell className="text-xs text-muted-foreground">{row.backing}</Table.Cell>
                  <Table.Cell className="font-mono text-xs">{row.fee100k}</Table.Cell>
                  <Table.Cell className="font-mono text-xs">{row.split}</Table.Cell>
                  <Table.Cell className="text-xs text-muted-foreground">{row.payout}</Table.Cell>
                  <Table.Cell className="font-mono text-xs">{row.leverage}</Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        </ArticleCard>

        <ArticleParagraph>
          Tóm lại: xét giá niêm yết, Breakout rẻ nhất; nếu áp mã LAUNCH (-30%) và tận dụng split 90% mặc định, Phoenix lại rẻ nhất. Tuy vậy, Breakout không khóa đệm và trả USDC 24/7, Hypernova trả onchain trong vài giây, Propr công khai số liệu minh bạch còn HyroTrader và Crypto Fund Trader vượt trội về đòn bẩy và nền tảng quen thuộc (Bybit, MT5).
        </ArticleParagraph>
      </ArticleSection>

      <ArticleSection
        id="luu-y-thuc-chien-va-nguon"
        title="Lưu ý thực chiến và nguồn kiểm tra"
        subtitle="Ba tiêu chí chọn quỹ theo đúng phong cách giao dịch, kèm bảng nguồn đã xác minh."
        icon={BookOpenIcon}
      >
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <ArticlePillarCard
            pillarNumber={1}
            title="Hợp khi cần API, AI MCP và đa tài sản"
            badgeColor="amber"
          >
            Phoenix đáng thử nếu bạn đánh bot qua 7 SDK, cần thử MCP trên sandbox $100K hoặc muốn giao dịch cả cổ phiếu, vàng, chỉ số cùng crypto trong một tài khoản 24/7.
          </ArticlePillarCard>

          <ArticlePillarCard
            pillarNumber={2}
            title="Tránh nếu ưu tiên rút nhanh hoặc lịch sử dài"
            badgeColor="red"
          >
            Cân nhắc Breakout (USDC 24/7, không đệm), Hypernova (payout 6,2 giây) hoặc Propr ($5,06M onchain) nếu bạn chưa yên tâm với một thương hiệu perps còn mới và thanh toán crypto không hoàn tiền.
          </ArticlePillarCard>

          <ArticlePillarCard
            pillarNumber={3}
            title="Kiểm soát rủi ro khi mới bắt đầu"
            badgeColor="emerald"
          >
            Chạy Free Trial 10K hoặc Steady $5K trước để đo trượt giá TFeed và phí giữ lệnh qua đêm. Ghi nhớ 4 điều cấm trong Điều 7: không dùng VPN lách vùng, không hedge ngược giữa các tài khoản, không copy tín hiệu nhóm.
          </ArticlePillarCard>
        </div>

        <ArticleComparisonSplit
          left={{
            label: "Được phép",
            title: "Tự do giao dịch & tự động hóa",
            tone: "positive",
            items: [
              "Giữ lệnh qua đêm, qua cuối tuần (trừ FX và US30 tự đóng sớm 15 phút).",
              "Giao dịch tin tức vĩ mô không bị khóa cửa sổ ±2–5 phút.",
              "Chạy bot qua 7 SDK chính thức và copy giữa các tài khoản cá nhân bằng Thor.",
              "Kết nối trợ lý AI qua MCP với preview bắt buộc trước khi gửi lệnh live.",
            ],
          }}
          right={{
            label: "Bị cấm (Điều 7)",
            title: "Hành vi dẫn đến đóng tài khoản",
            tone: "negative",
            items: [
              "Nhờ người khác giao dịch hộ, bán hoặc chuyển nhượng tài khoản.",
              "Mở nhiều danh tính hoặc dùng VPN lách giới hạn quốc gia.",
              "Đánh đối xứng, hedge ngược chiều giữa các tài khoản kể cả cùng chủ.",
              "Khai thác giá trễ (stale feed) hoặc copy tín hiệu nhóm bên ngoài.",
            ],
          }}
        />

        <ArticleSubheading badge="8.1" title="Nguồn đối chiếu" />

        <ArticleCard className="p-0 overflow-hidden">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Nguồn</Table.Head>
                <Table.Head>Phạm vi kiểm tra</Table.Head>
                <Table.Head>Ngày</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {SOURCES.map((item) => (
                <Table.Row key={item.name}>
                  <Table.Cell className="font-semibold text-foreground whitespace-nowrap">{item.name}</Table.Cell>
                  <Table.Cell className="text-xs text-muted-foreground">{item.scope}</Table.Cell>
                  <Table.Cell className="font-mono text-xs whitespace-nowrap">{item.date}</Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        </ArticleCard>
      </ArticleSection>
    </BlogArticleShell>
  );
}
