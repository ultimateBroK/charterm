import { supportedPairsHelp } from "@/lib/forex/instruments";

export type DeskSlashCommand = {
  id: string;
  command: string;
  aliases: string[];
  label: string;
  description: string;
  example: string;
  defaultSymbol?: string;
  defaultTimeframe?: string;
  category: "plan" | "analysis" | "market" | "system";
  guidanceText: string;
};

export const DESK_SLASH_COMMANDS: DeskSlashCommand[] = [
  {
    id: "plan-news",
    command: "/plan-news",
    aliases: ["/pn", "/macro"],
    label: "Kế hoạch Price Action 360° (Kỹ thuật + Web + Telegram Vĩ mô)",
    description: "Tự động phân tích Pure Price Action H1+M15, Lịch tin tức VÀ bóc tách bài báo Web & Telegram Realtime.",
    example: "/plan-news XAUUSD",
    defaultSymbol: "XAUUSD",
    defaultTimeframe: "h1",
    category: "plan",
    guidanceText: `📰 **Cú Pháp Kế Hoạch 360° (/plan-news)**:
- **Cú pháp**: \`/plan-news <symbol> [timeframe]\` (hoặc \`/pn <symbol>\`, \`/macro <symbol>\`)
- **Ví dụ**: \`/plan-news XAUUSD\`, \`/pn EURUSD H1\`
- **Tính năng**: Tổng hợp Kỹ thuật Price Action H1/M15 (Swings, nến, cản ngang), Đèn phiên, Lịch tin tức VÀ Bài báo phân tích Web + Tin vĩ mô Telegram trong 1 câu trả lời master.

*Cặp giao dịch hỗ trợ*: ${supportedPairsHelp()}`,
  },
  {
    id: "plan-forecast",
    command: "/plan-forecast",
    aliases: ["/pf", "/pfcast", "/plan-fc"],
    label: "Kế hoạch Price Action + Dự báo + Julia 1",
    description: "Kết hợp Phân tích Pure Price Action, Mô hình Dự báo sóng Auto-Regression VÀ Thẩm định quyết định Julia 1 Local.",
    example: "/plan-forecast XAUUSD",
    defaultSymbol: "XAUUSD",
    defaultTimeframe: "h1",
    category: "plan",
    guidanceText: `🔮 **Cú Pháp Kế Hoạch + Dự Báo Hướng (/plan-forecast)**:
- **Cú pháp**: \`/plan-forecast <symbol> [timeframe]\` (hoặc \`/pf <symbol>\`, \`/pfcast <symbol>\`)
- **Ví dụ**: \`/plan-forecast XAUUSD\`, \`/pf EURUSD H1\`
- **Tính năng**: Kích hoạt song song Kế hoạch Pure Price Action (Swings, nến, cản), Dự báo Sóng Auto-Regression + GenUI Chart VÀ Thẩm định quyết định từ Julia 1 (Local 144M).

*Cặp giao dịch hỗ trợ*: ${supportedPairsHelp()}`,
  },
  {
    id: "plan",
    command: "/plan",
    aliases: ["/p"],
    label: "Kế hoạch Pure Price Action 1-Shot",
    description: "Phân tích Pure Price Action H1+M15, Swings đỉnh đáy, Giải phẫu nến, Mức cản ngang, Sessions, Lịch tin, M5 trigger và Thẩm định quyết định Julia 1.",
    example: "/plan XAUUSD h1",
    defaultSymbol: "XAUUSD",
    defaultTimeframe: "h1",
    category: "plan",
    guidanceText: `🎯 **Cú Pháp Kế Hoạch Giao Dịch Pure Price Action (/plan)**:
- **Cú pháp**: \`/plan <symbol> [timeframe]\` (hoặc \`/p <symbol> [tf]\`)
- **Ví dụ**: \`/plan XAUUSD h1\`, \`/p EURUSD m15\`
- **Tính năng**: 1-shot full Pure Price Action setup bao gồm Swings H1+M15, Giải phẫu nến & Động lượng, Mức cản ngang S/R, Đèn phiên Killzone, Lịch tin, Trigger M5 và Thẩm định quyết định Julia 1 Local.

*Cặp giao dịch hỗ trợ*: ${supportedPairsHelp()}`,
  },
  {
    id: "forecast",
    command: "/forecast",
    aliases: ["/fc", "🔮"],
    label: "Dự báo hướng giá & sóng hồi quy",
    description: "Mô hình Auto-regression, Kalman filter, mục tiêu giá và ma trận tương quan DXY.",
    example: "/forecast XAUUSD h1",
    defaultSymbol: "XAUUSD",
    defaultTimeframe: "h1",
    category: "analysis",
    guidanceText: `🔮 **Cú Pháp Dự Báo Hướng Giá (/forecast)**:
- **Cú pháp**: \`/forecast <symbol> [timeframe] [forecastBars]\` (hoặc \`/fc <symbol> [tf]\`)
- **Ví dụ**: \`/forecast XAUUSD h1 50\`, \`/fc EURUSD m15\`
- **Tính năng**: Dự báo xu hướng tuyến tính Auto-regression, R², walk-forward accuracy và dải tin cậy UCL/LCL.

*Cặp giao dịch hỗ trợ*: ${supportedPairsHelp()}`,
  },
  {
    id: "smc",
    command: "/smc",
    aliases: ["/ict", "/pa"],
    label: "Phân tích Cấu trúc & Vùng Giá Price Action",
    description: "Xác định Swings Đỉnh/Đáy, Bẫy quét giá (Sweeps), Mức cản ngang S/R và Khung dao động giá.",
    example: "/smc XAUUSD m15",
    defaultSymbol: "XAUUSD",
    defaultTimeframe: "m15",
    category: "analysis",
    guidanceText: `📐 **Cú Pháp Phân Tích Cấu Trúc Price Action (/smc hoặc /pa)**:
- **Cú pháp**: \`/smc <symbol> [timeframe]\` (hoặc \`/pa <symbol> [tf]\`)
- **Ví dụ**: \`/smc XAUUSD m15\`, \`/pa GBPUSD h1\`
- **Tính năng**: Bóc tách cấu trúc Swings (HH/HL/LH/LL), Bẫy quét thanh khoản Sweeps, Mức cản ngang S/R và Khung dao động giá.

*Cặp giao dịch hỗ trợ*: ${supportedPairsHelp()}`,
  },
  {
    id: "news",
    command: "/news",
    aliases: ["/cal"],
    label: "Lịch kinh tế & tin tức tác động",
    description: "Tra cứu sự kiện kinh tế Forex Factory & FXEmpire theo scope và mức tác động.",
    example: "/news today high",
    category: "market",
    guidanceText: `📰 **Cú Pháp Lịch Kinh Tế & Tin Tức (/news)**:
- **Cú pháp**: \`/news [scope] [impact]\` (hoặc \`/cal [scope]\`)
- **Tham số**: scope (\`today\`, \`next_24h\`, \`week\`), impact (\`high\`, \`all\`)
- **Ví dụ**: \`/news today high\`, \`/cal week\`, \`/news\`

*Hiển thị chuẩn*: Giờ UTC+7, Actual vs Forecast vs Previous.`,
  },
  {
    id: "session",
    command: "/session",
    aliases: ["/kz", "/sb"],
    label: "Đèn phiên, Killzone & ICT Silver Bullet",
    description: "Kiểm tra trạng thái phiên Sydney, Tokyo, London, NY AM/PM và cửa sổ Silver Bullet.",
    example: "/session",
    category: "market",
    guidanceText: `🕐 **Cú Pháp Kiểm Tra Phiên & Killzone (/session)**:
- **Cú pháp**: \`/session\`, \`/kz\`, hoặc \`/sb\`
- **Ví dụ**: \`/session\`, \`/kz\`, \`/sb\`
- **Tính năng**: Đồng hồ 24h quy đổi UTC+7, đếm ngược killzone kế tiếp và đánh giá Silver Bullet active.`,
  },
  {
    id: "web",
    command: "/web",
    aliases: ["/feed"],
    label: "Bóc tách tin web & Telegram macro news",
    description: "Thu thập bài báo phân tích Kỹ thuật & Tin vĩ mô từ Kitco, DailyForex, Telegram @vnwallstreet.",
    example: "/web XAUUSD",
    category: "market",
    guidanceText: `🌐 **Cú Pháp Bóc Tách Tin Web & Telegram (/web)**:
- **Cú pháp**: \`/web <symbol/keyword>\` (hoặc \`/feed <keyword>\`)
- **Ví dụ**: \`/web XAUUSD\`, \`/feed Fed Warsh\`
- **Tính năng**: Bảng 5 cột bóc tách trích đoạn bài báo thực tế, nguồn xuất bản & nhận định tác động.`,
  },
  {
    id: "corr",
    command: "/corr",
    aliases: ["/matrix"],
    label: "Ma trận tương quan Pearson Log-Return",
    description: "Tính toán tương quan Pearson log-returns từ 2 đến 6 cặp giao dịch.",
    example: "/corr XAUUSD EURUSD GBPUSD",
    category: "analysis",
    guidanceText: `📊 **Cú Pháp Ma Trận Tương Quan (/corr)**:
- **Cú pháp**: \`/corr <symbol1> <symbol2> [symbol3...]\` (hoặc \`/matrix ...\`)
- **Ví dụ**: \`/corr XAUUSD EURUSD GBPUSD\`
- **Tính năng**: Bảng tương quan Pearson log-returns căn chỉnh timestamp 30 ngày.`,
  },
  {
    id: "compare",
    command: "/compare",
    aliases: ["/comp"],
    label: "So sánh biểu đồ hiệu suất Base 100",
    description: "So sánh relative strength biểu đồ 2–4 cặp giao dịch.",
    example: "/compare XAUUSD EURUSD",
    category: "analysis",
    guidanceText: `📈 **Cú Pháp So Sánh Biểu Đồ Hiệu Suất (/compare)**:
- **Cú pháp**: \`/compare <symbol1> <symbol2> [symbol3...]\` (hoặc \`/comp ...\`)
- **Ví dụ**: \`/compare XAUUSD EURUSD\`
- **Tính năng**: Biểu đồ đường chuẩn hóa 100 theo thời điểm đầu.`,
  },
  {
    id: "price",
    command: "/price",
    aliases: ["/q"],
    label: "Quick Quote & H1 Extremes",
    description: "Kiểm tra nhanh giá live hiện tại, phần trăm biến động và biên độ High/Low.",
    example: "/price XAUUSD",
    defaultSymbol: "XAUUSD",
    category: "market",
    guidanceText: `💵 **Cú Pháp Quick Price Check (/price)**:
- **Cú pháp**: \`/price <symbol>\` (hoặc \`/q <symbol>\`)
- **Ví dụ**: \`/price XAUUSD\`, \`/q EURUSD\`
- **Tính năng**: Bảng giá live 1 dòng, phần trăm thay đổi và biên độ High/Low H1.`,
  },
  {
    id: "lot",
    command: "/lot",
    aliases: ["/risk", "/size", "/volume"],
    label: "Tính toán Khối lượng Lệnh & Quản trị Rủi ro",
    description: "Tính Lot size tối ưu theo % rủi ro tài khoản MT5, khoảng cách SL và loại tài sản.",
    example: "/lot XAUUSD 2340 2335 1%",
    defaultSymbol: "XAUUSD",
    category: "analysis",
    guidanceText: `🧮 **Cú Pháp Tính Khối Lượng Lệnh (/lot)**:
- **Cú pháp**: \`/lot <symbol> <entry> <sl> [risk% hoặc $risk] [balance]\` (hoặc \`/risk\`, \`/size\`, \`/volume\`)
- **Ví dụ**: \`/lot XAUUSD 2340 2335 1%\`, \`/risk EURUSD 1.0850 1.0820 $50\`
- **Tính năng**: Tự động kết nối số dư MT5 live, tính khoảng cách Stop Loss và quy đổi Lot size chuẩn xác theo quy tắc quản trị vốn.

*Cặp giao dịch hỗ trợ*: ${supportedPairsHelp()}`,
  },
  {
    id: "help",
    command: "/help",
    aliases: ["/?"],
    label: "Xem Bảng Hướng Dẫn Slash Commands",
    description: "Hiển thị danh sách tất cả câu lệnh slash command khả dụng (0 API Call).",
    example: "/help",
    category: "system",
    guidanceText: `❓ **Tất Cả Slash Commands Khả Dụng**:
- \`/plan-news <symbol>\` (\`/pn\`) — Kế hoạch 360° (Kỹ thuật + Web + Telegram News)
- \`/plan <symbol> [tf]\` (\`/p\`) — Kế hoạch Kỹ thuật 1-Shot
- \`/forecast <symbol> [tf]\` (\`/fc\`) — Dự báo xu hướng & sóng hồi quy
- \`/smc <symbol> [tf]\` (\`/ict\`) — Phân tích cấu trúc SMC/ICT
- \`/lot <symbol> <entry> <sl>\` (\`/risk\`, \`/volume\`) — Tính khối lượng vào lệnh chuẩn
- \`/news [scope] [impact]\` (\`/cal\`) — Lịch kinh tế & tin tức
- \`/session\` (\`/kz\`, \`/sb\`) — Đèn phiên, Killzone & Silver Bullet
- \`/web <symbol/keyword>\` (\`/feed\`) — Tìm bài báo web & Telegram
- \`/corr <symbols...>\` (\`/matrix\`) — Ma trận tương quan 2-6 cặp
- \`/compare <symbols...>\` (\`/comp\`) — So sánh biểu đồ Base 100
- \`/price <symbol>\` (\`/q\`) — Quick price check`,
  },
];

