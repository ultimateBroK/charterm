"use client";

import { useMemo, useState } from "react";
import {
  ActivityIcon,
  CalendarClockIcon,
  CompassIcon,
  LayersIcon,
  ShieldCheckIcon,
  SlidersIcon,
  TargetIcon,
} from "lucide-react";
import {
  ArticleCallout,
  ArticleCard,
  ArticleDivider,
  ArticleEpigraph,
  ArticleList,
  ArticleParagraph,
  ArticlePillarCard,
  ArticleQuote,
  ArticleSection,
  ArticleSubheading,
  BlogArticleShell,
  type BlogSectionItem,
} from "../blog-article-shell";
import { MermaidDiagram } from "../diagrams/mermaid-diagram";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { ButtonGroup } from "@/components/panelui/button-group";
import { Table } from "@/components/panelui/table";

const SECTIONS: BlogSectionItem[] = [
  {
    id: "bai-toan-quy-10k-va-ly-do-chon-hai-cap",
    label: "Bài toán quỹ 10K 2-Step GOAT và lý do chỉ chọn XAUUSD hoặc US500",
    icon: ShieldCheckIcon,
    cat: "Phần 1 · Bài toán Quỹ 10K",
  },
  {
    id: "hai-ban-tinh-vi-cau-truc-doi-lap",
    label: "Hai bản tính vi cấu trúc đối lập: Động lượng phá vỡ (XAUUSD) vs. Quét thanh khoản (US500)",
    icon: LayersIcon,
    cat: "Phần 2 · Bản tính tài sản",
  },
  {
    id: "chien-thuat-xauusd-asia-range-breakout",
    label: "Chiến thuật XAUUSD: Asia Range Breakout trong ngày (H1 chuẩn & M15 tăng tốc)",
    icon: TargetIcon,
    cat: "Phần 3 · Chiến thuật XAUUSD",
  },
  {
    id: "chien-thuat-us500-pdh-pdl-sweep-va-ny-orb",
    label: "Chiến thuật US500: PDH/PDL Liquidity Sweep & NY Open Range Breakout (H1)",
    icon: ActivityIcon,
    cat: "Phần 4 · Chiến thuật US500",
  },
  {
    id: "quan-tri-von-va-bo-tinh-lot-10k-goat",
    label: "Quản trị vốn 10K 2-Step GOAT, bảng kiểm chứng và bộ tính Lot tương tác",
    icon: SlidersIcon,
    cat: "Phần 5 · Quản trị vốn & Lot",
  },
  {
    id: "sop-lich-trinh-thuc-chien-gio-vn",
    label: "SOP thực chiến theo giờ Việt Nam (UTC+7) và 6 nguyên tắc không giữ lệnh qua đêm",
    icon: CalendarClockIcon,
    cat: "Phần 6 · SOP Giờ Việt Nam",
  },
];

const KPI_OVERVIEW = [
  {
    value: "0 lệnh qua đêm",
    label: "Toàn bộ vị thế đóng cưỡng bức lúc 20:00 UTC (03:00 VN) nếu chưa chạm TP/SL — loại bỏ hoàn toàn gap mở cửa và phí swap",
  },
  {
    value: "PF 1,50 → 2,01",
    label: "XAUUSD Asia Range Breakout thuần trong ngày: H1 25 tháng (322 lệnh, PF 1,50, giữ TB 8,7h) và M15 (57 lệnh, PF 2,01, giữ TB 7,0h)",
  },
  {
    value: "WR 58% · PF 1,63",
    label: "US500 PDH/PDL Liquidity Sweep H1 (IS PF 1,24 → OOS PF 2,32, giữ TB 4,1h) đi kèm bổ trợ NY-ORB (IS 1,35 = OOS 1,31)",
  },
  {
    value: "0,0% lỗi Daily 4%",
    label: "Khi đánh tập trung 1 cặp, tối đa 1 lệnh/ngày ở mức Risk 1,5% ($150) — luôn dư $250 đệm an toàn trước trần Daily Loss $400",
  },
];

const FIVE_PAIR_COMPARISON = [
  {
    rank: "#1",
    pair: "XAUUSD (H1 / M15)",
    strategy: "Asia Range Breakout (EOD 20:00 UTC)",
    perf: "H1: PF 1,50 (322 lệnh) · M15: PF 2,01 (57 lệnh)",
    passRate: "MC 91%–99% · Rolling 100%",
    speed: "41–109 ngày GD (~2–4 tháng)",
    verdict: "Vua tốc độ & độ dày dữ liệu — ưu tiên số 1 nếu quen nhịp Vàng",
  },
  {
    rank: "#2",
    pair: "US500 (H1)",
    strategy: "PDH/PDL Liquidity Sweep + NY-ORB (EOD 20:00 UTC)",
    perf: "Sweep: PF 1,63 (WR 58%) · NY-ORB: PF 1,33",
    passRate: "MC 81%–94% (tại 1,5% risk)",
    speed: "71–73 ngày GD (~3–3,5 tháng)",
    verdict: "Lựa chọn tốt nhất ngoài Vàng — nhịp điềm tĩnh, giữ lệnh TB chỉ 4,1h",
  },
  {
    rank: "#3",
    pair: "GBPUSD (M15)",
    strategy: "Asia Range Breakout phiên Âu–Mỹ",
    perf: "PF 1,48 (53 lệnh · mẫu ngắn 2,6 tháng)",
    passRate: "MC 93% (tụt 69% khi decay)",
    speed: "52 ngày GD",
    verdict: "Nhanh trong nhóm FX nhưng mẫu kiểm chứng còn mỏng, cần forward-test thêm",
  },
  {
    rank: "#4",
    pair: "US100 / NAS100",
    strategy: "H1 Trend Trail / M15 Breakout",
    perf: "M15 BO biến động gắt, chuỗi thua dài",
    passRate: "M15 BO chỉ 52% (Static DD fail 46%)",
    speed: "Không ổn định",
    verdict: "Râu quét gắt hơn US500 rất nhiều — dễ đâm thủng sàn tĩnh 10%",
  },
  {
    rank: "#5",
    pair: "EURUSD (H1 / H4)",
    strategy: "H1 Mean Reversion / H4 Squeeze",
    perf: "Sạch nhưng tần suất thấp (1,5–4,5 lệnh/tháng)",
    passRate: "MC 69%–75%",
    speed: "160–200 ngày GD (~8–10 tháng)",
    verdict: "Quá chậm so với mục tiêu hoàn thành 2 vòng thi quỹ trong vài tháng",
  },
];

