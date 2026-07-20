import type { Locale } from "./locale";

/**
 * UI chrome dictionary only.
 * Keep market jargon (FVG, OTE, BOS, SMA, UTC…) as universal abbreviations.
 * All navigation, actions, status, and section titles must be fully localized.
 */
export type Messages = {
  nav: {
    overview: string;
    watchlist: string;
    analyze: string;
    corr: string;
    calendar: string;
    sessions: string;
    chat: string;
    desk: string;
    primary: string;
  };
  common: {
    refresh: string;
    askChat: string;
    askInChat: string;
    chat: string;
    loading: string;
    pair: string;
    timeframe: string;
    edit: string;
    done: string;
    save: string;
    saving: string;
    expandNav: string;
    collapseNav: string;
    openMenu: string;
    navigation: string;
    educational: string;
    fullList: string;
    details: string;
    all: string;
    none: string;
    now: string;
    quiet: string;
    error: string;
    unavailable: string;
    focus: string;
    symbols: string;
    next: string;
  };
  settings: {
    title: string;
    description: string;
    ariaLabel: string;
    model: string;
    thinking: string;
    thinkingHint: string;
    thinkingBadge: string;
    appearance: string;
    appearanceHint: string;
    language: string;
    languageHint: string;
    phaseNote: string;
    weatherNote: string;
    lightMode: string;
    darkMode: string;
  };
  analyze: {
    title: string;
    description: string;
    tabChart: string;
    tabSmc: string;
    tabSplit: string;
    layoutAria: string;
    loadingSeries: string;
    loadingSmc: string;
    seriesUnavailable: string;
    smcUnavailable: string;
    smcTitle: string;
  };
  snapshot: {
    last: string;
    chg: string;
    range: string;
    vol: string;
    sma: string;
    trend: string;
    bars: string;
    cache: string;
  };
  smc: {
    zone: string;
    pos: string;
    impulse: string;
    structure: string;
    fvg: string;
    orderBlock: string;
    liquidity: string;
    nearS: string;
    nearR: string;
    emptyTitle: string;
    emptyBody: string;
    rangeLow: string;
    rangeHigh: string;
    discount: string;
    premium: string;
    equilibrium: string;
  };
  chart: {
    up: string;
    down: string;
  };
  overview: {
    title: string;
    description: string;
    loading: string;
    watchlistTitle: string;
    watchlistDesc: string;
    watchlistUnavailable: string;
    loadingWatchlist: string;
    sessionsTitle: string;
    sessionsDesc: string;
    loadingSession: string;
    calendarTitle: string;
    calendarUpcoming: string;
    highImpactCount: string;
    calendarUnavailable: string;
    loadingCalendar: string;
  };
  kpi: {
    focusGold: string;
    session: string;
    highImpact: string;
    watchlist: string;
    noKillzone: string;
    next24h: string;
    focusFirst: string;
    sbNow: string;
  };
  watchlist: {
    title: string;
    description: string;
    editSymbols: string;
    saveWatchlist: string;
    loadFailed: string;
    prefsFailed: string;
    saveFailed: string;
    loading: string;
    colSymbol: string;
    colLast: string;
    colChg: string;
    colTrend: string;
    colSpark: string;
  };
  correlation: {
    title: string;
    description: string;
    symbolsTitle: string;
    symbolsDesc: string;
    selectPairs: string;
    failed: string;
    computing: string;
    matrixTitle: string;
    selectedCount: string;
    maxPairs: string;
    topPairs: string;
    legendStrongPos: string;
    legendWeak: string;
    legendStrongNeg: string;
    footnote: string;
    lookback: string;
    na: string;
    diagonal: string;
  };
  calendar: {
    title: string;
    description: string;
    next24h: string;
    today: string;
    tomorrow: string;
    highImpact: string;
    week: string;
    error: string;
    loading: string;
    actual: string;
    forecast: string;
    previous: string;
    eventsCount: string;
    panelTitle: string;
    ffWeek: string;
    highCount: string;
    colTime: string;
    colImpact: string;
    colCcy: string;
    colEvent: string;
  };
  sessions: {
    title: string;
    description: string;
    error: string;
    loading: string;
    sessionsCard: string;
    sessionsCardDesc: string;
    killzonesCard: string;
    killzonesCardDesc: string;
    silverBulletCard: string;
    silverBulletDesc: string;
    sessionLabel: string;
    killzoneLabel: string;
    silverBulletLabel: string;
    nextOnMap: string;
    timelineSessions: string;
    timelineKillzones: string;
    dayMapTitle: string;
    dayMapDesc: string;
    footerNote: string;
  };
  watchlistExtra: {
    reset: string;
  };
  empty: {
    askInChat: string;
  };
  theme: {
    toLight: string;
    toDark: string;
  };
  chat: {
    newChat: string;
    showThreads: string;
    hideThreads: string;
    fromDesk: string;
    fromDeskHint: string;
    threads: string;
  };
  trend: {
    up: string;
    down: string;
    sideways: string;
  };
  bias: {
    bullish: string;
    bearish: string;
    neutral: string;
    mixed: string;
    aligned: string;
  };
};

