export type DeskSlashCategory = "plan" | "analysis" | "market" | "account" | "system";

export type DeskSlashCommand = {
  id: string;
  command: string;
  aliases: string[];
  label: string;
  description: string;
  example: string;
  defaultSymbol?: string;
  defaultTimeframe?: string;
  category: DeskSlashCategory;
  /** Whether bare `/cmd` without arguments should show usage syntax instead of running AI. */
  requiresArgs?: boolean;
  /** Target tool expression used to auto-generate prompt routing & help output. */
  toolHint?: string;
};

/**
 * 12 Unified 1-word Slash Commands aligned 1-to-1 with the 12 unified server tools.
 */
export const DESK_SLASH_COMMANDS: DeskSlashCommand[] = [
  {
    id: "plan",
    command: "/plan",
    aliases: ["/p"],
    label: "Kế hoạch Giao dịch (1-Shot / +news 360°)",
    description: "Price Action & S/R đa khung H4→M5, Pivot Fib, phiên & lịch tin; thêm `news` để gộp tin Web & Telegram.",
    example: "/plan XAUUSD h1",
    defaultSymbol: "XAUUSD",
    defaultTimeframe: "h1",
    category: "plan",
    requiresArgs: true,
    toolHint: "`market_plan`(symbol, mode=\"full\"), chỉ gọi 1 lần; thêm `news` để chạy song song với `market_news`(symbol)",
  },
  {
    id: "pa",
    command: "/pa",
    aliases: ["/sr", "/score"],
    label: "Phân tích Price Action & S/R",
    description: "Cấu trúc Swing HH/HL/LH/LL, cản ngang S/R (touches/flip/wick), nến PA, Pivot Fib & điểm hợp lưu (0–100).",
    example: "/pa XAUUSD m15",
    defaultSymbol: "XAUUSD",
    defaultTimeframe: "m15",
    category: "analysis",
    requiresArgs: true,
    toolHint: "`market_plan`(symbol, mode=\"structure\" | \"score\")",
  },
  {
    id: "scan",
    command: "/scan",
    aliases: ["/radar"],
    label: "Quét đồng loạt đa cặp",
    description: "Quét song song Price Action & S/R trên nhiều cặp tiền, lọc các setup đạt ngưỡng hợp lưu.",
    example: "/scan XAUUSD EURUSD GBPUSD",
    category: "analysis",
    requiresArgs: false,
    toolHint: "`market_scan`(targets)",
  },
  {
    id: "compare",
    command: "/compare",
    aliases: ["/comp"],
    label: "So sánh & Tương quan (2–6 cặp)",
    description: "Biểu đồ Base-100 và ma trận tương quan Pearson log-returns.",
    example: "/compare XAUUSD EURUSD GBPUSD",
    category: "analysis",
    requiresArgs: true,
    toolHint: "`market_compare`(symbols, mode=\"performance\" | \"correlation\" | \"both\")",
  },
  {
    id: "price",
    command: "/price",
    aliases: ["/q"],
    label: "Giá Live, Cản & Check TP/SL",
    description: "Giá live, ATR/Pivot/S-R và kiểm tra lệnh đã cắn Entry/TP/SL chưa.",
    example: "/price XAUUSD",
    defaultSymbol: "XAUUSD",
    category: "market",
    requiresArgs: true,
    toolHint: "`market_analyze`(symbol, intent=\"overview\" | \"levels\" | \"position_eval\")",
  },
  {
    id: "session",
    command: "/session",
    aliases: ["/kz", "/sb"],
    label: "Đèn phiên, Killzone & Silver Bullet",
    description: "Trạng thái phiên Á/Âu/Mỹ, Killzone và cửa sổ Silver Bullet UTC+7.",
    example: "/session XAUUSD",
    category: "market",
    requiresArgs: false,
    toolHint: "`market_session`(symbol)",
  },
  {
    id: "cal",
    command: "/cal",
    aliases: [],
    label: "Lịch kinh tế & Tin tác động mạnh",
    description: "Tra cứu sự kiện kinh tế (today, next_24h, week) & mức tác động.",
    example: "/cal today high",
    category: "market",
    requiresArgs: false,
    toolHint: "`market_calendar`(scope=\"today\")",
  },
  {
    id: "news",
    command: "/news",
    aliases: [],
    label: "Tin tức Web & Telegram Macro",
    description: "Bóc tách tin nóng & nhận định từ 20 nguồn (Kitco, DailyForex, Telegram).",
    example: "/news XAUUSD",
    category: "market",
    requiresArgs: true,
    toolHint: "`market_news`(keyword / symbol)",
  },
  {
    id: "lot",
    command: "/lot",
    aliases: ["/size", "/risk"],
    label: "Tính Khối lượng Lệnh (Lot Size)",
    description: "Tính Lot tối ưu theo % rủi ro / USD từ Equity MT5 hoặc Propr.",
    example: "/lot XAUUSD 2340 2335 1%",
    defaultSymbol: "XAUUSD",
    category: "account",
    requiresArgs: true,
    toolHint: "`account_size`(symbol, entryPrice, slPrice, riskPercent)",
  },
  {
    id: "propr",
    command: "/propr",
    aliases: [],
    label: "Soi Tài khoản Quỹ Propr",
    description: "Challenge/Funded, Daily Loss, Max DD buffer, giá breach & đòn bẩy.",
    example: "/propr",
    category: "account",
    requiresArgs: false,
    toolHint: "`propr_account`(action=\"overview\")",
  },
  {
    id: "account",
    command: "/account",
    aliases: ["/journal", "/mem"],
    label: "Rủi ro MT5, Nhật ký & Ký ức",
    description: "Soi rủi ro mở, xuất nhật ký giao dịch hoặc tra cứu Ký ức thực chiến.",
    example: "/account journal this_week",
    category: "account",
    requiresArgs: false,
    toolHint: "`account_risk` / `account_journal` / `trade_memory`",
  },
  {
    id: "help",
    command: "/help",
    aliases: ["/?"],
    label: "Bảng hướng dẫn Slash Commands",
    description: "Hiển thị nhanh toàn bộ lệnh slash (0ms, không tốn token).",
    example: "/help",
    category: "system",
    requiresArgs: false,
  },
];

