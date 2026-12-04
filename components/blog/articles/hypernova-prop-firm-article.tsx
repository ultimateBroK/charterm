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
  TrendingUpIcon,
  ZapIcon,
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
import { HypernovaDrawdownMechanicsChart } from "../diagrams/charts/hypernova-drawdown-mechanics-chart";
import { HypernovaTierPassrateChart } from "../diagrams/charts/hypernova-tier-passrate-chart";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { Table } from "@/components/panelui/table";

const SECTIONS: BlogSectionItem[] = [
  {
    id: "tong-quan-va-kien-truc",
    label: "Hypernova là gì? Pháp nhân Cayman, Vòng $3M Pre-Seed & Kiến trúc On-Chain Arbitrum",
    icon: Building2Icon,
    cat: "Tổng quan & On-Chain",
  },
  {
    id: "so-lieu-onchain-va-nghich-ly",
    label: "Giải phẫu Số liệu On-Chain (04/12/2026) & Nghịch lý Tuổi thọ 0,2 Ngày",
    icon: BarChart3Icon,
    cat: "Dữ liệu thực tế",
  },
  {
    id: "bon-goi-thi-va-bo-mo-phong",
    label: "Phổ biến 4 Hạng Rủi ro (Tight / Low / Medium / High), Biểu phí & Bộ mô phỏng",
    icon: CalculatorIcon,
    cat: "Cấu trúc & Chi phí",
  },
  {
    id: "hai-gioi-han-equity-va-breach",
    label: "Hai giới hạn Equity sống còn (Rulebook v1.6): Daily Reset 00:00 UTC & Static Max DD",
    icon: ShieldCheckIcon,
    cat: "Quản trị rủi ro",
  },
  {
    id: "payout-onchain-kyc-va-nova-score",
    label: "Payout 6,2 Giây qua Smart Contract, KYC Sumsub & Nova Score (Giảm tới 80% phí)",
    icon: CoinsIcon,
    cat: "Payout & Nova Score",
  },
  {
    id: "thi-truong-don-bay-phi-va-api",
    label: "108 Thị trường Perps 24/7, Đòn bẩy, Biểu phí mới 04/12/2026 & Public API",
    icon: ZapIcon,
    cat: "Thị trường & Phí",
  },
  {
    id: "tu-do-va-9-dieu-cam-v1-6",
    label: "Ranh giới đỏ: 10 Quyền Tự Do Giao Dịch vs. 9 Hành Vi Bị Cấm Vĩnh Viễn (v1.6)",
    icon: ScaleIcon,
    cat: "Quy tắc tuân thủ",
  },
  {
    id: "so-sanh-propr-va-due-diligence",
    label: "Đối chiếu Hypernova vs. Propr (2 Quỹ hệ Hyperliquid) & Kiểm định Rủi ro Khách quan",
    icon: GitBranchIcon,
    cat: "So sánh & Due Diligence",
  },
  {
    id: "checklist-changelog-va-nguon",
    label: "Chiến lược Thực chiến, Checklist 7 Bước cho Trader Việt, Changelog v1.6 & Nguồn",
    icon: BookOpenIcon,
    cat: "Tổng kết & Nguồn",
  },
];

/* ------------------------------------------------------------------ */
/* Verified Primary Data (hypernova.xyz official docs & /stats 12/26) */
/* ------------------------------------------------------------------ */

const KPI_CARDS = [
  {
    value: "$4,33M",
    label: "Tổng payout USDC on-chain trên Arbitrum (3.877 giao dịch · 555 người nhận · +$1,90M trong 30 ngày)",
  },
  {
    value: "6,2 giây",
    label: "Thời gian tất toán trung bình từ lúc bấm rút tới khi USDC về ví tự quản (gas do Hypernova tài trợ)",
  },
  {
    value: "$638,1K",
    label: "Dự trữ payout công khai (Cold Reserve + Operational Vault USDC) có thể kiểm chứng trực tiếp trên Arbiscan",
  },
  {
    value: "$9,57M / $23,99B",
    label: "Quy mô vốn đang cấp cho 149 Funded Trader ($9,57M AuM) và tổng khối lượng giao dịch tích lũy ($23,99B)",
  },
  {
    value: "21,3% / 0,2N",
    label: "Tỷ lệ đậu trung bình (2.569/12.087) và tuổi thọ trung vị chỉ 0,2 ngày (~4,8h) do 84,4% mua gói Tight 3% DD",
  },
];

const ONCHAIN_ADDRESS_ROWS = [
  {
    name: "TradingAccounts (Smart Contract)",
    address: "0x429d8f223acb622e5e748f6a7bdf1235b2334fcb",
    role: "Lưu bản ghi mọi tài khoản Assessment & Funded, khóa cứng thông số luật lúc mở (vốn gốc, target, daily loss, max DD) và ghi nhận cập nhật Equity / Pass / Breach.",
  },
  {
    name: "Vault (Smart Contract)",
    address: "0x920973eebffd3bf7da14dd9fb52bd3bea1664c67",
    role: "Thực thi rút tiền tự động: áp tỷ lệ chia lời 80/20 hoặc 90/10, chặn giải ngân vượt quá lợi nhuận ghi nhận và phát sự kiện Tx Hash trên Arbitrum One.",
  },
  {
    name: "Payout Reserve (Ví dự trữ)",
    address: "0x43c5f0a81d538a527dbf35d27faa583ac7fada07",
    role: "Ví dự trữ USDC do Hypernova kiểm soát (khởi lập từ $1M trích ra trong vòng Pre-Seed $3M) dùng để bơm thanh khoản định kỳ sang Vault.",
  },
];

const FUNNEL_ROWS = [
  {
    stage: "1. Đăng ký tài khoản (Signups)",
    count: "14.122",
    conversion: "100% cơ sở",
    insight: "Giai đoạn Private Beta cần mã giới thiệu (referral code) từ Discord hoặc cộng đồng đối tác.",
  },
  {
    stage: "2. Mở tài khoản Demo",
    count: "3.788",
    conversion: "26,8% tổng đăng ký",
    insight: "Tài khoản Demo miễn phí dùng thử terminal & tham gia Demo Cup chu kỳ 15 ngày (không tính vào trần $300K).",
  },
  {
    stage: "3. Mua gói thi trả phí (Paid Traders)",
    count: "2.027",
    conversion: "14,4% tổng đăng ký (+544 / 30N)",
    insight: "Bình quân mỗi trader trả phí đã mua khoảng 5,3 lượt thi (10.832 lượt mua có thống kê theo size).",
  },
  {
    stage: "4. Đạt tài khoản Funded",
    count: "689",
    conversion: "34,0% trader trả phí",
    insight: "Tỷ lệ cá nhân từng ít nhất 1 lần lên Funded cao hơn pass rate từng tài khoản (21,3%) do nhiều người thi lại.",
  },
  {
    stage: "5. Đã nhận Payout thực tế",
    count: "470",
    conversion: "68,2% nhóm Funded · 23,2% nhóm Paid",
    insight: "Hơn 2/3 trader đã đậu quỹ rút được tiền thành công; tổng số ví nhận thanh toán tích lũy đạt 555 địa chỉ.",
  },
];

const MONTHLY_PAYOUT_ROWS = [
  { period: "Tháng 05/2026 (Closed Alpha)", amount: "$61.950", note: "Khởi chạy Closed Alpha từ 01/05/2026; chốt vòng Pre-Seed $3M ngày 28/05/2026." },
  { period: "Tháng 06/2026", amount: "$135.452", note: "Tăng hơn 2,18x tháng đầu; bổ sung bảng giá Medium Risk (v1.0.2)." },
  { period: "Tháng 07/2026", amount: "$136.309", note: "Duy trì ổn định sau khi tổng quát hóa đòn bẩy theo mã (v1.0.3)." },
  { period: "Tháng 08/2026", amount: "$330.377", note: "Tăng vọt 2,42x ngay khi ra mắt gói Tight Risk 3% DD giá rẻ từ $25 (v1.1 · 04/08/2026)." },
  { period: "30 ngày gần nhất (đến 04/12/2026)", amount: "+$1.900.000", note: "Chiếm 43,9% tổng payout toàn lịch sử sau khi mở Add-on 90/10 & size $200K Medium (v1.2–v1.3)." },
  { period: "Tích lũy toàn thời gian (04/12/2026)", amount: "$4.331.514", note: "3.877 giao dịch · Trung bình $1.117/lệnh · Lớn nhất $9.000 · Riêng ngày 04/12 đạt $158.023 (118 lệnh)." },
];

const TOP_INSTRUMENTS_ROWS = [
  { symbol: "BTC (BTCUSD)", trades: "73.813", volume: "$4,7 tỷ", share: "31,2%", leverage: "10x · Cap $1,0M" },
  { symbol: "ETH (ETHUSD)", trades: "23.567", volume: "$2,5 tỷ", share: "16,4%", leverage: "10x · Cap $1,0M" },
  { symbol: "XYZ100 (NASDAQ Perp)", trades: "26.922", volume: "$2,4 tỷ", share: "15,9%", leverage: "10x · Cap $1,0M" },
  { symbol: "GOLD (Vàng Perp)", trades: "25.224", volume: "$1,7 tỷ", share: "11,5%", leverage: "10x · Cap $1,0M" },
  { symbol: "CL (WTI Crude Oil)", trades: "34.593", volume: "$1,7 tỷ", share: "11,3%", leverage: "5x · Cap $500K" },
];

const TIER_OVERVIEW_ROWS = [
  {
    tier: "Tight Risk (Precision)",
    target: "9%",
    daily: "3%",
    maxDd: "3% Static",
    pressure: "3,00x (Rất gắt)",
    passRate: "19,5%",
    availability: "Mở cho mọi người · Chiếm 84,4% lượt mua",
  },
  {
    tier: "Low Risk (Conservative)",
    target: "10%",
    daily: "3%",
    maxDd: "6% Static",
    pressure: "1,67x (Cân bằng)",
    passRate: "21,7%",
    availability: "Mở cho mọi người · Tối ưu cho trader kiểm soát DD ngày",
  },
  {
    tier: "Medium Risk (Standard)",
    target: "10%",
    daily: "4%",
    maxDd: "7% Static",
    pressure: "1,43x (Dễ thở nhất)",
    passRate: "30,7%",
    availability: "Mở cho mọi người · Tỷ lệ đậu cao nhất (gấp 1,57x Tight)",
  },
  {
    tier: "High Risk (Aggressive)",
    target: "10%",
    daily: "5%",
    maxDd: "8% Static",
    pressure: "1,25x (Mở rộng)",
    passRate: "Đợt giới hạn",
    availability: "Không bán đại trà · Chỉ mở theo đợt Edition giới hạn (không có add-on 90/10)",
  },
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
  tight: { name: "Tight Risk (Precision)", targetPct: 9, dailyPct: 3, maxDdPct: 3, passRate: "19,5%" },
  low: { name: "Low Risk (Conservative)", targetPct: 10, dailyPct: 3, maxDdPct: 6, passRate: "21,7%" },
  medium: { name: "Medium Risk (Standard)", targetPct: 10, dailyPct: 4, maxDdPct: 7, passRate: "30,7%" },
};

const ACCOUNT_SIZES: SizeKey[] = [5000, 10000, 25000, 50000, 100000, 200000];
const NOVA_DISCOUNTS = [0, 20, 40, 50, 75, 80] as const;

