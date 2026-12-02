"use client";

import { useState } from "react";
import {
  ActivityIcon,
  AlertTriangleIcon,
  BarChart3Icon,
  CalculatorIcon,
  CheckCircle2Icon,
  ClockIcon,
  CompassIcon,
  FlameIcon,
  HandIcon,
  ScaleIcon,
  ShieldAlertIcon,
  ShieldCheckIcon,
  TargetIcon,
  TrendingDownIcon,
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
import { Mt5EquityShadowChart } from "../diagrams/charts/mt5-equity-shadow-chart";
import { Mt5OvertradingCliffChart } from "../diagrams/charts/mt5-overtrading-cliff-chart";
import { Mt5SessionPnlChart } from "../diagrams/charts/mt5-session-pnl-chart";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { Progress } from "@/components/panelui/progress";
import { Table } from "@/components/panelui/table";
import { cn } from "@/lib/utils";

const SECTIONS: BlogSectionItem[] = [
  {
    id: "buc-tranh-tong-quan",
    label: "Hồ sơ tài khoản MT5 & nghịch lý 'có edge nhưng chưa đậu'",
    icon: BarChart3Icon,
    cat: "Bức tranh tổng quan",
  },
  {
    id: "vach-da-overtrading",
    label: "Lỗi #1: Vách đá Overtrading — 9 ngày 5+ lệnh đốt sạch -$685,79",
    icon: FlameIcon,
    cat: "Tần suất giao dịch",
  },
  {
    id: "thue-can-thiep-tay",
    label: "Lỗi #2: Thuế can thiệp tay (-$441,04) & bất đối xứng 4,2 lần",
    icon: HandIcon,
    cat: "Tâm lý thoát lệnh",
  },
  {
    id: "bat-day-nguoc-song",
    label: "Lỗi #3: Bắt đáy ngược sóng giảm -$600/oz của Vàng",
    icon: TrendingDownIcon,
    cat: "Đọc cấu trúc xu hướng",
  },
  {
    id: "ho-den-khung-gio",
    label: "Lỗi #4: Hai hố đen khung giờ (H06–07, H15–16) & Thứ Ba tử thần",
    icon: ClockIcon,
    cat: "Kỷ luật phiên",
  },
  {
    id: "bay-can-dich-va-vet-nut-ky-luat",
    label: "Lỗi #5 & #6: Hai lần nghẹt thở ở vạch 93% và vết nứt quy trình",
    icon: ShieldAlertIcon,
    cat: "Tâm lý cận đích",
  },
  {
    id: "bo-mo-phong-cai-thien",
    label: "Mô phỏng Counterfactual: Chỉ cần bỏ 1 thói quen để vượt $10.800",
    icon: CalculatorIcon,
    cat: "Kiểm định dữ liệu",
  },
  {
    id: "bay-loi-khuyen-hanh-trinh-quy",
    label: "7 lời khuyên sống sót trên hành trình giao dịch quỹ",
    icon: CompassIcon,
    cat: "Cẩm nang thực chiến",
  },
];

const KPI_CARDS = [
  {
    value: "+$435,66",
    label: "Lãi ròng thực tế trên 111 lệnh (Balance $10.435,66 · 54,5% mục tiêu Phase 1)",
  },
  {
    value: "+$876,70",
    label: "Lãi ròng Shadow nếu giữ nguyên SL/TP gốc — vượt $10.800 tại lệnh #74 (18/11)",
  },
  {
    value: "33,33%",
    label: "Tỷ lệ thắng thực tế (37W / 74L) · Payoff 2,31:1 (Avg Win +$87,57 / Avg Loss -$37,90)",
  },
  {
    value: "3,58%",
    label: "Max Drawdown thực tế ($370,05) — nằm sâu trong sàn tĩnh 10% ($1.000) của quỹ",
  },
  {
    value: "-$441,04",
    label: "Thuế can thiệp tay ròng (24 lần cắt bảo vệ cứu +$595,00 nhưng 10 lần cắt non mất -$1.036,04)",
  },
];

const ACCOUNT_PROFILE_ROWS = [
  { label: "Tài khoản & Broker", value: "Login 476790922 · GoatFunded-Server2 (2-Step GOAT Phase 1)" },
  { label: "Vốn khởi tạo & Quy tắc", value: "$10.000,00 · Target +8% ($800) · Daily Loss 4% ($400) · Static Max DD 10% ($1.000)" },
  { label: "Chuỗi dữ liệu kiểm toán", value: "15/10/2026 – 02/12/2026 (35 ngày giao dịch · 111 lệnh đóng · 100% XAUUSD.X)" },
  { label: "Tổng lãi/lỗ gộp & Chi phí", value: "Gross Profit +$3.240,09 · Gross Loss -$2.804,43 · Commission -$22,85 · Swap +$4,61" },
  { label: "Chất lượng hệ thống gốc", value: "Profit Factor 1,16 · Expectancy +$3,92/lệnh · Avg Planned R:R 8,02 (89/111 lệnh đặt 1:3)" },
  { label: "Đỉnh Equity & Chuỗi thua", value: "Đỉnh thực tế $10.747,02 (20/11) · Chuỗi thắng dài nhất 3 · Chuỗi thua dài nhất 8 (-$320,96)" },
];

const OVERTRADING_DAYS = [
  { date: "16/10/2026", trades: 6, record: "3W / 3L", actual: "+$12,81", shadow: "-$81,59", note: "Mở 6 lệnh ngay ngày giao dịch thứ hai, trong đó có 1 lệnh chồng vị thế 0,01 lot (-$8,51)." },
  { date: "26/10/2026", trades: 5, record: "1W / 4L", actual: "-$68,40", shadow: "-$97,28", note: "Thua liên tiếp từ phiên Á sang phiên Mỹ khi cố bám theo nhịp hồi." },
  { date: "27/10/2026", trades: 5, record: "1W / 4L", actual: "-$51,68", shadow: "-$44,60", note: "Có lệnh cắt lãi non #46616189 (+$40,76 thay vì +$79,80) và lệnh SL siêu ngắn 0,1 USD." },
  { date: "04/11/2026", trades: 5, record: "1W / 4L", actual: "-$127,16", shadow: "-$42,72", note: "Thiệt hại -$93,68 do cắt non lệnh BUY #48725978 khi giá vừa chạy đúng hướng." },
  { date: "05/11/2026", trades: 6, record: "1W / 5L", actual: "-$133,96", shadow: "+$118,92", note: "Đáy Max DD thực tế (3,58%): hai lệnh #49090371 và #49361988 bị đóng tay làm bay -$270,56." },
  { date: "06/11/2026", trades: 5, record: "2W / 3L", actual: "+$51,44", shadow: "-$40,84", note: "Tạm hòa vốn nhờ 1 lệnh thắng +$119,76 nhưng tiêu tốn 5 lần bắn đạn." },
  { date: "20/11/2026", trades: 9, record: "2W / 7L", actual: "-$39,08", shadow: "-$43,88", note: "Chạm đỉnh $10.747,02 lúc 19:21 rồi bắn thêm 3 lệnh cuối giờ tối thứ Sáu, thua cả 3 (-$116,92)." },
  { date: "23/11/2026", trades: 6, record: "1W / 5L", actual: "-$84,00", shadow: "-$84,00", note: "Nối dài chuỗi thua lên 8 lệnh liên tiếp (-$320,96) trước khi gỡ lại 1 lệnh cuối ngày." },
  { date: "01/12/2026", trades: 6, record: "0W / 6L", actual: "-$245,76", shadow: "-$245,76", note: "Ngày tệ nhất lịch sử tài khoản: 0% thắng trên 6 lệnh ngay sau cú trượt $10.800,30 tối 30/11." },
];

const EARLY_EXIT_GROUP_A = [
  { ticket: "#49090371", date: "05/11 · 08:27", side: "SELL", entry: "4.124,60", close: "4.137,90", sl: "4.139,60", tp: "4.094,60", actual: "-$53,40", shadow: "+$119,80", delta: "-$173,20", hold: "294 phút" },
  { ticket: "#50584928", date: "11/11 · 08:01", side: "SELL", entry: "4.057,54", close: "4.066,16", sl: "4.067,54", tp: "4.027,54", actual: "-$34,68", shadow: "+$119,80", delta: "-$154,48", hold: "84 phút" },
  { ticket: "#52289307", date: "18/11 · 08:50", side: "SELL", entry: "3.777,57", close: "3.785,78", sl: "3.787,57", tp: "3.747,57", actual: "-$33,04", shadow: "+$119,80", delta: "-$152,84", hold: "170 phút" },
  { ticket: "#44906586", date: "19/10 · 10:15", side: "SELL", entry: "4.183,24", close: "4.188,47", sl: "4.193,24", tp: "4.153,24", actual: "-$21,12", shadow: "+$119,80", delta: "-$140,92", hold: "7 phút" },
];

const EARLY_EXIT_GROUP_B = [
  { ticket: "#49361988", date: "05/11 · 19:19", side: "SELL", entry: "4.118,92", close: "4.103,26", sl: "4.128,92", tp: "4.078,92", actual: "+$62,44", shadow: "+$159,80", delta: "-$97,36", hold: "141 phút" },
  { ticket: "#48725978", date: "04/11 · 10:44", side: "BUY", entry: "4.034,51", close: "4.041,09", sl: "4.024,51", tp: "4.064,51", actual: "+$26,12", shadow: "+$119,80", delta: "-$93,68", hold: "196 phút" },
  { ticket: "#54652417", date: "30/11 · 17:09", side: "SELL", entry: "3.644,33", close: "3.628,94", sl: "3.654,33", tp: "3.609,33", actual: "+$61,28", shadow: "+$139,72", delta: "-$78,44", hold: "334 phút" },
  { ticket: "#45332796", date: "20/10 · 18:18", side: "SELL", entry: "4.139,06", close: "4.125,46", sl: "4.149,06", tp: "4.109,06", actual: "+$54,20", shadow: "+$119,80", delta: "-$65,60", hold: "180 phút" },
  { ticket: "#45559705", date: "21/10 · 17:32", side: "SELL", entry: "4.132,47", close: "4.092,59", sl: "4.142,47", tp: "4.082,47", actual: "+$162,78", shadow: "+$203,26", delta: "-$40,48", hold: "809 phút" },
  { ticket: "#46616189", date: "27/10 · 14:09", side: "BUY", entry: "4.012,04", close: "4.022,28", sl: "4.002,04", tp: "4.032,04", actual: "+$40,76", shadow: "+$79,80", delta: "-$39,04", hold: "124 phút" },
];

const DIRECTION_ROWS = [
  { side: "SELL (Thuận xu hướng)", count: 82, wins: 29, wr: "35,4%", pf: "1,34", avgWin: "+$92,93", avgLoss: "-$38,08", actual: "+$676,77", shadow: "+$1.220,13" },
  { side: "BUY (Bắt đáy ngược sóng)", count: 29, wins: 8, wr: "27,6%", pf: "0,69", avgWin: "+$68,14", avgLoss: "-$37,44", actual: "-$241,11", shadow: "-$343,43" },
];

const SESSION_ROWS = [
  { window: "H04–05", vn: "09:00–11:00 VN", desc: "Phiên Á sớm", trades: 7, wins: 4, wr: "57,1%", actual: "+$222,48", shadow: "+$143,48" },
  { window: "H06–07", vn: "11:00–13:00 VN", desc: "Chuyển giao Á → Âu (Hố đen 1)", trades: 11, wins: 1, wr: "9,1%", actual: "-$254,95", shadow: "-$353,39" },
  { window: "H08–09", vn: "13:00–15:00 VN", desc: "Mở cửa London (Cắt non nặng nhất)", trades: 19, wins: 5, wr: "26,3%", actual: "-$40,32", shadow: "+$353,56" },
  { window: "H10–14", vn: "15:00–20:00 VN", desc: "London Core & Tiền Mỹ (Khung vàng)", trades: 28, wins: 13, wr: "46,4%", actual: "+$709,20", shadow: "+$750,64" },
  { window: "H15–16", vn: "20:00–22:00 VN", desc: "Mở cửa New York / Quét thanh khoản (Hố đen 2)", trades: 18, wins: 3, wr: "16,7%", actual: "-$392,00", shadow: "-$414,64" },
  { window: "H17–19", vn: "22:00–01:00 VN", desc: "Giữa phiên Mỹ ổn định cấu trúc", trades: 23, wins: 10, wr: "43,5%", actual: "+$187,37", shadow: "+$397,97" },
  { window: "H20–22", vn: "01:00–04:00 VN", desc: "Cuối phiên Mỹ / Rollover", trades: 5, wins: 1, wr: "20,0%", actual: "+$3,88", shadow: "-$0,92" },
];

const DOW_ROWS = [
  { day: "Thứ Hai", trades: 24, wins: 8, wr: "33,3%", actual: "+$54,64", shadow: "+$111,20", verdict: "Khởi động ổn định" },
  { day: "Thứ Ba", trades: 21, wins: 5, wr: "23,8%", actual: "-$216,85", shadow: "-$169,93", verdict: "Ngày xả máu nặng nhất (gồm cú 0W/6L ngày 01/12)" },
  { day: "Thứ Tư", trades: 20, wins: 9, wr: "45,0%", actual: "+$510,82", shadow: "+$916,78", verdict: "Ngày sinh lời chủ lực — Shadow đủ vượt Phase 1" },
  { day: "Thứ Năm", trades: 15, wins: 4, wr: "26,7%", actual: "+$53,08", shadow: "+$275,64", verdict: "Cắt non lấy mất +$222,56 lợi nhuận kỳ vọng" },
  { day: "Thứ Sáu", trades: 31, wins: 11, wr: "35,5%", actual: "+$33,97", shadow: "-$256,99", verdict: "Mật độ lệnh cao nhất tuần (31 lệnh), dễ tilt cuối phiên" },
];

const REENTRY_ROWS = [
  { bucket: "Vào lại <= 15 phút sau khi thua", trades: 13, wins: 4, wr: "30,8%", actual: "-$82,68", shadow: "-$19,32", note: "Phản xạ trả thù ngay lập tức trước khi thị trường tạo cấu trúc mới." },
  { bucket: "Nghỉ 15–60 phút sau khi thua", trades: 21, wins: 11, wr: "52,4%", actual: "+$700,76", shadow: "+$947,32", note: "Khoảng nghỉ lý tưởng để hoàn thành 1–4 cây nến M15 xác nhận lại hướng đi." },
  { bucket: "Nghỉ 60–180 phút sau khi thua", trades: 15, wins: 2, wr: "13,3%", actual: "-$295,48", shadow: "-$208,96", note: "Thường trùng nhịp chuyển giao sang khung giờ mở cửa New York (H15–16)." },
  { bucket: "Nghỉ > 180 phút sau khi thua", trades: 24, wins: 7, wr: "29,2%", actual: "+$162,25", shadow: "+$167,81", note: "Chuyển sang phiên sau hoặc ngày hôm sau với trạng thái trung tính." },
  { bucket: "Mở lệnh sau lệnh thắng / lệnh đầu ngày", trades: 38, wins: 13, wr: "34,2%", actual: "-$49,19", shadow: "-$10,15", note: "Tâm lý hưng phấn hoặc chủ quan sau lệnh thắng kéo tỷ lệ thắng về trung bình." },
];

type ScenarioId = "actual" | "shadow" | "cap4" | "sell_only" | "no_blackhole";

const WHAT_IF_SCENARIOS: Record<
  ScenarioId,
  {
    id: ScenarioId;
    label: string;
    shortTitle: string;
    trades: number;
    netPnl: number;
    finalBalance: number;
    targetPct: number;
    passed: boolean;
    badge: string;
    summary: string;
    detail: string;
  }
> = {
  actual: {
    id: "actual",
    label: "1. Thực tế MT5",
    shortTitle: "Kết quả thực tế (111 lệnh)",
    trades: 111,
    netPnl: 435.66,
    finalBalance: 10435.66,
    targetPct: 54.5,
    passed: false,
    badge: "54,5% MỤC TIÊU",
    summary: "Lãi ròng +$435,66 · Chưa đạt chuẩn $10.800 dù đã chạm $10.747,02 ngày 20/11.",
    detail: "Hệ thống gốc đã tạo ra +$3.240,09 lợi nhuận gộp, nhưng bị bào mòn bởi 53 lệnh trong các ngày overtrading (-$685,79) và 10 lần đóng tay sớm (-$1.036,04).",
  },
  shadow: {
    id: "shadow",
    label: "2. Giữ SL/TP gốc",
    shortTitle: "Shadow Set & Forget (111 lệnh)",
    trades: 111,
    netPnl: 876.7,
    finalBalance: 10876.7,
    targetPct: 109.6,
    passed: true,
    badge: "ĐẬU LỆNH #74 (18/11)",
    summary: "Lãi ròng +$876,70 · Vượt mốc $10.800 ngay ngày 18/11/2026 tại mức $10.915,50.",
    detail: "Không thay đổi bất kỳ điểm vào lệnh nào — chỉ cần ngừng can thiệp tay sau khi đã bấm nút đặt lệnh, tài khoản đã hoàn thành Phase 1 chỉ sau 5 tuần và lập đỉnh Shadow tới $11.162,90.",
  },
  cap4: {
    id: "cap4",
    label: "3. Trần <= 4 lệnh/ngày",
    shortTitle: "Khóa trần tối đa 4 lệnh/ngày (58 lệnh)",
    trades: 58,
    netPnl: 1121.45,
    finalBalance: 11121.45,
    targetPct: 140.2,
    passed: true,
    badge: "140,2% MỤC TIÊU",
    summary: "Lãi ròng +$1.121,45 · Loại bỏ 9 ngày bắn >=5 lệnh tiết kiệm trọn vẹn +$685,79.",
    detail: "Chỉ đánh 26 ngày có kỷ luật (từ 1 đến 4 lệnh/ngày), tổng số lệnh giảm gần một nửa từ 111 xuống 58 lệnh nhưng lợi nhuận thực tế tăng gấp 2,57 lần.",
  },
  sell_only: {
    id: "sell_only",
    label: "4. Thuận sóng SELL",
    shortTitle: "Loại bỏ 29 lệnh BUY bắt đáy (82 lệnh SELL)",
    trades: 82,
    netPnl: 676.77,
    finalBalance: 10676.77,
    targetPct: 84.6,
    passed: false,
    badge: "+$1.220,13 SHADOW",
    summary: "Lãi thực tế +$676,77 (Shadow +$1.220,13) · Profit Factor tăng từ 1,16 lên 1,34.",
    detail: "Trong cấu trúc Vàng giảm -$600/oz từ 4.192 xuống 3.598, riêng 82 lệnh SELL đã đủ mang về +$676,77 thực tế hoặc +$1.220,13 nếu giữ nguyên SL/TP gốc.",
  },
  no_blackhole: {
    id: "no_blackhole",
    label: "5. Cắt 2 khung tử thần",
    shortTitle: "Cấm giao dịch H06–07 & H15–16 (82 lệnh)",
    trades: 82,
    netPnl: 1082.61,
    finalBalance: 11082.61,
    targetPct: 135.3,
    passed: true,
    badge: "135,3% MỤC TIÊU",
    summary: "Lãi ròng +$1.082,61 · Chỉ cần tắt MT5 trong 2 khung chuyển giao và mở cửa NY.",
    detail: "Loại bỏ 11 lệnh H06–07 (-$254,95) và 18 lệnh H15–16 (-$392,00) — hai khung giờ có tỷ lệ thắng chỉ 9,1% và 16,7% — đẩy lợi nhuận ròng từ +$435,66 lên vượt chuẩn Phase 1.",
  },
};

const SCENARIO_ORDER: ScenarioId[] = ["actual", "shadow", "cap4", "sell_only", "no_blackhole"];

const SEVEN_ADVICE_PILLARS = [
  {
    num: 1,
    title: "Khóa trần ngày 3–4 lệnh hoặc -2R cứng",
    badge: "emerald" as const,
    body: "Số liệu 35 ngày chứng minh ngưỡng sinh tử nằm ở lệnh thứ 5: 1–2 lệnh/ngày đạt +$727,53 (WR 52,4%), còn 5+ lệnh/ngày thua -$685,79 (WR 22,6%). Hãy cài ngưỡng ngắt mạch cứng ở cấp phần mềm: tối đa 3–4 lệnh/ngày hoặc dừng ngay khi chạm -2R (-$80).",
  },
  {
    num: 2,
    title: "Thiết lập cơ chế 'Set & Forget' sau khi vào lệnh",
    badge: "amber" as const,
    body: "10 lần đóng tay sớm làm mất -$1.036,04 trong khi 24 lần cắt bảo vệ chỉ cứu được +$595,00 (bất đối xứng 4,2 lần/lệnh). Tuyệt đối không đóng lệnh chỉ vì thấy nến giật ngược cách SL 1–2 USD, và không cắt non ở +1,5R khi mục tiêu là +3R.",
  },
  {
    num: 3,
    title: "Chỉ đánh thuận cấu trúc H4/H1 trong thị trường có xu hướng",
    badge: "blue" as const,
    body: "Trong pha giảm $600/oz của XAUUSD, 82 lệnh SELL thu về +$676,77 (PF 1,34) còn 29 lệnh BUY bắt đáy lỗ -$241,11 (PF 0,69). Khi H4 và H1 đang tạo đỉnh sau thấp hơn đỉnh trước, lệnh ngược chiều phải bị hạ hạng hoặc cấm tuyệt đối.",
  },
  {
    num: 4,
    title: "Cấm giao dịch 2 khung giờ quét thanh khoản H06–07 & H15–16",
    badge: "red" as const,
    body: "Hai khung giờ này chiếm 29 lệnh nhưng chỉ thắng 4 lệnh, đốt -$646,95. Hãy chuyển toàn bộ sự tập trung vào London Core (H10–14 MT5 / 15:00–20:00 VN: +$709,20) và chờ sau khi cú quét mở cửa NY hoàn tất lúc H17 (22:00 VN).",
  },
  {
    num: 5,
    title: "Giảm tốc độ khi chạm 85–90% mục tiêu vòng thi",
    badge: "amber" as const,
    body: "Cả hai cú sập nặng nhất (20/11 ở $10.747,02 và 30/11 ở $10.721,86) đều xảy ra khi chỉ còn cách đích chưa tới 1,5R. Khi đạt >= 85% Profit Target, hãy hạ khối lượng xuống 0,02 lot (0,2%/R) và chỉ đánh tối đa 1–2 kèo A+ mỗi ngày.",
  },
  {
    num: 6,
    title: "Áp dụng đồng hồ nghỉ bắt buộc 30 phút sau mỗi lệnh SL",
    badge: "indigo" as const,
    body: "Vào lệnh lại trong <= 15 phút sau khi dính SL khiến tỷ lệ thắng tụt xuống 30,8% (-$82,68). Ngược lại, chờ 15–60 phút để nến M15 hoàn thành cấu trúc đẩy Win Rate vọt lên 52,4% (+$700,76). Hãy đứng khỏi màn hình ít nhất 30 phút sau mỗi lệnh thua.",
  },
  {
    num: 7,
    title: "Cài Stop Loss bắt buộc trên MT5 trước khi gửi lệnh",
    badge: "emerald" as const,
    body: "110 lệnh có SL đều chỉ mất trung bình -$37,90, duy nhất 1 lệnh không cài SL (#46105144) đã gây ra khoản lỗ đơn lẻ tồi tệ nhất chuỗi (-$92,24 = -2,3R) chỉ trong 13 phút. Không bao giờ vào lệnh thị trường khi chưa điền sẵn SL.",
  },
];

export function Mt5PropJourneyAuditArticle() {
  const [selectedScenario, setSelectedScenario] = useState<ScenarioId>("shadow");
  const activeScenario = WHAT_IF_SCENARIOS[selectedScenario];

  return (
    <BlogArticleShell
      sections={SECTIONS}
      themeColor="amber"
      topicLabel="Tâm lý & Kỷ luật Quỹ"
      readTime="18 phút đọc"
    >
      {/* Opening Epigraph */}
      <ArticleEpigraph
        kicker="MT5 Forensic Audit · Login 476790922 · 111 lệnh XAUUSD.X"
        icon={TargetIcon}
        themeColor="amber"
        quote="Thị trường không đánh bại bạn vì bạn không biết phân tích. Khi hệ thống gốc đã vượt mục tiêu quỹ từ lệnh thứ 74, kẻ duy nhất giữ bạn lại trước vạch đích chính là bàn tay tự bấm nút đóng lệnh sớm và cái đầu nóng sau lệnh thua."
        author="Charterm Trade Forensics · Dữ liệu thực nghiệm 15/10 – 02/12/2026"
        date="Snapshot kiểm toán 02/12/2026"
      />

      {/* ============================================================ */}
      {/* SECTION 1: BỨC TRANH TỔNG QUAN                              */}
      {/* ============================================================ */}
      <ArticleSection
        id="buc-tranh-tong-quan"
        title="Hồ sơ tài khoản MT5 & nghịch lý 'có edge nhưng chưa đậu'"
        subtitle="Phân tích toàn bộ 111 lệnh XAUUSD.X trong 7 tuần thi Goat Funded Phase 1 ($10.000): điểm mạnh kỹ thuật đã có sẵn, nhưng những sai lầm hành vi đã lấy đi đúng nửa đường về đích."
        icon={BarChart3Icon}
      >
        <ArticleParagraph lead>
          Phần lớn các bài viết về hành trình thi quỹ cấp vốn (Prop Firm) thường dừng ở lời khuyên chung chung như “giữ kỷ luật” hay “đừng tham lam”. Để nhìn thấy chính xác tiền chảy đi đâu, bài khảo cứu này bóc tách trực tiếp toàn bộ lịch sử giao dịch thực tế trên tài khoản <strong>MT5 Login 476790922</strong> (gói <strong>Goat Funded 2-Step GOAT Phase 1 · $10.000</strong>) từ ngày <strong>15/10/2026 đến 02/12/2026</strong>, đối chiếu từng lệnh với mô phỏng <strong>Shadow Counterfactual</strong> (kết quả giả định nếu giữ nguyên Stop Loss và Take Profit ban đầu mà không can thiệp bằng tay).
        </ArticleParagraph>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {KPI_CARDS.map((card) => (
            <ArticleCard key={card.label} className="p-4 space-y-1.5">
              <div className="font-mono text-xl sm:text-2xl font-bold text-foreground tabular-nums">
                {card.value}
              </div>
              <p className="text-xs leading-relaxed text-muted-foreground">{card.label}</p>
            </ArticleCard>
          ))}
        </div>

        <ArticleCard className="p-0 overflow-hidden">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Chỉ số hồ sơ kiểm toán</Table.Head>
                <Table.Head>Giá trị xác thực từ dữ liệu MT5</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {ACCOUNT_PROFILE_ROWS.map((row) => (
                <Table.Row key={row.label}>
                  <Table.Cell className="font-medium text-foreground whitespace-nowrap">{row.label}</Table.Cell>
                  <Table.Cell className="font-mono text-xs sm:text-sm text-muted-foreground">{row.value}</Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        </ArticleCard>

        <ArticleSubheading
          badge="1.1"
          title="Ba nền tảng tốt bạn đã làm đúng — đừng vứt bỏ khi sửa lỗi"
        />

        <ArticleParagraph>
          Trước khi mổ xẻ 6 sai lầm, cần ghi nhận công bằng ba năng lực cốt lõi mà rất nhiều trader thi quỹ phải mất hàng năm mới xây được, nhưng tài khoản này đã vận hành ổn định ngay từ đầu:
        </ArticleParagraph>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <ArticleCard variant="emerald" className="p-4 space-y-1.5">
            <div className="flex items-center gap-2 font-serif text-sm font-semibold text-foreground">
              <ShieldCheckIcon className="size-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>1. Khối lượng cực kỳ nhất quán</span>
            </div>
            <p className="text-xs leading-relaxed text-muted-foreground">
              <strong>110 / 111 lệnh</strong> giữ đúng mức <strong>0,04 lot</strong> với khoảng dừng lỗ chuẩn ~10 USD trên Vàng, tương đương rủi ro trung bình <strong>$39,61/lệnh (0,40% vốn gốc)</strong>. Không hề có tình trạng nhồi lot gấp thếp (martingale) khi thua.
            </p>
          </ArticleCard>

          <ArticleCard variant="blue" className="p-4 space-y-1.5">
            <div className="flex items-center gap-2 font-serif text-sm font-semibold text-foreground">
              <TargetIcon className="size-4 text-sky-600 dark:text-sky-400 shrink-0" />
              <span>2. Thiết lập tỷ lệ R:R bất đối xứng</span>
            </div>
            <p className="text-xs leading-relaxed text-muted-foreground">
              <strong>89 / 111 lệnh</strong> được cài sẵn TP từ <strong>2,5R đến 3,5R</strong> (chuẩn 1:3 — SL 10 USD / TP 30 USD). Tỷ lệ thắng thực tế chỉ <strong>33,33%</strong> nhưng vẫn dương tiền nhờ payoff đạt <strong>2,31:1</strong> (+$87,57 vs -$37,90).
            </p>
          </ArticleCard>

          <ArticleCard variant="amber" className="p-4 space-y-1.5">
            <div className="flex items-center gap-2 font-serif text-sm font-semibold text-foreground">
              <ScaleIcon className="size-4 text-amber-600 dark:text-amber-400 shrink-0" />
              <span>3. Không bao giờ vi phạm sàn quỹ</span>
            </div>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Max Drawdown toàn chu kỳ chỉ là <strong>3,58% ($370,05)</strong> so với giới hạn 10% ($1.000), và ngày tệ nhất (-$245,76 / 2,46%) vẫn cách xa mức Daily Loss 4% ($400). Tài khoản có biên sống sót rất dài.
            </p>
          </ArticleCard>
        </div>

        <Mt5EquityShadowChart />

        <ArticleCallout
          variant="info"
          title="Nghịch lý trung tâm: Chiến lược đã đậu Phase 1 từ ngày 18/11"
          icon={CheckCircle2Icon}
        >
          Nhìn vào hai đường cong ở biểu đồ trên: đường màu xanh lá (Shadow — giữ nguyên SL/TP gốc khi đặt lệnh) đã cán mốc <strong>$10.915,50</strong> ngay tại <strong>lệnh thứ 74 (#52448063, 18/11/2026)</strong>, vượt yêu cầu $10.800 của Goat Funded Phase 1 hơn $115, rồi tiếp tục lập đỉnh <strong>$11.162,90</strong> vào ngày 30/11. Trong khi đó, đường thực tế màu hổ phách hai lần chạm ngưỡng 93% mục tiêu ($10.747,02 ngày 20/11 và $10.721,86 ngày 30/11) nhưng đều hụt hơi quay đầu về <strong>$10.435,66</strong>. Khoảng cách đúng <strong>$441,04</strong> giữa hai đường cong không đến từ phân tích kỹ thuật — nó đến từ 6 lỗi hành vi dưới đây.
        </ArticleCallout>
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 2: VÁCH ĐÁ OVERTRADING                               */}
      {/* ============================================================ */}
      <ArticleSection
        id="vach-da-overtrading"
        title="Lỗi #1: Vách đá Overtrading — 9 ngày 5+ lệnh đốt sạch -$685,79"
        subtitle="Gần một nửa tổng số lệnh (53/111) được bắn ra chỉ trong 9 ngày mất kiểm soát tần suất, kéo Win Rate từ 52,4% rơi thẳng xuống 22,6%."
        icon={FlameIcon}
      >
        <ArticleParagraph>
          Nếu phải chọn một biến số duy nhất phân tách ranh giới giữa một trader có lợi nhuận và một trader dậm chân tại chỗ trên tài khoản này, đó là <strong>số lượng lệnh mở trong một ngày</strong>. Dữ liệu 35 ngày giao dịch cho thấy một sự sụp đổ tuyến tính cực kỳ rõ ràng khi tần suất vượt quá ngưỡng 4 lệnh/ngày:
        </ArticleParagraph>

        <Mt5OvertradingCliffChart />

        <ArticleParagraph>
          Trong <strong>15 ngày đánh chọn lọc (1–2 lệnh/ngày)</strong>, tổng cộng chỉ có 21 lệnh nhưng mang về tới <strong>+$727,53</strong> thực tế (Shadow <strong>+$965,85</strong>) với tỷ lệ thắng ấn tượng <strong>52,4%</strong> — trung bình mỗi ngày bỏ túi <strong>+$48,50</strong>. Nhóm <strong>11 ngày đánh vừa (3–4 lệnh/ngày)</strong> vẫn giữ được lãi ròng <strong>+$393,92</strong> (Win Rate 37,8%). Nhưng ngay khi bước sang ngưỡng <strong>5+ lệnh/ngày</strong> (chỉ xảy ra trong 9 ngày), chất lượng vào lệnh sụp đổ hoàn toàn: <strong>53 lệnh</strong> (chiếm 47,7% toàn bộ lịch sử) chỉ thắng nổi 12 lệnh (<strong>Win Rate 22,6%</strong>) và đốt sạch <strong>-$685,79</strong>. Ngay cả ở kịch bản Shadow giữ nguyên SL/TP, 9 ngày này vẫn lỗ <strong>-$561,75</strong> — chứng minh lỗi không nằm ở cách quản lý lệnh, mà nằm ở việc <strong>chất lượng điểm vào lệnh đã bị pha loãng vì bấm nút quá nhiều</strong>.
        </ArticleParagraph>

        <ArticleSubheading
          badge="2.1"
          title="Bảng kiểm toán toàn bộ 9 ngày Overtrading (>= 5 lệnh/ngày)"
        />

        <ArticleCard className="p-0 overflow-hidden">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Ngày</Table.Head>
                <Table.Head>Số lệnh</Table.Head>
                <Table.Head>Thắng / Thua</Table.Head>
                <Table.Head>PnL Thực tế</Table.Head>
                <Table.Head>PnL Shadow</Table.Head>
                <Table.Head>Bối cảnh hành vi ghi nhận</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {OVERTRADING_DAYS.map((row) => (
                <Table.Row key={row.date}>
                  <Table.Cell className="font-mono text-xs whitespace-nowrap font-semibold text-foreground">{row.date}</Table.Cell>
                  <Table.Cell className="font-mono text-xs text-center">{row.trades}</Table.Cell>
                  <Table.Cell className="font-mono text-xs whitespace-nowrap">{row.record}</Table.Cell>
                  <Table.Cell
                    className={cn(
                      "font-mono text-xs font-semibold whitespace-nowrap",
                      row.actual.startsWith("+") ? "text-emerald-600 dark:text-emerald-400" : "text-red-600 dark:text-red-400",
                    )}
                  >
                    {row.actual}
                  </Table.Cell>
                  <Table.Cell
                    className={cn(
                      "font-mono text-xs whitespace-nowrap",
                      row.shadow.startsWith("+") ? "text-emerald-600 dark:text-emerald-400" : "text-muted-foreground",
                    )}
                  >
                    {row.shadow}
                  </Table.Cell>
                  <Table.Cell className="text-xs text-muted-foreground">{row.note}</Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        </ArticleCard>
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 3: THUẾ CAN THIỆP TAY                                */}
      {/* ============================================================ */}
      <ArticleSection
        id="thue-can-thiep-tay"
        title="Lỗi #2: Thuế can thiệp tay (-$441,04) & bất đối xứng 4,2 lần"
        subtitle="Những lần tự tay bóp cò sớm để 'bảo vệ vốn' có tỷ lệ đúng nhiều hơn về số lượt (24 vs 10), nhưng cái giá của mỗi lần cắt sai lại lớn gấp 4,2 lần số tiền bạn cứu được."
        icon={HandIcon}
      >
        <ArticleParagraph>
          Trên MT5, khi một trader bấm nút đóng lệnh bằng tay trước khi giá chạm SL hoặc TP đã định, hành vi đó tạo ra hai kết cục đối lập: <strong>ProtectiveExit</strong> (giá sau đó đi tiếp về SL, việc đóng sớm giúp giảm lỗ hoặc giữ lại một phần lãi) và <strong>EarlyExit</strong> (giá sau đó quay đầu chạy thẳng về TP gốc, việc đóng tay làm mất phần lợi nhuận đáng lẽ thuộc về bạn). Trên 111 lệnh đã đóng:
        </ArticleParagraph>

        <ul className="list-disc ps-5 space-y-1.5 text-sm leading-relaxed text-foreground/90">
          <li>
            <strong>77 lệnh kỷ luật hoàn toàn (Disciplined):</strong> Để thị trường tự chạm SL hoặc TP gốc → thu ròng <strong>+$499,72</strong> (Delta = $0).
          </li>
          <li>
            <strong>24 lần thoát bảo vệ thành công (ProtectiveExit):</strong> Thực tế lỗ <strong>-$329,40</strong> thay vì <strong>-$924,40</strong> nếu giữ đến SL → cứu được <strong>+$595,00</strong>, trung bình mỗi lần cứu được <strong>+$24,79</strong>.
          </li>
          <li>
            <strong>10 lần cắt non sai lầm (EarlyExit):</strong> Thực tế chỉ thu được <strong>+$265,34</strong> trong khi kịch bản giữ nguyên SL/TP mang về tới <strong>+$1.301,38</strong> → đánh rơi <strong>-$1.036,04</strong>, trung bình mỗi lần bốc hơi tới <strong>-$103,60</strong>.
          </li>
        </ul>

        <ArticleImage
          src="/images/blog/giai-phau-111-lenh-mt5-xauusd-hanh-trinh-giao-dich-quy/can-thiep-tay-va-ao-giac-kiem-soat.jpg"
          alt="Biểu đồ cán cân bất đối xứng giữa 24 lần cắt bảo vệ dương nhỏ và 10 cột thiệt hại lớn do đóng lệnh sớm"
          caption="Bất đối xứng 4,2 lần của ảo giác kiểm soát: 24 thanh xanh bên trái cộng lại cứu được +$595,00 (trung bình +$24,79/lệnh), nhưng bị đè bẹp hoàn toàn bởi 10 thanh hổ phách-đỏ bên phải (-$1.036,04, trung bình -$103,60/lệnh)."
        />

        <ArticleParagraph>
          Đây chính là cái bẫy nhận thức nguy hiểm nhất của giao dịch chủ động: <strong>tần suất đúng (24/34 lần = 70,6%) khiến não bộ tin rằng mình đang “đọc nến rất nhạy”</strong>. Nhưng trong trò chơi có tỷ lệ R:R 1:3, kỳ vọng toán học không tính bằng số lần bạn đúng — nó tính bằng số tiền nhân với xác suất. Chỉ cần 10 lần bạn bị tâm lý hoảng sợ đóng non, toàn bộ công sức cắt lỗ khéo léo ở 24 lệnh kia biến mất và còn âm ngược thêm <strong>-$441,04</strong>.
        </ArticleParagraph>

        <ArticleSubheading
          badge="3.1"
          title="Nhóm A: 4 lệnh đóng lỗ non sát SL trước khi giá quay đầu chạm TP (-$621,44)"
        />

        <ArticleParagraph>
          Bốn lệnh dưới đây là ví dụ kinh điển nhất của nỗi sợ bị quét SL: bạn chấp nhận cắt tay khi giá còn cách SL gốc chỉ <strong>1,38 đến 1,79 USD</strong> (hoặc đóng sau chỉ 7 phút ở lệnh <code>#44906586</code>), để rồi ngay sau đó giá quay đầu chạy trọn 30 USD về đúng Take Profit:
        </ArticleParagraph>

        <ArticleCard className="p-0 overflow-hidden">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Ticket</Table.Head>
                <Table.Head>Mở lệnh (MT5)</Table.Head>
                <Table.Head>Chiều</Table.Head>
                <Table.Head>Entry → Close</Table.Head>
                <Table.Head>SL / TP gốc</Table.Head>
                <Table.Head>Thực tế</Table.Head>
                <Table.Head>Shadow</Table.Head>
                <Table.Head>Thiệt hại</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {EARLY_EXIT_GROUP_A.map((r) => (
                <Table.Row key={r.ticket}>
                  <Table.Cell className="font-mono text-xs font-semibold text-foreground">{r.ticket}</Table.Cell>
                  <Table.Cell className="font-mono text-xs whitespace-nowrap">{r.date}</Table.Cell>
                  <Table.Cell className="font-mono text-xs">{r.side}</Table.Cell>
                  <Table.Cell className="font-mono text-xs whitespace-nowrap">{r.entry} → {r.close}</Table.Cell>
                  <Table.Cell className="font-mono text-xs whitespace-nowrap text-muted-foreground">{r.sl} / {r.tp}</Table.Cell>
                  <Table.Cell className="font-mono text-xs text-red-600 dark:text-red-400">{r.actual}</Table.Cell>
                  <Table.Cell className="font-mono text-xs text-emerald-600 dark:text-emerald-400">{r.shadow}</Table.Cell>
                  <Table.Cell className="font-mono text-xs font-semibold text-red-600 dark:text-red-400">{r.delta}</Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        </ArticleCard>

        <ArticleSubheading
          badge="3.2"
          title="Nhóm B: 6 lệnh chốt lời non trước vạch Take Profit (-$414,60)"
        />

        <ArticleParagraph>
          Sáu lệnh còn lại đã đi đúng hướng và đều đang có lãi thả nổi từ +$26 đến +$162, nhưng bị đóng sớm ở vùng 1R–2R trước khi chạm TP 3R–5R — đặc biệt là lệnh <code>#54652417</code> tối 30/11 đã trực tiếp lấy đi tấm vé đậu Phase 1:
        </ArticleParagraph>

        <ArticleCard className="p-0 overflow-hidden">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Ticket</Table.Head>
                <Table.Head>Mở lệnh (MT5)</Table.Head>
                <Table.Head>Chiều</Table.Head>
                <Table.Head>Entry → Close</Table.Head>
                <Table.Head>SL / TP gốc</Table.Head>
                <Table.Head>Thực tế</Table.Head>
                <Table.Head>Shadow</Table.Head>
                <Table.Head>Thiệt hại</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {EARLY_EXIT_GROUP_B.map((r) => (
                <Table.Row key={r.ticket}>
                  <Table.Cell className="font-mono text-xs font-semibold text-foreground">{r.ticket}</Table.Cell>
                  <Table.Cell className="font-mono text-xs whitespace-nowrap">{r.date}</Table.Cell>
                  <Table.Cell className="font-mono text-xs">{r.side}</Table.Cell>
                  <Table.Cell className="font-mono text-xs whitespace-nowrap">{r.entry} → {r.close}</Table.Cell>
                  <Table.Cell className="font-mono text-xs whitespace-nowrap text-muted-foreground">{r.sl} / {r.tp}</Table.Cell>
                  <Table.Cell className="font-mono text-xs text-amber-600 dark:text-amber-400">{r.actual}</Table.Cell>
                  <Table.Cell className="font-mono text-xs text-emerald-600 dark:text-emerald-400">{r.shadow}</Table.Cell>
                  <Table.Cell className="font-mono text-xs font-semibold text-red-600 dark:text-red-400">{r.delta}</Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        </ArticleCard>
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 4: BẮT ĐÁY NGƯỢC SÓNG                                */}
      {/* ============================================================ */}
      <ArticleSection
        id="bat-day-nguoc-song"
        title="Lỗi #3: Bắt đáy ngược sóng giảm -$600/oz của Vàng"
        subtitle="Trong 7 tuần giá XAUUSD trượt từ vùng $4.192 về $3.598, mọi nỗ lực tìm điểm đảo chiều đi lên đều mang kỳ vọng âm (-$241,11), dù thực tế hay giữ nguyên SL/TP."
        icon={TrendingDownIcon}
      >
        <ArticleParagraph>
          Giai đoạn 15/10 – 02/12/2026 chứng kiến một chu kỳ phân phối và xả giá mạnh trên vàng từ vùng đỉnh <strong>$4.192/oz</strong> xuống dưới <strong>$3.598/oz</strong> (giảm gần <strong>600 USD/oz</strong>). Khi tách toàn bộ 111 lệnh theo chiều giao dịch (BUY vs. SELL), sự chênh lệch hiệu suất giữa đánh thuận xu hướng và bắt đáy ngược xu hướng hiện ra rõ rệt:
        </ArticleParagraph>

        <ArticleCard className="p-0 overflow-hidden">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Chiều giao dịch</Table.Head>
                <Table.Head>Số lệnh</Table.Head>
                <Table.Head>Win Rate</Table.Head>
                <Table.Head>Profit Factor</Table.Head>
                <Table.Head>Avg Win / Avg Loss</Table.Head>
                <Table.Head>PnL Thực tế</Table.Head>
                <Table.Head>PnL Shadow</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {DIRECTION_ROWS.map((row) => (
                <Table.Row key={row.side}>
                  <Table.Cell className="font-semibold text-foreground whitespace-nowrap">{row.side}</Table.Cell>
                  <Table.Cell className="font-mono text-xs">{row.count} ({row.wins}W)</Table.Cell>
                  <Table.Cell className="font-mono text-xs">{row.wr}</Table.Cell>
                  <Table.Cell className="font-mono text-xs font-semibold">{row.pf}</Table.Cell>
                  <Table.Cell className="font-mono text-xs whitespace-nowrap">{row.avgWin} / {row.avgLoss}</Table.Cell>
                  <Table.Cell
                    className={cn(
                      "font-mono text-xs font-semibold whitespace-nowrap",
                      row.actual.startsWith("+") ? "text-emerald-600 dark:text-emerald-400" : "text-red-600 dark:text-red-400",
                    )}
                  >
                    {row.actual}
                  </Table.Cell>
                  <Table.Cell
                    className={cn(
                      "font-mono text-xs font-semibold whitespace-nowrap",
                      row.shadow.startsWith("+") ? "text-emerald-600 dark:text-emerald-400" : "text-red-600 dark:text-red-400",
                    )}
                  >
                    {row.shadow}
                  </Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        </ArticleCard>

        <ArticleParagraph>
          Điểm mấu chốt cần chú ý nằm ở cột <strong>PnL Shadow</strong>: với 29 lệnh BUY, ngay cả khi không hề đóng tay sớm, hệ thống vẫn lỗ nặng hơn thực tế (<strong>-$343,43</strong> vs -$241,11). Điều đó có nghĩa là <strong>edge kỹ thuật của các lệnh BUY hoàn toàn âm</strong> — một cú nảy kỹ thuật trong xu hướng giảm mạnh hiếm khi đi đủ 30 USD (+3R) như kỳ vọng (lệnh BUY thắng trung bình chỉ thu được +$68,14 so với +$92,93 của lệnh SELL). Nếu bỏ hẳn 29 lệnh BUY ngược sóng, 82 lệnh SELL thực tế đã đạt <strong>+$676,77</strong> (Profit Factor <strong>1,34</strong>), còn kịch bản Shadow của riêng phe SELL lên tới <strong>+$1.220,13</strong> (vượt 152% mục tiêu Phase 1).
        </ArticleParagraph>
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 5: HỐ ĐEN KHUNG GIỜ & THỨ BA TỬ THẦN                 */}
      {/* ============================================================ */}
      <ArticleSection
        id="ho-den-khung-gio"
        title="Lỗi #4: Hai hố đen khung giờ (H06–07, H15–16) & Thứ Ba tử thần"
        subtitle="Hai khung giờ chuyển giao phiên Á→Âu và mở cửa New York chỉ chiếm 26% số lệnh nhưng đốt -$646,95, trong khi toàn bộ lợi nhuận tập trung ở London Core (H10–14)."
        icon={ClockIcon}
      >
        <ArticleParagraph>
          Khi quy chiếu thời gian mở lệnh theo đồng hồ server MT5 (EET/EEST, chậm hơn giờ Việt Nam GMT+7 khoảng 4 tiếng trước ngày 26/10 và 5 tiếng từ 26/10 trở đi), hiệu suất giao dịch XAUUSD phân cực cực kỳ sắc nét theo thanh khoản từng phiên:
        </ArticleParagraph>

        <Mt5SessionPnlChart />

        <ArticleCard className="p-0 overflow-hidden">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Giờ MT5</Table.Head>
                <Table.Head>Quy đổi VN (mùa đông)</Table.Head>
                <Table.Head>Bối cảnh phiên</Table.Head>
                <Table.Head>Lệnh / Win Rate</Table.Head>
                <Table.Head>PnL Thực tế</Table.Head>
                <Table.Head>PnL Shadow</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {SESSION_ROWS.map((row) => (
                <Table.Row key={row.window}>
                  <Table.Cell className="font-mono text-xs font-semibold text-foreground whitespace-nowrap">{row.window}</Table.Cell>
                  <Table.Cell className="font-mono text-xs text-muted-foreground whitespace-nowrap">{row.vn}</Table.Cell>
                  <Table.Cell className="text-xs text-muted-foreground">{row.desc}</Table.Cell>
                  <Table.Cell className="font-mono text-xs whitespace-nowrap">{row.trades} ({row.wins}W · {row.wr})</Table.Cell>
                  <Table.Cell
                    className={cn(
                      "font-mono text-xs font-semibold whitespace-nowrap",
                      row.actual.startsWith("+") ? "text-emerald-600 dark:text-emerald-400" : "text-red-600 dark:text-red-400",
                    )}
                  >
                    {row.actual}
                  </Table.Cell>
                  <Table.Cell
                    className={cn(
                      "font-mono text-xs whitespace-nowrap",
                      row.shadow.startsWith("+") ? "text-emerald-600 dark:text-emerald-400" : "text-red-600 dark:text-red-400",
                    )}
                  >
                    {row.shadow}
                  </Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        </ArticleCard>

        <ArticleCallout
          variant="warning"
          title="Hai phát hiện đắt giá từ bảng khung giờ"
          icon={AlertTriangleIcon}
        >
          <ul className="list-disc ps-5 space-y-1.5">
            <li>
              <strong>Hai hố đen quét thanh khoản (H06–07 và H15–16):</strong> H06–07 (11:00–13:00 VN, ngay trước giờ London mở cửa) đạt tỷ lệ thắng vỏn vẹn <strong>9,1%</strong> (1/11 lệnh thắng, lỗ <strong>-$254,95</strong>). H15–16 (20:00–22:00 VN, trùng giờ mở cửa chứng khoán Mỹ và công bố tin kinh tế Mỹ) đạt <strong>16,7%</strong> (3/18 lệnh thắng, lỗ <strong>-$392,00</strong>). Cả hai khung giờ này cũng đều âm nặng ở kịch bản Shadow (-$353,39 và -$414,64), chứng tỏ cấu trúc SL 10 USD bị nhiễu động quét hai đầu hạ gục gần như hoàn toàn vào hai thời điểm này.
            </li>
            <li>
              <strong>Nghịch lý London Open (H08–09):</strong> Khung giờ mở cửa London thực tế có hệ thống vào lệnh <strong>rất tốt</strong> (Shadow đạt tới <strong>+$353,56</strong>), nhưng trên thực tế lại bị âm <strong>-$40,32</strong>. Lý do: 3 trong số 4 cú cắt lỗ non tệ hại nhất toàn bộ tài khoản (<code>#49090371</code>, <code>#50584928</code>, <code>#52289307</code>) đều được mở vào khung H08 và bị trader đóng tay sớm khi London vừa giật nhịp rung lắc đầu phiên, làm bốc hơi <strong>-$480,52</strong> ngay tại cửa sổ này.
            </li>
          </ul>
        </ArticleCallout>

        <ArticleSubheading
          badge="5.1"
          title="Thống kê theo ngày trong tuần: Thứ Ba đốt tiền, Thứ Tư gánh quỹ"
        />

        <ArticleCard className="p-0 overflow-hidden">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Thứ</Table.Head>
                <Table.Head>Số lệnh / WR</Table.Head>
                <Table.Head>PnL Thực tế</Table.Head>
                <Table.Head>PnL Shadow</Table.Head>
                <Table.Head>Nhận định hành vi</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {DOW_ROWS.map((row) => (
                <Table.Row key={row.day}>
                  <Table.Cell className="font-semibold text-foreground whitespace-nowrap">{row.day}</Table.Cell>
                  <Table.Cell className="font-mono text-xs whitespace-nowrap">{row.trades} ({row.wins}W · {row.wr})</Table.Cell>
                  <Table.Cell
                    className={cn(
                      "font-mono text-xs font-semibold whitespace-nowrap",
                      row.actual.startsWith("+") ? "text-emerald-600 dark:text-emerald-400" : "text-red-600 dark:text-red-400",
                    )}
                  >
                    {row.actual}
                  </Table.Cell>
                  <Table.Cell
                    className={cn(
                      "font-mono text-xs whitespace-nowrap",
                      row.shadow.startsWith("+") ? "text-emerald-600 dark:text-emerald-400" : "text-red-600 dark:text-red-400",
                    )}
                  >
                    {row.shadow}
                  </Table.Cell>
                  <Table.Cell className="text-xs text-muted-foreground">{row.verdict}</Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        </ArticleCard>
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 6: BẪY CẬN ĐÍCH 93% & VẾT NỨT QUY TRÌNH              */}
      {/* ============================================================ */}
      <ArticleSection
        id="bay-can-dich-va-vet-nut-ky-luat"
        title="Lỗi #5 & #6: Hai lần nghẹt thở ở vạch 93% và vết nứt quy trình"
        subtitle="Phục dựng từng phút hai lần tài khoản chạm ngưỡng $10.720–$10.747 rồi tự đánh mất tấm vé đậu Phase 1, cùng thói quen vào lại quá nhanh sau lệnh thua."
        icon={ShieldAlertIcon}
      >
        <ArticleSubheading
          badge="6.1"
          title="Lỗi #5: Hội chứng cận đích — Hai lần gục ngã khi chỉ còn cách Phase 1 chưa tới 1,5R"
        />

        <ArticleParagraph>
          Trong tâm lý học thi quỹ, giai đoạn nguy hiểm nhất không phải lúc bạn mới bắt đầu ở $10.000 hay lúc đang âm -2%. Thời điểm dễ mất kiểm soát nhất chính là khi tài khoản chạm vùng <strong>85%–95% mục tiêu</strong>: vừa sợ mất thành quả đã cày nhiều tuần, vừa nôn nóng muốn “dứt điểm cho xong ngay hôm nay”. Tài khoản <code>476790922</code> đã tái diễn đúng kịch bản này <strong>hai lần trong vòng 10 ngày</strong>:
        </ArticleParagraph>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <ArticleCard variant="amber" className="p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-serif text-base font-semibold text-foreground">Lần trượt #1 · Thứ Sáu 20/11/2026</span>
              <Badge variant="warning" size="sm" className="font-mono">$10.747,02 (-$52,98)</Badge>
            </div>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Lúc <strong>19:21:04 MT5</strong>, sau lệnh SELL <code>#53108975</code> (+$123,00), số dư chạm đỉnh <strong>$10.747,02</strong> — chỉ còn thiếu đúng <strong>$52,98 (1,3R)</strong> là đậu Phase 1. Thay vì đóng máy nghỉ cuối tuần khi đã mở tới 6 lệnh trong ngày, trader tiếp tục nhồi thêm <strong>3 lệnh cuối phiên tối thứ Sáu</strong> (<code>#53149736</code> lúc 20:55, <code>#53151662</code> lúc 21:03, <code>#53153782</code> lúc 21:18). Cả 3 lệnh đều thua (<strong>-$116,92</strong>) và kích hoạt chuỗi <strong>8 lệnh thua liên tiếp</strong> kéo dài tới 23/11, thổi bay <strong>-$320,96</strong>.
            </p>
          </ArticleCard>

          <ArticleCard variant="red" className="p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-serif text-base font-semibold text-foreground">Lần trượt #2 · 30/11 → 01/12/2026</span>
              <Badge variant="destructive" size="sm" className="font-mono">Hụt $10.800,30 vì 30 xu</Badge>
            </div>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Tối <strong>30/11</strong>, trước khi đóng lệnh SELL <code>#54652417</code> (entry 3.644,33 · TP 3.609,33), số dư tài khoản đang là <strong>$10.660,58</strong>. Nếu giữ đến TP gốc (<strong>+$139,72</strong>), tài khoản đã đạt chính xác <strong>$10.800,30 — ĐẬU PHASE 1 DƯ ĐÚNG 30 CENTS!</strong> Nhưng lệnh bị đóng tay sớm lúc 22:42 với lãi <strong>+$61,28</strong> (Balance lên <strong>$10.721,86</strong>, tức 90,2% target). Sự tiếc nuối khi giá sau đó chạm đúng 3.609,33 đã châm ngòi cho ngày <strong>Thứ Ba 01/12</strong>: bắn 6 lệnh liên tiếp, <strong>0 thắng / 6 thua (-$245,76)</strong>, cộng thêm 1 lệnh thua sáng 02/12 (-$40,44), kéo tài khoản tụt về <strong>$10.435,66</strong>.
            </p>
          </ArticleCard>
        </div>

        <ArticleQuote
          quote="Chỉ một cú bấm tay đóng sớm -$78,44 vào tối 30/11 đã biến một tài khoản lẽ ra đang ở trạng thái $10.800,30 (đậu Phase 1) thành một cú sụp đổ tâm lý -$286,20 trong 36 giờ tiếp theo."
          context="Ghi nhận trực tiếp từ chuỗi ticket #54652417 → #55118862"
        />

        <ArticleSubheading
          badge="6.2"
          title="Lỗi #6: Ba vết nứt quy trình thực thi trên MT5"
        />

        <ul className="list-disc ps-5 space-y-2 text-sm leading-relaxed text-foreground/90">
          <li>
            <strong>1 lệnh thả rông không Stop Loss (<code>#46105144</code>, 23/10 · 17:16):</strong> Mở BUY 0,04 lot tại 4.003,99 với SL = 0,00. Chỉ 13 phút sau giá sập về 3.980,98 buộc phải cắt tay tại <strong>-$92,24 (-2,3R)</strong> — khoản lỗ đơn lẻ lớn nhất trong toàn bộ 111 lệnh. Một ngoại lệ duy nhất không cài SL có thể phá hủy cả kỷ luật của 20 lệnh trước đó.
          </li>
          <li>
            <strong>4 lần siết SL quá gắt về 0,1–1,0 USD quanh entry:</strong> Các lệnh <code>#46729176</code> (SL 0,1 USD → -$0,28), <code>#46840351</code> (SL 0,1 USD → +$19,72), <code>#48481554</code> (SL 1 USD → +$3,15) và <code>#49505536</code> (SL 1 USD → +$119,76) cho thấy xu hướng kéo hòa vốn hoặc đặt dừng lỗ quá sát so với biên dao động 10 USD của Vàng.
          </li>
          <li>
            <strong>Phản xạ vào lại ngay dưới 15 phút sau khi dính SL:</strong> Bảng dưới đây cho thấy sự khác biệt giữa việc ép bản thân chờ 15–60 phút sau một lệnh thua so với việc bật ngay lệnh mới trong vòng 15 phút:
          </li>
        </ul>

        <ArticleCard className="p-0 overflow-hidden">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Khoảng nghỉ sau lệnh đóng gần nhất</Table.Head>
                <Table.Head>Số lệnh</Table.Head>
                <Table.Head>Win Rate</Table.Head>
                <Table.Head>PnL Thực tế</Table.Head>
                <Table.Head>PnL Shadow</Table.Head>
                <Table.Head>Ý nghĩa thống kê</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {REENTRY_ROWS.map((row) => (
                <Table.Row key={row.bucket}>
                  <Table.Cell className="font-medium text-foreground">{row.bucket}</Table.Cell>
                  <Table.Cell className="font-mono text-xs whitespace-nowrap">{row.trades} ({row.wins}W)</Table.Cell>
                  <Table.Cell className="font-mono text-xs">{row.wr}</Table.Cell>
                  <Table.Cell
                    className={cn(
                      "font-mono text-xs font-semibold whitespace-nowrap",
                      row.actual.startsWith("+") ? "text-emerald-600 dark:text-emerald-400" : "text-red-600 dark:text-red-400",
                    )}
                  >
                    {row.actual}
                  </Table.Cell>
                  <Table.Cell
                    className={cn(
                      "font-mono text-xs whitespace-nowrap",
                      row.shadow.startsWith("+") ? "text-emerald-600 dark:text-emerald-400" : "text-red-600 dark:text-red-400",
                    )}
                  >
                    {row.shadow}
                  </Table.Cell>
                  <Table.Cell className="text-xs text-muted-foreground">{row.note}</Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        </ArticleCard>
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 7: BỘ MÔ PHỎNG CẢI THIỆN (WHAT-IF)                   */}
      {/* ============================================================ */}
      <ArticleSection
        id="bo-mo-phong-cai-thien"
        title="Mô phỏng Counterfactual: Chỉ cần bỏ 1 thói quen để vượt $10.800"
        subtitle="Kiểm định trực tiếp trên chính 111 điểm vào lệnh đã khớp: bạn không cần học thêm chỉ báo mới hay tăng lot size — chỉ cần tắt bớt một hành vi sai lầm."
        icon={CalculatorIcon}
      >
        <ArticleParagraph>
          Một câu hỏi quan trọng nhất sau khi kiểm toán là: <em>nếu không thay đổi năng lực đọc nến, chỉ áp dụng đúng một bộ lọc kỷ luật lên chính 111 lệnh đã vào trên MT5, kết quả Phase 1 sẽ thay đổi ra sao?</em> Hãy bấm chuyển qua 5 kịch bản kiểm định thực nghiệm dưới đây:
        </ArticleParagraph>

        <ArticleCard className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
            <div className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
              Bộ lọc đối chứng trên 111 lệnh MT5 · Mục tiêu Phase 1: +$800,00 ($10.800)
            </div>
            <Badge variant={activeScenario.passed ? "success" : "warning"} size="sm" className="font-mono">
              {activeScenario.badge}
            </Badge>
          </div>

          <div className="flex flex-wrap gap-2">
            {SCENARIO_ORDER.map((id) => {
              const item = WHAT_IF_SCENARIOS[id];
              return (
                <Button
                  key={id}
                  size="xs"
                  variant={selectedScenario === id ? "default" : "outline"}
                  onClick={() => setSelectedScenario(id)}
                >
                  {item.label}
                </Button>
              );
            })}
          </div>

          <div className="rounded-xl border border-border bg-muted/25 p-4 space-y-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h4 className="font-serif text-base sm:text-lg font-semibold text-foreground">
                {activeScenario.shortTitle}
              </h4>
              <span
                className={cn(
                  "font-mono text-lg sm:text-xl font-bold tabular-nums",
                  activeScenario.passed ? "text-emerald-600 dark:text-emerald-400" : "text-amber-600 dark:text-amber-400",
                )}
              >
                +${activeScenario.netPnl.toFixed(2).replace(".", ",")} (${activeScenario.finalBalance.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })})
              </span>
            </div>

            <Progress
              value={Math.min(100, activeScenario.targetPct)}
              color={activeScenario.passed ? "success" : "warning"}
              size="md"
              label={`Tiến độ hoàn thành mục tiêu +$800,00 (${activeScenario.trades} lệnh)`}
              valueLabel={`${activeScenario.targetPct.toFixed(1).replace(".", ",")}%`}
            />

            <p className="text-sm font-medium text-foreground">{activeScenario.summary}</p>
            <p className="text-xs sm:text-sm leading-relaxed text-muted-foreground">{activeScenario.detail}</p>
          </div>
        </ArticleCard>
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 8: 7 LỜI KHUYÊN HÀNH TRÌNH GIAO DỊCH QUỸ             */}
      {/* ============================================================ */}
      <ArticleSection
        id="bay-loi-khuyen-hanh-trinh-quy"
        title="7 lời khuyên sống sót trên hành trình giao dịch quỹ"
        subtitle="Chuyển hóa toàn bộ số liệu thành 7 quy tắc vận hành định lượng để vượt qua Phase 1, bảo vệ Phase 2 và rút thưởng bền vững trên tài khoản Funded."
        icon={CompassIcon}
      >
        <ArticleParagraph>
          Hành trình từ tài khoản Challenge đến khi nhận payout định kỳ không đòi hỏi tỷ lệ thắng 70% hay bí kíp dự đoán đỉnh đáy. Dữ liệu từ 111 lệnh thực tế chứng minh rằng ngay cả ở mức Win Rate 33,33%, một cấu trúc rủi ro 0,4%/R với R:R 1:3 đã đủ để vượt qua vòng thi. Điều quyết định thành bại là 7 rào chắn vận hành dưới đây:
        </ArticleParagraph>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {SEVEN_ADVICE_PILLARS.map((item) => (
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

        <ArticleCallout
          variant="success"
          title="Checklist 4 bước trước khi bấm nút lệnh tiếp theo trên tài khoản 476790922"
          icon={ShieldCheckIcon}
        >
          <ol className="list-decimal ps-5 space-y-1.5">
            <li>
              <strong>Kiểm tra đồng hồ & ngày:</strong> Đã thoát khỏi hai khung giờ <strong>H06–07</strong> (11:00–13:00 VN) và <strong>H15–16</strong> (20:00–22:00 VN) chưa? Nếu đang là Thứ Ba, giảm mức độ kỳ vọng và chỉ chọn setup thuận xu hướng H4.
            </li>
            <li>
              <strong>Kiểm tra hạn mức ngày:</strong> Hôm nay đã mở dưới 3 lệnh và PnL ngày chưa chạm mức -2R (-$80) hay chưa? Nếu vừa đóng 1 lệnh SL, đã nghỉ đủ tối thiểu 30 phút chưa?
            </li>
            <li>
              <strong>Kiểm tra chiều & SL cứng:</strong> Lệnh định vào có thuận hướng cấu trúc H4/H1 không? Đã điền sẵn <strong>Stop Loss (~10 USD)</strong> và <strong>Take Profit (~30 USD)</strong> ở 0,04 lot (hoặc 0,02 lot nếu tài khoản đang trên $10.680) trước khi xác nhận chưa?
            </li>
            <li>
              <strong>Cam kết Set & Forget:</strong> Sau khi lệnh khớp, tắt biểu đồ M1/M5. Chỉ xem lại khi giá đóng nến H1 hoặc khi có cảnh báo chạm SL/TP. Đích đến là Phase 2 — không phải cảm giác đúng sai trên từng cây nến 5 phút.
            </li>
          </ol>
        </ArticleCallout>
      </ArticleSection>
    </BlogArticleShell>
  );
}