/**
 * Render \`/command\` + aliases thành chuỗi inline backtick (vd: \`/plan-news\`, \`/pn\`, \`/macro\`).
 * NGUỒN DUY NHẤT cho cú pháp slash command trong system prompt — cấm hardcode lại danh sách trong prompt.
 */
export function slashCommandSyntax(id: string): string {
  const cmd = DESK_SLASH_COMMANDS.find((c) => c.id === id);
  if (!cmd) throw new Error(`Unknown slash command id: ${id}`);
  return [cmd.command, ...cmd.aliases].map((a) => `\`${a}\``).join(", ");
}

/** Danh sách lệnh chính (không kèm alias) cho dòng "Cú pháp Slash Commands" trong prompt. */
export function slashCommandPrimaryLine(): string {
  return DESK_SLASH_COMMANDS.map((c) => `\`${c.command}\``).join(", ");
}

/** Resolve input text to matched DeskSlashCommand or null */
export function matchSlashCommand(input: string): DeskSlashCommand | null {
  const trimmed = input.trim().toLowerCase();
  if (!trimmed.startsWith("/")) return null;

  const firstToken = trimmed.split(/\s+/)[0]!;
  return (
    DESK_SLASH_COMMANDS.find(
      (c) =>
        c.command.toLowerCase() === firstToken ||
        c.aliases.some((a) => a.toLowerCase() === firstToken),
    ) ?? null
  );
}

/** Check if input is a standalone slash command without symbol or args */
export function isStandaloneSlashCommand(input: string): boolean {
  const trimmed = input.trim().toLowerCase();
  if (!trimmed.startsWith("/")) return false;

  const parts = trimmed.split(/\s+/);
  if (parts.length === 1) return true;

  const matched = matchSlashCommand(trimmed);
  if (!matched) return false;

  // If user only typed command + help / ? / h
  if (parts.length === 2 && ["help", "?", "h"].includes(parts[1]!)) {
    return true;
  }

  return false;
}
