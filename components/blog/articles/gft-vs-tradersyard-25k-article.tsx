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
import { GftTradersyard25kPayoutChart } from "../diagrams/charts/gft-tradersyard-25k-payout-chart";
import { GftTradersyard25kRiskChart } from "../diagrams/charts/gft-tradersyard-25k-risk-chart";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { Table } from "@/components/panelui/table";

const SECTIONS: BlogSectionItem[] = [
  {
    id: "tong-quan-hai-quy",
    label: "GFT vs. TradersYard: Hai trường phái đối nghịch (CFD Đa tài sản vs. 100% CME Futures)",
    icon: ScaleIcon,
    cat: "Bức tranh tổng thể",
  },
  {
    id: "bang-thong-so-25k",
    label: "Đặt lên bàn cân 4 gói tài khoản $25.000: Phí thi, Mục tiêu, Drawdown & Điều kiện rút",
    icon: BarChart3Icon,
    cat: "Thông số $25K",
  },
  {
    id: "bo-mo-phong-sizing-25k",
    label: "Bộ mô phỏng thực chiến trên cùng tài khoản $25.000: Chọn mã, mức rủi ro & đo tuổi thọ lệnh",
    icon: CalculatorIcon,
    cat: "Mô phỏng vào lệnh",
  },
  {
    id: "khac-biet-quan-tri-rui-ro",
    label: "Khác biệt #1 & #2 khi giao dịch: Sức chịu lỗ thực, Đòn bẩy giảm nửa & Cạm bẫy Goat Guard",
    icon: ShieldAlertIcon,
    cat: "Quản trị rủi ro",
  },
  {
    id: "khac-biet-thoi-gian-va-tin-tuc",
    label: "Khác biệt #3 & #4: Luật giữ lệnh 120 giây vs. 10 giây, Tin mạnh & Swing qua cuối tuần",
    icon: ClockIcon,
    cat: "Thời gian & Tin tức",
  },
  {
    id: "dong-tien-payout-3-chu-ky",
    label: "Khác biệt #5: Dòng tiền rút thưởng qua 3 chu kỳ trên TK $25K (Scaling $2M vs. Move to Live)",
    icon: CoinsIcon,
    cat: "Dòng tiền Payout",
  },
  {
    id: "ma-tran-chon-quy",
    label: "Ma trận quyết định: Trader nào nên chọn GFT $25K, ai nên chọn TradersYard $25K?",
    icon: GitBranchIcon,
    cat: "Định vị phong cách",
  },
  {
    id: "checklist-va-nguon",
    label: "3 quy tắc chuyển đổi không bị sốc luật & Nguồn tư liệu kiểm chứng (Q4/2026)",
    icon: BookOpenIcon,
    cat: "Thực chiến & Nguồn",
  },
];

/* ------------------------------------------------------------------ */
/* Verified Data Constants (GFT & TradersYard Q4/2026)                */
/* ------------------------------------------------------------------ */

const KPI_COMPARE_CARDS = [
  {
    value: "$1,16M vs. $65,2K",
    label: "Payout ví on-chain 30 ngày (FundedTrading): GFT (1.825 lệnh · Score 94) vs. TradersYard (39 lệnh · Score 74)",
  },
  {
    value: "$2.500 vs. $750",
    label: "Max Drawdown thực trên TK $25K: GFT 2-Step GOAT (10% Static) vs. TradersYard Standard (3% EoD)",
  },
  {
    value: "-$500 vs. 0% Daily",
    label: "Ràng buộc trong ngày: GFT dính Daily 4% + Goat Guard (-$500 floating) vs. TradersYard 0% Daily DD",
  },
  {
    value: "<120s vs. <10s",
    label: "Luật giữ lệnh tối thiểu: GFT Funded xóa lãi lệnh đóng dưới 2 phút vs. TradersYard trần 30% cho lệnh <10s",
  },
  {
    value: "MT5 vs. WebTrader",
    label: "Nền tảng: GFT hỗ trợ MT5/cTrader/TradeLocker + EA riêng vs. TradersYard WebTrader/App (cấm VPN/VPS)",
  },
];