const MICROSTRUCTURE_COMPARE = [
  {
    dimension: "Hành vi quanh đỉnh/đáy phiên trước",
    xauusd: "Khi đóng cửa dứt khoát ngoài biên phiên Á trong xu hướng chính, dòng tiền vật chất & quỹ CTA đẩy tiếp theo quán tính.",
    us500: "Thường xuyên chọc râu quét Stop-Loss ngay ngoài PDH/PDL để hấp thụ thanh khoản rồi giật ngược vào trong biên.",
  },
  {
    dimension: "Chiến thuật hợp bản tính",
    xauusd: "Thuận xu hướng: Asia Range Breakout (H1/M15), giữ nguyên TP 2,0R, không dời hòa vốn sớm.",
    us500: "Đảo chiều quét thanh khoản: PDH/PDL Sweep (chủ lực); chỉ đánh Breakout ở cửa sổ NY Open (NY-ORB).",
  },
  {
    dimension: "Chiến thuật gây lỗ nặng (Cấm dùng)",
    xauusd: "Bắt đỉnh/đáy ngược xu hướng (Judas Sweep trên 8 năm H1 lỗ -205,8R; Mean-Reversion lỗ -111,3R).",
    us500: "Mua đuổi phá đỉnh 20 nến bất kể giờ giấc (Donchian thuần trên US500 lỗ -21,3R, PF chỉ 0,31).",
  },
  {
    dimension: "Khung giờ thanh khoản vàng (Giờ VN)",
    xauusd: "14:00–22:59 VN (London Open + London/NY Overlap), biên độ mở rộng mạnh nhất 19:00–22:00 VN.",
    us500: "15:00–01:59 VN cho PDH/PDL Sweep; riêng NY-ORB tập trung đúng 20:00–00:59 VN khi sàn NYSE mở cửa.",
  },
  {
    dimension: "Thời gian giữ lệnh trung bình",
    xauusd: "7,0–8,7 giờ (vào phiên Âu/đầu Mỹ, chốt trong phiên Mỹ hoặc đóng cưỡng bức 03:00 VN).",
    us500: "4,1–4,2 giờ (giải quyết nhanh trong một nhịp phiên Mỹ, cực kỳ nhẹ tâm lý).",
  },
];

const XAU_BACKTEST_ROWS = [
  {
    variant: "XAUUSD H1 — Asia Range BO (EOD 20:00 UTC)",
    window: "25 tháng (11/2024–12/2026)",
    trades: "322 (~12,9/tháng)",
    wr: "53%",
    pfIsOos: "1,37 → 1,70 (Tổng 1,50)",
    netDd: "+44,8R / MaxDD 5,6R",
    hold: "8,7 giờ (0 qua đêm)",
  },
  {
    variant: "XAUUSD M15 — Asia Range BO (EOD 20:00 UTC)",
    window: "4,2 tháng (08/2026–12/2026)",
    trades: "57 (~13,6/tháng)",
    wr: "56%",
    pfIsOos: "1,88 → 2,22 (Tổng 2,01)",
    netDd: "+21,1R / MaxDD 6,5R",
    hold: "7,0 giờ (0 qua đêm)",
  },
];

const US500_BACKTEST_ROWS = [
  {
    variant: "US500 H1 — PDH/PDL Liquidity Sweep (Chủ lực)",
    window: "09/2026–12/2026 (1.604 nến H1)",
    trades: "31 (~9,4/tháng)",
    wr: "58%",
    pfIsOos: "1,24 → 2,32 (Tổng 1,63)",
    netDd: "+6,7R / MaxDD 4,1R",
    hold: "4,1 giờ (0 qua đêm)",
  },
  {
    variant: "US500 H1 — NY Open Range Breakout (Bổ trợ)",
    window: "09/2026–12/2026 (1.604 nến H1)",
    trades: "44 (~13,3/tháng)",
    wr: "45%",
    pfIsOos: "1,35 → 1,31 (Tổng 1,33)",
    netDd: "+5,2R / MaxDD 3,9R",
    hold: "4,2 giờ (0 qua đêm)",
  },
  {
    variant: "US500 H1 — NY Quét Hộp London (Tham khảo)",
    window: "09/2026–12/2026 (1.604 nến H1)",
    trades: "38 (~11,5/tháng)",
    wr: "53%",
    pfIsOos: "1,22 → 1,64 (Tổng 1,38)",
    netDd: "+4,3R / MaxDD 3,8R",
    hold: "3,7 giờ (0 qua đêm)",
  },
];

const GOAT_SIM_ROWS = [
  {
    setup: "XAUUSD H1 Asia BO (EOD 20 UTC)",
    risk: "1,50%",
    mcPass: "91%",
    dailyFail: "0,0%",
    staticFail: "4,3%",
    medianDays: "109 ngày GD (75 ngày nếu giữ qua EOD)",
    costFund: "$47",
  },
  {
    setup: "XAUUSD M15 Asia BO (EOD 20 UTC)",
    risk: "1,50%",
    mcPass: "99%",
    dailyFail: "0,0%",
    staticFail: "0,2%",
    medianDays: "41 ngày GD (~8 tuần)",
    costFund: "$43",
  },
  {
    setup: "US500 H1 PDH/PDL Sweep (EOD 20 UTC)",
    risk: "1,50%",
    mcPass: "94%",
    dailyFail: "0,0%",
    staticFail: "1,8%",
    medianDays: "73 ngày GD (~3,5 tháng)",
    costFund: "$46",
  },
  {
    setup: "US500 H1 NY-ORB (EOD 20 UTC)",
    risk: "1,50%",
    mcPass: "81%",
    dailyFail: "0,0%",
    staticFail: "7,4%",
    medianDays: "71 ngày GD (~3,5 tháng)",
    costFund: "$53",
  },
];

const XAU_FLOWCHART = `flowchart TD
  A["07:00–13:59 VN (00:00–06:59 UTC): Vẽ hộp Asia High / Asia Low"] --> B{"Độ rộng hộp Á hợp lệ?<br/>H1: 0,8–5,0x ATR(14) · M15: 1,5–8,0x ATR(14)"}
  B -- "Không (quá hẹp hoặc đã chạy hết biên)" --> X1["Bỏ qua phiên hôm nay"]
  B -- "Hợp lệ" --> C["14:00–22:59 VN: Chờ nến đóng phá vỡ ngoài hộp Á"]
  C --> D{"Thuận xu hướng nền?<br/>Long: Close > Baseline · Short: Close < Baseline"}
  D -- "Ngược xu hướng" --> X2["Bỏ qua tín hiệu — không đánh ngược Vàng"]
  D -- "Thuận xu hướng" --> E["Vào lệnh tại Open nến kế tiếp · Tối đa 1 lệnh/ngày"]
  E --> F["SL đặt phía đối diện hộp Á (kẹp 1,5–3,0x ATR)<br/>TP cố định 2,0R · Không dời BE sớm"]
  F --> G{"Trước 03:00 VN (20:00 UTC)<br/>chạm TP hoặc SL?"}
  G -- "Có" --> H["Hoàn tất ngày · Khóa mở lệnh mới đến 07:00 VN hôm sau"]
  G -- "Chưa" --> I["03:00 VN: Đóng lệnh tại giá thị trường (0 qua đêm)"]`;

const US500_FLOWCHART = `flowchart TD
  A["Đầu ngày: Đánh dấu PDH / PDL ngày hôm trước<br/>& Hộp phiên Âu (15:00–19:59 VN)"] --> B{"15:00–01:59 VN:<br/>Giá có chọc râu quá PDH hoặc PDL?"}
  B -- "Có" --> C{"Nến H1 đóng quay ngược vào trong biên<br/>và lực rút chân >= 55% thân+râu?"}
  C -- "Đạt chuẩn" --> D["SETUP A (Chủ lực): PDH/PDL Sweep<br/>SL sau râu + 0,3x ATR (1,3–2,8x ATR) · TP 2,0R"]
  C -- "Phá thật, không rút chân" --> E["Không bắt dao rơi — chuyển sang canh Setup B"]
  B -- "Không chạm PDH/PDL" --> E
  E --> F{"20:00–00:59 VN (Mở cửa Mỹ):<br/>Nến H1 đóng phá hộp phiên Âu thuận xu hướng?"}
  F -- "Có" --> G["SETUP B (Bổ trợ): NY-ORB<br/>SL 0,8x hộp (1,5–3,0x ATR) · TP 2,0R"]
  F -- "Không" --> X["Đứng ngoài — bảo toàn vốn 100%"]
  D --> H["03:00 VN (20:00 UTC): Tự động đóng nếu chưa chạm TP/SL"]
  G --> H`;

