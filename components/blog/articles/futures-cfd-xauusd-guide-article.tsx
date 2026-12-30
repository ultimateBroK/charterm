"use client";

import { useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  AlertTriangleIcon,
  ArrowRightIcon,
  BookOpenIcon,
  CalculatorIcon,
  CheckCircle2Icon,
  ClockIcon,
  CompassIcon,
  GitBranchIcon,
  LayersIcon,
  ScaleIcon,
  ShieldAlertIcon,
  ShieldCheckIcon,
  WorkflowIcon,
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
    label: "Bài toán $49: GFT vs. TradersYard $25K",
    icon: ScaleIcon,
    cat: "Chi phí",
  },
  {
    id: "giai-phau-hop-dong-vang-cme",
    label: "Quy đổi hợp đồng Vàng XAUUSD sang MGC",
    icon: LayersIcon,
    cat: "Hợp đồng",
  },
  {
    id: "bo-quy-doi-lot-sang-contract",
    label: "Bộ quy đổi Lot sang MGC ($750 EoD)",
    icon: CalculatorIcon,
    cat: "Bộ quy đổi",
  },
  {
    id: "basis-rollover-va-so-lenh-cme",
    label: "4 khác biệt kỹ thuật sàn CME Futures",
    icon: GitBranchIcon,
    cat: "Cơ chế CME",
  },
  {
    id: "dong-ho-phien-cme-gio-viet-nam",
    label: "Đồng hồ phiên CME (VN) & cửa sổ tin",
    icon: ClockIcon,
    cat: "Phiên VN",
  },
  {
    id: "van-hanh-lenh-va-eod-consistency",
    label: "EoD Trailing, Consistency & co đệm",
    icon: ShieldCheckIcon,
    cat: "Quản trị",
  },
  {
    id: "quy-trinh-vao-lenh-mgc-thuc-chien",
    label: "6 bước vào lệnh MGC trên WebTrader",
    icon: WorkflowIcon,
    cat: "Quy trình",
  },
  {
    id: "lo-trinh-chuyen-doi-30-ngay",
    label: "Lộ trình 30 ngày chuyển sang $25K",
    icon: CompassIcon,
    cat: "Lộ trình",
  },
  {
    id: "checklist-va-nguon",
    label: "Checklist 7 điểm & nguồn kiểm chứng",
    icon: BookOpenIcon,
    cat: "Checklist",
  },
];

const KEY_FACTS: readonly ArticleKeyFactItem[] = [
  {
    value: "1 MGC = 0,10 lot",
    label: "10 troy oz, $1/tick, $10/$1 giá",
    tone: "accent",
  },
  {
    value: "$49 vs. $79–$158",
    label: "Phí $25K: TY 1-Step vs. GFT GOAT",
    tone: "default",
  },
  {
    value: "$750 vs. $2.500",
    label: "Max DD: EoD Trailing vs. Static",
    tone: "warning",
  },
  {
    value: "$1,00 RT, $0 Swap",
    label: "Phí 1 MGC (1 GC là $3,00 RT)",
    tone: "default",
  },
  {
    value: "04:55 VN, -10/+5p",
    label: "Đóng lệnh mùa đông & cấm tin Funded",
    tone: "danger",
  },
];

const PACKAGE_25K_COMPARE_ROWS = [
  {
    metric: "Phí thi 1 lần ($25K)",
    gftGoat: "~$158 (~$79 code FIRSTGFT -50%)",
    tyStandard: "$49 ($0/tháng, $0 kích hoạt)",
    tyPremium: "$109 ($0/tháng, $0 kích hoạt)",
  },
  {
    metric: "Số vòng & Target",
    gftGoat: "2 vòng: +$2.000 (8%) / +$1.500 (6%)",
    tyStandard: "1 vòng: +$1.250 (5%)",
    tyPremium: "1 vòng: +$1.500 (6%)",
  },
  {
    metric: "Daily DD",
    gftGoat: "4% ($1.000, reset 17:00 EST)",
    tyStandard: "Không có (0% Daily DD)",
    tyPremium: "Không có (0% Daily DD)",
  },
  {
    metric: "Max DD",
    gftGoat: "10% Static ($2.500, sàn $22.500)",
    tyStandard: "3% EoD Trailing ($750, khóa $25.000)",
    tyPremium: "4% EoD Trailing ($1.000, khóa $25.000)",
  },
  {
    metric: "Phí / $1.000 rủi ro thực",
    gftGoat: "$31,6 (sale $79) / $63,2 (gốc $158)",
    tyStandard: "$65,3 ($49 / $0,75K)",
    tyPremium: "$109,0 ($109 / $1,0K)",
  },
  {
    metric: "Đòn bẩy / trần hợp đồng",
    gftGoat: "Eval 1:20, Funded giảm 50% (1:10)",
    tyStandard: "Tối đa 1 Mini (GC) / 10 Micros (MGC)",
    tyPremium: "Tối đa 2 Minis (GC) / 20 Micros (MGC)",
  },
  {
    metric: "Lỗ thả nổi & giữ lệnh ngắn",
    gftGoat: "Goat Guard -$500 (2%), giữ >=120s khi Funded",
    tyStandard: "Không giới hạn lỗ thả nổi; tối đa 30% lãi từ lệnh <10s",
    tyPremium: "Không giới hạn lỗ thả nổi; tối đa 30% lãi từ lệnh <10s",
  },
  {
    metric: "Consistency & Min Days",
    gftGoat: "Không áp dụng; 3 ngày Eval, 4 ngày Funded (>=$125/ngày)",
    tyStandard: "<40% ở Step 1; bỏ khi Funded (5 ngày >=$75)",
    tyPremium: "<51% ở Step 1; <40% cộng dồn vĩnh viễn khi Funded",
  },
  {
    metric: "Tin mạnh & qua đêm/tuần",
    gftGoat: "Đánh tin ±5p (trần lãi 1% = $250); cho giữ qua đêm",
    tyStandard: "Cấm tin -10/+5p (Funded không khớp SL/TP); cấm qua đêm",
    tyPremium: "Cấm tin -10/+5p (Funded không khớp SL/TP); cấm qua đêm",
  },
];