const NOVA_COMPONENTS_ROWS = [
  {
    component: "Performance (Hiệu suất)",
    weight: "35%",
    measure: "Tỷ suất sinh lời, Profit Factor (lãi gộp / lỗ gộp) và Expectancy trung bình trên quy mô lệnh; loại trừ nạp/rút/payout.",
  },
  {
    component: "Risk Control (Kiểm soát rủi ro)",
    weight: "30%",
    measure: "Drawdown tổng, drawdown ngày và biên độ lệnh thua. Áp cùng chuẩn tham chiếu cho mọi tài khoản (thấp hơn = điểm cao hơn).",
  },
  {
    component: "Consistency (Tính nhất quán)",
    weight: "20%",
    measure: "Tỷ lệ ngày dương, win rate và độ tập trung lợi nhuận ở lệnh tốt nhất / 3 ngày tốt nhất. Chia đều lợi nhuận sẽ ghi điểm cao.",
  },
  {
    component: "Discipline (Kỷ luật luật)",
    weight: "10%",
    measure: "Không chạm Daily Loss hay Max DD trong cửa sổ 30 ngày: đạt 100 nếu sạch lỗi, về 0 ngay nếu có bất kỳ breach nào.",
  },
  {
    component: "Activity (Mức độ hoạt động)",
    weight: "5%",
    measure: "Đạt điểm tối đa tại 20 lệnh đóng và 8 ngày giao dịch trong cửa sổ 30 ngày; trade nhiều hơn không cộng thêm điểm.",
  },
];

const NOVA_DISCOUNT_ROWS = [
  { score: "Dưới 20 điểm", discount: "10%", note: "Chỉ cần ví Hyperliquid đạt tối thiểu 8 ngày trade khác nhau và lệnh đầu cách >= 20 ngày." },
  { score: "20 – 29 điểm", discount: "15%", note: "Giảm trực tiếp vào 1 lần mua Assessment cho mỗi ví hợp lệ (tối đa nối 3 ví)." },
  { score: "30 – 39 điểm", discount: "20%", note: "Áp dụng theo điểm riêng của ví Hyperliquid, không phụ thuộc Nova Score tổng." },
  { score: "40 – 49 điểm", discount: "30%", note: "Chỉ đọc lệnh Perps ký quỹ bằng stablecoin USD (USDC, USDE, USDH, USDT0)." },
  { score: "50 – 59 điểm", discount: "40%", note: "Ngưỡng trung tính — ví đánh hòa vốn kiểm soát rủi ro tốt đã giảm gần nửa phí." },
  { score: "60 – 69 điểm", discount: "50%", note: "Giảm nửa giá gói thi (ví dụ $100K Low Risk từ $1.000 xuống $500)." },
  { score: "70 – 79 điểm", discount: "75%", note: "Phí $100K Medium Risk giảm từ $1.350 chỉ còn $337,50." },
  { score: "80 điểm trở lên", discount: "80%", note: "Mức ưu đãi kịch trần: $100K Low Risk chỉ còn $200; $200K Medium còn $540." },
];

const MARKET_CLASSES_ROWS = [
  {
    assetClass: "Crypto Perps",
    count: "67 mã",
    leverage: "BTC / ETH / SOL: 10x · 64 altcoin (kể cả HYPE): 2x",
    posCap: "$25K – $1,0M",
    fees: "0,015% Maker / 0,045% Taker",
  },
  {
    assetClass: "Equities & ETFs",
    count: "31 mã",
    leverage: "Đa số 4x (NVDA, AAPL, TSLA, COIN, MSTR, SPCX...) · Vài mã 2x–3x",
    posCap: "$25K – $1,0M",
    fees: "0,005% Maker / 0,030% Taker",
  },
  {
    assetClass: "Commodities",
    count: "5 mã",
    leverage: "GOLD 10x · SILVER 6x · BRENTOIL & CL 5x · NATGAS 4x",
    posCap: "$100K – $1,0M",
    fees: "0,005% Maker / 0,010% Taker",
  },
  {
    assetClass: "Pre-IPO Perps",
    count: "1 mã",
    leverage: "ANT (Anthropic): 3x (chuyển sang Equities sau IPO)",
    posCap: "$200K",
    fees: "0,005% Maker / 0,030% Taker",
  },
  {
    assetClass: "Indices",
    count: "2 mã",
    leverage: "SP500 & XYZ100 (NASDAQ): 10x",
    posCap: "$1,0M",
    fees: "0,005% Maker / 0,010% Taker",
  },
  {
    assetClass: "Forex (FX)",
    count: "2 mã",
    leverage: "EURUSD & USDJPY: 20x",
    posCap: "$150K",
    fees: "0,005% Maker / 0,010% Taker",
  },
];

const FREEDOMS_ROWS = [
  { rule: "Consistency Rule (Luật nhất quán)", status: "KHÔNG CÓ — không giới hạn % lợi nhuận tối đa trong 1 ngày." },
  { rule: "Minimum Trading Days (Số ngày tối thiểu)", status: "KHÔNG CÓ — có thể vượt vòng thi chỉ trong đúng 1 lệnh." },
  { rule: "Time Limit (Giới hạn thời gian)", status: "KHÔNG CÓ — không thúc ép hạn chót ở cả Assessment lẫn Funded." },
  { rule: "Profit Cap (Trần lợi nhuận)", status: "KHÔNG CÓ — không giới hạn tổng tiền kiếm được (chỉ giới hạn rút $10K/ngày UTC trong Private Beta)." },
  { rule: "News Trading & Weekend Holding", status: "TỰ DO HOÀN TOÀN — giao dịch 24/7 xuyên tin vĩ mô và qua cuối tuần trên mọi mã." },
  { rule: "Mandatory SL & Risk-per-trade", status: "KHÔNG BẮT BUỘC SL — kích thước lệnh chỉ bị chặn bởi margin, đòn bẩy và Position Cap của từng mã." },
  { rule: "Chiến lược, Hedge Mode & Bot/API", status: "ĐƯỢC PHÉP — scalping, swing, grid, Hedge Mode trong 1 tài khoản, bot tự viết & kết nối Hypernova API." },
];

const PROHIBITED_ROWS = [
  {
    clause: "1. Cross-Account Hedging & Arbitrage",
    risk: "Rất dễ dính",
    detail: "Mở vị thế đối ứng trên cùng 1 mã HOẶC các mã tương quan (v1.5) giữa 2 tài khoản Hypernova (kể cả 1 Assessment + 1 Funded của chính bạn, v1.6) hoặc với quỹ bên ngoài. Lưu ý: Hedge Long/Short bên trong CÙNG 1 tài khoản bằng Hedge Mode là hợp lệ.",
  },
  {
    clause: "2. Copy Trade, Nhóm tín hiệu & Chiến lược thi hộ",
    risk: "Rất dễ dính",
    detail: "Sao chép lệnh từ dịch vụ copy trade, nhóm tín hiệu mạng xã hội hoặc dùng EA thương mại quảng cáo chuyên 'vượt quỹ'. Bot tự lập trình và tự vận hành trên nhiều tài khoản của chính bạn thì được phép.",
  },
  {
    clause: "3. Chia sẻ tài khoản / Trùng IP hộ gia đình",
    risk: "Cao",
    detail: "Cấm bán/mượn tài khoản hoặc trade nhiều người cùng IP/thiết bị khi chưa được duyệt trước. Đưa API key cho người khác giao dịch hộ bị coi là chia sẻ tài khoản; đặt API key lên hạ tầng máy chủ để chạy bot của chính bạn thì hợp lệ.",
  },
  {
    clause: "4. Khai thác lỗi hệ thống / Độ trễ / Giá sai",
    risk: "Trung bình",
    detail: "Cố ý lợi dụng lỗi kỹ thuật, độ trễ dữ liệu (latency arbitrage) hoặc bất thường giá từ nguồn cấp để trục lợi.",
  },
  {
    clause: "5. Gian lận danh tính (Identity Fraud)",
    risk: "Nghiêm trọng",
    detail: "Khai báo sai danh tính hoặc lập nhiều tài khoản dưới tên người khác để lách trần $300K hoặc lách hạn mức rút $10K/ngày.",
  },
  {
    clause: "6. Giao dịch nội gián & Front-running",
    risk: "Nghiêm trọng",
    detail: "Dùng thông tin chưa công bố hoặc chạy trước lệnh lớn trên sàn khác / bên thứ ba.",
  },
  {
    clause: "7. Strategy Switching (Đổi chiến lược sau khi đậu)",
    risk: "Vùng xám lớn",
    detail: "Đánh 1 kiểu ở Assessment rồi đổi sang chiến lược khác hẳn ở Funded (ví dụ: gamble mạnh tay để đậu nhanh rồi đánh rỉa nhỏ giọt ở Funded, hoặc ngược lại).",
  },
  {
    clause: "8. Chiến lược không thể tái lập ngoài thị trường thật",
    risk: "Vùng xám lớn",
    detail: "Gồm giao dịch có nguy cơ auto-deleveraging, thả nổi biên độ PnL cực đoan hoặc khai thác đặc tính môi trường mô phỏng (như lách độ sâu sổ lệnh thật).",
  },
  {
    clause: "9. Gây hại tới đối tác thanh khoản / pháp lý",
    risk: "Tuân thủ",
    detail: "Mọi hành vi gây rủi ro pháp lý cho Hypernova hoặc vi phạm quy định của nhà cung cấp thanh khoản mà quỹ kết nối.",
  },
];

const COMPARISON_ROWS = [
  {
    criterion: "Pháp nhân & Hậu thuẫn",
    hypernova: "Hypernova Systems (Cayman) · $3M Pre-Seed (Lemniscap dẫn đầu)",
    propr: "Propr (BVI) · Hậu thuẫn SwissBorg",
    tradCfd: "FTMO (Séc) / The5ers (Israel) · Tự thân 5–10+ năm",
  },
  {
    criterion: "Tổng Payout & Minh bạch",
    hypernova: "$4,33M · Dự trữ $638,1K USDC + Smart Contract Arbitrum công khai",
    propr: "$4,58M · Transparency Dashboard on-chain công khai",
    tradCfd: "Rất lớn nhưng dữ liệu sổ cái nội bộ (off-chain)",
  },
  {
    criterion: "Tốc độ thanh toán",
    hypernova: "~6,2 giây qua Smart Contract USDC Arbitrum (tài trợ gas)",
    propr: "Trung vị 2 giờ 58 phút qua USDC on-chain",
    tradCfd: "24 – 48 giờ làm việc (Rise / Bank / Crypto)",
  },
  {
    criterion: "Cơ chế đánh giá & Drawdown",
    hypernova: "1-Step · 100% Static Max DD (3%–8%) · Daily Loss 00:00 UTC",
    propr: "1-Step & 2-Step · Gồm cả Static và Trailing tùy gói",
    tradCfd: "Chủ yếu 2-Step Static 10% (1-Step thường Trailing)",
  },
  {
    criterion: "Tỷ lệ chia lời & Add-on",
    hypernova: "80% chuẩn · 90% (+15% phí thi) · Rút bất cứ lúc nào khi flat",
    propr: "80% chuẩn · Có cơ chế Full Profit Sweep cần lưu ý",
    tradCfd: "80% -> 90%–100% theo Scaling · Chu kỳ 14 ngày",
  },
  {
    criterion: "Thị trường & Phí giao dịch",
    hypernova: "108 Perps 24/7 (Crypto + Cổ phiếu + Vàng/Dầu/FX) · Crypto 0,015%/0,045%",
    propr: "148+ Perps Hyperliquid · Đòn bẩy tối đa tới 40x ở gói Max",
    tradCfd: "CFD Forex/Vàng/Indices · Nghỉ cuối tuần · $3–$7/lot",
  },
  {
    criterion: "Rủi ro / Giới hạn chính",
    hypernova: "Mới từ 05/2026 · Private Beta trần rút $10K/ngày · Tỷ lệ dự trữ/AuM 6,7%",
    propr: "Tuổi thọ ngắn (1,32N) · Pass rate 14,05% · B-Book 97,7%",
    tradCfd: "Luật tin đỏ khắt khe, chặn bot/copy hoặc kiểm duyệt thủ công",
  },
];