const VN_SCHEDULE_ROWS = [
  {
    vnTime: "07:00 – 13:59 VN (00:00–06:59 UTC)",
    xauAction: "Không vào lệnh. Để thị trường tự hình thành hộp Asia High / Asia Low sạch sẽ.",
    us500Action: "Đánh dấu PDH / PDL ngày hôm qua từ nến D1 hoặc phiên hôm trước. Kiểm tra lịch tin đỏ Mỹ trong ngày.",
  },
  {
    vnTime: "14:00 – 19:59 VN (07:00–12:59 UTC)",
    xauAction: "Bắt đầu canh phá vỡ hộp Á trên H1/M15. Khớp tối đa 1 lệnh duy nhất nếu nến đóng thoát hộp thuận xu hướng.",
    us500Action: "Bắt đầu canh Setup A (PDH/PDL Sweep) từ 15:00 VN; đồng thời để thị trường vẽ xong Hộp phiên Âu (Pre-NY).",
  },
  {
    vnTime: "20:00 – 22:59 VN (13:00–15:59 UTC)",
    xauAction: "Cửa sổ vàng cuối cùng của XAUUSD (Overlap Âu–Mỹ). Sau 23:00 VN ngừng mở mới, chỉ quản trị lệnh đang chạy.",
    us500Action: "Giờ mở cửa chứng khoán Mỹ (NYSE). Ưu tiên Setup A nếu quét PDH/PDL; nếu không có quét thì đánh Setup B (NY-ORB).",
  },
  {
    vnTime: "23:00 – 03:00 VN (16:00–20:00 UTC)",
    xauAction: "Không mở lệnh mới. Giữ nguyên SL/TP 2,0R. Nếu đến 03:00 VN chưa chạm TP/SL thì đóng tay toàn bộ.",
    us500Action: "Ngừng mở NY-ORB sau 01:00 VN, ngừng Sweep sau 02:00 VN. Đúng 03:00 VN đóng sạch vị thế — ngủ ngon, 0 rủi ro qua đêm.",
  },
];

type CalcPair = "XAUUSD" | "US500";
const CALC_SL_PRESETS: Record<CalcPair, number[]> = {
  XAUUSD: [12, 18, 25, 35],
  US500: [15, 22, 30, 45],
};