const GOLD_CONTRACT_SPECS = [
  {
    spec: "Quy mô 1 đơn vị",
    cfd: "1,00 lot = 100 troy oz (lẻ tới 0,01 lot = 1 oz)",
    mgc: "1 MGC = 10 troy oz (không chia nhỏ dưới 1)",
    gc: "1 GC = 100 troy oz (= 10 MGC)",
  },
  {
    spec: "Quy đổi sang CFD Lot",
    cfd: "0,10 lot = 10 oz, 0,05 lot = 5 oz",
    mgc: "1 MGC = đúng 0,10 lot XAUUSD",
    gc: "1 GC = đúng 1,00 lot XAUUSD",
  },
  {
    spec: "Bước giá (Tick)",
    cfd: "$0,01/oz (theo feed broker)",
    mgc: "$0,10/oz = $1,00 / tick",
    gc: "$0,10/oz = $10,00 / tick",
  },
  {
    spec: "Biến động $1,00 giá Vàng",
    cfd: "$100 (1 lot), $10 (0,10), $1 (0,01)",
    mgc: "$10,00 / hợp đồng ($1 cho mỗi 0,1 giá)",
    gc: "$100,00 / hợp đồng ($10 cho mỗi 0,1 giá)",
  },
  {
    spec: "Chi phí giao dịch chuẩn",
    cfd: "Spread ~$0,20–$0,60/oz + Comm + Swap",
    mgc: "$1,00 RT (TY) + ~1 tick, $0 Swap",
    gc: "$3,00 RT (TY) + ~1 tick, $0 Swap",
  },
  {
    spec: "Trần TY $25K Standard",
    cfd: "GFT Vàng 1:20 Eval, 1:10 Funded",
    mgc: "Tối đa 10 MGC (nên đánh 1–2 MGC)",
    gc: "Tối đa 1 GC (không nên đánh ở $25K vì SL $7,5 là cháy)",
  },
];

const ALTERNATIVE_MICRO_ROWS = [
  {
    symbol: "MGC (Micro Gold)",
    exchange: "COMEX",
    valuePerMove: "$1,00 / tick ($0,10), $10 / $1 giá",
    typicalSl: "$4,0–$7,5 ($40–$75)",
    note: "Dùng thay XAUUSD; nên tránh phiên Á vì thanh khoản mỏng.",
  },
  {
    symbol: "MNQ (Micro Nasdaq 100)",
    exchange: "CME",
    valuePerMove: "$0,50 / tick (0,25 pt), $2 / điểm",
    typicalSl: "20–35 điểm ($40–$70)",
    note: "Dễ chia nhỏ hơn MGC khi ATR Vàng quá rộng.",
  },
  {
    symbol: "MES (Micro S&P 500)",
    exchange: "CME",
    valuePerMove: "$1,25 / tick (0,25 pt), $5 / điểm",
    typicalSl: "8–14 điểm ($40–$70)",
    note: "Ít quét râu hơn MGC và MNQ đầu phiên Mỹ.",
  },
  {
    symbol: "M6E (Micro EUR/USD)",
    exchange: "CME",
    valuePerMove: "$1,25 / tick (0,0001 = 1 pip)",
    typicalSl: "20–40 pips ($25–$50)",
    note: "Hợp khi Vàng nén biên hoặc chờ tin USD gắt.",
  },
  {
    symbol: "QI / SIL (Silver)",
    exchange: "COMEX",
    valuePerMove: "QI 2.500 oz ($31,25/tick), SIL 1.000 oz",
    typicalSl: "Quá lớn với đệm $750 EoD",
    note: "Bỏ qua ở tài khoản $25K vì riêng 1 tick QI đã mất $31,25.",
  },
];

const ROLLOVER_MONTH_ROWS = [
  { code: "G", month: "Tháng 2", window: "Cuối T1 chuyển sang J (T4)" },
  { code: "J", month: "Tháng 4", window: "Cuối T3 chuyển sang M (T6)" },
  { code: "M", month: "Tháng 6", window: "Cuối T5 chuyển sang Q (T8)" },
  { code: "Q", month: "Tháng 8", window: "Cuối T7 chuyển sang V (T10)" },
  { code: "V", month: "Tháng 10", window: "Cuối T9 chuyển sang Z (T12)" },
  { code: "Z", month: "Tháng 12", window: "Cuối T11 chuyển sang G (T2 năm sau)" },
];

