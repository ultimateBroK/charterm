"use client";

import { useState } from "react";
import {
  AlertTriangleIcon,
  BarChart3Icon,
  CalculatorIcon,
  CheckCircle2Icon,
  ClockIcon,
  CompassIcon,
  FileSearchIcon,
  LayersIcon,
  ScaleIcon,
  ShieldAlertIcon,
  ShieldCheckIcon,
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
import { PropFourWayCostAndTrustChart } from "../diagrams/charts/prop-four-way-cost-and-trust-chart";
import { PropFourWayDailyFloorChart } from "../diagrams/charts/prop-four-way-daily-floor-chart";
import { PropFourWayDrawdownFloorChart } from "../diagrams/charts/prop-four-way-drawdown-floor-chart";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { Table } from "@/components/panelui/table";

const SECTIONS: BlogSectionItem[] = [
  {
    id: "kiem-toan-va-diem-sua-12-2026",
    label: "Kiểm toán 10–12/2026: 5 điểm cập nhật",
    icon: FileSearchIcon,
    cat: "Kiểm toán 12/2026",
  },
  {
    id: "so-sanh-nhanh-4-quy",
    label: "Đối chiếu 4 quỹ và 6 quy tắc tốn tiền",
    icon: ScaleIcon,
    cat: "So sánh 4 quỹ",
  },
  {
    id: "co-che-drawdown-song-con",
    label: "Drawdown: 4 sàn tổng và bộ mô phỏng",
    icon: CalculatorIcon,
    cat: "Cơ chế Drawdown",
  },
  {
    id: "dong-ho-reset-gio-viet-nam",
    label: "Giờ reset tại Việt Nam và lịch DST",
    icon: ClockIcon,
    cat: "Đồng hồ giờ VN",
  },
  {
    id: "ho-so-ftmo-va-the5ers",
    label: "Hồ sơ FTMO và The5ers: cỡ 50K–100K",
    icon: ShieldCheckIcon,
    cat: "FTMO & The5ers",
  },
  {
    id: "ho-so-gft-va-e8-markets",
    label: "Hồ sơ GFT và E8 Markets: luật kỹ thuật",
    icon: LayersIcon,
    cat: "GFT & E8 Markets",
  },
  {
    id: "rui-ro-doi-tac-va-trustpilot",
    label: "Chi phí trên $1K DD và Trustpilot",
    icon: ShieldAlertIcon,
    cat: "Rủi ro & Trustpilot",
  },
  {
    id: "giai-dap-8-mau-thuan",
    label: "8 mâu thuẫn đã đối chiếu lại",
    icon: CheckCircle2Icon,
    cat: "8 Mâu thuẫn",
  },
  {
    id: "ma-tran-chon-quy-va-nguon",
    label: "Chọn quỹ theo phong cách và nguồn gốc",
    icon: CompassIcon,
    cat: "Chọn quỹ & Nguồn",
  },
];

/* ------------------------------------------------------------------ */
/* Verified Audit & Comparison Datasets (Oct 2026 -> Dec 2026)        */
/* ------------------------------------------------------------------ */

const KEY_FACTS: readonly ArticleKeyFactItem[] = [
  {
    value: "4 quỹ · 32 gói",
    label: "GFT, FTMO, The5ers, E8 (10/2026 → 05/12/2026)",
    tone: "accent",
  },
  {
    value: "05:00 / 06:00",
    label: "Reset VN mùa đông: GFT/5ers/E8 · FTMO",
  },
  {
    value: "$4.000/ngày",
    label: "Trần lãi funded mới trên challenge chính GFT",
  },
  {
    value: "max(Bal, Eq)",
    label: "Công thức ngày của The5ers & GFT (≠ $ cố định)",
  },
  {
    value: "4,8 vs. Flagged",
    label: "Trustpilot 12/2026: FTMO/5ers · GFT ~3,5 · E8 ẩn",
    tone: "warning",
  },
];

const AUDIT_DELTA_ROWS = [
  {
    topic: "Công thức Daily Loss The5ers",
    octDraft: "Ghi 'chưa công bố công thức' (Mục #1)",
    decVerified: "Dùng max(Balance, Equity) lúc 00:00 EET trừ X%, cùng họ với GFT",
    status: "Đã xác minh",
  },
  {
    topic: "GFT: cap $4.000 và gói mới",
    octDraft: "Ghi $3.000/ngày; chưa có Instant Daily & 2-Step Premium",
    decVerified: "Nâng trần funded lên $4.000/ngày (challenge chính); thêm 2-Step Premium (85% split) & Instant Daily (3% trailing khóa vốn gốc, rút sau 24h)",
    status: "Cập nhật mới",
  },
  {
    topic: "Giờ reset tại Việt Nam",
    octDraft: "Đo 29/10/2026 (Mỹ còn DST): GFT/E8 04:00 · The5ers 05:00 · FTMO 06:00",
    decVerified: "Từ 01/11/2026 Mỹ hết DST: GFT, E8 (UTC+2) và The5ers (EET UTC+2) về 05:00 VN; FTMO (CET UTC+1) giữ 06:00 VN",
    status: "Đã chuyển mùa",
  },
  {
    topic: "E8: Classic v.2, ELEV8 & VN",
    octDraft: "Chưa rõ ELEV8; tưởng Classic đã bỏ; thiếu trần KYC VN",
    decVerified: "ELEV8 ngừng; Classic (v.2) quay lại (4% static, đủ 5 dòng 1-Phase); Signature/Zero tối đa 4 payout; KYC VN trần $200K E8 One & hạn chế CME Futures",
    status: "Cập nhật 05/12",
  },
  {
    topic: "Uy tín chi trả & Trustpilot",
    octDraft: "Chưa đối chiếu hồ sơ đánh giá độc lập ngoài trang bán",
    decVerified: "FTMO 4,8/5 (59K+ review), The5ers 4,8/5 (46K+ review), GFT ~3,5/5 (tranh chấp copy/VPN), E8 tạm ẩn điểm (PropFirmMatch 4,8/5)",
    status: "Bổ sung 12/2026",
  },
];

const QUICK_COMPARE_ROWS = [
  {
    metric: "Gói đang bán",
    gft: "2-Step Standard/GOAT/Premium, 1-Step, GOAT BLITZ, Pay Later + 7 gói Instant (gồm Instant Daily)",
    ftmo: "2-Step, 1-Step, Instant (+ Futures Growth / Pro)",
    the5ers: "High Stakes (New & Classic), Growth (Pro & Hyper), Bootcamp, Summer Plan (+ Futures)",
    e8: "E8 One, E8 Pro, E8 Classic (v.2), E8 Signature, E8 Zero (5 dòng 1-Phase SimFi™)",
  },
  {
    metric: "Target lợi nhuận",
    gft: "2-Step: 10%/5% · GOAT: 8%/6% · Premium: 8%/5–6% · 1-Step: 10% · Blitz: 3% · Instant: không",
    ftmo: "2-Step: 10%/5% · 1-Step: 10% · Instant: không · Futures: $3K/$6K/$9K",
    the5ers: "HS: 10%/5% (New) hoặc 8%/5% (Classic) · Growth: 10% · Bootcamp: 6%×3",
    e8: "One: 6–21% (1,5× DD) · Pro: 8% · Classic v.2: 8% · Signature: 6% · Zero: 6–6,75%",
  },
  {
    metric: "Sàn ngày (Daily)",
    gft: "5% (2-Step), 3–5% (Premium), 3% (1-Step từ 01/08/2026, Blitz, Instant), $30 cố định (Goat $1)",
    ftmo: "5% (2-Step), 3% (1-Step, Instant) · Futures Growth eval: không",
    the5ers: "5% (HS 2,5K–25K), 4% (HS 50K–100K), 3% (Growth/Summer), 3% soft (Hyper/Bootcamp funded)",
    e8: "One: 3–9,2% (hard) · Pro: 2,5% (hard) · Classic v.2: 2% hoặc Không · Signature: 2% Daily Pause (soft)",
  },
  {
    metric: "Sàn tổng (Max Loss)",
    gft: "10% static (2-Step/Premium), 6% static (1-Step), 5% trailing (Blitz/HERO), 3% trailing khóa vốn gốc (Instant Daily)",
    ftmo: "2-Step: 10% static · 1-Step: 10% EOD trailing · Instant: 10% trailing balance (không reset)",
    the5ers: "HS: 10% static (8% ở 50K–100K) · Growth: 6% static · Bootcamp: 5%/4% · Futures: 4% EOD",
    e8: "One: 4–14% dynamic (khóa vốn gốc) · Pro: 6–10% static · Classic v.2: 4% static vĩnh viễn · Signature/Zero: 3–4% EOD",
  },
  {
    metric: "Công thức ngày",
    gft: "max(Balance, Equity) lúc 17:00 NY trừ X%",
    ftmo: "Balance lúc 00:00 CET trừ (X% × vốn gốc)",
    the5ers: "max(Balance, Equity) lúc 00:00 EET trừ X% (đo equity)",
    e8: "One/Pro: Balance đầu ngày trừ (X% × vốn gốc) · Classic v.2 (2%): max(Balance, Equity)",
  },
  {
    metric: "Ngày lãi tối thiểu",
    gft: "3 ngày >=0,5% (4 ngày funded đơn 25–27/07/2026); Instant/Blitz 5–6 ngày",
    ftmo: "2-Step: 4 ngày giao dịch · 1-Step & Instant: không · Futures: 4–5 ngày theo P&L",
    the5ers: "High Stakes: 3 ngày >=0,5% · Pro Growth: 3 ngày · Hyper/Bootcamp eval: không",
    e8: "Eval: không yêu cầu (Signature Performance cần 5 ngày >=0,3% giữa payout)",
  },
  {
    metric: "Luật Consistency",
    gft: "2-Step & 1-Step: không · Blitz/HERO/Stride/Goat $1: 15% · Instant PRO: 20% · Pay Later: 20–30%",
    ftmo: "2-Step: không · 1-Step: 50% (từ 12/10/2026) · Instant: 30% · Futures: 40–50%",
    the5ers: "High Stakes & Growth: không · Summer Plan: 50% · Futures: 40%/lệnh",
    e8: "One Performance: 40% · Signature Performance: 35% · Pro: không (cap 2%/ngày) · Zero eval: 40%",
  },
  {
    metric: "Chia lợi nhuận",
    gft: "80% mặc định (HERO & Stride 90%; add-on 100%)",
    ftmo: "2-Step: 80% → 90% · 1-Step, Instant & Futures: 90%",
    the5ers: "High Stakes: 80% → 100% · Pro Growth: 75% · Hyper/Bootcamp: 50% → 75–100%",
    e8: "80% mặc định; 90%/100% là add-on trả phí",
  },
  {
    metric: "Chu kỳ & phí rút",
    gft: "14 ngày (Instant PREMIUM 14 ngày từ 21/09/2026) · Phí 3%, min $100",
    ftmo: "Từ ngày 14 kể từ lệnh đầu · Phí 0%, min $20 (bank) / $50 (crypto)",
    the5ers: "14 ngày sau funded, sau đó mỗi 2 tuần · Phí 3,5% (0% Hub Credits), min $150",
    e8: "One/Signature: on-demand · Pro/Zero: hằng ngày · Phí 0%, min $100",
  },
  {
    metric: "Reset VN (12/2026)",
    gft: "05:00 sáng (17:00 EST / UTC+2) · 04:00 từ 14/03/2027",
    ftmo: "06:00 sáng (00:00 CET / UTC+1) · 05:00 từ 28/03/2027",
    the5ers: "05:00 sáng (00:00 EET / UTC+2) · 04:00 từ 28/03/2027",
    e8: "05:00 sáng (00:00 server UTC+2) · 04:00 từ 14/03/2027",
  },
  {
    metric: "Giao dịch tin tức",
    gft: "Được trade; lệnh mở/đóng ±5 phút quanh tin đỏ cap lãi 1%/lệnh",
    ftmo: "Eval & Swing miễn · Standard Account cấm ±2 phút quanh tin trọng yếu",
    the5ers: "Cấm đặt/khớp ±2 phút quanh tin high-impact (trừ lãi, giữ lỗ)",
    e8: "One Performance cấm ±5 phút · Signature/Pro/Zero tự do (cấm straddle/surge)",
  },
  {
    metric: "Đòn bẩy",
    gft: "Eval FX 1:100 → funded 1:50; indices/hàng hóa 1:20 → 1:10; crypto 1:2",
    ftmo: "Standard 1:100 · Swing 1:30",
    the5ers: "1:100 (High Stakes, Summer) · 1:30 (Growth, Bootcamp)",
    e8: "FX 1:30 · Indices/kim loại/năng lượng 1:15 · Crypto 1:1",
  },
  {
    metric: "Nền tảng",
    gft: "MT5, cTrader, TradeLocker, MatchTrader, Volumetrica",
    ftmo: "MT4, MT5, cTrader, TradingView",
    the5ers: "MT5 Hedge (+ Futures hợp đồng riêng)",
    e8: "MT5, cTrader, TradeLocker, MatchTrader, E8 Terminal, Tradovate",
  },
  {
    metric: "Trustpilot (12/2026)",
    gft: "~3,5 / 5 (>1.000 review · tranh chấp copy/VPN)",
    ftmo: "~4,8 / 5 (59.000+ review)",
    the5ers: "~4,8 / 5 (46.000+ review)",
    e8: "Tạm ẩn điểm & cảnh báo fake reviews (PropFirmMatch 4,8/5)",
  },
];

const FOUR_MAX_LOSS_TYPES = [
  {
    type: "Static (cố định vốn gốc)",
    formula: "Vốn gốc - X%",
    firms: "FTMO 2-Step, GFT 2-Step/Premium & 1-Step, The5ers HS & Growth, E8 Classic v.2 (4% vĩnh viễn), E8 Pro (trước payout 1)",
    note: "Lãi không kéo sàn lên, càng lãi đệm càng dày",
  },
  {
    type: "Intraday Equity Trailing",
    formula: "Đỉnh equity/balance trong ngày - X%",
    firms: "GFT GOAT BLITZ (5%), Instant HERO (5%, khóa vốn gốc & reset sau payout), Instant Daily (3%, khóa vốn gốc)",
    note: "Chặt nhất: lãi nổi quay đầu trong phiên là sàn chạm lệnh",
  },
  {
    type: "Closed-Balance Trailing",
    formula: "Đỉnh balance đã đóng - X%",
    firms: "FTMO Instant (10%, real-time, không reset khi rút), E8 One Dynamic (4–14%, khóa ở vốn gốc)",
    note: "Không đuổi theo lãi nổi; riêng FTMO Instant không khóa sàn",
  },
  {
    type: "End-of-Day (EOD) Trailing",
    formula: "Đỉnh cuối ngày - X%",
    firms: "FTMO 1-Step (10%, reset khi rút), E8 Signature (3–4%, khóa vốn gốc/payout 1), E8 Zero (3%, không khóa), Goat $1 (6% EOD)",
    note: "Thoải mái trong phiên, sàn nhích lên lúc chốt ngày",
  },
];

const VN_RESET_ROWS = [
  {
    firm: "Goat Funded Trader",
    origin: "17:00 New York (17:00:01 ngày mới)",
    winterTz: "UTC+2 (NY đang EST = UTC-5)",
    winterVn: "05:00 sáng",
    summerVn: "04:00 (từ 14/03/2027)",
    verify: "Đo MT5 GoatFunded-Server2 ngày 29/10/2026 (UTC+3 lúc EDT)",
  },
  {
    firm: "The5ers",
    origin: "00:00 server (EET)",
    winterTz: "EET = UTC+2 (từ 25/10/2026)",
    winterVn: "05:00 sáng",
    summerVn: "04:00 (từ 28/03/2027)",
    verify: "Bảng Trading Hours (EET) tại asset-specifications",
  },
  {
    firm: "E8 Markets",
    origin: "00:00 server (theo 17:00 NY)",
    winterTz: "UTC+2 (hè: UTC+3)",
    winterVn: "05:00 sáng",
    summerVn: "04:00 (từ 14/03/2027)",
    verify: "Tài liệu Server Time & Loss Level trên dashboard E8X",
  },
  {
    firm: "FTMO (CFD)",
    origin: "00:00 CE(S)T (Prague)",
    winterTz: "CET = UTC+1 (từ 25/10/2026)",
    winterVn: "06:00 sáng",
    summerVn: "05:00 (từ 28/03/2027)",
    verify: "Account MetriX & đồng hồ server MT4/MT5",
  },
];

const EIGHT_CONTRADICTIONS_ROWS = [
  {
    id: "#1",
    question: "Công thức sàn ngày của The5ers?",
    status: "Đã xác minh",
    finding: "max(Balance, Equity) lúc 00:00 EET trừ X% (5% HS ≤25K, 4% HS 50K–100K, 3% Growth/Summer/Bootcamp funded). Đo real-time trên equity.",
  },
  {
    id: "#2",
    question: "Trần vốn Hyper Growth ($4M vs. $500K) và split đầu?",
    status: "Đã xác minh",
    finding: "High Stakes trần $500.000 (split 80% → 100%). Hyper Growth và Bootcamp scale tới $4.000.000 (Hyper Growth ×2 mỗi 10% lãi, split đầu 50% → 75/90/100%).",
  },
  {
    id: "#3",
    question: "The5ers có cho tự copy nội bộ giữa TK của chính mình?",
    status: "Đã xác minh",
    finding: "Được phép trong trần vốn (trừ Bootcamp phải khác phương pháp). Cấm copy người khác hoặc tín hiệu công cộng.",
  },
  {
    id: "#4",
    question: "Gói Instant Funding (0-step) của The5ers còn bán?",
    status: "Đã xác minh",
    finding: "Đã ngừng. URL /instant-funding/ hiện chuyển hướng sang Growth (1 bước).",
  },
  {
    id: "#5",
    question: "Server E8 đã lùi từ UTC+3 về UTC+2 chưa?",
    status: "Đã xác minh",
    finding: "Đúng: UTC+2 mùa đông (theo 17:00 EST NY) và UTC+3 mùa hè. Từ đầu 11/2026 đến 14/03/2027 reset lúc 05:00 VN.",
  },
  {
    id: "#6",
    question: "Preset mặc định E8 One là 6/3/4 hay 9/4/6?",
    status: "Đã xác minh",
    finding: "Cấu hình chuẩn hiển thị là 9% target / 4% daily / 6% dynamic (target = 1,5 × DD; mức 6/3/4 là tùy chọn thấp nhất). E8 cũng khôi phục Classic v.2.",
  },
  {
    id: "#7",
    question: "Chương trình scaling ELEV8 ($2,4M) còn hiệu lực?",
    status: "Đã xác minh",
    finding: "Đã ngừng. E8 thay bằng bán size tới $500.000/thị trường và gộp tài khoản Performance.",
  },
  {
    id: "#8",
    question: "Cap lãi $4.000/ngày GFT áp cho Instant? Giá sale cuối cùng?",
    status: "Chốt ở checkout",
    finding: "Hai điểm kiểm tra khi mua: (1) Cap $4.000 ghi rõ cho 1-Step, 2-Step GOAT/Standard/Premium, 3-Step; còn Instant Daily giới hạn rút 1%–3%/lần và các Instant cũ cap 6% (4% ở 5K). (2) Chụp giá sau mã giảm ngay trước khi trả tiền.",
  },
];

const DECISION_MATRIX_ROWS = [
  {
    profile: "Ưu tiên an toàn chi trả, đánh dài hạn, cần hoàn phí",
    pick: "FTMO 2-Step (10K–200K)",
    reason: "10% static DD, 5% daily $ cố định, không consistency, hoàn phí payout 1, Trustpilot 4,8/5 (59K+ review).",
    watchout: "Tối thiểu 4 ngày giao dịch; Standard cấm tin ±2p và nghỉ >2h (dùng Swing nếu giữ qua tuần).",
  },
  {
    profile: "Phí thấp nhưng vẫn cần uy tín cao (size ≤25K)",
    pick: "The5ers High Stakes Classic (2,5K–25K)",
    reason: "Giá 5K $39, 25K $195; target 8%/5%, static 10%, không consistency, Trustpilot 4,8/5 (46K+ review).",
    watchout: "Lên 50K–100K bị siết 4% daily / 8% max loss. Cấm bulk trading và tin ±2p.",
  },
  {
    profile: "Ngân sách mỏng, chấp nhận rủi ro đối tác cao hơn",
    pick: "GFT 2-Step GOAT ($36–$263 sau mã)",
    reason: "Rẻ nhất theo đệm lỗ ($26,3/$1K DD ở 100K), static 10%, có Goat Guard cứu lần đầu 2% floating.",
    watchout: "Cấm VPN/VPS từ 06/10/2026; giữ lệnh ≥1p; cap tin đỏ 1%; Trustpilot ~3,5/5.",
  },
  {
    profile: "Đánh 1-Step, không thích daily cứng hoặc dùng Grid/Martingale",
    pick: "E8 Classic v.2 (4% Static) hoặc E8 Pro",
    reason: "Classic v.2 giữ 4% static vĩnh viễn, không buffer/consistency; E8 không cấm tường minh Martingale/Grid trên Classic Markets.",
    watchout: "Trustpilot tạm ẩn điểm; KYC VN trần $200K E8 One & hạn chế CME Futures; E8 Pro cắt lãi >2%/ngày.",
  },
  {
    profile: "Giữ lệnh ngắn <60 giây hoặc né luật consistency",
    pick: "The5ers Hyper Growth hoặc FTMO 2-Step",
    reason: "FTMO 2-Step không consistency và không min hold 1 phút; Hyper Growth dùng 3% Daily Pause soft, không min ngày.",
    watchout: "The5ers cấm tick scalping/HFT; Hyper Growth khởi điểm split 50% trước khi scale.",
  },
];

const VERIFIED_SOURCES = [
  {
    firm: "Goat Funded Trader",
    primary: "help.goatfundedtrader.com (2-Step Std/GOAT/Premium, 1-Step, Blitz, Instant Daily/HERO, Goat Guard, VPN Ban 06/10/2026)",
    verification: "Đo server MT5 GoatFunded-Server2 (29/10/2026); kiểm lại cap $4.000, Instant Daily & Trustpilot (~3,5/5) ngày 05/12/2026",
  },
  {
    firm: "FTMO",
    primary: "ftmo.com/en (Trading Objectives, Futures Growth/Pro, Forbidden Practices, Premium Programme, Update 08/10/2026)",
    verification: "Đối chiếu reset Instant vs. 1-Step, Consistency 50% (12/10/2026) & Trustpilot 4,8/5 (59K+ review) ngày 05/12/2026",
  },
  {
    firm: "The5ers",
    primary: "the5ers.com (/high-stakes/, /hyper-growth/, /bootcamp/, /summer-plan/, /futures/, /asset-specifications/, FAQ 15/09/2026)",
    verification: "Xác nhận max(Balance, Equity), siết 4%/8% ở 50K–100K, trần $4M & Trustpilot 4,8/5 (46K+ review) ngày 05/12/2026",
  },
  {
    firm: "E8 Markets",
    primary: "help.e8markets.com (E8 One, Pro, Classic v.2, Signature, Zero, Drawdown, Daily Pause, Server Time)",
    verification: "Xác nhận ngừng ELEV8, thêm Classic v.2, trần 4 payout, KYC VN $200K & Trustpilot ẩn điểm ngày 05/12/2026",
  },
];

/* ------------------------------------------------------------------ */
/* Interactive Daily Floor & Reset Simulator                          */
/* ------------------------------------------------------------------ */

type SimFirmKey = "gft" | "ftmo" | "the5ers_std" | "the5ers_big" | "e8";
type SimScenarioKey = "day0" | "floating" | "profit" | "drawdown";

const SIM_FIRMS: Record<
  SimFirmKey,
  {
    label: string;
    modelName: string;
    dailyPct: number;
    maxPct: number;
    formulaType: "max_bal_eq" | "fixed_dollar";
    breachMode: string;
    resetVnWinter: string;
    resetVnSummer: string;
    note: string;
  }
> = {
  gft: {
    label: "GFT 2-Step Std (5%)",
    modelName: "Goat Funded Trader · 2-Step Standard",
    dailyPct: 0.05,
    maxPct: 0.1,
    formulaType: "max_bal_eq",
    breachMode: "Hard breach ngay khi Equity hoặc Balance chạm sàn (riêng Goat Guard giảm split ở 2% floating)",
    resetVnWinter: "05:00 sáng (17:00 EST / UTC+2)",
    resetVnSummer: "04:00 sáng (từ 14/03/2027)",
    note: "Dùng max(Balance, Equity) lúc 17:00 NY. Nếu mua 1-Step từ 01/08/2026 hoặc Blitz/Instant, daily chỉ còn 3%.",
  },
  ftmo: {
    label: "FTMO 2-Step (5%)",
    modelName: "FTMO Challenge · 2-Step Standard/Swing",
    dailyPct: 0.05,
    maxPct: 0.1,
    formulaType: "fixed_dollar",
    breachMode: "Hard breach ngay khi Equity (gồm lãi/lỗ thả nổi) chạm sàn ngày",
    resetVnWinter: "06:00 sáng (00:00 CET / UTC+1)",
    resetVnSummer: "05:00 sáng (từ 28/03/2027)",
    note: "Khoản trừ cố định = 5% vốn gốc mãi mãi. Lãi thả nổi qua đêm không kéo sàn ngày lên.",
  },
  the5ers_std: {
    label: "The5ers HS ≤25K (5%)",
    modelName: "The5ers · High Stakes (2,5K–25K)",
    dailyPct: 0.05,
    maxPct: 0.1,
    formulaType: "max_bal_eq",
    breachMode: "Hard breach ngay khi chạm trên equity (riêng Hyper Growth/Bootcamp funded là Soft Daily Pause 3%)",
    resetVnWinter: "05:00 sáng (00:00 EET / UTC+2)",
    resetVnSummer: "04:00 sáng (từ 28/03/2027)",
    note: "Mốc đầu ngày lấy max(Balance, Equity) lúc 00:00 EET. Nếu lên size 50K–100K, giới hạn tụt xuống 4% / 8%.",
  },
  the5ers_big: {
    label: "The5ers HS 50K–100K (4%)",
    modelName: "The5ers · High Stakes (50K / 100K)",
    dailyPct: 0.04,
    maxPct: 0.08,
    formulaType: "max_bal_eq",
    breachMode: "Hard breach ngay khi Equity chạm ngưỡng ngày 4% hoặc sàn tổng static 8%",
    resetVnWinter: "05:00 sáng (00:00 EET / UTC+2)",
    resetVnSummer: "04:00 sáng (từ 28/03/2027)",
    note: "Ở 50K và 100K, The5ers siết Daily xuống 4% và Max Loss xuống 8% static thay vì 5%/10%.",
  },
  e8: {
    label: "E8 One Preset (4%)",
    modelName: "E8 Markets · E8 One (Preset 9% / 4% / 6%)",
    dailyPct: 0.04,
    maxPct: 0.06,
    formulaType: "fixed_dollar",
    breachMode: "Hard breach trên equity hoặc balance (riêng E8 Signature Performance dùng 2% Daily Pause soft)",
    resetVnWinter: "05:00 sáng (00:00 server UTC+2)",
    resetVnSummer: "04:00 sáng (từ 14/03/2027)",
    note: "Khoản trừ cố định = 4% vốn gốc trừ vào số dư đầu ngày. Sàn tổng 6% dynamic khóa cứng khi chạm vốn gốc.",
  },
};

const SIM_SCENARIOS: Record<
  SimScenarioKey,
  {
    label: string;
    balMult: number;
    eqMult: number;
    desc: string;
  }
> = {
  day0: {
    label: "Mở tài khoản (0%)",
    balMult: 1,
    eqMult: 1,
    desc: "Balance và Equity đều ở mức 100% vốn khởi tạo.",
  },
  floating: {
    label: "Lãi nổi +2% (Bal +5%, Eq +7%)",
    balMult: 1.05,
    eqMult: 1.07,
    desc: "Đã chốt lãi +5% trước đó và đang gồng thêm +2% lãi thả nổi qua thời điểm reset ngày.",
  },
  profit: {
    label: "Đã chốt +15% (Bal +15%, Eq +15%)",
    balMult: 1.15,
    eqMult: 1.15,
    desc: "Tài khoản đã tăng trưởng +15% sạch lệnh qua giờ reset.",
  },
  drawdown: {
    label: "Đang âm -4% (Bal -4%, Eq -4%)",
    balMult: 0.96,
    eqMult: 0.96,
    desc: "Tài khoản vừa trải qua nhịp lỗ -4% và bước vào ngày giao dịch mới.",
  },
};

function DailyFloorSimulator() {
  const [firmKey, setFirmKey] = useState<SimFirmKey>("gft");
  const [size, setSize] = useState<number>(100000);
  const [scenarioKey, setScenarioKey] = useState<SimScenarioKey>("floating");

  const firm = SIM_FIRMS[firmKey];
  const scenario = SIM_SCENARIOS[scenarioKey];

  const balance = Math.round(size * scenario.balMult);
  const equity = Math.round(size * scenario.eqMult);
  const reference = firm.formulaType === "max_bal_eq" ? Math.max(balance, equity) : balance;
  const dailyAllowance = Math.round(reference * firm.dailyPct);
  const fixedSubtract = Math.round(size * firm.dailyPct);
  const dailyFloor =
    firm.formulaType === "max_bal_eq" ? reference - dailyAllowance : balance - fixedSubtract;
  const cushionFromBalance = balance - dailyFloor;
  const cushionFromEquity = equity - dailyFloor;
  const staticMaxFloor = Math.round(size * (1 - firm.maxPct));

  const fmtUsd = (n: number) => `$${n.toLocaleString("en-US")}`;

  return (
    <ArticleCard className="p-4 sm:p-6 space-y-5 border-border/80">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="space-y-1">
          <p className="font-sans text-xs text-muted-foreground">
            Công cụ kiểm tra sàn ngày &amp; giờ Reset
          </p>
          <h4 className="font-serif text-base sm:text-lg font-semibold text-foreground">
            Tính sàn ngày thực tế ($) và đệm an toàn qua giờ Reset
          </h4>
        </div>
        <span className="font-mono text-xs text-muted-foreground tabular-nums">
          Chuẩn hóa 05/12/2026
        </span>
      </div>

      <div className="space-y-3">
        <div className="space-y-1.5">
          <div className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
            1. Chọn Quỹ &amp; Gói luật
          </div>
          <div className="flex flex-wrap gap-1.5">
            {(Object.keys(SIM_FIRMS) as SimFirmKey[]).map((key) => (
              <Button
                key={key}
                size="xs"
                variant={firmKey === key ? "default" : "outline"}
                onClick={() => setFirmKey(key)}
              >
                {SIM_FIRMS[key].label}
              </Button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <div className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
              2. Cỡ tài khoản danh nghĩa
            </div>
            <div className="flex flex-wrap gap-1.5">
              {[10000, 25000, 50000, 100000].map((val) => (
                <Button
                  key={val}
                  size="xs"
                  variant={size === val ? "default" : "outline"}
                  onClick={() => setSize(val)}
                >
                  ${(val / 1000).toFixed(0)}K
                </Button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
              3. Trạng thái lúc Reset ngày
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(Object.keys(SIM_SCENARIOS) as SimScenarioKey[]).map((key) => (
                <Button
                  key={key}
                  size="xs"
                  variant={scenarioKey === key ? "default" : "outline"}
                  onClick={() => setScenarioKey(key)}
                >
                  {SIM_SCENARIOS[key].label}
                </Button>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
        <div className="rounded-xl border border-border/70 bg-muted/30 p-3 space-y-1">
          <div className="text-[11px] font-mono uppercase tracking-wider text-muted-foreground">
            Mốc tham chiếu
          </div>
          <div className="text-lg font-semibold font-mono tabular-nums text-foreground">
            {fmtUsd(reference)}
          </div>
          <div className="text-xs text-muted-foreground">
            {firm.formulaType === "max_bal_eq" ? "max(Balance, Equity)" : "Balance đầu ngày"}
          </div>
        </div>

        <div className="rounded-xl border border-border/70 bg-muted/30 p-3 space-y-1">
          <div className="text-[11px] font-mono uppercase tracking-wider text-muted-foreground">
            Sàn ngày phải giữ
          </div>
          <div className="text-lg font-semibold font-mono tabular-nums text-amber-600 dark:text-amber-400">
            {fmtUsd(dailyFloor)}
          </div>
          <div className="text-xs text-muted-foreground">
            Max loss nền: {fmtUsd(staticMaxFloor)} ({(firm.maxPct * 100).toFixed(0)}%)
          </div>
        </div>

        <div className="rounded-xl border border-border/70 bg-muted/30 p-3 space-y-1">
          <div className="text-[11px] font-mono uppercase tracking-wider text-muted-foreground">
            Đệm thực từ Balance
          </div>
          <div className="text-lg font-semibold font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
            {fmtUsd(cushionFromBalance)}
          </div>
          <div className="text-xs text-muted-foreground">
            Từ Equity đang nổi: {fmtUsd(cushionFromEquity)}
          </div>
        </div>

        <div className="rounded-xl border border-border/70 bg-muted/30 p-3 space-y-1">
          <div className="text-[11px] font-mono uppercase tracking-wider text-muted-foreground">
            Reset giờ VN (đông)
          </div>
          <div className="text-lg font-semibold font-mono tabular-nums text-foreground">
            {firm.resetVnWinter.split(" ")[0]}
          </div>
          <div className="text-xs text-muted-foreground">Hè: {firm.resetVnSummer}</div>
        </div>
      </div>

      <div className="rounded-xl border border-border/60 bg-card/60 p-3.5 text-xs sm:text-sm space-y-1.5">
        <div className="font-semibold text-foreground">{firm.modelName}</div>
        <p className="text-muted-foreground leading-relaxed">{scenario.desc}</p>
        <p className="text-muted-foreground leading-relaxed">
          <strong className="text-foreground">Hậu quả chạm ngưỡng:</strong> {firm.breachMode}.
        </p>
        <p className="text-muted-foreground leading-relaxed">
          <strong className="text-foreground">Lưu ý cấu hình:</strong> {firm.note}
        </p>
      </div>
    </ArticleCard>
  );
}

/* ------------------------------------------------------------------ */
/* Main Article Component                                             */
/* ------------------------------------------------------------------ */

export function PropFirm4Way2026Article() {
  return (
    <BlogArticleShell
      sections={SECTIONS}
      themeColor="indigo"
      readTime="13 phút đọc"
    >
      {/* ------------------------------------------------------------ */}
      {/* 01. KIỂM TOÁN 10/2026 → 12/2026                              */}
      {/* ------------------------------------------------------------ */}
      <ArticleSection
        id="kiem-toan-va-diem-sua-12-2026"
        title="Kiểm toán 10/2026 → 12/2026: 5 điểm đã cập nhật"
        subtitle="Rà soát 32 gói của 4 quỹ từ 10/2026 đến 05/12/2026"
        icon={FileSearchIcon}
      >
        <ArticleEpigraph
          kicker="Lưu ý pháp lý"
          quote="Mọi tài khoản ở GFT, FTMO, The5ers và E8 đều là mô phỏng (simulated accounts): bạn mua hợp đồng đánh giá, không quản lý tiền thật từ ngày đầu."
          author="Charterm Research Desk · 05/12/2026"
          date="Gốc 16–29/10/2026"
          icon={AlertTriangleIcon}
        />

        <ArticleParagraph lead>
          Số liệu gốc lấy từ Help Center (16/10/2026), đo server MT5 (29/10/2026) và kiểm lại ngày 05/12/2026 theo giờ mùa đông.
        </ArticleParagraph>

        <ArticleKeyFacts items={KEY_FACTS} />

        <ArticleSubheading
          badge="1.1"
          title="5 thay đổi chính từ tháng 10 sang tháng 12/2026"
        />

        <ArticleParagraph>
          Khác biệt giữa bản ghi tháng 10 và đợt kiểm chứng 05/12/2026:
        </ArticleParagraph>

        <ArticleCard className="p-0 overflow-hidden">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Hạng mục</Table.Head>
                <Table.Head>Bản gốc (16–29/10/2026)</Table.Head>
                <Table.Head>Xác thực (05/12/2026)</Table.Head>
                <Table.Head>Trạng thái</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {AUDIT_DELTA_ROWS.map((row) => (
                <Table.Row key={row.topic}>
                  <Table.Cell className="font-semibold text-foreground">{row.topic}</Table.Cell>
                  <Table.Cell className="text-xs sm:text-sm text-muted-foreground">{row.octDraft}</Table.Cell>
                  <Table.Cell className="text-xs sm:text-sm text-foreground">{row.decVerified}</Table.Cell>
                  <Table.Cell>
                    <Badge variant="outline" className="whitespace-nowrap font-mono text-[10.5px]">
                      {row.status}
                    </Badge>
                  </Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        </ArticleCard>

        <ArticleCallout
          variant="warning"
          title="Luật áp theo ngày mua"
          icon={AlertTriangleIcon}
        >
          FTMO Consistency 50% (12/10/2026), GFT cấm VPN/VPS + giữ lệnh 1 phút (06/10/2026), GFT 1-Step daily 3% (01/08/2026) và E8 Signature 150K (01/10/2026) đều tính từ lúc kích hoạt đơn. Chụp trang Checkout trước khi trả tiền.
        </ArticleCallout>
      </ArticleSection>

      {/* ------------------------------------------------------------ */}
      {/* 02. SO SÁNH NHANH 4 QUỸ & 6 QUY TẮC TỐN TIỀN                 */}
      {/* ------------------------------------------------------------ */}
      <ArticleSection
        id="so-sanh-nhanh-4-quy"
        title="Đối chiếu 4 quỹ trên 14 chỉ tiêu và 6 quy tắc tốn tiền"
        subtitle="32 gói đặt cạnh nhau từ target, drawdown đến Trustpilot"
        icon={ScaleIcon}
      >
        <ArticleParagraph>
          Chênh lệch thật không nằm ở phí thi hay split 80%–100%, mà ở công thức sàn ngày, kiểu trailing và trần lãi.
        </ArticleParagraph>

        <ArticleCard className="p-0 overflow-hidden">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Chỉ tiêu</Table.Head>
                <Table.Head>Goat Funded Trader</Table.Head>
                <Table.Head>FTMO</Table.Head>
                <Table.Head>The5ers</Table.Head>
                <Table.Head>E8 Markets</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {QUICK_COMPARE_ROWS.map((row) => (
                <Table.Row key={row.metric}>
                  <Table.Cell className="font-semibold text-foreground whitespace-nowrap">
                    {row.metric}
                  </Table.Cell>
                  <Table.Cell className="text-xs sm:text-sm text-muted-foreground">{row.gft}</Table.Cell>
                  <Table.Cell className="text-xs sm:text-sm text-muted-foreground">{row.ftmo}</Table.Cell>
                  <Table.Cell className="text-xs sm:text-sm text-muted-foreground">{row.the5ers}</Table.Cell>
                  <Table.Cell className="text-xs sm:text-sm text-muted-foreground">{row.e8}</Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        </ArticleCard>

        <ArticleSubheading
          badge="2.1"
          title="6 quy tắc tốn tiền nhất"
        />

        <ArticleParagraph>
          Sáu điểm thường làm trượt eval hoặc kẹt payout nhất:
        </ArticleParagraph>

        <ArticleList ordered>
          <li>
            GFT 2-Step, FTMO 2-Step và The5ers HS giữ sàn tổng cố định; ngược lại FTMO 1-Step trailing EOD, FTMO Instant trailing balance không reset, GFT Blitz/HERO đuổi đỉnh equity, còn E8 One khóa tại vốn gốc.
          </li>
          <li>
            GFT và The5ers tính sàn ngày bằng <code className="font-mono text-xs">max(Balance, Equity)</code> lúc reset, trong khi FTMO và E8 One/Pro trừ khoản $ cố định theo vốn gốc.
          </li>
          <li>
            GFT yêu cầu 3 ngày lãi ≥0,5% (4 ngày funded đơn 25–27/07/2026), FTMO 2-Step cần 4 ngày giao dịch, The5ers HS cần 3 ngày ≥0,5%.
          </li>
          <li>
            Consistency không làm cháy tài khoản nhưng khóa payout: FTMO 1-Step 50%, Instant 30%, E8 One/Signature (Performance) 40%/35%, GFT Blitz/HERO/Stride 15%, Instant PRO 20%.
          </li>
          <li>
            GFT áp trần $4.000/ngày trên challenge chính funded và cap 2 payout đầu ở 6% hoặc $10.000 (4% ở 5K); E8 Pro cắt lãi &gt;2%/ngày và giữ 50% làm buffer.
          </li>
          <li>
            Từ 06/10/2026, GFT cấm VPN/VPS khi giao dịch, hedging và martingale; FTMO cấm gap trading và giữ lệnh Standard qua kỳ nghỉ &gt;2h; The5ers cấm bulk trading và one-sided bets.
          </li>
        </ArticleList>
      </ArticleSection>

      {/* ------------------------------------------------------------ */}
      {/* 03. CƠ CHẾ DRAWDOWN & SIMULATOR                              */}
      {/* ------------------------------------------------------------ */}
      <ArticleSection
        id="co-che-drawdown-song-con"
        title="Cơ chế Drawdown: 4 sàn tổng, 2 công thức ngày và bộ mô phỏng"
        subtitle="Phân biệt sàn ngày, sàn tổng và mốc khóa vốn gốc"
        icon={CalculatorIcon}
      >
        <ArticleParagraph>
          Mỗi tài khoản chịu 3 lớp giám sát: Daily Loss, Max Overall Loss và trần lỗ thả nổi như Goat Guard 2% trên GFT.
        </ArticleParagraph>

        <ArticleSubheading
          badge="3.1"
          title="Bốn kiểu sàn tổng trên 32 gói"
        />

        <ArticleParagraph>
          Static và Trailing tách biệt hẳn khi tài khoản bắt đầu có lãi.
        </ArticleParagraph>

        <ArticleCard className="p-0 overflow-hidden">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Kiểu sàn tổng</Table.Head>
                <Table.Head>Công thức</Table.Head>
                <Table.Head>Quỹ và gói áp dụng</Table.Head>
                <Table.Head>Lưu ý</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {FOUR_MAX_LOSS_TYPES.map((item) => (
                <Table.Row key={item.type}>
                  <Table.Cell className="font-semibold text-foreground">{item.type}</Table.Cell>
                  <Table.Cell className="font-mono text-xs text-foreground">{item.formula}</Table.Cell>
                  <Table.Cell className="text-xs sm:text-sm text-muted-foreground">{item.firms}</Table.Cell>
                  <Table.Cell className="text-xs sm:text-sm text-muted-foreground">{item.note}</Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        </ArticleCard>

        <PropFourWayDrawdownFloorChart />

        <ArticleParagraph>
          Trên TK $100K, Intraday Equity Trailing 5% đẩy sàn lên $101.500 khi đỉnh nổi chạm $106.500: lùi về $101.500 là cháy dù vẫn lãi +$1.500. FTMO Instant 10% rút $9.000 từ $111.000 xuống $102.000 chỉ còn đệm $1.000.
        </ArticleParagraph>

        <ArticleSubheading
          badge="3.2"
          title="Hai họ công thức sàn ngày"
        />

        <ArticleParagraph>
          GFT và The5ers nhân tỷ lệ với <code className="font-mono text-xs">max(Balance, Equity)</code> lúc reset; FTMO và E8 One/Pro trừ khoản $ cố định theo vốn gốc.
        </ArticleParagraph>

        <PropFourWayDailyFloorChart />

        <ArticleCallout
          variant="info"
          title="Gồng lãi nổi qua giờ reset"
          icon={BarChart3Icon}
        >
          TK $100K có Bal $105.000, Eq $107.000 lúc 05:00 VN. FTMO giữ sàn $100.000 ($105K − $5K). GFT/The5ers 5% đặt sàn $101.650 ($107K × 95%): đóng hòa $105K thì đệm chỉ còn $3.350 thay vì $5.250.
        </ArticleCallout>

        <ArticleImage
          src="/images/blog/ban-do-4-quy-prop-firm-2026-gft-ftmo-the5ers-e8-markets/co-che-4-kieu-drawdown-va-san-ngay.jpg"
          alt="Sơ đồ bốn kiểu sàn tổng drawdown trên tài khoản quỹ prop"
          caption="Bốn hình thái sàn tổng: Static cố định, EOD theo bậc thang, Dynamic khóa vốn gốc và Intraday Trailing bám đỉnh equity."
        />

        <ArticleDivider />

        <ArticleParagraph>
          Tính nhanh sàn ngày thực và đệm từ Balance qua giờ reset:
        </ArticleParagraph>

        <DailyFloorSimulator />
      </ArticleSection>

      {/* ------------------------------------------------------------ */}
      {/* 04. ĐỒNG HỒ RESET GIỜ VIỆT NAM                               */}
      {/* ------------------------------------------------------------ */}
      <ArticleSection
        id="dong-ho-reset-gio-viet-nam"
        title="Đồng hồ reset theo giờ Việt Nam và cửa sổ lệch DST"
        subtitle="Số đo MT5 ngày 29/10/2026 và giờ mùa đông sau 01/11/2026"
        icon={ClockIcon}
      >
        <ArticleParagraph>
          &quot;EST&quot; ở nhiều quỹ thực chất là giờ New York (nhảy sang EDT = UTC-4 mùa hè). Đo lúc 10:41 UTC ngày 29/10/2026, <code className="font-mono text-xs">GoatFunded-Server2</code> báo 13:41 (UTC+3). Từ 01/11/2026 hết DST Mỹ, GFT/The5ers/E8 cùng ở 05:00 VN; FTMO ở 06:00.
        </ArticleParagraph>

        <ArticleCard className="p-0 overflow-hidden">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Quỹ</Table.Head>
                <Table.Head>Mốc gốc</Table.Head>
                <Table.Head>Múi giờ đông (12/2026)</Table.Head>
                <Table.Head>Giờ VN hiện tại</Table.Head>
                <Table.Head>Mùa hè 2027</Table.Head>
                <Table.Head>Nguồn kiểm chứng</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {VN_RESET_ROWS.map((row) => (
                <Table.Row key={row.firm}>
                  <Table.Cell className="font-semibold text-foreground">{row.firm}</Table.Cell>
                  <Table.Cell className="text-xs sm:text-sm text-muted-foreground">{row.origin}</Table.Cell>
                  <Table.Cell className="text-xs sm:text-sm text-muted-foreground">{row.winterTz}</Table.Cell>
                  <Table.Cell className="font-mono font-semibold text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                    {row.winterVn}
                  </Table.Cell>
                  <Table.Cell className="font-mono text-xs text-amber-600 dark:text-amber-400 whitespace-nowrap">
                    {row.summerVn}
                  </Table.Cell>
                  <Table.Cell className="text-xs text-muted-foreground">{row.verify}</Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        </ArticleCard>

        <ArticleCallout
          variant="warning"
          title="Lệch pha 2 tuần tháng 3/2027"
          icon={ClockIcon}
        >
          Từ 14/03 đến 28/03/2027, GFT và E8 về 04:00 sáng VN trước châu Âu (The5ers 05:00, FTMO 06:00). Kiểm lại giờ bot vào 15/03/2027.
        </ArticleCallout>

        <ArticleImage
          src="/images/blog/ban-do-4-quy-prop-firm-2026-gft-ftmo-the5ers-e8-markets/dong-ho-reset-dst-4-quy-gio-viet-nam.jpg"
          alt="Sơ đồ đồng hồ reset của bốn quỹ prop theo giờ Việt Nam"
          caption="Mốc reset mùa đông (05/12/2026): GFT, The5ers và E8 cùng ở 05:00 sáng giờ VN; FTMO theo CET ở 06:00 sáng."
        />
      </ArticleSection>

      {/* ------------------------------------------------------------ */}
      {/* 05. HỒ SƠ CHI TIẾT FTMO & THE5ERS                            */}
      {/* ------------------------------------------------------------ */}
      <ArticleSection
        id="ho-so-ftmo-va-the5ers"
        title="Hồ sơ FTMO và The5ers: đa dòng CFD/Futures và cỡ 50K–100K"
        subtitle="Hai quỹ Trustpilot cao nhất nhưng vẫn đổi luật theo cỡ tài khoản"
        icon={ShieldCheckIcon}
      >
        <ArticleSubheading
          badge="5.1"
          title="FTMO: 3 gói CFD, 2 gói Futures và Premium"
        />

        <ArticleParagraph>
          FTMO thu phí một lần cho 3 dòng CFD: 2-Step (€89–€1.080, 10K–200K), 1-Step (€79–€999), Instant (€169–€2.999, 5K–100K); kèm Futures thuê bao (Growth $119–$229, Pro $139–$269/tháng, 50K–150K). Chỉ 2-Step hoàn phí.
        </ArticleParagraph>

        <ArticleList>
          <li>
            FTMO 2-Step đặt mục tiêu 10%/5%, daily 5% cố định, 10% static, tối thiểu 4 ngày, không consistency, split 80% → 90%.
          </li>
          <li>
            FTMO 1-Step đặt mục tiêu 10%, daily 3%, 10% EOD (reset về 90% khi rút), split 90%, Consistency 50% (12/10/2026).
          </li>
          <li>
            FTMO Instant không có target, daily 3%, 10% trailing balance không reset, Consistency 30%, split 90%.
          </li>
          <li>
            Eval và Swing (1:30) miễn luật tin; Standard (1:100) cấm tin ±2p, nghỉ &gt;2h, gap trading, 2.000 req/ngày. Lên Prime tăng trần $400K → $600K (90%, thi lại miễn phí); Supreme ($1M) bỏ Max Daily Loss, rút tức thì; cao nhất là Quantlane Prague.
          </li>
        </ArticleList>

        <ArticleDivider />

        <ArticleSubheading
          badge="5.2"
          title="The5ers: thông số siết chặt ở cỡ 50K–100K"
        />

        <ArticleParagraph>
          High Stakes ($19–$455), Pro Growth ($52–$329), Hyper Growth ($260–$850), Bootcamp ($22+$50 đến $225+$350), Summer Plan và Futures (25K–50K) chạy trên MT5 Hedge. Lưu ý ngưỡng 50K–100K bị siết:
        </ArticleParagraph>

        <ArticleCard className="p-0 overflow-hidden">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Gói The5ers</Table.Head>
                <Table.Head>Mục tiêu</Table.Head>
                <Table.Head>Daily</Table.Head>
                <Table.Head>Max Loss</Table.Head>
                <Table.Head>Chạm Daily</Table.Head>
                <Table.Head>Scale &amp; Split</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              <Table.Row>
                <Table.Cell className="font-semibold text-foreground">HS (2,5K–25K)</Table.Cell>
                <Table.Cell className="text-xs">10%/5% · 8%/5%</Table.Cell>
                <Table.Cell className="font-mono text-xs">5%</Table.Cell>
                <Table.Cell className="font-mono text-xs">10% static</Table.Cell>
                <Table.Cell className="text-xs text-rose-600 dark:text-rose-400">Chấm dứt TK</Table.Cell>
                <Table.Cell className="text-xs">$500K · 80% → 100%</Table.Cell>
              </Table.Row>
              <Table.Row>
                <Table.Cell className="font-semibold text-foreground">HS (50K–100K)</Table.Cell>
                <Table.Cell className="text-xs">10%/5% · 8%/5%</Table.Cell>
                <Table.Cell className="font-mono text-xs font-semibold text-amber-600 dark:text-amber-400">4%</Table.Cell>
                <Table.Cell className="font-mono text-xs font-semibold text-amber-600 dark:text-amber-400">8% static</Table.Cell>
                <Table.Cell className="text-xs text-rose-600 dark:text-rose-400">Chấm dứt TK</Table.Cell>
                <Table.Cell className="text-xs">Cap: $3K / $4K</Table.Cell>
              </Table.Row>
              <Table.Row>
                <Table.Cell className="font-semibold text-foreground">Pro Growth</Table.Cell>
                <Table.Cell className="text-xs">10% (3 ngày)</Table.Cell>
                <Table.Cell className="font-mono text-xs">3%</Table.Cell>
                <Table.Cell className="font-mono text-xs">6% static</Table.Cell>
                <Table.Cell className="text-xs text-rose-600 dark:text-rose-400">Chấm dứt TK</Table.Cell>
                <Table.Cell className="text-xs">$500K · 75/25</Table.Cell>
              </Table.Row>
              <Table.Row>
                <Table.Cell className="font-semibold text-foreground">Hyper Growth</Table.Cell>
                <Table.Cell className="text-xs">10% (0 min ngày)</Table.Cell>
                <Table.Cell className="font-mono text-xs">3%</Table.Cell>
                <Table.Cell className="font-mono text-xs">6% static</Table.Cell>
                <Table.Cell className="text-xs text-emerald-600 dark:text-emerald-400">Soft Pause ngày</Table.Cell>
                <Table.Cell className="text-xs">$4M · 50% → 100%</Table.Cell>
              </Table.Row>
              <Table.Row>
                <Table.Cell className="font-semibold text-foreground">Bootcamp</Table.Cell>
                <Table.Cell className="text-xs">6% × 3 bước</Table.Cell>
                <Table.Cell className="font-mono text-xs">0 / 3%</Table.Cell>
                <Table.Cell className="font-mono text-xs">5% / 4%</Table.Cell>
                <Table.Cell className="text-xs text-emerald-600 dark:text-emerald-400">Soft Pause (funded)</Table.Cell>
                <Table.Cell className="text-xs">$4M · SL 100% lệnh</Table.Cell>
              </Table.Row>
            </Table.Body>
          </Table>
        </ArticleCard>

        <ArticleList>
          <li>
            FX $4/lot round-trip, indices $0, hàng hóa 1:5; swap cuối tuần ×10 (hàng hóa) hoặc ×3 (indices).
          </li>
          <li>
            Rút min $150, phí 3,5% (crypto trần $1.500/lần; Hub Credits 0%); cấm tin ±2p, bulk trading và one-sided bets.
          </li>
        </ArticleList>
      </ArticleSection>

      {/* ------------------------------------------------------------ */}
      {/* 06. HỒ SƠ CHI TIẾT GFT & E8 MARKETS                          */}
      {/* ------------------------------------------------------------ */}
      <ArticleSection
        id="ho-so-gft-va-e8-markets"
        title="Hồ sơ GFT và E8 Markets: luật kỹ thuật và giới hạn VN"
        subtitle="Phí rẻ hơn, đổi lại điều khoản kiểm duyệt payout dày hơn"
        icon={LayersIcon}
      >
        <ArticleSubheading
          badge="6.1"
          title="Goat Funded Trader: 13 model, cap $4.000 và lệnh cấm VPN"
        />

        <ArticleParagraph>
          Bỏ 2-Step PRO (13/06/2026) và 3-Step (12/08/2026), GFT còn 13 model: 6 challenge/pay-later (Standard, GOAT, Premium 85%, 1-Step, BLITZ, Pay Later) và 7 Instant (Daily, GOAT, PREMIUM, PRO, HERO, Stride, Goat $1 giới hạn 1 TK/user).
        </ArticleParagraph>

        <ArticleList>
          <li>
            Gói Instant Daily mới dùng 3% trailing khóa vốn gốc, 1% trần lỗ thả nổi, không min ngày/consistency, rút sau 24h (1%–3%/lần, 60% → 80%, 30 ngày).
          </li>
          <li>
            Trần lãi ngày nâng từ $3.000 lên <strong>$4.000/ngày</strong> trên challenge chính funded (1-Step, 2-Step GOAT/Std/Premium, 3-Step); vượt chỉ trừ phần dôi.
          </li>
          <li>
            Trên challenge chuẩn, Goat Guard 2% hạ split còn 50% ở lần chạm 1 và khóa ở lần 2; còn Instant, Blitz và Pay Later breach thẳng ở 1%–2% floating.
          </li>
          <li>
            Hai payout đầu giới hạn 6% hoặc $10.000 lấy số nhỏ hơn (4% ở 5K từ 25/07/2026), min $100, phí 3%, chu kỳ 14 ngày.
          </li>
          <li>
            GFT cấm VPN/VPS/proxy từ 06/10/2026 (trừ đăng nhập đầu) và trùng IP/ví; đơn từ 06/10/2026 giữ lệnh ≥1p (trước đó 2p, ngắn hơn xóa lãi, giữ lỗ); tin đỏ ±5p cap 1%/lệnh. Đòn bẩy funded nửa (FX 1:50, indices 1:10); cấm hedging, martingale, grid, EA riêng (Copier $2/tháng).
          </li>
        </ArticleList>

        <ArticleDivider />

        <ArticleSubheading
          badge="6.2"
          title="E8 Markets: 5 gói SimFi™ 1-Phase và trần Việt Nam $200K"
        />

        <ArticleParagraph>
          E8 đã bỏ Classic 2-Step (8%/5%) và ELEV8 ($2,4M), hiện chạy 5 dòng 1-Phase SimFi™: E8 One (chuẩn 9%/4%/6%), E8 Pro, E8 Classic v.2, E8 Signature và E8 Zero (Futures).
        </ArticleParagraph>

        <ArticleList>
          <li>
            E8 One rút on-demand từ ngày 3 (best day ≤40%, lãi ròng &gt;50% daily DD), không reset sàn. E8 Pro rút hằng ngày (min 1%), giữ 50% buffer, nâng sàn sau payout 1, cắt lãi &gt;2%/ngày (00:00–01:00 server). Classic v.2 giữ 4% static vĩnh viễn, không consistency, rút hằng ngày min $100 net.
          </li>
          <li>
            E8 Signature (Performance) dùng 2% Daily Pause (soft), buộc đóng lệnh lúc 23:00 server và cần 5 ngày ≥0,3% từ payout 2. Riêng trần <strong>4 payout</strong> (đơn từ 01/10/2026, sau đó cấp challenge miễn phí cùng size) áp dụng cho cả E8 Signature và E8 Zero.
          </li>
          <li>
            Trên Classic Markets, E8 cho phép Martingale/Grid và EA riêng nhưng giới hạn 50 lot/lệnh (XAUUSD 20 lot), 100 lệnh mở, ≤50% giữ &lt;1p và 2.000 req/ngày.
          </li>
          <li>
            Trần phân bổ toàn cầu là $500K/market ($3,9M/hộ); riêng KYC Việt Nam khóa E8 One ở $200K và hạn chế CME Futures (Signature/Zero).
          </li>
        </ArticleList>
      </ArticleSection>

      {/* ------------------------------------------------------------ */}
      {/* 07. RỦI RO ĐỐI TÁC & TRUSTPILOT                              */}
      {/* ------------------------------------------------------------ */}
      <ArticleSection
        id="rui-ro-doi-tac-va-trustpilot"
        title="Chi phí trên $1.000 Max DD và Trustpilot 12/2026"
        subtitle="Quy đổi phí thi theo sức chịu lỗ thật ($6K–$10K)"
        icon={ShieldAlertIcon}
      >
        <ArticleParagraph>
          Chia phí thi cho vốn danh nghĩa $100K dễ gây nhầm. Quy đổi trên mỗi $1.000 Max DD và đặt cạnh Trustpilot 12/2026 sẽ thấy rõ thứ hạng thật.
        </ArticleParagraph>

        <PropFourWayCostAndTrustChart />

        <ArticleCard className="p-0 overflow-hidden">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Quỹ</Table.Head>
                <Table.Head>Trustpilot (12/2026)</Table.Head>
                <Table.Head>Độ ổn định</Table.Head>
                <Table.Head>Điểm cần canh chừng</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              <Table.Row>
                <Table.Cell className="font-semibold text-foreground">FTMO</Table.Cell>
                <Table.Cell className="font-mono text-xs text-emerald-600 dark:text-emerald-400">
                  ~4,8/5 (59K+)
                </Table.Cell>
                <Table.Cell className="text-xs sm:text-sm">Cao nhất ngành</Table.Cell>
                <Table.Cell className="text-xs sm:text-sm text-muted-foreground">
                  Duyệt 1–2 ngày, phí 0%, hoàn phí 2-Step; tránh tin ±2p/nghỉ &gt;2h (Standard).
                </Table.Cell>
              </Table.Row>
              <Table.Row>
                <Table.Cell className="font-semibold text-foreground">The5ers</Table.Cell>
                <Table.Cell className="font-mono text-xs text-emerald-600 dark:text-emerald-400">
                  ~4,8/5 (46K+)
                </Table.Cell>
                <Table.Cell className="text-xs sm:text-sm">Rất cao (từ 2016)</Table.Cell>
                <Table.Cell className="text-xs sm:text-sm text-muted-foreground">
                  Phí rút 3,5%, duyệt 24–48h; tránh bulk trading, one-sided bets, tin ±2p.
                </Table.Cell>
              </Table.Row>
              <Table.Row>
                <Table.Cell className="font-semibold text-foreground">GFT</Table.Cell>
                <Table.Cell className="font-mono text-xs text-amber-600 dark:text-amber-400">
                  ~3,5/5 (&gt;1K)
                </Table.Cell>
                <Table.Cell className="text-xs sm:text-sm">Phân hóa mạnh</Table.Cell>
                <Table.Cell className="text-xs sm:text-sm text-muted-foreground">
                  Rẻ, nhiều ca nhận 1–2 ngày; nhiều khiếu nại khóa TK vì copy/VPN/trùng IP.
                </Table.Cell>
              </Table.Row>
              <Table.Row>
                <Table.Cell className="font-semibold text-foreground">E8 Markets</Table.Cell>
                <Table.Cell className="font-mono text-xs text-rose-600 dark:text-rose-400">
                  Tạm ẩn điểm
                </Table.Cell>
                <Table.Cell className="text-xs sm:text-sm">Tranh cãi luật</Table.Cell>
                <Table.Cell className="text-xs sm:text-sm text-muted-foreground">
                  3.311 review gắn cờ fake reviews (PFM 4,79–4,8/5); buffer 50/50, de-risk 1%, trần VN.
                </Table.Cell>
              </Table.Row>
            </Table.Body>
          </Table>
        </ArticleCard>
      </ArticleSection>

      {/* ------------------------------------------------------------ */}
      {/* 08. GIẢI ĐÁP 8 MÂU THUẪN                                     */}
      {/* ------------------------------------------------------------ */}
      <ArticleSection
        id="giai-dap-8-mau-thuan"
        title="8 mâu thuẫn đã đối chiếu lại"
        subtitle="7 mục (#1–#7) đã rõ; mục #8 giữ 2 điểm chốt ở checkout"
        icon={CheckCircle2Icon}
      >
        <ArticleParagraph>
          Trong 8 câu hỏi lệch từ bản 29/10/2026, 7 mục (#1–#7) đã đóng hoàn toàn; riêng mục #8 còn 2 điểm kiểm tra ngay lúc thanh toán.
        </ArticleParagraph>

        <ArticleCard className="p-0 overflow-hidden">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Mục</Table.Head>
                <Table.Head>Câu hỏi gốc (10/2026)</Table.Head>
                <Table.Head>Kết luận (12/2026)</Table.Head>
                <Table.Head>Trạng thái</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {EIGHT_CONTRADICTIONS_ROWS.map((item) => (
                <Table.Row key={item.id}>
                  <Table.Cell className="font-mono font-semibold text-foreground">{item.id}</Table.Cell>
                  <Table.Cell className="text-xs sm:text-sm text-foreground">{item.question}</Table.Cell>
                  <Table.Cell className="text-xs sm:text-sm text-muted-foreground">{item.finding}</Table.Cell>
                  <Table.Cell>
                    <Badge
                      variant={item.status === "Đã xác minh" ? "default" : "outline"}
                      className="whitespace-nowrap font-mono text-[10.5px]"
                    >
                      {item.status}
                    </Badge>
                  </Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        </ArticleCard>
      </ArticleSection>

      {/* ------------------------------------------------------------ */}
      {/* 09. MA TRẬN CHỌN QUỸ & NGUỒN THAM CHIẾU                      */}
      {/* ------------------------------------------------------------ */}
      <ArticleSection
        id="ma-tran-chon-quy-va-nguon"
        title="Chọn quỹ theo phong cách giao dịch và nguồn gốc"
        subtitle="Chọn bộ luật hợp thói quen vào lệnh thay vì tìm quỹ tốt nhất"
        icon={CompassIcon}
      >
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <ArticlePillarCard
            pillarNumber={1}
            title="Xem công thức sàn trước"
            badgeColor="indigo"
          >
            Giữ lệnh qua 05:00 hoặc swing dài thì chọn FTMO 2-Step (Static + $ cố định), tránh GFT BLITZ/HERO.
          </ArticlePillarCard>

          <ArticlePillarCard
            pillarNumber={2}
            title="Né luật khắc phong cách"
            badgeColor="amber"
          >
            Scalper &lt;1p tránh GFT và E8; đánh tin dùng FTMO Swing thay vì Standard, The5ers hay E8 One.
          </ArticlePillarCard>

          <ArticlePillarCard
            pillarNumber={3}
            title="Định giá rủi ro đối tác"
            badgeColor="emerald"
          >
            Chênh $100–$150 phí thi nhỏ hơn nhiều một payout $3K–$5K bị từ chối. Vốn chính neo ở FTMO/The5ers (~4,8/5).
          </ArticlePillarCard>
        </div>

        <ArticleSubheading
          badge="9.1"
          title="Gợi ý theo chân dung trader"
        />

        <ArticleParagraph>
          Đối chiếu nhanh phong cách, gói phù hợp và lưu ý cần canh:
        </ArticleParagraph>

        <ArticleCard className="p-0 overflow-hidden">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Chân dung</Table.Head>
                <Table.Head>Lựa chọn</Table.Head>
                <Table.Head>Lý do</Table.Head>
                <Table.Head>Cần canh chừng</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {DECISION_MATRIX_ROWS.map((row) => (
                <Table.Row key={row.profile}>
                  <Table.Cell className="font-semibold text-foreground">{row.profile}</Table.Cell>
                  <Table.Cell className="font-mono text-xs text-primary">{row.pick}</Table.Cell>
                  <Table.Cell className="text-xs sm:text-sm text-muted-foreground">{row.reason}</Table.Cell>
                  <Table.Cell className="text-xs sm:text-sm text-muted-foreground">{row.watchout}</Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        </ArticleCard>

        <ArticleQuote
          quote="Điều quyết định tài khoản sống hay chết không phải target 8% hay 10%, mà là sàn ngày có kéo theo lãi nổi lúc 05:00, sàn tổng có khóa vốn gốc, và kỳ rút có duyệt cách bạn đánh."
          context="Charterm Research Desk · 12/2026"
        />

        <ArticleSubheading
          badge="9.2"
          title="Nguồn gốc và mốc kiểm chứng"
        />

        <ArticleCard className="p-0 overflow-hidden">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Quỹ</Table.Head>
                <Table.Head>Tài liệu gốc (16/10/2026)</Table.Head>
                <Table.Head>Kiểm chứng (29/10 – 05/12/2026)</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {VERIFIED_SOURCES.map((src) => (
                <Table.Row key={src.firm}>
                  <Table.Cell className="font-semibold text-foreground whitespace-nowrap">{src.firm}</Table.Cell>
                  <Table.Cell className="text-xs sm:text-sm text-muted-foreground">{src.primary}</Table.Cell>
                  <Table.Cell className="text-xs sm:text-sm text-muted-foreground">{src.verification}</Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        </ArticleCard>
      </ArticleSection>
    </BlogArticleShell>
  );
}
