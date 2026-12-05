"use client";

import { useMemo, useState } from "react";
import {
  ActivityIcon,
  AlertTriangleIcon,
  BookOpenIcon,
  CalculatorIcon,
  CandlestickChart as CandlestickIcon,
  CheckCircle2Icon,
  ClockIcon,
  CompassIcon,
  CrosshairIcon,
  LayersIcon,
  ShieldCheckIcon,
  TargetIcon,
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
import { LatexMath } from "../diagrams/latex-math";
import { MermaidDiagram } from "../diagrams/mermaid-diagram";
import { PlaybookDcaHazardChart } from "../diagrams/charts/playbook-dca-hazard-chart";
import { PlaybookExpectancyRrChart } from "../diagrams/charts/playbook-expectancy-rr-chart";
import { PlaybookLosingStreakChart } from "../diagrams/charts/playbook-losing-streak-chart";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { ButtonGroup } from "@/components/panelui/button-group";
import { Table } from "@/components/panelui/table";
import { cn } from "@/lib/utils";

const SECTIONS: BlogSectionItem[] = [
  {
    id: "ban-chat-va-bang-chung-hoc-thuat",
    label: "Price Action là gì: 'Ít trễ nhất', bối cảnh trước nến & bằng chứng học thuật",
    icon: CompassIcon,
    cat: "Phần 1 · Nền tảng",
  },
  {
    id: "giai-phau-nen-va-cau-truc",
    label: "Giải phẫu cây nến bằng ATR, phân cấp cấu trúc BOS/CHoCH/MSS & Dealing Range",
    icon: CandlestickIcon,
    cat: "Phần 2 · Nến & Cấu trúc",
  },
  {
    id: "vung-gia-pd-array-va-thanh-khoan",
    label: "Vùng giá là dải ATR, bộ PD Array (OB/FVG/IFVG/Breaker) & bẫy thanh khoản",
    icon: LayersIcon,
    cat: "Phần 3 · Vùng giá & Thanh khoản",
  },
  {
    id: "thoi-diem-killzone-va-xauusd",
    label: "Đồng hồ Killzone (EDT vs EST mùa đông), Silver Bullet, tin tức & đặc thù XAUUSD",
    icon: ClockIcon,
    cat: "Phần 4 · Phiên & XAUUSD",
  },
  {
    id: "sau-setup-va-ba-model-vao-lenh",
    label: "6 Setup cốt lõi, chuỗi SMC 'A' & 3 Model vào lệnh cùng đệm Bid/Ask",
    icon: CrosshairIcon,
    cat: "Phần 5 · Setup & Khớp lệnh",
  },
  {
    id: "quan-tri-von-sizing-va-hiem-hoa-dca",
    label: "Toán học R:R, xác suất chuỗi thua, máy tính Lot XAUUSD & hiểm họa DCA ngược",
    icon: CalculatorIcon,
    cat: "Phần 6 · Vốn & Sizing",
  },
  {
    id: "kien-nhan-bang-diem-9-diem-va-sop",
    label: "Nghệ thuật kiên nhẫn, Bảng điểm A+ 9 điểm (7/9 vs 8/9), Checklist 9 câu & SOP",
    icon: ShieldCheckIcon,
    cat: "Phần 7 · Kiên nhẫn & SOP",
  },
  {
    id: "thuc-chien-xauusd-kiem-chung-100-lenh",
    label: "Ví dụ thực chiến XAUUSD (Kịch bản A & B), kiểm chứng 100 lệnh & 15 lỗi đắt giá",
    icon: TargetIcon,
    cat: "Phần 8 · Thực chiến & Audit",
  },
];

const KPI_CARDS = [
  {
    value: "R:R >= 2,0",
    label: "Ngưỡng lọc kỷ luật: hòa vốn ở WR 33,3%; dưới 1:1,5 bị phí giao dịch ăn mòn",
  },
  {
    value: "0,25% – 0,50%",
    label: "Rủi ro mỗi lệnh chuẩn cho tài khoản quỹ; giữ đệm sống qua chuỗi 10–12 lệnh thua",
  },
  {
    value: "7/9 vs 8/9",
    label: "Đọc tay đạt >= 7/9 + đủ 5 Hard Veto; bộ máy tự động /playbook siết ngưỡng >= 8/9",
  },
  {
    value: "6 Setups · 3 Models",
    label: "Chuẩn hóa cố định tối thiểu 50–100 lệnh trước khi đổi luật hay tối ưu biến số",
  },
  {
    value: "100 – 200 mẫu",
    label: "20–30 lệnh chỉ review kỷ luật; 100 lệnh lọc setup lỗi; >= 200 lệnh mới kết luận lợi thế",
  },
];

const CANDLE_PATTERNS = [
  {
    name: "Pin bar / Rejection",
    shape: "Thân nhỏ, bóng >= 2/3 tổng range, bóng chọc vào vùng giá",
    useCase: "Tại S/R hoặc POI vừa retest sau pullback",
    note: "Stop sau đỉnh/đáy bóng; bóng lơ lửng giữa chart trống là nhiễu",
  },
  {
    name: "Engulfing",
    shape: "Nến sau ngược chiều và thân bao trọn thân nến trước",
    useCase: "Tại vùng giá đã đánh dấu, sau pullback",
    note: "Nến lớn khiến stop xa hơn pin bar -> kiểm tra lại R:R trước khi bấm",
  },
  {
    name: "Inside bar",
    shape: "High/Low nằm gọn trong nến mẹ",
    useCase: "Nén trước biến động trong xu hướng rõ",
    note: "Dễ bị quét giả (Fakey) trong range — ưu tiên chờ close phá biên",
  },
  {
    name: "Marubozu / Wide range",
    shape: "Range > 1,2–1,5 x ATR kèm thân >= 60–70% range",
    useCase: "Displacement, xác nhận BOS hoặc MSS",
    note: "Doji bóng dài dù > 1,5 ATR chỉ là nhiễu biến động, không phải displacement",
  },
  {
    name: "Morning / Evening star",
    shape: "3 nến: xung lực, nén, xung lực ngược",
    useCase: "Đảo chiều tại vùng HTF mạnh",
    note: "Chất lượng phụ thuộc nến thứ 3 đóng cửa qua >= 50% thân nến 1",
  },
];

const PD_ARRAY_ROWS = [
  {
    concept: "Order Block (OB)",
    definition: "Nến (hoặc cụm nến) ngược chiều cuối cùng trước nhịp displacement phá cấu trúc",
    usage: "Chờ giá hồi về vào lệnh thuận chiều",
    invalidation: "Close quá 50% thân (Mean Threshold) = suy yếu; close vượt biên xa = vô hiệu hoàn toàn",
  },
  {
    concept: "Fair Value Gap (FVG)",
    definition: "Khoảng trống giá 3 nến (BISI / SIBI); mốc 50% là Consequent Encroachment (CE)",
    usage: "Vùng vào lệnh / limit tại CE, mạnh nhất khi trùng OB",
    invalidation: "Giá lấp đầy hoàn toàn rồi đóng cửa vượt qua vùng",
  },
  {
    concept: "Inversion FVG (IFVG)",
    definition: "FVG bị xuyên thủng bằng nến đóng cửa",
    usage: "Đổi cực tính (FVG tăng bị thủng thành kháng cự)",
    invalidation: "Nến đóng cửa quay ngược vượt qua biên đối diện của IFVG",
  },
  {
    concept: "Breaker Block",
    definition: "OB khởi phát cú quét thanh khoản (stop run) trước đó rồi bị phá ngược bằng MSS",
    usage: "Vùng cản đổi chiều (nếu không có sweep trước đó gọi là Mitigation Block)",
    invalidation: "Đóng cửa phá ngược qua biên xa",
  },
  {
    concept: "Equal Highs / Lows",
    definition: "Cụm đỉnh/đáy ngang nhau (Draw on Liquidity, không phải vùng vào lệnh)",
    usage: "BSL / SSL — nam châm hút giá và mục tiêu chốt lời",
    invalidation: "Bị quét xong thì hết vai trò",
  },
];

const KILLZONE_ROWS = [
  {
    name: "Asia",
    ny: "20:00 – 00:00",
    edtVn: "07:00 – 11:00",
    estVn: "08:00 – 12:00",
    note: "Biên độ hẹp, tạo Asian High / Low làm mồi thanh khoản cho London",
  },
  {
    name: "London Open",
    ny: "02:00 – 05:00",
    edtVn: "13:00 – 16:00",
    estVn: "14:00 – 17:00",
    note: "Cửa sổ mạnh nhất buổi chiều VN (hay quét một đầu phiên Á rồi chạy)",
  },
  {
    name: "NY AM",
    ny: "08:30 – 11:00",
    edtVn: "19:30 – 22:00",
    estVn: "20:30 – 23:00",
    note: "Thanh khoản cao nhất (COMEX vàng & tin Mỹ; ICT FX truyền thống từ 07:00 NY)",
  },
  {
    name: "London Close",
    ny: "10:00 – 12:00",
    edtVn: "21:00 – 23:00",
    estVn: "22:00 – 00:00",
    note: "Hay xuất hiện nhịp chốt lời / đảo chiều cuối phiên Âu",
  },
  {
    name: "NY Lunch",
    ny: "12:00 – 13:00",
    edtVn: "23:00 – 00:00",
    estVn: "00:00 – 01:00",
    note: "Nghỉ trưa New York — tránh mở lệnh mới",
  },
  {
    name: "NY PM",
    ny: "13:30 – 16:00",
    edtVn: "00:30 – 03:00",
    estVn: "01:30 – 04:00",
    note: "Thanh khoản vàng/FX mỏng dần (chủ yếu quản lý lệnh; chỉ số Mỹ/FOMC vẫn có sóng)",
  },
];

const SIX_SETUPS = [
  {
    code: "Setup 6.1",
    name: "Trend Pullback (Chủ lực)",
    context: "D1/H4 có chuỗi HH–HL (hoặc LH–LL), giá hồi về vùng Discount (mua) / Premium (bán).",
    trigger: "Nến tín hiệu đóng cửa phản ứng tại OB/FVG/Fib 0,5–0,705 hoặc break đỉnh/đáy nến tín hiệu.",
    stop: "Sau wick + đệm nhiễu (0,05–0,15 ATR) và >= 1x spread nếu là lệnh bán.",
    drop: "Target < 2R; có CHoCH ngược chiều trên khung vào; pullback phá vỡ vùng gốc.",
  },
  {
    code: "Setup 6.2",
    name: "Breakout + Retest",
    context: "Range hoặc flag biên rõ ràng, tối thiểu 2 lần phản ứng mỗi biên.",
    trigger: "Nến đóng cửa ngoài biên với range > 1,2 x ATR, sau đó retest biên (hoặc FVG của nến phá).",
    stop: "Bên trong biên vừa phá, sau vùng retest.",
    drop: "Retest không giữ được (đóng cửa quay lại trong range) -> chuyển sang Setup 6.5.",
  },
  {
    code: "Setup 6.3",
    name: "Liquidity Sweep Reversal",
    context: "Có bể thanh khoản rõ: PDH/PDL, EQH/EQL, đỉnh/đáy phiên trước.",
    trigger: "Giá quét qua vùng, đóng cửa trở lại trong vùng kèm MSS trên M15/M5 và displacement.",
    stop: "Ngoài đỉnh/đáy vừa quét + đệm spread/ATR.",
    drop: "Sweep xảy ra thuận xu hướng mạnh nhưng cấu trúc chưa đổi; thiếu displacement.",
  },
  {
    code: "Setup 6.4",
    name: "Range Fade (Đánh biên)",
    context: "Range rõ ràng, D1/H4 không có xu hướng.",
    trigger: "Giá chạm sát biên, nến từ chối bóng dài (nếu đã phá ra ngoài rồi đóng cửa quay lại -> Setup 6.5).",
    stop: "Ngoài biên range + đệm.",
    drop: "Biên bị phá bằng body close; chiều rộng range nhỏ hơn 2 lần khoảng stop.",
  },
  {
    code: "Setup 6.5",
    name: "False Breakout (Bẫy giá)",
    context: "Biên range/level bị test nhiều lần, phá vỡ bằng râu hoặc nhịp đẩy quá nhanh.",
    trigger: "Giá vượt biên nhưng đóng cửa quay ngược vào trong (failed breakout), kèm nến xác nhận ngược hướng.",
    stop: "Ngoài đỉnh/đáy vừa quét.",
    drop: "Sau nhịp quét giá lại đóng cửa bên ngoài biên -> đó là breakout thật.",
  },
  {
    code: "Setup 6.6",
    name: "Chuỗi SMC 'A' (Sweep -> MSS -> FVG/OB)",
    context: "Bối cảnh đủ 2 yếu tố: bể thanh khoản rõ + swing cấu trúc làm mốc MSS.",
    trigger: "Quét BSL/SSL -> Displacement + MSS để lại FVG/OB -> Limit tại CE 50% (ưu tiên OB trùng FVG).",
    stop: "Bảo thủ ngoài đỉnh/đáy vừa quét + đệm (WR cao hơn), hoặc ngoài biên xa POI (tối ưu R:R).",
    drop: "Giá đóng cửa xuyên qua vùng POI; khoảng trống tới thanh khoản đối diện không đủ 2R.",
  },
];

const ENTRY_MODELS = [
  {
    model: "Confirmation (Xác nhận)",
    how: "Đặt Buy/Sell Stop vượt đỉnh/đáy nến tín hiệu khi nến đóng cửa, hoặc chờ nến kế tiếp close vượt qua rồi market.",
    pros: "Tỉ lệ thắng cao hơn, lọc bẫy tốt",
    cons: "Giá vào muộn hơn, stop xa hơn -> R:R giảm",
    fit: "Người mới, tài khoản thi prop cần độ an toàn",
  },
  {
    model: "Retest (Break & Retest)",
    how: "Chờ phá vùng cấu trúc, vào khi giá quay lại test biên hoặc FVG của nến phá.",
    pros: "Giá vào tốt hơn, stop gọn hơn",
    cons: "Dễ hụt kèo nếu giá chạy thẳng không hồi",
    fit: "Xu hướng mạnh, breakout range rõ",
  },
  {
    model: "Limit / Anticipation",
    how: "Đặt limit tại CE 50% FVG, 0,705 OTE, hoặc Mean Threshold 50% của OB.",
    pros: "Giá vào tối ưu nhất, R:R cao nhất",
    cons: "Tỉ lệ thắng thấp hơn, dễ bị quét râu rồi mới đi",
    fit: "Trader đã có nhật ký 100+ lệnh xác nhận POI",
  },
];

const SCORECARD_WEIGHTED_ROWS = [
  {
    criterion: "1. Cấu trúc HTF (D1/H4) thuận chiều lệnh",
    maxPts: "2",
    rule: "Thuận chiều = 2 · Đi ngang = 1 · Ngược chiều = 0",
  },
  {
    criterion: "2. Vùng giá đúng loại, còn tươi",
    maxPts: "2",
    rule: "Chưa test = 2 · Đã test 1 lần = 1 · Test 2+ lần = 0",
  },
  {
    criterion: "3. Nến tín hiệu đạt chuẩn",
    maxPts: "1",
    rule: "Range >= 0,8 ATR và close đúng hướng = 1 · Không đạt = 0",
  },
  {
    criterion: "4. Logic thanh khoản (Sweep / BSL–SSL)",
    maxPts: "1",
    rule: "Có sweep hoặc mục tiêu DOL rõ = 1 · Mờ = 0",
  },
  {
    criterion: "5. Trong Killzone / cửa sổ đã định",
    maxPts: "1",
    rule: "Trong giờ = 1 · Ngoài giờ = 0",
  },
  {
    criterion: "6. Không có tin tác động cao trong 30 phút tới",
    maxPts: "1",
    rule: "Lịch sạch = 1 · Có tin đỏ (Hard Veto) = 0",
  },
  {
    criterion: "7. Tỉ lệ R:R >= 2 đến vùng đối ứng gần nhất",
    maxPts: "1",
    rule: "R:R >= 2,0 = 1 · Dưới 2R (Hard Veto) = 0",
  },
];

const CHECKLIST_ITEMS = [
  { id: 1, text: "Cấu trúc HTF (D1/H4) có thuận chiều lệnh?", hint: "Không -> bỏ", veto: false },
  { id: 2, text: "Giá đang ở đúng vùng đã đánh dấu trước phiên?", hint: "Hard Veto · Không -> bỏ", veto: true },
  { id: 3, text: "Vùng giá còn tươi, chưa bị chạm quá 2 lần?", hint: "Test 2+ lần -> giảm điểm", veto: false },
  { id: 4, text: "Có nến tín hiệu đạt chuẩn (range, close, bóng)?", hint: "Chưa -> chờ nến sau", veto: false },
  { id: 5, text: "Có logic thanh khoản và thanh khoản đối diện rõ?", hint: "Không rõ -> bỏ", veto: false },
  { id: 6, text: "Invalidation đã xác định và stop đặt ở đó chưa?", hint: "Hard Veto · Chưa -> không vào", veto: true },
  { id: 7, text: "Target gần nhất đạt >= 2,0R?", hint: "Hard Veto · < 2R -> bỏ", veto: true },
  { id: 8, text: "Size đã tính từ stop và nằm trong % rủi ro cho phép?", hint: "Hard Veto · Chưa -> tính lại", veto: true },
  { id: 9, text: "Đang trong killzone và không có tin tác động cao 30p tới?", hint: "Hard Veto · Có tin -> đứng ngoài", veto: true },
];

const COMMON_MISTAKES = [
  { err: "Vào pattern giữa chart trống", fix: "Cấm vào nếu giá không nằm trong 5–7 vùng đã đánh dấu trước phiên." },
  { err: "Đánh M5 ngược khung D1/H4", fix: "Bước 1 của mọi quy trình luôn là chốt 1 câu bias HTF." },
  { err: "Vẽ 15 đường trên chart", fix: "Giới hạn tối đa 5–7 vùng; xóa ngay vùng bị phá bằng body close." },
  { err: "Dời stop ra xa khi giá đi ngược", fix: "Luật cứng: không bao giờ nới stop — tiền phải suy ra từ invalidation." },
  { err: "Đuổi giá khi đã chạy 70% range", fix: "Bỏ qua và ghi nhật ký là 'missed'." },
  { err: "Tính lot theo cảm giác hoặc làm tròn lên", fix: "Luôn dùng công thức sizing và làm tròn XUỐNG bước 0,01 lot." },
  { err: "Nhồi lệnh DCA đều lot khi lỗ", fix: "Chỉ 3–5 lần nhồi biến rủi ro 0,4% thành 4,5%–10,75% và vi phạm luật quỹ." },
  { err: "Giao dịch quanh tin CPI / NFP / FOMC", fix: "Đứng ngoài 30 phút trước và 15–30 phút sau tin đỏ trên Macro Calendar." },
  { err: "Overtrading & trả thù thị trường", fix: "Tối đa 1–3 lệnh/ngày; 2 lệnh thua đóng máy; 3 lỗ liên tiếp trong tuần nghỉ 1 ngày." },
  { err: "Sửa hệ thống sau 3 lệnh thua", fix: "20–30 lệnh chỉ review kỷ luật; 100 lệnh lọc setup; >= 200 lệnh mới kết luận." },
];

const SMC_MERMAID = `flowchart LR
  S1["1. Bối cảnh & DOL\\n(PDH/PDL, EQH/EQL, Swing)"] --> S2["2. Liquidity Sweep\\n(Râu quét qua mức, close quay lại)"]
  S2 --> S3["3. Displacement + MSS\\n(Range > 1,2 ATR, thân >= 60%, tạo FVG)"]
  S3 --> S4["4. Hồi về POI\\n(Limit CE 50% FVG hoặc OB+FVG)"]
  S4 --> S5["5. Stop & Sizing\\n(Ngoài điểm quét + đệm Bid/Ask)"]
  S5 --> S6["6. Target DOL đối diện\\n(R:R >= 2,0 · Chốt partial theo luật)"]`;

export function PriceActionPlaybook2026Article() {
  const [season, setSeason] = useState<"est" | "edt">("est");
  const [balance, setBalance] = useState<number>(50000);
  const [riskPct, setRiskPct] = useState<number>(0.5);
  const [stopUsd, setStopUsd] = useState<number>(16);
  const [contractOz, setContractOz] = useState<number>(100);
  const [checkedIds, setCheckedIds] = useState<number[]>([1, 2, 3, 4, 5, 6, 7, 8, 9]);

  const sizing = useMemo(() => {
    const riskUsd = (balance * riskPct) / 100;
    const rawLot = stopUsd > 0 && contractOz > 0 ? riskUsd / (stopUsd * contractOz) : 0;
    const flooredLot = Math.floor((rawLot + 1e-12) * 100) / 100;
    const actualRiskUsd = flooredLot * stopUsd * contractOz;
    const reward2R = actualRiskUsd * 2;
    const reward3R = actualRiskUsd * 3;
    return { riskUsd, rawLot, flooredLot, actualRiskUsd, reward2R, reward3R };
  }, [balance, riskPct, stopUsd, contractOz]);

  const checklistState = useMemo(() => {
    const score = checkedIds.length;
    const missingVetoes = CHECKLIST_ITEMS.filter(
      (item) => item.veto && !checkedIds.includes(item.id),
    );
    const vetoFailed = missingVetoes.length > 0;
    let verdict = "BỎ — đóng chart ngay";
    let tone: "success" | "warning" | "destructive" = "destructive";
    if (score >= 7 && !vetoFailed) {
      verdict = "ĐẠT CHUẨN — được phép vào lệnh theo đúng size đã tính";
      tone = "success";
    } else if (vetoFailed && score >= 7) {
      verdict = `BỎ — thiếu ${missingVetoes.length} điều kiện bắt buộc (Hard Veto)`;
      tone = "destructive";
    } else if (score >= 5) {
      verdict = "BỎ — ghi nhật ký 'B trade, đã bỏ'";
      tone = "warning";
    }
    return { score, vetoFailed, missingVetoes, verdict, tone };
  }, [checkedIds]);

  const toggleChecklistItem = (id: number) => {
    setCheckedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  return (
    <BlogArticleShell
      sections={SECTIONS}
      themeColor="amber"
      topicLabel="Cẩm nang Price Action 2026"
      readTime="26 phút đọc"
      autoNumber
    >
      <ArticleEpigraph
        kicker="Cẩm nang Price Action 2026 · Đọc giá, chờ đúng lúc, vào lệnh có số"
        quote="Tổng hợp và kiểm toán toàn bộ 14 chương Cẩm nang Price Action 2026 (cấu trúc thị trường, toán học R:R, quy đổi giờ mùa đông EST, mô hình khớp lệnh Bid/Ask và bảng điểm A+ 9 điểm): biến phương pháp đọc nến cảm tính thành một quy trình thực thi đo đếm được."
        author="Charterm Research Desk · Kiểm toán & đồng bộ với Charterm Engine"
        date="05/12/2026"
        icon={BookOpenIcon}
      />

      {/* ------------------------------------------------------------ */}
      {/* 01. BẢN CHẤT & BẰNG CHỨNG HỌC THUẬT                         */}
      {/* ------------------------------------------------------------ */}
      <ArticleSection
        id="ban-chat-va-bang-chung-hoc-thuat"
        title="Price Action là gì: 'Ít trễ nhất', bối cảnh trước nến & bằng chứng học thuật"
        subtitle="Mọi dữ liệu kỹ thuật đều là quá khứ; lợi thế của Price Action không nằm ở phép màu dự báo mà ở vị trí vào lệnh và kỷ luật bỏ qua kèo xấu"
        icon={CompassIcon}
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 my-4">
          {KPI_CARDS.map((card) => (
            <ArticleCard key={card.value} className="p-3.5 space-y-1.5">
              <div className="font-mono text-base sm:text-lg font-semibold text-foreground tabular-nums">
                {card.value}
              </div>
              <p className="text-xs text-muted-foreground leading-relaxed">{card.label}</p>
            </ArticleCard>
          ))}
        </div>

        <ArticleParagraph>
          Price Action là cách ra quyết định trực tiếp từ chuyển động giá trên biểu đồ: cấu trúc swing, các vùng giá quan trọng và hành vi cây nến tại vùng đó — không phụ thuộc vào các chỉ báo trễ tính toán lại từ chính dữ liệu giá (theo chuẩn Gate 6 của Charterm). Trước mọi lệnh, trader chỉ trả lời đúng ba câu hỏi: <strong>Thị trường đang đi hướng nào? Vùng giá nào quan trọng? Tại đúng vùng đó, giá đang làm gì?</strong>
        </ArticleParagraph>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <ArticlePillarCard
            pillarNumber={1}
            title="Ít trễ nhất, không phải không trễ"
            badgeColor="amber"
          >
            Vì không qua công thức làm mượt như MA hay RSI, phản ứng giá hiện ra ngay khi nến tương tác với vùng giá. Price Action không dự báo tương lai — nó là dạng dữ liệu phản hồi nhanh nhất mà vẫn trung thực.
          </ArticlePillarCard>

          <ArticlePillarCard
            pillarNumber={2}
            title="Bối cảnh khác hẳn Signal"
            badgeColor="emerald"
          >
            Một cây pin bar giữa khoảng trống vô nghĩa khác hoàn toàn cây pin bar tại vùng cầu H4 mới hình thành (hoặc vừa retest lần đầu sau bứt phá). Nghĩa của nến đến từ vị trí, không đến từ hình dạng.
          </ArticlePillarCard>

          <ArticlePillarCard
            pillarNumber={3}
            title="Pattern không tự sinh lời"
            badgeColor="blue"
          >
            Thống kê ngành CFD cho thấy 70% (IG) đến 74%–89% (EU/ESMA) tài khoản bán lẻ thua lỗ. Price Action chỉ tạo lợi thế khi đi kèm R:R tối thiểu 2:1, định cỡ vị thế chuẩn và lọc kèo B/C.
          </ArticlePillarCard>
        </div>

        <ArticleCallout variant="info" title="Ba nghiên cứu học thuật cần nhớ để không thần thánh hóa biểu đồ">
          <ul className="list-disc pl-5 space-y-1.5 text-xs sm:text-sm text-muted-foreground">
            <li>
              <strong className="text-foreground">Lo, Mamaysky &amp; Wang (NBER w7613; Journal of Finance 2000):</strong> Kiểm định tự động 10 mẫu hình biểu đồ cổ điển trên chứng khoán Mỹ 1962–1996. Một số mẫu hình cung cấp thông tin gia tăng thực tiễn, nhưng nghiên cứu không kiểm định nến đơn lẻ.
            </li>
            <li>
              <strong className="text-foreground">Carol Osler (Fed New York, 2000):</strong> Các ngưỡng hỗ trợ/kháng cự công bố có khả năng dự báo sự gián đoạn xu hướng trong ngày, song sức mạnh phân hóa giữa các cặp tiền.
            </li>
            <li>
              <strong className="text-foreground">Osler (Fed NY Staff Report 125, 2001; Journal of Finance 2003):</strong> Trên thị trường FX, lệnh chốt lời (take-profit) tập trung dày đặc <em>tại</em> các số tròn (tạo phản ứng đảo chiều), còn lệnh dừng lỗ (stop-loss) dồn <em>ngay phía ngoài</em> số tròn (gây gia tốc quét thanh khoản khi bị xuyên phá — tương tự mốc 4.000 / 4.100 / 4.200 trên vàng).
            </li>
          </ul>
        </ArticleCallout>
      </ArticleSection>

      {/* ------------------------------------------------------------ */}
      {/* 02. GIẢI PHẪU NẾN & CẤU TRÚC THỊ TRƯỜNG                      */}
      {/* ------------------------------------------------------------ */}
      <ArticleSection
        id="giai-phau-nen-va-cau-truc"
        title="Giải phẫu cây nến bằng ATR, phân cấp cấu trúc BOS/CHoCH/MSS & Dealing Range"
        subtitle="Đừng đọc nến trước khi đo range theo ATR(14) và xác định cấu trúc khung lớn"
        icon={CandlestickIcon}
      >
        <ArticleParagraph>
          Nguyên tắc đọc nhanh một cây nến: <strong>Bóng = nỗ lực đẩy giá thất bại, Thân = kết quả chung cuộc, Close = người thắng cuộc.</strong> Trước khi gọi tên bất kỳ mẫu hình nào, hãy đo <code className="font-mono text-xs">Range = High - Low</code> so với <strong>ATR(14)</strong> cùng khung: dưới 0,5 ATR là nén (chờ); 0,5–1,2 ATR là bình thường; trên 1,2–1,5 ATR kèm <strong>thân &gt;= 60–70% range</strong> (đóng cửa sát đỉnh/đáy) mới là <em>displacement</em> thật sự. Một cây doji bóng dài dù vượt 1,5 ATR vẫn chỉ là nhiễu biến động.
        </ArticleParagraph>

        <ArticleImage
          src="/images/blog/cam-nang-price-action-2026-doc-gia-cho-dung-luc-vao-lenh-co-so/giai-phau-nen-cau-truc-va-vung-poi.jpg"
          alt="Sơ đồ giải phẫu cây nến theo ATR, cấu trúc thị trường BOS/CHoCH/MSS và vùng POI hợp lưu OB + FVG"
          caption="Từ đơn vị nhỏ nhất (đo thân/bóng nến theo ATR) đến bản đồ cấu trúc swing (BOS vs MSS) và vùng POI hợp lưu OB + FVG CE 50%."
        />

        <ArticleCard className="p-0 overflow-hidden">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Dạng nến</Table.Head>
                <Table.Head>Tiêu chuẩn nhận diện</Table.Head>
                <Table.Head>Điều kiện dùng</Table.Head>
                <Table.Head>Lưu ý thực chiến</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {CANDLE_PATTERNS.map((row) => (
                <Table.Row key={row.name}>
                  <Table.Cell className="font-semibold text-foreground whitespace-nowrap">{row.name}</Table.Cell>
                  <Table.Cell className="text-xs sm:text-sm text-muted-foreground">{row.shape}</Table.Cell>
                  <Table.Cell className="text-xs sm:text-sm text-muted-foreground">{row.useCase}</Table.Cell>
                  <Table.Cell className="text-xs sm:text-sm text-muted-foreground">{row.note}</Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        </ArticleCard>

        <ArticleSubheading
          badge="2.1"
          title="Phân biệt BOS, CHoCH, MSS và Dealing Range (Premium / Discount / OTE)"
        />

        <ArticleParagraph>
          Chọn cố định một quy tắc đánh dấu swing (3 nến — 1 nến mỗi bên, nhanh nhưng nhiễu hơn Williams Fractal 5 nến mặc định). Một cú phá cấu trúc hợp lệ bắt buộc phải thỏa mãn <strong>2 điều kiện tiên quyết</strong>: (1) mức bị phá là swing cấu trúc quan trọng, và (2) nến phải <strong>đóng cửa (body close)</strong> vượt qua mức đó chứ không chỉ chọc râu — cộng thêm <strong>3 tiêu chí chất lượng</strong>: có displacement rõ ràng, thuận cấu trúc chính (với BOS) hoặc xuất hiện ngay sau cú quét thanh khoản (với CHoCH/MSS), và còn đủ khoảng trống tới vùng thanh khoản mục tiêu.
        </ArticleParagraph>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <ArticleCard className="p-4 space-y-1.5">
            <Badge variant="success">BOS · Break of Structure</Badge>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              Body close phá đỉnh/đáy quan trọng <strong>thuận xu hướng</strong>. Xác nhận nhịp tiếp diễn; không gọi mọi cú xuyên râu nhỏ là BOS.
            </p>
          </ArticleCard>
          <ArticleCard className="p-4 space-y-1.5">
            <Badge variant="warning">CHoCH · Change of Character</Badge>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              Body close phá swing đối ứng <strong>ngược xu hướng</strong>. Chỉ là cảnh báo sớm suy yếu — không phải tín hiệu đảo chiều tự động.
            </p>
          </ArticleCard>
          <ArticleCard className="p-4 space-y-1.5">
            <Badge variant="info">MSS · Market Structure Shift</Badge>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              CHoCH đi kèm <strong>displacement mạnh</strong> (thường để lại FVG). Đây là tín hiệu đổi cấu trúc đáng tin cậy nhất để tìm hồi về POI.
            </p>
          </ArticleCard>
        </div>

        <ArticleCallout variant="warning" title="Dealing Range 50% và vùng thoái lùi OTE (0,62 – 0,705 – 0,79)">
          Xác định range giao dịch gần nhất từ swing thấp tới swing cao có nghĩa. Chia đôi tại mốc <strong>50% (Equilibrium / EQ)</strong>: nửa dưới (<strong>Discount</strong>) chỉ ưu tiên tìm lệnh mua; nửa trên (<strong>Premium</strong>) chỉ ưu tiên tìm lệnh bán. Bên trong nửa thuận chiều đó, vùng <strong>OTE (0,62 – 0,705 – 0,79)</strong> — làm tròn chuẩn ICT từ Fibonacci 0,618–0,786 — là túi vào lệnh sâu giúp tối ưu khoảng stop và đẩy R:R lên trên 2:1.
        </ArticleCallout>
      </ArticleSection>

      {/* ------------------------------------------------------------ */}
      {/* 03. VÙNG GIÁ, PD ARRAY & THANH KHOẢN                         */}
      {/* ------------------------------------------------------------ */}
      <ArticleSection
        id="vung-gia-pd-array-va-thanh-khoan"
        title="Vùng giá là dải ATR, bộ PD Array (OB/FVG/IFVG/Breaker) & bẫy thanh khoản"
        subtitle="Vùng Supply/Demand yếu dần sau mỗi lần khớp lệnh — đừng nhầm số lần chạm với độ bền"
        icon={LayersIcon}
      >
        <ArticleParagraph>
          Hỗ trợ và kháng cự nên vẽ thành <strong>dải giá có độ dày 0,15–0,30 x ATR</strong> thay vì đường kẻ 1 pixel. Cần phân biệt rõ hai cơ chế: với S/R cổ điển, 1–2 lần phản ứng giúp xác nhận mức giá được chú ý; nhưng với <strong>Supply/Demand và Order Block</strong>, mỗi lần chạm là một lần lệnh chờ được hấp thụ bớt — từ lần chạm thứ 3 trở đi, vùng yếu dần và tích tụ cụm stop-loss phía sau, biến thành mồi thanh khoản cực đẹp cho một cú quét (sweep). Giới hạn biểu đồ tối đa <strong>5–7 vùng</strong> (PDH/PDL, PWH/PWL, Session H/L, số tròn, POI tươi) và xóa ngay khi bị phá bằng body close.
        </ArticleParagraph>

        <ArticleCard className="p-0 overflow-hidden">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>PD Array / Vùng</Table.Head>
                <Table.Head>Định nghĩa chuẩn</Table.Head>
                <Table.Head>Cách dùng thực chiến</Table.Head>
                <Table.Head>Điều kiện vô hiệu (Invalidation)</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {PD_ARRAY_ROWS.map((row) => (
                <Table.Row key={row.concept}>
                  <Table.Cell className="font-semibold text-foreground whitespace-nowrap">{row.concept}</Table.Cell>
                  <Table.Cell className="text-xs sm:text-sm text-muted-foreground">{row.definition}</Table.Cell>
                  <Table.Cell className="text-xs sm:text-sm text-muted-foreground">{row.usage}</Table.Cell>
                  <Table.Cell className="text-xs sm:text-sm text-muted-foreground">{row.invalidation}</Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        </ArticleCard>

        <ArticleCallout variant="danger" title="Cạm bẫy chết người: Coi Liquidity Sweep là đảm bảo đảo chiều">
          Giá quét xuyên qua đỉnh (BSL) hoặc đáy (SSL) rồi đóng cửa quay trở lại chỉ là <strong>dấu hiệu nghi ngờ đổi phe</strong>, tuyệt đối không phải lệnh vào tức thì. Giá hoàn toàn có thể xuyên đỉnh vì động lượng tăng mạnh rồi đi tiếp. Phải chờ đủ trình tự: <strong>Quét thanh khoản -&gt; MSS có displacement -&gt; Hồi về OB/FVG (tốt nhất là OB nằm cạnh hoặc bao trọn FVG) -&gt; Target thanh khoản đối diện.</strong>
        </ArticleCallout>
      </ArticleSection>

      {/* ------------------------------------------------------------ */}
      {/* 04. THỜI ĐIỂM, KILLZONE & ĐẶC THÙ XAUUSD                     */}
      {/* ------------------------------------------------------------ */}
      <ArticleSection
        id="thoi-diem-killzone-va-xauusd"
        title="Đồng hồ Killzone (EDT vs EST mùa đông), Silver Bullet, tin tức & đặc thù XAUUSD"
        subtitle="Giao dịch đúng vùng nhưng sai giờ hoặc ngay trước tin CPI/NFP/FOMC vẫn biến setup A+ thành lệnh lỗ"
        icon={ClockIcon}
      >
        <ArticleParagraph>
          Giờ ICT neo theo đồng hồ <strong>America/New_York</strong> (có đổi giờ mùa hè/mùa đông). Bảng chuẩn trong playbook gốc viết theo giai đoạn <strong>mùa hè EDT (UTC-4, tháng 3–11)</strong>; từ Chủ nhật đầu tháng 11 đến Chủ nhật thứ hai tháng 3 (<strong>mùa đông EST UTC-5, đang áp dụng từ tháng 11/2026 đến 03/2027</strong>), toàn bộ khung giờ Việt Nam phải <strong>cộng thêm +1 giờ</strong>. Dùng bộ chuyển đổi bên dưới để tra cứu đúng giờ Việt Nam hiện tại.
        </ArticleParagraph>

        <ArticleCard className="p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-foreground font-mono">
                Đồng hồ Killzone &amp; Silver Bullet quy đổi sang Giờ Việt Nam (UTC+7)
              </h3>
              <p className="text-xs text-muted-foreground">
                Đồng bộ 100% với cấu hình Killzone của Charterm (<code className="font-mono">lib/forex/sessions/definitions.ts</code>).
              </p>
            </div>
            <ButtonGroup>
              <Button
                variant={season === "est" ? "default" : "outline"}
                size="xs"
                onClick={() => setSeason("est")}
              >
                Mùa đông EST (11/2026 – 03/2027)
              </Button>
              <Button
                variant={season === "edt" ? "default" : "outline"}
                size="xs"
                onClick={() => setSeason("edt")}
              >
                Mùa hè EDT (03/2026 – 10/2026)
              </Button>
            </ButtonGroup>
          </div>

          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Killzone</Table.Head>
                <Table.Head>Giờ New York</Table.Head>
                <Table.Head>
                  Giờ Việt Nam ({season === "est" ? "Mùa đông EST +1h" : "Mùa hè EDT"})
                </Table.Head>
                <Table.Head>Vai trò trong phiên</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {KILLZONE_ROWS.map((row) => (
                <Table.Row key={row.name}>
                  <Table.Cell className="font-semibold text-foreground whitespace-nowrap">{row.name}</Table.Cell>
                  <Table.Cell className="font-mono text-xs text-muted-foreground">{row.ny}</Table.Cell>
                  <Table.Cell className="font-mono text-xs font-semibold text-primary">
                    {season === "est" ? row.estVn : row.edtVn}
                  </Table.Cell>
                  <Table.Cell className="text-xs sm:text-sm text-muted-foreground">{row.note}</Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>

          <div className="rounded-lg border border-border-subtle bg-muted/30 p-3 text-xs text-muted-foreground">
            <strong className="text-foreground">Cửa sổ Silver Bullet 60 phút:</strong>{" "}
            {season === "est"
              ? "London 15:00–16:00 VN (03:00–04:00 NY) · NY AM 22:00–23:00 VN (10:00–11:00 NY) · NY PM 02:00–03:00 VN hôm sau (14:00–15:00 NY — chủ yếu hiệu quả với chỉ số Mỹ và ngày FOMC)."
              : "London 14:00–15:00 VN (03:00–04:00 NY) · NY AM 21:00–22:00 VN (10:00–11:00 NY) · NY PM 01:00–02:00 VN hôm sau (14:00–15:00 NY — chủ yếu hiệu quả với chỉ số Mỹ và ngày FOMC)."}
          </div>
        </ArticleCard>

        <ArticleCallout variant="warning" title="Quy tắc tin tức & đặc thù vàng XAUUSD giai đoạn biến động 2026">
          <ul className="list-disc pl-5 space-y-1.5 text-xs sm:text-sm text-muted-foreground">
            <li>
              <strong className="text-foreground">Cửa sổ cấm tin đỏ:</strong> Không mở lệnh mới <strong>30 phút trước</strong> và đứng ngoài <strong>15–30 phút sau</strong> các tin tác động cao (CPI, NFP, FOMC, phát biểu Fed) — tra trước trên <code className="font-mono text-xs">/macro?tab=calendar</code>.
            </li>
            <li>
              <strong className="text-foreground">Không dùng stop pips cố định cho vàng:</strong> Sau khi XAUUSD lập đỉnh lịch sử 5.602 USD (28/01/2026) và dao động quanh vùng 4.160 USD giữa tháng 10/2026 (nhiều giai đoạn biên độ ngày 150–200 USD), stop bắt buộc phải tính theo cấu trúc và ATR(14), rồi mới suy ngược ra số lot.
            </li>
            <li>
              <strong className="text-foreground">Tránh giữ lệnh qua gap cuối tuần nếu sát giới hạn quỹ:</strong> Gap mở cửa sáng thứ Hai có thể nhảy qua điểm dừng lỗ, biến lệnh rủi ro 0,5% thành 2%–3%.
            </li>
          </ul>
        </ArticleCallout>
      </ArticleSection>

      {/* ------------------------------------------------------------ */}
      {/* 05. 6 SETUP CỐT LÕI & 3 MODEL VÀO LỆNH                       */}
      {/* ------------------------------------------------------------ */}
      <ArticleSection
        id="sau-setup-va-ba-model-vao-lenh"
        title="6 Setup cốt lõi, chuỗi SMC 'A' & 3 Model vào lệnh cùng đệm Bid/Ask"
        subtitle="Chọn một setup và một model khớp lệnh cố định trong 50–100 lệnh; trộn lẫn model giữa phiên làm toàn bộ dữ liệu nhật ký vô nghĩa"
        icon={CrosshairIcon}
      >
        <ArticleParagraph>
          Bộ máy Price Action của Charterm chuẩn hóa đúng 6 setup kinh điển, xếp từ giao dịch theo xu hướng, đánh biên, bẫy phá vỡ giả cho tới trình tự đầy đủ nhất của trường phái SMC/ICT (Setup 6.6 — chuỗi SMC &ldquo;A&rdquo;). Trong mọi trường hợp, chỉ được xem là setup hoàn chỉnh khi biết rõ điều kiện <strong>bỏ lệnh</strong> ngay từ trước khi bấm chuột.
        </ArticleParagraph>

        <ArticleImage
          src="/images/blog/cam-nang-price-action-2026-doc-gia-cho-dung-luc-vao-lenh-co-so/chuoi-smc-a-va-ba-model-vao-lenh.jpg"
          alt="Minh họa chuỗi setup SMC A 6 bước và so sánh 3 model vào lệnh Confirmation, Retest, Limit CE"
          caption="So sánh trực quan khoảng cách stop và tỷ lệ R:R giữa 3 model vào lệnh trên cùng một cú dịch chuyển cấu trúc."
        />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {SIX_SETUPS.map((setup) => (
            <ArticleCard key={setup.code} className="p-4 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <Badge variant="outline" className="font-mono">{setup.code}</Badge>
                <span className="text-xs font-mono text-muted-foreground">50–100 lệnh mẫu</span>
              </div>
              <h3 className="text-sm sm:text-base font-semibold text-foreground">{setup.name}</h3>
              <ul className="space-y-1 text-xs sm:text-sm text-muted-foreground leading-relaxed">
                <li><strong className="text-foreground">Bối cảnh:</strong> {setup.context}</li>
                <li><strong className="text-foreground">Trigger:</strong> {setup.trigger}</li>
                <li><strong className="text-foreground">Stop:</strong> {setup.stop}</li>
                <li><strong className="text-destructive">Bỏ lệnh khi:</strong> {setup.drop}</li>
              </ul>
            </ArticleCard>
          ))}
        </div>

        <MermaidDiagram
          title="Quy trình 6 bước chuỗi SMC 'A' (Mục 6.6)"
          chart={SMC_MERMAID}
          description="Khi một Order Block nằm ngay cạnh hoặc bao trọn một FVG còn hiệu lực, ưu tiên đặt limit tại CE 50% của FVG để tối ưu R:R thay vì vào lệnh thị trường đuổi giá."
        />

        <ArticleSubheading
          badge="5.1"
          title="Ba model vào lệnh & 5 nguyên tắc cơ học chống trượt lệnh"
        />

        <ArticleCard className="p-0 overflow-hidden">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Model</Table.Head>
                <Table.Head>Cơ chế kích hoạt</Table.Head>
                <Table.Head>Ưu / Nhược điểm</Table.Head>
                <Table.Head>Phù hợp với</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {ENTRY_MODELS.map((row) => (
                <Table.Row key={row.model}>
                  <Table.Cell className="font-semibold text-foreground whitespace-nowrap">{row.model}</Table.Cell>
                  <Table.Cell className="text-xs sm:text-sm text-muted-foreground">{row.how}</Table.Cell>
                  <Table.Cell className="text-xs sm:text-sm text-muted-foreground">
                    <span className="text-emerald-600 dark:text-emerald-400">+ {row.pros}</span>
                    <br />
                    <span className="text-amber-600 dark:text-amber-400">- {row.cons}</span>
                  </Table.Cell>
                  <Table.Cell className="text-xs sm:text-sm text-muted-foreground">{row.fit}</Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        </ArticleCard>

        <ArticleCallout variant="info" title="5 nguyên tắc khớp lệnh bắt buộc (Mục 7.1)">
          <ul className="list-disc pl-5 space-y-1.5 text-xs sm:text-sm text-muted-foreground">
            <li>
              <strong className="text-foreground">Đệm Bid/Ask chống quét spread:</strong> Biểu đồ MT5 vẽ giá <strong>Bid</strong> trong khi stop-loss lệnh bán khớp theo giá <strong>Ask</strong>. Với <strong>lệnh bán</strong>, phải cộng thêm tối thiểu <strong>1,0–1,5 x spread hiện tại</strong> + đệm cấu trúc; với <strong>lệnh mua</strong>, cộng đệm nhiễu <strong>0,05–0,15 x ATR</strong>.
            </li>
            <li>
              <strong className="text-foreground">Không đuổi giá quá 60–70% quãng đường:</strong> Nếu giá đã chạy quá 60–70% biên độ tới target hoặc dealing range, bỏ kèo và ghi nhật ký là &ldquo;missed&rdquo;.
            </li>
            <li>
              <strong className="text-foreground">Đặt Bracket (SL + TP gắn OCO) cùng lúc với entry:</strong> Không bao giờ vào lệnh trần rồi &ldquo;tý nữa đặt stop&rdquo;.
            </li>
            <li>
              <strong className="text-foreground">Chia phần giữ nguyên 1R:</strong> Nếu chia 2 limit (CE 50% và OTE 0,705), tính lot riêng cho từng mức theo khoảng stop của mức đó để tổng lỗ khi chạm SL vẫn đúng 1R.
            </li>
            <li>
              <strong className="text-foreground">Kiểm soát tương quan USD/Vàng:</strong> Không mở lệnh nhồi cùng chiều trên cùng cặp khi lệnh đầu chưa có lãi, và không mở đồng thời nhiều cặp tương quan cùng hướng USD (Long XAUUSD + Long EURUSD + Long GBPUSD); giữ tổng rủi ro ròng nhóm tương quan &lt;= 1% vốn.
            </li>
          </ul>
        </ArticleCallout>
      </ArticleSection>

      {/* ------------------------------------------------------------ */}
      {/* 06. TOÁN HỌC R:R, CHUỖI THUA, SIZING & DCA                   */}
      {/* ------------------------------------------------------------ */}
      <ArticleSection
        id="quan-tri-von-sizing-va-hiem-hoa-dca"
        title="Toán học R:R, xác suất chuỗi thua, máy tính Lot XAUUSD & hiểm họa DCA ngược"
        subtitle="Đọc biểu đồ giỏi chỉ quyết định bạn sống nhanh hay chậm; quản trị rủi ro bằng con số mới quyết định bạn có sống sót qua chuỗi thua hay không"
        icon={CalculatorIcon}
      >
        <ArticleParagraph>
          Một sai lầm kinh điển là chọn R:R theo cảm hứng. Nhìn vào toán học kỳ vọng tại Win Rate 45%, kèo 1:1 cho kỳ vọng <strong>-0,10R/lệnh</strong> (thua chắc chắn về dài hạn ngay cả trước khi tính spread và commission). Chỉ từ <strong>R:R &gt;= 1:2</strong> (hòa vốn ở WR 33,3%), trader mới có đủ đệm để sống sót qua chi phí giao dịch và những chuỗi thua tất yếu của phân phối xác suất.
        </ArticleParagraph>

        <PlaybookExpectancyRrChart />

        <LatexMath
          title="Công thức Kỳ vọng (Expectancy) & Định cỡ Lot chuẩn XAUUSD"
          math="E = (WR \times \overline{R}_{\text{win}}) - (LR \times |\overline{R}_{\text{loss}}|) \qquad ; \qquad \text{Lot} = \left\lfloor \frac{\text{Balance} \times \text{Risk\%}}{\text{Stop}_{\text{USD}} \times \text{ContractSize}} \right\rfloor_{0.01}"
          description="Làm tròn XUỐNG bước 0,01 lot trên MT5. Với XAUUSD hợp đồng chuẩn 100 oz (báo giá 2 chữ số thập phân), mỗi 1 USD giá dịch chuyển = 100 USD/lot (1 pip = 0,10 USD = 10 USD/lot; 1 point MT5 = 0,01 USD = 1 USD/lot)."
        />

        <ArticleSubheading
          badge="6.1"
          title="Máy tính Position Size XAUUSD trực tiếp (Làm tròn xuống 0,01 lot)"
        />

        <ArticleCard className="p-4 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="space-y-1.5">
              <div className="text-xs font-mono text-muted-foreground">Số dư tài khoản (USD)</div>
              <div className="flex flex-wrap gap-1.5">
                {[10000, 25000, 50000, 100000].map((v) => (
                  <Button
                    key={v}
                    size="xs"
                    variant={balance === v ? "default" : "outline"}
                    onClick={() => setBalance(v)}
                  >
                    ${(v / 1000).toFixed(0)}K
                  </Button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="text-xs font-mono text-muted-foreground">Rủi ro mỗi lệnh (%)</div>
              <div className="flex flex-wrap gap-1.5">
                {[0.25, 0.5, 1.0].map((r) => (
                  <Button
                    key={r}
                    size="xs"
                    variant={riskPct === r ? "default" : "outline"}
                    onClick={() => setRiskPct(r)}
                  >
                    {r.toFixed(2).replace(".", ",")}%
                  </Button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="text-xs font-mono text-muted-foreground">Khoảng Stop (USD giá)</div>
              <div className="flex flex-wrap gap-1.5">
                {[5, 10, 16, 30].map((s) => (
                  <Button
                    key={s}
                    size="xs"
                    variant={stopUsd === s ? "default" : "outline"}
                    onClick={() => setStopUsd(s)}
                  >
                    ${s}
                  </Button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="text-xs font-mono text-muted-foreground">Kích thước hợp đồng</div>
              <div className="flex flex-wrap gap-1.5">
                {[100, 10].map((oz) => (
                  <Button
                    key={oz}
                    size="xs"
                    variant={contractOz === oz ? "default" : "outline"}
                    onClick={() => setContractOz(oz)}
                  >
                    {oz} oz / lot
                  </Button>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-border-subtle font-mono tabular-nums">
            <div className="rounded-lg border border-border bg-muted/30 p-3">
              <div className="text-[11px] text-muted-foreground">Lot vào lệnh (làm tròn xuống)</div>
              <div className="text-lg font-bold text-primary">{sizing.flooredLot.toFixed(2)} lot</div>
              <div className="text-[11px] text-muted-foreground">Lý thuyết: {sizing.rawLot.toFixed(3)}</div>
            </div>
            <div className="rounded-lg border border-border bg-muted/30 p-3">
              <div className="text-[11px] text-muted-foreground">Rủi ro thực tế (1R)</div>
              <div className="text-lg font-bold text-foreground">${sizing.actualRiskUsd.toFixed(0)}</div>
              <div className="text-[11px] text-muted-foreground">Trần kế hoạch: ${sizing.riskUsd.toFixed(0)}</div>
            </div>
            <div className="rounded-lg border border-border bg-muted/30 p-3">
              <div className="text-[11px] text-muted-foreground">Lợi nhuận tại 2,0R</div>
              <div className="text-lg font-bold text-emerald-600 dark:text-emerald-400">
                +${sizing.reward2R.toFixed(0)}
              </div>
              <div className="text-[11px] text-muted-foreground">+{((sizing.reward2R / balance) * 100).toFixed(2)}% vốn</div>
            </div>
            <div className="rounded-lg border border-border bg-muted/30 p-3">
              <div className="text-[11px] text-muted-foreground">Lợi nhuận tại 3,0R</div>
              <div className="text-lg font-bold text-emerald-600 dark:text-emerald-400">
                +${sizing.reward3R.toFixed(0)}
              </div>
              <div className="text-[11px] text-muted-foreground">+{((sizing.reward3R / balance) * 100).toFixed(2)}% vốn</div>
            </div>
          </div>

          {sizing.flooredLot < 0.01 ? (
            <ArticleCallout variant="danger" title="Lot tính ra dưới 0,01 — BỎ LỆNH">
              Tuyệt đối không làm tròn lên 0,01 lot và không nới rộng stop chỉ để khớp lot tối thiểu. Hãy chuyển hợp đồng mini 10 oz hoặc chờ điểm vào có khoảng stop cấu trúc ngắn hơn.
            </ArticleCallout>
          ) : null}
        </ArticleCard>

        <PlaybookLosingStreakChart />

        <ArticleParagraph>
          Biểu đồ chuỗi thua cho thấy vì sao rủi ro 0,25%–0,50%/lệnh là bắt buộc: với tỉ lệ thắng 45%, xác suất gặp chuỗi 5 lệnh thua liên tiếp trong 100 lệnh là <strong>92,0%</strong>, và chuỗi 10 lệnh thua là <strong>10,1%</strong>. Với mức rủi ro 0,5%/lệnh, chuỗi 10 lệnh thua chỉ mất 5% (vẫn sống sót an toàn trong quỹ Static 10%). Ngược lại, hành vi <strong>nhồi lệnh DCA ngược hướng</strong> sẽ phá hủy toàn bộ phòng tuyến đó chỉ trong một buổi tối.
        </ArticleParagraph>

        <PlaybookDcaHazardChart />
      </ArticleSection>

      {/* ------------------------------------------------------------ */}
      {/* 07. KIÊN NHẪN, BẢNG ĐIỂM 9 ĐIỂM & SOP                        */}
      {/* ------------------------------------------------------------ */}
      <ArticleSection
        id="kien-nhan-bang-diem-9-diem-va-sop"
        title="Nghệ thuật kiên nhẫn, Bảng điểm A+ 9 điểm (7/9 vs 8/9), Checklist 9 câu & SOP"
        subtitle="Kết thúc một phiên với 0 lệnh khi không có setup đủ chuẩn là một phiên thắng"
        icon={ShieldCheckIcon}
      >
        <ArticleParagraph>
          Tài khoản hiếm khi cháy vì một cú sai duy nhất — nó chảy máu từ từ qua hàng chục lệnh tầm thường vì chán nản, FOMO hoặc muốn gỡ lỗ ngay lập tức. Để tách cảm xúc khỏi nút bấm, Playbook 2026 phân tách rõ hai công cụ: <strong>Bảng điểm chất lượng setup (Mục 9.2)</strong> chấm theo trọng số tổng 9 điểm, và <strong>Checklist rà soát thao tác 9 câu (Mục 10.2)</strong> buộc trader kiểm tra đủ 5 cổng <em>Hard Veto</em> trước khi vào lệnh.
        </ArticleParagraph>

        <ArticleImage
          src="/images/blog/cam-nang-price-action-2026-doc-gia-cho-dung-luc-vao-lenh-co-so/kien-nhan-va-quan-tri-rui-ro-9-diem.jpg"
          alt="Minh họa kỷ luật kiên nhẫn, cân bằng R:R 1:2 và cổng kiểm soát chất lượng A+ 9 điểm"
          caption="Bỏ qua lệnh B/C (5–6 điểm) không phải sự nhút nhát — đó là hành động bảo vệ vốn chờ và sự tập trung cho setup A+."
        />

        <ArticleCard className="p-0 overflow-hidden">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Tiêu chí Bảng điểm A+ (Mục 9.2)</Table.Head>
                <Table.Head>Điểm tối đa</Table.Head>
                <Table.Head>Quy tắc chấm</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {SCORECARD_WEIGHTED_ROWS.map((row) => (
                <Table.Row key={row.criterion}>
                  <Table.Cell className="font-semibold text-foreground">{row.criterion}</Table.Cell>
                  <Table.Cell className="font-mono font-bold text-primary">{row.maxPts} đ</Table.Cell>
                  <Table.Cell className="text-xs sm:text-sm text-muted-foreground">{row.rule}</Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        </ArticleCard>

        <ArticleCallout variant="info" title="Ngưỡng 7/9 (đọc tay) vs 8/9 (bộ máy tự động /playbook)">
          Trên giao diện người đọc, đạt <strong>&gt;= 7/9 điểm</strong> kèm đủ <strong>5 Hard Veto</strong> (đúng vùng đã đánh dấu, đã xác định SL, size đúng % rủi ro, R:R &gt;= 2,0, không có tin đỏ trong 30 phút tới) đủ chuẩn A+ để thực thi. Trong khi đó, động cơ tự động trên <code className="font-mono text-xs">/playbook</code> của Charterm siết <code className="font-mono text-xs">MIN_EXECUTABLE_SCORE = 8</code> (&gt;= 8/9) để loại bỏ nhiễu thuật toán. Mức 5–6 điểm ghi nhật ký là <em>&ldquo;B trade, đã bỏ&rdquo;</em>; dưới 5 điểm đóng biểu đồ ngay.
        </ArticleCallout>

        <ArticleSubheading
          badge="7.1"
          title="Checklist rà soát thao tác 9 câu trước khi bấm nút (Mục 10.2)"
        />

        <ArticleCard className="p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs sm:text-sm text-muted-foreground">
              Bấm vào từng tiêu chí để kiểm tra cơ chế <strong>Hard Veto</strong> (5 câu bắt buộc: vùng, SL, 2R, size, killzone/tin).
            </div>
            <div className="flex items-center gap-2">
              <Badge variant={checklistState.tone === "success" ? "success" : checklistState.tone === "warning" ? "warning" : "destructive"}>
                {checklistState.score}/9 điểm
              </Badge>
              <Button size="xs" variant="outline" onClick={() => setCheckedIds([])}>
                Đặt lại
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2">
            {CHECKLIST_ITEMS.map((item) => {
              const checked = checkedIds.includes(item.id);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => toggleChecklistItem(item.id)}
                  className={cn(
                    "flex items-center justify-between gap-3 rounded-lg border px-3 py-2 text-left transition-colors",
                    checked
                      ? "border-primary/40 bg-primary/8 text-foreground"
                      : "border-border bg-card text-muted-foreground hover:border-border/80",
                  )}
                >
                  <div className="flex items-center gap-2.5 text-xs sm:text-sm">
                    <span
                      className={cn(
                        "flex size-5 shrink-0 items-center justify-center rounded border font-mono text-[11px]",
                        checked
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border bg-muted/40 text-transparent",
                      )}
                    >
                      v
                    </span>
                    <span>
                      <strong className="font-mono text-xs mr-1.5">#{item.id}</strong>
                      {item.text}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {item.veto ? (
                      <Badge variant="outline" className="font-mono text-[10px]">
                        Hard Veto
                      </Badge>
                    ) : null}
                    <span className="hidden sm:inline text-[11px] font-mono text-muted-foreground">
                      {item.hint}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          <div
            className={cn(
              "rounded-lg border px-3.5 py-2.5 text-xs sm:text-sm font-semibold",
              checklistState.tone === "success"
                ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                : checklistState.tone === "warning"
                  ? "border-amber-500/40 bg-amber-500/10 text-amber-600 dark:text-amber-400"
                  : "border-destructive/40 bg-destructive/10 text-destructive",
            )}
          >
            Kết luận: {checklistState.verdict}
          </div>
        </ArticleCard>

        <ArticleCallout variant="warning" title="6 luật nhịp giao dịch & nguyên tắc chấm điểm A–F">
          Tối đa <strong>1–3 lệnh/ngày</strong> · <strong>2 lệnh thua hoặc -2R dừng ngày</strong> · <strong>3 lỗ liên tiếp trong tuần nghỉ 1 ngày review</strong> · Giới hạn lỗ ngày cá nhân <strong>&lt;= 1/3 limit quỹ</strong> (quỹ daily DD 2%–2,5% như E8 giữ risk &lt;= 0,25%/lệnh). Sau mỗi lệnh, chấm điểm execution (A–F) độc lập hoàn toàn với lãi/lỗ: <strong>lệnh lãi nhưng vi phạm luật = F; lệnh lỗ nhưng tuân thủ 100% kế hoạch = A.</strong>
        </ArticleCallout>
      </ArticleSection>

      {/* ------------------------------------------------------------ */}
      {/* 08. VÍ DỤ THỰC CHIẾN XAUUSD, KIỂM CHỨNG & 15 LỖI             */}
      {/* ------------------------------------------------------------ */}
      <ArticleSection
        id="thuc-chien-xauusd-kiem-chung-100-lenh"
        title="Ví dụ thực chiến XAUUSD (Kịch bản A & B), kiểm chứng 100 lệnh & 15 lỗi đắt giá"
        subtitle="Quy trình ra số trên tài khoản $50.000 (rủi ro 0,5% = $250) theo giá vàng tham chiếu ~4.160 USD"
        icon={TargetIcon}
      >
        <ArticleParagraph>
          Giả sử trên khung D1 giá vàng đang đi ngang trong biên lớn <strong>4.070–4.220 USD</strong>; H4 có vùng supply <strong>4.205–4.215</strong> ở biên trên (premium) và vùng demand/FVG tươi <strong>4.095–4.102</strong> nằm ngay dưới đáy 5 phiên (SSL 4.100). Hai kịch bản if-then viết trước phiên minh họa cách cùng một tài khoản $50.000 nhưng hai khoảng stop khác nhau cho ra hai khối lượng khác nhau:
        </ArticleParagraph>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <ArticleCard className="p-4 space-y-2">
            <div className="flex items-center justify-between">
              <Badge variant="destructive">Kịch bản A · Bán (Retest)</Badge>
              <span className="font-mono text-xs text-muted-foreground">R:R 1:3 (3,0R)</span>
            </div>
            <ul className="space-y-1 text-xs sm:text-sm text-muted-foreground">
              <li><strong className="text-foreground">Vùng &amp; Tín hiệu:</strong> Supply H4 4.205–4.215, Pin bar H1 đóng dưới 4.215 + MSS M15.</li>
              <li><strong className="text-foreground">Entry / Stop:</strong> Retest FVG tại <strong>4.190</strong> · Stop <strong>4.220</strong> (ngoài supply + &gt;= 1,5x spread) -&gt; Khoảng stop <strong>30 USD</strong>.</li>
              <li><strong className="text-foreground">Size MT5:</strong> $250 / (30 x 100) = 0,083 -&gt; làm tròn xuống <strong>0,08 lot</strong> (rủi ro thực $240 = 0,48%).</li>
              <li><strong className="text-foreground">Target &amp; Quản lý:</strong> SSL <strong>4.100</strong> (+$720 / +1,44%). Nếu về 4.155 rồi đảo: đã chốt 50% (0,04 lot) ở 1R tại 4.160 (+$120) và dời SL phần còn lại về entry.</li>
            </ul>
          </ArticleCard>

          <ArticleCard className="p-4 space-y-2">
            <div className="flex items-center justify-between">
              <Badge variant="success">Kịch bản B · Mua (Limit CE)</Badge>
              <span className="font-mono text-xs text-muted-foreground">R:R 1:3,1 (3,1R)</span>
            </div>
            <ul className="space-y-1 text-xs sm:text-sm text-muted-foreground">
              <li><strong className="text-foreground">Sweep &amp; MSS:</strong> Quét SSL 4.098 dưới đáy 4.100, đóng cửa 4.104 -&gt; MSS M15 phá 4.118 để lại FVG 4.106–4.114.</li>
              <li><strong className="text-foreground">Entry / Stop:</strong> Limit CE 50% tại <strong>4.110</strong> · Stop <strong>4.094</strong> -&gt; Khoảng stop <strong>16 USD</strong>.</li>
              <li><strong className="text-foreground">Size MT5:</strong> $250 / (16 x 100) = 0,156 -&gt; làm tròn xuống <strong>0,15 lot</strong> (rủi ro thực $240 = 0,48%).</li>
              <li><strong className="text-foreground">Bài học lệnh thua chuẩn A:</strong> Giá khớp trong killzone (không có tin đỏ), nhưng lực bán bất ngờ đẩy chạm 4.094 (-$240). Chấm điểm theo Mục 9.2 vẫn đạt <strong>8/9 (Grade A)</strong> — kết quả âm không biến nó thành lệnh sai.</li>
            </ul>
          </ArticleCard>
        </div>

        <ArticleSubheading
          badge="8.1"
          title="Quy trình kiểm chứng 100 lệnh, chống Overfitting & công cụ Charterm"
        />

        <ArticleParagraph>
          Biến mọi luật định tính thành câu lệnh kiểm thử được (ví dụ thay &ldquo;nến đẹp&rdquo; bằng &ldquo;nến H1 đóng cửa trong 1/3 trên cùng, range &gt;= 0,8 ATR(14)&rdquo;), rồi replay <strong>100 lần xuất hiện</strong> của đúng 1 setup, 1 cặp, 1 khung và 1 model. Đo <strong>Expectancy</strong>, <strong>Profit Factor (&gt; 1,3 dùng được, &gt; 1,8 tốt sau phí)</strong>, <strong>MAE / MFE</strong> (mức lỗ/lãi chưa thực hiện tối đa từ entry tới exit) và <strong>Max Drawdown (peak-to-trough)</strong>. Luôn giữ lại <strong>30% dữ liệu ngoài mẫu (OOS)</strong> để kiểm tra cuối cùng — tuyệt đối không tinh chỉnh lại tham số sau khi đã nhìn tập OOS.
        </ArticleParagraph>

        <ArticleCallout variant="info" title="Tích hợp trực tiếp vào hệ sinh thái Charterm">
          Dùng <code className="font-mono text-xs">/playbook</code> (phễu 8 bước H1 -&gt; M5), <code className="font-mono text-xs">/macro?tab=calendar</code> (chặn cửa sổ tin đỏ), <code className="font-mono text-xs">/portfolio?tab=backtest</code> &amp; <code className="font-mono text-xs">?tab=shadow</code> (kiểm toán 6 thiên kiến hành vi), cùng các công cụ AI <code className="font-mono text-xs">calculate_position_size</code>, <code className="font-mono text-xs">evaluate_plan</code> và <code className="font-mono text-xs">forex_smc</code> làm lớp kiểm tra chéo. Lưu ý dữ liệu bar MT5 có thể theo giờ server chứ không phải UTC.
        </ArticleCallout>

        <ArticleCard className="p-0 overflow-hidden">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>10 lỗi thường gặp nhất</Table.Head>
                <Table.Head>Cách sửa bằng luật cứng</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {COMMON_MISTAKES.map((item) => (
                <Table.Row key={item.err}>
                  <Table.Cell className="font-semibold text-foreground">{item.err}</Table.Cell>
                  <Table.Cell className="text-xs sm:text-sm text-muted-foreground">{item.fix}</Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        </ArticleCard>

        <ArticleQuote
          quote="Bảo toàn vốn là công việc; lợi nhuận chỉ là hệ quả tự nhiên khi bạn lặp lại cùng một quy trình A+ đủ hàng trăm lần."
          context="Charterm Research Desk · Price Action Playbook 2026 (đã đối chiếu cấu trúc, toán học R:R & Charterm Engine)"
        />
      </ArticleSection>
    </BlogArticleShell>
  );
}
