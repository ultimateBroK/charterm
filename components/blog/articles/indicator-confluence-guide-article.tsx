"use client";

import { useMemo, useState } from "react";
import {
  CalculatorIcon,
  CandlestickChart as CandlestickIcon,
  CheckCircle2Icon,
  ClockIcon,
  CompassIcon,
  LayersIcon,
  ScaleIcon,
  ShieldAlertIcon,
  SlidersIcon,
  SparklesIcon,
  TargetIcon,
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
import { IndicatorConfluenceSetupChart } from "../diagrams/charts/indicator-confluence-setup-chart";
import { IndicatorExpectancyCurveChart } from "../diagrams/charts/indicator-expectancy-curve-chart";
import { IndicatorLayerMatrixChart } from "../diagrams/charts/indicator-layer-matrix-chart";
import { LatexMath } from "../diagrams/latex-math";
import { MermaidDiagram } from "../diagrams/mermaid-diagram";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { Progress } from "@/components/panelui/progress";
import { Table } from "@/components/panelui/table";
import { cn } from "@/lib/utils";

const SECTIONS: BlogSectionItem[] = [
  {
    id: "nguyen-ly-hop-luu-truc-giao",
    label: "Nguyên lý Hợp lưu Trực giao: Tại sao 90% trader dùng chỉ báo vẫn thua?",
    icon: LayersIcon,
    cat: "Tư duy nền tảng",
  },
  {
    id: "ban-do-9-chi-bao-charterm",
    label: "Bản đồ giải phẫu 9 chỉ báo trong Charterm theo 4 lớp chức năng",
    icon: CompassIcon,
    cat: "Giải phẫu công cụ",
  },
  {
    id: "sau-preset-va-cach-chon-che-do",
    label: "6 Preset biểu đồ & nghệ thuật đổi kính lọc theo từng bước phân tích",
    icon: SlidersIcon,
    cat: "Cấu hình biểu đồ",
  },
  {
    id: "minh-hoa-thuc-chien-tren-bieu-do",
    label: "Minh họa tương tác: Đọc một kèo XAU/USD M15 từ nến trơn đến Entry 3.0R",
    icon: CandlestickIcon,
    cat: "Minh họa tương tác",
  },
  {
    id: "ba-combo-kiem-tien-thuc-chien",
    label: "3 Bộ Combo kết hợp chỉ báo kiếm tiền bền vững (Kèm điều kiện bỏ qua)",
    icon: TargetIcon,
    cat: "3 Bộ Combo Kiếm Tiền",
  },
  {
    id: "toan-hoc-kiem-tien-va-quan-tri-von",
    label: "Toán học kiếm tiền: Expectancy, Position Sizing và kỷ luật Set & Forget",
    icon: CalculatorIcon,
    cat: "Toán học & Quản trị vốn",
  },
  {
    id: "bo-cham-diem-hop-luu-tuong-tac",
    label: "Phòng thực hành: Bộ chấm điểm Hợp lưu A+ (Thang 9 điểm)",
    icon: SparklesIcon,
    cat: "Phòng thực hành A+",
  },
  {
    id: "nam-cai-bay-chet-nguoi-va-quy-trinh-ngay",
    label: "5 cái bẫy chết người khi ghép chỉ báo & quy trình 15 phút trước phiên",
    icon: ShieldAlertIcon,
    cat: "Kỷ luật thực chiến",
  },
];

const KPI_CARDS = [
  {
    value: "9 chỉ báo",
    label: "Hệ thống hiển thị trực quan trên Charterm chia thành 4 lớp trực giao không trùng lặp",
  },
  {
    value: "4 lớp lọc",
    label: "Xu hướng (Bias) × Vị trí (Location) × Dòng tiền (Execution) × Thời điểm (Timing)",
  },
  {
    value: "6 Presets",
    label: "Từ Quét Xu Hướng, 3 Combo trực giao, Cổng A+ Hợp Lưu tới Nến Trơn (đã loại bỏ preset đơn lẻ & Full gây nhiễu)",
  },
  {
    value: ">= 7 / 9",
    label: "Ngưỡng điểm A+ Scorecard tối thiểu trước khi bấm lệnh (Auto Playbook yêu cầu >= 8/9)",
  },
  {
    value: "R:R >= 2.0",
    label: "Tỷ lệ Lợi nhuận / Rủi ro tối thiểu với mức rủi ro chuẩn quỹ 0,25% – 0,50% vốn mỗi lệnh",
  },
];

const NINE_INDICATORS_ROWS = [
  {
    key: "ema",
    name: "EMA 89 (Display-Only Filter)",
    layer: "Lớp 1 · Xu hướng (Bias)",
    mechanism: "Đường trung bình hàm mũ chu kỳ 89 đóng vai trò thước đo cân bằng động trên khung đang xem. Tách biệt hoàn toàn khỏi chấm điểm tự động (Gate 1).",
    useCase: "Nhìn trong 1 giây xem giá đang nằm trên (ưu tiên BUY) hay dưới (ưu tiên SELL) vùng cân bằng động và đo độ giãn của giá.",
    mistake: "Giao cắt giá-EMA không phải tín hiệu vào lệnh; khi giá đi ngang quấn quanh EMA 89 phải chuyển sang đánh biên.",
  },
  {
    key: "mtf_dash",
    name: "MTF Confluence Dashboard",
    layer: "Lớp 1 · Xu hướng (Bias)",
    mechanism: "Tổng hợp trạng thái xu hướng đa khung (D1 / H4 / H1 / M15 / M5) bằng thuật toán Twin Trend Volatility, trả về % đồng thuận và cờ hasConflict.",
    useCase: "Kiểm tra đồng thuận đa khung >= 75% trước khi mở lệnh thuận xu hướng; tránh bắt dao rơi khi H4/H1 ngược chiều M15.",
    mistake: "Cố tìm lệnh breakout khi bảng MTF báo hasConflict (xung đột khung lớn — khung nhỏ).",
  },
  {
    key: "htf",
    name: "HTF Key Levels (PDH/PDL, 2D, PWH/PWL)",
    layer: "Lớp 2 · Vị trí (Location)",
    mechanism: "Tự động neo đỉnh/đáy ngày hôm trước (PDH/PDL), 2 ngày (2D H/L) và tuần trước (PWH/PWL) theo ranh giới ngày 05:00 sáng giờ VN (UTC+7).",
    useCase: "Xác định vùng nam châm thanh khoản nơi các tổ chức lớn kích hoạt lệnh dừng lỗ hoặc chốt lời theo ngày/tuần.",
    mistake: "Đặt Take Profit vượt quá PDH/PDL hoặc đặt Stop Loss ngay sát mép PDH/PDL khiến lệnh bị quét trước khi chạy đúng hướng.",
  },
  {
    key: "vwap",
    name: "Anchored VWAP ±1.5σ",
    layer: "Lớp 2 · Vị trí (Location)",
    mechanism: "Tính giá trung bình gia quyền theo khối lượng từ đầu phiên ngày (05:00 VN) hoặc đầu tuần, kèm dải biên độ lệch chuẩn ±1,5 SD.",
    useCase: "Đo giá trị hợp lý (Fair Value) trong ngày. Khi xu hướng mạnh, giá hồi về đường VWAP trung tâm là điểm tiếp diễn đẹp; khi biên độ hẹp, chạm ±1,5σ dễ đảo chiều về VWAP.",
    mistake: "Dùng VWAP Daily trên khung D1/W1 hoặc mua đuổi khi giá đã giãn ra ngoài dải +1,5σ.",
  },
  {
    key: "pp",
    name: "Fibonacci Pivot Points MTF",
    layer: "Lớp 2 · Vị trí (Location)",
    mechanism: "Tự động tính trục xoay P và các mốc R1–R5 / S1–S5 theo tỷ lệ Fibonacci (0,382 · 0,618 · 1,000) với Auto Anchor: <=M15 dùng Daily, H1–H4 dùng Weekly, D1 dùng Monthly.",
    useCase: "Đặt mục tiêu chốt lời định lượng (TP1 tại R1/S1, TP2 tại R2/S2) và tìm điểm hợp lưu giá khi P hoặc S1/R1 trùng với Order Block.",
    mistake: "Chặn tàu tại R1/S1 ngược xu hướng khi xung lực phá vỡ (Displacement) vừa xuyên thẳng qua trục Pivot P.",
  },
  {
    key: "ob",
    name: "SMC Order Blocks & Breaker Blocks",
    layer: "Lớp 3 · Dòng tiền (Execution)",
    mechanism: "Xác định vùng cung/cầu tổ chức (+OB/-OB) và khối đảo chiều (+BB/-BB) kèm đường 50% Mean Threshold (MT), lọc nhiễu theo ATR và độ dài swing thích ứng (M1–M15: 3, M30–H1: 4, >=H4: 5).",
    useCase: "Thu hẹp vùng vào lệnh từ hàng chục pip xuống dải 50% MT của khối OB/BB chưa bị khai thác (fresh, có Displacement + FVG).",
    mistake: "Vào lệnh ở mọi OB kể cả khối đã bị giá chạm nhiều lần (mitigated) hoặc không có phá vỡ cấu trúc đi kèm.",
  },
  {
    key: "liq",
    name: "Liquidity Sweeps & SL Exposure",
    layer: "Lớp 3 · Dòng tiền (Execution)",
    mechanism: "Theo dõi các bể thanh khoản EQH/EQL, Swing H/L, Asia H/L và PDH/PDL theo 4 trạng thái (unswept, sweeping_live, swept, broken) và 2 kiểu quét (wick_1bar, reclaim_2bar), đồng thời cảnh báo vị thế có SL đặt quá gần bể thanh khoản.",
    useCase: "Chỉ kích hoạt lệnh đảo chiều sau khi thấy tín hiệu quét thanh khoản rõ ràng (swept) và kiểm tra SL không nằm trong vùng tử thần.",
    mistake: "Đoán đỉnh đáy trước khi cú quét thanh khoản xảy ra, hoặc kéo SL lên ngay dưới EQL/EQH gần nhất.",
  },
  {
    key: "kz",
    name: "ICT Killzones (4 Cửa sổ Phiên)",
    layer: "Lớp 4 · Thời điểm (Timing)",
    mechanism: "Đóng khung 4 phiên thanh khoản theo giờ New York (tự động bù DST): Asia (20:00–00:00 NY), London (02:00–05:00 NY), NY AM (08:30–11:00 NY), NY PM (13:30–16:00 NY).",
    useCase: "Tập trung giao dịch vào phiên London (14:00–17:00 VN mùa đông / 13:00–16:00 VN mùa hè) và NY AM (20:30–23:00 VN / 19:30–22:00 VN); dùng đỉnh/đáy phiên Á làm bẫy thanh khoản.",
    mistake: "Mở lệnh breakout vào giờ trưa chuyển giao hoặc cuối phiên NY khi thanh khoản cạn, spread giãn và nến đi ngang giả.",
  },
  {
    key: "breaks",
    name: "Market Breaks (Phiên nghỉ >= 12 giờ)",
    layer: "Lớp 4 · Thời điểm (Timing)",
    mechanism: "Đánh dấu ranh giới các khoảng nghỉ thị trường kéo dài tối thiểu 12 giờ (cuối tuần, ngày lễ thanh khoản thấp).",
    useCase: "Nhắc trader không kéo nhầm vùng Order Block/FVG xuyên qua khoảng trống cuối tuần (Weekend Gap) và chờ giá ổn định cấu trúc phiên mới.",
    mistake: "Giữ lệnh qua cuối tuần hoặc tính biên độ ATR/VWAP bị nhiễu ngay nến mở cửa đầu tuần.",
  },
];

const SIX_PRESETS_ROWS = [
  {
    id: "trend_mtf",
    name: "Quét Xu Hướng",
    active: "MTF Dashboard · EMA 89 · Breaks",
    stage: "Bước 1 · Xác định Bias chính (H4/H1)",
    when: "Lọc nhanh cặp tiền hoặc vàng đang có xu hướng đồng thuận >= 75% hay đang xung đột đa khung.",
  },
  {
    id: "trend_pullback",
    name: "Combo 1 · Thuận Sóng (Mặc định)",
    active: "MTF · EMA 89 · VWAP ±1.5σ · OB/BB · Killzones · Breaks",
    stage: "Bước 2–3 · Đủ 4 lớp đánh thuận xu hướng",
    when: "Canh giá hồi về hợp lưu Anchored VWAP và 50% Mean Threshold của Order Block ngay trong phiên London/NY.",
  },
  {
    id: "sweep_reversal",
    name: "Combo 2 · Săn Sweep",
    active: "HTF Levels · OB/BB · Liquidity Sweeps · Killzones · Breaks",
    stage: "Bước 2–3 · Đảo chiều quét thanh khoản",
    when: "Săn cú quét PDH/PDL hoặc đỉnh/đáy phiên Á rồi vào lại tại 50% Breaker Block trong 60 phút đầu phiên.",
  },
  {
    id: "range_reversion",
    name: "Combo 3 · Biên VWAP",
    active: "MTF · VWAP ±1.5σ · Fib Pivots · Liquidity Sweeps · Breaks",
    stage: "Bước 2–3 · Khắc chế thị trường đi ngang",
    when: "Khi MTF báo hasConflict = true, đánh hồi quy về trục Pivot P / VWAP khi giá rướn chạm ±1,5σ & R2/S2.",
  },
  {
    id: "smc_pro",
    name: "Cổng A+ Hợp Lưu",
    active: "MTF · EMA 89 · HTF · Pivots · OB/BB · Liq · KZ · Breaks",
    stage: "Bước 4 · Pre-Trade Gate (30 giây trước khi bấm lệnh)",
    when: "Bật nhanh trên khung vào lệnh để chấm đủ >= 7/9 điểm A+ và kiểm tra SL Exposure, sau đó thu gọn lại.",
  },
  {
    id: "clean",
    name: "Nến Trơn (Clean)",
    active: "Tất cả TẮT (0/9)",
    stage: "Bước 0 & Bước 5 · Cấu trúc thô & Set & Forget",
    when: "Đọc cấu trúc nến sạch đầu giờ và giữ biểu đồ trống sau khi đã đặt cứng SL/TP để chống cắt lãi non.",
  },
];

const CONFLUENCE_FLOWCHART = `flowchart TD
    A["1. Nến Trơn & MTF Dashboard (H4/H1)"] --> B{"Đồng thuận >= 75% hay Xung đột?"}
    B -- "Thuận xu hướng (>= 75%)" --> C["2. Bật Key Levels + VWAP: Đánh dấu PDH/PDL & Giá trị hợp lý"]
    B -- "Xung đột (hasConflict = true)" --> D["2b. Hạ volume 50% hoặc chuyển sang VWAP ±1.5σ / Pivot Mean-Reversion"]
    C --> E["3. Chờ ICT Killzone (London hoặc NY AM)"]
    D --> E
    E --> F{"4. Đã có Sweep thanh khoản hoặc Pullback về +OB/-OB 50% MT?"}
    F -- "Chưa quét / Chưa chạm POI" --> G["Đứng ngoài — Không FOMO giữa đường"]
    F -- "Đã Sweep / Chạm POI + Displacement" --> H["5. Chấm điểm A+ (>= 7/9) & Kiểm tra SL Exposure"]
    H --> I{"R:R >= 2.0:1 & Risk <= 0.5%?"}
    I -- "Đạt chuẩn" --> J["6. Đặt Limit/Market + Cứng SL/TP → Set & Forget"]
    I -- "Không đạt" --> G`;

const THREE_COMBOS = [
  {
    num: 1,
    badge: "emerald" as const,
    name: "Combo #1: Trend Pullback Sniper (Thuận sóng an toàn nhất)",
    winRate: "Win Rate mục tiêu: 42% – 50% · R:R chuẩn 1:2,5 – 1:3,5",
    indicators: "MTF Dashboard + EMA 89 + Anchored VWAP + SMC Order Block (50% MT) + Killzone",
    setupRules: [
      "Điều kiện 1 (Bias): Bảng MTF đạt >= 75% cùng chiều (D1/H4/H1 đồng thuận) và giá nằm rõ ràng trên EMA 89 (nếu BUY) hoặc dưới EMA 89 (nếu SELL).",
      "Điều kiện 2 (Location): Đường Anchored VWAP phiên ngày hợp lưu với vùng Order Block tươi (+OB/-OB chưa bị chạm) hoặc vừa phá cấu trúc BOS kèm Displacement + FVG.",
      "Điều kiện 3 (Timing & Entry): Giá hồi về chạm mốc 50% Mean Threshold của OB hoặc đường VWAP ngay trong phiên London hoặc NY AM. Đặt lệnh Limit tại 50% MT (mô hình limit_ce) hoặc chờ 1 nến M5 đóng cửa rút râu từ chối (retest).",
      "Quản trị lệnh: Stop Loss đặt ngoài mép OB + đệm 0,25 ATR (tuyệt đối không nằm sát đáy/đỉnh phụ gần nhất). Chốt một phần hoặc dời SL về hòa vốn khi chạm Pivot R1/S1 (~1,5R), giữ phần còn lại tới PDH/PDL hoặc bể BSL/SSL đối diện.",
    ],
    skipWhen: "Bỏ qua ngay nếu giá đã chạy > 1,5 lần độ lệch chuẩn VWAP (±1,5σ) mà không có nhịp hồi, hoặc chỉ còn dưới 30 phút trước tin đỏ NFP/CPI.",
  },
  {
    num: 2,
    badge: "amber" as const,
    name: "Combo #2: Liquidity Sweep + Breaker Reversal (Săn cú quét thanh khoản)",
    winRate: "Win Rate mục tiêu: 36% – 44% · R:R bùng nổ 1:3,0 – 1:5,0",
    indicators: "ICT Killzones + HTF Levels (PDH/PDL, Asia H/L) + Liquidity Sweeps + Breaker Block (+BB/-BB)",
    setupRules: [
      "Điều kiện 1 (Bẫy thanh khoản): Trong 60 phút đầu mở cửa London hoặc NY AM, giá lao nhanh xuyên qua PDH/PDL hoặc đỉnh/đáy phiên Á (Asia H/L).",
      "Điều kiện 2 (Xác nhận Sweep): Không bắt dao rơi! Chờ hệ thống Liquidity Sweeps ghi nhận trạng thái swept (dạng wick_1bar rút râu mạnh hoặc reclaim_2bar đóng nến quay ngược vào trong vùng cũ).",
      "Điều kiện 3 (Chuyển cấu trúc): Giá phá ngược cấu trúc ngắn hạn (CHoCH) trên M5/M15, biến khối OB cũ thành Breaker Block (+BB/-BB). Vào lệnh khi giá quay lại test vùng 50% của Breaker Block hoặc FVG mới tạo.",
      "Quản trị lệnh: Stop Loss đặt vượt ra ngoài mũi râu quét cực trị (sweepExtreme) tối thiểu 0,2–0,3 ATR để vượt khỏi vùng SL Exposure. Mục tiêu TP1 tại đường VWAP ngày, TP2 tại đầu kia của phiên Á hoặc Pivot đối diện.",
    ],
    skipWhen: "Bỏ qua nếu nến phá PDH/PDL đóng đặc thân nến (full-body breakout) kèm tin vĩ mô mạnh và không có lực hồi trong 2–3 nến kế tiếp — đó là phá vỡ thật (broken), không phải quét thanh khoản.",
  },
  {
    num: 3,
    badge: "blue" as const,
    name: "Combo #3: VWAP ±1.5σ & Fibonacci Pivot (Khắc chế thị trường đi ngang)",
    winRate: "Win Rate mục tiêu: 45% – 55% · R:R thực tế 1:2,0 – 1:2,5",
    indicators: "MTF Dashboard (hasConflict) + Anchored VWAP ±1.5σ + Fibonacci Pivot MTF + Liquidity Sweeps",
    setupRules: [
      "Điều kiện 1 (Nhận diện chế độ biên): Bảng MTF báo hasConflict = true (H4 tăng nhưng H1 giảm hoặc ngược lại) và giá dao động cắt lên xuống quanh EMA 89.",
      "Điều kiện 2 (Biên quá giãn): Giá chạm đồng thời dải ngoài Anchored VWAP (±1,5σ) và vùng kháng cự/hỗ trợ Pivot R2/S2 (hoặc đỉnh/đáy phiên Á) kèm dấu hiệu rút râu quét EQH/EQL.",
      "Điều kiện 3 (Vào lệnh hồi quy): Mở lệnh ngược chiều cú rướn biên khi nến M5/M15 đóng cửa quay lại vào trong dải ±1,5σ (mô hình confirmation). Nếu là ngày breakout tin tức, chỉ đánh thuận chiều sau khi Pivot R1/S1 bị phá bằng thân nến lớn và test lại thành công.",
      "Quản trị lệnh: SL ngoài đỉnh/đáy cú rướn + 0,25 ATR; chốt lời mục tiêu 1 tại trục Pivot P và đường VWAP trung tâm (Mean Reversion), tuyệt đối không gồng kỳ vọng phá vỡ xu hướng dài khi MTF đang xung đột.",
    ],
    skipWhen: "Bỏ qua chiến lược hồi quy biên ngay lập tức nếu bảng MTF chuyển sang đồng thuận >= 75% và giá bám sát dải ngoài VWAP đi dốc liên tục.",
  },
];

type ScorecardItem = {
  id: string;
  layer: string;
  title: string;
  detail: string;
  defaultChecked: boolean;
};

const SCORECARD_ITEMS: ScorecardItem[] = [
  {
    id: "bias_mtf",
    layer: "Lớp 1 · Bias",
    title: "1. Đồng thuận MTF >= 75% & Thuận EMA 89",
    detail: "H4/H1 cùng hướng lệnh; nếu đánh đảo chiều phải nằm tại vùng HTF cực trị.",
    defaultChecked: true,
  },
  {
    id: "htf_location",
    layer: "Lớp 2 · Location",
    title: "2. Chạm vùng giá trị HTF (PDH/PDL, PWH/PWL hoặc VWAP/Pivot)",
    detail: "Không mở lệnh lơ lửng giữa khoảng trống; giá phải phản ứng tại mốc định lượng.",
    defaultChecked: true,
  },
  {
    id: "liquidity_sweep",
    layer: "Lớp 3 · Liquidity",
    title: "3. Đã có Sweep thanh khoản (EQH/EQL, Asia H/L, PDH/PDL)",
    detail: "Xuất hiện wick_1bar hoặc reclaim_2bar xác nhận phe yếu đã bị rũ bỏ.",
    defaultChecked: true,
  },
  {
    id: "fresh_ob",
    layer: "Lớp 3 · Execution",
    title: "4. Order Block / Breaker Block tươi + Displacement & FVG",
    detail: "Khối OB/BB chưa bị test trước đó và được tạo ra bởi xung lực nến thân dài.",
    defaultChecked: true,
  },
  {
    id: "entry_ce",
    layer: "Lớp 3 · Execution",
    title: "5. Điểm vào chuẩn 50% Mean Threshold / FVG CE",
    detail: "Kiên nhẫn chờ giá hồi về vùng Discount (BUY) hoặc Premium (SELL) để tối ưu SL.",
    defaultChecked: true,
  },
  {
    id: "killzone",
    layer: "Lớp 4 · Timing",
    title: "6. Nằm trong cửa sổ ICT Killzone (London hoặc NY AM/PM)",
    detail: "Tránh khung giờ chuyển giao Á-Âu thanh khoản thấp và giờ rollover.",
    defaultChecked: true,
  },
  {
    id: "market_break_clear",
    layer: "Lớp 4 · Timing",
    title: "7. Sạch tin đỏ & Không vướng Market Break (>= 12h)",
    detail: "Không mở lệnh sát giờ công bố CPI/NFP/FOMC hoặc ngay trước giờ đóng cửa cuối tuần.",
    defaultChecked: true,
  },
  {
    id: "rr_ratio",
    layer: "Quản trị rủi ro",
    title: "8. Tỷ lệ R:R tối thiểu >= 2,0:1 (TP trước bể đối diện)",
    detail: "Đường tới Pivot R1/R2 hoặc PDH/PDL thông thoáng, không bị tường HTF chặn ngay sát Entry.",
    defaultChecked: true,
  },
  {
    id: "safe_sl_cap",
    layer: "Quản trị rủi ro",
    title: "9. SL ngoài vùng SL Exposure & Rủi ro <= 0,5% (Chưa chạm trần ngày)",
    detail: "SL giấu sau râu sweep/OB + đệm ATR; tổng lệnh ngày <= 3 và chưa mất quá 1,5% ngày.",
    defaultChecked: false,
  },
];

const EXPECTANCY_SCENARIOS = [
  {
    combo: "1 chỉ báo đơn (RSI hoặc EMA cắt)",
    wr: "31%",
    rr: "1:1,5",
    exp: "-0,23R / lệnh",
    after60: "-13,5R (-6,75%)",
    verdict: "Kỳ vọng âm — càng đánh nhiều càng bào tài khoản",
  },
  {
    combo: "3 chỉ báo trùng lớp (RSI + Stoch + MACD)",
    wr: "33%",
    rr: "1:1,6",
    exp: "-0,14R / lệnh",
    after60: "-8,5R (-4,25%)",
    verdict: "Ảo giác xác nhận — vào trễ, SL rộng, TP hẹp",
  },
  {
    combo: "4 lớp hợp lưu nhưng cắt non bằng tay",
    wr: "43%",
    rr: "1:1,1",
    exp: "-0,10R / lệnh",
    after60: "-5,8R (-2,90%)",
    verdict: "Lấy mất toàn bộ phần thưởng R:R của hệ thống tốt",
  },
  {
    combo: "4 lớp trực giao + Set & Forget (>= 7/9 điểm)",
    wr: "43%",
    rr: "1:2,5",
    exp: "+0,51R / lệnh",
    after60: "+30,3R (+15,15%)",
    verdict: "Đậu Phase 1 (+8%) quanh lệnh #32, rút thưởng bền vững",
  },
];

const FIVE_TRAPS = [
  {
    num: 1,
    badge: "red" as const,
    title: "Bật chế độ Full 9 chỉ báo rồi đứng hình vì xung đột",
    body: "Khi màn hình phủ kín đường VWAP, Pivot R1–R5, EMA 89, hàng loạt hộp OB và nhãn Killzone, bất kỳ vùng giá nào cũng có một đường nằm gần đó. Hệ quả là bạn luôn tìm thấy lý do để sợ hãi, bỏ lỡ kèo chuẩn hoặc vào lệnh khi xung lực đã kết thúc. Quy tắc: chỉ dùng tối đa 1 preset theo từng bước.",
  },
  {
    num: 2,
    badge: "amber" as const,
    title: "Nhân bản cùng một lớp thông tin (Ảo giác đa cộng tuyến)",
    body: "Đặt 3 chỉ báo dao động động lượng (như RSI, Stochastic, MACD) cạnh nhau không tạo ra 3 phiếu xác nhận độc lập — cả 3 chỉ đang vẽ lại cùng một biến tốc độ giá quá khứ dưới 3 góc nhìn khác nhau. Hợp lưu thật phải kết hợp 4 câu hỏi khác nhau: Xu hướng (MTF/EMA) + Vị trí (HTF/VWAP) + Thanh khoản (OB/Sweep) + Giờ (Killzone).",
  },
  {
    num: 3,
    badge: "red" as const,
    title: "Đặt Stop Loss ngay trên mũi bể thanh khoản (Lỗi SL Exposure)",
    body: "Nhiều trader tìm đúng Order Block nhưng lại đặt SL sát rạt ngay dưới đáy Equal Lows (EQL) hoặc PDL cách đó chỉ vài pip. Thuật toán săn thanh khoản thường chọc xuyên qua mốc đó đúng 5–10 pip rồi mới đảo chiều. Luôn đẩy SL ra ngoài ranh giới bể thanh khoản cộng thêm 0,25 ATR.",
  },
  {
    num: 4,
    badge: "blue" as const,
    title: "Đánh theo tín hiệu Order Block ở khung giờ thanh khoản chết",
    body: "Một khối +OB rất đẹp hình thành lúc 12:00 trưa VN (giữa khoảng nghỉ Á–Âu) hoặc 02:00 sáng (cuối phiên Mỹ) không có dòng tiền tổ chức đứng sau để đẩy giá đi xa. Kèo hợp lưu chỉ có xác suất cao khi kích hoạt trong London hoặc NY AM/PM Killzone.",
  },
  {
    num: 5,
    badge: "amber" as const,
    title: "Dùng chỉ báo để biện minh cho việc dời SL và cắt lãi non",
    body: "Thấy giá chạm đường R1 hoặc EMA 89 trên khung M1 rồi vội đóng tay lệnh đang hướng tới +3R ở H1 là cách nhanh nhất biến hệ thống có kỳ vọng dương (+0,51R) thành lỗ ròng. Khi đã chấm >= 7/9 điểm và bấm lệnh, hãy khóa kịch bản Set & Forget đến khi chạm SL hoặc TP.",
  },
];

const DAILY_ROUTINE_STEPS = [
  {
    step: "Bước 1 · 13:30 VN (Trước London 30 phút)",
    preset: "clean → trend_mtf",
    action: "Kiểm tra bảng MTF Dashboard trên các cặp chính (XAUUSD, EURUSD, GBPUSD). Chọn tối đa 2 mã có đồng thuận >= 75% hoặc cấu trúc H4/H1 sạch nhất trong ngày.",
  },
  {
    step: "Bước 2 · 13:45 VN (Chọn Combo theo bối cảnh)",
    preset: "trend_pullback / range_reversion",
    action: "Nếu đồng thuận >= 75% dùng trend_pullback; nếu MTF báo hasConflict chuyển sang range_reversion hoặc sweep_reversal để đánh dấu PDH/PDL, Asia H/L và kiểm tra tin đỏ.",
  },
  {
    step: "Bước 3 · 14:00 – 17:00 VN (London) & 20:30 – 23:00 VN (NY AM)",
    preset: "trend_pullback / sweep_reversal",
    action: "Chờ giá quét bể thanh khoản (Sweep) hoặc hồi về 50% Mean Threshold của +OB/-OB hợp lưu VWAP/Pivot trên khung M15/M5.",
  },
  {
    step: "Bước 4 · Trước khi bấm nút đặt lệnh",
    preset: "smc_pro (30 giây kiểm tra)",
    action: "Chấm điểm A+ Scorecard >= 7/9, xác nhận R:R >= 2,0:1, kiểm tra SL Exposure không vướng EQH/EQL và tính lot theo 0,25%–0,50% vốn.",
  },
  {
    step: "Bước 5 · Sau khi lệnh khớp & cuối ngày",
    preset: "clean (Set & Forget)",
    action: "Tuyệt đối giữ nguyên SL/TP gốc (Set & Forget). Cuối ngày đối chiếu nhật ký thực tế với kết quả Shadow và dừng ngay nếu chạm trần 3 lệnh/ngày hoặc -2R.",
  },
];

function ConfluenceScorecardLab() {
  const [checked, setChecked] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(SCORECARD_ITEMS.map((item) => [item.id, item.defaultChecked])),
  );

  const score = useMemo(
    () => SCORECARD_ITEMS.reduce((acc, item) => acc + (checked[item.id] ? 1 : 0), 0),
    [checked],
  );

  const gradeInfo = useMemo(() => {
    if (score >= 8) {
      return {
        grade: "A+ · THIẾT LẬP VÀNG",
        badgeVariant: "success" as const,
        progressColor: "success" as const,
        riskText: "0,50% vốn (Full size chuẩn quỹ)",
        presetText: "Dùng trend_pullback (hoặc sweep_reversal) đặt Limit 50% MT hoặc Retest, giữ nguyên TP 2,5R–3,5R.",
        summary: "Đủ chuẩn thực thi tự động (MIN_EXECUTABLE_SCORE = 8/9): cả 4 lớp Xu hướng, Vị trí, Thanh khoản và Thời điểm đều đồng pha.",
      };
    }
    if (score === 7) {
      return {
        grade: "A · ĐỦ CHUẨN VÀO LỆNH",
        badgeVariant: "info" as const,
        progressColor: "info" as const,
        riskText: "0,25% – 0,35% vốn (Giảm nhẹ kích thước)",
        presetText: "Yêu cầu nến M5 xác nhận (confirmation) trước khi vào, chốt 50% tại TP1.",
        summary: "Đạt ngưỡng tối thiểu 7/9 để vào lệnh có kỷ luật. Nếu thiếu tiêu chí an toàn SL hoặc Risk, hãy chỉnh lại SL/Lot trước khi gửi lệnh.",
      };
    }
    if (score >= 5) {
      return {
        grade: "B · CHỜ THÊM HỢP LƯU",
        badgeVariant: "warning" as const,
        progressColor: "warning" as const,
        riskText: "0% (Chỉ quan sát — đặt Alert)",
        presetText: "Chuyển sang trend_mtf hoặc sweep_reversal để chờ giá hồi về POI hoặc quét thanh khoản.",
        summary: "Thiết lập chưa đủ 4 lớp trực giao. Vào lệnh ở mức 5–6 điểm là nguyên nhân chính kéo Win Rate xuống dưới 35%.",
      };
    }
    return {
      grade: "C · BỎ QUA TUYỆT ĐỐI",
      badgeVariant: "destructive" as const,
      progressColor: "destructive" as const,
      riskText: "0% (Đóng chart)",
      presetText: "Giữ clean hoặc nghỉ ngoài Killzone.",
      summary: "Thiếu cả xu hướng lẫn điểm tựa thanh khoản. Đứng ngoài bảo toàn vốn cũng là một quyết định kiếm tiền.",
    };
  }, [score]);

  const toggleItem = (id: string) => {
    setChecked((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const applyPresetState = (mode: "aplus" | "weak" | "reset") => {
    if (mode === "aplus") {
      setChecked(Object.fromEntries(SCORECARD_ITEMS.map((item) => [item.id, true])));
      return;
    }
    if (mode === "weak") {
      setChecked(
        Object.fromEntries(
          SCORECARD_ITEMS.map((item, idx) => [item.id, idx === 0 || idx === 3 || idx === 5 || idx === 7]),
        ),
      );
      return;
    }
    setChecked(Object.fromEntries(SCORECARD_ITEMS.map((item) => [item.id, item.defaultChecked])));
  };

  return (
    <ArticleCard variant="emerald" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-subtle pb-3">
        <div>
          <div className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
            Interactive Pre-Trade Gate · Thang chấm 9 điểm A+
          </div>
          <h4 className="font-serif text-base sm:text-lg font-semibold text-foreground mt-0.5">
            Bộ chấm điểm Hợp lưu trước khi mở lệnh
          </h4>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <Button size="xs" variant="outline" onClick={() => applyPresetState("aplus")}>
            Kịch bản 9/9 A+
          </Button>
          <Button size="xs" variant="outline" onClick={() => applyPresetState("weak")}>
            Kịch bản thiếu lớp (4/9)
          </Button>
          <Button size="xs" variant="ghost" onClick={() => applyPresetState("reset")}>
            Mặc định (8/9)
          </Button>
        </div>
      </div>

      <div className="rounded-xl border border-border-subtle bg-muted/30 p-3.5 sm:p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="font-mono text-2xl font-bold tabular-nums text-foreground">
              {score} / 9
            </span>
            <Badge variant={gradeInfo.badgeVariant} size="sm" className="font-mono">
              {gradeInfo.grade}
            </Badge>
          </div>
          <div className="text-xs font-mono text-muted-foreground">
            Khối lượng khuyến nghị: <strong className="text-foreground">{gradeInfo.riskText}</strong>
          </div>
        </div>

        <Progress
          value={(score / 9) * 100}
          color={gradeInfo.progressColor}
          size="md"
          label="Mức độ hội tụ 4 lớp chỉ báo"
          valueLabel={`${Math.round((score / 9) * 100)}%`}
        />

        <p className="text-xs sm:text-sm text-foreground leading-relaxed">{gradeInfo.summary}</p>
        <p className="text-xs font-mono text-muted-foreground">
          Hành động khuyến nghị: <span className="text-foreground">{gradeInfo.presetText}</span>
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
        {SCORECARD_ITEMS.map((item) => {
          const isOn = Boolean(checked[item.id]);
          return (
            <button
              key={item.id}
              type="button"
              aria-pressed={isOn}
              onClick={() => toggleItem(item.id)}
              className={cn(
                "text-left rounded-xl border p-3 transition-colors space-y-1.5 cursor-pointer",
                isOn
                  ? "border-primary/45 bg-primary/8"
                  : "border-border-subtle bg-card hover:bg-muted/40",
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground">
                  {item.layer}
                </span>
                <span
                  className={cn(
                    "inline-flex items-center gap-1 text-[11px] font-mono font-semibold",
                    isOn ? "text-emerald-600 dark:text-emerald-400" : "text-muted-foreground",
                  )}
                >
                  <CheckCircle2Icon className="size-3.5" />
                  <span>{isOn ? "Đạt" : "Chưa"}</span>
                </span>
              </div>
              <div className="text-xs font-semibold text-foreground leading-snug">{item.title}</div>
              <div className="text-[11px] text-muted-foreground leading-relaxed">{item.detail}</div>
            </button>
          );
        })}
      </div>
    </ArticleCard>
  );
}

export function IndicatorConfluenceGuideArticle() {
  return (
    <BlogArticleShell
      sections={SECTIONS}
      themeColor="emerald"
      topicLabel="Chỉ báo & Chiến lược Hợp lưu"
      readTime="20 phút đọc"
    >
      <ArticleEpigraph
        kicker="Charterm Indicator Playbook · Pure Price Action & Confluence Engineering"
        icon={CompassIcon}
        themeColor="emerald"
        quote="Chỉ báo không có khả năng tiên tri giá tương lai. Giá trị duy nhất của một chỉ báo tốt là nén bốn câu hỏi phức tạp — thị trường đang nghiêng về đâu, giá đang đắt hay rẻ, thanh khoản nằm ở đâu và bây giờ có phải giờ tiền lớn làm việc hay không — thành một quyết định kỷ luật trong chưa đầy ba mươi giây."
        author="Charterm Strategy Desk · Tài liệu thực hành hệ thống 9 chỉ báo"
        date="Cập nhật Tháng 12, 2026"
      />

      {/* ============================================================ */}
      {/* SECTION 1: NGUYÊN LÝ HỢP LƯU TRỰC GIAO                        */}
      {/* ============================================================ */}
      <ArticleSection
        id="nguyen-ly-hop-luu-truc-giao"
        title="Nguyên lý Hợp lưu Trực giao: Tại sao 90% trader dùng chỉ báo vẫn thua?"
        subtitle="Sai lầm lớn nhất không nằm ở công thức toán học của chỉ báo, mà ở việc ghép 3–4 chỉ báo cùng đo một biến quá khứ rồi tưởng nhầm mình đang có xác suất thắng cao."
        icon={LayersIcon}
      >
        <ArticleParagraph lead>
          Hầu hết người mới bước vào thị trường Forex, Vàng hay Crypto đều trải qua cùng một vòng lặp: ban đầu dùng biểu đồ trơn và bị thị trường quét Stop Loss liên tục; sau đó cài thêm RSI, MACD, rồi Bollinger Bands và Stochastic; cuối cùng kết thúc bằng một màn hình chằng chịt đường màu đến mức không còn nhìn thấy thân nến, nhưng tài khoản vẫn thua lỗ đều đặn. Lý do không phải vì chỉ báo vô dụng, mà vì họ đã vi phạm nguyên tắc quan trọng nhất trong thiết kế hệ thống giao dịch: <strong>Hợp lưu Trực giao (Orthogonal Confluence)</strong>.
        </ArticleParagraph>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {KPI_CARDS.map((kpi) => (
            <ArticleCard key={kpi.value} variant="emerald" className="p-3.5 space-y-1.5">
              <div className="font-mono text-lg sm:text-xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                {kpi.value}
              </div>
              <p className="text-xs leading-relaxed text-muted-foreground">{kpi.label}</p>
            </ArticleCard>
          ))}
        </div>

        <ArticleParagraph>
          Trong thống kê, hiện tượng ghép nhiều công cụ đo cùng một bản chất được gọi là <strong>bẫy đa cộng tuyến (Multicollinearity Trap)</strong>. Các chỉ báo dao động cổ điển như RSI, Stochastic và MACD đều là hàm biến đổi của chuỗi giá đóng cửa quá khứ. Khi một cây nến tăng mạnh xuất hiện, cả ba chỉ báo đều đồng loạt báo quá mua hoặc phân kỳ cùng một lúc. Bạn tưởng mình có ba bằng chứng độc lập, nhưng thực chất chỉ là <strong>một tín hiệu trễ được in lặp lại ba lần</strong>.
        </ArticleParagraph>

        <ArticleParagraph>
          Đó là lý do kiến trúc của Charterm áp dụng triết lý <strong>Pure Price Action (Gate 6)</strong>: loại bỏ hoàn toàn các chỉ báo dao động trễ khỏi hệ thống chấm điểm tín hiệu, và tổ chức 9 công cụ hiển thị trên biểu đồ theo <strong>4 lớp trực giao (4 Orthogonal Lenses)</strong>. Mỗi lớp trả lời một câu hỏi hoàn toàn độc lập với ba lớp còn lại:
        </ArticleParagraph>

        <ArticleImage
          src="/images/blog/huong-dan-su-dung-va-ket-hop-chi-bao-charterm/bon-lop-hop-luu-truc-giao.jpg"
          alt="Minh họa kiến trúc 4 thấu kính hợp lưu trực giao: Xu hướng, Vị trí, Dòng tiền và Thời điểm hội tụ vào một điểm vào lệnh"
          caption="Bốn thấu kính trực giao: Xu hướng (Bias) × Vị trí (Location) × Dòng tiền (Execution) × Thời điểm (Timing) hội tụ thành một vùng Entry duy nhất."
        />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          <ArticlePillarCard pillarNumber={1} title="Lớp 1 · Xu hướng (Bias): Đánh chiều nào?" badgeColor="emerald">
            Trả lời câu hỏi về hướng dòng chảy chính trên các khung thời gian lớn bằng <strong>MTF Dashboard</strong> và <strong>EMA 89</strong>. Lớp này không dùng để bấm lệnh ngay, mà để loại bỏ 70% kèo bắt đáy/bắt đỉnh ngược sóng lớn.
          </ArticlePillarCard>
          <ArticlePillarCard pillarNumber={2} title="Lớp 2 · Vị trí (Location): Đánh ở giá nào?" badgeColor="blue">
            Trả lời câu hỏi giá đang đắt hay rẻ bằng <strong>HTF Key Levels</strong> (PDH/PDL, PWH/PWL), <strong>Anchored VWAP ±1.5σ</strong> và <strong>Fibonacci Pivot MTF</strong>. Lệnh chỉ có lợi thế toán học khi xuất phát tại ranh giới giá trị, không phải giữa đường.
          </ArticlePillarCard>
          <ArticlePillarCard pillarNumber={3} title="Lớp 3 · Dòng tiền (Execution): Bẫy ở đâu?" badgeColor="amber">
            Đọc dấu chân dòng tiền lớn qua <strong>SMC Order Blocks / Breaker Blocks (50% MT)</strong> và <strong>Liquidity Sweeps</strong>. Đây là lớp quyết định vị trí chính xác để đặt Entry và giấu Stop Loss khỏi các cú quét thanh khoản.
          </ArticlePillarCard>
          <ArticlePillarCard pillarNumber={4} title="Lớp 4 · Thời điểm (Timing): Bấm nút lúc nào?" badgeColor="indigo">
            Khoanh vùng giờ vàng thanh khoản qua <strong>ICT Killzones</strong> (London, NY AM, NY PM) và cảnh báo khoảng nghỉ <strong>Market Breaks (&gt;= 12 giờ)</strong> để không lãng phí đạn vào giờ thị trường đi ngang chết.
          </ArticlePillarCard>
        </div>

        <IndicatorLayerMatrixChart />

        <ArticleCallout variant="info" title="Nguyên tắc vàng của Hợp lưu Trực giao" icon={CheckCircle2Icon}>
          Hiệu quả của bộ chỉ báo đi theo đường cong chữ U ngược: <strong>1 chỉ báo đơn</strong> thiếu bối cảnh, <strong>3 chỉ báo trùng lớp</strong> tạo ảo giác tự tin, còn <strong>bật cả 9 chỉ báo</strong> gây tê liệt quyết định. Điểm ngọt lợi nhuận nằm ở việc chọn <strong>1 đại diện ở mỗi lớp (tổng 3–4 lớp trực giao)</strong>.
        </ArticleCallout>
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 2: BẢN ĐỒ 9 CHỈ BÁO CHARTERM                         */}
      {/* ============================================================ */}
      <ArticleSection
        id="ban-do-9-chi-bao-charterm"
        title="Bản đồ giải phẫu 9 chỉ báo trong Charterm theo 4 lớp chức năng"
        subtitle="Hiểu đúng cơ chế tính toán phía sau từng công cụ trên Terminal — từ ngưỡng reset 05:00 giờ Việt Nam đến độ dài swing thích ứng và bộ bảo vệ SL Exposure."
        icon={CompassIcon}
      >
        <ArticleParagraph>
          Khác với các thư viện chỉ báo mặc định chỉ vẽ công thức cứng lên đồ thị, bộ công cụ của Charterm được thiết kế đồng bộ quanh cấu trúc phiên giao dịch thực tế và múi giờ Việt Nam (UTC+7). Bảng dưới đây tổng hợp chính xác cơ chế hoạt động, cách đọc để kiếm tiền và lỗi thường gặp của từng chỉ báo trong số 9 chỉ báo sẵn có:
        </ArticleParagraph>

        <ArticleCard className="p-0 overflow-hidden">
          <div className="p-4 border-b border-border-subtle flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 className="font-serif text-base font-semibold text-foreground">
                Bảng giải phẫu 9 chỉ báo Charterm (4 Lớp Trực Giao)
              </h4>
              <p className="text-xs text-muted-foreground">
                Toàn bộ thông số neo ngày/phiên tuân theo ranh giới 05:00 VN (UTC+7) và đồng hồ New York (EDT/EST).
              </p>
            </div>
            <Badge variant="success" size="sm" className="font-mono">
              9 INDICATORS · 4 LAYERS
            </Badge>
          </div>

          <Table>
            <Table.Header>
              <Table.Row>
                <Table.Head>Chỉ báo</Table.Head>
                <Table.Head>Lớp</Table.Head>
                <Table.Head>Cơ chế cốt lõi</Table.Head>
                <Table.Head>Cách dùng kiếm tiền</Table.Head>
                <Table.Head>Sai lầm cần tránh</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {NINE_INDICATORS_ROWS.map((row) => (
                <Table.Row key={row.key}>
                  <Table.Cell className="font-semibold text-xs text-foreground min-w-[160px]">
                    <div>{row.name}</div>
                    <code className="text-[11px] font-mono text-muted-foreground">{row.key}</code>
                  </Table.Cell>
                  <Table.Cell className="text-xs whitespace-nowrap font-mono text-primary">
                    {row.layer}
                  </Table.Cell>
                  <Table.Cell className="text-xs text-muted-foreground min-w-[220px]">
                    {row.mechanism}
                  </Table.Cell>
                  <Table.Cell className="text-xs text-foreground min-w-[220px]">
                    {row.useCase}
                  </Table.Cell>
                  <Table.Cell className="text-xs text-red-600 dark:text-red-400 min-w-[200px]">
                    {row.mistake}
                  </Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        </ArticleCard>

        <ArticleSubheading
          badge="2.1"
          title="Hai chi tiết kỹ thuật làm nên lợi thế của Charterm"
          subtitle="Tại sao cùng tên gọi Order Block hay VWAP nhưng cách neo dữ liệu lại quyết định điểm vào chính xác hay bị quét râu?"
        />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <ArticleCard variant="blue">
            <h4 className="font-serif text-base font-semibold text-foreground">
              1. Độ dài Swing thích ứng &amp; Bộ lọc Mean Threshold 50%
            </h4>
            <ArticleParagraph>
              Khi tính <strong>Order Blocks (+OB/-OB)</strong> và <strong>Breaker Blocks (+BB/-BB)</strong>, Charterm không dùng một thông số lookback cố định cho mọi khung thời gian. Khung ngắn (M1–M15) dùng <code>swingLen = 3</code> để bắt kịp nhịp đảo chiều phiên; M30–H1 dùng <code>swingLen = 4</code>; từ H4 trở lên dùng <code>swingLen = 5</code> để lọc nhiễu râu nến. Đường <strong>50% Mean Threshold (MT)</strong> ở chính giữa khối OB đóng vai trò mốc cân bằng để nâng tỷ lệ R:R thay vì đặt lệnh mù quáng ở mép ngoài.
            </ArticleParagraph>
          </ArticleCard>

          <ArticleCard variant="amber">
            <h4 className="font-serif text-base font-semibold text-foreground">
              2. Bể thanh khoản 4 trạng thái &amp; Cảnh báo SL Exposure
            </h4>
            <ArticleParagraph>
              Thay vì chỉ vẽ vài đường ngang tĩnh, <strong>Liquidity Sweeps</strong> phân biệt rõ 2 cơ chế quét: <code>wick_1bar</code> (chọc râu rút chân ngay trong 1 nến) và <code>reclaim_2bar</code> (phá giả rồi nến kế tiếp đóng ngược lại vào vùng cũ). Đồng thời, cơ chế <strong>SL Exposure</strong> tự động đối chiếu Stop Loss của vị thế đang mở với các bể <code>EQH/EQL/PDH/PDL</code> để cảnh báo nếu SL của bạn đang đặt làm mồi cho cú quét tiếp theo.
            </ArticleParagraph>
          </ArticleCard>
        </div>
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 3: 6 PRESET BIỂU ĐỒ                                  */}
      {/* ============================================================ */}
      <ArticleSection
        id="sau-preset-va-cach-chon-che-do"
        title="6 Preset biểu đồ & nghệ thuật đổi kính lọc theo từng bước phân tích"
        subtitle="Trader chuyên nghiệp không nhìn một màn hình duy nhất suốt cả ngày — họ chuyển Preset theo trình tự từ trên xuống dưới (Top-Down) để giữ biểu đồ luôn sạch sẽ."
        icon={SlidersIcon}
      >
        <ArticleParagraph>
          Charterm tinh gọn bộ công cụ thành <strong>6 Preset cấu hình nhanh</strong> bám sát nguyên lý Hợp lưu Trực giao — loại bỏ các preset đơn lẻ (<code>vwap</code>, <code>pivots</code>, <code>key_levels</code>, <code>smc_blocks</code>) và chế độ quá tải <code>full</code> để tránh bẫy đa cộng tuyến lẫn tê liệt thị giác. Thay vì tự tay bật tắt từng chỉ báo mỗi lần đổi khung, hãy xem mỗi Preset là một chiếc kính lọc chuyên dụng cho một giai đoạn ra quyết định:
        </ArticleParagraph>

        <ArticleCard className="p-0 overflow-hidden">
          <Table>
            <Table.Header>
              <Table.Row>
                <Table.Head>Preset</Table.Head>
                <Table.Head>Chỉ báo kích hoạt</Table.Head>
                <Table.Head>Giai đoạn sử dụng</Table.Head>
                <Table.Head>Mục đích thực chiến</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {SIX_PRESETS_ROWS.map((row) => (
                <Table.Row key={row.id}>
                  <Table.Cell className="font-semibold text-xs text-foreground whitespace-nowrap">
                    <div>{row.name}</div>
                    <code className="text-[11px] font-mono text-muted-foreground">{row.id}</code>
                  </Table.Cell>
                  <Table.Cell className="text-xs font-mono text-primary min-w-[180px]">
                    {row.active}
                  </Table.Cell>
                  <Table.Cell className="text-xs font-medium text-foreground min-w-[170px]">
                    {row.stage}
                  </Table.Cell>
                  <Table.Cell className="text-xs text-muted-foreground min-w-[240px]">
                    {row.when}
                  </Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        </ArticleCard>

        <ArticleQuote
          quote="Bắt đầu ngày mới trên H4/H1 bằng trend_mtf để chốt hướng đánh. Hạ xuống M15/M5 với đúng 1 Combo hợp bối cảnh (trend_pullback khi thuận sóng, sweep_reversal khi săn quét thanh khoản hoặc range_reversion khi đi ngang). Trước khi bấm lệnh, bật nhanh smc_pro 30 giây chấm đủ 7/9 điểm A+ rồi chuyển về clean giữ kỷ luật Set & Forget."
          context="Quy tắc chuyển kính lọc 4 nhịp (Bias → Combo → Gate A+ → Set & Forget)"
        />
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 4: MINH HỌA TƯƠNG TÁC TRÊN BIỂU ĐỒ                   */}
      {/* ============================================================ */}
      <ArticleSection
        id="minh-hoa-thuc-chien-tren-bieu-do"
        title="Minh họa tương tác: Đọc một kèo XAU/USD M15 từ nến trơn đến Entry 3.0R"
        subtitle="Hãy thử tự tay tắt tất cả lớp phủ trên biểu đồ bên dưới rồi bật lại từng lớp một — bạn sẽ hiểu ngay vì sao hợp lưu làm SL ngắn lại và TP xa hơn."
        icon={CandlestickIcon}
      >
        <ArticleParagraph>
          Xét một kịch bản thực chiến điển hình trên <strong>Vàng (XAU/USD) khung M15</strong> trong phiên London đến đầu phiên Mỹ. Trước giờ mở cửa London, bảng <strong>MTF Dashboard</strong> ghi nhận đồng thuận tăng <strong>75%</strong> (D1/H4/M15 tăng) và giá nằm trên <strong>EMA 89</strong>. Thay vì mua đuổi ngay lúc mở cửa, chúng ta đặt từng lớp chỉ báo lên biểu đồ để bóc tách điểm vào tối ưu:
        </ArticleParagraph>

        <IndicatorConfluenceSetupChart />

        <ArticleSubheading
          badge="4.1"
          title="Giải phẫu từng lớp trên kèo XAU/USD 2638.50 → 2662.50"
          subtitle="Quan sát cách mỗi lớp chỉ báo cắt bỏ nhiễu và thu hẹp vùng rủi ro từ $14 xuống chỉ còn $8 giá vàng."
        />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          <ArticleCard variant="default">
            <h4 className="font-serif text-sm sm:text-base font-semibold text-foreground">
              Bước 1 · Chỉ bật Nến Trơn (Tắt hết 3 nút)
            </h4>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              Nếu chỉ nhìn nến trơn từ 06:00 đến 09:00, bạn chỉ thấy giá đi ngang quanh <code>2638–2644</code> rồi bất ngờ sập mạnh xuyên <code>2635</code> lúc 08:30–09:00. Phần lớn trader thiếu bản đồ sẽ bán đuổi theo cây nến đỏ lúc 08:30 hoặc hoảng loạn khi thấy cú giật ngược lúc 09:00.
            </p>
          </ArticleCard>

          <ArticleCard variant="blue">
            <h4 className="font-serif text-sm sm:text-base font-semibold text-foreground">
              Bước 2 · Bật lớp HTF / VWAP &amp; Pivot
            </h4>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              Đường <code>PDL (2634.50)</code> lập tức giải thích lý do giá lao xuống vùng <code>2634</code>: đó là bể dừng lỗ của người mua ngày hôm trước. Phía trên, cụm <code>VWAP &amp; Pivot P (2638.20)</code> định vị trục cân bằng ngày, còn <code>R1 (2650.50)</code> và <code>PDH (2662.50)</code> vạch sẵn 2 mốc chốt lời tự nhiên.
            </p>
          </ArticleCard>

          <ArticleCard variant="amber">
            <h4 className="font-serif text-sm sm:text-base font-semibold text-foreground">
              Bước 3 · Bật +OB 50% MT (2636.20–2639.80)
            </h4>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              Sau khi nến 09:15–09:30 phóng mạnh tạo Displacement và phá cấu trúc lên <code>2649.80</code>, hệ thống khóa được khối <strong>Bullish +OB</strong> có đường <strong>50% MT tại 2638.00</strong> — trùng khít với đường VWAP và Pivot P (<code>2638.20</code>). Ba thước đo độc lập hội tụ về cùng một vùng giá rộng chưa tới $2.
            </p>
          </ArticleCard>

          <ArticleCard variant="emerald">
            <h4 className="font-serif text-sm sm:text-base font-semibold text-foreground">
              Bước 4 · Bật Sweep &amp; Thực thi SL/TP
            </h4>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              Cây nến lúc 09:00 đã quét sạch thanh khoản dưới PDL (<code>sweepExtreme = 2631.80</code>). Khi giá hồi về vùng hợp lưu lúc 10:15, lệnh BUY tại <code>2638.50</code> đặt <strong>SL an toàn ở 2630.50</strong> (dưới mũi râu sweep $1,30, rủi ro $8/oz). Đạt TP1 ở <code>2650.50</code> (+1,5R → dời BE) và chạm TP2 ở <code>2662.50</code> (+3,0R) vào đầu phiên NY AM.
            </p>
          </ArticleCard>
        </div>

        <MermaidDiagram
          title="Sơ đồ phễu ra quyết định 6 bước từ MTF Dashboard đến Set & Forget"
          description="Luồng lọc tuần tự giúp loại bỏ các kèo yếu trước khi bạn phải tính đến khối lượng vào lệnh."
          chart={CONFLUENCE_FLOWCHART}
        />
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 5: 3 BỘ COMBO KIẾM TIỀN THỰC CHIẾN                   */}
      {/* ============================================================ */}
      <ArticleSection
        id="ba-combo-kiem-tien-thuc-chien"
        title="3 Bộ Combo kết hợp chỉ báo kiếm tiền bền vững (Kèm điều kiện bỏ qua)"
        subtitle="Bạn không cần 20 chiến lược cho 20 trạng thái thị trường. Chỉ cần nắm thuần thục đúng 3 bộ kết hợp dưới đây để phủ trọn cả thị trường có xu hướng, đảo chiều quét thanh khoản và đi ngang."
        icon={TargetIcon}
      >
        <ArticleParagraph>
          Mỗi bộ combo dưới đây đều tuân thủ cấu trúc 4 lớp trực giao, gắn liền với 3 mô hình khớp lệnh cốt lõi của Charterm (<code>limit_ce</code>, <code>retest</code>, <code>confirmation</code>) và kèm theo điều kiện <strong>cấm vào lệnh</strong> để bạn tránh mất tiền ở những ngày cấu trúc nhiễu:
        </ArticleParagraph>

        <div className="space-y-4">
          {THREE_COMBOS.map((combo) => (
            <ArticlePillarCard
              key={combo.num}
              pillarNumber={combo.num}
              title={combo.name}
              badgeColor={combo.badge}
            >
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-border-subtle text-xs font-mono">
                  <span className="text-primary font-semibold">{combo.indicators}</span>
                  <Badge variant="outline" size="sm" className="font-mono">
                    {combo.winRate}
                  </Badge>
                </div>

                <ul className="list-disc ps-5 space-y-1.5 text-xs sm:text-sm text-foreground leading-relaxed">
                  {combo.setupRules.map((rule, idx) => (
                    <li key={idx}>{rule}</li>
                  ))}
                </ul>

                <div className="rounded-lg border border-red-500/25 bg-red-500/5 px-3 py-2 text-xs text-muted-foreground">
                  <strong className="text-red-600 dark:text-red-400">Điều kiện bỏ qua:</strong>{" "}
                  {combo.skipWhen}
                </div>
              </div>
            </ArticlePillarCard>
          ))}
        </div>
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 6: TOÁN HỌC KIẾM TIỀN & QUẢN TRỊ VỐN                 */}
      {/* ============================================================ */}
      <ArticleSection
        id="toan-hoc-kiem-tien-va-quan-tri-von"
        title="Toán học kiếm tiền: Expectancy, Position Sizing và kỷ luật Set & Forget"
        subtitle="Chỉ báo chỉ tạo ra xác suất; tỷ lệ R:R và quy tắc quản trị vốn mới là thứ chuyển hóa xác suất đó thành tiền rút về tài khoản."
        icon={CalculatorIcon}
      >
        <ArticleParagraph>
          Rất nhiều trader học thuộc lòng mọi mô hình Order Block hay VWAP nhưng tài khoản vẫn giậm chân tại chỗ. Nguyên nhân nằm ở hai phương trình toán học cơ bản nhất của giao dịch định lượng: <strong>Kỳ vọng toán học (Expectancy)</strong> và <strong>Định cỡ vị thế (Position Sizing)</strong>.
        </ArticleParagraph>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <LatexMath
            title="1. Kỳ vọng toán học trên mỗi 1R rủi ro (Expectancy)"
            math={String.raw`E = W \cdot R_{\text{avg}} - (1 - W) \cdot 1`}
            description="W là tỷ lệ thắng (Win Rate), R_avg là tỷ lệ Lợi nhuận / Rủi ro trung bình của lệnh thắng. Hệ thống chỉ kiếm được tiền dài hạn khi E > 0."
          />

          <LatexMath
            title="2. Công thức tính Lot chuẩn cố định % rủi ro"
            math={String.raw`\text{Lot} = \frac{\text{Equity} \times r\%}{\text{SL}_{\text{pts}} \times \text{PointValue}}`}
            description="Dù SL của kèo M15 rộng $8 hay $15 trên Vàng, số tiền mất khi chạm SL luôn cố định ở mức r% = 0,25% – 0,50% vốn."
          />
        </div>

        <ArticleParagraph>
          Thay số trực tiếp vào công thức kỳ vọng sẽ thấy một sự thật tàn khốc nhưng giải phóng tư duy: với <strong>R:R = 1:2,5</strong>, bạn chỉ cần thắng <strong>35%</strong> số lệnh là đã đạt kỳ vọng dương <code>E = 0,35 × 2,5 - 0,65 = +0,225R/lệnh</code>. Nhưng nếu bạn vào đúng kèo 4 lớp hợp lưu (Win Rate 43%) rồi lại run tay cắt lãi non ở <strong>R:R = 1:1,1</strong>, kỳ vọng lập tức sập xuống âm <code>E = 0,43 × 1,1 - 0,57 = -0,097R/lệnh</code>.
        </ArticleParagraph>

        <IndicatorExpectancyCurveChart />

        <ArticleCard className="p-0 overflow-hidden">
          <Table>
            <Table.Header>
              <Table.Row>
                <Table.Head>Kịch bản thực thi</Table.Head>
                <Table.Head>Win Rate</Table.Head>
                <Table.Head>R:R thực tế</Table.Head>
                <Table.Head>Kỳ vọng / lệnh</Table.Head>
                <Table.Head>Sau 60 lệnh (0,5%/R)</Table.Head>
                <Table.Head>Kết luận</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {EXPECTANCY_SCENARIOS.map((row) => (
                <Table.Row key={row.combo}>
                  <Table.Cell className="font-semibold text-xs text-foreground">{row.combo}</Table.Cell>
                  <Table.Cell className="font-mono text-xs">{row.wr}</Table.Cell>
                  <Table.Cell className="font-mono text-xs">{row.rr}</Table.Cell>
                  <Table.Cell
                    className={cn(
                      "font-mono text-xs font-semibold whitespace-nowrap",
                      row.exp.startsWith("+") ? "text-emerald-600 dark:text-emerald-400" : "text-red-600 dark:text-red-400",
                    )}
                  >
                    {row.exp}
                  </Table.Cell>
                  <Table.Cell
                    className={cn(
                      "font-mono text-xs font-semibold whitespace-nowrap",
                      row.after60.startsWith("+") ? "text-emerald-600 dark:text-emerald-400" : "text-red-600 dark:text-red-400",
                    )}
                  >
                    {row.after60}
                  </Table.Cell>
                  <Table.Cell className="text-xs text-muted-foreground">{row.verdict}</Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        </ArticleCard>

        <ArticleCallout variant="warning" title="Bài học từ kiểm toán 111 lệnh MT5 thực tế" icon={ScaleIcon}>
          Dữ liệu kiểm toán nhật ký MT5 thực chiến trên Charterm cho thấy cùng một hệ thống điểm vào lệnh hoàn toàn có thể vượt mốc quỹ +8% ngay tại lệnh thứ 74 nếu giữ nguyên SL/TP (Shadow Equity), nhưng lại bị ghìm chân ở nửa đường chỉ vì <strong>10 lần đóng tay sớm (-$1.036,04)</strong> và <strong>9 ngày overtrading trên 5 lệnh/ngày (-$685,79)</strong>. Chỉ báo giỏi đến đâu cũng vô nghĩa nếu bạn không khóa trần 1–3 lệnh/ngày và giữ kỷ luật Set &amp; Forget.
        </ArticleCallout>
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 7: PHÒNG THỰC HÀNH CHẤM ĐIỂM A+                      */}
      {/* ============================================================ */}
      <ArticleSection
        id="bo-cham-diem-hop-luu-tuong-tac"
        title="Phòng thực hành: Bộ chấm điểm Hợp lưu A+ (Thang 9 điểm)"
        subtitle="Trước khi bấm nút mở lệnh trên Terminal, hãy tích thử các điều kiện mà biểu đồ hiện tại đang có để biết thiết lập đó xứng đáng đi 0,5% vốn hay nên đứng ngoài."
        icon={SparklesIcon}
      >
        <ArticleParagraph>
          Hệ thống Playbook tự động của Charterm sử dụng chuẩn <strong>A+ Scorecard 9 điểm</strong>: từ <strong>7/9</strong> là đạt hạng A để cân nhắc giao dịch thủ công có xác nhận, còn từ <strong>8/9</strong> trở lên (<code>MIN_EXECUTABLE_SCORE = 8</code>) mới đạt chuẩn thực thi tự động hạng A+. Hãy thử bấm chọn từng tiêu chí bên dưới để quan sát cách phân hạng và định cỡ rủi ro thay đổi theo mức độ hợp lưu:
        </ArticleParagraph>

        <ConfluenceScorecardLab />
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 8: 5 CÁI BẪY CHẾT NGƯỜI & QUY TRÌNH NGÀY             */}
      {/* ============================================================ */}
      <ArticleSection
        id="nam-cai-bay-chet-nguoi-va-quy-trinh-ngay"
        title="5 cái bẫy chết người khi ghép chỉ báo & quy trình 15 phút trước phiên"
        subtitle="Biết cách bật chỉ báo chỉ chiếm 30% thành công; 70% còn lại là biết lúc nào phải tắt bớt chỉ báo, giữ tay khỏi nút chuột và đóng máy đúng giờ."
        icon={ShieldAlertIcon}
      >
        <ArticleSubheading
          badge="8.1"
          title="5 cái bẫy khiến trader có đủ công cụ vẫn cháy tài khoản"
          subtitle="Đối chiếu xem bạn có đang vô tình mắc phải một trong năm thói quen dưới đây không."
        />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {FIVE_TRAPS.map((trap) => (
            <ArticlePillarCard
              key={trap.num}
              pillarNumber={trap.num}
              title={trap.title}
              badgeColor={trap.badge}
            >
              {trap.body}
            </ArticlePillarCard>
          ))}
        </div>

        <ArticleSubheading
          badge="8.2"
          title="Quy trình 5 bước mỗi ngày (15 phút chuẩn bị trước giờ London)"
          subtitle="Lặp lại đúng 5 bước này trong 30 ngày liên tục để biến việc đọc chỉ báo thành phản xạ có điều kiện."
        />

        <ArticleCard variant="default" className="space-y-3">
          {DAILY_ROUTINE_STEPS.map((item) => (
            <div
              key={item.step}
              className="flex flex-col sm:flex-row sm:items-start gap-2.5 pb-3 last:pb-0 border-b last:border-b-0 border-border-subtle"
            >
              <div className="sm:w-64 shrink-0 space-y-1">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                  <ClockIcon className="size-3.5 text-primary shrink-0" />
                  <span>{item.step}</span>
                </div>
                <Badge variant="outline" size="sm" className="font-mono text-[11px]">
                  Preset: {item.preset}
                </Badge>
              </div>
              <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">{item.action}</p>
            </div>
          ))}
        </ArticleCard>

        <ArticleCallout variant="success" title="Checklist hành động ngay sau khi đọc xong bài viết" icon={TrendingUpIcon}>
          <ol className="list-decimal ps-5 space-y-1.5">
            <li>
              Mở Terminal Charterm tại <code>/</code>, chuyển Preset mặc định sang <strong><code>trend_mtf</code></strong> trên khung H4/H1 để đọc hướng chính trước khi nhìn M15.
            </li>
            <li>
              Chọn <strong>đúng 1 Combo</strong> phù hợp với khung giờ rảnh của bạn (London 14:00–17:00 VN hoặc NY AM 20:30–23:00 VN) và ghi rõ điều kiện bỏ qua ra giấy.
            </li>
            <li>
              Kiểm tra mọi lệnh trong 20 giao dịch tới qua <strong>Bộ chấm điểm A+ (&gt;= 7/9)</strong>, cố định rủi ro <strong>0,25%–0,50%/lệnh</strong> và tuyệt đối không can thiệp tay trước khi giá chạm SL hoặc TP.
            </li>
          </ol>
        </ArticleCallout>
      </ArticleSection>
    </BlogArticleShell>
  );
}