const COMPARE_25K_ROWS = [
  {
    metric: "Phí thi 1 lần (Chưa / Có mã giảm)",
    gft2Step: "~$158 (~$79 với code FIRSTGFT -50%)",
    gft1Step: "~$213 (~$149 với code FT30 -30%)",
    tyStd: "$49 ($0/tháng · $0 kích hoạt)",
    tyPrm: "$109 ($0/tháng · $0 kích hoạt)",
  },
  {
    metric: "Mục tiêu lợi nhuận (Target)",
    gft2Step: "V1: $2.000 (8%) · V2: $1.500 (6%)",
    gft1Step: "V1: $2.500 (10%)",
    tyStd: "V1: $1.250 (5%)",
    tyPrm: "V1: $1.500 (6%)",
  },
  {
    metric: "Giới hạn lỗ ngày (Daily DD)",
    gft2Step: "4% ($1.000 · reset 17:00 EST)",
    gft1Step: "3% ($750 · hoặc 2% lúc checkout)",
    tyStd: "Không có (0% Daily DD)",
    tyPrm: "Không có (0% Daily DD)",
  },
  {
    metric: "Hạn mức lỗ tối đa (Max DD)",
    gft2Step: "10% Static ($2.500 · sàn $22.500)",
    gft1Step: "6% Static ($1.500 · sàn $23.500)",
    tyStd: "3% EoD Trailing ($750 · khóa tại $25K)",
    tyPrm: "4% EoD Trailing ($1.000 · khóa tại $25K)",
  },
  {
    metric: "Giới hạn lỗ thả nổi (Floating)",
    gft2Step: "Goat Guard 2% (-$500) trên Funded",
    gft1Step: "Goat Guard 2% (-$500) trên Funded",
    tyStd: "Không (chỉ kiểm tra Max EoD 17:00 EST)",
    tyPrm: "Không (chỉ kiểm tra Max EoD 17:00 EST)",
  },
  {
    metric: "Đòn bẩy / Hợp đồng tối đa",
    gft2Step: "Eval FX 1:100, Vàng/Idx 1:20 · Funded giảm 50%",
    gft1Step: "Eval FX 1:100, Vàng/Idx 1:20 · Funded giảm 50%",
    tyStd: "Tối đa 1 Mini / 10 Micros ($0 Swap)",
    tyPrm: "Tối đa 2 Minis / 20 Micros ($0 Swap)",
  },
  {
    metric: "Ngày lãi tối thiểu (Min Days)",
    gft2Step: "3N (Eval) · 4N (>=0,5% = $125/ngày) trên Funded",
    gft1Step: "3N (Eval) · 4N (>=0,5% = $125/ngày) trên Funded",
    tyStd: "0N (Eval) · 5N (>=0,3% = $75/ngày) trên Funded",
    tyPrm: "0N (Eval) · 0N (Funded)",
  },
  {
    metric: "Luật Consistency",
    gft2Step: "Không có",
    gft1Step: "Không có",
    tyStd: "< 40% ở Step 1 · Không có ở Funded",
    tyPrm: "< 51% ở Step 1 · < 40% cộng dồn vĩnh viễn ở Funded",
  },
  {
    metric: "Chu kỳ & Trần rút Funded",
    gft2Step: "14 ngày · Chia 80% (add-on 100%) · 2 lần đầu trần 6% ($1.500)",
    gft1Step: "14 ngày · Chia 80% (add-on 100%) · 2 lần đầu trần 6% ($1.500)",
    tyStd: "10 ngày · Rút 50% tích lũy · Chia 100/90% · Trần $930 net",
    tyPrm: "10 ngày · Rút 50% tích lũy · Chia 100/90% · Trần $1.830 net",
  },
  {
    metric: "Lộ trình mở rộng dài hạn",
    gft2Step: "Scaling Plan lên tới $2.000.000",
    gft1Step: "Scaling Plan lên tới $2.000.000",
    tyStd: "Không Scaling · Đủ 3 lần rút xét Move to Live (góp tối đa $375)",
    tyPrm: "Không Scaling · Đủ 3 lần rút xét Move to Live (góp tối đa $500)",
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
    gftSymbol: "XAUUSD (CFD · 1 lot = $100/giá)",
    tySymbol: "MGC Micro Gold ($10/ounce)",
    slDescription: "Stoploss chuẩn 10 giá (100 pips)",
    gftLotFormula: (risk) => `${(risk / 1000).toFixed(2)} lot`,
    tyMicroCount: (risk) => Math.max(1, Math.round(risk / 100)),
    tyMicroRiskPerUnit: 100,
    tyMiniWarning: "Không thể đánh GC Mini (1 GC SL 10 giá = $1.000 > $750 Max DD của TY Standard!)",
  },
  nasdaq: {
    id: "nasdaq",
    label: "Nasdaq 100 (NAS100 / MNQ)",
    gftSymbol: "NAS100 (CFD · $1/điểm trên 1 lot chuẩn)",
    tySymbol: "MNQ Micro Nasdaq ($2/điểm)",
    slDescription: "Stoploss chuẩn 25 điểm",
    gftLotFormula: (risk) => `${(risk / 25).toFixed(1)} lot (theo $1/pt)`,
    tyMicroCount: (risk) => Math.max(1, Math.round(risk / 50)),
    tyMicroRiskPerUnit: 50,
    tyMiniWarning: "Không nên vào NQ Mini (1 NQ SL 25 điểm = $500, chạm 67% Max DD chỉ sau 1 lệnh thua!)",
  },
  sp500: {
    id: "sp500",
    label: "S&P 500 (US500 / MES)",
    gftSymbol: "US500 (CFD · $1/điểm trên 1 lot chuẩn)",
    tySymbol: "MES Micro S&P 500 ($5/điểm)",
    slDescription: "Stoploss chuẩn 10 điểm",
    gftLotFormula: (risk) => `${(risk / 10).toFixed(1)} lot (theo $1/pt)`,
    tyMicroCount: (risk) => Math.max(1, Math.round(risk / 50)),
    tyMicroRiskPerUnit: 50,
    tyMiniWarning: "Tuyệt đối tránh ES Mini (1 ES SL 10 điểm = $500 -> tối đa 1,5 lệnh thua là cháy TY Standard)",
  },
};

