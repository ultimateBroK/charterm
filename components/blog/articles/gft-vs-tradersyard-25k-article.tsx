"use client";

import { useState } from "react";
import {
  AlertTriangleIcon,
  BarChart3Icon,
  BookOpenIcon,
  CalculatorIcon,
  ClockIcon,
  CoinsIcon,
  GitBranchIcon,
  ScaleIcon,
  ShieldAlertIcon,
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
import { GftTradersyard25kPayoutChart } from "../diagrams/charts/gft-tradersyard-25k-payout-chart";
import { GftTradersyard25kRiskChart } from "../diagrams/charts/gft-tradersyard-25k-risk-chart";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { Table } from "@/components/panelui/table";

const SECTIONS: BlogSectionItem[] = [
  {
    id: "tong-quan-hai-quy",
    label: "Tổng quan: CFD vs. CME Futures",
    icon: ScaleIcon,
    cat: "Hai mô hình",
  },
  {
    id: "bang-thong-so-25k",
    label: "Bảng thông số 4 gói $25.000",
    icon: BarChart3Icon,
    cat: "Thông số $25K",
  },
  {
    id: "bo-mo-phong-sizing-25k",
    label: "Mô phỏng vào lệnh $25.000",
    icon: CalculatorIcon,
    cat: "Sizing thực tế",
  },
  {
    id: "khac-biet-quan-tri-rui-ro",
    label: "Sức chịu lỗ, đòn bẩy & Goat Guard",
    icon: ShieldAlertIcon,
    cat: "Quản trị rủi ro",
  },
  {
    id: "khac-biet-thoi-gian-va-tin-tuc",
    label: "Giữ lệnh, tin mạnh & qua tuần",
    icon: ClockIcon,
    cat: "Thời gian & tin tức",
  },
  {
    id: "dong-tien-payout-3-chu-ky",
    label: "Dòng tiền payout 3 chu kỳ",
    icon: CoinsIcon,
    cat: "Payout $25K",
  },
  {
    id: "ma-tran-chon-quy",
    label: "Chọn quỹ theo phong cách đánh",
    icon: GitBranchIcon,
    cat: "Quyết định",
  },
  {
    id: "checklist-va-nguon",
    label: "3 quy tắc chuyển quỹ & nguồn",
    icon: BookOpenIcon,
    cat: "Thực hành & nguồn",
  },
];

const KEY_FACTS: readonly ArticleKeyFactItem[] = [
  {
    value: "$1,16M / $65,2K",
    label: "Payout on-chain 30N (GFT / TY)",
    tone: "accent",
  },
  {
    value: "$2.500 / $750",
    label: "Max DD thực trên TK $25K",
    tone: "default",
  },
  {
    value: "-$500 / 0%",
    label: "Goat Guard GFT vs. Daily TY",
    tone: "warning",
  },
  {
    value: "120s / 10s",
    label: "Ngưỡng giữ lệnh tối thiểu",
    tone: "default",
  },
  {
    value: "MT5 / Web",
    label: "Nền tảng & hỗ trợ EA/VPS",
    tone: "default",
  },
];

const COMPARE_25K_ROWS = [
  {
    metric: "Phí thi (niêm yết / giảm giá)",
    gft2Step: "~$158 (~$79, mã FIRSTGFT -50%)",
    gft1Step: "~$213 (~$149, mã FT30 -30%)",
    tyStd: "$49 ($0/tháng, $0 kích hoạt)",
    tyPrm: "$109 ($0/tháng, $0 kích hoạt)",
  },
  {
    metric: "Mục tiêu lợi nhuận",
    gft2Step: "Vòng 1: $2.000 (8%), Vòng 2: $1.500 (6%)",
    gft1Step: "Vòng 1: $2.500 (10%)",
    tyStd: "Vòng 1: $1.250 (5%)",
    tyPrm: "Vòng 1: $1.500 (6%)",
  },
  {
    metric: "Lỗ ngày (Daily DD)",
    gft2Step: "4% ($1.000, reset 17:00 EST)",
    gft1Step: "3% ($750, hoặc 2% lúc checkout)",
    tyStd: "Không có (0%)",
    tyPrm: "Không có (0%)",
  },
  {
    metric: "Lỗ tối đa (Max DD)",
    gft2Step: "10% Static ($2.500, sàn $22.500)",
    gft1Step: "6% Static ($1.500, sàn $23.500)",
    tyStd: "3% EoD Trailing ($750, khóa ở $25K)",
    tyPrm: "4% EoD Trailing ($1.000, khóa ở $25K)",
  },
  {
    metric: "Lỗ thả nổi (Floating)",
    gft2Step: "Goat Guard 2% (-$500) trên Funded",
    gft1Step: "Goat Guard 2% (-$500) trên Funded",
    tyStd: "Không (xét EoD 17:00 EST)",
    tyPrm: "Không (xét EoD 17:00 EST)",
  },
  {
    metric: "Đòn bẩy / Hợp đồng",
    gft2Step: "Eval FX 1:100, Vàng/Chỉ số 1:20; lên Funded giảm còn nửa",
    gft1Step: "Eval FX 1:100, Vàng/Chỉ số 1:20; lên Funded giảm còn nửa",
    tyStd: "Tối đa 1 Mini hoặc 10 Micros ($0 Swap)",
    tyPrm: "Tối đa 2 Minis hoặc 20 Micros ($0 Swap)",
  },
  {
    metric: "Ngày lãi tối thiểu",
    gft2Step: "3 ngày Eval; 4 ngày Funded (>=0,5%, $125)",
    gft1Step: "3 ngày Eval; 4 ngày Funded (>=0,5%, $125)",
    tyStd: "0 ngày Eval; 5 ngày Funded (>=0,3%, $75)",
    tyPrm: "Không yêu cầu ở cả Eval lẫn Funded",
  },
  {
    metric: "Consistency",
    gft2Step: "Không có",
    gft1Step: "Không có",
    tyStd: "< 40% ở Step 1; bỏ khi Funded",
    tyPrm: "< 51% ở Step 1; < 40% cộng dồn vĩnh viễn khi Funded",
  },
  {
    metric: "Chu kỳ & trần rút",
    gft2Step: "14 ngày; chia 80% (add-on 100%); 2 kỳ đầu trần 6% ($1.500)",
    gft1Step: "14 ngày; chia 80% (add-on 100%); 2 kỳ đầu trần 6% ($1.500)",
    tyStd: "10 ngày; rút 50% bậc 100/90%; trần $930 net",
    tyPrm: "10 ngày; rút 50% bậc 100/90%; trần $1.830 net",
  },
  {
    metric: "Mở rộng vốn",
    gft2Step: "Scaling Plan lên tới $2.000.000",
    gft1Step: "Scaling Plan lên tới $2.000.000",
    tyStd: "Sau 3 kỳ xét Move to Live (góp tối đa $375)",
    tyPrm: "Sau 3 kỳ xét Move to Live (góp tối đa $500)",
  },
];

type SimInstrumentId = "gold" | "nasdaq" | "sp500";
type SimRiskUsd = 75 | 125 | 200 | 250;

interface SimInstrumentConfig {
  id: SimInstrumentId;
  label: string;
  gftSymbol: string;
  tySymbol: string;
  slDescription: string;
  gftLotFormula: (risk: number) => string;
  tyMicroCount: (risk: number) => number;
  tyMicroRiskPerUnit: number;
  tyMiniWarning: string;
}

const SIM_INSTRUMENTS: Record<SimInstrumentId, SimInstrumentConfig> = {
  gold: {
    id: "gold",
    label: "Vàng (XAU / MGC)",
    gftSymbol: "XAUUSD (CFD, 1 lot = $100/giá)",
    tySymbol: "MGC Micro Gold ($10/ounce)",
    slDescription: "SL 10 giá (100 pips)",
    gftLotFormula: (risk) => `${(risk / 1000).toFixed(2)} lot`,
    tyMicroCount: (risk) => Math.max(1, Math.round(risk / 100)),
    tyMicroRiskPerUnit: 100,
    tyMiniWarning: "Tránh GC Mini: 1 GC với SL 10 giá lỗ $1.000, vượt $750 Max DD của TY Standard.",
  },
  nasdaq: {
    id: "nasdaq",
    label: "Nasdaq 100 (NAS100 / MNQ)",
    gftSymbol: "NAS100 (CFD, $1/điểm trên 1 lot)",
    tySymbol: "MNQ Micro Nasdaq ($2/điểm)",
    slDescription: "SL 25 điểm",
    gftLotFormula: (risk) => `${(risk / 25).toFixed(1)} lot ($1/pt)`,
    tyMicroCount: (risk) => Math.max(1, Math.round(risk / 50)),
    tyMicroRiskPerUnit: 50,
    tyMiniWarning: "Tránh NQ Mini: 1 NQ với SL 25 điểm lỗ $500, mất 67% Max DD chỉ sau 1 lệnh.",
  },
  sp500: {
    id: "sp500",
    label: "S&P 500 (US500 / MES)",
    gftSymbol: "US500 (CFD, $1/điểm trên 1 lot)",
    tySymbol: "MES Micro S&P 500 ($5/điểm)",
    slDescription: "SL 10 điểm",
    gftLotFormula: (risk) => `${(risk / 10).toFixed(1)} lot ($1/pt)`,
    tyMicroCount: (risk) => Math.max(1, Math.round(risk / 50)),
    tyMicroRiskPerUnit: 50,
    tyMiniWarning: "Tránh ES Mini: 1 ES với SL 10 điểm đã mất $500, chưa tới hai lệnh thua là cháy TY Standard.",
  },
};

const SIM_RISKS: SimRiskUsd[] = [75, 125, 200, 250];

const DECISION_MATRIX_ROWS = [
  {
    persona: "Scalper nhanh (< 2 phút/lệnh)",
    winner: "TradersYard $25K",
    reason: "GFT Funded xóa lãi lệnh dưới 120 giây (lệnh thua vẫn tính). TradersYard chỉ đặt trần 30% cho lệnh dưới 10 giây.",
  },
  {
    persona: "Swing H4/D1 qua cuối tuần",
    winner: "GFT $25K",
    reason: "GFT cho giữ qua đêm và cuối tuần (tránh mở 3h cuối T6, đóng 3h đầu T2). TradersYard cấm giữ qua đêm Futures.",
  },
  {
    persona: "Day trader phiên Mỹ (MNQ/MES/MGC)",
    winner: "TradersYard Standard",
    reason: "Phí $49, thi 1 vòng 5%, 0% Daily DD, khớp tập trung trên CME và không có Goat Guard.",
  },
  {
    persona: "Dùng MT5, EA tự viết & VPS",
    winner: "GFT $25K",
    reason: "GFT hỗ trợ MT5/cTrader/TradeLocker và EA riêng. TradersYard dùng WebTrader/App nội bộ, cấm VPN/VPS.",
  },
  {
    persona: "Đánh tin tức & nhiều lệnh cùng lúc",
    winner: "GFT $25K (size nhỏ)",
    reason: "GFT cho đánh tin (trần lãi 1% = $250/sự kiện), Max DD $2.500 nhưng tổng lỗ thả nổi không chạm -$500. TradersYard cấm tin -10/+5 phút.",
  },
  {
    persona: "Ưu tiên lịch sử chi trả dài hạn",
    winner: "GFT $25K",
    reason: "GFT đạt Payout Score 94/100 ($1,16M/30N), Trustpilot 4,8 sao. TradersYard đạt 74/100 và Trustpilot đang tạm đình chỉ.",
  },
];

const SOURCES = [
  {
    source: "Goat Funded Trader HelpCenter",
    date: "02/12/2026",
    note: "help.goatfundedtrader.com: 2-Step GOAT, 1-Step, Instant Daily, 2-Step Premium, Goat Guard (2% / 1% Floating), Leverage (1:100 -> 1:50 Funded).",
  },
  {
    source: "TradersYard Rules & HelpCenter",
    date: "11/2026",
    note: "tradersyard.com/rules (Standard & Premium $25K–$150K, EoD Trailing 3–4%, 50% Carry-Forward, Move to Live) và Country Restrictions (02/11/2026).",
  },
  {
    source: "FundedTrading Reviews & Trackers",
    date: "Q3–Q4/2026",
    note: "GFT (8,2/10, Payout Score 94, $1,16M/30N) và TradersYard (8,5/10, Payout Score 74, $65,2K/30N), chi tiết rule dưới 120s và phí.",
  },
  {
    source: "PropTradingVibes / ProEA / PropFirmsRadar",
    date: "09–10/2026",
    note: "Giá niêm yết $25K GFT 2-Step GOAT (~$158), trần 6% ở 2 lần rút đầu của GFT, cảnh báo Trustpilot của TradersYard.",
  },
];

export function GftVsTradersyard25kArticle() {
  const [instrument, setInstrument] = useState<SimInstrumentId>("gold");
  const [riskUsd, setRiskUsd] = useState<SimRiskUsd>(125);

  const inst = SIM_INSTRUMENTS[instrument];
  const gftLots = inst.gftLotFormula(riskUsd);
  const tyMicros = inst.tyMicroCount(riskUsd);
  const tyActualRisk = tyMicros * inst.tyMicroRiskPerUnit;
  const gftMaxLossTrades = (2500 / riskUsd).toFixed(1);
  const gftGoatGuardTrades = (500 / riskUsd).toFixed(1);
  const tyStdTrades = (750 / tyActualRisk).toFixed(1);
  const tyPrmTrades = (1000 / tyActualRisk).toFixed(1);
  const gftPassTradesRr2 = Math.ceil(2000 / (riskUsd * 2));
  const tyPassTradesRr2 = Math.ceil(1250 / (tyActualRisk * 2));

  return (
    <BlogArticleShell
      sections={SECTIONS}
      themeColor="amber"
      readTime="9 phút đọc"
    >
      <ArticleEpigraph
        kicker="SO SÁNH QUỸ PROP, TÀI KHOẢN $25.000"
        quote="Cùng bỏ tiền mua gói $25.000, nhưng hai quỹ mở ra hai sân chơi khác hẳn. GFT cho đệm lỗ $2.500 kèm Goat Guard -$500 và buộc giữ lệnh trên 2 phút; TradersYard chỉ cấp $750 đệm EoD trên CME nhưng bỏ hẳn Daily Drawdown."
        author="Charterm Research Desk, GFT CFD vs. TradersYard Futures"
        themeColor="amber"
      />

      <ArticleKeyFacts items={KEY_FACTS} className="my-6" />

      <ArticleSection
        id="tong-quan-hai-quy"
        title="Tổng quan: CFD vs. CME Futures"
        subtitle="Hai quỹ chạy trên hai cơ chế khớp lệnh khác nhau, nên cách đặt lệnh cũng cần tách riêng."
        icon={ScaleIcon}
      >
        <ArticleParagraph>
          Đặt Goat Funded Trader (GFT) cạnh TradersYard thực ra là cân nhắc giữa hai cách chơi: đánh CFD đa tài sản với đệm lỗ rộng, hay đánh hợp đồng tương lai CME có phí giao dịch thấp.
        </ArticleParagraph>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 my-4">
          <ArticleCard variant="amber" className="p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="font-serif text-lg font-semibold text-foreground">
                Goat Funded Trader (GFT)
              </div>
              <Badge variant="warning" size="sm" className="font-mono">CFD</Badge>
            </div>
            <ArticleList spacing="tight" className="text-xs sm:text-sm">
              <li>Thành lập cuối 2022–2023 bởi CEO Dalla Torre Edoardo, điều hành tại Las Palmas (Tây Ban Nha) qua Wishes Tower International Ltd (Hong Kong <code>76428795</code>) và Goat Funded LTD (Saint Lucia <code>2025-00240</code>).</li>
              <li>Hơn 250.000 trader, tổng chi trả $20M–$30M+. FundedTrading ghi nhận Payout Score 94/100 với <strong>$1.160.018</strong> qua 1.825 lệnh rút trong 30 ngày ($3.328.707 trong 90 ngày).</li>
              <li>Cam kết duyệt payout trong 2 ngày làm việc (chậm thưởng $1.000). Bài này đối chiếu dòng GFT CFD với TradersYard Futures, không tính nhánh Goat Funded Futures.</li>
            </ArticleList>
          </ArticleCard>

          <ArticleCard variant="emerald" className="p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="font-serif text-lg font-semibold text-foreground">
                TradersYard (tradersyard.com)
              </div>
              <Badge variant="success" size="sm" className="font-mono">CME Futures</Badge>
            </div>
            <ArticleList spacing="tight" className="text-xs sm:text-sm">
              <li>Pháp nhân EU TradersYard GmbH (<code>FN 543439a</code>, Vienna, Áo) do CEO Manuel Sonnleithner (AgenaTrader) sáng lập, có Andromeda Capital Partners Suisse AG (Ingmar Mattus, đồng sáng lập Tickmill) hậu thuẫn.</li>
              <li>Sau 30/09/2026, quỹ đóng mảng FX/CFD để chỉ chạy CME Futures với giấy phép dữ liệu trực tiếp $117.120/năm.</li>
              <li>FundedTrading chấm 8,5/10, Payout Score 74/100 ($65.209 qua 39 giao dịch on-chain trong 30 ngày). Nhánh Futures mới chạy từ 01/2026 và Trustpilot đang tạm đình chỉ xếp hạng (69 review).</li>
            </ArticleList>
          </ArticleCard>
        </div>
      </ArticleSection>

      <ArticleSection
        id="bang-thong-so-25k"
        title="Bảng thông số 4 gói $25.000"
        subtitle="Đối chiếu phí thi, mục tiêu, giới hạn lỗ và điều kiện rút của GFT (2-Step GOAT, 1-Step) với TradersYard (Standard, Premium)."
        icon={BarChart3Icon}
      >
        <ArticleParagraph>
          Bảng dưới đặt bốn gói $25.000 cạnh nhau. Đừng chỉ nhìn giá thi: ba chỗ quyết định cách đánh nằm ở Max DD, Goat Guard và tần suất rút tiền.
        </ArticleParagraph>

        <ArticleCard className="p-0 overflow-hidden">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Tiêu chí ($25.000)</Table.Head>
                <Table.Head>GFT 2-Step GOAT</Table.Head>
                <Table.Head>GFT 1-Step</Table.Head>
                <Table.Head>TY Standard</Table.Head>
                <Table.Head>TY Premium</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {COMPARE_25K_ROWS.map((row) => (
                <Table.Row key={row.metric}>
                  <Table.Cell className="font-semibold text-foreground">{row.metric}</Table.Cell>
                  <Table.Cell className="text-xs">{row.gft2Step}</Table.Cell>
                  <Table.Cell className="text-xs">{row.gft1Step}</Table.Cell>
                  <Table.Cell className="text-xs text-primary font-medium">{row.tyStd}</Table.Cell>
                  <Table.Cell className="text-xs">{row.tyPrm}</Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        </ArticleCard>

        <GftTradersyard25kRiskChart />

        <ArticleImage
          src="/images/blog/so-sanh-gft-goat-funded-trader-va-tradersyard-tai-khoan-25k/so-sanh-von-rui-ro-25k.png"
          alt="So sánh định lượng vốn rủi ro thực tế, mục tiêu vòng 1 và phân bổ payout +$2.000 trên tài khoản $25.000 giữa GFT và TradersYard"
          caption="GFT 2-Step GOAT cấp Max DD $2.500 (gấp 3,3 lần mức $750 của TradersYard Standard), nhưng thêm Vòng 2 và Goat Guard -$500. Biểu đồ bên phải tính số tiền thực nhận khi lãi +$2.000 trong một chu kỳ rút Funded."
        />
      </ArticleSection>

      <ArticleDivider />

      <ArticleSection
        id="bo-mo-phong-sizing-25k"
        title="Mô phỏng vào lệnh $25.000"
        subtitle="Chọn mã giao dịch và mức rủi ro USD để xem khối lượng lot, số hợp đồng Micro và số lệnh thua chịu được."
        icon={CalculatorIcon}
      >
        <ArticleParagraph>
          Cùng một mức cắt lỗ tính bằng USD, TradersYard chạm trần Max DD nhanh hơn nhiều vì đệm chỉ có $750 hoặc $1.000. Chọn mã và mức rủi ro bên dưới để tự kiểm tra.
        </ArticleParagraph>

        <ArticleCard variant="amber" className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-subtle pb-4">
            <div>
              <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-muted-foreground">
                Mô phỏng sizing, Tài khoản $25.000
              </div>
              <h4 className="font-serif text-lg font-semibold text-foreground mt-1">
                {inst.label} ({inst.slDescription})
              </h4>
            </div>
            <Badge variant="warning" size="sm" className="font-mono">
              Rủi ro: {`$${riskUsd}`}/lệnh
            </Badge>
          </div>

          <div className="space-y-3">
            <div className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
              1. Chọn thị trường
            </div>
            <div className="flex flex-wrap gap-2">
              {(Object.keys(SIM_INSTRUMENTS) as SimInstrumentId[]).map((id) => (
                <Button
                  key={id}
                  size="xs"
                  variant={instrument === id ? "default" : "outline"}
                  onClick={() => setInstrument(id)}
                >
                  {SIM_INSTRUMENTS[id].label}
                </Button>
              ))}
            </div>

            <div className="text-xs font-mono uppercase tracking-wider text-muted-foreground pt-1">
              2. Chọn mức cắt lỗ (USD/lệnh)
            </div>
            <div className="flex flex-wrap gap-2">
              {SIM_RISKS.map((val) => (
                <Button
                  key={val}
                  size="xs"
                  variant={riskUsd === val ? "default" : "outline"}
                  onClick={() => setRiskUsd(val)}
                >
                  <span className="font-mono">${val} / lệnh</span>
                </Button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-xl border border-border bg-background/60 p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-serif font-semibold text-foreground">GFT $25K (2-Step GOAT)</span>
                <Badge variant="warning" size="sm" className="font-mono">Max DD $2.500</Badge>
              </div>
              <div className="text-xs text-muted-foreground font-mono">{inst.gftSymbol}</div>
              <div className="grid grid-cols-2 gap-2 pt-1 text-xs">
                <div className="rounded-lg border border-border p-2.5">
                  <div className="text-muted-foreground">Khối lượng</div>
                  <div className="font-mono text-sm font-bold text-foreground mt-0.5 tabular-nums">{gftLots}</div>
                </div>
                <div className="rounded-lg border border-border p-2.5">
                  <div className="text-muted-foreground">Chịu thua (Max DD)</div>
                  <div className="font-mono text-sm font-bold text-bull mt-0.5 tabular-nums">{gftMaxLossTrades} lệnh</div>
                </div>
                <div className="rounded-lg border border-border p-2.5">
                  <div className="text-muted-foreground">Chạm Goat Guard (-$500)</div>
                  <div className="font-mono text-sm font-bold text-warn mt-0.5 tabular-nums">{gftGoatGuardTrades} lệnh âm</div>
                </div>
                <div className="rounded-lg border border-border p-2.5">
                  <div className="text-muted-foreground">Đạt V1 ($2K, R:R 1:2)</div>
                  <div className="font-mono text-sm font-bold text-foreground mt-0.5 tabular-nums">{gftPassTradesRr2} lệnh thắng</div>
                </div>
              </div>
              <p className="text-xs text-muted-foreground leading-relaxed pt-1">
                Lên Funded, GFT giảm nửa đòn bẩy (Vàng và Chỉ số từ 1:20 về 1:10), xóa lãi lệnh đóng dưới 120 giây và yêu cầu 4 ngày lãi từ $125 trở lên (0,5%) mới mở nút rút.
              </p>
            </div>

            <div className="rounded-xl border border-border bg-background/60 p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-serif font-semibold text-foreground">TradersYard $25K (Std / Prm)</span>
                <Badge variant="success" size="sm" className="font-mono">EoD $750 / $1.000</Badge>
              </div>
              <div className="text-xs text-muted-foreground font-mono">{inst.tySymbol}</div>
              <div className="grid grid-cols-2 gap-2 pt-1 text-xs">
                <div className="rounded-lg border border-border p-2.5">
                  <div className="text-muted-foreground">Số Micros</div>
                  <div className="font-mono text-sm font-bold text-primary mt-0.5 tabular-nums">
                    {tyMicros} Micro (${tyActualRisk})
                  </div>
                </div>
                <div className="rounded-lg border border-border p-2.5">
                  <div className="text-muted-foreground">Chịu thua (Std / Prm)</div>
                  <div className="font-mono text-sm font-bold text-bear mt-0.5 tabular-nums">
                    {tyStdTrades} / {tyPrmTrades} lệnh
                  </div>
                </div>
                <div className="rounded-lg border border-border p-2.5">
                  <div className="text-muted-foreground">Daily DD &amp; Goat Guard</div>
                  <div className="font-mono text-sm font-bold text-bull mt-0.5">0% (Không có)</div>
                </div>
                <div className="rounded-lg border border-border p-2.5">
                  <div className="text-muted-foreground">Đạt V1 ($1,25K, R:R 1:2)</div>
                  <div className="font-mono text-sm font-bold text-foreground mt-0.5 tabular-nums">{tyPassTradesRr2} lệnh thắng</div>
                </div>
              </div>
              <p className="text-xs text-warn leading-relaxed pt-1">
                {inst.tyMiniWarning}
              </p>
            </div>
          </div>
        </ArticleCard>
      </ArticleSection>

      <ArticleSection
        id="khac-biet-quan-tri-rui-ro"
        title="Sức chịu lỗ, đòn bẩy & Goat Guard"
        subtitle="Hai điểm rủi ro toán học khiến trader quen đánh GFT dễ mất tài khoản TradersYard ngay tuần đầu, và ngược lại."
        icon={ShieldAlertIcon}
      >
        <ArticleSubheading
          badge="4.1"
          title="Đệm lỗ $2.500 vs. $750 và đòn bẩy GFT giảm một nửa"
        />

        <ArticleParagraph>
          Cùng đặt $150 rủi ro mỗi lệnh, GFT 2-Step GOAT ($2.500 Static DD) chịu được 16,7 lệnh thua liên tiếp, còn TradersYard Standard ($750 EoD) chỉ chịu nổi 5 lệnh. Sang TradersYard $25K, bạn phải hạ rủi ro xuống $50–$75 một lệnh và chỉ nên đánh Micro (<code>MGC</code>, <code>MNQ</code>, <code>MES</code>).
        </ArticleParagraph>

        <ArticleList spacing="tight">
          <li>GFT cắt đòn bẩy xuống một nửa khi lên Funded: Forex từ <code>1:100</code> còn <code>1:50</code>, Vàng và Chỉ số từ <code>1:20</code> còn <code>1:10</code>.</li>
          <li>Trên tài khoản $25K Funded, đòn bẩy 1:10 cho sức mua danh nghĩa $250.000. Ở vùng giá Vàng $2.650–$4.000/oz, trần mở lệnh rơi vào khoảng 0,6–0,9 lot XAUUSD.</li>
          <li>TradersYard không giới hạn bằng tỷ lệ đòn bẩy mà khóa cứng số hợp đồng: tối đa 1 Mini hoặc 10 Micros (Standard), 2 Minis hoặc 20 Micros (Premium).</li>
        </ArticleList>

        <ArticleSubheading
          badge="4.2"
          title="Goat Guard (-$500) vs. 0% Daily Drawdown"
        />

        <ArticleCallout
          variant="warning"
          title="Cơ chế Goat Guard trên GFT Funded $25K"
          icon={AlertTriangleIcon}
        >
          GFT theo dõi tổng lỗ thả nổi trên các gói Funded (trừ gói Instant và Pay Later). Khi tổng âm chạm <strong>2% (-$500)</strong>, lần đầu lệnh có thể bị cắt kèm cảnh báo và tỷ lệ chia rớt từ 80% xuống 50%; lần thứ hai tài khoản bị khóa. Nếu mua tùy chọn 1% Floating Loss Limit để giảm phí thi, ngưỡng hạ còn -$250 và khóa ngay lần đầu. TradersYard không có Goat Guard lẫn Daily DD, quỹ chỉ kiểm tra sàn EoD lúc 17:00 EST.
        </ArticleCallout>
      </ArticleSection>

      <ArticleSection
        id="khac-biet-thoi-gian-va-tin-tuc"
        title="Giữ lệnh, tin mạnh & qua tuần"
        subtitle="Cùng một setup vào lệnh có thể hợp lệ ở quỹ này nhưng bị xóa lãi ở quỹ kia."
        icon={ClockIcon}
      >
        <ArticleImage
          src="/images/blog/so-sanh-gft-goat-funded-trader-va-tradersyard-tai-khoan-25k/kich-ban-lenh-25k-xau-mnq.png"
          alt="So sánh tuổi thọ lệnh và độ tương thích theo phong cách giao dịch trên tài khoản $25.000 giữa GFT và TradersYard"
          caption="Bên trái: để chịu 10 lệnh thua liên tiếp, TradersYard đòi hỏi rủi ro quanh $75/lệnh; GFT cần lưu ý ngưỡng Goat Guard -$500. Bên phải: điểm tương thích cho 5 phong cách giao dịch."
        />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 my-4">
          <ArticleCard className="p-4 sm:p-5 space-y-2.5">
            <div className="font-serif font-semibold text-foreground">
              Giữ lệnh tối thiểu: 120 giây vs. 10 giây
            </div>
            <ArticleList spacing="tight" className="text-xs sm:text-sm">
              <li>GFT Funded xóa lãi mọi lệnh đóng dưới <strong>120 giây</strong> (2 phút), nhưng vẫn trừ tiền lệnh thua dưới 120 giây.</li>
              <li>TradersYard chỉ giới hạn lệnh đóng dưới 10 giây (trần 30% tổng lãi); lệnh scalp từ 15 giây đến 2 phút hợp lệ bình thường.</li>
            </ArticleList>
          </ArticleCard>

          <ArticleCard className="p-4 sm:p-5 space-y-2.5">
            <div className="font-serif font-semibold text-foreground">
              Tin mạnh &amp; giữ qua đêm/cuối tuần
            </div>
            <ArticleList spacing="tight" className="text-xs sm:text-sm">
              <li>GFT cho giữ qua đêm và cuối tuần (tránh mở 3h cuối T6, đóng 3h đầu T2), cho đánh tin với trần lãi 1% ($250) trong khung ±5 phút.</li>
              <li>TradersYard cấm giữ qua đêm/cuối tuần và cấm đánh tin -10/+5 phút trên Funded (SL và TP không khớp trong khung giờ đó).</li>
            </ArticleList>
          </ArticleCard>
        </div>
      </ArticleSection>

      <ArticleSection
        id="dong-tien-payout-3-chu-ky"
        title="Dòng tiền payout 3 chu kỳ"
        subtitle="Ước tính tiền thực nhận sau 30–42 ngày nếu bạn kiếm đều +$1.500 mỗi chu kỳ trên TK $25.000 Funded."
        icon={CoinsIcon}
      >
        <ArticleParagraph>
          Tỷ lệ chia 100% ($300 đầu) rồi 90% của TradersYard trông cao hơn mức 80% bên GFT. Tuy nhiên tiền thực nhận về ví còn chịu cơ chế giữ lại 50% Carry-Forward và trần rút từng kỳ.
        </ArticleParagraph>

        <GftTradersyard25kPayoutChart />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 my-4">
          <ArticleCard variant="amber" className="p-4 sm:p-5 space-y-2.5">
            <div className="font-serif font-semibold text-foreground">
              GFT $25K (14 ngày, Scaling $2M)
            </div>
            <ArticleList spacing="tight" className="text-xs sm:text-sm">
              <li>Hai kỳ đầu có trần 6% ($1.500): lãi $1.500 với chia 80% bạn thực nhận <strong>$1.200</strong> (hoặc $1.500 nếu mua add-on 100%).</li>
              <li>Từ kỳ 3 quỹ bỏ trần 6%, mở đường lên Scaling Plan $2.000.000 (trần lãi ngày $3.000, yêu cầu 4 ngày lãi &gt;= $125 mỗi kỳ).</li>
              <li>Sau 42 ngày (3 kỳ × 14 ngày), tổng thực nhận đạt <strong>$3.600</strong>.</li>
            </ArticleList>
          </ArticleCard>

          <ArticleCard variant="emerald" className="p-4 sm:p-5 space-y-2.5">
            <div className="font-serif font-semibold text-foreground">
              TradersYard $25K (10 ngày, Move to Live)
            </div>
            <ArticleList spacing="tight" className="text-xs sm:text-sm">
              <li>Kỳ 1 rút 50% của $1.500 ($750), thực nhận <strong>$705</strong> (94% số rút) và để lại $750 làm đệm.</li>
              <li>Standard trần $930 net mỗi kỳ (3 kỳ = <strong>$2.565 net</strong> sau 30 ngày). Premium trần $1.830 net mỗi kỳ (3 kỳ = <strong>$2.961 net</strong>).</li>
              <li>Hết kỳ 3 (ngày 30), tài khoản vào diện xét Move to Live (góp tối đa $375 Standard hoặc $500 Premium, sau đó rút ngày không trần 90/10).</li>
            </ArticleList>
          </ArticleCard>
        </div>
      </ArticleSection>

      <ArticleSection
        id="ma-tran-chon-quy"
        title="Chọn quỹ theo phong cách đánh"
        subtitle="Ưu tiên quỹ khớp với thói quen giữ lệnh và công cụ bạn dùng hàng ngày thay vì chạy theo mã giảm giá."
        icon={GitBranchIcon}
      >
        <ArticleParagraph>
          Bảng dưới tóm tắt quỹ phù hợp nhất cho từng kiểu giao dịch phổ biến ở mức vốn $25.000.
        </ArticleParagraph>

        <ArticleCard className="p-0 overflow-hidden">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Phong cách trader</Table.Head>
                <Table.Head>Quỹ phù hợp</Table.Head>
                <Table.Head>Lý do chính</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {DECISION_MATRIX_ROWS.map((row) => (
                <Table.Row key={row.persona}>
                  <Table.Cell className="font-semibold text-foreground">{row.persona}</Table.Cell>
                  <Table.Cell className="font-mono text-xs font-semibold text-primary whitespace-nowrap">{row.winner}</Table.Cell>
                  <Table.Cell className="text-xs sm:text-sm text-muted-foreground">{row.reason}</Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        </ArticleCard>
      </ArticleSection>

      <ArticleDivider />

      <ArticleSection
        id="checklist-va-nguon"
        title="3 quy tắc chuyển quỹ & nguồn"
        subtitle="Ghi nhớ ba điểm này nếu bạn đánh song song hoặc chuyển từ quỹ này sang quỹ kia ở cỡ vốn $25.000."
        icon={BookOpenIcon}
      >
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <ArticlePillarCard
            pillarNumber={1}
            title="Tính rủi ro theo Max DD"
            badgeColor="amber"
          >
            GFT 2-Step GOAT ($2.500 DD) chịu được $125–$150/lệnh nếu tổng âm thả nổi dưới -$500. Sang TradersYard Standard ($750 DD), hạ về $50–$75/lệnh bằng 1 MGC hoặc 1–2 MNQ.
          </ArticlePillarCard>

          <ArticlePillarCard
            pillarNumber={2}
            title="Tách luật 120s và 17:00 EST"
            badgeColor="emerald"
          >
            Đừng chốt tay trong 45 giây trên GFT Funded kẻo mất lãi kỳ rút. Trên TradersYard, đóng lệnh trước 16:55 EST và tắt VPN/VPS.
          </ArticlePillarCard>

          <ArticlePillarCard
            pillarNumber={3}
            title="Test thực tế bằng phí $49–$79"
            badgeColor="blue"
          >
            GFT (FIRSTGFT ~$79) và TradersYard Standard ($49) đều có phí vào cửa thấp ở size $25K. Dùng lượt thi đầu để kiểm tra trượt giá và tốc độ payout trước khi nâng size.
          </ArticlePillarCard>
        </div>

        <ArticleQuote
          quote="GFT $25K ăn điểm ở đệm lỗ rộng, cho giữ swing qua tuần và lịch sử trả $1,16M mỗi tháng. TradersYard $25K hấp dẫn nhờ giá thi $49, không có Daily DD và sổ lệnh CME. Chọn ngược với thói quen giữ lệnh mới là chỗ dễ mất tiền nhất."
          context="Charterm Research Desk, GFT vs. TradersYard ($25K)"
        />

        <ArticleParagraph>
          Tóm lại: hãy chọn <strong>GFT 2-Step GOAT</strong> nếu bạn đánh swing, đánh tin hoặc dùng MT5 kèm EA (nhớ canh Goat Guard -$500 và giữ lệnh trên 120 giây). Hãy chọn <strong>TradersYard $25K Standard</strong> nếu bạn đánh trong ngày trên CME Micros với phí $49 và không muốn dính Daily DD (nhớ tắt VPN/VPS và đứng ngoài khi ra tin đỏ).
        </ArticleParagraph>

        <ArticleSubheading
          badge="8.1"
          title="Nguồn tư liệu kiểm chứng (Q4/2026)"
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
