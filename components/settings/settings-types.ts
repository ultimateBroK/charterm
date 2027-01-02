export type SettingsTab = "general" | "integrations";

export type SettingsDeckId = "desk" | "ai" | "audio" | "mt5" | "telegram";

export function resolveInitialDeck(
  defaultDeck?: SettingsDeckId,
  defaultTab?: SettingsTab,
): SettingsDeckId {
  if (defaultDeck) return defaultDeck;
  if (defaultTab === "integrations") return "mt5";
  return "desk";
}

export type SettingsSearchEntry = {
  id: string;
  deck: SettingsDeckId;
  sectionId: string;
  titleVi: string;
  titleEn: string;
  hintVi: string;
  hintEn: string;
  keywords: string[];
};

export const SETTINGS_SEARCH_INDEX: readonly SettingsSearchEntry[] = [
  {
    id: "appearance",
    deck: "desk",
    sectionId: "desk-appearance",
    titleVi: "Bảng màu & Giao diện (4 mẫu OLED)",
    titleEn: "Color Templates (4 OLED Themes)",
    hintVi: "Chọn bảng màu OLED tối ưu và chế độ nền Sáng / Tối",
    hintEn: "Switch OLED color templates and Light / Dark base mode",
    keywords: ["theme", "palette", "template", "emerald", "crimson", "amber", "orange", "gold", "red", "white", "deep", "dark", "light", "amoled", "obsidian", "giao dien", "sang", "toi", "mau", "bang mau"],
  },
  {
    id: "text-scale",
    deck: "desk",
    sectionId: "desk-text-scale",
    titleVi: "Cỡ chữ & Độ nét hiển thị",
    titleEn: "Text Size & Legibility",
    hintVi: "Chỉnh cỡ chữ giao diện, bảng HUD và trục biểu đồ (Nhỏ / Chuẩn / Lớn)",
    hintEn: "Scale UI text, HUD cards, and chart axis labels (Compact / Standard / Large)",
    keywords: ["font", "size", "text", "scale", "co chu", "chu", "zoom", "compact", "standard", "large", "do net"],
  },
  {
    id: "language",
    deck: "desk",
    sectionId: "desk-language",
    titleVi: "Ngôn ngữ giao diện",
    titleEn: "Interface Language",
    hintVi: "Tiếng Việt (VI) hoặc English (EN)",
    hintEn: "Switch desk UI between Vietnamese and English",
    keywords: ["language", "locale", "tieng viet", "english", "ngon ngu", "vi", "en"],
  },
  {
    id: "market-clock",
    deck: "desk",
    sectionId: "desk-clock",
    titleVi: "Đồng hồ thị trường (UTC / UTC+7)",
    titleEn: "Live Market Clock (UTC / UTC+7)",
    hintVi: "Theo dõi giờ phiên giao dịch theo thời gian thực",
    hintEn: "Live dual-zone UTC and UTC+7 session clock",
    keywords: ["clock", "time", "utc", "dong ho", "gio", "session", "phien"],
  },
  {
    id: "display-timezone",
    deck: "desk",
    sectionId: "desk-timezone",
    titleVi: "Múi giờ tính toán & hiển thị (UTC+7 / UTC)",
    titleEn: "Display & Calculation Timezone (UTC+7 / UTC)",
    hintVi: "Đồng bộ ngày và giờ cho Trade Journal, Calendar, Shadow và Biểu đồ",
    hintEn: "Sync date boundaries & timestamps across Journal, Calendar, Shadow & Charts",
    keywords: ["timezone", "utc", "utc+7", "mui gio", "gio viet nam", "calendar", "journal", "reset", "daily"],
  },
  {
    id: "data-source",
    deck: "desk",
    sectionId: "desk-datasource",
    titleVi: "Nguồn dữ liệu giá (Propr / Gate / MT5)",
    titleEn: "Market Price Data Feed (Propr / Gate / MT5)",
    hintVi: "Chọn nguồn nến & giá live cho biểu đồ, watchlist và SMC",
    hintEn: "Choose OHLC & live tick provider for charts, watchlist, and SMC",
    keywords: ["data", "gate", "propr", "hyperliquid", "mt5", "feed", "ohlc", "nguon gia", "nguon du lieu", "du lieu"],
  },
  {
    id: "tracked-account",
    deck: "desk",
    sectionId: "desk-account",
    titleVi: "Tài khoản theo dõi (MT5 / Propr Live)",
    titleEn: "Tracked Live Account (MT5 / Propr Live)",
    hintVi: "Chọn chế độ tự động ưu tiên MT5 hoặc cố định tài khoản Propr / MT5",
    hintEn: "Auto-prioritize MT5 or pin a specific Propr Live / MT5 account",
    keywords: ["account", "tai khoan", "tracking", "propr", "mt5", "funded", "challenge", "5k", "live"],
  },
  {
    id: "pwa-install",
    deck: "desk",
    sectionId: "desk-pwa",
    titleVi: "Cài ứng dụng (PWA)",
    titleEn: "Install App (PWA)",
    hintVi: "Chạy Charterm độc lập toàn màn hình trên thiết bị",
    hintEn: "Install Charterm standalone app on your device",
    keywords: ["pwa", "install", "app", "cai ung dung", "home screen", "man hinh chinh"],
  },
  {
    id: "ai-tools",
    deck: "desk",
    sectionId: "desk-tools",
    titleVi: "Danh sách 12 công cụ AI",
    titleEn: "12 Assistant Tools Inventory",
    hintVi: "Xem các công cụ thị trường, Propr, MT5 và rủi ro đã đăng ký",
    hintEn: "Inspect all registered market, Propr, MT5, and risk tools",
    keywords: ["tools", "cong cu", "market_analyze", "market_plan", "propr_account", "risk"],
  },
  {
    id: "ai-provider",
    deck: "ai",
    sectionId: "ai-provider",
    titleVi: "Nhà cung cấp AI & Model",
    titleEn: "AI Provider & Model",
    hintVi: "Chọn DeepSeek hoặc Google AI Studio (Gemini)",
    hintEn: "Select DeepSeek or Google AI Studio (Gemini)",
    keywords: ["ai", "model", "provider", "deepseek", "google", "aistudio", "gemini"],
  },
  {
    id: "ai-output-locale",
    deck: "ai",
    sectionId: "ai-provider",
    titleVi: "Ngôn ngữ trả lời AI",
    titleEn: "AI output language",
    hintVi: "Khóa câu trả lời AI theo UI, Tiếng Việt hoặc English",
    hintEn: "Lock AI replies and tool explanations to UI, VI, or EN",
    keywords: ["ai", "output", "language", "locale", "tra loi", "ngon ngu", "viet", "english", "auto", "follow ui"],
  },
  {
    id: "ai-thinking",
    deck: "ai",
    sectionId: "ai-thinking",
    titleVi: "Chế độ suy luận (Thinking Mode)",
    titleEn: "Thinking Mode (Chain-of-Thought)",
    hintVi: "Bật suy luận sâu cho phân tích phức tạp",
    hintEn: "Enable deep chain-of-thought reasoning",
    keywords: ["thinking", "reasoning", "suy luan", "effort", "cot"],
  },
  {
    id: "ai-apikey",
    deck: "ai",
    sectionId: "ai-apikey",
    titleVi: "Két lưu API Key",
    titleEn: "API Key Vault",
    hintVi: "Lưu trực tiếp trên trình duyệt, không gửi lưu lên server",
    hintEn: "Stored locally in browser only, sent directly to API",
    keywords: ["api", "key", "token", "secret", "khoa", "sk-"],
  },
  {
    id: "audio-mt5",
    deck: "audio",
    sectionId: "audio-mt5",
    titleVi: "Âm thanh Trading Live (MT5 & Propr)",
    titleEn: "Live Trading Sounds (MT5 & Propr)",
    hintVi: "7 gói âm thanh sàn, 8 sự kiện lệnh MT5 / Propr và nhập file .wav",
    hintEn: "7 platform packs, 8 MT5 / Propr trade events, and native .wav import",
    keywords: ["audio", "sound", "am thanh", "mt5", "propr", "tp", "sl", "order", "volume", "am luong", "wav", "ninjatrader", "ctrader", "bloomberg"],
  },
  {
    id: "audio-voice",
    deck: "audio",
    sectionId: "audio-mt5",
    titleVi: "Giọng đọc (Kokoro / Piper TTS)",
    titleEn: "Voice Callout (Kokoro / Piper TTS)",
    hintVi: "Đọc sự kiện, giá khớp, TP/SL và lãi lỗ offline 100%",
    hintEn: "Offline voice callout with price, TP/SL, and P/L",
    keywords: ["voice", "tts", "kokoro", "piper", "speech", "speed", "giong doc", "toc do", "callout", "offline"],
  },
  {
    id: "mt5-mcp",
    deck: "mt5",
    sectionId: "mt5-mcp",
    titleVi: "Kết nối MT5 Native MCP",
    titleEn: "MT5 Native MCP Bridge",
    hintVi: "Cấu hình endpoint local, API key, cổng quét và tốc độ làm mới",
    hintEn: "Configure local endpoint, API key, port scan, and auto-refresh",
    keywords: ["mt5", "mcp", "bridge", "endpoint", "port", "22346", "broker", "ket noi"],
  },
  {
    id: "propr-config",
    deck: "mt5",
    sectionId: "propr-api",
    titleVi: "Kết nối Propr.xyz API",
    titleEn: "Propr.xyz API Config",
    hintVi: "Khóa API Propr, Builder Code và môi trường Live / Beta",
    hintEn: "Configure Propr API key, Builder Code, and Live / Beta env",
    keywords: ["propr", "api", "key", "builder", "live", "beta", "prop firm", "ket noi"],
  },
  {
    id: "telegram-bot",
    deck: "telegram",
    sectionId: "telegram-bot",
    titleVi: "Thông báo Telegram Bot",
    titleEn: "Telegram Bot Notifications",
    hintVi: "Bot token, danh sách Chat ID, chụp chart lệnh và gửi thử",
    hintEn: "Bot token, Chat IDs, position chart dispatch, and alerts",
    keywords: ["telegram", "bot", "chat id", "channel", "notification", "thong bao", "chart"],
  },
] as const;

function normalizeQuery(str: string): string {
  return str
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .trim();
}

export function searchSettingsIndex(query: string): SettingsSearchEntry[] {
  const q = normalizeQuery(query);
  if (!q) return [];
  const tokens = q.split(/\s+/).filter(Boolean);
  return SETTINGS_SEARCH_INDEX.filter((item) => {
    const haystack = normalizeQuery(
      [
        item.titleVi,
        item.titleEn,
        item.hintVi,
        item.hintEn,
        item.deck,
        ...item.keywords,
      ].join(" "),
    );
    return tokens.every((tok) => haystack.includes(tok));
  });
}
