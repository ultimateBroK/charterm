"use client";

import { useState } from "react";
import {
  AlertTriangleIcon,
  BarChart3Icon,
  BookOpenIcon,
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
import { PropFourWayCostAndTrustChart } from "../diagrams/charts/prop-four-way-cost-and-trust-chart";
import { PropFourWayDailyFloorChart } from "../diagrams/charts/prop-four-way-daily-floor-chart";
import { PropFourWayDrawdownFloorChart } from "../diagrams/charts/prop-four-way-drawdown-floor-chart";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { Table } from "@/components/panelui/table";

const SECTIONS: BlogSectionItem[] = [
  {
    id: "kiem-toan-va-diem-sua-12-2026",
    label: "Kiểm toán lại bản đồ 4 quỹ (10/2026 -> 12/2026): 5 điểm đã cập nhật & xác thực",
    icon: FileSearchIcon,
    cat: "Kiểm toán 12/2026",
  },
  {
    id: "so-sanh-nhanh-4-quy",
    label: "Bảng đối chiếu nhanh 4 quỹ trên 14 chỉ tiêu & 6 cái bẫy tốn tiền nhất",
    icon: ScaleIcon,
    cat: "Toàn cảnh 4 quỹ",
  },
  {
    id: "co-che-drawdown-song-con",
    label: "Cơ chế Drawdown: 4 kiểu sàn tổng, 2 họ công thức sàn ngày & Bộ mô phỏng sống còn",
    icon: CalculatorIcon,
    cat: "Cơ chế Drawdown",
  },
  {
    id: "dong-ho-reset-gio-viet-nam",
    label: "Đồng hồ reset ngày theo giờ Việt Nam (mùa đông 12/2026) & Cửa sổ lệch DST tháng 3",
    icon: ClockIcon,
    cat: "Đồng hồ giờ VN",
  },
  {
    id: "ho-so-ftmo-va-the5ers",
    label: "Hồ sơ chi tiết FTMO & The5ers: Đa dòng CFD/Futures, Premium Prime/Supreme & bẫy 50K–100K",
    icon: ShieldCheckIcon,
    cat: "FTMO & The5ers",
  },
  {
    id: "ho-so-gft-va-e8-markets",
    label: "Hồ sơ chi tiết Goat Funded Trader & E8 Markets: Cap lãi $4.000, cấm VPN, SimFi™ 1-Phase",
    icon: LayersIcon,
    cat: "GFT & E8 Markets",
  },
  {
    id: "rui-ro-doi-tac-va-trustpilot",
    label: "Kiểm toán rủi ro đối tác & Trustpilot 12/2026: Khoảng cách giữa giá rẻ và uy tín chi trả",
    icon: ShieldAlertIcon,
    cat: "Rủi ro & Trustpilot",
  },
  {
    id: "giai-dap-8-mau-thuan",
    label: "Giải quyết 8 mâu thuẫn từng bỏ ngỏ: 6 điểm đã có câu trả lời chính thức, 2 điểm chốt ở checkout",
    icon: CheckCircle2Icon,
    cat: "8 Mâu thuẫn",
  },
  {
    id: "ma-tran-chon-quy-va-nguon",
    label: "Ma trận chọn quỹ theo phong cách giao dịch & Hệ thống nguồn kiểm chứng (10/2026 – 12/2026)",
    icon: CompassIcon,
    cat: "Chọn quỹ & Nguồn",
  },
];

/* ------------------------------------------------------------------ */
/* Verified Audit & Comparison Datasets (Oct 2026 -> Dec 2026)        */
/* ------------------------------------------------------------------ */

const KPI_CARDS = [
  {
    value: "4 Quỹ · 32 Gói",
    label: "Phạm vi khảo sát: Goat Funded Trader, FTMO, The5ers và E8 Markets (dữ liệu gốc 10/2026, kiểm chứng lại 05/12/2026)",
  },
  {
    value: "05:00 vs. 06:00",
    label: "Giờ reset ngày tại Việt Nam (mùa đông): GFT, The5ers & E8 cùng ở 05:00 sáng; riêng FTMO ở 06:00 sáng",
  },
  {
    value: "$4.000/ngày",
    label: "Trần lãi ngày mới trên tài khoản funded GFT các dòng challenge chính (nâng từ mức $3.000/ngày trước đây)",
  },
  {
    value: "max(Bal, Eq)",
    label: "Công thức sàn ngày chính thức của The5ers & GFT: khác hoàn toàn kiểu trừ khoản $ cố định của FTMO & E8 One/Pro",
  },
  {
    value: "4,8 vs. Flagged",
    label: "Trustpilot 12/2026: FTMO (4,8/5 · 59K+) và The5ers (4,8/5 · 46K+) dẫn đầu; GFT ~3,5/5; E8 Markets bị tạm ẩn điểm",
  },
];

const AUDIT_DELTA_ROWS = [
  {
    topic: "Công thức Daily Loss của The5ers",
    octDraft: "Ghi 'chưa công bố công thức sàn ngày' (Mâu thuẫn #1)",
    decVerified: "Xác nhận dùng max(Balance, Equity) tại 00:00 server (EET) trừ X%: chung họ công thức với Goat Funded Trader",
    status: "Đã giải mã",
  },
  {
    topic: "GFT: Cap lãi $4.000 & gói mới",
    octDraft: "Ghi $3.000/ngày trên funded; chưa có Instant Daily & 2-Step Premium",
    decVerified: "GFT nâng cap lãi funded lên $4.000/ngày (challenge chính); bổ sung 2-Step Premium (85% split) & Instant Daily (3% trailing khoá vốn gốc, rút sau 24h)",
    status: "Cập nhật mới",
  },
  {
    topic: "Giờ reset ngày tại Việt Nam",
    octDraft: "Đo 29/10/2026 khi Mỹ còn DST: GFT & E8 ở 04:00 VN; The5ers 05:00; FTMO 06:00",
    decVerified: "Từ 01/11/2026 Mỹ hết DST: GFT (UTC+2), E8 (UTC+2) và The5ers (EET UTC+2) đều reset 05:00 VN; FTMO (CET UTC+1) ở 06:00 VN",
    status: "Đã chuyển mùa",
  },
  {
    topic: "E8 Markets: Classic v.2, ELEV8 & trần VN",
    octDraft: "Chưa rõ ELEV8; tưởng Classic đã bỏ; chưa ghi nhận giới hạn KYC Việt Nam",
    decVerified: "ELEV8 đã ngừng; E8 Classic (v.2) quay lại với 4% static (tổng 5 dòng 1-Phase); Signature/Zero tối đa 4 payout; KYC VN trần $200K trên E8 One & hạn chế CME Futures",
    status: "Cập nhật 05/12",
  },
  {
    topic: "Uy tín chi trả & cảnh báo Trustpilot",
    octDraft: "Chưa đối chiếu hồ sơ đánh giá độc lập bên ngoài trang bán hàng",
    decVerified: "FTMO 4,8/5 (59K+ review), The5ers 4,8/5 (46K+ review), GFT ~3,5/5 (tranh chấp copy/VPN), E8 bị Trustpilot tạm ẩn điểm gỡ fake reviews (PropFirmMatch 4,8/5)",
    status: "Bổ sung 12/2026",
  },
];

const QUICK_COMPARE_ROWS = [
  {
    metric: "Các gói đang bán",
    gft: "2-Step Standard, 2-Step GOAT, 2-Step Premium, 1-Step, GOAT BLITZ, Pay Later + 7 gói Instant (gồm Instant Daily)",
    ftmo: "2-Step, 1-Step, Instant (+ Futures Growth / Pro)",
    the5ers: "High Stakes (New & Classic), Growth (Pro & Hyper), Bootcamp, Summer Plan (+ Futures)",
    e8: "E8 One, E8 Pro, E8 Classic (v.2), E8 Signature, E8 Zero (5 dòng 1-Phase SimFi™)",
  },
  {
    metric: "Mục tiêu lợi nhuận",
    gft: "2-Step: 10%/5% · GOAT: 8%/6% · Premium: 8%/5–6% · 1-Step: 10% · Blitz: 3% · Instant: không",
    ftmo: "2-Step: 10%/5% · 1-Step: 10% · Instant: không · Futures: $3K/$6K/$9K",
    the5ers: "HS: 10%/5% (New) hoặc 8%/5% (Classic) · Growth: 10% · Bootcamp: 6%x3",
    e8: "One: 6–21% (1,5x DD) · Pro: 8% · Classic v.2: 8% · Signature: 6% · Zero: 6–6,75%",
  },
  {
    metric: "Sàn ngày (Daily DD)",
    gft: "5% (2-Step), 3–5% (Premium), 3% (1-Step từ 01/08/2026, Blitz, Instant), $30 cố định (Goat $1)",
    ftmo: "5% (2-Step), 3% (1-Step, Instant) · Futures Growth eval: không",
    the5ers: "5% (HS 2,5K–25K), 4% (HS 50K–100K), 3% (Growth/Summer), 3% soft (Hyper/Bootcamp funded)",
    e8: "One: 3–9,2% (hard) · Pro: 2,5% (hard) · Classic v.2: 2% hoặc Không · Signature: 2% Daily Pause (soft)",
  },
  {
    metric: "Sàn tổng (Max Loss)",
    gft: "10% static (2-Step/Premium), 6% static (1-Step), 5% trailing (Blitz/HERO), 3% trailing khoá vốn gốc (Instant Daily)",
    ftmo: "2-Step: 10% static · 1-Step: 10% EOD trailing · Instant: 10% trailing balance (không reset)",
    the5ers: "HS: 10% static (8% ở 50K–100K) · Growth: 6% static · Bootcamp: 5%/4% · Futures: 4% EOD",
    e8: "One: 4–14% dynamic (khóa vốn gốc) · Pro: 6–10% static · Classic v.2: 4% static vĩnh viễn · Signature/Zero: 3–4% EOD",
  },
  {
    metric: "Công thức sàn ngày",
    gft: "max(Balance, Equity) tại 17:00 NY trừ X% (biên độ co giãn theo tài khoản)",
    ftmo: "Balance lúc 00:00 CET trừ (X% x vốn gốc) (khoản $ cố định suốt đời TK)",
    the5ers: "max(Balance, Equity) lúc 00:00 server (EET) trừ X% (đo trên equity)",
    e8: "One/Pro: Số dư đầu ngày trừ (X% x vốn gốc) · Classic v.2 (2%): trên max(Balance, Equity)",
  },
  {
    metric: "Ngày có lãi tối thiểu",
    gft: "3 ngày >=0,5% (4 ngày funded cho đơn từ 25–27/07/2026); Instant/Blitz 5–6 ngày",
    ftmo: "2-Step: 4 ngày giao dịch · 1-Step & Instant: không · Futures: 4–5 ngày theo P&L",
    the5ers: "High Stakes: 3 ngày >=0,5% · Pro Growth: 3 ngày · Hyper Growth & Bootcamp eval: không",
    e8: "Không yêu cầu ở giai đoạn challenge (Signature Performance cần 5 ngày >=0,3% giữa các payout)",
  },
  {
    metric: "Luật Consistency",
    gft: "2-Step & 1-Step: không · Blitz/HERO/Stride/Goat $1: 15% · Instant PRO: 20% · Pay Later: 20–30%",
    ftmo: "2-Step: không · 1-Step: 50% (từ 12/10/2026) · Instant: 30% · Futures: 40–50%",
    the5ers: "High Stakes & Growth: không · Summer Plan: 50% · Futures: 40%/lệnh",
    e8: "One Performance: 40% · Signature Performance: 35% · Pro: không (cap lãi 2%/ngày) · Zero eval: 40%",
  },
  {
    metric: "Chia lợi nhuận",
    gft: "80% mặc định (HERO & Stride 90%; add-on 100%)",
    ftmo: "2-Step: 80% -> 90% · 1-Step, Instant & Futures: 90%",
    the5ers: "High Stakes: 80% -> 100% · Pro Growth: 75% · Hyper/Bootcamp: khởi điểm 50%, scale lên 75–100%",
    e8: "80% mặc định; nâng 90%/100% là add-on trả phí",
  },
  {
    metric: "Chu kỳ & phí rút",
    gft: "14 ngày (Instant PREMIUM 14 ngày từ 21/09/2026) · Phí 3%, min $100",
    ftmo: "Từ ngày 14 kể từ lệnh đầu · Không thu phí rút, min $20 (bank) / $50 (crypto)",
    the5ers: "14 ngày sau funded, tiếp theo mỗi 2 tuần · Phí 3,5% (0% Hub Credits), min $150",
    e8: "One/Signature: on-demand · Pro/Zero: hằng ngày · E8 không thu phí, min $100",
  },
  {
    metric: "Giờ reset tại VN (12/2026)",
    gft: "05:00 sáng (17:00 EST / UTC+2) · Sang 04:00 từ 14/03/2027",
    ftmo: "06:00 sáng (00:00 CET / UTC+1) · Sang 05:00 từ 28/03/2027",
    the5ers: "05:00 sáng (00:00 EET / UTC+2) · Sang 04:00 từ 28/03/2027",
    e8: "05:00 sáng (00:00 server UTC+2) · Sang 04:00 từ 14/03/2027",
  },
  {
    metric: "Giao dịch tin tức",
    gft: "Được trade tin, nhưng lệnh mở/đóng trong +-5 phút quanh tin đỏ bị cap lãi 1%/lệnh",
    ftmo: "Eval & Swing miễn · Standard FTMO Account cấm +-2 phút quanh tin trọng yếu",
    the5ers: "Cấm đặt/khớp lệnh +-2 phút quanh tin high-impact (lãi bị trừ, lỗ tự chịu)",
    e8: "One Performance cấm +-5 phút · Signature, Pro, Zero tự do (cấm straddle/bắt surge)",
  },
  {
    metric: "Đòn bẩy (Leverage)",
    gft: "Eval FX 1:100 -> funded 1:50; indices/hàng hóa 1:20 -> 1:10; crypto 1:2",
    ftmo: "Standard 1:100 · Swing 1:30",
    the5ers: "1:100 (High Stakes, Summer) · 1:30 (Growth, Bootcamp)",
    e8: "FX 1:30 · Indices/kim loại/năng lượng 1:15 · Crypto 1:1",
  },
  {
    metric: "Nền tảng hỗ trợ",
    gft: "MT5, cTrader, TradeLocker, MatchTrader, Volumetrica",
    ftmo: "MT4, MT5, cTrader, TradingView",
    the5ers: "MT5 Hedge (+ Futures dùng contract riêng)",
    e8: "MT5, cTrader, TradeLocker, MatchTrader, E8 Terminal, Tradovate",
  },
  {
    metric: "Trustpilot (12/2026)",
    gft: "~3,5 / 5 (>1.000 đánh giá · tranh chấp copy/VPN khi rút tiền)",
    ftmo: "~4,8 / 5 (59.000+ đánh giá)",
    the5ers: "~4,8 / 5 (46.000+ đánh giá)",
    e8: "Bị Trustpilot tạm rút điểm & gắn cảnh báo fake reviews (PropFirmMatch 4,8/5)",
  },
];

const FOUR_MAX_LOSS_TYPES = [
  {
    type: "Static (Cố định từ vốn gốc)",
    formula: "Vốn ban đầu - X%",
    firms: "FTMO 2-Step, GFT 2-Step/Premium & 1-Step, The5ers High Stakes & Growth, E8 Classic (v.2) 4% vĩnh viễn, E8 Pro (trước payout 1)",
    note: "Dễ thở nhất: lãi không kéo sàn lên, càng lãi đệm càng dày",
  },
  {
    type: "Intraday Equity Trailing",
    formula: "Đỉnh equity (hoặc balance) trong ngày - X%",
    firms: "GFT GOAT BLITZ (5%), GFT Instant HERO (5%, khóa vốn gốc & reset sau payout), GFT Instant Daily (3%, khoá vốn gốc)",
    note: "Chặt nhất: chỉ một nhịp lãi nổi rồi quay đầu trong phiên cũng đủ đẩy sàn chạm lệnh",
  },
  {
    type: "Closed-Balance Trailing",
    formula: "Đỉnh balance đã đóng lệnh - X%",
    firms: "FTMO Instant (10%, real-time, không reset khi rút), E8 One Dynamic (4–14%, khóa ở vốn gốc)",
    note: "Chịu được swing khi lệnh đang lãi nổi, nhưng FTMO Instant không khóa sàn khi rút tiền",
  },
  {
    type: "End-of-Day (EOD) Trailing",
    formula: "Đỉnh balance/equity cuối ngày - X%",
    firms: "FTMO 1-Step (10%, reset khi rút), E8 Signature (3–4%, khóa ở vốn gốc/payout 1), E8 Zero (3%, không khóa), Goat $1 (6% EOD)",
    note: "Trong ngày giao dịch thoải mái, nhưng qua mốc chốt ngày là sàn nhích lên",
  },
];

const VN_RESET_ROWS = [
  {
    firm: "Goat Funded Trader",
    origin: "17:00 New York (17:00:01 bắt đầu ngày mới)",
    winterTz: "Server UTC+2 (NY đang EST = UTC-5)",
    winterVn: "05:00 sáng",
    summerVn: "04:00 sáng (từ 14/03/2027)",
    verify: "Đã đo thực tế MT5 GoatFunded-Server2 ngày 29/10/2026 (UTC+3 lúc NY còn EDT) -> lùi 1h sau 01/11/2026",
  },
  {
    firm: "The5ers",
    origin: "00:00 giờ server (EET)",
    winterTz: "EET = UTC+2 (từ 25/10/2026)",
    winterVn: "05:00 sáng",
    summerVn: "04:00 sáng (từ 28/03/2027)",
    verify: "Bảng Trading Hours (EET) trên trang asset-specifications của The5ers",
  },
  {
    firm: "E8 Markets",
    origin: "00:00 giờ server (đồng bộ 17:00 NY)",
    winterTz: "Server UTC+2 (mùa đông) / UTC+3 (mùa hè)",
    winterVn: "05:00 sáng",
    summerVn: "04:00 sáng (từ 14/03/2027)",
    verify: "Tài liệu Server Time E8 & Loss Level trên dashboard E8X",
  },
  {
    firm: "FTMO (CFD)",
    origin: "00:00 CE(S)T (Prague)",
    winterTz: "CET = UTC+1 (từ 25/10/2026)",
    winterVn: "06:00 sáng",
    summerVn: "05:00 sáng (từ 28/03/2027)",
    verify: "Dashboard Account MetriX & đồng hồ server MT4/MT5",
  },
];

const EIGHT_CONTRADICTIONS_ROWS = [
  {
    id: "#1",
    question: "The5ers tính sàn ngày theo công thức nào?",
    status: "Đã xác minh",
    finding: "Dùng max(Balance, Equity) tại 00:00 server (EET) trừ X% (5% cho HS <=25K, 4% cho HS 50K–100K, 3% cho Growth/Summer/Bootcamp funded). Đo vi phạm real-time trên equity.",
  },
  {
    id: "#2",
    question: "Trần vốn Hyper Growth ($4M hay $500K) và split khởi điểm (50% hay 75/25)?",
    status: "Đã xác minh",
    finding: "High Stakes trần $500.000 (split 80% -> 100%). Hyper Growth và Bootcamp scale tới $4.000.000 (Hyper Growth nhân đôi mỗi 10% lãi, khởi điểm 50% rồi lên 75%/90%/100%).",
  },
  {
    id: "#3",
    question: "The5ers có cho phép copy trading nội bộ giữa các tài khoản của chính mình?",
    status: "Đã xác minh",
    finding: "Được phép copy giữa các tài khoản của cùng một trader trong giới hạn trần vốn (trừ Bootcamp bắt buộc mỗi tài khoản một phương pháp). Cấm tuyệt đối copy từ người khác hoặc tín hiệu công cộng.",
  },
  {
    id: "#4",
    question: "Gói Instant Funding 'không evaluation' của The5ers còn bán không?",
    status: "Đã xác minh",
    finding: "Đã ngừng/chuyển hướng. Đường dẫn /instant-funding/ hiện chuyển sang Growth (1 bước). Không còn sản phẩm 0-step không thi.",
  },
  {
    id: "#5",
    question: "Server E8 Markets đã chuyển từ UTC+3 về UTC+2 chưa (04:00 hay 05:00 VN)?",
    status: "Đã xác minh",
    finding: "E8 dùng UTC+2 vào mùa đông (khớp 17:00 EST New York) và UTC+3 vào mùa hè. Từ đầu tháng 11/2026 đến 14/03/2027, mốc reset là 05:00 giờ Việt Nam.",
  },
  {
    id: "#6",
    question: "Preset mặc định của E8 One là 6%/3%/4% hay 9%/4%/6%?",
    status: "Đã xác minh",
    finding: "Cấu hình chuẩn hiển thị ở configurator là 9% target / 4% daily / 6% dynamic theo công thức cố định target = 1,5 x DD (mức 4% DD ứng với 6% target / 3% daily là tùy chọn thấp nhất). Ngoài ra E8 đã đưa trở lại E8 Classic (v.2) nâng tổng danh mục lên 5 gói 1-Phase.",
  },
  {
    id: "#7",
    question: "Chương trình scaling ELEV8 ($2,4M) của E8 Markets còn hiệu lực không?",
    status: "Đã xác minh",
    finding: "Đã ngừng (retired). E8 thay bằng việc bán thẳng size lớn tới $500.000/thị trường và cơ chế gộp tài khoản Performance.",
  },
  {
    id: "#8",
    question: "Cap lãi $4.000/ngày (trước là $3.000) của GFT có áp cho các gói Instant không, và giá sale cuối cùng là bao nhiêu?",
    status: "Chốt ở checkout",
    finding: "Cap $4.000/ngày ghi rõ trên nhóm 1-Step, 2-Step GOAT/Standard/Premium, 3-Step; riêng gói Instant Daily mới áp giới hạn rút 1%–3%/lần (các gói Instant cũ cap 6% hoặc 4% ở 5K). Luôn chụp lại điều khoản + giá sau mã giảm ngay trước khi trả tiền.",
  },
];

const DECISION_MATRIX_ROWS = [
  {
    profile: "Trader ưu tiên an toàn chi trả, đánh dài hạn, cần hoàn phí",
    pick: "FTMO 2-Step (10K–200K)",
    reason: "10% static DD, 5% daily cố định bằng USD (lãi nổi không kéo sàn), không consistency, hoàn phí ở payout 1, Trustpilot 4,8/5 trên 59K+ đánh giá.",
    watchout: "Mất tối thiểu 4 ngày giao dịch; tài khoản Standard cấm tin +-2 phút và cấm giữ qua kỳ nghỉ >2 giờ (chọn Swing nếu đánh tin/qua tuần).",
  },
  {
    profile: "Trader muốn phí vào cửa thấp nhưng vẫn cần uy tín tốt (size <=25K)",
    pick: "The5ers High Stakes (Classic 2,5K–25K)",
    reason: "Giá 5K chỉ $39, 25K $195; target 8%/5%, static DD 10%, không consistency, Trustpilot 4,8/5 (46K+ đánh giá), có lộ trình scale và lương cố định ở mốc cao.",
    watchout: "Nếu mua size 50K hoặc 100K, High Stakes bị siết daily xuống 4% và max loss xuống 8%. Cấm bulk trading (mở nhiều lệnh đồng loạt) và tin +-2 phút.",
  },
  {
    profile: "Trader ngân sách rất mỏng muốn đòn bẩy thử nghiệm (chấp nhận rủi ro đối tác cao hơn)",
    pick: "Goat Funded Trader 2-Step GOAT ($36–$263 sau mã)",
    reason: "Chi phí trên mỗi $1.000 Max DD thấp nhất bảng ($26,3/$1K DD ở 100K), sàn tổng static 10%, có Goat Guard cứu lần đầu chạm 2% floating.",
    watchout: "Cấm VPN/VPS/proxy từ 06/10/2026; tối thiểu giữ lệnh 1 phút; cap tin đỏ 1%; Trustpilot ~3,5/5 với nhiều tranh chấp từ chối payout vì cáo buộc copy/IP.",
  },
  {
    profile: "Trader 1-Step không thích daily DD cứng hoặc muốn chạy Martingale/Grid hợp lệ",
    pick: "E8 Classic (v.2) (4% Static) hoặc E8 Pro (Static + rút hằng ngày)",
    reason: "E8 Classic (v.2) giữ 4% static vĩnh viễn không buffer, không consistency; E8 không cấm tường minh Martingale/Grid trên Classic Markets.",
    watchout: "Trustpilot của E8 đang bị tạm ẩn điểm cảnh báo fake reviews. KYC VN bị giới hạn E8 One $200K và hạn chế CME Futures (Signature/Zero); E8 Pro cắt lãi vượt 2%/ngày.",
  },
  {
    profile: "Trader hay giữ lệnh ngắn dưới 60 giây hoặc muốn không bị luật consistency",
    pick: "The5ers Hyper Growth (1-Step) hoặc FTMO 2-Step",
    reason: "FTMO 2-Step không có consistency và không có sàn giữ lệnh 1 phút như GFT/E8; Hyper Growth dùng 3% Daily Pause (soft) và không yêu cầu ngày giao dịch tối thiểu.",
    watchout: "The5ers cấm tick scalping/HFT và split khởi điểm Hyper Growth bắt đầu từ 50% trước khi scale lên 75–100%.",
  },
];

const VERIFIED_SOURCES = [
  {
    firm: "Goat Funded Trader",
    primary: "help.goatfundedtrader.com (2-Step Standard/GOAT/Premium, 1-Step, Blitz, Instant Daily/HERO, Goat Guard, VPN Ban 06/10/2026)",
    verification: "Đo trực tiếp server MT5 GoatFunded-Server2 (29/10/2026) + kiểm lại cập nhật Daily Profit Cap $4.000, gói Instant Daily & Trustpilot (~3,5/5) ngày 05/12/2026",
  },
  {
    firm: "FTMO",
    primary: "ftmo.com/en (Trading Objectives 2-Step/1-Step/Instant, Futures Growth/Pro, Forbidden Practices, Premium Programme, Trading Update 08/10/2026)",
    verification: "Đối chiếu quy tắc reset rút thưởng Instant vs 1-Step, Consistency 50% (từ 12/10/2026) & Trustpilot 4,8/5 (59.000+ reviews) ngày 05/12/2026",
  },
  {
    firm: "The5ers",
    primary: "the5ers.com (/high-stakes/, /hyper-growth/, /bootcamp/, /summer-plan/, /futures/, /asset-specifications/, FAQ High Stakes 15/09/2026)",
    verification: "Xác nhận công thức daily loss max(Balance, Equity), siết 4%/8% ở 50K–100K, trần $4M Hyper Growth & Trustpilot 4,8/5 (46.000+ reviews) ngày 05/12/2026",
  },
  {
    firm: "E8 Markets",
    primary: "help.e8markets.com (E8 One, E8 Pro, E8 Classic v.2, E8 Signature, E8 Zero, Daily/Dynamic/EOD/Static Drawdown, Daily Pause, Server Time)",
    verification: "Xác nhận ELEV8 đã ngừng, bổ sung E8 Classic v.2, Signature/Zero tối đa 4 payout, trần VN $200K E8 One & Trustpilot bị tạm ẩn điểm ngày 05/12/2026",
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
    label: "The5ers HS <=25K (5%)",
    modelName: "The5ers · High Stakes (2,5K–25K)",
    dailyPct: 0.05,
    maxPct: 0.1,
    formulaType: "max_bal_eq",
    breachMode: "Hard breach (chấm dứt tài khoản ngay khi chạm trên equity; riêng Hyper Growth/Bootcamp funded là Soft Daily Pause 3%)",
    resetVnWinter: "05:00 sáng (00:00 EET / UTC+2)",
    resetVnSummer: "04:00 sáng (từ 28/03/2027)",
    note: "Mốc đầu ngày lấy max(Balance, Equity) lúc 00:00 EET. Nếu chuyển sang size 50K–100K, giới hạn tụt xuống 4% / 8%.",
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
    note: "Cạm bẫy kích thước: ở 50K và 100K, The5ers siết Daily xuống 4% và Max Loss xuống 8% static thay vì 5%/10%.",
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
          <div className="flex items-center gap-2">
            <Badge variant="outline" className="font-mono text-[10.5px] uppercase tracking-wider">
              Công cụ kiểm tra sàn ngày &amp; giờ Reset
            </Badge>
          </div>
          <h4 className="font-serif text-base sm:text-lg font-semibold text-foreground">
            Tính sàn ngày thực tế ($) và đệm an toàn từ Balance qua giờ Reset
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

export function PropFirm4WayPlaybook2026Article() {
  return (
    <BlogArticleShell
      sections={SECTIONS}
      themeColor="indigo"
      readTime="28 phút đọc"
    >
      {/* ------------------------------------------------------------ */}
      {/* 01. KIỂM TOÁN 10/2026 -> 12/2026                             */}
      {/* ------------------------------------------------------------ */}
      <ArticleSection
        id="kiem-toan-va-diem-sua-12-2026"
        title="Kiểm toán lại bản đồ 4 quỹ (10/2026 -> 12/2026): 5 điểm đã cập nhật & xác thực"
        subtitle="Rà soát toàn bộ số liệu 32 gói sản phẩm từ bản gốc tháng 10/2026 đến cập nhật 05/12/2026 về đồng hồ giờ Việt Nam mùa đông, công thức sàn ngày, gói mới và hồ sơ Trustpilot"
        icon={FileSearchIcon}
      >
        <ArticleEpigraph
          kicker="Bản chất pháp lý của cả 4 quỹ"
          quote="Mọi tài khoản của cả Goat Funded Trader, FTMO, The5ers và E8 Markets đều là tài khoản mô phỏng (simulated accounts). Thứ bạn mua không phải quyền quản lý tiền thật từ ngày đầu, mà là một hợp đồng đánh giá và chia lợi nhuận dựa trên kỷ luật tuân thủ bộ luật riêng của từng quỹ."
          author="Charterm Research Desk · Kiểm toán lại ngày 05/12/2026"
          date="Cập nhật từ bản gốc 16–29/10/2026"
          icon={AlertTriangleIcon}
        />

        <ArticleParagraph lead>
          Bài viết này kiểm toán và hệ thống hóa lại toàn bộ cẩm nang đối chiếu 4 quỹ prop CFD/Futures phổ biến nhất với trader Việt Nam gồm Goat Funded Trader (GFT), FTMO, The5ers và E8 Markets. Tài liệu nền được thu thập trực tiếp từ help centre và trang bán hàng gốc ngày 16/10/2026, đo giờ server MT5 ngày 29/10/2026, sau đó được kiểm chứng chéo lại toàn diện đến ngày 05/12/2026 khi cả Mỹ và châu Âu đã chuyển sang giờ tiêu chuẩn mùa đông.
        </ArticleParagraph>

        <ArticleParagraph>
          Quá trình kiểm chứng lại phát hiện các thay đổi và mảnh ghép quan trọng so với bản nháp tháng 10: công thức tính sàn ngày của The5ers thực chất đã rõ ràng (cùng họ max(Balance, Equity) với GFT), GFT nâng trần lãi ngày trên tài khoản funded lên $4.000 và bổ sung Instant Daily / 2-Step Premium, E8 Markets đưa trở lại E8 Classic (v.2) nâng danh mục lên 5 gói 1-Phase kèm giới hạn KYC Việt Nam $200K trên E8 One, đồng hồ reset giờ Việt Nam của GFT và E8 đã dịch về 05:00 sáng sau ngày 01/11/2026, và hồ sơ Trustpilot phân hóa rất mạnh khi đặt cạnh giá bán.
        </ArticleParagraph>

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

        <ArticleSubheading
          badge="1.1"
          title="Nhật ký kiểm toán: 5 điểm thay đổi từ tháng 10/2026 sang tháng 12/2026"
        />

        <ArticleCard className="p-0 overflow-hidden">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Hạng mục kiểm toán</Table.Head>
                <Table.Head>Bản gốc (16–29/10/2026)</Table.Head>
                <Table.Head>Xác thực lại (05/12/2026)</Table.Head>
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
          title="Luật prop firm phụ thuộc vào ngày mua tài khoản"
          icon={AlertTriangleIcon}
        >
          Nhiều quy định của FTMO (Consistency 50% trên 1-Step từ 12/10/2026), Goat Funded Trader (cấm VPN/VPS và min hold 1 phút từ 06/10/2026; giảm daily 1-Step từ 01/08/2026) và E8 Signature (điều chỉnh DD gói 150K từ 01/10/2026) chỉ áp dụng theo dấu thời gian kích hoạt đơn hàng. Trước khi bấm thanh toán, hãy chụp màn hình trang Checkout và Help Centre tại đúng thời điểm mua.
        </ArticleCallout>
      </ArticleSection>

      {/* ------------------------------------------------------------ */}
      {/* 02. SO SÁNH NHANH 4 QUỸ & 6 CÁI BẪY                          */}
      {/* ------------------------------------------------------------ */}
      <ArticleSection
        id="so-sanh-nhanh-4-quy"
        title="Bảng đối chiếu nhanh 4 quỹ trên 14 chỉ tiêu & 6 cái bẫy tốn tiền nhất"
        subtitle="Toàn cảnh 32 gói sản phẩm từ phí vào cửa, mục tiêu lợi nhuận, drawdown, consistency, giờ reset đến uy tín chi trả thực tế"
        icon={ScaleIcon}
      >
        <ArticleParagraph>
          Bảng dưới đây đặt 4 quỹ cạnh nhau trên cùng 14 tiêu chí vận hành. Đừng chỉ đọc dòng giá bán hay tỷ lệ chia lãi 80%–100%, vì thứ làm trader cháy tài khoản hoặc bị từ chối rút tiền nằm ở hàng công thức sàn ngày, kiểu trailing tổng, trần lợi nhuận theo ngày và điều khoản cấm công cụ.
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
          title="6 cái bẫy tốn tiền nhất trong 4 bộ luật này"
        />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          <ArticleCard className="p-4 space-y-1.5">
            <div className="font-serif font-semibold text-foreground">
              1. Nhầm giữa Static và 3 kiểu Trailing
            </div>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              GFT 2-Step, FTMO 2-Step và The5ers High Stakes giữ sàn cố định từ vốn gốc. Ngược lại, FTMO 1-Step trailing theo balance cuối ngày, FTMO Instant trailing real-time theo balance đóng lệnh và không reset khi rút, GFT Blitz/HERO kéo theo đỉnh equity trong ngày, còn E8 One trailing theo balance đã chốt nhưng khóa ở vốn gốc.
            </p>
          </ArticleCard>

          <ArticleCard className="p-4 space-y-1.5">
            <div className="font-serif font-semibold text-foreground">
              2. Hai họ công thức sàn ngày cho đệm lỗ khác hẳn nhau
            </div>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              GFT và The5ers lấy % của <code className="font-mono text-xs">max(Balance, Equity)</code> tại mốc reset: đang gồng lãi nổi qua giờ reset sẽ đẩy sàn ngày lên cao. FTMO và E8 trừ một khoản đô la cố định (X% vốn gốc) vào số dư đầu ngày nên lãi nổi không làm sàn nhích lên.
            </p>
          </ArticleCard>

          <ArticleCard className="p-4 space-y-1.5">
            <div className="font-serif font-semibold text-foreground">
              3. Ngày có lãi tối thiểu chặn kiểu &quot;một lệnh qua vòng&quot;
            </div>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              GFT yêu cầu 3 ngày đạt từ 0,5% trở lên (4 ngày funded với đơn từ 25–27/07/2026), FTMO 2-Step cần tối thiểu 4 ngày giao dịch, The5ers High Stakes cần 3 ngày từ 0,5%. Chỉ duy nhất E8 Markets, FTMO 1-Step/Instant và The5ers Hyper Growth không ép số ngày tối thiểu ở eval.
            </p>
          </ArticleCard>

          <ArticleCard className="p-4 space-y-1.5">
            <div className="font-serif font-semibold text-foreground">
              4. Consistency không làm cháy tài khoản nhưng khóa nút rút tiền
            </div>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              FTMO 1-Step áp 50%, FTMO Instant áp 30%, E8 One Performance 40%, E8 Signature 35%, GFT Blitz/HERO/Stride 15% và Instant PRO 20%. Vượt tỷ lệ này không bị đánh rớt, nhưng bạn buộc phải giao dịch thêm để pha loãng tỷ trọng ngày lãi lớn nhất trước khi được duyệt payout.
            </p>
          </ArticleCard>

          <ArticleCard className="p-4 space-y-1.5">
            <div className="font-serif font-semibold text-foreground">
              5. Trần lãi ngày và trần rút ở giai đoạn đầu
            </div>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              GFT áp trần lãi $4.000/ngày trên funded (nâng từ $3.000), giới hạn 2 lần rút đầu ở 6% vốn hoặc $10.000 (4% ở size 5K), và cap lãi 1%/lệnh quanh tin đỏ. E8 Pro xóa phần lãi vượt 2%/ngày và giữ lại 50% lợi nhuận làm buffer. E8 Signature chia bậc cap theo số lần rút.
            </p>
          </ArticleCard>

          <ArticleCard className="p-4 space-y-1.5">
            <div className="font-serif font-semibold text-foreground">
              6. Cấm chặt công cụ, IP và thao tác kỹ thuật
            </div>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              Từ 06/10/2026, GFT cấm mọi VPN/VPS/proxy khi đang giao dịch (chỉ châm chước lần đăng nhập đầu), cấm tuyệt đối hedging và martingale. FTMO cấm gap trading và giữ lệnh Standard qua kỳ nghỉ thị trường dài hơn 2 giờ. The5ers cấm bulk trading và giao dịch một chiều (one-sided bets).
            </p>
          </ArticleCard>
        </div>
      </ArticleSection>

      {/* ------------------------------------------------------------ */}
      {/* 03. CƠ CHẾ DRAWDOWN & SIMULATOR                              */}
      {/* ------------------------------------------------------------ */}
      <ArticleSection
        id="co-che-drawdown-song-con"
        title="Cơ chế Drawdown: 4 kiểu sàn tổng, 2 họ công thức sàn ngày & Bộ mô phỏng sống còn"
        subtitle="Phần quyết định tiền bạc mà các trang tổng hợp hay viết sai: phân biệt sàn ngày, sàn tổng, lỗ thả nổi và ngưỡng khóa vốn gốc"
        icon={CalculatorIcon}
      >
        <ArticleParagraph>
          Cả 4 quỹ đều dùng chung chữ &quot;drawdown&quot;, nhưng thực tế tài khoản của bạn bị giám sát đồng thời bởi ba thước đo độc lập: sàn ngày (Daily Loss), sàn tổng (Max Overall Loss) và trần lỗ thả nổi (như Goat Guard 2% trên GFT). Chỉ cần vi phạm một thước đo, tài khoản bị đóng ngay hoặc bị hạ tỷ lệ chia lãi.
        </ArticleParagraph>

        <ArticleSubheading
          badge="3.1"
          title="Bốn kiểu sàn tổng (Max Overall Loss) trên 32 gói sản phẩm"
        />

        <ArticleCard className="p-0 overflow-hidden">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Kiểu sàn tổng</Table.Head>
                <Table.Head>Công thức</Table.Head>
                <Table.Head>Quỹ và gói áp dụng</Table.Head>
                <Table.Head>Đặc điểm sống còn</Table.Head>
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
          Nhìn vào biểu đồ mô phỏng trên tài khoản $100.000, có hai bẫy cấu trúc trader thường bỏ qua. Thứ nhất, trailing theo đỉnh equity trong ngày (GFT BLITZ 5%, Instant HERO 5%) đẩy sàn lên ngay tại đỉnh giá chưa chốt: chỉ cần lệnh đang lãi +$6.500 quay đầu về $101.500 là tài khoản chạm ngưỡng cháy dù tổng tài khoản vẫn dương +$1.500. Thứ hai, FTMO Instant 10% không có cơ chế khóa sàn ở vốn gốc và cũng không reset sau khi rút thưởng: nếu chốt lên $111.000 (sàn lên $101.000) rồi rút $9.000, số dư còn $102.000 nhưng đệm sống sót chỉ còn đúng $1.000.
        </ArticleParagraph>

        <ArticleSubheading
          badge="3.2"
          title="Hai họ công thức sàn ngày: Khoản $ cố định vs. % của max(Balance, Equity)"
        />

        <ArticleParagraph>
          Sau khi kiểm chứng lại tài liệu chính thức của The5ers trong đợt cập nhật 12/2026, bức tranh sàn ngày của 4 quỹ chia gọn thành đúng hai họ công thức. GFT và The5ers cùng dùng chuẩn <code className="font-mono text-xs">max(Balance, Equity)</code> tại thời điểm reset rồi nhân với tỷ lệ phần trăm, trong khi FTMO và E8 Markets dùng một khoản đô la cố định tính trên vốn ban đầu trừ vào balance đầu ngày.
        </ArticleParagraph>

        <PropFourWayDailyFloorChart />

        <ArticleCallout
          variant="info"
          title="Vì sao GFT và The5ers bất lợi nếu bạn hay gồng lãi nổi qua giờ reset?"
          icon={BarChart3Icon}
        >
          Giả sử tài khoản $100.000 đang có Balance $105.000 và lệnh mở gồng lãi +$2.000 (Equity $107.000) đúng lúc 05:00 sáng giờ Việt Nam. Trên FTMO (5% cố định), sàn ngày là $105.000 - $5.000 = $100.000, giữ nguyên $5.000 đệm từ Balance. Trên GFT 2-Step Standard hoặc The5ers 5%, hệ thống lấy $107.000 x 95% = $101.650: nếu sáng hôm sau giá quay đầu làm bạn đóng lệnh hòa vốn ở $105.000, đệm lỗ ngày còn lại từ Balance chỉ còn $3.350 chứ không phải $5.250.
        </ArticleCallout>

        <ArticleImage
          src="/images/blog/ban-do-4-quy-prop-firm-2026-gft-ftmo-the5ers-e8-markets/co-che-4-kieu-drawdown-va-san-ngay.jpg"
          alt="Sơ đồ minh họa bốn hình thái sàn tổng drawdown trong quản trị rủi ro quỹ prop"
          caption="Hình học bốn kiểu sàn tổng: đường ngang cố định (Static), bậc thang cuối ngày (EOD), đường cong khóa trần tại vốn gốc (Locked Dynamic) và ranh giới đỉnh equity trong phiên (Intraday Trailing)."
        />

        <DailyFloorSimulator />
      </ArticleSection>

      {/* ------------------------------------------------------------ */}
      {/* 04. ĐỒNG HỒ RESET GIỜ VIỆT NAM                               */}
      {/* ------------------------------------------------------------ */}
      <ArticleSection
        id="dong-ho-reset-gio-viet-nam"
        title="Đồng hồ reset ngày theo giờ Việt Nam (mùa đông 12/2026) & Cửa sổ lệch DST tháng 3"
        subtitle="Đối chiếu bằng chứng đo thực tế MT5 từ cuối tháng 10/2026 sang trạng thái mùa đông chuẩn hóa sau ngày 01/11/2026"
        icon={ClockIcon}
      >
        <ArticleParagraph>
          Rất nhiều bài viết tiếng Việt ghi nhầm mốc reset ngày vì mặc định &quot;EST&quot; luôn là UTC-5 quanh năm. Thực tế, phần lớn quỹ dùng chữ EST để chỉ giờ địa phương New York (tự động nhảy EDT = UTC-4 vào mùa hè), trong khi châu Âu dùng CE(S)T hoặc EET theo lịch chuyển giờ riêng.
        </ArticleParagraph>

        <ArticleParagraph>
          Vào lúc 10:41 UTC ngày 29/10/2026, kiểm tra trực tiếp hàm <code className="font-mono text-xs">get_time_information</code> trên terminal MT5 <code className="font-mono text-xs">GoatFunded-Server2</code> cho thấy giờ server là 13:41 (tức UTC+3, khi Mỹ vẫn còn EDT còn châu Âu đã về giờ đông ngày 25/10/2026). Từ ngày 01/11/2026, khi Mỹ kết thúc DST và lùi 1 tiếng, server của Goat Funded Trader và E8 Markets cùng lùi về UTC+2. Như vậy tại thời điểm tháng 12/2026, ba quỹ GFT, The5ers và E8 cùng reset lúc 05:00 sáng giờ Việt Nam, riêng FTMO reset lúc 06:00 sáng.
        </ArticleParagraph>

        <ArticleCard className="p-0 overflow-hidden">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Quỹ</Table.Head>
                <Table.Head>Mốc gốc</Table.Head>
                <Table.Head>Múi giờ mùa đông (12/2026)</Table.Head>
                <Table.Head>Giờ VN hiện tại</Table.Head>
                <Table.Head>Giờ VN mùa hè 2027</Table.Head>
                <Table.Head>Cách tự kiểm chứng</Table.Head>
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
          title="Cảnh báo cửa sổ lệch pha 2 tuần vào tháng 3 hàng năm"
          icon={ClockIcon}
        >
          Mỹ vào giờ mùa hè sớm hơn châu Âu 2 tuần (năm 2027 là từ Chủ nhật 14/03 đến Chủ nhật 28/03). Trong đúng 14 ngày này, nhóm đồng bộ theo New York (GFT và E8) nhảy sang reset lúc 04:00 sáng giờ Việt Nam, trong khi The5ers vẫn giữ 05:00 sáng và FTMO vẫn giữ 06:00 sáng. Nếu bạn dùng chung một bot cắt lệnh qua đêm cho cả 4 quỹ, hãy kiểm tra lại giờ server ngay trên dashboard vào thứ Hai 15/03/2027.
        </ArticleCallout>

        <ArticleImage
          src="/images/blog/ban-do-4-quy-prop-firm-2026-gft-ftmo-the5ers-e8-markets/dong-ho-reset-dst-4-quy-gio-viet-nam.jpg"
          alt="Sơ đồ đồng hồ đồng bộ giờ reset của bốn quỹ prop firm theo múi giờ Việt Nam"
          caption="Đồng bộ mốc reset mùa đông (05/12/2026): GFT, The5ers và E8 cùng hội tụ tại 05:00 sáng giờ Việt Nam; FTMO theo múi CET lùi sau 1 tiếng ở mốc 06:00 sáng."
        />
      </ArticleSection>

      {/* ------------------------------------------------------------ */}
      {/* 05. HỒ SƠ CHI TIẾT FTMO & THE5ERS                            */}
      {/* ------------------------------------------------------------ */}
      <ArticleSection
        id="ho-so-ftmo-va-the5ers"
        title="Hồ sơ chi tiết FTMO & The5ers: Đa dòng CFD/Futures, Premium Prime/Supreme & bẫy 50K–100K"
        subtitle="Hai quỹ có tuổi đời và điểm số Trustpilot cao nhất thị trường, nhưng vẫn ẩn chứa các thay đổi theo cỡ tài khoản và loại lệnh"
        icon={ShieldCheckIcon}
      >
        <ArticleSubheading
          badge="5.1"
          title="FTMO: 3 gói CFD, 2 gói Futures & hệ sinh thái Premium"
        />

        <ArticleParagraph>
          FTMO vận hành ba dòng CFD một lần phí (2-Step từ €89 cho 10K đến €1.080 cho 200K; 1-Step từ €79 đến €999; Instant Account từ €169 cho 5K đến €2.999 cho 100K) và hai gói thuê bao FTMO Futures (Growth $119–$229/tháng; Pro $139–$269/tháng cho size 50K–150K). Điểm khác biệt tài chính lớn nhất là chỉ gói 2-Step được hoàn lại phí thi ở lần rút thưởng đầu tiên; 1-Step và Instant không hoàn phí.
        </ArticleParagraph>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          <ArticleCard className="p-4 space-y-2">
            <div className="font-serif font-semibold text-foreground">
              Khác biệt vận hành giữa FTMO 2-Step, 1-Step &amp; Instant
            </div>
            <ul className="text-xs sm:text-sm text-muted-foreground space-y-1.5 list-disc pl-4">
              <li>
                <strong className="text-foreground">2-Step:</strong> Target 10%/5%, daily 5% cố định, max loss 10% static, tối thiểu 4 ngày giao dịch, không có luật consistency, split 80% lên 90%.
              </li>
              <li>
                <strong className="text-foreground">1-Step:</strong> Target 10%, daily 3% cố định, max loss 10% EOD trailing (reset hoàn toàn về 90% vốn gốc khi rút Reward và nhận tài khoản mới), split 90%. Áp luật Consistency 50% từ 09:00 ngày 12/10/2026 thay cho Best Day Rule.
              </li>
              <li>
                <strong className="text-foreground">Instant:</strong> Không có target, daily 3%, max loss 10% trailing real-time theo balance đóng lệnh và không reset khi rút tiền, Consistency 30%, split 90%.
              </li>
            </ul>
          </ArticleCard>

          <ArticleCard className="p-4 space-y-2">
            <div className="font-serif font-semibold text-foreground">
              Luật cấm trên FTMO Account Standard &amp; lộ trình Premium
            </div>
            <ul className="text-xs sm:text-sm text-muted-foreground space-y-1.5 list-disc pl-4">
              <li>
                <strong className="text-foreground">Tin tức &amp; kỳ nghỉ:</strong> Giai đoạn Challenge/Verification và tài khoản Swing (đòn bẩy 1:30) được miễn hoàn toàn. Trên FTMO Account Standard (1:100), cấm mở/đóng/khớp SL-TP trong +-2 phút quanh tin trọng yếu (Fed, NFP, CPI, lãi suất...) và cấm giữ lệnh qua kỳ nghỉ thị trường dài hơn 2 giờ.
              </li>
              <li>
                <strong className="text-foreground">Công nghệ &amp; lệnh:</strong> Giới hạn 2.000 server request/ngày, cấm gap trading và cấm chia lãi nhân tạo qua nhiều ngày để né Consistency.
              </li>
              <li>
                <strong className="text-foreground">Premium Programme:</strong> Đạt Prime nâng trần vốn từ $400K lên $600K, split 90% và miễn phí thi lại. Lên Supreme ($1M) được bỏ luôn Max Daily Loss và rút tức thì; cao nhất là hợp đồng Quantlane tại Prague.
              </li>
            </ul>
          </ArticleCard>
        </div>

        <ArticleSubheading
          badge="5.2"
          title="The5ers: High Stakes, Hyper Growth, Bootcamp & cái bẫy thông số ở size 50K–100K"
        />

        <ArticleParagraph>
          The5ers phân phối bốn dòng sản phẩm CFD chính trên nền tảng MT5 Hedge gồm High Stakes (2 bước, từ $19 đến $455), Growth (Pro Growth $52–$329 và Hyper Growth $260–$850), Bootcamp (3 bước, đóng phí hai chặng $22+$50 đến $225+$350) và Summer Plan, cùng mảng Futures (Day Trade và Swing 25K/50K). Với trader Việt Nam, The5ers có hai chi tiết dễ nhầm nhất: một là ngưỡng daily/max loss của High Stakes thay đổi theo cỡ tài khoản, hai là sự khác biệt giữa tài khoản bị chấm dứt vĩnh viễn và tài khoản chỉ bị tạm dừng trong ngày.
        </ArticleParagraph>

        <ArticleCard className="p-0 overflow-hidden">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Gói The5ers</Table.Head>
                <Table.Head>Mục tiêu</Table.Head>
                <Table.Head>Daily Limit</Table.Head>
                <Table.Head>Max Loss</Table.Head>
                <Table.Head>Hậu quả chạm Daily</Table.Head>
                <Table.Head>Trần Scale &amp; Split</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              <Table.Row>
                <Table.Cell className="font-semibold text-foreground">High Stakes (2,5K–25K)</Table.Cell>
                <Table.Cell className="text-xs">10%/5% (New) · 8%/5% (Classic)</Table.Cell>
                <Table.Cell className="font-mono text-xs">5%</Table.Cell>
                <Table.Cell className="font-mono text-xs">10% static</Table.Cell>
                <Table.Cell className="text-xs text-rose-600 dark:text-rose-400">Chấm dứt tài khoản ngay</Table.Cell>
                <Table.Cell className="text-xs">$500K · 80% -&gt; 100% + lương</Table.Cell>
              </Table.Row>
              <Table.Row>
                <Table.Cell className="font-semibold text-foreground">High Stakes (50K &amp; 100K)</Table.Cell>
                <Table.Cell className="text-xs">10%/5% (New) · 8%/5% (Classic)</Table.Cell>
                <Table.Cell className="font-mono text-xs font-semibold text-amber-600 dark:text-amber-400">4%</Table.Cell>
                <Table.Cell className="font-mono text-xs font-semibold text-amber-600 dark:text-amber-400">8% static</Table.Cell>
                <Table.Cell className="text-xs text-rose-600 dark:text-rose-400">Chấm dứt tài khoản ngay</Table.Cell>
                <Table.Cell className="text-xs">Cap payout Pro: $3K (50K) / $4K (100K)</Table.Cell>
              </Table.Row>
              <Table.Row>
                <Table.Cell className="font-semibold text-foreground">Pro Growth (1-Step)</Table.Cell>
                <Table.Cell className="text-xs">10% (3 ngày có lãi)</Table.Cell>
                <Table.Cell className="font-mono text-xs">3%</Table.Cell>
                <Table.Cell className="font-mono text-xs">6% static</Table.Cell>
                <Table.Cell className="text-xs text-rose-600 dark:text-rose-400">Chấm dứt tài khoản ngay</Table.Cell>
                <Table.Cell className="text-xs">$500K · 75/25 (đòn bẩy 1:30)</Table.Cell>
              </Table.Row>
              <Table.Row>
                <Table.Cell className="font-semibold text-foreground">Hyper Growth (1-Step)</Table.Cell>
                <Table.Cell className="text-xs">10% (không min ngày)</Table.Cell>
                <Table.Cell className="font-mono text-xs">3%</Table.Cell>
                <Table.Cell className="font-mono text-xs">6% static</Table.Cell>
                <Table.Cell className="text-xs text-emerald-600 dark:text-emerald-400">Soft Daily Pause tới ngày mai</Table.Cell>
                <Table.Cell className="text-xs">$4M (nhân đôi mỗi +10%) · 50% -&gt; 100%</Table.Cell>
              </Table.Row>
              <Table.Row>
                <Table.Cell className="font-semibold text-foreground">Bootcamp (3-Step)</Table.Cell>
                <Table.Cell className="text-xs">6% x 3 bước</Table.Cell>
                <Table.Cell className="font-mono text-xs">Eval: 0 · Funded: 3%</Table.Cell>
                <Table.Cell className="font-mono text-xs">5% eval / 4% funded</Table.Cell>
                <Table.Cell className="text-xs text-emerald-600 dark:text-emerald-400">Funded: đóng lệnh, tạm dừng ngày</Table.Cell>
                <Table.Cell className="text-xs">$4M (mỗi +5%) · Bắt buộc SL 100% lệnh</Table.Cell>
              </Table.Row>
            </Table.Body>
          </Table>
        </ArticleCard>

        <ArticleParagraph>
          Về chi phí và điều khoản ẩn: The5ers thu phí $4/lot round-trip cho Forex, miễn phí commission cho indices, đòn bẩy hàng hóa 1:5 và tính swap x10 với commodities hoặc x3 với indices qua cuối tuần. Rút tiền tối thiểu $150, mất phí xử lý 3,5% qua Rise/Crypto/Bank (crypto trần $1.500/lần; chỉ Hub Credits mua tài khoản mới được miễn phí). Đặc biệt, The5ers cấm đặt/khớp lệnh trong +-2 phút quanh tin high-impact (lãi bị trừ, lỗ giữ nguyên), cấm mở nhiều lệnh hàng loạt (bulk trading) và cấm chiến lược chỉ đánh một chiều (one-sided bets).
        </ArticleParagraph>
      </ArticleSection>

      {/* ------------------------------------------------------------ */}
      {/* 06. HỒ SƠ CHI TIẾT GFT & E8 MARKETS                          */}
      {/* ------------------------------------------------------------ */}
      <ArticleSection
        id="ho-so-gft-va-e8-markets"
        title="Hồ sơ chi tiết Goat Funded Trader & E8 Markets: Cap lãi $4.000, cấm VPN, SimFi™ 1-Phase"
        subtitle="Hai quỹ có giá vào cửa linh hoạt hoặc nhiều tùy biến nhất, nhưng đi kèm mật độ quy tắc kỹ thuật dày đặc ở giai đoạn rút thưởng"
        icon={LayersIcon}
      >
        <ArticleSubheading
          badge="6.1"
          title="Goat Funded Trader: 13 model (thêm 2-Step Premium & Instant Daily), Goat Guard 2%, trần lãi $4.000 & lệnh cấm VPN"
        />

        <ArticleParagraph>
          Sau khi ngừng bán 2-Step PRO (13/06/2026) và 3-Step (12/08/2026), Goat Funded Trader vẫn là quỹ nhiều model nhất trong bốn cái tên: 2-Step Standard, 2-Step GOAT, 2-Step Premium (mới bổ sung với split mặc định 85%, tuỳ chọn Step 2 5%/6% và Daily DD 3%/4%/5%), 1-Step, GOAT BLITZ, Pay Later và 7 gói Instant (Instant Daily, GOAT, PREMIUM, PRO, HERO, Goat Stride, Goat $1 — riêng Goat $1 giới hạn tối đa 1 tài khoản/user). Đặc biệt, gói Instant Daily mới mở cuối 2026 dùng trailing 3% khoá ở vốn gốc, 1% trần lỗ thả nổi, bỏ yêu cầu số ngày tối thiểu/consistency và cho rút đầu sau 24 giờ (1%–3%/lần, split 60%→80%, hiệu lực 30 ngày).
        </ArticleParagraph>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          <ArticleCard className="p-4 space-y-2">
            <div className="font-serif font-semibold text-foreground">
              Cập nhật quan trọng 10–12/2026 trên GFT
            </div>
            <ul className="text-xs sm:text-sm text-muted-foreground space-y-1.5 list-disc pl-4">
              <li>
                <strong className="text-foreground">Daily Profit Cap nâng lên $4.000/ngày:</strong> Áp dụng cho tài khoản funded các dòng challenge chính (1-Step, 2-Step GOAT/Standard, 3-Step), thay thế mức $3.000 cũ. Vượt ngưỡng không bị đánh rớt, hệ thống chỉ trừ phần dôi khi kiểm toán.
              </li>
              <li>
                <strong className="text-foreground">Goat Guard vs. Breach thẳng:</strong> Trên các gói challenge tiêu chuẩn, nếu tổng lỗ thả nổi chạm 2% vốn gốc, lần 1 Goat Guard hạ split xuống 50% thay vì khóa tài khoản; lần 2 mới đóng vĩnh viễn. Nhưng trên Instant, Blitz và Pay Later, chạm 1–2% floating loss là breach thẳng.
              </li>
              <li>
                <strong className="text-foreground">Trần 2 payout đầu &amp; phí rút:</strong> Giới hạn 6% vốn gốc hoặc $10.000 lấy số nhỏ hơn (4% với size 5K mua từ 25/07/2026 trở đi), rút tối thiểu $100, phí rút 3%, chu kỳ 14 ngày.
              </li>
            </ul>
          </ArticleCard>

          <ArticleCard className="p-4 space-y-2">
            <div className="font-serif font-semibold text-foreground">
              Bộ lọc kỹ thuật dễ làm trader Việt mất payout oan
            </div>
            <ul className="text-xs sm:text-sm text-muted-foreground space-y-1.5 list-disc pl-4">
              <li>
                <strong className="text-foreground">Cấm VPN/VPS/Proxy từ 06/10/2026:</strong> Vi phạm khi đang giao dịch dẫn đến khóa tài khoản và hủy payout (chỉ châm chước VPN ở lần đăng nhập đầu tiên). Trùng IP hoặc trùng ví nhận tiền với người khác cũng bị breach.
              </li>
              <li>
                <strong className="text-foreground">Min holding time &amp; News:</strong> Đơn mua từ 06/10/2026 giữ tối thiểu 1 phút (trước đó 2 phút); lệnh ngắn hơn bị xóa lãi, giữ lỗ. Tin đỏ +-5 phút bị cap lãi 1%/lệnh.
              </li>
              <li>
                <strong className="text-foreground">Đòn bẩy tụt nửa khi lên Funded:</strong> Eval FX 1:100 rớt còn 1:50; indices/hàng hóa 1:20 rớt còn 1:10. Cấm tuyệt đối hedging, martingale, grid-recovery và EA bên thứ ba (chỉ dùng GOAT Trade Copier đám mây $2/tháng).
              </li>
            </ul>
          </ArticleCard>
        </div>

        <ArticleSubheading
          badge="6.2"
          title="E8 Markets: Hệ sinh thái 5 gói SimFi™ 1-Phase (thêm Classic v.2) & Hạn mức Việt Nam $200K"
        />

        <ArticleParagraph>
          Mọi bài đánh giá trên mạng vẫn nhắc đến E8 Classic 2-Step (8%/5%) hoặc chương trình scaling ELEV8 $2,4M đều đã lỗi thời. E8 Markets đã chuyển toàn bộ danh mục hiện hành sang năm gói một bước thuộc hệ SimFi™: E8 One (tự cấu hình tỷ lệ <code className="font-mono text-xs">target = 1,5 x DD</code>, cấu hình chuẩn là 9% target / 4% daily / 6% dynamic), E8 Pro (8% target / 2,5% daily / 6–10% static), E8 Classic (v.2) (8% target / 4% static vĩnh viễn / chọn 2% Daily trên max(Balance, Equity) hoặc Không Daily DD, không consistency, rút hằng ngày), E8 Signature (6% target / 3–4% EOD dynamic / 2% Daily Pause soft) và E8 Zero (Futures, 6–6,75% target / 3% EOD dynamic không khóa ở eval).
        </ArticleParagraph>

        <ArticleCard className="p-4 space-y-2.5">
          <div className="font-serif font-semibold text-foreground">
            Bốn điểm vận hành đặc trưng chỉ có ở E8 Markets (kiểm chứng 05/12/2026)
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs sm:text-sm text-muted-foreground leading-relaxed">
            <p>
              <strong className="text-foreground">1. Cơ chế khóa sàn &amp; giữ buffer của E8 Pro / One / Classic v.2:</strong> E8 One cho rút on-demand từ ngày thứ 3 nếu best day &lt;= 40% và lãi ròng &gt; 50% daily DD, nhưng không reset loss level khi rút. E8 Pro rút hằng ngày (min 1% vốn gốc), trả 50% tiền mặt và giữ 50% làm đệm, đồng thời nhảy sàn static lên đúng vốn gốc sau lần rút đầu và cắt sạch lãi vượt 2%/ngày trong khung 00:00–01:00 server. Riêng E8 Classic (v.2) giữ 4% static vĩnh viễn, rút hằng ngày min $100 net không buffer.
            </p>
            <p>
              <strong className="text-foreground">2. Daily Pause (soft) &amp; trần 4 payout ở Signature / Zero:</strong> Giai đoạn Performance của Signature dùng 2% Daily Pause (tạm ngưng đến 00:00 server nếu chạm, không mất tài khoản), buộc tự đóng mọi vị thế lúc 23:00 server và yêu cầu 5 ngày đạt &gt;=0,3% từ payout 2. Cả E8 Signature lẫn E8 Zero (đơn từ 01/10/2026) đều áp trần tối đa 4 payout/tài khoản trước khi cấp challenge miễn phí cùng size.
            </p>
            <p>
              <strong className="text-foreground">3. Cho phép Martingale nhưng bóp chặt volume &amp; tần suất:</strong> E8 là quỹ hiếm hoi không cấm Martingale/Grid trên Classic Markets và cho phép dùng EA bên thứ ba (miễn mỗi người một chiến lược). Đổi lại, tối đa 50 lot/lệnh (chỉ 20 lot với XAUUSD), trần 100 lệnh mở cùng lúc, không quá 50% số lệnh giữ dưới 1 phút và tối đa 2.000 lệnh/request mỗi ngày.
            </p>
            <p>
              <strong className="text-foreground">4. Trần phân bổ hộ gia đình &amp; giới hạn KYC Việt Nam:</strong> Toàn cầu tối đa $500.000/market cho E8 One &amp; Pro (tổng $3,9M tính theo hộ gia đình/IP). Tuy nhiên, tài khoản KYC Việt Nam bị giới hạn E8 One tối đa $200.000 (size $400K/$500K bị khoá) và mảng CME Futures (Signature/Zero) có Việt Nam trong danh sách hạn chế.
            </p>
          </div>
        </ArticleCard>
      </ArticleSection>

      {/* ------------------------------------------------------------ */}
      {/* 07. RỦI RO ĐỐI TÁC & TRUSTPILOT                              */}
      {/* ------------------------------------------------------------ */}
      <ArticleSection
        id="rui-ro-doi-tac-va-trustpilot"
        title="Kiểm toán rủi ro đối tác & Trustpilot 12/2026: Khoảng cách giữa giá rẻ và uy tín chi trả"
        subtitle="Chuẩn hóa phí thi trên mỗi $1.000 vốn chịu lỗ thực tế và đặt cạnh hồ sơ Trustpilot của từng quỹ"
        icon={ShieldAlertIcon}
      >
        <ArticleParagraph>
          Sai lầm phổ biến nhất của người mới là chia phí thi cho vốn danh nghĩa $100.000 rồi kết luận gói nào rẻ nhất. Trên thực tế, bạn không được phép thua $100.000 mà chỉ được phép thua phần Max Drawdown ($6.000 đến $10.000 tùy gói). Khi quy đổi phí vào cửa về đơn vị giá mua cho mỗi $1.000 sức chịu lỗ ban đầu và ghép với lịch sử Trustpilot tính đến 12/2026, thứ hạng hấp dẫn thay đổi hoàn toàn.
        </ArticleParagraph>

        <PropFourWayCostAndTrustChart />

        <ArticleCard className="p-0 overflow-hidden">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Quỹ</Table.Head>
                <Table.Head>Điểm Trustpilot (12/2026)</Table.Head>
                <Table.Head>Độ ổn định chi trả</Table.Head>
                <Table.Head>Điểm rủi ro đối tác cần lưu ý</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              <Table.Row>
                <Table.Cell className="font-semibold text-foreground">FTMO</Table.Cell>
                <Table.Cell className="font-mono text-xs text-emerald-600 dark:text-emerald-400">
                  ~4,8 / 5 (59.000+ đánh giá)
                </Table.Cell>
                <Table.Cell className="text-xs sm:text-sm">Chuẩn mực cao nhất ngành</Table.Cell>
                <Table.Cell className="text-xs sm:text-sm text-muted-foreground">
                  Duyệt 1–2 ngày làm việc, không phí rút, hoàn phí 2-Step. Rủi ro chính nằm ở việc tự phạm lỗi Standard News +-2p hoặc giữ qua kỳ nghỉ &gt;2h.
                </Table.Cell>
              </Table.Row>
              <Table.Row>
                <Table.Cell className="font-semibold text-foreground">The5ers</Table.Cell>
                <Table.Cell className="font-mono text-xs text-emerald-600 dark:text-emerald-400">
                  ~4,8 / 5 (46.000+ đánh giá)
                </Table.Cell>
                <Table.Cell className="text-xs sm:text-sm">Rất cao (hoạt động từ 2016)</Table.Cell>
                <Table.Cell className="text-xs sm:text-sm text-muted-foreground">
                  Phí rút 3,5% và duyệt 24–48h làm việc. Cần tránh tuyệt đối bulk trading, one-sided bets và tin +-2 phút.
                </Table.Cell>
              </Table.Row>
              <Table.Row>
                <Table.Cell className="font-semibold text-foreground">Goat Funded Trader</Table.Cell>
                <Table.Cell className="font-mono text-xs text-amber-600 dark:text-amber-400">
                  ~3,5 / 5 (&gt;1.000 đánh giá · trung bình)
                </Table.Cell>
                <Table.Cell className="text-xs sm:text-sm">Phân hóa mạnh</Table.Cell>
                <Table.Cell className="text-xs sm:text-sm text-muted-foreground">
                  Giá thi rẻ và nhiều người vẫn nhận payout sau ~1–2 ngày, nhưng tỷ lệ phàn nàn trên Trustpilot/Reddit khá cao về việc khóa tài khoản khi rút tiền với lý do copy nhóm, VPN/VPS hoặc trùng IP/ví.
                </Table.Cell>
              </Table.Row>
              <Table.Row>
                <Table.Cell className="font-semibold text-foreground">E8 Markets</Table.Cell>
                <Table.Cell className="font-mono text-xs text-rose-600 dark:text-rose-400">
                  Bị Trustpilot tạm ẩn điểm cảnh báo
                </Table.Cell>
                <Table.Cell className="text-xs sm:text-sm">Tranh cãi về điều khoản</Table.Cell>
                <Table.Cell className="text-xs sm:text-sm text-muted-foreground">
                  Trustpilot (3.311 reviews) gắn thông báo vi phạm hướng dẫn do gỡ đánh giá giả mạo; bù lại PropFirmMatch giữ mức 4,79–4,8/5. Cộng đồng hay tranh luận quanh buffer 50/50, ép risk 1% (de-risking) và hạn mức VN.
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
        title="Giải quyết 8 mâu thuẫn từng bỏ ngỏ: 6 điểm đã có câu trả lời chính thức, 2 điểm chốt ở checkout"
        subtitle="Khép lại toàn bộ danh sách câu hỏi support từ bản ghi tháng 10/2026 bằng dữ liệu xác thực 12/2026"
        icon={CheckCircle2Icon}
      >
        <ArticleParagraph>
          Trong bản tổng hợp ngày 29/10/2026, có 8 điểm mâu thuẫn giữa trang bán hàng, bài blog và help centre của bốn quỹ được đánh dấu cần hỏi support. Sau khi đối chiếu lại toàn bộ tài liệu chính thức vào tháng 12/2026, 7 mục lớn đã có câu trả lời rõ ràng (trong đó 6 mục đã đóng hoàn toàn và mục #8 còn nhánh riêng cho các gói Instant và giá khuyến mãi tại thời điểm bấm mua).
        </ArticleParagraph>

        <ArticleCard className="p-0 overflow-hidden">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Mục</Table.Head>
                <Table.Head>Mâu thuẫn ban đầu (10/2026)</Table.Head>
                <Table.Head>Kết luận xác thực (12/2026)</Table.Head>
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
        title="Ma trận chọn quỹ theo phong cách giao dịch & Hệ thống nguồn kiểm chứng (10/2026 – 12/2026)"
        subtitle="Không có quỹ nào tốt nhất cho mọi người: chỉ có bộ luật drawdown và giới hạn kỹ thuật khớp hoặc khắc với thói quen vào lệnh của bạn"
        icon={CompassIcon}
      >
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <ArticlePillarCard
            pillarNumber={1}
            title="Chọn công thức sàn trước khi nhìn phí thi"
            badgeColor="indigo"
          >
            Nếu hay gồng lệnh qua 05:00 sáng hoặc giữ swing nhiều ngày, ưu tiên FTMO 2-Step (sàn tổng Static, sàn ngày trừ $ cố định không kéo theo lãi nổi). Tránh các gói Intraday Equity Trailing như GFT BLITZ hoặc Instant HERO.
          </ArticlePillarCard>

          <ArticlePillarCard
            pillarNumber={2}
            title="Đọc kỹ ngưỡng chặn kỹ thuật theo phong cách"
            badgeColor="amber"
          >
            Scalper giữ lệnh dưới 1 phút không hợp với GFT (bị xóa lãi &lt;1 phút) hay E8 (&gt;50% lệnh &lt;1 phút). Người đánh tin mạnh cần chọn FTMO Swing hoặc tránh nhóm standard/performance của FTMO, The5ers và E8 One.
          </ArticlePillarCard>

          <ArticlePillarCard
            pillarNumber={3}
            title="Định giá rủi ro đối tác vào chi phí vốn"
            badgeColor="emerald"
          >
            Mức chênh $100–$150 phí thi ở tài khoản $100K nhỏ hơn rất nhiều so với rủi ro bị từ chối một lần payout $3.000–$5.000. Với vốn chủ lực để scale dài hạn, FTMO (4,8/5) và The5ers (4,7–4,8/5) vẫn giữ biên an toàn cao nhất.
          </ArticlePillarCard>
        </div>

        <ArticleSubheading
          badge="9.1"
          title="Ma trận khuyến nghị theo chân dung trader"
        />

        <ArticleCard className="p-0 overflow-hidden">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Chân dung trader</Table.Head>
                <Table.Head>Lựa chọn phù hợp</Table.Head>
                <Table.Head>Lý do cốt lõi</Table.Head>
                <Table.Head>Điều kiện phải canh chừng</Table.Head>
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
          quote="Thứ quyết định bạn sống hay chết trên tài khoản quỹ không phải target 8% hay 10%, mà là việc sàn ngày có bị kéo theo lãi thả nổi lúc 05:00 sáng hay không, sàn tổng có dừng lại khi chạm vốn gốc hay không, và đến ngày rút tiền thì bộ phận rủi ro có chấp nhận cách bạn đã giao dịch hay không."
          context="Charterm Research Desk · Tổng kết kiểm toán 4 quỹ Prop Firm 12/2026"
        />

        <ArticleSubheading
          badge="9.2"
          title="Hệ thống nguồn tham chiếu & kiểm chứng"
        />

        <ArticleCard className="p-0 overflow-hidden">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Quỹ</Table.Head>
                <Table.Head>Tài liệu gốc (16/10/2026)</Table.Head>
                <Table.Head>Kiểm chứng thực tế &amp; cập nhật (29/10 – 05/12/2026)</Table.Head>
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
