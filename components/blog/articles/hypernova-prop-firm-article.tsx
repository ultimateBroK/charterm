"use client";

import { useState } from "react";
import {
  AlertTriangleIcon,
  BarChart3Icon,
  BookOpenIcon,
  Building2Icon,
  CalculatorIcon,
  CoinsIcon,
  GitBranchIcon,
  ScaleIcon,
  ShieldAlertIcon,
  ShieldCheckIcon,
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
import { HypernovaDrawdownMechanicsChart } from "../diagrams/charts/hypernova-drawdown-mechanics-chart";
import { HypernovaTierPassrateChart } from "../diagrams/charts/hypernova-tier-passrate-chart";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { Table } from "@/components/panelui/table";

const SECTIONS: BlogSectionItem[] = [
  {
    id: "tong-quan-va-kien-truc",
    label: "Tổng quan & kiến trúc Arbitrum",
    icon: Building2Icon,
    cat: "Tổng quan & On-Chain",
  },
  {
    id: "so-lieu-onchain-va-nghich-ly",
    label: "Số liệu on-chain & Tight Risk",
    icon: BarChart3Icon,
    cat: "Dữ liệu thực tế",
  },
  {
    id: "bon-goi-thi-va-bo-mo-phong",
    label: "4 gói thi, biểu phí & mô phỏng",
    icon: CalculatorIcon,
    cat: "Cấu trúc & Chi phí",
  },
  {
    id: "hai-gioi-han-equity-va-breach",
    label: "Daily Reset & Static Max DD",
    icon: ShieldCheckIcon,
    cat: "Quản trị rủi ro",
  },
  {
    id: "payout-onchain-kyc-va-nova-score",
    label: "Payout 6,2s, KYC & Nova Score",
    icon: CoinsIcon,
    cat: "Payout & Nova Score",
  },
  {
    id: "thi-truong-don-bay-phi-va-api",
    label: "108 thị trường, phí & API",
    icon: ZapIcon,
    cat: "Thị trường & Phí",
  },
  {
    id: "tu-do-va-9-dieu-cam-v1-6",
    label: "10 quyền mở & 9 điều cấm v1.6",
    icon: ScaleIcon,
    cat: "Quy tắc tuân thủ",
  },
  {
    id: "so-sanh-propr-va-due-diligence",
    label: "So sánh Propr & rủi ro đối tác",
    icon: GitBranchIcon,
    cat: "So sánh & Kiểm định",
  },
  {
    id: "checklist-changelog-va-nguon",
    label: "Checklist, changelog & nguồn",
    icon: BookOpenIcon,
    cat: "Tổng kết & Nguồn",
  },
];

/* ------------------------------------------------------------------ */
/* Verified Primary Data (hypernova.xyz official docs & /stats 12/26) */
/* ------------------------------------------------------------------ */

const KEY_FACTS: readonly ArticleKeyFactItem[] = [
  { value: "$4,33M", label: "Payout USDC on-chain (3.877 tx)", tone: "accent" },
  { value: "6,2 giây", label: "Thời gian tất toán trung bình" },
  { value: "$638,1K", label: "Dự trữ payout USDC công khai" },
  { value: "$9,57M", label: "AuM của 149 Funded Trader" },
  { value: "21,3% / 0,2N", label: "Pass rate chung / tuổi thọ trung vị", tone: "warning" },
];

const ONCHAIN_ADDRESS_ROWS = [
  {
    name: "TradingAccounts",
    address: "0x429d8f223acb622e5e748f6a7bdf1235b2334fcb",
    role: "Ghi bản ghi tài khoản Assessment & Funded, khóa luật lúc mở và cập nhật Equity / Pass / Breach.",
  },
  {
    name: "Vault",
    address: "0x920973eebffd3bf7da14dd9fb52bd3bea1664c67",
    role: "Thực thi rút tiền 80/20 hoặc 90/10, chặn giải ngân vượt lãi ghi nhận trên Arbitrum One.",
  },
  {
    name: "Payout Reserve",
    address: "0x43c5f0a81d538a527dbf35d27faa583ac7fada07",
    role: "Ví dự trữ USDC của Hypernova (khởi lập từ $1M vòng Pre-Seed $3M), bơm thanh khoản sang Vault.",
  },
];

const FUNNEL_ROWS = [
  { stage: "1. Đăng ký (Signups)", count: "14.122", conversion: "100%", note: "Private Beta cần mã giới thiệu." },
  { stage: "2. Mở Demo", count: "3.788", conversion: "26,8%", note: "Miễn phí, có Demo Cup 15 ngày." },
  { stage: "3. Trả phí (Paid)", count: "2.027", conversion: "14,4% (+544/30N)", note: "~5,3 lượt thi/người (10.832 lượt)." },
  { stage: "4. Lên Funded", count: "689", conversion: "34,0% Paid", note: "Cao hơn pass rate đơn (21,3%) do thi lại." },
  { stage: "5. Đã nhận Payout", count: "470", conversion: "68,2% Funded", note: "Tương đương 23,2% Paid · 555 ví nhận." },
];

const TIER_OVERVIEW_ROWS = [
  { tier: "Tight Risk (Precision)", target: "9%", daily: "3%", maxDd: "3% Static", pressure: "3,00x", passRate: "19,5%", status: "Mở · 84,4% lượt mua" },
  { tier: "Low Risk (Conservative)", target: "10%", daily: "3%", maxDd: "6% Static", pressure: "1,67x", passRate: "21,7%", status: "Mở · cân bằng ngày/tổng" },
  { tier: "Medium Risk (Standard)", target: "10%", daily: "4%", maxDd: "7% Static", pressure: "1,43x", passRate: "30,7%", status: "Mở · ~1,57x pass Tight" },
  { tier: "High Risk (Aggressive)", target: "10%", daily: "5%", maxDd: "8% Static", pressure: "1,25x", passRate: "Edition", status: "Giới hạn · không add-on 90/10" },
];

type TierKey = "tight" | "low" | "medium";
type SizeKey = 5000 | 10000 | 25000 | 50000 | 100000 | 200000;

const FEE_SCHEDULE: Record<SizeKey, { tight: number; low: number; medium: number }> = {
  5000: { tight: 25, low: 60, medium: 80 },
  10000: { tight: 50, low: 110, medium: 150 },
  25000: { tight: 120, low: 275, medium: 365 },
  50000: { tight: 200, low: 500, medium: 675 },
  100000: { tight: 400, low: 1000, medium: 1350 },
  200000: { tight: 800, low: 1950, medium: 2700 },
};

const TIER_SPEC: Record<
  TierKey,
  { name: string; targetPct: number; dailyPct: number; maxDdPct: number; passRate: string }
> = {
  tight: { name: "Tight Risk", targetPct: 9, dailyPct: 3, maxDdPct: 3, passRate: "19,5%" },
  low: { name: "Low Risk", targetPct: 10, dailyPct: 3, maxDdPct: 6, passRate: "21,7%" },
  medium: { name: "Medium Risk", targetPct: 10, dailyPct: 4, maxDdPct: 7, passRate: "30,7%" },
};

const ACCOUNT_SIZES: SizeKey[] = [5000, 10000, 25000, 50000, 100000, 200000];
const NOVA_DISCOUNTS = [0, 20, 40, 50, 75, 80] as const;

const NOVA_DISCOUNT_ROWS = [
  { score: "< 20", discount: "10%", note: "Tối thiểu 8 ngày trade, lệnh đầu cách >= 20 ngày." },
  { score: "20–29", discount: "15%", note: "Áp 1 lần mua Assessment mỗi ví (tối đa 3 ví)." },
  { score: "30–39", discount: "20%", note: "Tính theo điểm riêng ví Hyperliquid." },
  { score: "40–49", discount: "30%", note: "Chỉ đọc Perps ký quỹ stablecoin USD (USDC, USDE, USDH, USDT0)." },
  { score: "50–59", discount: "40%", note: "Mốc trung tính: ví hòa vốn quản trị tốt vẫn giảm gần nửa." },
  { score: "60–69", discount: "50%", note: "Ví dụ $100K Low giảm từ $1.000 còn $500." },
  { score: "70–79", discount: "75%", note: "Ví dụ $100K Medium từ $1.350 còn $337,50." },
  { score: "80+", discount: "80%", note: "Kịch trần: $100K Low còn $200 · $200K Medium còn $540." },
];

const MARKET_CLASSES_ROWS = [
  { assetClass: "Crypto Perps", count: "67", leverage: "BTC/ETH/SOL 10x · 64 alt (gồm HYPE) 2x", posCap: "$25K–$1,0M", fees: "0,015% / 0,045%" },
  { assetClass: "Equities & ETFs", count: "31", leverage: "Đa số 4x (như NVDA, AAPL, TSLA, SPCX) · vài mã 2x–3x", posCap: "$25K–$1,0M", fees: "0,005% / 0,030%" },
  { assetClass: "Commodities", count: "5", leverage: "GOLD 10x · SILVER 6x · BRENTOIL/CL 5x · NATGAS 4x", posCap: "$100K–$1,0M", fees: "0,005% / 0,010%" },
  { assetClass: "Pre-IPO Perps", count: "1", leverage: "ANT (Anthropic) 3x (sang Equities sau IPO)", posCap: "$200K", fees: "0,005% / 0,030%" },
  { assetClass: "Indices", count: "2", leverage: "SP500 & XYZ100 (NASDAQ) 10x", posCap: "$1,0M", fees: "0,005% / 0,010%" },
  { assetClass: "Forex (FX)", count: "2", leverage: "EURUSD & USDJPY 20x", posCap: "$150K", fees: "0,005% / 0,010%" },
];

const COMPARISON_ROWS = [
  { criterion: "Pháp nhân & vốn", hypernova: "Hypernova Systems (Cayman) · $3M Pre-Seed (Lemniscap)", propr: "Propr (BVI) · hậu thuẫn SwissBorg", cfd: "FTMO (Séc) / The5ers (Israel) · 5–10+ năm" },
  { criterion: "Payout & minh bạch", hypernova: "$4,33M · dự trữ $638,1K · contract Arbitrum", propr: "$4,58M · dashboard on-chain", cfd: "Lớn nhưng sổ cái off-chain" },
  { criterion: "Tốc độ rút", hypernova: "~6,2 giây USDC Arbitrum (tài trợ gas)", propr: "Trung vị 2 giờ 58 phút USDC", cfd: "24–48 giờ làm việc" },
  { criterion: "Cơ chế DD", hypernova: "1-Step · Static Max DD (3%–8%) · 00:00 UTC", propr: "1-Step & 2-Step · Static / Trailing", cfd: "Chủ yếu 2-Step Static 10%" },
  { criterion: "Chia lời & rút", hypernova: "80% mặc định · 90% add-on (+15%) · rút khi flat", propr: "80% mặc định · có Full Profit Sweep", cfd: "80%–100% · chu kỳ ~14 ngày" },
  { criterion: "Thị trường", hypernova: "108 Perps 24/7 · Crypto 0,015%/0,045%", propr: "148+ Perps · tới 40x gói Max", cfd: "CFD Forex/Vàng · nghỉ cuối tuần" },
  { criterion: "Giới hạn chính", hypernova: "Mới từ 05/2026 · trần $10K/N · dự trữ ~6,7% AuM", propr: "1,32N sống · pass 14,05% · B-Book 97,7%", cfd: "Luật tin đỏ, hạn chế bot/copy" },
];

const SOURCES = [
  { source: "Rulebook v1.6", url: "https://hypernova.xyz/docs/rulebook", scope: "20 mục luật, 4 hạng, biểu phí, 9 điều cấm, changelog v1.0–v1.6." },
  { source: "On-Chain Stats", url: "https://hypernova.xyz/stats", scope: "Snapshot 04/12/2026: dự trữ, payout, phễu, pass rate, tuổi thọ." },
  { source: "Smart Contracts", url: "https://hypernova.xyz/docs/smart-contract", scope: "3 địa chỉ Arbitrum One, chữ ký Funded, bảo vệ Daily DD." },
  { source: "Markets & Fees", url: "https://hypernova.xyz/docs/trading-fees", scope: "108 Perps 24/7, đòn bẩy, Position Cap, phí từ 04/12/2026." },
  { source: "Nova Score & API", url: "https://hypernova.xyz/docs/nova-score", scope: "5 trụ cột, Confidence, giảm 10%–80%, TWAP/Chase/API v1." },
  { source: "Terms & Blog Alpha", url: "https://hypernova.xyz/blog/hypernova-so-far-2026", scope: "Pháp nhân Cayman, $3M Pre-Seed, OFAC, payout tháng 05–08/2026." },
];

function formatUsd(value: number, decimals = 0): string {
  return `$${value.toLocaleString("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}`;
}

export function HypernovaPropFirmArticle() {
  const [selectedTier, setSelectedTier] = useState<TierKey>("low");
  const [selectedSize, setSelectedSize] = useState<SizeKey>(50000);
  const [split90, setSplit90] = useState<boolean>(false);
  const [novaDiscount, setNovaDiscount] = useState<(typeof NOVA_DISCOUNTS)[number]>(0);

  const spec = TIER_SPEC[selectedTier];
  const baseFee = FEE_SCHEDULE[selectedSize][selectedTier];
  const addOnCost = split90 ? baseFee * 0.15 : 0;
  const grossFee = baseFee + addOnCost;
  const finalFee = grossFee * (1 - novaDiscount / 100);

  const profitTargetUsd = (selectedSize * spec.targetPct) / 100;
  const maxDdUsd = (selectedSize * spec.maxDdPct) / 100;
  const dailyDdUsd = (selectedSize * spec.dailyPct) / 100;
  const staticFloorUsd = selectedSize - maxDdUsd;
  const dailyFloorDay1Usd = selectedSize - dailyDdUsd;
  const pressureRatio = spec.targetPct / spec.maxDdPct;
  const costPer100Dd = (finalFee / maxDdUsd) * 100;

  const splitRate = split90 ? 0.9 : 0.8;
  const sampleTenPctGross = selectedSize * 0.1;
  const sampleNetPayout = sampleTenPctGross * splitRate;
  const effectiveAddOnExtra = baseFee * 0.15 * (1 - novaDiscount / 100);
  const addOnBreakEvenGrossProfit = effectiveAddOnExtra / 0.1;
  const addOnBreakEvenPct = (addOnBreakEvenGrossProfit / selectedSize) * 100;

  return (
    <BlogArticleShell
      sections={SECTIONS}
      themeColor="indigo"
      topicLabel="Nghiên cứu Quỹ Prop · Hypernova"
      readTime="14 phút đọc"
    >
      <ArticleEpigraph
        kicker="RULEBOOK v1.6 · ON-CHAIN STATS · 04/12/2026"
        quote="Hypernova neo luật và payout lên Arbitrum, nhưng 84,4% lượt mua vẫn đổ vào Tight 3% DD với tuổi thọ trung vị 0,2 ngày."
        author="Charterm Research Desk"
        sourceUrl="https://hypernova.xyz/docs/rulebook"
        sourceLabel="Rulebook v1.6 & Stats"
      />

      <ArticleKeyFacts items={KEY_FACTS} className="my-5" />

      {/* ============================================================ */}
      {/* SECTION 1: TỔNG QUAN & KIẾN TRÚC ON-CHAIN                    */}
      {/* ============================================================ */}
      <ArticleSection
        id="tong-quan-va-kien-truc"
        title="Hypernova là gì? Pháp nhân Cayman và kiến trúc Arbitrum"
        subtitle="Vòng $3M Pre-Seed (Lemniscap), dữ liệu Hyperliquid và ranh giới on-chain / off-chain."
        icon={Building2Icon}
      >
        <ArticleParagraph>
          <strong>Hypernova</strong> (<code>hypernova.xyz</code>) do <strong>Hypernova Systems</strong> vận hành tại <em>71 Fort Street, George Town, Grand Cayman, KY1-111</em>. Mở Alpha từ 01/05/2026 (waitlist 24/04), quỹ chốt vòng <strong>$3M Pre-Seed</strong> ngày 28/05/2026 do <strong>Lemniscap</strong> dẫn đầu (cùng CMS Holdings, Very Early Ventures, Pivot Global), tách $1M làm Payout Reserve.
        </ArticleParagraph>

        <ArticleParagraph>
          Giá và funding kéo trực tiếp từ Hyperliquid, nhưng 100% lệnh khớp mô phỏng nội bộ. Điểm khác biệt là luật tài khoản, chữ ký Funded và payout USDC đều ghi trên Arbitrum One.
        </ArticleParagraph>

        <ArticleImage
          src="/images/blog/hypernova-onchain-prop-firm-luat-so-lieu-va-co-che-2026/kien-truc-onchain-arbitrum-hyperliquid.jpg"
          alt="Kiến trúc 3 tầng Hypernova kết nối Hyperliquid, Risk Engine nội bộ và Arbitrum One"
          caption="3 tầng vận hành: dữ liệu Hyperliquid (trái), khớp lệnh mô phỏng và risk engine nội bộ (giữa), hợp đồng TradingAccounts, Vault và ví dự trữ USDC trên Arbitrum One (phải)."
        />

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 my-4">
          <ArticleCard variant="indigo" className="p-4 space-y-1.5">
            <div className="font-serif font-semibold text-sm text-foreground">Ví tự quản, tài trợ gas</div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Hệ thống tự tạo ví Arbitrum nhúng khi đăng ký, cho xuất private key bất cứ lúc nào và tài trợ 100% gas ETH cho ký hợp đồng, mua gói và rút tiền.
            </p>
          </ArticleCard>
          <ArticleCard variant="emerald" className="p-4 space-y-1.5">
            <div className="font-serif font-semibold text-sm text-foreground">Hỗ trợ VN, cấm VPN</div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Điều 14 Terms of Use chỉ chặn các nước OFAC (tiêu biểu gồm Cuba, Iran, Triều Tiên, Syria, Nga). Trader Việt KYC bình thường qua Sumsub nhưng không được dùng VPN.
            </p>
          </ArticleCard>
          <ArticleCard variant="amber" className="p-4 space-y-1.5">
            <div className="font-serif font-semibold text-sm text-foreground">Trần $300K, không hoàn phí</div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Gói thi từ $5K–$200K; tổng vốn gốc cộng dồn mọi Assessment và Funded tối đa $300.000 (bỏ giới hạn 2 Assessment từ v1.4). Phí USDC một lần, không hoàn lại.
            </p>
          </ArticleCard>
        </div>

        <ArticleSubheading badge="1.1" title="3 địa chỉ Arbitrum One công khai" />

        <ArticleParagraph>
          Kiểm tra số dư, thông số và lịch sử chi trả trực tiếp trên Arbiscan qua ba địa chỉ sau.
        </ArticleParagraph>

        <ArticleCard className="p-0 overflow-hidden my-3">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Thành phần</Table.Head>
                <Table.Head>Địa chỉ Arbitrum One</Table.Head>
                <Table.Head>Vai trò</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {ONCHAIN_ADDRESS_ROWS.map((row) => (
                <Table.Row key={row.name}>
                  <Table.Cell className="font-semibold text-foreground whitespace-nowrap">{row.name}</Table.Cell>
                  <Table.Cell className="font-mono text-xs text-primary break-all">{row.address}</Table.Cell>
                  <Table.Cell className="text-xs sm:text-sm text-muted-foreground">{row.role}</Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        </ArticleCard>

        <ArticleCallout variant="info" title="Ranh giới on-chain và off-chain" icon={ShieldCheckIcon}>
          <p>
            Contract chặn sửa luật hồi tố và tự xả USDC qua Vault. Tuy nhiên, <code>smart-contract.md</code> nêu rõ khớp lệnh, quét breach và quyền tạm khóa kiểm duyệt vẫn chạy off-chain.
          </p>
        </ArticleCallout>
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 2: SỐ LIỆU ON-CHAIN & TIGHT RISK                     */}
      {/* ============================================================ */}
      <ArticleSection
        id="so-lieu-onchain-va-nghich-ly"
        title="Số liệu on-chain (04/12/2026) và tuổi thọ 0,2 ngày"
        subtitle="Phễu 14.122 người đăng ký, đà payout và lý do 84,4% dồn vào Tight Risk."
        icon={BarChart3Icon}
      >
        <ArticleParagraph>
          Snapshot <code>hypernova.xyz/stats</code> (04/12/2026) ghi nhận <strong>$23,99 tỷ</strong> volume tích lũy (460.547 lệnh), 2.942 trader hoạt động (30N) và <strong>$4.331.514</strong> payout (3.877 tx, 555 ví nhận). Giao thức giữ lại $926,2K; riêng ngày 04/12 chi $158.023 (118 lệnh).
        </ArticleParagraph>

        <ArticleSubheading badge="2.1" title="Phễu chuyển đổi tích lũy" />

        <ArticleParagraph>
          Tỷ lệ người trả phí rút được tiền cao nhờ không có luật nhất quán và không mức rút tối thiểu.
        </ArticleParagraph>

        <ArticleCard className="p-0 overflow-hidden my-3">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Tầng phễu</Table.Head>
                <Table.Head>Số lượng</Table.Head>
                <Table.Head>Chuyển đổi</Table.Head>
                <Table.Head>Ghi chú</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {FUNNEL_ROWS.map((row) => (
                <Table.Row key={row.stage}>
                  <Table.Cell className="font-semibold text-foreground">{row.stage}</Table.Cell>
                  <Table.Cell className="font-mono text-sm font-semibold text-primary whitespace-nowrap">{row.count}</Table.Cell>
                  <Table.Cell className="font-mono text-xs whitespace-nowrap">{row.conversion}</Table.Cell>
                  <Table.Cell className="text-xs sm:text-sm text-muted-foreground">{row.note}</Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        </ArticleCard>

        <HypernovaTierPassrateChart />

        <ArticleSubheading badge="2.2" title="Vì sao tuổi thọ trung vị chỉ 0,2 ngày?" />

        <ArticleParagraph>
          Tuổi thọ trung vị chỉ <strong>0,2 ngày (~4,8 giờ)</strong>, trung bình 2,3 ngày. Trong 10.832 lượt mua có thống kê size, 9.140 lượt (84,4%) chọn Tight Risk ($5K chiếm 92,8%, $200K chiếm 88,2%). Áp lực 3,00x (9% / 3%) khiến pass rate Tight chỉ đạt 19,5% (nhóm $5K–$10K ở 17,2%–17,3%), kém xa Medium Risk (30,7%, ~1,57x).
        </ArticleParagraph>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 my-4">
          <ArticleCard className="p-4 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="font-serif font-semibold text-sm text-foreground">Đà payout (05–12/2026)</span>
              <Badge variant="info">USDC</Badge>
            </div>
            <ArticleList spacing="tight">
              <li>05/2026: $61.950 (Closed Alpha).</li>
              <li>06/2026: $135.452 (~2,2x tháng 05).</li>
              <li>07/2026: $136.309 (ổn định).</li>
              <li>08/2026: $330.377 (~2,4x, mở Tight $25).</li>
              <li>30N đến 04/12: +$1.900.000 (~43,9% tổng).</li>
              <li>Tích lũy: $4.331.514 (tb ~$1.117 · max $9.000).</li>
            </ArticleList>
          </ArticleCard>

          <ArticleCard className="p-4 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="font-serif font-semibold text-sm text-foreground">Top 5 mã theo bảng tỷ trọng</span>
              <Badge variant="secondary">86,3%</Badge>
            </div>
            <ArticleList spacing="tight">
              <li>BTC: $4,7B · 31,2% · 10x / $1M.</li>
              <li>ETH: $2,5B · 16,4% · 10x / $1M.</li>
              <li>XYZ100: $2,4B · 15,9% · 10x / $1M.</li>
              <li>GOLD: $1,7B · 11,5% · 10x / $1M.</li>
              <li>CL: $1,7B · 11,3% · 5x / $500K.</li>
            </ArticleList>
            <p className="text-[11px] text-muted-foreground">
              Theo bảng tỷ trọng mã báo cáo, không phải mẫu số $23,99B toàn kỳ.
            </p>
          </ArticleCard>
        </div>
      </ArticleSection>

      <ArticleDivider />

      {/* ============================================================ */}
      {/* SECTION 3: 4 GÓI THI, BIỂU PHÍ & BỘ MÔ PHỎNG                 */}
      {/* ============================================================ */}
      <ArticleSection
        id="bon-goi-thi-va-bo-mo-phong"
        title="4 hạng rủi ro, biểu phí USDC và bộ mô phỏng"
        subtitle="Gói 1-Step theo v1.6, giá 6 mức vốn (20/11/2026) và add-on 90/10."
        icon={CalculatorIcon}
      >
        <ArticleParagraph>
          Mọi gói đều là 1-Step, mở đủ 108 thị trường (từ v1.4) và dùng <strong>Static Max DD</strong>.
        </ArticleParagraph>

        <ArticleCard className="p-0 overflow-hidden my-3">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Hạng rủi ro</Table.Head>
                <Table.Head>Mục tiêu</Table.Head>
                <Table.Head>Daily</Table.Head>
                <Table.Head>Max DD</Table.Head>
                <Table.Head>Áp lực</Table.Head>
                <Table.Head>Pass</Table.Head>
                <Table.Head>Trạng thái</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {TIER_OVERVIEW_ROWS.map((row) => (
                <Table.Row key={row.tier}>
                  <Table.Cell className="font-semibold text-foreground whitespace-nowrap">{row.tier}</Table.Cell>
                  <Table.Cell className="font-mono text-xs font-semibold text-primary">{row.target}</Table.Cell>
                  <Table.Cell className="font-mono text-xs">{row.daily}</Table.Cell>
                  <Table.Cell className="font-mono text-xs font-semibold text-bull">{row.maxDd}</Table.Cell>
                  <Table.Cell className="font-mono text-xs">{row.pressure}</Table.Cell>
                  <Table.Cell className="font-mono text-xs font-semibold">{row.passRate}</Table.Cell>
                  <Table.Cell className="text-xs text-muted-foreground">{row.status}</Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        </ArticleCard>

        <ArticleSubheading badge="3.1" title="Biểu phí chính thức (hiệu chỉnh 20/11/2026)" />

        <ArticleParagraph>
          Giá trên mỗi $100 Max DD rẻ nhất ở <strong>$50K, $100K và $200K Tight</strong> ($13,33). Gói $200K Low ở mức $16,25; Medium $100K là $19,29.
        </ArticleParagraph>

        <ArticleCard className="p-0 overflow-hidden my-3">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Vốn</Table.Head>
                <Table.Head>Tight (3% DD)</Table.Head>
                <Table.Head>Low (6% DD)</Table.Head>
                <Table.Head>Medium (7% DD)</Table.Head>
                <Table.Head>Phí / $100 DD (T / L / M)</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {ACCOUNT_SIZES.map((sz) => {
                const fees = FEE_SCHEDULE[sz];
                const tightPer100 = (fees.tight / (sz * 0.03)) * 100;
                const lowPer100 = (fees.low / (sz * 0.06)) * 100;
                const medPer100 = (fees.medium / (sz * 0.07)) * 100;
                return (
                  <Table.Row key={sz}>
                    <Table.Cell className="font-mono font-semibold text-foreground whitespace-nowrap">
                      {formatUsd(sz)}
                    </Table.Cell>
                    <Table.Cell className="font-mono text-xs">
                      {formatUsd(fees.tight)} <span className="text-muted-foreground">(Sàn {formatUsd(sz * 0.97)})</span>
                    </Table.Cell>
                    <Table.Cell className="font-mono text-xs">
                      {formatUsd(fees.low)} <span className="text-muted-foreground">(Sàn {formatUsd(sz * 0.94)})</span>
                    </Table.Cell>
                    <Table.Cell className="font-mono text-xs">
                      {formatUsd(fees.medium)} <span className="text-muted-foreground">(Sàn {formatUsd(sz * 0.93)})</span>
                    </Table.Cell>
                    <Table.Cell className="font-mono text-xs font-semibold text-primary whitespace-nowrap">
                      ${tightPer100.toFixed(2)} · ${lowPer100.toFixed(2)} · ${medPer100.toFixed(2)}
                    </Table.Cell>
                  </Table.Row>
                );
              })}
            </Table.Body>
          </Table>
        </ArticleCard>

        <ArticleSubheading badge="3.2" title="Máy tính chi phí, sàn rủi ro và add-on 90/10" />

        <ArticleParagraph>
          Chọn cấu hình, add-on 90/10 (+15%) và giảm giá Nova Score để xem phí thực trả và điểm hòa vốn.
        </ArticleParagraph>

        <ArticleCard variant="indigo" className="p-4 sm:p-5 space-y-5 my-3">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
            <div>
              <div className="font-serif font-semibold text-base text-foreground">
                Mô phỏng Assessment Hypernova (Rulebook v1.6)
              </div>
              <p className="text-xs text-muted-foreground">
                Add-on 90/10 chỉ áp dụng cho Tight, Low và Medium (không áp High Risk Edition).
              </p>
            </div>
            <Badge variant="info">1-STEP · STATIC DD</Badge>
          </div>

          <div className="space-y-3">
            <div>
              <div className="text-xs font-mono uppercase tracking-wider text-muted-foreground mb-1.5">
                1. Hạng rủi ro
              </div>
              <div className="flex flex-wrap gap-2">
                {(["tight", "low", "medium"] as const).map((tier) => (
                  <Button
                    key={tier}
                    size="sm"
                    variant={selectedTier === tier ? "default" : "outline"}
                    onClick={() => setSelectedTier(tier)}
                  >
                    {TIER_SPEC[tier].name}
                  </Button>
                ))}
              </div>
            </div>

            <div>
              <div className="text-xs font-mono uppercase tracking-wider text-muted-foreground mb-1.5">
                2. Quy mô tài khoản
              </div>
              <div className="flex flex-wrap gap-2">
                {ACCOUNT_SIZES.map((sz) => (
                  <Button
                    key={sz}
                    size="sm"
                    variant={selectedSize === sz ? "default" : "outline"}
                    onClick={() => setSelectedSize(sz)}
                  >
                    {formatUsd(sz)}
                  </Button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <div className="text-xs font-mono uppercase tracking-wider text-muted-foreground mb-1.5">
                  3. Tỷ lệ chia lời
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    variant={!split90 ? "default" : "outline"}
                    onClick={() => setSplit90(false)}
                  >
                    80/20 mặc định (+0%)
                  </Button>
                  <Button
                    size="sm"
                    variant={split90 ? "default" : "outline"}
                    onClick={() => setSplit90(true)}
                  >
                    90/10 add-on (+15%)
                  </Button>
                </div>
              </div>

              <div>
                <div className="text-xs font-mono uppercase tracking-wider text-muted-foreground mb-1.5">
                  4. Giảm giá Nova Score
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {NOVA_DISCOUNTS.map((disc) => (
                    <Button
                      key={disc}
                      size="sm"
                      variant={novaDiscount === disc ? "default" : "outline"}
                      onClick={() => setNovaDiscount(disc)}
                    >
                      {disc === 0 ? "0%" : `-${disc}%`}
                    </Button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-2">
            <div className="rounded-lg border border-border bg-card p-3 space-y-1">
              <div className="text-[11px] font-mono uppercase text-muted-foreground">Phí thực trả (USDC)</div>
              <div className="font-mono text-lg font-semibold text-primary tabular-nums">{formatUsd(finalFee, 2)}</div>
              <div className="text-[11px] text-muted-foreground">
                Gốc {formatUsd(baseFee)} · ${costPer100Dd.toFixed(2)}/$100 DD
              </div>
            </div>

            <div className="rounded-lg border border-border bg-card p-3 space-y-1">
              <div className="text-[11px] font-mono uppercase text-muted-foreground">Mục tiêu ({spec.targetPct}%)</div>
              <div className="font-mono text-lg font-semibold text-bull tabular-nums">+{formatUsd(profitTargetUsd)}</div>
              <div className="text-[11px] text-muted-foreground">
                Áp lực {pressureRatio.toFixed(2)}x · Pass {spec.passRate}
              </div>
            </div>

            <div className="rounded-lg border border-border bg-card p-3 space-y-1">
              <div className="text-[11px] font-mono uppercase text-muted-foreground">Static Max DD ({spec.maxDdPct}%)</div>
              <div className="font-mono text-lg font-semibold text-destructive tabular-nums">{formatUsd(staticFloorUsd)}</div>
              <div className="text-[11px] text-muted-foreground">Đệm -{formatUsd(maxDdUsd)} cố định</div>
            </div>

            <div className="rounded-lg border border-border bg-card p-3 space-y-1">
              <div className="text-[11px] font-mono uppercase text-muted-foreground">Daily ngày 1 ({spec.dailyPct}%)</div>
              <div className="font-mono text-lg font-semibold text-warn tabular-nums">{formatUsd(dailyFloorDay1Usd)}</div>
              <div className="text-[11px] text-muted-foreground">Đệm -{formatUsd(dailyDdUsd)} · reset 07:00 VN</div>
            </div>
          </div>

          <div className="rounded-lg border border-border bg-muted/40 p-3.5 text-xs sm:text-sm text-muted-foreground space-y-1">
            <div>
              Khi Funded lãi +10% (+{formatUsd(sampleTenPctGross)}), nhận ròng{" "}
              <span className="font-mono font-semibold text-bull">{formatUsd(sampleNetPayout)}</span> USDC (split {split90 ? "90%" : "80%"}), gấp{" "}
              <span className="font-mono font-semibold text-foreground">{(sampleNetPayout / Math.max(finalFee, 1)).toFixed(1)}x</span> phí thực trả.
            </div>
            <div>
              Hòa vốn add-on 90/10 (+15% = {formatUsd(effectiveAddOnExtra, 2)} sau giảm giá): cần rút tổng{" "}
              <span className="font-mono font-semibold text-primary">
                {formatUsd(addOnBreakEvenGrossProfit)} lãi gộp ({addOnBreakEvenPct.toFixed(2)}% vốn)
              </span>{" "}
              trên Funded (tức 1,5x phí cơ bản sau giảm giá).
            </div>
          </div>
        </ArticleCard>
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 4: DAILY RESET & STATIC MAX DD                       */}
      {/* ============================================================ */}
      <ArticleSection
        id="hai-gioi-han-equity-va-breach"
        title="Daily Reset 00:00 UTC và Static Max DD"
        subtitle="Hai giới hạn Equity duy nhất gây breach và lưu ý về Breach Price."
        icon={ShieldCheckIcon}
      >
        <ArticleParagraph>
          Mục 13 v1.6 nêu rõ: Max Daily Loss và Max DD là hai luật duy nhất gây cháy, giữ nguyên từ Assessment sang Funded và quét theo <code>Equity = Balance + PnL thả nổi</code> (Mark Price Hyperliquid).
        </ArticleParagraph>

        <ArticleImage
          src="/images/blog/hypernova-onchain-prop-firm-luat-so-lieu-va-co-che-2026/co-che-static-drawdown-va-daily-reset.jpg"
          alt="Sàn Static Max Drawdown cố định bên dưới đường Equity và Daily Loss reset 00:00 UTC"
          caption="Khác với Trailing DD đuổi theo đỉnh Equity, sàn Max DD của Hypernova tính một lần từ vốn gốc. Càng tích lũy lãi, đệm an toàn tới sàn chết càng dày."
        />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 my-4">
          <ArticleCard variant="amber" className="p-4 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="font-serif font-semibold text-sm text-foreground">Max Daily Loss (3% / 4% / 5%)</span>
              <Badge variant="warning">00:00 UTC</Badge>
            </div>
            <div className="font-mono text-xs bg-muted/60 rounded px-2.5 py-2 text-foreground">
              Daily Limit = Balance 00:00 UTC × (1 − Daily %)
            </div>
            <ArticleList spacing="tight" className="text-xs sm:text-[0.86em]">
              <li>Chốt Balance 00:00 UTC (07:00 VN), không dùng <code>max(Balance, Equity)</code>.</li>
              <li>Quét breach theo Equity thả nổi; chạm vạch là khóa ngay.</li>
              <li>Rút tiền tự hạ sàn Daily tương ứng, không tính là lỗ ngày.</li>
            </ArticleList>
          </ArticleCard>

          <ArticleCard variant="emerald" className="p-4 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="font-serif font-semibold text-sm text-foreground">Max Drawdown (3% / 6% / 7% / 8%)</span>
              <Badge variant="success">STATIC</Badge>
            </div>
            <div className="font-mono text-xs bg-muted/60 rounded px-2.5 py-2 text-foreground">
              Max DD Limit = Starting Balance × (1 − DD %)
            </div>
            <ArticleList spacing="tight" className="text-xs sm:text-[0.86em]">
              <li>Khóa trên <code>TradingAccounts</code> lúc mở: không chạy theo lãi.</li>
              <li>Gói $50K Low giữ sàn $47.000 mãi mãi (rút $6K từ $56K vẫn đệm $3K).</li>
              <li>Cảnh báo ở 90% hạn mức, nhưng biến động 10x vẫn có thể xuyên qua.</li>
            </ArticleList>
          </ArticleCard>
        </div>

        <HypernovaDrawdownMechanicsChart />

        <ArticleCallout variant="warning" title="3 chi tiết kỹ thuật dễ bỏ sót" icon={AlertTriangleIcon}>
          <ArticleList ordered spacing="tight">
            <li>Pass theo Equity thả nổi (v1.4): chạm 9%–10% tự đóng hết lệnh và ghi đậu.</li>
            <li>Không soft breach hay reset; khiếu nại lỗi gửi <code>legal@hypernova.xyz</code> trong 7 ngày.</li>
            <li>Breach Price gồm phí Taker nhưng chưa tính slippage: chừa đệm SL 15%–20%.</li>
          </ArticleList>
        </ArticleCallout>
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 5: PAYOUT 6,2S, KYC SUMSUB & NOVA SCORE              */}
      {/* ============================================================ */}
      <ArticleSection
        id="payout-onchain-kyc-va-nova-score"
        title="Payout 6,2 giây, KYC Sumsub và Nova Score"
        subtitle="Rút USDC Arbitrum, trần beta $10K/ngày và giảm tới 80% qua ví Hyperliquid."
        icon={CoinsIcon}
      >
        <ArticleParagraph>
          Khi Funded ở trạng thái flat, chọn rút 25%/50%/75%/Max và ký 1 lần (miễn gas ETH). <code>Vault</code> tự chia 80/20 hoặc 90/10 và trả USDC trung bình <strong>6,2 giây</strong> (10 tx gần nhất: 50% trong 5–7,5s, 40% trong 7,5–10s, 10% trong 10–12,5s).
        </ArticleParagraph>

        <ArticleImage
          src="/images/blog/hypernova-onchain-prop-firm-luat-so-lieu-va-co-che-2026/luong-payout-6-giay-va-nova-score.jpg"
          alt="Luồng payout USDC trong 6 giây qua smart contract và hệ thống Nova Score 5 trụ cột"
          caption="Chữ ký từ ví tự quản kích hoạt Vault nhả USDC sau ~6,2 giây (trái), song song với hệ thống chấm điểm chất lượng giao dịch Nova Score (phải)."
        />

        <ArticleSubheading badge="5.1" title="Điều kiện rút tiền cần nắm" />

        <ArticleParagraph>
          Không có mức rút tối thiểu, nhưng cần đáp ứng bốn điều kiện sau.
        </ArticleParagraph>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 my-3">
          <ArticleCard className="p-4 space-y-1">
            <div className="font-serif font-semibold text-sm text-foreground">Flat hoàn toàn trước khi bấm rút</div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Không còn vị thế mở, lệnh Limit/Stop chờ, TWAP hay Pair Trade đang chạy; dùng nút Clear Blockers trên trang Payouts để dọn nhanh.
            </p>
          </ArticleCard>
          <ArticleCard className="p-4 space-y-1">
            <div className="font-serif font-semibold text-sm text-foreground">KYC Sumsub và ký hợp đồng Funded</div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Mua thi chưa cần KYC, nhưng lên Funded phải duyệt Sumsub (18+, hộ chiếu/CCCD/GPLX + selfie) và ký mã hóa Funded Trader Agreement bằng ví.
            </p>
          </ArticleCard>
          <ArticleCard className="p-4 space-y-1">
            <div className="font-serif font-semibold text-sm text-foreground">1 lệnh round-trip giữa hai lần rút</div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Sau mỗi lần rút thành công, bạn cần mở và đóng ít nhất 1 giao dịch khứ hồi để mở lại chu kỳ settlement cho lệnh rút kế tiếp.
            </p>
          </ArticleCard>
          <ArticleCard className="p-4 space-y-1">
            <div className="font-serif font-semibold text-sm text-foreground">Trần Private Beta: $10.000 gộp / ngày UTC</div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Tính tổng mọi tài khoản Funded của 1 người (reset 00:00 UTC). Lệnh rút ròng cao nhất lịch sử là $9.000 ($10.000 gộp × 90%).
            </p>
          </ArticleCard>
        </div>

        <ArticleSubheading badge="5.2" title="Nova Score (0–100) và giảm giá ví Hyperliquid" />

        <ArticleParagraph>
          <strong>Nova Score</strong> chấm 30N cuốn (half-life 30N, cắt 180N, mốc 50, cập nhật 00:00 UTC) và đang hiệu chuẩn nên chưa tác động payout. Lợi ích ngay lúc này là giảm <strong>10%–80% phí thi</strong> khi ký xác minh tối đa 3 ví Hyperliquid (chưa hỗ trợ gỡ ví).
        </ArticleParagraph>

        <ArticleList spacing="tight">
          <li>Performance (35%): sinh lời, Profit Factor, Expectancy.</li>
          <li>Risk Control (30%): DD tổng, DD ngày, biên độ lệnh thua.</li>
          <li>Consistency (20%): ngày dương, win rate, độ tập trung lãi.</li>
          <li>Discipline (10%): 100 nếu sạch lỗi 30N, về 0 khi breach.</li>
          <li>Activity (5%): tối đa tại 20 lệnh và 8 ngày/30N.</li>
        </ArticleList>

        <ArticleCard className="p-0 overflow-hidden my-3">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Điểm ví HL</Table.Head>
                <Table.Head>Giảm giá</Table.Head>
                <Table.Head>Điều kiện / ví dụ</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {NOVA_DISCOUNT_ROWS.map((row) => (
                <Table.Row key={row.score}>
                  <Table.Cell className="font-mono text-xs font-semibold text-foreground whitespace-nowrap">{row.score}</Table.Cell>
                  <Table.Cell className="font-mono text-xs font-semibold text-bull">{row.discount}</Table.Cell>
                  <Table.Cell className="text-xs text-muted-foreground">{row.note}</Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        </ArticleCard>

        <ArticleParagraph>
          Điểm hiển thị nhân hệ số <code>Confidence = min(1, sqrt(Trades/20)) × min(1, Days/8) × Coverage</code> kéo về 50: <code>50 + Confidence × (Raw − 50)</code>. Đủ 20 lệnh đóng/30N lên Established: Bronze (0–29), Iron (30–44), Silver (45–54), Gold (55–64), Platinum (65+), Diamond (sắp mở).
        </ArticleParagraph>
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 6: 108 THỊ TRƯỜNG, PHÍ 04/12 & API                   */}
      {/* ============================================================ */}
      <ArticleSection
        id="thi-truong-don-bay-phi-va-api"
        title="108 thị trường Perps 24/7, biểu phí 04/12 và API"
        subtitle="Danh mục đa tài sản, phí mới, funding giờ UTC và REST API v1."
        icon={ZapIcon}
      >
        <ArticleParagraph>
          Toàn bộ <strong>108 Perps</strong> định giá USD, giao dịch 24/7 (gồm cả <code>SPCX</code>, <code>ANT</code>). Bảng dưới áp phí Maker/Taker từ 04/12/2026.
        </ArticleParagraph>

        <ArticleCard className="p-0 overflow-hidden my-3">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Nhóm tài sản</Table.Head>
                <Table.Head>Mã</Table.Head>
                <Table.Head>Đòn bẩy (Cross)</Table.Head>
                <Table.Head>Position Cap</Table.Head>
                <Table.Head>Maker / Taker</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {MARKET_CLASSES_ROWS.map((row) => (
                <Table.Row key={row.assetClass}>
                  <Table.Cell className="font-semibold text-foreground whitespace-nowrap">{row.assetClass}</Table.Cell>
                  <Table.Cell className="font-mono text-xs font-semibold text-primary">{row.count}</Table.Cell>
                  <Table.Cell className="text-xs text-muted-foreground">{row.leverage}</Table.Cell>
                  <Table.Cell className="font-mono text-xs whitespace-nowrap">{row.posCap}</Table.Cell>
                  <Table.Cell className="font-mono text-xs font-semibold text-foreground whitespace-nowrap">{row.fees}</Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        </ArticleCard>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 my-4">
          <ArticleCard variant="blue" className="p-4 space-y-1">
            <div className="font-serif font-semibold text-sm text-foreground">Tăng phí từ 04/12/2026</div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Crypto tăng từ 0,01%/0,04% lên 0,015%/0,045%; TradFi từ 0% Maker lên 0,005% Maker (Taker 0,03% cổ phiếu, 0,01% FX/Vàng/Indices). Lệnh Market, Stop, TP và SL đều chịu Taker trên giá khớp thực tế.
            </p>
          </ArticleCard>
          <ArticleCard variant="indigo" className="p-4 space-y-1">
            <div className="font-serif font-semibold text-sm text-foreground">Funding theo giờ UTC</div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Không chia tỷ lệ: giữ qua mốc tròn giờ UTC trả trọn kỳ Hyperliquid (mở 10:59 qua 11:00 vẫn mất đủ phí); đóng trước mốc tròn giờ được miễn phí.
            </p>
          </ArticleCard>
          <ArticleCard variant="emerald" className="p-4 space-y-1">
            <div className="font-serif font-semibold text-sm text-foreground">Lệnh nâng cao &amp; API v1</div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Hỗ trợ Scale (20 limit), TWAP (1p–24h), Chase Limit và Pair Trading. REST API <code>hypernova.xyz/api/v1</code> (pilot) cấp tối đa 5 khóa <code>hn_live_</code>.
            </p>
          </ArticleCard>
        </div>

        <ArticleParagraph>
          Cross Margin không thanh lý theo MMR (chỉ đóng tại Daily/Max DD). Lệnh Market có trần Max Slippage 3% và tùy chọn Post-Only.
        </ArticleParagraph>
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 7: 10 QUYỀN TỰ DO VS. 9 ĐIỀU CẤM v1.6                */}
      {/* ============================================================ */}
      <ArticleSection
        id="tu-do-va-9-dieu-cam-v1-6"
        title="10 quyền được mở và 9 hành vi cấm vĩnh viễn (v1.6)"
        subtitle="Rào cản Mục 13 đã dỡ bỏ đối chiếu 9 điều khoản Mục 14."
        icon={ScaleIcon}
      >
        <ArticleParagraph>
          Mục 13 gỡ hầu hết rào cản CFD quen thuộc, nhưng v1.5 (20/11) và v1.6 (28/11/2026) siết mạnh hedging đa tài khoản và mã tương quan.
        </ArticleParagraph>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 my-3">
          <ArticleCard variant="emerald" className="p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-serif font-semibold text-sm text-foreground">10 rào cản đã dỡ bỏ (Mục 13)</span>
              <Badge variant="success">ĐƯỢC PHÉP</Badge>
            </div>
            <ArticleList spacing="tight" className="text-xs sm:text-[0.86em]">
              <li>Không Consistency Rule.</li>
              <li>Không ngày giao dịch tối thiểu.</li>
              <li>Không giới hạn thời gian thi/Funded.</li>
              <li>Không Profit Cap (trừ trần rút beta $10K/N).</li>
              <li>Trade tin vĩ mô 24/7.</li>
              <li>Giữ lệnh qua cuối tuần.</li>
              <li>Không bắt buộc Stop Loss.</li>
              <li>Không giới hạn risk-per-trade (chặn bởi margin/cap).</li>
              <li>Hedge Mode trong cùng 1 tài khoản (scalping/swing/grid).</li>
              <li>Bot tự viết và Hypernova API.</li>
            </ArticleList>
          </ArticleCard>

          <ArticleCard variant="red" className="p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-serif font-semibold text-sm text-foreground">9 điều cấm vĩnh viễn (Mục 14)</span>
              <Badge variant="destructive">CẤM</Badge>
            </div>
            <ArticleList ordered spacing="tight" className="text-xs sm:text-[0.86em]">
              <li>Cross-account hedging/arbitrage cùng mã hoặc mã tương quan (v1.5–v1.6).</li>
              <li>Copy trade, nhóm tín hiệu, EA &ldquo;vượt quỹ&rdquo;.</li>
              <li>Chia sẻ tài khoản hoặc trùng IP chưa duyệt.</li>
              <li>Khai thác lỗi, độ trễ hoặc giá sai.</li>
              <li>Gian lận danh tính lách $300K / $10K/N.</li>
              <li>Giao dịch nội gián, front-running.</li>
              <li>Strategy Switching khi lên Funded (vùng xám).</li>
              <li>Chiến lược không tái lập được ngoài thị trường thật (vùng xám).</li>
              <li>Hành vi hại pháp lý hoặc đối tác thanh khoản.</li>
            </ArticleList>
          </ArticleCard>
        </div>

        <ArticleCallout variant="warning" title="Rủi ro khóa tài khoản ở Điều 1, 7 và 8" icon={ShieldAlertIcon}>
          <p>
            Long <code>BTC</code> ở Funded kèm Short <code>ETH</code>/<code>SOL</code> ở Assessment dễ bị gắn cờ hedging tương quan. Giữ cỡ lệnh và thời gian nắm giữ nhất quán từ Assessment sang Funded để tránh vướng Điều 7–8.
          </p>
        </ArticleCallout>
      </ArticleSection>

      <ArticleDivider />

      {/* ============================================================ */}
      {/* SECTION 8: SO SÁNH PROPR & RỦI RO ĐỐI TÁC                    */}
      {/* ============================================================ */}
      <ArticleSection
        id="so-sanh-propr-va-due-diligence"
        title="So sánh Hypernova với Propr và rủi ro đối tác"
        subtitle="Đối chiếu với Propr (propr.xyz), CFD kỳ cựu và 4 rủi ro cần định giá."
        icon={GitBranchIcon}
      >
        <ArticleParagraph>
          Cùng nguồn giá Hyperliquid, Hypernova và Propr (<code>propr.xyz</code>) khác rõ ở tốc độ rút, drawdown và tỷ lệ chia lời.
        </ArticleParagraph>

        <ArticleCard className="p-0 overflow-hidden my-3">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Tiêu chí</Table.Head>
                <Table.Head>Hypernova</Table.Head>
                <Table.Head>Propr</Table.Head>
                <Table.Head>FTMO / The5ers</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {COMPARISON_ROWS.map((row) => (
                <Table.Row key={row.criterion}>
                  <Table.Cell className="font-semibold text-foreground whitespace-nowrap">{row.criterion}</Table.Cell>
                  <Table.Cell className="text-xs font-medium text-primary">{row.hypernova}</Table.Cell>
                  <Table.Cell className="text-xs text-muted-foreground">{row.propr}</Table.Cell>
                  <Table.Cell className="text-xs text-muted-foreground">{row.cfd}</Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        </ArticleCard>

        <ArticleCallout variant="warning" title="4 rủi ro đối tác cần tính trước" icon={AlertTriangleIcon}>
          <ArticleList ordered spacing="tight">
            <li>Mới ~7 tháng tuổi (Private Beta); Trustpilot và <code>r/PropFirmTester</code> còn mỏng.</li>
            <li>Dự trữ $638,1K USDC trên $9,57M AuM (~6,7%), ngày 04/12 chi $158K.</li>
            <li>Khớp mô phỏng 100%; trách nhiệm pháp lý tối đa bằng phí thi đã trả.</li>
            <li>6 bản Rulebook / 8 tháng, tăng phí 04/12/2026 và trần rút $10K/N.</li>
          </ArticleList>
        </ArticleCallout>
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 9: CHECKLIST, CHANGELOG & NGUỒN                      */}
      {/* ============================================================ */}
      <ArticleSection
        id="checklist-changelog-va-nguon"
        title="Chiến lược chọn gói, checklist và nguồn đối chiếu"
        subtitle="Nguyên tắc chọn gói, 7 bước kiểm tra và mốc Rulebook v1.0–v1.6."
        icon={BookOpenIcon}
      >
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 my-3">
          <ArticlePillarCard pillarNumber={1} title="Ưu tiên Low / Medium" badgeColor="indigo">
            Medium đạt 30,7% pass (~57% cao hơn Tight 19,5%). Chỉ chọn Tight khi rủi ro &le; 0,25%/lệnh.
          </ArticlePillarCard>
          <ArticlePillarCard pillarNumber={2} title="Nova Score & 90/10" badgeColor="emerald">
            Nối ví Hyperliquid trước checkout để giảm 10%–80%. Add-on 90/10 hòa vốn tại 1,5x phí cơ bản (~0,6%–2,4% vốn).
          </ArticlePillarCard>
          <ArticlePillarCard pillarNumber={3} title="Theo dõi dự trữ" badgeColor="amber">
            Đa dạng hóa nguồn vốn; kiểm tra số dư ví dự trữ trên <code>/stats</code> trước khi mua $100K–$200K.
          </ArticlePillarCard>
        </div>

        <ArticleQuote
          quote="Lợi thế thực sự là Static Max DD, không luật nhất quán và rút USDC 6 giây: rút lãi đều để giảm rủi ro đối tác."
          context="Charterm Research Desk · 04/12/2026"
        />

        <ArticleParagraph>
          7 bước cần làm trước khi thanh toán và vận hành gói thi:
        </ArticleParagraph>

        <ArticleList ordered spacing="tight">
          <li>Tắt VPN, nạp USDC mạng Arbitrum One và sao lưu private key.</li>
          <li>Kiểm tra giảm giá Nova Score (tối đa 3 ví Hyperliquid) trước checkout.</li>
          <li>Nhắc lịch 07:00 VN (00:00 UTC) và hạn chế giữ qua mốc tròn giờ UTC.</li>
          <li>Rủi ro 0,5%–0,75%/lệnh (Low/Med), &le; 0,25% (Tight); chừa SL 15%–20%.</li>
          <li>Ưu tiên Chase Limit / Post-Only để giảm 2x–6x phí so với Taker (tùy nhóm).</li>
          <li>Không hedge đối ứng giữa 2 tài khoản (dùng Hedge Mode nội bộ).</li>
          <li>Duyệt Sumsub sau khi pass; rút khi flat và đánh 1 round-trip giữa 2 lần rút.</li>
        </ArticleList>

        <ArticleSubheading badge="9.1" title="Changelog Rulebook v1.0–v1.6" />

        <ArticleParagraph>
          Hypernova không áp hồi tố lên tài khoản đã mở; các mốc chính gồm:
        </ArticleParagraph>

        <ArticleList spacing="tight">
          <li>v1.6 (28/11/2026): rõ Hedge Mode; cấm cross-account cùng chủ; cho bot riêng đa tài khoản.</li>
          <li>v1.5 (20/11/2026): chỉnh phí Low ($10K–$100K); cấm hedging mã tương quan.</li>
          <li>v1.4 (02/11/2026): bỏ trần 2 Assessment; pass theo Equity; 108 mã; trần $10K/N.</li>
          <li>v1.2–1.3 (19/10/2026): mở add-on 90/10 (+15%) và $200K Medium ($2.700).</li>
          <li>v1.1 (04/08/2026): ra mắt Tight Risk (9% / 3% / 3%, từ $25).</li>
          <li>v1.0 (31/03/2026): khung 1-Step Static DD, split 80%, payout Arbitrum.</li>
        </ArticleList>

        <ArticleSubheading badge="9.2" title="Nguồn tài liệu gốc (04/12/2026)" />

        <ArticleParagraph>
          Số liệu đối chiếu từ sáu nguồn chính thức:
        </ArticleParagraph>

        <ArticleCard className="p-0 overflow-hidden my-3">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Tài liệu</Table.Head>
                <Table.Head>Đường dẫn</Table.Head>
                <Table.Head>Phạm vi trích xuất</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {SOURCES.map((item) => (
                <Table.Row key={item.source}>
                  <Table.Cell className="font-semibold text-foreground whitespace-nowrap">{item.source}</Table.Cell>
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