const SESSION_CLOCK_VN_ROWS = [
  {
    session: "Mở ngày CME",
    etTime: "18:00 ET",
    vnWinter: "06:00 sáng",
    vnSummer: "05:00 sáng",
    note: "Mới mở lại sau 60 phút bảo trì nên spread hay giãn 2–4 tick.",
  },
  {
    session: "Phiên Á",
    etTime: "18:00–02:00 ET",
    vnWinter: "06:00–14:00",
    vnSummer: "05:00–13:00",
    note: "Sổ lệnh MGC mỏng hơn CFD Spot, chỉ nên đánh khi M15 rõ cấu trúc.",
  },
  {
    session: "London Killzone",
    etTime: "03:00–05:00 ET",
    vnWinter: "15:00–17:00",
    vnSummer: "14:00–16:00",
    note: "Thanh khoản bắt đầu dày, hợp đánh quét đỉnh hoặc đáy phiên Á.",
  },
  {
    session: "COMEX Pit & NY Open",
    etTime: "08:20–11:30 ET",
    vnWinter: "20:20–23:30",
    vnSummer: "19:20–22:30",
    note: "Thanh khoản dày nhất ngày (spread ~1 tick), khung giờ đẹp nhất cho trader VN.",
  },
  {
    session: "Cửa sổ cấm tin Funded TY",
    etTime: "-10p đến +5p",
    vnWinter: "Thường 20:30 / 02:00",
    vnSummer: "Thường 19:30 / 01:00",
    note: "Funded TY không khớp cả SL lẫn TP trong suốt 15 phút này.",
  },
  {
    session: "Hạn đóng hết lệnh (Flatten)",
    etTime: "16:55 ET",
    vnWinter: "04:55 hôm sau",
    vnSummer: "03:55 hôm sau",
    note: "Đóng hết lệnh trước 17:00 ET để qua giờ nghỉ 60 phút và chốt EoD.",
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
    label: "TY $25K Standard ($49, $750 EoD)",
    feeLabel: "$49 (1-Step)",
    maxDd: 750,
    targetStep1: 1250,
    guardOrDaily: "0% Daily DD, Đệm EoD $750",
    maxMgcCap: 10,
    step1DailySafeCap: 499,
    allowsSubMicro: false,
  },
  ty_prm: {
    id: "ty_prm",
    label: "TY $25K Premium ($109, $1.000 EoD)",
    feeLabel: "$109 (1-Step)",
    maxDd: 1000,
    targetStep1: 1500,
    guardOrDaily: "0% Daily DD, Đệm EoD $1.000",
    maxMgcCap: 20,
    step1DailySafeCap: 764,
    allowsSubMicro: false,
  },
  gft_goat: {
    id: "gft_goat",
    label: "GFT 2-Step GOAT ($79–$158, $2.500 Static)",
    feeLabel: "~$79 sale / $158 gốc",
    maxDd: 2500,
    targetStep1: 2000,
    guardOrDaily: "Daily $1.000, Goat Guard -$500 (Funded)",
    maxMgcCap: 25,
    step1DailySafeCap: null,
    allowsSubMicro: true,
  },
};

const MGC_CHECKLIST_ITEMS = [
  "Tắt hết VPN/VPS trên cả máy tính lẫn điện thoại trước khi đăng nhập WebTrader hoặc app; dính lỗi này quỹ khóa tài khoản vĩnh viễn.",
  "Kiểm tra đúng mã MGC kỳ hạn có thanh khoản cao nhất (G, J, M, Q, V, Z) và tránh giao dịch sát tuần First Notice Day.",
  "Xem biểu đồ trực tiếp trên COMEX:MGC1!, đừng nhìn giá Spot XAUUSD vì chênh lệch Basis có thể tới $15–$40+.",
  "Đánh dấu lịch tin đỏ USD và đứng ngoài từ -10 đến +5 phút quanh tin, vì Funded TY không khớp SL hay TP trong khung đó.",
  "Chỉ đánh MGC khi SL từ $7,5 giá trở xuống (tối đa $75 cộng $1 phí khứ hồi). Hôm nào ATR giãn $10–$14 thì đổi sang 1 MNQ hoặc 1 MES.",
  "Đặt sẵn OCO Bracket (SL và TP), giữ lệnh trên 10 giây, và ở Step 1 hãy tự nghỉ khi ngày chạm +$420 hoặc -$150.",
  "Hẹn báo thức 04:45 sáng giờ VN (mùa đông) hoặc 03:45 sáng (mùa hè) để đóng hết lệnh trước giờ chốt 17:00 ET.",
];