export function IntradayXauusdUs500Prop2026Article() {
  const [calcPair, setCalcPair] = useState<CalcPair>("XAUUSD");
  const [riskPct, setRiskPct] = useState<number>(1.5);
  const [slPoints, setSlPoints] = useState<number>(18);
  const [ddTier, setDdTier] = useState<"normal" | "dd45" | "dd75">("normal");

  const handleSelectCalcPair = (next: CalcPair) => {
    setCalcPair(next);
    setSlPoints(next === "XAUUSD" ? 18 : 22);
  };

  const sizing = useMemo(() => {
    const account = 10_000;
    const throttle = ddTier === "dd75" ? 0.25 : ddTier === "dd45" ? 0.5 : 1.0;
    const effRiskPct = Number((riskPct * throttle).toFixed(2));
    const riskUsd = Number(((account * effRiskPct) / 100).toFixed(0));
    const rewardUsd = Number((riskUsd * 2.0).toFixed(0));
    const usdPerPointPerLot = calcPair === "XAUUSD" ? 100 : 1;
    const rawLots = riskUsd / (slPoints * usdPerPointPerLot);
    const lotSize = Math.max(0.01, Math.floor(rawLots * 100) / 100);
    const dailyCushionUsd = Math.max(0, 400 - riskUsd);
    const winsForP1 = Math.ceil(800 / Math.max(1, rewardUsd));
    const winsForP2 = Math.ceil(600 / Math.max(1, rewardUsd));
    return {
      effRiskPct,
      riskUsd,
      rewardUsd,
      lotSize,
      dailyCushionUsd,
      winsForP1,
      winsForP2,
    };
  }, [calcPair, riskPct, slPoints, ddTier]);

  return (
    <BlogArticleShell
      sections={SECTIONS}
      themeColor="amber"
      topicLabel="Chiến thuật Intraday · XAUUSD & US500"
      readTime="18 phút đọc"
      autoNumber
    >
      <ArticleEpigraph
        kicker="Chuyên khảo Thực chiến · Giao dịch Trong ngày & Quỹ 10K 2-Step GOAT"
        quote="Trên tài khoản quỹ có trần lỗ ngày 4%, thứ giết chết tài khoản nhanh nhất không phải chuỗi thua 10 lệnh, mà là sự tham lam mở nhiều cặp tương quan cùng lúc hoặc ôm lệnh qua đêm chờ phép màu. Một cặp duy nhất, một cơ chế khớp đúng bản tính tài sản, và đóng sạch trước 20:00 UTC là con đường ngắn nhất và êm nhất để vượt qua cả hai vòng thi."
        author="Charterm Research Desk · Kiểm chứng thực nghiệm trên dữ liệu H1/M15 XAUUSD (25 tháng) & US500 (1.604 nến H1)"
        date="10/12/2026"
        icon={CompassIcon}
      />

      {/* PHẦN 1 */}
      <ArticleSection
        id="bai-toan-quy-10k-va-ly-do-chon-hai-cap"
        badge="Phần 1 · Bài toán Quỹ 10K"
        title="Bài toán quỹ 10K 2-Step GOAT và lý do chỉ chọn XAUUSD hoặc US500"
        subtitle="Giải phẫu cấu trúc rủi ro 4% Daily / 10% Static và kết quả đối chiếu thực nghiệm trên 5 cặp tài sản phổ biến nhất"
        icon={ShieldCheckIcon}
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 my-4">
          {KPI_OVERVIEW.map((card) => (
            <ArticleCard key={card.value} className="p-3.5 space-y-1.5">
              <div className="font-mono text-base sm:text-lg font-semibold text-foreground tabular-nums">
                {card.value}
              </div>
              <p className="text-xs text-muted-foreground leading-relaxed">{card.label}</p>
            </ArticleCard>
          ))}
        </div>

        <ArticleParagraph>
          Một tài khoản quỹ chuẩn <strong>10K 2-Step GOAT</strong> (phí thi $43 hoàn lại ở lần rút đầu, chia lợi nhuận 80% mỗi 2 tuần) đặt ra năm ràng buộc cốt lõi: đạt <strong>+8% ($800)</strong> ở Phase 1, đạt <strong>+6% ($600)</strong> ở Phase 2, lỗ ngày tối đa <strong>4% ($400)</strong> tính trên đỉnh Equity/Balance đầu ngày, lỗ tổng tĩnh <strong>10% ($1.000, sàn cứng $9.000)</strong>, tắt giới hạn Floating Loss 1% và <strong>không có luật Consistency</strong>.
        </ArticleParagraph>

        <ArticleParagraph>
          Việc không áp luật Consistency mang lại lợi thế cực lớn cho các chiến lược có phân phối lợi nhuận lệch dương (R:R 2:1 trở lên): bạn không bị phạt khi bắt trúng một phiên bùng nổ đẹp. Ngược lại, điểm nghẽn thực sự lại nằm ở <strong>trần lỗ ngày 4%</strong>. Trong các bài mô phỏng đa tài sản theo từng nến lịch sử, khi mở đồng thời 3 lệnh ở mức risk 1,5%/lệnh trên nhiều cặp, chỉ cần một bản tin CPI hoặc FOMC quét SL cả 3 vị thế trong cùng ngày là tài khoản bốc hơi 4,5% — bị loại ngay lập tức dù tổng lỗ vẫn còn rất xa ngưỡng 10%.
        </ArticleParagraph>

        <ArticleCallout variant="success" title="Lợi thế độc quyền của việc đánh tập trung 1 cặp & không giữ qua đêm">
          Khi thu hẹp kỷ luật xuống <strong>chỉ 1 cặp duy nhất, tối đa 1 lệnh/ngày và tự đóng trước 20:00 UTC (03:00 VN)</strong>, bạn triệt tiêu đồng thời 3 rủi ro lớn nhất: (1) rủi ro tương quan chéo nhiều cặp cùng chạm SL, (2) rủi ro nhảy giá (gap) lúc chuyển ngày hoặc tin châu Á lúc nửa đêm, và (3) rủi ro vượt trần lỗ ngày 4% — bởi một lệnh thua tối đa 1,5% ($150) hoặc 2,0% ($200) luôn nằm rất xa mức -$400.
        </ArticleCallout>

        <ArticleSubheading badge="1.1" title="Đối chiếu thực nghiệm 5 cặp tài sản (XAUUSD, US500, GBPUSD, US100, EURUSD)" />

        <ArticleParagraph>
          Khi chạy cùng một khung giả lập 10K 2-Step GOAT (đã trừ đủ spread, hoa hồng và trượt giá thực tế: $0,65 trên XAUUSD, 1,2 điểm trên US500, 3,5 điểm trên US100, 2,4–2,9 pips trên EURUSD/GBPUSD), thứ hạng về hiệu quả và tốc độ pass quỹ hiện ra rất rõ:
        </ArticleParagraph>

        <div className="my-4 overflow-x-auto rounded-xl border border-border/70">
          <Table>
            <Table.Header>
              <Table.Row>
                <Table.Head>Hạng</Table.Head>
                <Table.Head>Cặp giao dịch</Table.Head>
                <Table.Head>Chiến thuật Intraday tối ưu</Table.Head>
                <Table.Head>Hiệu suất thực nghiệm</Table.Head>
                <Table.Head>Pass 2-Step (1,5%)</Table.Head>
                <Table.Head>Tốc độ TB</Table.Head>
                <Table.Head>Kết luận</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {FIVE_PAIR_COMPARISON.map((row) => (
                <Table.Row key={row.pair}>
                  <Table.Cell className="font-mono font-semibold">{row.rank}</Table.Cell>
                  <Table.Cell className="font-semibold whitespace-nowrap">{row.pair}</Table.Cell>
                  <Table.Cell className="text-xs">{row.strategy}</Table.Cell>
                  <Table.Cell className="font-mono text-xs">{row.perf}</Table.Cell>
                  <Table.Cell className="font-mono text-xs font-semibold">{row.passRate}</Table.Cell>
                  <Table.Cell className="font-mono text-xs whitespace-nowrap">{row.speed}</Table.Cell>
                  <Table.Cell className="text-xs text-muted-foreground">{row.verdict}</Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        </div>

        <ArticleParagraph>
          Kết quả giải thích trọn vẹn câu hỏi nên giữ Vàng hay đổi cặp: <strong>XAUUSD</strong> vẫn là lựa chọn số 1 để pass nhanh và dày dữ liệu kiểm chứng nhất (25 tháng H1 liên tục). Nếu bạn muốn chuyển sang một cặp điềm tĩnh hơn, giữ lệnh ngắn hơn và ít cảm giác "điên" hơn Vàng, <strong>US500</strong> vượt trội hoàn toàn so với US100 (ít râu quét phá sàn tĩnh hơn hẳn) và nhanh hơn gấp đôi so với EURUSD.
        </ArticleParagraph>
      </ArticleSection>

      <ArticleDivider />

      {/* PHẦN 2 */}
      <ArticleSection
        id="hai-ban-tinh-vi-cau-truc-doi-lap"
        badge="Phần 2 · Bản tính tài sản"
        title="Hai bản tính vi cấu trúc đối lập: Động lượng phá vỡ (XAUUSD) vs. Quét thanh khoản (US500)"
        subtitle="Sai lầm lớn nhất của trader đổi cặp là mang nguyên thói quen đánh Vàng áp sang chỉ số S&P 500 — dữ liệu chứng minh hai tài sản này vận hành gần như ngược nhau"
        icon={LayersIcon}
      >
        <ArticleParagraph>
          Trước khi học từng điểm vào lệnh, bạn phải nắm chắc một sự thật định lượng: <strong>không tồn tại một kiểu vào lệnh vạn năng cho cả Vàng lẫn chỉ số chứng khoán Mỹ</strong>. Dữ liệu lịch sử cho thấy hai tài sản này phản ứng trái ngược nhau ngay tại các ranh giới thanh khoản quan trọng trong ngày.
        </ArticleParagraph>

        <div className="my-4 overflow-x-auto rounded-xl border border-border/70">
          <Table>
            <Table.Header>
              <Table.Row>
                <Table.Head>Tiêu chí vi cấu trúc</Table.Head>
                <Table.Head>XAUUSD (Vàng giao ngay)</Table.Head>
                <Table.Head>US500 (Chỉ số S&amp;P 500)</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {MICROSTRUCTURE_COMPARE.map((row) => (
                <Table.Row key={row.dimension}>
                  <Table.Cell className="font-semibold text-xs whitespace-nowrap">{row.dimension}</Table.Cell>
                  <Table.Cell className="text-xs leading-relaxed">{row.xauusd}</Table.Cell>
                  <Table.Cell className="text-xs leading-relaxed">{row.us500}</Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        </div>

        <ArticleQuote
          quote="Trên XAUUSD, phần lớn tiền đến từ việc đi theo dòng chảy phá vỡ ngay khi biên độ phiên Á bị bẻ gãy. Trên US500, phần lớn tiền đến từ việc kiên nhẫn chờ các cú quét Stop-Loss quanh đỉnh/đáy ngày trước thất bại, hoặc chỉ đánh phá vỡ đúng 4 giờ đầu mở cửa chứng khoán Mỹ."
          context="Nguyên tắc thiết kế hệ thống thuần trong ngày"
        />

        <ArticleCallout variant="warning" title="Vì sao dời Stop-Loss về hòa vốn sớm (BE ở 1R) lại hại chiến thuật Breakout?">
          Trong các vòng thử nghiệm đối chứng trên cả Vàng lẫn FX/Chỉ số, việc tự động kéo SL về điểm vào ngay khi lệnh mới chạy +1,0R thường đẩy Win Rate nhìn có vẻ tăng lên (trên 50%), nhưng tổng lợi nhuận lại <strong>giảm mạnh hoặc chuyển âm</strong>. Nguyên nhân: giá thường retest lại mép hộp phá vỡ một nhịp trước khi chạy đủ 2,0R; dời BE quá sớm biến hàng loạt lệnh thắng +2,0R thành lệnh hòa +0,0R trong khi mọi lệnh thua vẫn giữ nguyên -1,0R.
        </ArticleCallout>
      </ArticleSection>

      <ArticleDivider />

      {/* PHẦN 3 */}
      <ArticleSection
        id="chien-thuat-xauusd-asia-range-breakout"
        badge="Phần 3 · Chiến thuật XAUUSD"
        title="Chiến thuật XAUUSD: Asia Range Breakout trong ngày (H1 chuẩn & M15 tăng tốc)"
        subtitle="Khai thác sự chênh lệch thanh khoản giữa phiên Á nén biên độ và phiên Âu–Mỹ mở rộng xu hướng — không chỉ báo rườm rà, không giữ qua đêm"
        icon={TargetIcon}
      >
        <ArticleSubheading badge="3.1" title="Cơ chế tạo biên lợi nhuận" />
        <ArticleParagraph>
          Trong khung giờ phiên Á (<strong>00:00–06:59 UTC</strong>, tức <strong>07:00–13:59 giờ Việt Nam</strong>), khối lượng giao dịch Vàng mỏng hơn phiên Mỹ từ 2 đến 2,5 lần. Giá thường dao động trong một chiếc hộp tích lũy rõ ràng giữa đỉnh Á (<code>Asia High</code>) và đáy Á (<code>Asia Low</code>), nơi cả hai phía phe mua và phe bán đều đặt lệnh chờ phá vỡ lẫn lệnh dừng lỗ. Khi thanh khoản London mở cửa từ <strong>14:00 VN</strong> và chồng lấn với New York từ <strong>19:00–22:59 VN</strong>, nến đóng cửa dứt khoát ra ngoài hộp Á thuận xu hướng nền sẽ kích hoạt hiệu ứng mất cân bằng dòng lệnh kéo dài 4–8 tiếng liên tiếp.
        </ArticleParagraph>

        <ArticleSubheading badge="3.2" title="Quy tắc thực thi 5 bước (Cả hai phiên bản H1 và M15)" />
        <ArticleList ordered>
          <li>
            <strong>Bước 1 — Đóng khung Hộp phiên Á (07:00–13:59 VN):</strong> Kẻ hai đường ngang tại giá cao nhất (<code>Asia High</code>) và thấp nhất (<code>Asia Low</code>) của toàn bộ các nến từ 00:00 đến 06:59 UTC.
          </li>
          <li>
            <strong>Bước 2 — Lọc độ rộng hộp bằng ATR(14):</strong> Chỉ giao dịch khi biên độ hộp Á nằm trong vùng nén lành mạnh: <strong>0,8 đến 5,0 lần ATR(14)</strong> trên khung <strong>H1</strong>, hoặc <strong>1,5 đến 8,0 lần ATR(14)</strong> trên khung <strong>M15</strong>. Nếu hộp nhỏ hơn mức tối thiểu, thị trường quá chết dễ quét 2 đầu; nếu rộng hơn mức tối đa, phiên Á đã tiêu hết năng lượng ngày.
          </li>
          <li>
            <strong>Bước 3 — Xác nhận xu hướng nền &amp; Tín hiệu đóng nến (14:00–22:59 VN):</strong> Chỉ vào <strong>BUY</strong> khi nến đóng cửa <em>hoàn toàn phía trên</em> <code>Asia High</code> (nến liền trước vẫn nằm trong hộp) và giá đang nằm trên đường xu hướng nền (đường trung bình hàm mũ 100 nến trên H1 hoặc 200 nến trên M15). Làm ngược lại cho <strong>SELL</strong> khi nến đóng <em>dưới</em> <code>Asia Low</code> và dưới xu hướng nền. <strong>Tuyệt đối không vào khi nến chưa đóng cửa.</strong>
          </li>
          <li>
            <strong>Bước 4 — Đặt Stop-Loss cấu trúc &amp; Take-Profit cố định 2,0R:</strong> Đặt SL tại mép đối diện của hộp Á (với H1 kẹp trong khoảng <strong>1,5–3,0x ATR</strong>; với M15 dùng 75% độ rộng hộp kẹp trong <strong>2,0–4,0x ATR</strong>). Đặt TP cố định bằng <strong>2,0 lần khoảng SL</strong>. Không dời SL lên hòa vốn sớm và không nhồi thêm lệnh.
          </li>
          <li>
            <strong>Bước 5 — Luật cắt cuối ngày (EOD Flatten 03:00 VN / 20:00 UTC):</strong> Đúng <strong>20:00 UTC (03:00 sáng giờ VN)</strong>, nếu lệnh chưa chạm TP hoặc SL thì lập tức đóng toàn bộ theo giá thị trường. Mỗi ngày tối đa <strong>1 lệnh duy nhất</strong>.
          </li>
        </ArticleList>

        <div className="my-5">
          <MermaidDiagram
            chart={XAU_FLOWCHART}
            title="Sơ đồ ra quyết định thực chiến — XAUUSD Asia Range Breakout (Thuần trong ngày)"
          />
        </div>

        <ArticleSubheading badge="3.3" title="Kết quả kiểm chứng định lượng (In-Sample vs. Out-of-Sample)" />
        <div className="my-4 overflow-x-auto rounded-xl border border-border/70">
          <Table>
            <Table.Header>
              <Table.Row>
                <Table.Head>Phiên bản chiến thuật</Table.Head>
                <Table.Head>Giai đoạn dữ liệu</Table.Head>
                <Table.Head>Số lệnh</Table.Head>
                <Table.Head>Win Rate</Table.Head>
                <Table.Head>PF (IS → OOS)</Table.Head>
                <Table.Head>Lãi ròng / Max DD</Table.Head>
                <Table.Head>Giữ lệnh TB</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {XAU_BACKTEST_ROWS.map((r) => (
                <Table.Row key={r.variant}>
                  <Table.Cell className="font-semibold text-xs">{r.variant}</Table.Cell>
                  <Table.Cell className="text-xs">{r.window}</Table.Cell>
                  <Table.Cell className="font-mono text-xs">{r.trades}</Table.Cell>
                  <Table.Cell className="font-mono text-xs font-semibold">{r.wr}</Table.Cell>
                  <Table.Cell className="font-mono text-xs font-semibold">{r.pfIsOos}</Table.Cell>
                  <Table.Cell className="font-mono text-xs">{r.netDd}</Table.Cell>
                  <Table.Cell className="font-mono text-xs">{r.hold}</Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        </div>

        <ArticleCallout variant="info" title="Chọn H1 hay M15 trên XAUUSD?">
          <strong>Khung H1</strong> có độ tin cậy thống kê vượt trội (322 lệnh xuyên suốt 25 tháng, PF tăng ổn định từ 1,37 ở giai đoạn huấn luyện lên 1,70 ở giai đoạn kiểm định mù OOS). <strong>Khung M15</strong> vào lệnh sớm hơn nên đạt PF 2,01 và pass 2 vòng chỉ trong ~41 ngày giao dịch, nhưng dữ liệu kiểm định mới dài 4,2 tháng (57 lệnh). Cách dùng thông minh nhất: <strong>lấy H1 làm chuẩn chính</strong>, chỉ chuyển sang M15 khi bạn đã thử nghiệm thực tế ít nhất 2 tuần và spread tài khoản quỹ của bạn thấp hơn $0,30.
        </ArticleCallout>

        <ArticleSubheading badge="3.4" title="4 sai lầm chết người cần tránh khi đánh XAUUSD" />
        <ArticleList>
          <li>
            <strong>Đu lệnh theo râu nến chưa đóng:</strong> Giờ mở cửa London (14:00–15:00 VN) nổi tiếng với các cú giả phá vỡ kéo râu 5–8 giá rồi rút ngược vào hộp. Chỉ bấm lệnh khi nến H1/M15 đã đóng hẳn bên ngoài biên.
          </li>
          <li>
            <strong>Đánh ngược xu hướng nền:</strong> Bỏ qua bộ lọc xu hướng để bán bắt đỉnh khi Vàng đang trong sóng tăng mạnh khiến tỷ lệ thắng tụt từ 53% xuống dưới 38%.
          </li>
          <li>
            <strong>Mở lệnh sau 23:00 VN (16:00 UTC):</strong> Sau nửa đầu phiên Mỹ, động lực trong ngày suy yếu rõ rệt; lệnh vào muộn rất khó kịp chạm 2,0R trước mốc đóng cưỡng bức 03:00 VN.
          </li>
          <li>
            <strong>Gồng lệnh khi Vàng bước vào pha đi ngang dài ngày:</strong> Chiến thuật Breakout mạnh nhất khi Vàng có sóng rõ (2024–2026). Nếu gặp chu kỳ Vàng đi ngang siêu hẹp nhiều tuần liên tiếp và chuỗi thua chạm -4,5% DD, hãy tự động hạ risk về một nửa (0,75%) thay vì gồng cỡ lệnh cũ.
          </li>
        </ArticleList>
      </ArticleSection>

      <ArticleDivider />

      {/* PHẦN 4 */}
      <ArticleSection
        id="chien-thuat-us500-pdh-pdl-sweep-va-ny-orb"
        badge="Phần 4 · Chiến thuật US500"
        title="Chiến thuật US500: PDH/PDL Liquidity Sweep & NY Open Range Breakout (H1)"
        subtitle="Hai động cơ bổ trợ nhau trên khung H1 — giải quyết dứt điểm trong 4 giờ phiên Mỹ, không bị cuốn vào bẫy mua đuổi đỉnh của chỉ số chứng khoán"
        icon={ActivityIcon}
      >
        <ArticleParagraph>
          Khác với Vàng, chỉ số <strong>US500 (S&amp;P 500)</strong> chịu sự chi phối của dòng lệnh phòng hộ quyền chọn (0DTE options), quỹ cân bằng danh mục và các tổ chức tạo lập thị trường tại New York. Thanh khoản thực sự chỉ tập trung quanh <strong>đỉnh/đáy ngày hôm trước (PDH/PDL)</strong> và <strong>cửa sổ mở cửa chứng khoán Mỹ (20:00–00:59 VN)</strong>. Thay vì đánh một mẫu hình duy nhất, trader US500 trong ngày sử dụng hệ thống 2 tầng ưu tiên trên khung <strong>H1</strong>:
        </ArticleParagraph>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 my-4">
          <ArticlePillarCard
            pillarNumber="A"
            kicker="Setup A · Chủ lực (Ưu tiên 1)"
            title="PDH / PDL Liquidity Sweep (H1)"
            badgeColor="emerald"
          >
            <p className="text-xs leading-relaxed text-muted-foreground">
              Đón cú quét thanh khoản đỉnh hoặc đáy ngày hôm trước trong khung 15:00–01:59 VN (08:00–18:59 UTC). Chờ râu nến H1 chọc thủng PDL (hoặc PDH) rồi đóng cửa quay ngược vào trong biên với lực rút chân chiếm từ 55% độ dài nến trở lên. SL đặt sau đuôi râu + 0,3x ATR (kẹp 1,3–2,8x ATR), TP cố định 2,0R, tự đóng 03:00 VN.
            </p>
            <div className="mt-2 font-mono text-xs font-semibold text-foreground">
              WR 58% · PF 1,63 (IS 1,24 → OOS 2,32) · Giữ TB 4,1h
            </div>
          </ArticlePillarCard>
          <ArticlePillarCard
            pillarNumber="B"
            kicker="Setup B · Bổ trợ (Khi không có Sweep)"
            title="NY Open Range Breakout (H1)"
            badgeColor="amber"
          >
            <p className="text-xs leading-relaxed text-muted-foreground">
              Nếu giá không quét PDH/PDL, lấy biên độ phiên Âu (15:00–19:59 VN / 08:00–12:59 UTC) làm hộp tham chiếu. Đúng khung mở cửa Mỹ 20:00–00:59 VN (13:00–17:59 UTC), vào lệnh khi nến H1 đóng phá vỡ hộp thuận xu hướng nền (Baseline 100 H1). SL bằng 0,8 lần hộp (kẹp 1,5–3,0x ATR), TP 2,0R, tự đóng 03:00 VN.
            </p>
            <div className="mt-2 font-mono text-xs font-semibold text-foreground">
              WR 45% · PF 1,33 (IS 1,35 = OOS 1,31) · Giữ TB 4,2h
            </div>
          </ArticlePillarCard>
        </div>

        <div className="my-5">
          <MermaidDiagram
            chart={US500_FLOWCHART}
            title="Sơ đồ phân luồng Setup A (PDH/PDL Sweep) và Setup B (NY-ORB) trên US500 H1"
          />
        </div>

        <ArticleSubheading badge="4.1" title="Bằng chứng định lượng trên US500 H1 (Đóng sạch trước 20:00 UTC)" />
        <div className="my-4 overflow-x-auto rounded-xl border border-border/70">
          <Table>
            <Table.Header>
              <Table.Row>
                <Table.Head>Biến thể US500 H1 (Intraday-Only)</Table.Head>
                <Table.Head>Dữ liệu kiểm chứng</Table.Head>
                <Table.Head>Số lệnh</Table.Head>
                <Table.Head>Win Rate</Table.Head>
                <Table.Head>PF (IS → OOS)</Table.Head>
                <Table.Head>Lãi ròng / Max DD</Table.Head>
                <Table.Head>Giữ TB</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {US500_BACKTEST_ROWS.map((r) => (
                <Table.Row key={r.variant}>
                  <Table.Cell className="font-semibold text-xs">{r.variant}</Table.Cell>
                  <Table.Cell className="text-xs">{r.window}</Table.Cell>
                  <Table.Cell className="font-mono text-xs">{r.trades}</Table.Cell>
                  <Table.Cell className="font-mono text-xs font-semibold">{r.wr}</Table.Cell>
                  <Table.Cell className="font-mono text-xs font-semibold">{r.pfIsOos}</Table.Cell>
                  <Table.Cell className="font-mono text-xs">{r.netDd}</Table.Cell>
                  <Table.Cell className="font-mono text-xs">{r.hold}</Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        </div>

        <ArticleCallout variant="success" title="Điểm sáng tâm lý khi giao dịch US500 thay cho XAUUSD">
          Thời gian giữ lệnh trung bình của cả hai Setup trên US500 chỉ <strong>4,1 đến 4,2 giờ</strong> — tức gần như toàn bộ lệnh mở lúc 20:00–22:00 VN đều kết thúc dứt khoát ngay trong buổi tối trước khi đi ngủ, rất ít khi phải thức chờ đến 03:00 sáng. Ngoài ra, lưu ý kiểm tra kỹ quy ước kích thước hợp đồng của quỹ (1 lot US500 có nơi tính $1/điểm, có nơi tính $10/điểm) và đòn bẩy chỉ số thường chỉ là <strong>1:20</strong>.
        </ArticleCallout>
      </ArticleSection>

      <ArticleDivider />

      {/* PHẦN 5 */}
      <ArticleSection
        id="quan-tri-von-va-bo-tinh-lot-10k-goat"
        badge="Phần 5 · Quản trị vốn & Lot"
        title="Quản trị vốn 10K 2-Step GOAT, bảng kiểm chứng và bộ tính Lot tương tác"
        subtitle="Biến lợi thế thống kê thành tỷ lệ pass trên 90% bằng kỷ luật 1 lệnh/ngày, giảm tốc khi drawdown và cắt risk khi cận đích"
        icon={SlidersIcon}
      >
        <ArticleSubheading badge="5.1" title="Bộ 4 quy tắc khóa rủi ro dành riêng cho tài khoản 10K 2-Step GOAT" />
        <ArticleList ordered>
          <li>
            <strong>Mức Risk chuẩn giai đoạn thi: 1,50%/lệnh ($150) — tối đa 1 lệnh/ngày.</strong> Với 1 lệnh duy nhất mỗi ngày, kể cả khi bị trượt giá nặng thêm 15% thì lỗ ngày cao nhất chỉ ~1,7% ($170), còn cách trần Daily DD 4% ($400) tới $230. Nếu muốn tăng tốc ở giai đoạn tài khoản đang dương, tối đa chỉ nâng lên <strong>2,00% ($200)</strong> và tuyệt đối không mở lệnh thứ 2 khi lệnh đầu thua.
          </li>
          <li>
            <strong>Giảm tốc Anti-Martingale theo bậc Drawdown:</strong> Khi Equity tụt xuống <strong>&lt;= $9.550 (-4,5% DD)</strong>, tự động cắt risk xuống còn <strong>50%</strong> (0,75% = $75/lệnh). Nếu tụt xuống <strong>&lt;= $9.250 (-7,5% DD)</strong>, cắt tiếp xuống <strong>25%</strong> (0,375% = $37,5/lệnh) cho tới khi hồi lại trên $9.600. Cơ chế này khiến việc chạm sàn tĩnh $9.000 gần như bất khả thi.
          </li>
          <li>
            <strong>Cắt Risk khi cận đích (Target-Proximity Cap):</strong> Khi tài khoản ở mức +6,5% (chỉ còn thiếu $150 để xong Phase 1 +8%), đừng mạo hiểm đặt cược $150 để ăn $300 — hãy hạ risk xuống đúng <strong>$80 (0,8%)</strong> sao cho 1 lệnh TP 2,0R (+$160) đưa bạn vượt đích an toàn tuyệt đối.
          </li>
          <li>
            <strong>Chuyển sang chế độ Funded (Giữ tài khoản rút 80% mỗi 2 tuần):</strong> Ngay khi nhận tài khoản cấp vốn $10.000, hạ risk cố định xuống <strong>0,75%/lệnh ($75)</strong> để tối đa hóa tỷ lệ sống sót cả năm (&gt; 95%) và rút tiền đều đặn mỗi 10 ngày giao dịch.
          </li>
        </ArticleList>

        <ArticleSubheading badge="5.2" title="Công cụ tính Lot & Vùng đệm Daily DD 4% cho tài khoản $10.000" />
        <ArticleCard className="my-4 p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-muted-foreground">Cặp:</span>
              <ButtonGroup>
                {(["XAUUSD", "US500"] as const).map((p) => (
                  <Button
                    key={p}
                    size="xs"
                    variant={calcPair === p ? "default" : "outline"}
                    onClick={() => handleSelectCalcPair(p)}
                  >
                    {p}
                  </Button>
                ))}
              </ButtonGroup>

              <span className="text-xs font-semibold text-muted-foreground ml-1">Risk gốc:</span>
              <ButtonGroup>
                {[1.0, 1.5, 2.0].map((r) => (
                  <Button
                    key={r}
                    size="xs"
                    variant={riskPct === r ? "default" : "outline"}
                    onClick={() => setRiskPct(r)}
                  >
                    {r.toFixed(1)}%
                  </Button>
                ))}
              </ButtonGroup>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-muted-foreground">Trạng thái vốn:</span>
              <ButtonGroup>
                {(
                  [
                    { id: "normal", label: "Bình thường" },
                    { id: "dd45", label: "DD >= 4,5% (50%)" },
                    { id: "dd75", label: "DD >= 7,5% (25%)" },
                  ] as const
                ).map((t) => (
                  <Button
                    key={t.id}
                    size="xs"
                    variant={ddTier === t.id ? "default" : "outline"}
                    onClick={() => setDdTier(t.id)}
                  >
                    {t.label}
                  </Button>
                ))}
              </ButtonGroup>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-muted-foreground">
              Khoảng Stop-Loss ({calcPair === "XAUUSD" ? "USD/oz" : "điểm chỉ số"}):
            </span>
            <ButtonGroup>
              {CALC_SL_PRESETS[calcPair].map((pts) => (
                <Button
                  key={pts}
                  size="xs"
                  variant={slPoints === pts ? "default" : "outline"}
                  onClick={() => setSlPoints(pts)}
                >
                  {pts} {calcPair === "XAUUSD" ? "giá" : "pts"}
                </Button>
              ))}
            </ButtonGroup>
            <Badge variant="outline" size="sm" className="font-mono text-[11px]">
              {calcPair === "XAUUSD" ? "1 lot = 100 oz ($100/giá)" : "1 lot chuẩn CFD = $1/điểm"}
            </Badge>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-border/60">
            <div className="rounded-lg border border-border/70 bg-muted/30 p-3">
              <div className="text-[11px] text-muted-foreground">Khối lượng (Lot)</div>
              <div className="mt-1 font-mono text-lg font-bold text-foreground tabular-nums">
                {sizing.lotSize.toFixed(2)} lot
              </div>
              <div className="text-[11px] text-muted-foreground">
                Risk thực tế: {sizing.effRiskPct}%
              </div>
            </div>
            <div className="rounded-lg border border-border/70 bg-muted/30 p-3">
              <div className="text-[11px] text-muted-foreground">Rủi ro / Mục tiêu 2R</div>
              <div className="mt-1 font-mono text-lg font-bold text-foreground tabular-nums">
                -${sizing.riskUsd} / +${sizing.rewardUsd}
              </div>
              <div className="text-[11px] text-muted-foreground">Tỷ lệ R:R cố định 1:2</div>
            </div>
            <div className="rounded-lg border border-border/70 bg-muted/30 p-3">
              <div className="text-[11px] text-muted-foreground">Đệm an toàn Daily 4%</div>
              <div className="mt-1 font-mono text-lg font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                +${sizing.dailyCushionUsd}
              </div>
              <div className="text-[11px] text-muted-foreground">Còn dư trước trần -$400</div>
            </div>
            <div className="rounded-lg border border-border/70 bg-muted/30 p-3">
              <div className="text-[11px] text-muted-foreground">Số lệnh TP ròng để Pass</div>
              <div className="mt-1 font-mono text-lg font-bold text-foreground tabular-nums">
                P1: {sizing.winsForP1} · P2: {sizing.winsForP2}
              </div>
              <div className="text-[11px] text-muted-foreground">P1 +$800 · P2 +$600</div>
            </div>
          </div>
        </ArticleCard>

        <ArticleSubheading badge="5.3" title="Kết quả giả lập 3.000 lượt thi Quỹ 10K 2-Step GOAT (Thuần Intraday)" />
        <div className="my-4 overflow-x-auto rounded-xl border border-border/70">
          <Table>
            <Table.Header>
              <Table.Row>
                <Table.Head>Chiến thuật (EOD 20:00 UTC)</Table.Head>
                <Table.Head>Risk</Table.Head>
                <Table.Head>Pass cả 2 vòng</Table.Head>
                <Table.Head>Lỗi Daily 4%</Table.Head>
                <Table.Head>Lỗi Static 10%</Table.Head>
                <Table.Head>Trung vị thời gian Pass</Table.Head>
                <Table.Head>Chi phí lấy quỹ</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {GOAT_SIM_ROWS.map((row) => (
                <Table.Row key={row.setup}>
                  <Table.Cell className="font-semibold text-xs">{row.setup}</Table.Cell>
                  <Table.Cell className="font-mono text-xs">{row.risk}</Table.Cell>
                  <Table.Cell className="font-mono text-xs font-bold text-emerald-600 dark:text-emerald-400">
                    {row.mcPass}
                  </Table.Cell>
                  <Table.Cell className="font-mono text-xs">{row.dailyFail}</Table.Cell>
                  <Table.Cell className="font-mono text-xs">{row.staticFail}</Table.Cell>
                  <Table.Cell className="font-mono text-xs">{row.medianDays}</Table.Cell>
                  <Table.Cell className="font-mono text-xs font-semibold">{row.costFund}</Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        </div>

        <ArticleCallout variant="warning" title="Kiểm định thực tế khi chất lượng khớp lệnh suy giảm (-0,10R/lệnh)">
          Để tránh ảo tưởng từ backtest đẹp, mọi chiến thuật đều được kiểm thử thêm kịch bản khắc nghiệt: trừ thêm <strong>-0,10R vào mỗi lệnh</strong> (tương đương trượt giá + sai lệch tâm lý ngoài đời thực). Trong kịch bản xấu đó, tỷ lệ pass trọn bộ 2 vòng vẫn đạt <strong>67%–97% trên XAUUSD</strong> và <strong>72%–77% trên US500</strong> — tương ứng chi phí kỳ vọng chỉ $44–$65 để sở hữu một tài khoản cấp vốn $10.000.
        </ArticleCallout>
      </ArticleSection>

      <ArticleDivider />

      {/* PHẦN 6 */}
      <ArticleSection
        id="sop-lich-trinh-thuc-chien-gio-vn"
        badge="Phần 6 · SOP Giờ Việt Nam"
        title="SOP thực chiến theo giờ Việt Nam (UTC+7) và 6 nguyên tắc không giữ lệnh qua đêm"
        subtitle="Lịch sinh hoạt và checklist gọn nhẹ để giao dịch kỷ luật trên biểu đồ thực tế mà không cần dán mắt vào màn hình cả ngày"
        icon={CalendarClockIcon}
      >
        <div className="my-4 overflow-x-auto rounded-xl border border-border/70">
          <Table>
            <Table.Header>
              <Table.Row>
                <Table.Head>Khung giờ Việt Nam (UTC+7)</Table.Head>
                <Table.Head>Hành động nếu chọn XAUUSD</Table.Head>
                <Table.Head>Hành động nếu chọn US500</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {VN_SCHEDULE_ROWS.map((row) => (
                <Table.Row key={row.vnTime}>
                  <Table.Cell className="font-mono text-xs font-semibold whitespace-nowrap">{row.vnTime}</Table.Cell>
                  <Table.Cell className="text-xs leading-relaxed">{row.xauAction}</Table.Cell>
                  <Table.Cell className="text-xs leading-relaxed">{row.us500Action}</Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        </div>

        <ArticleSubheading badge="6.1" title="Checklist 6 điểm bắt buộc trước khi bấm nút vào lệnh" />
        <ArticleList ordered>
          <li>
            <strong>Đã kiểm tra lịch tin đỏ (CPI, NFP, FOMC, PPI):</strong> Không đặt lệnh mới trong vòng 15 phút trước khi tin đỏ của USD công bố; đợi nến sau tin đóng cửa ổn định.
          </li>
          <li>
            <strong>Đúng cặp đã cam kết cho cả vòng thi:</strong> Nếu chọn XAUUSD thì chỉ nhìn XAUUSD; nếu chọn US500 thì chỉ nhìn US500. Không nhảy qua nhảy lại giữa hai cặp sau một lệnh thua.
          </li>
          <li>
            <strong>Nến tín hiệu đã đóng cửa hoàn toàn:</strong> Phá vỡ sạch khỏi hộp Á (XAUUSD) hoặc rút chân &gt;= 55% trở lại biên PDH/PDL (US500).
          </li>
          <li>
            <strong>Lot size khớp chính xác với bậc rủi ro hiện tại:</strong> 1,5% khi bình thường; 0,75% khi DD &gt;= 4,5%; tự giảm risk khi chỉ còn cách đích Phase 1/Phase 2 dưới 2%.
          </li>
          <li>
            <strong>SL cứng và TP 2,0R đã nhập sẵn trên sàn:</strong> Không bao giờ nới SL ra xa và không dời BE sớm trước khi lệnh có lý do cấu trúc rõ ràng.
          </li>
          <li>
            <strong>Hẹn báo thức 02:55 VN (19:55 UTC):</strong> Nếu lệnh vẫn đang mở khi gần hết ngày giao dịch, chủ động đóng sạch tại giá thị trường lúc 03:00 VN — bảo vệ tuyệt đối nguyên tắc không giữ lệnh qua đêm.
          </li>
        </ArticleList>

        <ArticleCallout variant="success" title="Lời khuyên cuối trước khi mua gói 10K 2-Step GOAT">
          Hãy chạy thử đúng 10 phiên giao dịch liên tiếp trên tài khoản Demo theo quy trình ở Phần 6 (giữ đúng 1 cặp bạn thấy hợp nhịp sinh học giờ Việt Nam hơn: <strong>XAUUSD</strong> nếu rảnh chiều–tối từ 14:00 VN, hoặc <strong>US500</strong> nếu chỉ giao dịch buổi tối từ 20:00 VN). Khi bạn tuân thủ đủ 10 ngày không phá luật 1 lệnh/ngày và 0 giữ qua đêm, xác suất toán học sẽ tự làm phần việc còn lại.
        </ArticleCallout>
      </ArticleSection>
    </BlogArticleShell>
  );
}