const SIM_RISKS: SimRiskUsd[] = [75, 125, 200, 250];

const DECISION_MATRIX_ROWS = [
  {
    persona: "Scalper nhanh (< 2 phút / lệnh)",
    winner: "TradersYard $25K",
    reason: "GFT Funded xóa toàn bộ lãi lệnh dưới 120 giây (nhưng vẫn tính lệnh thua). TradersYard cho giữ trên 10 giây thoải mái (dưới 10s chỉ bị trần 30% tổng lãi).",
  },
  {
    persona: "Swing Trader giữ lệnh H4/D1 qua tuần",
    winner: "GFT $25K",
    reason: "GFT cho phép giữ qua đêm và cuối tuần (chỉ tránh mở 3h cuối T6 đóng 3h đầu T2). TradersYard cấm tuyệt đối giữ qua đêm trên Futures.",
  },
  {
    persona: "Day Trader phiên Mỹ đánh MNQ / MES / MGC",
    winner: "TradersYard $25K Standard",
    reason: "Phí $49 rẻ hơn nhiều, chỉ thi 1 vòng 5%, 0% Daily DD, khớp giá tập trung CME không bị giãn spread OTC và không có Goat Guard cắt ngang lệnh.",
  },
  {
    persona: "Trader muốn dùng MT5, EA tự viết & VPS",
    winner: "GFT $25K",
    reason: "GFT hỗ trợ MT5/cTrader/TradeLocker và cho chạy EA tự code. TradersYard chỉ dùng WebTrader/App nội bộ và cấm tuyệt đối VPN/VPS.",
  },
  {
    persona: "Trader muốn xoay nhiều lệnh cùng lúc & tin tức",
    winner: "GFT $25K (giữ size nhỏ)",
    reason: "GFT cho đánh tin (trần lãi 1% = $250/sự kiện) với đệm Max DD $2.500 (nhưng nhớ tổng âm thả nổi không chạm -$500 Goat Guard). TradersYard cấm tin -10/+5 phút.",
  },
  {
    persona: "Trader đặt nặng uy tín chi trả lâu năm",
    winner: "GFT $25K",
    reason: "GFT đạt Payout Score 94/100 ($1,16M/30N), lịch sử $20M–$30M+, Trustpilot 4,8 sao; trong khi TradersYard Payout Score 74/100 và Trustpilot đang bị tạm đình chỉ.",
  },
];