const CHANGELOG_ROWS = [
  { ver: "v1.6 · 28/11/2026", detail: "Làm rõ Hedge Mode trong 1 tài khoản là hợp lệ; cấm cross-account hedging giữa các tài khoản của chính bạn; cho phép bot tự vận hành chạy đa tài khoản qua API." },
  { ver: "v1.5 · 20/11/2026", detail: "Hiệu chỉnh biểu phí Low Risk ($10K–$100K) khớp checkout; mở rộng cấm hedging sang các mã tương quan; cho phép nền tảng thứ 3 giữ API key chạy chiến lược riêng." },
  { ver: "v1.4 · 02/11/2026", detail: "Bỏ giới hạn tối đa 2 Assessment đồng thời (chỉ giữ trần $300K); xác nhận target tính theo Equity; mọi gói mới mở đủ 108 thị trường; giới hạn High Risk theo Edition; trần rút beta $10K/ngày + yêu cầu 1 lệnh round-trip giữa 2 lần rút." },
  { ver: "v1.2–1.3 · 19/10/2026", detail: "Ra mắt Add-on chia lời 90/10 (+15% phí thi) cho Tight/Low/Medium và bổ sung tài khoản $200K Medium Risk ($2.700)." },
  { ver: "v1.1 · 04/08/2026", detail: "Ra mắt hạng Tight Risk (mục tiêu 9%, Daily 3%, Static Max DD 3%, giá từ $25)." },
  { ver: "v1.0 · 31/03/2026", detail: "Thiết lập bộ luật 1-Step Static Drawdown nền tảng, chia lời 80% và thanh toán on-chain USDC trên Arbitrum." },
];