const en: Messages = {
  nav: {
    overview: "Overview",
    watchlist: "Watchlist",
    analyze: "Analyze",
    corr: "Correlation",
    calendar: "Calendar",
    sessions: "Sessions",
    chat: "Chat",
    desk: "Desk",
    primary: "Primary navigation",
  },
  common: {
    refresh: "Refresh",
    askChat: "Ask Chat",
    askInChat: "Ask in Chat",
    chat: "Chat",
    loading: "Loading…",
    pair: "Pair",
    timeframe: "TF",
    edit: "Edit",
    done: "Done",
    save: "Save",
    saving: "Saving…",
    expandNav: "Expand navigation",
    collapseNav: "Collapse navigation",
    openMenu: "Open menu",
    navigation: "Navigation",
    educational: "Educational heuristics · not trading advice",
    fullList: "Full list",
    details: "Details",
    all: "All",
    none: "None",
    now: "now",
    quiet: "Quiet",
    error: "Error",
    unavailable: "Unavailable",
    focus: "focus",
    symbols: "Symbols",
    next: "next",
  },
  settings: {
    title: "Lab settings",
    description: "Display options and model. API keys stay server-side only.",
    ariaLabel: "Settings",
    model: "Model",
    thinking: "Thinking mode",
    thinkingHint:
      "On by default. DeepSeek V4 chain-of-thought with max effort (slower, deeper).",
    thinkingBadge: "thinking · max",
    appearance: "Appearance",
    appearanceHint: "Light or dark theme",
    language: "Language",
    languageHint: "Switch the entire desk interface language",
    phaseNote:
      "Forex Phase F: liquidity, premium/discount, multi-TF, Silver Bullet, correlation. Chat uses SQLite.",
    weatherNote:
      "Weather: Open-Meteo (no API key). Analysis is educational only.",
    lightMode: "Light",
    darkMode: "Dark",
  },
  analyze: {
    title: "Analyze",
    description: "Chart and market structure · educational only.",
    tabChart: "Chart",
    tabSmc: "SMC",
    tabSplit: "Split",
    layoutAria: "Analyze layout",
    loadingSeries: "Loading price series…",
    loadingSmc: "Loading SMC…",
    seriesUnavailable: "Price series unavailable",
    smcUnavailable: "SMC unavailable",
    smcTitle: "SMC / ICT",
  },
  snapshot: {
    last: "Last",
    chg: "Change",
    range: "Range",
    vol: "Vol σ",
    sma: "SMA",
    trend: "Trend",
    bars: "bars",
    cache: "cached",
  },
  smc: {
    zone: "Zone",
    pos: "pos",
    impulse: "impulse",
    structure: "Structure",
    fvg: "FVG",
    orderBlock: "Order block",
    liquidity: "Liquidity",
    nearS: "Near support",
    nearR: "Near resistance",
    emptyTitle: "No clear FVG / order block / structure",
    emptyBody:
      "No clear structure on this window. Try a longer lookback or a different swing length / timeframe.",
    rangeLow: "Range low",
    rangeHigh: "Range high",
    discount: "Discount",
    premium: "Premium",
    equilibrium: "EQ",
  },
  chart: {
    up: "Up",
    down: "Down",
  },
  overview: {
    title: "Research overview",
    description: "Focus desk · sessions · calendar · educational only.",
    loading: "Loading desk snapshot…",
    watchlistTitle: "Watchlist",
    watchlistDesc: "H1 · focus pair",
    watchlistUnavailable: "Watchlist unavailable",
    loadingWatchlist: "Loading watchlist…",
    sessionsTitle: "Sessions",
    sessionsDesc: "UTC · Silver Bullet",
    loadingSession: "Loading session clock…",
    calendarTitle: "Calendar · 24h",
    calendarUpcoming: "Upcoming",
    highImpactCount: "{n} high impact",
    calendarUnavailable: "Calendar unavailable",
    loadingCalendar: "Loading calendar…",
  },
  kpi: {
    focusGold: "Focus · Gold",
    session: "Session",
    highImpact: "High impact",
    watchlist: "Watchlist",
    noKillzone: "No killzone",
    next24h: "Next 24h",
    focusFirst: "first",
    sbNow: "SB · now",
  },
  watchlist: {
    title: "Watchlist",
    description: "Configurable majors · H1 · saved on server (SQLite).",
    editSymbols: "Edit symbols",
    saveWatchlist: "Save watchlist",
    loadFailed: "Could not load watchlist",
    prefsFailed: "Could not load preferences",
    saveFailed: "Save failed",
    loading: "Loading watchlist…",
    colSymbol: "Symbol",
    colLast: "Last",
    colChg: "Change",
    colTrend: "Trend",
    colSpark: "Spark",
  },
  correlation: {
    title: "Correlation",
    description: "Pearson log-return matrix · timestamp-aligned · educational.",
    symbolsTitle: "Basket",
    symbolsDesc: "Pick 2–6 pairs",
    selectPairs: "Select pairs above to compute correlation.",
    failed: "Correlation failed",
    computing: "Computing correlation…",
    matrixTitle: "Matrix",
    selectedCount: "{n} selected",
    maxPairs: "Max 6",
    topPairs: "Strongest pairs",
    legendStrongPos: "Strong +",
    legendWeak: "Weak / none",
    legendStrongNeg: "Strong −",
    footnote:
      "Pearson on log-returns (timestamp-aligned) · n/a ≠ r=0 · not causal.",
    lookback: "30d lookback",
    na: "n/a",
    diagonal: "self",
  },
  calendar: {
    title: "Economic calendar",
    description: "Columns: Actual · Forecast · Previous · Forex Factory (UTC).",
    next24h: "Next 24h",
    today: "Today",
    tomorrow: "Tomorrow",
    highImpact: "High impact",
    week: "Week",
    error: "Calendar error",
    loading: "Loading calendar…",
    actual: "Actual",
    forecast: "Forecast",
    previous: "Previous",
    eventsCount: "{n} events · {h} high",
    panelTitle: "Economic calendar",
    ffWeek: "Forex Factory week",
    highCount: "{n} high",
    colTime: "Time",
    colImpact: "Impact",
    colCcy: "Ccy",
    colEvent: "Event",
  },
  sessions: {
    title: "Sessions & killzones",
    description: "24h UTC map · dual clocks · progress · SB in America/New_York.",
    error: "Session error",
    loading: "Loading sessions…",
    sessionsCard: "Sessions",
    sessionsCardDesc: "Fixed UTC · dual labels",
    killzonesCard: "Killzones",
    killzonesCardDesc: "ICT · fixed UTC",
    silverBulletCard: "Silver Bullet",
    silverBulletDesc: "America/New_York · DST-aware",
    sessionLabel: "Session",
    killzoneLabel: "Killzone",
    silverBulletLabel: "Silver Bullet · ET",
    nextOnMap: "Next windows on map",
    timelineSessions: "Sessions",
    timelineKillzones: "Killzones",
    dayMapTitle: "UTC day map",
    dayMapDesc: "White needle = now · hour axis UTC + UTC+7 below",
    footerNote:
      "Session & KZ clocks are UTC-fixed · Silver Bullet uses NY local time · Display also shows UTC+7",
  },
  watchlistExtra: {
    reset: "Reset",
  },
  empty: {
    askInChat: "Ask in Chat",
  },
  theme: {
    toLight: "Switch to light",
    toDark: "Switch to dark",
  },
  chat: {
    newChat: "New chat",
    showThreads: "Show threads",
    hideThreads: "Hide threads",
    fromDesk: "From desk",
    fromDeskHint: "Use the “From desk” suggestion below, or paste into the composer.",
    threads: "Threads",
  },
  trend: {
    up: "up",
    down: "down",
    sideways: "sideways",
  },
  bias: {
    bullish: "bullish",
    bearish: "bearish",
    neutral: "neutral",
    mixed: "mixed",
    aligned: "aligned",
  },
};