const SOURCES = [
  {
    source: "Goat Funded Trader HelpCenter",
    date: "Cập nhật 02/12/2026",
    note: "help.goatfundedtrader.com: 2-Step GOAT, 1-Step, Instant Daily, 2-Step Premium, Goat Guard (2% / 1% Floating), Leverage Settings (1:100 -> 1:50 Funded).",
  },
  {
    source: "TradersYard Rules & HelpCenter",
    date: "Cập nhật 11/2026",
    note: "tradersyard.com/rules (Standard & Premium $25K–$150K, EoD Trailing 3–4%, 50% Carry-Forward, Move to Live) và Country Restrictions (02/11/2026).",
  },
  {
    source: "FundedTrading Reviews & Trackers",
    date: "Q3 – Q4/2026",
    note: "So sánh GFT (8,2/10 · Payout Score 94 · $1,16M/30N) và TradersYard (8,5/10 · Payout Score 74 · $65,2K/30N), cùng chi tiết rule dưới 120s và phí.",
  },
  {
    source: "PropTradingVibes / ProEA / PropFirmsRadar",
    date: "09 – 10/2026",
    note: "Kiểm chứng giá gói $25K GFT 2-Step GOAT (~$158 niêm yết), quy tắc trần 6% ở 2 lần rút đầu của GFT, và cảnh báo Trustpilot của TradersYard.",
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
      readTime="22 phút đọc"
    >
      {/* ============================================================ */}
      {/* EPIGRAPH & KPI SUMMARY                                       */}
      {/* ============================================================ */}
      <ArticleEpigraph
        kicker="ĐỐI CHIẾU THỰC CHIẾN · TÀI KHOẢN $25.000"
        quote="Cùng bỏ tiền mua một tài khoản $25.000, nhưng ở GFT bạn thực sự đang cầm $2.500 vốn chịu lỗ dưới lưỡi hái Goat Guard -$500 và lệnh phải giữ trên 2 phút; còn ở TradersYard bạn chỉ có $750 đệm chịu lỗ trên sàn CME nhưng hoàn toàn không có Daily Drawdown."
        author="Charterm Research Desk — So sánh GFT (Goat Funded Trader) vs. TradersYard"
        themeColor="amber"
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 my-6">
        {KPI_COMPARE_CARDS.map((card) => (
          <ArticleCard key={card.value} className="p-3.5 sm:p-4 space-y-1.5">
            <div className="font-mono text-base sm:text-lg font-bold text-primary tabular-nums">
              {card.value}
            </div>
            <div className="text-xs leading-relaxed text-muted-foreground">
              {card.label}
            </div>
          </ArticleCard>
        ))}
      </div>

      {/* ============================================================ */}
      {/* SECTION 1: TỔNG QUAN HAI QUỸ                                 */}
      {/* ============================================================ */}
      <ArticleSection
        id="tong-quan-hai-quy"
        title="GFT vs. TradersYard: Hai trường phái đối nghịch (CFD Đa tài sản vs. 100% CME Futures)"
        subtitle="Đặt hai quỹ cạnh nhau từ hồ sơ pháp nhân, quy mô chi trả thực tế cho tới lý do lối đánh của bạn phải thay đổi hoàn toàn."
        icon={ScaleIcon}
      >
        <ArticleParagraph>
          Nếu đặt <strong>Goat Funded Trader (GFT)</strong> và <strong>TradersYard</strong> lên cùng bàn cân, đây không đơn thuần là cuộc so kè giữa hai cái tên cùng ngành prop trading, mà là sự đối đầu giữa <strong>hai kiến trúc thị trường hoàn toàn khác nhau</strong>:
        </ArticleParagraph>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 my-4">
          <ArticleCard variant="amber" className="p-4 sm:p-5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="font-serif text-lg font-semibold text-foreground">
                Goat Funded Trader (GFT)
              </div>
              <Badge variant="warning" size="sm" className="font-mono">CFD · Đa nền tảng</Badge>
            </div>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              Thành lập cuối 2022–2023 bởi CEO Dalla Torre Edoardo, điều hành tại Las Palmas (Tây Ban Nha) qua hai pháp nhân <strong>Wishes Tower International Ltd</strong> (Hong Kong <code>76428795</code>) và <strong>Goat Funded LTD</strong> (Saint Lucia <code>2025-00240</code>). Sở hữu cộng đồng hơn <strong>250.000 trader</strong> và đã chi trả <strong>$20M–$30M+</strong> tiền thưởng.
            </p>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              Trên FundedTrading Payout Tracker, GFT đạt Payout Score <strong>94/100 (Excellent)</strong> với <strong>$1.160.018</strong> qua 1.825 lệnh rút trong 30 ngày gần nhất (<strong>$3.328.707</strong> trong 90 ngày). Cam kết duyệt payout trong 2 ngày làm việc (chậm thưởng thêm $1.000). <em>(Lưu ý: GFT có nhánh tách riêng Goat Funded Futures; bài này đối chiếu dòng chủ lực GFT CFD với TradersYard Futures).</em>
            </p>
          </ArticleCard>

          <ArticleCard variant="emerald" className="p-4 sm:p-5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="font-serif text-lg font-semibold text-foreground">
                TradersYard (tradersyard.com)
              </div>
              <Badge variant="success" size="sm" className="font-mono">100% CME Futures</Badge>
            </div>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              Pháp nhân EU minh bạch <strong>TradersYard GmbH</strong> (<code>FN 543439a</code>, Vienna, Áo) do CEO Manuel Sonnleithner (AgenaTrader) sáng lập và được hậu thuẫn bởi <strong>Andromeda Capital Partners Suisse AG</strong> (Ingmar Mattus — đồng sáng lập Tickmill). Sau <strong>30/09/2026</strong>, quỹ đóng hẳn mảng FX/CFD để tập trung 100% vào hợp đồng tương lai CME với giấy phép dữ liệu trực tiếp trị giá <strong>$117.120/năm</strong>.
            </p>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              FundedTrading chấm <strong>8,5/10</strong> với Payout Score <strong>74/100 (Strong)</strong> (<strong>$65.209</strong> qua 39 giao dịch ví on-chain trong 30 ngày gần nhất). Điểm trừ cần lưu ý là dòng Futures mới vận hành từ 01/2026 và hồ sơ Trustpilot của quỹ đang bị tạm đình chỉ xếp hạng (mẫu 69 review).
            </p>
          </ArticleCard>
        </div>
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 2: BẢNG THÔNG SỐ $25K                                */}
      {/* ============================================================ */}
      <ArticleSection
        id="bang-thong-so-25k"
        title="Đặt lên bàn cân 4 gói tài khoản $25.000: Phí thi, Mục tiêu, Drawdown & Điều kiện rút"
        subtitle="Đối chiếu từng con số chính thức trên mệnh giá $25.000 giữa GFT (2-Step GOAT, 1-Step) và TradersYard (Standard, Premium)."
        icon={BarChart3Icon}
      >
        <ArticleCard className="p-0 overflow-hidden">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Tiêu chí ($25.000)</Table.Head>
                <Table.Head>GFT 2-Step GOAT</Table.Head>
                <Table.Head>GFT 1-Step</Table.Head>
                <Table.Head>TradersYard Standard</Table.Head>
                <Table.Head>TradersYard Premium</Table.Head>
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
          caption="Bên trái: GFT 2-Step GOAT có đệm Max DD $2.500 (gấp 3,3 lần TradersYard Standard $750), nhưng dính thêm Vòng 2 và Goat Guard -$500. Bên phải: Phân bổ thực nhận khi kiếm +$2.000 trong 1 chu kỳ rút trên tài khoản $25K Funded."
        />
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 3: BỘ MÔ PHỎNG SIZING & TUỔI THỌ LỆNH $25K           */}
      {/* ============================================================ */}
      <ArticleSection
        id="bo-mo-phong-sizing-25k"
        title="Bộ mô phỏng thực chiến trên cùng tài khoản $25.000: Chọn mã, mức rủi ro & đo tuổi thọ lệnh"
        subtitle="Cùng một mức rủi ro bằng USD cho mỗi lệnh, khối lượng vào lệnh (Lot vs. Micros), số lệnh thua chịu được và bẫy Goat Guard khác nhau một trời một vực."
        icon={CalculatorIcon}
      >
        <ArticleParagraph>
          Để thấy rõ sự khác biệt khi ngồi trước màn hình đặt lệnh trên cùng tài khoản <strong>$25.000</strong>, hãy thử chọn một loại tài sản và mức rủi ro mỗi lệnh (USD) trong bộ mô phỏng dưới đây:
        </ArticleParagraph>

        <ArticleCard variant="amber" className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-subtle pb-4">
            <div>
              <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-muted-foreground">
                Bộ mô phỏng vào lệnh thực tế · Tài khoản $25.000
              </div>
              <h4 className="font-serif text-lg font-semibold text-foreground mt-1">
                {inst.label} — {inst.slDescription}
              </h4>
            </div>
            <Badge variant="warning" size="sm" className="font-mono">
              Rủi ro dự kiến: {`$${riskUsd}`}/lệnh
            </Badge>
          </div>

          <div className="space-y-3">
            <div className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
              1. Chọn thị trường giao dịch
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
              2. Chọn mức cắt lỗ (USD / lệnh)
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
            {/* GFT Side */}
            <div className="rounded-xl border border-border bg-background/60 p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="font-serif font-semibold text-foreground">GFT $25K (2-Step GOAT)</span>
                <Badge variant="warning" size="sm" className="font-mono">Max DD $2.500</Badge>
              </div>
              <div className="text-xs text-muted-foreground font-mono">{inst.gftSymbol}</div>
              <div className="grid grid-cols-2 gap-2 pt-1 text-xs">
                <div className="rounded-lg border border-border p-2.5">
                  <div className="text-muted-foreground">Khối lượng vào</div>
                  <div className="font-mono text-sm font-bold text-foreground mt-0.5">{gftLots}</div>
                </div>
                <div className="rounded-lg border border-border p-2.5">
                  <div className="text-muted-foreground">Thua tối đa (Max DD)</div>
                  <div className="font-mono text-sm font-bold text-bull mt-0.5">{gftMaxLossTrades} lệnh</div>
                </div>
                <div className="rounded-lg border border-border p-2.5">
                  <div className="text-muted-foreground">Chạm Goat Guard (-$500)</div>
                  <div className="font-mono text-sm font-bold text-warn mt-0.5">{gftGoatGuardTrades} lệnh đang âm</div>
                </div>
                <div className="rounded-lg border border-border p-2.5">
                  <div className="text-muted-foreground">Qua V1 ($2K · R:R 1:2)</div>
                  <div className="font-mono text-sm font-bold text-foreground mt-0.5">{gftPassTradesRr2} lệnh thắng</div>
                </div>
              </div>
              <p className="text-xs text-muted-foreground leading-relaxed pt-1">
                Lưu ý Funded: đòn bẩy giảm một nửa (Vàng/Chỉ số từ 1:20 về 1:10), lệnh đóng dưới <strong>120 giây</strong> bị xóa lãi, và cần đạt 4 ngày lãi tối thiểu <strong>+$125/ngày</strong> (0,5%) mới được rút.
              </p>
            </div>

            {/* TradersYard Side */}
            <div className="rounded-xl border border-border bg-background/60 p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="font-serif font-semibold text-foreground">TradersYard $25K (Std / Prm)</span>
                <Badge variant="success" size="sm" className="font-mono">EoD $750 / $1.000</Badge>
              </div>
              <div className="text-xs text-muted-foreground font-mono">{inst.tySymbol}</div>
              <div className="grid grid-cols-2 gap-2 pt-1 text-xs">
                <div className="rounded-lg border border-border p-2.5">
                  <div className="text-muted-foreground">Khối lượng Micros</div>
                  <div className="font-mono text-sm font-bold text-primary mt-0.5">
                    {tyMicros} Micro (${tyActualRisk})
                  </div>
                </div>
                <div className="rounded-lg border border-border p-2.5">
                  <div className="text-muted-foreground">Thua tối đa (Std / Prm)</div>
                  <div className="font-mono text-sm font-bold text-bear mt-0.5">
                    {tyStdTrades} / {tyPrmTrades} lệnh
                  </div>
                </div>
                <div className="rounded-lg border border-border p-2.5">
                  <div className="text-muted-foreground">Daily DD &amp; Goat Guard</div>
                  <div className="font-mono text-sm font-bold text-bull mt-0.5">0% (Không có)</div>
                </div>
                <div className="rounded-lg border border-border p-2.5">
                  <div className="text-muted-foreground">Qua V1 ($1,25K · R:R 1:2)</div>
                  <div className="font-mono text-sm font-bold text-foreground mt-0.5">{tyPassTradesRr2} lệnh thắng</div>
                </div>
              </div>
              <p className="text-xs text-warn leading-relaxed pt-1">
                {inst.tyMiniWarning}
              </p>
            </div>
          </div>
        </ArticleCard>
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 4: KHÁC BIỆT #1 & #2: QUẢN TRỊ RỦI RO & ĐÒN BẨY     */}
      {/* ============================================================ */}
      <ArticleSection
        id="khac-biet-quan-tri-rui-ro"
        title="Khác biệt #1 & #2 khi giao dịch: Sức chịu lỗ thực, Đòn bẩy giảm nửa & Cạm bẫy Goat Guard"
        subtitle="Ba sự thật toán học khiến trader quen đánh GFT dễ cháy ngay tuần đầu sang TradersYard — và ngược lại."
        icon={ShieldAlertIcon}
      >
        <ArticleSubheading
          badge="4.1"
          title="Đệm chịu lỗ $2.500 vs. $750 và cái bẫy Đòn bẩy giảm 50% trên GFT Funded"
        />

        <ArticleParagraph>
          Trên gói <strong>GFT 2-Step GOAT $25K</strong>, bạn có <strong>$2.500 Static Max Drawdown</strong> — nghĩa là nếu rủi ro $150/lệnh, bạn chịu được tới <strong>16,7 lệnh thua liên tiếp</strong>. Trong khi đó, <strong>TradersYard $25K Standard</strong> chỉ cho bạn <strong>$750 EoD Max Drawdown</strong> (tức chỉ chịu được 5 lệnh thua ở mức $150/lệnh). Vì vậy, khi chuyển sang TradersYard $25K, bước bắt buộc đầu tiên là <strong>giảm rủi ro về $50–$75/lệnh</strong> và tuyệt đối chỉ giao dịch hợp đồng Micro (<code>MGC</code>, <code>MNQ</code>, <code>MES</code>).
        </ArticleParagraph>

        <ArticleParagraph>
          Tuy nhiên, GFT lại có hai lớp kiểm soát ngầm mà người chỉ nhìn con số 10% dễ bỏ qua:
          <strong> Thứ nhất, đòn bẩy bị cắt giảm một nửa khi lên Funded:</strong> Forex giảm từ <code>1:100</code> xuống <code>1:50</code>, còn Vàng và Chỉ số giảm từ <code>1:20</code> xuống <code>1:10</code>. Trên tài khoản $25K Funded, đòn bẩy 1:10 chỉ tương đương sức mua danh nghĩa $250.000 — nếu giá Vàng ở vùng $2.650–$4.000/oz, bạn chỉ mở được tối đa khoảng <strong>0,6 – 0,9 lot XAUUSD</strong> thay vì nhồi lệnh thoải mái như vòng thi.
        </ArticleParagraph>

        <ArticleSubheading
          badge="4.2"
          title="Goat Guard (-$500) trên GFT vs. 0% Daily Drawdown trên TradersYard"
        />

        <ArticleCallout
          variant="warning"
          title="Cơ chế Goat Guard: Lưỡi hái vô hình trên GFT Funded $25K"
          icon={AlertTriangleIcon}
        >
          Trên tài khoản Funded của GFT (ngoại trừ Instant và Pay Later), hệ thống <strong>Goat Guard</strong> theo dõi tổng lỗ thả nổi (floating loss) của tất cả lệnh đang mở. Ngay khi tổng lỗ thả nổi chạm <strong>2% vốn gốc (-$500 trên TK $25K)</strong>: lần đầu toàn bộ lệnh có thể bị cắt/cảnh báo và <strong>tỷ lệ chia thưởng rớt từ 80% xuống còn 50%</strong>; lần thứ hai tài khoản <strong>bị khóa vĩnh viễn</strong> (thậm chí nếu lúc mua bạn bật tùy chọn <em>1% Floating Loss Limit</em> để giảm giá gói thì ngưỡng chạm chỉ còn <strong>-$250</strong> và cháy ngay lần đầu tiên!). Ngược lại, TradersYard <strong>không có Goat Guard và không có Daily Drawdown</strong> — miễn cuối phiên 17:00 EST số dư không thủng sàn EoD là bạn vẫn sống.
        </ArticleCallout>
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 5: KHÁC BIỆT #3 & #4: GIỮ LỆNH, TIN TỨC, SWING      */}
      {/* ============================================================ */}
      <ArticleSection
        id="khac-biet-thoi-gian-va-tin-tuc"
        title="Khác biệt #3 & #4: Luật giữ lệnh 120 giây vs. 10 giây, Tin mạnh & Swing qua cuối tuần"
        subtitle="Cùng một chiến lược vào lệnh trên tài khoản $25K, có thể hợp lệ 100% ở quỹ này nhưng bị xóa sạch lợi nhuận ở quỹ kia."
        icon={ClockIcon}
      >
        <ArticleImage
          src="/images/blog/so-sanh-gft-goat-funded-trader-va-tradersyard-tai-khoan-25k/kich-ban-lenh-25k-xau-mnq.png"
          alt="So sánh tuổi thọ lệnh và độ tương thích theo phong cách giao dịch trên tài khoản $25.000 giữa GFT và TradersYard"
          caption="Bên trái: Chuẩn an toàn 10 lệnh thua liên tiếp đòi hỏi hạ rủi ro xuống $75/lệnh trên TradersYard và lưu ý ngưỡng Goat Guard -$500 trên GFT. Bên phải: Chấm điểm độ tương thích thực tế cho 5 phong cách giao dịch phổ biến."
        />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 my-4">
          <ArticleCard className="p-4 space-y-2">
            <div className="font-serif font-semibold text-foreground">
              1. Thời gian giữ lệnh tối thiểu: 120 giây vs. 10 giây
            </div>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              Trên tài khoản Funded của <strong>GFT</strong>, mọi lệnh đóng lãi trong vòng <strong>dưới 120 giây (2 phút)</strong> sẽ <strong>bị xóa toàn bộ lợi nhuận</strong> lúc rút tiền, trong khi <strong>lệnh thua dưới 120 giây vẫn bị trừ tiền bình thường</strong>! Ngược lại, <strong>TradersYard</strong> chỉ hạn chế các lệnh đóng <strong>dưới 10 giây</strong> (tối đa 30% tổng lãi); mọi lệnh scalp từ 15 giây đến 2 phút đều hợp lệ 100%.
            </p>
          </ArticleCard>

          <ArticleCard className="p-4 space-y-2">
            <div className="font-serif font-semibold text-foreground">
              2. Tin tức mạnh &amp; Giữ lệnh qua đêm / cuối tuần
            </div>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              <strong>GFT</strong> cho phép giữ lệnh qua đêm, qua cuối tuần (trừ lệnh mở 3 giờ cuối Thứ 6 và đóng 3 giờ đầu Thứ 2 ăn gap) và cho <strong>đánh tin mạnh</strong> với trần lãi <strong>1% ($250)</strong> trong cửa sổ ±5 phút. Ngược lại, <strong>TradersYard</strong> cấm hoàn toàn giữ qua đêm/cuối tuần và <strong>cấm đánh tin -10 / +5 phút trên Funded</strong> (hệ thống không khớp cả SL lẫn TP trong khung giờ tin!).
            </p>
          </ArticleCard>
        </div>
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 6: DÒNG TIỀN PAYOUT 3 CHU KỲ                         */}
      {/* ============================================================ */}
      <ArticleSection
        id="dong-tien-payout-3-chu-ky"
        title="Khác biệt #5: Dòng tiền rút thưởng qua 3 chu kỳ trên TK $25K (Scaling $2M vs. Move to Live)"
        subtitle="Đo lường số tiền thực tế chảy về ví sau 30–42 ngày nếu bạn kiếm đều +$1.500 mỗi chu kỳ trên tài khoản $25.000 Funded."
        icon={CoinsIcon}
      >
        <ArticleParagraph>
          Một ngộ nhận phổ biến là nhìn thấy TradersYard ghi <strong>100% ($300 đầu) → 90%</strong> rồi kết luận tiền về ví luôn nhiều hơn mức <strong>80%</strong> của GFT. Thực tế phụ thuộc vào <strong>cổng giữ lại 50% Carry-Forward</strong> và <strong>trần rút theo chu kỳ</strong>:
        </ArticleParagraph>

        <GftTradersyard25kPayoutChart />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 my-4">
          <ArticleCard variant="amber" className="p-4 space-y-2">
            <div className="font-serif font-semibold text-foreground">
              Dòng tiền GFT $25K (Chu kỳ 14 ngày · Scaling $2M)
            </div>
            <ul className="list-disc pl-4 space-y-1.5 text-xs sm:text-sm text-muted-foreground">
              <li><strong>2 lần rút đầu bị trần 6% ($1.500):</strong> Lãi $1.500 → rút trọn $1.500, split 80% nhận <strong>$1.200</strong> (hoặc $1.500 nếu mua add-on 100%).</li>
              <li><strong>Từ lần rút 3 trở đi:</strong> Bỏ trần 6%, mở đường lên <strong>Scaling Plan tới $2.000.000</strong> (lưu ý trần lãi ngày $3.000 và cần 4 ngày lãi &gt;= $125/chu kỳ).</li>
              <li><strong>Thời gian nhận:</strong> Sau 42 ngày (3 chu kỳ × 14N), tổng thực nhận đạt <strong>$3.600</strong> nếu mỗi kỳ lãi $1.500.</li>
            </ul>
          </ArticleCard>

          <ArticleCard variant="emerald" className="p-4 space-y-2">
            <div className="font-serif font-semibold text-foreground">
              Dòng tiền TradersYard $25K (Chu kỳ 10 ngày · Move to Live)
            </div>
            <ul className="list-disc pl-4 space-y-1.5 text-xs sm:text-sm text-muted-foreground">
              <li><strong>Chu kỳ 10 ngày nhanh hơn:</strong> Lần đầu rút 50% của $1.500 = $750 → thực nhận <strong>$705</strong> (94% thực nhận!), giữ lại $750 làm đệm.</li>
              <li><strong>Giới hạn trần từng kỳ:</strong> Standard bị trần <strong>$930 net</strong>/chu kỳ (lũy kế 3 kỳ = <strong>$2.565 net</strong> sau 30 ngày); Premium trần <strong>$1.830 net</strong> (lũy kế 3 kỳ = <strong>$2.961 net</strong>).</li>
              <li><strong>Đổi lại:</strong> Ngay lần rút thứ 3 (ngày 30), bạn chạm cột mốc xét duyệt <strong>Move to Live</strong> (góp tối đa $375 Standard hoặc $500 Premium vào vốn Live, sau đó rút hàng ngày không trần 90/10).</li>
            </ul>
          </ArticleCard>
        </div>
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 7: MA TRẬN QUYẾT ĐỊNH                                */}
      {/* ============================================================ */}
      <ArticleSection
        id="ma-tran-chon-quy"
        title="Ma trận quyết định: Trader nào nên chọn GFT $25K, ai nên chọn TradersYard $25K?"
        subtitle="Chọn đúng quỹ theo thói quen đặt lệnh thực tế của bạn thay vì chọn theo mã giảm giá."
        icon={GitBranchIcon}
      >
        <ArticleCard className="p-0 overflow-hidden">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Chân dung &amp; Phong cách Trader</Table.Head>
                <Table.Head>Lựa chọn tối ưu</Table.Head>
                <Table.Head>Lý do kỹ thuật cốt lõi</Table.Head>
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

      {/* ============================================================ */}
      {/* SECTION 8: 3 QUY TẮC CHUYỂN ĐỔI & NGUỒN                      */}
      {/* ============================================================ */}
      <ArticleSection
        id="checklist-va-nguon"
        title="3 quy tắc chuyển đổi không bị sốc luật & Nguồn tư liệu kiểm chứng (Q4/2026)"
        subtitle="Nếu bạn dự định chạy song song hoặc chuyển từ quỹ này sang quỹ kia ở cỡ vốn $25.000, hãy ghi nhớ 3 nguyên tắc này."
        icon={BookOpenIcon}
      >
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <ArticlePillarCard
            pillarNumber={1}
            title="Quy đổi rủi ro theo Max DD, không theo $25K"
            badgeColor="amber"
          >
            Trên GFT 2-Step GOAT ($2.500 DD), rủi ro $125–$150/lệnh vẫn rất an toàn nếu kiểm soát tổng âm thả nổi dưới -$500. Nhưng sang TradersYard Standard ($750 DD), phải hạ ngay xuống $50–$75/lệnh bằng Micros (1 MGC hoặc 1–2 MNQ).
          </ArticlePillarCard>

          <ArticlePillarCard
            pillarNumber={2}
            title="Tách bạch bộ nhớ luật: 120s vs. 17:00 EST"
            badgeColor="emerald"
          >
            Đừng mang thói quen chốt tay trong 45 giây từ TradersYard sang GFT Funded kẻo bị xóa sạch lãi ở kỳ rút; và tuyệt đối không quên đóng lệnh trước 16:55 EST hay bật VPN khi giao dịch trên TradersYard.
          </ArticlePillarCard>

          <ArticlePillarCard
            pillarNumber={3}
            title="Tận dụng chi phí $49 – $79 để tự kiểm chứng"
            badgeColor="blue"
          >
            Cả GFT (khi áp mã giảm FIRSTGFT ~$79) lẫn TradersYard Standard ($49) đều có mức phí vào cửa rất thấp ở size $25K. Hãy coi lần thi đầu là bài test trực tiếp về trượt giá, nền tảng và tốc độ nhận tiền trước khi nâng size.
          </ArticlePillarCard>
        </div>

        <ArticleQuote
          quote="GFT $25K thắng ở biên chịu lỗ rộng, Swing qua tuần và lịch sử chi trả $1,16M/tháng; TradersYard $25K thắng ở phí thi $49, không có Daily Drawdown và minh bạch sổ lệnh CME — chọn sai sàn so với thói quen giữ lệnh mới là lý do mất tiền lớn nhất."
          context="Charterm Research Desk · Đối chiếu GFT vs. TradersYard ($25K)"
        />

        <ArticleCard className="p-4 sm:p-5 space-y-2.5">
          <div className="flex items-center gap-2 font-serif font-semibold text-foreground">
            <TrendingUpIcon className="h-4 w-4 text-primary shrink-0" />
            <span>Tóm tắt nhanh trong 1 câu</span>
          </div>
          <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
            Đánh <strong>Swing / News / MT5 + EA</strong> ở cỡ vốn $25K → chọn <strong>GFT 2-Step GOAT</strong> (nhưng canh chặt Goat Guard -$500 và lệnh trên 120 giây); đánh <strong>Intraday / Scalping 15s–1h trên CME Micros</strong> với ngân sách $49 và muốn bỏ hoàn toàn Daily Drawdown → chọn <strong>TradersYard $25K Standard</strong> (nhưng tắt VPN/VPS và đứng ngoài lúc tin mạnh).
          </p>
        </ArticleCard>

        <ArticleSubheading
          badge="8.1"
          title="Nguồn tư liệu kiểm chứng (Q4/2026)"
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