const SOURCES = [
  {
    source: "Rulebook v1.6 (Bản gốc)",
    url: "https://hypernova.xyz/docs/rulebook",
    scope: "Toàn bộ 20 mục luật: 4 hạng rủi ro, biểu phí USDC, 2 giới hạn Equity, điều khoản Payout, 9 hành vi cấm và lịch sử sửa đổi v1.0–v1.6.",
  },
  {
    source: "On-Chain Stats (04/12/2026)",
    url: "https://hypernova.xyz/stats",
    scope: "Số liệu trực tiếp: Dự trữ $638,1K, Payout $4,33M, tốc độ 6,2s, AuM $9,57M, Volume $23,99B, phễu 14.122 -> 470, Pass Rate & tuổi thọ 0,2 ngày.",
  },
  {
    source: "Smart Contracts & Payouts",
    url: "https://hypernova.xyz/docs/smart-contract",
    scope: "3 địa chỉ Arbitrum One (TradingAccounts, Vault, Payout Reserve), chữ ký mã hóa hợp đồng Funded, ví tự quản và cơ chế bảo vệ Daily DD ngày rút tiền.",
  },
  {
    source: "Markets & Trading Fees",
    url: "https://hypernova.xyz/docs/trading-fees",
    scope: "Danh mục 108 mã Perpetual Futures 24/7, trần đòn bẩy/vị thế theo mã và biểu phí Maker/Taker mới có hiệu lực từ 04/12/2026.",
  },
  {
    source: "Nova Score & Terminal / API",
    url: "https://hypernova.xyz/docs/nova-score",
    scope: "Công thức 5 trụ cột Nova Score, Confidence shrinkage, ưu đãi giảm 10%–80% khi nối ví Hyperliquid, lệnh nâng cao (TWAP/Chase/Pair) & REST API v1.",
  },
  {
    source: "Terms of Use & Blog Alpha",
    url: "https://hypernova.xyz/blog/hypernova-so-far-2026",
    scope: "Pháp nhân Hypernova Systems (Cayman Islands), vòng gọi vốn $3M Pre-Seed (Lemniscap), danh sách quốc gia hạn chế OFAC và số liệu payout tháng 05–08/2026.",
  },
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
  const effectiveAddOnExtra = split90 ? baseFee * 0.15 * (1 - novaDiscount / 100) : 0;
  const addOnBreakEvenGrossProfit = effectiveAddOnExtra > 0 ? effectiveAddOnExtra / 0.1 : 0;
  const addOnBreakEvenPct = (addOnBreakEvenGrossProfit / selectedSize) * 100;

  return (
    <BlogArticleShell
      sections={SECTIONS}
      themeColor="indigo"
      topicLabel="Nghiên cứu Quỹ Prop · Hypernova"
      readTime="25 phút đọc"
    >
      <ArticleEpigraph
        kicker="KIỂM TOÁN ON-CHAIN · RULEBOOK v1.6 · 04/12/2026"
        quote="Mọi thông số tài khoản, hợp đồng cấp vốn và lệnh rút tiền đều được neo trên Arbitrum — nhưng lợi thế on-chain không miễn trừ bạn khỏi kỷ luật rủi ro khi 84,4% trader vẫn cháy ở tuổi thọ trung vị 4,8 giờ vì ham gói Tight Risk 3% Drawdown."
        author="Charterm Research Desk"
        sourceUrl="https://hypernova.xyz/docs/rulebook"
        sourceLabel="Rulebook v1.6 & On-Chain Stats"
      />

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 my-6">
        {KPI_CARDS.map((card) => (
          <ArticleCard key={card.value} variant="indigo" className="p-4 space-y-1.5">
            <div className="font-mono text-lg sm:text-xl font-bold tracking-tight text-foreground">
              {card.value}
            </div>
            <div className="text-xs leading-relaxed text-muted-foreground">{card.label}</div>
          </ArticleCard>
        ))}
      </div>

      {/* ============================================================ */}
      {/* SECTION 1: TỔNG QUAN PHÁP LÝ & KIẾN TRÚC ON-CHAIN            */}
      {/* ============================================================ */}
      <ArticleSection
        id="tong-quan-va-kien-truc"
        title="Hypernova là gì? Pháp nhân Cayman, Vòng $3M Pre-Seed & Kiến trúc On-Chain Arbitrum"
        subtitle="Hồ sơ gọi vốn do Lemniscap dẫn đầu, cấu trúc 3 tầng dữ liệu Hyperliquid – Risk Engine – Arbitrum Smart Contracts và ranh giới thật sự giữa on-chain và off-chain."
        icon={Building2Icon}
      >
        <ArticleParagraph>
          <strong>Hypernova</strong> (<code>hypernova.xyz</code>) là một giao thức cấp vốn giao dịch phái sinh không kỳ hạn (<em>on-chain prop trading protocol</em>) vận hành dưới pháp nhân{" "}
          <strong>Hypernova Systems</strong>, đăng ký tại{" "}
          <em>71 Fort Street, George Town, Grand Cayman, KY1-111, Cayman Islands</em>. Công bố danh sách chờ ngày{" "}
          <strong>24/04/2026</strong> và khai mở <strong>Closed Alpha ngày 01/05/2026</strong>, Hypernova nhanh chóng gây chú ý trong ngành Prop Firm nhờ chốt vòng gọi vốn{" "}
          <strong>Pre-Seed trị giá $3.000.000 ngày 28/05/2026</strong> do quỹ đầu tư mạo hiểm{" "}
          <strong>Lemniscap</strong> dẫn đầu, cùng sự tham gia của <strong>CMS Holdings</strong>,{" "}
          <strong>Very Early Ventures</strong>, <strong>Pivot Global</strong> và các nhà đầu tư thiên thần trong hệ sinh thái Hyperliquid — trong đó{" "}
          <strong>$1.000.000</strong> được tách riêng ngay từ đầu làm quỹ dự trữ chi trả (<em>Payout Reserve</em>).
        </ArticleParagraph>

        <ArticleParagraph>
          Về bản chất vận hành, Hypernova tách bạch rõ hai lớp: <strong>dữ liệu thị trường</strong> (sổ lệnh, giá mark, funding rate theo giờ) được kéo trực tiếp theo thời gian thực từ{" "}
          <strong>Hyperliquid</strong>, nhưng <strong>100% lệnh giao dịch của bạn khớp trong môi trường mô phỏng nội bộ</strong> của Hypernova (không đẩy lệnh lên sổ lệnh thật của Hyperliquid hay bất kỳ sàn nào khác). Đổi lại, thay vì lưu quy tắc và lịch sử chi trả trong cơ sở dữ liệu đóng như các quỹ CFD truyền thống, Hypernova ghi trực tiếp thông số tài khoản, chữ ký hợp đồng Funded và từng giao dịch thanh toán USDC lên{" "}
          <strong>Arbitrum One</strong>.
        </ArticleParagraph>

        <ArticleImage
          src="/images/blog/hypernova-onchain-prop-firm-luat-so-lieu-va-co-che-2026/kien-truc-onchain-arbitrum-hyperliquid.jpg"
          alt="Minh họa kiến trúc 3 tầng của Hypernova kết nối dữ liệu Hyperliquid, bộ máy khớp lệnh và kiểm soát rủi ro nội bộ, cùng hợp đồng thông minh Arbitrum One"
          caption="Kiến trúc 3 tầng của Hypernova: Dữ liệu sổ lệnh & funding trực tiếp từ Hyperliquid (trái) -> Bộ máy khớp lệnh mô phỏng & kiểm soát Equity nội bộ (giữa) -> Hợp đồng thông minh TradingAccounts, Vault & Ví dự trữ USDC công khai trên Arbitrum One (phải)."
        />

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 my-4">
          <ArticleCard variant="indigo" className="p-4 space-y-1.5">
            <div className="font-mono text-xs uppercase tracking-wider text-muted-foreground">
              Ví tự quản (Self-Custody)
            </div>
            <div className="font-serif font-semibold text-foreground">Embedded Wallet · Tài trợ 100% Gas</div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Khi đăng ký, hệ thống tự tạo ví Arbitrum tích hợp (không cần cài MetaMask). Bạn giữ toàn quyền kiểm soát, có thể <strong>xuất private key bất cứ lúc nào</strong> và không cần trữ ETH vì Hypernova tài trợ toàn bộ phí gas cho ký hợp đồng, mua gói và rút payout.
            </p>
          </ArticleCard>
          <ArticleCard variant="emerald" className="p-4 space-y-1.5">
            <div className="font-mono text-xs uppercase tracking-wider text-muted-foreground">
              Khả dụng tại Việt Nam
            </div>
            <div className="font-serif font-semibold text-foreground">Hỗ trợ VN · Chặn OFAC &amp; Cấm VPN</div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Điều 14 Terms of Use chỉ cấm công dân/cư dân các quốc gia thuộc diện trừng phạt toàn diện của OFAC (Cuba, Iran, Triều Tiên, Syria, Nga...). <strong>Trader Việt Nam được KYC bình thường qua Sumsub</strong>, nhưng tuyệt đối không dùng VPN để tránh khóa tài khoản và tịch thu payout.
            </p>
          </ArticleCard>
          <ArticleCard variant="amber" className="p-4 space-y-1.5">
            <div className="font-mono text-xs uppercase tracking-wider text-muted-foreground">
              Trần vốn &amp; Quyền sở hữu
            </div>
            <div className="font-serif font-semibold text-foreground">$300.000 Tổng vốn · Không hoàn phí thi</div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Mỗi tài khoản thi từ <strong>$5K – $200K</strong>; tổng vốn gốc cộng dồn của mọi Assessment + Funded đang hoạt động tối đa <strong>$300.000</strong> (không còn giới hạn 2 gói thi cùng lúc từ v1.4). Phí thi thanh toán 1 lần bằng USDC và <strong>không hoàn lại</strong>.
            </p>
          </ArticleCard>
        </div>

        <ArticleSubheading
          badge="1.1"
          title="3 địa chỉ công khai trên Arbitrum One & Ranh giới On-Chain vs. Off-Chain"
        />

        <ArticleCard className="p-0 overflow-hidden my-4">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Thành phần On-Chain</Table.Head>
                <Table.Head>Địa chỉ Arbitrum One (Arbiscan)</Table.Head>
                <Table.Head>Chức năng xác thực độc lập</Table.Head>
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

        <ArticleCallout
          variant="info"
          title="Hiểu đúng ranh giới On-Chain để không ngộ nhận về mức độ phi tập trung"
          icon={ShieldCheckIcon}
        >
          <p>
            Hợp đồng thông minh của Hypernova bảo vệ trader khỏi <strong>hai gian lận phổ biến nhất của Prop Firm truyền thống</strong>: tự ý sửa luật hồi tố sau khi bạn mở tài khoản (vì tham số luật + hash hợp đồng đã ghi bất biến trên Arbitrum) và chây ỳ không giải ngân (vì lệnh rút đủ điều kiện được Vault xả tự động trong vài giây).
          </p>
          <p>
            Tuy nhiên, chính tài liệu <code>smart-contract.md</code> cũng minh bạch thừa nhận: <strong>lệnh khớp, vị thế đang mở, bộ máy quét breach và quyền tạm đình chỉ tài khoản (compliance/risk review) vẫn chạy off-chain trên hệ thống của Hypernova</strong>. Tức là hợp đồng ngăn trả quá số lời ghi nhận, nhưng vẫn phụ thuộc vào dữ liệu Equity do risk engine của Hypernova ghi xuống chain và trạng thái kiểm duyệt tuân thủ.
          </p>
        </ArticleCallout>
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 2: SỐ LIỆU ON-CHAIN & NGHỊCH LÝ 0,2 NGÀY             */}
      {/* ============================================================ */}
      <ArticleSection
        id="so-lieu-onchain-va-nghich-ly"
        title="Giải phẫu Số liệu On-Chain (04/12/2026) & Nghịch lý Tuổi thọ 0,2 Ngày"
        subtitle="Đọc vị toàn bộ phễu chuyển đổi 14.122 trader, tốc độ tăng trưởng payout 7 tháng và lý do thực sự khiến thời gian sống trung vị của tài khoản chỉ đạt 4,8 giờ."
        icon={BarChart3Icon}
      >
        <ArticleParagraph>
          Khác với đa số quỹ chỉ treo banner marketing, Hypernova mở công khai trang thống kê thời gian thực{" "}
          <code>hypernova.xyz/stats</code> kèm liên kết trực tiếp tới từng mã giao dịch Arbiscan. Tại thời điểm kiểm toán{" "}
          <strong>04/12/2026</strong> (chỉ sau hơn 7 tháng từ Closed Alpha), nền tảng ghi nhận tổng khối lượng giao dịch tích lũy{" "}
          <strong>$23,99 tỷ</strong> (<strong>460.547</strong> lệnh trong kỳ báo cáo),{" "}
          <strong>2.942</strong> trader hoạt động trong 30 ngày gần nhất và{" "}
          <strong>$4.331.514</strong> tổng tiền đã giải ngân tới <strong>555</strong> ví người nhận qua{" "}
          <strong>3.877</strong> giao dịch (phần chia giao thức giữ lại đạt <strong>$926,2K</strong>).
        </ArticleParagraph>

        <ArticleSubheading badge="2.1" title="Phễu chuyển đổi thực tế từ Đăng ký đến Nhận tiền (All-Time)" />

        <ArticleCard className="p-0 overflow-hidden my-4">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Tầng phễu (Cohort Funnel)</Table.Head>
                <Table.Head>Số lượng</Table.Head>
                <Table.Head>Tỷ lệ chuyển đổi</Table.Head>
                <Table.Head>Hàm ý phân tích định lượng</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {FUNNEL_ROWS.map((row) => (
                <Table.Row key={row.stage}>
                  <Table.Cell className="font-semibold text-foreground">{row.stage}</Table.Cell>
                  <Table.Cell className="font-mono text-sm font-bold text-primary whitespace-nowrap">
                    {row.count}
                  </Table.Cell>
                  <Table.Cell className="font-mono text-xs whitespace-nowrap">{row.conversion}</Table.Cell>
                  <Table.Cell className="text-xs sm:text-sm text-muted-foreground">{row.insight}</Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        </ArticleCard>

        <ArticleParagraph>
          Điểm đáng giá nhất trong bảng phễu trên là tỷ lệ <strong>68,2% Funded Trader đã rút được tiền</strong> (470/689 người), tương đương <strong>23,2% tổng số trader trả phí</strong> thực sự cầm được USDC về ví. Đây là tỷ lệ chuyển đổi sang payout rất cao so với mặt bằng chung ngành CFD truyền thống (thường chỉ 5%–10% người mua thi rút được tiền) nhờ hai yếu tố: <strong>không có luật nhất quán (No Consistency)</strong> và <strong>không có ngưỡng lợi nhuận tối thiểu để rút</strong> (lãi bất kỳ mức nào, đóng lệnh là rút được ngay).
        </ArticleParagraph>

        <HypernovaTierPassrateChart />

        <ArticleSubheading badge="2.2" title="Giải mã Nghịch lý 0,2 Ngày (~4,8 giờ): Cạm bẫy tâm lý của gói Tight Risk" />

        <ArticleParagraph>
          Một con số gây sốc trên <code>hypernova.xyz/stats</code> là tuổi thọ trung vị của mỗi tài khoản thi chỉ đạt{" "}
          <strong>0,2 ngày (~4,8 giờ)</strong> và trung bình là <strong>2,3 ngày</strong>. Khi bóc tách cấu trúc 10.832 lượt mua có phân loại theo hạng rủi ro, nguyên nhân lộ diện ngay lập tức: có tới{" "}
          <strong>9.140 / 10.832 lượt mua (chiếm 84,4%) đổ vào gói Tight Risk</strong> (thậm chí ở cỡ $5K chiếm <strong>92,8%</strong> và cỡ $200K chiếm <strong>88,2%</strong>).
        </ArticleParagraph>

        <ArticleParagraph>
          Vì Tight Risk chỉ có <strong>3% Static Max Drawdown</strong> nhưng yêu cầu tới <strong>9% Profit Target</strong> (hệ số áp lực <strong>3,00x</strong> — phải kiếm gấp 3 lần biên độ lỗ cho phép), lại kết hợp với quyền tự do <em>không ngày thi tối thiểu</em>, đại đa số trader vào full-size BTC/ETH/NASDAQ 10x để "đánh một cú ăn ngay trong ngày". Kết quả: <strong>tỷ lệ đậu ở Tight Risk tụt xuống 19,5%</strong> (và nhóm $5K–$10K chỉ đạt 17,2%–17,3%), trong khi nhóm chọn <strong>Medium Risk (4% Daily / 7% Static DD)</strong> có tỷ lệ đậu vọt lên{" "}
          <strong>30,7%</strong> — cao hơn gấp <strong>1,57 lần</strong>!
        </ArticleParagraph>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 my-4">
          <ArticleCard className="p-0 overflow-hidden">
            <div className="px-4 py-3 border-b border-border flex items-center justify-between">
              <span className="font-serif font-semibold text-sm text-foreground">
                Đà tăng trưởng Payout On-Chain (05–12/2026)
              </span>
              <Badge variant="info">ARBITRUM USDC</Badge>
            </div>
            <Table density="compact" striped>
              <Table.Header>
                <Table.Row>
                  <Table.Head>Giai đoạn</Table.Head>
                  <Table.Head>Chi trả</Table.Head>
                  <Table.Head>Cột mốc đi kèm</Table.Head>
                </Table.Row>
              </Table.Header>
              <Table.Body>
                {MONTHLY_PAYOUT_ROWS.map((row) => (
                  <Table.Row key={row.period}>
                    <Table.Cell className="font-medium text-xs text-foreground">{row.period}</Table.Cell>
                    <Table.Cell className="font-mono text-xs font-bold text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                      {row.amount}
                    </Table.Cell>
                    <Table.Cell className="text-xs text-muted-foreground">{row.note}</Table.Cell>
                  </Table.Row>
                ))}
              </Table.Body>
            </Table>
          </ArticleCard>

          <ArticleCard className="p-0 overflow-hidden">
            <div className="px-4 py-3 border-b border-border flex items-center justify-between">
              <span className="font-serif font-semibold text-sm text-foreground">
                Top 5 thị trường giao dịch lớn nhất (86,3% Volume)
              </span>
              <Badge variant="secondary">NOTIONAL VOLUME</Badge>
            </div>
            <Table density="compact" striped>
              <Table.Header>
                <Table.Row>
                  <Table.Head>Sản phẩm</Table.Head>
                  <Table.Head>Khối lượng</Table.Head>
                  <Table.Head>Tỷ trọng</Table.Head>
                  <Table.Head>Đòn bẩy / Cap</Table.Head>
                </Table.Row>
              </Table.Header>
              <Table.Body>
                {TOP_INSTRUMENTS_ROWS.map((row) => (
                  <Table.Row key={row.symbol}>
                    <Table.Cell className="font-mono text-xs font-semibold text-foreground whitespace-nowrap">
                      {row.symbol}
                    </Table.Cell>
                    <Table.Cell className="font-mono text-xs text-primary whitespace-nowrap">
                      {row.volume} ({row.trades})
                    </Table.Cell>
                    <Table.Cell className="font-mono text-xs font-semibold">{row.share}</Table.Cell>
                    <Table.Cell className="font-mono text-xs text-muted-foreground whitespace-nowrap">
                      {row.leverage}
                    </Table.Cell>
                  </Table.Row>
                ))}
              </Table.Body>
            </Table>
          </ArticleCard>
        </div>
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 3: 4 HẠNG RỦI RO, BIỂU PHÍ & BỘ MÔ PHỎNG TƯƠNG TÁC   */}
      {/* ============================================================ */}
      <ArticleSection
        id="bon-goi-thi-va-bo-mo-phong"
        title="Phổ biến 4 Hạng Rủi ro (Tight / Low / Medium / High), Biểu phí & Bộ mô phỏng"
        subtitle="Toàn bộ thông số 1-Step Assessment theo Rulebook v1.6, bảng giá USDC 6 quy mô vốn, bài toán hòa vốn Add-on 90/10 (+15% phí) và máy tính tương tác."
        icon={CalculatorIcon}
      >
        <ArticleParagraph>
          Mọi chương trình đánh giá của Hypernova đều là <strong>1-Step Assessment</strong> (chỉ thi đúng 1 vòng, đậu là lên thẳng Funded) và <strong>tự động mở đủ toàn bộ 108 thị trường</strong> Crypto + TradFi (kể từ Rulebook v1.4). Thay vì tạo hàng chục tên gói rối rắm, Hypernova phân tầng thẳng theo 4 hồ sơ rủi ro — điểm chung đáng khen là{" "}
          <strong>100% đều sử dụng Static Max Drawdown</strong>:
        </ArticleParagraph>

        <ArticleCard className="p-0 overflow-hidden my-4">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Hạng rủi ro (Plan)</Table.Head>
                <Table.Head>Mục tiêu</Table.Head>
                <Table.Head>Daily Loss</Table.Head>
                <Table.Head>Max Drawdown</Table.Head>
                <Table.Head>Hệ số áp lực</Table.Head>
                <Table.Head>Pass Rate thực</Table.Head>
                <Table.Head>Trạng thái mở bán</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {TIER_OVERVIEW_ROWS.map((row) => (
                <Table.Row key={row.tier}>
                  <Table.Cell className="font-semibold text-foreground whitespace-nowrap">{row.tier}</Table.Cell>
                  <Table.Cell className="font-mono text-xs font-semibold text-primary">{row.target}</Table.Cell>
                  <Table.Cell className="font-mono text-xs">{row.daily}</Table.Cell>
                  <Table.Cell className="font-mono text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                    {row.maxDd}
                  </Table.Cell>
                  <Table.Cell className="font-mono text-xs">{row.pressure}</Table.Cell>
                  <Table.Cell className="font-mono text-xs font-bold">{row.passRate}</Table.Cell>
                  <Table.Cell className="text-xs text-muted-foreground">{row.availability}</Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        </ArticleCard>

        <ArticleSubheading badge="3.1" title="Biểu phí chính thức theo Rulebook v1.6 (Đã hiệu chỉnh 20/11/2026)" />

        <ArticleCard className="p-0 overflow-hidden my-4">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Quy mô vốn</Table.Head>
                <Table.Head>Tight (3% DD · 9% Tgt)</Table.Head>
                <Table.Head>Low (6% DD · 10% Tgt)</Table.Head>
                <Table.Head>Medium (7% DD · 10% Tgt)</Table.Head>
                <Table.Head>Phí / $100 DD (Tight / Low / Med)</Table.Head>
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
                    <Table.Cell className="font-mono font-bold text-foreground whitespace-nowrap">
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

        <ArticleParagraph>
          Nhìn vào cột <strong>Phí / $100 Drawdown thực</strong>, ta phát hiện một điều cực kỳ thú vị: dù Tight Risk trông "rẻ" về giá danh nghĩa ($400 cho gói $100K), mỗi $100 đệm rủi ro bạn mua có giá <strong>$13,33</strong> — rẻ hơn Low Risk ($16,67) và Medium Risk ($19,29) không quá xa, nhưng lại bắt bạn phải chịu <strong>hệ số áp lực 3,00x</strong> (so với 1,67x ở Low và 1,43x ở Medium). Đặc biệt, gói <strong>$50K và $100K Tight Risk</strong> có giá chuẩn hóa thấp nhất ($13,33/$100 DD), còn ở <strong>$200K Low Risk ($1.950)</strong> đơn giá giảm xuống <strong>$16,25/$100 DD</strong>.
        </ArticleParagraph>

        {/* Interactive Simulator */}
        <ArticleSubheading
          badge="3.2"
          title="Bộ mô phỏng Chi phí, Sàn Rủi ro, Giảm giá Ví Hyperliquid & Add-on 90/10"
        />

        <ArticleCard variant="indigo" className="p-4 sm:p-5 space-y-5 my-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
            <div>
              <div className="font-serif font-semibold text-base text-foreground">
                Máy tính Cấu hình Assessment Hypernova (Rulebook v1.6)
              </div>
              <p className="text-xs text-muted-foreground">
                Chọn Hạng rủi ro, Quy mô vốn, Add-on chia lời 90/10 (+15% phí) và ưu đãi giảm giá từ ví Hyperliquid Nova Score.
              </p>
            </div>
            <Badge variant="info">STATIC DRAWDOWN · 1-STEP</Badge>
          </div>

          <div className="space-y-3">
            <div>
              <div className="text-xs font-mono uppercase tracking-wider text-muted-foreground mb-1.5">
                1. Chọn hạng rủi ro (Risk Tier)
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
                2. Chọn quy mô tài khoản (Account Size)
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
                  3. Tỷ lệ chia lời (Profit Split)
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    variant={!split90 ? "default" : "outline"}
                    onClick={() => setSplit90(false)}
                  >
                    80/20 Chuẩn (+0%)
                  </Button>
                  <Button
                    size="sm"
                    variant={split90 ? "default" : "outline"}
                    onClick={() => setSplit90(true)}
                  >
                    90/10 Add-on (+15% phí)
                  </Button>
                </div>
              </div>

              <div>
                <div className="text-xs font-mono uppercase tracking-wider text-muted-foreground mb-1.5">
                  4. Giảm giá kết nối ví Hyperliquid (Nova Score)
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {NOVA_DISCOUNTS.map((disc) => (
                    <Button
                      key={disc}
                      size="sm"
                      variant={novaDiscount === disc ? "default" : "outline"}
                      onClick={() => setNovaDiscount(disc)}
                    >
                      {disc === 0 ? "Không giảm" : `-${disc}%`}
                    </Button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-2">
            <div className="rounded-lg border border-border bg-card p-3 space-y-1">
              <div className="text-[11px] font-mono uppercase text-muted-foreground">Phí thi thực trả (USDC)</div>
              <div className="font-mono text-lg font-bold text-primary">{formatUsd(finalFee, 2)}</div>
              <div className="text-[11px] text-muted-foreground">
                Gốc {formatUsd(baseFee)} · ${costPer100Dd.toFixed(2)} / $100 DD
              </div>
            </div>

            <div className="rounded-lg border border-border bg-card p-3 space-y-1">
              <div className="text-[11px] font-mono uppercase text-muted-foreground">Mục tiêu đậu ({spec.targetPct}%)</div>
              <div className="font-mono text-lg font-bold text-emerald-600 dark:text-emerald-400">
                +{formatUsd(profitTargetUsd)}
              </div>
              <div className="text-[11px] text-muted-foreground">
                Hệ số áp lực {pressureRatio.toFixed(2)}x · Pass {spec.passRate}
              </div>
            </div>

            <div className="rounded-lg border border-border bg-card p-3 space-y-1">
              <div className="text-[11px] font-mono uppercase text-muted-foreground">
                Sàn Static Max DD ({spec.maxDdPct}%)
              </div>
              <div className="font-mono text-lg font-bold text-rose-600 dark:text-rose-400">
                {formatUsd(staticFloorUsd)}
              </div>
              <div className="text-[11px] text-muted-foreground">
                Đệm tổng -{formatUsd(maxDdUsd)} (cố định vĩnh viễn)
              </div>
            </div>

            <div className="rounded-lg border border-border bg-card p-3 space-y-1">
              <div className="text-[11px] font-mono uppercase text-muted-foreground">
                Sàn Daily Ngày 1 ({spec.dailyPct}%)
              </div>
              <div className="font-mono text-lg font-bold text-amber-600 dark:text-amber-400">
                {formatUsd(dailyFloorDay1Usd)}
              </div>
              <div className="text-[11px] text-muted-foreground">
                Đệm ngày -{formatUsd(dailyDdUsd)} · Reset 07:00 VN
              </div>
            </div>
          </div>

          <div className="rounded-lg border border-border bg-muted/40 p-3.5 text-xs sm:text-sm text-muted-foreground space-y-1">
            <div>
              <strong className="text-foreground">Dự phóng rút tiền Funded (khi kiếm +10% = +{formatUsd(sampleTenPctGross)}):</strong>{" "}
              Bạn nhận ròng{" "}
              <strong className="text-emerald-600 dark:text-emerald-400">{formatUsd(sampleNetPayout)}</strong> USDC{" "}
              (tỷ lệ {split90 ? "90%" : "80%"}), gấp{" "}
              <strong className="text-foreground">{(sampleNetPayout / Math.max(finalFee, 1)).toFixed(1)}x</strong>{" "}
              phí thi thực trả.
            </div>
            {split90 ? (
              <div>
                <strong className="text-foreground">Điểm hòa vốn Add-on 90/10:</strong> Khoản phụ phí +15% sau giảm giá là{" "}
                <strong className="text-foreground">{formatUsd(effectiveAddOnExtra, 2)}</strong>; bạn chỉ cần rút tổng cộng{" "}
                <strong className="text-primary">
                  {formatUsd(addOnBreakEvenGrossProfit)} lợi nhuận gộp ({addOnBreakEvenPct.toFixed(2)}% vốn)
                </strong>{" "}
                trên tài khoản Funded là phần +10% chia thêm sẽ hòa vốn phụ phí — rất hời nếu bạn xác định giữ tài khoản lâu dài!
              </div>
            ) : (
              <div>
                <strong className="text-foreground">Mẹo Add-on 90/10:</strong> Nếu bật Add-on 90/10 (+15% phí = +{formatUsd(baseFee * 0.15 * (1 - novaDiscount / 100), 2)}), bạn chỉ cần tạo ra{" "}
                <strong className="text-primary">
                  {formatUsd((baseFee * 0.15 * (1 - novaDiscount / 100)) / 0.1)} lãi gộp
                </strong>{" "}
                ở vòng Funded là đã lời hoàn toàn phần chênh lệch so với gói 80/20.
              </div>
            )}
          </div>
        </ArticleCard>
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 4: HAI GIỚI HẠN EQUITY & QUY TẮC BREACH              */}
      {/* ============================================================ */}
      <ArticleSection
        id="hai-gioi-han-equity-va-breach"
        title="Hai giới hạn Equity sống còn (Rulebook v1.6): Daily Reset 00:00 UTC & Static Max DD"
        subtitle="Phân biệt rõ Balance chốt ngày vs. Equity thả nổi, cách sàn Daily hấp thụ tiền rút Payout và sai lầm chết người khi hiểu sai Breach Price."
        icon={ShieldCheckIcon}
      >
        <ArticleParagraph>
          Triết lý thiết kế luật của Hypernova gói gọn trong một câu duy nhất ở Mục 13 Rulebook v1.6:{" "}
          <em>
            "Hai giới hạn Equity — Max Daily Loss và Max Drawdown — là hai quy tắc duy nhất có thể làm cháy tài khoản của bạn."
          </em>{" "}
          Cả hai giới hạn này <strong>giữ nguyên không đổi</strong> khi bạn chuyển từ Assessment sang Funded và được quét theo thời gian thực dựa trên{" "}
          <strong>Equity = Balance + Lãi/Lỗ thả nổi (tính theo Mark Price từ Hyperliquid)</strong>.
        </ArticleParagraph>

        <ArticleImage
          src="/images/blog/hypernova-onchain-prop-firm-luat-so-lieu-va-co-che-2026/co-che-static-drawdown-va-daily-reset.jpg"
          alt="Minh họa cơ chế sàn Static Max Drawdown cố định vĩnh viễn bên dưới đường Equity và đường chân trời Daily Loss reset mỗi 00:00 UTC"
          caption="Khác với các quỹ dùng Trailing Drawdown đuổi theo đỉnh Equity, sàn Max Drawdown của Hypernova là một nền móng bất biến tính một lần duy nhất theo vốn gốc. Càng kiếm nhiều lãi, lớp đệm an toàn giữa tài khoản và sàn chết càng dày."
        />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 my-4">
          <ArticleCard variant="amber" className="p-4 space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-serif font-semibold text-foreground">1. Max Daily Loss (3% / 4% / 5%)</span>
              <Badge variant="warning">RESET 07:00 SÁNG VN</Badge>
            </div>
            <div className="font-mono text-xs bg-muted/60 rounded px-2.5 py-2 text-foreground">
              Daily Equity Limit = Balance lúc 00:00 UTC × (1 − Daily Loss %)
            </div>
            <ul className="list-disc pl-4 space-y-1 text-xs text-muted-foreground">
              <li>
                Chụp <strong>Balance đã đóng (closed P&amp;L)</strong> lúc <code>00:00 UTC</code> (tức <strong>07:00 sáng giờ Việt Nam</strong>), <strong>không tính lãi thả nổi</strong> vào mốc nền — thuận lợi hơn hẳn các quỹ lấy <code>max(Balance, Equity)</code>!
              </li>
              <li>
                Nhưng <strong>quét vi phạm theo Equity thả nổi</strong>: nếu trong ngày đang lỗ thả nổi chạm đúng vạch này dù chỉ 1 tích tắc, tài khoản bị đóng sạch lệnh và khóa vĩnh viễn.
              </li>
              <li>
                <strong>Bảo vệ ngày Payout:</strong> Rút lời KHÔNG bị tính là lỗ ngày. Sàn Daily Loss tự hạ đúng bằng số tiền rút để không gây oan sai.
              </li>
            </ul>
          </ArticleCard>

          <ArticleCard variant="emerald" className="p-4 space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-serif font-semibold text-foreground">2. Max Drawdown (3% / 6% / 7% / 8%)</span>
              <Badge variant="success">STATIC VĨNH VIỄN</Badge>
            </div>
            <div className="font-mono text-xs bg-muted/60 rounded px-2.5 py-2 text-foreground">
              Max DD Equity Limit = Starting Balance × (1 − Drawdown %)
            </div>
            <ul className="list-disc pl-4 space-y-1 text-xs text-muted-foreground">
              <li>
                Tính duy nhất 1 lần lúc tạo tài khoản và ghi cứng vào hợp đồng <code>TradingAccounts</code> trên Arbitrum. <strong>Lãi không kéo sàn lên, lỗ không đẩy sàn xuống</strong>.
              </li>
              <li>
                Trên gói $50K Low Risk (6% DD), sàn cố định vĩnh viễn ở <strong>$47.000</strong>. Nếu bạn kiếm lên $56.000 rồi rút hết $6.000 lời, tài khoản về $50.000 và sàn vẫn nằm nguyên ở $47.000 (trọn vẹn $3.000 đệm như ngày đầu).
              </li>
              <li>
                <strong>Cảnh báo sớm 90%:</strong> Hệ thống gửi thông báo khi Equity tiêu thụ 90% hạn mức, nhưng với nến giật mạnh crypto 10x, giá có thể xuyên qua trước khi bạn kịp phản ứng.
              </li>
            </ul>
          </ArticleCard>
        </div>

        <HypernovaDrawdownMechanicsChart />

        <ArticleCallout
          variant="warning"
          title="3 chi tiết kỹ thuật trong Rulebook v1.6 & Terminal Docs mà trader mới hay bỏ sót"
          icon={AlertTriangleIcon}
        >
          <ol className="list-decimal pl-5 space-y-1.5">
            <li>
              <strong>Đậu vòng thi cũng tính theo Equity thả nổi (v1.4):</strong> Ngay khoảnh khắc Equity chạm mục tiêu 9% (Tight) hoặc 10% (Low/Medium/High), dù bạn chưa bấm chốt lời, bộ máy Hypernova sẽ <strong>tự động đóng toàn bộ vị thế mở, hủy hết lệnh chờ và ghi nhận đậu</strong>.
            </li>
            <li>
              <strong>Không có Soft Breach, không Reset, không ân hạn:</strong> Chạm vạch là đóng lệnh vĩnh viễn. Bạn chỉ có quyền gửi yêu cầu rà soát kỹ thuật tới <code>legal@hypernova.xyz</code> trong vòng 7 ngày nếu nghi ngờ lỗi hệ thống (Terms of Use), và phán quyết cuối cùng thuộc về Hypernova.
            </li>
            <li>
              <strong>Đọc đúng đường Breach Price trên biểu đồ:</strong> Terminal hiển thị trực tiếp mức giá cháy trên chart; mặc định đã tính kèm <em>phí Taker khi đóng vị thế</em> nhưng <strong>chưa bao gồm trượt giá (slippage)</strong> khi thị trường biến động mạnh. Luôn đặt Stop Loss cách Breach Price một vùng đệm an toàn tối thiểu 15%–20% khoảng cách rủi ro.
            </li>
          </ol>
        </ArticleCallout>
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 5: PAYOUT ON-CHAIN, KYC SUMSUB & NOVA SCORE          */}
      {/* ============================================================ */}
      <ArticleSection
        id="payout-onchain-kyc-va-nova-score"
        title="Payout 6,2 Giây qua Smart Contract, KYC Sumsub & Nova Score (Giảm tới 80% phí)"
        subtitle="Quy trình rút USDC trên Arbitrum, trần rút Private Beta $10.000/ngày, điều kiện 1 lệnh round-trip và cách tận dụng ví Hyperliquid để giảm giá mạnh gói thi."
        icon={CoinsIcon}
      >
        <ArticleParagraph>
          Tốc độ thanh toán là vũ khí cạnh tranh lớn nhất của Hypernova. Khi bạn đóng vị thế cuối cùng trên tài khoản Funded (trạng thái <em>flat</em>), hệ thống tự động chốt Equity xuống hợp đồng thông minh Arbitrum trong vài giây. Bạn chỉ cần vào mục <strong>Payouts</strong>, chọn tỷ lệ rút (25% / 50% / 75% / Max hoặc số tiền tùy ý), <strong>ký xác nhận 1 lần trong app</strong> (không mất phí gas ETH) — hợp đồng <code>Vault</code> sẽ tự động chia tỷ lệ 80/20 hoặc 90/10 và bắn USDC về ví nhúng sau trung bình <strong>6,2 giây</strong> (50% lệnh hoàn tất trong 5–7,5 giây; 40% trong 7,5–10 giây; 10% trong 10–12,5 giây theo 10 lệnh mới nhất trên <code>/stats</code>).
        </ArticleParagraph>

        <ArticleImage
          src="/images/blog/hypernova-onchain-prop-firm-luat-so-lieu-va-co-che-2026/luong-payout-6-giay-va-nova-score.jpg"
          alt="Minh họa luồng tất toán Payout USDC qua chữ ký ví hợp đồng thông minh trong 6 giây kết hợp radar chấm điểm 5 trụ cột Nova Score"
          caption="Cơ chế tự động hóa kép của Hypernova: Chữ ký mã hóa từ ví tự quản kích hoạt Vault nhả USDC tức thì trong ~6,2 giây (trái), song song với hệ thống chấm điểm chất lượng giao dịch 5 trụ cột Nova Score (phải)."
        />

        <ArticleSubheading badge="5.1" title="6 điều kiện & giới hạn rút tiền thực tế cần nắm chắc" />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 my-4">
          <ArticleCard className="p-4 space-y-1.5">
            <div className="font-serif font-semibold text-sm text-foreground">
              1. Tài khoản bắt buộc phải "Flat" hoàn toàn
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Không còn vị thế mở, không còn lệnh Limit/Stop chờ, không có TWAP đang chạy và không có lệnh Pair Trade chờ khớp. Bạn có thể bấm nút <strong>Clear Blockers</strong> ngay trên trang Payouts để dọn sạch trước khi rút.
            </p>
          </ArticleCard>

          <ArticleCard className="p-4 space-y-1.5">
            <div className="font-serif font-semibold text-sm text-foreground">
              2. KYC Sumsub &amp; Chữ ký Hợp đồng Funded On-Chain
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Không cần KYC khi mua thi, nhưng bắt buộc duyệt <strong>KYC qua Sumsub</strong> (18+, hộ chiếu/CCCD/GPLX + selfie, thường xong trong vài phút) và ký mã hóa <em>Funded Trader Agreement</em> bằng ví trước khi kích hoạt tài khoản Funded và rút tiền.
            </p>
          </ArticleCard>

          <ArticleCard className="p-4 space-y-1.5">
            <div className="font-serif font-semibold text-sm text-foreground">
              3. Không tối thiểu, nhưng cần 1 vòng lệnh giữa 2 lần rút
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Lãi $10 hay $5.000 đều rút được ngay, không giới hạn số lần rút trong ngày. Tuy nhiên, sau mỗi lệnh payout thành công, bạn phải <strong>mở và đóng ít nhất 1 giao dịch khứ hồi (round-trip)</strong> để kích hoạt lại chu kỳ settlement on-chain cho lần rút kế tiếp.
            </p>
          </ArticleCard>

          <ArticleCard className="p-4 space-y-1.5">
            <div className="font-serif font-semibold text-sm text-foreground">
              4. Trần rút Private Beta: $10.000 lợi nhuận gộp / ngày UTC
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Áp dụng trên tổng mọi tài khoản Funded của 1 người dùng mỗi ngày (reset <code>00:00 UTC</code>). Điều này giải thích chính xác vì sao lệnh rút đơn lẻ lớn nhất lịch sử trên <code>/stats</code> dừng ở đúng <strong>$9.000</strong> ($10.000 gộp × 90% split).
            </p>
          </ArticleCard>
        </div>

        <ArticleSubheading
          badge="5.2"
          title="Giải mã Nova Score (0–100) & Cách nối ví Hyperliquid nhận giảm giá tới 80%"
        />

        <ArticleParagraph>
          <strong>Nova Score</strong> là hệ thống chấm điểm chất lượng giao dịch định lượng từ <strong>0 đến 100</strong> (mốc <strong>50</strong> là trung tính), cập nhật mỗi đêm lúc <code>00:00 UTC</code> trên cửa sổ cuốn 30 ngày và có trọng số suy giảm theo thời gian (<em>half-life 30 ngày</em>, cắt ngưỡng sau 180 ngày). Hiện Nova Score đang ở <strong>giai đoạn hiệu chuẩn (calibration phase)</strong> — mang tính thông tin và chưa ảnh hưởng đến quyền rút tiền hay giới hạn rủi ro — nhưng đã vận hành cơ chế{" "}
          <strong>giảm giá 10%–80% phí thi cực kỳ giá trị</strong> cho trader có lịch sử Perps trên Hyperliquid.
        </ArticleParagraph>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 my-4">
          <ArticleCard className="p-0 overflow-hidden">
            <div className="px-4 py-3 border-b border-border flex items-center justify-between">
              <span className="font-serif font-semibold text-sm text-foreground">
                5 trụ cột tính Raw Score (0 – 100)
              </span>
              <Badge variant="info">CONFIDENCE SHRINKAGE</Badge>
            </div>
            <Table density="compact" striped>
              <Table.Header>
                <Table.Row>
                  <Table.Head>Thành phần</Table.Head>
                  <Table.Head>Trọng số</Table.Head>
                  <Table.Head>Tiêu chí đo lường</Table.Head>
                </Table.Row>
              </Table.Header>
              <Table.Body>
                {NOVA_COMPONENTS_ROWS.map((row) => (
                  <Table.Row key={row.component}>
                    <Table.Cell className="font-semibold text-xs text-foreground whitespace-nowrap">
                      {row.component}
                    </Table.Cell>
                    <Table.Cell className="font-mono text-xs font-bold text-primary">{row.weight}</Table.Cell>
                    <Table.Cell className="text-xs text-muted-foreground">{row.measure}</Table.Cell>
                  </Table.Row>
                ))}
              </Table.Body>
            </Table>
          </ArticleCard>

          <ArticleCard className="p-0 overflow-hidden">
            <div className="px-4 py-3 border-b border-border flex items-center justify-between">
              <span className="font-serif font-semibold text-sm text-foreground">
                Biểu giảm giá khi nối ví Hyperliquid (tối đa 3 ví)
              </span>
              <Badge variant="success">UP TO -80% FEE</Badge>
            </div>
            <Table density="compact" striped>
              <Table.Header>
                <Table.Row>
                  <Table.Head>Điểm ví HL</Table.Head>
                  <Table.Head>Giảm giá</Table.Head>
                  <Table.Head>Điều kiện áp dụng</Table.Head>
                </Table.Row>
              </Table.Header>
              <Table.Body>
                {NOVA_DISCOUNT_ROWS.map((row) => (
                  <Table.Row key={row.score}>
                    <Table.Cell className="font-mono text-xs font-semibold text-foreground whitespace-nowrap">
                      {row.score}
                    </Table.Cell>
                    <Table.Cell className="font-mono text-xs font-bold text-emerald-600 dark:text-emerald-400">
                      {row.discount}
                    </Table.Cell>
                    <Table.Cell className="text-xs text-muted-foreground">{row.note}</Table.Cell>
                  </Table.Row>
                ))}
              </Table.Body>
            </Table>
          </ArticleCard>
        </div>

        <ArticleParagraph>
          Điểm tinh tế trong công thức Nova Score là hệ số tin cậy{" "}
          <code>Confidence = min(1, sqrt(Trades / 20)) × min(1, Days / 8) × Coverage</code>: nếu bạn mới đánh ít lệnh hoặc nghỉ nhiều ngày (<em>idle days</em>), điểm trên 50 sẽ bị kéo về mốc trung tính theo công thức{" "}
          <code>Displayed = 50 + Confidence × (Raw − 50)</code>. Khi đạt đủ 20 lệnh đóng (cùng mã và cùng chiều trong 1 ngày UTC gộp thành 1 trade) trong 30 ngày gần nhất, hồ sơ chuyển từ <em>Provisional</em> sang <em>Established</em> và xếp hạng League: <strong>Bronze (0–29)</strong>, <strong>Iron (30–44)</strong>, <strong>Silver (45–54)</strong>, <strong>Gold (55–64)</strong>, <strong>Platinum (65+)</strong> và <strong>Diamond</strong> (sắp mở). Lưu ý: nối ví Hyperliquid chỉ cần ký thông điệp xác minh sở hữu (không mất phí, không lộ địa chỉ ví công khai), nhưng hiện chưa hỗ trợ gỡ ví đã nối.
        </ArticleParagraph>
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 6: 108 THỊ TRƯỜNG, ĐÒN BẨY, BIỂU PHÍ 04/12 & API     */}
      {/* ============================================================ */}
      <ArticleSection
        id="thi-truong-don-bay-phi-va-api"
        title="108 Thị trường Perps 24/7, Đòn bẩy, Biểu phí mới 04/12/2026 & Public API"
        subtitle="Danh mục đa tài sản Crypto – Cổ phiếu Mỹ – Hàng hóa – Pre-IPO Anthropic – FX, cấu trúc phí vừa cập nhật ngày 04/12/2026, lệnh TWAP/Chase/Pair và REST API v1."
        icon={ZapIcon}
      >
        <ArticleParagraph>
          Toàn bộ <strong>108 hợp đồng Perpetual Futures</strong> trên Hypernova đều định giá bằng USD và giao dịch liên tục{" "}
          <strong>24/7 kể cả cuối tuần lẫn ngày lễ</strong> — nghĩa là bạn có thể Long/Short cổ phiếu <code>NVDA</code>, <code>AAPL</code>, <code>TSLA</code>, <code>SPCX</code> (SpaceX), cổ phiếu tiền IPO <code>ANT</code> (Anthropic) hay <code>GOLD</code>, <code>SP500</code>, <code>EURUSD</code> ngay trong đêm Chủ Nhật theo giá thị trường Hyperliquid.
        </ArticleParagraph>

        <ArticleCard className="p-0 overflow-hidden my-4">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Nhóm tài sản</Table.Head>
                <Table.Head>Số mã</Table.Head>
                <Table.Head>Trần đòn bẩy theo mã (Cross Margin)</Table.Head>
                <Table.Head>Trần vị thế</Table.Head>
                <Table.Head>Phí Maker / Taker (từ 04/12/2026)</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {MARKET_CLASSES_ROWS.map((row) => (
                <Table.Row key={row.assetClass}>
                  <Table.Cell className="font-semibold text-foreground whitespace-nowrap">{row.assetClass}</Table.Cell>
                  <Table.Cell className="font-mono text-xs font-bold text-primary whitespace-nowrap">
                    {row.count}
                  </Table.Cell>
                  <Table.Cell className="text-xs text-muted-foreground">{row.leverage}</Table.Cell>
                  <Table.Cell className="font-mono text-xs whitespace-nowrap">{row.posCap}</Table.Cell>
                  <Table.Cell className="font-mono text-xs font-semibold text-foreground whitespace-nowrap">
                    {row.fees}
                  </Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        </ArticleCard>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 my-4">
          <ArticleCard variant="blue" className="p-4 space-y-1.5">
            <div className="font-mono text-xs uppercase tracking-wider text-muted-foreground">
              Cập nhật phí 04/12/2026
            </div>
            <div className="font-serif font-semibold text-foreground">Tăng nhẹ Maker/Taker so với bản cũ</div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Từ ngày <strong>04/12/2026</strong>, phí Crypto tăng nhẹ từ 0,01%/0,04% lên <strong>0,015% Maker / 0,045% Taker</strong>; TradFi từ 0% Maker lên <strong>0,005% Maker</strong> (Taker 0,03% Cổ phiếu, 0,01% FX/Vàng/Indices). Mọi lệnh Market, Stop, TP và SL đều tính phí Taker trên <em>giá khớp thực tế</em>.
            </p>
          </ArticleCard>

          <ArticleCard variant="indigo" className="p-4 space-y-1.5">
            <div className="font-mono text-xs uppercase tracking-wider text-muted-foreground">
              Funding Rate theo giờ UTC
            </div>
            <div className="font-serif font-semibold text-foreground">Không chia tỷ lệ (No Proration)</div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Áp trực tiếp theo funding rate hàng giờ của Hyperliquid đúng mốc tròn giờ UTC. Mở lệnh lúc <code>10:59 UTC</code> giữ qua <code>11:00 UTC</code> phải trả trọn kỳ funding đó; mở <code>10:30</code> đóng <code>10:55</code> thì <strong>miễn phí hoàn toàn</strong>.
            </p>
          </ArticleCard>

          <ArticleCard variant="emerald" className="p-4 space-y-1.5">
            <div className="font-mono text-xs uppercase tracking-wider text-muted-foreground">
              Lệnh nâng cao &amp; Public API v1
            </div>
            <div className="font-serif font-semibold text-foreground">TWAP · Chase · Pair · REST API</div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Terminal hỗ trợ <strong>Scale</strong> (tới 20 lệnh limit), <strong>TWAP</strong> (1 phút – 24h), <strong>Chase Limit</strong> (bám sát Best Bid/Ask lấy phí Maker) và <strong>Pair Trading</strong> (Long/Short theo tỷ lệ 2 mã). Ngoài ra có API <code>hypernova.xyz/api/v1</code> (đang pilot, tối đa 5 khóa <code>hn_live_</code>).
            </p>
          </ArticleCard>
        </div>

        <ArticleParagraph>
          Một điểm cộng về kỹ thuật: Hypernova áp dụng cơ chế <strong>Cross Margin</strong> nhưng <strong>KHÔNG thanh lý theo Maintenance Margin (MMR)</strong>; thay vào đó tài khoản chỉ đóng lệnh khi chạm 2 ngưỡng Equity (Daily Loss hoặc Max DD). Ngoài ra, mọi lệnh Market mở vị thế có sẵn lá chắn <strong>Max Slippage 3%</strong> (tùy chỉnh được) và tính năng <strong>Post-Only</strong> giúp bảo vệ trader khỏi trượt giá bất thường trên các altcoin sổ mỏng.
        </ArticleParagraph>
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 7: 10 QUYỀN TỰ DO VS. 9 HÀNH VI BỊ CẤM (v1.6)        */}
      {/* ============================================================ */}
      <ArticleSection
        id="tu-do-va-9-dieu-cam-v1-6"
        title="Ranh giới đỏ: 10 Quyền Tự Do Giao Dịch vs. 9 Hành Vi Bị Cấm Vĩnh Viễn (v1.6)"
        subtitle="Hiểu chính xác những gì Hypernova nới lỏng hoàn toàn so với quỹ CFD truyền thống và 4 điều khoản hành vi dễ khiến bạn mất trắng tài khoản nếu chủ quan."
        icon={ScaleIcon}
      >
        <ArticleSubheading badge="7.1" title="10 rào cản đã bị Hypernova dỡ bỏ hoàn toàn (Mục 13 Rulebook)" />

        <ArticleCard className="p-0 overflow-hidden my-4">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Nhóm quy tắc truyền thống</Table.Head>
                <Table.Head>Trạng thái tại Hypernova (v1.6)</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {FREEDOMS_ROWS.map((row) => (
                <Table.Row key={row.rule}>
                  <Table.Cell className="font-semibold text-foreground whitespace-nowrap">{row.rule}</Table.Cell>
                  <Table.Cell className="text-xs sm:text-sm text-muted-foreground">{row.status}</Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        </ArticleCard>

        <ArticleSubheading badge="7.2" title="9 điều khoản hành vi bị cấm tuyệt đối (Mục 14 Rulebook v1.6)" />

        <ArticleCard className="p-0 overflow-hidden my-4">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Điều khoản bị cấm</Table.Head>
                <Table.Head>Mức độ rủi ro</Table.Head>
                <Table.Head>Nội dung cụ thể &amp; ranh giới cần nhớ</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {PROHIBITED_ROWS.map((row) => (
                <Table.Row key={row.clause}>
                  <Table.Cell className="font-semibold text-foreground">{row.clause}</Table.Cell>
                  <Table.Cell className="whitespace-nowrap">
                    <Badge
                      variant={
                        row.risk === "Rất dễ dính" || row.risk === "Nghiêm trọng"
                          ? "destructive"
                          : row.risk === "Vùng xám lớn" || row.risk === "Cao"
                            ? "warning"
                            : "secondary"
                      }
                    >
                      {row.risk}
                    </Badge>
                  </Table.Cell>
                  <Table.Cell className="text-xs sm:text-sm text-muted-foreground">{row.detail}</Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        </ArticleCard>

        <ArticleCallout
          variant="warning"
          title="Chú ý đặc biệt tới Điều 1 (Hedging tương quan) & Điều 7–8 (Vùng xám xét duyệt)"
          icon={ShieldAlertIcon}
        >
          <p>
            Hai lần cập nhật gần nhất (<strong>v1.5 ngày 20/11</strong> và <strong>v1.6 ngày 28/11/2026</strong>) đều xoay quanh việc siết chặt <strong>Cross-Account Hedging</strong>: nếu bạn đang giữ Long <code>BTC</code> trên tài khoản Funded và đồng thời mở Short <code>ETH</code> hoặc Short <code>SOL</code> trên một tài khoản Assessment khác của chính mình, hệ thống giám sát tự động có quyền gắn cờ <em>hedging trên tài sản tương quan</em> và khóa toàn bộ tài khoản!
          </p>
          <p>
            Bên cạnh đó, Điều 7 (<em>Strategy Switching</em>) và Điều 8 (<em>Non-replicable strategies</em>) là hai điều khoản mang tính định tính cao nhất trong Rulebook: hãy duy trì cỡ lệnh, khung thời gian nắm giữ và phương pháp quản trị rủi ro <strong>đồng nhất từ vòng Assessment sang vòng Funded</strong> để không bao giờ rơi vào diện rà soát tuân thủ khi yêu cầu payout lớn.
          </p>
        </ArticleCallout>
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 8: SO SÁNH PROPR & DUE DILIGENCE KHÁCH QUAN          */}
      {/* ============================================================ */}
      <ArticleSection
        id="so-sanh-propr-va-due-diligence"
        title="Đối chiếu Hypernova vs. Propr (2 Quỹ hệ Hyperliquid) & Kiểm định Rủi ro Khách quan"
        subtitle="Đặt Hypernova cạnh đối thủ trực tiếp cùng hệ Hyperliquid (propr.xyz) và các quỹ CFD kỳ cựu, đồng thời mổ xẻ 4 rủi ro đối tác không thể bỏ qua."
        icon={GitBranchIcon}
      >
        <ArticleParagraph>
          Trên cùng nền tảng dữ liệu giá Hyperliquid, trader Việt Nam năm 2026 hiện có hai đại diện nổi bật là{" "}
          <strong>Hypernova</strong> (<code>hypernova.xyz</code>) và <strong>Propr</strong> (<code>propr.xyz</code> — đã được Charterm kiểm toán riêng). Bảng đối chiếu dưới đây giúp bạn thấy rõ ưu/nhược điểm từng mô hình so với quỹ CFD truyền thống:
        </ArticleParagraph>

        <ArticleCard className="p-0 overflow-hidden my-4">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Tiêu chí đối chiếu</Table.Head>
                <Table.Head>Hypernova (hypernova.xyz)</Table.Head>
                <Table.Head>Propr (propr.xyz)</Table.Head>
                <Table.Head>Quỹ CFD kỳ cựu (FTMO / The5ers)</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {COMPARISON_ROWS.map((row) => (
                <Table.Row key={row.criterion}>
                  <Table.Cell className="font-semibold text-foreground whitespace-nowrap">{row.criterion}</Table.Cell>
                  <Table.Cell className="text-xs text-primary font-medium">{row.hypernova}</Table.Cell>
                  <Table.Cell className="text-xs text-muted-foreground">{row.propr}</Table.Cell>
                  <Table.Cell className="text-xs text-muted-foreground">{row.tradCfd}</Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        </ArticleCard>

        <ArticleCallout
          variant="warning"
          title="Kiểm định Độc lập (Due Diligence): 4 rủi ro thực tế bạn phải định giá trước khi nạp tiền"
          icon={AlertTriangleIcon}
        >
          <ol className="list-decimal pl-5 space-y-1.5">
            <li>
              <strong>Tuổi đời còn trẻ &amp; lịch sử đánh giá công cộng mỏng:</strong> Mới chạy Closed Alpha từ 05/2026 (khoảng 7 tháng vận hành) và vẫn ở trạng thái Private Beta cần mã giới thiệu. Trên Trustpilot và Reddit (<code>r/PropFirmTester</code>), cộng đồng ghi nhận payout thật nhanh nhưng vẫn dè chừng vì chưa qua chu kỳ kiểm chứng nhiều năm như FTMO hay The5ers.
            </li>
            <li>
              <strong>Tỷ lệ Dự trữ / Quy mô vốn cấp (Reserve Coverage):</strong> Tại snapshot 04/12/2026, tổng Payout Reserve công khai là <strong>$638,1K USDC</strong> (giảm so với $1M khởi lập ban đầu, luân chuyển liên tục qua Vault), trong khi Funded AuM đạt <strong>$9,57M</strong> (tỷ lệ dự trữ ~6,7% AuM) và riêng 1 ngày 04/12 đã chi trả <strong>$158K</strong>. Dù mô hình vẫn xoay vòng đều từ doanh thu phí thi &amp; ví dự trữ, đây là chỉ số bạn nên tự theo dõi trên <code>hypernova.xyz/stats</code> trước mỗi lần mua gói lớn.
            </li>
            <li>
              <strong>Môi trường 100% mô phỏng &amp; Xung đột lợi ích nội tại:</strong> Hypernova tuyên bố thẳng không đẩy lệnh ra thị trường thật và chỉ có thể dùng tín hiệu trader giỏi để tự doanh trên sổ trung tâm. Theo Terms of Use, giới hạn trách nhiệm pháp lý tối đa của Hypernova đối với mọi tranh chấp chỉ bằng đúng <strong>phí thi bạn đã trả</strong>.
            </li>
            <li>
              <strong>Biến động thông số và phí trong giai đoạn Beta:</strong> Biểu phí giao dịch vừa được điều chỉnh tăng nhẹ ngay ngày <code>04/12/2026</code> và Rulebook đã cập nhật 6 lần trong 8 tháng (dù cam kết không hồi tố với tài khoản đã mở). Trần rút $10K/ngày UTC cũng là giới hạn cần tính trước nếu bạn dự định chạy quy mô $200K–$300K.
            </li>
          </ol>
        </ArticleCallout>
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 9: KHUYẾN NGHỊ, CHECKLIST 7 BƯỚC, CHANGELOG & NGUỒN  */}
      {/* ============================================================ */}
      <ArticleSection
        id="checklist-changelog-va-nguon"
        title="Chiến lược Thực chiến, Checklist 7 Bước cho Trader Việt, Changelog v1.6 & Nguồn"
        subtitle="Đề xuất chọn gói tối ưu theo số liệu on-chain, 7 bước kỷ luật trước khi xuống tiền, tóm tắt lịch sử cập nhật Rulebook và danh mục tài liệu gốc."
        icon={BookOpenIcon}
      >
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 my-4">
          <ArticlePillarCard
            pillarNumber={1}
            title="Tránh bẫy Tight Risk · Ưu tiên Low / Medium"
            badgeColor="indigo"
          >
            Dữ liệu on-chain chứng minh <strong>Medium Risk (30,7% pass)</strong> có xác suất đậu cao hơn <strong>Tight Risk (19,5%)</strong> tới 57% nhờ biên độ Static DD 7% (áp lực chỉ 1,43x thay vì 3,00x). Chỉ chọn Tight Risk nếu bạn là scalper rủi ro siêu nhỏ (&le; 0,25%/lệnh) muốn test nền tảng với $25–$50.
          </ArticlePillarCard>

          <ArticlePillarCard
            pillarNumber={2}
            title="Tận dụng Ví Hyperliquid & Add-on 90/10"
            badgeColor="emerald"
          >
            Nếu từng trade Perps trên Hyperliquid ít nhất 8 ngày (lệnh đầu &ge; 20 ngày), hãy <strong>nối ví lấy ưu đãi giảm 10%–80% phí thi</strong> trước khi thanh toán. Với gói $25K trở lên xác định đánh dài hơi, <strong>Add-on 90/10 (+15% phí)</strong> hoàn vốn rất nhanh sau chưa đầy 1,5%–2% lợi nhuận Funded.
          </ArticlePillarCard>

          <ArticlePillarCard
            pillarNumber={3}
            title="Phân bổ tỷ trọng & Kiểm tra Reserve trước khi mua"
            badgeColor="amber"
          >
            Xem Hypernova là một <strong>kênh đa dạng hóa quỹ On-Chain tốc độ cao</strong> (rút 6 giây, không consistency, trade 24/7 cả Vàng/NASDAQ/Crypto), không dồn toàn bộ ngân sách thi quỹ vào một nền tảng mới 7 tháng tuổi. Luôn kiểm tra số dư ví dự trữ trên <code>/stats</code> trước khi nâng cỡ lên $100K–$200K.
          </ArticlePillarCard>
        </div>

        <ArticleQuote
          quote="Lợi thế thực sự của Hypernova không nằm ở gói Tight Risk $25, mà ở sự kết hợp giữa Static Max Drawdown cố định vĩnh viễn, 0 luật nhất quán và dòng tiền USDC tất toán trong 6 giây — biến việc rút lãi nhỏ đều đặn mỗi tuần trở thành chiến lược phòng thủ rủi ro đối tác tối ưu nhất."
          context="Charterm Research Desk · Tổng kết kiểm toán Hypernova (Rulebook v1.6 · 04/12/2026)"
        />

        <ArticleCard className="p-4 sm:p-5 space-y-3 my-4">
          <div className="flex items-center gap-2 font-serif font-semibold text-foreground">
            <TrendingUpIcon className="h-4 w-4 text-primary shrink-0" />
            <span>Checklist 7 bước bắt buộc cho Trader Việt Nam trước khi thi Hypernova</span>
          </div>
          <ol className="list-decimal pl-5 space-y-1.5 text-xs sm:text-sm text-muted-foreground">
            <li>
              <strong>Tắt hoàn toàn VPN &amp; chuẩn bị USDC mạng Arbitrum:</strong> Chuyển đúng mạng <code>Arbitrum One</code> vào ví nhúng trong app (tránh gửi nhầm ERC-20/BSC); xuất và cất giữ cẩn thận private key của ví nhúng.
            </li>
            <li>
              <strong>Kiểm tra ưu đãi Nova Score từ ví Hyperliquid trước khi checkout:</strong> Nối tối đa 3 ví đủ điều kiện (8 ngày trade, lệnh đầu &ge; 20 ngày) để hạ phí thi 10%–80% ngay ở lần mua đầu.
            </li>
            <li>
              <strong>Đặt báo thức 07:00 sáng giờ VN (00:00 UTC) &amp; tránh giữ lệnh qua mốc tròn giờ UTC vô ích:</strong> Mốc 07:00 sáng VN chốt Balance nền cho Daily Loss 24h kế tiếp; mốc tròn giờ UTC tính trọn kỳ funding rate của Hyperliquid.
            </li>
            <li>
              <strong>Khóa cứng rủi ro 0,5%–0,75%/lệnh (Low/Medium) hoặc &le; 0,25%/lệnh (Tight):</strong> Luôn đặt Stop Loss xa Breach Price ít nhất 15%–20% khoảng cách để chừa đệm trượt giá (slippage) ngoài phí Taker.
            </li>
            <li>
              <strong>Ưu tiên lệnh Chase Limit / Post-Only để giảm 3x chi phí giao dịch:</strong> Sau điều chỉnh phí 04/12/2026, phí Maker Crypto (0,015%) rẻ bằng đúng 1/3 Taker (0,045%), và TradFi Maker (0,005%) rẻ bằng 1/6 cổ phiếu Taker (0,03%).
            </li>
            <li>
              <strong>Tuyệt đối không mở 2 chiều trái ngược trên 2 tài khoản khác nhau:</strong> Không Long BTC ở tài khoản A rồi Short BTC/ETH ở tài khoản B (vi phạm Điều 1 v1.5–v1.6); muốn hedge chỉ dùng Hedge Mode trong cùng 1 tài khoản.
            </li>
            <li>
              <strong>Hoàn tất KYC Sumsub ngay sau khi đậu &amp; rút lời định kỳ khi account flat:</strong> Không tích trữ lãi quá lớn trên tài khoản mô phỏng; nhớ đóng sạch vị thế/lệnh chờ/TWAP (bấm <em>Clear Blockers</em>) và thực hiện 1 vòng lệnh khứ hồi giữa 2 lần rút.
            </li>
          </ol>
        </ArticleCard>

        <ArticleSubheading badge="9.1" title="Tóm tắt lịch sử sửa đổi Rulebook (v1.0 -> v1.6)" />

        <ArticleCard className="p-0 overflow-hidden my-4">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Phiên bản &amp; Ngày hiệu lực</Table.Head>
                <Table.Head>Thay đổi cốt lõi (Không áp hồi tố tài khoản cũ)</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {CHANGELOG_ROWS.map((row) => (
                <Table.Row key={row.ver}>
                  <Table.Cell className="font-mono text-xs font-semibold text-primary whitespace-nowrap">
                    {row.ver}
                  </Table.Cell>
                  <Table.Cell className="text-xs sm:text-sm text-muted-foreground">{row.detail}</Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        </ArticleCard>

        <ArticleSubheading badge="9.2" title="Danh mục tài liệu gốc & nguồn kiểm chứng (04/12/2026)" />

        <ArticleCard className="p-0 overflow-hidden">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Nhóm tài liệu</Table.Head>
                <Table.Head>Đường dẫn đối chiếu</Table.Head>
                <Table.Head>Phạm vi dữ liệu trích xuất</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {SOURCES.map((item) => (
                <Table.Row key={item.source}>
                  <Table.Cell className="font-semibold text-foreground whitespace-nowrap">
                    {item.source}
                  </Table.Cell>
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