const SOURCES = [
  {
    source: "CME Group, MGC & GC Specs",
    date: "Q4/2026",
    note: "Quy mô 10 oz vs. 100 oz, Tick $0,10/oz ($1 vs. $10), 6 tháng G/J/M/Q/V/Z, nghỉ 17:00–18:00 ET.",
  },
  {
    source: "TradersYard Official Rules",
    date: "11–12/2026",
    note: "$25K Standard ($49, 5%/3% EoD, $930 cap) & Premium ($109, 6%/4% EoD), phí $1,00 RT Micro, cấm tin -10/+5p, 50% Carry-Forward & Move to Live.",
  },
  {
    source: "Goat Funded Trader Help Center",
    date: "11–12/2026",
    note: "2-Step GOAT: Target 8%/6%, 10% Static DD, 4% Daily DD, Goat Guard 2% (-$500), giảm 50% đòn bẩy Funded, giữ lệnh 120s, tin ±5p trần 1%.",
  },
  {
    source: "FundedTrading On-Chain Tracker",
    date: "11/2026",
    note: "Payout 30N: GFT $1,16M (Score 94) vs. TradersYard $65.209 (Score 74, Futures từ 01/2026, Trustpilot tạm đình chỉ).",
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
      topicLabel="Hướng dẫn Thực chiến, CME Futures"
      readTime="11 phút đọc"
    >
      <ArticleEpigraph
        kicker="Chuyển từ CFD XAUUSD sang CME Futures, Cập nhật 12/2026"
        quote="Rủi ro lớn nhất khi bỏ $49 mua TradersYard $25K nằm ở thói quen quản trị vốn. Bạn quen đệm $2.500 Static, nhưng sang đây chỉ còn $750 EoD Trailing và lệnh nhỏ nhất đã cố định ở 1 MGC (0,10 lot)."
        author="Charterm Research Desk"
        date="3 Tháng 12, 2026"
        sourceUrl="https://www.cmegroup.com/markets/metals/precious/e-micro-gold.contractSpecs.html"
        sourceLabel="CME COMEX MGC Specs"
      />

      <ArticleKeyFacts items={KEY_FACTS} />

      <ArticleSection
        id="vi-sao-re-khong-dong-nghia-de"
        title="Bài toán $49: GFT vs. TradersYard $25K"
        subtitle="Vé thi $49 của TradersYard rẻ hơn một nửa so với GFT, nhưng đệm lỗ thực tế nhỏ hơn 3,3 lần."
        icon={ScaleIcon}
      >
        <ArticleParagraph lead>
          Gói TradersYard $25K 1-Step Standard có giá $49, không thu phí tháng, không phí kích hoạt và bỏ luôn Daily DD. Nếu bạn quen đánh GFT 2-Step GOAT ($25.000), mức giá đó dễ khiến bạn bấm mua ngay. Khoan thanh toán vội: hãy nhìn vào số tiền tối đa được phép thua (Max DD) thay vì con số $25.000 trên màn hình.
        </ArticleParagraph>

        <ArticleParagraph>
          GFT 2-Step GOAT cho bạn <strong>$2.500 đệm lỗ Static (10%)</strong>. TradersYard Standard chỉ cho <strong>$750 EoD Trailing (3%)</strong>, sức chịu lỗ ngang tài khoản CFD $7.500. Tính trên mỗi $1.000 rủi ro thực, GFT khi giảm 50% (~$79 với mã <code>FIRSTGFT</code>) tốn $31,6 (giá gốc $158 tốn $63,2), còn TradersYard $49 tốn $65,3.
        </ArticleParagraph>

        <FuturesRiskUnitComparisonChart />

        <ArticleParagraph>
          TradersYard lợi hơn ở giá mua thấp và chỉ cần thi 1 vòng (+$1.250). Bảng dưới đặt cạnh nhau các luật ảnh hưởng thẳng tới cách bạn đi lệnh ở ba gói $25K.
        </ArticleParagraph>

        <ArticleCard className="p-0 overflow-hidden my-4">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Thông số ($25K)</Table.Head>
                <Table.Head>GFT 2-Step GOAT (CFD)</Table.Head>
                <Table.Head>TradersYard Standard</Table.Head>
                <Table.Head>TradersYard Premium</Table.Head>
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
          title="Hai bài nền tảng nên đọc song song"
          icon={CompassIcon}
        >
          <p className="text-sm leading-relaxed">
            Bài này chỉ bàn về kỹ thuật chuyển từ CFD XAUUSD sang Futures. Hồ sơ pháp lý TradersYard GmbH và dòng tiền payout 3 chu kỳ nằm ở hai bài sau:
          </p>
          <div className="flex flex-wrap gap-2.5 pt-2">
            <Link
              to="/blog/$slug"
              params={{ slug: "tradersyard-futures-prop-firm-luat-so-lieu-va-so-sanh-cfd" }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background/70 px-3 py-1.5 text-xs font-medium text-foreground hover:border-primary transition-colors"
            >
              <span>TradersYard Futures 2026</span>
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

      <ArticleSection
        id="giai-phau-hop-dong-vang-cme"
        title="Quy đổi hợp đồng Vàng XAUUSD sang MGC"
        subtitle="CME Futures không có 0,01 hay 0,05 lot: bạn chỉ đặt số nguyên hợp đồng MGC hoặc GC."
        icon={LayersIcon}
      >
        <ArticleParagraph>
          Trên MT5 của GFT, bạn nhập lẻ <code>0,05</code> hay <code>0,12 lot XAUUSD</code> cho vừa mức rủi ro. Sang COMEX (CME Group), bạn chỉ đặt được số nguyên hợp đồng theo hai cỡ là MGC (Micro Gold) và GC (Standard Gold).
        </ArticleParagraph>

        <ArticleImage
          src="/images/blog/huong-dan-giao-dich-futures-tu-cfd-xauusd-sang-tradersyard-25k/xauusd-sang-mgc-gc-anatomy.jpg"
          alt="Sơ đồ quy đổi từ Lot XAUUSD CFD sang hợp đồng GC và MGC trên sàn CME COMEX"
          caption="1 GC = 1,00 lot XAUUSD (100 troy oz = $100/$1 giá); 1 MGC = 0,10 lot (10 troy oz = $10/$1 giá). Trên $25K ($750 EoD), tránh hẳn hợp đồng GC."
        />

        <ArticleCard className="p-0 overflow-hidden my-4">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Thuộc tính</Table.Head>
                <Table.Head>XAUUSD (CFD, GFT)</Table.Head>
                <Table.Head>MGC (Micro, CME)</Table.Head>
                <Table.Head>GC (Standard, CME)</Table.Head>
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
          title="Giới hạn lệnh tối thiểu 1 MGC trên tài khoản $25K"
          icon={AlertTriangleIcon}
        >
          <p className="text-sm leading-relaxed">
            Ở GFT, gặp kèo H1 cần SL $12 giá thì bạn hạ xuống 0,04 lot ($48 rủi ro) là xong. Sang CME, tối thiểu phải vào <strong>1 MGC (= 0,10 lot)</strong>. Cũng SL $12 đó, lệnh này ngốn $120 cộng $1 phí, tức <strong>$121</strong> hay 16,1% đệm $750 EoD chỉ sau một kèo. Muốn giữ tài khoản sống, hãy ép SL theo cấu trúc M1/M5 xuống $4,0–$7,5 giá, hoặc đổi sang mã Micro nhẹ hơn.
          </p>
        </ArticleCallout>

        <ArticleSubheading
          badge="2.1"
          title="Các hợp đồng Micro dự phòng khi Vàng giãn biên độ"
        />

        <ArticleParagraph>
          Hôm nào ATR Vàng giãn quá rộng khiến SL 1 MGC vượt ngân sách rủi ro, bốn mã Micro dưới đây giúp bạn giữ nguyên kỷ luật tài khoản:
        </ArticleParagraph>

        <ArticleCard className="p-0 overflow-hidden">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Mã hợp đồng</Table.Head>
                <Table.Head>Sở</Table.Head>
                <Table.Head>Tick &amp; giá trị điểm</Table.Head>
                <Table.Head>SL ($25K)</Table.Head>
                <Table.Head>Ghi chú</Table.Head>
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

      <ArticleDivider />

      <ArticleSection
        id="bo-quy-doi-lot-sang-contract"
        title="Bộ quy đổi Lot sang MGC ($750 EoD)"
        subtitle="Tính số hợp đồng MGC an toàn và tuổi thọ chuỗi thua dựa trên Max DD thực thay vì vốn danh nghĩa."
        icon={CalculatorIcon}
      >
        <ArticleParagraph>
          Đừng quen tay tính 1% của $25.000 ($250 một lệnh), vì 3 lệnh thua liên tiếp là bay TradersYard Standard. Bạn hãy lấy <strong>5–10% của Max DD thực</strong> cho mỗi lệnh, tức $37,5–$75 trên gói Standard.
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
                {targetWinsAt2R > 0 ? `${targetWinsAt2R} kèo` : "N/A"}
              </div>
            </div>
          </div>

          {oneMgcExceedsBudget ? (
            <ArticleCallout
              variant="danger"
              title="Cảnh báo: ngay cả 1 MGC cũng vượt ngân sách rủi ro"
              icon={ShieldAlertIcon}
            >
              Với SL ${slDollars.toFixed(1)}, chỉ 1 MGC đã rủi ro ${Math.round(riskPerOneMgc)}, vượt ngân sách ${riskBudgetUsd}. Bạn nên chờ giá hồi về M1/M5 để thu SL còn tối đa ${(riskBudgetUsd / 10).toFixed(1)}, hoặc đổi sang 1 MNQ hay 1 MES.
            </ArticleCallout>
          ) : (
            <div className="rounded-xl border border-border bg-muted/25 p-3.5 text-xs sm:text-sm text-muted-foreground flex flex-wrap items-center justify-between gap-2">
              <span>
                Phí vào cửa: <strong className="text-foreground">{acc.feeLabel}</strong>, Target Step 1:{" "}
                <strong className="text-foreground">+${acc.targetStep1.toLocaleString("en-US")}</strong>
              </span>
              <span>
                {acc.step1DailySafeCap !== null ? (
                  <>
                    Trần lãi ngày dưới Consistency:{" "}
                    <strong className="text-primary">&lt;= ${acc.step1DailySafeCap}/ngày</strong>
                  </>
                ) : (
                  <>
                    Funded GFT:{" "}
                    <strong className="text-warn">Goat Guard cắt khi âm thả nổi chạm -$500</strong>
                  </>
                )}
              </span>
            </div>
          )}
        </ArticleCard>
      </ArticleSection>

      <ArticleSection
        id="basis-rollover-va-so-lenh-cme"
        title="4 khác biệt kỹ thuật sàn CME Futures"
        subtitle="Hết lệch spread giữa các broker, nhưng phải quen Basis, lịch đáo hạn tháng và volume thật."
        icon={GitBranchIcon}
      >
        <ArticleParagraph>
          Bốn khác biệt cơ chế dưới đây là lý do chính khiến trader quen đánh Vàng CFD khớp lệch giá hoặc tốn phí ngay tuần đầu trên COMEX:
        </ArticleParagraph>

        <ArticleList ordered>
          <li>
            Độ vênh Basis ($15–$40+): giá GC và MGC thường cao hơn Spot XAUUSD do chi phí vốn và lưu kho (Cost of Carry). Đừng xem <code>OANDA:XAUUSD</code> rồi quay sang đặt Limit trên WebTrader; hãy đọc chart trực tiếp trên <code>COMEX:MGC1!</code> hoặc đúng tháng đang giao dịch.
          </li>
          <li>
            Lịch đáo hạn và Rollover: hợp đồng MGC/GC tập trung ở 6 tháng G, J, M, Q, V, Z. Trước <em>First Notice Day</em> 1–2 tuần, dòng tiền lớn chuyển sang kỳ hạn kế tiếp; đánh cố tháng cũ rất dễ dính giãn spread.
          </li>
          <li>
            Sổ lệnh tập trung (CLOB/DOM): mọi lệnh khớp trên một sổ lệnh duy nhất tại COMEX Globex. Volume là số hợp đồng khớp thật nên Volume Profile, Anchored VWAP và hấp thụ lệnh (Absorption) đáng tin hơn tick volume bên CFD.
          </li>
          <li>
            Phí cố định và $0 Swap: TradersYard thu $0,50 một chiều ($1,00 khứ hồi) cho 1 MGC và $3,00 khứ hồi cho 1 GC, miễn phí qua đêm. Trader vào 25–100 lệnh mỗi tháng tiết kiệm rõ chi phí ma sát so với spread CFD lúc mở cửa phiên Mỹ.
          </li>
        </ArticleList>

        <ArticleSubheading
          badge="4.1"
          title="6 tháng giao dịch chính của Vàng COMEX (GC / MGC)"
        />

        <ArticleCard className="p-0 overflow-hidden mb-4">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Ký tự mã</Table.Head>
                <Table.Head>Tháng đáo hạn</Table.Head>
                <Table.Head>Thời điểm Rollover</Table.Head>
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

      <ArticleSection
        id="dong-ho-phien-cme-gio-viet-nam"
        title="Đồng hồ phiên CME (VN) & cửa sổ tin"
        subtitle="Hai khung giờ phải thuộc theo giờ Việt Nam (UTC+7): nghỉ bảo trì 17:00 ET và cửa sổ tin đỏ TradersYard."
        icon={ClockIcon}
      >
        <ArticleParagraph>
          Sàn COMEX Globex mở 23 giờ mỗi ngày, từ Chủ nhật 18:00 ET tới Thứ Sáu 17:00 ET, nghỉ bảo trì 60 phút mỗi ngày lúc 17:00–18:00 ET. TradersYard chốt số dư cuối ngày đúng 17:00 EST/EDT để tính EoD Trailing DD, và bạn phải đóng hết lệnh trước mốc đó.
        </ArticleParagraph>

        <ArticleImage
          src="/images/blog/huong-dan-giao-dich-futures-tu-cfd-xauusd-sang-tradersyard-25k/dong-ho-phien-cme-gio-viet-nam.jpg"
          alt="Đồng hồ phiên giao dịch COMEX Gold Futures ánh xạ sang giờ Việt Nam UTC+7"
          caption="Phiên Vàng Futures theo giờ VN (mùa đông): khung đẹp nhất rơi vào 20:20–23:30 tối, hạn đóng sạch lệnh là 04:55 sáng hôm sau (03:55 mùa hè Mỹ)."
        />

        <ArticleCard className="p-0 overflow-hidden my-4">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Phiên / sự kiện</Table.Head>
                <Table.Head>Giờ Mỹ (ET)</Table.Head>
                <Table.Head>VN (Mùa đông)</Table.Head>
                <Table.Head>VN (Mùa hè)</Table.Head>
                <Table.Head>Ghi chú</Table.Head>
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

      <ArticleSection
        id="van-hanh-lenh-va-eod-consistency"
        title="EoD Trailing, Consistency & co đệm"
        subtitle="Không có Daily DD giúp tránh bị sút vì giật râu, nhưng lại dễ cháy trọn $750 nếu thiếu trần lỗ tự đặt."
        icon={ShieldCheckIcon}
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 my-3">
          <ArticleCard variant="emerald" className="p-4 space-y-2">
            <div className="font-serif font-semibold text-foreground">
              1. Tự cài trần lỗ ngày cá nhân
            </div>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              TradersYard không chặn lỗ ngày như GFT (Daily DD 4% và Goat Guard -$500 khi Funded). Một buổi tối nóng vội đủ đốt sạch $750 EoD, nên bạn hãy tự nghỉ ngay khi chạm <strong>-$150/ngày</strong> (2–3 lệnh thua 1 MGC).
            </p>
          </ArticleCard>

          <ArticleCard variant="amber" className="p-4 space-y-2">
            <div className="font-serif font-semibold text-foreground">
              2. Consistency &lt; 40% ở Step 1 Standard
            </div>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              Muốn pass $1.250 ở đúng mốc $26.250, ngày lãi cao nhất không được quá <strong>$499</strong>. Lỡ ăn một phiên +$750 thì mốc pass bị đẩy lên <code>$750 / 0,40 = $1.875</code> ($26.875). Đẹp nhất là chốt phiên quanh +$350 đến +$450 rồi nghỉ.
            </p>
          </ArticleCard>
        </div>

        <Futures25kPassTrajectoryChart />

        <ArticleCallout
          variant="warning"
          title="Co đệm rủi ro sau payout đầu tiên (50% Carry-Forward)"
          icon={AlertTriangleIcon}
        >
          <p className="text-sm leading-relaxed">
            Khi Funded Standard đóng phiên trên $25.750, sàn EoD khóa cứng tại $25.000. Giả sử bạn đánh lên $26.000 rồi rút tối đa 50% ($500, thực nhận $300 × 100% + $200 × 90% = $480), số dư về $25.500 trong khi sàn vẫn ở $25.000. Đệm lỗ lúc này co từ $750 còn <strong>$500</strong>. Sau mỗi lần rút, bạn nên đánh đúng 1 MGC (SL &lt;= $5,0 = $50) cho đến khi số dư vượt lại $25.750.
          </p>
        </ArticleCallout>

        <ArticleParagraph>
          Trên TradersYard WebTrader, bạn hãy gắn sẵn mẫu OCO Bracket (SL và TP tự động) để phòng rớt mạng. Về thời gian giữ lệnh, GFT Funded hủy lãi nếu đóng dưới 120 giây, còn TradersYard cho đóng sau <strong>10 giây</strong> (lệnh dưới 10 giây chỉ được chiếm tối đa 30% tổng lãi).
        </ArticleParagraph>
      </ArticleSection>

      <ArticleDivider />

      <ArticleSection
        id="quy-trinh-vao-lenh-mgc-thuc-chien"
        title="6 bước vào lệnh MGC trên WebTrader"
        subtitle="Quy đổi một kèo quét thanh khoản + phá cấu trúc M5 quen thuộc thành lệnh 1 MGC chuẩn COMEX."
        icon={WorkflowIcon}
      >
        <ArticleImage
          src="/images/blog/huong-dan-giao-dich-futures-tu-cfd-xauusd-sang-tradersyard-25k/quy-trinh-lenh-mgc-webtrader.jpg"
          alt="Chu trình 6 bước vào lệnh Micro Gold MGC trên TradersYard WebTrader"
          caption="Sáu bước từ tắt VPN, lọc tin đỏ -10/+5p, đọc COMEX:MGC1!, định cỡ 1 MGC (SL <= $7,5) tới đóng phẳng trước 04:55 sáng VN."
        />

        <ArticleParagraph>
          Xét một kèo tối phiên Mỹ lúc 21:05 giờ VN khi số dư đang là $25.360, sàn EoD ở $24.610 (còn $750 đệm). Lệnh đi 1 MGC và mang về R:R thực 1:2,44 (+$149 sau phí):
        </ArticleParagraph>

        <ArticleCard variant="blue" className="p-4 sm:p-5 space-y-3 my-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-serif text-base sm:text-lg font-semibold text-foreground">
              Kèo mẫu buổi tối (21:05 VN, COMEX NY Open)
            </span>
            <Badge variant="info" size="sm" className="font-mono">
              1 MGC, R:R 1:2,44, +$149 NET
            </Badge>
          </div>
          <ArticleList ordered spacing="tight">
            <li>
              Kiểm tra môi trường lúc 20:50 VN: tắt VPN, xác nhận không có tin đỏ Mỹ từ 20:55 đến 21:25, rồi mở đúng mã MGC kỳ hạn active.
            </li>
            <li>
              Đọc chart <code>COMEX:MGC1!</code> thay vì Spot: giá quét đáy London tại <code>2662.0</code>, đóng M5 tạo CHoCH tăng qua <code>2665.5</code> và để lại FVG sạch.
            </li>
            <li>
              Đo SL và chốt khối lượng: đặt Buy Limit ở 50% FVG tại <code>2664.2</code>, SL tại <code>2658.2</code> ($6,0 = 60 ticks). Với 1 MGC, rủi ro là $60 cộng $1,00 phí khứ hồi, tức <strong>$61</strong> (8,1% đệm $750 EoD).
            </li>
            <li>
              Gắn cứng OCO Bracket: đặt TP tại đỉnh phiên Á <code>2679.2</code> (+$15,0 = +$150 gộp, +$149 sau phí), R:R thực đạt 1:2,44.
            </li>
            <li>
              Quản trị lệnh: khi chạm +1,5R (<code>2673.2</code>) thì dời SL lên <code>2664.4</code> (+2 ticks bù phí). Lệnh khớp TP lúc 22:18 VN (giữ 73 phút, xa ngưỡng 10s), đưa số dư lên $25.509.
            </li>
            <li>
              Khóa phiên và đóng lệnh: nghỉ máy để giữ lãi ngày dưới $499, kiểm tra không còn lệnh chờ trước báo thức 04:45 sáng VN (03:45 mùa hè).
            </li>
          </ArticleList>
        </ArticleCard>
      </ArticleSection>

      <ArticleSection
        id="lo-trinh-chuyen-doi-30-ngay"
        title="Lộ trình 30 ngày chuyển sang $25K"
        subtitle="Dùng gói $49 làm bài test có kiểm soát thay vì dồn ngân sách lớn ngay từ đầu."
        icon={CompassIcon}
      >
        <ArticleParagraph>
          Dữ liệu ví on-chain từ <em>FundedTrading</em> (11/2026) cho thấy GFT trả khoảng <strong>$1,16M trong 30 ngày</strong> (1.825 lệnh, Score 94). Nhánh Futures của TradersYard (từ 01/2026) còn nhỏ hơn nhiều ở mức <strong>$65.209 trong 30 ngày</strong> (39 lệnh, Score 74), trong khi Trustpilot đang tạm đình chỉ rà soát. Vì vậy bạn nên đi theo 3 chặng:
        </ArticleParagraph>

        <ArticleList ordered>
          <li>
            Ngày 1–7 luyện trên Paper hoặc Bar Replay: chưa vội mua thi. Tập đọc <code>COMEX:MGC1!</code> khung 20:20–23:30 VN, giữ quy tắc SL &lt;= $7,5 và tự tập nghỉ khi chạm +$420 hoặc -$150.
          </li>
          <li>
            Ngày 8–20 mua 1 gói $25K Standard ($49): tránh chọn Premium kẻo dính Consistency vĩnh viễn khi Funded. Đánh đúng 1 MGC qua 4–6 phiên xanh để vượt mục tiêu +$1.250.
          </li>
          <li>
            Ngày 21–30+ làm KYC Veriff và rút thử: đủ 5 ngày lãi &gt;= $75 và chạm +1% ($25.250+) sau chu kỳ 10 ngày thì rút thử qua Crypto (USDC/USDT) hoặc Riseworks để tự kiểm chứng tốc độ chi trả trước khi lên $50K–$100K.
          </li>
        </ArticleList>

        <ArticleSubheading
          badge="8.1"
          title="Chọn chuyển hẳn, ở lại GFT, hay chạy song song?"
        />

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <ArticlePillarCard
            pillarNumber={1}
            title="Chuyển sang TradersYard $25K"
            badgeColor="emerald"
          >
            Hợp nếu bạn đánh trong ngày buổi tối VN (20:20–23:30), giữ lệnh từ 1 phút tới vài giờ (né luật &lt;120s của GFT), thích thi 1 vòng $49 và sổ lệnh CME.
          </ArticlePillarCard>

          <ArticlePillarCard
            pillarNumber={2}
            title="Giữ nguyên GFT 2-Step GOAT"
            badgeColor="amber"
          >
            Hợp nếu bạn đánh Swing qua đêm hoặc cuối tuần, cần SL rộng $12–$20 với lot lẻ 0,03–0,05, hay ưu tiên đệm $2.500 Static và payout $1,16M/tháng.
          </ArticlePillarCard>

          <ArticlePillarCard
            pillarNumber={3}
            title="Chạy song song Hybrid"
            badgeColor="blue"
          >
            Giữ GFT $25K cho kèo H4/D1 qua tuần, kèm thêm 1 gói TradersYard $25K ($49) chuyên đánh M5 NY Open bằng 1 MGC để xoay vòng payout mỗi 10 ngày.
          </ArticlePillarCard>
        </div>
      </ArticleSection>

      <ArticleDivider />

      <ArticleSection
        id="checklist-va-nguon"
        title="Checklist 7 điểm & nguồn kiểm chứng"
        subtitle="Rà lại bảy mục này trước khi mở WebTrader mỗi tối để không mất tài khoản vì lỗi kỹ thuật."
        icon={BookOpenIcon}
      >
        <ArticleCard className="p-4 sm:p-5 space-y-3">
          <div className="flex items-center gap-2 font-serif font-semibold text-foreground">
            <CheckCircle2Icon className="size-4 text-primary shrink-0" />
            <span>Checklist trước và trong phiên MGC</span>
          </div>
          <ArticleList ordered spacing="tight">
            {MGC_CHECKLIST_ITEMS.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ArticleList>
        </ArticleCard>

        <ArticleQuote
          quote="Đổi sang CME Futures không ép bạn đổi cách đọc Price Action. Bạn chỉ cần đổi thước đo từ Lot sang MGC, đóng sạch lệnh trước 04:55 sáng giờ VN và tôn trọng đệm $750 EoD."
          context="Charterm Research Desk, Ghi chú chuyển đổi CFD sang Futures"
        />

        <ArticleSubheading
          badge="9.1"
          title="Nguồn tư liệu đối chiếu (Q4/2026)"
        />

        <ArticleCard className="p-0 overflow-hidden">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Nguồn kiểm chứng</Table.Head>
                <Table.Head>Thời điểm</Table.Head>
                <Table.Head>Phạm vi dữ liệu</Table.Head>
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
