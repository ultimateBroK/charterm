/**
 * Shared constants dùng chung giữa system prompt và route đăng ký tool.
 * Đổi tên tool / thêm killzone ở đây → prompt và route tự đồng bộ, không lệch.
 */

/** Tool IDs — key đăng ký trong streamText phải trùng tên trong routing matrix của prompt. */
export const TOOLS = {
  analyzeForex: "analyze_forex",
  compareForex: "compare_forex",
  economicCalendar: "economic_calendar",
  forexSession: "forex_session",
  forexSmc: "forex_smc",
  forexFull: "forex_full",
  forexCorrelation: "forex_correlation",
  forexForecast: "forex_forecast",
  forexInterpret: "forex_interpret",
  forexWebAnalysis: "forex_web_analysis",
  showPlan: "show_plan",
  evaluatePlan: "evaluate_plan",
  calculatePositionSize: "calculate_position_size",
  getRiskExposure: "get_risk_exposure",
  getTradeAnalytics: "get_trade_analytics",
  exportTradeJournal: "export_trade_journal",
  tradeMemory: "trade_memory",
  getWeather: "get_weather",
} as const;

/** Giới hạn multi-step — dùng cho cả stopWhen(stepCountIs) và câu chữ trong prompt. */
export const MAX_TOOL_STEPS = 10;

/** Killzone / Silver Bullet theo giờ America/New_York, kèm quy đổi UTC+7. */
export const KILLZONES = [
  { label: "Asia KZ", ny: "20:00–00:00", utc7: "07:00–11:00" },
  { label: "London KZ", ny: "02:00–05:00", utc7: "13:00–16:00" },
  { label: "NY AM KZ", ny: "08:30–11:00", utc7: "19:30–22:00" },
  { label: "NY Lunch", ny: "12:00–13:00", utc7: "23:00–00:00" },
  { label: "NY PM KZ", ny: "13:30–16:00", utc7: "00:30–03:00 hôm sau" },
  { label: "London SB", ny: "03:00–04:00", utc7: "14:00–15:00" },
  { label: "NY AM SB", ny: "10:00–11:00", utc7: "21:00–22:00" },
  { label: "NY PM SB", ny: "14:00–15:00", utc7: "01:00–02:00 hôm sau" },
] as const;

/** Render danh sách killzone thành các dòng bullet cho prompt. */
export const killzoneLines = KILLZONES.map(
  (k) => `   - ${k.label}: ${k.ny} NY **(${k.utc7} UTC+7)**`,
).join("\n");

/** Bảng quy đổi múi giờ MT5 server (EET/EEST) — offset thực tế được inject runtime. */
export const MT5_DST_TABLE = `| Thời điểm | Offset MT5 | Đổi → UTC | Đổi → UTC+7 |
|---|---|---|---|
| Mùa hè / DST (cuối Mar → cuối Oct) | **UTC+2** (CEST/EET) | MT5 − 2h | MT5 + 5h |
| Mùa đông / non-DST (cuối Oct → cuối Mar) | **UTC+3** (MSK/EET winter) | MT5 − 3h | MT5 + 4h |`;

export const SECTION_DIVIDER = "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━";