/**
 * Render `/command` + aliases thành chuỗi inline backtick (vd: `/plan`, `/p`, `/pn`).
 * NGUỒN DUY NHẤT cho cú pháp slash command trong system prompt.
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

/** Auto-generate routing lines for SYSTEM_CORE directly from DESK_SLASH_COMMANDS. */
export function slashCommandRoutingLines(): string {
  const argCmds = DESK_SLASH_COMMANDS.filter((c) => c.requiresArgs).map((c) => `\`${c.command}\``);
  const routes = DESK_SLASH_COMMANDS.filter((c) => c.toolHint).map(
    (c) => `  - ${slashCommandSyntax(c.id)}: ${c.toolHint}.`,
  );
  return [
    `- Slash commands (${slashCommandPrimaryLine()}):`,
    `  - Rỗng không tham số (${argCmds.join(", ")}, \`/help\`): Trả về cú pháp mẫu ngay (không gọi tool).`,
    ...routes,
  ].join("\n");
}

/** Resolve input text to matched DeskSlashCommand or null. */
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

/**
 * Check if input is a standalone slash command requesting usage guidance
 * (e.g. `/help`, `/cmd help`, or bare `/cmd` for commands that require arguments).
 */
export function isStandaloneSlashCommand(input: string): boolean {
  const trimmed = input.trim().toLowerCase();
  if (!trimmed.startsWith("/")) return false;

  const parts = trimmed.split(/\s+/);
  const matched = matchSlashCommand(trimmed);

  if (parts.length === 1) {
    return matched ? Boolean(matched.requiresArgs || matched.id === "help") : true;
  }

  if (!matched) return false;
  return parts.length === 2 && ["help", "?", "h"].includes(parts[1]!);
}

/**
 * Builds a zero-token instant Markdown reply for `/help` or standalone arg-required commands.
 * Returns `null` when the message should continue to AI / tool execution.
 */
export function resolveInstantSlashReply(input: string, locale: "en" | "vi" = "vi"): string | null {
  const trimmed = input.trim();
  if (!trimmed.startsWith("/")) return null;

  const matched = matchSlashCommand(trimmed);
  if (!matched) return null;

  if (matched.id === "help") {
    const header =
      locale === "vi"
        ? "### Danh Sách 12 Slash Commands Thống Nhất (0-Token)\n\n| Lệnh | Bí danh | Mô tả | Ví dụ |\n|---|---|---|---|"
        : "### 12 Unified Slash Commands Reference (0-Token)\n\n| Command | Aliases | Description | Example |\n|---|---|---|---|";
    const rows = DESK_SLASH_COMMANDS.filter((c) => c.id !== "help").map(
      (c) =>
        `| \`${c.command}\` | ${c.aliases.length > 0 ? c.aliases.map((a) => `\`${a}\``).join(", ") : "—"} | ${c.label} | \`${c.example}\` |`,
    );
    return [header, ...rows].join("\n");
  }

  if (!isStandaloneSlashCommand(trimmed)) {
    return null;
  }

  const aliasPart =
    matched.aliases.length > 0
      ? ` (${matched.aliases.map((a) => `\`${a}\``).join(", ")})`
      : "";
  return locale === "vi"
    ? `**${matched.command}**${aliasPart}: ${matched.label}\n- ${matched.description}\n- **Ví dụ**: \`${matched.example}\``
    : `**${matched.command}**${aliasPart}: ${matched.label}\n- ${matched.description}\n- **Example**: \`${matched.example}\``;
}