const vi: Messages = {
  nav: {
    overview: "Tổng quan",
    watchlist: "Danh mục",
    analyze: "Phân tích",
    corr: "Tương quan",
    calendar: "Lịch",
    sessions: "Phiên",
    chat: "Trò chuyện",
    desk: "Desk",
    primary: "Điều hướng chính",
  },
  common: {
    refresh: "Làm mới",
    askChat: "Hỏi trợ lý",
    askInChat: "Hỏi trong trò chuyện",
    chat: "Trò chuyện",
    loading: "Đang tải…",
    pair: "Cặp",
    timeframe: "Khung",
    edit: "Sửa",
    done: "Xong",
    save: "Lưu",
    saving: "Đang lưu…",
    expandNav: "Mở rộng menu",
    collapseNav: "Thu gọn menu",
    openMenu: "Mở menu",
    navigation: "Điều hướng",
    educational: "Heuristic mang tính giáo dục · không phải lời khuyên đầu tư",
    fullList: "Xem đủ",
    details: "Chi tiết",
    all: "Tất cả",
    none: "Không",
    now: "đang diễn ra",
    quiet: "Yên lặng",
    error: "Lỗi",
    unavailable: "Không khả dụng",
    focus: "ưu tiên",
    symbols: "Cặp tiền",
    next: "tiếp",
  },
  settings: {
    title: "Cài đặt lab",
    description:
      "Tùy chọn hiển thị và model. API key chỉ lưu phía máy chủ.",
    ariaLabel: "Cài đặt",
    model: "Model",
    thinking: "Chế độ suy luận",
    thinkingHint:
      "Bật mặc định. Chain-of-thought DeepSeek V4 với effort max (chậm hơn, kỹ hơn).",
    thinkingBadge: "suy luận · max",
    appearance: "Giao diện",
    appearanceHint: "Sáng hoặc tối",
    language: "Ngôn ngữ",
    languageHint: "Chuyển toàn bộ giao diện desk sang ngôn ngữ đã chọn",
    phaseNote:
      "Forex Phase F: thanh khoản, premium/discount, đa khung, Silver Bullet, tương quan. Chat dùng SQLite.",
    weatherNote:
      "Thời tiết: Open-Meteo (không cần API key). Phân tích mang tính giáo dục.",
    lightMode: "Sáng",
    darkMode: "Tối",
  },
  analyze: {
    title: "Phân tích",
    description: "Biểu đồ và cấu trúc thị trường · chỉ mang tính giáo dục.",
    tabChart: "Biểu đồ",
    tabSmc: "SMC",
    tabSplit: "Song song",
    layoutAria: "Bố cục phân tích",
    loadingSeries: "Đang tải chuỗi giá…",
    loadingSmc: "Đang tải SMC…",
    seriesUnavailable: "Không lấy được chuỗi giá",
    smcUnavailable: "Không lấy được SMC",
    smcTitle: "SMC / ICT",
  },
  snapshot: {
    last: "Giá",
    chg: "Biến động",
    range: "Biên độ",
    vol: "Vol σ",
    sma: "SMA",
    trend: "Xu hướng",
    bars: "nến",
    cache: "bộ nhớ đệm",
  },
  smc: {
    zone: "Vùng",
    pos: "vị trí",
    impulse: "impulse",
    structure: "Cấu trúc",
    fvg: "FVG",
    orderBlock: "Order block",
    liquidity: "Thanh khoản",
    nearS: "Gần hỗ trợ",
    nearR: "Gần kháng cự",
    emptyTitle: "Chưa thấy FVG / order block / cấu trúc rõ",
    emptyBody:
      "Không phát hiện cấu trúc rõ trên cửa sổ này. Thử tăng lookback hoặc đổi swing length / khung thời gian.",
    rangeLow: "Đáy range",
    rangeHigh: "Đỉnh range",
    discount: "Discount",
    premium: "Premium",
    equilibrium: "EQ",
  },
  chart: {
    up: "Tăng",
    down: "Giảm",
  },
  overview: {
    title: "Tổng quan nghiên cứu",
    description: "Desk ưu tiên cặp focus · phiên · lịch · chỉ mang tính giáo dục.",
    loading: "Đang tải snapshot desk…",
    watchlistTitle: "Danh mục",
    watchlistDesc: "H1 · cặp ưu tiên",
    watchlistUnavailable: "Không tải được danh mục",
    loadingWatchlist: "Đang tải danh mục…",
    sessionsTitle: "Phiên",
    sessionsDesc: "UTC · Silver Bullet",
    loadingSession: "Đang tải đồng hồ phiên…",
    calendarTitle: "Lịch · 24 giờ",
    calendarUpcoming: "Sắp tới",
    highImpactCount: "{n} tin high impact",
    calendarUnavailable: "Không tải được lịch",
    loadingCalendar: "Đang tải lịch…",
  },
  kpi: {
    focusGold: "Focus · Vàng",
    session: "Phiên",
    highImpact: "Tin high impact",
    watchlist: "Danh mục",
    noKillzone: "Không có killzone",
    next24h: "24 giờ tới",
    focusFirst: "ưu tiên",
    sbNow: "SB · đang diễn ra",
  },
  watchlist: {
    title: "Danh mục",
    description: "Cặp majors tùy chỉnh · H1 · lưu trên máy chủ (SQLite).",
    editSymbols: "Sửa cặp tiền",
    saveWatchlist: "Lưu danh mục",
    loadFailed: "Không tải được danh mục",
    prefsFailed: "Không tải được tùy chọn",
    saveFailed: "Lưu thất bại",
    loading: "Đang tải danh mục…",
    colSymbol: "Cặp",
    colLast: "Giá",
    colChg: "Biến động",
    colTrend: "Xu hướng",
    colSpark: "Spark",
  },
  correlation: {
    title: "Tương quan",
    description:
      "Ma trận Pearson log-return · căn timestamp · mang tính giáo dục.",
    symbolsTitle: "Rổ cặp",
    symbolsDesc: "Chọn 2–6 cặp",
    selectPairs: "Chọn cặp ở trên để tính tương quan.",
    failed: "Tính tương quan thất bại",
    computing: "Đang tính tương quan…",
    matrixTitle: "Ma trận",
    selectedCount: "Đã chọn {n}",
    maxPairs: "Tối đa 6",
    topPairs: "Cặp mạnh nhất",
    legendStrongPos: "Tương quan +",
    legendWeak: "Yếu / không",
    legendStrongNeg: "Tương quan −",
    footnote:
      "Pearson trên log-return (căn timestamp) · n/a ≠ r=0 · không suy ra nhân quả.",
    lookback: "lookback 30 ngày",
    na: "n/a",
    diagonal: "tự",
  },
  calendar: {
    title: "Lịch kinh tế",
    description: "Cột: Thực tế · Dự báo · Trước đó · Forex Factory (UTC).",
    next24h: "24 giờ tới",
    today: "Hôm nay",
    tomorrow: "Ngày mai",
    highImpact: "High impact",
    week: "Tuần",
    error: "Lỗi lịch",
    loading: "Đang tải lịch…",
    actual: "Thực tế",
    forecast: "Dự báo",
    previous: "Trước đó",
    eventsCount: "{n} sự kiện · {h} high",
    panelTitle: "Lịch kinh tế",
    ffWeek: "Tuần Forex Factory",
    highCount: "{n} high",
    colTime: "Thời gian",
    colImpact: "Mức",
    colCcy: "Tiền tệ",
    colEvent: "Sự kiện",
  },
  sessions: {
    title: "Phiên & killzone",
    description:
      "Bản đồ 24h UTC · đồng hồ kép · tiến độ · SB theo America/New_York.",
    error: "Lỗi phiên",
    loading: "Đang tải phiên…",
    sessionsCard: "Phiên",
    sessionsCardDesc: "UTC cố định · nhãn kép",
    killzonesCard: "Killzone",
    killzonesCardDesc: "ICT · UTC cố định",
    silverBulletCard: "Silver Bullet",
    silverBulletDesc: "America/New_York · có DST",
    sessionLabel: "Phiên",
    killzoneLabel: "Killzone",
    silverBulletLabel: "Silver Bullet · ET",
    nextOnMap: "Cửa sổ tiếp theo trên bản đồ",
    timelineSessions: "Phiên",
    timelineKillzones: "Killzone",
    dayMapTitle: "Bản đồ ngày UTC",
    dayMapDesc: "Kim trắng = hiện tại · trục giờ UTC + UTC+7 bên dưới",
    footerNote:
      "Đồng hồ phiên & killzone theo UTC cố định · Silver Bullet theo giờ NY · Hiển thị kèm UTC+7",
  },
  watchlistExtra: {
    reset: "Đặt lại",
  },
  empty: {
    askInChat: "Hỏi trong trò chuyện",
  },
  theme: {
    toLight: "Chuyển sang sáng",
    toDark: "Chuyển sang tối",
  },
  chat: {
    newChat: "Cuộc trò chuyện mới",
    showThreads: "Hiện danh sách hội thoại",
    hideThreads: "Ẩn danh sách hội thoại",
    fromDesk: "Từ desk",
    fromDeskHint:
      "Dùng gợi ý “Từ desk” bên dưới, hoặc dán vào ô soạn thảo.",
    threads: "Hội thoại",
  },
  trend: {
    up: "tăng",
    down: "giảm",
    sideways: "đi ngang",
  },
  bias: {
    bullish: "tăng",
    bearish: "giảm",
    neutral: "trung lập",
    mixed: "hỗn hợp",
    aligned: "đồng pha",
  },
};

export const MESSAGES: Record<Locale, Messages> = { en, vi };

/** Localize common bias / confluence tokens from SMC payloads. */
export function localizeBias(raw: string, bias: Messages["bias"]): string {
  const s = raw.toLowerCase().trim();
  if (s.includes("bull")) return bias.bullish;
  if (s.includes("bear")) return bias.bearish;
  if (s.includes("mix") || s.includes("conflict")) return bias.mixed;
  if (s.startsWith("aligned") || s.includes("aligned")) return bias.aligned;
  if (s.includes("neutral")) return bias.neutral;
  return raw;
}

/** Tiny `{n}` / `{h}` style interpolator for message templates. */
export function fill(
  template: string,
  vars: Record<string, string | number>,
): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) =>
    vars[key] != null ? String(vars[key]) : `{${key}}`,
  );
}
