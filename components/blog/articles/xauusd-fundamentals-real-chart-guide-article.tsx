"use client";

import { useMemo, useState } from "react";
import {
  ActivityIcon,
  AlertTriangleIcon,
  CalculatorIcon,
  CandlestickChart as CandlestickIcon,
  CheckCircle2Icon,
  ClockIcon,
  CompassIcon,
  CrosshairIcon,
  FlameIcon,
  HeartPulseIcon,
  LayersIcon,
  MagnetIcon,
  ShieldCheckIcon,
  SlidersIcon,
  WavesIcon,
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
import { XauusdRealPullbackSetupChart } from "../diagrams/charts/xauusd-real-pullback-setup-chart";
import { XauusdRealRangeVwapChart } from "../diagrams/charts/xauusd-real-range-vwap-chart";
import { XauusdRealSweepSetupChart } from "../diagrams/charts/xauusd-real-sweep-setup-chart";
import { XauusdVolatilityRegimeChart } from "../diagrams/charts/xauusd-volatility-regime-chart";
import { LatexMath } from "../diagrams/latex-math";
import { MermaidDiagram } from "../diagrams/mermaid-diagram";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { ButtonGroup } from "@/components/panelui/button-group";
import { Progress } from "@/components/panelui/progress";
import { Slider } from "@/components/panelui/slider";
import { Table } from "@/components/panelui/table";
import { cn } from "@/lib/utils";

const SECTIONS: BlogSectionItem[] = [
  {
    id: "vi-sao-vang-hanh-ha-tinh-than",
    label: "Vì sao Vàng đang hành hạ tinh thần bạn? Bốn cú sốc từ dữ liệu thực",
    icon: HeartPulseIcon,
    cat: "Phần 1 · Cấp cứu tâm lý",
  },
  {
    id: "can-ban-doc-bieu-do-nen-va-cau-truc",
    label: "Học lại căn bản trên nến trơn: Cấu trúc, Thanh khoản, +OB và Đồng hồ 4 Phiên",
    icon: CompassIcon,
    cat: "Phần 2 · Căn bản cốt lõi",
  },
  {
    id: "sau-template-chi-bao-charterm",
    label: "6 Template chỉ báo Charterm: Đừng bật tất cả, hãy đổi kính đúng lúc",
    icon: SlidersIcon,
    cat: "Phần 3 · Bộ 6 Template",
  },
  {
    id: "setup-1-thuan-song-chart-thuc-03-12",
    label: "Setup #1 trên chart thực 03/12/2026: Combo 1 · Thuận Sóng & Bẫy FOMO 13:30",
    icon: CrosshairIcon,
    cat: "Phần 4 · Setup #1 (Chart thật)",
  },
  {
    id: "setup-2-san-sweep-chart-thuc-02-12",
    label: "Setup #2 trên chart thực 02/12/2026: Combo 2 · Săn Sweep đáy PDL 3570.78",
    icon: MagnetIcon,
    cat: "Phần 5 · Setup #2 (Chart thật)",
  },
  {
    id: "setup-3-bien-vwap-chart-thuc-26-11",
    label: "Setup #3 trên chart thực 26/11/2026: Combo 3 · Biên VWAP cho ngày đi ngang",
    icon: WavesIcon,
    cat: "Phần 6 · Setup #3 (Chart thật)",
  },
  {
    id: "cong-thuc-tinh-lot-va-phong-thuc-hanh",
    label: "Phòng thực hành: Chọn Template theo bối cảnh & Máy tính Lot sống còn",
    icon: CalculatorIcon,
    cat: "Phần 7 · Thực hành tính Lot",
  },
  {
    id: "lo-trinh-14-ngay-cai-nghien-va-ky-luat",
    label: "Phác đồ 14 ngày hồi phục tinh thần & Quy trình 5 bước trước khi bấm chuột",
    icon: ShieldCheckIcon,
    cat: "Phần 8 · Hồi phục 14 ngày",
  },
];

const KPI_CARDS = [
  {
    value: "$107,99 / ngày",
    label: "Biên độ D1 trung bình 20 phiên gần nhất của XAUUSD (11/20 phiên vượt $100/ngày)",
  },
  {
    value: "$9,13 / 15 phút",
    label: "Độ rộng trung bình 1 cây nến M15 (H1 đạt $21,25) — lý do SL $3–$5 luôn bị nhiễu quét",
  },
  {
    value: "3 Chart thật",
    label: "Giải phẫu trực tiếp trên nến SQLite ngày 26/11, 02/12 và 03/12/2026 giờ Việt Nam",
  },
  {
    value: "6 Templates",
    label: "Từ Quét Xu Hướng, 3 Combo trực giao, Cổng A+ Hợp Lưu tới Nến Trơn (0/9)",
  },
  {
    value: "0,25% – 0,50%",
    label: "Mức rủi ro chuẩn mỗi lệnh để 5 lệnh thua liên tiếp chỉ mất tối đa 1,25% – 2,5% vốn",
  },
];

const FOUR_PAIN_ROOTS = [
  {
    num: 1,
    badge: "red" as const,
    title: "Mang thói quen Stop Loss $3–$5 của vàng $1.900 vào thời đại vàng $3.700",
    body: "Khi vàng giao dịch quanh $3.500–$3.760/oz, chỉ một nhịp thở bình thường 15 phút đã rộng trung bình $9,13, còn một cây nến H1 trung bình rộng $21,25. Đặt SL $3–$5 không phải là quản trị rủi ro — đó là đặt lệnh ngay giữa nhiễu ngẫu nhiên để thị trường quét sạch trước khi đi đúng hướng.",
  },
  {
    num: 2,
    badge: "amber" as const,
    title: "Đánh đuổi Breakout giữa đường thay vì chờ nhịp rũ London hoặc phiên Mỹ",
    body: "Trên vàng, cây nến phá vỡ đầu tiên thường là mồi nhử thanh khoản. Chiều 03/12/2026 lúc 13:30–13:45 VN, giá phá đỉnh ngày hôm trước lên 3690.47 rồi lập tức xả -42,65 USD về 3647.82 lúc 15:30 VN trước khi bật tăng thật lên 3759.93. Người mua đuổi dính SL xong chỉ biết đứng nhìn giá bay.",
  },
  {
    num: 3,
    badge: "blue" as const,
    title: "Dùng sai Template cho sai trạng thái thị trường (Trending vs. Sideways)",
    body: "Ngày 26/11/2026 biên độ cả ngày chỉ có $55,84. Ai cố đánh thuận xu hướng hoặc mua phá đỉnh trong ngày nén đều bị vả hai đầu. Ngược lại, ngày 03/12 biên độ $122,30 mà mang tư duy chặn đỉnh bán ngược xu hướng sẽ bị tàu hỏa cán nát.",
  },
  {
    num: 4,
    badge: "purple" as const,
    title: "Trả thù thị trường sau 1–2 lệnh thua và nhồi Lot lúc tâm lý mất kiểm soát",
    body: "Tâm lý bị Vàng hành hạ không đến từ một lệnh thua đúng kỷ luật, mà đến từ vòng xoáy: SL quá ngắn -> quét râu -> cay cú tăng gấp đôi Lot -> gồng lỗ hoặc cắt non -> kiệt sức tinh thần. Để cứu tâm lý, phải sửa đồng thời cả bộ lọc điểm vào lẫn cỡ Lot.",
  },
];

const SESSION_CLOCK_ROWS = [
  {
    session: "Phiên Á (Asia Killzone)",
    vnWinter: "08:00 – 12:00 VN",
    vnSummer: "07:00 – 11:00 VN",
    behavior: "Tích lũy thanh khoản, thường đi ngang tạo đỉnh/đáy biên hẹp (Asia High / Asia Low).",
    rule: "Hạn chế vào lệnh breakout. Đánh dấu Asia High/Low làm mồi cho phiên London.",
  },
  {
    session: "Phiên Âu (London Killzone)",
    vnWinter: "14:00 – 17:00 VN",
    vnSummer: "13:00 – 16:00 VN",
    behavior: "Thường tạo cú quét giả (Judas Swing) ngược hướng chính để lấy thanh khoản rồi mới kéo thật.",
    rule: "Chờ quét xong PDH/PDL hoặc Asia H/L và rút về EMA 89 / +OB mới tìm lệnh.",
  },
  {
    session: "Phiên Mỹ sáng (NY AM)",
    vnWinter: "20:30 – 23:00 VN",
    vnSummer: "19:30 – 22:00 VN",
    behavior: "Thanh khoản cao nhất ngày, giao thoa tin tức Mỹ và mở rộng sóng TP2 (như 02/12 lúc 20:30 VN).",
    rule: "Cấm mở lệnh mới 10 phút trước tin đỏ (CPI, NFP, FOMC). Chỉ đánh sau khi nến tin đóng ổn định.",
  },
  {
    session: "Giờ chuyển giao & Cuối ngày",
    vnWinter: "12:00–13:30 & sau 02:00",
    vnSummer: "11:00–12:30 & sau 01:00",
    behavior: "Thanh khoản mỏng, spread giãn, nến chạy giật cục không theo cấu trúc rõ ràng.",
    rule: "Đóng bảng điện, nghỉ ngơi bảo toàn tinh thần. Không giao dịch vì buồn tay.",
  },
];

const SIX_TEMPLATES_ROWS = [
  {
    id: "trend_mtf",
    name: "1. Quét Xu Hướng",
    indicators: "MTF Dashboard · EMA 89 · Market Breaks",
    role: "Kính lọc bước 1 (trên H4/H1)",
    usage: "Nhìn trong 10 giây xem khung lớn đang đồng thuận >= 75% một chiều hay đang xung đột (hasConflict = true).",
  },
  {
    id: "trend_pullback",
    name: "2. Combo 1 · Thuận Sóng (Mặc định)",
    indicators: "MTF · EMA 89 · VWAP ±1.5σ · OB/BB · Killzones · Breaks",
    role: "Setup #1 (Đánh nhịp hồi thuận xu hướng)",
    usage: "Dùng khi xu hướng rõ ràng: chờ giá hồi về hợp lưu EMA 89 + VWAP + 50% Mean Threshold của +OB/-OB trong phiên London/NY.",
  },
  {
    id: "sweep_reversal",
    name: "3. Combo 2 · Săn Sweep",
    indicators: "HTF Levels (PDH/PDL) · OB/BB · Liquidity Sweeps · Killzones · Breaks",
    role: "Setup #2 (Đánh đảo chiều sau cú quét)",
    usage: "Dùng đầu giờ London/NY khi giá đâm thủng PDH/PDL hoặc đáy Á rồi rút râu Reclaim + xác nhận CHoCH.",
  },
  {
    id: "range_reversion",
    name: "4. Combo 3 · Biên VWAP",
    indicators: "MTF · VWAP ±1.5σ · Fib Pivots · Liquidity Sweeps · Breaks",
    role: "Setup #3 (Đánh biên ngày đi ngang)",
    usage: "Bật ngay khi MTF báo xung đột: bán ở mép +1,5σ / PDH, mua ở mép -1,5σ / PDL hoặc S1 với mục tiêu về trục VWAP.",
  },
  {
    id: "smc_pro",
    name: "5. Cổng A+ Hợp Lưu",
    indicators: "MTF · EMA 89 · HTF · Pivots · OB/BB · Liq · Killzones · Breaks",
    role: "Kính kiểm tra nhanh 30 giây trước bấm lệnh",
    usage: "Bật trước khi đặt Limit/Market để rà đủ >= 7/9 điểm A+ và kiểm tra SL không nằm sát bể thanh khoản.",
  },
  {
    id: "clean",
    name: "6. Nến Trơn (0/9)",
    indicators: "Tắt toàn bộ chỉ báo (100% Naked Candlesticks)",
    role: "Đầu giờ đọc cấu trúc thô & Sau khi đã vào lệnh",
    usage: "Tắt hết mọi đường vẽ sau khi đặt cứng SL/TP để không bị loạn mắt rồi cắt lãi non giữa đường.",
  },
];

const FOUNDATION_FLOWCHART = `flowchart TD
    A["Bước 1: Mở H4/H1 bật Template trend_mtf (Quét Xu Hướng)"] --> B{"Đồng thuận >= 75% hay Xung đột?"}
    B -- "Thuận xu hướng (>= 75%)" --> C{"Giá vừa quét PDH/PDL hay đang kéo hồi?"}
    B -- "Xung đột (hasConflict = true)" --> D["Chuyển Setup #3: range_reversion (Đánh biên VWAP ±1.5σ)"]
    C -- "Đang nhịp hồi về EMA 89 / +OB" --> E["Chuyển Setup #1: trend_pullback (Thuận Sóng)"]
    C -- "Vừa quét râu PDH/PDL + Reclaim" --> F["Chuyển Setup #2: sweep_reversal (Săn Sweep)"]
    D --> G["Bước 4: Tính Lot sao cho Risk <= 0.5% và SL >= $10–$15"]
    E --> G
    F --> G
    G --> H["Bước 5: Đặt cứng SL/TP → Chuyển sang clean (Nến Trơn) & Rời màn hình"]`;

type RegimeKey = "trending" | "sweep" | "range";

const REGIME_ADVISOR: Record<
  RegimeKey,
  {
    title: string;
    templateId: string;
    templateName: string;
    setupName: string;
    signals: string[];
    avoid: string;
    riskRule: string;
  }
> = {
  trending: {
    title: "Xu hướng H4/H1 rõ ràng (>= 75% đồng thuận), giá nằm hẳn 1 phía EMA 89",
    templateId: "trend_pullback",
    templateName: "Combo 1 · Thuận Sóng",
    setupName: "Setup #1 (Chờ hồi về EMA 89 + VWAP + 50% MT +OB)",
    signals: [
      "Không mua đỉnh / bán đáy ngay cây breakout đầu tiên (tránh lặp lại bẫy 13:30 VN ngày 03/12).",
      "Kiên nhẫn đợi cú rũ London hoặc NY đưa giá về vùng +OB / EMA 89 rồi mới vào khi có nến xác nhận đóng thuận chiều.",
      "Đặt SL dưới đáy vùng +OB cộng thêm đệm $1–$2 (tối thiểu $12–$15 trên Vàng hiện tại).",
    ],
    avoid: "Tuyệt đối không bán ngược sóng chỉ vì thấy giá tăng nhiều hoặc chạm số tròn.",
    riskRule: "Rủi ro 0,50% vốn · Mục tiêu TP1 >= 2,0R, TP2 >= 3,0R–4,0R.",
  },
  sweep: {
    title: "Giá vừa đâm thủng PDH/PDL hoặc Đỉnh/Đáy Á rồi rút râu Reclaim mạnh",
    templateId: "sweep_reversal",
    templateName: "Combo 2 · Săn Sweep",
    setupName: "Setup #2 (Đợi đóng nến Reclaim + CHoCH rồi retest vào lệnh)",
    signals: [
      "Chỉ công nhận là Sweep sau khi nến đóng cửa quay lại vào trong vùng cũ (như cây 10:30 VN ngày 02/12 đòi lại PDL 3587.41).",
      "Đặt lệnh ở nhịp kiểm tra lại vùng Discount / +OB (như vùng 3593–3606), không bắt dao rơi ngay khi râu đang đâm xuống.",
      "Nhắm mục tiêu vào trục Pivot P, R1 và R2 đối diện.",
    ],
    avoid: "Không vào trước khi nến rút chân đóng cửa — nếu giá đóng thân đặc ngoài vùng HTF, đó là phá vỡ thật.",
    riskRule: "Rủi ro 0,35%–0,50% vốn · SL ngoài mũi râu quét hoặc dưới đáy chân hồi +OB.",
  },
  range: {
    title: "Bảng MTF báo Xung đột (hasConflict), H1 đi ngang quấn quanh EMA 89",
    templateId: "range_reversion",
    templateName: "Combo 3 · Biên VWAP",
    setupName: "Setup #3 (Đánh hồi quy từ ±1,5σ VWAP về trục giữa)",
    signals: [
      "Chờ giá rướn vượt dải +1,5σ hoặc -1,5σ VWAP trùng với PDH/PDL hoặc Fib R1/S1 (như 12:30 và 17:30 ngày 26/11).",
      "Chờ 1 nến M15/M30 nhấn chìm đóng ngược vào trong dải trước khi vào lệnh.",
      "Chốt lời dứt khoát tại trục giữa VWAP / Pivot P hoặc mép đối diện — không mơ gồng 5R trong ngày đi ngang.",
    ],
    avoid: "Cấm đánh Breakout hoặc kỳ vọng xu hướng dài khi biên độ sáng hôm đó nén chặt dưới $60.",
    riskRule: "Giảm nửa rủi ro còn 0,25% vốn · Giới hạn tối đa 2 lệnh biên trong ngày.",
  },
};

const RECOVERY_DAYS = [
  {
    phase: "Ngày 1 – 4 · Cắt đứt chảy máu & Giải độc màn hình",
    goal: "Dừng hoàn toàn việc trade cảm tính và gỡ bỏ nhiễu thị giác.",
    actions: [
      "Khóa khối lượng tối đa 0,01–0,02 lot (hoặc rủi ro cố định 0,25% vốn/lệnh), nâng SL tối thiểu lên $12–$15.",
      "Chỉ bật duy nhất 1 cặp XAUUSD trên khung H1 và M15; xóa mọi chỉ báo động lượng gây loạn.",
      "Mỗi ngày chỉ giao dịch tối đa 1 cửa sổ: London (14:00–17:00 VN) hoặc NY AM (20:30–22:30 VN).",
    ],
  },
  {
    phase: "Ngày 5 – 9 · Luyện đúng 1 Setup & Ghi nhật ký chụp ảnh",
    goal: "Xây lại niềm tin bằng dữ liệu sạch thay vì cảm xúc thắng thua.",
    actions: [
      "Chỉ chọn duy nhất Combo 1 · Thuận Sóng (Setup #1). Nếu thị trường đi ngang hoặc không rõ, đóng máy đi làm việc khác.",
      "Bắt buộc chụp ảnh chart lúc vào lệnh (Template Combo 1) và sau khi chạm SL/TP (Template Nến Trơn).",
      "Cấm dời SL ra xa và cấm chốt non trước 1,5R. Đặt xong SL/TP là chuyển ngay sang Nến Trơn.",
    ],
  },
  {
    phase: "Ngày 10 – 14 · Bổ sung Săn Sweep & Khóa kỷ luật Set & Forget",
    goal: "Hoàn thiện phản xạ chọn Template theo bối cảnh thực tế.",
    actions: [
      "Đầu ngày dùng trend_mtf đánh giá bối cảnh: nếu thuận sóng dùng Setup #1, nếu vừa quét PDH/PDL dùng Setup #2, nếu xung đột hạ 0,25% dùng Setup #3.",
      "Giới hạn trần cứng 2 lệnh/ngày; cứ thua 2 lệnh liên tiếp là nghỉ hết ngày hôm đó (ngắt mạch trả thù).",
      "Cuối ngày 14, rà soát 10–15 lệnh mẫu: bạn sẽ thấy mình ngủ ngon hơn vì mọi lệnh thua đều nhỏ và nằm sẵn trong kế hoạch.",
    ],
  },
];

function TemplateAndLotPracticeLab() {
  const [regime, setRegime] = useState<RegimeKey>("trending");
  const [equity, setEquity] = useState<number>(5000);
  const [riskPct, setRiskPct] = useState<number>(0.5);
  const [slUsd, setSlUsd] = useState<number>(15);

  const advice = REGIME_ADVISOR[regime];

  const sizing = useMemo(() => {
    const riskMoney = (equity * riskPct) / 100;
    // 1 standard lot XAUUSD = 100 oz -> $1 move = $100
    const rawLot = riskMoney / (slUsd * 100);
    const safeLot = Math.max(0.01, Math.floor(rawLot * 100) / 100);
    const actualRiskMoney = safeLot * slUsd * 100;
    const actualRiskPct = (actualRiskMoney / equity) * 100;
    // 1 MGC CME Micro Gold = 10 oz -> $1 move = $10
    const mgcContracts = Math.max(1, Math.floor(riskMoney / (slUsd * 10)));
    const lossesToFivePct = Math.max(1, Math.floor(5 / Math.max(actualRiskPct, 0.01)));
    const isSlTooTight = slUsd < 10;
    const isOverRisked = actualRiskPct > riskPct + 0.15;

    return {
      riskMoney,
      safeLot,
      actualRiskMoney,
      actualRiskPct,
      mgcContracts,
      lossesToFivePct,
      isSlTooTight,
      isOverRisked,
    };
  }, [equity, riskPct, slUsd]);

  return (
    <div className="space-y-6">
      <ArticleCard variant="default" className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-border-subtle">
          <div>
            <h4 className="font-serif text-base sm:text-lg font-semibold text-foreground">
              Bài tập 1 · Chẩn đoán bối cảnh &amp; Chọn đúng Template Charterm
            </h4>
            <p className="text-xs text-muted-foreground mt-0.5">
              Chọn trạng thái biểu đồ XAUUSD H1/M15 hiện tại để xem Template và quy tắc hành động tương ứng.
            </p>
          </div>
          <ButtonGroup aria-label="Chọn bối cảnh thị trường XAUUSD">
            <Button
              variant={regime === "trending" ? "default" : "outline"}
              size="xs"
              aria-pressed={regime === "trending"}
              onClick={() => setRegime("trending")}
              className="font-mono"
            >
              Có xu hướng
            </Button>
            <Button
              variant={regime === "sweep" ? "default" : "outline"}
              size="xs"
              aria-pressed={regime === "sweep"}
              onClick={() => setRegime("sweep")}
              className="font-mono"
            >
              Vừa quét PDH/PDL
            </Button>
            <Button
              variant={regime === "range" ? "default" : "outline"}
              size="xs"
              aria-pressed={regime === "range"}
              onClick={() => setRegime("range")}
              className="font-mono"
            >
              Đi ngang / Xung đột
            </Button>
          </ButtonGroup>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="p-3.5 rounded-xl bg-muted/40 border border-border-subtle space-y-2">
            <div className="text-[11px] font-mono uppercase tracking-wider text-muted-foreground">
              Template đề xuất
            </div>
            <div className="text-base font-semibold text-foreground">{advice.templateName}</div>
            <Badge variant="warning" size="sm" className="font-mono">
              {advice.templateId}
            </Badge>
            <p className="text-xs text-muted-foreground leading-relaxed pt-1">{advice.title}</p>
          </div>

          <div className="lg:col-span-2 p-3.5 rounded-xl bg-muted/25 border border-border-subtle space-y-2.5">
            <div className="text-xs font-mono font-semibold text-primary">{advice.setupName}</div>
            <ul className="list-disc ps-4 space-y-1 text-xs sm:text-sm text-foreground leading-relaxed">
              {advice.signals.map((sig, i) => (
                <li key={i}>{sig}</li>
              ))}
            </ul>
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border-subtle text-xs">
              <span className="text-destructive font-medium">Tránh: {advice.avoid}</span>
              <span className="font-mono text-success font-semibold">{advice.riskRule}</span>
            </div>
          </div>
        </div>
      </ArticleCard>

      <ArticleCard variant="amber" className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-border-subtle">
          <div>
            <h4 className="font-serif text-base sm:text-lg font-semibold text-foreground">
              Bài tập 2 · Máy tính Lot sống còn cho Vàng (XAUUSD CFD &amp; CME MGC)
            </h4>
            <p className="text-xs text-muted-foreground mt-0.5">
              Kéo các thanh trượt để tính cỡ Lot chính xác: SL rộng hay hẹp đều chỉ mất đúng số tiền bạn cho phép.
            </p>
          </div>
          <Badge
            variant={sizing.isSlTooTight ? "destructive" : "success"}
            size="sm"
            className="font-mono self-start sm:self-center"
          >
            {sizing.isSlTooTight ? "Cảnh báo: SL < $10 dễ bị nhiễu quét" : "Đệm SL đạt chuẩn Vàng 2026"}
          </Badge>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="space-y-1.5">
            <Slider
              label="Vốn tài khoản"
              min={1000}
              max={50000}
              step={500}
              value={equity}
              onValueChange={(v) => setEquity(Array.isArray(v) ? v[0] : v)}
              format={(v) => `$${v.toLocaleString("en-US")}`}
              color="primary"
            />
            <p className="text-[11px] font-mono text-muted-foreground">
              Vốn nhỏ $1.000–$3.000 cần đặc biệt kiểm tra sàn cho đi 0,01 lot.
            </p>
          </div>

          <div className="space-y-1.5">
            <Slider
              label="Rủi ro / lệnh"
              min={0.25}
              max={2.0}
              step={0.25}
              value={riskPct}
              onValueChange={(v) => setRiskPct(Array.isArray(v) ? v[0] : v)}
              format={(v) => `${v.toFixed(2)}%`}
              color={riskPct > 1 ? "destructive" : "success"}
            />
            <p className="text-[11px] font-mono text-muted-foreground">
              Chuẩn cấp cứu tâm lý &amp; thi quỹ: 0,25% – 0,50% mỗi lệnh.
            </p>
          </div>

          <div className="space-y-1.5">
            <Slider
              label="Khoảng SL (USD/oz)"
              min={3}
              max={30}
              step={1}
              value={slUsd}
              onValueChange={(v) => setSlUsd(Array.isArray(v) ? v[0] : v)}
              format={(v) => `$${v.toFixed(0)} (${(v * 10).toFixed(0)} pips)`}
              color={slUsd < 10 ? "destructive" : "warning"}
            />
            <p className="text-[11px] font-mono text-muted-foreground">
              Nến M15 TB $9,13 · H1 TB $21,25 — tránh đặt SL dưới $10.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 font-mono tabular-nums">
          <div className="p-3 rounded-xl bg-card border border-border-subtle">
            <span className="text-[11px] text-muted-foreground block">Lot XAUUSD (CFD)</span>
            <strong className="text-lg sm:text-xl text-foreground">{sizing.safeLot.toFixed(2)} lot</strong>
            <span className="text-[11px] text-muted-foreground block mt-0.5">
              1,00 lot = $100 / $1 biến động
            </span>
          </div>

          <div className="p-3 rounded-xl bg-card border border-border-subtle">
            <span className="text-[11px] text-muted-foreground block">Rủi ro thực tế</span>
            <strong
              className={cn(
                "text-lg sm:text-xl",
                sizing.isOverRisked ? "text-destructive" : "text-warning",
              )}
            >
              -${sizing.actualRiskMoney.toFixed(2)} ({sizing.actualRiskPct.toFixed(2)}%)
            </strong>
            <span className="text-[11px] text-muted-foreground block mt-0.5">
              Mục tiêu: ${sizing.riskMoney.toFixed(2)}
            </span>
          </div>

          <div className="p-3 rounded-xl bg-card border border-border-subtle">
            <span className="text-[11px] text-muted-foreground block">Nếu đánh Futures (MGC)</span>
            <strong className="text-lg sm:text-xl text-info">{sizing.mgcContracts} MGC</strong>
            <span className="text-[11px] text-muted-foreground block mt-0.5">
              1 MGC = 0,10 lot ($10 / $1)
            </span>
          </div>

          <div className="p-3 rounded-xl bg-card border border-border-subtle">
            <span className="text-[11px] text-muted-foreground block">Đệm sống sót trước -5%</span>
            <strong className="text-lg sm:text-xl text-success">{sizing.lossesToFivePct} lệnh thua</strong>
            <span className="text-[11px] text-muted-foreground block mt-0.5">
              Liên tiếp mới chạm ngưỡng -5%
            </span>
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs font-mono">
            <span className="text-muted-foreground">Mức độ an toàn của khoảng SL so với nhiễu M15 ($9,13) &amp; H1 ($21,25)</span>
            <span className={sizing.isSlTooTight ? "text-destructive font-semibold" : "text-success font-semibold"}>
              {Math.min(100, Math.round((slUsd / 20) * 100))}%
            </span>
          </div>
          <Progress value={Math.min(100, Math.round((slUsd / 20) * 100))} />
        </div>

        {sizing.isSlTooTight && (
          <ArticleCallout variant="danger" title="Vùng SL tử thần (< $10 trên Vàng)" icon={AlertTriangleIcon}>
            Với SL <strong>${slUsd}/oz</strong>, khoảng dừng lỗ của bạn thậm chí còn nhỏ hơn độ rộng trung bình của một cây nến M15 gần đây (<strong>$9,13</strong>). Thay vì ép SL nhỏ để nhồi thêm Lot, hãy mở rộng SL lên <strong>$12–$15</strong> bên ngoài khối +OB/-OB hoặc mũi râu Sweep và hạ Lot xuống mức công thức tính ở trên.
          </ArticleCallout>
        )}

        {sizing.isOverRisked && (
          <ArticleCallout variant="warning" title="Cảnh báo làm tròn Lot tối thiểu 0,01 trên vốn nhỏ" icon={FlameIcon}>
            Với vốn <strong>${equity.toLocaleString("en-US")}</strong> và SL <strong>${slUsd}</strong>, cỡ Lot tối thiểu <code>0,01 lot</code> đã tạo rủi ro thực <strong>${sizing.actualRiskMoney.toFixed(2)} ({sizing.actualRiskPct.toFixed(2)}%)</strong> — cao hơn mức {riskPct.toFixed(2)}% bạn chọn. Đây là lý do nhiều tài khoản nhỏ bị cháy nhanh khi đánh Vàng nếu không giới hạn lại khoảng SL hoặc tăng vốn đệm.
          </ArticleCallout>
        )}
      </ArticleCard>
    </div>
  );
}

const FIVE_STEP_CHECKLIST = [
  {
    step: "Bước 1 · Đo nhịp thở ngày (2 phút)",
    preset: "trend_mtf",
    action: "Mở H4 và H1 bằng Template Quét Xu Hướng. Xác định rõ hôm nay MTF đồng thuận >= 75% hay đang xung đột, giá nằm trên hay dưới EMA 89.",
  },
  {
    step: "Bước 2 · Đánh dấu 2 bể thanh khoản lớn (2 phút)",
    preset: "sweep_reversal",
    action: "Ghi ra giấy giá PDH (đỉnh hôm qua), PDL (đáy hôm qua) và Đỉnh/Đáy phiên Á. Tuyệt đối không đặt TP xuyên quá hay SL dính sát các mốc này.",
  },
  {
    step: "Bước 3 · Chọn đúng 1 Combo cho cửa sổ giờ VN (3 phút)",
    preset: "trend_pullback / range_reversion",
    action: "Thuận sóng -> Combo 1 · Thuận Sóng; mới quét PDH/PDL -> Combo 2 · Săn Sweep; MTF xung đột -> Combo 3 · Biên VWAP.",
  },
  {
    step: "Bước 4 · Rà Cổng A+ & Tính Lot trước khi bấm (3 phút)",
    preset: "smc_pro",
    action: "Kiểm tra nhanh SL >= $10–$15, R:R >= 2,0:1 (trừ Setup biên đi ngang >= 1,2:1) và nhập SL vào công thức giữ rủi ro 0,25%–0,50% vốn.",
  },
  {
    step: "Bước 5 · Set & Forget trên Nến Trơn (Còn lại trong phiên)",
    preset: "clean",
    action: "Khớp lệnh xong lập tức chuyển biểu đồ về Nến Trơn (0/9), cài cảnh báo giá tại TP1 để dời BE rồi rời màn hình — cấm nhìn nến M1 nhảy nhót.",
  },
];

export function XauusdFundamentalsRealChartGuideArticle() {
  return (
    <BlogArticleShell
      sections={SECTIONS}
      themeColor="amber"
      topicLabel="Cẩm nang Thực chiến · XAUUSD"
      readTime="24 phút đọc"
    >
      <ArticleEpigraph
        kicker="Cứu tâm lý &amp; Học lại căn bản XAUUSD"
        icon={HeartPulseIcon}
        themeColor="amber"
        quote="Vàng không ác ý với riêng bạn. Thứ hành hạ tinh thần bạn suốt thời gian qua là việc bạn cố dùng chiếc thước đo của năm 2020 để ép một con sóng $107,99/ngày phải đi theo những điểm Stop Loss rộng $3 và những cú bấm chuột thiếu bản đồ."
        author="Charterm Research Desk · Dữ liệu thực tế đến 03/12/2026"
        date="3 Tháng 12, 2026"
      />

      {/* ============================================================ */}
      {/* PHẦN 1: VÌ SAO VÀNG HÀNH HẠ TINH THẦN                       */}
      {/* ============================================================ */}
      <ArticleSection
        id="vi-sao-vang-hanh-ha-tinh-than"
        title="Vì sao Vàng đang hành hạ tinh thần bạn? Bốn cú sốc từ dữ liệu thực"
        subtitle="Trước khi học thêm bất kỳ chiêu thức mới nào, hãy nhìn thẳng vào các con số thật của XAUUSD trong 20 phiên gần nhất để thấy vấn đề không nằm ở việc bạn kém thông minh — mà nằm ở sai lệch quy mô biến động."
        icon={HeartPulseIcon}
      >
        <ArticleParagraph lead>
          Cảm giác kiệt quệ khi giao dịch Vàng (<code>XAUUSD</code>) thường giống hệt nhau: bạn vừa thấy giá tăng đẹp nên vào BUY, vài phút sau một cây nến giật râu quét đúng Stop Loss của bạn rồi quay đầu phóng thẳng lên TP; hoặc vừa cố gồng một lệnh nhỏ thì chỉ sau một buổi tối tài khoản bay sạch công sức cả tuần.
        </ArticleParagraph>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {KPI_CARDS.map((kpi) => (
            <ArticleCard key={kpi.value} variant="amber" className="p-3.5 space-y-1.5">
              <div className="font-mono text-lg sm:text-xl font-bold tabular-nums text-warning">
                {kpi.value}
              </div>
              <p className="text-xs leading-relaxed text-muted-foreground">{kpi.label}</p>
            </ArticleCard>
          ))}
        </div>

        <ArticleParagraph>
          Khi trích xuất dữ liệu thực tế từ cơ sở dữ liệu giá lịch sử <code>XAUUSD</code> (tính đến ngày <strong>03/12/2026</strong>), lý do giải thích hoàn toàn bằng toán học chứ không phải xui xẻo: trong <strong>20 ngày giao dịch gần nhất</strong>, biên độ High–Low trung bình của một cây nến D1 đã lên tới <strong>$107,99/ngày</strong>, với <strong>11/20 phiên vượt ngưỡng $100/ngày</strong> và phiên đỉnh điểm ngày 25/11/2026 quét rộng tới <strong>$163,05</strong> (từ <code>3426.57</code> lên <code>3589.62</code>).
        </ArticleParagraph>

        <XauusdVolatilityRegimeChart />

        <ArticleParagraph>
          Đáng sợ hơn nằm ở các khung nhỏ nơi phần lớn trader mới hay bấm lệnh: trung bình 200 nến gần nhất cho thấy <strong>một cây nến H1 dao động $21,25</strong> và <strong>một cây nến M15 dao động $9,13</strong>. Điều đó có nghĩa là một cú rung lắc hoàn toàn vô nghĩa trong 15 phút cũng đủ thổi bay mọi lệnh đặt Stop Loss $3–$5.
        </ArticleParagraph>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {FOUR_PAIN_ROOTS.map((item) => (
            <ArticlePillarCard
              key={item.num}
              pillarNumber={item.num}
              title={item.title}
              badgeColor={item.badge}
            >
              {item.body}
            </ArticlePillarCard>
          ))}
        </div>

        <ArticleImage
          src="/images/blog/hoc-lai-can-ban-giao-dich-vang-xauusd-tren-chart-thuc-te/tam-ly-va-bien-do-vang.jpg"
          alt="La bàn đồng tĩnh lặng bên những đường sóng biến động giá Vàng XAUUSD"
          caption="Hình 1: Muốn hết bị Vàng hành hạ tinh thần, việc đầu tiên là nới khoảng Stop Loss theo đúng nhịp thở thực tế của thị trường và hạ Lot tương ứng để số tiền mất luôn giữ nguyên."
        />
      </ArticleSection>

      {/* ============================================================ */}
      {/* PHẦN 2: HỌC LẠI CĂN BẢN TRÊN NẾN TRƠN                         */}
      {/* ============================================================ */}
      <ArticleSection
        id="can-ban-doc-bieu-do-nen-va-cau-truc"
        title="Học lại căn bản trên nến trơn: Cấu trúc, Thanh khoản, +OB và Đồng hồ 4 Phiên"
        subtitle="Gạt bỏ 90% lý thuyết hàn lâm rườm rà. Khi học lại từ đầu trên XAUUSD, bạn chỉ cần đọc chuẩn đúng 4 viên gạch nền móng này trước khi đụng tới chỉ báo."
        icon={CompassIcon}
      >
        <ArticleParagraph>
          Sai lầm lớn nhất của người học lại từ đầu là đi tìm một chỉ báo ma thuật báo BUY/SELL. Thực tế, mọi chỉ báo tốt chỉ là công cụ vẽ lại bốn sự thật vận hành của giá trên biểu đồ nến trơn:
        </ArticleParagraph>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <ArticleCard variant="amber">
            <h4 className="font-serif text-base font-semibold text-foreground">
              1. Cấu trúc sóng: BOS (Tiếp diễn) &amp; CHoCH (Đổi chiều)
            </h4>
            <ArticleParagraph>
              Xu hướng tăng chỉ tồn tại khi giá liên tục tạo đỉnh sau cao hơn đỉnh trước và đáy sau cao hơn đáy trước. Khi giá đóng thân nến vượt đỉnh cũ, đó là <strong>BOS</strong> (xác nhận xu hướng tiếp tục). Khi một nhịp giảm phá thủng đáy dẫn tới đỉnh cao nhất trước đó (hoặc ngược lại), đó là <strong>CHoCH</strong> (tín hiệu chuyển pha). Đừng bao giờ bán chặn đầu khi chưa có CHoCH.
            </ArticleParagraph>
          </ArticleCard>

          <ArticleCard variant="red">
            <h4 className="font-serif text-base font-semibold text-foreground">
              2. Thanh khoản (Liquidity Sweep): Đỉnh/Đáy hôm qua là nam châm
            </h4>
            <ArticleParagraph>
              Thị trường Vàng luôn cần một lượng lệnh lớn để khớp cho dòng tiền tổ chức. Nơi tập trung nhiều Stop Loss nhất chính là ngay trên đỉnh hôm qua (<strong>PDH</strong>), dưới đáy hôm qua (<strong>PDL</strong>), đỉnh/đáy phiên Á và các vùng hai đỉnh/hai đáy bằng nhau (<code>EQH/EQL</code>). Cú chọc râu xuyên qua các mốc này rồi đóng quay lại vào trong gọi là <strong>Liquidity Sweep</strong> — đó mới là lúc đội tạo lập gom đủ hàng.
            </ArticleParagraph>
          </ArticleCard>

          <ArticleCard variant="emerald">
            <h4 className="font-serif text-base font-semibold text-foreground">
              3. Order Block (+OB/-OB), 50% Mean Threshold &amp; FVG
            </h4>
            <ArticleParagraph>
              <strong>Order Block (+OB)</strong> là cây nến giảm cuối cùng ngay trước một cú đẩy tăng mạnh phá cấu trúc (<em>Displacement</em>) có để lại khoảng trống giá mất cân bằng (<strong>FVG</strong>). Thay vì vào ngay mép trên của khối OB làm SL bị rộng, trader kỷ luật ưu tiên canh mốc <strong>50% Mean Threshold (MT)</strong> — điểm giữa của khối OB — để vừa tối ưu giá vốn vừa giữ được Tỷ lệ Lợi nhuận / Rủi ro (<code>R:R &gt;= 2,0:1</code>).
            </ArticleParagraph>
          </ArticleCard>

          <ArticleCard variant="blue">
            <h4 className="font-serif text-base font-semibold text-foreground">
              4. Đồng hồ 4 Phiên giờ Việt Nam: Chọn đúng giờ Vàng chạy thật
            </h4>
            <ArticleParagraph>
              Cùng một mô hình nến nhưng xuất hiện lúc 12:30 trưa giờ VN và lúc 15:30 mở phiên London có xác suất hoàn toàn khác nhau. Trên XAUUSD, phần lớn cú bẫy xảy ra ở cuối phiên Á / đầu phiên London (13:30–15:30 VN), còn nhịp mở rộng mang lại R:R cao nhất diễn ra vào thân phiên London (15:30–17:30 VN) và đầu phiên NY AM (20:30–22:30 VN).
            </ArticleParagraph>
          </ArticleCard>
        </div>

        <ArticleCard className="p-0 overflow-hidden">
          <Table>
            <Table.Header>
              <Table.Row>
                <Table.Head>Cửa sổ phiên (ICT Killzones)</Table.Head>
                <Table.Head>Giờ VN (Mùa đông · Hiện tại)</Table.Head>
                <Table.Head>Giờ VN (Mùa hè)</Table.Head>
                <Table.Head>Đặc tính thanh khoản Vàng</Table.Head>
                <Table.Head>Quy tắc hành động</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {SESSION_CLOCK_ROWS.map((row) => (
                <Table.Row key={row.session}>
                  <Table.Cell className="font-semibold text-xs text-foreground whitespace-nowrap">
                    {row.session}
                  </Table.Cell>
                  <Table.Cell className="font-mono text-xs text-warning whitespace-nowrap">
                    {row.vnWinter}
                  </Table.Cell>
                  <Table.Cell className="font-mono text-xs text-muted-foreground whitespace-nowrap">
                    {row.vnSummer}
                  </Table.Cell>
                  <Table.Cell className="text-xs text-muted-foreground min-w-[210px]">
                    {row.behavior}
                  </Table.Cell>
                  <Table.Cell className="text-xs text-foreground min-w-[210px]">
                    {row.rule}
                  </Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        </ArticleCard>

        <ArticleImage
          src="/images/blog/hoc-lai-can-ban-giao-dich-vang-xauusd-tren-chart-thuc-te/cau-truc-va-dong-ho-phien-vang.jpg"
          alt="Đồng hồ thiên văn ba vòng quỹ đạo phiên Á, London và New York quanh trục nến vàng"
          caption="Hình 2: Vàng vận động theo chu kỳ thanh khoản 3 phiên: Phiên Á xây biên mồi, London thường quét râu hoặc tạo nhịp hồi đầu giờ, và New York đẩy mở rộng."
        />

        <MermaidDiagram
          title="Phễu tư duy căn bản: Từ xác định xu hướng đến chọn Template vào lệnh"
          description="Thay vì đoán đỉnh đáy bằng cảm giác, hãy đi qua đúng 4 ngã rẽ logic này mỗi khi mở biểu đồ."
          chart={FOUNDATION_FLOWCHART}
        />
      </ArticleSection>

      {/* ============================================================ */}
      {/* PHẦN 3: BỘ 6 TEMPLATE CHỈ BÁO CHARTERM                       */}
      {/* ============================================================ */}
      <ArticleSection
        id="sau-template-chi-bao-charterm"
        title="6 Template chỉ báo Charterm: Đừng bật tất cả, hãy đổi kính đúng lúc"
        subtitle="Trong hệ thống Charterm, 9 chỉ báo trực quan được đóng gói thành đúng 6 Preset (Template) chia theo 4 lớp trực giao: Xu hướng × Vị trí × Dòng tiền × Thời điểm."
        icon={SlidersIcon}
      >
        <ArticleParagraph>
          Một biểu đồ chi chít 9 đường chỉ báo chồng chéo vừa làm bạn đau mắt, vừa tạo cảm giác do dự đến tê liệt. Charterm tinh gọn toàn bộ thành <strong>6 Template (Preset)</strong> chuẩn hóa trong Terminal (<code>/</code>). Bạn không dùng một Template duy nhất cho mọi việc, mà chuyển kính lọc theo đúng 3 bước: <strong>Quét hướng → Chọn Combo khớp bối cảnh → Tắt hết về Nến Trơn</strong> sau khi đã đặt lệnh.
        </ArticleParagraph>

        <ArticleCard className="p-0 overflow-hidden">
          <Table>
            <Table.Header>
              <Table.Row>
                <Table.Head>Template (Preset)</Table.Head>
                <Table.Head>Thành phần kích hoạt</Table.Head>
                <Table.Head>Vai trò trong quy trình</Table.Head>
                <Table.Head>Khi nào dùng &amp; Cách đọc</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {SIX_TEMPLATES_ROWS.map((row) => (
                <Table.Row key={row.id}>
                  <Table.Cell className="font-semibold text-xs text-foreground whitespace-nowrap">
                    <div>{row.name}</div>
                    <code className="text-[11px] font-mono text-warning">{row.id}</code>
                  </Table.Cell>
                  <Table.Cell className="text-xs font-mono text-info min-w-[190px]">
                    {row.indicators}
                  </Table.Cell>
                  <Table.Cell className="text-xs font-medium text-foreground min-w-[160px]">
                    {row.role}
                  </Table.Cell>
                  <Table.Cell className="text-xs text-muted-foreground min-w-[230px]">
                    {row.usage}
                  </Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        </ArticleCard>

        <ArticleCallout variant="info" title="Tại sao EMA 89 và Anchored VWAP chỉ dùng làm lớp lọc trực quan?" icon={LayersIcon}>
          Trong Charterm, điểm số tự động (Gate 1–Gate 3) chấm thuần túy dựa trên cấu trúc Price Action và thanh khoản. <strong>EMA 89</strong> và <strong>Anchored VWAP ±1,5σ</strong> đóng vai trò bản đồ vị trí trực quan: giúp người mới nhìn trong 1 giây xem giá đang ở vùng đắt (<em>Premium</em>) hay rẻ (<em>Discount</em>), tránh thói quen mua đuổi khi giá đã giãn xa khỏi trục cân bằng.
        </ArticleCallout>
      </ArticleSection>

      {/* ============================================================ */}
      {/* PHẦN 4: SETUP #1 TRÊN CHART THỰC 03/12/2026                  */}
      {/* ============================================================ */}
      <ArticleSection
        id="setup-1-thuan-song-chart-thuc-03-12"
        title="Setup #1 trên chart thực 03/12/2026: Combo 1 · Thuận Sóng & Bẫy FOMO 13:30"
        subtitle="Đọc trực tiếp trên 30 cây nến M15 thực tế ngày 03/12/2026 (12:30 → 19:45 VN): lý do người mua phá đỉnh lúc 13:30 VN bị xả -42,65 USD và cách Combo 1 bắt trọn nhịp kéo +101 USD."
        icon={CrosshairIcon}
      >
        <ArticleParagraph>
          Hãy nhìn thẳng vào phiên giao dịch thực tế ngày <strong>03/12/2026</strong>. Trước giờ trưa, bức tranh khung H1 đang ủng hộ phe tăng rõ rệt: nến H1 giữ vững trên <strong>EMA 89 (~3632–3635)</strong> sau cú bật mạnh tối hôm trước. Bước sang đầu giờ chiều VN, hai kịch bản trái ngược xảy ra liên tiếp trên cùng một biểu đồ M15:
        </ArticleParagraph>

        <XauusdRealPullbackSetupChart />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <ArticleCard variant="red">
            <h4 className="font-serif text-base font-semibold text-foreground">
              Cách đánh khiến bạn mất tiền: Mua đuổi cú phá PDH lúc 13:30–13:45 VN
            </h4>
            <ArticleParagraph>
              Bấm nút <strong>Bẫy FOMO 13:30</strong> ở biểu đồ trên để thấy rõ cái bẫy: lúc <code>13:30 VN</code>, một cây nến xanh lớn vọt thẳng qua đỉnh ngày hôm qua <code>PDH = 3679.84</code> và chạm <code>3690.47</code> lúc <code>13:45</code>. Phần lớn trader nôn nóng bấm BUY ngay đỉnh vì sợ lỡ tàu. Ngay đúng 14:00 mở cửa London, giá xả thẳng một mạch <strong>-42,65 USD</strong> về tận <code>3647.82</code> lúc <code>15:30 VN</code> — quét sạch mọi lệnh mua đuổi.
            </ArticleParagraph>
          </ArticleCard>

          <ArticleCard variant="emerald">
            <h4 className="font-serif text-base font-semibold text-foreground">
              Cách đánh của Setup #1 (Combo 1 · Thuận Sóng): Chờ hồi về +OB &amp; EMA 89
            </h4>
            <ArticleParagraph>
              Bấm nút <strong>Combo 1 · Thuận Sóng</strong>: vùng nến gốc trước khi đẩy sóng là <strong>Bullish +OB (3645.46–3655.43)</strong>, hợp lưu ngay sát đường <strong>EMA 89 M15 (3651.03)</strong>. Đúng <code>15:30 VN</code>, râu nến chọc xuống <code>3647.82</code> rồi rút chân đóng <code>3655.96</code>. Cây nến <code>16:00 VN</code> đóng xanh xác nhận tại <strong>3658.55</strong>, tiếp theo <code>16:15</code> chiếm lại <strong>VWAP (3660.96)</strong>.
            </ArticleParagraph>
          </ArticleCard>
        </div>

        <ArticleCallout variant="success" title="Thông số Setup #1 chuẩn mực từ dữ liệu 03/12/2026" icon={CheckCircle2Icon}>
          <ul className="list-disc ps-5 space-y-1">
            <li>
              <strong>Template sử dụng:</strong> <code>trend_pullback</code> (MTF + EMA 89 + VWAP + +OB + Killzones).
            </li>
            <li>
              <strong>Điểm vào (Entry Confirmation):</strong> <code>BUY 3658.55</code> khi nến M15 16:00 VN đóng xanh thoát khỏi vùng nén +OB (hoặc Limit tại 50% MT <code>3650.45</code> nếu đánh mô hình <code>limit_ce</code>).
            </li>
            <li>
              <strong>Stop Loss an toàn:</strong> <code>3644.50</code> (nằm dưới mép đáy +OB <code>3645.46</code> — khoảng cách <strong>$14,05</strong>, vượt hẳn mức nhiễu $9,13 của M15).
            </li>
            <li>
              <strong>Take Profit:</strong> <code>TP1 = 3690.00</code> (~<strong>2,24R</strong>, khớp lúc 16:45) và <code>TP2 = 3728.50</code> (~<strong>4,98R</strong>, khớp lúc 17:45 trước khi giá vươn tới <code>3759.93</code>).
            </li>
          </ul>
        </ArticleCallout>
      </ArticleSection>

      {/* ============================================================ */}
      {/* PHẦN 5: SETUP #2 TRÊN CHART THỰC 02/12/2026                  */}
      {/* ============================================================ */}
      <ArticleSection
        id="setup-2-san-sweep-chart-thuc-02-12"
        title="Setup #2 trên chart thực 02/12/2026: Combo 2 · Săn Sweep đáy PDL 3570.78"
        subtitle="Khi Vàng vừa đâm thủng đáy ngày hôm trước khiến cả thị trường hoảng loạn bán tháo, đó thường là lúc Template Combo 2 phát huy sức mạnh lớn nhất."
        icon={MagnetIcon}
      >
        <ArticleParagraph>
          Lùi lại đúng một ngày trước đó — phiên <strong>02/12/2026</strong> — là một bài học kinh điển về việc phân biệt giữa <em>phá vỡ thật</em> và <em>cú quét thanh khoản (Liquidity Sweep)</em>. Đáy ngày 01/12 nằm ở mốc <strong>PDL = 3587.41</strong>, ngay bên dưới là vùng hỗ trợ <strong>Fibonacci S2 = 3568.14</strong>.
        </ArticleParagraph>

        <XauusdRealSweepSetupChart />

        <ArticleParagraph>
          Nếu buổi sáng lúc 09:00–10:00 VN bạn thấy giá xuyên qua <code>3587.41</code> và vội vàng bán đuổi, bạn đã tự biến mình thành thanh khoản cho phe mua lớn. Hãy nhìn cách <strong>Template Combo 2 · Săn Sweep</strong> (<code>sweep_reversal</code>) giải phẫu tình huống này theo 4 bước:
        </ArticleParagraph>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          <ArticleCard variant="default">
            <h4 className="font-serif text-sm sm:text-base font-semibold text-foreground">
              1. Quét bể thanh khoản (10:00 VN)
            </h4>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              Giá chọc râu xuống tận <strong>3570.78</strong> (cách Fib S2 <code>3568.14</code> chưa tới $3) nhưng không thể đóng nến phá vỡ sâu hơn, lập tức bật ngược lên đóng cửa tại <code>3578.55</code>.
            </p>
          </ArticleCard>

          <ArticleCard variant="amber">
            <h4 className="font-serif text-sm sm:text-base font-semibold text-foreground">
              2. Đòi lại mốc PDL &amp; Xác nhận CHoCH (10:30–11:00 VN)
            </h4>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              Cây nến <code>10:30</code> đóng sát mép <code>3587.64</code> (đòi lại PDL <code>3587.41</code>), rồi cây <code>11:00</code> phóng lên <code>3599.49</code> xác nhận đổi cấu trúc tăng <strong>CHoCH</strong>. Lúc này lệnh SELL bị loại bỏ hoàn toàn.
            </p>
          </ArticleCard>

          <ArticleCard variant="blue">
            <h4 className="font-serif text-sm sm:text-base font-semibold text-foreground">
              3. Nhịp hồi kiểm tra +OB (12:30–13:00 VN)
            </h4>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              Sau nhịp tăng lên <code>3615.14</code>, giá lùi về quét nhẹ vùng <strong>Discount +OB (3593.23–3604.12)</strong> lúc <code>12:30 VN</code> rồi đóng xanh xác nhận tại <strong>3606.37</strong> lúc <code>13:00 VN</code>. Đây là điểm vào <code>BUY 3606.00</code>, <code>SL 3591.00</code> (rủi ro <strong>$15,00</strong>).
            </p>
          </ArticleCard>

          <ArticleCard variant="emerald">
            <h4 className="font-serif text-sm sm:text-base font-semibold text-foreground">
              4. Leo qua Pivot P tới Fib R2 (15:00 → 20:30 VN)
            </h4>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              Mở phiên London <code>15:00</code> giá vượt trục <strong>Pivot P (3623.79)</strong>, chạm <strong>TP1 3636.00 (2,0R)</strong> lúc <code>18:30</code> và bùng nổ trong Killzone NY AM lúc <code>20:30</code> chạm <strong>TP2 3666.00 (4,0R)</strong> trước khi dừng ở <code>3679.84</code> — khớp gần như tuyệt đối với <strong>Fib R2 (3679.44)</strong>.
            </p>
          </ArticleCard>
        </div>
      </ArticleSection>

      {/* ============================================================ */}
      {/* PHẦN 6: SETUP #3 TRÊN CHART THỰC 26/11/2026                  */}
      {/* ============================================================ */}
      <ArticleSection
        id="setup-3-bien-vwap-chart-thuc-26-11"
        title="Setup #3 trên chart thực 26/11/2026: Combo 3 · Biên VWAP cho ngày đi ngang"
        subtitle="Không phải ngày nào Vàng cũng chạy 100 USD. Học cách nhận diện ngày nén biên để ngừng thua lỗ kép vì đánh Breakout giả."
        icon={WavesIcon}
      >
        <ArticleParagraph>
          Rất nhiều trader kiếm được tiền ở ngày có sóng lớn như 02/12 và 03/12, nhưng lại trả lại sạch cho thị trường vào những ngày đi ngang vì cứ hễ giá nhú qua đỉnh/đáy nhỏ là nhảy vào đánh Breakout. Phiên <strong>26/11/2026</strong> là ví dụ mẫu mực: cả ngày D1 chỉ dao động vỏn vẹn <strong>$55,84</strong> (từ <code>3551.32</code> đến <code>3607.16</code>) — bằng một nửa mức trung bình.
        </ArticleParagraph>

        <XauusdRealRangeVwapChart />

        <ArticleParagraph>
          Khi thấy bảng MTF báo <strong>xung đột khung lớn – khung nhỏ (hasConflict)</strong> và giá liên tục bị hút ngược về trục giữa mỗi khi rướn xa, bạn phải chuyển ngay sang <strong>Template Combo 3 · Biên VWAP</strong> (<code>range_reversion</code>) với tư duy hoàn toàn khác: <strong>bán ở mép ngoài +1,5σ / PDH, mua ở mép ngoài -1,5σ / S1, chốt lời ngay tại trục giữa VWAP / Pivot P</strong>.
        </ArticleParagraph>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <ArticleCard variant="red">
            <h4 className="font-serif text-base font-semibold text-foreground">
              Kèo 3A (Short biên trên · 12:30 VN)
            </h4>
            <ArticleParagraph>
              Giá rướn lên vượt đỉnh hôm trước <code>PDH 3589.62</code> và xuyên hẳn dải <strong>+1,5σ VWAP (3596.53)</strong> đạt đỉnh <code>3605.14</code> lúc <code>12:30 VN</code>, nhưng ngay trong cây nến M30 đó bị bán ngược đóng nhấn chìm giảm về <code>3580.43</code>. Vào <strong>SELL 3583.50</strong> khi nhịp hồi đầu nến <code>13:00</code> test lại <code>3583.85</code>, <strong>SL 3606.50</strong> ($23,00 trên đỉnh sweep), <strong>TP 3561.50</strong> (~1,0R tại mép -1,5σ) — khớp ngay trong cây <code>13:00 VN</code> (đáy <code>3561.37</code>).
            </ArticleParagraph>
          </ArticleCard>

          <ArticleCard variant="emerald">
            <h4 className="font-serif text-base font-semibold text-foreground">
              Kèo 3B (Long biên dưới · 18:00 VN)
            </h4>
            <ArticleParagraph>
              Đến <code>17:30 VN</code>, giá trượt thủng dải <strong>-1,5σ VWAP (3559.81)</strong> và chọc râu xuống tận <strong>Fib S1 (3553.62)</strong> tạo đáy <code>3552.13</code>. Ngay cây <code>18:00 VN</code>, lực cầu kéo nến đóng xanh đặc trở lại trong biên tại <strong>3566.59</strong>. Vào <strong>BUY 3566.59</strong>, <strong>SL 3550.50</strong> ($16,09 dưới mũi râu 3552.13), <strong>TP 3586.00</strong> (<strong>1,21R</strong> sát dải +1,5σ phía trên) — khớp gọn gàng lúc <code>21:30 VN</code> (<code>3586.42</code>).
            </ArticleParagraph>
          </ArticleCard>
        </div>

        <ArticleCallout variant="warning" title="Quy tắc sống còn khi đánh Combo 3 · Biên VWAP" icon={ActivityIcon}>
          Trong ngày đi ngang, tỷ lệ R:R kỳ vọng thường chỉ đạt <strong>1:1,0 – 1:1,5</strong> chứ không thể mơ 1:3,0 như ngày có xu hướng. Vì vậy bắt buộc <strong>hạ một nửa rủi ro xuống còn 0,25% vốn/lệnh</strong>, chỉ vào khi giá đã quét râu ra ngoài <code>±1,5σ</code> và rút chân đóng nến quay vào trong, và chốt dứt khoát tại trục giữa hoặc mép đối diện.
        </ArticleCallout>
      </ArticleSection>

      {/* ============================================================ */}
      {/* PHẦN 7: CÔNG THỨC TÍNH LOT & PHÒNG THỰC HÀNH                 */}
      {/* ============================================================ */}
      <ArticleSection
        id="cong-thuc-tinh-lot-va-phong-thuc-hanh"
        title="Phòng thực hành: Chọn Template theo bối cảnh & Máy tính Lot sống còn"
        subtitle="Hai lệnh cùng đặt SL $15 và $5 chỉ khác nhau về độ an toàn nếu bạn biết dùng công thức tính Lot cố định % rủi ro thay vì đi cứng một mức 0,10 hay 0,50 lot theo thói quen."
        icon={CalculatorIcon}
      >
        <ArticleParagraph>
          Bí quyết lớn nhất giúp tâm lý bình thản khi nhìn Vàng chạy mạnh không phải là gồng tinh thần, mà là <strong>cố định số tiền mất tối đa trước khi bấm lệnh</strong>. Dù Stop Loss của Setup #1 rộng <code>$14</code> hay Setup #2 rộng <code>$20</code>, công thức dưới đây đảm bảo mỗi lần sai bạn chỉ mất đúng <strong>0,25% – 0,50% tài khoản</strong>:
        </ArticleParagraph>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <LatexMath
            title="1. Công thức tính Lot XAUUSD chuẩn (1,00 lot = 100 oz)"
            math={String.raw`\text{Lot}_{\text{XAU}} = \frac{\text{Equity} \times r\%}{\text{SL}_{\text{USD}} \times 100}`}
            description="Ví dụ vốn $5.000, rủi ro r = 0,50% ($25), SL = $15 -> Lot = 25 / (15 × 100) = 0,016 -> đi 0,01 lot (an toàn) hoặc tối đa 0,02 lot."
          />

          <LatexMath
            title="2. Kỳ vọng toán học (Expectancy) giúp bạn hết sợ lệnh thua"
            math={String.raw`E = W \cdot R_{\text{avg}} - (1 - W) \cdot 1`}
            description="Với R:R = 1:2,5, bạn chỉ cần thắng 40% số lệnh (thua 6/10 lệnh) là vẫn lãi ròng E = 0,4 × 2,5 - 0,6 = +0,40R mỗi lệnh."
          />
        </div>

        <TemplateAndLotPracticeLab />
      </ArticleSection>

      {/* ============================================================ */}
      {/* PHẦN 8: PHÁC ĐỒ 14 NGÀY HỒI PHỤC & QUY TRÌNH 5 BƯỚC          */}
      {/* ============================================================ */}
      <ArticleSection
        id="lo-trinh-14-ngay-cai-nghien-va-ky-luat"
        title="Phác đồ 14 ngày hồi phục tinh thần & Quy trình 5 bước trước khi bấm chuột"
        subtitle="Đừng cố gỡ lại toàn bộ số tiền đã mất trong một tuần. Nhiệm vụ của 14 ngày tới là đưa nhịp tim và bảng lệnh của bạn trở lại trạng thái kỷ luật."
        icon={ShieldCheckIcon}
      >
        <ArticleParagraph>
          Nếu bạn vừa trải qua chuỗi ngày mất ngủ vì Vàng, tuyệt đối không nạp thêm tiền lớn để đánh gỡ. Hãy coi 14 ngày tiếp theo là giai đoạn phục hồi chức năng giao dịch với quy mô siêu nhỏ nhưng tuân thủ 100% quy trình thực chiến:
        </ArticleParagraph>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {RECOVERY_DAYS.map((block, idx) => (
            <ArticlePillarCard
              key={block.phase}
              pillarNumber={idx + 1}
              title={block.phase}
              badgeColor={idx === 0 ? "red" : idx === 1 ? "amber" : "emerald"}
            >
              <div className="space-y-2">
                <p className="font-semibold text-foreground">{block.goal}</p>
                <ul className="list-disc ps-4 space-y-1 text-xs leading-relaxed">
                  {block.actions.map((act, i) => (
                    <li key={i}>{act}</li>
                  ))}
                </ul>
              </div>
            </ArticlePillarCard>
          ))}
        </div>

        <ArticleSubheading
          badge="8.1"
          title="Checklist 5 bước bắt buộc trong 10 phút trước mỗi phiên"
          subtitle="In 5 dòng này dán ngay cạnh màn hình và không bấm BUY/SELL khi chưa tick đủ 5 bước."
        />

        <ArticleCard variant="default" className="space-y-3">
          {FIVE_STEP_CHECKLIST.map((item) => (
            <div
              key={item.step}
              className="flex flex-col sm:flex-row sm:items-start gap-2.5 pb-3 last:pb-0 border-b last:border-b-0 border-border-subtle"
            >
              <div className="sm:w-72 shrink-0 space-y-1">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                  <ClockIcon className="size-3.5 text-warning shrink-0" />
                  <span>{item.step}</span>
                </div>
                <Badge variant="outline" size="sm" className="font-mono text-[11px]">
                  Template: {item.preset}
                </Badge>
              </div>
              <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">{item.action}</p>
            </div>
          ))}
        </ArticleCard>

        <ArticleImage
          src="/images/blog/hoc-lai-can-ban-giao-dich-vang-xauusd-tren-chart-thuc-te/quy-trinh-5-buoc-giao-dich-vang.jpg"
          alt="Năm bậc thang quy trình giao dịch kỷ luật dẫn tới sự cân bằng tâm lý"
          caption="Hình 3: Điểm vào tốt chỉ chiếm một phần nhỏ; sự bình yên của trader đến từ việc định cỡ Lot đúng chuẩn và tắt màn hình về Nến Trơn ngay sau khi đặt cứng SL/TP."
        />

        <ArticleQuote
          quote="Bạn không kiểm soát được cây nến tiếp theo của XAUUSD sẽ chạy $5 hay $40. Nhưng bạn kiểm soát tuyệt đối được bốn thứ: giờ mở máy, Template đang dùng, khoảng SL bên ngoài vùng nhiễu và số tiền mất nếu lệnh đó sai."
          context="Tuyên ngôn kỷ luật trước khi quay lại giao dịch Vàng"
        />
      </ArticleSection>
    </BlogArticleShell>
  );
}
